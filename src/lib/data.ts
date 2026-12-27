import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Exercise, type Routine, type RoutineDay, type Session, type SessionItem } from '../db'
import { addDays, addMonths, nowIso, todayStr } from './dates'
import { deloadItems, isDeloadWeek } from './deload'

export const useProfile = () => useLiveQuery(() => db.profile.get('me'))
export const useActiveRoutine = () => useLiveQuery(() => db.routines.where('active').equals(1).first())
export const useActiveSession = () => useLiveQuery(() => db.sessions.where('status').equals('active').first())

export function useExerciseMap() {
  return useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])))
}

export function isReadaptation(readaptationUntil: string | undefined, date = todayStr()) {
  return !!readaptationUntil && date <= readaptationUntil
}

/** A partir de aquí se avisa de que el entreno es largo. */
export const LONG_MIN = 90

/** Estimación de duración: calentamiento + series × (trabajo + descanso) + cambios de ejercicio. */
export function estimateMinutes(items: { exerciseId: string; sets: number }[], exMap: Map<string, Exercise>, readaptation = false) {
  let sec = 8 * 60
  for (const it of items) {
    const ex = exMap.get(it.exerciseId)
    const sets = readaptation ? Math.min(2, it.sets) : it.sets
    const work = (ex?.perSide ? 2 : 1) * 40
    sec += sets * (work + (ex?.restSec ?? 90)) + 60
  }
  return Math.round(sec / 60)
}

export async function startSession(routine: Routine | undefined, day: RoutineDay | undefined, readaptation: boolean) {
  const existing = await db.sessions.where('status').equals('active').first()
  if (existing) return existing.id!
  const deload = isDeloadWeek(await db.profile.get('me'), todayStr())
  const planned: SessionItem[] = day ? day.items.map((i) => ({ ...i })) : []
  const items = deload ? deloadItems(planned) : planned
  const s: Session = {
    date: todayStr(),
    routineId: routine?.id,
    dayKey: day?.key,
    dayName: day?.name ?? 'Sesión libre',
    startedAt: nowIso(),
    status: 'active',
    readaptation,
    deload: deload || undefined,
    items,
  }
  return (await db.sessions.add(s)) as number
}

/**
 * Entrenos que se quedaron "en curso" porque no se pulsó Terminar.
 * Si llevan más de 6 h sin actividad se cierran solos (con las series que tengan)
 * para que el siguiente entreno no se mezcle con el anterior. Sin series, se descartan.
 */
export async function closeStaleSessions(now = Date.now()) {
  const active = await db.sessions.where('status').equals('active').toArray()
  let closed = 0
  for (const s of active) {
    const sets = await db.sets.where('sessionId').equals(s.id!).toArray()
    const last = Math.max(new Date(s.startedAt).getTime(), ...sets.map((x) => new Date(x.completedAt).getTime()))
    if (now - last < 6 * 3600_000) continue
    if (sets.length === 0) await deleteSession(s.id!)
    else {
      await db.sessions.update(s.id!, { status: 'done', endedAt: new Date(last + 60_000).toISOString(), notes: [s.notes, 'Cerrado automáticamente: no se pulsó Terminar.'].filter(Boolean).join(' · ') })
      closed++
    }
  }
  return closed
}

export async function deleteSession(id: number) {
  await db.transaction('rw', db.sessions, db.sets, async () => {
    await db.sets.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}

/** Serie de peso: pesajes sueltos + peso de las evaluaciones. */
export function useWeightSeries() {
  return useLiveQuery(async () => {
    const [w, e] = await Promise.all([db.weights.toArray(), db.evaluations.toArray()])
    const pts = [
      ...w.map((x) => ({ date: x.date, value: x.kg, id: x.id, source: 'weight' as const })),
      ...e.filter((x) => x.weight !== undefined).map((x) => ({ date: x.date, value: x.weight!, id: x.id, source: 'evaluation' as const })),
    ]
    return pts.sort((a, b) => a.date.localeCompare(b.date))
  })
}

/** Media de los registros de los 7 días anteriores a cada punto (más estable que el dato diario). */
export function rollingAverage(points: { date: string; value: number }[]) {
  return points.map((p) => {
    const from = addDays(p.date, -6)
    const win = points.filter((q) => q.date >= from && q.date <= p.date)
    return { date: p.date, value: win.reduce((s, q) => s + q.value, 0) / win.length }
  })
}

export function nextEvaluationDate(firstEvaluation: string | undefined, lastEvaluation: string | undefined) {
  if (lastEvaluation) return addMonths(lastEvaluation, 1)
  return firstEvaluation ?? todayStr()
}
