import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, Navigate } from 'react-router'
import { Plus, Trash2 } from 'lucide-react'
import { db } from '../db'
import { Page, Button, Banner, List, Row, Empty, SectionTitle, Card, Chips } from '../components/ui'
import { PainForm } from '../components/PainForm'
import { LineChart } from '../components/LineChart'
import { professionalAdvice, TREND_LABEL, MOMENT_LABEL } from '../lib/pain'
import { fmtDate } from '../lib/dates'
import { useExerciseMap } from '../lib/data'

export function Health() {
  const nav = useNavigate()
  const pains = useLiveQuery(() => db.pains.orderBy('date').reverse().toArray())
  const exMap = useExerciseMap()
  const checkins = useLiveQuery(() => db.checkins.orderBy('weekStart').toArray())
  const [metric, setMetric] = useState<'sleep' | 'energy' | 'recovery'>('sleep')
  if (!pains || !exMap || !checkins) return null
  const advice = professionalAdvice(pains)
  const locations = [...new Set(pains.map((p) => p.location))]

  return (
    <Page title="Salud" back subtitle="Molestias y recuperación" action={<Button size="sm" onClick={() => nav('/pain/new')}><Plus size={16} /> Molestia</Button>}>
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
      <SectionTitle action={<button className="text-sm text-accent" onClick={() => nav('/checkin')}>+ Esta semana</button>}>Sueño, energía y recuperación</SectionTitle>
      {checkins.length === 0 ? <Empty>Haz el check-in semanal (1 minuto) para ver cómo evolucionan.</Empty> : (
        <>
          {checkins.length > 1 && (
            <Card>
              <Chips size="sm" value={metric} onChange={setMetric} options={[{ value: 'sleep', label: 'Sueño' }, { value: 'energy', label: 'Energía' }, { value: 'recovery', label: 'Recuperación' }]} />
              <div className="mt-2"><LineChart height={110} points={checkins.filter((c) => c[metric]).map((c) => ({ date: c.weekStart, value: c[metric]! }))} /></div>
            </Card>
          )}
          <List>
            {[...checkins].reverse().slice(0, 8).map((c) => (
              <Row key={c.id} label={`Semana del ${fmtDate(c.weekStart, false)}`}
                sub={`Sueño ${c.sleep ?? '–'}/5 · Energía ${c.energy ?? '–'}/5 · Recuperación ${c.recovery ?? '–'}/5`}
                onClick={() => nav(`/checkin?semana=${c.weekStart}`)} />
            ))}
          </List>
        </>
      )}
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
