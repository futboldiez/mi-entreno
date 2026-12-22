// Avisos push (Web Push) enviados desde el Worker, solo con WebCrypto (sin librerías):
// - el contenido va cifrado para el dispositivo (RFC 8291, «aes128gcm»);
// Copiado de LifeOS (server/src/push.ts); cambian la caducidad y la urgencia.
// - el servidor se identifica con su clave VAPID (RFC 8292), guardada como secreto del Worker (VAPID_JWK).

const enc = new TextEncoder()

export function aBytes(b64url: string) {
  const s = b64url.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0))
}
export function aB64url(bytes: Uint8Array | ArrayBuffer) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function unir(...partes: Uint8Array[]) {
  const r = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of partes) {
    r.set(p, i)
    i += p.length
  }
  return r
}

export async function hkdf(sal: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const clave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, clave, bytes * 8))
}

/** Cifra el contenido para una suscripción (claves p256dh y auth del navegador). Devuelve el cuerpo completo. */
export async function cifrar(contenido: Uint8Array, p256dh: string, auth: string) {
  const publicaUA = aBytes(p256dh)
  const secretoAuth = aBytes(auth)
  const efimera = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const publicaAS = new Uint8Array((await crypto.subtle.exportKey('raw', efimera.publicKey)) as ArrayBuffer)
  const claveUA = await crypto.subtle.importKey('raw', publicaUA, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  // Los tipos de Workers llaman «$public» a este campo, pero en ejecución es «public», como en el estándar.
  const ecdh = { name: 'ECDH', public: claveUA } as unknown as SubtleCryptoDeriveKeyAlgorithm
  const compartido = new Uint8Array(await crypto.subtle.deriveBits(ecdh, efimera.privateKey, 256))

  const ikm = await hkdf(secretoAuth, compartido, unir(enc.encode('WebPush: info\0'), publicaUA, publicaAS), 32)
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12)
  const claveAES = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  // Un solo registro: el contenido y el delimitador 0x02 («último registro»).
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, claveAES, unir(contenido, new Uint8Array([2]))))

  const rs = new Uint8Array(4)
  new DataView(rs.buffer).setUint32(0, 4096)
  return unir(sal, rs, new Uint8Array([publicaAS.length]), publicaAS, cifrado)
}

/** Clave pública VAPID (la que necesita el navegador para suscribirse), sacada de la clave privada en JWK. */
export function clavePublica(jwk: JsonWebKey) {
  return aB64url(unir(new Uint8Array([4]), aBytes(jwk.x!), aBytes(jwk.y!)))
}

/** Firma VAPID: un JWT ES256 para el servicio de avisos del navegador (Apple, Google, Mozilla…). */
export async function jwtVapid(endpoint: string, jwk: JsonWebKey, sub: string) {
  const cab = aB64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const cuerpo = aB64url(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })))
  const privada = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privada, enc.encode(`${cab}.${cuerpo}`))
  return `${cab}.${cuerpo}.${aB64url(firma)}`
}

export interface Suscripcion {
  endpoint: string
  p256dh: string
  auth: string
}

/** Envía un aviso. Devuelve el código HTTP del servicio de avisos (404/410: la suscripción ya no vale). */
export async function enviarAviso(s: Suscripcion, contenido: object, jwk: JsonWebKey, sub: string) {
  const cuerpo = await cifrar(enc.encode(JSON.stringify(contenido)), s.p256dh, s.auth)
  const r = await fetch(s.endpoint, {
    method: 'POST',
    headers: {
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      // Un aviso de descanso que llega tarde no sirve: si el móvil no tiene conexión, caduca.
      TTL: '120',
      Urgency: 'high',
      Authorization: `vapid t=${await jwtVapid(s.endpoint, jwk, sub)}, k=${clavePublica(jwk)}`,
    },
    body: cuerpo,
  })
  return r.status
}
