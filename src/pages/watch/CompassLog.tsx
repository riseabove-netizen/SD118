import React, { useCallback, useEffect, useRef, useState } from 'react'
import geomagnetism from 'geomagnetism'
import { Link } from 'wouter'
import { MenuLayout } from '@/components/MenuLayout'
import { getCrewName, getToken, isViewer } from '@/lib/auth'
import { NMEA_PAUSED, useNmea, type NmeaReading } from '@/lib/nmea'
import { useGeolocation } from '@/lib/useGeolocation'

interface Row {
  at: string; latitude: string; longitude: string; body: string
  gyroError: number | null; trueCourse: number | null; compassCourse: number | null
  variation: number | null; deviation: number | null; signature: string
  cardDeviation: number | null; difference: number | null; autopilotDeviation: number | null
}
interface LogData { cardTitle: string; card: number[]; history: Row[] }

const CARD_LIMIT = 3 // degrees from the card before we ask for a repeat

async function request(body?: unknown): Promise<Partial<LogData>> {
  const res = await fetch('/api/compass-log', body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() || ''}` },
    body: JSON.stringify(body),
  } : undefined)
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Error('Your sign-in has expired. Sign in again to save.')
  if (!res.ok) throw new Error(data.error || 'Could not reach the compass log')
  return data
}

const utcNow = () => new Date().toISOString().slice(0, 16)
const round = (n: number) => Math.round(n * 10) / 10
const signed = (n: number) => round(((((n + 180) % 360) + 360) % 360) - 180)
const eastWest = (n: number | null) =>
  n == null ? '' : round(n) === 0 ? '0°' : `${Math.abs(round(n)).toFixed(1)}° ${n > 0 ? 'E' : 'W'}`
const degrees = (n: number | null) => (n == null ? '' : `${n.toFixed(1).padStart(5, '0')}°`)

function toNumber(s: string): number | null {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() && Number.isFinite(n) ? n : null
}
function toHeading(s: string): number | null {
  const n = toNumber(s)
  return n != null && n >= 0 && n <= 360 ? n : null
}

// Accepts "25 04.965 N", "25°04.965'N" or "N 25.08275".
function parseCoord(s: string, hemispheres: 'NS' | 'EW'): number | null {
  const letter = s.toUpperCase().match(new RegExp(`[${hemispheres}]`))?.[0]
  const parts = (s.replace(/,/g, '.').match(/\d+(\.\d+)?/g) || []).map(Number)
  if (!letter || !parts.length || parts.length > 3 || parts.slice(1).some(p => p >= 60)) return null
  const value = parts[0] + (parts[1] || 0) / 60 + (parts[2] || 0) / 3600
  if (value > (hemispheres === 'NS' ? 90 : 180)) return null
  return letter === 'S' || letter === 'W' ? -value : value
}
function formatCoord(value: number, hemispheres: 'NS' | 'EW'): string {
  const thousandths = Math.round(Math.abs(value) * 60000)
  const deg = Math.floor(thousandths / 60000)
  const min = ((thousandths % 60000) / 1000).toFixed(3).padStart(6, '0')
  return `${String(deg).padStart(2, '0')}°${min}'${hemispheres[value < 0 ? 1 : 0]}`
}

function modelVariation(lat: number, lon: number, at: string): number | null {
  try { return round(geomagnetism.model(new Date(`${at}Z`)).point([lat, lon]).decl) } catch { return null }
}

function cardDeviation(card: number[], magnetic: number): number | null {
  if (card.length < 37) return null
  const m = ((magnetic % 360) + 360) % 360
  const i = Math.floor(m / 10)
  return round(card[i] + (card[i + 1] - card[i]) * (m % 10) / 10)
}

const INPUT = 'w-full min-w-0 bg-background border border-border rounded-lg px-3 py-2 text-base focus:border-primary focus:outline-none'
const TH = 'text-left px-3 py-2 font-medium text-muted-foreground border-b border-border'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm min-w-0">
      <span className="block mb-1 text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card overflow-hidden">
      <h3 className="px-4 py-3 border-b border-border bg-secondary/30 font-semibold text-base">{title}</h3>
      {children}
    </section>
  )
}

function Instrument({ image, name, where, value, onChange, onFocus, placeholder }: {
  image: string; name: string; where: string; value: string; onChange: (v: string) => void; onFocus?: () => void; placeholder: string
}) {
  return (
    <label className="flex items-center gap-4">
      <img src={`/assets/compass/${image}.jpg`} alt="" width={720} height={540} className="w-[46%] max-w-64 h-auto rounded-lg border border-border flex-shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block font-medium">{name}</span>
        <span className="block text-sm text-muted-foreground">{where}</span>
        <input inputMode="decimal" aria-label={name} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} onFocus={onFocus} className={`${INPUT} mt-2 max-w-40`} />
      </span>
    </label>
  )
}

// Position handed over by the running log. Both halves or neither, so a logged
// latitude is never paired with this device's longitude.
function fromRunningLog(): { lat: string; lon: string } | null {
  const log = window.history.state?.runningLog
  if (!log) return null
  const show = (v: unknown, h: 'NS' | 'EW') => {
    const s = String(v ?? '').trim()
    const n = parseCoord(s, h)
    return n == null ? s : formatCoord(n, h)
  }
  const lat = show(log.latitude, 'NS'), lon = show(log.longitude, 'EW')
  return lat && lon ? { lat, lon } : { lat: '', lon: '' }
}

const EMPTY = { satellite: '', steering: '', autopilot: '', body: '', trueBearing: '', gyroBearing: '' }

export function CompassLogPage() {
  const geo = useGeolocation()
  const [data, setData] = useState<LogData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [at, setAt] = useState(utcNow())
  const [handover] = useState(fromRunningLog)
  const [lat, setLat] = useState(handover?.lat || '')
  const [lon, setLon] = useState(handover?.lon || '')
  const [form, setForm] = useState(EMPTY)
  const [manualVar, setManualVar] = useState<{ value: string; side: 'E' | 'W' } | null>(null)
  const [signature, setSignature] = useState(getCrewName() || '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(() => {
    setLoadError('')
    return request().then(d => setData(d as LogData)).catch(e => setLoadError(e.message))
  }, [])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!geo.position) return
    const { lat: gLat, lon: gLon } = geo.position
    setLat(v => v || formatCoord(gLat, 'NS'))
    setLon(v => v || formatCoord(gLon, 'EW'))
  }, [geo.position])

  // Heading, time and position from the boat. Typed values stay unless Read Data
  // is tapped, and the running log's position stays until then too.
  const nmea = useNmea('ask')
  const typed = useRef(new Set<string>())
  const wanted = useRef<'auto' | 'button'>('auto')
  const [boat, setBoat] = useState<{ at: number; heading: number | null } | null>(null)
  const [steeredAt, setSteeredAt] = useState(0)
  const fill = (r: NmeaReading, all: boolean) => {
    const free = (k: string) => all || !typed.current.has(k)
    const b = r.boat || {}
    const heading = typeof b.heading === 'number' ? b.heading : null
    const useHeading = heading != null && free('satellite')
    if (useHeading) {
      typed.current.delete('satellite')
      setForm(f => ({ ...f, satellite: heading.toFixed(1).padStart(5, '0') }))
    }
    if (free('at')) setAt(new Date(r.at).toISOString().slice(0, 16))
    const la = parseCoord(String(b.latitude ?? ''), 'NS'), lo = parseCoord(String(b.longitude ?? ''), 'EW')
    if (la != null && lo != null && (all || (!handover?.lat && free('position')))) {
      setLat(formatCoord(la, 'NS'))
      setLon(formatCoord(lo, 'EW'))
    }
    setBoat({ at: Date.now(), heading: useHeading ? heading : null })
  }
  useEffect(() => {
    if (nmea.state.phase !== 'live') return
    fill(nmea.state.reading, wanted.current === 'button')
    wanted.current = 'auto'
  }, [nmea.state])
  const asking = nmea.state.phase === 'asking'
  const readData = () => { setMessage(null); wanted.current = 'button'; nmea.ask() }
  // The two headings must be from the same moment, so read the boat again as
  // the steering compass is being entered.
  const steeringFocus = () => {
    if (boat?.heading != null && !form.steering && !asking && Date.now() - boat.at > 20000) { wanted.current = 'auto'; nmea.ask() }
  }
  const apart = boat?.heading != null && !typed.current.has('satellite') && form.steering && Math.abs(steeredAt - boat.at) > 60000

  const set = (patch: Partial<typeof EMPTY>) => { setMessage(null); setForm(f => ({ ...f, ...patch })) }

  const latitude = parseCoord(lat, 'NS')
  const longitude = parseCoord(lon, 'EW')
  const autoVar = latitude != null && longitude != null ? modelVariation(latitude, longitude, at) : null
  const varText = manualVar ? manualVar.value : autoVar == null ? '' : Math.abs(autoVar).toFixed(1)
  const varSide = manualVar ? manualVar.side : autoVar != null && autoVar > 0 ? 'E' : 'W'
  const varSize = toNumber(varText)
  const variation = varSize == null || varSize < 0 || varSize > 90 ? null : varSide === 'W' ? -varSize : varSize

  const gyro = toHeading(form.satellite)
  const compass = toHeading(form.steering)
  const autopilot = toHeading(form.autopilot)
  const trueBearing = toHeading(form.trueBearing)
  const gyroBearing = toHeading(form.gyroBearing)
  const gyroError = trueBearing != null && gyroBearing != null ? signed(trueBearing - gyroBearing) : null
  const trueCourse = gyro == null ? null : (gyro + (gyroError || 0) + 360) % 360
  const compassError = trueCourse == null || compass == null ? null : signed(trueCourse - compass)
  const deviation = compassError == null || variation == null ? null : signed(compassError - variation)
  const onCard = trueCourse == null || variation == null ? null : cardDeviation(data?.card || [], trueCourse - variation)
  const difference = deviation == null || onCard == null ? null : signed(deviation - onCard)

  const save = async () => {
    const problem = !at ? 'Enter the date and time.'
      : Date.parse(`${at}Z`) > Date.now() + 10 * 60000 ? 'The date and time are in the future. Use UTC.'
      : latitude == null ? 'Check the latitude. Include N or S.'
      : longitude == null ? 'Check the longitude. Include E or W.'
      : gyro == null ? 'Enter the satellite compass heading, from 0 to 360.'
      : compass == null ? 'Enter the steering compass heading, from 0 to 360.'
      : form.autopilot.trim() && autopilot == null ? 'Check the autopilot heading, from 0 to 360.'
      : variation == null ? 'Enter the variation.'
      : (form.trueBearing.trim() && trueBearing == null) || (form.gyroBearing.trim() && gyroBearing == null) ? 'Check the bearings, from 0 to 360.'
      : (trueBearing == null) !== (gyroBearing == null) ? 'Enter both bearings, or leave both empty.'
      : !signature.trim() ? 'Enter your name.' : ''
    if (problem) return setMessage({ ok: false, text: problem })
    setSaving(true)
    setMessage(null)
    try {
      const d = await request({
        at: `${at}:00Z`,
        latitude: formatCoord(latitude!, 'NS'), longitude: formatCoord(longitude!, 'EW'),
        gyroCourse: gyro, compassCourse: compass, autopilot, variation,
        body: form.body, trueBearing, gyroBearing, signature,
      })
      setMessage({ ok: true, text: `Saved. Deviation ${eastWest(deviation)}.` })
      setForm(EMPTY)
      typed.current.clear()
      setBoat(null)
      setAt(utcNow())
      if (d.history) setData(d as LogData)
      else await load()
    } catch (e: any) {
      setMessage({ ok: false, text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const history = data?.history || []
  const visible = expanded ? history : history.slice(0, 3)

  return (
    <MenuLayout title="Compass Deviation Log" showBack backHref="/watch">
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-bold">Compass deviation log</h2>
          <p className="text-xs text-muted-foreground mt-1">
            To be recorded often while cruising and after every major change of direction.
          </p>
        </div>

        {handover && !message?.ok && (
          <div role="status" className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold">Running log saved</p>
              <p className="text-sm text-muted-foreground">
                {handover.lat ? 'Its position is filled in below. Now read the steering compass.' : 'It had no full position. Check the one below.'}
              </p>
            </div>
            <Link href="/menu" className="min-h-11 flex items-center px-2 text-sm font-medium text-primary hover:underline">Skip</Link>
          </div>
        )}

        {!isViewer() && (
          <Card title="New reading">
            <div className="p-4 space-y-4">
              <p className="text-sm text-muted-foreground">Hold a steady course and read the instruments at the same moment.</p>
              {!NMEA_PAUSED && (
                <div className="space-y-2">
                  <button type="button" onClick={readData} disabled={asking} className="w-full h-12 rounded-lg border border-primary font-semibold hover:bg-secondary disabled:opacity-60">
                    {asking ? 'Reading the boat…' : 'Read Data'}
                  </button>
                  <p role="status" className={`text-sm ${apart ? 'text-amber-300' : 'text-muted-foreground'}`}>
                    {asking ? 'Getting the heading and position.'
                      : apart ? 'The two headings were taken more than a minute apart. Read both again.'
                      : nmea.state.phase === 'live' && boat ? (nmea.state.reading.boat?.heading == null
                        ? 'The boat sent no heading. Type it from the satellite compass.'
                        : `Read from the boat at ${nmea.state.reading.at.slice(11, 19)} UTC. Now read the steering compass.`)
                      : nmea.state.phase === 'idle' || nmea.state.phase === 'live' ? 'Fills the satellite compass heading, time and position from the boat.'
                      : nmea.state.phase === 'silent' ? 'The boat network is sending no data. Type the heading.'
                      : 'The computer on board did not answer. Type the heading, or try again.'}
                  </p>
                </div>
              )}
              <Instrument image="satellite-compass-display" name="Satellite compass" where="HDG, true" placeholder="049.6" value={form.satellite} onChange={v => { typed.current.add('satellite'); set({ satellite: v }) }} />
              <Instrument image="steering-compass-dome" name="Steering compass" where="At the white line" placeholder="024" value={form.steering} onFocus={steeringFocus} onChange={v => { if (!form.steering) setSteeredAt(Date.now()); set({ steering: v }) }} />
              <Instrument image="autopilot-display" name="Autopilot" where="Heading, M (optional)" placeholder="061" value={form.autopilot} onChange={v => set({ autopilot: v })} />
            </div>

            <div className="p-4 border-t border-border space-y-3">
              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <Field label="Date and time (UTC)">
                    <input type="datetime-local" value={at} onChange={e => { typed.current.add('at'); setAt(e.target.value) }} className={INPUT} />
                  </Field>
                </div>
                <button type="button" onClick={() => setAt(utcNow())} className="h-[42px] px-4 rounded-lg border border-border text-sm font-medium hover:bg-secondary">Now</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude"><input value={lat} placeholder="25 04.965 N" onChange={e => { typed.current.add('position'); setLat(e.target.value) }} className={INPUT} /></Field>
                <Field label="Longitude"><input value={lon} placeholder="77 13.218 W" onChange={e => { typed.current.add('position'); setLon(e.target.value) }} className={INPUT} /></Field>
              </div>
              {geo.error && !lat && <p className="text-sm text-muted-foreground">Location is off. Copy POSN from the autopilot.</p>}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Variation">
                  <input inputMode="decimal" value={varText} onChange={e => setManualVar({ value: e.target.value, side: varSide })} className={INPUT} />
                </Field>
                <Field label="East or west">
                  <select value={varSide} onChange={e => setManualVar({ value: varText, side: e.target.value as 'E' | 'W' })} className={INPUT}>
                    <option value="W">West</option>
                    <option value="E">East</option>
                  </select>
                </Field>
              </div>
              <p className="text-sm text-muted-foreground">
                {manualVar
                  ? <button type="button" onClick={() => setManualVar(null)} className="underline text-foreground">Use the value for this position</button>
                  : 'Filled in from the position and date. Change it if your chart differs.'}
              </p>
            </div>

            <details className="border-t border-border">
              <summary className="px-4 py-3 text-sm font-medium cursor-pointer">Add a bearing to check the satellite compass (optional)</summary>
              <div className="px-4 pb-4 space-y-3">
                <Field label="Body or landmark"><input value={form.body} maxLength={80} placeholder="Sun, or two marks in line" onChange={e => set({ body: e.target.value })} className={INPUT} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="True bearing"><input inputMode="decimal" value={form.trueBearing} onChange={e => set({ trueBearing: e.target.value })} className={INPUT} /></Field>
                  <Field label="Sat compass bearing"><input inputMode="decimal" value={form.gyroBearing} onChange={e => set({ gyroBearing: e.target.value })} className={INPUT} /></Field>
                </div>
              </div>
            </details>

            <div className="p-4 border-t border-border space-y-4">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                {([['Compass error', compassError], ['Deviation', deviation], ['Deviation on card', onCard], ['Difference from card', difference]] as const).map(([label, v]) => (
                  <div key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className={`text-lg font-semibold tabular-nums ${label === 'Difference from card' && v != null && Math.abs(v) >= CARD_LIMIT ? 'text-amber-300' : ''}`}>
                      {v == null ? '–' : eastWest(v)}
                    </dd>
                  </div>
                ))}
              </dl>
              {difference != null && Math.abs(difference) >= CARD_LIMIT && (
                <p className="text-sm text-amber-300">This is {CARD_LIMIT}° or more from the card. Steady the course, read again, and tell the captain if it stays the same.</p>
              )}
              <Field label="Signed by"><input value={signature} maxLength={80} onChange={e => setSignature(e.target.value)} className={INPUT} /></Field>
              {message && <p role="status" className={`text-sm ${message.ok ? 'text-green-400' : 'text-red-400'}`}>{message.text}</p>}
              <button onClick={save} disabled={saving || (asking && !!boat)} className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-semibold disabled:opacity-50">
                {saving ? 'Saving…' : 'Save reading'}
              </button>
            </div>
          </Card>
        )}

        {loadError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {loadError} <button onClick={load} className="underline font-medium">Try again</button>
          </div>
        )}

        {data && (
          <Card title="Previous readings">
            {history.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No readings logged yet.</p> : (
              <>
                <table className="w-full text-sm">
                  <thead className="bg-secondary/20">
                    <tr><th className={TH}>UTC</th><th className={TH}>Compass</th><th className={TH}>Deviation</th><th className={TH}>On card</th></tr>
                  </thead>
                  <tbody>
                    {visible.map((h, i) => (
                      <React.Fragment key={i}>
                        <tr className="align-top tabular-nums">
                          <td className="px-3 pt-2.5">{new Date(h.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })} {h.at.slice(11, 16)}</td>
                          <td className="px-3 pt-2.5">{degrees(h.compassCourse)}</td>
                          <td className="px-3 pt-2.5 font-semibold">{eastWest(h.deviation)}</td>
                          <td className={`px-3 pt-2.5 ${h.difference != null && Math.abs(h.difference) >= CARD_LIMIT ? 'text-amber-300' : ''}`}>{eastWest(h.cardDeviation)}</td>
                        </tr>
                        <tr className="border-b border-border last:border-b-0">
                          <td colSpan={4} className="px-3 pb-2.5 text-muted-foreground">
                            By {h.signature}
                            {expanded && (
                              <div>
                                {h.latitude} {h.longitude}. True {degrees(h.trueCourse)}, variation {eastWest(h.variation)}
                                {h.autopilotDeviation != null && `, autopilot deviation ${eastWest(h.autopilotDeviation)}`}
                                {h.gyroError != null && `, satellite compass error ${eastWest(h.gyroError)}${h.body ? ` (${h.body})` : ''}`}.
                              </div>
                            )}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
                <button onClick={() => setExpanded(v => !v)} aria-expanded={expanded} className="w-full px-4 py-3 border-t border-border text-sm font-medium hover:bg-secondary">
                  {expanded ? 'Show less' : `Show all readings in detail (${history.length})`}
                </button>
              </>
            )}
          </Card>
        )}

        {data && data.card.length > 0 && (
          <details className="rounded-xl border border-border bg-card">
            <summary className="px-4 py-3 font-semibold cursor-pointer">Deviation card</summary>
            <div className="px-4 pb-4">
              <p className="text-sm text-muted-foreground mb-3">{data.cardTitle}. Headings are magnetic.</p>
              <div className="columns-3 gap-4 text-sm tabular-nums">
                {data.card.map((d, i) => (
                  <div key={i} className="flex justify-between py-1 border-b border-border break-inside-avoid">
                    <span className="text-muted-foreground">{i * 10}°</span><span>{d === 0 ? '0' : `${Math.abs(d)}° ${d > 0 ? 'E' : 'W'}`}</span>
                  </div>
                ))}
              </div>
            </div>
          </details>
        )}
      </div>
    </MenuLayout>
  )
}
