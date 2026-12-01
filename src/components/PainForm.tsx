import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Pain } from '../db'
import { Button, Chips, Field, Input, Select, TextArea, Banner } from './ui'
import { MOMENT_LABEL, PAIN_LOCATIONS, TREND_LABEL } from '../lib/pain'
import { todayStr } from '../lib/dates'

export function PainForm({ initial, onSaved, onCancel }: { initial?: Partial<Pain>; onSaved: () => void; onCancel?: () => void }) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray())
  const knownLoc = initial?.location && PAIN_LOCATIONS.includes(initial.location)
  const [p, setP] = useState<Partial<Pain>>({
    date: todayStr(), intensity: 3, moment: 'durante', trend: 'nuevo', location: PAIN_LOCATIONS[0], ...initial,
  })
  const [otherLoc, setOtherLoc] = useState(initial?.location && !knownLoc ? initial.location : '')
  const [locSel, setLocSel] = useState(initial?.location ? (knownLoc ? initial.location : 'Otra') : PAIN_LOCATIONS[0])
  const set = <K extends keyof Pain>(k: K, v: Pain[K]) => setP((x) => ({ ...x, [k]: v }))

  const save = async () => {
    const location = locSel === 'Otra' ? otherLoc.trim() || 'Otra' : locSel
    const row = { ...p, location } as Pain
    if (row.id) await db.pains.put(row)
    else await db.pains.add(row)
    onSaved()
  }

  return (
    <div className="space-y-4">
      <Field label="Fecha"><Input type="date" value={p.date} onChange={(e) => set('date', e.target.value)} /></Field>
      <Field label="Localización">
        <Select value={locSel} onChange={(e) => setLocSel(e.target.value)}>{PAIN_LOCATIONS.map((l) => <option key={l}>{l}</option>)}</Select>
      </Field>
      {locSel === 'Otra' && <Input placeholder="¿Dónde?" value={otherLoc} onChange={(e) => setOtherLoc(e.target.value)} />}
      <Field label={`Intensidad: ${p.intensity}/10`} hint="0 = nada · 3 = molestia leve · 5 = moderada · 7+ = intensa">
        <input type="range" min={0} max={10} step={1} value={p.intensity} onChange={(e) => set('intensity', Number(e.target.value))} className="w-full accent-[var(--accent)]" />
      </Field>
      <Field label="Ejercicio asociado (opcional)">
        <Select value={p.exerciseId ?? ''} onChange={(e) => set('exerciseId', e.target.value || undefined)}>
          <option value="">— Ninguno —</option>
          {exercises?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Select>
      </Field>
      <Field label="Momento de aparición">
        <Chips size="sm" value={p.moment} onChange={(v) => set('moment', v)} options={Object.entries(MOMENT_LABEL).map(([value, label]) => ({ value: value as Pain['moment'], label }))} />
      </Field>
      <Field label="Duración (opcional)"><Input placeholder="p. ej. 2 días, solo durante la serie…" value={p.duration ?? ''} onChange={(e) => set('duration', e.target.value)} /></Field>
      <Field label="Evolución">
        <Chips size="sm" value={p.trend} onChange={(v) => set('trend', v)} options={Object.entries(TREND_LABEL).map(([value, label]) => ({ value: value as Pain['trend'], label }))} />
      </Field>
      <Field label="Observaciones"><TextArea value={p.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Qué la provoca, qué la alivia…" /></Field>
      {((p.intensity ?? 0) >= 7 || p.trend === 'peor') && (
        <Banner tone="warn">Si el dolor es intenso, empeora o persiste, consulta con un profesional sanitario. Mientras tanto, no subas cargas en los ejercicios que lo provocan.</Banner>
      )}
      <div className="flex gap-2">
        {onCancel && <Button variant="secondary" className="flex-1" onClick={onCancel}>Cancelar</Button>}
        <Button className="flex-1" onClick={save}>Guardar</Button>
      </div>
    </div>
  )
}
