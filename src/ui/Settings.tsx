import { useDemo } from './demo.js'

export function Settings() {
  const { state, dispatch } = useDemo()
  const s = state.settings
  return (
    <section className="settings panel">
      <h2>Clinic settings</h2>
      <label>Clinic name
        <input value={s.clinicName} onChange={(e) => dispatch({ type: 'settings', patch: { clinicName: e.target.value } })} />
      </label>
      <label>High-risk threshold <b>{Math.round(s.highRiskAt * 100)}%</b>
        <input type="range" min={0.2} max={0.6} step={0.01} value={s.highRiskAt} onChange={(e) => dispatch({ type: 'settings', patch: { highRiskAt: Number(e.target.value) } })} />
      </label>
      <label>Medium-risk threshold <b>{Math.round(s.mediumRiskAt * 100)}%</b>
        <input type="range" min={0.05} max={0.3} step={0.01} value={s.mediumRiskAt} onChange={(e) => dispatch({ type: 'settings', patch: { mediumRiskAt: Number(e.target.value) } })} />
      </label>
      <p className="muted">Thresholds decide which bookings get the heavier reminder plan and show up on the owner report. Changes apply to the schedule and reports immediately.</p>
      <div className="actions">
        <button className="btn danger" onClick={() => dispatch({ type: 'reset' })}>Reset the demo clinic</button>
      </div>
    </section>
  )
}
