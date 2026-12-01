import { MEASURES, type Supplement, type SupplementEffect, type SupplementLog, type Activity, type CheckIn, type Evaluation, type Exercise, type HabitDay, type MeasureKey, type Pain, type Photo, type Routine, type Session, type SetLog, type WeighIn } from '../db'
import { addDays, addMonths, fmtDate, weekdayOf } from './dates'
import { fmtDelta, fmtNum } from './format'
import { MEASURE_INFO } from './measures'
import { strengthRows, type StrengthRow } from './stats'
import { creatineStarts } from './supplements'

export interface ReportData {
  sessions: Session[]; sets: SetLog[]; activities: Activity[]; evaluations: Evaluation[]; weights: WeighIn[]
  habits: HabitDay[]; checkins: CheckIn[]; pains: Pain[]; photos: Pick<Photo, 'date' | 'kind'>[]; routines: Routine[]
  supplements: Supplement[]; supplementLogs: SupplementLog[]; supplementEffects: SupplementEffect[]
  exMap: Map<string, Exercise>
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
export const monthOf = (d: string) => d.slice(0, 7)
export const shiftMonth = (m: string, n: number) => addMonths(`${m}-01`, n).slice(0, 7)

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined)
const inRange = (d: string, from: string, to: string) => d >= from && d <= to

export interface MeasureChange { key: MeasureKey; label: string; unit: string; value: number; vsPrev?: number; vsFirst?: number }

export function buildReport(month: string, d: ReportData, today: string) {
  const from = `${month}-01`
  const monthEnd = addDays(addMonths(from, 1), -1)
  const to = monthEnd < today ? monthEnd : today
  const r = (x: { date: string }) => inRange(x.date, from, to)

  // Asistencia: días de la rutina activa en el mes (hasta hoy).
  const routine = d.routines.find((x) => x.active === 1)
  const plannedDays = new Set(routine?.days.map((x) => x.weekday) ?? [])
  let planned = 0
  for (let day = from; day <= to; day = addDays(day, 1)) if (plannedDays.has(weekdayOf(day))) planned++

  const sessions = d.sessions.filter((s) => s.status === 'done' && r(s))
  const ids = new Set(sessions.map((s) => s.id))
  const sets = d.sets.filter((s) => ids.has(s.sessionId))
  const minutes = sessions.reduce((a, s) => a + (s.endedAt ? (new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60000 : 0), 0)

  const acts = d.activities.filter(r)
  const cardioMin = acts.reduce((a, x) => a + x.durationMin, 0)
  const cardioKm = acts.reduce((a, x) => a + (x.distanceKm ?? 0), 0)
  const rpe = avg(acts.map((a) => a.rpe).filter((x): x is number => x !== undefined))

  const strength: StrengthRow[] = strengthRows(d.sessions, d.sets, d.exMap, from, to).filter((x) => x.points.length > 1)
  const improved = strength.filter((x) => x.improvement > 0).sort((a, b) => b.improvement / b.first - a.improvement / a.first)

  // Medidas: última evaluación del mes frente a la anterior y a la primera.
  const evals = [...d.evaluations].sort((a, b) => a.date.localeCompare(b.date))
  const evalMonth = evals.filter(r).at(-1)
  const prevEval = evalMonth ? evals.filter((e) => e.date < evalMonth.date).at(-1) : undefined
  // Si la anterior ya es la primera, no se repite la comparación.
  const firstEval = evals[0] !== evalMonth && evals[0] !== prevEval ? evals[0] : undefined
  const measures: MeasureChange[] = evalMonth
    ? MEASURES.filter((k) => evalMonth[k] !== undefined).map((k) => ({
        key: k, label: MEASURE_INFO[k].label, unit: MEASURE_INFO[k].unit, value: evalMonth[k]!,
        vsPrev: prevEval?.[k] !== undefined ? evalMonth[k]! - prevEval[k]! : undefined,
        vsFirst: firstEval?.[k] !== undefined ? evalMonth[k]! - firstEval[k]! : undefined,
      }))
    : []

  const pFrom = `${shiftMonth(month, -1)}-01`, pTo = addDays(from, -1)
  const wAll = [...d.weights.map((w) => ({ date: w.date, v: w.kg })), ...d.evaluations.filter((e) => e.weight !== undefined).map((e) => ({ date: e.date, v: e.weight! }))]
  const weightAvg = avg(wAll.filter(r).map((w) => w.v))
  const weightPrevAvg = avg(wAll.filter((w) => inRange(w.date, pFrom, pTo)).map((w) => w.v))
  const weightCount = wAll.filter(r).length

  const habits = d.habits.filter(r)
  const habit = habits.length ? {
    days: habits.length,
    fruit: avg(habits.map((h) => h.fruit ?? 0)),
    veg: habits.filter((h) => h.veg).length,
    water: habits.filter((h) => h.water).length,
  } : undefined

  const checks = d.checkins.filter((c) => inRange(c.weekStart, addDays(from, -6), to))
  const pick = (k: 'sleep' | 'energy' | 'recovery') => avg(checks.map((c) => c[k]).filter((x): x is number => x !== undefined))
  const checkin = checks.length ? { count: checks.length, sleep: pick('sleep'), energy: pick('energy'), recovery: pick('recovery') } : undefined

  const pains = d.pains.filter(r)
  const painLocs = [...new Set(pains.map((p) => p.location))]
  const painMax = pains.length ? Math.max(...pains.map((p) => p.intensity)) : undefined

  const photoDates = [...new Set(d.photos.filter(r).map((p) => p.date))]

  return {
    month, from, to, partial: to < monthEnd,
    gym: { sessions: sessions.length, planned, sets: sets.length, minutes },
    cardio: { count: acts.length, minutes: cardioMin, km: cardioKm, rpe },
    strength: { compared: strength.length, improved },
    measures, evalDate: evalMonth?.date, prevEvalDate: prevEval?.date, firstEvalDate: firstEval?.date,
    weight: weightAvg !== undefined ? { avg: weightAvg, prevAvg: weightPrevAvg, count: weightCount, creatine: creatineStarts(d.supplements).filter((s) => s <= to && s >= addDays(from, -42)).at(-1) } : undefined,
    habit, checkin,
    pains: { count: pains.length, max: painMax, locations: painLocs },
    photos: photoDates.length,
  }
}

export type Report = ReturnType<typeof buildReport>

/** Resumen en texto plano: solo datos registrados, sin fotos. */
export function reportText(rep: Report, exMap: Map<string, Exercise>) {
  const L: string[] = []
  L.push(`Informe de ${monthLabel(rep.month)}${rep.partial ? ` (hasta el ${fmtDate(rep.to, false)})` : ''}`)
  L.push('')
  L.push(`Gimnasio: ${rep.gym.sessions} entrenos${rep.gym.planned ? ` de ${rep.gym.planned} previstos` : ''}, ${rep.gym.sets} series${rep.gym.minutes ? `, ${Math.round(rep.gym.minutes)} min` : ''}.`)
  L.push(`Cardio: ${rep.cardio.count} sesiones, ${Math.round(rep.cardio.minutes)} min${rep.cardio.km ? `, ${fmtNum(rep.cardio.km)} km` : ''}${rep.cardio.rpe !== undefined ? `, esfuerzo medio ${fmtNum(rep.cardio.rpe)}/10` : ''}.`)
  if (rep.strength.compared) {
    L.push(`Fuerza: mejora en ${rep.strength.improved.length} de ${rep.strength.compared} ejercicios repetidos.`)
    for (const s of rep.strength.improved.slice(0, 5)) L.push(`  · ${exMap.get(s.exerciseId)?.name ?? s.exerciseId}: ${fmtNum(s.first)} → ${fmtNum(s.last)} ${s.unit}`)
  }
  if (rep.measures.length) {
    L.push(`Medidas (${fmtDate(rep.evalDate!, false)}):`)
    for (const m of rep.measures) {
      const parts = [m.vsPrev !== undefined ? `vs anterior ${fmtDelta(m.vsPrev, m.unit)}` : '', m.vsFirst !== undefined ? `vs inicio ${fmtDelta(m.vsFirst, m.unit)}` : ''].filter(Boolean)
      L.push(`  · ${m.label}: ${fmtNum(m.value)} ${m.unit}${parts.length ? ` (${parts.join(', ')})` : ''}`)
    }
  }
  if (rep.weight) L.push(`Peso medio: ${fmtNum(rep.weight.avg)} kg (${rep.weight.count} ${rep.weight.count === 1 ? 'registro' : 'registros'})${rep.weight.prevAvg !== undefined ? `, mes anterior ${fmtNum(rep.weight.prevAvg)} kg` : ''}.${rep.weight.creatine ? ` Creatina desde el ${rep.weight.creatine}: parte de un cambio de peso puede ser agua en el músculo, no grasa.` : ''}`)
  if (rep.habit) L.push(`Hábitos (${rep.habit.days} días anotados): fruta ${fmtNum(rep.habit.fruit)} piezas/día, verdura ${rep.habit.veg} días, agua ${rep.habit.water} días.`)
  if (rep.checkin) L.push(`Check-in (${rep.checkin.count}): sueño ${fmtNum(rep.checkin.sleep)}/5, energía ${fmtNum(rep.checkin.energy)}/5, recuperación ${fmtNum(rep.checkin.recovery)}/5.`)
  L.push(rep.pains.count ? `Molestias: ${rep.pains.count} registros (máx. ${rep.pains.max}/10) en ${rep.pains.locations.join(', ')}.` : 'Molestias: ninguna registrada.')
  L.push(`Fotos: ${rep.photos ? `${rep.photos} sesión(es) (no incluidas en este texto)` : 'ninguna'}.`)
  return L.join('\n')
}

export interface TimelineEvent { date: string; kind: 'start' | 'eval' | 'routine' | 'photos' | 'cardio' | 'pain' | 'readapt' | 'supplement'; title: string; detail?: string; to?: string }

export function buildTimeline(d: ReportData, readaptationUntil: string | undefined, today: string): TimelineEvent[] {
  const ev: TimelineEvent[] = []
  const done = d.sessions.filter((s) => s.status === 'done').sort((a, b) => a.date.localeCompare(b.date))
  if (done[0]) ev.push({ date: done[0].date, kind: 'start', title: 'Primer entreno registrado', detail: done[0].dayName, to: `/history/${done[0].id}` })
  for (const n of [10, 25, 50, 100, 200]) if (done[n - 1]) ev.push({ date: done[n - 1].date, kind: 'start', title: `Entreno número ${n}` })
  if (readaptationUntil && readaptationUntil <= today) ev.push({ date: readaptationUntil, kind: 'readapt', title: 'Fin de la readaptación' })
  for (const e of d.evaluations) {
    const n = MEASURES.filter((k) => e[k] !== undefined).length
    ev.push({ date: e.date, kind: 'eval', title: 'Evaluación', detail: `${n} medidas`, to: `/evaluation/${e.id}` })
  }
  for (const r of d.routines) {
    ev.push({ date: r.createdAt.slice(0, 10), kind: 'routine', title: r.version === 1 ? 'Rutina inicial' : `Rutina v${r.version}`, detail: r.note || undefined, to: '/routine' })
  }
  const byDate = new Map<string, number>()
  for (const p of d.photos) byDate.set(p.date, (byDate.get(p.date) ?? 0) + 1)
  for (const [date, n] of byDate) ev.push({ date, kind: 'photos', title: 'Fotos', detail: `${n} ${n === 1 ? 'foto' : 'fotos'}`, to: `/photos/session?fecha=${date}` })
  const stages = new Map<number, string>()
  for (const a of [...d.activities].sort((x, y) => x.date.localeCompare(y.date))) if (a.stage && !stages.has(a.stage)) stages.set(a.stage, a.date)
  for (const [n, date] of stages) ev.push({ date, kind: 'cardio', title: `Cardio: empiezas la fase ${n}` })
  for (const s of d.supplements) for (const p of s.periods) {
    ev.push({ date: p.start, kind: 'supplement', title: `Empiezas: ${s.name}`, detail: `${fmtNum(s.dose)} ${s.unit}`, to: `/food/supplement/${s.id}` })
    if (p.end) ev.push({ date: p.end, kind: 'supplement', title: `Interrumpes: ${s.name}`, detail: p.reason, to: `/food/supplement/${s.id}` })
  }
  for (const p of d.pains.filter((x) => x.intensity >= 5)) ev.push({ date: p.date, kind: 'pain', title: `Molestia: ${p.location}`, detail: `${p.intensity}/10`, to: `/pain/${p.id}` })
  return ev.sort((a, b) => b.date.localeCompare(a.date) || a.kind.localeCompare(b.kind))
}
