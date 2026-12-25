import { useMemo, useState } from 'react'
import type { Appointment, RiskResult } from '../domain/types.js'
import { PROVIDERS } from '../domain/seed.js'
import { composeReminder, planReminders } from '../domain/reminders.js'
import { addDays, dayName, fmtDay, fmtTime, weekdayOf } from '../domain/time.js'
import { DEMO_TODAY } from '../domain/seed.js'
import { money, pct, useDemo } from './demo.js'

export function RiskBadge({ risk }: { risk: RiskResult | undefined }) {
  if (!risk) return null
  return (
    <span className={`badge risk-${risk.level}`} title={`${pct(risk.probability)} chance of a no-show`}>
      {risk.level === 'high' ? 'High' : risk.level === 'medium' ? 'Medium' : 'Low'} {pct(risk.probability)}
    </span>
  )
}

function statusTag(a: Appointment): string | null {
  if (a.status === 'cancelled') return a.filledBy ? 'Cancelled, refilled' : 'Cancelled, slot open'
  if (a.status === 'backfilled') return 'Filled from waitlist'
  if (a.confirmed) return 'Confirmed'
  return null
}

function Detail({ appt }: { appt: Appointment }) {
  const { state, dispatch, risk } = useDemo()
  const patient = state.patients.find((p) => p.id === appt.patientId)
  const r = risk.get(appt.id)
  if (!patient || !r) return null
  const plan = planReminders(r.level, patient, appt)
  const maxImpact = Math.max(0.5, ...r.factors.map((f) => Math.abs(f.impact)))
  const closed = appt.status === 'cancelled' || appt.status === 'backfilled'
  return (
    <aside className="panel detail" aria-label="Appointment detail">
      <header>
        <h3>{patient.name}</h3>
        <RiskBadge risk={r} />
      </header>
      <p className="muted">
        {appt.treatment} · {fmtDay(appt.start)} {fmtTime(appt.start)} · {money(appt.value)} · {patient.channel.toUpperCase()}
      </p>
      <h4>Why this score</h4>
      <ul className="factors">
        {r.factors.slice(0, 7).map((f) => (
          <li key={f.key + f.label}>
            <span className="factor-name">{f.label}</span>
            <span className="factor-bar">
              <span className={f.impact > 0 ? 'up' : 'down'} style={{ width: `${(Math.abs(f.impact) / maxImpact) * 100}%` }} />
            </span>
            <span className="factor-detail">{f.detail}</span>
          </li>
        ))}
      </ul>
      <h4>Reminder plan</h4>
      <ol className="remind">
        {plan.map((s) => (
          <li key={s.kind + s.hoursBefore}>
            <b>{s.hoursBefore >= 24 ? `${s.hoursBefore / 24} day${s.hoursBefore === 24 ? '' : 's'}` : `${s.hoursBefore} h`} before</b> {s.label}
          </li>
        ))}
      </ol>
      <blockquote className="sms">{composeReminder(plan[0]?.kind ?? 'reminder', patient, appt, state.settings.clinicName)}</blockquote>
      {!closed && (
        <div className="actions">
          {!appt.confirmed && (
            <button className="btn ghost" onClick={() => dispatch({ type: 'confirm', apptId: appt.id })}>
              Mark confirmed
            </button>
          )}
          <button className="btn danger" onClick={() => dispatch({ type: 'cancel', apptId: appt.id })}>
            Patient cancelled
          </button>
        </div>
      )}
    </aside>
  )
}

export function Schedule({ goBackfill }: { goBackfill: () => void }) {
  const { state, risk } = useDemo()
  const days = [0, 1, 2, 3, 4].map((i) => addDays(DEMO_TODAY, i))
  const [day, setDay] = useState(DEMO_TODAY)
  const [selected, setSelected] = useState<string | null>(null)
  const list = useMemo(() => state.appointments.filter((a) => a.start.startsWith(day)).sort((a, b) => a.start.localeCompare(b.start)), [state.appointments, day])
  const live = list.filter((a) => a.status !== 'cancelled' || a.filledBy)
  const high = list.filter((a) => risk.get(a.id)?.level === 'high' && a.status !== 'cancelled')
  const atRisk = high.reduce((s, a) => s + a.value * (risk.get(a.id)?.probability ?? 0), 0)
  const open = list.filter((a) => a.status === 'cancelled' && !a.filledBy).length
  const current = state.appointments.find((a) => a.id === selected)
  return (
    <section>
      <div className="kpis">
        <div className="kpi"><span>Booked</span><b>{live.length}</b></div>
        <div className="kpi"><span>High risk</span><b>{high.length}</b></div>
        <div className="kpi"><span>Revenue at risk</span><b>{money(atRisk)}</b></div>
        <div className="kpi"><span>Open slots</span><b>{open}</b>{open > 0 && <button className="link" onClick={goBackfill}>Fill them</button>}</div>
      </div>
      <div className="daytabs" role="tablist" aria-label="Day">
        {days.map((d) => (
          <button key={d} role="tab" aria-selected={d === day} className={d === day ? 'on' : ''} onClick={() => setDay(d)}>
            {dayName(weekdayOf(d))} <small>{d.slice(8)}</small>
          </button>
        ))}
      </div>
      <p className="hint">Click an appointment to see why it was flagged. Cancel one to watch Slotwise refill it.</p>
      <div className="split">
        <div className="cols">
          {PROVIDERS.map((prov) => (
            <div key={prov.id} className="col">
              <h3>{prov.name} <small>{prov.role}</small></h3>
              {list.filter((a) => a.providerId === prov.id).map((a) => {
                const p = state.patients.find((x) => x.id === a.patientId)
                const tag = statusTag(a)
                return (
                  <button key={a.id} className={`appt ${a.status} ${selected === a.id ? 'sel' : ''}`} onClick={() => setSelected(a.id)} aria-label={`${fmtTime(a.start)} ${p?.name ?? ''} ${a.treatment}`}>
                    <span className="time">{fmtTime(a.start)}</span>
                    <span className="who">{p?.name ?? 'Unknown'}</span>
                    <span className="what">{a.treatment} · {money(a.value)}</span>
                    <span className="row">
                      {a.status === 'cancelled' || a.status === 'backfilled' ? null : <RiskBadge risk={risk.get(a.id)} />}
                      {tag && <span className="tag">{tag}</span>}
                    </span>
                  </button>
                )
              })}
              {list.filter((a) => a.providerId === prov.id).length === 0 && <p className="muted">No bookings.</p>}
            </div>
          ))}
        </div>
        {current ? <Detail appt={current} /> : <aside className="panel detail empty"><p>Select an appointment to see its no-show factors and reminder plan.</p></aside>}
      </div>
    </section>
  )
}
