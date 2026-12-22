import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { db } from '../db'
import { Page, Card, SectionTitle, Empty, List, Chips, Button } from '../components/ui'
import { BodyMap } from '../components/BodyMap'
import { ProgressTabs } from '../components/TrainTabs'
import { isReadaptation, rollingAverage, useActiveRoutine, useExerciseMap, useProfile, useWeightSeries } from '../lib/data'
import { MUSCLE_GROUPS, groupsOf, sessionsPerWeek, strengthRows, weeklyVolume, type StrengthMetric } from '../lib/stats'
import { STANDARDS, muscleLevels, type MuscleLevel } from '../lib/standards'
import { fmtDate, todayStr } from '../lib/dates'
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

export function StrengthScreen() {
  const nav = useNavigate()
  const exMap = useExerciseMap()
  const routine = useActiveRoutine()
  const profile = useProfile()
  const sessions = useLiveQuery(() => db.sessions.toArray())
  const sets = useLiveQuery(() => db.sets.toArray())
  const routines = useLiveQuery(() => db.routines.toArray())
  const [muscle, setMuscle] = useState<string>()
  const weights = useWeightSeries()
  const [metric, setMetric] = useState<StrengthMetric>('top')
  if (!exMap || !sessions || !sets || !profile || !routines || !weights) return null

  const today = todayStr()
  const perWeek = sessionsPerWeek(sessions, today, 12)
  const target = routine?.days.length ?? 3
  const doneWeeks = perWeek.filter((w) => w.count > 0)
  const avg = perWeek.reduce((s, w) => s + w.count, 0) / perWeek.length

  // Nivel por músculo: necesita sexo (para la tabla) y peso registrado. Nunca se inventa ninguno de los dos.
  const bw = weights.length ? rollingAverage(weights).at(-1)! : undefined
  const levels = profile.sex && bw ? muscleLevels(sessions, sets, exMap, bw.value, profile.sex, today) : new Map<string, MuscleLevel>()
  const week = weeklyVolume(sessions, sets, routines, exMap, today, profile.readaptationUntil, 1)[0]
  const fill = (g: string) => {
    const l = levels.get(g)
    return l ? { color: 'var(--accent)', opacity: 0.25 + 0.75 * (l.pct / 100) } : { color: 'var(--muted)', opacity: 0.18 }
  }
  const sel = muscle ? MUSCLE_GROUPS.find((g) => g.key === muscle) : undefined
  const selLevel = muscle ? levels.get(muscle) : undefined
  const hasStandard = (g: string) => Object.keys(STANDARDS).some((id) => groupsOf(exMap.get(id)).includes(g))
  const readapt = isReadaptation(profile.readaptationUntil, today)

  const rows = strengthRows(sessions, sets, exMap, undefined, undefined, metric)

  return (
    <Page title="Fuerza y constancia">
      <ProgressTabs />

      <SectionTitle>Tu nivel por músculo</SectionTitle>
      <Card>
        {!profile.sex ? (
          <div className="space-y-3 text-sm">
            <p>Las tablas de referencia son distintas para hombres y mujeres. ¿Cuál uso para compararte?</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => db.profile.update('me', { sex: 'hombre' })}>Hombre</Button>
              <Button variant="secondary" onClick={() => db.profile.update('me', { sex: 'mujer' })}>Mujer</Button>
            </div>
            <p className="text-xs text-muted">Se guarda solo en este dispositivo. Puedes cambiarlo en Más › Perfil.</p>
          </div>
        ) : (
          <>
            <BodyMap fill={fill} selected={muscle} onSelect={(g) => setMuscle(g === muscle ? undefined : g)} />
            <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
              <span className="inline-block size-3 rounded-sm" style={{ background: 'var(--muted)', opacity: 0.3 }} /> sin dato
              <span className="ml-2 h-2.5 flex-1 rounded-full" style={{ background: 'linear-gradient(to right, color-mix(in srgb, var(--accent) 25%, transparent), var(--accent))' }} />
              <span>más fuerte</span>
            </div>
            <div className="mt-3 min-h-16 rounded-xl bg-surface-2 p-3 text-sm">
              {!sel ? (
                <span className="text-muted">Toca un músculo para ver su nivel y las series de esta semana.</span>
              ) : (
                <>
                  <div className="font-semibold">{sel.label}</div>
                  {selLevel ? (
                    <>
                      <div className="mt-0.5">≈ Más fuerte que el <b>{Math.round(selLevel.pct)} %</b> de quienes entrenan · nivel {selLevel.level.toLowerCase()}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        {exMap.get(selLevel.exerciseId)?.name}: 1RM estimado {fmtNum(selLevel.e1rm)} kg = {selLevel.ratio.toFixed(2).replace(".", ",")} × tu peso ({fmtDate(selLevel.date, false)})
                      </div>
                    </>
                  ) : (
                    <div className="mt-0.5 text-muted">
                      {!bw ? 'Registra tu peso para poder calcular el nivel.'
                        : hasStandard(sel.key) ? 'Sin dato: en los últimos 90 días no hay series con peso de un ejercicio con tabla de referencia para este músculo. Solo sirven las de hasta 15 repeticiones, sumando las que te quedaban en reserva.'
                        : 'No hay tabla de referencia para este músculo.'}
                    </div>
                  )}
                  <div className="mt-1 text-xs text-muted">
                    Esta semana: {week.done[sel.key] ?? 0} {(week.done[sel.key] ?? 0) === 1 ? 'serie' : 'series'}{week.planned[sel.key] ? ` de ${week.planned[sel.key]} previstas` : ''}
                  </div>
                </>
              )}
            </div>
            {!bw && <Button variant="secondary" full className="mt-3" onClick={() => nav('/progress?peso=1')}>Registrar peso</Button>}
            <details className="mt-3 text-xs leading-snug text-muted">
              <summary className="cursor-pointer text-accent">¿Cómo se calcula?</summary>
              <p className="mt-1">Estimación, no medida: compara tu mejor 1RM estimado de los últimos 90 días (cuenta las repeticiones en reserva) dividido entre tu peso
              {bw ? ` (${fmtNum(bw.value)} kg)` : ''} con tablas de Strength Level ({profile.sex === 'mujer' ? 'mujeres' : 'hombres'}), hechas con levantamientos de gente que entrena,
              no con la población general. No tiene en cuenta la edad ni la altura. En mancuernas cuenta el peso de una mancuerna, y las máquinas varían según la marca.
</p>
            </details>
            {readapt && <p className="mt-1 text-xs text-muted">Estás en readaptación con cargas prudentes: es normal que ahora salga bajo.</p>}
          </>
        )}
      </Card>

      <SectionTitle>Entrenos por semana</SectionTitle>
      <Card>
        {doneWeeks.length === 0 ? <Empty>Aparecerá cuando termines tu primer entreno.</Empty> : (
          <>
            <WeekBars data={perWeek} target={target} />
            <p className="mt-2 text-xs text-muted">Últimas 12 semanas · media {fmtNum(avg)} por semana · la línea marca los {target} días de tu rutina.</p>
          </>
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
