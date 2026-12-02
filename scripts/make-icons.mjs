// Genera los iconos PNG sin dependencias: grafito frío con una luz cobalto arriba y una mancuerna azul hielo.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function icon(size) {
  const fg = [122, 168, 255]
  // Fondo: degradado de #161c27 (arriba) a #080b11 (abajo) con una luz cobalto en la esquina superior izquierda.
  const bgAt = (ux, uy) => {
    const t = uy / 100
    const base = [22 + (8 - 22) * t, 28 + (11 - 28) * t, 39 + (17 - 39) * t]
    const d = Math.hypot(ux - 15, uy + 5) / 75
    const g = Math.max(0, 1 - d) ** 2 * 0.22
    return base.map((c, k) => Math.round(c + ([79, 140, 255][k] - c) * g))
  }
  const px = Buffer.alloc(size * size * 3)
  const s = size / 100
  // Formas en un lienzo de 100x100 (rectángulos redondeados)
  const shapes = [
    [14, 34, 10, 32, 3], [26, 26, 12, 48, 3], // disco izq
    [62, 26, 12, 48, 3], [76, 34, 10, 32, 3], // disco der
    [38, 46, 24, 8, 2],                         // barra
  ]
  const inRR = (x, y, [rx, ry, w, h, r]) => {
    if (x < rx || x > rx + w || y < ry || y > ry + h) return false
    const cx = Math.min(Math.max(x, rx + r), rx + w - r)
    const cy = Math.min(Math.max(y, ry + r), ry + h - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ux = (x + 0.5) / s, uy = (y + 0.5) / s
    const c = shapes.some((sh) => inRR(ux, uy, sh)) ? fg : bgAt(ux, uy)
    px.set(c, (y * size + x) * 3)
  }
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180], ['favicon', 64]]) {
  writeFileSync(`public/icons/${name}.png`, icon(size))
}
console.log('Iconos generados en public/icons')
