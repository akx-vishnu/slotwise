// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App, parseHash } from '../src/ui/App.js'
import { toCsv } from '../src/ui/Report.js'
import { fetchReport, rankOnServer } from '../src/api.js'
import { buildClinic } from '../src/domain/seed.js'

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const openApp = async (tab = 'schedule'): Promise<void> => {
  location.hash = `#/app/${tab}`
  render(<App />)
  await screen.findByRole('navigation', { name: 'App' })
}

describe('routing', () => {
  test('parseHash', () => {
    expect(parseHash('')).toEqual({ page: 'landing' })
    expect(parseHash('#/app')).toEqual({ page: 'app', tab: 'schedule' })
    expect(parseHash('#/app/insights')).toEqual({ page: 'app', tab: 'insights' })
    expect(parseHash('#/app/unknown')).toEqual({ page: 'app', tab: 'schedule' })
  })
})

describe('landing page', () => {
  test('shows the value proposition and opens the demo', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Stop losing revenue/)
    fireEvent.click(screen.getAllByRole('button', { name: /live demo/i })[0]!)
    expect(await screen.findByRole('navigation', { name: 'App' })).toBeTruthy()
    expect(location.hash).toBe('#/app/schedule')
  })
  test('the ROI calculator reacts to its sliders', () => {
    render(<App />)
    const section = document.getElementById('roi')!
    const before = section.textContent
    const slider = within(section).getByLabelText(/Appointments per month/i)
    fireEvent.change(slider, { target: { value: '1200' } })
    expect(section.textContent).not.toBe(before)
    expect(section.textContent).toMatch(/Recovered every month/)
  })
  test('pricing and how it works are present', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'How it works' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Pricing' })).toBeTruthy()
    expect(screen.getAllByText('Clinic').length).toBeGreaterThan(0)
  })
})

describe('credit footer', () => {
  test('is on the landing page and inside the app, with the right links', async () => {
    render(<App />)
    for (const check of [() => undefined, async () => { fireEvent.click(screen.getAllByRole('button', { name: /live demo/i })[0]!); await screen.findByRole('navigation', { name: 'App' }) }]) {
      await check()
      const name = screen.getByRole('link', { name: 'Akshaj V Nair' })
      expect(name.getAttribute('href')).toBe('https://akshajvnair.vercel.app')
      expect(name.getAttribute('target')).toBe('_blank')
      const gh = screen.getByRole('link', { name: /akx-vishnu on GitHub/ })
      expect(gh.getAttribute('href')).toBe('https://github.com/akx-vishnu')
      expect(screen.getByRole('link', { name: 'Hire me' }).getAttribute('href')).toBe('https://akshajvnair.vercel.app')
    }
  })
})

describe('schedule', () => {
  test('shows three providers and risk badges', async () => {
    await openApp()
    expect(screen.getByText('Dr. Meera Iyer')).toBeTruthy()
    expect(screen.getByText('Priya Nair')).toBeTruthy()
    expect(document.querySelectorAll('.badge.risk-high').length).toBeGreaterThan(2)
    expect(document.querySelectorAll('.badge.risk-low').length).toBeGreaterThan(0)
  })
  test('selecting an appointment explains the score and the reminder plan', async () => {
    await openApp()
    fireEvent.click(document.querySelector('.appt')!)
    expect(await screen.findByText('Why this score')).toBeTruthy()
    expect(screen.getByText('Reminder plan')).toBeTruthy()
    expect(document.querySelectorAll('.factors li').length).toBeGreaterThan(1)
  })
  test('switching day changes the list', async () => {
    await openApp()
    const first = document.querySelector('.appt')!.textContent
    fireEvent.click(screen.getByRole('tab', { name: /Tue/ }))
    expect(document.querySelector('.appt')!.textContent).not.toBe(first)
  })
})

describe('main flow: cancel, offer, recover', () => {
  test('a cancelled slot is refilled by autopilot and the money shows up', async () => {
    await openApp()
    fireEvent.click(document.querySelector('.appt.scheduled, .appt.confirmed')!)
    fireEvent.click(await screen.findByRole('button', { name: 'Patient cancelled' }))
    expect(document.querySelector('.appt.cancelled')).toBeTruthy()
    expect(screen.getByText(/Open slots/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Waitlist backfill' }))
    expect(await screen.findByText(/Open slot:/)).toBeTruthy()
    await waitFor(() => expect(document.querySelectorAll('.cand').length).toBeGreaterThan(0))
    expect(screen.getByText(/in-browser engine \(API unreachable\)/)).toBeTruthy()

    const auto = screen.getByRole('button', { name: /Autopilot/ })
    await act(async () => {
      fireEvent.click(auto)
    })
    const feed = screen.getByRole('list', { name: 'Activity' })
    expect(feed.textContent).toMatch(/took the|declined|exhausted/)
    const recovered = document.querySelector('.recovered b')!.textContent
    expect(recovered).toMatch(/^\$\d/)
  })
  test('manual offer then simulated reply', async () => {
    await openApp('backfill')
    fireEvent.click(await screen.findByRole('button', { name: 'Simulate a cancellation' }))
    await waitFor(() => expect(document.querySelectorAll('.cand').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByRole('button', { name: 'Send offer' })[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'Simulate their reply' }))
    await waitFor(() => expect(screen.getByRole('list', { name: 'Activity' }).textContent).toMatch(/took the|declined/))
  })
  test('empty state explains itself', async () => {
    await openApp('backfill')
    expect(await screen.findByText('No open slots right now')).toBeTruthy()
  })
  test('state survives a reload through localStorage', async () => {
    await openApp('backfill')
    fireEvent.click(await screen.findByRole('button', { name: 'Simulate a cancellation' }))
    await screen.findByText(/Open slot:/)
    cleanup()
    render(<App />)
    expect(await screen.findByText(/Open slot:/)).toBeTruthy()
  })
})

describe('other modules', () => {
  test('insights show the charts and the calibration check', async () => {
    await openApp('insights')
    expect(screen.getByLabelText('Weekly no-show rate')).toBeTruthy()
    expect(screen.getByLabelText('No-show rate by weekday')).toBeTruthy()
    expect(screen.getByText('Can you trust the score?')).toBeTruthy()
  })
  test('patients can be searched', async () => {
    await openApp('patients')
    const rows = document.querySelectorAll('tbody tr').length
    expect(rows).toBeGreaterThan(20)
    fireEvent.change(screen.getByLabelText('Search patients'), { target: { value: 'zzzzqq' } })
    expect(document.querySelectorAll('tbody tr')).toHaveLength(0)
    expect(screen.getByText(/No patients match/)).toBeTruthy()
  })
  test('report builds without the API and exports CSV', async () => {
    await openApp('report')
    expect(await screen.findByText('Weekly owner report')).toBeTruthy()
    expect(screen.getByText(/High-risk bookings to call first/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Print or save as PDF/ })).toBeTruthy()
    const { report } = await fetchReport()
    const csv = toCsv(report)
    expect(csv.split('\n')[0]).toBe('patient,when,treatment,value,no_show_probability,top_factor')
    expect(csv.split('\n').length).toBe(report.atRisk.length + 1)
  })
  test('settings change the clinic name everywhere and reset works', async () => {
    await openApp('settings')
    fireEvent.change(screen.getByLabelText('Clinic name'), { target: { value: 'Harbour Physio' } })
    expect(document.querySelector('.clinic')!.textContent).toBe('Harbour Physio')
    fireEvent.click(screen.getByRole('button', { name: /Reset the demo clinic/ }))
    expect(document.querySelector('.clinic')!.textContent).toBe('Maple Dental Studio')
  })
  test('raising the high-risk threshold reduces the number of high-risk badges', async () => {
    await openApp()
    const before = document.querySelectorAll('.badge.risk-high').length
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.change(screen.getByLabelText(/High-risk threshold/), { target: { value: '0.6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }))
    expect(document.querySelectorAll('.badge.risk-high').length).toBeLessThan(before)
  })
})

describe('api client fallback', () => {
  const c = buildClinic()
  const slot = { start: '2026-12-28T09:30', minutes: 60, providerId: 'dr-iyer' }
  test('falls back to the browser engine when the API is down', async () => {
    const r = await rankOnServer(slot, c.waitlist, c.patients, '2026-12-28T07:30')
    expect(r.source).toBe('browser')
    expect(r.ranking.candidates.length).toBeGreaterThan(0)
  })
  test('uses the server result when it answers with JSON', async () => {
    const fake = { candidates: [], excluded: [] }
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(fake), { headers: { 'content-type': 'application/json' } }))))
    const r = await rankOnServer(slot, c.waitlist, c.patients, '2026-12-28T07:30')
    expect(r.source).toBe('server')
    expect(r.ranking).toEqual(fake)
  })
  test('treats an HTML response as a failure', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }))))
    expect((await fetchReport()).source).toBe('browser')
  })
})
