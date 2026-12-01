import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useSearchParams } from 'react-router'
import { db, type CheckIn } from '../db'
import { Page, Card, Button, Field, Chips, TextArea, Stat } from '../components/ui'
import { addDays, fmtDate, startOfWeek, todayStr } from '../lib/dates'

const SCALE = [1, 2, 3, 4, 5]
const LABELS = ['Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien']

export default function CheckInScreen() {
  const [params] = useSearchParams()
  const week = params.get('semana') ?? startOfWeek(todayStr())
  const existing = useLiveQuery(async () => (await db.checkins.where('weekStart').equals(week).first()) ?? null, [week])
  const summary = useLiveQuery(async () => {
    const end = addDays(week, 6)
    const [sessions, acts, habits] = await Promise.all([
      db.sessions.where('date').between(week, end, true, true).filter((s) => s.status === 'done').count(),
      db.activities.where('date').between(week, end, true, true).count(),
      db.habits.where('date').between(week, end, true, true).toArray(),
    ])
    return { sessions, acts, fruitDays: habits.filter((h) => (h.fruit ?? 0) > 0).length, logged: habits.length }
  }, [week])
  const weights = useLiveQuery(() => db.weights.where('date').between(week, addDays(week, 6), true, true).toArray(), [week])
  if (existing === undefined || !summary || !weights) return null
  return <CheckInForm key={week + (existing?.id ?? '')} week={week} initial={existing ?? undefined} summary={summary} hasWeight={weights.length > 0} />
}

function CheckInForm({ week, initial, summary, hasWeight }: {
  week: string; initial?: CheckIn; summary: { sessions: number; acts: number; fruitDays: number; logged: number }; hasWeight: boolean
}) {
  const nav = useNavigate()
  const [c, setC] = useState<Partial<CheckIn>>(initial ?? { weekStart: week })
  const set = <K extends keyof CheckIn>(k: K, v: CheckIn[K]) => setC((x) => ({ ...x, [k]: v }))
  const save = async () => {
    const row = { ...c, weekStart: week } as CheckIn
    if (row.id) await db.checkins.put(row)
    else await db.checkins.add(row)
    nav(-1)
  }
  const scale = (k: 'sleep' | 'energy' | 'recovery', label: string) => (
    <Field label={`${label}${c[k] ? ': ' + LABELS[c[k]! - 1] : ''}`}>
      <Chips value={c[k]} onChange={(v) => set(k, v)} options={SCALE.map((v) => ({ value: v, label: String(v) }))} />
    </Field>
  )
  return (
    <Page title="Check-in semanal" back subtitle={`Semana del ${fmtDate(week, false)} al ${fmtDate(addDays(week, 6), false)}`}>
      <Card>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Gimnasio" value={summary.sessions} sub="sesiones" />
          <Stat label="Cardio" value={summary.acts} sub="actividades" />
          <Stat label="Fruta" value={`${summary.fruitDays}/7`} sub="días" />
        </div>
      </Card>
      {scale('sleep', 'Sueño')}
      {scale('energy', 'Energía')}
      {scale('recovery', 'Recuperación muscular')}
      <Field label="Observaciones"><TextArea value={c.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Estrés, exámenes, agujetas, cómo te has visto…" /></Field>
      {!hasWeight && <Button variant="secondary" full onClick={() => nav('/progress?peso=1')}>Registrar peso (opcional)</Button>}
      <Button size="lg" full onClick={save}>Guardar check-in</Button>
    </Page>
  )
}
