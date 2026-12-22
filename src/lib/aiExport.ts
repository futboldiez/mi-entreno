import { MEASURES } from '../db'
import type { AssistantData } from './assistant'
import { addDays, startOfWeek, weekdayName } from './dates'
import { fmtNum } from './format'
import { allowedRecipes } from './food'
import { MEASURE_INFO } from './measures'
import { fmtSetsCompact } from './sets'
import { ACTIVITY_LABEL, stageInfo } from './cardio'
import { creatineStarts } from './supplements'

/**
 * Texto para pegar, si tú quieres, en una IA externa (ChatGPT, Claude…).
 * La app no envía nada: solo genera el texto. Nunca incluye fotos ni tu nombre.
 */

export type ExportSection = 'contexto' | 'alergias' | 'entreno' | 'cardio' | 'medidas' | 'molestias' | 'bienestar' | 'comida' | 'suplementos' | 'personal'

export const EXPORT_SECTIONS: { key: ExportSection; label: string; desc: string; health?: boolean; on: boolean }[] = [
  { key: 'contexto', label: 'Rutina y fase actual', desc: 'Días, ejercicios, series y repeticiones; si estás en readaptación.', on: true },
  { key: 'entreno', label: 'Entrenos', desc: 'Series registradas (peso, repeticiones, RIR) y dificultad de cada sesión.', on: true },
  { key: 'cardio', label: 'Cardio', desc: 'Actividades, duración, distancia, esfuerzo y fase.', on: true },
  { key: 'alergias', label: 'Alergias', desc: 'Para que no te proponga alimentos que no puedes tomar.', health: true, on: true },
  { key: 'comida', label: 'Hábitos y recetario', desc: 'Resumen de hábitos y nombres de tus recetas aptas.', on: false },
  { key: 'medidas', label: 'Medidas y peso', desc: 'Evaluaciones y media de peso por semana.', health: true, on: false },
  { key: 'molestias', label: 'Molestias', desc: 'Zona, intensidad, momento y evolución.', health: true, on: false },
  { key: 'bienestar', label: 'Sueño, energía y recuperación', desc: 'Check-ins semanales.', health: true, on: false },
  { key: 'suplementos', label: 'Suplementos', desc: 'Qué tomas, dosis, fechas de inicio, tomas y efectos anotados.', health: true, on: false },
  { key: 'personal', label: 'Altura y edad', desc: 'Datos básicos, sin nombre.', on: false },
]

export const QUESTIONS = [
  { key: 'semana', label: 'Resumen semanal', text: 'Hazme un resumen de mi última semana: qué ha ido bien, qué no, y una o dos cosas concretas para la siguiente.' },
  { key: 'estanca', label: 'Estancamientos', text: '¿Hay ejercicios estancados o bajando? Explica las posibles causas con mis datos y qué harías.' },
  { key: 'rutina', label: 'Ajustes de rutina', text: '¿Cambiarías algo de mi rutina? Propón cambios concretos y razonados; yo decidiré si los aplico.' },
  { key: 'recetas', label: 'Ideas de comida', text: 'Propón ideas de comidas sencillas para la próxima semana que encajen con mis hábitos y mi entrenamiento.' },
  { key: 'tendencias', label: 'Tendencias', text: 'Analiza las tendencias de mis datos en este periodo y explícamelas de forma sencilla.' },
] as const

const RULES = `Instrucciones para el asistente:
- Usa solo los datos de abajo. Si no bastan para responder, dilo y explica qué dato faltaría.
- Separa claramente HECHOS (lo que dicen los datos) de ESTIMACIONES (tu interpretación).
- Explica el porqué de cada recomendación. No me des la razón por defecto: si algo no tiene sentido, dímelo.
- No hagas diagnósticos médicos. Ante molestias intensas, que empeoran o persisten, recomienda un profesional sanitario.
- Si hay molestias recientes en un ejercicio, no propongas subir carga en él.
- No valores el aspecto físico, no des puntuaciones estéticas y no fomentes obsesión con calorías o peso.
- Respeta las alergias indicadas y avisa del riesgo de contaminación cruzada o trazas.
- Los cambios de rutina son propuestas: yo decido si los aplico.
- Si tomo creatina, ten en cuenta que puede subir el peso por agua (no grasa). No recomiendes dosis mayores ni suplementos nuevos sin una justificación clara.
- Estoy aprendiendo sobre gimnasio y nutrición: explícalo de forma sencilla y breve.`

export function buildExport(d: AssistantData, opts: { sections: Set<ExportSection>; weeks: number; question: string }, today: string) {
  const from = addDays(startOfWeek(today), -7 * (opts.weeks - 1))
  const inP = (x: string) => x >= from && x <= today
  const s = opts.sections
  const L: string[] = [RULES, '', `Pregunta: ${opts.question.trim() || QUESTIONS[0].text}`, '', `Datos registrados del ${from} al ${today} (fechas AAAA-MM-DD):`]

  if (s.has('personal')) {
    const p = d.profile
    const bits = [p.heightCm ? `altura ${p.heightCm} cm` : '', p.birthYear ? `edad aprox. ${Number(today.slice(0, 4)) - p.birthYear} años` : ''].filter(Boolean)
    if (bits.length) L.push('', `## Datos básicos`, bits.join(', '))
  }
  if (s.has('alergias')) L.push('', '## Alergias', d.profile.allergies.length ? d.profile.allergies.join(', ') : 'Ninguna indicada.')

  if (s.has('contexto')) {
    const r = d.routines.find((x) => x.active === 1)
    L.push('', '## Rutina actual' + (r ? ` (v${r.version})` : ''))
    if (d.profile.readaptationUntil && today <= d.profile.readaptationUntil) L.push(`En readaptación hasta ${d.profile.readaptationUntil}: máx. 2 series por ejercicio, RIR 3–4, sin subir cargas.`)
    for (const day of r?.days ?? []) {
      L.push(`${weekdayName(day.weekday)} – ${day.name}: ` + day.items.map((it) => `${d.exMap.get(it.exerciseId)?.name ?? it.exerciseId} ${it.sets}${it.setsMax ? `-${it.setsMax}` : ''}×${it.repMin}-${it.repMax}${it.note ? ` (${it.note})` : ''}`).join('; '))
    }
    L.push(`Cardio: fase ${d.profile.cardioStage ?? 1} de 6 (${stageInfo(d.profile.cardioStage ?? 1).title}). Se avanza por tolerancia, no por fecha.`)
  }

  if (s.has('entreno')) {
    const sessions = d.sessions.filter((x) => x.status === 'done' && inP(x.date)).sort((a, b) => a.date.localeCompare(b.date))
    L.push('', `## Entrenos (${sessions.length})`)
    for (const ses of sessions) {
      const sets = d.sets.filter((x) => x.sessionId === ses.id)
      const meta = [ses.difficulty ? `dificultad ${ses.difficulty}/10` : '', ses.energy ? `energía ${ses.energy}/5` : '', ses.readaptation ? 'readaptación' : ''].filter(Boolean).join(', ')
      L.push(`${ses.date} ${ses.dayName}${meta ? ` (${meta})` : ''}`)
      const byEx = new Map<string, typeof sets>()
      for (const st of sets.sort((a, b) => a.setIndex - b.setIndex)) byEx.set(st.exerciseId, [...(byEx.get(st.exerciseId) ?? []), st])
      for (const [exId, list] of byEx) {
        const ex = d.exMap.get(exId)
        const rir = list.map((x) => x.rir).filter((x) => x !== undefined)
        L.push(`  - ${ex?.name ?? exId}: ${fmtSetsCompact(ex, list)}${rir.length ? ` (RIR ${rir.join(',')})` : ''}`)
      }
      if (ses.notes) L.push(`  Nota: ${ses.notes}`)
    }
  }

  if (s.has('cardio')) {
    const acts = d.activities.filter((a) => inP(a.date)).sort((a, b) => a.date.localeCompare(b.date))
    L.push('', `## Cardio (${acts.length})`)
    for (const a of acts) {
      L.push(`${a.date} ${ACTIVITY_LABEL[a.type]}: ${a.durationMin} min` + (a.distanceKm ? `, ${fmtNum(a.distanceKm)} km` : '') + (a.rpe ? `, esfuerzo ${a.rpe}/10` : '') + (a.avgHr ? `, FC media ${a.avgHr}` : '') + (a.stage ? `, fase ${a.stage}` : '') + (a.feel ? `, ${a.feel}` : ''))
    }
  }

  if (s.has('medidas')) {
    const evals = [...d.evaluations].sort((a, b) => a.date.localeCompare(b.date))
    const show = evals.filter((e, i) => i === 0 || inP(e.date))
    L.push('', '## Evaluaciones' + (show.length ? '' : ': ninguna'))
    for (const e of show) L.push(`${e.date}${e === evals[0] ? ' (inicial)' : ''}: ` + MEASURES.filter((k) => e[k] !== undefined).map((k) => `${MEASURE_INFO[k].label} ${fmtNum(e[k])} ${MEASURE_INFO[k].unit}`).join(', '))
    const cs = creatineStarts(d.supplements)
    if (cs.length) L.push(`Creatina desde: ${cs.join(', ')} (puede influir en el peso por agua).`)
    const ws = d.weights.filter((w) => inP(w.date))
    if (ws.length) {
      const byWeek = new Map<string, number[]>()
      for (const w of ws) byWeek.set(startOfWeek(w.date), [...(byWeek.get(startOfWeek(w.date)) ?? []), w.kg])
      L.push('Peso medio por semana: ' + [...byWeek].sort().map(([wk, v]) => `${wk} ${fmtNum(v.reduce((a, b) => a + b, 0) / v.length)} kg`).join('; '))
    }
  }

  if (s.has('molestias')) {
    const pains = d.pains.filter((p) => inP(p.date))
    L.push('', `## Molestias (${pains.length})`)
    for (const p of pains) L.push(`${p.date} ${p.location}: ${p.intensity}/10, ${p.moment}, ${p.trend}${p.exerciseId ? `, en ${d.exMap.get(p.exerciseId)?.name ?? p.exerciseId}` : ''}${p.notes ? ` – ${p.notes}` : ''}`)
  }

  if (s.has('bienestar')) {
    const cs = d.checkins.filter((c) => inP(c.weekStart) || c.weekStart >= addDays(from, -6))
    L.push('', `## Check-ins semanales (1–5)`)
    for (const c of cs) L.push(`Semana ${c.weekStart}: sueño ${c.sleep ?? '—'}, energía ${c.energy ?? '—'}, recuperación ${c.recovery ?? '—'}${c.notes ? ` – ${c.notes}` : ''}`)
  }

  if (s.has('comida')) {
    const hs = d.habits.filter((h) => inP(h.date))
    L.push('', '## Hábitos')
    if (hs.length) {
      const avg = (f: (h: typeof hs[number]) => number) => fmtNum(hs.reduce((a, h) => a + f(h), 0) / hs.length)
      L.push(`${hs.length} días anotados. Fruta ${avg((h) => h.fruit ?? 0)} piezas/día; verdura ${hs.filter((h) => h.veg).length} días; agua suficiente ${hs.filter((h) => h.water).length} días; refrescos ${hs.reduce((a, h) => a + (h.soda ?? 0), 0)} en total; comida rápida ${hs.filter((h) => h.fastFood).length} días.`)
    } else L.push('Sin registros.')
    const rec = allowedRecipes(d.recipes, d.profile.allergies)
    L.push(`Recetas aptas de mi recetario: ${rec.map((r) => r.name).join('; ')}.`)
  }

  if (s.has('suplementos')) {
    L.push('', '## Suplementos')
    if (!d.supplements.length) L.push('Ninguno registrado.')
    for (const sp of d.supplements) {
      const logs = d.supplementLogs.filter((l) => l.supplementId === sp.id && inP(l.date))
      const servings = logs.reduce((a, l) => a + l.servings, 0)
      L.push(`${sp.name}${sp.product ? ` (${sp.product})` : ''}: ${fmtNum(sp.dose)} ${sp.unit} ${sp.schedule === 'daily' ? 'al día' : 'según el día'}${sp.proteinPerServing ? `, ${fmtNum(sp.proteinPerServing)} g de proteína por ración` : ''}. ` +
        `Periodos: ${sp.periods.map((p) => `${p.start} → ${p.end ?? 'actual'}`).join('; ')}. En el periodo: ${sp.schedule === 'daily' ? `${logs.length} días con toma` : `${servings} raciones`}.`)
      for (const e of d.supplementEffects.filter((x) => x.supplementId === sp.id && inP(x.date))) L.push(`  Efecto ${e.date}: ${e.description} (${e.intensity}${e.resolved ? ', resuelto' : ''})`)
    }
  }

  L.push('', '(Este texto no incluye fotos ni mi nombre.)')
  return L.join('\n')
}
