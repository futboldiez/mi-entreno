import { db, type Routine, type RoutineDay, type WeekMoves } from '../db'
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
