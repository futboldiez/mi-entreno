import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, Navigate } from 'react-router'
import { Plus, Trash2, ChevronRight, ChevronLeft as Back, Activity as ActivityIcon } from 'lucide-react'
import { db, type Activity, type ActivityType } from '../db'
import { Page, Card, Button, Banner, SectionTitle, List, Row, Empty, Field, Input, Chips, TextArea, Stat } from '../components/ui'
import { LineChart } from '../components/LineChart'
import { TrainTabs } from '../components/TrainTabs'
import { useProfile } from '../lib/data'
import { ACTIVITY_LABEL, CARDIO_STAGES, fmtPace, paceOf, stageInfo, stageReadiness } from '../lib/cardio'
import { addDays, fmtDate, startOfWeek, todayStr } from '../lib/dates'
import { fmtNum, parseNum } from '../lib/format'

export function CardioHome() {
  const nav = useNavigate()
  const profile = useProfile()
  const activities = useLiveQuery(() => db.activities.orderBy('date').toArray())
  const pains = useLiveQuery(() => db.pains.toArray())
  const [chart, setChart] = useState<'duracion' | 'ritmo' | 'distancia'>('duracion')
  if (!profile || !activities || !pains) return null

  const stage = profile.cardioStage ?? 1
  const info = stageInfo(stage)
  const ready = stageReadiness(stage, activities, pains)
  const weekStart = startOfWeek(todayStr())
  const thisWeek = activities.filter((a) => a.date >= weekStart && a.date <= addDays(weekStart, 6))
  const minutes = thisWeek.reduce((s, a) => s + a.durationMin, 0)
  const runs = activities.filter((a) => a.type === 'carrera' || a.type === 'caminata')
  const points = chart === 'duracion'
    ? activities.map((a) => ({ date: a.date, value: a.durationMin }))
    : chart === 'distancia'
      ? activities.filter((a) => a.distanceKm).map((a) => ({ date: a.date, value: a.distanceKm! }))
      : runs.filter((a) => a.type === 'carrera' && paceOf(a)).map((a) => ({ date: a.date, value: paceOf(a)! }))

  const setStage = (n: number) => db.profile.update('me', { cardioStage: n })

  return (
    <Page title="Entreno" action={<Button size="sm" onClick={() => nav('/cardio/new')}><Plus size={16} /> Actividad</Button>}>
      <TrainTabs />
      <Card>
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">Fase {stage} de {CARDIO_STAGES.length} · {info.weeks}</div>
        <div className="mt-1 text-xl font-semibold">{info.title}</div>
        <p className="mt-1 text-[15px] text-muted">{info.session}</p>
        <div className="mt-3 text-sm">{ready.done} sesiones registradas en esta fase</div>
        {ready.ready ? (
          <Banner tone="accent">Te estás adaptando bien. Puedes pasar a la fase {stage + 1} cuando quieras.</Banner>
        ) : ready.reasons.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-muted">{ready.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        )}
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="secondary" disabled={stage <= 1} onClick={() => setStage(stage - 1)}><Back size={16} /> Fase anterior</Button>
          <span className="flex-1" />
          <Button size="sm" variant={ready.ready ? 'primary' : 'secondary'} disabled={stage >= CARDIO_STAGES.length}
            onClick={() => { if (ready.ready || confirm('Aún no se cumplen las señales para avanzar. ¿Pasar de fase igualmente?')) setStage(stage + 1) }}>
            Siguiente fase <ChevronRight size={16} />
          </Button>
        </div>
      </Card>
      <p className="px-1 text-xs text-muted">Las semanas son orientativas: se avanza según tu recuperación y sin dolor. Nada de sprints ni saltos de golpe.</p>

      <div className="grid grid-cols-2 gap-3">
        <Card><Stat label="Esta semana" value={`${minutes} min`} sub={`${thisWeek.length} actividades`} /></Card>
        <Card><Stat label="Total registrado" value={activities.length} sub="actividades" /></Card>
      </div>

      <SectionTitle>Evolución</SectionTitle>
      <Card>
        <Chips size="sm" value={chart} onChange={setChart} options={[{ value: 'duracion', label: 'Duración' }, { value: 'distancia', label: 'Distancia' }, { value: 'ritmo', label: 'Ritmo carrera' }]} />
        <div className="mt-3"><LineChart points={points} unit={chart === 'duracion' ? 'min' : chart === 'distancia' ? 'km' : 'min/km'} /></div>
        {chart === 'ritmo' && <p className="mt-1 text-xs text-muted">En ritmo, más bajo = más rápido.</p>}
      </Card>

      <SectionTitle>Historial</SectionTitle>
      {activities.length === 0 ? <Empty>Sin actividades. Registra caminatas, carreras, bici o fútbol.</Empty> : (
        <List>
          {[...activities].reverse().map((a) => (
            <Row key={a.id} icon={<ActivityIcon size={18} />} label={`${ACTIVITY_LABEL[a.type]} · ${a.durationMin} min${a.distanceKm ? ` · ${fmtNum(a.distanceKm, 2)} km` : ''}`}
              sub={`${fmtDate(a.date)}${a.rpe ? ` · esfuerzo ${a.rpe}/10` : ''}${a.type === 'carrera' && paceOf(a) ? ' · ' + fmtPace(paceOf(a)) : ''}${a.stage ? ` · fase ${a.stage}` : ''}`}
              onClick={() => nav(`/cardio/${a.id}`)} />
          ))}
        </List>
      )}
    </Page>
  )
}

const RPE_HINT = ['', 'Muy suave', 'Muy suave', 'Suave', 'Cómodo', 'Moderado', 'Algo duro', 'Duro', 'Muy duro', 'Casi máximo', 'Máximo']

export function ActivityScreen() {
  const param = useParams().id
  const isNew = param === 'new'
  const nav = useNavigate()
  const existing = useLiveQuery(async () => (isNew ? null : (await db.activities.get(Number(param))) ?? null), [param])
  const profile = useProfile()
  if (existing === undefined || !profile) return null
  if (!isNew && existing === null) return <Navigate to="/cardio" replace />
  return <ActivityForm key={param} initial={existing ?? undefined} stage={profile.cardioStage ?? 1} onDone={() => nav('/cardio', { replace: true })} />
}

function ActivityForm({ initial, stage, onDone }: { initial?: Activity; stage: number; onDone: () => void }) {
  const nav = useNavigate()
  const [a, setA] = useState<Partial<Activity>>(initial ?? { date: todayStr(), type: 'caminata', stage })
  const [dur, setDur] = useState(initial?.durationMin ? String(initial.durationMin) : '')
  const [dist, setDist] = useState(initial?.distanceKm ? String(initial.distanceKm).replace('.', ',') : '')
  const [hr, setHr] = useState(initial?.avgHr ? String(initial.avgHr) : '')
  const [inPlan, setInPlan] = useState(initial ? initial.stage !== undefined : true)
  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((x) => ({ ...x, [k]: v }))

  const durationMin = parseNum(dur)
  const distanceKm = parseNum(dist)
  const pace = durationMin && distanceKm ? durationMin / distanceKm : undefined
  const planType = a.type === 'caminata' || a.type === 'carrera'

  const save = async () => {
    if (!durationMin) return
    const row: Activity = {
      ...(a as Activity), durationMin, distanceKm, avgHr: parseNum(hr),
      stage: planType && inPlan ? (initial?.stage ?? stage) : undefined,
    }
    if (row.id) await db.activities.put(row)
    else await db.activities.add(row)
    onDone()
  }

  return (
    <Page title={initial ? 'Actividad' : 'Nueva actividad'} back>
      <Field label="Tipo">
        <Chips value={a.type} onChange={(v: ActivityType) => set('type', v)} options={Object.entries(ACTIVITY_LABEL).map(([value, label]) => ({ value: value as ActivityType, label }))} />
      </Field>
      <Field label="Fecha"><Input type="date" value={a.date} onChange={(e) => set('date', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Duración (min)"><Input inputMode="numeric" value={dur} onChange={(e) => setDur(e.target.value)} placeholder="30" /></Field>
        <Field label="Distancia (km)" hint="Opcional"><Input inputMode="decimal" value={dist} onChange={(e) => setDist(e.target.value)} placeholder="4,5" /></Field>
      </div>
      {pace && <div className="px-1 text-sm text-muted">Ritmo medio: <b className="text-ink">{fmtPace(pace)}</b></div>}
      <Field label="Frecuencia cardíaca media" hint="Opcional, si tienes reloj o pulsera"><Input inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} placeholder="ppm" /></Field>
      <Field label={`Esfuerzo percibido${a.rpe ? `: ${a.rpe}/10 · ${RPE_HINT[a.rpe]}` : ''}`}>
        <Chips size="sm" value={a.rpe} onChange={(v) => set('rpe', v)} options={Array.from({ length: 10 }, (_, k) => ({ value: k + 1, label: String(k + 1) }))} />
      </Field>
      <Field label="Sensaciones">
        <Chips size="sm" value={a.feel} onChange={(v) => set('feel', v)} options={['Muy bien', 'Bien', 'Normal', 'Pesado', 'Mal'].map((x) => ({ value: x, label: x }))} />
      </Field>
      {planType && (
        <label className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
          <input type="checkbox" checked={inPlan} onChange={(e) => setInPlan(e.target.checked)} className="size-5 accent-[var(--accent)]" />
          <span className="text-sm">Cuenta para el plan de cardio (fase {initial?.stage ?? stage})</span>
        </label>
      )}
      <Field label="Observaciones"><TextArea value={a.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></Field>
      <Button variant="secondary" full onClick={() => nav('/pain/new')}>¿Alguna molestia? Regístrala</Button>
      <Button size="lg" full onClick={save} disabled={!durationMin}>Guardar</Button>
      {initial?.id && <Button variant="danger" full onClick={async () => { if (confirm('¿Borrar esta actividad?')) { await db.activities.delete(initial.id!); onDone() } }}><Trash2 size={18} /> Borrar</Button>}
    </Page>
  )
}
