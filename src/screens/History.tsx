import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, Navigate } from 'react-router'
import { ArrowLeftRight, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { db, type Exercise, type Session, type SetLog } from '../db'
import { Page, List, Row, Empty, Card, Stat, Button, SectionTitle, Sheet, Stepper, Chips } from '../components/ui'
import { ExercisePicker } from '../components/ExercisePicker'
import { fmtDate, fmtDuration } from '../lib/dates'
import { deleteSession, isReadaptation, useExerciseMap } from '../lib/data'
import { fmtSet, repsLabel, weightLabel } from '../lib/sets'
import { TREND_LABEL } from '../lib/pain'
import { adviseFor, type Suggestion } from '../lib/progression'

export function HistoryList() {
  const nav = useNavigate()
  const data = useLiveQuery(async () => {
    const sessions = await db.sessions.where('status').equals('done').reverse().sortBy('date')
    const counts = new Map<number, number>()
    await db.sets.each((s) => counts.set(s.sessionId, (counts.get(s.sessionId) ?? 0) + 1))
    return { sessions, counts }
  })
  if (!data) return null
  return (
    <Page title="Historial" back>
      {data.sessions.length === 0 ? <Empty>Aún no hay entrenos terminados.</Empty> : (
        <List>
          {data.sessions.map((s) => (
            <Row key={s.id} label={s.dayName} sub={`${fmtDate(s.date)} · ${data.counts.get(s.id!) ?? 0} series${s.endedAt ? ' · ' + fmtDuration(new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) : ''}`}
              onClick={() => nav(`/history/${s.id}`)} />
          ))}
        </List>
      )}
    </Page>
  )
}

const ENERGY = ['Muy baja', 'Baja', 'Normal', 'Buena', 'Muy buena']

/** Pasa las series de un entreno terminado a otro ejercicio, por si se apuntaron en uno que no era. */
async function changeExercise(session: Session, from: string, to: string) {
  await db.transaction('rw', db.sessions, db.sets, db.pains, async () => {
    await db.sets.where('sessionId').equals(session.id!).filter((s) => s.exerciseId === from).modify({ exerciseId: to })
    await db.pains.where('sessionId').equals(session.id!).filter((p) => p.exerciseId === from).modify({ exerciseId: to })
    await db.sessions.update(session.id!, {
      items: session.items.filter((i) => i.exerciseId !== to).map((i) => (i.exerciseId === from ? { ...i, exerciseId: to } : i)),
    })
  })
}

export function SessionDetail() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const session = useLiveQuery(() => db.sessions.get(id).then((s) => s ?? null), [id])
  const sets = useLiveQuery(() => db.sets.where('sessionId').equals(id).sortBy('completedAt'), [id])
  const pains = useLiveQuery(() => db.pains.where('sessionId').equals(id).toArray(), [id])
  const exMap = useExerciseMap()
  const [editing, setEditing] = useState<SetLog | null>(null)
  const [picker, setPicker] = useState<{ from?: string } | null>(null)
  // Qué peso usar la próxima vez, solo si este es el último entreno con ese ejercicio.
  const next = useLiveQuery(async () => {
    const out = new Map<string, Suggestion>()
    if (!session || session.status !== 'done' || session.deload || !exMap) return out
    const profile = await db.profile.get('me')
    await Promise.all(session.items.map(async (it) => {
      const ex = exMap.get(it.exerciseId)
      if (!ex || ex.bodyweight) return
      const a = await adviseFor(ex, it, { readaptation: isReadaptation(profile?.readaptationUntil), deload: false, items: session.items, likeSession: id })
      if (a.last?.sessionId === id) out.set(it.exerciseId, a.sug)
    }))
    return out
  }, [session, exMap, id])
  if (session === undefined || !sets || !exMap || !pains) return null
  if (session === null) return <Navigate to="/history" replace />
  if (session.status === 'active') return <Navigate to={`/session/${id}`} replace />

  const order: string[] = []
  for (const it of session.items) if (!order.includes(it.exerciseId)) order.push(it.exerciseId)
  for (const s of sets) if (!order.includes(s.exerciseId)) order.push(s.exerciseId)
  // Serie nueva: se guarda con la hora del entreno, no con la de ahora.
  const newSet = (exerciseId: string): SetLog => {
    const list = sets.filter((s) => s.exerciseId === exerciseId)
    const last = list.sort((a, b) => a.setIndex - b.setIndex).at(-1)
    return { sessionId: id, exerciseId, setIndex: list.length, weight: last?.weight, reps: last?.reps ?? 10, rir: last?.rir ?? 2, completedAt: session.endedAt ?? session.startedAt }
  }
  const onPick = async (exId: string) => {
    if (!picker || exId === picker.from) return
    if (sets.some((s) => s.exerciseId === exId)) return alert('Ese ejercicio ya está en este entreno: añade las series ahí.')
    if (picker.from) return changeExercise(session, picker.from, exId)
    if (!session.items.some((i) => i.exerciseId === exId)) await db.sessions.update(id, { items: [...session.items, { exerciseId: exId, sets: 3, repMin: 8, repMax: 12 }] })
    setEditing(newSet(exId))
  }
  const dur = session.endedAt ? new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime() : 0

  return (
    <Page title={session.dayName} subtitle={fmtDate(session.date)} back>
      <Card>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Duración" value={dur ? fmtDuration(dur) : '—'} />
          <Stat label="Energía" value={session.energy ? ENERGY[session.energy - 1] : '—'} />
          <Stat label="Dificultad" value={session.difficulty ? `${session.difficulty}/10` : '—'} />
        </div>
        {session.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{session.notes}</p>}
        {session.deload && <p className="mt-2 text-xs text-muted">Semana de descarga: no cuenta para la progresión.</p>}
        {session.readaptation && <p className="mt-2 text-xs text-muted">Sesión de readaptación</p>}
      </Card>

      {order.map((exId) => {
        const ex = exMap.get(exId)
        const list = sets.filter((s) => s.exerciseId === exId).sort((a, b) => a.setIndex - b.setIndex)
        if (list.length === 0) return null
        const item = session.items.find((i) => i.exerciseId === exId)
        return (
          <Card key={exId}>
            <button className="flex w-full items-center gap-2 text-left font-semibold" onClick={() => nav(`/exercise/${exId}`)}>
              <span className="flex-1">{ex?.name ?? exId}</span><ChevronRight size={18} className="text-muted" />
            </button>
            {item?.originalId && <div className="text-xs text-muted">Sustituye a {exMap.get(item.originalId)?.name}</div>}
            <div className="mt-2 space-y-1">
              {list.map((s) => (
                <button key={s.id} className="tabular flex w-full items-center gap-3 rounded-lg py-0.5 text-left text-sm active:bg-surface-2" onClick={() => setEditing(s)}>
                  <span className="w-4 text-muted">{s.setIndex + 1}</span>
                  <span className="flex-1">{fmtSet(ex, s)}</span>
                  {s.rir !== undefined && <span className="text-muted">RIR {s.rir === 4 ? '4+' : s.rir}</span>}
                  <Pencil size={13} className="text-muted/60" />
                </button>
              ))}
            </div>
            <div className="mt-1 flex gap-5 text-sm font-semibold text-accent">
              <button className="flex h-11 items-center gap-1.5" onClick={() => setEditing(newSet(exId))}><Plus size={16} /> Serie</button>
              <button className="flex h-11 items-center gap-1.5" onClick={() => setPicker({ from: exId })}><ArrowLeftRight size={16} /> Era otro ejercicio</button>
            </div>
            {next?.get(exId)?.title && (
              <div className="mt-3 border-t border-line pt-3 text-[15px]"><span className="text-muted">Próxima vez · </span><b className={next.get(exId)!.kind === 'up' ? 'text-accent' : ''}>{next.get(exId)!.title}</b></div>
            )}
          </Card>
        )
      })}

      <Button variant="secondary" full onClick={() => setPicker({})}><Plus size={18} /> Añadir ejercicio que faltó</Button>
      <ExercisePicker open={!!picker} onClose={() => setPicker(null)} title={picker?.from ? '¿Qué ejercicio era?' : 'Añadir ejercicio'}
        suggestedIds={picker?.from ? exMap.get(picker.from)?.alternatives ?? [] : []} onPick={onPick} />

      {pains.length > 0 && (
        <>
          <SectionTitle>Molestias</SectionTitle>
          <List>
            {pains.map((p) => <Row key={p.id} label={`${p.location} · ${p.intensity}/10`} sub={TREND_LABEL[p.trend]} onClick={() => nav(`/pain/${p.id}`)} />)}
          </List>
        </>
      )}

      <p className="px-1 text-xs text-muted">Toca una serie para corregirla si te equivocaste al apuntarla: las estadísticas y sugerencias usan estos datos.</p>
      {editing && <EditSetSheet set={editing} ex={exMap.get(editing.exerciseId)} siblings={sets.filter((x) => x.exerciseId === editing.exerciseId)} onClose={() => setEditing(null)} />}

      <Button variant="danger" full onClick={async () => {
        if (!confirm('¿Borrar este entreno y todas sus series? No se puede deshacer.')) return
        await deleteSession(id)
        nav('/history', { replace: true })
      }}><Trash2 size={18} /> Borrar entreno</Button>
    </Page>
  )
}

function EditSetSheet({ set, ex, siblings, onClose }: { set: SetLog; ex?: Exercise; siblings: SetLog[]; onClose: () => void }) {
  const [weight, setWeight] = useState(set.weight)
  const [reps, setReps] = useState<number | undefined>(set.reps)
  const [rir, setRir] = useState(set.rir)
  const save = async () => {
    if (!reps) return
    const v = { weight: ex?.bodyweight ? undefined : weight, reps, rir }
    await (set.id ? db.sets.update(set.id, v) : db.sets.add({ ...set, ...v }))
    onClose()
  }
  const remove = async () => {
    if (!confirm('¿Borrar esta serie?')) return
    await db.sets.delete(set.id!)
    const rest = siblings.filter((x) => x.id !== set.id).sort((a, b) => a.setIndex - b.setIndex)
    await Promise.all(rest.map((x, i) => db.sets.update(x.id!, { setIndex: i })))
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title={`Serie ${set.setIndex + 1} · ${ex?.name ?? ''}`}>
      <div className="flex gap-2">
        {!ex?.bodyweight && ex && <Stepper label={weightLabel(ex)} value={weight} decimals={2} step={ex.kind === 'compound' ? 2.5 : 1} onChange={setWeight} />}
        {ex && <Stepper label={repsLabel(ex)} value={reps} onChange={setReps} />}
      </div>
      <Chips value={rir} onChange={setRir} options={[0, 1, 2, 3, 4].map((v) => ({ value: v, label: v === 4 ? 'RIR 4+' : `RIR ${v}` }))} size="sm" />
      <Button full size="lg" disabled={!reps} onClick={save}>{set.id ? 'Guardar corrección' : 'Guardar serie'}</Button>
      {set.id && <Button full variant="danger" onClick={remove}><Trash2 size={18} /> Borrar serie</Button>}
    </Sheet>
  )
}
