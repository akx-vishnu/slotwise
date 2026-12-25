import { describe, expect, test } from 'vitest'
import { initialState, openSlots, reducer, type DemoState } from '../src/domain/store.js'
import { DEMO_TODAY } from '../src/domain/seed.js'
import { rankCandidates, slotOf } from '../src/domain/backfill.js'

const todays = (s: DemoState) => s.appointments.filter((a) => a.start.startsWith(DEMO_TODAY))

describe('demo store', () => {
  test('starts clean', () => {
    const s = initialState()
    expect(s.recovered).toBe(0)
    expect(s.offers).toHaveLength(0)
    expect(openSlots(s)).toHaveLength(0)
  })
  test('cancelling opens a slot and logs it', () => {
    const s0 = initialState()
    const a = todays(s0)[0]!
    const s1 = reducer(s0, { type: 'cancel', apptId: a.id })
    expect(openSlots(s1).map((x) => x.id)).toEqual([a.id])
    expect(s1.feed[0]?.tone).toBe('bad')
  })
  test('cancelling twice or an unknown id changes nothing', () => {
    const s0 = initialState()
    const a = todays(s0)[0]!
    const s1 = reducer(s0, { type: 'cancel', apptId: a.id })
    expect(reducer(s1, { type: 'cancel', apptId: a.id })).toBe(s1)
    expect(reducer(s0, { type: 'cancel', apptId: 'nope' })).toBe(s0)
  })
  test('confirming marks the appointment confirmed', () => {
    const s0 = initialState()
    const a = todays(s0).find((x) => !x.confirmed)!
    const s1 = reducer(s0, { type: 'confirm', apptId: a.id })
    expect(s1.appointments.find((x) => x.id === a.id)?.status).toBe('confirmed')
  })
  test('an offer needs an open slot and only one can be pending', () => {
    const s0 = initialState()
    const a = todays(s0)[0]!
    expect(reducer(s0, { type: 'offer', apptId: a.id, entryId: s0.waitlist[0]!.id })).toBe(s0)
    const s1 = reducer(s0, { type: 'cancel', apptId: a.id })
    const ranked = rankCandidates(slotOf(a), s1.waitlist, s1.patients, s1.now).candidates
    const s2 = reducer(s1, { type: 'offer', apptId: a.id, entryId: ranked[0]!.entry.id })
    expect(s2.offers[0]?.status).toBe('sent')
    const s3 = reducer(s2, { type: 'offer', apptId: a.id, entryId: ranked[1]!.entry.id })
    expect(s3.offers).toHaveLength(1)
  })
  test('a reply either fills the slot or declines, never both', () => {
    let s = initialState()
    let sawYes = false
    let sawNo = false
    for (const a of todays(s).slice(0, 14)) {
      s = reducer(s, { type: 'cancel', apptId: a.id })
      const top = rankCandidates(slotOf(a), s.waitlist, s.patients, s.now).candidates[0]
      if (!top) continue
      s = reducer(s, { type: 'offer', apptId: a.id, entryId: top.entry.id })
      const offer = s.offers.find((o) => o.apptId === a.id)!
      s = reducer(s, { type: 'reply', offerId: offer.id })
      const after = s.offers.find((o) => o.id === offer.id)!
      expect(['accepted', 'declined']).toContain(after.status)
      if (after.status === 'accepted') {
        sawYes = true
        expect(s.appointments.find((x) => x.id === a.id)?.filledBy).toBeTruthy()
      } else sawNo = true
    }
    expect(sawYes || sawNo).toBe(true)
  })
  test('a filled slot adds revenue, removes the person from the waitlist and adds a booking', () => {
    const s0 = initialState()
    const a = todays(s0)[0]!
    const s1 = reducer(reducer(s0, { type: 'cancel', apptId: a.id }), { type: 'autopilot', apptId: a.id })
    const filled = s1.appointments.find((x) => x.id === a.id)
    if (filled?.filledBy) {
      const b = s1.appointments.find((x) => x.id === filled.filledBy)!
      expect(b.status).toBe('backfilled')
      expect(b.start).toBe(a.start)
      expect(s1.recovered).toBe(b.value)
      expect(s1.waitlist.some((w) => w.patientId === b.patientId && w.treatment === b.treatment)).toBe(false)
      expect(openSlots(s1)).toHaveLength(0)
    } else {
      expect(s1.recovered).toBe(0)
      expect(s1.feed[0]?.text).toMatch(/exhausted/)
    }
  })
  test('autopilot over a busy morning recovers money and never double-books a patient', () => {
    let s = initialState()
    for (const a of todays(s).slice(0, 8)) {
      s = reducer(s, { type: 'cancel', apptId: a.id })
      s = reducer(s, { type: 'autopilot', apptId: a.id })
    }
    expect(s.recovered).toBeGreaterThan(0)
    const accepted = s.offers.filter((o) => o.status === 'accepted')
    expect(new Set(accepted.map((o) => o.entryId)).size).toBe(accepted.length)
    expect(s.recovered).toBe(s.appointments.filter((x) => x.status === 'backfilled').reduce((t, x) => t + x.value, 0))
  })
  test('autopilot on a slot that is not open does nothing', () => {
    const s0 = initialState()
    expect(reducer(s0, { type: 'autopilot', apptId: todays(s0)[0]!.id })).toBe(s0)
  })
  test('settings patch and reset', () => {
    const s0 = initialState()
    const s1 = reducer(s0, { type: 'settings', patch: { highRiskAt: 0.5 } })
    expect(s1.settings.highRiskAt).toBe(0.5)
    expect(s1.settings.clinicName).toBe(s0.settings.clinicName)
    const s2 = reducer(reducer(s1, { type: 'cancel', apptId: todays(s1)[0]!.id }), { type: 'reset' })
    expect(s2.settings.highRiskAt).toBe(s0.settings.highRiskAt)
    expect(openSlots(s2)).toHaveLength(0)
  })
})
