import type { Appointment, Channel, Patient, RiskLevel, Slot } from './types.js'
import { fmtDay, fmtTime } from './time.js'

export type StepKind = 'confirm' | 'reminder' | 'deposit' | 'call'

export interface ReminderStep {
  hoursBefore: number
  kind: StepKind
  channel: Channel
  label: string
}

/** Higher risk gets more, and earlier, touchpoints. Low risk stays quiet. */
export function planReminders(level: RiskLevel, patient: Patient, appt: Appointment): ReminderStep[] {
  const ch = patient.channel
  const steps: ReminderStep[] = []
  if (level === 'high') {
    if (!appt.depositPaid && appt.value >= 250) steps.push({ hoursBefore: 96, kind: 'deposit', channel: ch, label: 'Offer to secure the slot with a small deposit' })
    steps.push({ hoursBefore: 72, kind: 'confirm', channel: ch, label: 'Ask for a reply to confirm' })
    steps.push({ hoursBefore: 24, kind: 'reminder', channel: ch, label: 'Reminder with one-tap reschedule' })
    if (!appt.confirmed) steps.push({ hoursBefore: 20, kind: 'call', channel: 'sms', label: 'Front desk phone call if still unconfirmed' })
    steps.push({ hoursBefore: 3, kind: 'reminder', channel: ch, label: 'Same-day nudge with directions' })
  } else if (level === 'medium') {
    if (!appt.confirmed) steps.push({ hoursBefore: 48, kind: 'confirm', channel: ch, label: 'Ask for a reply to confirm' })
    steps.push({ hoursBefore: 24, kind: 'reminder', channel: ch, label: 'Reminder with one-tap reschedule' })
    steps.push({ hoursBefore: 3, kind: 'reminder', channel: ch, label: 'Same-day nudge' })
  } else {
    steps.push({ hoursBefore: 24, kind: 'reminder', channel: ch, label: 'Single friendly reminder' })
  }
  return steps
}

const first = (name: string): string => name.split(' ')[0] ?? name

export function composeReminder(kind: StepKind, patient: Patient, appt: Appointment, clinic: string): string {
  const when = `${fmtDay(appt.start)} at ${fmtTime(appt.start)}`
  const who = first(patient.name)
  switch (kind) {
    case 'confirm':
      return `Hi ${who}, it's ${clinic}. We're holding ${when} for your ${appt.treatment.toLowerCase()}. Reply YES to confirm or R to pick another time.`
    case 'deposit':
      return `Hi ${who}, your ${appt.treatment.toLowerCase()} is booked for ${when}. A small refundable deposit locks the slot in. Tap to pay, or reply R to reschedule.`
    case 'call':
      return `Call ${patient.name} on ${patient.phone}: ${when} is still unconfirmed. Offer to move it if they cannot make it.`
    default:
      return `Hi ${who}, a reminder from ${clinic}: ${when}. Can't make it? Reply R and we'll find you a better time.`
  }
}

export function composeOffer(patient: Patient, slot: Slot, treatment: string, clinic: string): string {
  return `Hi ${first(patient.name)}, a ${treatment.toLowerCase()} slot just opened at ${clinic}: ${fmtDay(slot.start)} at ${fmtTime(slot.start)}. Reply YES in the next 15 minutes to take it.`
}
