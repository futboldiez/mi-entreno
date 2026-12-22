// Notificación de fin de descanso con la app cerrada (opcional). iOS no deja que una app web se despierte sola,
// así que un servidor propio (server/) manda el aviso a la hora. Solo recibe la dirección de aviso de este
// dispositivo y los segundos que faltan: nada de entrenos ni datos de salud.
import { VAPID_PUBLICA } from './vapid'

const SERVIDOR = 'https://mi-entreno-avisos.metro-bcn-api.workers.dev'
const K = 'avisos.descanso'

export type EstadoAvisos = 'no-disponible' | 'denegado' | 'activados' | 'apagados'

export function estadoAvisos(): EstadoAvisos {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'no-disponible'
  if (Notification.permission === 'denied') return 'denegado'
  return localStorage.getItem(K) === '1' && Notification.permission === 'granted' ? 'activados' : 'apagados'
}

const bytes = (b64url: string) => Uint8Array.from(atob(b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4)), (c) => c.charCodeAt(0))

async function suscripcion() {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, no) => setTimeout(() => no(new Error('La app aún no está lista. Ciérrala, ábrela otra vez y repite.')), 8000)),
  ])
  const s = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(VAPID_PUBLICA) }))
  const { endpoint, keys } = s.toJSON()
  return { endpoint, p256dh: keys?.p256dh, auth: keys?.auth }
}

async function pedir(ruta: 'programar' | 'cancelar', seg?: () => number) {
  const s = await suscripcion()
  const r = await fetch(`${SERVIDOR}/${ruta}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ s, seg: seg?.() }),
  })
  if (!r.ok) throw new Error(`El servidor de avisos ha respondido ${r.status}`)
}

// En orden y solo la última petición: si pulsas +30 y luego Saltar, gana Saltar.
let cola: Promise<unknown> = Promise.resolve()
let turno = 0
function encolar(f: () => Promise<void>) {
  const mio = ++turno
  const p = cola.then(() => (mio === turno ? f() : undefined))
  cola = p.catch(() => {})
  return p
}

/** Avisa a la hora indicada. Sin conexión o sin activar, no hace nada: el temporizador sigue igual. */
export function programarAviso(endAt: number) {
  if (estadoAvisos() !== 'activados') return
  void encolar(async () => {
    const seg = () => (endAt - Date.now()) / 1000
    if (seg() < 1) return
    await pedir('programar', seg)
  }).catch(() => {})
}

export function cancelarAviso() {
  if (estadoAvisos() !== 'activados') return
  void encolar(() => pedir('cancelar')).catch(() => {})
}

/** Hay que llamarla en un toque: iOS solo pide permiso así. */
export async function activarAvisos() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('No has dado permiso para las notificaciones.')
  await suscripcion()
  localStorage.setItem(K, '1')
}

export const probarAviso = () => encolar(() => pedir('programar', () => 10))

export async function desactivarAvisos() {
  await encolar(() => pedir('cancelar')).catch(() => {})
  localStorage.removeItem(K)
  const reg = await navigator.serviceWorker.getRegistration()
  await (await reg?.pushManager.getSubscription())?.unsubscribe()
}

/** Quita de la pantalla el aviso cuando ya has vuelto a la app. */
export async function limpiarAvisos() {
  const reg = await navigator.serviceWorker?.getRegistration()
  for (const n of (await reg?.getNotifications?.({ tag: 'descanso' })) ?? []) n.close()
}
