import { useMemo, useState } from 'react'
import { byHour, byLeadTime, byWeekday, calibration, projectRoi, summarize, weeklyTrend } from '../domain/analytics.js'
import { BarChart, CalibrationChart, TrendChart } from './charts.js'
import { money, pct, useDemo } from './demo.js'

export function Roi({ defaults }: { defaults?: { rate: number; value: number; volume: number } }) {
  const { state } = useDemo()
  const [volume, setVolume] = useState(defaults?.volume ?? 420)
  const [rate, setRate] = useState(defaults?.rate ?? 0.16)
  const [value, setValue] = useState(defaults?.value ?? 180)
  const roi = projectRoi({ monthlyAppointments: volume, noShowRate: rate, avgValue: value, reminderLift: 0.3, backfillRate: 0.45, planPrice: state.settings.planPrice })
  return (
    <div className="roi">
      <div className="roi-inputs">
        <label>Appointments per month <b>{volume}</b>
          <input type="range" min={60} max={1500} step={10} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
        </label>
        <label>No-show rate <b>{pct(rate)}</b>
          <input type="range" min={0.03} max={0.3} step={0.01} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
        </label>
        <label>Average visit value <b>{money(value)}</b>
          <input type="range" min={40} max={800} step={5} value={value} onChange={(e) => setValue(Number(e.target.value))} />
        </label>
      </div>
      <div className="roi-out">
        <div><span>Lost to no-shows today</span><b>{money(roi.lostToday)}/mo</b></div>
        <div><span>With smarter reminders</span><b>{money(roi.afterReminders)}/mo</b></div>
        <div><span>After waitlist backfill</span><b>{money(roi.afterBackfill)}/mo</b></div>
        <div className="win"><span>Recovered every month</span><b>{money(roi.recovered)}</b><small>{roi.net > 0 ? `${money(roi.net)} net of the plan, pays back in ${roi.paybackDays} day${roi.paybackDays === 1 ? "" : "s"}` : 'Below the plan price at these numbers'}</small></div>
      </div>
      <p className="muted">Assumes reminders prevent 30% of no-shows and backfill refills 45% of the rest. Industry ranges vary; adjust the sliders to your clinic.</p>
    </div>
  )
}

export function Insights() {
  const { state } = useDemo()
  const s = useMemo(() => summarize(state.history), [state.history])
  const trend = useMemo(() => weeklyTrend(state.history), [state.history])
  const calib = useMemo(() => calibration(state.history, state.patients, state.settings), [state.history, state.patients, state.settings])
  return (
    <section>
      <div className="kpis">
        <div className="kpi"><span>Visits, last 12 weeks</span><b>{s.total.toLocaleString('en-US')}</b></div>
        <div className="kpi"><span>No-show rate</span><b>{pct(s.rate, 1)}</b></div>
        <div className="kpi"><span>Revenue lost</span><b>{money(s.lostRevenue)}</b></div>
        <div className="kpi"><span>Recovered by Slotwise</span><b>{money(state.recovered)}</b></div>
      </div>
      <div className="grid2">
        <div className="panel"><h3>No-show rate by week</h3><TrendChart points={trend} /></div>
        <div className="panel"><h3>By weekday</h3><BarChart rows={byWeekday(state.history)} label="No-show rate by weekday" /></div>
        <div className="panel"><h3>By how far ahead it was booked</h3><BarChart rows={byLeadTime(state.history)} label="No-show rate by booking lead time" /></div>
        <div className="panel"><h3>By time of day</h3><BarChart rows={byHour(state.history)} label="No-show rate by time of day" /></div>
        <div className="panel wide"><h3>Can you trust the score?</h3><p className="muted">Each bar pair compares what the model predicted with what really happened for visits in that risk band. They should track each other.</p><CalibrationChart bins={calib} /></div>
        <div className="panel wide"><h3>What is this worth to your clinic?</h3><Roi defaults={{ rate: s.rate, value: Math.round(s.lostRevenue / Math.max(1, s.noShows)), volume: Math.round((s.total / 12) * 4.3) }} /></div>
      </div>
    </section>
  )
}
