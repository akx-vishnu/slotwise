import { describe, expect, test } from 'vitest'
import { POST as backfill } from '../api/backfill.js'
import { POST as risk } from '../api/risk.js'
import { GET as report } from '../api/report.js'
import { GET as health } from '../api/health.js'
import { buildClinic } from '../src/domain/seed.js'
import { BadRequest, parseBackfillBody, parseSlot } from '../src/domain/validate.js'

const clinic = buildClinic()
const post = (body: unknown): Request => new Request('http://localhost/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })
const slot = { start: '2026-12-28T09:30', minutes: 60, providerId: 'dr-iyer' }

describe('validation', () => {
  test('parseSlot accepts a good slot and rejects bad ones', () => {
    expect(parseSlot(slot)).toEqual(slot)
    expect(() => parseSlot(null)).toThrow(BadRequest)
    expect(() => parseSlot({ ...slot, start: 'tomorrow' })).toThrow(/look like/)
    expect(() => parseSlot({ ...slot, minutes: 5 })).toThrow(/between/)
    expect(() => parseSlot({ ...slot, providerId: '' })).toThrow(/providerId/)
    expect(() => parseSlot({ ...slot, minutes: '60' })).toThrow(/number/)
  })
  test('parseBackfillBody checks the arrays', () => {
    expect(() => parseBackfillBody({ slot })).toThrow(/arrays/)
    expect(() => parseBackfillBody([])).toThrow(/object/)
    expect(() => parseBackfillBody({ slot, waitlist: Array.from({ length: 201 }, () => ({})), patients: [] })).toThrow(/too large/)
    expect(parseBackfillBody({ slot, waitlist: [], patients: [] }).now).toBe('2026-12-28T07:30')
  })
})

describe('/api/backfill', () => {
  test('ranks the waitlist', async () => {
    const res = await backfill(post({ slot, waitlist: clinic.waitlist, patients: clinic.patients, now: '2026-12-28T07:30' }))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('json')
    const body = (await res.json()) as { candidates: { expectedValue: number }[]; excluded: unknown[] }
    expect(body.candidates.length + body.excluded.length).toBe(clinic.waitlist.length)
    expect(body.candidates[0]!.expectedValue).toBeGreaterThan(0)
  })
  test('400 on invalid JSON and on a bad slot', async () => {
    const bad = await backfill(post('{nope'))
    expect(bad.status).toBe(400)
    expect(((await bad.json()) as { error: string }).error).toMatch(/JSON/)
    const worse = await backfill(post({ slot: { start: 'x' }, waitlist: [], patients: [] }))
    expect(worse.status).toBe(400)
  })
})

describe('/api/risk', () => {
  test('scores appointments with factors', async () => {
    const res = await risk(post({ appointments: clinic.upcoming.slice(0, 5), patients: clinic.patients }))
    const body = (await res.json()) as { scores: { appointmentId: string; probability: number; factors: unknown[] }[] }
    expect(body.scores).toHaveLength(5)
    expect(body.scores[0]!.probability).toBeGreaterThan(0)
    expect(body.scores[0]!.factors.length).toBeGreaterThan(0)
  })
  test('rejects unknown patients and oversize batches', async () => {
    expect((await risk(post({ appointments: clinic.upcoming.slice(0, 1), patients: [] }))).status).toBe(400)
    expect((await risk(post({ appointments: Array.from({ length: 501 }, () => clinic.upcoming[0]), patients: clinic.patients }))).status).toBe(400)
    expect((await risk(post({}))).status).toBe(400)
  })
})

describe('/api/report and /api/health', () => {
  test('report returns the weekly summary', async () => {
    const body = (await report().json()) as { clinic: string; atRisk: unknown[]; history: { rate: number } }
    expect(body.clinic).toBe('Maple Dental Studio')
    expect(body.atRisk.length).toBeGreaterThan(0)
    expect(body.history.rate).toBeGreaterThan(0)
  })
  test('health', async () => {
    expect(await health().json()).toEqual({ ok: true, service: 'slotwise-api' })
  })
})
