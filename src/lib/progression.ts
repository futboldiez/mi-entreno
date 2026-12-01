import Dexie from 'dexie'
import { db, type Exercise, type PlanItem, type SetLog, type Pain } from '../db'
import { addDays, localDate, todayStr } from './dates'

export interface LastResult { date: string; sessionId: number; sets: SetLog[] }

export async function lastResult(exerciseId: string, excludeSessionId?: number): Promise<LastResult | undefined> {
  const all = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .toArray()
  const first = all.find((s) => s.sessionId !== excludeSessionId)
  if (!first) return undefined
  const session = await db.sessions.get(first.sessionId)
  const sets = all.filter((s) => s.sessionId === first.sessionId).sort((a, b) => a.setIndex - b.setIndex)
  return { date: session?.date ?? localDate(first.completedAt), sessionId: first.sessionId, sets }
}

/** Molestia reciente que impide recomendar subir carga en este ejercicio. */
export async function blockingPain(exerciseId: string): Promise<Pain | undefined> {
  const since = addDays(todayStr(), -7)
  const recent = await db.pains.where('date').aboveOrEqual(since).toArray()
  return recent.find(
    (p) => (p.exerciseId === exerciseId && p.intensity >= 3) || p.intensity >= 5 || p.trend === 'peor',
  )
}

export type SuggestionKind = 'first' | 'up' | 'hold' | 'pain' | 'readapt'
export interface Suggestion { kind: SuggestionKind; text: string }

export function suggest(opts: {
  ex: Exercise
  item: PlanItem
  targetSets: number
  last?: LastResult
  pain?: Pain
  readaptation: boolean
}): Suggestion {
  const { ex, item, targetSets, last, pain, readaptation } = opts
  if (pain) {
    return { kind: 'pain', text: `Molestia reciente (${pain.location}, ${pain.intensity}/10): no subas carga. Mantén o reduce, y sustituye el ejercicio si la reproduce.` }
  }
  if (!last) {
    return { kind: 'first', text: ex.bodyweight
      ? 'Primera vez: céntrate en la técnica y termina cada serie con 3–4 repeticiones de margen.'
      : 'Primera vez: elige una carga con la que te sobren 3–4 repeticiones y prioriza la técnica.' }
  }
  if (readaptation) {
    return { kind: 'readapt', text: 'Readaptación: carga moderada, 3–4 repeticiones en reserva, sin llegar al fallo.' }
  }
  const done = last.sets.slice(0, targetSets)
  const allTop = done.length >= targetSets && done.every((s) => s.reps >= item.repMax)
  const rirOk = done.every((s) => s.rir === undefined || s.rir >= 1)
  if (allTop && rirOk) {
    if (ex.assisted) return { kind: 'up', text: 'Completaste el rango máximo en todas las series: reduce un poco la asistencia y vuelve al mínimo del rango.' }
    if (ex.bodyweight) return { kind: 'up', text: 'Rango completado con control: mantén la técnica; puedes pasar a una variante algo más difícil.' }
    return { kind: 'up', text: 'Rango máximo en todas las series con RIR adecuado: sube ligeramente la carga (el menor incremento disponible) y vuelve al mínimo del rango.' }
  }
  const failNote = done.some((s) => s.rir === 0) ? ' La última vez llegaste al fallo en alguna serie: no hace falta.' : ''
  return {
    kind: 'hold',
    text: `Mismo peso; intenta sumar 1 repetición en alguna serie. Objetivo para subir: ${targetSets}×${item.repMax}.${failNote}`,
  }
}

export function targetSetsFor(sets: number, readaptation: boolean) {
  return readaptation ? Math.min(2, sets) : sets
}
