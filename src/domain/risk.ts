import type { Appointment, ClinicSettings, Patient, RiskFactor, RiskLevel, RiskResult } from './types.js'
import { daysBetween, datePart, hourOf, weekdayOf } from './time.js'

export const DEFAULT_SETTINGS: ClinicSettings = {
  clinicName: 'Maple Dental Studio',
  highRiskAt: 0.35,
  mediumRiskAt: 0.18,
  planPrice: 149,
}

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x))
const round2 = (x: number): number => Math.round(x * 100) / 100

export function levelFor(p: number, settings: Pick<ClinicSettings, 'highRiskAt' | 'mediumRiskAt'> = DEFAULT_SETTINGS): RiskLevel {
  if (p >= settings.highRiskAt) return 'high'
  if (p >= settings.mediumRiskAt) return 'medium'
  return 'low'
}

/**
 * Explainable no-show model: a logistic score built from named factors.
 * Every factor shows its own effect, so front-desk staff can see why a slot is flagged.
 */
export function scoreRisk(appt: Appointment, patient: Patient, settings: ClinicSettings = DEFAULT_SETTINGS): RiskResult {
  const factors: RiskFactor[] = []
  const add = (key: string, label: string, impact: number, detail: string): void => {
    if (Math.abs(impact) >= 0.05) factors.push({ key, label, impact: round2(impact), detail })
  }

  const history = (patient.priorNoShows + 0.8) / (patient.priorVisits + 4)
  add('history', 'Past no-shows', 4.2 * (history - 0.1), `${patient.priorNoShows} no-shows in ${patient.priorVisits} visits`)
  const lates = Math.min(patient.priorLateCancels, 3)
  add('late', 'Late cancellations', 0.35 * lates, `${patient.priorLateCancels} last-minute cancellations`)

  const lead = Math.max(0, daysBetween(appt.bookedAt, datePart(appt.start)))
  add('lead', 'Booking lead time', 0.32 * (Math.log(1 + lead) - Math.log(8)), `booked ${lead} day${lead === 1 ? '' : 's'} ahead`)

  if (appt.firstVisit) add('first', 'First visit', 0.45, 'new patient, no relationship yet')
  if (appt.confirmed) add('confirmed', 'Confirmed', -1, 'replied to a confirmation request')
  if (appt.depositPaid) add('deposit', 'Deposit paid', -0.9, 'money is already on the table')

  const hour = hourOf(appt.start)
  if (hour < 9) add('early', 'Early slot', 0.25, 'before 9 AM')
  if (hour >= 16) add('late-day', 'Late-day slot', 0.3, 'after 4 PM')
  const wd = weekdayOf(appt.start)
  if (wd === 1) add('monday', 'Monday', 0.2, 'Mondays run higher')
  if (wd === 5) add('friday', 'Friday', 0.3, 'Fridays run higher')

  if (patient.age < 30) add('age', 'Younger patient', 0.3, `age ${patient.age}`)
  if (patient.distanceKm > 15) add('distance', 'Far from clinic', 0.25, `${Math.round(patient.distanceKm)} km away`)
  if (patient.channel === 'email') add('channel', 'Email only', 0.25, 'reminders are easy to miss')
  if (patient.channel === 'whatsapp') add('channel', 'WhatsApp reachable', -0.15, 'high read rates')

  const logit = -2.1 + factors.reduce((sum, f) => sum + f.impact, 0)
  const probability = sigmoid(logit)
  factors.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
  return { probability, level: levelFor(probability, settings), factors }
}
