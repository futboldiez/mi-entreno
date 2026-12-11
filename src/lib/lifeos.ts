// Conexión opcional con LifeOS: manda un resumen por día de los últimos 60 días (entrenos, cardio, peso y
// hábitos de comida). Sin fotos, molestias, medidas ni notas. Se activa pegando el código de conexión que da
// LifeOS (Más › Mi Entreno). El código se guarda en este dispositivo, fuera de las copias de seguridad.
import { db } from '../db'
import { addDays, nowIso, todayStr } from './dates'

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

/** Los días con algo que contar, desde `desde`. */
export async function diasParaLifeOS(desde: string) {
  const [sesiones, actividades, pesos, evaluaciones, habitos] = await Promise.all([
    db.sessions.where('date').aboveOrEqual(desde).filter((s) => s.status === 'done').toArray(),
    db.activities.where('date').aboveOrEqual(desde).toArray(),
    db.weights.where('date').aboveOrEqual(desde).toArray(),
    db.evaluations.where('date').aboveOrEqual(desde).toArray(),
    db.habits.where('date').aboveOrEqual(desde).toArray(),
  ])
  type Dia = {
    fecha: string
    entrenos: { nombre: string; minutos: number | null; series: number }[]
    cardio: { tipo: string; minutos: number }[]
    pesoKg: number | null
    comida: Record<string, number | boolean> | null
  }
  const dias = new Map<string, Dia>()
  const dia = (fecha: string) => {
    if (!dias.has(fecha)) dias.set(fecha, { fecha, entrenos: [], cardio: [], pesoKg: null, comida: null })
    return dias.get(fecha)!
  }
  for (const s of sesiones.sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const series = await db.sets.where('sessionId').equals(s.id!).count()
    const min = s.endedAt ? Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60_000) : null
    dia(s.date).entrenos.push({ nombre: s.dayName || 'Entreno', minutos: min !== null && min >= 0 && min <= 600 ? min : null, series: Math.min(series, 200) })
  }
  for (const a of actividades) if (a.durationMin > 0) dia(a.date).cardio.push({ tipo: a.type, minutos: Math.round(a.durationMin) })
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
  const cuerpo = { desde, dias: await diasParaLifeOS(desde) }
  const huella = JSON.stringify(cuerpo.dias)
  if (!forzar && huella === localStorage.getItem(K.huella)) return null
  try {
    const r = await fetch(`${con.url}/api/mi-entreno`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${con.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      keepalive: true,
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
