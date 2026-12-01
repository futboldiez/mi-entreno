import type { Pain } from '../db'
import { addDays, daysBetween, todayStr } from './dates'

export const PAIN_LOCATIONS = [
  'Lumbar inferior derecha', 'Lumbar (general)', 'Rodilla derecha', 'Rodilla izquierda',
  'Hombro derecho', 'Hombro izquierdo', 'Codo', 'Muñeca', 'Cuello', 'Cadera', 'Pierna (agujetas)', 'Otra',
]

export const MOMENT_LABEL: Record<Pain['moment'], string> = {
  durante: 'Durante el ejercicio', despues: 'Justo después', 'dia-siguiente': 'Al día siguiente', reposo: 'En reposo', otro: 'Otro',
}
export const TREND_LABEL: Record<Pain['trend'], string> = {
  nuevo: 'Nueva', mejor: 'Mejorando', igual: 'Igual', peor: 'Empeorando',
}

export interface Advice { location: string; reason: string }

/** Señales para recomendar valoración profesional. No es un diagnóstico. */
export function professionalAdvice(pains: Pain[]): Advice[] {
  const today = todayStr()
  const recent = pains.filter((p) => p.date >= addDays(today, -14))
  const out = new Map<string, string>()
  for (const p of recent) {
    if (p.intensity >= 7) out.set(p.location, `dolor intenso (${p.intensity}/10)`)
    else if (p.trend === 'peor' && !out.has(p.location)) out.set(p.location, 'la molestia está empeorando')
  }
  const byLoc = new Map<string, Pain[]>()
  for (const p of pains) byLoc.set(p.location, [...(byLoc.get(p.location) ?? []), p])
  for (const [loc, list] of byLoc) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
    const first = sorted[0], last = sorted[sorted.length - 1]
    if (sorted.length >= 3 && daysBetween(first.date, last.date) >= 14 && daysBetween(last.date, today) <= 7 && last.intensity >= 3 && !out.has(loc)) {
      out.set(loc, `persiste desde hace ${daysBetween(first.date, today)} días`)
    }
  }
  return [...out].map(([location, reason]) => ({ location, reason }))
}
