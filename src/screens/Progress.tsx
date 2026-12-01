import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, useSearchParams, Navigate } from 'react-router'
import { Plus, ChevronDown, Trash2, Camera } from 'lucide-react'
import { ProgressTabs } from '../components/TrainTabs'
import { db, MEASURES, type Evaluation, type MeasureKey } from '../db'
import { Page, Card, Button, SectionTitle, List, Row, Empty, Sheet, Field, Input, TextArea, Banner, Chips } from '../components/ui'
import { LineChart } from '../components/LineChart'
import { rollingAverage, useProfile, useWeightSeries } from '../lib/data'
import { creatineStarts } from '../lib/supplements'
import { fmtDate, todayStr } from '../lib/dates'
import { fmtDelta, fmtNum, parseNum } from '../lib/format'
import { MEASURE_GENERAL_TIPS, MEASURE_INFO } from '../lib/measures'

export function Progress() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const weights = useWeightSeries()
  const profile = useProfile()
  const evals = useLiveQuery(() => db.evaluations.orderBy('date').toArray())
  const creatine = useLiveQuery(async () => creatineStarts(await db.supplements.toArray()))
  const [measure, setMeasure] = useState<MeasureKey>('waist')
  const weighOpen = params.get('peso') === '1'
  if (!weights || !evals) return null

  const avg = rollingAverage(weights)
  const mPoints = evals.filter((e) => e[measure] !== undefined).map((e) => ({ date: e.date, value: e[measure]! }))
  const available = MEASURES.filter((k) => k !== 'weight' && evals.some((e) => e[k] !== undefined))

  return (
    <Page title="Progreso" action={<Button size="sm" onClick={() => nav('/evaluation/new')}><Plus size={16} /> Evaluación</Button>}>
      <ProgressTabs />
      <SectionTitle action={<button className="text-sm text-accent" onClick={() => setParams({ peso: '1' })}>+ Peso</button>}>Peso</SectionTitle>
      <Card>
        {weights.length === 0 ? <Empty>Sin registros de peso. Puedes registrarlo cuando quieras; no es obligatorio.</Empty> : (
          <>
            <div className="mb-2 flex items-baseline justify-between">
              <div><span className="tabular text-2xl font-semibold">{fmtNum(avg.at(-1)!.value)}</span> <span className="text-muted">kg · media 7 días</span></div>
            </div>
            <LineChart points={weights} trend={avg} unit="kg" markers={creatine} />
            <p className="mt-2 text-xs text-muted">La línea verde es la media móvil: el peso diario varía por agua, comida o sal; fíjate en la tendencia.</p>
            {creatine && creatine.length > 0 && (
              <p className="mt-1 text-xs text-muted"><span className="text-info">┊</span> Inicio de la creatina ({creatine.map((c) => fmtDate(c, false)).join(', ')}). Es frecuente que el peso suba algo las primeras semanas por agua dentro del músculo: no significa ganar grasa. Mira también cintura, fotos y fuerza.</p>
            )}
          </>
        )}
      </Card>

      <SectionTitle>Medidas</SectionTitle>
      <Card>
        {available.length === 0 ? <Empty>Las medidas aparecerán aquí después de tu primera evaluación.</Empty> : (
          <>
            <div className="-mx-4 mb-3 overflow-x-auto px-4"><div className="w-max">
              <Chips size="sm" value={available.includes(measure) ? measure : available[0]} onChange={setMeasure}
                options={available.map((k) => ({ value: k, label: MEASURE_INFO[k].label.replace(' (flexionado)', '') }))} />
            </div></div>
            <LineChart points={available.includes(measure) ? mPoints : evals.filter((e) => e[available[0]] !== undefined).map((e) => ({ date: e.date, value: e[available[0]]! }))} unit="cm" />
          </>
        )}
      </Card>

      <SectionTitle>Evaluaciones</SectionTitle>
      {evals.length === 0 ? <Empty>Aún no hay evaluaciones.{profile?.firstEvaluation ? ` La primera está prevista para el ${fmtDate(profile.firstEvaluation, false)}.` : ''}</Empty> : (
        <List>
          {[...evals].reverse().map((e, i, arr) => {
            const n = MEASURES.filter((k) => e[k] !== undefined).length
            return <Row key={e.id} label={fmtDate(e.date)} sub={`${n} medidas${i === arr.length - 1 ? ' · punto de partida' : ''}`} onClick={() => nav(`/evaluation/${e.id}`)} />
          })}
        </List>
      )}

      <WeighInSheet open={weighOpen} onClose={() => setParams({})} />
    </Page>
  )
}

function WeighInSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [date, setDate] = useState(todayStr())
  const [kg, setKg] = useState('')
  const recent = useLiveQuery(() => db.weights.orderBy('date').reverse().limit(5).toArray())
  const save = async () => {
    const v = parseNum(kg)
    if (!v) return
    await db.weights.add({ date, kg: v })
    setKg('')
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Registrar peso">
      <Banner>Mejor por la mañana, tras ir al baño y antes de desayunar. Opcional: registra solo cuando te venga bien.</Banner>
      <Field label="Fecha"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Peso (kg)"><Input inputMode="decimal" placeholder="p. ej. 76,2" value={kg} onChange={(e) => setKg(e.target.value)} autoFocus /></Field>
      <Button full size="lg" onClick={save} disabled={!parseNum(kg)}>Guardar</Button>
      {recent && recent.length > 0 && (
        <List>
          {recent.map((w) => (
            <div key={w.id} className="flex items-center px-4 py-2.5 text-sm">
              <span className="flex-1">{fmtDate(w.date)}</span>
              <span className="tabular mr-3">{fmtNum(w.kg)} kg</span>
              <button aria-label="Borrar" className="text-muted" onClick={() => db.weights.delete(w.id!)}><Trash2 size={16} /></button>
            </div>
          ))}
        </List>
      )}
    </Sheet>
  )
}

export function EvaluationForm() {
  const param = useParams().id
  const isNew = param === 'new'
  const nav = useNavigate()
  const existing = useLiveQuery(async () => (isNew ? null : (await db.evaluations.get(Number(param))) ?? null), [param])
  const all = useLiveQuery(() => db.evaluations.orderBy('date').toArray())
  if (existing === undefined || !all) return null
  if (!isNew && existing === null) return <Navigate to="/progress" replace />
  return <EvaluationEditor key={param} initial={existing ?? undefined} all={all} onDone={() => nav('/progress', { replace: true })} />
}

function EvaluationEditor({ initial, all, onDone }: { initial?: Evaluation; all: Evaluation[]; onDone: () => void }) {
  const nav = useNavigate()
  const [date, setDate] = useState(initial?.date ?? todayStr())
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(MEASURES.map((k) => [k, initial?.[k] !== undefined ? String(initial[k]).replace('.', ',') : ''])))
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [guide, setGuide] = useState<MeasureKey | null>(null)

  const others = all.filter((e) => e.id !== initial?.id && e.date < date)
  const prev = others.at(-1)
  const first = all.filter((e) => e.id !== initial?.id)[0]

  const save = async () => {
    const row: Evaluation = { date, notes: notes.trim() || undefined }
    for (const k of MEASURES) { const v = parseNum(vals[k]); if (v !== undefined) row[k] = v }
    if (initial?.id) await db.evaluations.put({ ...row, id: initial.id })
    else await db.evaluations.add(row)
    onDone()
  }

  return (
    <Page title={initial ? 'Evaluación' : 'Nueva evaluación'} back>
      <Banner>
        <ul className="list-disc space-y-0.5 pl-4">{MEASURE_GENERAL_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
      </Banner>
      <Field label="Fecha"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>

      <List>
        {MEASURES.map((k) => {
          const info = MEASURE_INFO[k]
          const v = parseNum(vals[k])
          const dPrev = v !== undefined && prev?.[k] !== undefined ? v - prev[k]! : undefined
          const dFirst = v !== undefined && first?.[k] !== undefined && first.date < date ? v - first[k]! : undefined
          return (
            <div key={k} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <button className="flex min-w-0 flex-1 items-center gap-1 text-left" onClick={() => setGuide(guide === k ? null : k)}>
                  <span className="truncate">{info.label}</span>
                  <ChevronDown size={16} className={`shrink-0 text-muted transition ${guide === k ? 'rotate-180' : ''}`} />
                </button>
                <div className="flex w-32 items-center gap-1.5">
                  <Input inputMode="decimal" className="h-11 text-right" placeholder="—" value={vals[k]} onChange={(e) => setVals((x) => ({ ...x, [k]: e.target.value }))} />
                  <span className="w-6 text-sm text-muted">{info.unit}</span>
                </div>
              </div>
              {guide === k && <p className="mt-2 text-sm leading-snug text-muted">{info.guide}</p>}
              {(dPrev !== undefined || dFirst !== undefined) && (
                <div className="tabular mt-1 text-right text-xs text-muted">
                  {dPrev !== undefined && <>vs anterior {fmtDelta(dPrev, info.unit)}</>}
                  {dPrev !== undefined && dFirst !== undefined && ' · '}
                  {dFirst !== undefined && <>vs inicio {fmtDelta(dFirst, info.unit)}</>}
                </div>
              )}
            </div>
          )
        })}
      </List>
      <Field label="Observaciones"><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cómo te ves y te sientes, condiciones de la medición…" /></Field>
      <Button variant="secondary" full onClick={() => nav(`/photos/session?fecha=${date}`)}><Camera size={18} /> Fotos de esta fecha</Button>
      <p className="-mt-1 px-1 text-xs text-muted">Opcional. Se guardan solo en este dispositivo y no se analizan.</p>
      <Button size="lg" full onClick={save}>Guardar evaluación</Button>
      {initial?.id && (
        <Button variant="danger" full onClick={async () => { if (confirm('¿Borrar esta evaluación?')) { await db.evaluations.delete(initial.id!); onDone() } }}>
          <Trash2 size={18} /> Borrar
        </Button>
      )}
    </Page>
  )
}
