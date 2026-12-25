import { useMemo, useState } from 'react'
import { fmtDay, fmtTime } from '../domain/time.js'
import { RiskBadge } from './Schedule.js'
import { money, useDemo } from './demo.js'

export function Patients() {
  const { state, risk } = useDemo()
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const byPatient = new Map<string, { appt: (typeof state.appointments)[number]; p: number }>()
    for (const a of state.appointments) {
      if (a.status === 'cancelled') continue
      const r = risk.get(a.id)
      if (!r) continue
      const prev = byPatient.get(a.patientId)
      if (!prev || r.probability > prev.p) byPatient.set(a.patientId, { appt: a, p: r.probability })
    }
    return [...byPatient.values()]
      .map(({ appt }) => ({ appt, patient: state.patients.find((p) => p.id === appt.patientId) }))
      .filter((r) => r.patient && r.patient.name.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => (risk.get(b.appt.id)?.probability ?? 0) - (risk.get(a.appt.id)?.probability ?? 0))
  }, [state.appointments, state.patients, risk, q])
  return (
    <section>
      <div className="between">
        <h2>Patients with upcoming visits</h2>
        <input className="search" type="search" placeholder="Search patients" aria-label="Search patients" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>Patient</th><th>Next visit</th><th>History</th><th>Reach</th><th>Value</th><th>No-show risk</th></tr>
          </thead>
          <tbody>
            {rows.map(({ appt, patient }) => (
              <tr key={appt.id}>
                <td>{patient?.name}</td>
                <td>{fmtDay(appt.start)} {fmtTime(appt.start)}</td>
                <td>{patient?.priorNoShows} missed of {patient?.priorVisits}</td>
                <td>{patient?.channel.toUpperCase()}</td>
                <td>{money(appt.value)}</td>
                <td><RiskBadge risk={risk.get(appt.id)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="muted pad">No patients match “{q}”.</p>}
      </div>
    </section>
  )
}
