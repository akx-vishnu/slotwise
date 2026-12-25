import { useEffect, useState, type ReactNode } from 'react'
import { DemoProvider, money, useDemo } from './demo.js'
import { Footer } from './Footer.js'
import { Landing } from './Landing.js'
import { Logo } from './Logo.js'
import { Schedule } from './Schedule.js'
import { Backfill } from './Backfill.js'
import { Insights } from './Insights.js'
import { Patients } from './Patients.js'
import { Report } from './Report.js'
import { Settings } from './Settings.js'

export const TABS = ['schedule', 'backfill', 'insights', 'patients', 'report', 'settings'] as const
export type Tab = (typeof TABS)[number]
const LABEL: Record<Tab, string> = { schedule: 'Schedule', backfill: 'Waitlist backfill', insights: 'Insights', patients: 'Patients', report: 'Owner report', settings: 'Settings' }

export function parseHash(hash: string): { page: 'landing' } | { page: 'app'; tab: Tab } {
  const m = /^#\/app(?:\/(\w+))?/.exec(hash)
  if (!m) return { page: 'landing' }
  const tab = TABS.find((t) => t === m[1]) ?? 'schedule'
  return { page: 'app', tab }
}

function useHash(): [string, (h: string) => void] {
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash))
  useEffect(() => {
    const on = (): void => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return [hash, (h) => { location.hash = h; setHash(h) }]
}

function Theme() {
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark')
  useEffect(() => {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('slotwise-theme')
    const prefers = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
    setDark(saved ? saved === 'dark' : prefers)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  return (
    <button className="btn ghost small" aria-pressed={dark} onClick={() => { setDark(!dark); localStorage.setItem('slotwise-theme', !dark ? 'dark' : 'light') }}>
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}

function Shell({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  const { state } = useDemo()
  const body: Record<Tab, ReactNode> = {
    schedule: <Schedule goBackfill={() => go('backfill')} />,
    backfill: <Backfill />,
    insights: <Insights />,
    patients: <Patients />,
    report: <Report />,
    settings: <Settings />,
  }
  return (
    <div className="shell">
      <aside className="side noprint">
        <a href="#/" className="brand"><Logo /></a>
        <p className="clinic">{state.settings.clinicName}</p>
        <nav aria-label="App">
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'on' : ''} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>{LABEL[t]}</button>
          ))}
        </nav>
        <div className="recovered" aria-live="polite"><span>Recovered today</span><b>{money(state.recovered)}</b></div>
        <Theme />
      </aside>
      <main className="main">
        <h1 className="sr-only">{LABEL[tab]}</h1>
        {body[tab]}
      </main>
    </div>
  )
}

export function App() {
  const [hash, setHash] = useHash()
  const route = parseHash(hash)
  return (
    <DemoProvider>
      <div className="page">
        {route.page === 'landing' ? <Landing open={() => setHash('#/app/schedule')} /> : <Shell tab={route.tab} go={(t) => setHash(`#/app/${t}`)} />}
        <Footer />
      </div>
    </DemoProvider>
  )
}
