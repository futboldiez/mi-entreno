import { db, type Routine } from '../db'
import { ROUTINE_3D, ROUTINE_5D_TORSO } from '../seed'
import { saveVersion } from './routine'

/** Las dos rutinas entre las que se elige cada semana. */
export type Plan = 3 | 5
const TEMPLATE = { 3: ROUTINE_3D, 5: ROUTINE_5D_TORSO }
const SUFFIX = { 3: '-3p', 5: '-5t' }

/** A cuál pertenece una versión: lo dicen las claves de sus días, que no cambian al editarla. */
export function planKind(r: Routine): Plan | undefined {
  return ([3, 5] as const).find((p) => r.days.some((d) => d.key.endsWith(SUFFIX[p])))
}

/** Activa la otra rutina, tal como quedó la última vez que se editó. Crea una versión, así el pasado no cambia. */
export async function switchPlan(to: Plan) {
  await db.transaction('rw', db.routines, db.profile, async () => {
    const all = await db.routines.orderBy('version').toArray()
    const active = all.find((r) => r.active === 1)
    if (!active || planKind(active) === to) return
    const { days, name } = all.filter((r) => planKind(r) === to).at(-1) ?? TEMPLATE[to]
    await saveVersion(active, days, `Cambio a ${to} días por semana`, name)
  })
}
