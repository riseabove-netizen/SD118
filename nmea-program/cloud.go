package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const every = 10 * time.Minute
const maxQueue = 4320 // 30 days

var errAuth = errors.New("sign in again")

type rejected struct{ msg string }

func (r rejected) Error() string { return r.msg }

// Cloud sends readings to the Rise Above app. Every call goes outwards from
// this computer, so no router ports need opening.
type Cloud struct {
	store *Store
	set   *Settings
	http  *http.Client

	mu       sync.Mutex
	state    string
	up       bool
	queue    []Reading
	lastSent string
	paused   bool // the log is switched off in the app, which discards records
	sending  sync.Mutex
	lastPing time.Time
}

func NewCloud(st *Store, set *Settings) *Cloud {
	c := &Cloud{store: st, set: set, http: &http.Client{Timeout: 20 * time.Second}, queue: []Reading{}}
	if b, err := os.ReadFile(c.file()); err == nil {
		if json.Unmarshal(b, &c.queue) != nil {
			c.queue = []Reading{}
		}
	}
	return c
}

func (c *Cloud) file() string { return filepath.Join(c.set.dir, "waiting.json") }

func (c *Cloud) say(err error) {
	s, up := "Connected to the app", err == nil
	if errors.Is(err, errAuth) {
		s = "Sign in with the crew code"
	} else if err != nil {
		s = "No connection to the app. Records are kept and sent later"
		if r, ok := err.(rejected); ok {
			s = "The app refused the data: " + r.msg
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if s != c.state {
		log.Println("app:", s)
		if err != nil {
			log.Println("app detail:", err)
		}
	}
	c.up, c.state = up, s
}

func (c *Cloud) post(path string, body, out any) error {
	cfg := c.set.Get()
	b, err := json.Marshal(body)
	if err != nil {
		return err
	}
	req, err := http.NewRequest("POST", strings.TrimRight(cfg.App, "/")+path, bytes.NewReader(b))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if cfg.Token != "" {
		req.Header.Set("Authorization", "Bearer "+cfg.Token)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return err
	}
	switch {
	case res.StatusCode == 401:
		return errAuth
	case res.StatusCode == 400:
		var e struct{ Error string }
		json.Unmarshal(data, &e)
		return rejected{e.Error}
	case res.StatusCode != 200:
		return fmt.Errorf("the app answered %d", res.StatusCode)
	}
	return json.Unmarshal(data, out)
}

func (c *Cloud) SignIn(code string) error {
	var r struct{ Token, Role string }
	err := c.post("/api/auth", map[string]string{"code": code}, &r)
	if errors.Is(err, errAuth) {
		return errors.New("That code was not accepted")
	}
	if err != nil {
		return errors.New("The app could not be reached. Check the internet connection")
	}
	if r.Role != "crew" && r.Role != "admin" {
		return errors.New("Use the crew code. The view-only code cannot save readings")
	}
	return c.set.Update(func(x *Config) { x.Token = r.Token })
}

func (c *Cloud) alive() bool {
	c.store.mu.Lock()
	defer c.store.mu.Unlock()
	return time.Since(c.store.lastFrame) < 30*time.Second
}

// Ping asks the app whether someone has opened the running log, and answers
// with a fresh reading if so.
func (c *Cloud) Ping() {
	answered := ""
	var beat time.Time
	var hurry time.Time
	for {
		if c.set.Get().Token == "" {
			c.say(errAuth)
			time.Sleep(2 * time.Second)
			continue
		}
		hb := time.Since(beat) > time.Minute
		var r struct{ Request string }
		err := c.post("/api/nmea?op=poll", map[string]any{"heartbeat": hb, "bus": c.alive()}, &r)
		c.say(err)
		if err == nil && hb {
			beat = time.Now()
		}
		if err == nil && r.Request != "" && r.Request != answered {
			hurry = time.Now()
			rd := c.store.Read(c.set.Get(), time.Now())
			var ok struct{ Ok bool }
			if e := c.post("/api/nmea?op=reading", map[string]any{"request": r.Request, "bus": c.alive(), "reading": rd}, &ok); e == nil {
				answered = r.Request
				c.mu.Lock()
				c.lastPing = time.Now()
				c.mu.Unlock()
				log.Printf("running log opened: sent %d values", len(rd.Values))
			}
		}
		gap := 15 * time.Second
		v := c.store.Read(c.set.Get(), time.Now()).Values
		if v["port_rpm"] > 0 || v["stbd_rpm"] > 0 || v["sog"] > 1 || time.Since(hurry) < 3*time.Minute {
			gap = 4 * time.Second
		}
		if err != nil {
			gap = 20 * time.Second
		}
		time.Sleep(gap)
	}
}

// Record stores a snapshot at :00, :10, :20 and so on, then sends what is waiting.
func (c *Cloud) Record() {
	last := time.Now().Truncate(every)
	for {
		time.Sleep(time.Second)
		if slot := time.Now().Truncate(every); slot.After(last) {
			last = slot
			c.Take()
		}
		if time.Now().Second()%20 == 0 {
			c.flush()
		}
	}
}

func (c *Cloud) Take() bool {
	r := c.store.Read(c.set.Get(), time.Now())
	if !c.alive() || len(r.Values) == 0 {
		log.Println("10-minute record skipped: nothing is coming from the NMEA network")
		return false
	}
	c.mu.Lock()
	c.queue = append(c.queue, r)
	if len(c.queue) > maxQueue {
		c.queue = c.queue[len(c.queue)-maxQueue:]
	}
	c.save()
	c.mu.Unlock()
	return true
}

func (c *Cloud) save() {
	b, _ := json.Marshal(c.queue)
	if err := writeFile(c.file(), b); err != nil {
		log.Println("could not save waiting records:", err)
	}
}

func (c *Cloud) flush() {
	c.sending.Lock()
	defer c.sending.Unlock()
	c.mu.Lock()
	n := min(len(c.queue), 50)
	batch := append([]Reading{}, c.queue[:n]...)
	c.mu.Unlock()
	if n == 0 || c.set.Get().Token == "" {
		return
	}
	var r struct {
		Saved  int
		Paused bool
	}
	err := c.post("/api/nmea?op=record", map[string]any{"records": batch}, &r)
	if rj, bad := err.(rejected); bad { // keep a copy, but do not block newer records
		b, _ := json.Marshal(batch)
		if os.WriteFile(filepath.Join(c.set.dir, fmt.Sprintf("refused-%d.json", time.Now().Unix())), b, 0o600) != nil {
			return
		}
		log.Println("records refused by the app and set aside:", rj.msg)
	} else if err != nil {
		c.say(err)
		return
	}
	c.mu.Lock()
	sent := batch[n-1].At
	for i := min(n, len(c.queue)) - 1; i >= 0; i-- { // the oldest may have been trimmed meanwhile
		if c.queue[i].At == sent {
			c.queue = c.queue[i+1:]
			break
		}
	}
	if err == nil {
		c.paused = r.Paused
		if !r.Paused {
			c.lastSent = sent
		}
	}
	c.save()
	c.mu.Unlock()
	if r.Paused {
		log.Println("the log is paused in the app: record not saved")
		return
	}
	log.Printf("sent %d record(s)", n)
}
