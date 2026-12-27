import type { Exercise, Session, SetLog } from '../db'
import { addDays } from './dates'
import { MUSCLE_GROUPS, groupsOf } from './stats'

/**
 * Tablas de referencia de fuerza (1RM ÷ peso corporal) de Strength Level, construidas con millones de
 * levantamientos registrados por sus usuarios (gente que entrena, no la población general).
 * Niveles: principiante, novato, intermedio, avanzado, élite = más fuerte que el 5, 20, 50, 80 y 95 % de esos usuarios.
 * En mancuernas, el peso es el de UNA mancuerna. Solo se incluyen ejercicios que coinciden con su referencia;
 * los ambiguos (máquina o banco, barra Z o mancuernas) se dejan fuera para no comparar mal.
 */
export const STANDARDS: Record<string, { male: number[]; female: number[] }> = {
  'press-plano-mancuernas': { male: [0.20, 0.35, 0.50, 0.70, 0.90], female: [0.10, 0.20, 0.30, 0.45, 0.60] },
  'press-inclinado-mancuernas': { male: [0.25, 0.35, 0.50, 0.65, 0.85], female: [0.10, 0.20, 0.30, 0.45, 0.55] },
  'press-pecho-maquina': { male: [0.50, 0.75, 1.00, 1.50, 2.00], female: [0.15, 0.35, 0.55, 0.85, 1.20] },
  'aperturas-pec-deck': { male: [0.50, 0.75, 1.00, 1.50, 2.00], female: [0.20, 0.35, 0.60, 0.90, 1.20] },
  'jalon-neutro': { male: [0.50, 0.75, 1.00, 1.50, 1.75], female: [0.35, 0.50, 0.75, 0.95, 1.25] },
  'remo-mancuerna-banco': { male: [0.20, 0.35, 0.55, 0.75, 1.00], female: [0.15, 0.25, 0.35, 0.45, 0.60] },
  'remo-sentado-polea': { male: [0.50, 0.75, 1.00, 1.50, 1.75], female: [0.35, 0.50, 0.75, 1.00, 1.30] },
  'remo-dorian': { male: [0.75, 1.00, 1.25, 1.75, 2.00], female: [0.40, 0.60, 0.80, 1.10, 1.35] },
  'elevaciones-laterales': { male: [0.05, 0.10, 0.20, 0.30, 0.45], female: [0.05, 0.10, 0.15, 0.20, 0.30] },
  'elevaciones-laterales-polea': { male: [0.05, 0.10, 0.20, 0.35, 0.50], female: [0.05, 0.10, 0.15, 0.25, 0.40] },
  'elevaciones-laterales-maquina': { male: [0.30, 0.50, 0.75, 1.10, 1.45], female: [0.15, 0.25, 0.40, 0.60, 0.85] },
  'pajaros-mancuernas': { male: [0.05, 0.10, 0.20, 0.35, 0.55], female: [0.05, 0.10, 0.15, 0.25, 0.35] },
  'face-pull': { male: [0.20, 0.35, 0.60, 0.90, 1.25], female: [0.15, 0.30, 0.50, 0.75, 1.05] },
  'curl-polea': { male: [0.25, 0.40, 0.65, 0.95, 1.30], female: [0.10, 0.25, 0.40, 0.60, 0.85] },
  'curl-inclinado-mancuernas': { male: [0.10, 0.15, 0.25, 0.35, 0.45], female: [0.10, 0.10, 0.20, 0.25, 0.30] },
  'curl-martillo': { male: [0.10, 0.20, 0.30, 0.40, 0.55], female: [0.10, 0.15, 0.20, 0.25, 0.35] },
  'triceps-cuerda': { male: [0.20, 0.35, 0.60, 0.85, 1.15], female: [0.15, 0.25, 0.40, 0.60, 0.80] },
  'triceps-barra-polea': { male: [0.25, 0.45, 0.70, 1.05, 1.40], female: [0.15, 0.25, 0.45, 0.70, 0.95] },
  'extension-triceps-sobre-cabeza': { male: [0.15, 0.30, 0.55, 0.80, 1.15], female: [0.10, 0.20, 0.35, 0.50, 0.70] },
  'prensa': { male: [1.25, 2.00, 2.75, 4.00, 5.25], female: [0.75, 1.50, 2.25, 3.25, 4.50] },
  'hack-squat': { male: [0.75, 1.25, 2.00, 2.75, 3.75], female: [0.50, 0.75, 1.50, 2.25, 3.00] },
  'sentadilla-bulgara': { male: [0.15, 0.25, 0.40, 0.60, 0.85], female: [0.10, 0.20, 0.35, 0.50, 0.65] },
  'curl-femoral-sentado': { male: [0.50, 0.75, 1.00, 1.50, 2.00], female: [0.30, 0.50, 0.75, 1.05, 1.40] },
  'curl-femoral-tumbado': { male: [0.25, 0.50, 0.75, 1.25, 1.50], female: [0.25, 0.40, 0.60, 0.85, 1.10] },
  'hip-thrust': { male: [0.50, 1.25, 1.75, 2.75, 3.75], female: [0.50, 1.00, 1.75, 2.50, 3.25] },
  'aductor-maquina': { male: [0.50, 0.75, 1.25, 2.00, 2.50], female: [0.25, 0.75, 1.00, 1.50, 2.00] },
  'abductor-maquina': { male: [0.50, 0.75, 1.25, 1.75, 2.25], female: [0.50, 0.75, 1.00, 1.50, 2.00] },
  'extension-cuadriceps': { male: [0.50, 1.00, 1.25, 1.75, 2.50], female: [0.25, 0.50, 1.00, 1.25, 1.75] },
  'gemelos-maquina': { male: [0.50, 1.00, 1.75, 2.75, 3.75], female: [0.25, 0.75, 1.25, 2.25, 3.00] },
}

export const LEVELS = ['Principiante', 'Novato', 'Intermedio', 'Avanzado', 'Élite']
const PCTS = [5, 20, 50, 80, 95]

export type Sex = 'hombre' | 'mujer'

/** Percentil aproximado (frente a usuarios de Strength Level) interpolando entre niveles. */
export function percentileOf(ratio: number, th: number[]) {
  if (ratio <= th[0]) return Math.max(1, (ratio / th[0]) * PCTS[0])
  for (let i = 1; i < th.length; i++) {
    if (ratio <= th[i]) return PCTS[i - 1] + ((ratio - th[i - 1]) / (th[i] - th[i - 1])) * (PCTS[i] - PCTS[i - 1])
  }
  return Math.min(99, PCTS[4] + ((ratio - th[4]) / th[4]) * 20)
}

export function levelOf(pct: number) {
  let i = 0
  for (let k = 0; k < PCTS.length; k++) if (pct >= PCTS[k]) i = k
  return LEVELS[i]
}

/**
 * 1RM estimado (Epley) contando las repeticiones que dejaste en reserva: 8 reps con RIR 3 ≈ 11 al fallo.
 * Fuera de 1–15 repeticiones efectivas no se estima.
 */
export function e1rmRir(weight: number, reps: number, rir?: number) {
  const r = reps + (rir ?? 0)
  return r >= 1 && r <= 15 ? weight * (1 + r / 30) : undefined
}

export interface MuscleLevel {
  key: string
  label: string
  pct: number
  level: string
  exerciseId: string
  e1rm: number
  ratio: number
  date: string
}

/**
 * Mejor nivel de cada grupo muscular en los últimos `days` días, a partir de los ejercicios con referencia
 * en los que ese músculo es principal. Sin peso corporal registrado no se calcula nada.
 */
export function muscleLevels(sessions: Session[], sets: SetLog[], exMap: Map<string, Exercise>, bodyweight: number, sex: Sex, today: string, days = 90) {
  const from = addDays(today, -days)
  const sesDate = new Map(sessions.filter((s) => s.status === 'done' && s.date >= from && s.date <= today).map((s) => [s.id!, s.date]))
  const best = new Map<string, { e1rm: number; date: string }>()
  for (const st of sets) {
    const date = sesDate.get(st.sessionId)
    if (!date || !STANDARDS[st.exerciseId] || st.weight === undefined || st.weight <= 0) continue
    const v = e1rmRir(st.weight, st.reps, st.rir)
    if (v === undefined) continue
    const cur = best.get(st.exerciseId)
    if (!cur || v > cur.e1rm) best.set(st.exerciseId, { e1rm: v, date })
  }
  const out = new Map<string, MuscleLevel>()
  for (const [exId, b] of best) {
    const th = STANDARDS[exId][sex === 'mujer' ? 'female' : 'male']
    const ratio = b.e1rm / bodyweight
    const pct = percentileOf(ratio, th)
    for (const g of groupsOf(exMap.get(exId))) {
      const prev = out.get(g)
      if (prev && prev.pct >= pct) continue
      const label = MUSCLE_GROUPS.find((m) => m.key === g)!.label
      out.set(g, { key: g, label, pct, level: levelOf(pct), exerciseId: exId, e1rm: b.e1rm, ratio, date: b.date })
    }
  }
  return out
}
