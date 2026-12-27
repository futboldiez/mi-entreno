import { db, type PlanItem, type Routine, type RoutineDay, type Session, type SetLog, type WeekMoves } from '../db'
import { addDays, localDate, nowIso, startOfWeek, weekdayOf } from './dates'

/** Guarda una versión nueva y la activa. Las anteriores quedan en el historial. */
export async function saveVersion(base: Routine, days: RoutineDay[], note: string, name = base.name) {
  const maxVersion = (await db.routines.orderBy('version').last())?.version ?? base.version
  // Si cambian los días fijos, lo movido solo esta semana deja de tener sentido.
  const sameDays = base.days.every((d) => days.find((x) => x.key === d.key)?.weekday === d.weekday)
  await db.transaction('rw', db.routines, db.profile, async () => {
    if (!sameDays) await db.profile.update('me', { weekMoves: undefined })
    await db.routines.where('active').equals(1).modify({ active: 0 })
    await db.routines.add({ version: maxVersion + 1, createdAt: nowIso(), active: 1, name, note, days })
  })
}

/** Días de la rutina en la semana de `date`, con lo que se haya movido solo esa semana, en orden. */
export function daysInWeek(days: RoutineDay[], date: string, moves: WeekMoves | undefined): RoutineDay[] {
  if (moves?.weekStart !== startOfWeek(date)) return days
  return days.map((d) => (moves.days[d.key] ? { ...d, weekday: moves.days[d.key] } : d)).sort((a, b) => a.weekday - b.weekday)
}

/** Versión de la rutina vigente en una fecha (undefined antes de empezar a usar la app). */
export function routineAt(routines: Routine[], date: string) {
  return [...routines].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).filter((r) => localDate(r.createdAt) <= date).at(-1)
}

/** Entrenos previstos entre dos fechas según la rutina vigente cada día. */
export function plannedBetween(routines: Routine[], from: string, to: string, moves?: WeekMoves) {
  let n = 0
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const r = routineAt(routines, d)
    if (r && daysInWeek(r.days, d, moves).some((x) => x.weekday === weekdayOf(d))) n++
  }
  return n
}

/** Ejercicio que has hecho y no está en la rutina. */
export interface Extra {
  exerciseId: string
  /** Día de la rutina en el que lo hiciste; sin él, fue en una sesión libre. */
  dayKey?: string
  /** Ejercicio de ese día al que sustituyó. */
  instead?: string
  item: PlanItem
}

/** Lo que añadiste por tu cuenta en los entrenos hechos con la rutina actual y sigue sin estar en ella. */
export function extrasOf(active: Routine, routines: Routine[], sessions: Session[], sets: SetLog[], dismissed: string[] = []): Extra[] {
  // Los días de otra rutina pueden llamarse igual: solo cuentan los entrenos desde que existe esta.
  const keys = (r: Routine) => r.days.map((d) => d.key).sort().join()
  const since = routines.filter((r) => keys(r) === keys(active)).map((r) => localDate(r.createdAt)).sort()[0] ?? localDate(active.createdAt)
  const inRoutine = new Set(active.days.flatMap((d) => d.items.map((i) => i.exerciseId)))
  const count = new Map<string, number>()
  for (const s of sets) count.set(`${s.sessionId}/${s.exerciseId}`, (count.get(`${s.sessionId}/${s.exerciseId}`) ?? 0) + 1)
  const out = new Map<string, Extra>()
  // Lo hecho con la otra rutina (3 o 5 días) no es un añadido a esta.
  const other = new Set(routines.filter((r) => keys(r) !== keys(active)).map((r) => r.id))
  const done = sessions.filter((s) => s.status === 'done' && s.date >= since && !other.has(s.routineId)).sort((a, b) => a.date.localeCompare(b.date) || a.id! - b.id!)
  for (const s of done) {
    const day = active.days.find((d) => d.key === s.dayKey)
    for (const { originalId, ...it } of s.items) {
      const n = count.get(`${s.id}/${it.exerciseId}`) ?? 0
      if (!n || inRoutine.has(it.exerciseId) || dismissed.includes(extraKey(it.exerciseId))) continue
      if (!day && out.get(it.exerciseId)?.dayKey) continue
      out.set(it.exerciseId, {
        exerciseId: it.exerciseId, dayKey: day?.key,
        instead: day?.items.some((x) => x.exerciseId === originalId) ? originalId : undefined,
        item: { exerciseId: it.exerciseId, sets: s.deload || s.readaptation ? it.sets : n, repMin: it.repMin, repMax: it.repMax },
      })
    }
  }
  return [...out.values()]
}

export const extraKey = (exerciseId: string) => `rutina-${exerciseId}`

/** Dónde va cada ejercicio: un día, en lugar de otro, o fuera de la rutina. */
export interface Placement { extra: Extra; dayKey?: string; instead?: string }

export function placeExtras(days: RoutineDay[], places: Placement[]): RoutineDay[] {
  return days.map((d) => {
    let items = d.items
    for (const { extra, dayKey, instead } of places) {
      if (dayKey !== d.key || items.some((i) => i.exerciseId === extra.exerciseId)) continue
      const at = instead ? items.findIndex((i) => i.exerciseId === instead) : -1
      // Al sustituir se conservan las series y repeticiones que ya tenía ese hueco.
      items = at >= 0 ? items.map((i, k) => (k === at ? { ...i, exerciseId: extra.exerciseId } : i)) : [...items, extra.item]
    }
    return { ...d, items }
  })
}
