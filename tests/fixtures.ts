import type { Appointment, Patient, WaitlistEntry } from '../src/domain/types.js'

export function patient(over: Partial<Patient> = {}): Patient {
  return {
    id: 'p-test',
    name: 'Test Patient',
    phone: '+1 555 0100',
    age: 40,
    channel: 'sms',
    distanceKm: 5,
    priorVisits: 6,
    priorNoShows: 0,
    priorLateCancels: 0,
    responseRate: 0.8,
    ...over,
  }
}

export function appt(over: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a-test',
    patientId: 'p-test',
    providerId: 'dr-iyer',
    start: '2026-12-29T10:15',
    minutes: 60,
    treatment: 'Filling',
    value: 260,
    bookedAt: '2026-12-15',
    status: 'scheduled',
    confirmed: false,
    depositPaid: false,
    firstVisit: false,
    ...over,
  }
}

export function entry(over: Partial<WaitlistEntry> = {}): WaitlistEntry {
  return {
    id: 'w-test',
    patientId: 'p-test',
    treatment: 'Filling',
    minutes: 60,
    value: 260,
    urgency: 2,
    availability: { days: [1, 2, 3, 4, 5], fromHour: 8, toHour: 18 },
    note: '',
    ...over,
  }
}
