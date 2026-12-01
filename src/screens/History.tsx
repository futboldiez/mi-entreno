import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, Navigate } from 'react-router'
import { Trash2 } from 'lucide-react'
import { db } from '../db'
import { Page, List, Row, Empty, Card, Stat, Button, SectionTitle } from '../components/ui'
import { fmtDate, fmtDuration } from '../lib/dates'
import { deleteSession, useExerciseMap } from '../lib/data'
import { fmtSet } from '../lib/sets'
import { TREND_LABEL } from '../lib/pain'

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

export function SessionDetail() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const session = useLiveQuery(() => db.sessions.get(id).then((s) => s ?? null), [id])
  const sets = useLiveQuery(() => db.sets.where('sessionId').equals(id).sortBy('completedAt'), [id])
  const pains = useLiveQuery(() => db.pains.where('sessionId').equals(id).toArray(), [id])
  const exMap = useExerciseMap()
  if (session === undefined || !sets || !exMap || !pains) return null
  if (session === null) return <Navigate to="/history" replace />
  if (session.status === 'active') return <Navigate to={`/session/${id}`} replace />

  const order: string[] = []
  for (const it of session.items) if (!order.includes(it.exerciseId)) order.push(it.exerciseId)
  for (const s of sets) if (!order.includes(s.exerciseId)) order.push(s.exerciseId)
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
        {session.readaptation && <p className="mt-2 text-xs text-muted">Sesión de readaptación</p>}
      </Card>

      {order.map((exId) => {
        const ex = exMap.get(exId)
        const list = sets.filter((s) => s.exerciseId === exId).sort((a, b) => a.setIndex - b.setIndex)
        if (list.length === 0) return null
        const item = session.items.find((i) => i.exerciseId === exId)
        return (
          <Card key={exId} onClick={() => nav(`/exercise/${exId}`)}>
            <div className="font-semibold">{ex?.name ?? exId}</div>
            {item?.originalId && <div className="text-xs text-muted">Sustituye a {exMap.get(item.originalId)?.name}</div>}
            <div className="mt-2 space-y-1">
              {list.map((s) => (
                <div key={s.id} className="tabular flex gap-3 text-sm">
                  <span className="w-4 text-muted">{s.setIndex + 1}</span>
                  <span className="flex-1">{fmtSet(ex, s)}</span>
                  {s.rir !== undefined && <span className="text-muted">RIR {s.rir === 4 ? '4+' : s.rir}</span>}
                </div>
              ))}
            </div>
          </Card>
        )
      })}

      {pains.length > 0 && (
        <>
          <SectionTitle>Molestias</SectionTitle>
          <List>
            {pains.map((p) => <Row key={p.id} label={`${p.location} · ${p.intensity}/10`} sub={TREND_LABEL[p.trend]} onClick={() => nav(`/pain/${p.id}`)} />)}
          </List>
        </>
      )}

      <Button variant="danger" full onClick={async () => {
        if (!confirm('¿Borrar este entreno y todas sus series? No se puede deshacer.')) return
        await deleteSession(id)
        nav('/history', { replace: true })
      }}><Trash2 size={18} /> Borrar entreno</Button>
    </Page>
  )
}
