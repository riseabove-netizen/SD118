import React, { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { MenuLayout } from '@/components/MenuLayout'
import { getCrewName, getToken, isViewer } from '@/lib/auth'

type Section = 'gmdss' | 'general'
interface ScheduleRow { test: string; frequency: string; lastTested: string; lastResult: string; nextDue: string; status: string; howTo: string }
interface HistoryRow { date: string; test: string; result: string; testedBy: string; notes: string }
interface TestData { schedule: ScheduleRow[]; history: HistoryRow[] }
type Entry = { result?: 'Pass' | 'Fail'; notes: string }

const SECTIONS: Record<Section, { title: string; heading: string; description: string }> = {
  gmdss: { title: 'GMDSS', heading: 'GMDSS testing', description: 'Radio, EPIRB, PLBs and NAVTEX' },
  general: { title: 'General equipment', heading: 'General equipment testing', description: 'Valves, detectors, dampers, pumps, lights and steering' },
}

async function request(section: Section, body?: unknown): Promise<Partial<TestData>> {
  const res = await fetch(`/api/ism/tests?section=${section}`, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() || ''}` },
    body: JSON.stringify(body),
  } : undefined)
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Error('Your sign-in has expired. Sign in again to save.')
  if (!res.ok) throw new Error(data.error || 'Could not reach the test log')
  return data
}

function today() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function formatDate(iso: string) {
  if (!iso) return ''
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const STATUS_TONE: Record<string, string> = {
  OK: 'text-green-400',
  'Due soon': 'text-amber-300',
  Overdue: 'text-red-400',
  Failed: 'text-red-400',
}

const TH = 'text-left px-3 py-2 font-medium text-muted-foreground border-b border-border'
const INPUT = 'w-full bg-background border border-border rounded-lg px-3 py-2 text-base focus:border-primary focus:outline-none'

function Card({ id, title, action, children }: { id?: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
      <div className="px-4 py-3 border-b border-border bg-secondary/30 flex items-center justify-between gap-3">
        <h3 className="font-semibold text-base">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

export function EquipmentTestsIndexPage() {
  const [, setLocation] = useLocation()
  const [summary, setSummary] = useState<Partial<Record<Section, string>>>({})

  useEffect(() => {
    let cancelled = false
    for (const section of Object.keys(SECTIONS) as Section[]) {
      request(section).then(d => {
        if (cancelled) return
        const count = (s: string) => (d.schedule || []).filter(r => r.status === s).length
        const text = (['Failed', 'Overdue', 'Due soon', 'Not recorded'] as const)
          .map(s => [count(s), s.toLowerCase()] as const)
          .filter(([n]) => n > 0).map(([n, s]) => `${n} ${s}`).join(' · ')
        setSummary(prev => ({ ...prev, [section]: text || 'All up to date' }))
      }).catch(() => { /* the section page shows the error */ })
    }
    return () => { cancelled = true }
  }, [])

  return (
    <MenuLayout title="Equipment testing" showBack backHref="/ism">
      <div className="space-y-5">
        <h2 className="text-xl font-bold">GMDSS and general equipment testing</h2>
        <div className="space-y-3">
          {(Object.keys(SECTIONS) as Section[]).map(section => (
            <button
              key={section}
              onClick={() => setLocation(`/ism/testing/${section}`)}
              className="w-full flex items-center gap-4 p-5 rounded-xl border border-border bg-card hover:bg-secondary active:bg-secondary/80 transition-colors text-left"
            >
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-base">{SECTIONS[section].title}</div>
                <div className="text-sm text-muted-foreground mt-0.5">{SECTIONS[section].description}</div>
                {summary[section] && <div className="text-sm mt-2">{summary[section]}</div>}
              </div>
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-muted-foreground flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </MenuLayout>
  )
}

export function EquipmentTestsPage({ section }: { section: Section }) {
  const [, setLocation] = useLocation()
  const [data, setData] = useState<TestData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [filter, setFilter] = useState('')
  const [date, setDate] = useState(today())
  const [testedBy, setTestedBy] = useState(getCrewName() || '')
  const [entries, setEntries] = useState<Record<string, Entry>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(() => {
    setLoadError('')
    return request(section)
      .then(d => setData(d as TestData))
      .catch(e => setLoadError(e.message))
  }, [section])
  useEffect(() => { load() }, [load])

  const marked = Object.entries(entries).filter(([, e]) => e.result)

  const setEntry = (test: string, patch: Partial<Entry>) => {
    setMessage(null)
    setEntries(prev => ({ ...prev, [test]: { ...(prev[test] || { notes: '' }), ...patch } }))
  }

  const save = async () => {
    const missing = marked.find(([, e]) => e.result === 'Fail' && !e.notes.trim())
    const problem = !date ? 'Enter the test date.'
      : date > today() ? 'The test date is in the future.'
      : !testedBy.trim() ? 'Enter who did the test.'
      : missing ? `Add a note for the failed test: ${missing[0]}.` : ''
    if (problem) return setMessage({ ok: false, text: problem })
    setSaving(true)
    setMessage(null)
    try {
      const d = await request(section, {
        date, testedBy, results: marked.map(([test, e]) => ({ test, result: e.result, notes: e.notes })),
      })
      setEntries({})
      setMessage({ ok: true, text: `${marked.length} ${marked.length === 1 ? 'test' : 'tests'} saved.` })
      if (d.schedule) setData(d as TestData)
      else await load()
    } catch (e: any) {
      setMessage({ ok: false, text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const history = (data?.history || []).filter(h => !filter || h.test === filter)
  const visible = expanded ? history : history.slice(0, 3)

  return (
    <MenuLayout title={SECTIONS[section].title} showBack backHref="/ism/testing">
      <div className="space-y-5">
        <h2 className="text-xl font-bold">{SECTIONS[section].heading}</h2>

        {loadError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {loadError} <button onClick={load} className="underline font-medium">Try again</button>
          </div>
        )}
        {!data && !loadError && (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">Loading…</div>
        )}

        {data && (
          <>
            <Card
              title="Schedule"
              action={!isViewer() && (
                <button
                  onClick={() => document.getElementById('perform-tests')?.scrollIntoView({ behavior: 'smooth' })}
                  className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-sm font-semibold"
                >
                  Perform tests
                </button>
              )}
            >
              <table className="w-full text-sm">
                <thead className="bg-secondary/20">
                  <tr><th className={TH}>Test</th><th className={TH}>Last test</th><th className={TH}>Next due</th></tr>
                </thead>
                <tbody>
                  {data.schedule.map(s => (
                    <tr key={s.test} className="border-b border-border last:border-b-0 align-top">
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{s.test}</div>
                        <div className="text-muted-foreground">{s.frequency}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(s.lastTested) || <span className="text-muted-foreground">Not recorded</span>}</td>
                      <td className="px-3 py-2.5">
                        {s.nextDue ? (
                          <>
                            <div className="whitespace-nowrap">{formatDate(s.nextDue)}</div>
                            <div className={`font-medium ${STATUS_TONE[s.status] || 'text-muted-foreground'}`}>{s.status}</div>
                          </>
                        ) : <span className="text-muted-foreground">After first test</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card title="Previous tests">
              {data.history.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No tests logged yet.</p>
              ) : (
                <>
                  {expanded && (
                    <div className="p-3 border-b border-border">
                      <select aria-label="Show tests for" value={filter} onChange={e => setFilter(e.target.value)} className={INPUT}>
                        <option value="">All equipment</option>
                        {Array.from(new Set(data.history.map(h => h.test))).map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  )}
                  <table className="w-full text-sm">
                    <thead className="bg-secondary/20">
                      <tr><th className={TH}>Date</th><th className={TH}>Test</th><th className={TH}>Result</th></tr>
                    </thead>
                    <tbody>
                      {visible.map((h, i) => (
                        <tr key={i} className="border-b border-border last:border-b-0 align-top">
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(h.date)}</td>
                          <td className="px-3 py-2.5">
                            <div>{h.test}</div>
                            {h.testedBy && <div className="text-muted-foreground">By {h.testedBy}</div>}
                            {expanded && h.notes && <div className="text-muted-foreground break-words">{h.notes}</div>}
                          </td>
                          <td className={`px-3 py-2.5 font-medium ${h.result === 'Fail' ? 'text-red-400' : h.result === 'Pass' ? 'text-green-400' : 'text-muted-foreground'}`}>
                            {h.result || 'Not recorded'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <button
                    onClick={() => { setExpanded(v => !v); setFilter('') }}
                    aria-expanded={expanded}
                    className="w-full px-4 py-3 border-t border-border text-sm font-medium hover:bg-secondary"
                  >
                    {expanded ? 'Show less' : `Show all previous tests (${data.history.length})`}
                  </button>
                </>
              )}
            </Card>

            {!isViewer() && (
              <Card id="perform-tests" title="Perform tests">
                <div className="p-4 grid grid-cols-2 gap-3 border-b border-border">
                  <label className="text-sm min-w-0">
                    <span className="block mb-1 text-muted-foreground">Test date</span>
                    <input type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} className={INPUT} />
                  </label>
                  <label className="text-sm min-w-0">
                    <span className="block mb-1 text-muted-foreground">Tested by</span>
                    <input type="text" value={testedBy} maxLength={80} onChange={e => setTestedBy(e.target.value)} className={INPUT} />
                  </label>
                </div>
                <div className="divide-y divide-border">
                  {data.schedule.map(s => {
                    const entry = entries[s.test]
                    return (
                      <div key={s.test} className="p-4 space-y-3">
                        <div>
                          <div className="font-medium">{s.test}</div>
                          {s.howTo && <p className="text-sm text-muted-foreground mt-0.5">{s.howTo}</p>}
                        </div>
                        <div className="grid grid-cols-2 gap-2" role="group" aria-label={`Result for ${s.test}`}>
                          {(['Pass', 'Fail'] as const).map(r => {
                            const on = entry?.result === r
                            return (
                              <button
                                key={r}
                                type="button"
                                aria-pressed={on}
                                onClick={() => setEntry(s.test, { result: on ? undefined : r })}
                                className={`h-11 rounded-lg border font-semibold text-sm ${
                                  !on ? 'border-border hover:bg-secondary'
                                    : r === 'Pass' ? 'bg-green-700 border-green-600 text-white' : 'bg-red-700 border-red-600 text-white'
                                }`}
                              >
                                {r}
                              </button>
                            )
                          })}
                        </div>
                        {entry?.result && (
                          <textarea
                            aria-label={`Notes for ${s.test}`}
                            placeholder={entry.result === 'Fail' ? 'What failed (required)' : 'Notes (optional)'}
                            rows={2}
                            maxLength={500}
                            value={entry.notes}
                            onChange={e => setEntry(s.test, { notes: e.target.value })}
                            className={INPUT}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="p-4 border-t border-border space-y-3">
                  {message && <p role="status" className={`text-sm ${message.ok ? 'text-green-400' : 'text-red-400'}`}>{message.text}</p>}
                  <button
                    onClick={save}
                    disabled={saving || marked.length === 0}
                    className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-semibold disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : marked.length === 0 ? 'Mark a test to save' : `Save ${marked.length} ${marked.length === 1 ? 'test' : 'tests'}`}
                  </button>
                </div>
              </Card>
            )}

            {section === 'gmdss' ? (
              <p className="text-sm text-muted-foreground">
                An approved service station must also test the EPIRB every year. Keep the report or certificate on board.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Fire extinguishers are checked with the life saving equipment.{' '}
                <button onClick={() => setLocation('/ism/fire-safety/equipment')} className="underline text-foreground">Open the equipment list</button>
              </p>
            )}
          </>
        )}
      </div>
    </MenuLayout>
  )
}
