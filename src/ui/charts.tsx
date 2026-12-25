import type { Bucket, CalibrationBin, WeekPoint } from '../domain/analytics.js'
import { pct } from './demo.js'

export function BarChart({ rows, label }: { rows: Bucket[]; label: string }) {
  const max = Math.max(0.01, ...rows.map((r) => r.rate))
  return (
    <figure className="chart" aria-label={label}>
      <ul className="bars">
        {rows.map((r) => (
          <li key={r.label}>
            <span className="bar-label">{r.label}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${(r.rate / max) * 100}%` }} />
            </span>
            <span className="bar-value">
              {pct(r.rate, 1)} <small>of {r.total}</small>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export function TrendChart({ points }: { points: WeekPoint[] }) {
  const w = 560
  const h = 190
  const pad = { l: 38, r: 12, t: 12, b: 26 }
  if (points.length < 2) return <p className="muted">Not enough history yet.</p>
  const max = Math.max(...points.map((p) => p.rate)) * 1.15
  const x = (i: number): number => pad.l + (i / (points.length - 1)) * (w - pad.l - pad.r)
  const y = (v: number): number => pad.t + (1 - v / max) * (h - pad.t - pad.b)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.rate).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1)},${h - pad.b} L${x(0)},${h - pad.b} Z`
  const ticks = [0, max / 2, max]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Weekly no-show rate" className="svg-chart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="axis">
            {Math.round(t * 100)}%
          </text>
        </g>
      ))}
      <path d={area} className="area" />
      <path d={line} className="line" fill="none" />
      {points.map((p, i) => (
        <circle key={p.weekStart} cx={x(i)} cy={y(p.rate)} r="3.5" className="dot">
          <title>{`Week of ${p.weekStart}: ${pct(p.rate, 1)} no-show, $${p.lost} lost`}</title>
        </circle>
      ))}
      {points.map((p, i) =>
        i % 2 === 0 ? (
          <text key={p.weekStart} x={x(i)} y={h - 8} textAnchor="middle" className="axis">
            {p.weekStart.slice(5)}
          </text>
        ) : null,
      )}
    </svg>
  )
}

export function CalibrationChart({ bins }: { bins: CalibrationBin[] }) {
  const max = Math.max(0.01, ...bins.flatMap((b) => [b.predicted, b.actual]))
  return (
    <figure className="chart" aria-label="Predicted versus actual no-show rate">
      <div className="calib">
        {bins.map((b) => (
          <div key={b.label} className="calib-col">
            <div className="calib-bars">
              <span className="cb predicted" style={{ height: `${(b.predicted / max) * 100}%` }} title={`predicted ${pct(b.predicted, 1)}`} />
              <span className="cb actual" style={{ height: `${(b.actual / max) * 100}%` }} title={`actual ${pct(b.actual, 1)}`} />
            </div>
            <span className="calib-label">{b.label}</span>
            <small>{b.n} visits</small>
          </div>
        ))}
      </div>
      <figcaption className="legend">
        <i className="sw predicted" /> predicted <i className="sw actual" /> actual
      </figcaption>
    </figure>
  )
}
