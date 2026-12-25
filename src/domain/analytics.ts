import type { Appointment, ClinicSettings, Patient } from './types.js'
import { addDays, dayName, hourOf, mondayOf, weekdayOf, daysBetween, datePart } from './time.js'
import { scoreRisk } from './risk.js'

export interface Bucket {
  label: string
  total: number
  noShows: number
  rate: number
}

const outcomes = (appts: Appointment[]): Appointment[] => appts.filter((a) => a.status === 'completed' || a.status === 'no_show')
const rateOf = (noShows: number, total: number): number => (total === 0 ? 0 : noShows / total)

function bucketize(appts: Appointment[], labels: string[], keyOf: (a: Appointment) => number): Bucket[] {
  const rows = labels.map((label) => ({ label, total: 0, noShows: 0, rate: 0 }))
  for (const a of outcomes(appts)) {
    const row = rows[keyOf(a)]
    if (!row) continue
    row.total++
    if (a.status === 'no_show') row.noShows++
  }
  for (const r of rows) r.rate = rateOf(r.noShows, r.total)
  return rows
}

export function summarize(history: Appointment[]): { total: number; noShows: number; rate: number; lostRevenue: number } {
  const done = outcomes(history)
  const missed = done.filter((a) => a.status === 'no_show')
  return {
    total: done.length,
    noShows: missed.length,
    rate: rateOf(missed.length, done.length),
    lostRevenue: missed.reduce((s, a) => s + a.value, 0),
  }
}

export function byWeekday(history: Appointment[]): Bucket[] {
  return bucketize(history, [1, 2, 3, 4, 5].map(dayName), (a) => weekdayOf(a.start) - 1)
}

export function byLeadTime(history: Appointment[]): Bucket[] {
  return bucketize(history, ['0-2 days', '3-7 days', '8-14 days', '15-30 days', '31+ days'], (a) => {
    const d = daysBetween(a.bookedAt, datePart(a.start))
    return d <= 2 ? 0 : d <= 7 ? 1 : d <= 14 ? 2 : d <= 30 ? 3 : 4
  })
}

export function byHour(history: Appointment[]): Bucket[] {
  return bucketize(history, ['Before 9', '9 to 11', '11 to 1', '1 to 3', '3 to 5'], (a) => {
    const h = hourOf(a.start)
    return h < 9 ? 0 : h < 11 ? 1 : h < 13 ? 2 : h < 15 ? 3 : 4
  })
}

export interface WeekPoint {
  weekStart: string
  total: number
  noShows: number
  rate: number
  lost: number
}

export function weeklyTrend(history: Appointment[]): WeekPoint[] {
  const map = new Map<string, WeekPoint>()
  for (const a of outcomes(history)) {
    const key = mondayOf(a.start)
    const row = map.get(key) ?? { weekStart: key, total: 0, noShows: 0, rate: 0, lost: 0 }
    row.total++
    if (a.status === 'no_show') {
      row.noShows++
      row.lost += a.value
    }
    map.set(key, row)
  }
  const rows = [...map.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart))
  for (const r of rows) r.rate = rateOf(r.noShows, r.total)
  return rows
}

export interface CalibrationBin {
  label: string
  n: number
  predicted: number
  actual: number
}

/** Predicted risk against what really happened, so the model can be trusted or doubted. */
export function calibration(history: Appointment[], patients: Patient[], settings: ClinicSettings): CalibrationBin[] {
  const byId = new Map(patients.map((p) => [p.id, p]))
  const edges = [0, 0.06, 0.12, 0.2, 0.32, 1.01]
  const bins = edges.slice(0, -1).map((lo, i) => ({
    label: `${Math.round(lo * 100)}-${Math.round(Math.min(edges[i + 1] ?? 1, 1) * 100)}%`,
    lo,
    hi: edges[i + 1] ?? 1.01,
    n: 0,
    sumP: 0,
    hits: 0,
  }))
  for (const a of outcomes(history)) {
    const p = byId.get(a.patientId)
    if (!p) continue
    const risk = scoreRisk(a, p, settings).probability
    const bin = bins.find((b) => risk >= b.lo && risk < b.hi)
    if (!bin) continue
    bin.n++
    bin.sumP += risk
    if (a.status === 'no_show') bin.hits++
  }
  return bins.map((b) => ({ label: b.label, n: b.n, predicted: rateOf(b.sumP, b.n), actual: rateOf(b.hits, b.n) }))
}

export interface RoiInput {
  monthlyAppointments: number
  noShowRate: number
  avgValue: number
  /** Share of no-shows that smarter reminders prevent. */
  reminderLift: number
  /** Share of the remaining empty slots that get refilled. */
  backfillRate: number
  planPrice: number
}

export interface RoiResult {
  lostToday: number
  afterReminders: number
  afterBackfill: number
  recovered: number
  net: number
  paybackDays: number
}

export function projectRoi(i: RoiInput): RoiResult {
  const lostToday = i.monthlyAppointments * i.noShowRate * i.avgValue
  const afterReminders = lostToday * (1 - i.reminderLift)
  const afterBackfill = afterReminders * (1 - i.backfillRate)
  const recovered = lostToday - afterBackfill
  const net = recovered - i.planPrice
  const paybackDays = recovered <= 0 ? Infinity : Math.max(1, Math.ceil((i.planPrice / recovered) * 30))
  return { lostToday, afterReminders, afterBackfill, recovered, net, paybackDays }
}

export const weekEnd = (weekStart: string): string => addDays(weekStart, 4)
