import type { Exercise, PlanItem, SetLog } from '../db'
import { MUSCLE_GROUPS, groupsOf } from './stats'

/**
 * Cansancio previo: series que el músculo principal de un ejercicio ya lleva ese día cuando le toca.
 * Cuenta 1 si la serie era para ese músculo y 0,5 si solo ayudaba (el tríceps en un press).
 */
type ExMap = Map<string, Exercise>

function share(ex: Exercise, other: Exercise | undefined) {
  if (!other || other.id === ex.id) return 0
  const mine = groupsOf(ex)
  if (groupsOf(other).some((g) => mine.includes(g))) return 1
  return MUSCLE_GROUPS.some((g) => mine.includes(g.key) && g.muscles.some((m) => other.secondary.includes(m))) ? 0.5 : 0
}

/** Lo que llevaba de verdad en un entreno hecho, según el orden en que se apuntaron las series. */
export function priorDone(ex: Exercise | undefined, sessionSets: SetLog[], exMap: ExMap): number | undefined {
  const own = ex && sessionSets.filter((s) => s.exerciseId === ex.id).map((s) => s.completedAt).sort()[0]
  if (!ex || !own) return undefined
  return sessionSets.reduce((a, s) => (s.completedAt < own ? a + share(ex, exMap.get(s.exerciseId)) : a), 0)
}

/** Lo que llevará hoy, según lo que hay antes en la lista y lo que ya se haya hecho. */
export function priorPlanned(ex: Exercise | undefined, items: PlanItem[], exMap: ExMap, done: SetLog[] = []): number | undefined {
  const at = items.findIndex((i) => i.exerciseId === ex?.id)
  if (!ex || at < 0) return undefined
  // Si el ejercicio ya está empezado, cuenta lo que se hizo de verdad.
  const real = priorDone(ex, done, exMap)
  if (real !== undefined) return real
  return items.reduce((a, it, i) => {
    const n = done.filter((s) => s.exerciseId === it.exerciseId).length
    return a + (i < at ? Math.max(n, it.sets) : n) * share(ex, exMap.get(it.exerciseId))
  }, 0)
}

/** A partir de esta diferencia, dos días no se comparan igual. Es un criterio práctico, no sale de un estudio. */
const DIFFERENT = 1.5
/** >0: el día a llega más cansado que el b. 0: parecidos, o falta el dato. */
export function fatigueGap(a: number | undefined, b: number | undefined) {
  if (a === undefined || b === undefined) return 0
  return Math.abs(a - b) >= DIFFERENT ? a - b : 0
}
