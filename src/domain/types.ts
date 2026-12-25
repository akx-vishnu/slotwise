export type Channel = 'sms' | 'whatsapp' | 'email'
export type Status = 'scheduled' | 'confirmed' | 'completed' | 'no_show' | 'cancelled' | 'backfilled'
export type RiskLevel = 'low' | 'medium' | 'high'

export interface Provider {
  id: string
  name: string
  role: string
}

export interface Patient {
  id: string
  name: string
  phone: string
  age: number
  channel: Channel
  distanceKm: number
  priorVisits: number
  priorNoShows: number
  priorLateCancels: number
  /** Share of past offers or reminders this patient answered, 0 to 1. */
  responseRate: number
}

export interface Appointment {
  id: string
  patientId: string
  providerId: string
  /** Local clinic time, "YYYY-MM-DDTHH:mm". */
  start: string
  minutes: number
  treatment: string
  value: number
  /** Date the booking was made, "YYYY-MM-DD". */
  bookedAt: string
  status: Status
  confirmed: boolean
  depositPaid: boolean
  firstVisit: boolean
  /** Set on a cancelled appointment once its slot was refilled. */
  filledBy?: string
}

export interface Availability {
  /** 0 = Sunday ... 6 = Saturday. */
  days: number[]
  fromHour: number
  toHour: number
}

export interface WaitlistEntry {
  id: string
  patientId: string
  treatment: string
  minutes: number
  value: number
  urgency: 1 | 2 | 3
  availability: Availability
  note: string
}

export interface ClinicSettings {
  clinicName: string
  highRiskAt: number
  mediumRiskAt: number
  planPrice: number
}

export interface Slot {
  start: string
  minutes: number
  providerId: string
}

export interface RiskFactor {
  key: string
  label: string
  /** Change in log-odds of a no-show. Positive raises the risk. */
  impact: number
  detail: string
}

export interface RiskResult {
  probability: number
  level: RiskLevel
  factors: RiskFactor[]
}
