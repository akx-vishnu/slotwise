import type { Appointment, Patient, Provider, WaitlistEntry } from './types.js'
import { mulberry32, pick } from './rng.js'
import { addDays, daysBetween, makeStart, weekdayOf } from './time.js'
import { scoreRisk } from './risk.js'

export const DEMO_TODAY = '2026-12-28'
export const DEMO_NOW = '2026-12-28T07:30'

export const PROVIDERS: Provider[] = [
  { id: 'dr-iyer', name: 'Dr. Meera Iyer', role: 'Dentist' },
  { id: 'dr-alvarez', name: 'Dr. Tom Alvarez', role: 'Dentist' },
  { id: 'hyg-nair', name: 'Priya Nair', role: 'Hygienist' },
]

export const TREATMENTS = [
  { name: 'Check-up and clean', minutes: 45, value: 140, hygienist: true },
  { name: 'Hygiene recall', minutes: 30, value: 120, hygienist: true },
  { name: 'Whitening', minutes: 60, value: 360, hygienist: true },
  { name: 'New patient exam', minutes: 60, value: 210, hygienist: false },
  { name: 'Filling', minutes: 60, value: 260, hygienist: false },
  { name: 'Extraction', minutes: 45, value: 320, hygienist: false },
  { name: 'Crown prep', minutes: 90, value: 720, hygienist: false },
  { name: 'Root canal', minutes: 90, value: 980, hygienist: false },
  { name: 'Aligner review', minutes: 30, value: 180, hygienist: false },
] as const

const FIRST = ['Aarav', 'Maya', 'Liam', 'Sofia', 'Noah', 'Ananya', 'Ethan', 'Isha', 'Lucas', 'Zara', 'Daniel', 'Meera', 'Omar', 'Chloe', 'Rohan', 'Emma', 'Kabir', 'Nina', 'Jack', 'Leila', 'Arjun', 'Grace', 'Samir', 'Hannah', 'Dev', 'Olivia', 'Ravi', 'Ivy', 'Karan', 'Amelia', 'Neil', 'Tara', 'Mateo', 'Priya', 'Owen', 'Farah', 'Vikram', 'Ruby', 'Adil', 'Julia']
const LAST = ['Menon', 'Patel', 'Carter', 'Nguyen', 'Reyes', 'Kapoor', 'Brooks', 'Shah', 'Fischer', 'Das', 'Hughes', 'Rao', 'Silva', 'Khan', 'Murphy', 'Iyer', 'Bennett', 'Joshi', 'Foster', 'Sen', 'Ortiz', 'Pillai', 'Walker', 'Bose', 'Cohen', 'Nair', 'Evans', 'Gupta', 'Ward', 'Thomas']
const CHANNELS = ['sms', 'sms', 'sms', 'whatsapp', 'whatsapp', 'email'] as const

export interface Clinic {
  patients: Patient[]
  history: Appointment[]
  upcoming: Appointment[]
  waitlist: WaitlistEntry[]
}

function binomial(rand: () => number, n: number, p: number): number {
  let k = 0
  for (let i = 0; i < n; i++) if (rand() < p) k++
  return k
}

function makePatients(rand: () => number): Patient[] {
  const patients: Patient[] = []
  for (let i = 0; i < 240; i++) {
    const propensity = rand() ** 2.2 * 0.5
    const priorVisits = Math.floor(rand() * 15)
    patients.push({
      id: `p${String(i + 1).padStart(3, '0')}`,
      name: `${pick(rand, FIRST)} ${pick(rand, LAST)}`,
      phone: `+1 555 01${String(10 + (i % 90)).padStart(2, '0')}`,
      age: 18 + Math.floor(rand() * 62),
      channel: pick(rand, CHANNELS),
      distanceKm: Math.round((1 + rand() ** 1.5 * 34) * 10) / 10,
      priorVisits,
      priorNoShows: binomial(rand, priorVisits, propensity),
      priorLateCancels: binomial(rand, priorVisits, 0.07),
      responseRate: Math.round((0.35 + rand() * 0.6) * 100) / 100,
    })
  }
  return patients
}

const DAY_HOURS = [8, 8.75, 9.5, 10.25, 11, 13, 13.75, 14.5, 15.25, 16, 16.75]

function makeAppointments(rand: () => number, patients: Patient[], dates: string[], past: boolean, idStart: number): Appointment[] {
  const out: Appointment[] = []
  let n = idStart
  for (const date of dates) {
    for (const provider of PROVIDERS) {
      const hours = DAY_HOURS.filter(() => rand() < 0.74)
      let freeAt = 0
      for (const hour of hours) {
        if (hour < freeAt) continue
        const options = TREATMENTS.filter((t) => (provider.role === 'Hygienist' ? t.hygienist : !t.hygienist || rand() < 0.1))
        const t = pick(rand, options)
        const patient = pick(rand, patients)
        const lead = 1 + Math.floor(-Math.log(1 - rand() * 0.97) * 13)
        const booked = addDays(date, -Math.min(lead, 60))
        const appt: Appointment = {
          id: `a${String(++n).padStart(5, '0')}`,
          patientId: patient.id,
          providerId: provider.id,
          start: makeStart(date, hour),
          minutes: t.minutes,
          treatment: t.name,
          value: t.value,
          bookedAt: booked,
          status: 'scheduled',
          confirmed: rand() < 0.5,
          depositPaid: t.value >= 700 && rand() < 0.4,
          firstVisit: patient.priorVisits === 0,
        }
        freeAt = hour + t.minutes / 60
        if (past) {
          const base = scoreRisk(appt, patient).probability
          const truth = Math.min(0.85, base * Math.exp((rand() - 0.5) * 0.5) * 0.9)
          const r = rand()
          appt.status = r < truth ? 'no_show' : r > 0.95 ? 'cancelled' : 'completed'
        } else if (appt.confirmed) {
          appt.status = 'confirmed'
        }
        out.push(appt)
      }
    }
  }
  return out
}

const workdays = (from: string, to: string): string[] => {
  const days: string[] = []
  for (let d = from; daysBetween(d, to) >= 0; d = addDays(d, 1)) {
    const wd = weekdayOf(d)
    if (wd !== 0 && wd !== 6) days.push(d)
  }
  return days
}

/** The demo clinic: 12 weeks of history, this week's schedule and a waitlist. */
export function buildClinic(): Clinic {
  const rand = mulberry32(20261228)
  const patients = makePatients(rand)
  const history = makeAppointments(rand, patients, workdays('2026-10-05', '2026-12-25'), true, 0)
  const upcoming = makeAppointments(rand, patients, workdays(DEMO_TODAY, '2027-01-01'), false, 50_000)

  // Make sure the demo day shows a spread of risk, including a few clearly risky bookings.
  const risky = [...patients].sort((a, b) => b.priorNoShows / (b.priorVisits + 4) - a.priorNoShows / (a.priorVisits + 4))
  const today = upcoming.filter((a) => a.start.startsWith(DEMO_TODAY))
  const targets = [1, 4, 7, 11, 15].filter((i) => i < today.length)
  targets.forEach((idx, k) => {
    const a = today[idx]
    const p = risky[k]
    if (!a || !p) return
    a.patientId = p.id
    a.confirmed = false
    a.status = 'scheduled'
    a.depositPaid = false
    a.firstVisit = false
    a.bookedAt = addDays(DEMO_TODAY, -(18 + k * 6))
  })

  const waitlist: WaitlistEntry[] = []
  const wl = [
    ['Filling', 60, 260, 3, [1, 2, 3, 4, 5], 8, 18, 'Cracked molar, wants the soonest opening'],
    ['Check-up and clean', 45, 140, 1, [1, 2, 3, 4, 5], 8, 12, 'Mornings only'],
    ['Crown prep', 90, 720, 2, [1, 3, 5], 9, 17, 'Temporary crown is loose'],
    ['Extraction', 45, 320, 3, [1, 2, 3, 4, 5], 8, 18, 'Wisdom tooth pain, flexible'],
    ['Whitening', 60, 360, 1, [1, 2, 4], 13, 18, 'Wedding next week'],
    ['Hygiene recall', 30, 120, 1, [1, 2, 3, 4, 5], 8, 18, 'Overdue by 4 months'],
    ['Root canal', 90, 980, 3, [1, 2, 3, 4, 5], 8, 18, 'Referred, severe sensitivity'],
    ['Aligner review', 30, 180, 2, [2, 4], 10, 16, 'Tray 7 check'],
    ['New patient exam', 60, 210, 2, [1, 2, 3, 4, 5], 11, 18, 'Moved here last month'],
    ['Filling', 60, 260, 2, [1, 4, 5], 13, 18, 'Afternoons after work'],
  ] as const
  wl.forEach(([treatment, minutes, value, urgency, days, from, to, note], i) => {
    const p = patients[40 + i * 11]
    if (!p) return
    waitlist.push({
      id: `w${i + 1}`,
      patientId: p.id,
      treatment,
      minutes,
      value,
      urgency,
      availability: { days: [...days], fromHour: from, toHour: to },
      note,
    })
  })
  return { patients, history, upcoming, waitlist }
}
