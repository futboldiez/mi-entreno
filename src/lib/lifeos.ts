// Conexión opcional con LifeOS: manda un resumen por día de los últimos 60 días (entrenos con sus ejercicios,
// cardio, peso y hábitos de comida) y el nivel por músculo, para sus gráficas. Sin fotos, molestias, medidas ni notas. Se activa pegando el código de conexión que da
// LifeOS (Más › Mi Entreno). El código se guarda en este dispositivo, fuera de las copias de seguridad.
import { db, type Exercise, type SetLog } from '../db'
import { rollingAverage } from './data'
import { addDays, nowIso, todayStr } from './dates'
import { muscleLevels } from './standards'
import { groupsOf, topE1rm, topValue, weeklyVolume } from './stats'

const K = { codigo: 'lifeos.codigo', ultimo: 'lifeos.ultimoEnvio', huella: 'lifeos.huella', error: 'lifeos.error', dias: 'lifeos.dias' }
export const DIAS_LIFEOS = 60

interface Conexion { url: string; token: string }

/** «https://…workers.dev|token» → dirección y token. */
export function leerCodigo(texto: string): Conexion | null {
  const [url, token] = texto.trim().split('|')
  if (!url || !token || !/^https?:\/\/[^\s/]+$/.test(url.replace(/\/$/, '')) || !/^[\w-]{20,}$/.test(token)) return null
  return { url: url.replace(/\/$/, ''), token }
}

export function conexionLifeOS(): Conexion | null {
  const c = localStorage.getItem(K.codigo)
  return c ? leerCodigo(c) : null
}

export function estadoLifeOS() {
  const dias = localStorage.getItem(K.dias)
  return { conectado: !!conexionLifeOS(), ultimo: localStorage.getItem(K.ultimo), error: localStorage.getItem(K.error), dias: dias === null ? null : Number(dias) }
}

export function desconectarLifeOS() {
  for (const k of Object.values(K)) localStorage.removeItem(k)
}

/** Lo hecho en un ejercicio en un entreno: lo justo para dibujar su progreso y las series por músculo. */
interface EjercicioLifeOS {
  id: string
  nombre: string
  /** Grupos musculares principales (claves de MUSCLE_GROUPS). */
  grupos: string[]
  series: number
  /** Total del entreno (segundos en los ejercicios por tiempo). */
  reps: number
  /** Peso máximo, asistencia mínima o mejor serie si va sin carga. */
  mejor: number | null
  unidad: 'kg' | 'reps' | 's'
  /** 1RM estimado (Epley). */
  rm: number | null
  /** El peso es ayuda: menos es mejor. */
  asistido?: true
}

const redondeo = (n: number | undefined) => (n === undefined ? null : Math.round(n * 100) / 100)

function ejerciciosDe(sets: SetLog[], exMap: Map<string, Exercise>): EjercicioLifeOS[] {
  const por = new Map<string, SetLog[]>()
  for (const s of [...sets].sort((a, b) => a.completedAt.localeCompare(b.completedAt))) por.set(s.exerciseId, [...(por.get(s.exerciseId) ?? []), s])
  return [...por].map(([id, ss]) => {
    const ex = exMap.get(id)
    const conPeso = !!ex && !ex.bodyweight && ss.some((s) => s.weight !== undefined)
    return {
      id, nombre: ex?.name ?? 'Ejercicio', grupos: groupsOf(ex), series: ss.length, reps: ss.reduce((t, s) => t + s.reps, 0),
      mejor: redondeo(topValue(ex, ss)), unidad: conPeso ? 'kg' : ex?.unit === 'seconds' ? 's' : 'reps', rm: redondeo(topE1rm(ex, ss)),
      ...(ex?.assisted && conPeso ? { asistido: true as const } : {}),
    }
  })
}

/** Nivel de fuerza por músculo y series previstas de la rutina. El sexo elegido para la tabla no se manda, solo si falta. */
export async function musculosParaLifeOS(hoy = todayStr()) {
  const [perfil, sesiones, pesos, evaluaciones, rutinas, ejercicios] = await Promise.all([
    db.profile.get('me'),
    db.sessions.where('date').aboveOrEqual(addDays(hoy, -90)).filter((s) => s.status === 'done').toArray(),
    db.weights.toArray(), db.evaluations.toArray(), db.routines.toArray(), db.exercises.toArray(),
  ])
  const sets = await db.sets.where('sessionId').anyOf(sesiones.map((s) => s.id!)).toArray()
  const exMap = new Map(ejercicios.map((e) => [e.id, e]))
  const serie = [
    ...pesos.map((w) => ({ date: w.date, value: w.kg })),
    ...evaluaciones.flatMap((e) => (e.weight !== undefined ? [{ date: e.date, value: e.weight }] : [])),
  ].filter((p) => p.value > 0).sort((a, b) => a.date.localeCompare(b.date))
  const peso = rollingAverage(serie).at(-1)?.value
  const niveles = perfil?.sex && peso ? [...muscleLevels(sesiones, sets, exMap, peso, perfil.sex, hoy).values()] : []
  return {
    /** Lo que falta para poder calcular el nivel. */
    falta: !perfil?.sex ? ('tabla' as const) : !peso ? ('peso' as const) : null,
    niveles: niveles.map((n) => ({ grupo: n.key, pct: Math.round(n.pct), nivel: n.level, ejercicio: exMap.get(n.exerciseId)?.name ?? 'Ejercicio', rm: redondeo(n.e1rm)!, fecha: n.date })),
    previstas: weeklyVolume(sesiones, sets, rutinas, exMap, hoy, perfil?.readaptationUntil, 1)[0].planned,
  }
}

/** Los días con algo que contar, desde `desde`. */
export async function diasParaLifeOS(desde: string) {
  const [sesiones, actividades, pesos, evaluaciones, habitos, ejercicios] = await Promise.all([
    db.sessions.where('date').aboveOrEqual(desde).filter((s) => s.status === 'done').toArray(),
    db.activities.where('date').aboveOrEqual(desde).toArray(),
    db.weights.where('date').aboveOrEqual(desde).toArray(),
    db.evaluations.where('date').aboveOrEqual(desde).toArray(),
    db.habits.where('date').aboveOrEqual(desde).toArray(),
    db.exercises.toArray(),
  ])
  const exMap = new Map(ejercicios.map((e) => [e.id, e]))
  type Dia = {
    fecha: string
    entrenos: { nombre: string; minutos: number | null; series: number; ejercicios: EjercicioLifeOS[] }[]
    cardio: { tipo: string; minutos: number; km: number | null }[]
    pesoKg: number | null
    comida: Record<string, number | boolean> | null
  }
  const dias = new Map<string, Dia>()
  const dia = (fecha: string) => {
    if (!dias.has(fecha)) dias.set(fecha, { fecha, entrenos: [], cardio: [], pesoKg: null, comida: null })
    return dias.get(fecha)!
  }
  for (const s of sesiones.sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const sets = await db.sets.where('sessionId').equals(s.id!).toArray()
    const min = s.endedAt ? Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60_000) : null
    dia(s.date).entrenos.push({ nombre: s.dayName || 'Entreno', minutos: min !== null && min >= 0 && min <= 600 ? min : null, series: Math.min(sets.length, 200), ejercicios: ejerciciosDe(sets, exMap) })
  }
  for (const a of actividades) if (a.durationMin > 0) dia(a.date).cardio.push({ tipo: a.type, minutos: Math.round(a.durationMin), km: a.distanceKm ? redondeo(a.distanceKm) : null })
  // El peso sale de las pesadas y, si ese día no hay pesada, de la evaluación (Progreso).
  for (const e of evaluaciones) if (e.weight && e.weight > 0) dia(e.date).pesoKg = e.weight
  for (const w of pesos.sort((a, b) => (a.id ?? 0) - (b.id ?? 0))) if (w.kg > 0) dia(w.date).pesoKg = w.kg
  for (const h of habitos) {
    const c: Record<string, number | boolean> = {}
    if (h.fruit !== undefined) c.fruta = h.fruit
    if (h.veg !== undefined) c.verdura = h.veg
    if (h.water !== undefined) c.agua = h.water
    if (h.soda !== undefined) c.refrescos = h.soda
    if (h.fastFood !== undefined) c.comidaRapida = h.fastFood
    if (h.protein !== undefined && h.protein >= 0) c.proteinaG = h.protein
    if (Object.keys(c).length) dia(h.date).comida = c
  }
  return [...dias.values()].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

let enCurso: Promise<string | null> | null = null

/**
 * Manda el resumen si hay conexión y algo cambió desde el último envío (o si `forzar`).
 * Devuelve null si fue bien (o no hacía falta) y el mensaje de error si no.
 */
export function enviarALifeOS(forzar = false): Promise<string | null> {
  enCurso ??= enviar(forzar).finally(() => { enCurso = null })
  return enCurso
}

async function enviar(forzar: boolean): Promise<string | null> {
  const con = conexionLifeOS()
  if (!con) return null
  const desde = addDays(todayStr(), -DIAS_LIFEOS)
  const cuerpo = { desde, dias: await diasParaLifeOS(desde), musculos: await musculosParaLifeOS() }
  const huella = JSON.stringify([cuerpo.dias, cuerpo.musculos])
  if (!forzar && huella === localStorage.getItem(K.huella)) return null
  const texto = JSON.stringify(cuerpo)
  try {
    const r = await fetch(`${con.url}/api/mi-entreno`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${con.token}`, 'Content-Type': 'application/json' },
      body: texto,
      // Para que acabe aunque salgas de la app. El navegador solo lo admite hasta 64 KB; si pesa más y se corta, se manda al volver a abrirla.
      keepalive: new Blob([texto]).size < 60_000,
    })
    if (!r.ok) {
      const e = r.status === 401 ? 'LifeOS no acepta el código: crea otro en LifeOS › Más › Mi Entreno.' : ((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? `LifeOS ha respondido ${r.status}`
      localStorage.setItem(K.error, e)
      return e
    }
    localStorage.setItem(K.huella, huella)
    localStorage.setItem(K.ultimo, nowIso())
    localStorage.setItem(K.dias, String(cuerpo.dias.length))
    localStorage.removeItem(K.error)
    return null
  } catch {
    return 'Sin conexión: se mandará la próxima vez que abras la app.'
  }
}

/** Guarda el código y hace el primer envío. */
export async function conectarLifeOS(texto: string) {
  if (!leerCodigo(texto)) return 'Ese código no es de LifeOS. Cópialo entero desde LifeOS › Más › Mi Entreno.'
  localStorage.setItem(K.codigo, texto.trim())
  localStorage.removeItem(K.huella)
  const e = await enviarALifeOS(true)
  if (e && !e.startsWith('Sin conexión')) desconectarLifeOS()
  return e
}
