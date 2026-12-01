import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, Navigate } from 'react-router'
import Dexie from 'dexie'
import { Search, Trash2 } from 'lucide-react'
import { db, type SetLog } from '../db'
import { Page, List, Row, Input, Chips, Card, SectionTitle, Banner, Button } from '../components/ui'
import { LineChart } from '../components/LineChart'
import { MUSCLES } from '../components/ExercisePicker'
import { useExerciseMap } from '../lib/data'
import { fmtDate } from '../lib/dates'
import { fmtSetsCompact, fmtRest } from '../lib/sets'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const KIND = { compound: 'Compuesto', isolation: 'Aislamiento', stability: 'Estabilidad' }

export function Library() {
  const nav = useNavigate()
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray())
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string>('Todos')
  const list = useMemo(() => (exercises ?? []).filter((e) =>
    (muscle === 'Todos' || e.primary.includes(muscle)) && (!q || norm(e.name).includes(norm(q)))), [exercises, q, muscle])
  return (
    <Page title="Ejercicios" back>
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" />
      </div>
      <div className="-mx-4 overflow-x-auto px-4 pb-1">
        <div className="w-max"><Chips size="sm" value={muscle} onChange={setMuscle} options={['Todos', ...MUSCLES].map((m) => ({ value: m, label: m }))} /></div>
      </div>
      <List>
        {list.map((e) => <Row key={e.id} label={e.name} sub={e.primary.join(', ') + (e.custom ? ' · propio' : '')} onClick={() => nav(`/exercise/${e.id}`)} />)}
      </List>
    </Page>
  )
}

export function ExerciseDetail() {
  const id = useParams().id!
  const nav = useNavigate()
  const exMap = useExerciseMap()
  const history = useLiveQuery(async () => {
    const sets = await db.sets.where('[exerciseId+completedAt]').between([id, Dexie.minKey], [id, Dexie.maxKey]).toArray()
    const bySession = new Map<number, SetLog[]>()
    for (const s of sets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s])
    const sessions = await db.sessions.bulkGet([...bySession.keys()])
    return sessions
      .filter((s) => s && s.status === 'done')
      .map((s) => ({ session: s!, sets: bySession.get(s!.id!)!.sort((a, b) => a.setIndex - b.setIndex) }))
      .sort((a, b) => a.session.date.localeCompare(b.session.date))
  }, [id])
  if (!exMap || !history) return null
  const ex = exMap.get(id)
  if (!ex) return <Navigate to="/library" replace />

  const usesWeight = !ex.bodyweight
  const chart = history.map((h) => ({
    date: h.session.date,
    value: usesWeight
      ? (ex.assisted ? Math.min(...h.sets.map((s) => s.weight ?? 0)) : Math.max(...h.sets.map((s) => s.weight ?? 0)))
      : Math.max(...h.sets.map((s) => s.reps)),
  }))
  const repsChart = history.map((h) => ({ date: h.session.date, value: h.sets.reduce((a, s) => a + s.reps, 0) }))

  const Section = ({ title, items }: { title: string; items: string[] }) => items.length ? (
    <Card>
      <div className="mb-2 font-semibold">{title}</div>
      <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-snug">{items.map((c, i) => <li key={i}>{c}</li>)}</ul>
    </Card>
  ) : null

  return (
    <Page title={ex.name} back subtitle={`${KIND[ex.kind]} · descanso ${fmtRest(ex.restSec)}`}>
      <Card>
        <div className="text-sm text-muted">Principales</div>
        <div className="font-medium">{ex.primary.join(', ')}</div>
        {ex.secondary.length > 0 && <><div className="mt-2 text-sm text-muted">Secundarios</div><div>{ex.secondary.join(', ')}</div></>}
      </Card>
      {ex.warnings.length > 0 && <Banner tone="warn">{ex.warnings.join(' ')}</Banner>}
      <Section title="Técnica" items={ex.cues} />
      <Section title="Errores habituales" items={ex.mistakes} />

      {ex.alternatives.length > 0 && (
        <>
          <SectionTitle>Alternativas</SectionTitle>
          <List>{ex.alternatives.map((a) => exMap.get(a) && <Row key={a} label={exMap.get(a)!.name} onClick={() => nav(`/exercise/${a}`)} />)}</List>
        </>
      )}

      <SectionTitle>Progresión</SectionTitle>
      <Card>
        <div className="mb-1 text-sm text-muted">{usesWeight ? (ex.assisted ? 'Asistencia mínima por sesión (kg, menos es mejor)' : 'Peso máximo por sesión (kg)') : `Mejor serie (${ex.unit === 'seconds' ? 's' : 'reps'})`}</div>
        <LineChart points={chart} unit={usesWeight ? 'kg' : ''} />
        {usesWeight && history.length > 1 && <>
          <div className="mb-1 mt-3 text-sm text-muted">Repeticiones totales por sesión</div>
          <LineChart points={repsChart} height={110} />
        </>}
      </Card>

      {history.length > 0 && (
        <List>
          {[...history].reverse().map((h) => (
            <Row key={h.session.id} label={fmtSetsCompact(ex, h.sets)} sub={`${fmtDate(h.session.date)} · ${h.session.dayName}${h.sets.some((s) => s.rir !== undefined) ? ' · RIR ' + h.sets.map((s) => s.rir ?? '–').join('/') : ''}`}
              onClick={() => nav(`/history/${h.session.id}`)} />
          ))}
        </List>
      )}

      {ex.custom && (
        <Button variant="danger" full onClick={async () => {
          const used = await db.sets.where('exerciseId').equals(ex.id).count()
          if (used) return alert('Tiene series registradas; no se puede borrar.')
          if (!confirm('¿Borrar este ejercicio propio?')) return
          await db.exercises.delete(ex.id)
          nav('/library', { replace: true })
        }}><Trash2 size={18} /> Borrar ejercicio</Button>
      )}
    </Page>
  )
}
