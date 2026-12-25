import { describe, expect, test } from 'vitest'
import { buildClinic, DEMO_TODAY, PROVIDERS } from '../src/domain/seed.js'
import { acceptProbability, ineligibleReason, offerAccepted, rankCandidates } from '../src/domain/backfill.js'
import { composeOffer, composeReminder, planReminders } from '../src/domain/reminders.js'
import { byHour, byLeadTime, byWeekday, calibration, projectRoi, summarize, weeklyTrend } from '../src/domain/analytics.js'
import { buildReport } from '../src/domain/report.js'
import { DEFAULT_SETTINGS, scoreRisk } from '../src/domain/risk.js'
import { appt, entry, patient } from './fixtures.js'

const clinic = buildClinic()

describe('demo clinic seed', () => {
  test('is deterministic', () => {
    const again = buildClinic()
    expect(again.history.length).toBe(clinic.history.length)
    expect(again.history[10]).toEqual(clinic.history[10])
    expect(again.waitlist).toEqual(clinic.waitlist)
  })
  test('has realistic size and no-show rate', () => {
    expect(clinic.patients).toHaveLength(240)
    expect(clinic.history.length).toBeGreaterThan(900)
    const s = summarize(clinic.history)
    expect(s.rate).toBeGreaterThan(0.08)
    expect(s.rate).toBeLessThan(0.22)
    expect(s.lostRevenue).toBeGreaterThan(10_000)
  })
  test('today has a spread of risk levels', () => {
    const today = clinic.upcoming.filter((a) => a.start.startsWith(DEMO_TODAY))
    const levels = new Set(today.map((a) => scoreRisk(a, clinic.patients.find((p) => p.id === a.patientId)!).level))
    expect(today.length).toBeGreaterThan(12)
    expect(levels.size).toBe(3)
  })
  test('no provider is double-booked', () => {
    for (const prov of PROVIDERS) {
      const list = clinic.upcoming.filter((a) => a.providerId === prov.id).sort((a, b) => a.start.localeCompare(b.start))
      for (let i = 1; i < list.length; i++) {
        const prev = list[i - 1]!
        const cur = list[i]!
        if (prev.start.slice(0, 10) !== cur.start.slice(0, 10)) continue
        const prevEnd = Number(prev.start.slice(11, 13)) * 60 + Number(prev.start.slice(14, 16)) + prev.minutes
        const curStart = Number(cur.start.slice(11, 13)) * 60 + Number(cur.start.slice(14, 16))
        expect(curStart).toBeGreaterThanOrEqual(prevEnd)
      }
    }
  })
  test('every appointment points at a real patient', () => {
    const ids = new Set(clinic.patients.map((p) => p.id))
    for (const a of [...clinic.history, ...clinic.upcoming]) expect(ids.has(a.patientId)).toBe(true)
    for (const w of clinic.waitlist) expect(ids.has(w.patientId)).toBe(true)
  })
})

describe('backfill ranking', () => {
  const slot = { start: '2026-12-29T10:15', minutes: 60, providerId: 'dr-iyer' }
  test('rules out entries that are too long or unavailable, with a reason', () => {
    expect(ineligibleReason(entry({ minutes: 90 }), slot)).toMatch(/needs 90/)
    expect(ineligibleReason(entry({ availability: { days: [1], fromHour: 8, toHour: 18 } }), slot)).toMatch(/weekday/)
    expect(ineligibleReason(entry({ availability: { days: [2], fromHour: 13, toHour: 18 } }), slot)).toMatch(/only free/)
    expect(ineligibleReason(entry({ minutes: 45 }), slot)).toBeNull()
  })
  test('a treatment that would run past the availability window is excluded', () => {
    expect(ineligibleReason(entry({ minutes: 60, availability: { days: [2], fromHour: 8, toHour: 11 } }), slot)).toMatch(/only free/)
  })
  test('ranks by expected value and fit, best first', () => {
    const patients = [patient({ id: 'a', responseRate: 0.95 }), patient({ id: 'b', responseRate: 0.3 })]
    const wl = [entry({ id: 'w1', patientId: 'b', value: 260 }), entry({ id: 'w2', patientId: 'a', value: 260 })]
    const r = rankCandidates(slot, wl, patients, '2026-12-28T07:30')
    expect(r.candidates.map((c) => c.entry.id)).toEqual(['w2', 'w1'])
    expect(r.candidates[0]!.expectedValue).toBeGreaterThan(r.candidates[1]!.expectedValue)
  })
  test('excluded entries are reported, not dropped', () => {
    const r = rankCandidates(slot, [entry({ id: 'w1', minutes: 120 })], [patient({})], '2026-12-28T07:30')
    expect(r.candidates).toHaveLength(0)
    expect(r.excluded[0]?.reason).toMatch(/needs 120/)
  })
  test('accept probability is bounded and falls with distance', () => {
    const near = acceptProbability(entry({}), patient({ distanceKm: 2 }), slot, '2026-12-28T07:30')
    const far = acceptProbability(entry({}), patient({ distanceKm: 60 }), slot, '2026-12-28T07:30')
    expect(far).toBeLessThan(near)
    expect(near).toBeLessThanOrEqual(0.97)
    expect(far).toBeGreaterThanOrEqual(0.05)
  })
  test('offer replies are deterministic', () => {
    const e = entry({})
    expect(offerAccepted(e, 'a1', 0.5)).toBe(offerAccepted(e, 'a1', 0.5))
    expect(offerAccepted(e, 'a1', 1)).toBe(true)
    expect(offerAccepted(e, 'a1', 0)).toBe(false)
  })
  test('works on the full demo waitlist', () => {
    const r = rankCandidates({ start: '2026-12-28T09:30', minutes: 60, providerId: 'dr-iyer' }, clinic.waitlist, clinic.patients, '2026-12-28T07:30')
    expect(r.candidates.length + r.excluded.length).toBe(clinic.waitlist.length)
    expect(r.candidates.length).toBeGreaterThan(2)
  })
})

describe('reminders', () => {
  const p = patient({})
  test('higher risk gets more touchpoints', () => {
    const low = planReminders('low', p, appt({}))
    const med = planReminders('medium', p, appt({}))
    const high = planReminders('high', p, appt({}))
    expect(low.length).toBe(1)
    expect(med.length).toBeGreaterThan(low.length)
    expect(high.length).toBeGreaterThan(med.length)
  })
  test('deposit nudge only for valuable, unpaid bookings', () => {
    expect(planReminders('high', p, appt({ value: 720 })).some((s) => s.kind === 'deposit')).toBe(true)
    expect(planReminders('high', p, appt({ value: 120 })).some((s) => s.kind === 'deposit')).toBe(false)
    expect(planReminders('high', p, appt({ value: 720, depositPaid: true })).some((s) => s.kind === 'deposit')).toBe(false)
  })
  test('call task only when unconfirmed', () => {
    expect(planReminders('high', p, appt({ confirmed: false })).some((s) => s.kind === 'call')).toBe(true)
    expect(planReminders('high', p, appt({ confirmed: true })).some((s) => s.kind === 'call')).toBe(false)
  })
  test('messages use the first name, the time and the clinic', () => {
    const msg = composeReminder('confirm', patient({ name: 'Maya Shah' }), appt({ start: '2026-12-29T10:15' }), 'Maple Dental Studio')
    expect(msg).toContain('Hi Maya')
    expect(msg).toContain('10:15 AM')
    expect(msg).toContain('Maple Dental Studio')
    expect(composeOffer(patient({ name: 'Maya Shah' }), { start: '2026-12-29T10:15', minutes: 60, providerId: 'x' }, 'Filling', 'Maple')).toContain('Reply YES')
    expect(composeReminder('call', patient({}), appt({}), 'Maple')).toMatch(/^Call Test Patient/)
  })
})

describe('analytics', () => {
  test('summarize ignores cancelled visits', () => {
    const s = summarize([appt({ status: 'completed' }), appt({ status: 'no_show', value: 100 }), appt({ status: 'cancelled' })])
    expect(s).toEqual({ total: 2, noShows: 1, rate: 0.5, lostRevenue: 100 })
    expect(summarize([]).rate).toBe(0)
  })
  test('buckets cover every visit once', () => {
    const total = summarize(clinic.history).total
    for (const rows of [byWeekday(clinic.history), byLeadTime(clinic.history), byHour(clinic.history)]) {
      expect(rows.reduce((s, r) => s + r.total, 0)).toBe(total)
    }
    expect(byWeekday(clinic.history).map((r) => r.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
  })
  test('longer lead time has a higher no-show rate in the history', () => {
    const rows = byLeadTime(clinic.history)
    expect(rows[3]!.rate).toBeGreaterThan(rows[0]!.rate)
  })
  test('weekly trend is ordered and sums to the total', () => {
    const t = weeklyTrend(clinic.history)
    expect(t.length).toBeGreaterThanOrEqual(11)
    for (let i = 1; i < t.length; i++) expect(t[i]!.weekStart > t[i - 1]!.weekStart).toBe(true)
    expect(t.reduce((s, w) => s + w.total, 0)).toBe(summarize(clinic.history).total)
  })
  test('the model is calibrated: higher bands really no-show more', () => {
    const bins = calibration(clinic.history, clinic.patients, DEFAULT_SETTINGS).filter((b) => b.n > 20)
    expect(bins.length).toBeGreaterThanOrEqual(3)
    expect(bins[bins.length - 1]!.actual).toBeGreaterThan(bins[0]!.actual)
    for (const b of bins) expect(Math.abs(b.predicted - b.actual)).toBeLessThan(0.2)
  })
  test('ROI maths', () => {
    const r = projectRoi({ monthlyAppointments: 400, noShowRate: 0.15, avgValue: 200, reminderLift: 0.3, backfillRate: 0.5, planPrice: 149 })
    expect(r.lostToday).toBe(12000)
    expect(r.afterReminders).toBe(8400)
    expect(r.afterBackfill).toBe(4200)
    expect(r.recovered).toBe(7800)
    expect(r.net).toBe(7651)
    expect(r.paybackDays).toBe(1)
    expect(projectRoi({ monthlyAppointments: 0, noShowRate: 0, avgValue: 0, reminderLift: 0.3, backfillRate: 0.5, planPrice: 149 }).paybackDays).toBe(Infinity)
  })
})

describe('weekly report', () => {
  test('lists only high-risk upcoming bookings, biggest exposure first', () => {
    const rep = buildReport(clinic.history, clinic.upcoming, clinic.patients, DEFAULT_SETTINGS, DEMO_TODAY)
    expect(rep.clinic).toBe('Maple Dental Studio')
    expect(rep.atRisk.length).toBeGreaterThan(2)
    for (let i = 1; i < rep.atRisk.length; i++) {
      const a = rep.atRisk[i - 1]!
      const b = rep.atRisk[i]!
      expect(a.probability * a.value).toBeGreaterThanOrEqual(b.probability * b.value)
    }
    expect(rep.atRisk.every((r) => r.probability >= DEFAULT_SETTINGS.highRiskAt)).toBe(true)
    expect(rep.revenueAtRisk).toBeGreaterThan(0)
    expect(rep.lastWeek?.total).toBeGreaterThan(0)
  })
  test('a stricter threshold lists fewer bookings', () => {
    const loose = buildReport(clinic.history, clinic.upcoming, clinic.patients, { ...DEFAULT_SETTINGS, highRiskAt: 0.25 }, DEMO_TODAY)
    const strict = buildReport(clinic.history, clinic.upcoming, clinic.patients, { ...DEFAULT_SETTINGS, highRiskAt: 0.6 }, DEMO_TODAY)
    expect(strict.atRisk.length).toBeLessThan(loose.atRisk.length)
  })
})
