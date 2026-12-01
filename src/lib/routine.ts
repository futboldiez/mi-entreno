import { db, type Routine, type RoutineDay } from '../db'
import { addDays, localDate, nowIso, weekdayOf } from './dates'

/** Guarda una versión nueva y la activa. Las anteriores quedan en el historial. */
export async function saveVersion(base: Routine, days: RoutineDay[], note: string, name = base.name) {
  const maxVersion = (await db.routines.orderBy('version').last())?.version ?? base.version
  await db.transaction('rw', db.routines, async () => {
    await db.routines.where('active').equals(1).modify({ active: 0 })
    await db.routines.add({ version: maxVersion + 1, createdAt: nowIso(), active: 1, name, note, days })
  })
}

/** Versión de la rutina vigente en una fecha (undefined antes de empezar a usar la app). */
export function routineAt(routines: Routine[], date: string) {
  return [...routines].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).filter((r) => localDate(r.createdAt) <= date).at(-1)
}

/** Entrenos previstos entre dos fechas según la rutina vigente cada día. */
export function plannedBetween(routines: Routine[], from: string, to: string) {
  let n = 0
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const r = routineAt(routines, d)
    if (r?.days.some((x) => x.weekday === weekdayOf(d))) n++
  }
  return n
}
