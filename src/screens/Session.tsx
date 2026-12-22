import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Check, ChevronDown, Info, Plus, Repeat, Trash2, Activity, X, Flag, Timer } from 'lucide-react'
import { db, type Exercise, type SessionItem, type SetLog } from '../db'
import { Button, Card, Chips, Field, Sheet, Stepper, TextArea, Banner, Page } from '../components/ui'
import { ExercisePicker } from '../components/ExercisePicker'
import { PainForm } from '../components/PainForm'
import { RestTimerBar, useRestTimer } from '../components/RestTimer'
import { useExerciseMap, deleteSession } from '../lib/data'
import { blockingPain, lastResult, suggest, targetSetsFor } from '../lib/progression'
import { fmtSet, fmtSetsCompact, fmtTarget, repsLabel, weightLabel, fmtRest } from '../lib/sets'
import { fmtDate, fmtDuration, nowIso } from '../lib/dates'
import { enviarALifeOS } from '../lib/lifeos'

export default function SessionScreen() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const session = useLiveQuery(() => db.sessions.get(id).then((s) => s ?? null), [id])
  const sets = useLiveQuery(() => db.sets.where('sessionId').equals(id).toArray(), [id])
  const exMap = useExerciseMap()
  const [open, setOpen] = useState<number | null>(null)
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'swap'; idx: number } | null>(null)
  const [painFor, setPainFor] = useState<string | null | undefined>(undefined)
  const [finishing, setFinishing] = useState(false)
  const [celebrate, setCelebrate] = useState<{ name: string; ms: number; sets: number }>()
  const [, tick] = useState(0)
  const [autoOpened, setAutoOpened] = useState(false)

  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000)
    return () => clearInterval(t)
  }, [])

  const byEx = useMemo(() => {
    const m = new Map<string, SetLog[]>()
    for (const s of sets ?? []) m.set(s.exerciseId, [...(m.get(s.exerciseId) ?? []), s])
    for (const list of m.values()) list.sort((a, b) => a.setIndex - b.setIndex)
    return m
  }, [sets])

  // Abre automáticamente el primer ejercicio sin completar.
  useEffect(() => {
    if (!session || !sets || autoOpened) return
    const idx = session.items.findIndex((it) => (byEx.get(it.exerciseId)?.length ?? 0) < targetSetsFor(it.sets, session.readaptation))
    setOpen(idx === -1 ? null : idx)
    setAutoOpened(true)
  }, [session, sets, byEx, autoOpened])

  if (session === undefined || !exMap || !sets) return null
  if (session === null) return <Navigate to="/" replace />
  if (celebrate) return <Celebration {...celebrate} onContinue={() => nav(`/history/${id}`, { replace: true })} />
  if (session.status === 'done') return <Navigate to={`/history/${id}`} replace />

  const updateItems = (items: SessionItem[]) => db.sessions.update(id, { items })

  const advance = (idx: number) => {
    const next = session.items.findIndex((it, i) => i > idx && (byEx.get(it.exerciseId)?.length ?? 0) < targetSetsFor(it.sets, session.readaptation))
    setOpen(next === -1 ? null : next)
  }

  const totalTarget = session.items.reduce((s, it) => s + targetSetsFor(it.sets, session.readaptation), 0)
  const totalDone = session.items.reduce((s, it) => s + Math.min(byEx.get(it.exerciseId)?.length ?? 0, targetSetsFor(it.sets, session.readaptation)), 0)

  return (
    <div className="pb-24">
      <Page title={session.dayName} back="/" subtitle={`${fmtDuration(Date.now() - new Date(session.startedAt).getTime())} · ${totalDone} de ${totalTarget} series`}
        action={<Button size="sm" onClick={() => setFinishing(true)}><Flag size={16} /> Terminar</Button>}>
        <div className="flex gap-[3px]" role="progressbar" aria-label="Series hechas" aria-valuemin={0} aria-valuemax={totalTarget} aria-valuenow={totalDone}>
          {Array.from({ length: totalTarget }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < totalDone ? 'bg-accent-fill' : 'bg-surface-2'}`} />
          ))}
        </div>
        {session.readaptation && (
          <Banner tone="accent">Readaptación: máximo 2 series, 3–4 RIR, técnica primero.</Banner>
        )}
        {session.items.length === 0 && <Banner>Sesión libre: añade los ejercicios que vayas haciendo.</Banner>}

        {session.items.map((item, idx) => {
          const ex = exMap.get(item.exerciseId)
          if (!ex) return null
          const done = byEx.get(item.exerciseId) ?? []
          const target = targetSetsFor(item.sets, session.readaptation)
          const complete = done.length >= target
          const isOpen = open === idx
          return (
            <Card key={idx + item.exerciseId} className={isOpen ? 'border-accent/60' : ''}>
              <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(isOpen ? null : idx)}>
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${complete ? 'bg-accent-fill text-accent-ink' : 'bg-surface-2 text-muted'}`}>
                  {complete ? <Check size={16} /> : idx + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold">{ex.name}</span>
                  <span className="block text-sm text-muted">
                    {fmtTarget(ex, item, target)} · {done.length}/{Math.max(target, done.length)}
                    {item.originalId && ' · sustituido'}
                  </span>
                </span>
                <ChevronDown size={20} className={`shrink-0 text-muted transition-transform duration-200 ease-[var(--ease-out)] ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <ExerciseLogger
                  key={ex.id}
                  ex={ex}
                  item={item}
                  target={target}
                  done={done}
                  sessionId={id}
                  readaptation={session.readaptation}
                  onComplete={() => advance(idx)}
                  onSwap={() => setPicker({ mode: 'swap', idx })}
                  onPain={() => setPainFor(ex.id)}
                  onInfo={() => nav(`/exercise/${ex.id}`)}
                  onRemove={async () => {
                    if (done.length && !confirm('Este ejercicio tiene series registradas. ¿Quitarlo y borrar esas series?')) return
                    await db.sets.where('sessionId').equals(id).filter((s) => s.exerciseId === ex.id).delete()
                    await updateItems(session.items.filter((_, i) => i !== idx))
                    setOpen(null)
                  }}
                />
              )}
            </Card>
          )
        })}

        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setPicker({ mode: 'add' })}><Plus size={18} /> Ejercicio</Button>
          <Button variant="secondary" onClick={() => setPainFor(null)}><Activity size={18} /> Molestia</Button>
        </div>
      </Page>

      <RestTimerBar />

      <ExercisePicker
        open={!!picker}
        onClose={() => setPicker(null)}
        title={picker?.mode === 'swap' ? 'Sustituir ejercicio' : 'Añadir ejercicio'}
        suggestedIds={picker?.mode === 'swap' ? (exMap.get(session.items[picker.idx]?.originalId ?? session.items[picker.idx]?.exerciseId)?.alternatives ?? []) : []}
        onPick={async (newId) => {
          if (!picker) return
          if (session.items.some((it, i) => it.exerciseId === newId && !(picker.mode === 'swap' && i === picker.idx))) {
            alert('Ese ejercicio ya está en la sesión: añade las series ahí.')
            setOpen(session.items.findIndex((it) => it.exerciseId === newId))
            return
          }
          if (picker.mode === 'add') {
            await updateItems([...session.items, { exerciseId: newId, sets: 3, repMin: 8, repMax: 12 }])
            setOpen(session.items.length)
          } else {
            const items = session.items.map((it, i) => i === picker.idx ? { ...it, exerciseId: newId, originalId: it.originalId ?? it.exerciseId } : it)
            await updateItems(items)
          }
        }}
      />

      <Sheet open={painFor !== undefined} onClose={() => setPainFor(undefined)} title="Registrar molestia">
        {painFor !== undefined && (
          <PainForm initial={{ exerciseId: painFor ?? undefined, sessionId: id, date: session.date }} onSaved={() => setPainFor(undefined)} onCancel={() => setPainFor(undefined)} />
        )}
      </Sheet>

      <FinishSheet open={finishing} onClose={() => setFinishing(false)} sessionId={id} startedAt={session.startedAt} setCount={sets.length}
        onDone={() => setCelebrate({ name: session.dayName, ms: Date.now() - new Date(session.startedAt).getTime(), sets: sets.length })} onDiscard={async () => { await deleteSession(id); nav('/', { replace: true }) }} />
    </div>
  )
}

function ExerciseLogger({ ex, item, target, done, sessionId, readaptation, onComplete, onSwap, onPain, onInfo, onRemove }: {
  ex: Exercise; item: SessionItem; target: number; done: SetLog[]; sessionId: number; readaptation: boolean
  onComplete: () => void; onSwap: () => void; onPain: () => void; onInfo: () => void; onRemove: () => void
}) {
  const timer = useRestTimer()
  const info = useLiveQuery(async () => ({
    last: await lastResult(ex.id, sessionId),
    pain: await blockingPain(ex.id),
  }), [ex.id, sessionId])

  const nextIdx = done.length
  const prevSet = done.at(-1)
  const lastSameSet = info?.last?.sets[nextIdx] ?? info?.last?.sets.at(-1)
  const [weight, setWeight] = useState<number | undefined>(undefined)
  const [reps, setReps] = useState<number | undefined>(undefined)
  const [rir, setRir] = useState<number | undefined>(undefined)
  const [touched, setTouched] = useState(false)

  // Rellena con la serie anterior de hoy o con la última sesión.
  useEffect(() => {
    if (touched || info === undefined) return
    setWeight(prevSet?.weight ?? lastSameSet?.weight)
    setReps(prevSet?.reps ?? lastSameSet?.reps ?? item.repMin)
    setRir(prevSet?.rir ?? (readaptation ? 3 : 2))
  }, [info, prevSet, lastSameSet, item.repMin, readaptation, touched])

  if (info === undefined) return <div className="h-40" />

  const sug = suggest({ ex, item, targetSets: target, last: info.last, pain: info.pain, readaptation })
  const sugTone = sug.kind === 'pain' ? 'warn' : sug.kind === 'up' ? 'accent' : 'info'

  const save = async () => {
    if (reps === undefined || reps <= 0) return
    // Evita que un error de tecleo (100 en vez de 10) ensucie estadísticas y sugerencias.
    const ref = [...done, ...(info.last?.sets ?? [])].map((s) => s.weight).filter((w): w is number => w !== undefined)
    const refMax = ref.length ? Math.max(...ref) : undefined
    const odd = (!ex.bodyweight && weight !== undefined && refMax !== undefined && refMax > 0 && (weight > refMax * 1.5 + 5 || weight < refMax * 0.4))
      || reps > (ex.unit === 'seconds' ? 600 : 50)
    if (odd && !confirm(`¿Es correcto? ${!ex.bodyweight && weight !== undefined ? `${String(weight).replace('.', ',')} kg × ` : ''}${reps}${refMax !== undefined && !ex.bodyweight ? ` (la referencia era ${String(refMax).replace('.', ',')} kg)` : ''}`)) return
    await db.sets.add({
      sessionId, exerciseId: ex.id, setIndex: nextIdx,
      weight: ex.bodyweight ? undefined : weight, reps, rir,
      restSec: ex.restSec, completedAt: nowIso(),
    })
    setTouched(false)
    timer.start(ex.restSec, ex.name)
    // Con series opcionales (2–3) no salta al siguiente ejercicio hasta la última: así puedes hacerla o pasar tú.
    const last = !readaptation && item.setsMax ? Math.max(target, item.setsMax) : target
    if (nextIdx + 1 >= last) onComplete()
  }

  const rirOptions = [0, 1, 2, 3, 4].map((v) => ({ value: v, label: v === 4 ? '4+' : String(v) }))

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl bg-surface-2 p-3 text-sm">
        <div className="text-muted">
          {info.last ? <>Última vez · {fmtDate(info.last.date)}</> : 'Sin registros anteriores'}
        </div>
        {info.last && <div className="tabular mt-0.5 font-medium">{fmtSetsCompact(ex, info.last.sets)}{info.last.sets.some((s) => s.rir !== undefined) && <span className="text-muted"> · RIR {info.last.sets.map((s) => s.rir ?? '–').join('/')}</span>}</div>}
        <div className="mt-1 flex items-center gap-1.5 text-muted"><Timer size={14} /> Descanso {fmtRest(ex.restSec)}</div>
      </div>
      <Banner tone={sugTone}>{sug.text}</Banner>
      {item.note && !readaptation && <p className="px-1 text-sm font-semibold text-accent">{item.note}</p>}

      {done.length > 0 && (
        <div className="divide-y divide-line overflow-hidden rounded-2xl bg-surface-2">
          {done.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="w-5 text-sm text-muted">{s.setIndex + 1}</span>
              <span className="tabular font-narrow flex-1 text-[17px] font-bold">{fmtSet(ex, s)}</span>
              {s.rir !== undefined && <span className="text-sm text-muted">RIR {s.rir === 4 ? '4+' : s.rir}</span>}
              <button aria-label="Borrar serie" className="grid size-8 place-items-center text-muted" onClick={async () => {
                await db.sets.delete(s.id!)
                // Reindexa las series restantes para mantener el orden.
                const rest = done.filter((d) => d.id !== s.id)
                await Promise.all(rest.map((d, i) => db.sets.update(d.id!, { setIndex: i })))
              }}><X size={16} /></button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        {!ex.bodyweight && (
          <Stepper label={weightLabel(ex)} value={weight} decimals={2} step={ex.kind === 'compound' ? 2.5 : 1}
            onChange={(v) => { setTouched(true); setWeight(v) }} />
        )}
        <Stepper label={repsLabel(ex)} value={reps} step={1} onChange={(v) => { setTouched(true); setReps(v) }} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
          <span>RIR · repeticiones que te quedaban</span>
          <a href="#/rir" className="text-accent">¿Qué es?</a>
        </div>
        <Chips value={rir} onChange={(v) => { setTouched(true); setRir(v) }} options={rirOptions} />
      </div>
      <Button size="lg" full onClick={save} disabled={!reps}>
        <Check size={20} /> Guardar serie {nextIdx + 1}{nextIdx + 1 > target ? ' (extra)' : ''}
      </Button>

      <div className="grid grid-cols-4 gap-1 text-xs">
        {[
          { label: 'Sustituir', icon: Repeat, onClick: onSwap, disabled: done.length > 0 },
          { label: 'Molestia', icon: Activity, onClick: onPain },
          { label: 'Técnica', icon: Info, onClick: onInfo },
          { label: 'Quitar', icon: Trash2, onClick: onRemove },
        ].map(({ label, icon: Icon, onClick, disabled }) => (
          <button key={label} onClick={onClick} disabled={disabled}
            className="press flex flex-col items-center gap-1 rounded-2xl py-2 text-muted disabled:opacity-30">
            <Icon size={18} />{label}
          </button>
        ))}
      </div>
    </div>
  )
}

function FinishSheet({ open, onClose, sessionId, startedAt, setCount, onDone, onDiscard }: {
  open: boolean; onClose: () => void; sessionId: number; startedAt: string; setCount: number; onDone: () => void; onDiscard: () => void
}) {
  const [energy, setEnergy] = useState<number>()
  const [difficulty, setDifficulty] = useState<number>()
  const [notes, setNotes] = useState('')
  const timer = useRestTimer()
  const finish = async () => {
    await db.sessions.update(sessionId, { status: 'done', endedAt: nowIso(), energy, difficulty, notes: notes.trim() || undefined })
    timer.stop()
    void enviarALifeOS()
    onDone()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Terminar entreno">
      <div className="text-sm text-muted">Duración: {fmtDuration(Date.now() - new Date(startedAt).getTime())} · {setCount} {setCount === 1 ? 'serie registrada' : 'series registradas'}</div>
      {setCount === 0 ? (
        <>
          <Banner tone="warn">No has registrado ninguna serie.</Banner>
          <Button variant="danger" full onClick={onDiscard}>Descartar sesión</Button>
        </>
      ) : (
        <>
          <Field label="Nivel de energía">
            <Chips value={energy} onChange={setEnergy} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: ['Muy baja', 'Baja', 'Normal', 'Buena', 'Muy buena'][v - 1] }))} size="sm" />
          </Field>
          <Field label="Dificultad de la sesión (1–10)">
            <Chips value={difficulty} onChange={setDifficulty} options={Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} size="sm" />
          </Field>
          <Field label="Observaciones"><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sensaciones, máquinas ocupadas, técnica…" /></Field>
          <Button size="lg" full onClick={finish}><Check size={20} /> Guardar entreno</Button>
          <button className="w-full py-2 text-sm text-danger" onClick={() => { if (confirm('¿Descartar la sesión y borrar sus series?')) onDiscard() }}>Descartar sesión</button>
        </>
      )}
    </Sheet>
  )
}

/** Momento de cierre (solo al terminar un entreno): el sello cae una vez y sigues cuando quieras. */
function Celebration({ name, ms, sets, onContinue }: { name: string; ms: number; sets: number; onContinue: () => void }) {
  const go = useRef(onContinue)
  go.current = onContinue
  useEffect(() => {
    const t = setTimeout(() => go.current(), 2600)
    return () => clearTimeout(t)
  }, [])
  return (
    <button onClick={onContinue} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-bg px-8 text-center">
      <span className="stamp font-display rounded-[20px] border-[5px] border-accent px-6 pt-4 pb-3 text-[84px] text-accent">Hecho</span>
      <span>
        <span className="font-display block text-[34px]">{name}</span>
        <span className="tabular mt-2 block text-[17px] text-muted">{fmtDuration(ms)} · {sets} {sets === 1 ? 'serie' : 'series'}</span>
      </span>
      <span className="text-sm text-muted">Toca para ver el resumen</span>
    </button>
  )
}
