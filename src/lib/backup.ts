import { db, TABLES, type Photo } from '../db'
import { nowIso, todayStr } from './dates'
import { blobToDataUrl, dataUrlToBlob } from './photos'

export const BACKUP_FORMAT = 'mi-entreno-backup'

/** Sin fotos por defecto: la copia es ligera y no contiene imágenes del cuerpo. */
export async function exportAll(includePhotos = false) {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) {
    if (t === 'photos') continue
    data[t] = await db.table(t).toArray()
  }
  if (includePhotos) {
    const photos = await db.photos.toArray()
    data.photos = await Promise.all(photos.map(async (p) => ({ ...p, blob: await blobToDataUrl(p.blob), thumb: await blobToDataUrl(p.thumb) })))
  }
  return { format: BACKUP_FORMAT, version: 2, exportedAt: nowIso(), withPhotos: includePhotos, data }
}

export async function saveFile(filename: string, blob: Blob) {
  const file = new File([blob], filename, { type: blob.type })
  // En iPhone, el menú de compartir permite "Guardar en Archivos" / iCloud Drive.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return true
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return true
}

export async function backupNow(includePhotos = false) {
  const json = JSON.stringify(await exportAll(includePhotos))
  const name = `mi-entreno-${todayStr()}${includePhotos ? '-con-fotos' : ''}.json`
  const ok = await saveFile(name, new Blob([json], { type: 'application/json' }))
  if (ok) await db.profile.update('me', { lastBackupAt: nowIso() })
  return ok
}

type RawPhoto = Omit<Photo, 'blob' | 'thumb'> & { blob: string; thumb: string }

export async function importAll(text: string) {
  const parsed = JSON.parse(text)
  if (parsed?.format !== BACKUP_FORMAT || typeof parsed.data !== 'object') {
    throw new Error('El archivo no es una copia de Mi Entreno.')
  }
  // Las fotos se convierten antes de abrir la transacción (fetch no puede ir dentro).
  let photos: Photo[] | undefined
  if (Array.isArray(parsed.data.photos)) {
    photos = await Promise.all((parsed.data.photos as RawPhoto[]).map(async (p) => ({ ...p, blob: await dataUrlToBlob(p.blob), thumb: await dataUrlToBlob(p.thumb) })))
  }
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      // Una copia sin fotos no toca las fotos que ya haya en el móvil.
      const rows = t === 'photos' ? photos : parsed.data[t]
      if (!Array.isArray(rows)) continue
      await db.table(t).clear()
      await db.table(t).bulkPut(rows)
    }
  })
}

export async function wipeAll() {
  await db.delete()
  localStorage.clear()
}

function csvCell(v: unknown) {
  if (v === undefined || v === null) return ''
  const s = String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCSV(rows: Record<string, unknown>[], columns: string[]) {
  // Separador ";" y BOM para que Excel en español lo abra bien.
  const lines = [columns.join(';'), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(';'))]
  return '﻿' + lines.join('\n')
}

export type CsvKind = 'series' | 'evaluaciones' | 'molestias' | 'actividades' | 'habitos' | 'suplementos'

export async function exportCSV(kind: CsvKind) {
  let csv = ''
  if (kind === 'actividades') {
    const rows = await db.activities.orderBy('date').toArray()
    csv = toCSV(rows as unknown as Record<string, unknown>[], ['date', 'type', 'durationMin', 'distanceKm', 'avgHr', 'rpe', 'feel', 'stage', 'notes'])
    return saveFile(`mi-entreno-${kind}-${todayStr()}.csv`, new Blob([csv], { type: 'text/csv' }))
  }
  if (kind === 'suplementos') {
    const [logs, supps] = await Promise.all([db.supplementLogs.orderBy('date').toArray(), db.supplements.toArray()])
    const sMap = new Map(supps.map((s) => [s.id, s]))
    const rows = logs.map((l) => {
      const s = sMap.get(l.supplementId)
      return { fecha: l.date, suplemento: s?.name, producto: s?.product, raciones: l.servings, dosis: s ? `${s.dose * l.servings} ${s.unit}` : '', proteina_g: s?.proteinPerServing ? s.proteinPerServing * l.servings : undefined }
    })
    csv = toCSV(rows, ['fecha', 'suplemento', 'producto', 'raciones', 'dosis', 'proteina_g'])
    return saveFile(`mi-entreno-${kind}-${todayStr()}.csv`, new Blob([csv], { type: 'text/csv' }))
  }
  if (kind === 'habitos') {
    const rows = await db.habits.orderBy('date').toArray()
    csv = toCSV(rows as unknown as Record<string, unknown>[], ['date', 'fruit', 'veg', 'water', 'soda', 'fastFood', 'protein'])
    return saveFile(`mi-entreno-${kind}-${todayStr()}.csv`, new Blob([csv], { type: 'text/csv' }))
  }
  if (kind === 'series') {
    const [sets, sessions, exercises] = await Promise.all([db.sets.toArray(), db.sessions.toArray(), db.exercises.toArray()])
    const sMap = new Map(sessions.map((s) => [s.id, s]))
    const eMap = new Map(exercises.map((e) => [e.id, e.name]))
    const rows = sets.map((s) => ({
      fecha: sMap.get(s.sessionId)?.date,
      sesion: sMap.get(s.sessionId)?.dayName,
      ejercicio: eMap.get(s.exerciseId) ?? s.exerciseId,
      serie: s.setIndex + 1,
      peso_kg: s.weight,
      repeticiones: s.reps,
      rir: s.rir,
      descanso_s: s.restSec,
    }))
    csv = toCSV(rows, ['fecha', 'sesion', 'ejercicio', 'serie', 'peso_kg', 'repeticiones', 'rir', 'descanso_s'])
  } else if (kind === 'evaluaciones') {
    const rows = await db.evaluations.orderBy('date').toArray()
    csv = toCSV(rows as Record<string, unknown>[], ['date', 'weight', 'waist', 'abdomen', 'chest', 'shoulders', 'bicepsR', 'bicepsL', 'hip', 'thighR', 'thighL', 'calfR', 'calfL', 'notes'])
  } else {
    const rows = await db.pains.orderBy('date').toArray()
    csv = toCSV(rows as unknown as Record<string, unknown>[], ['date', 'location', 'intensity', 'exerciseId', 'moment', 'duration', 'trend', 'notes'])
  }
  return saveFile(`mi-entreno-${kind}-${todayStr()}.csv`, new Blob([csv], { type: 'text/csv' }))
}
