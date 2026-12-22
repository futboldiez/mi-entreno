import { db, type PlanItem, type Profile } from '../db'
import type { Trend } from './assistant'
import { isReadaptation } from './data'
import { addDays, startOfWeek } from './dates'
import { fmtNum } from './format'
import type { ReportData } from './report'

/** Semanas seguidas entrenando a partir de las que se propone descargar. */
const MAX_WEEKS = 8
/** Con menos semanas que estas todavía no hay fatiga acumulada que valorar. */
const MIN_WEEKS = 3

export const isDeloadWeek = (p: Profile | undefined, date: string) => !!p?.deloads?.includes(startOfWeek(date))

/** Lo mismo con más o menos la mitad de series, sin opcionales ni dropsets. */
export function deloadItems<T extends PlanItem>(items: T[]): T[] {
  return items.map((it) => ({ ...it, sets: Math.ceil(it.sets / 2), setsMax: undefined, note: undefined }))
}

export interface DeloadStatus {
  state: 'active' | 'planned' | 'due' | 'none'
  /** Por qué se propone. */
  reasons: string[]
  /** Semanas seguidas con entrenos antes de esta, desde la última descarga o semana sin gimnasio. */
  weeks: number
}

export function deloadStatus(d: Pick<ReportData, 'sessions' | 'pains' | 'checkins' | 'exMap'> & { profile: Profile }, trends: Trend[], today: string): DeloadStatus {
  const thisWeek = startOfWeek(today)
  const done = d.sessions.filter((s) => s.status === 'done')
  const trained = new Set(done.map((s) => startOfWeek(s.date)))
  const deloads = d.profile.deloads ?? []
  let weeks = 0
  for (let w = addDays(thisWeek, -7); trained.has(w) && !deloads.includes(w); w = addDays(w, -7)) weeks++

  const reasons: string[] = []
  const since = addDays(today, -14)
  const down = trends.filter((t) => t.kind === 'down' && t.recent.at(-1)!.date >= since)
  if (down.length >= 2) reasons.push(`Bajas de rendimiento en ${down.length} ejercicios: ${down.slice(0, 3).map((t) => d.exMap.get(t.exerciseId)?.name ?? t.exerciseId).join(', ')}${down.length > 3 ? '…' : ''}.`)
  const diff = done.filter((s) => s.date >= since && s.difficulty !== undefined && !s.deload).map((s) => s.difficulty!)
  const avg = diff.reduce((a, b) => a + b, 0) / diff.length
  if (diff.length >= 3 && avg >= 8.5) reasons.push(`Los entrenos te están saliendo muy duros: ${fmtNum(avg)} de 10 de media.`)
  if (d.checkins.some((c) => c.weekStart >= addDays(thisWeek, -7) && ((c.sleep ?? 5) <= 2 || (c.recovery ?? 5) <= 2))) reasons.push('En el check-in marcaste poco sueño o mala recuperación.')
  const pains = new Map<string, number>()
  for (const p of d.pains) if (p.date >= since && p.intensity >= 3) pains.set(p.location, (pains.get(p.location) ?? 0) + 1)
  const repeated = [...pains].filter(([, n]) => n >= 2).map(([l]) => l)
  if (repeated.length) reasons.push(`Molestias que se repiten: ${repeated.join(', ')}.`)

  const status = (state: DeloadStatus['state'], r: string[] = []): DeloadStatus => ({ state, reasons: r, weeks })
  if (deloads.includes(thisWeek)) return status('active')
  if (deloads.includes(addDays(thisWeek, 7))) return status('planned')
  const snoozed = !!d.profile.deloadSnooze && today < d.profile.deloadSnooze
  if (snoozed || isReadaptation(d.profile.readaptationUntil, today)) return status('none')
  if (weeks >= MAX_WEEKS) return status('due', [`Llevas ${weeks} semanas seguidas entrenando.`, ...reasons])
  if (weeks >= MIN_WEEKS && reasons.length >= 2) return status('due', reasons)
  return status('none')
}

/** Activa (o quita) la descarga en la semana de esa fecha. */
export async function setDeload(date: string, on: boolean) {
  const week = startOfWeek(date)
  await db.profile.where('id').equals('me').modify((p) => {
    p.deloads = [...(p.deloads ?? []).filter((w) => w !== week), ...(on ? [week] : [])].sort()
  })
}
export const snoozeDeload = (today: string) => db.profile.update('me', { deloadSnooze: addDays(today, 7) })
