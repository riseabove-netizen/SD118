package main

import (
	"math"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"
)

func simLines(t *testing.T) []string {
	c := exec.Command("node", "sim.js", "print")
	c.Dir = "../cb"
	c.Stderr = os.Stderr
	b, err := c.Output()
	if err != nil {
		t.Fatal(err)
	}
	return strings.Split(string(b), "\n")
}

var mapAll = Config{Map: map[string]string{"port_engine": "0", "stbd_engine": "1", "gen_port": "2", "gen_stbd": "3", "fuel_daily": "0/0", "fuel_aft": "0/1", "fuel_fwd": "0/2", "port_exhaust_temp_l": "14/0", "port_exhaust_temp_r": "14/1", "stbd_exhaust_temp_l": "14/2", "stbd_exhaust_temp_r": "14/3"}, Cap: map[string]float64{"fuel_fwd": 16000}}

func TestAgainstCanboat(t *testing.T) {
	s, now := NewStore(), time.Now()
	for _, l := range simLines(t) {
		s.Line(l, now)
	}
	r := s.Read(mapAll, now)
	// apparent 20.41 kt at 30° off 117°, boat 13.1 kt over 115°
	a, b := 147/deg, 115/deg
	n, e := 10.5*knot*math.Cos(a)-13.1*math.Cos(b), 10.5*knot*math.Sin(a)-13.1*math.Sin(b)
	want := map[string]float64{"lat": 25.44746, "lon": -78.10975, "cog_true": 115, "sog": 13.1, "heading_true": 117, "depth": 13.1,
		"wind_speed": math.Hypot(n, e), "wind_dir": norm(math.Atan2(e, n) * deg),
		"port_rpm": 1721, "stbd_rpm": 1720, "port_oil_press": 424, "stbd_oil_press": 404, "port_oil_temp": 88, "port_coolant_temp": 81, "stbd_coolant_temp": 80,
		"port_battery_voltage": 26.3, "stbd_battery_voltage": 26.4, "port_fuel_rate": 127, "stbd_fuel_rate": 131, "port_engine_hours": 1948.1, "stbd_engine_hours": 1951.1,
		"port_fuel_pressure": 780, "stbd_fuel_pressure": 760, "port_engine_load": 47, "stbd_engine_load": 48, "port_trans_oil_press": 2272, "port_trans_oil_temp": 48,
		"fuel_daily": 4500, "fuel_aft": 10465, "fuel_fwd": 12040, "port_exhaust_temp_l": 478, "stbd_exhaust_temp_r": 503, "gen_running": 1, "gen_port_hours": 5120.5}
	for k, w := range want {
		if g, ok := r.Values[k]; !ok || math.Abs(g-w) > 0.06+w*3e-5 {
			t.Errorf("%s = %v (%v), want %v", k, g, ok, w)
		}
	}
	if !r.GPS || len(r.Warn) != 0 {
		t.Error("gps/warn", r.GPS, r.Warn)
	}
	if v := s.Read(mapAll, now.Add(2*time.Minute)).Values; len(v) != 0 {
		t.Error("old values must disappear", v)
	}
}

func TestBadInput(t *testing.T) {
	s, now := NewStore(), time.Now()
	// not-available engine data, a broken fast packet, junk
	for _, l := range []string{"", "x", "$YDGGA,1", "1 R 09F20017 00 FF FF FF FF FF FF FF", "1 R 09F20117 20 1A 00 10 00 10 00 10", "1 R 09F20117 22 00 10 00 10 00 10 00", "1 R 09F80117 FF FF FF 7F FF FF FF 7F", "1 R zz 00", "1 R 09F20117", "1 R 09F20017 00", "1 R 09F11217 01 02"} {
		s.Line(l, now)
	}
	if v := s.Read(mapAll, now).Values; len(v) != 0 {
		t.Error(v)
	}
}

func TestClash(t *testing.T) {
	s, now := NewStore(), time.Now()
	s.Line("1 R 09F20017 00 00 10 FF FF 7F FF FF", now)
	s.Line("1 R 09F20018 00 00 20 FF FF 7F FF FF", now)
	r := s.Read(mapAll, now)
	if _, ok := r.Values["port_rpm"]; ok || len(r.Warn) != 1 {
		t.Error("clash must be blank with a warning", r)
	}
	c := Config{Map: map[string]string{"port_engine": "0@23", "stbd_engine": "0@24"}}
	if v := s.Read(c, now).Values; v["port_rpm"] != 1024 || v["stbd_rpm"] != 2048 {
		t.Error(v)
	}
}

func TestTrueHeadingPreferred(t *testing.T) {
	s, now := NewStore(), time.Now()
	s.Line("1 R 09F11201 FF 03 00 FF 7F FF 7F FD", now) // magnetic sensor
	s.Line("1 R 09F8021A FF FC 00 00 00 00 FF FF", now)
	s.Line("1 R 09F11203 FF 7C EE FF 7F FF 7F FC", now) // satellite compass, true
	if r := s.Read(mapAll, now); math.Abs(r.Values["heading_true"]-349.8) > 0.1 || r.From["heading_true"] != 3 {
		t.Error(r.Values["heading_true"], r.From["heading_true"])
	}
}

// Encoded by canboatjs, except the blank frames, which the yacht's own transducer sent.
func TestWeather(t *testing.T) {
	now := time.Now()
	s := NewStore()
	s.Line("1 R 15FD0723 FF C0 FF FF FF 7F FF FF", now)
	s.Line("1 R 15FD0C23 FF 00 00 FF FF FF FF FF", now)
	r := s.Read(mapAll, now)
	for _, k := range []string{"water_temp", "air_temp", "pressure"} {
		if v, ok := r.Values[k]; ok {
			t.Error("blank sensor gave", k, v)
		}
	}
	for name, lines := range weatherFrames {
		s := NewStore()
		for _, l := range lines {
			s.Line(l, now)
		}
		r := s.Read(mapAll, now)
		for k, want := range map[string]float64{"water_temp": 25.4, "air_temp": 27.1, "pressure": 1016} {
			if math.Abs(r.Values[k]-want) > 0.06 {
				t.Error(name, k, r.Values[k])
			}
		}
	}
}

var weatherFrames = map[string][]string{
	"130310": {"1 R 15fd0623 ff 9f 74 49 75 f8 03 ff"},
	"130311": {"1 R 15fd0723 ff c0 9f 74 ff 7f f8 03", "1 R 15fd0723 ff c1 49 75 ff 7f ff ff"},
	"130312": {"1 R 15fd0823 ff 00 00 9f 74 ff ff ff", "1 R 15fd0823 ff 00 01 49 75 ff ff ff", "1 R 15fd0a23 ff 00 00 c0 80 0f 00 ff"},
	"130316": {"1 R 15fd0c23 ff 00 00 36 8e 04 ff ff", "1 R 15fd0c23 ff 00 01 da 94 04 ff ff", "1 R 15fd0a23 ff 00 00 c0 80 0f 00 ff"},
}

func TestWindOffset(t *testing.T) {
	s, now := NewStore(), time.Now()
	for _, l := range simLines(t) {
		s.Line(l, now)
	}
	c := mapAll
	c.WindOffset = -30 // the simulated wind is 30° to starboard
	v := s.Read(c, now).Values
	if a := v["wind_app_angle"]; math.Min(a, 360-a) > 0.1 {
		t.Error("apparent angle", a)
	}
	a, b := 117/deg, 115/deg
	n, e := 10.5*knot*math.Cos(a)-13.1*math.Cos(b), 10.5*knot*math.Sin(a)-13.1*math.Sin(b)
	if math.Abs(v["wind_dir"]-norm(math.Atan2(e, n)*deg)) > 0.1 || math.Abs(v["wind_speed"]-math.Hypot(n, e)) > 0.1 {
		t.Error("true wind", v["wind_dir"], v["wind_speed"])
	}
}
