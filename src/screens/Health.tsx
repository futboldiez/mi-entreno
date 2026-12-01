import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, Navigate } from 'react-router'
import { Plus, Trash2 } from 'lucide-react'
import { db } from '../db'
import { Page, Button, Banner, List, Row, Empty, SectionTitle, Card } from '../components/ui'
import { PainForm } from '../components/PainForm'
import { LineChart } from '../components/LineChart'
import { professionalAdvice, TREND_LABEL, MOMENT_LABEL } from '../lib/pain'
import { fmtDate } from '../lib/dates'
import { useExerciseMap } from '../lib/data'

export function Health() {
  const nav = useNavigate()
  const pains = useLiveQuery(() => db.pains.orderBy('date').reverse().toArray())
  const exMap = useExerciseMap()
  if (!pains || !exMap) return null
  const advice = professionalAdvice(pains)
  const locations = [...new Set(pains.map((p) => p.location))]

  return (
    <Page title="Salud" subtitle="Molestias y recuperación" action={<Button size="sm" onClick={() => nav('/pain/new')}><Plus size={16} /> Molestia</Button>}>
      {advice.length > 0 && (
        <Banner tone="warn">
          <b>Recomendación: valoración profesional.</b>
          <ul className="mt-1 list-disc pl-4">{advice.map((a) => <li key={a.location}>{a.location}: {a.reason}</li>)}</ul>
          <p className="mt-1">La app no diagnostica. Mientras tanto, no subas cargas en los ejercicios relacionados.</p>
        </Banner>
      )}
      <Banner>
        Prioridades actuales: remos con apoyo, core tolerable (bird dog, dead bug, Pallof, plancha lateral) y readaptación progresiva. Evita lo que reproduzca el dolor.
      </Banner>

      {locations.map((loc) => {
        const pts = pains.filter((p) => p.location === loc).map((p) => ({ date: p.date, value: p.intensity })).reverse()
        if (pts.length < 2) return null
        return (
          <Card key={loc}>
            <div className="mb-1 text-sm text-muted">Evolución · {loc} (0–10)</div>
            <LineChart points={pts} height={110} />
          </Card>
        )
      })}

      <SectionTitle>Registro</SectionTitle>
      {pains.length === 0 ? <Empty>Sin molestias registradas.</Empty> : (
        <List>
          {pains.map((p) => (
            <Row key={p.id} label={`${p.location} · ${p.intensity}/10`}
              sub={`${fmtDate(p.date)} · ${TREND_LABEL[p.trend]} · ${MOMENT_LABEL[p.moment]}${p.exerciseId ? ' · ' + (exMap.get(p.exerciseId)?.name ?? '') : ''}`}
              onClick={() => nav(`/pain/${p.id}`)} />
          ))}
        </List>
      )}
      <p className="px-1 text-xs text-muted">Sueño, energía y recuperación semanal llegarán con los check-ins semanales.</p>
    </Page>
  )
}

export function PainScreen() {
  const param = useParams().id
  const nav = useNavigate()
  const isNew = param === 'new'
  const pain = useLiveQuery(async () => (isNew ? null : (await db.pains.get(Number(param))) ?? null), [param])
  if (pain === undefined) return null
  if (!isNew && pain === null) return <Navigate to="/health" replace />
  return (
    <Page title={isNew ? 'Nueva molestia' : 'Molestia'} back>
      <PainForm initial={pain ?? undefined} onSaved={() => nav(-1)} />
      {pain?.id && (
        <Button variant="danger" full onClick={async () => { if (confirm('¿Borrar este registro?')) { await db.pains.delete(pain.id!); nav(-1) } }}>
          <Trash2 size={18} /> Borrar
        </Button>
      )}
      {isNew && <p className="px-1 text-xs text-muted">Si la molestia continúa, registra otra entrada otro día con su evolución: así se ve la tendencia.</p>}
    </Page>
  )
}
