package main

import (
	"fmt"
	"math"
	"sort"
	"strings"
	"time"
)

// Reading is one snapshot in the units of the running log (°C, kPa, L/h, L, kt).
type Reading struct {
	At     string             `json:"at"`
	GPS    bool               `json:"gpsTime"`
	TZ     int                `json:"tzOffsetMin"`
	Values map[string]float64 `json:"values"`
	From   map[string]byte    `json:"-"`
	Warn   []string           `json:"warnings"`
}

var engineFields = []string{"engine_hours", "rpm", "fuel_rate", "coolant_temp", "trans_oil_temp", "oil_temp", "oil_press", "trans_oil_press", "fuel_pressure", "engine_load", "battery_voltage"}
var tempFields = []string{"port_exhaust_temp_l", "port_exhaust_temp_r", "stbd_exhaust_temp_l", "stbd_exhaust_temp_r", "port_fuel_temp", "stbd_fuel_temp", "port_inlet_manifold_temp", "stbd_inlet_manifold_temp"}
var tankFields = []string{"fuel_daily", "fuel_aft", "fuel_fwd"}

func norm(a float64) float64 { return math.Mod(math.Mod(a, 360)+360, 360) }

func (s *Store) Read(c Config, now time.Time) Reading {
	s.mu.Lock()
	defer s.mu.Unlock()
	r := Reading{Values: map[string]float64{}, From: map[string]byte{}, Warn: []string{}}
	set := func(k string, v float64, src byte) {
		if !math.IsNaN(v) && !math.IsInf(v, 0) {
			r.Values[k] = v
			r.From[k] = src
		}
	}
	at := now
	if o, _, ok := s.nav("time", now); ok {
		at = now.Add(time.Duration(o.V * float64(time.Second)))
		r.GPS = true
	}
	r.At = at.UTC().Format("2006-01-02T15:04:05Z")
	_, off := now.Zone()
	r.TZ = off / 60

	if o, src, ok := s.nav("pos", now); ok {
		set("lat", o.V, src)
		set("lon", o.V2, src)
	}
	variation, varSrc, haveVar := s.nav("var", now)
	if haveVar {
		set("variation", variation.V, varSrc)
	}
	sog, src, haveSog := s.nav("sog", now)
	if haveSog {
		set("sog", sog.V, src)
	}
	cogT := nan
	if o, src, ok := s.nav("cog", now); ok {
		if o.Ref == 0 {
			cogT = o.V
			set("cog_true", o.V, src)
		} else {
			set("cog_mag", o.V, src)
			if haveVar {
				cogT = norm(o.V + variation.V)
			}
		}
	}
	hdgT := nan
	// A satellite compass sends true heading. Prefer it to a magnetic sensor,
	// which still carries its own deviation after variation is applied.
	for _, x := range s.fresh("hdg", now) {
		if s.obs["hdg"][x].Ref == 0 {
			s.sticky["hdg"] = x
			break
		}
	}
	if o, src, ok := s.nav("hdg", now); ok {
		if o.Ref == 0 {
			hdgT = o.V
		} else if haveVar {
			hdgT = norm(o.V + variation.V)
		}
		set("heading_true", hdgT, src)
	}
	if o, src, ok := s.nav("depth", now); ok {
		set("depth", o.V, src)
	}
	for key, name := range map[string]string{"water": "water_temp", "air": "air_temp", "baro": "pressure"} {
		if o, src, ok := s.nav(key, now); ok {
			set(name, o.V, src)
		}
	}
	if o, src, ok := s.nav("wind/2", now); ok && !math.IsNaN(o.V) { // as the bow feels it
		set("wind_app_speed", o.V, src)
		set("wind_app_angle", norm(o.V2+c.WindOffset), src)
	}
	s.wind(set, c.WindOffset, now, hdgT, cogT, sog.V, haveSog, variation.V, haveVar)

	clash := map[string]bool{}
	for _, e := range []struct{ side, m, name string }{{"port_", "port_engine", "Port engine"}, {"stbd_", "stbd_engine", "Starboard engine"}} {
		for _, f := range engineFields {
			o, src, ok, cl := s.mapped("eng/", c.Map[e.m], "/"+f, now)
			if ok {
				set(e.side+f, o.V, src)
			}
			if cl {
				clash[e.name] = true
			}
		}
		if o, src, ok, _ := s.mapped("eng/", c.Map[e.m], "/coolant_low", now); ok && o.V == 1 {
			set(e.side+"coolant_low", 1, src)
		}
	}
	for _, g := range []struct{ side, m, name string }{{"gen_port", "gen_port", "Port generator"}, {"gen_stbd", "gen_stbd", "Starboard generator"}} {
		for _, f := range []string{"rpm", "engine_hours"} {
			o, src, ok, cl := s.mapped("eng/", c.Map[g.m], "/"+f, now)
			if ok {
				set(g.side+map[string]string{"rpm": "_rpm", "engine_hours": "_hours"}[f], o.V, src)
			}
			if cl {
				clash[g.name] = true
			}
		}
	}
	// A stopped generator's controller usually goes quiet, so silence counts as
	// stopped only when both are set up and the other one is being heard.
	pr, pok := r.Values["gen_port_rpm"]
	sr, sok := r.Values["gen_stbd_rpm"]
	if c.Map["gen_port"] != "" && c.Map["gen_stbd"] != "" && (pok || sok) && len(clash) == 0 {
		v := 0.0
		if pr > 300 {
			v++
		}
		if sr > 300 {
			v += 2
		}
		if v > 0 || (pok && sok) {
			r.Values["gen_running"] = v
		}
	}
	for _, f := range tankFields {
		o, src, ok, cl := s.mapped("tank/", c.Map[f], "", now)
		if ok {
			capL := c.Cap[f]
			if capL <= 0 {
				capL = o.V2
			}
			if capL > 0 {
				set(f, o.V*capL/100, src)
			} else {
				r.Warn = append(r.Warn, fmt.Sprintf("The sensor for %s sends a percentage only. Enter the tank size in Settings.", strings.ReplaceAll(f, "fuel_", "fuel tank ")))
			}
		}
		if cl {
			clash[f] = true
		}
	}
	for _, f := range tempFields {
		o, src, ok, cl := s.mapped("temp/", c.Map[f], "", now)
		if ok {
			set(f, o.V, src)
		}
		if cl {
			clash[f] = true
		}
	}
	var names []string
	for n := range clash {
		names = append(names, n)
	}
	sort.Strings(names)
	for _, n := range names {
		r.Warn = append(r.Warn, n+": two devices use the same number, so it is left blank. Pick the device in Settings.")
	}
	return r
}

// wind finds the true wind over the ground. Direction is where it blows from.
// offset corrects angles measured from the bow; compass directions are left alone.
func (s *Store) wind(set func(string, float64, byte), offset float64, now time.Time, hdgT, cogT, sog float64, haveSog bool, v float64, haveVar bool) {
	out := func(spd, dir float64, src byte) { set("wind_speed", spd, src); set("wind_dir", norm(dir), src) }
	if o, src, ok := s.nav("wind/0", now); ok {
		out(o.V, o.V2, src)
		return
	}
	if o, src, ok := s.nav("wind/1", now); ok && haveVar {
		out(o.V, o.V2+v, src)
		return
	}
	if math.IsNaN(hdgT) {
		return
	}
	if o, src, ok := s.nav("wind/3", now); ok {
		out(o.V, o.V2+offset+hdgT, src)
		return
	}
	if o, src, ok := s.nav("wind/2", now); ok && haveSog {
		if sog < 0.5 {
			cogT, sog = 0, 0
		}
		if math.IsNaN(cogT) {
			return
		}
		a, b := (o.V2+offset+hdgT)/deg, cogT/deg
		// wind "from" vector less the boat's own motion
		n := o.V*math.Cos(a) - sog*math.Cos(b)
		e := o.V*math.Sin(a) - sog*math.Sin(b)
		out(math.Hypot(n, e), math.Atan2(e, n)*deg, src)
	}
}
