import type { Appointment, Patient, Slot, WaitlistEntry } from './types.js'
import { addMinutes, fmtDay, fmtTime, hourOf, weekdayOf } from './time.js'
import { hashUnit } from './rng.js'

export interface Candidate {
  entry: WaitlistEntry
  patient: Patient
  /** Chance this patient says yes to a short-notice offer, 0 to 1. */
  acceptProbability: number
  expectedValue: number
  fit: number
  reasons: string[]
}

export interface Excluded {
  entry: WaitlistEntry
  patient: Patient
  reason: string
}

export interface Ranking {
  candidates: Candidate[]
  excluded: Excluded[]
}

const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x))

/** Why an entry cannot take a slot, or null when it can. */
export function ineligibleReason(entry: WaitlistEntry, slot: Slot): string | null {
  if (entry.minutes > slot.minutes) return `needs ${entry.minutes} min, slot is ${slot.minutes}`
  const wd = weekdayOf(slot.start)
  if (!entry.availability.days.includes(wd)) return 'not available that weekday'
  const startH = hourOf(slot.start)
  const endH = hourOf(addMinutes(slot.start, entry.minutes))
  if (startH < entry.availability.fromHour || endH > entry.availability.toHour + 1e-9) {
    return `only free ${entry.availability.fromHour}:00 to ${entry.availability.toHour}:00`
  }
  return null
}

export function acceptProbability(entry: WaitlistEntry, patient: Patient, slot: Slot, now: string): number {
  const hoursAhead = Math.max(0, (hourOf(slot.start) - hourOf(now)) + 24 * (slot.start.slice(0, 10) === now.slice(0, 10) ? 0 : 1))
  const notice = clamp(0.55 + hoursAhead / 40, 0.5, 1)
  const distance = clamp(1 - patient.distanceKm / 80, 0.55, 1)
  const urgent = 0.85 + entry.urgency * 0.05
  return clamp(patient.responseRate * notice * distance * urgent, 0.05, 0.97)
}

export function rankCandidates(slot: Slot, waitlist: WaitlistEntry[], patients: Patient[], now: string): Ranking {
  const byId = new Map(patients.map((p) => [p.id, p]))
  const candidates: Candidate[] = []
  const excluded: Excluded[] = []
  for (const entry of waitlist) {
    const patient = byId.get(entry.patientId)
    if (!patient) continue
    const why = ineligibleReason(entry, slot)
    if (why) {
      excluded.push({ entry, patient, reason: why })
      continue
    }
    const accept = acceptProbability(entry, patient, slot, now)
    const waste = (slot.minutes - entry.minutes) / slot.minutes
    const fit = clamp(0.4 * (entry.urgency / 3) + 0.35 * accept + 0.25 * (1 - waste))
    const reasons = [
      entry.urgency === 3 ? 'high clinical urgency' : entry.urgency === 2 ? 'medium urgency' : 'routine',
      `${Math.round(accept * 100)}% likely to say yes`,
      waste === 0 ? 'uses the whole slot' : `leaves ${slot.minutes - entry.minutes} min free`,
    ]
    candidates.push({ entry, patient, acceptProbability: accept, expectedValue: entry.value * accept, fit, reasons })
  }
  candidates.sort((a, b) => b.expectedValue * (0.6 + b.fit) - a.expectedValue * (0.6 + a.fit) || a.entry.id.localeCompare(b.entry.id))
  return { candidates, excluded }
}

/** Deterministic stand-in for the patient's reply, so the demo and the tests are repeatable. */
export function offerAccepted(entry: WaitlistEntry, apptId: string, probability: number): boolean {
  return hashUnit(`${entry.id}|${apptId}`) < probability
}

export function slotOf(appt: Appointment): Slot {
  return { start: appt.start, minutes: appt.minutes, providerId: appt.providerId }
}

export function describeSlot(slot: Slot): string {
  return `${fmtDay(slot.start)} at ${fmtTime(slot.start)}`
}
