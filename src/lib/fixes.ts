import { db, type Routine, type SessionItem } from '../db'
import { saveVersion } from './routine'

/** Ejercicios que Albert apuntó en el que no era: los fondos eran asistidos y el tríceps en polea, con barra. */
const FIX_ID = 'fondos-asistidos-triceps-barra-2026-12'
const RENAMED: Record<string, string> = { 'fondos': 'fondos-asistidos', 'triceps-cuerda': 'triceps-barra-polea' }

/** Cambia un ejercicio por otro sin dejarlo repetido en la lista. */
function swapItems<T extends SessionItem>(items: T[], from: string, to: string): T[] {
  const list = items.some((i) => i.exerciseId === from) ? items.filter((i) => i.exerciseId !== to) : items
  return list.map((i) => {
    if (i.exerciseId !== from && i.originalId !== from) return i
    const next = { ...i, exerciseId: i.exerciseId === from ? to : i.exerciseId, originalId: i.originalId === from ? to : i.originalId }
    if (!next.originalId || next.originalId === next.exerciseId) delete next.originalId
    return next
  })
}

/** Corrige una sola vez los entrenos ya apuntados y la rutina activa (con versión nueva). */
export async function applyFixes() {
  await db.transaction('rw', [db.sessions, db.sets, db.pains, db.routines, db.profile], async () => {
    const profile = await db.profile.get('me')
    if (!profile || profile.fixes?.includes(FIX_ID)) return
    const steps = { ...profile.weightSteps }
    for (const [from, to] of Object.entries(RENAMED)) {
      // Si un entreno tiene series de los dos, es que los hizo a propósito: se deja como está.
      const both = new Set((await db.sets.where('exerciseId').equals(to).toArray()).map((s) => s.sessionId))
      await db.sets.where('exerciseId').equals(from).filter((s) => !both.has(s.sessionId)).modify({ exerciseId: to })
      await db.pains.where('exerciseId').equals(from).filter((p) => p.sessionId === undefined || !both.has(p.sessionId)).modify({ exerciseId: to })
      for (const s of await db.sessions.toArray()) {
        if (both.has(s.id!) || !s.items.some((i) => i.exerciseId === from || i.originalId === from)) continue
        await db.sessions.update(s.id!, { items: swapItems(s.items, from, to) })
      }
      if (steps[from] !== undefined) { steps[to] ??= steps[from]; delete steps[from] }
    }
    const routine = await db.routines.where('active').equals(1).first()
    if (routine) await fixRoutine(routine)
    await db.profile.update('me', { weightSteps: steps, fixes: [...(profile.fixes ?? []), FIX_ID] })
  })
}

async function fixRoutine(routine: Routine) {
  const days = routine.days.map((d) => ({ ...d, items: Object.entries(RENAMED).reduce((items, [from, to]) => swapItems(items, from, to), d.items) }))
  if (JSON.stringify(days) === JSON.stringify(routine.days)) return
  await saveVersion(routine, days, 'Fondos asistidos y tríceps en polea con barra.')
}
