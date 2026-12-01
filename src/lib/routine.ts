import { db, type Routine, type RoutineDay } from '../db'
import { nowIso } from './dates'

/** Guarda una versión nueva y la activa. Las anteriores quedan en el historial. */
export async function saveVersion(base: Routine, days: RoutineDay[], note: string, name = base.name) {
  const maxVersion = (await db.routines.orderBy('version').last())?.version ?? base.version
  await db.transaction('rw', db.routines, async () => {
    await db.routines.where('active').equals(1).modify({ active: 0 })
    await db.routines.add({ version: maxVersion + 1, createdAt: nowIso(), active: 1, name, note, days })
  })
}
