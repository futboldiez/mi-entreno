// Crea la clave VAPID, la guarda como secreto del Worker y escribe la parte pública en la app.
// La privada no se enseña ni se guarda en disco. Si se regenera, hay que publicar la app y volver a activar los avisos.
import { webcrypto } from 'node:crypto'
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const par = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const { kty, crv, x, y, d } = await webcrypto.subtle.exportKey('jwk', par.privateKey)
const publica = Buffer.from(await webcrypto.subtle.exportKey('raw', par.publicKey)).toString('base64url')
execSync('npx wrangler secret put VAPID_JWK', { cwd: import.meta.dirname, input: JSON.stringify({ kty, crv, x, y, d }), stdio: ['pipe', 'ignore', 'inherit'] })
writeFileSync(new URL('../src/lib/vapid.ts', import.meta.url), `// Clave pública de los avisos (no es secreta). La genera server/claves.mjs.\nexport const VAPID_PUBLICA = '${publica}'\n`)
console.log('Clave creada: la privada está en el Worker y la pública en src/lib/vapid.ts.')
