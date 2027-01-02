package main

import (
	"bufio"
	"bytes"
	"fmt"
	"log"
	"net"
	"strings"
	"sync"
	"time"
)

// Gateway listens to the YDWG-02. It never writes to the connection, so
// nothing can be sent to the boat's network.
type Gateway struct {
	store *Store
	set   *Settings
	mu    sync.Mutex
	state string
	up    bool
	kick  chan struct{}
}

func (g *Gateway) say(up bool, s string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if s != g.state {
		log.Println("gateway:", s)
	}
	g.up, g.state = up, s
}

func (g *Gateway) Restart() {
	select {
	case g.kick <- struct{}{}:
	default:
	}
}

func (g *Gateway) Run() {
	wait := 2 * time.Second
	for {
		c := g.set.Get()
		if c.Host == "" && c.Proto == "tcp" {
			g.say(false, "Enter the gateway address in Settings")
			<-g.kick
			continue
		}
		began := time.Now()
		var err error
		if c.Proto == "udp" {
			err = g.udp(c)
		} else {
			err = g.tcp(c)
		}
		if err == nil { // settings changed
			continue
		}
		g.say(false, err.Error())
		if time.Since(began) > time.Minute {
			wait = 2 * time.Second
		}
		select {
		case <-g.kick:
			wait = 2 * time.Second
		case <-time.After(wait):
			wait = min(wait*2, 30*time.Second)
		}
	}
}

func (g *Gateway) tcp(c Config) error {
	addr := net.JoinHostPort(c.Host, fmt.Sprint(c.Port))
	g.say(false, "Connecting to "+addr)
	conn, err := net.DialTimeout("tcp", addr, 6*time.Second)
	if err != nil {
		return fmt.Errorf("No answer from %s. Check the address, the port and the Wi-Fi", addr)
	}
	done := make(chan struct{})
	changed := false
	go func() {
		select {
		case <-g.kick:
			changed = true
		case <-done:
		}
		conn.Close()
	}()
	defer close(done)
	g.say(true, "Connected to "+addr)
	r := bufio.NewReaderSize(conn, 4096)
	for {
		conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		line, err := r.ReadSlice('\n')
		if err != nil {
			if err == bufio.ErrBufferFull {
				continue
			}
			if changed {
				return nil
			}
			if ne, ok := err.(net.Error); ok && ne.Timeout() {
				return fmt.Errorf("%s is connected but sent nothing for a minute", addr)
			}
			return fmt.Errorf("The connection to %s dropped", addr)
		}
		g.store.Line(string(line), time.Now())
	}
}

func (g *Gateway) udp(c Config) error {
	pc, err := net.ListenPacket("udp", fmt.Sprintf(":%d", c.Port))
	if err != nil {
		return fmt.Errorf("Port %d is in use by another program", c.Port)
	}
	defer pc.Close()
	g.say(true, fmt.Sprintf("Listening on UDP port %d", c.Port))
	buf := make([]byte, 65536)
	for {
		select {
		case <-g.kick:
			return nil
		default:
		}
		pc.SetReadDeadline(time.Now().Add(time.Second))
		n, from, err := pc.ReadFrom(buf)
		if err != nil {
			if ne, ok := err.(net.Error); ok && ne.Timeout() {
				continue
			}
			return fmt.Errorf("UDP port %d stopped", c.Port)
		}
		// Only the gateway may supply readings once its address is known.
		if h, _, _ := net.SplitHostPort(from.String()); c.Host != "" && !strings.EqualFold(h, c.Host) {
			continue
		}
		for _, l := range bytes.Split(buf[:n], []byte{'\n'}) {
			g.store.Line(string(l), time.Now())
		}
	}
}
