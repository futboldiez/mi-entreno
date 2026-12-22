// Avisos de fin de descanso de Mi Entreno. La app pide «avísame dentro de N segundos» y este Worker manda
// la notificación aunque la app esté cerrada. Solo guarda la dirección de aviso del móvil mientras hay un
// aviso pendiente: nada de entrenos, nombres ni datos de salud. Al avisar o cancelar, se borra.
import { DurableObject } from 'cloudflare:workers'
import { aBytes, enviarAviso, type Suscripcion } from './push'

interface Env { AVISOS: DurableObjectNamespace<Aviso>; VAPID_JWK: string; ORIGEN: string; APP: string }

/** Servicios de avisos de los navegadores: el Worker no llama a ninguna otra dirección. */
const SERVICIOS = /^https:\/\/([\w-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)\//
const MAX_SEG = 3600

/** Uno por dispositivo, con un único aviso pendiente: el nuevo sustituye al anterior. */
export class Aviso extends DurableObject<Env> {
  async programar(s: Suscripcion, seg: number) {
    await this.ctx.storage.put('s', s)
    await this.ctx.storage.setAlarm(Date.now() + seg * 1000)
  }
  async cancelar() {
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }
  async alarm() {
    const s = await this.ctx.storage.get<Suscripcion>('s')
    if (!s) return
    // Se borra antes de enviar: mejor perder un aviso que repetirlo.
    await this.ctx.storage.deleteAll()
    const estado = await enviarAviso(s, { tipo: 'descanso' }, JSON.parse(this.env.VAPID_JWK), this.env.APP)
    if (estado >= 400) console.error(`El servicio de avisos ha respondido ${estado}`)
  }
}

function leer(x: unknown): Suscripcion | null {
  const s = x as Partial<Suscripcion> | null
  if (typeof s?.endpoint !== 'string' || s.endpoint.length > 1000 || !SERVICIOS.test(s.endpoint)) return null
  if (typeof s.p256dh !== 'string' || typeof s.auth !== 'string') return null
  try {
    if (aBytes(s.p256dh).length !== 65 || aBytes(s.auth).length !== 16) return null
  } catch { return null }
  return { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }
}

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.ORIGEN, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' }
    const res = (estado: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status: estado, headers: cors })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const ruta = new URL(req.url).pathname
    if (req.method !== 'POST' || (ruta !== '/programar' && ruta !== '/cancelar')) return res(404, 'No existe')
    const texto = await req.text()
    if (texto.length > 3000) return res(413, 'Demasiado grande')
    let cuerpo: { s?: unknown; seg?: unknown }
    try { cuerpo = JSON.parse(texto) } catch { return res(400, 'No es JSON') }
    const s = leer(cuerpo?.s)
    if (!s) return res(400, 'Suscripción no válida')
    const aviso = env.AVISOS.get(env.AVISOS.idFromName(s.endpoint))
    if (ruta === '/cancelar') { await aviso.cancelar(); return res(200) }
    const seg = cuerpo.seg
    if (typeof seg !== 'number' || !(seg >= 1 && seg <= MAX_SEG)) return res(400, 'Tiempo no válido')
    await aviso.programar(s, seg)
    return res(200)
  },
} satisfies ExportedHandler<Env>
