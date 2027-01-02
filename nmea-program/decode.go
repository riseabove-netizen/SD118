package main

import (
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Obs is one decoded value from one device on the NMEA 2000 network.
type Obs struct {
	V, V2 float64 // V2 is used for pairs (lat/lon, cog/sog, speed/angle)
	Ref   int
	At    time.Time
}

type fastKey struct {
	pgn uint32
	src byte
}
type fastBuf struct {
	seq, next byte
	size      int
	data      []byte
}

type Store struct {
	mu        sync.Mutex
	obs       map[string]map[byte]Obs // key -> source address -> latest
	sticky    map[string]byte
	fast      map[fastKey]*fastBuf
	pgns      map[uint32]int
	lastFrame time.Time
	frames    int64
	not2000   time.Time // last time the gateway sent NMEA 0183 instead of RAW
}

func NewStore() *Store {
	return &Store{obs: map[string]map[byte]Obs{}, sticky: map[string]byte{}, fast: map[fastKey]*fastBuf{}, pgns: map[uint32]int{}}
}

// Line handles one RAW line: "17:33:21.107 R 19F51323 01 2F 30 70 00 2F 30 70".
func (s *Store) Line(line string, now time.Time) {
	line = strings.TrimSpace(line)
	if line == "" {
		return
	}
	if line[0] == '$' || line[0] == '!' {
		s.mu.Lock()
		s.not2000 = now
		s.mu.Unlock()
		return
	}
	f := strings.Fields(line)
	if len(f) < 4 || len(f) > 11 || f[1] != "R" {
		return
	}
	id, err := strconv.ParseUint(f[2], 16, 32)
	if err != nil {
		return
	}
	data, err := hex.DecodeString(strings.Join(f[3:], ""))
	if err != nil || len(data) != len(f)-3 {
		return
	}
	src := byte(id)
	pgn := uint32(id>>8) & 0x3FFFF
	if (pgn>>8)&0xFF < 240 {
		pgn &= 0x3FF00
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.lastFrame = now
	s.frames++
	s.pgns[pgn]++
	if pgn == 127489 || pgn == 129029 {
		if data = s.assemble(fastKey{pgn, src}, data); data == nil {
			return
		}
	}
	s.decode(pgn, src, data, now)
}

// assemble rebuilds multi-frame messages and drops any with a missing frame.
func (s *Store) assemble(k fastKey, d []byte) []byte {
	seq, frame := d[0]>>5, d[0]&31
	if frame == 0 {
		if len(d) < 3 {
			return nil
		}
		s.fast[k] = &fastBuf{seq: seq, next: 1, size: int(d[1]), data: append([]byte{}, d[2:]...)}
	} else {
		b := s.fast[k]
		if b == nil || b.seq != seq || b.next != frame {
			delete(s.fast, k)
			return nil
		}
		b.data = append(b.data, d[1:]...)
		b.next++
	}
	b := s.fast[k]
	if len(b.data) < b.size {
		return nil
	}
	delete(s.fast, k)
	return b.data[:b.size]
}

var nan = math.NaN()

// The top three codes of every NMEA 2000 number mean "not available",
// "out of range" and "reserved". They are never readings.
type rd []byte

func (d rd) has(o, n int) bool { return o+n <= len(d) }
func (d rd) u8(o int, k float64) float64 {
	if !d.has(o, 1) || d[o] >= 0xFD {
		return nan
	}
	return float64(d[o]) * k
}
func (d rd) i8(o int, k float64) float64 {
	if !d.has(o, 1) || int8(d[o]) >= 0x7D {
		return nan
	}
	return float64(int8(d[o])) * k
}
func (d rd) u16(o int, k float64) float64 {
	if !d.has(o, 2) {
		return nan
	}
	v := binary.LittleEndian.Uint16(d[o:])
	if v >= 0xFFFD {
		return nan
	}
	return float64(v) * k
}
func (d rd) i16(o int, k float64) float64 {
	if !d.has(o, 2) {
		return nan
	}
	v := int16(binary.LittleEndian.Uint16(d[o:]))
	if v >= 0x7FFD {
		return nan
	}
	return float64(v) * k
}
func (d rd) u24(o int, k float64) float64 {
	if !d.has(o, 3) {
		return nan
	}
	v := uint32(d[o]) | uint32(d[o+1])<<8 | uint32(d[o+2])<<16
	if v >= 0xFFFFFD {
		return nan
	}
	return float64(v) * k
}
func (d rd) u32(o int, k float64) float64 {
	if !d.has(o, 4) {
		return nan
	}
	v := binary.LittleEndian.Uint32(d[o:])
	if v >= 0xFFFFFFFD {
		return nan
	}
	return float64(v) * k
}
func (d rd) i32(o int, k float64) float64 {
	if !d.has(o, 4) {
		return nan
	}
	v := int32(binary.LittleEndian.Uint32(d[o:]))
	if v >= 0x7FFFFFFD {
		return nan
	}
	return float64(v) * k
}
func (d rd) i64(o int, k float64) float64 {
	if !d.has(o, 8) {
		return nan
	}
	v := int64(binary.LittleEndian.Uint64(d[o:]))
	if v >= 0x7FFFFFFFFFFFFFFD {
		return nan
	}
	return float64(v) * k
}

const deg = 180 / math.Pi
const knot = 3600.0 / 1852.0
const kelvin = -273.15

func (s *Store) put(key string, src byte, o Obs) {
	if math.IsNaN(o.V) {
		return
	}
	if s.obs[key] == nil {
		s.obs[key] = map[byte]Obs{}
	}
	s.obs[key][src] = o
}

func (s *Store) decode(pgn uint32, src byte, raw []byte, now time.Time) {
	d := rd(raw)
	if len(d) < 2 {
		return
	}
	one := func(key string, v float64) { s.put(key, src, Obs{V: v, At: now}) }
	gpsTime := func(day, sec float64) {
		if day > 18000 && sec >= 0 { // ignore receivers that have not got a fix yet
			one("time", day*86400+sec-float64(now.UnixMilli())/1000)
		}
	}
	position := func(lat, lon float64) {
		if math.Abs(lat) <= 90 && math.Abs(lon) <= 180 && (lat != 0 || lon != 0) {
			s.put("pos", src, Obs{V: lat, V2: lon, At: now})
		}
	}
	temp := func(source, inst byte, v float64) {
		one(fmt.Sprintf("temp/%d/%d", source, inst), v)
		if k := outside(source); k != "" {
			one(k, v)
		}
	}
	switch pgn {
	case 126992:
		gpsTime(d.u16(2, 1), d.u32(4, 1e-4))
	case 127250:
		if r := int(safe(d, 7) & 3); r < 2 {
			s.put("hdg", src, Obs{V: d.u16(1, 1e-4) * deg, Ref: r, At: now})
			one("var", d.i16(5, 1e-4)*deg)
		}
	case 127258:
		one("var", d.i16(4, 1e-4)*deg)
	case 127488:
		one(fmt.Sprintf("eng/%d/rpm", d[0]), d.u16(1, 0.25))
	case 127489:
		p := fmt.Sprintf("eng/%d/", d[0])
		one(p+"oil_press", d.u16(1, 0.1))
		one(p+"oil_temp", d.u16(3, 0.1)+kelvin)
		one(p+"coolant_temp", d.u16(5, 0.01)+kelvin)
		one(p+"battery_voltage", d.i16(7, 0.01))
		one(p+"fuel_rate", d.i16(9, 0.1))
		one(p+"engine_hours", d.u32(11, 1.0/3600))
		one(p+"fuel_pressure", d.u16(17, 1))
		if len(d) >= 22 && !(d[20] == 0xFF && d[21] == 0xFF) {
			one(p+"coolant_low", float64(d[20]>>6&1))
		}
		one(p+"engine_load", d.i8(24, 1))
	case 127493:
		p := fmt.Sprintf("eng/%d/", d[0])
		one(p+"trans_oil_press", d.u16(2, 0.1))
		one(p+"trans_oil_temp", d.u16(4, 0.1)+kelvin)
	case 127505:
		if d[0]>>4 < 15 {
			s.put(fmt.Sprintf("tank/%d/%d", d[0]>>4, d[0]&15), src, Obs{V: d.i16(1, 0.004), V2: d.u32(3, 0.1), At: now})
		}
	case 128267:
		dep, off := d.u32(1, 0.01), d.i16(5, 0.001)
		if !math.IsNaN(off) && off > 0 { // positive offset: transducer to waterline
			dep += off
		}
		one("depth", dep)
	case 129025:
		position(d.i32(0, 1e-7), d.i32(4, 1e-7))
	case 129026:
		if r := int(d[1] & 3); r < 2 {
			s.put("sog", src, Obs{V: d.u16(4, 0.01) * knot, At: now})
			s.put("cog", src, Obs{V: d.u16(2, 1e-4) * deg, Ref: r, At: now})
		}
	case 129029:
		gpsTime(d.u16(1, 1), d.u32(3, 1e-4))
		if len(d) > 31 && d[31]>>4 != 0 { // method 0 means no fix
			position(d.i64(7, 1e-16), d.i64(15, 1e-16))
		}
	case 130306:
		if r := int(safe(d, 5) & 7); r <= 4 {
			if a := d.u16(3, 1e-4) * deg; !math.IsNaN(a) {
				s.put(fmt.Sprintf("wind/%d", r), src, Obs{V: d.u16(1, 0.01) * knot, V2: a, At: now})
			}
		}
	case 130310:
		one("water", d.u16(1, 0.01)+kelvin)
		one("air", d.u16(3, 0.01)+kelvin)
		one("baro", d.u16(5, 1)) // hPa
	case 130311:
		if k := outside(d[1] & 63); k != "" {
			one(k, d.u16(2, 0.01)+kelvin)
		}
		one("baro", d.u16(6, 1))
	case 130312:
		temp(safe(d, 2), d[1], d.u16(3, 0.01)+kelvin)
	case 130314:
		if safe(d, 2) == 0 { // atmospheric, not water or oil pressure
			one("baro", d.i32(3, 0.001))
		}
	case 130316:
		temp(safe(d, 2), d[1], d.u24(3, 0.001)+kelvin)
	}
}

// outside names the two temperature sources that describe the weather.
func outside(source byte) string {
	switch source {
	case 0:
		return "water"
	case 1:
		return "air"
	}
	return ""
}

func safe(d rd, i int) byte {
	if i < len(d) {
		return d[i]
	}
	return 0xFF
}

func maxAge(key string) time.Duration {
	switch {
	case strings.HasPrefix(key, "tank/"), key == "var", key == "time":
		return 60 * time.Second
	case strings.HasPrefix(key, "temp/"), key == "water", key == "air", key == "baro":
		return 30 * time.Second
	}
	return 12 * time.Second
}

func (s *Store) fresh(key string, now time.Time) []byte {
	var out []byte
	for src, o := range s.obs[key] {
		if now.Sub(o.At) <= maxAge(key) {
			out = append(out, src)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i] < out[j] })
	return out
}

// nav returns a whole-boat value. Several GPS or compass units may send it, so
// it stays with one device until that device goes quiet.
func (s *Store) nav(key string, now time.Time) (Obs, byte, bool) {
	f := s.fresh(key, now)
	if len(f) == 0 {
		return Obs{}, 0, false
	}
	cur, ok := s.sticky[key]
	if ok {
		for _, x := range f {
			if x == cur {
				return s.obs[key][cur], cur, true
			}
		}
	}
	s.sticky[key] = f[0]
	return s.obs[key][f[0]], f[0], true
}

// mapped returns a value for a chosen instance ("0") or an instance from one
// device ("0@35"). Two devices using one instance is a clash, not a reading.
func (s *Store) mapped(prefix, choice, suffix string, now time.Time) (o Obs, src byte, ok, clash bool) {
	if choice == "" {
		return
	}
	inst, at, pinned := strings.Cut(choice, "@")
	key := prefix + inst + suffix
	f := s.fresh(key, now)
	if pinned {
		n, _ := strconv.Atoi(at)
		for _, x := range f {
			if int(x) == n {
				return s.obs[key][x], x, true, false
			}
		}
		return
	}
	if len(f) > 1 {
		return Obs{}, 0, false, true
	}
	if len(f) == 1 {
		return s.obs[key][f[0]], f[0], true, false
	}
	return
}
