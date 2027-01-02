import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getCache } from '@vercel/functions'
import geomagnetism from 'geomagnetism'
import { google } from 'googleapis'
import { requireAdmin, requireCrew, sheetsAuth } from './_plaid.js'

// Link between the NMEA program on the boat's Windows computer and the running
// log. The computer calls out every few seconds (poll), so the boat's router
// needs no open ports. Opening the running log leaves a request in the cache,
// and the computer answers it with a fresh reading. Ten-minute records go to
// the "NMEA Log" tab.
const TAB = 'NMEA Log'
// Set to true to stop saving records. Also set NMEA_PAUSED in src/lib/nmea.ts.
// Records sent meanwhile are dropped, so the program does not queue them.
const PAUSED = false
const SHEET_ID = (process.env.SPREADSHEET_ID || process.env.GOOGLE_SHEET_ID || process.env.SHEET_ID || '')
  .trim().replace(/^['"]+|['"]+$/g, '')
const EPOCH = Date.UTC(1899, 11, 30)
const DAY = 86400000

type Values = Record<string, number>
type Raw = { at?: unknown; tzOffsetMin?: unknown; values?: unknown }
/** `fields` fill the running log. `boat` is everything the network sent, for the compass log and the admin page. */
export type Reading = { at: string; fields: Record<string, string>; boat: Record<string, string | number> }

// [key, decimals, lowest, highest]. Anything outside is a faulty sensor, not a reading.
const ENGINE: [string, number, number, number][] = [
  ['engine_hours', 1, 0, 200000], ['rpm', 0, 0, 5000], ['fuel_rate', 0, 0, 2000],
  ['coolant_temp', 0, -40, 200], ['trans_oil_temp', 0, -40, 250], ['oil_press', 0, 0, 2000],
  ['oil_temp', 0, -40, 250], ['trans_oil_press', 0, 0, 6500], ['fuel_temp', 0, -40, 200],
  ['fuel_pressure', 0, 0, 6500], ['engine_load', 0, 0, 125], ['coolant_level', 0, 0, 1],
  ['battery_voltage', 1, 0, 60], ['exhaust_temp_l', 0, -40, 1000], ['exhaust_temp_r', 0, -40, 1000],
  ['inlet_manifold_temp', 0, -40, 300],
]
const WEATHER: [string, number, number, number][] = [['water_temp', 1, -5, 45], ['air_temp', 1, -40, 60], ['pressure', 0, 850, 1100]]
const GEN = ['none', 'port', 'starboard', 'both']
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']

const turn = (a: number) => ((a % 360) + 360) % 360
function offBow(a: number): string {
  const r = Math.round(a > 180 ? 360 - a : a)
  return `${r}°${r === 0 || r === 180 ? '' : a > 180 ? ' port' : ' stbd'}`
}
const round = (v: number, d: number) => Number(v.toFixed(d))
function dm(v: number, hemi: string, width: number): string {
  const t = Math.round(Math.abs(v) * 60000)
  return `${String(Math.floor(t / 60000)).padStart(width, '0')}°${((t % 60000) / 1000).toFixed(3).padStart(6, '0')}'${v < 0 ? hemi[1] : hemi[0]}`
}

/** Checks one snapshot and turns it into the units and wording of the running log. */
function clean(raw: Raw) {
  const at = typeof raw?.at === 'string' ? Date.parse(raw.at) : NaN
  if (!Number.isFinite(at) || Math.abs(Date.now() - at) > 400 * DAY || at > Date.now() + DAY) return null
  const v = (raw.values && typeof raw.values === 'object' ? raw.values : {}) as Values
  const get = (k: string, lo: number, hi: number): number | null =>
    typeof v[k] === 'number' && v[k] >= lo && v[k] <= hi ? v[k] : null

  const lat = get('lat', -90, 90), lon = get('lon', -180, 180)
  const out: Record<string, number | string | null> = {
    latitude: lat != null && lon != null ? dm(lat, 'NS', 2) : null,
    longitude: lat != null && lon != null ? dm(lon, 'EW', 3) : null,
  }
  // The log keeps COG in degrees magnetic; GPS units normally send true.
  let cog = get('cog_mag', 0, 360)
  const cogTrue = get('cog_true', 0, 360)
  if (cog == null && cogTrue != null) {
    let variation = get('variation', -90, 90)
    if (variation == null && lat != null && lon != null) {
      try { variation = geomagnetism.model(new Date(at)).point([lat, lon]).decl } catch { /* stays blank */ }
    }
    if (variation != null) cog = cogTrue - variation
  }
  const sog = get('sog', 0, 60)
  // A boat that is not moving has no course.
  out.cog = cog != null && sog != null && sog >= 0.5 ? Math.round(turn(cog)) % 360 : null
  out.sog = sog != null ? round(sog, 1) : null
  const heading = get('heading_true', 0, 360)
  out.heading = heading != null ? Math.round(heading) % 360 : null
  const depth = get('depth', 0, 12000)
  out.depth = depth != null ? round(depth, 1) : null
  const ws = get('wind_speed', 0, 200), wd = get('wind_dir', 0, 360)
  out.windSpeed = ws != null && wd != null ? Math.round(ws) : null
  out.windDir = ws != null && wd != null ? Math.round(wd) % 360 : null
  // Apparent wind: what the masthead feels, with the angle off the bow.
  const as = get('wind_app_speed', 0, 200), aa = get('wind_app_angle', 0, 360)
  out.appWindSpeed = as != null && aa != null ? round(as, 1) : null
  out.appWindAngle = as != null && aa != null ? offBow(aa) : null
  for (const [k, d, lo, hi] of WEATHER) {
    const x = get(k, lo, hi)
    out[k] = x != null ? round(x, d) : null
  }
  for (const k of ['fuel_daily', 'fuel_aft', 'fuel_fwd']) {
    const x = get(k, 0, 100000)
    out[k] = x != null ? Math.round(x) : null
  }
  const gen = get('gen_running', 0, 3)
  out.gen_running = gen != null ? GEN[gen] ?? null : null
  for (const k of ['gen_port_hours', 'gen_stbd_hours']) {
    const x = get(k, 0, 200000)
    out[k] = x != null ? round(x, 1) : null
  }
  for (const side of ['port', 'stbd']) for (const [k, d, lo, hi] of ENGINE) {
    const x = get(`${side}_${k}`, lo, hi)
    out[`${side}_${k}`] = x != null ? round(x, d) : null
    if (k === 'coolant_level') out[`${side}_${k}`] = v[`${side}_coolant_low`] === 1 ? 'LOW' : null
  }
  const tz = typeof raw.tzOffsetMin === 'number' && Math.abs(raw.tzOffsetMin) <= 840 ? raw.tzOffsetMin : 0
  return { at, tz, out, headingTrue: heading != null ? round(heading, 1) % 360 : null }
}
type Clean = NonNullable<ReturnType<typeof clean>>

/** The fields the running log form can take. */
function forForm({ at, out, headingTrue }: Clean): Reading {
  const fields: Record<string, string> = {}
  for (const [k, v] of Object.entries(out)) {
    if (v == null || ['heading', 'depth', 'windSpeed', 'windDir', 'appWindSpeed', 'appWindAngle',
      'water_temp', 'air_temp', 'pressure', 'gen_port_hours', 'gen_stbd_hours'].includes(k)) continue
    fields[k] = String(v)
  }
  if (typeof out.windSpeed === 'number' && typeof out.windDir === 'number') {
    fields.wind = `${out.windSpeed}kt ${POINTS[Math.round(out.windDir / 22.5) % 16]}`
  }
  const boat: Reading['boat'] = {}
  for (const [k, v] of Object.entries({ ...out, heading: headingTrue })) if (v != null) boat[k] = v
  return { at: new Date(at).toISOString(), fields, boat }
}

const COLUMNS = ['latitude', 'longitude', 'cog', 'sog', 'heading', 'depth', 'windSpeed', 'windDir',
  'appWindSpeed', 'appWindAngle', 'water_temp', 'air_temp', 'pressure',
  'fuel_daily', 'fuel_aft', 'fuel_fwd', 'gen_running', 'gen_port_hours', 'gen_stbd_hours',
  ...ENGINE.flatMap(([k]) => [`port_${k}`, `stbd_${k}`])]
const serial = (ms: number) => Math.round((ms - EPOCH) / 1000) / 86400
function toRow({ at, tz, out }: Clean) {
  const local = serial(at + tz * 60000)
  return [Math.floor(local), local % 1, serial(at), ...COLUMNS.map(k => out[k] ?? '')]
}

async function save(records: Clean[]) {
  const sheets = google.sheets({ version: 'v4', auth: sheetsAuth(true) })
  // A record is sent again if the connection dropped before the answer came back.
  const r = await sheets.spreadsheets.get({
    spreadsheetId: SHEET_ID, ranges: [`'${TAB}'!C5:C`],
    fields: 'sheets(properties(sheetId),data(rowData(values(effectiveValue))))',
  })
  const tab = r.data.sheets?.[0]
  const sheetId = tab?.properties?.sheetId
  if (sheetId == null) throw new Error(`Tab "${TAB}" not found`)
  const second = (s: number) => Math.round(s * 86400)
  const have = new Set((tab?.data?.[0]?.rowData || []).map(x => second(x.values?.[0]?.effectiveValue?.numberValue ?? 0)))
  const rows = records.map(toRow).filter(x => {
    const k = second(x[2] as number)
    return !have.has(k) && !!have.add(k)
  })
  if (rows.length) {
    // Not values.append: the two-row merged header makes it write over row 4.
    const line = { style: 'SOLID', colorStyle: { rgbColor: { red: 0.85, green: 0.85, blue: 0.85 } } }
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SHEET_ID,
      requestBody: { requests: [
        { appendCells: { sheetId, fields: 'userEnteredValue', rows: rows.map(x => ({
          values: x.map(v => v === '' ? {} : { userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: String(v) } }),
        })) } },
        { updateBorders: { range: { sheetId, startRowIndex: 4, startColumnIndex: 0, endColumnIndex: COLUMNS.length + 3 },
          innerHorizontal: line, innerVertical: line, bottom: line, left: line, right: line } },
      ] },
    })
  }
  return rows.length
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (!requireCrew(req, res)) return
  const op = String(req.query.op || '')
  const body = (req.body || {}) as Record<string, any>
  const cache = getCache({ namespace: 'nmea' })
  const now = Date.now()
  try {
    if (req.method === 'GET' && op === 'answer') {
      const live = await cache.get('live') as { savedAt: number; reading: Reading } | null
      const fresh = !!live && live.savedAt >= Number(req.query.since || 0)
      return res.status(200).json({ fresh, savedAt: live?.savedAt ?? null, now, reading: live?.reading ?? null })
    }
    if (req.method === 'GET' && op === 'status') {
      if (!requireAdmin(req, res)) return
      const [beat, recorded] = await Promise.all([cache.get('beat'), cache.get('recorded')])
      return res.status(200).json({ now, paused: PAUSED, beat: beat ?? null, recorded: recorded ?? null })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

    if (op === 'request') {
      const beat = await cache.get('beat') as { at: number; bus: boolean } | null
      await cache.set('request', { id: `${now}-${Math.random().toString(36).slice(2, 8)}`, at: now }, { ttl: 120 })
      return res.status(200).json({ since: now, online: !!beat && now - beat.at < 150000, bus: !!beat?.bus })
    }
    if (op === 'poll') {
      if (body.heartbeat) await cache.set('beat', { at: now, bus: !!body.bus }, { ttl: 3600 })
      const r = await cache.get('request') as { id: string; at: number } | null
      return res.status(200).json({ request: r && now - r.at < 60000 ? r.id : '' })
    }
    if (op === 'reading') {
      const c = clean(body.reading)
      if (!c) return res.status(400).json({ error: 'The reading has no valid time' })
      await cache.set('live', { savedAt: now, reading: forForm(c) }, { ttl: 3600 })
      await cache.set('beat', { at: now, bus: !!body.bus }, { ttl: 3600 })
      return res.status(200).json({ ok: true })
    }
    if (op === 'record') {
      if (PAUSED) return res.status(200).json({ saved: 0, paused: true })
      if (!SHEET_ID) return res.status(500).json({ error: 'Server not configured' })
      if (!Array.isArray(body.records) || !body.records.length || body.records.length > 50) return res.status(400).json({ error: 'Send 1 to 50 records' })
      const good = body.records.map(clean).filter((x): x is Clean => !!x)
      if (!good.length) return res.status(400).json({ error: 'The records have no valid time' })
      const saved = await save(good)
      await cache.set('recorded', { at: Math.max(...good.map(x => x.at)) }, { ttl: 7 * 86400 })
      return res.status(200).json({ saved })
    }
    return res.status(400).json({ error: 'Unknown request' })
  } catch (e) {
    console.error('nmea', op, e)
    return res.status(500).json({ error: 'The NMEA link failed. Try again.' })
  }
}
