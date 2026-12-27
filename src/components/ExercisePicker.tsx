import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Search, Plus } from 'lucide-react'
import { db, type Exercise, type Kind } from '../db'
import { Sheet, Input, Button, Chips, Field, Select } from './ui'

export const MUSCLES = ['Pecho', 'Dorsal', 'Espalda media', 'Deltoide anterior', 'Deltoide lateral', 'Deltoide posterior', 'Bíceps', 'Braquial', 'Antebrazo', 'Tríceps', 'Cuádriceps', 'Femoral', 'Glúteo', 'Aductores', 'Abductores', 'Gemelo', 'Core', 'Lumbar']

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function ExercisePicker({ open, onClose, onPick, suggestedIds = [], title = 'Elegir ejercicio' }: {
  open: boolean; onClose: () => void; onPick: (id: string) => void; suggestedIds?: string[]; title?: string
}) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray())
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const filtered = useMemo(() => {
    if (!exercises) return []
    const n = norm(q)
    return exercises.filter((e) => !n || norm(e.name).includes(n) || e.primary.some((m) => norm(m).includes(n)))
  }, [exercises, q])
  const suggested = (exercises ?? []).filter((e) => suggestedIds.includes(e.id))

  const pick = (id: string) => { onPick(id); setQ(''); onClose() }

  return (
    <Sheet open={open} onClose={onClose} title={creating ? 'Nuevo ejercicio' : title}>
      {creating ? (
        <CustomExerciseForm initialName={q} onCancel={() => setCreating(false)} onCreated={(id) => { setCreating(false); pick(id) }} />
      ) : (
        <>
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input placeholder="Buscar por nombre o músculo" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" />
          </div>
          {suggested.length > 0 && !q && (
            <div>
              <div className="mb-2 text-sm font-semibold text-muted">Alternativas equivalentes</div>
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-accent/40">
                {suggested.map((e) => <PickRow key={e.id} e={e} onClick={() => pick(e.id)} />)}
              </div>
            </div>
          )}
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {filtered.map((e) => <PickRow key={e.id} e={e} onClick={() => pick(e.id)} />)}
          </div>
          <Button variant="secondary" full onClick={() => setCreating(true)}><Plus size={18} /> Crear ejercicio propio</Button>
        </>
      )}
    </Sheet>
  )
}

function PickRow({ e, onClick }: { e: Exercise; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full flex-col items-start px-4 py-3 text-left active:bg-surface-2">
      <span className="font-medium">{e.name}</span>
      <span className="text-sm text-muted">{e.primary.join(', ')}</span>
    </button>
  )
}

function CustomExerciseForm({ initialName, onCancel, onCreated }: { initialName: string; onCancel: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState(initialName)
  const [muscle, setMuscle] = useState(MUSCLES[0])
  const [kind, setKind] = useState<Kind>('isolation')
  const [mode, setMode] = useState<'peso' | 'corporal' | 'segundos'>('peso')
  const save = async () => {
    if (!name.trim()) return
    const id = 'custom-' + Date.now().toString(36)
    await db.exercises.add({
      id, name: name.trim(), primary: [muscle], secondary: [], kind,
      restSec: kind === 'compound' ? 150 : kind === 'isolation' ? 75 : 45,
      unit: mode === 'segundos' ? 'seconds' : 'reps', bodyweight: mode !== 'peso',
      cues: [], mistakes: [], warnings: [], alternatives: [], custom: true,
    })
    onCreated(id)
  }
  return (
    <div className="space-y-4">
      <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. Remo en máquina Hammer" /></Field>
      <Field label="Músculo principal">
        <Select value={muscle} onChange={(e) => setMuscle(e.target.value)}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</Select>
      </Field>
      <Field label="Tipo (define el descanso por defecto)">
        <Chips value={kind} onChange={setKind} options={[{ value: 'compound', label: 'Compuesto' }, { value: 'isolation', label: 'Aislamiento' }, { value: 'stability', label: 'Estabilidad' }]} />
      </Field>
      <Field label="Se registra con">
        <Chips value={mode} onChange={setMode} options={[{ value: 'peso', label: 'Peso y reps' }, { value: 'corporal', label: 'Solo reps' }, { value: 'segundos', label: 'Segundos' }]} />
      </Field>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onCancel}>Cancelar</Button>
        <Button className="flex-1" onClick={save} disabled={!name.trim()}>Crear</Button>
      </div>
    </div>
  )
}
