import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { initialState, reducer, type Action, type DemoState } from '../domain/store.js'
import { scoreRisk } from '../domain/risk.js'
import type { RiskResult } from '../domain/types.js'

const KEY = 'slotwise-demo-v1'
type Saved = Pick<DemoState, 'appointments' | 'waitlist' | 'offers' | 'feed' | 'settings' | 'recovered' | 'counter'>

function load(): DemoState {
  const base = initialState()
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    if (!raw) return base
    const saved = JSON.parse(raw) as Saved
    if (!Array.isArray(saved.appointments) || !Array.isArray(saved.waitlist)) return base
    return { ...base, ...saved }
  } catch {
    return base
  }
}

interface Ctx {
  state: DemoState
  dispatch: Dispatch<Action>
  risk: Map<string, RiskResult>
}

const DemoContext = createContext<Ctx | null>(null)

export function DemoProvider({ children, fresh = false }: { children: ReactNode; fresh?: boolean }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => (fresh ? initialState() : load()))
  useEffect(() => {
    if (fresh || typeof localStorage === 'undefined') return
    const { appointments, waitlist, offers, feed, settings, recovered, counter } = state
    try {
      localStorage.setItem(KEY, JSON.stringify({ appointments, waitlist, offers, feed, settings, recovered, counter }))
    } catch {
      /* storage full or blocked: the demo still works without it */
    }
  }, [state, fresh])
  const risk = useMemo(() => {
    const byId = new Map(state.patients.map((p) => [p.id, p]))
    const out = new Map<string, RiskResult>()
    for (const a of state.appointments) {
      const p = byId.get(a.patientId)
      if (p) out.set(a.id, scoreRisk(a, p, state.settings))
    }
    return out
  }, [state.appointments, state.patients, state.settings])
  const value = useMemo(() => ({ state, dispatch, risk }), [state, risk])
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo(): Ctx {
  const ctx = useContext(DemoContext)
  if (!ctx) throw new Error('useDemo must be used inside DemoProvider')
  return ctx
}

export const money = (n: number): string => `$${Math.round(n).toLocaleString('en-US')}`
export const pct = (n: number, digits = 0): string => `${(n * 100).toFixed(digits)}%`
