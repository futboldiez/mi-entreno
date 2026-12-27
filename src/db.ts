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
  /** Salto de peso de serie (kg), si no es el habitual: las placas de muchas máquinas van en libras. */
  step?: number
  cues: string[]
  mistakes: string[]
  warnings: string[]
  alternatives: string[]
  custom?: boolean
}

export interface PlanItem {
  exerciseId: string
  sets: number
  /** Series opcionales: «2–3 series» se guarda como sets 2 y setsMax 3. */
  setsMax?: number
  repMin: number
  repMax: number
  /** Indicación breve que se ve en el entreno (p. ej. dropset). */
  note?: string
  /** Se hace suave a propósito: no se propone subir el peso. */
  soft?: boolean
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
  /** Rutina que llega con una actualización de la app: evita añadirla dos veces. */
  seedKey?: string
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
  /** Entreno de una semana de descarga: no cuenta para la progresión. */
  deload?: boolean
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
  /** Solo para elegir la tabla de referencia de fuerza. */
  sex?: 'hombre' | 'mujer'
  allergies: string[]
  readaptationUntil: string
  firstEvaluation: string
  lastBackupAt?: string
  createdAt: string
  // Fase 2
  cardioStage?: number
  showProtein?: boolean
  favoriteRecipes?: string[]
  shoppingPeople?: number
  // Fase 4
  /** Permite preparar textos para una IA externa (desactivado por defecto). */
  aiExport?: boolean
  dismissedProposals?: string[]
  /** Correcciones de datos ya aplicadas, para no repetirlas. */
  fixes?: string[]
  /** Días cambiados solo esta semana. */
  weekMoves?: WeekMoves
  /** Lunes de las semanas de descarga. */
  deloads?: string[]
  /** No volver a proponer la descarga hasta esta fecha. */
  deloadSnooze?: string
  /** Salto de peso de cada ejercicio (kg), si no vale el de serie. */
  weightSteps?: Record<string, number>
  /** Precios corregidos a mano: euros por envase, por nombre de producto. */
  prices?: Record<string, number>
}

/** Entrenos movidos de día en una semana concreta: clave del día de rutina → día de la semana. */
export interface WeekMoves { weekStart: string; days: Record<string, number> }

export type ActivityType = 'caminata' | 'carrera' | 'bici' | 'futbol' | 'otro'
export interface Activity {
  id?: number
  date: string
  type: ActivityType
  durationMin: number
  distanceKm?: number
  avgHr?: number
  rpe?: number // esfuerzo percibido 1–10
  feel?: string
  notes?: string
  /** Fase del plan de cardio en la que se hizo (si era del plan). */
  stage?: number
}

export type Meal = 'desayuno' | 'comida' | 'merienda' | 'cena'
export const MEALS: Meal[] = ['desayuno', 'comida', 'merienda', 'cena']

export type Aisle = 'Carne y pescado' | 'Frutas y verduras' | 'Lácteos y huevos' | 'Despensa' | 'Panadería' | 'Congelados'
export interface Ingredient {
  name: string
  qty?: number
  unit?: string
  aisle: Aisle
  /** Producto preparado: revisar etiqueta (alérgenos ocultos / trazas). */
  check?: boolean
  optional?: boolean
}

export interface Recipe {
  id: string
  name: string
  meals: Meal[]
  timeMin: number
  difficulty: 1 | 2 | 3
  proteinG?: number
  plate?: string
  ingredients: Ingredient[]
  steps: string[]
  tip?: string
  custom?: boolean
}

/** recipeId, 'casa' (lo que haya en casa) o 'libre' (comida libre / fuera). */
export type Slot = string | null
export interface MealPlan {
  weekStart: string
  days: Record<string, Partial<Record<Meal, Slot>>>
}

export interface ShoppingItem { name: string; qty: string; aisle: Aisle | 'Otros'; checked: boolean; manual?: boolean; check?: boolean; /** Cantidad sin redondear, para calcular el precio. */ amount?: number; unit?: string }
export interface ShoppingList { weekStart: string; items: ShoppingItem[]; people: number }

export interface HabitDay {
  date: string
  fruit?: number
  veg?: boolean
  water?: boolean
  soda?: number
  fastFood?: boolean
  protein?: number
}

export type PhotoKind =
  | 'front' | 'back' | 'left' | 'right' | 'dbl-front' | 'dbl-back'
  | 'face-front' | 'face-45' | 'face-profile'

export interface Photo {
  id?: number
  date: string
  kind: PhotoKind
  blob: Blob
  thumb: Blob
  w: number
  h: number
  createdAt: string
}

export type SupplementKind = 'creatina' | 'proteina' | 'otro'
export interface SupplementPeriod { start: string; end?: string; reason?: string }

export interface Supplement {
  id?: number
  name: string
  kind: SupplementKind
  /** Marca / producto concreto. */
  product?: string
  dose: number
  unit: string
  /** 'daily': todos los días (también los de descanso). 'asNeeded': según necesidades del día. */
  schedule: 'daily' | 'asNeeded'
  /** Proteína por ración (g), si aplica. */
  proteinPerServing?: number
  /** Composición nutricional / ingredientes, tal como vienen en la etiqueta. */
  composition?: string
  /** Ingredientes revisados frente a las alergias del perfil. */
  allergensChecked?: boolean
  periods: SupplementPeriod[]
  /** Hora del recordatorio dentro de la app (HH:MM), opcional. */
  reminder?: string
  notes?: string
  createdAt: string
}

export interface SupplementLog {
  id?: number
  supplementId: number
  date: string
  /** Número de raciones/tomas ese día. */
  servings: number
  time?: string
}

export interface SupplementEffect {
  id?: number
  supplementId: number
  date: string
  description: string
  intensity: 'leve' | 'moderado' | 'fuerte'
  resolved?: boolean
}

export interface CheckIn {
  id?: number
  weekStart: string
  sleep?: number // 1–5
  energy?: number
  recovery?: number
  notes?: string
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
  activities!: EntityTable<Activity, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  mealPlans!: EntityTable<MealPlan, 'weekStart'>
  shopping!: EntityTable<ShoppingList, 'weekStart'>
  habits!: EntityTable<HabitDay, 'date'>
  checkins!: EntityTable<CheckIn, 'id'>
  photos!: EntityTable<Photo, 'id'>
  supplements!: EntityTable<Supplement, 'id'>
  supplementLogs!: EntityTable<SupplementLog, 'id'>
  supplementEffects!: EntityTable<SupplementEffect, 'id'>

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
    this.version(2).stores({
      activities: '++id, date, type',
      recipes: 'id, name',
      mealPlans: 'weekStart',
      shopping: 'weekStart',
      habits: 'date',
      checkins: '++id, weekStart',
    })
    this.version(3).stores({
      photos: '++id, date, kind',
    })
    this.version(4).stores({
      supplements: '++id, kind',
      supplementLogs: '++id, supplementId, date, [supplementId+date]',
      supplementEffects: '++id, supplementId, date',
    })
  }
}

export const db = new AppDB()

export const TABLES = [
  'exercises', 'routines', 'sessions', 'sets', 'evaluations', 'weights', 'pains', 'profile',
  'activities', 'recipes', 'mealPlans', 'shopping', 'habits', 'checkins', 'photos',
  'supplements', 'supplementLogs', 'supplementEffects',
] as const
