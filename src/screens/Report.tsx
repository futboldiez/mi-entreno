import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useSearchParams } from 'react-router'
import { Activity, Camera, ChevronLeft, ChevronRight, ClipboardList, Dumbbell, Flag, HeartPulse, ListChecks, Ruler, Share2 } from 'lucide-react'
import { db } from '../db'
import { Page, Card, SectionTitle, Empty, Stat, Button, List, Row, Banner } from '../components/ui'
import { ProgressTabs } from '../components/TrainTabs'
import { useExerciseMap, useProfile } from '../lib/data'
import { buildReport, buildTimeline, monthLabel, monthOf, reportText, shiftMonth, type ReportData, type TimelineEvent } from '../lib/report'
import { fmtDate, todayStr } from '../lib/dates'
import { fmtDelta, fmtNum } from '../lib/format'

function useReportData(): ReportData | undefined {
  const exMap = useExerciseMap()
  const rest = useLiveQuery(async () => {
    const [sessions, sets, activities, evaluations, weights, habits, checkins, pains, photos, routines] = await Promise.all([
      db.sessions.toArray(), db.sets.toArray(), db.activities.toArray(), db.evaluations.toArray(), db.weights.toArray(),
      db.habits.toArray(), db.checkins.toArray(), db.pains.toArray(), db.photos.toArray(), db.routines.toArray(),
    ])
    return { sessions, sets, activities, evaluations, weights, habits, checkins, pains, routines, photos: photos.map((p) => ({ date: p.date, kind: p.kind })) }
  })
  return exMap && rest ? { ...rest, exMap } : undefined
}

export function ReportScreen() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const data = useReportData()
  const [msg, setMsg] = useState<string>()
  const today = todayStr()
  const current = monthOf(today)
  const month = /^\d{4}-\d{2}$/.test(params.get('mes') ?? '') && params.get('mes')! <= current ? params.get('mes')! : current
  if (!data) return null

  const rep = buildReport(month, data, today)
  const go = (n: number) => setParams({ mes: shiftMonth(month, n) }, { replace: true })
  const empty = !rep.gym.sessions && !rep.cardio.count && !rep.measures.length && !rep.weight && !rep.habit && !rep.checkin && !rep.pains.count && !rep.photos

  const share = async () => {
    const text = reportText(rep, data.exMap)
    try {
      if (navigator.share) await navigator.share({ title: `Informe ${monthLabel(month)}`, text })
      else { await navigator.clipboard.writeText(text); setMsg('Copiado al portapapeles.') }
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') { await navigator.clipboard?.writeText(text).catch(() => {}); setMsg('Copiado al portapapeles.') }
    }
  }

  return (
    <Page title="Informe mensual">
      <ProgressTabs />
      <div className="flex items-center justify-between">
        <button aria-label="Mes anterior" className="grid size-10 place-items-center rounded-full bg-surface-2" onClick={() => go(-1)}><ChevronLeft size={20} /></button>
        <div className="text-center">
          <div className="text-lg font-semibold first-letter:uppercase">{monthLabel(month)}</div>
          {rep.partial && <div className="text-xs text-muted">hasta hoy</div>}
        </div>
        <button aria-label="Mes siguiente" className="grid size-10 place-items-center rounded-full bg-surface-2 disabled:opacity-30" disabled={month >= current} onClick={() => go(1)}><ChevronRight size={20} /></button>
      </div>

      {empty ? <Empty>No hay registros este mes.</Empty> : (
        <>
          <Card>
            <div className="mb-3 flex items-center gap-2 font-semibold"><Dumbbell size={18} className="text-accent" /> Entreno</div>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Gimnasio" value={rep.gym.sessions} sub={rep.gym.planned ? `de ${rep.gym.planned} previstos` : undefined} />
              <Stat label="Series" value={rep.gym.sets} />
              <Stat label="Cardio" value={`${Math.round(rep.cardio.minutes)} min`} sub={`${rep.cardio.count} sesiones${rep.cardio.km ? ` · ${fmtNum(rep.cardio.km)} km` : ''}`} />
            </div>
          </Card>

          {rep.strength.compared > 0 && (
            <Card>
              <div className="mb-2 flex items-center gap-2 font-semibold"><Activity size={18} className="text-accent" /> Fuerza</div>
              <p className="mb-2 text-sm text-muted">Mejora en {rep.strength.improved.length} de {rep.strength.compared} ejercicios repetidos este mes (primera vs última sesión).</p>
              {rep.strength.improved.slice(0, 6).map((s) => (
                <div key={s.exerciseId} className="flex justify-between gap-3 py-1 text-sm">
                  <span className="truncate">{data.exMap.get(s.exerciseId)?.name ?? s.exerciseId}</span>
                  <span className="tabular shrink-0 text-muted">{fmtNum(s.first)} → <b className="text-ink">{fmtNum(s.last)}</b> {s.unit}</span>
                </div>
              ))}
            </Card>
          )}

          {(rep.measures.length > 0 || rep.weight) && (
            <Card>
              <div className="mb-2 flex items-center gap-2 font-semibold"><Ruler size={18} className="text-accent" /> Medidas</div>
              {rep.weight && (
                <div className="mb-2 text-sm">
                  Peso medio <b className="tabular">{fmtNum(rep.weight.avg)} kg</b>
                  <span className="text-muted"> · {rep.weight.count} {rep.weight.count === 1 ? 'registro' : 'registros'}{rep.weight.prevAvg !== undefined && <> · mes anterior {fmtNum(rep.weight.prevAvg)} kg ({fmtDelta(rep.weight.avg - rep.weight.prevAvg, 'kg')})</>}</span>
                </div>
              )}
              {rep.measures.length > 0 && (
                <>
                  <div className="mb-1 text-xs text-muted">Evaluación del {fmtDate(rep.evalDate!, false)}{rep.prevEvalDate && ` · anterior ${fmtDate(rep.prevEvalDate, false)}`}{rep.firstEvalDate && ` · inicio ${fmtDate(rep.firstEvalDate, false)}`}</div>
                  <div className="divide-y divide-line">
                    {rep.measures.filter((m) => m.key !== 'weight').map((m) => (
                      <div key={m.key} className="flex items-baseline gap-2 py-1.5 text-sm">
                        <span className="min-w-0 flex-1 truncate">{m.label}</span>
                        <span className="tabular w-16 text-right font-medium">{fmtNum(m.value)}</span>
                        <span className="tabular w-16 text-right text-xs text-muted">{m.vsPrev !== undefined ? fmtDelta(m.vsPrev, m.unit) : ''}</span>
                        <span className="tabular w-16 text-right text-xs text-muted">{m.vsFirst !== undefined ? fmtDelta(m.vsFirst, m.unit) : ''}</span>
                      </div>
                    ))}
                  </div>
                  {(rep.prevEvalDate || rep.firstEvalDate) && <div className="mt-1 text-right text-[11px] text-muted">valor · vs anterior · vs inicio</div>}
                </>
              )}
            </Card>
          )}

          {(rep.habit || rep.checkin) && (
            <Card>
              <div className="mb-2 flex items-center gap-2 font-semibold"><ListChecks size={18} className="text-accent" /> Hábitos y bienestar</div>
              {rep.habit && <p className="text-sm">{rep.habit.days} días anotados · fruta {fmtNum(rep.habit.fruit)} al día · verdura {rep.habit.veg} días · agua {rep.habit.water} días</p>}
              {rep.checkin && <p className="mt-1 text-sm">Sueño {fmtNum(rep.checkin.sleep)}/5 · energía {fmtNum(rep.checkin.energy)}/5 · recuperación {fmtNum(rep.checkin.recovery)}/5 <span className="text-muted">({rep.checkin.count} check-ins)</span></p>}
            </Card>
          )}

          <Card>
            <div className="mb-1 flex items-center gap-2 font-semibold"><HeartPulse size={18} className="text-accent" /> Molestias</div>
            <p className="text-sm">{rep.pains.count ? `${rep.pains.count} registros · máx. ${rep.pains.max}/10 · ${rep.pains.locations.join(', ')}` : 'Ninguna registrada.'}</p>
          </Card>

          <Card onClick={() => nav('/photos')}>
            <div className="flex items-center gap-2 font-semibold"><Camera size={18} className="text-accent" /> Fotos <span className="ml-auto text-sm font-normal text-muted">{rep.photos ? `${rep.photos} sesión${rep.photos > 1 ? 'es' : ''}` : 'ninguna'}</span></div>
          </Card>

          <Button variant="secondary" full onClick={share}><Share2 size={18} /> Compartir como texto</Button>
          <p className="-mt-1 px-1 text-xs text-muted">Solo los datos de arriba, en texto. Nunca incluye fotos.</p>
          {msg && <Banner tone="accent">{msg}</Banner>}
        </>
      )}

      <List>
        <Row icon={<ClipboardList size={18} />} label="Cronología" sub="Evaluaciones, cambios de rutina, fotos e hitos" onClick={() => nav('/timeline')} />
      </List>
    </Page>
  )
}

const KIND_ICON: Record<TimelineEvent['kind'], typeof Flag> = { start: Flag, eval: Ruler, routine: ListChecks, photos: Camera, cardio: Activity, pain: HeartPulse, readapt: Flag }

export function TimelineScreen() {
  const nav = useNavigate()
  const data = useReportData()
  const profile = useProfile()
  if (!data || !profile) return null
  const events = buildTimeline(data, profile.readaptationUntil, todayStr())
  const months = [...new Set(events.map((e) => monthOf(e.date)))]
  return (
    <Page title="Cronología" back>
      {events.length === 0 ? <Empty>Aquí irán apareciendo tus hitos: evaluaciones, cambios de rutina, fotos…</Empty> : months.map((m) => (
        <div key={m}>
          <SectionTitle><span className="first-letter:uppercase">{monthLabel(m)}</span></SectionTitle>
          <List>
            {events.filter((e) => monthOf(e.date) === m).map((e, i) => {
              const Icon = KIND_ICON[e.kind]
              return <Row key={i} icon={<Icon size={18} />} label={e.title} sub={[fmtDate(e.date), e.detail].filter(Boolean).join(' · ')} onClick={e.to ? () => nav(e.to!) : undefined} />
            })}
          </List>
        </div>
      ))}
    </Page>
  )
}
