import type { VercelRequest, VercelResponse } from '@vercel/node'
import { google } from 'googleapis'
import { requireCrew } from '../_plaid.js'

// GMDSS and general equipment tests. The sheet is the single source of truth:
// each tab holds the log (A:F) and the schedule (H:N), including the formulas
// for last tested, next due and status.
const TABS: Record<string, string> = {
  gmdss: 'GMDSS Log',
  general: 'Equipment Test Log',
}
const FIRST_ROW = 5

const cleanEnv = (v?: string) => (v || '').trim().replace(/^['"]+|['"]+$/g, '')
const SHEET_ID = cleanEnv(process.env.SPREADSHEET_ID || process.env.GOOGLE_SHEET_ID || process.env.SHEET_ID)

function getSheets() {
  const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_KEY
  const credentials = keyJson
    ? JSON.parse(keyJson)
    : {
        client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        private_key: (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      }
  const auth = new google.auth.GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/spreadsheets'] })
  return google.sheets({ version: 'v4', auth })
}

const EPOCH = Date.UTC(1899, 11, 30)
const DAY = 86400000
const toIso = (v: unknown) =>
  typeof v === 'number' ? new Date(EPOCH + Math.floor(v) * DAY).toISOString().slice(0, 10) : ''
const toSerial = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - EPOCH) / DAY
const text = (v: unknown) => (v == null ? '' : String(v).trim())

// Wall-clock time in the spreadsheet's own time zone, as a sheet serial.
function nowSerial(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date())
  const p = (t: string) => Number(parts.find(x => x.type === t)?.value)
  return (Date.UTC(p('year'), p('month') - 1, p('day'), p('hour'), p('minute')) - EPOCH) / DAY
}

async function load(sheets: ReturnType<typeof getSheets>, tab: string) {
  const r = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SHEET_ID,
    ranges: [`'${tab}'!H${FIRST_ROW}:N40`, `'${tab}'!A${FIRST_ROW}:E`],
    valueRenderOption: 'UNFORMATTED_VALUE',
  })
  const [schedule, log] = (r.data.valueRanges || []).map(v => v.values || [])
  return {
    schedule: schedule.filter(s => text(s[0])).map(s => ({
      test: text(s[0]), frequency: text(s[1]), lastTested: toIso(s[2]), lastResult: text(s[3]),
      nextDue: toIso(s[4]), status: text(s[5]), howTo: text(s[6]),
    })),
    history: log.filter(l => text(l[1])).map((l, i) => ({
      i, date: toIso(l[0]), test: text(l[1]), result: text(l[2]), testedBy: text(l[3]), notes: text(l[4]),
    })).sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i).map(({ i, ...rest }) => rest),
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const tab = TABS[String(req.query.section || '')]
  if (!tab) return res.status(400).json({ error: 'Unknown test section' })
  if (!SHEET_ID) return res.status(500).json({ error: 'Server not configured' })
  res.setHeader('Cache-Control', 'no-store')

  try {
    const sheets = getSheets()
    if (req.method === 'GET') return res.status(200).json(await load(sheets, tab))
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
    if (!requireCrew(req, res)) return

    const { date, testedBy, results } = (req.body || {}) as {
      date?: string
      testedBy?: string
      results?: { test?: string; result?: string; notes?: string }[]
    }
    const by = text(testedBy).slice(0, 80)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Number.isFinite(toSerial(date!))) {
      return res.status(400).json({ error: 'Enter the test date' })
    }
    if (toSerial(date!) > Math.floor(Date.now() / DAY + 0.6) + -EPOCH / DAY) {
      return res.status(400).json({ error: 'The test date is in the future' })
    }
    if (!by) return res.status(400).json({ error: 'Enter who did the test' })
    if (!Array.isArray(results) || !results.length || results.length > 36) {
      return res.status(400).json({ error: 'Mark at least one test' })
    }
    const known = new Set((await load(sheets, tab)).schedule.map(s => s.test))
    for (const r of results) {
      if (!known.has(text(r.test))) return res.status(400).json({ error: `Test not in the schedule: ${text(r.test)}` })
      if (r.result !== 'Pass' && r.result !== 'Fail') return res.status(400).json({ error: 'Each test needs Pass or Fail' })
      if (r.result === 'Fail' && !text(r.notes)) return res.status(400).json({ error: `Add a note for the failed test: ${text(r.test)}` })
    }

    const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID, fields: 'properties.timeZone' })
    const logged = nowSerial(meta.data.properties?.timeZone || 'America/New_York')
    // RAW keeps free text from being read as a formula; dates go in as serials.
    await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: `'${tab}'!A4:F4`,
      valueInputOption: 'RAW',
      insertDataOption: 'OVERWRITE',
      requestBody: {
        values: results.map(r => [toSerial(date!), text(r.test), r.result, by, text(r.notes).slice(0, 500), logged]),
      },
    })
    try {
      return res.status(200).json({ ok: true, ...(await load(sheets, tab)) })
    } catch {
      return res.status(200).json({ ok: true }) // saved; the page reloads the list itself
    }
  } catch (error: any) {
    console.error('Equipment tests error:', error)
    return res.status(500).json({ error: 'Could not reach the test log', detail: error?.message || String(error) })
  }
}
