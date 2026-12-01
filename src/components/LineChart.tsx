import { fmtDate } from '../lib/dates'
import { fmtNum } from '../lib/format'

export interface Point { date: string; value: number }

/** Gráfica de línea mínima en SVG. Eje X proporcional al tiempo. */
export function LineChart({ points, unit = '', height = 150, trend, markers }: { points: Point[]; unit?: string; height?: number; trend?: Point[]; markers?: string[] }) {
  if (points.length === 0) return <div className="grid h-24 place-items-center text-sm text-muted">Sin datos todavía</div>
  const W = 340, H = height, padL = 6, padR = 6, padT = 14, padB = 22
  const all = [...points, ...(trend ?? [])]
  const times = all.map((p) => new Date(p.date).getTime())
  const t0 = Math.min(...times), t1 = Math.max(...times)
  const vals = all.map((p) => p.value)
  let v0 = Math.min(...vals), v1 = Math.max(...vals)
  if (v0 === v1) { v0 -= 1; v1 += 1 }
  const padV = (v1 - v0) * 0.15
  v0 -= padV; v1 += padV
  const x = (d: string) => t1 === t0 ? W / 2 : padL + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - padL - padR)
  const y = (v: number) => padT + (1 - (v - v0) / (v1 - v0)) * (H - padT - padB)
  const path = (ps: Point[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]
  const showDots = points.length <= 40
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Gráfica de evolución">
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={padL} x2={W - padR} y1={padT + f * (H - padT - padB)} y2={padT + f * (H - padT - padB)} stroke="var(--line)" strokeWidth="1" />
      ))}
      {/* Escala: valores de las líneas guía superior e inferior. */}
      {[0.25, 0.75].map((f) => (
        <text key={f} x={padL} y={padT + f * (H - padT - padB) - 3} fontSize="9" fill="var(--muted)" opacity="0.8">{fmtNum(v1 - f * (v1 - v0))}</text>
      ))}
      {(markers ?? []).filter((m) => t1 > t0 && new Date(m).getTime() >= t0 && new Date(m).getTime() <= t1).map((m) => (
        <line key={m} x1={x(m)} x2={x(m)} y1={padT - 4} y2={H - padB} stroke="var(--info)" strokeWidth="1.5" strokeDasharray="3 3" />
      ))}
      {trend && trend.length > 1 && <path d={path(trend)} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      <path d={path(points)} fill="none" stroke={trend ? 'var(--muted)' : 'var(--accent)'} strokeOpacity={trend ? 0.5 : 1} strokeWidth={trend ? 1.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
      {showDots && points.map((p, i) => (
        <circle key={i} cx={x(p.date)} cy={y(p.value)} r={trend ? 2 : 3} fill={trend ? 'var(--muted)' : 'var(--accent)'} />
      ))}
      <text x={padL} y={H - 6} fontSize="10" fill="var(--muted)">{fmtDate(points[0].date, false)}</text>
      {points.length > 1 && <text x={W - padR} y={H - 6} fontSize="10" fill="var(--muted)" textAnchor="end">{fmtDate(last.date, false)}</text>}
      <text x={W - padR} y={10} fontSize="10" fill="var(--muted)" textAnchor="end">{fmtNum(last.value)} {unit}</text>
    </svg>
  )
}
