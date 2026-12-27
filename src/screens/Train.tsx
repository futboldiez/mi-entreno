import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Play, Plus, History, BookOpen, Pencil, HelpCircle, CalendarDays, Feather } from 'lucide-react'
import { Page, Card, Button, SectionTitle, List, Row, Banner } from '../components/ui'
import { LONG_MIN, estimateMinutes, isReadaptation, startSession, useActiveRoutine, useActiveSession, useExerciseMap, useProfile } from '../lib/data'
import { weekdayName, todayStr } from '../lib/dates'
import { fmtTarget } from '../lib/sets'
import { targetSetsFor } from '../lib/progression'
import { TrainTabs } from '../components/TrainTabs'
import { RoutineExtras } from '../components/RoutineExtras'
import { PlanSwitch } from '../components/PlanSwitch'
import { WeekPlanner } from '../components/WeekPlanner'
import { daysInWeek } from '../lib/routine'
import { DeloadSheet, useDeload } from '../components/Deload'
import { deloadItems, isDeloadWeek } from '../lib/deload'

export default function Train() {
  const nav = useNavigate()
  const [planning, setPlanning] = useState(false)
  const [deloading, setDeloading] = useState(false)
  const deload = useDeload()
  const routine = useActiveRoutine()
  const exMap = useExerciseMap()
  const profile = useProfile()
  const active = useActiveSession()
  if (!routine || !exMap || !profile) return null
  const readapt = isReadaptation(profile.readaptationUntil, todayStr())

  const go = async (dayKey?: string) => {
    if (active) return nav(`/session/${active.id}`)
    const day = routine.days.find((d) => d.key === dayKey)
    const id = await startSession(routine, day, readapt)
    nav(`/session/${id}`)
  }

  return (
    <Page title="Entreno">
      <TrainTabs />
      <p className="px-1 text-sm text-muted">{routine.name} · v{routine.version}</p>
      {active && <Banner tone="accent">Tienes un entreno en curso ({active.dayName}). <button className="font-semibold text-accent" onClick={() => nav(`/session/${active.id}`)}>Continuar</button></Banner>}

      <RoutineExtras routine={routine} exMap={exMap} />

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => nav('/history')}><History size={18} /> Historial</Button>
        <Button variant="secondary" onClick={() => nav('/library')}><BookOpen size={18} /> Ejercicios</Button>
      </div>

      <SectionTitle action={<button className="flex items-center gap-1 text-sm text-accent" onClick={() => nav('/routine')}><Pencil size={14} /> Editar</button>}>Rutina semanal</SectionTitle>
      <PlanSwitch routine={routine} />
      <Button variant="secondary" full onClick={() => setPlanning(true)}><CalendarDays size={18} /> Cambiar de día</Button>
      {daysInWeek(routine.days, todayStr(), profile.weekMoves).map((day) => {
        const usual = routine.days.find((d) => d.key === day.key)!.weekday
        const items = isDeloadWeek(profile, todayStr()) ? deloadItems(day.items) : day.items
        const min = estimateMinutes(items, exMap, readapt)
        return (
          <Card key={day.key}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[14px] text-muted">{weekdayName(day.weekday)}{usual !== day.weekday && ` · solo esta semana (siempre ${weekdayName(usual).toLowerCase()})`}</div>
                <div className="font-display mt-1 text-[30px]">{day.name}</div>
                <div className={`text-sm ${min > LONG_MIN ? 'text-warn' : 'text-muted'}`}>
                  ≈ {min} min{min > LONG_MIN && ' · entreno largo'}
                </div>
              </div>
              <Button size="sm" onClick={() => go(day.key)} disabled={!!active}><Play size={16} /> Empezar</Button>
            </div>
            <div className="mt-3 space-y-1.5">
              {items.map((it, i) => {
                const ex = exMap.get(it.exerciseId)
                if (!ex) return null
                return (
                  <button key={i} onClick={() => nav(`/exercise/${ex.id}`)} className="flex w-full items-baseline justify-between gap-3 text-left text-sm">
                    <span className="truncate">{ex.name}{it.note && <span className="text-muted"> · {it.note}</span>}</span>
                    <span className="tabular shrink-0 text-muted">{fmtTarget(ex, it, targetSetsFor(it.sets, readapt))}</span>
                  </button>
                )
              })}
            </div>
          </Card>
        )
      })}

      <Button variant="secondary" full onClick={() => go()} disabled={!!active}><Plus size={18} /> Sesión libre</Button>

      <List>
        <Row icon={<Feather size={18} />} label="Semana de descarga" sub={deload?.state === 'active' ? 'En marcha esta semana' : deload?.state === 'planned' ? 'Prevista para la próxima' : deload?.state === 'due' ? 'Te toca' : 'Hazla cuando la necesites'} onClick={() => setDeloading(true)} />
        <Row icon={<HelpCircle size={18} />} label="Qué es el RIR y cómo progresar" onClick={() => nav('/rir')} />
      </List>
      <DeloadSheet open={deloading} onClose={() => setDeloading(false)} status={deload} />
      <WeekPlanner open={planning} onClose={() => setPlanning(false)} />
    </Page>
  )
}
