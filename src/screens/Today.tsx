import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { Play, Check, Scale, Activity, Ruler, Download, ChevronRight, Footprints, ClipboardCheck, Sparkles, CalendarDays } from 'lucide-react'
import { HabitsCard } from '../components/HabitsCard'
import { InstallWarning } from '../components/InstallWarning'
import { SupplementsToday } from '../components/SupplementsToday'
import { stageInfo } from '../lib/cardio'
import { db } from '../db'
import { restDay } from '../seed'
import { Page, Card, Button, Banner, SectionTitle, Stat } from '../components/ui'
import { addDays, localDate, daysBetween, fmtDate, fmtDuration, startOfWeek, todayStr, weekdayName, weekdayOf, weekdayShort } from '../lib/dates'
import { fmtNum } from '../lib/format'
import { estimateMinutes, isReadaptation, nextEvaluationDate, rollingAverage, startSession, useActiveRoutine, useActiveSession, useExerciseMap, useProfile, useWeightSeries } from '../lib/data'
import { professionalAdvice } from '../lib/pain'
import { daysInWeek } from '../lib/routine'
import { WeekPlanner } from '../components/WeekPlanner'
import { DeloadCard, useDeload } from '../components/Deload'
import { CueBadge } from '../components/WeightCue'
import { deloadItems, isDeloadWeek } from '../lib/deload'
import { adviseFor } from '../lib/progression'

export default function Today() {
  const nav = useNavigate()
  const [planning, setPlanning] = useState(false)
  const today = todayStr()
  const wd = weekdayOf(today)
  const profile = useProfile()
  const routine = useActiveRoutine()
  const active = useActiveSession()
  const exMap = useExerciseMap()
  const weights = useWeightSeries()
  const weekStart = startOfWeek(today)
  const weekSessions = useLiveQuery(() => db.sessions.where('date').between(weekStart, addDays(weekStart, 6), true, true).filter((s) => s.status === 'done').toArray(), [weekStart])
  const lastEval = useLiveQuery(() => db.evaluations.orderBy('date').last())
  const pains = useLiveQuery(() => db.pains.toArray())
  const counts = useLiveQuery(async () => (await db.sessions.count()) + (await db.evaluations.count()) + (await db.weights.count()) + (await db.activities.count()))
  const todayActs = useLiveQuery(() => db.activities.where('date').equals(today).toArray(), [today])
  const hasSupps = useLiveQuery(async () => (await db.supplements.count()) > 0)
  const weekCheckin = useLiveQuery(async () => (await db.checkins.where('weekStart').equals(startOfWeek(today)).count()) > 0, [today])

  const deload = useDeload()
  const [allWeights, setAllWeights] = useState(false)
  // Con qué peso hacer hoy cada ejercicio con carga.
  const weightsToday = useLiveQuery(async () => {
    const [p, r] = await Promise.all([db.profile.get('me'), db.routines.where('active').equals(1).first()])
    const day = p && r && daysInWeek(r.days, today, p.weekMoves).find((d) => d.weekday === wd)
    if (!day || !exMap) return []
    const deload = isDeloadWeek(p, today)
    const all = await Promise.all(day.items.map(async (it) => {
      const ex = exMap.get(it.exerciseId)
      return ex && !ex.bodyweight && { name: ex.name, sug: (await adviseFor(ex, it, { readaptation: isReadaptation(p.readaptationUntil, today), deload, items: day.items })).sug }
    }))
    return all.filter((x) => !!x)
  }, [exMap, today, wd])
  const changes = weightsToday?.filter((x) => x.sug.use !== undefined && (x.sug.kind === 'up' || x.sug.kind === 'down')) ?? []
  const known = !!weightsToday?.some((x) => x.sug.use !== undefined)
  const shown = allWeights ? weightsToday ?? [] : changes

  if (!profile || !exMap || !weekSessions || !todayActs) return null

  const stage = stageInfo(profile.cardioStage ?? 1)

  const readapt = isReadaptation(profile.readaptationUntil, today)
  const weekDays = routine ? daysInWeek(routine.days, today, profile.weekMoves) : []
  const todayDay = weekDays.find((d) => d.weekday === wd)
  const rest = restDay(routine, wd)
  const isCardioDay = rest.cardio
  const doneToday = weekSessions.find((s) => s.date === today)
  // Lo que queda de esta semana y, si no queda nada, el primero de la siguiente (con los días de siempre).
  const nextDay = weekDays.find((d) => d.weekday > wd) ?? [...(routine?.days ?? [])].sort((a, b) => a.weekday - b.weekday)[0]
  const gymDays = routine?.days.length ?? 3

  const avg = weights && weights.length ? rollingAverage(weights).at(-1) : undefined
  const nextEval = nextEvaluationDate(profile.firstEvaluation, lastEval?.date)
  const evalIn = daysBetween(today, nextEval)
  const advice = pains ? professionalAdvice(pains) : []
  const backupDays = profile.lastBackupAt ? daysBetween(localDate(profile.lastBackupAt), today) : undefined
  const needsBackup = (counts ?? 0) > 0 && (backupDays === undefined || backupDays >= 7)

  const begin = async () => {
    const id = await startSession(routine, todayDay, readapt)
    nav(`/session/${id}`)
  }

  const weekStrip = (
    <div className="mt-5">
      <div className="mb-2 flex items-baseline justify-between text-[13px] text-muted">
        <span>Esta semana</span>
        <button className="tabular font-semibold text-ink" onClick={() => nav('/history')}>{weekSessions.length} de {gymDays} entrenos</button>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, i) => {
          const date = addDays(weekStart, i)
          const d = i + 1
          const planned = weekDays.find((x) => x.weekday === d)
          const done = weekSessions.some((s) => s.date === date)
          const isToday = date === today
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className={`grid aspect-square w-full max-w-10 place-items-center rounded-full text-[12px] font-bold ${
                done ? 'bg-accent-fill text-accent-ink' : planned ? 'border-2 border-accent/70 text-accent' : 'bg-surface-2 text-muted'
              } ${isToday ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface' : ''}`}>
                {done ? <Check size={16} strokeWidth={3} /> : planned ? planned.name.slice(0, 1) : ''}
              </span>
              <span className={`text-[11px] ${isToday ? 'font-bold text-ink' : 'text-muted'}`}>{weekdayShort(d)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )

  return (
    <Page title={weekdayName(wd)} subtitle={new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}>
      <InstallWarning />
      {active && (
        <Card onClick={() => nav(`/session/${active.id}`)} className="bg-accent-fill text-accent-ink">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-[rgb(27_35_39/0.14)]"><Play size={20} fill="currentColor" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-display truncate text-[26px]">{active.dayName}</div>
              <div className="text-sm opacity-80">En curso · empezado hace {fmtDuration(Date.now() - new Date(active.startedAt).getTime())}</div>
            </div>
            <ChevronRight />
          </div>
        </Card>
      )}

      {!active && (
        <Card className="rounded-[28px] p-5">
          {todayDay ? (
            <>
              <div className="text-[15px] text-muted">Entreno de hoy</div>
              <div className="font-display mt-1.5 text-[52px] [overflow-wrap:anywhere]">{todayDay.name}</div>
              <div className="mt-2 text-[15px] text-muted">
                {todayDay.items.length} ejercicios · ≈ {estimateMinutes(isDeloadWeek(profile, today) ? deloadItems(todayDay.items) : todayDay.items, exMap, readapt)} min
              </div>
              {!doneToday && known && (
                <div className="mt-4 rounded-2xl bg-surface-2 px-3.5 py-3">
                  <div className="text-[13px] text-muted">{changes.length === 0 ? (isDeloadWeek(profile, today) ? 'Descarga: pesos más ligeros' : 'Hoy no cambia ningún peso') : changes.length === 1 ? 'Hoy cambia el peso en un ejercicio' : `Hoy cambia el peso en ${changes.length} ejercicios`}</div>
                  {shown.map((c) => (
                    <div key={c.name} className="mt-2 flex items-center gap-2 text-[15px]"><span className="min-w-0 flex-1 truncate font-medium">{c.name}</span><CueBadge sug={c.sug} always /></div>
                  ))}
                  <button className="-mb-1 flex h-11 w-full items-center text-sm font-semibold text-accent" aria-expanded={allWeights} onClick={() => setAllWeights(!allWeights)}>{allWeights ? 'Ver menos' : 'Ver todos los pesos de hoy'}</button>
                </div>
              )}
              {weekStrip}
              <div className="mt-5">
                {doneToday ? (
                  <Button variant="secondary" full onClick={() => nav(`/history/${doneToday.id}`)}><Check size={18} /> Hecho · ver sesión</Button>
                ) : (
                  <Button size="lg" full onClick={begin}><Play size={18} fill="currentColor" /> Empezar entrenamiento</Button>
                )}
                <Button variant="ghost" full className="mt-1" onClick={() => setPlanning(true)}><CalendarDays size={18} /> Cambiar de día</Button>
              </div>
            </>
          ) : (
            <>
              <div className="text-[15px] text-muted">{isCardioDay ? `Cardio · fase ${stage.n}` : 'Hoy toca'}</div>
              <div className="font-display mt-1.5 text-[44px]">{isCardioDay ? stage.title : rest.name}</div>
              <div className="mt-2 text-[15px] text-muted">{isCardioDay ? stage.session : rest.detail}</div>
              {nextDay && (
                <div className="mt-3 text-[15px]">Próximo gimnasio: <b>{weekdayName(nextDay.weekday)}</b> · {nextDay.name}</div>
              )}
              {weekStrip}
              <div className="mt-5 space-y-2">
                {todayActs.length > 0 ? (
                  <Button variant="secondary" full onClick={() => nav('/cardio')}><Check size={18} /> {todayActs.length === 1 ? 'Actividad registrada' : `${todayActs.length} actividades registradas`}</Button>
                ) : (
                  <Button size={isCardioDay ? 'lg' : 'md'} variant={isCardioDay ? 'primary' : 'secondary'} full onClick={() => nav('/cardio/new')}><Footprints size={18} /> Registrar actividad</Button>
                )}
                <Button variant="ghost" full onClick={() => nav('/train')}>Entrenar otro día de la rutina</Button>
                {routine && <Button variant="ghost" full onClick={() => setPlanning(true)}><CalendarDays size={18} /> Cambiar de día</Button>}
              </div>
            </>
          )}
        </Card>
      )}

      <DeloadCard status={deload} />

      {readapt && (
        <Banner tone="accent">
          <b>Readaptación hasta el {fmtDate(profile.readaptationUntil, false)}.</b> 2 series por ejercicio, 3–4 repeticiones en reserva, cargas moderadas y sin llegar al fallo.
        </Banner>
      )}

      {advice.length > 0 && (
        <Banner tone="warn">
          <b>Valora consultar con un profesional sanitario.</b>{' '}
          {advice.map((a) => `${a.location}: ${a.reason}`).join('; ')}. La app no diagnostica; no subas cargas mientras tanto.
        </Banner>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card onClick={() => nav('/progress')}>
          <Stat label="Peso (media 7 días)" value={avg ? `${fmtNum(avg.value)} kg` : '—'} sub={avg ? fmtDate(avg.date) : 'Sin registros'} />
        </Card>
        <Card onClick={() => nav('/evaluation/new')}>
          <Stat label="Próxima evaluación" value={evalIn <= 0 ? (evalIn === 0 ? 'Hoy' : 'Pendiente') : evalIn === 1 ? 'Mañana' : `En ${evalIn} días`} sub={fmtDate(nextEval)} />
        </Card>
      </div>

      {needsBackup && (
        <Banner tone="warn">
          <div className="flex items-center gap-3">
            <span className="flex-1">{backupDays === undefined ? 'Aún no has hecho ninguna copia de seguridad.' : `Última copia hace ${backupDays} días.`} Tus datos solo están en este dispositivo.</span>
            <Button size="sm" variant="secondary" onClick={() => nav('/data')}><Download size={16} /> Copia</Button>
          </div>
        </Banner>
      )}

      {wd >= 5 && weekCheckin === false && (
        <Card onClick={() => nav('/checkin')} className="border-accent/40">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent"><ClipboardCheck size={18} /></span>
            <div className="flex-1">
              <div className="font-semibold">Check-in semanal</div>
              <div className="text-sm text-muted">Sueño, energía y recuperación · 1 minuto</div>
            </div>
            <ChevronRight className="text-muted" />
          </div>
        </Card>
      )}

      <SectionTitle action={<button className="text-sm text-accent" onClick={() => nav('/food/habits')}>Ver resumen</button>}>Hábitos de hoy</SectionTitle>
      <Card><HabitsCard date={today} compact /></Card>
      {hasSupps && (
        <>
          <SectionTitle action={<button className="text-sm text-accent" onClick={() => nav('/food/supplements')}>Ver semana</button>}>Suplementos</SectionTitle>
          <SupplementsToday date={today} showProtein={profile.showProtein} />
        </>
      )}

      <Card onClick={() => nav('/assistant')}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent"><Sparkles size={18} /></span>
          <div className="flex-1">
            <div className="font-semibold">Asistente</div>
            <div className="text-sm text-muted">Resumen de la semana, próximo entreno y sugerencias</div>
          </div>
          <ChevronRight className="text-muted" />
        </div>
      </Card>

      <SectionTitle>Apuntar</SectionTitle>
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: 'Peso', icon: Scale, to: '/progress?peso=1' },
          { label: 'Cardio', icon: Footprints, to: '/cardio/new' },
          { label: 'Molestia', icon: Activity, to: '/pain/new' },
          { label: 'Medidas', icon: Ruler, to: '/evaluation/new' },
        ].map(({ label, icon: Icon, to }) => (
          <button key={label} onClick={() => nav(to)} className="press flex flex-col items-center gap-1.5 rounded-[20px] bg-surface-2 px-1 py-3.5 text-center">
            <Icon size={22} className="text-accent" />
            <span className="text-[13px] font-semibold">{label}</span>
          </button>
        ))}
      </div>
      <WeekPlanner open={planning} onClose={() => setPlanning(false)} />
    </Page>
  )
}
