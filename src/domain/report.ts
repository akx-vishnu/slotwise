import type { Appointment, ClinicSettings, Patient } from './types.js'
import { scoreRisk } from './risk.js'
import { fmtDay, fmtTime } from './time.js'
import { summarize, weeklyTrend, type WeekPoint } from './analytics.js'

export interface RiskyBooking {
  appointmentId: string
  patient: string
  when: string
  treatment: string
  value: number
  probability: number
  topFactor: string
}

export interface WeeklyReport {
  clinic: string
  generatedFor: string
  history: { total: number; noShows: number; rate: number; lostRevenue: number }
  lastWeek: WeekPoint | null
  atRisk: RiskyBooking[]
  revenueAtRisk: number
}

/** The Monday-morning summary a practice owner actually reads. */
export function buildReport(history: Appointment[], upcoming: Appointment[], patients: Patient[], settings: ClinicSettings, generatedFor: string): WeeklyReport {
  const byId = new Map(patients.map((p) => [p.id, p]))
  const trend = weeklyTrend(history)
  const atRisk: RiskyBooking[] = []
  for (const a of upcoming) {
    const p = byId.get(a.patientId)
    if (!p || a.status === 'cancelled') continue
    const risk = scoreRisk(a, p, settings)
    if (risk.level !== 'high') continue
    atRisk.push({
      appointmentId: a.id,
      patient: p.name,
      when: `${fmtDay(a.start)} ${fmtTime(a.start)}`,
      treatment: a.treatment,
      value: a.value,
      probability: risk.probability,
      topFactor: risk.factors.find((f) => f.impact > 0)?.label ?? 'Combined factors',
    })
  }
  atRisk.sort((a, b) => b.probability * b.value - a.probability * a.value)
  return {
    clinic: settings.clinicName,
    generatedFor,
    history: summarize(history),
    lastWeek: trend[trend.length - 1] ?? null,
    atRisk,
    revenueAtRisk: atRisk.reduce((s, r) => s + r.value * r.probability, 0),
  }
}
