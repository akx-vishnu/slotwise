import type { Patient, Slot, WaitlistEntry } from './types.js'

export class BadRequest extends Error {}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown, name: string): string => {
  if (typeof x !== 'string' || x.length === 0) throw new BadRequest(`${name} must be a non-empty string`)
  return x
}
const num = (x: unknown, name: string): number => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new BadRequest(`${name} must be a number`)
  return x
}

export function parseSlot(x: unknown): Slot {
  if (!isObj(x)) throw new BadRequest('slot must be an object')
  const start = str(x.start, 'slot.start')
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)) throw new BadRequest('slot.start must look like 2026-12-28T09:30')
  const minutes = num(x.minutes, 'slot.minutes')
  if (minutes < 10 || minutes > 480) throw new BadRequest('slot.minutes must be between 10 and 480')
  return { start, minutes, providerId: str(x.providerId, 'slot.providerId') }
}

export interface BackfillBody {
  slot: Slot
  waitlist: WaitlistEntry[]
  patients: Patient[]
  now: string
}

export function parseBackfillBody(x: unknown): BackfillBody {
  if (!isObj(x)) throw new BadRequest('body must be a JSON object')
  if (!Array.isArray(x.waitlist) || !Array.isArray(x.patients)) throw new BadRequest('waitlist and patients must be arrays')
  if (x.waitlist.length > 200 || x.patients.length > 2000) throw new BadRequest('payload too large')
  const now = typeof x.now === 'string' ? x.now : '2026-12-28T07:30'
  return { slot: parseSlot(x.slot), waitlist: x.waitlist as WaitlistEntry[], patients: x.patients as Patient[], now }
}
