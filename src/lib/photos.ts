import { useEffect, useState } from 'react'
import type { PhotoKind } from '../db'

export interface KindInfo { key: PhotoKind; label: string; group: 'body' | 'face'; optional?: boolean; guide: string }

export const PHOTO_KINDS: KindInfo[] = [
  { key: 'front', label: 'Frontal relajado', group: 'body', guide: 'De frente, brazos relajados a los lados, pies a la anchura de cadera. Sin meter tripa ni contraer.' },
  { key: 'back', label: 'Espalda relajada', group: 'body', guide: 'De espaldas, misma postura que la frontal.' },
  { key: 'left', label: 'Perfil izquierdo', group: 'body', guide: 'Lado izquierdo hacia la cámara, brazos relajados, mirada al frente.' },
  { key: 'right', label: 'Perfil derecho', group: 'body', guide: 'Lado derecho hacia la cámara, misma postura.' },
  { key: 'dbl-front', label: 'Doble bíceps frontal', group: 'body', optional: true, guide: 'Opcional. De frente, brazos arriba a 90° y bíceps contraídos.' },
  { key: 'dbl-back', label: 'Doble bíceps de espalda', group: 'body', optional: true, guide: 'Opcional. De espaldas, misma pose.' },
  { key: 'face-front', label: 'Cara frontal', group: 'face', optional: true, guide: 'Cara relajada, mirada al frente, cabeza recta (sin bajar ni subir la barbilla).' },
  { key: 'face-45', label: 'Cara a 45°', group: 'face', optional: true, guide: 'Gira la cabeza unos 45°, barbilla en posición neutra.' },
  { key: 'face-profile', label: 'Cara de perfil', group: 'face', optional: true, guide: 'Perfil completo, barbilla neutra, sin estirar el cuello.' },
]

export const kindInfo = (k: PhotoKind) => PHOTO_KINDS.find((x) => x.key === k)!

export const PHOTO_CONDITIONS = [
  'Misma hora (mejor por la mañana, en ayunas) y misma luz: frente a una ventana o con la misma lámpara.',
  'Misma distancia y altura de cámara: apoya el móvil siempre en el mismo sitio, con temporizador.',
  'Fondo liso, misma ropa (o sin camiseta) y postura relajada.',
]

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen.')) }
    img.src = url
  })
}

function draw(img: HTMLImageElement, max: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve({ blob: b, w, h }) : reject(new Error('No se pudo comprimir la imagen.'))), 'image/jpeg', quality))
}

/** Reduce la foto (máx. 1600 px) y crea una miniatura. Se descartan los metadatos (ubicación, etc.). */
export async function processPhoto(file: Blob) {
  const img = await loadImage(file)
  const full = await draw(img, 1600, 0.85)
  const thumb = await draw(img, 360, 0.75)
  return { blob: full.blob, thumb: thumb.blob, w: full.w, h: full.h }
}

/** URL temporal para mostrar un Blob; se libera al desmontar. */
export function useBlobUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) { setUrl(undefined); return }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(b)
  })
}

export async function dataUrlToBlob(s: string) {
  return (await fetch(s)).blob()
}
