import Dexie, { type EntityTable } from 'dexie'

export type Kind = 'compound' | 'isolation' | 'stability'
export type Unit = 'reps' | 'seconds'

export interface Exercise {
  id: string
  name: string
  primary: string[]
  secondary: string[]
  kind: Kind
  restSec: number
  unit: Unit
  perSide?: boolean
  /** Sin carga externa (bird dog, dead bug…): no se pide peso. */
  bodyweight?: boolean
  /** El peso registrado es asistencia: menos es mejor. */
  assisted?: boolean
  cues: string[]
  mistakes: string[]
  warnings: string[]
  alternatives: string[]
  custom?: boolean
}

export interface PlanItem {
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
}

export interface RoutineDay {
  key: string
  weekday: number // 1 = lunes … 7 = domingo
  name: string
  items: PlanItem[]
}

export interface Routine {
  id?: number
  version: number
  createdAt: string
  active: 0 | 1
  name: string
  note: string
  days: RoutineDay[]
}

export interface SessionItem extends PlanItem {
  /** Ejercicio de la rutina si se ha sustituido por otro. */
  originalId?: string
}

export interface Session {
  id?: number
  date: string // YYYY-MM-DD
  routineId?: number
  dayKey?: string
  dayName: string
  startedAt: string
  endedAt?: string
  status: 'active' | 'done'
  readaptation: boolean
  items: SessionItem[]
  energy?: number // 1–5
  difficulty?: number // 1–10
  notes?: string
}

export interface SetLog {
  id?: number
  sessionId: number
  exerciseId: string
  setIndex: number
  weight?: number
  reps: number
  rir?: number
  restSec?: number
  completedAt: string
}

export const MEASURES = [
  'weight', 'waist', 'abdomen', 'chest', 'shoulders', 'bicepsR', 'bicepsL',
  'hip', 'thighR', 'thighL', 'calfR', 'calfL',
] as const
export type MeasureKey = (typeof MEASURES)[number]

export type Evaluation = {
  id?: number
  date: string
  notes?: string
} & Partial<Record<MeasureKey, number>>

export interface WeighIn {
  id?: number
  date: string
  kg: number
}

export type PainMoment = 'durante' | 'despues' | 'dia-siguiente' | 'reposo' | 'otro'
export type PainTrend = 'nuevo' | 'mejor' | 'igual' | 'peor'

export interface Pain {
  id?: number
  date: string
  location: string
  intensity: number // 0–10
  exerciseId?: string
  sessionId?: number
  moment: PainMoment
  duration?: string
  trend: PainTrend
  notes?: string
}

export interface Profile {
  id: 'me'
  name?: string
  heightCm?: number
  birthYear?: number
  allergies: string[]
  readaptationUntil: string
  firstEvaluation: string
  lastBackupAt?: string
  createdAt: string
}

export class AppDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  routines!: EntityTable<Routine, 'id'>
  sessions!: EntityTable<Session, 'id'>
  sets!: EntityTable<SetLog, 'id'>
  evaluations!: EntityTable<Evaluation, 'id'>
  weights!: EntityTable<WeighIn, 'id'>
  pains!: EntityTable<Pain, 'id'>
  profile!: EntityTable<Profile, 'id'>

  constructor() {
    super('mi-entreno')
    this.version(1).stores({
      exercises: 'id, name',
      routines: '++id, active, version',
      sessions: '++id, date, status',
      sets: '++id, sessionId, exerciseId, [exerciseId+completedAt]',
      evaluations: '++id, date',
      weights: '++id, date',
      pains: '++id, date, location, exerciseId, sessionId',
      profile: 'id',
    })
  }
}

export const db = new AppDB()

export const TABLES = ['exercises', 'routines', 'sessions', 'sets', 'evaluations', 'weights', 'pains', 'profile'] as const
