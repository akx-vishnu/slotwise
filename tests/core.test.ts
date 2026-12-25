import { describe, expect, test } from 'vitest'
import { addDays, addMinutes, dayName, daysBetween, fmtDay, fmtTime, hourOf, makeStart, mondayOf, weekdayOf } from '../src/domain/time.js'
import { hashUnit, mulberry32 } from '../src/domain/rng.js'
import { DEFAULT_SETTINGS, levelFor, scoreRisk } from '../src/domain/risk.js'
import { appt, patient } from './fixtures.js'

describe('time helpers', () => {
  test('weekday and day arithmetic', () => {
    expect(weekdayOf('2026-12-28T09:00')).toBe(1)
    expect(dayName(weekdayOf('2026-12-27'))).toBe('Sun')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-12-20', '2026-12-28')).toBe(8)
    expect(daysBetween('2026-12-28', '2026-12-20')).toBe(-8)
  })
  test('mondayOf finds the start of the week, including Sundays', () => {
    expect(mondayOf('2026-12-30T10:00')).toBe('2026-12-28')
    expect(mondayOf('2026-12-27')).toBe('2026-12-21')
    expect(mondayOf('2026-12-28')).toBe('2026-12-28')
  })
  test('makeStart pads and rounds quarter hours', () => {
    expect(makeStart('2026-12-28', 8.75)).toBe('2026-12-28T08:45')
    expect(makeStart('2026-12-28', 13)).toBe('2026-12-28T13:00')
    expect(hourOf('2026-12-28T10:15')).toBe(10.25)
  })
  test('addMinutes crosses the hour and the day', () => {
    expect(addMinutes('2026-12-28T09:30', 90)).toBe('2026-12-28T11:00')
    expect(addMinutes('2026-12-28T23:30', 60)).toBe('2026-12-29T00:30')
  })
  test('formatting', () => {
    expect(fmtTime('2026-12-28T13:05')).toBe('1:05 PM')
    expect(fmtTime('2026-12-28T00:10')).toBe('12:10 AM')
    expect(fmtDay('2026-12-28T09:00')).toBe('Mon 28 Dec')
  })
})

describe('rng', () => {
  test('mulberry32 is deterministic and in range', () => {
    const a = mulberry32(7)
    const b = mulberry32(7)
    for (let i = 0; i < 20; i++) {
      const v = a()
      expect(v).toBe(b())
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
  test('hashUnit is stable and differs by input', () => {
    expect(hashUnit('abc')).toBe(hashUnit('abc'))
    expect(hashUnit('abc')).not.toBe(hashUnit('abd'))
  })
})

describe('risk model', () => {
  test('a reliable, confirmed patient is low risk', () => {
    const r = scoreRisk(appt({ confirmed: true, start: '2026-12-30T10:15', bookedAt: '2026-12-28' }), patient({ priorVisits: 12, priorNoShows: 0, channel: 'whatsapp', age: 45 }))
    expect(r.level).toBe('low')
    expect(r.probability).toBeLessThan(0.1)
  })
  test('a chronic no-shower booked far ahead on a Friday evening is high risk', () => {
    const r = scoreRisk(appt({ start: '2026-12-25T16:45', bookedAt: '2026-11-10', firstVisit: false }), patient({ priorVisits: 8, priorNoShows: 4, priorLateCancels: 2, age: 24, channel: 'email', distanceKm: 25 }))
    expect(r.level).toBe('high')
    expect(r.probability).toBeGreaterThan(0.6)
  })
  test('confirming or paying a deposit lowers risk', () => {
    const p = patient({ priorVisits: 6, priorNoShows: 2 })
    const base = scoreRisk(appt({}), p).probability
    expect(scoreRisk(appt({ confirmed: true }), p).probability).toBeLessThan(base)
    expect(scoreRisk(appt({ depositPaid: true }), p).probability).toBeLessThan(base)
  })
  test('more past no-shows never lowers the score', () => {
    const scores = [0, 1, 2, 3, 4].map((n) => scoreRisk(appt({}), patient({ priorVisits: 8, priorNoShows: n })).probability)
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1] as number)
  })
  test('longer lead time raises risk', () => {
    const p = patient({})
    const near = scoreRisk(appt({ bookedAt: '2026-12-27' }), p).probability
    const far = scoreRisk(appt({ bookedAt: '2026-11-01' }), p).probability
    expect(far).toBeGreaterThan(near)
  })
  test('factors are sorted by size and explain the score', () => {
    const r = scoreRisk(appt({ firstVisit: true, confirmed: true }), patient({ priorVisits: 10, priorNoShows: 5 }))
    const sizes = r.factors.map((f) => Math.abs(f.impact))
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes)
    expect(r.factors.some((f) => f.key === 'history')).toBe(true)
    expect(r.factors.find((f) => f.key === 'confirmed')?.impact).toBeLessThan(0)
  })
  test('probability stays between 0 and 1 for extreme inputs', () => {
    const hi = scoreRisk(appt({ bookedAt: '2020-01-01' }), patient({ priorVisits: 1, priorNoShows: 1, priorLateCancels: 9, age: 19, channel: 'email', distanceKm: 99 }))
    expect(hi.probability).toBeLessThan(1)
    expect(hi.probability).toBeGreaterThan(0)
  })
  test('thresholds decide the level', () => {
    expect(levelFor(0.5)).toBe('high')
    expect(levelFor(0.2)).toBe('medium')
    expect(levelFor(0.05)).toBe('low')
    expect(levelFor(0.2, { highRiskAt: 0.15, mediumRiskAt: 0.05 })).toBe('high')
    expect(DEFAULT_SETTINGS.highRiskAt).toBeGreaterThan(DEFAULT_SETTINGS.mediumRiskAt)
  })
})
