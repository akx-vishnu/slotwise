import { useEffect, useState } from 'react'
import { fetchReport, type Source } from '../api.js'
import type { WeeklyReport } from '../domain/report.js'
import { money, pct, useDemo } from './demo.js'

export function toCsv(report: WeeklyReport): string {
  const head = 'patient,when,treatment,value,no_show_probability,top_factor'
  const rows = report.atRisk.map((r) => [r.patient, r.when, r.treatment, r.value, r.probability.toFixed(3), r.topFactor].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
  return [head, ...rows].join('\n')
}

export function Report() {
  const { state } = useDemo()
  const [data, setData] = useState<{ report: WeeklyReport; source: Source } | null>(null)
  useEffect(() => {
    let live = true
    void fetchReport().then((r) => live && setData(r))
    return () => {
      live = false
    }
  }, [])
  if (!data) return <p className="muted" role="status">Building the weekly report…</p>
  const { report } = data
  const download = (): void => {
    const url = URL.createObjectURL(new Blob([toCsv(report)], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'slotwise-at-risk.csv'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <section className="report">
      <div className="between noprint">
        <h2>Weekly owner report</h2>
        <div className="actions">
          <button className="btn ghost" onClick={download}>Download CSV</button>
          <button className="btn primary" onClick={() => window.print()}>Print or save as PDF</button>
        </div>
      </div>
      <article className="paper">
        <header>
          <h1>{report.clinic}</h1>
          <p>No-show report for the week of {report.generatedFor}</p>
        </header>
        <div className="kpis">
          <div className="kpi"><span>Visits, last 12 weeks</span><b>{report.history.total.toLocaleString('en-US')}</b></div>
          <div className="kpi"><span>No-show rate</span><b>{pct(report.history.rate, 1)}</b></div>
          <div className="kpi"><span>Revenue lost</span><b>{money(report.history.lostRevenue)}</b></div>
          <div className="kpi"><span>Revenue at risk this week</span><b>{money(report.revenueAtRisk)}</b></div>
        </div>
        <p>
          Last full week: {report.lastWeek ? `${report.lastWeek.noShows} no-shows of ${report.lastWeek.total} visits (${pct(report.lastWeek.rate, 1)}), ${money(report.lastWeek.lost)} lost.` : 'no data.'}{' '}
          {state.recovered > 0 ? `This session Slotwise recovered ${money(state.recovered)} by refilling cancelled slots.` : ''}
        </p>
        <h3>High-risk bookings to call first</h3>
        <table>
          <thead><tr><th>Patient</th><th>When</th><th>Treatment</th><th>Value</th><th>Chance</th><th>Main reason</th></tr></thead>
          <tbody>
            {report.atRisk.slice(0, 12).map((r) => (
              <tr key={r.appointmentId}><td>{r.patient}</td><td>{r.when}</td><td>{r.treatment}</td><td>{money(r.value)}</td><td>{pct(r.probability)}</td><td>{r.topFactor}</td></tr>
            ))}
          </tbody>
        </table>
        {report.atRisk.length === 0 && <p className="muted">No high-risk bookings this week.</p>}
      </article>
      <p className="muted noprint">Built by {data.source === 'server' ? 'the Slotwise API (/api/report)' : 'the in-browser engine (API unreachable)'}.</p>
    </section>
  )
}
