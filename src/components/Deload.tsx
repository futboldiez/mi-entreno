import { useLiveQuery } from 'dexie-react-hooks'
import { Feather } from 'lucide-react'
import { db } from '../db'
import { trends } from '../lib/assistant'
import { useExerciseMap } from '../lib/data'
import { addDays, todayStr } from '../lib/dates'
import { deloadStatus, setDeload, snoozeDeload, type DeloadStatus } from '../lib/deload'
import { Button, Card, Sheet } from './ui'

export function useDeload(): DeloadStatus | undefined {
  const exMap = useExerciseMap()
  const today = todayStr()
  return useLiveQuery(async () => {
    const [profile, sessions, sets, pains, checkins] = await Promise.all([db.profile.get('me'), db.sessions.toArray(), db.sets.toArray(), db.pains.toArray(), db.checkins.toArray()])
    if (!profile || !exMap) return undefined
    return deloadStatus({ profile, sessions, pains, checkins, exMap }, trends({ sessions, sets, exMap }, today), today)
  }, [exMap, today])
}

const WHAT = 'Los mismos ejercicios con la mitad de series, un 10 % menos de peso y lejos del fallo.'

function Choose({ onDone }: { onDone?: () => void }) {
  const today = todayStr()
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button onClick={async () => { await setDeload(today, true); onDone?.() }}>Esta semana</Button>
      <Button variant="secondary" onClick={async () => { await setDeload(addDays(today, 7), true); onDone?.() }}>La próxima</Button>
    </div>
  )
}

/** Aviso en Hoy: cuando toca, cuando está en marcha o cuando está prevista. */
export function DeloadCard({ status }: { status: DeloadStatus | undefined }) {
  const today = todayStr()
  if (!status || status.state === 'none') return null
  const { state } = status
  const title = state === 'due' ? 'Toca semana de descarga' : state === 'active' ? 'Semana de descarga' : 'Descarga la próxima semana'
  return (
    <Card className={state === 'due' ? 'border-accent/60' : ''}>
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Feather size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="font-narrow text-[19px] font-bold">{title}</div>
          {state === 'due' && <ul className="mt-1 space-y-1 text-sm">{status.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
          <p className="mt-1 text-sm text-muted">{WHAT}</p>
        </div>
      </div>
      <div className="mt-3 space-y-1">
        {state === 'due'
          ? <><Choose /><Button variant="ghost" full onClick={() => snoozeDeload(today)}>Posponer una semana</Button></>
          : <Button variant="secondary" size="sm" onClick={() => setDeload(state === 'active' ? today : addDays(today, 7), false)}>Quitar descarga</Button>}
      </div>
    </Card>
  )
}

/** Desde Entreno, para hacerla cuando quieras aunque la app no la proponga. */
export function DeloadSheet({ open, onClose, status }: { open: boolean; onClose: () => void; status: DeloadStatus | undefined }) {
  return (
    <Sheet open={open} onClose={onClose} title="Semana de descarga">
      {status && status.state !== 'none' ? <DeloadCard status={status} /> : (
        <>
          <p className="text-[15px] leading-relaxed">{WHAT} Después vuelves a tus pesos de siempre, y esos entrenos no cuentan como bajón.</p>
          <p className="text-sm text-muted">Ahora mismo la app no ve que haga falta{status?.weeks ? `: llevas ${status.weeks} ${status.weeks === 1 ? 'semana seguida' : 'semanas seguidas'} entrenando` : ''}. Te la propondrá a las 8 semanas seguidas, o antes si coinciden dos señales de fatiga.</p>
          <Choose onDone={onClose} />
        </>
      )}
    </Sheet>
  )
}
