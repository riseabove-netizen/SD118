import React, { useEffect, useRef, useState } from 'react'
import { MenuLayout } from '@/components/MenuLayout'
import { getToken, isAdmin } from '@/lib/auth'
import { useNmea, type NmeaReading } from '@/lib/nmea'

type Status = { now: number; paused: boolean; beat: { at: number; bus: boolean } | null; recorded: { at: number } | null }
type Boat = NonNullable<NmeaReading['boat']>

const clock = (t: string | number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const day = (t: number) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
const deg = (v: unknown) => (v == null ? null : `${String(Math.round(Number(v)) % 360).padStart(3, '0')}°`)

const NAV: [string, (b: Boat) => string | null][] = [
  ['Latitude', b => b.latitude as string ?? null],
  ['Longitude', b => b.longitude as string ?? null],
  ['Heading, true', b => (b.heading == null ? null : `${Number(b.heading).toFixed(1).padStart(5, '0')}°`)],
  ['SOG', b => (b.sog == null ? null : `${b.sog} kt`)],
  ['COG, magnetic', b => deg(b.cog) ?? (b.sog != null && Number(b.sog) < 0.5 ? 'Not moving' : null)],
  ['Depth', b => (b.depth == null ? null : `${b.depth} m`)],
]
const WEATHER: [string, (b: Boat) => string | null][] = [
  ['True wind', b => (b.windSpeed == null ? null : `${b.windSpeed} kt from ${deg(b.windDir)}`)],
  ['Apparent wind', b => (b.appWindSpeed == null ? null : `${b.appWindSpeed} kt at ${b.appWindAngle}`)],
  ['Water temperature', b => (b.water_temp == null ? null : `${b.water_temp} °C`)],
  ['Air temperature', b => (b.air_temp == null ? null : `${b.air_temp} °C`)],
  ['Pressure', b => (b.pressure == null ? null : `${b.pressure} hPa`)],
]
const MACHINERY: [string, string, string][] = [
  ['gen_running', 'Generator running', ''], ['gen_port_hours', 'Port generator', 'h'], ['gen_stbd_hours', 'Starboard generator', 'h'],
  ['fuel_daily', 'Daily tank', 'L'], ['fuel_aft', 'Aft main tank', 'L'], ['fuel_fwd', 'FWD main tank', 'L'],
  ...([['rpm', 'RPM', ''], ['engine_hours', 'engine hours', 'h'], ['fuel_rate', 'fuel rate', 'L/h'], ['coolant_temp', 'coolant', '°C'],
    ['oil_temp', 'engine oil', '°C'], ['oil_press', 'engine oil', 'kPa'], ['trans_oil_temp', 'transmission oil', '°C'], ['trans_oil_press', 'transmission oil', 'kPa'],
    ['fuel_temp', 'fuel', '°C'], ['fuel_pressure', 'fuel', 'kPa'], ['engine_load', 'load', '%'], ['coolant_level', 'coolant level', ''], ['battery_voltage', 'battery', 'V'],
    ['exhaust_temp_l', 'exhaust left', '°C'], ['exhaust_temp_r', 'exhaust right', '°C'], ['inlet_manifold_temp', 'inlet manifold', '°C']] as const)
    .flatMap(([k, l, u]): [string, string, string][] => [[`port_${k}`, `Port ${l}`, u], [`stbd_${k}`, `Starboard ${l}`, u]]),
]

function Rows({ title, rows }: { title: string; rows: [string, string | null][] }) {
  return (
    <section className="rounded-xl border border-border bg-card overflow-hidden">
      <h3 className="px-4 py-3 border-b border-border bg-secondary/30 font-semibold text-base">{title}</h3>
      <dl className="divide-y divide-border">
        {rows.map(([label, v]) => (
          <div key={label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={`text-right tabular-nums ${v == null ? 'text-muted-foreground' : 'font-semibold'}`}>{v ?? 'Not sent'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function AdminNmeaPage() {
  return (
    <MenuLayout title="Boat Data" showBack backHref="/menu">
      {isAdmin() ? <BoatData /> : <p className="text-sm text-muted-foreground">Only admins can open this page.</p>}
    </MenuLayout>
  )
}

function BoatData() {
  const { state, ask } = useNmea('manual')
  const [status, setStatus] = useState<Status | null>(null)
  const [last, setLast] = useState<NmeaReading | null>(null)
  const [ping, setPing] = useState<{ ms: number | null; at: number } | null>(null)
  const [pinging, setPinging] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const busy = useRef(false)
  const open = useRef(true)

  const run = async (byHand = false) => {
    clearTimeout(timer.current)
    if (byHand) setPinging(true)
    if (busy.current) return // the answer on its way serves both
    busy.current = true
    const began = Date.now()
    const r = await ask()
    const ms = Date.now() - began
    const s = await fetch('/api/nmea?op=status', { headers: { Authorization: `Bearer ${getToken()}` } })
      .then(x => (x.ok ? x.json() : null)).catch(() => null)
    busy.current = false
    if (!open.current) return
    if (r) setLast(r)
    if (s) setStatus(s)
    setPing({ ms: r ? ms : null, at: Date.now() })
    setPinging(false)
    timer.current = setTimeout(next, 10000)
  }
  // Keeps itself up to date only while someone is looking at it.
  const next = () => { if (document.visibilityState === 'visible') run() }
  useEffect(() => {
    open.current = true
    run()
    document.addEventListener('visibilitychange', next)
    return () => { open.current = false; clearTimeout(timer.current); document.removeEventListener('visibilitychange', next) }
  }, [])

  const online = !!ping && ping.ms != null
  const boat = last?.boat || {}
  const machinery = MACHINERY.filter(([k]) => boat[k] != null).map(([k, l, u]): [string, string] => [l, `${boat[k]}${u ? ` ${u}` : ''}`])
  const title = !ping ? 'Contacting the computer' : online ? 'Computer online' : state.phase === 'silent' ? 'Computer online, no boat data' : state.phase === 'error' ? 'The app could not be reached' : 'Computer did not answer'
  const note = !ping ? 'This can take up to 15 seconds.'
    : online ? `Answered in ${(ping.ms! / 1000).toFixed(1)} seconds, at ${clock(ping.at)}.`
    : state.phase === 'silent' ? 'Check the gateway and its Wi-Fi.'
    : state.phase === 'error' ? 'Check the internet connection on this device.'
    : status?.beat ? `Last heard at ${day(status.beat.at)}. Check that it is on and has internet.` : 'Not heard from in the last hour. Check that it is on and has internet.'

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div role="status" className="flex items-start gap-3">
          <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${!ping ? 'bg-amber-400 animate-pulse' : online ? 'bg-emerald-400' : 'bg-red-500'}`} />
          <div>
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted-foreground">{note}</p>
          </div>
        </div>
        <button type="button" onClick={() => run(true)} disabled={pinging || !ping} className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-semibold disabled:opacity-50">
          {pinging || !ping ? 'Pinging…' : 'Ping Computer'}
        </button>
        <p className="text-sm text-muted-foreground">
          {!status ? '10-minute log: checking.'
            : status.paused ? '10-minute log: paused.'
            : status.recorded ? `10-minute log: last record ${day(status.recorded.at)}.` : '10-minute log: on, no record yet.'}
        </p>
      </section>
      {last && (
        <>
          <p className="text-sm text-muted-foreground">Reading taken at {clock(last.at)}. Updates every 10 seconds or so while this page is open.</p>
          <Rows title="Navigation" rows={NAV.map(([l, f]) => [l, f(boat)])} />
          <Rows title="Wind and weather" rows={WEATHER.map(([l, f]) => [l, f(boat)])} />
          {machinery.length ? <Rows title="Engines, generators and fuel" rows={machinery} />
            : <p className="text-sm text-muted-foreground">Nothing is coming from the engines, generators or fuel tanks yet.</p>}
        </>
      )}
    </div>
  )
}
