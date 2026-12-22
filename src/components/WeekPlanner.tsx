import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { db } from '../db'
import { useActiveRoutine, useProfile } from '../lib/data'
import { addDays, startOfWeek, todayStr, weekdayName, weekdayOf } from '../lib/dates'
import { daysInWeek, saveVersion } from '../lib/routine'
import { Button, Sheet } from './ui'
import { Sortable } from './Sortable'

/** Cambia de día los entrenos: solo esta semana o para siempre (versión nueva de la rutina). */
export function WeekPlanner({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Cambiar de día">{open && <Planner onClose={onClose} />}</Sheet>
}

function Planner({ onClose }: { onClose: () => void }) {
  const routine = useActiveRoutine()
  const profile = useProfile()
  const today = todayStr()
  const weekStart = startOfWeek(today)
  const doneDates = useLiveQuery(async () => new Set((await db.sessions.where('date').between(weekStart, addDays(weekStart, 6), true, true)
    .filter((s) => s.status === 'done').toArray()).map((s) => s.date)), [weekStart])
  /** Entreno (clave) de cada día, de lunes a domingo. */
  const [slots, setSlots] = useState<(string | null)[] | null>(null)

  useEffect(() => {
    if (slots || !routine || !profile) return
    const days = daysInWeek(routine.days, today, profile.weekMoves)
    setSlots(Array.from({ length: 7 }, (_, i) => days.find((d) => d.weekday === i + 1)?.key ?? null))
  }, [slots, routine, profile, today])

  if (!routine || !profile || !doneDates || !slots) return <div className="h-96" />

  const name = (key: string | null) => routine.days.find((d) => d.key === key)?.name
  const isDone = (i: number) => doneDates.has(addDays(weekStart, i))
  const weekdayFor = (key: string, fallback: number) => (slots.indexOf(key) + 1) || fallback
  const moves = Object.fromEntries(routine.days.filter((d) => weekdayFor(d.key, d.weekday) !== d.weekday).map((d) => [d.key, weekdayFor(d.key, d.weekday)]))
  const changed = Object.keys(moves).length > 0
  const hadMoves = profile.weekMoves?.weekStart === weekStart

  const saveWeek = async () => {
    await db.profile.update('me', { weekMoves: changed ? { weekStart, days: moves } : undefined })
    onClose()
  }
  const saveAlways = async () => {
    await saveVersion(routine, routine.days.map((d) => ({ ...d, weekday: weekdayFor(d.key, d.weekday) })).sort((a, b) => a.weekday - b.weekday), 'Cambio de días')
    onClose()
  }

  return (
    <>
      <p className="text-sm text-muted">Arrastra un entreno a otro día: se intercambian.</p>
      <div className="flex gap-3">
        <div className="w-24 shrink-0 space-y-1.5" aria-hidden>
          {slots.map((_, i) => (
            <div key={i} className={`flex h-12 items-center text-[15px] ${i + 1 === weekdayOf(today) ? 'font-bold text-accent' : 'text-muted'}`}>{weekdayName(i + 1)}</div>
          ))}
        </div>
        <Sortable mode="swap" className="min-w-0 flex-1 space-y-1.5" count={7} locked={isDone}
          keyOf={(i) => slots[i] ?? `libre-${i}`}
          label={(i) => `${name(slots[i]) ?? 'Descanso'}, ${weekdayName(i + 1)}`}
          onMove={(from, to) => setSlots(slots.map((s, i) => (i === from ? slots[to] : i === to ? slots[from] : s)))}>
          {(i, handle) => (
            <div className={`flex h-12 items-center gap-2 rounded-2xl bg-surface-2 pr-1 pl-4 ${slots[i] ? 'font-semibold' : 'text-muted'}`}>
              <span className="min-w-0 flex-1 truncate">{name(slots[i]) ?? 'Descanso'}</span>
              {isDone(i) ? <span className="flex items-center gap-1 pr-3 text-sm font-normal text-muted"><Check size={16} /> Hecho</span> : handle}
            </div>
          )}
        </Sortable>
      </div>
      <Button size="lg" full onClick={saveWeek} disabled={!changed && !hadMoves}>{!changed && hadMoves ? 'Volver al orden de siempre' : 'Cambiar solo esta semana'}</Button>
      <Button variant="secondary" full onClick={saveAlways} disabled={!changed}>Cambiar todas las semanas</Button>
      <p className="text-xs text-muted">Si lo cambias para todas las semanas, la rutina anterior queda en el historial de versiones.</p>
    </>
  )
}
