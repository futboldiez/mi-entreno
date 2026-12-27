import type { Exercise, Routine, Session, SetLog } from '../db'
import { addDays, startOfWeek } from './dates'
import { routineAt } from './routine'

/** Grupos para el volumen semanal. Cada serie cuenta una vez en cada grupo de sus músculos principales. */
export const MUSCLE_GROUPS: { key: string; label: string; muscles: string[] }[] = [
  { key: 'pecho', label: 'Pecho', muscles: ['Pecho'] },
  { key: 'espalda', label: 'Espalda', muscles: ['Dorsal', 'Espalda media'] },
  { key: 'delt-ant', label: 'Deltoide anterior', muscles: ['Deltoide anterior'] },
  { key: 'delt-lat', label: 'Deltoide lateral', muscles: ['Deltoide lateral'] },
  { key: 'delt-post', label: 'Deltoide posterior', muscles: ['Deltoide posterior'] },
  { key: 'biceps', label: 'Bíceps', muscles: ['Bíceps', 'Braquial'] },
  { key: 'triceps', label: 'Tríceps', muscles: ['Tríceps'] },
  { key: 'cuadriceps', label: 'Cuádriceps', muscles: ['Cuádriceps'] },
  { key: 'femoral', label: 'Femoral', muscles: ['Femoral'] },
  { key: 'gluteo', label: 'Glúteo', muscles: ['Glúteo'] },
  { key: 'aductores', label: 'Aductores', muscles: ['Aductores'] },
  { key: 'abductores', label: 'Abductores', muscles: ['Abductores'] },
  { key: 'gemelo', label: 'Gemelo', muscles: ['Gemelo'] },
  { key: 'core', label: 'Core', muscles: ['Core', 'Lumbar'] },
  { key: 'antebrazo', label: 'Antebrazo', muscles: ['Antebrazo'] },
]

export function groupsOf(ex: Exercise | undefined) {
  if (!ex) return []
  return MUSCLE_GROUPS.filter((g) => g.muscles.some((m) => ex.primary.includes(m))).map((g) => g.key)
}

export type Volume = Record<string, number>

export function volumeOf(sets: SetLog[], exMap: Map<string, Exercise>): Volume {
  const v: Volume = {}
  for (const s of sets) for (const g of groupsOf(exMap.get(s.exerciseId))) v[g] = (v[g] ?? 0) + 1
  return v
}

/** Series previstas por semana según la rutina activa (en readaptación, máx. 2 por ejercicio). */
export function plannedVolume(routine: Routine | undefined, exMap: Map<string, Exercise>, readaptation: boolean): Volume {
  const v: Volume = {}
  for (const d of routine?.days ?? []) {
    for (const it of d.items) {
      const n = readaptation ? Math.min(2, it.sets) : it.sets
      for (const g of groupsOf(exMap.get(it.exerciseId))) v[g] = (v[g] ?? 0) + n
    }
  }
  return v
}

/** Valor de referencia de una sesión: peso máximo, asistencia mínima o mejor serie si no hay carga. */
export function topValue(ex: Exercise | undefined, sets: SetLog[]): number | undefined {
  if (sets.length === 0) return undefined
  if (ex && !ex.bodyweight) {
    const ws = sets.map((s) => s.weight).filter((w): w is number => w !== undefined)
    if (ws.length) return ex.assisted ? Math.min(...ws) : Math.max(...ws)
  }
  return Math.max(...sets.map((s) => s.reps))
}

/** 1RM estimado (fórmula de Epley). Solo con 1–12 repeticiones; es una estimación, no un dato medido. */
export const e1rm = (weight: number, reps: number) => (reps >= 1 && reps <= 12 ? weight * (1 + reps / 30) : undefined)

/** Mejor 1RM estimado de una sesión (no aplica a ejercicios sin carga o asistidos). */
export function topE1rm(ex: Exercise | undefined, sets: SetLog[]) {
  if (!ex || ex.bodyweight || ex.assisted) return undefined
  const vs = sets.map((s) => (s.weight !== undefined ? e1rm(s.weight, s.reps) : undefined)).filter((v): v is number => v !== undefined)
  return vs.length ? Math.max(...vs) : undefined
}

export type StrengthMetric = 'top' | 'e1rm'

export interface StrengthRow {
  exerciseId: string
  points: { date: string; value: number }[]
  first: number
  last: number
  /** Positivo = mejora (en asistidos, menos asistencia). */
  improvement: number
  unit: 'kg' | 'reps' | 's'
  lastDate: string
  /** El valor es una estimación (1RM). */
  estimated: boolean
}

export function strengthRows(sessions: Session[], sets: SetLog[], exMap: Map<string, Exercise>, from?: string, to?: string, metric: StrengthMetric = 'top'): StrengthRow[] {
  const sMap = new Map(sessions.filter((s) => !s.deload && s.status === 'done').map((s) => [s.id!, s]))
  const by = new Map<string, Map<number, SetLog[]>>()
  for (const st of sets) {
    const ses = sMap.get(st.sessionId)
    if (!ses || (from && ses.date < from) || (to && ses.date > to)) continue
    const m = by.get(st.exerciseId) ?? new Map<number, SetLog[]>()
    m.set(st.sessionId, [...(m.get(st.sessionId) ?? []), st])
    by.set(st.exerciseId, m)
  }
  const rows: StrengthRow[] = []
  for (const [exId, m] of by) {
    const ex = exMap.get(exId)
    const useE = metric === 'e1rm' && [...m.values()].some((ss) => topE1rm(ex, ss) !== undefined)
    const points = [...m].map(([sid, ss]) => ({ date: sMap.get(sid)!.date, value: (useE ? topE1rm(ex, ss) : topValue(ex, ss))! }))
      .filter((p) => p.value !== undefined).sort((a, b) => a.date.localeCompare(b.date))
    if (!points.length) continue
    const first = points[0].value, last = points.at(-1)!.value
    const usesWeight = !!ex && !ex.bodyweight && [...m.values()].flat().some((s) => s.weight !== undefined)
    rows.push({
      exerciseId: exId, points, first, last,
      improvement: ex?.assisted && usesWeight ? first - last : last - first,
      unit: usesWeight ? 'kg' : ex?.unit === 'seconds' ? 's' : 'reps',
      lastDate: points.at(-1)!.date,
      estimated: useE,
    })
  }
  return rows.sort((a, b) => b.lastDate.localeCompare(a.lastDate))
}

/** Sesiones de gimnasio terminadas por semana (lunes), las últimas `weeks` semanas hasta `today`. */
export function sessionsPerWeek(sessions: Session[], today: string, weeks = 12) {
  const end = startOfWeek(today)
  const out: { weekStart: string; count: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(end, -7 * i)
    const we = addDays(ws, 6)
    out.push({ weekStart: ws, count: sessions.filter((s) => s.status === 'done' && s.date >= ws && s.date <= we).length })
  }
  return out
}

export interface WeekVolume { weekStart: string; done: Volume; planned: Volume; doneTotal: number; plannedTotal: number }

/**
 * Series por grupo muscular semana a semana (lunes a domingo), las últimas `weeks` hasta `today`.
 * Las previstas salen de la rutina vigente esa semana (0 antes de empezar a usar la app);
 * en readaptación, máx. 2 series por ejercicio.
 */
export function weeklyVolume(sessions: Session[], sets: SetLog[], routines: Routine[], exMap: Map<string, Exercise>, today: string, readaptationUntil: string | undefined, weeks = 12): WeekVolume[] {
  const end = startOfWeek(today)
  const sesDate = new Map(sessions.filter((s) => s.status === 'done').map((s) => [s.id!, s.date]))
  const out: WeekVolume[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(end, -7 * i)
    const we = addDays(ws, 6)
    const weekSets = sets.filter((st) => { const d = sesDate.get(st.sessionId); return !!d && d >= ws && d <= we })
    const routine = routineAt(routines, we < today ? we : today)
    const readapt = !!readaptationUntil && ws <= readaptationUntil
    // Total = series reales (una serie de press cuenta una vez, aunque trabaje pecho, tríceps y hombro).
    const plannedTotal = (routine?.days ?? []).flatMap((d) => d.items).reduce((a, it) => a + (readapt ? Math.min(2, it.sets) : it.sets), 0)
    out.push({ weekStart: ws, done: volumeOf(weekSets, exMap), planned: plannedVolume(routine, exMap, readapt), doneTotal: weekSets.length, plannedTotal })
  }
  return out
}
