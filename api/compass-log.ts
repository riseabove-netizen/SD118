import type { VercelRequest, VercelResponse } from '@vercel/node'
import { google } from 'googleapis'
import { requireCrew, sheetsAuth } from './_plaid.js'

// Compass deviation log. Layout follows the printed Compass Error Logbook
// (A:O), then checks against the deviation card and autopilot (P:S). The
// current deviation card sits in U:V, so a new swing only needs a sheet edit.
const TAB = 'Compass Log'
const SHEET_ID = (process.env.SPREADSHEET_ID || process.env.GOOGLE_SHEET_ID || process.env.SHEET_ID || '')
  .trim().replace(/^['"]+|['"]+$/g, '')

const EPOCH = Date.UTC(1899, 11, 30)
const DAY = 86400000
const num = (v: unknown) => (typeof v === 'number' ? v : null)
const text = (v: unknown) => (v == null ? '' : String(v).trim())
const quoted = (v: string) => (v ? `'${v}` : '') // keeps text from being read as a formula

// Row formulas point at their own row, so an append needs no row number and a
// corrected reading on the sheet recalculates.
const c = (col: string) => `INDEX(${col}:${col},ROW())`
const wrap = (x: string) => `ROUND(MOD(${x}+180,360)-180,1)`
const FORMULAS = {
  gyroError: `=IF(COUNT(${c('F')},${c('G')})<2,"",${wrap(`${c('F')}-${c('G')}`)})`,
  trueCourse: `=ROUND(MOD(${c('I')}+N(${c('H')}),360),1)`,
  compassError: `=${wrap(`${c('J')}-${c('K')}`)}`,
  deviation: `=${wrap(`${c('L')}-${c('M')}`)}`,
  card: `=LET(m,MOD(${c('J')}-${c('M')},360),i,INT(m/10)+1,a,INDEX($V$5:$V$41,i),b,INDEX($V$5:$V$41,i+1),ROUND(a+(b-a)*MOD(m,10)/10,1))`,
  difference: `=${wrap(`${c('N')}-${c('P')}`)}`,
  autopilot: `=IF(${c('R')}="","",${wrap(`${c('J')}-${c('R')}-${c('M')}`)})`,
}

async function load(sheets: ReturnType<typeof google.sheets>) {
  const r = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SHEET_ID,
    ranges: [`'${TAB}'!A5:S`, `'${TAB}'!V5:V41`, `'${TAB}'!V3`],
    valueRenderOption: 'UNFORMATTED_VALUE',
  })
  const [log, card, title] = (r.data.valueRanges || []).map(v => v.values || [])
  return {
    cardTitle: text(title[0]?.[0]),
    card: card.map(x => Number(x[0]) || 0),
    history: log.filter(x => typeof x[0] === 'number').map((x, i) => ({
      i,
      at: new Date(Math.round((EPOCH + (x[0] + (num(x[1]) || 0)) * DAY) / 60000) * 60000).toISOString(),
      latitude: text(x[2]), longitude: text(x[3]), body: text(x[4]),
      gyroError: num(x[7]), trueCourse: num(x[9]), compassCourse: num(x[10]),
      variation: num(x[12]), deviation: num(x[13]), signature: text(x[14]),
      cardDeviation: num(x[15]), difference: num(x[16]), autopilotDeviation: num(x[18]),
    })).sort((a, b) => b.at.localeCompare(a.at) || b.i - a.i).map(({ i, ...rest }) => rest),
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (!SHEET_ID) return res.status(500).json({ error: 'Server not configured' })
  try {
    const sheets = google.sheets({ version: 'v4', auth: sheetsAuth(true) })
    if (req.method === 'GET') return res.status(200).json(await load(sheets))
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
    if (!requireCrew(req, res)) return

    const b = (req.body || {}) as Record<string, unknown>
    const bad = (error: string) => res.status(400).json({ error })
    const heading = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 360
    const optional = (v: unknown) => v == null || heading(v)

    const at = Date.parse(text(b.at))
    if (!Number.isFinite(at)) return bad('Enter the date and time')
    if (at > Date.now() + 10 * 60000) return bad('The date and time are in the future')
    if (!/^\d{1,2}°\d{2}\.\d{3}'[NS]$/.test(text(b.latitude))) return bad('Check the latitude')
    if (!/^\d{1,3}°\d{2}\.\d{3}'[EW]$/.test(text(b.longitude))) return bad('Check the longitude')
    if (!heading(b.gyroCourse)) return bad('Enter the satellite compass heading')
    if (!heading(b.compassCourse)) return bad('Enter the steering compass heading')
    if (typeof b.variation !== 'number' || Math.abs(b.variation) > 90) return bad('Check the variation')
    if (!optional(b.trueBearing) || !optional(b.gyroBearing) || !optional(b.autopilot)) return bad('Headings and bearings run from 0 to 360')
    if ((b.trueBearing == null) !== (b.gyroBearing == null)) return bad('Enter both bearings, or leave both empty')
    const signature = text(b.signature).slice(0, 80)
    if (!signature) return bad('Enter your name')

    const serial = (at - EPOCH) / DAY
    const F = FORMULAS
    await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: `'${TAB}'!A4:S4`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'OVERWRITE',
      requestBody: {
        values: [[
          Math.floor(serial), serial % 1, quoted(text(b.latitude)), quoted(text(b.longitude)),
          quoted(text(b.body).slice(0, 80)), b.trueBearing ?? '', b.gyroBearing ?? '', F.gyroError,
          b.gyroCourse, F.trueCourse, b.compassCourse, F.compassError, b.variation, F.deviation,
          quoted(signature), F.card, F.difference, b.autopilot ?? '', F.autopilot,
        ]],
      },
    })
    try {
      return res.status(200).json({ ok: true, ...(await load(sheets)) })
    } catch {
      return res.status(200).json({ ok: true }) // saved; the page reloads the list itself
    }
  } catch (error: any) {
    console.error('Compass log error:', error)
    return res.status(500).json({ error: 'Could not reach the compass log', detail: error?.message || String(error) })
  }
}
