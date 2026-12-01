import { db, TABLES } from '../db'
import { nowIso, todayStr } from './dates'

export const BACKUP_FORMAT = 'mi-entreno-backup'

export async function exportAll() {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  return { format: BACKUP_FORMAT, version: 1, exportedAt: nowIso(), data }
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

export async function backupNow() {
  const json = JSON.stringify(await exportAll())
  const ok = await saveFile(`mi-entreno-${todayStr()}.json`, new Blob([json], { type: 'application/json' }))
  if (ok) await db.profile.update('me', { lastBackupAt: nowIso() })
  return ok
}

export async function importAll(text: string) {
  const parsed = JSON.parse(text)
  if (parsed?.format !== BACKUP_FORMAT || typeof parsed.data !== 'object') {
    throw new Error('El archivo no es una copia de Mi Entreno.')
  }
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = parsed.data[t]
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

export type CsvKind = 'series' | 'evaluaciones' | 'molestias' | 'actividades' | 'habitos'

export async function exportCSV(kind: CsvKind) {
  let csv = ''
  if (kind === 'actividades') {
    const rows = await db.activities.orderBy('date').toArray()
    csv = toCSV(rows as unknown as Record<string, unknown>[], ['date', 'type', 'durationMin', 'distanceKm', 'avgHr', 'rpe', 'feel', 'stage', 'notes'])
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
