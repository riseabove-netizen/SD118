import { useCallback, useEffect, useRef, useState } from 'react'
import { canWrite, getToken } from './auth'

export type NmeaReading = { at: string; fields: Record<string, string>; boat?: Record<string, string | number> }
type Saved = { savedAt: number; reading: NmeaReading }
/** Set to true to stop asking the boat for readings. Also set PAUSED in api/nmea.ts. */
export const NMEA_PAUSED: boolean = false

export type NmeaState =
  | { phase: 'paused' | 'idle' }
  | { phase: 'asking' }
  | { phase: 'live' | 'old'; savedAt: number; reading: NmeaReading }
  | { phase: 'offline' | 'silent' | 'error' }

const KEY = 'nmeaReading'
const FRESH_MS = 5 * 60000

async function call(path: string, method: 'GET' | 'POST') {
  const r = await fetch(`/api/nmea?${path}`, { method, headers: { Authorization: `Bearer ${getToken()}` } })
  if (!r.ok) throw new Error(`NMEA link answered ${r.status}`)
  return r.json()
}

export const clearNmea = () => sessionStorage.removeItem(KEY)
function stored(): Saved | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Saved | null
    return s && Date.now() - s.savedAt < FRESH_MS ? s : null
  } catch { return null }
}

/**
 * Asks the boat's NMEA computer for a reading. The computer answers through this
 * app, so it works from any device with internet. `ask` does it as the page opens,
 * `reuse` first accepts a reading taken in the last five minutes, and `manual`
 * waits for the Read Data button.
 */
export function useNmea(mode: 'ask' | 'reuse' | 'manual') {
  const [state, setState] = useState<NmeaState>({ phase: NMEA_PAUSED ? 'paused' : mode === 'manual' || !canWrite() ? 'idle' : 'asking' })
  const run = useRef(0)
  /** Resolves with the reading if the boat answered, otherwise null. */
  const ask = useCallback(async (): Promise<NmeaReading | null> => {
    if (NMEA_PAUSED) return null
    const mine = ++run.current
    const show = (s: NmeaState) => { if (run.current === mine) setState(s) }
    show({ phase: 'asking' })
    try {
      const { since, online, bus } = await call('op=request', 'POST')
      let last: any = null
      const until = Date.now() + (online ? 25000 : 0)
      do {
        if (last) await new Promise(r => setTimeout(r, 1000))
        if (run.current !== mine) return null
        last = await call(`op=answer&since=${since}`, 'GET')
      } while (!last.fresh && Date.now() < until)
      const has = last.reading && Object.keys(last.reading.fields).length > 0
      if (last.fresh && has) {
        // Keep this device's clock: savedAt is only used to measure age here.
        const saved = { savedAt: Date.now(), reading: last.reading as NmeaReading }
        if (run.current === mine) sessionStorage.setItem(KEY, JSON.stringify(saved))
        show({ phase: 'live', ...saved })
        return saved.reading
      } else if (!last.fresh && has) {
        show({ phase: 'old', savedAt: Date.now() - (last.now - last.savedAt), reading: last.reading })
      } else show({ phase: online && (last.fresh || !bus) ? 'silent' : 'offline' })
    } catch { show({ phase: 'error' }) }
    return null
  }, [])
  useEffect(() => {
    if (NMEA_PAUSED) return clearNmea()
    if (mode === 'manual' || !canWrite()) return () => { run.current++ }
    const s = mode === 'reuse' ? stored() : null
    if (s) setState({ phase: 'live', ...s })
    else { clearNmea(); ask() }
    return () => { run.current++ }
  }, [ask, mode])
  return { state, ask }
}

/** Form values from a reading, with the date and time in this device's time zone. */
export function nmeaFields(r: NmeaReading): Record<string, string> {
  const d = new Date(r.at)
  const p = (n: number) => String(n).padStart(2, '0')
  return {
    ...r.fields,
    date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    time: `${p(d.getHours())}:${p(d.getMinutes())}`,
  }
}
