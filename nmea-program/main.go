// Rise Above NMEA reads the boat's NMEA 2000 network through a Yacht Devices
// YDWG-02 and sends readings to the Rise Above Operations running log.
package main

import (
	"log"
	"os"
	"path/filepath"
	"slices"
	"time"
)

const version = "1.1"

func main() {
	dir := dataDir()
	if err := os.MkdirAll(dir, 0o700); err != nil {
		fatal("Cannot create the settings folder: " + err.Error())
	}
	set := LoadSettings(dir)
	store := NewStore()
	ui, err := listen()
	if err != nil { // already running: just show its page
		openBrowser(localURL)
		return
	}
	lp := filepath.Join(dir, "log.txt")
	if st, e := os.Stat(lp); e == nil && st.Size() > 2<<20 {
		os.Rename(lp, lp+".old")
	}
	if f, e := os.OpenFile(lp, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600); e == nil {
		log.SetOutput(f)
	}
	log.Println("started, version", version)
	gw := &Gateway{store: store, set: set, kick: make(chan struct{}, 1)}
	cloud := NewCloud(store, set)
	go gw.Run()
	go cloud.Ping()
	go cloud.Record()
	go func() {
		for {
			if set.Get().KeepAwake {
				stayAwake()
			}
			time.Sleep(45 * time.Second)
		}
	}()
	go serve(ui, store, set, gw, cloud)
	if c := set.Get(); c.Token != "" {
		setAutoStart(c.AutoStart) // keeps the shortcut right if the .exe was moved
	}
	if !slices.Contains(os.Args[1:], "-background") {
		openBrowser(localURL)
	}
	tray(func() string {
		gw.mu.Lock()
		defer gw.mu.Unlock()
		return gw.state
	})
}
