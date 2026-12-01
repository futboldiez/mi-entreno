import type { Activity, ActivityType, Pain } from '../db'
import { addDays, todayStr } from './dates'

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  caminata: 'Caminata', carrera: 'Carrera', bici: 'Bicicleta', futbol: 'Fútbol', otro: 'Otro',
}

export interface CardioStage { n: number; title: string; session: string; weeks: string }

export const CARDIO_STAGES: CardioStage[] = [
  { n: 1, weeks: 'Semanas 1–2 orientativas', title: 'Caminata rápida', session: '20–30 min a paso rápido, pudiendo hablar.' },
  { n: 2, weeks: 'Semanas 3–4 orientativas', title: 'Trote 1′ / caminar 2′', session: 'Calienta 5 min caminando y alterna 1 min de trote suave con 2 min caminando, unas 7–8 veces.' },
  { n: 3, weeks: 'Semanas 5–6 orientativas', title: 'Trote 3′ / caminar 1′', session: 'Calienta 5 min y alterna 3 min de trote con 1 min caminando, unas 5–6 veces.' },
  { n: 4, weeks: 'Semanas 7–8 orientativas', title: 'Carrera suave 20–25 min', session: 'Carrera continua a ritmo conversacional. Si hace falta, camina 1 min y sigue.' },
  { n: 5, weeks: 'Semanas 9–10 orientativas', title: 'Carrera suave 25–30 min', session: 'Carrera continua a ritmo cómodo.' },
  { n: 6, weeks: 'Semanas 11–12 orientativas', title: 'Continua + intervalos moderados', session: 'Un día de carrera continua y otro con intervalos moderados (p. ej. 4–6 × 1 min algo más rápido con 2 min suaves), solo si te encuentras preparado.' },
]

export const stageInfo = (n: number) => CARDIO_STAGES[Math.min(Math.max(n, 1), CARDIO_STAGES.length) - 1]

export interface Readiness { ready: boolean; reasons: string[]; done: number }

/** La progresión depende de la tolerancia, no de la fecha. */
export function stageReadiness(stage: number, activities: Activity[], pains: Pain[]): Readiness {
  const inStage = activities.filter((a) => a.stage === stage).sort((a, b) => a.date.localeCompare(b.date))
  const reasons: string[] = []
  if (inStage.length < 3) reasons.push(`Completa al menos 3 sesiones en esta fase (llevas ${inStage.length}).`)
  const lastTwo = inStage.slice(-2)
  if (lastTwo.length === 2 && lastTwo.some((a) => (a.rpe ?? 10) > 6)) reasons.push('Las dos últimas sesiones deberían sentirse cómodas (esfuerzo 6/10 o menos).')
  const recentPain = pains.find((p) => p.date >= addDays(todayStr(), -7) && (p.intensity >= 3 || p.trend === 'peor'))
  if (recentPain) reasons.push(`Molestia reciente (${recentPain.location}, ${recentPain.intensity}/10): espera a que mejore.`)
  return { ready: reasons.length === 0 && stage < CARDIO_STAGES.length, reasons, done: inStage.length }
}

/** min/km */
export function paceOf(a: Activity) {
  if (!a.distanceKm || a.distanceKm <= 0) return undefined
  return a.durationMin / a.distanceKm
}

export function fmtPace(p: number | undefined) {
  if (!p || !Number.isFinite(p)) return '—'
  const m = Math.floor(p), s = Math.round((p - m) * 60)
  return `${m}:${String(s === 60 ? 0 : s).padStart(2, '0')} /km`
}
