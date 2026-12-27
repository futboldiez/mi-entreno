import { db, type PlanItem, type Routine, type SessionItem } from '../db'
import { extraKey, saveVersion } from './routine'

/** Ejercicios que Albert apuntó en el que no era: los fondos eran asistidos y el tríceps en polea, con barra. */
const FIX_ID = 'fondos-asistidos-triceps-barra-2026-12'
const RENAMED: Record<string, string> = { 'fondos': 'fondos-asistidos', 'triceps-cuerda': 'triceps-barra-polea' }

/** Ejercicios que Albert creó a mano y ahora vienen de serie: se reconocen por el nombre. */
const OWN_ID = 'propios-dorian-abductor-smith-2026-12'
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const OWN: { id: string; match: (name: string) => boolean }[] = [
  { id: 'remo-dorian', match: (n) => /dorian|yates/.test(n) },
  { id: 'aductor-maquina', match: (n) => /abdu|aduc/.test(n) && !/polea|banda|goma/.test(n) },
  { id: 'press-inclinado-smith', match: (n) => /inclinad/.test(n) && /smith|multipower/.test(n) },
]

/** Lo mismo con los ejercicios que llegaron con la rutina de torso y brazos. */
const OWN2_ID = 'propios-banca-crunch-lumbar-2026-12'
const OWN2: typeof OWN = [
  { id: 'press-banca', match: (n) => /\bbanca\b/.test(n) && !/inclinad|declinad|mancuerna|smith|multipower|maquina|agarre/.test(n) },
  { id: 'crunch-inverso', match: (n) => /crunch/.test(n) && /invers/.test(n) && !/inclinad/.test(n) },
  { id: 'crunch', match: (n) => /crunch/.test(n) && !/invers|polea|maquina|lateral|obli|bici|disco|peso/.test(n) },
  { id: 'extension-lumbar', match: (n) => /lumbar|hiperext/.test(n) && !/maquina/.test(n) },
]

/** Y con las laterales en máquina, que quedaron repetidas. */
const OWN3_ID = 'propios-laterales-maquina-2026-12'
const OWN3: typeof OWN = [{ id: 'elevaciones-laterales-maquina', match: (n) => /lateral/.test(n) && /elevacion/.test(n) && /maquina/.test(n) }]

/** Lo que Albert llamaba abductor es la máquina de cerrar las piernas. */
const ADUCTOR_ID = 'abductor-es-aductor-2026-12'

/** Antebrazos al final del día de hombro y brazos, para quien ya tenía la rutina sin ellos. */
const FOREARM_ID = 'antebrazos-viernes-2026-12'
const FOREARM: PlanItem[] = ['curl-inverso', 'curl-muneca'].map((exerciseId) => ({ exerciseId, sets: 2, repMin: 12, repMax: 15 }))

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

/** Pasa a otro ejercicio las series, los entrenos y las molestias. Devuelve si quedó algo sin pasar. */
async function moveLogs(from: string, to: string) {
  // Si un entreno tiene series de los dos, es que los hizo a propósito: se deja como está.
  const both = new Set((await db.sets.where('exerciseId').equals(to).toArray()).map((s) => s.sessionId))
  await db.sets.where('exerciseId').equals(from).filter((s) => !both.has(s.sessionId)).modify({ exerciseId: to })
  await db.pains.where('exerciseId').equals(from).filter((p) => p.sessionId === undefined || !both.has(p.sessionId)).modify({ exerciseId: to })
  for (const s of await db.sessions.toArray()) {
    if (both.has(s.id!) || !s.items.some((i) => i.exerciseId === from || i.originalId === from)) continue
    await db.sessions.update(s.id!, { items: swapItems(s.items, from, to) })
  }
  return (await db.sets.where('exerciseId').equals(from).count()) > 0
}

function moveStep(steps: Record<string, number>, from: string, to: string) {
  if (steps[from] !== undefined) { steps[to] ??= steps[from]; delete steps[from] }
}

/** Corrige una sola vez los entrenos ya apuntados y la rutina activa (con versión nueva). */
export async function applyFixes() {
  await db.transaction('rw', [db.exercises, db.sessions, db.sets, db.pains, db.routines, db.profile], async () => {
    const profile = await db.profile.get('me')
    if (!profile) return
    const fixes = profile.fixes ?? []
    const steps = { ...profile.weightSteps }
    let dismissed = profile.dismissedProposals
    // Es el mismo ejercicio con otra ficha: se cambia en todas las versiones de la rutina, sin crear otra.
    const rename = async (from: string, to: string) => {
      await db.routines.toCollection().modify((r) => { r.days = r.days.map((d) => ({ ...d, items: swapItems(d.items, from, to) })) })
      moveStep(steps, from, to)
      dismissed = dismissed?.map((k) => (k === extraKey(from) ? extraKey(to) : k))
    }
    if (!fixes.includes(FIX_ID)) {
      for (const [from, to] of Object.entries(RENAMED)) {
        await moveLogs(from, to)
        moveStep(steps, from, to)
      }
      const routine = await db.routines.where('active').equals(1).first()
      if (routine) await fixRoutine(routine)
    }
    for (const [fix, own] of [[OWN_ID, OWN], [OWN2_ID, OWN2], [OWN3_ID, OWN3]] as const) {
      if (fixes.includes(fix)) continue
      for (const ex of await db.exercises.filter((e) => !!e.custom && e.unit === 'reps').toArray()) {
        const to = own.find((o) => o.match(norm(ex.name)))?.id
        if (!to || (await moveLogs(ex.id, to))) continue
        await rename(ex.id, to)
        await db.exercises.delete(ex.id)
      }
    }
    if (!fixes.includes(ADUCTOR_ID)) {
      await moveLogs('abductor-maquina', 'aductor-maquina')
      await rename('abductor-maquina', 'aductor-maquina')
    }
    if (!fixes.includes(FOREARM_ID)) {
      const routine = await db.routines.where('active').equals(1).first()
      const add = FOREARM.filter((f) => !routine?.days.some((d) => d.items.some((i) => i.exerciseId === f.exerciseId)))
      if (add.length && routine?.days.some((d) => d.key === 'brazos-5t')) {
        await saveVersion(routine, routine.days.map((d) => (d.key === 'brazos-5t' ? { ...d, items: [...d.items, ...add] } : d)), 'Antebrazos el día de hombro y brazos.')
      }
    }
    const all = [FIX_ID, OWN_ID, OWN2_ID, OWN3_ID, ADUCTOR_ID, FOREARM_ID]
    if (all.every((x) => fixes.includes(x))) return
    await db.profile.update('me', { weightSteps: steps, dismissedProposals: dismissed, fixes: [...new Set([...fixes, ...all])] })
  })
}

async function fixRoutine(routine: Routine) {
  const days = routine.days.map((d) => ({ ...d, items: Object.entries(RENAMED).reduce((items, [from, to]) => swapItems(items, from, to), d.items) }))
  if (JSON.stringify(days) === JSON.stringify(routine.days)) return
  await saveVersion(routine, days, 'Fondos asistidos y tríceps en polea con barra.')
}
