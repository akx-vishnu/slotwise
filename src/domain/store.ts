import type { Appointment, ClinicSettings, Patient, WaitlistEntry } from './types.js'
import { buildClinic, DEMO_NOW } from './seed.js'
import { DEFAULT_SETTINGS } from './risk.js'
import { acceptProbability, offerAccepted, rankCandidates, slotOf } from './backfill.js'
import { composeOffer } from './reminders.js'
import { fmtTime } from './time.js'

export interface Offer {
  id: string
  apptId: string
  entryId: string
  patientId: string
  message: string
  probability: number
  status: 'sent' | 'accepted' | 'declined'
}

export interface FeedEvent {
  id: number
  text: string
  tone: 'info' | 'good' | 'bad'
}

export interface DemoState {
  now: string
  patients: Patient[]
  history: Appointment[]
  appointments: Appointment[]
  waitlist: WaitlistEntry[]
  offers: Offer[]
  feed: FeedEvent[]
  settings: ClinicSettings
  recovered: number
  counter: number
}

export type Action =
  | { type: 'cancel'; apptId: string }
  | { type: 'confirm'; apptId: string }
  | { type: 'offer'; apptId: string; entryId: string }
  | { type: 'reply'; offerId: string }
  | { type: 'autopilot'; apptId: string }
  | { type: 'settings'; patch: Partial<ClinicSettings> }
  | { type: 'reset' }

export function initialState(): DemoState {
  const clinic = buildClinic()
  return {
    now: DEMO_NOW,
    patients: clinic.patients,
    history: clinic.history,
    appointments: clinic.upcoming,
    waitlist: clinic.waitlist,
    offers: [],
    feed: [],
    settings: DEFAULT_SETTINGS,
    recovered: 0,
    counter: 1,
  }
}

const patientOf = (s: DemoState, id: string): Patient | undefined => s.patients.find((p) => p.id === id)

function log(s: DemoState, text: string, tone: FeedEvent['tone']): DemoState {
  return { ...s, counter: s.counter + 1, feed: [{ id: s.counter, text, tone }, ...s.feed].slice(0, 40) }
}

const isOpen = (a: Appointment): boolean => a.status === 'cancelled' && !a.filledBy

export function openSlots(s: DemoState): Appointment[] {
  return s.appointments.filter(isOpen).sort((a, b) => a.start.localeCompare(b.start))
}

function cancel(s: DemoState, apptId: string): DemoState {
  const a = s.appointments.find((x) => x.id === apptId)
  if (!a || a.status === 'cancelled' || a.status === 'backfilled') return s
  const p = patientOf(s, a.patientId)
  const next = { ...s, appointments: s.appointments.map((x) => (x.id === apptId ? { ...x, status: 'cancelled' as const } : x)) }
  return log(next, `${p?.name ?? 'Patient'} cancelled ${fmtTime(a.start)} ${a.treatment.toLowerCase()}. $${a.value} slot is open.`, 'bad')
}

function sendOffer(s: DemoState, apptId: string, entryId: string): DemoState {
  const a = s.appointments.find((x) => x.id === apptId)
  const entry = s.waitlist.find((w) => w.id === entryId)
  if (!a || !entry || !isOpen(a)) return s
  if (s.offers.some((o) => o.apptId === apptId && o.status === 'sent')) return s
  const patient = patientOf(s, entry.patientId)
  if (!patient) return s
  const slot = slotOf(a)
  const probability = acceptProbability(entry, patient, slot, s.now)
  const offer: Offer = {
    id: `o${s.counter}`,
    apptId,
    entryId,
    patientId: patient.id,
    message: composeOffer(patient, slot, entry.treatment, s.settings.clinicName),
    probability,
    status: 'sent',
  }
  return log({ ...s, offers: [offer, ...s.offers] }, `Offer sent to ${patient.name} by ${patient.channel.toUpperCase()}.`, 'info')
}

function reply(s: DemoState, offerId: string): DemoState {
  const offer = s.offers.find((o) => o.id === offerId)
  if (!offer || offer.status !== 'sent') return s
  const a = s.appointments.find((x) => x.id === offer.apptId)
  const entry = s.waitlist.find((w) => w.id === offer.entryId)
  const patient = patientOf(s, offer.patientId)
  if (!a || !entry || !patient) return s
  if (!offerAccepted(entry, a.id, offer.probability)) {
    const next = { ...s, offers: s.offers.map((o) => (o.id === offerId ? { ...o, status: 'declined' as const } : o)) }
    return log(next, `${patient.name} declined (${Math.round(offer.probability * 100)}% chance of yes).`, 'bad')
  }
  const filled: Appointment = {
    id: `b${s.counter}`,
    patientId: patient.id,
    providerId: a.providerId,
    start: a.start,
    minutes: entry.minutes,
    treatment: entry.treatment,
    value: entry.value,
    bookedAt: s.now.slice(0, 10),
    status: 'backfilled',
    confirmed: true,
    depositPaid: false,
    firstVisit: patient.priorVisits === 0,
  }
  const next: DemoState = {
    ...s,
    appointments: [...s.appointments.map((x) => (x.id === a.id ? { ...x, filledBy: filled.id } : x)), filled],
    waitlist: s.waitlist.filter((w) => w.id !== entry.id),
    offers: s.offers.map((o) => (o.id === offerId ? { ...o, status: 'accepted' as const } : o)),
    recovered: s.recovered + entry.value,
  }
  return log(next, `${patient.name} took the ${fmtTime(a.start)} slot. $${entry.value} recovered.`, 'good')
}

/** Offers the slot to ranked patients one after another until somebody says yes. */
function autopilot(s: DemoState, apptId: string): DemoState {
  const a = s.appointments.find((x) => x.id === apptId)
  if (!a || !isOpen(a)) return s
  let state = s
  const ranking = rankCandidates(slotOf(a), s.waitlist, s.patients, s.now)
  for (const c of ranking.candidates) {
    state = sendOffer(state, apptId, c.entry.id)
    const offer = state.offers.find((o) => o.apptId === apptId && o.entryId === c.entry.id && o.status === 'sent')
    if (!offer) break
    state = reply(state, offer.id)
    const current = state.appointments.find((x) => x.id === apptId)
    if (current?.filledBy) return state
  }
  return log(state, 'Waitlist exhausted. Slot is still open.', 'bad')
}

export function reducer(s: DemoState, action: Action): DemoState {
  switch (action.type) {
    case 'cancel':
      return cancel(s, action.apptId)
    case 'confirm': {
      const a = s.appointments.find((x) => x.id === action.apptId)
      if (!a || a.status === 'cancelled') return s
      const next = { ...s, appointments: s.appointments.map((x) => (x.id === a.id ? { ...x, confirmed: true, status: 'confirmed' as const } : x)) }
      return log(next, `${patientOf(s, a.patientId)?.name ?? 'Patient'} confirmed ${fmtTime(a.start)}.`, 'good')
    }
    case 'offer':
      return sendOffer(s, action.apptId, action.entryId)
    case 'reply':
      return reply(s, action.offerId)
    case 'autopilot':
      return autopilot(s, action.apptId)
    case 'settings':
      return { ...s, settings: { ...s.settings, ...action.patch } }
    case 'reset':
      return initialState()
  }
}
