import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Supplement, type SupplementLog } from '../db'
import { addDays, nowIso } from './dates'
import { norm } from './food'

export const KIND_LABEL: Record<Supplement['kind'], string> = { creatina: 'Creatina', proteina: 'Proteína', otro: 'Otro' }

export const UNITS = ['g', 'cacito', 'ración', 'cápsula', 'ml']

/** Plantillas de lo que has decidido tomar. La fecha de inicio la pones tú. */
export const TEMPLATES: Record<'creatina' | 'proteina', Omit<Supplement, 'periods' | 'createdAt'>> = {
  creatina: { name: 'Creatina monohidrato', kind: 'creatina', dose: 5, unit: 'g', schedule: 'daily' },
  proteina: { name: 'Proteína whey', kind: 'proteina', dose: 1, unit: 'cacito', schedule: 'asNeeded' },
}

export const GUIDE: Record<Supplement['kind'], string[]> = {
  creatina: [
    '5 g al día, también los días de descanso. Sin fase de carga ni ciclos.',
    'Si un día se te olvida, sigue con normalidad al siguiente: no hace falta tomar el doble.',
    'Es frecuente que el peso suba algo en las primeras semanas por agua dentro del músculo. Eso no significa ganar grasa.',
    'La hora da igual: tómala cuando te sea más fácil recordarla (con una comida o en el batido).',
  ],
  proteina: [
    'Una ración suele aportar 20–25 g de proteína según el producto: anota la del tuyo para que se sume bien.',
    'Úsala según lo que hayas comido ese día. Cuenta dentro de tu referencia de 120–140 g de proteína.',
    'Es un complemento: no sustituye habitualmente comidas completas.',
    'Revisa ingredientes y advertencias de alérgenos o trazas: algunas mezclas, sobre todo vegetales, pueden llevar legumbres.',
  ],
  otro: [
    'Antes de añadir un suplemento nuevo, consulta su utilidad y seguridad con un profesional.',
  ],
}

export function currentPeriod(s: Supplement) {
  return s.periods.at(-1)
}

export function isActiveOn(s: Supplement, date: string) {
  return s.periods.some((p) => p.start <= date && (!p.end || p.end >= date))
}

export const isActiveNow = (s: Supplement, today: string) => {
  const p = currentPeriod(s)
  return !!p && !p.end && p.start <= today
}

/** Fechas en las que empezaste (o reanudaste) la creatina. */
export function creatineStarts(supps: Supplement[]) {
  return supps.filter((s) => s.kind === 'creatina').flatMap((s) => s.periods.map((p) => p.start)).sort()
}

export function proteinFromShakes(supps: Supplement[], logs: SupplementLog[], date: string) {
  const byId = new Map(supps.map((s) => [s.id, s]))
  return logs.filter((l) => l.date === date).reduce((a, l) => a + l.servings * (byId.get(l.supplementId)?.proteinPerServing ?? 0), 0)
}

export async function setServings(supplementId: number, date: string, servings: number) {
  const cur = await db.supplementLogs.where('[supplementId+date]').equals([supplementId, date]).first()
  if (servings <= 0) { if (cur) await db.supplementLogs.delete(cur.id!); return }
  const time = nowIso().slice(11, 16)
  if (cur) await db.supplementLogs.update(cur.id!, { servings })
  else await db.supplementLogs.add({ supplementId, date, servings, time })
}

/** Días con toma en una semana, contando solo los días en que el suplemento estaba activo. */
export function weekUsage(s: Supplement, logs: SupplementLog[], weekStart: string, today: string) {
  const days: { date: string; active: boolean; servings: number }[] = []
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i)
    const l = logs.find((x) => x.supplementId === s.id && x.date === date)
    days.push({ date, active: date <= today && isActiveOn(s, date), servings: l?.servings ?? 0 })
  }
  return { days, taken: days.filter((d) => d.servings > 0).length, activeDays: days.filter((d) => d.active).length }
}

/** Alérgeno del perfil encontrado en el nombre, producto o composición. */
export function supplementAllergen(s: Pick<Supplement, 'name' | 'product' | 'composition'>, allergies: string[]) {
  const text = norm([s.name, s.product ?? '', s.composition ?? ''].join(' | '))
  return allergies.find((a) => a.trim() && text.includes(norm(a).replace(/(es|s)$/, '')))
}

export function useSupplements() {
  return useLiveQuery(() => db.supplements.toArray())
}
