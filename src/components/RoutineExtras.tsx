import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ListPlus } from 'lucide-react'
import { db, type Exercise, type Routine } from '../db'
import { weekdayName } from '../lib/dates'
import { extraKey, extrasOf, placeExtras, saveVersion, type Extra, type Placement } from '../lib/routine'
import { Button, Card, Field, Select, Sheet } from './ui'

const NONE = '-'
const firstChoice = (e: Extra) => (e.dayKey ? `${e.dayKey}|${e.instead ?? ''}` : NONE)

/** Ejercicios que añadiste en tus entrenos: propone pasarlos a la rutina. */
export function RoutineExtras({ routine, exMap }: { routine: Routine; exMap: Map<string, Exercise> }) {
  const [open, setOpen] = useState(false)
  const extras = useLiveQuery(async () => {
    const [routines, sessions, sets, profile] = await Promise.all([db.routines.toArray(), db.sessions.toArray(), db.sets.toArray(), db.profile.get('me')])
    return extrasOf(routine, routines, sessions, sets, profile?.dismissedProposals).filter((e) => exMap.has(e.exerciseId))
  }, [routine, exMap])
  const [choice, setChoice] = useState<Record<string, string>>({})
  const valueOf = (e: Extra) => choice[e.exerciseId] ?? firstChoice(e)

  const save = async () => {
    const places: Placement[] = []
    const out: string[] = []
    for (const extra of extras ?? []) {
      const v = valueOf(extra)
      if (v === NONE) { out.push(extraKey(extra.exerciseId)); continue }
      const [dayKey, instead] = v.split('|')
      places.push({ extra, dayKey, instead: instead || undefined })
    }
    setOpen(false)
    if (out.length) await db.profile.where('id').equals('me').modify((p) => { p.dismissedProposals = [...(p.dismissedProposals ?? []), ...out] })
    if (places.length) await saveVersion(routine, placeExtras(routine.days, places), `Añadido: ${places.map((p) => exMap.get(p.extra.exerciseId)!.name).join(', ')}.`)
  }

  const list = extras ?? []
  const adding = list.filter((e) => valueOf(e) !== NONE).length
  return (
    <>
      {list.length > 0 && (
        <Card>
          <div className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><ListPlus size={18} /></span>
            <div className="min-w-0 flex-1">
              <div className="font-narrow text-[19px] font-bold">{list.length === 1 ? 'Has hecho un ejercicio que no está en tu rutina' : `Has hecho ${list.length} ejercicios que no están en tu rutina`}</div>
              <p className="mt-1 text-sm text-muted">{list.map((e) => exMap.get(e.exerciseId)!.name).join(', ')}</p>
            </div>
          </div>
          <Button className="mt-3" full onClick={() => setOpen(true)}>Añadir a la rutina</Button>
        </Card>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Añadir a la rutina">
        <p className="text-sm text-muted">Elige dónde va cada uno. Tu rutina anterior queda guardada en el historial de versiones.</p>
        {list.map((e) => (
          <Field key={e.exerciseId} label={exMap.get(e.exerciseId)!.name}>
            <Select value={valueOf(e)} onChange={(ev) => setChoice({ ...choice, [e.exerciseId]: ev.target.value })}>
              {e.instead && <option value={`${e.dayKey}|${e.instead}`}>{weekdayName(routine.days.find((d) => d.key === e.dayKey)!.weekday)}, en lugar de {exMap.get(e.instead)?.name}</option>}
              {routine.days.map((d) => <option key={d.key} value={`${d.key}|`}>{weekdayName(d.weekday)}: {d.name}</option>)}
              <option value={NONE}>No añadir</option>
            </Select>
          </Field>
        ))}
        <Button full size="lg" onClick={save}>{adding ? 'Guardar en la rutina' : 'No añadir ninguno'}</Button>
      </Sheet>
    </>
  )
}
