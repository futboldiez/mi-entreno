import type { Exercise, PlanItem, SetLog } from '../db'
import { fmtNum } from './format'
import { fmtClock } from './dates'

export function repsLabel(ex: Exercise) {
  return (ex.unit === 'seconds' ? 'Segundos' : 'Reps') + (ex.perSide ? '/lado' : '')
}

export function weightLabel(ex: Exercise) {
  return ex.assisted ? 'Asistencia kg' : 'Peso kg'
}

export function fmtTarget(ex: Exercise, item: PlanItem, sets: number) {
  const range = item.repMin === item.repMax ? `${item.repMin}` : `${item.repMin}–${item.repMax}`
  const unit = ex.unit === 'seconds' ? ' s' : ''
  // Con las series recortadas (readaptación) no se ofrecen las opcionales.
  const n = item.setsMax && item.setsMax > sets && sets === item.sets ? `${sets}–${item.setsMax}` : `${sets}`
  return `${n} × ${range}${unit}${ex.perSide ? '/lado' : ''}`
}

export function fmtSet(ex: Exercise | undefined, s: SetLog) {
  const reps = `${s.reps}${ex?.unit === 'seconds' ? ' s' : ''}`
  if (s.weight === undefined || ex?.bodyweight) return reps
  return `${fmtNum(s.weight, 2)}${ex?.assisted ? ' kg asist.' : ' kg'} × ${reps}`
}

export function fmtSetsCompact(ex: Exercise | undefined, sets: SetLog[]) {
  if (sets.length === 0) return ''
  const weights = new Set(sets.map((s) => s.weight))
  const unit = ex?.unit === 'seconds' ? ' s' : ''
  if (weights.size === 1 && sets[0].weight !== undefined && !ex?.bodyweight) {
    return `${fmtNum(sets[0].weight, 2)} kg${ex?.assisted ? ' asist.' : ''} × ${sets.map((s) => s.reps).join(' · ')}${unit}`
  }
  return sets.map((s) => fmtSet(ex, s)).join(' · ')
}

export const fmtRest = (sec: number) => fmtClock(sec)
