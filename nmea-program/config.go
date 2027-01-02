package main

import (
	"encoding/json"
	"log"
	"os"
	"path/filepath"
	"sync"
)

const defaultApp = "https://sd118-runlog.vercel.app"
const defaultHost = "192.168.33.2" // the YDWG-02 on the yacht's network

type Config struct {
	Host       string             `json:"host"`
	Port       int                `json:"port"`
	Proto      string             `json:"proto"`
	App        string             `json:"app"`
	Token      string             `json:"token,omitempty"`
	Map        map[string]string  `json:"map"`
	Cap        map[string]float64 `json:"cap"`
	WindOffset float64            `json:"windOffset"` // degrees added to the wind angle, starboard positive
	AutoStart  bool               `json:"autoStart"`
	KeepAwake  bool               `json:"keepAwake"`
}

type Settings struct {
	mu  sync.Mutex
	c   Config
	dir string
}

func dataDir() string {
	if d := os.Getenv("RISEABOVE_NMEA_DIR"); d != "" {
		return d
	}
	d, err := os.UserConfigDir()
	if err != nil {
		d = "."
	}
	return filepath.Join(d, "Rise Above NMEA")
}

func LoadSettings(dir string) *Settings {
	s := &Settings{dir: dir, c: Config{Host: defaultHost, Port: 1457, Proto: "tcp", App: defaultApp, AutoStart: true, KeepAwake: true,
		Map: map[string]string{"port_engine": "0", "stbd_engine": "1"}, Cap: map[string]float64{}}}
	b, err := os.ReadFile(filepath.Join(dir, "settings.json"))
	if err == nil {
		if err = json.Unmarshal(b, &s.c); err != nil {
			log.Println("settings file could not be read:", err)
		}
	}
	if s.c.Host == "" && s.c.Proto == "tcp" {
		s.c.Host = defaultHost
	}
	return s
}

func (s *Settings) Get() Config {
	s.mu.Lock()
	defer s.mu.Unlock()
	c := s.c // maps are replaced, never edited in place
	return c
}

func (s *Settings) Update(f func(*Config)) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	n := s.c
	f(&n)
	b, _ := json.MarshalIndent(n, "", "  ")
	if err := writeFile(filepath.Join(s.dir, "settings.json"), b); err != nil {
		return err
	}
	s.c = n
	return nil
}

// writeFile replaces a file in one step, so a power cut cannot leave half a file.
func writeFile(p string, b []byte) error {
	if err := os.WriteFile(p+".tmp", b, 0o600); err != nil {
		return err
	}
	return os.Rename(p+".tmp", p)
}
