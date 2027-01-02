package main

import (
	_ "embed"
	"encoding/json"
	"log"
	"math"
	"net"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

const localAddr = "127.0.0.1:8118"
const localURL = "http://" + localAddr + "/"

//go:embed page.html
var page []byte

func listen() (net.Listener, error) { return net.Listen("tcp", localAddr) }

type option struct {
	Key   string  `json:"key"`
	Kind  string  `json:"kind"`
	Type  int     `json:"type"`
	Inst  int     `json:"inst"`
	Src   int     `json:"src"`
	Multi bool    `json:"multi"`
	V     float64 `json:"v"`
	Cap   float64 `json:"cap"`
}

// options lists every engine, tank and temperature heard recently, for the pickers.
func (s *Store) options(now time.Time) []option {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []option{}
	seen := map[string]bool{}
	for key, by := range s.obs {
		p := strings.Split(key, "/")
		if p[0] != "eng" && p[0] != "tank" && p[0] != "temp" {
			continue
		}
		id := strings.Join(p[1:], "/")
		if p[0] == "eng" {
			id = p[1]
		}
		n := 0
		for _, o := range by {
			if now.Sub(o.At) < 10*time.Minute {
				n++
			}
		}
		for src, o := range by {
			tag := p[0] + id + "@" + strconv.Itoa(int(src))
			if now.Sub(o.At) >= 10*time.Minute || seen[tag] {
				if p[0] == "eng" && p[2] == "rpm" && seen[tag] {
					for i := range out {
						if out[i].Kind == "eng" && out[i].Key == id && out[i].Src == int(src) {
							out[i].V = o.V
						}
					}
				}
				continue
			}
			seen[tag] = true
			a, _ := strconv.Atoi(p[1])
			op := option{Key: id, Kind: p[0], Inst: a, Src: int(src), Multi: n > 1, V: o.V}
			if p[0] != "eng" {
				op.Type = a
				op.Inst, _ = strconv.Atoi(p[2])
				if !math.IsNaN(o.V2) {
					op.Cap = o.V2
				}
			} else if p[2] != "rpm" {
				op.V = -1
			}
			out = append(out, op)
		}
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Kind != out[j].Kind {
			return out[i].Kind < out[j].Kind
		}
		if out[i].Key != out[j].Key {
			return out[i].Key < out[j].Key
		}
		return out[i].Src < out[j].Src
	})
	return out
}

func serve(l net.Listener, st *Store, set *Settings, gw *Gateway, cl *Cloud) {
	mux := http.NewServeMux()
	reply := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(v); err != nil {
			log.Println("page:", err)
		}
	}
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write(page)
	})
	mux.HandleFunc("GET /status", func(w http.ResponseWriter, r *http.Request) {
		now := time.Now()
		c := set.Get()
		signed := c.Token != ""
		c.Token = ""
		rd := st.Read(c, now)
		from := map[string]int{}
		for k, v := range rd.From {
			from[k] = int(v)
		}
		st.mu.Lock()
		age, frames, wrong := -1.0, st.frames, now.Sub(st.not2000) < 30*time.Second
		if !st.lastFrame.IsZero() {
			age = now.Sub(st.lastFrame).Seconds()
		}
		pg := map[string]int{}
		for k, v := range st.pgns {
			pg[strconv.Itoa(int(k))] = v
		}
		st.mu.Unlock()
		gw.mu.Lock()
		gs, gu := gw.state, gw.up
		gw.mu.Unlock()
		cl.mu.Lock()
		cs, cu, waiting, sent, ping, paused := cl.state, cl.up, len(cl.queue), cl.lastSent, cl.lastPing, cl.paused
		cl.mu.Unlock()
		p := ""
		if !ping.IsZero() {
			p = ping.UTC().Format(time.RFC3339)
		}
		reply(w, map[string]any{"version": version, "gateway": gs, "gatewayUp": gu, "frameAge": age, "frames": frames, "wrongProtocol": wrong,
			"app": cs, "appUp": cu, "waiting": waiting, "lastSent": sent, "paused": paused, "lastPing": p, "signedIn": signed,
			"reading": rd, "from": from, "options": st.options(now), "config": c, "pgns": pg})
	})
	mux.HandleFunc("POST /settings", func(w http.ResponseWriter, r *http.Request) {
		var n Config
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&n) != nil || n.Port < 1 || n.Port > 65535 || (n.Proto != "tcp" && n.Proto != "udp") {
			w.WriteHeader(400)
			reply(w, map[string]string{"error": "Check the address and the port"})
			return
		}
		if math.Abs(n.WindOffset) > 180 {
			w.WriteHeader(400)
			reply(w, map[string]string{"error": "The wind angle adjustment must be between -180 and 180"})
			return
		}
		old := set.Get()
		n.Host = strings.TrimSpace(n.Host)
		if n.Map == nil || n.Cap == nil {
			n.Map, n.Cap = old.Map, old.Cap
		}
		err := set.Update(func(c *Config) {
			n.Token, n.App = c.Token, c.App
			*c = n
		})
		if err != nil {
			w.WriteHeader(500)
			reply(w, map[string]string{"error": "Settings could not be saved: " + err.Error()})
			return
		}
		if old.Host != n.Host || old.Port != n.Port || old.Proto != n.Proto {
			gw.Restart()
		}
		setAutoStart(n.AutoStart)
		reply(w, map[string]bool{"ok": true})
	})
	mux.HandleFunc("POST /signin", func(w http.ResponseWriter, r *http.Request) {
		var b struct{ Code string }
		json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&b)
		if err := cl.SignIn(strings.TrimSpace(b.Code)); err != nil {
			w.WriteHeader(400)
			reply(w, map[string]string{"error": err.Error()})
			return
		}
		setAutoStart(set.Get().AutoStart)
		reply(w, map[string]bool{"ok": true})
	})
	mux.HandleFunc("POST /record", func(w http.ResponseWriter, r *http.Request) {
		if !cl.Take() {
			w.WriteHeader(400)
			reply(w, map[string]string{"error": "Nothing is coming from the NMEA network, so there is nothing to save"})
			return
		}
		cl.flush()
		cl.mu.Lock()
		paused := cl.paused
		cl.mu.Unlock()
		if paused {
			w.WriteHeader(409)
			reply(w, map[string]string{"error": "The log is paused in the app, so nothing was saved"})
			return
		}
		reply(w, map[string]bool{"ok": true})
	})
	// Only this page on this computer may use the program.
	guard := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != localAddr || (r.Method == "POST" && r.Header.Get("Origin") != "http://"+localAddr) {
			http.Error(w, "forbidden", 403)
			return
		}
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-store")
		mux.ServeHTTP(w, r)
	})
	log.Println(http.Serve(l, guard))
}
