import Dexie from 'dexie'
import { db, type Exercise, type PlanItem, type SetLog, type Pain, type Session } from '../db'
import { addDays, daysBetween, todayStr } from './dates'
import { fatigueGap, priorDone, priorPlanned } from './fatigue'
import { fmtNum } from './format'

export interface LastResult {
  date: string
  sessionId: number
  sets: SetLog[]
  /** Lo que se pedía ese día: cada sesión se juzga con su propio rango. */
  plan?: { sets: number; repMin: number; repMax: number }
  /** Series que ese músculo ya llevaba ese día antes de este ejercicio. */
  prior?: number
}

export function targetSetsFor(sets: number, readaptation: boolean) {
  return readaptation ? Math.min(2, sets) : sets
}

export function planOf(session: Session, exerciseId: string): LastResult['plan'] {
  const it = session.items.find((i) => i.exerciseId === exerciseId)
  return it && { sets: targetSetsFor(it.sets, session.readaptation), repMin: it.repMin, repMax: it.repMax }
}

/** Resultados anteriores del ejercicio, del más antiguo al más nuevo. Las semanas de descarga no cuentan. */
async function pastResults(ex: Exercise, exMap: Map<string, Exercise>, excludeSessionId?: number): Promise<LastResult[]> {
  const sets = await db.sets.where('[exerciseId+completedAt]').between([ex.id, Dexie.minKey], [ex.id, Dexie.maxKey]).toArray()
  const by = new Map<number, SetLog[]>()
  for (const s of sets) if (s.sessionId !== excludeSessionId) by.set(s.sessionId, [...(by.get(s.sessionId) ?? []), s])
  const sessions = await db.sessions.bulkGet([...by.keys()])
  const hist: LastResult[] = sessions
    .filter((s): s is Session => !!s && !s.deload)
    .map((s) => ({ date: s.date, sessionId: s.id!, sets: by.get(s.id!)!.sort((a, b) => a.setIndex - b.setIndex), plan: planOf(s, ex.id) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.sessionId - b.sessionId)
    .slice(-20)
  const all = await db.sets.where('sessionId').anyOf(hist.map((h) => h.sessionId)).toArray()
  return hist.map((h) => ({ ...h, prior: priorDone(ex, all.filter((s) => s.sessionId === h.sessionId), exMap) }))
}

/**
 * Con qué sesiones se compara. Si el ejercicio sale dos días con rangos distintos (15–20 el lunes, 12–15 el jueves),
 * cada día progresa con su propio peso. Lo mismo si el músculo llega más o menos cansado: el tríceps no rinde igual
 * al final de un día de push que en uno de torso. Si no hay ninguna reciente así, se usa la última.
 */
export function comparable(hist: LastResult[], item: PlanItem, prior?: number): { last?: LastResult; prev?: LastResult } {
  const range = (h: LastResult) => h.plan?.repMin === item.repMin && h.plan.repMax === item.repMax
  const tired = (h: LastResult) => fatigueGap(h.prior, prior) === 0
  for (const ok of [(h: LastResult) => range(h) && tired(h), range, tired]) {
    const use = hist.filter(ok)
    if (use.length && daysBetween(use.at(-1)!.date, hist.at(-1)!.date) <= 21) return { last: use.at(-1), prev: use.at(-2) }
  }
  return { last: hist.at(-1), prev: hist.at(-2) }
}

/** Molestia reciente que impide recomendar subir carga en este ejercicio. */
export async function blockingPain(exerciseId: string): Promise<Pain | undefined> {
  const since = addDays(todayStr(), -7)
  const recent = await db.pains.where('date').aboveOrEqual(since).toArray()
  return recent.find(
    (p) => (p.exerciseId === exerciseId && p.intensity >= 3) || p.intensity >= 5 || p.trend === 'peor',
  )
}

/** Saltos de peso que se pueden elegir, según los discos o mancuernas del gimnasio. */
export const WEIGHT_STEPS = [0.5, 1, 1.25, 2, 2.5, 4, 4.5, 5, 10]
export const defaultStep = (ex: Exercise) => ex.step ?? (ex.kind === 'compound' ? 2.5 : 1)

export type SuggestionKind = 'first' | 'up' | 'down' | 'hold' | 'pain' | 'readapt' | 'deload'
export interface Suggestion {
  kind: SuggestionKind
  text: string
  /** Titular con la cifra: «Sube a 25 kg». */
  title?: string
  /** Peso propuesto para hoy, si cambia. */
  weight?: number
  /** Peso con el que hacerlo, cambie o no. Sin él: primera vez o ejercicio sin carga. */
  use?: number
  /** Si la última vez usó pesos distintos entre series y hoy se repiten: menor y mayor. */
  range?: [number, number]
}

const kg = (n: number) => `${fmtNum(n, 2)} kg`
const round = (n: number) => Math.round(n * 100) / 100

function weightsOf(ex: Exercise, r: LastResult | undefined) {
  return ex.bodyweight ? [] : (r?.sets ?? []).map((s) => s.weight).filter((w): w is number => w !== undefined && w > 0)
}
/** El peso más exigente de la sesión (en asistidos, la menor asistencia). */
function hardest(ex: Exercise, r: LastResult | undefined) {
  const ws = weightsOf(ex, r)
  return ws.length ? (ex.assisted ? Math.min(...ws) : Math.max(...ws)) : undefined
}
/** Alrededor de un 10 % más fácil, en saltos que existan en el gimnasio. */
function easier(ex: Exercise, w: number, step: number) {
  const d = Math.max(step, Math.round((w * 0.1) / step) * step)
  return ex.assisted ? round(w + d) : w - d > 0 ? round(w - d) : w
}
/** Mínimo que se pedía ese día. Con repeticiones fijas (3×8), quedarse algo corto tras subir es lo normal. */
function minReps(r: LastResult, item: PlanItem) {
  const { repMin, repMax } = r.plan ?? item
  return repMin === repMax ? Math.ceil(repMin * 0.8) : repMin
}
/** La mitad o más de las series por debajo del mínimo. */
function short(r: LastResult, item: PlanItem) {
  const min = minReps(r, item)
  return r.sets.length > 0 && r.sets.filter((s) => s.reps < min).length >= r.sets.length / 2
}

export function suggest(opts: SuggestInput): Suggestion {
  const s = decide(opts)
  const use = s.weight ?? (s.kind === 'first' ? undefined : hardest(opts.ex, opts.last))
  return use === undefined ? s : { ...s, use }
}

interface SuggestInput {
  ex: Exercise
  item: PlanItem
  targetSets: number
  last?: LastResult
  prev?: LastResult
  pain?: Pain
  readaptation: boolean
  deload?: boolean
  step?: number
  /** Series que ese músculo llevará hoy antes de este ejercicio. */
  prior?: number
}

function decide(opts: SuggestInput): Suggestion {
  const { ex, item, targetSets, last, prev, pain, readaptation, deload } = opts
  const step = opts.step ?? defaultStep(ex)
  const top = hardest(ex, last)
  if (deload) {
    // Si el salto mínimo es más de un 20 % del peso, basta con hacer menos series.
    const w = top === undefined ? undefined : !ex.assisted && step > top * 0.2 ? top : easier(ex, top, step)
    return { kind: 'deload', weight: w, title: w === undefined ? 'Descarga' : `Descarga: ${kg(w)}`,
      text: `Hoy toca recuperar: termina cada serie con 4 o más repeticiones de margen${top !== undefined && w !== top ? ` (sueles usar ${kg(top)})` : ''}.${pain ? ` Tienes una molestia reciente (${pain.location}): si este ejercicio la reproduce, sustitúyelo.` : ''}` }
  }
  if (pain) {
    return { kind: 'pain', title: top === undefined ? 'No subas peso' : ex.assisted ? `No bajes de ${kg(top)} de asistencia` : `No pases de ${kg(top)}`,
      text: `Molestia reciente (${pain.location}, ${pain.intensity}/10). Mantén o reduce, y sustituye el ejercicio si la reproduce.` }
  }
  if (!last) {
    return { kind: 'first', text: ex.bodyweight
      ? 'Primera vez: céntrate en la técnica y termina cada serie con 3–4 repeticiones de margen.'
      : 'Primera vez: elige una carga con la que te sobren 3–4 repeticiones y prioriza la técnica.' }
  }
  if (readaptation) {
    return { kind: 'readapt', text: 'Readaptación: carga moderada, 3–4 repeticiones en reserva, sin llegar al fallo.' }
  }

  const required = last.plan?.sets ?? targetSets
  const unit = ex.unit === 'seconds' ? 'segundos' : 'repeticiones'
  const done = last.sets.slice(0, required)
  const allTop = done.length >= required && done.every((s) => s.reps >= item.repMax)
  const toFailure = done.some((s) => s.rir === 0)
  // La sesión con la que se compara fue en otras condiciones (no hay ninguna parecida reciente).
  const gap = fatigueGap(opts.prior, last.prior)
  if (allTop && !toFailure && gap <= 0 && !item.soft) {
    if (ex.bodyweight) return { kind: 'up', title: 'Rango completado', text: 'Mantén la técnica; puedes pasar a una variante algo más difícil.' }
    if (top === undefined) return { kind: 'up', title: 'Sube de peso', text: `Completaste todas las series. Añade el menor salto que tengas y vuelve a ${item.repMin} ${unit}.` }
    const ws = weightsOf(ex, { ...last, sets: done })
    if (Math.min(...ws) !== Math.max(...ws)) {
      return { kind: 'up', weight: top, title: `Todas con ${kg(top)}`, text: `Completaste el rango con pesos distintos. Haz hoy todas las series con ${kg(top)}, desde ${item.repMin} ${unit}.` }
    }
    const next = ex.assisted ? Math.max(0, round(top - step)) : round(top + step)
    return { kind: 'up', weight: next, title: ex.assisted ? `Baja la asistencia a ${kg(next)}` : `Sube a ${kg(next)}`,
      text: `Llegaste a ${item.repMax} ${unit} en todas las series con ${kg(top)}. ${item.repMin === item.repMax ? 'Si al principio te quedas algo corto, es normal.' : `Vuelve a unas ${item.repMin} y progresa desde ahí.`}` }
  }

  const before = hardest(ex, prev)
  if (gap >= 0 && prev && fatigueGap(last.prior, prev.prior) === 0 && top !== undefined && before !== undefined && short(last, item) && short(prev, item) && (ex.assisted ? top <= before : top >= before)) {
    const w = easier(ex, top, step)
    if (w !== top) return { kind: 'down', weight: w, title: ex.assisted ? `Sube la asistencia a ${kg(w)}` : `Baja a ${kg(w)}`,
      text: `Llevas dos sesiones sin llegar a ${minReps(last, item)} ${unit} con ${kg(top)}. Baja un poco, completa el rango y vuelve a subir.` }
  }

  const ws = weightsOf(ex, last)
  const same = top === undefined ? 'Mismo peso' : ws.every((w) => w === top) ? `Mismo peso: ${kg(top)}` : `Mismos pesos: ${kg(Math.min(...ws))} a ${kg(Math.max(...ws))}`
  const goal = `${ex.bodyweight ? 'Objetivo' : 'Para subir'}: ${required}×${item.repMax}.${toFailure ? ' La última vez llegaste al fallo en alguna serie: no hace falta.' : ''}`
  return {
    kind: 'hold',
    title: ex.bodyweight ? undefined : same,
    range: ws.some((w) => w !== top) ? [Math.min(...ws), Math.max(...ws)] : undefined,
    text: item.soft
      ? `Este va suave a propósito: deja 3–4 repeticiones sin hacer y no subas peso todavía.${toFailure ? ' La última vez llegaste al fallo en alguna serie: hoy no.' : ''}`
      : gap > 0
      ? `Hoy este músculo llega más cansado que la última vez. Es normal que salga algo menos: no lo cuentes como un paso atrás. ${goal}`
      : gap < 0
        ? `Hoy este músculo llega más fresco que la última vez: puede salirte algo más. ${goal}`
        : `Intenta sumar ${ex.unit === 'seconds' ? 'unos segundos' : '1 repetición'} en alguna serie. ${goal}`,
  }
}

export interface Advice {
  sug: Suggestion
  last?: LastResult
  step: number
  /** Hay otra sesión más reciente, pero con otras repeticiones u otro cansancio previo. */
  skipped: boolean
}

interface AdviseOptions {
  sessionId?: number
  readaptation: boolean
  deload: boolean
  /** Ejercicios del día, en orden: dicen cómo de cansado llegará el músculo. */
  items: PlanItem[]
  /** Para «la próxima vez» de un entreno hecho: se supone el mismo cansancio que ese día. */
  likeSession?: number
}

/** Qué hacer hoy en un ejercicio, con los datos guardados. */
export async function adviseFor(ex: Exercise, item: PlanItem, o: AdviseOptions): Promise<Advice> {
  const exMap = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
  const [hist, pain, profile, today] = await Promise.all([pastResults(ex, exMap, o.sessionId), blockingPain(ex.id), db.profile.get('me'),
    o.sessionId ? db.sets.where('sessionId').equals(o.sessionId).toArray() : []])
  const prior = o.likeSession ? hist.find((h) => h.sessionId === o.likeSession)?.prior : priorPlanned(ex, o.items, exMap, today)
  const step = profile?.weightSteps?.[ex.id] ?? defaultStep(ex)
  const { last, prev } = comparable(hist, item, prior)
  return { step, last, skipped: !!last && last !== hist.at(-1), sug: suggest({ ex, item, targetSets: targetSetsFor(item.sets, o.readaptation), last, prev, pain, readaptation: o.readaptation, deload: o.deload, step, prior }) }
}
