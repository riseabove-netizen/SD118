import React from 'react'
import { createPortal } from 'react-dom'
import type { FireEqTable } from '@/data/fire-equipment-seed'

// One-page, print-only rendering of the Fire & Life Saving Appliances list.
// Rendered into a portal on <body> (sibling of #root) so that during print
// we can hide the whole app and show only this sheet. On screen it lives
// off-canvas so we can measure it and compute a fit-to-page zoom.

const DECK_LABEL: Record<string, string> = {
  lower: 'Lower Deck', main: 'Main Deck', upper: 'Upper Deck', sun: 'Sun Deck', all: 'All Decks',
}
const DECK_ORDER = ['lower', 'main', 'upper', 'sun', 'all']

// A4 landscape printable area with 8mm margins → 281 × 194 mm.
export const LSA_SHEET_WIDTH_MM = 281
export const LSA_SHEET_HEIGHT_MM = 194

export const LSA_PRINT_CSS = `
.lsa-print-root { position: fixed; left: -10000px; top: 0; visibility: hidden; pointer-events: none; }
@media print {
  @page { size: A4 landscape; margin: 8mm; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
  body.lsa-printing > *:not(.lsa-print-root) { display: none !important; }
  body.lsa-printing .lsa-print-root { position: static !important; left: auto !important; visibility: visible !important; }
}
.lsa-sheet { width: ${LSA_SHEET_WIDTH_MM}mm; box-sizing: border-box; background: #fff; color: #1a1a1a;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 7.4pt; line-height: 1.25;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.lsa-sheet * { box-sizing: border-box; }
.lsa-head { display: flex; align-items: flex-end; justify-content: space-between; padding-bottom: 2.2mm; border-bottom: 1.2mm solid #d32f2f; margin-bottom: 3mm; }
.lsa-kicker { font-size: 7pt; letter-spacing: .18em; text-transform: uppercase; color: #d32f2f; font-weight: 700; }
.lsa-title { font-size: 16pt; font-weight: 800; letter-spacing: -.01em; margin-top: .5mm; color: #111; }
.lsa-meta { text-align: right; font-size: 7pt; color: #555; line-height: 1.5; }
.lsa-meta b { color: #111; }
.lsa-body { display: grid; grid-template-columns: 1fr 2fr; gap: 4mm; align-items: start; }
.lsa-cols { column-count: 2; column-gap: 4mm; }
.lsa-block { break-inside: avoid; page-break-inside: avoid; margin: 0 0 3mm; border: .25mm solid #d9d9d9; border-radius: 1.2mm; overflow: hidden; }
.lsa-block-h { display: flex; align-items: center; justify-content: space-between; padding: 1.2mm 2mm; background: #1c1c1e; color: #fff; font-weight: 700; font-size: 7.8pt; border-left: 1.4mm solid #d32f2f; }
.lsa-block-h.lsa { border-left-color: #f57c00; }
.lsa-count { font-weight: 600; font-size: 6.6pt; color: #bbb; }
.lsa-sheet table { width: 100%; border-collapse: collapse; }
.lsa-sheet th { text-align: left; font-weight: 700; font-size: 6.3pt; text-transform: uppercase; letter-spacing: .04em; color: #555; background: #f1f1f1; padding: .9mm 1.4mm; border-bottom: .25mm solid #ccc; }
.lsa-sheet td { padding: .75mm 1.4mm; border-bottom: .2mm solid #ececec; vertical-align: top; }
.lsa-sheet tbody tr:nth-child(even) td { background: #fafafa; }
.lsa-sheet tbody tr:last-child td { border-bottom: none; }
.lsa-sheet tr.lsa-deck td { background: #fdecea !important; color: #b71c1c; font-weight: 700; font-size: 6.5pt; text-transform: uppercase; letter-spacing: .08em; padding: .6mm 1.4mm; }
.lsa-tag { font-weight: 700; color: #b71c1c; white-space: nowrap; }
.lsa-nowrap { white-space: nowrap; }
.lsa-muted { color: #aaa; }
.lsa-exp { color: #c62828; font-weight: 700; }
.lsa-soon { color: #e65100; font-weight: 700; }
.lsa-ok { color: #2e7d32; font-weight: 600; }
.lsa-foot { display: flex; justify-content: space-between; align-items: flex-end; gap: 6mm; margin-top: 1mm; padding-top: 2mm; border-top: .25mm solid #ccc; font-size: 6.6pt; color: #555; }
.lsa-legend span { margin-right: 4mm; }
.lsa-sign { display: flex; gap: 8mm; }
.lsa-sign div { width: 45mm; border-top: .25mm solid #888; padding-top: .8mm; text-align: center; }
`

// Parse "MM/YY", "MM/YYYY", "YYYY-MM(-DD)" or "DD/MM/YYYY" → end-of-validity date.
function parseExpiry(v: string): Date | null {
  const s = (v || '').trim()
  let m = /^(\d{1,2})\/(\d{2}|\d{4})$/.exec(s)
  if (m) {
    const mo = +m[1]; let y = +m[2]; if (y < 100) y += 2000
    if (mo < 1 || mo > 12) return null
    return new Date(y, mo, 0) // last day of that month
  }
  m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s)
  if (m) return m[3] ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(+m[1], +m[2], 0)
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  if (m) return new Date(+m[3], +m[2] - 1, +m[1])
  return null
}

function isDueColumn(col: string): boolean {
  return /expir|next|^service$/i.test(col.trim())
}

function dueClass(v: string): string {
  const d = parseExpiry(v)
  if (!d) return ''
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const days = (d.getTime() - now.getTime()) / 86400000
  if (days < 0) return 'lsa-exp'
  if (days <= 60) return 'lsa-soon'
  return ''
}

// "Leya Segui · 2026-12-01" → "L. Segui 01/12/26"
function shortChecked(v: string): string {
  const s = (v || '').trim()
  if (!s) return ''
  const [name, date] = s.split('·').map(x => x.trim())
  let n = name || ''
  const parts = n.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) n = `${parts[0][0]}. ${parts.slice(1).join(' ')}`
  let d = date || ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d)
  if (m) d = `${m[3]}/${m[2]}/${m[1].slice(2)}`
  return d ? `${n} ${d}` : n
}

function Cell({ col, value }: { col: string; value: string }) {
  const v = (value || '').trim()
  if (!v) return <span className="lsa-muted">—</span>
  if (/^last checked/i.test(col)) return <span className="lsa-nowrap">{shortChecked(v)}</span>
  if (/^pressure$/i.test(col)) {
    const ok = /✓|green|ok/i.test(v)
    return <span className={ok ? 'lsa-ok' : /red|low|✗/i.test(v) ? 'lsa-exp' : ''}>{v}</span>
  }
  if (isDueColumn(col)) return <span className={`lsa-nowrap ${dueClass(v)}`}>{v}</span>
  return <>{v}</>
}

// Drop columns that are blank in every row of a table (keeps the sheet compact).
function visibleCols(t: FireEqTable): number[] {
  return t.columns.map((_, i) => i).filter(i => t.rows.some(r => (r.values[i] || '').trim()))
}

export function LsaPrintSheet({
  tables, updatedAt, updatedBy, zoom,
}: { tables: FireEqTable[]; updatedAt: string | null; updatedBy: string | null; zoom: number }) {
  const fire = tables
    .filter(t => (t as any).category === 'fire')
    .sort((a, b) => DECK_ORDER.indexOf(a.deck) - DECK_ORDER.indexOf(b.deck))
  const lsa = tables.filter(t => (t as any).category !== 'fire')

  // Fire extinguishers: one merged table with deck sub-headers.
  const fireCols = fire[0]?.columns || []
  const fireVis = fireCols.map((_, i) => i).filter(i => fire.some(t => t.rows.some(r => (r.values[i] || '').trim())))
  const fireCount = fire.reduce((n, t) => n + t.rows.length, 0)

  const printed = new Date().toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })

  const sheet = (
    <div className="lsa-print-root" aria-hidden="true">
      <div className="lsa-sheet" style={{ zoom } as React.CSSProperties}>
        <div className="lsa-head">
          <div>
            <div className="lsa-kicker">M/Y Rise Above · ISM Safety</div>
            <div className="lsa-title">Fire &amp; Life Saving Appliances List</div>
          </div>
          <div className="lsa-meta">
            <div>Printed <b>{printed}</b></div>
            {updatedAt && (
              <div>Last updated <b>{new Date(updatedAt).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</b>{updatedBy ? ` by ${updatedBy}` : ''}</div>
            )}
          </div>
        </div>

        <div className="lsa-body">
          <div>
            {fire.length > 0 && (
              <div className="lsa-block">
                <div className="lsa-block-h"><span>Fire Extinguishers</span><span className="lsa-count">{fireCount} units</span></div>
                <table>
                  <thead><tr>{fireVis.map(i => <th key={i}>{fireCols[i]}</th>)}</tr></thead>
                  <tbody>
                    {fire.map(t => (
                      <React.Fragment key={t.id}>
                        <tr className="lsa-deck"><td colSpan={fireVis.length}>{DECK_LABEL[t.deck] || t.title}</td></tr>
                        {t.rows.map((r, ri) => (
                          <tr key={ri}>
                            {fireVis.map(i => (
                              <td key={i} className={i === 0 && fireCols[0] === '#' ? 'lsa-tag' : ''}>
                                <Cell col={fireCols[i]} value={r.values[i]} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lsa-cols">
            {lsa.map(t => {
              const vis = visibleCols(t)
              return (
                <div key={t.id} className="lsa-block">
                  <div className="lsa-block-h lsa">
                    <span>{t.title}</span>
                    {t.deck && t.deck !== 'all' && <span className="lsa-count">{DECK_LABEL[t.deck]}</span>}
                  </div>
                  <table>
                    <thead><tr>{vis.map(i => <th key={i}>{t.columns[i]}</th>)}</tr></thead>
                    <tbody>
                      {t.rows.map((r, ri) => (
                        <tr key={ri}>{vis.map(i => <td key={i}><Cell col={t.columns[i]} value={r.values[i]} /></td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>
        </div>

        <div className="lsa-foot">
          <div className="lsa-legend">
            <span><b className="lsa-exp">Red</b> = expired</span>
            <span><b className="lsa-soon">Orange</b> = due within 60 days</span>
            <span><b className="lsa-ok">Green</b> = gauge in range</span>
          </div>
          <div className="lsa-sign">
            <div>Checked by</div>
            <div>Master</div>
          </div>
        </div>
      </div>
    </div>
  )

  return createPortal(sheet, document.body)
}
