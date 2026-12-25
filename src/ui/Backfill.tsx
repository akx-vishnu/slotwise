import { useEffect, useMemo, useState } from 'react'
import { rankOnServer, type Source } from '../api.js'
import { slotOf, type Ranking } from '../domain/backfill.js'
import { fmtDay, fmtTime } from '../domain/time.js'
import { openSlots } from '../domain/store.js'
import { money, useDemo } from './demo.js'

export function Backfill() {
  const { state, dispatch, risk } = useDemo()
  const slots = openSlots(state)
  const [picked, setPicked] = useState<string | null>(null)
  const slot = slots.find((s) => s.id === picked) ?? slots[0]
  const [ranking, setRanking] = useState<Ranking | null>(null)
  const [meta, setMeta] = useState<{ source: Source; ms: number } | null>(null)
  const key = slot ? `${slot.id}|${state.waitlist.map((w) => w.id).join(',')}` : ''

  useEffect(() => {
    if (!slot) return
    let live = true
    setRanking(null)
    void rankOnServer(slotOf(slot), state.waitlist, state.patients, state.now).then((r) => {
      if (!live) return
      setRanking(r.ranking)
      setMeta({ source: r.source, ms: r.ms })
    })
    return () => {
      live = false
    }
    // The ranking depends on the slot and which people are still waiting, captured by `key`.
    // eslint-disable-next-line
  }, [key])

  const offersForSlot = useMemo(() => state.offers.filter((o) => slot && o.apptId === slot.id), [state.offers, slot])
  const pending = offersForSlot.find((o) => o.status === 'sent')

  if (!slot) {
    const demo = state.appointments.find((a) => a.start.startsWith(state.now.slice(0, 10)) && risk.get(a.id)?.level === 'high' && a.status !== 'cancelled')
    return (
      <section className="empty-state">
        <h2>No open slots right now</h2>
        <p>When a patient cancels, the slot shows up here with the best waitlist matches ranked by urgency, fit and how likely they are to say yes.</p>
        {demo && (
          <button className="btn primary" onClick={() => dispatch({ type: 'cancel', apptId: demo.id })}>
            Simulate a cancellation
          </button>
        )}
        <div className="feed-box"><Feed /></div>
      </section>
    )
  }

  return (
    <section>
      <div className="slotbar">
        {slots.map((s) => (
          <button key={s.id} className={`slotchip ${s.id === slot.id ? 'on' : ''}`} onClick={() => setPicked(s.id)}>
            {fmtDay(s.start)} {fmtTime(s.start)} <small>{s.minutes} min · {money(s.value)}</small>
          </button>
        ))}
      </div>
      <div className="split">
        <div>
          <div className="panel">
            <header className="between">
              <div>
                <h3>Open slot: {fmtDay(slot.start)} at {fmtTime(slot.start)}</h3>
                <p className="muted">{slot.minutes} minutes · was a {slot.treatment.toLowerCase()} worth {money(slot.value)}</p>
              </div>
              <button className="btn primary" disabled={!ranking || ranking.candidates.length === 0 || !!pending} onClick={() => dispatch({ type: 'autopilot', apptId: slot.id })}>
                Autopilot: offer in order until filled
              </button>
            </header>
            {meta && <p className="source">Ranked by {meta.source === 'server' ? 'the Slotwise API (/api/backfill)' : 'the in-browser engine (API unreachable)'} in {meta.ms} ms</p>}
            {!ranking && <p className="muted" role="status">Ranking the waitlist…</p>}
            {ranking && ranking.candidates.length === 0 && <p className="muted">Nobody on the waitlist fits this slot.</p>}
            <ol className="cands">
              {ranking?.candidates.map((c, i) => {
                const offer = offersForSlot.find((o) => o.entryId === c.entry.id)
                return (
                  <li key={c.entry.id} className={`cand ${i === 0 ? 'top' : ''}`}>
                    <div className="cand-main">
                      <b>{c.patient.name}</b> <span className="muted">· {c.entry.treatment} · {money(c.entry.value)}</span>
                      <p className="note">{c.entry.note}</p>
                      <p className="why">{c.reasons.join(' · ')}</p>
                    </div>
                    <div className="cand-side">
                      <span className="ev">Expected {money(c.expectedValue)}</span>
                      {!offer && (
                        <button className="btn ghost" disabled={!!pending} onClick={() => dispatch({ type: 'offer', apptId: slot.id, entryId: c.entry.id })}>
                          Send offer
                        </button>
                      )}
                      {offer?.status === 'sent' && (
                        <button className="btn primary" onClick={() => dispatch({ type: 'reply', offerId: offer.id })}>
                          Simulate their reply
                        </button>
                      )}
                      {offer?.status === 'declined' && <span className="tag bad">Declined</span>}
                    </div>
                    {offer?.status === 'sent' && <blockquote className="sms">{offer.message}</blockquote>}
                  </li>
                )
              })}
            </ol>
            {ranking && ranking.excluded.length > 0 && (
              <details className="excluded">
                <summary>{ranking.excluded.length} on the waitlist ruled out</summary>
                <ul>
                  {ranking.excluded.map((e) => (
                    <li key={e.entry.id}>{e.patient.name}: {e.reason}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
        <aside className="panel">
          <h3>Recovered today</h3>
          <p className="big">{money(state.recovered)}</p>
          <Feed />
          <p className="muted">Replies are simulated with a fixed seed, weighted by each patient's response rate. None of this is real money.</p>
        </aside>
      </div>
    </section>
  )
}

export function Feed() {
  const { state } = useDemo()
  if (state.feed.length === 0) return <p className="muted">Activity shows up here.</p>
  return (
    <ul className="feed" aria-label="Activity">
      {state.feed.slice(0, 8).map((f) => (
        <li key={f.id} className={f.tone}>{f.text}</li>
      ))}
    </ul>
  )
}
