import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db } from '../db'
import { Page, Card, SectionTitle, Empty, List, Chips } from '../components/ui'
import { ProgressTabs } from '../components/TrainTabs'
import { useActiveRoutine, useExerciseMap, useProfile } from '../lib/data'
import { MUSCLE_GROUPS, sessionsPerWeek, strengthRows, weeklyVolume, type StrengthMetric, type WeekVolume } from '../lib/stats'
import { addDays, fmtDate, startOfWeek, todayStr } from '../lib/dates'
import { fmtDelta, fmtNum } from '../lib/format'
import type { Point } from '../components/LineChart'

export function Sparkline({ points, invert = false }: { points: Point[]; invert?: boolean }) {
  if (points.length < 2) return <div className="h-7 w-20" />
  const W = 80, H = 28
  const vs = points.map((p) => p.value)
  let lo = Math.min(...vs), hi = Math.max(...vs)
  if (lo === hi) { lo -= 1; hi += 1 }
  const d = points.map((p, i) => {
    const x = (i / (points.length - 1)) * (W - 4) + 2
    const t = (p.value - lo) / (hi - lo)
    const y = 2 + (invert ? t : 1 - t) * (H - 4)
    return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
  return <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-20 shrink-0" aria-hidden><path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
}

function WeekBars({ data, target }: { data: { weekStart: string; count: number }[]; target: number }) {
  const W = 340, H = 120, padB = 18, padT = 8
  const max = Math.max(target, ...data.map((d) => d.count), 1)
  const bw = W / data.length
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Entrenos por semana">
      {data.map((d, i) => (
        <g key={d.weekStart}>
          <rect x={i * bw + bw * 0.18} width={bw * 0.64} y={y(d.count)} height={Math.max(0, H - padB - y(d.count))} rx="3"
            fill={d.count >= target ? 'var(--accent)' : 'var(--muted)'} fillOpacity={d.count >= target ? 1 : 0.45} />
          {d.count > 0 && <text x={i * bw + bw / 2} y={y(d.count) - 2} fontSize="9" textAnchor="middle" fill="var(--muted)">{d.count}</text>}
        </g>
      ))}
      {target > 0 && <line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="var(--accent)" strokeDasharray="4 4" strokeOpacity="0.7" />}
      <text x="2" y={H - 4} fontSize="10" fill="var(--muted)">{fmtDate(data[0].weekStart, false)}</text>
      <text x={W - 2} y={H - 4} fontSize="10" fill="var(--muted)" textAnchor="end">esta semana</text>
    </svg>
  )
}

/** Series hechas por semana (barras) y previstas por la rutina de esa semana (raya). Toca una barra para ver el detalle. */
function VolumeBars({ data, group, selected, onSelect }: { data: WeekVolume[]; group: string; selected: string; onSelect: (w: string) => void }) {
  const W = 340, H = 140, padB = 18, padT = 12
  const val = (w: WeekVolume) => (group === 'total' ? { d: w.doneTotal, p: w.plannedTotal } : { d: w.done[group] ?? 0, p: w.planned[group] ?? 0 })
  const max = Math.max(1, ...data.map((w) => Math.max(val(w).d, val(w).p)))
  const bw = W / data.length
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Series por semana">
      {data.map((w, i) => {
        const { d, p } = val(w)
        const sel = w.weekStart === selected
        return (
          <g key={w.weekStart} onClick={() => onSelect(w.weekStart)} className="cursor-pointer">
            <rect x={i * bw} width={bw} y={0} height={H} fill="transparent" />
            {sel && <rect x={i * bw + 1} width={bw - 2} y={padT - 10} height={H - padB - padT + 10} rx="4" fill="var(--surface-2)" />}
            <rect x={i * bw + bw * 0.2} width={bw * 0.6} y={y(d)} height={Math.max(0, H - padB - y(d))} rx="3" fill="var(--accent)" fillOpacity={sel ? 1 : 0.75} />
            {p > 0 && <line x1={i * bw + bw * 0.08} x2={i * bw + bw * 0.92} y1={y(p)} y2={y(p)} stroke="var(--ink)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="3 2" />}
            {d > 0 && <text x={i * bw + bw / 2} y={y(d) - 3} fontSize="9" textAnchor="middle" fill={sel ? 'var(--ink)' : 'var(--muted)'} fontWeight={sel ? 600 : 400}>{d}</text>}
          </g>
        )
      })}
      <text x="2" y={H - 4} fontSize="10" fill="var(--muted)">{fmtDate(data[0].weekStart, false)}</text>
      <text x={W - 2} y={H - 4} fontSize="10" fill="var(--muted)" textAnchor="end">esta semana</text>
    </svg>
  )
}

export function StrengthScreen() {
  const nav = useNavigate()
  const exMap = useExerciseMap()
  const routine = useActiveRoutine()
  const profile = useProfile()
  const sessions = useLiveQuery(() => db.sessions.toArray())
  const sets = useLiveQuery(() => db.sets.toArray())
  const routines = useLiveQuery(() => db.routines.toArray())
  const [group, setGroup] = useState('total')
  const [week, setWeek] = useState(startOfWeek(todayStr()))
  const [metric, setMetric] = useState<StrengthMetric>('top')
  if (!exMap || !sessions || !sets || !profile || !routines) return null

  const today = todayStr()
  const perWeek = sessionsPerWeek(sessions, today, 12)
  const target = routine?.days.length ?? 3
  const doneWeeks = perWeek.filter((w) => w.count > 0)
  const avg = perWeek.reduce((s, w) => s + w.count, 0) / perWeek.length

  const vol = weeklyVolume(sessions, sets, routines, exMap, today, profile.readaptationUntil, 12)
  // Semana elegida (puede ser anterior a las 12 del gráfico si navegas con las flechas).
  const wv = vol.find((w) => w.weekStart === week) ?? weeklyVolume(sessions, sets, routines, exMap, addDays(week, 6), profile.readaptationUntil, 1)[0]
  const done = wv.done, planned = wv.planned
  const volGroups = MUSCLE_GROUPS.filter((g) => vol.some((w) => (w.done[g.key] ?? 0) > 0 || (w.planned[g.key] ?? 0) > 0))
  const hasVol = vol.some((w) => w.doneTotal > 0)
  const recent = vol.slice(-4)
  const val = (w: WeekVolume) => (group === 'total' ? { d: w.doneTotal, p: w.plannedTotal } : { d: w.done[group] ?? 0, p: w.planned[group] ?? 0 })
  const avg4 = recent.reduce((a, w) => a + val(w).d, 0) / recent.length
  const planNow = val(vol[vol.length - 1]).p
  const groupLabel = group === 'total' ? 'series en total' : `series de ${MUSCLE_GROUPS.find((g) => g.key === group)?.label.toLowerCase()}`
  const groups = MUSCLE_GROUPS.filter((g) => (planned[g.key] ?? 0) > 0 || (done[g.key] ?? 0) > 0)
  const maxV = Math.max(1, ...groups.map((g) => Math.max(planned[g.key] ?? 0, done[g.key] ?? 0)))

  const rows = strengthRows(sessions, sets, exMap, undefined, undefined, metric)

  return (
    <Page title="Fuerza y constancia">
      <ProgressTabs />

      <SectionTitle>Entrenos por semana</SectionTitle>
      <Card>
        {doneWeeks.length === 0 ? <Empty>Aparecerá cuando termines tu primer entreno.</Empty> : (
          <>
            <WeekBars data={perWeek} target={target} />
            <p className="mt-2 text-xs text-muted">Últimas 12 semanas · media {fmtNum(avg)} por semana · la línea marca los {target} días de tu rutina.</p>
          </>
        )}
      </Card>

      <SectionTitle>Volumen semanal</SectionTitle>
      <Card>
        {!hasVol ? <Empty>Aparecerá cuando termines tu primer entreno.</Empty> : (
          <>
            <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1" style={{ scrollbarWidth: 'none' }}>
              {[{ key: 'total', label: 'Total' }, ...volGroups].map((g) => (
                <button key={g.key} onClick={() => setGroup(g.key)}
                  className={`h-8 shrink-0 rounded-lg border px-2.5 text-sm font-medium ${group === g.key ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-2'}`}>
                  {g.label}
                </button>
              ))}
            </div>
            <VolumeBars data={vol} group={group} selected={week} onSelect={setWeek} />
            <div className="mt-2 text-sm">
              <b>{week === startOfWeek(today) ? 'Esta semana' : `Semana del ${fmtDate(week, false)}`}:</b>{' '}
              {val(wv).d} {val(wv).d === 1 ? 'serie hecha' : 'series hechas'}{val(wv).p > 0 ? ` de ${val(wv).p} previstas` : ''}
            </div>
            <p className="mt-1 text-xs leading-snug text-muted">
              Media de las últimas 4 semanas: {fmtNum(avg4)} {groupLabel}{planNow > 0 ? ` (tu rutina actual prevé ${planNow})` : ''}.
              {' '}Barra = hechas · raya = previstas por la rutina vigente esa semana.
              {group === 'total' ? ' El total cuenta cada serie una vez.' : ' Cuenta las series de los ejercicios donde este músculo es principal.'}
              {' '}Toca una semana para ver el reparto abajo.
            </p>
          </>
        )}
      </Card>

      <SectionTitle>Series por grupo muscular</SectionTitle>
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <button aria-label="Semana anterior" className="grid size-9 place-items-center rounded-full bg-surface-2" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={18} /></button>
          <div className="text-sm font-medium">{week === startOfWeek(today) ? 'Esta semana' : `Semana del ${fmtDate(week, false)}`}</div>
          <button aria-label="Semana siguiente" className="grid size-9 place-items-center rounded-full bg-surface-2 disabled:opacity-30" disabled={week >= startOfWeek(today)} onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={18} /></button>
        </div>
        {groups.length === 0 ? <Empty>Sin series esta semana.</Empty> : (
          <div className="space-y-2">
            {groups.map((g) => {
              const d = done[g.key] ?? 0, p = planned[g.key] ?? 0
              return (
                <div key={g.key} className="flex items-center gap-2 text-sm">
                  <div className="w-28 shrink-0 truncate">{g.label}</div>
                  <div className="relative h-4 flex-1 overflow-hidden rounded-full bg-surface-2">
                    {p > 0 && <div className="absolute inset-y-0 left-0 rounded-full bg-line" style={{ width: `${(p / maxV) * 100}%` }} />}
                    <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${(d / maxV) * 100}%` }} />
                  </div>
                  <div className="tabular w-12 shrink-0 text-right text-muted">{d}/{p}</div>
                </div>
              )
            })}
            <p className="pt-1 text-xs text-muted">Hechas / previstas por la rutina de esa semana. Cuenta solo los músculos principales de cada ejercicio.</p>
          </div>
        )}
      </Card>

      <SectionTitle>Fuerza por ejercicio</SectionTitle>
      {rows.length > 0 && (
        <>
          <Chips size="sm" value={metric} onChange={setMetric} options={[{ value: 'top', label: 'Peso máximo' }, { value: 'e1rm', label: '1RM estimado' }]} />
          <p className="px-1 text-xs leading-snug text-muted">
            {metric === 'top'
              ? 'Dato registrado: el mayor peso de cada sesión. No refleja si hiciste más repeticiones con el mismo peso.'
              : 'Estimación (fórmula de Epley) que combina peso y repeticiones, así que también sube si añades repeticiones. No es un dato medido; en ejercicios sin carga o asistidos se muestra el dato registrado.'}
          </p>
        </>
      )}
      {rows.length === 0 ? <Empty>Aquí verás cómo evoluciona cada ejercicio desde la primera sesión.</Empty> : (
        <List>
          {rows.map((r) => {
            const ex = exMap.get(r.exerciseId)
            const unit = r.unit === 'kg' ? 'kg' : r.unit === 's' ? 's' : 'reps'
            return (
              <button key={r.exerciseId} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-2" onClick={() => nav(`/exercise/${r.exerciseId}`)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{ex?.name ?? r.exerciseId}</span>
                  <span className="tabular block truncate text-sm text-muted">
                    {r.estimated && '≈ '}{fmtNum(r.first)} → {fmtNum(r.last)} {unit}{ex?.assisted && r.unit === 'kg' ? ' asist.' : ''} · {r.points.length} {r.points.length === 1 ? 'sesión' : 'sesiones'}
                  </span>
                </span>
                <Sparkline points={r.points} invert={!!ex?.assisted && r.unit === 'kg'} />
                <span className={`tabular w-14 shrink-0 text-right text-sm font-semibold ${r.improvement > 0 ? 'text-accent' : 'text-muted'}`}>
                  {r.points.length > 1 ? fmtDelta(r.improvement) : '—'}
                </span>
              </button>
            )
          })}
        </List>
      )}
      {rows.some((r) => exMap.get(r.exerciseId)?.assisted) && <p className="px-1 text-xs text-muted">En los ejercicios asistidos, menos asistencia es mejora: se muestra como positivo.</p>}
    </Page>
  )
}
