import type { Patient, Slot, WaitlistEntry } from './domain/types.js'
import { rankCandidates, type Ranking } from './domain/backfill.js'
import { buildReport, type WeeklyReport } from './domain/report.js'
import { buildClinic, DEMO_TODAY } from './domain/seed.js'
import { DEFAULT_SETTINGS } from './domain/risk.js'

export type Source = 'server' | 'browser'

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 4000)
  try {
    const res = await fetch(path, { ...init, signal: ctl.signal })
    if (!res.ok) throw new Error(`${path} returned ${res.status}`)
    const type = res.headers.get('content-type') ?? ''
    if (!type.includes('json')) throw new Error(`${path} did not return JSON`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

/** Ranks the waitlist on the server, and falls back to the same code in the browser if the API is unreachable. */
export async function rankOnServer(slot: Slot, waitlist: WaitlistEntry[], patients: Patient[], now: string): Promise<{ ranking: Ranking; source: Source; ms: number }> {
  const t0 = performance.now()
  try {
    const needed = new Set(waitlist.map((w) => w.patientId))
    const ranking = await call<Ranking>('/api/backfill', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slot, waitlist, patients: patients.filter((p) => needed.has(p.id)), now }),
    })
    return { ranking, source: 'server', ms: Math.round(performance.now() - t0) }
  } catch {
    return { ranking: rankCandidates(slot, waitlist, patients, now), source: 'browser', ms: Math.round(performance.now() - t0) }
  }
}

export async function fetchReport(): Promise<{ report: WeeklyReport; source: Source }> {
  try {
    return { report: await call<WeeklyReport>('/api/report'), source: 'server' }
  } catch {
    const c = buildClinic()
    return { report: buildReport(c.history, c.upcoming, c.patients, DEFAULT_SETTINGS, DEMO_TODAY), source: 'browser' }
  }
}
