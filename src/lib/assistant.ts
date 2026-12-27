import type { Exercise, MealPlan, PlanItem, Profile, Recipe, RoutineDay, SetLog } from '../db'
import { addDays, daysBetween, fmtDate, startOfWeek, weekdayName, weekdayOf } from './dates'
import { fmtNum } from './format'
import { allowedRecipes } from './food'
import { professionalAdvice } from './pain'
import { stageReadiness, stageInfo } from './cardio'
import { estimateMinutes, LONG_MIN, isReadaptation } from './data'
import { comparable, planOf, suggest, targetSetsFor, type LastResult, type Suggestion } from './progression'
import { deloadItems, deloadStatus, isDeloadWeek } from './deload'
import { fatigueGap, priorDone, priorPlanned } from './fatigue'
import { topValue } from './stats'
import type { ReportData } from './report'
import type { LearnKey } from './learn'
import { creatineStarts } from './supplements'
import { daysInWeek, plannedBetween } from './routine'

/**
 * Asistente local: reglas transparentes sobre los datos registrados.
 * No usa ningún servicio externo y funciona sin conexión.
 */

export interface AssistantData extends ReportData {
  profile: Profile
  recipes: Recipe[]
  mealPlans: MealPlan[]
}

export type Area = 'semana' | 'fuerza' | 'recuperacion' | 'constancia' | 'cardio' | 'comida' | 'rutina'
export const AREA_LABEL: Record<Area, string> = {
  semana: 'Semana', fuerza: 'Fuerza', recuperacion: 'Recuperación', constancia: 'Constancia', cardio: 'Cardio', comida: 'Comida', rutina: 'Rutina',
}

export interface Proposal { id: string; summary: string; note: string; days: RoutineDay[] }

export interface Insight {
  id: string
  area: Area
  tone: 'good' | 'neutral' | 'warn'
  title: string
  /** Hechos: datos registrados. */
  facts: string[]
  /** Interpretación posible (puede fallar). */
  estimate?: string
  suggestion?: string
  why?: string
  learn?: LearnKey
  proposal?: Proposal
}

type Hist = LastResult
type StrengthData = Pick<ReportData, 'sessions' | 'sets' | 'exMap'>

/** Sin las semanas de descarga: bajar a propósito no es perder fuerza. */
function historyByExercise(d: StrengthData) {
  const done = new Map(d.sessions.filter((s) => s.status === 'done' && !s.deload).map((s) => [s.id!, s]))
  const map = new Map<string, Map<number, SetLog[]>>()
  const bySession = new Map<number, SetLog[]>()
  for (const st of d.sets) {
    if (!done.has(st.sessionId)) continue
    bySession.set(st.sessionId, [...(bySession.get(st.sessionId) ?? []), st])
    const m = map.get(st.exerciseId) ?? new Map<number, SetLog[]>()
    m.set(st.sessionId, [...(m.get(st.sessionId) ?? []), st])
    map.set(st.exerciseId, m)
  }
  const out = new Map<string, Hist[]>()
  for (const [ex, m] of map) {
    out.set(ex, [...m].map(([sid, sets]) => ({ sessionId: sid, date: done.get(sid)!.date, plan: planOf(done.get(sid)!, ex), prior: priorDone(d.exMap.get(ex), bySession.get(sid)!, d.exMap), sets: sets.sort((a, b) => a.setIndex - b.setIndex) }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.sessionId - b.sessionId))
  }
  return out
}

const sumReps = (sets: SetLog[]) => sets.reduce((a, s) => a + s.reps, 0)
const unitOf = (ex: Exercise | undefined, h: Hist[]) =>
  ex && !ex.bodyweight && h.some((x) => x.sets.some((s) => s.weight !== undefined)) ? 'kg' : ex?.unit === 'seconds' ? 's' : 'reps'

export type TrendKind = 'up' | 'flat' | 'down' | 'few'
export interface Trend { exerciseId: string; kind: TrendKind; recent: Hist[]; tops: number[]; reps: number[]; unit: string }

/** Compara las últimas 3–4 sesiones de cada ejercicio (en las últimas 10 semanas). */
export function trends(d: StrengthData, today: string): Trend[] {
  const out: Trend[] = []
  for (const [exId, hist] of historyByExercise(d)) {
    const ex = d.exMap.get(exId)
    // Solo sesiones como la última: 15–20 y 12–15 no se hacen con el mismo peso, ni un músculo ya cansado rinde igual.
    const { plan, prior } = hist.at(-1)!
    const recent = hist.filter((h) => h.date >= addDays(today, -70) && h.plan?.repMin === plan?.repMin && h.plan?.repMax === plan?.repMax && fatigueGap(h.prior, prior) === 0).slice(-4)
    // Mismo número de series en todas: hacer menos a propósito no es rendir menos.
    const n = Math.min(...recent.map((h) => h.sets.length))
    const unit = unitOf(ex, hist)
    const tops = recent.map((h) => topValue(ex, h.sets) ?? 0)
    const reps = recent.map((h) => sumReps(h.sets.slice(0, n)))
    let kind: TrendKind = 'few'
    if (recent.length >= 3) {
      const inv = !!ex?.assisted && unit === 'kg'
      const better = (a: number, b: number) => (inv ? a < b : a > b)
      const t0 = tops[0], t1 = tops.at(-1)!, r0 = reps[0], r1 = reps.at(-1)!
      if (better(t1, t0) || (t1 === t0 && r1 > r0)) kind = 'up'
      else if ((better(t0, t1) && r1 <= r0) || (t1 === t0 && r1 <= r0 - 3)) kind = 'down'
      else if (daysBetween(recent[0].date, recent.at(-1)!.date) >= 14) kind = 'flat'
    }
    out.push({ exerciseId: exId, kind, recent, tops, reps, unit })
  }
  return out
}

function blockingPainSync(d: ReportData, exerciseId: string, today: string) {
  const since = addDays(today, -7)
  return d.pains.find((p) => p.date >= since && ((p.exerciseId === exerciseId && p.intensity >= 3) || p.intensity >= 5 || p.trend === 'peor'))
}

export interface NextPlan { day: RoutineDay; date: string; items: { item: PlanItem; ex?: Exercise; s: Suggestion; last?: LastResult }[] }

/** Próximo día de rutina pendiente y la sugerencia de carga para cada ejercicio. */
export function nextSession(d: AssistantData, today: string): NextPlan | undefined {
  const routine = d.routines.find((r) => r.active === 1)
  if (!routine?.days.length) return undefined
  const hist = historyByExercise(d)
  for (let i = 0; i < 7; i++) {
    const date = addDays(today, i)
    const day = daysInWeek(routine.days, date, d.profile.weekMoves).find((x) => x.weekday === weekdayOf(date))
    if (!day) continue
    const doneToday = d.sessions.some((s) => s.date === date && s.dayKey === day.key && s.status === 'done')
    if (doneToday) continue
    const readapt = isReadaptation(d.profile.readaptationUntil, date)
    const deload = isDeloadWeek(d.profile, date)
    return {
      day, date,
      items: (deload ? deloadItems(day.items) : day.items).map((item) => {
        const ex = d.exMap.get(item.exerciseId)
        const prior = priorPlanned(ex, day.items, d.exMap)
        const { last, prev } = comparable(hist.get(item.exerciseId) ?? [], item, prior)
        const s = ex
          ? suggest({ ex, item, targetSets: targetSetsFor(item.sets, readapt), last, prev, prior, deload, step: d.profile.weightSteps?.[item.exerciseId], pain: blockingPainSync(d, item.exerciseId, today), readaptation: readapt })
          : { kind: 'first' as const, text: '' }
        return { item, ex, s, last }
      }),
    }
  }
  return undefined
}

export interface WeekSummary {
  weekStart: string; weekEnd: string; partial: boolean
  sessions: number; planned: number; sets: number; minutes: number; difficulty?: number
  cardio: number; cardioMin: number; pains: number; maxPain?: number
  checkin?: { sleep?: number; energy?: number; recovery?: number }
  habitDays: number; photos: number
  improved: string[]
}

export function weekSummary(d: AssistantData, weekStart: string, today: string): WeekSummary {
  const weekEnd = addDays(weekStart, 6)
  const to = weekEnd < today ? weekEnd : today
  const inW = (x: string) => x >= weekStart && x <= to
  const planned = plannedBetween(d.routines, weekStart, to, d.profile.weekMoves)
  const sessions = d.sessions.filter((s) => s.status === 'done' && inW(s.date))
  const ids = new Set(sessions.map((s) => s.id))
  const diffs = sessions.map((s) => s.difficulty).filter((x): x is number => x !== undefined)
  const acts = d.activities.filter((a) => inW(a.date))
  const pains = d.pains.filter((p) => inW(p.date))
  const ci = d.checkins.find((c) => c.weekStart === weekStart)
  // Ejercicios que mejoraron esta semana respecto a su sesión anterior con un cansancio parecido.
  const improved: string[] = []
  for (const [exId, hist] of historyByExercise(d)) {
    const idx = hist.findIndex((h) => inW(h.date))
    if (idx <= 0) continue
    const ex = d.exMap.get(exId)
    const cur = hist.filter((h) => inW(h.date)).at(-1)!, prev = hist.slice(0, idx).filter((h) => fatigueGap(cur.prior, h.prior) === 0).at(-1)
    if (!prev) continue
    const unit = unitOf(ex, hist)
    const inv = !!ex?.assisted && unit === 'kg'
    const a = topValue(ex, cur.sets) ?? 0, b = topValue(ex, prev.sets) ?? 0
    if ((inv ? a < b : a > b) || (a === b && sumReps(cur.sets) > sumReps(prev.sets))) improved.push(ex?.name ?? exId)
  }
  return {
    weekStart, weekEnd, partial: to < weekEnd,
    sessions: sessions.length, planned, sets: d.sets.filter((s) => ids.has(s.sessionId)).length,
    minutes: sessions.reduce((a, s) => a + (s.endedAt ? (new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60000 : 0), 0),
    difficulty: diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : undefined,
    cardio: acts.length, cardioMin: acts.reduce((a, x) => a + x.durationMin, 0),
    pains: pains.length, maxPain: pains.length ? Math.max(...pains.map((p) => p.intensity)) : undefined,
    checkin: ci ? { sleep: ci.sleep, energy: ci.energy, recovery: ci.recovery } : undefined,
    habitDays: d.habits.filter((h) => inW(h.date)).length,
    photos: new Set(d.photos.filter((p) => inW(p.date)).map((p) => p.date)).size,
    improved,
  }
}

export function analyze(d: AssistantData, today: string): Insight[] {
  const out: Insight[] = []
  const readapt = isReadaptation(d.profile.readaptationUntil, today)
  const routine = d.routines.find((r) => r.active === 1)
  const recentCheckins = d.checkins.filter((c) => c.weekStart >= addDays(today, -21)).sort((a, b) => a.weekStart.localeCompare(b.weekStart))
  const lowRecovery = recentCheckins.filter((c) => (c.sleep ?? 5) <= 2 || (c.recovery ?? 5) <= 2)

  // ── Constancia (últimas 4 semanas completas o en curso) ──
  const from4 = addDays(startOfWeek(today), -21)
  const planned4 = plannedBetween(d.routines, from4, today, d.profile.weekMoves)
  const done4 = d.sessions.filter((s) => s.status === 'done' && s.date >= from4 && s.date <= today).length
  const firstSession = d.sessions.filter((s) => s.status === 'done').map((s) => s.date).sort()[0]
  if (firstSession && planned4 >= 3) {
    const pct = done4 / planned4
    if (pct >= 0.85) {
      out.push({ id: 'constancia-ok', area: 'constancia', tone: 'good', title: 'Constancia alta',
        facts: [`${done4} entrenos de ${planned4} previstos en las últimas 4 semanas.`],
        estimate: 'La constancia es el factor que más pesa en el progreso a medio plazo, y la estás cumpliendo.' })
    } else if (pct < 0.6 && daysBetween(firstSession, today) >= 14) {
      out.push({ id: 'constancia-baja', area: 'constancia', tone: 'warn', title: 'Has entrenado menos de lo previsto',
        facts: [`${done4} entrenos de ${planned4} previstos en las últimas 4 semanas.`],
        estimate: 'Con esta frecuencia cuesta progresar en fuerza. No es un juicio: suele indicar que el plan no encaja con tu semana real.',
        suggestion: 'Si te pasa a menudo, es mejor una rutina que puedas cumplir (por ejemplo, 2 días algo más completos) que una de 3 que se queda a medias. Puedes ajustarla en Editar rutina.',
        why: 'Una rutina cumplida al 100 % da más estímulo que una más ambiciosa hecha a medias.' })
    }
  }

  // ── Tendencias de fuerza ──
  const tr = trends(d, today)
  const up = tr.filter((t) => t.kind === 'up')
  const enough = tr.filter((t) => t.kind !== 'few')
  if (enough.length) {
    out.push({ id: 'tendencia', area: 'fuerza', tone: up.length >= enough.length / 2 ? 'good' : 'neutral', title: 'Tendencia de rendimiento',
      facts: [
        `${enough.length} ejercicios con 3 o más sesiones recientes: ${up.length} mejoran, ${enough.filter((t) => t.kind === 'flat').length} se mantienen y ${enough.filter((t) => t.kind === 'down').length} bajan.`,
        ...up.slice(0, 4).map((t) => `${d.exMap.get(t.exerciseId)?.name}: ${fmtNum(t.tops[0])} → ${fmtNum(t.tops.at(-1))} ${t.unit} (${t.reps[0]} → ${t.reps.at(-1)} reps)`),
      ],
      estimate: readapt ? 'Estás en readaptación: lo importante ahora es la técnica y la constancia, no subir cargas.' : undefined,
      learn: 'sobrecarga' })
  }

  for (const t of tr.filter((x) => x.kind === 'flat' || x.kind === 'down')) {
    const ex = d.exMap.get(t.exerciseId)
    const name = ex?.name ?? t.exerciseId
    const facts = [
      `Últimas ${t.recent.length} sesiones (${fmtDate(t.recent[0].date, false)} – ${fmtDate(t.recent.at(-1)!.date, false)}): ${t.tops.map((v) => fmtNum(v)).join(' → ')} ${t.unit}${ex?.assisted && t.unit === 'kg' ? ' de asistencia' : ''}.`,
      `Repeticiones, con las mismas series: ${t.reps.join(' → ')}.`,
    ]
    const causes: string[] = []
    const rirs = t.recent.slice(-2).flatMap((h) => h.sets.map((s) => s.rir)).filter((x): x is number => x !== undefined)
    const rirAvg = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : undefined
    if (rirAvg !== undefined) facts.push(`RIR medio en las 2 últimas: ${fmtNum(rirAvg)}.`)
    const gaps = t.recent.slice(1).map((h, i) => daysBetween(t.recent[i].date, h.date))
    const gapAvg = gaps.reduce((a, b) => a + b, 0) / gaps.length
    const painHere = d.pains.filter((p) => p.exerciseId === t.exerciseId && p.date >= addDays(today, -30))
    if (readapt) causes.push('estás en readaptación, donde no se busca subir carga')
    if (painHere.length) causes.push(`registraste ${painHere.length} molestia(s) en este ejercicio en el último mes`)
    if (rirAvg !== undefined && rirAvg < 1) causes.push('entrenas muy cerca del fallo, lo que acumula fatiga')
    if (lowRecovery.length) causes.push('tus check-ins recientes marcan sueño o recuperación bajos')
    if (gapAvg > 9) causes.push(`lo entrenas de media cada ${Math.round(gapAvg)} días, poca frecuencia para progresar`)
    if (t.kind === 'flat' && !causes.length) causes.push('no se ve una causa clara en los datos; puede ser una fase normal (el progreso no es lineal)')

    let suggestion: string, why: string
    if (readapt) {
      suggestion = 'Ninguna acción: mantén la carga y céntrate en la técnica hasta que termine la readaptación.'
      why = 'En readaptación no subir es lo esperado.'
    } else if (painHere.length) {
      suggestion = 'No subas carga. Mantén o reduce, y si la molestia se repite usa una alternativa.'
      why = 'Con molestias recientes, la prioridad es no empeorarlas.'
    } else if (rirAvg !== undefined && rirAvg < 1) {
      suggestion = 'Deja 1–2 repeticiones en reserva en cada serie durante 2 sesiones y vuelve a intentar sumar repeticiones.'
      why = 'Ir siempre al fallo genera más fatiga que estímulo extra.'
    } else if (lowRecovery.length) {
      suggestion = 'Mantén el peso y prioriza dormir y comer suficiente esta semana antes de buscar más carga.'
      why = 'Con poca recuperación, el rendimiento baja aunque el entrenamiento sea correcto.'
    } else if (t.kind === 'down') {
      suggestion = 'Baja un 10 % la carga la próxima sesión, completa el rango con buena técnica y vuelve a subir progresivamente.'
      why = 'Bajar un poco y reconstruir suele romper una racha a la baja mejor que insistir con el mismo peso.'
    } else if (t.recent.length >= 4) {
      suggestion = `Lleva 4 sesiones sin mejorar: prueba una descarga ligera (−10 %) o cambia a una variante${ex?.alternatives.length ? ` (p. ej. ${d.exMap.get(ex.alternatives[0])?.name ?? ex.alternatives[0]})` : ''}.`
      why = 'Tras varias sesiones estancado, un cambio de estímulo o un pequeño respiro suele reactivar el progreso.'
    } else {
      suggestion = 'Mantén el peso 1–2 sesiones más intentando sumar una repetición en alguna serie.'
      why = 'Tres sesiones iguales todavía pueden ser normales; no hace falta cambiar nada aún.'
    }
    out.push({ id: `estanca-${t.exerciseId}`, area: 'fuerza', tone: t.kind === 'down' ? 'warn' : 'neutral',
      title: `${name}: ${t.kind === 'down' ? 'rendimiento a la baja' : 'sin mejora reciente'}`,
      facts, estimate: `Posibles causas: ${causes.join('; ')}.`, suggestion, why, learn: t.kind === 'down' ? 'descarga' : 'estancamiento' })
  }

  // ── Semana de descarga ──
  const dl = deloadStatus(d, tr, today)
  if (dl.state === 'due') {
    out.push({ id: 'descarga', area: 'recuperacion', tone: 'warn', title: 'Toca semana de descarga', facts: dl.reasons,
      suggestion: 'Actívala en Hoy: los mismos ejercicios con la mitad de series, un 10 % menos de peso y lejos del fallo.',
      why: 'Una semana suave deja bajar la fatiga sin perder lo ganado. Es una orientación: tú decides.', learn: 'descarga' })
  }

  // ── Recuperación ──
  const lastCheck = recentCheckins.at(-1)
  const recentDiff = d.sessions.filter((s) => s.status === 'done' && s.date >= addDays(today, -14) && s.difficulty !== undefined).map((s) => s.difficulty!)
  const diffAvg = recentDiff.length ? recentDiff.reduce((a, b) => a + b, 0) / recentDiff.length : undefined
  const advice = professionalAdvice(d.pains)
  if (advice.length) {
    out.push({ id: 'salud-prof', area: 'recuperacion', tone: 'warn', title: 'Conviene una valoración profesional',
      facts: advice.map((a) => `${a.location}: ${a.reason}.`),
      suggestion: 'Consulta con un profesional sanitario (fisioterapeuta o médico). Mientras tanto, evita los ejercicios que reproducen la molestia.',
      why: 'La app no diagnostica: solo detecta que la molestia es intensa, empeora o persiste.' })
  }
  if (lowRecovery.length || (diffAvg !== undefined && diffAvg >= 8.5)) {
    const facts: string[] = []
    for (const c of lowRecovery) facts.push(`Semana del ${fmtDate(c.weekStart, false)}: sueño ${c.sleep ?? '—'}/5, recuperación ${c.recovery ?? '—'}/5, energía ${c.energy ?? '—'}/5.`)
    if (diffAvg !== undefined) facts.push(`Dificultad media de los entrenos (2 semanas): ${fmtNum(diffAvg)}/10.`)
    out.push({ id: 'recuperacion-baja', area: 'recuperacion', tone: 'warn', title: 'Recuperación por debajo de lo habitual', facts,
      estimate: 'Es probable que la fatiga esté acumulándose.',
      suggestion: 'Esta semana no busques subir cargas. Si sigue igual la semana que viene, haz una semana de descarga (una serie menos por ejercicio).',
      why: 'Forzar con poca recuperación aumenta el riesgo de molestias y no mejora el progreso.', learn: 'recuperacion' })
  } else if (lastCheck && (lastCheck.sleep ?? 0) >= 4 && (lastCheck.recovery ?? 0) >= 4) {
    out.push({ id: 'recuperacion-ok', area: 'recuperacion', tone: 'good', title: 'Buena recuperación',
      facts: [`Último check-in: sueño ${lastCheck.sleep}/5, recuperación ${lastCheck.recovery}/5, energía ${lastCheck.energy ?? '—'}/5.`],
      estimate: 'Estás en buen momento para intentar progresar donde la app lo sugiera.' })
  } else if (!recentCheckins.length && firstSession) {
    out.push({ id: 'recuperacion-sin', area: 'recuperacion', tone: 'neutral', title: 'Sin datos de recuperación',
      facts: ['No hay check-ins en las últimas 3 semanas.'],
      suggestion: 'Haz el check-in semanal (1 minuto) para que el análisis pueda tener en cuenta sueño y energía.',
      why: 'Sin esos datos, no se puede distinguir un estancamiento por fatiga de uno por el plan.' })
  }

  // ── Cardio ──
  const stage = d.profile.cardioStage ?? 1
  const ready = stageReadiness(stage, d.activities, d.pains)
  const inStage = d.activities.filter((a) => a.stage === stage).sort((a, b) => a.date.localeCompare(b.date))
  if (ready.ready) {
    out.push({ id: `cardio-avanza-${stage}`, area: 'cardio', tone: 'good', title: `Cardio: puedes pasar a la fase ${stage + 1}`,
      facts: [`${inStage.length} sesiones en la fase ${stage}; esfuerzo de las 2 últimas: ${inStage.slice(-2).map((a) => a.rpe ?? '—').join(' y ')}/10.`, 'Sin molestias relevantes en la última semana.'],
      suggestion: `Siguiente fase: ${stageInfo(stage + 1).title}. Si la primera sesión se hace muy dura, vuelve a la fase ${stage} sin problema.`,
      why: 'La fase actual ya te resulta cómoda.', learn: 'cardio' })
  } else if (inStage.length >= 2 && inStage.slice(-2).every((a) => (a.rpe ?? 0) >= 8)) {
    out.push({ id: `cardio-duro-${stage}`, area: 'cardio', tone: 'warn', title: 'Cardio: la fase actual cuesta mucho',
      facts: [`Esfuerzo de las 2 últimas sesiones: ${inStage.slice(-2).map((a) => a.rpe).join(' y ')}/10.`],
      suggestion: stage > 1 ? `Repite la fase ${stage} a un ritmo más suave o vuelve a la ${stage - 1} una semana.` : 'Baja el ritmo hasta poder hablar en frases completas.',
      why: 'El cardio de base debería sentirse cómodo; si no, el progreso es más lento y el riesgo mayor.', learn: 'cardio' })
  }

  // ── Comida ──
  const allowed = allowedRecipes(d.recipes, d.profile.allergies)
  const used = new Set<string>()
  for (const p of d.mealPlans.filter((m) => m.weekStart >= addDays(today, -28))) for (const day of Object.values(p.days)) for (const s of Object.values(day)) if (s) used.add(s)
  const fav = new Set(d.profile.favoriteRecipes ?? [])
  const pick = [...allowed]
    .filter((r) => !used.has(r.id))
    .sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)) || a.timeMin - b.timeMin || (b.proteinG ?? 0) - (a.proteinG ?? 0))
    .slice(0, 3)
  if (pick.length) {
    out.push({ id: 'recetas', area: 'comida', tone: 'neutral', title: 'Recetas para variar',
      facts: pick.map((r) => `${r.name}: ${r.timeMin} min${fav.has(r.id) ? ', favorita' : ''}${d.profile.showProtein && r.proteinG ? `, ~${r.proteinG} g de proteína (aprox.)` : ''}.`),
      suggestion: 'Añádelas al menú desde Comida → Recetas si te apetecen.',
      why: `No las has puesto en el menú en las últimas 4 semanas${fav.size ? ' y priorizo tus favoritas' : ''}, y van primero las más rápidas para días de entreno. Todas excluyen ${d.profile.allergies.join(', ') || 'tus alergias'}; aun así, revisa etiquetas por posibles trazas.` })
  }
  const habits = d.habits.filter((h) => h.date >= addDays(today, -6))
  if (habits.length >= 4) {
    const veg = habits.filter((h) => h.veg).length
    const withVeg = allowed.filter((r) => r.ingredients.some((i) => i.aisle === 'Frutas y verduras' && !/fruta|plátano|manzana|limón/i.test(i.name))).slice(0, 2)
    if (veg <= habits.length / 2 && withVeg.length) {
      out.push({ id: 'habitos-verdura', area: 'comida', tone: 'neutral', title: 'Verdura esta semana',
        facts: [`Verdura en ${veg} de ${habits.length} días anotados.`],
        suggestion: `Si quieres sumar alguna, estas recetas ya la incluyen: ${withVeg.map((r) => r.name).join(', ')}.`,
        why: 'Es una forma fácil de añadirla sin cambiar tu forma de comer.' })
    }
  }

  // ── Suplementos: la creatina puede subir el peso por agua ──
  const cStart = creatineStarts(d.supplements).at(-1)
  if (cStart && cStart <= today && cStart >= addDays(today, -56)) {
    const ws = [...d.weights.map((w) => ({ date: w.date, v: w.kg })), ...d.evaluations.filter((e) => e.weight !== undefined).map((e) => ({ date: e.date, v: e.weight! }))]
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined)
    const before = mean(ws.filter((w) => w.date >= addDays(cStart, -14) && w.date < cStart).map((w) => w.v))
    const afterFrom = addDays(today, -13) > cStart ? addDays(today, -13) : cStart
    const after = mean(ws.filter((w) => w.date >= afterFrom && w.date <= today).map((w) => w.v))
    if (after !== undefined) {
      const facts = [`Creatina desde el ${fmtDate(cStart, false)}.`]
      if (before !== undefined) facts.push(`Peso medio en las 2 semanas anteriores: ${fmtNum(before)} kg; desde entonces (últimas 2 semanas): ${fmtNum(after)} kg.`)
      else facts.push(`Peso medio reciente: ${fmtNum(after)} kg. No hay pesajes de antes del inicio para comparar.`)
      const up = before !== undefined && after - before > 0.2
      out.push({ id: 'creatina-peso', area: 'recuperacion', tone: 'neutral', title: 'Peso y creatina', facts,
        estimate: up
          ? 'Parte de la subida probablemente sea agua dentro del músculo, algo habitual las primeras semanas con creatina. Con estos datos no se puede concluir que sea grasa.'
          : 'Si el peso sube estas semanas, ten en cuenta que puede ser agua dentro del músculo por la creatina, no grasa.',
        suggestion: 'Para valorar tu evolución, fíjate en la cintura, las fotos y la fuerza junto con la media de peso, no en la báscula sola.',
        why: 'La creatina aumenta el agua dentro del músculo. La cintura y el rendimiento ayudan a distinguir agua, músculo y grasa.' })
    }
  }
  const openEffects = d.supplementEffects.filter((e) => !e.resolved)
  if (openEffects.length) {
    const names = new Map(d.supplements.map((s) => [s.id, s.name]))
    out.push({ id: 'suplementos-efectos', area: 'recuperacion', tone: 'warn', title: 'Efectos registrados con suplementos',
      facts: openEffects.map((e) => `${fmtDate(e.date, false)} · ${names.get(e.supplementId) ?? 'Suplemento'}: ${e.description} (${e.intensity}).`),
      suggestion: 'Si es fuerte o persiste, consulta con un profesional sanitario. No cambies la dosis por tu cuenta ni añadas otros suplementos.',
      why: 'La app no puede valorar la causa de un efecto; solo te ayuda a tenerlo registrado.' })
  }

  // ── Propuestas de rutina (requieren aprobación) ──
  if (routine) {
    for (const day of routine.days) {
      const min = estimateMinutes(day.items, d.exMap, readapt)
      if (readapt || min <= LONG_MIN) continue
      // Quita series de aislamiento (de la última hacia atrás) hasta bajar de LONG_MIN, como mucho 3.
      let items = day.items.map((it) => ({ ...it }))
      const removed: string[] = []
      for (let i = items.length - 1; i >= 0 && removed.length < 3; i--) {
        const ex = d.exMap.get(items[i].exerciseId)
        if (ex?.kind !== 'isolation' || items[i].sets < 3) continue
        items = items.map((it, j) => (j === i ? { ...it, sets: it.sets - 1 } : it))
        removed.push(`${ex.name} ${items[i].sets + 1} → ${items[i].sets}`)
        if (estimateMinutes(items, d.exMap, false) <= LONG_MIN) break
      }
      if (!removed.length) continue
      const days = routine.days.map((x) => (x.key === day.key ? { ...x, items } : x))
      const after = estimateMinutes(items, d.exMap, false)
      const pid = `rutina-larga-${day.key}-v${routine.version}`
      out.push({ id: pid, area: 'rutina', tone: 'neutral', title: `${day.name}: sesión larga`,
        facts: [`Duración estimada: ${min} min (${weekdayName(day.weekday)}).`],
        estimate: 'Es una estimación a partir de series y descansos; tu duración real puede variar.',
        suggestion: `Quitar 1 serie de: ${removed.join('; ')}. Quedaría en unos ${after} min.`,
        why: 'Las sesiones muy largas suelen cumplirse peor, y las series de aislamiento son las que menos estímulo restan.',
        proposal: { id: pid, summary: `${day.name}: una serie menos en ${removed.join('; ')}`, note: `Asistente: ${day.name} duraba unos ${min} min; quito 1 serie de ${removed.map((r) => r.split(' ').slice(0, -3).join(' ')).join(', ')}.`, days } })
    }
    for (const t of tr.filter((x) => x.kind === 'flat' || x.kind === 'down')) {
      const ex = d.exMap.get(t.exerciseId)
      const painN = d.pains.filter((p) => p.exerciseId === t.exerciseId && p.date >= addDays(today, -30)).length
      const alt = ex?.alternatives.map((a) => d.exMap.get(a)).find(Boolean)
      // Solo se propone cambiar el ejercicio si hay molestias repetidas, o si lleva 4 sesiones igual sin otra causa (fallo, poca recuperación).
      const rirLow = t.recent.slice(-2).flatMap((h) => h.sets.map((x) => x.rir)).some((x) => x !== undefined && x < 1)
      const noOtherCause = t.kind === 'flat' && t.recent.length >= 4 && !rirLow && !lowRecovery.length
      if (readapt || !ex || !alt || (painN < 2 && !noOtherCause)) continue
      const inRoutine = routine.days.some((x) => x.items.some((it) => it.exerciseId === ex.id))
      if (!inRoutine) continue
      const days = routine.days.map((x) => ({ ...x, items: x.items.map((it) => (it.exerciseId === ex.id ? { ...it, exerciseId: alt.id } : it)) }))
      const reason = painN >= 2 ? `${painN} molestias registradas en el último mes` : '4 sesiones sin mejora'
      out.push({ id: `rutina-cambio-${ex.id}-v${routine.version}`, area: 'rutina', tone: 'neutral', title: `Cambiar ${ex.name}`,
        facts: [`${ex.name}: ${reason}.`],
        suggestion: `Sustituirlo por ${alt.name} en la rutina, con las mismas series y repeticiones.`,
        why: painN >= 2 ? 'Si un ejercicio reproduce molestias, una variante parecida suele permitir seguir entrenando el músculo.' : 'Un cambio de variante renueva el estímulo cuando un ejercicio se estanca.',
        proposal: { id: `rutina-cambio-${ex.id}-v${routine.version}`, summary: `${ex.name} → ${alt.name}`, note: `Asistente: ${ex.name} → ${alt.name} (${reason}).`, days } })
    }
  }
  return out
}
