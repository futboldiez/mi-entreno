import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Square, X } from 'lucide-react'
import { fmtClock } from '../lib/dates'
import { useWakeLock } from '../lib/useWakeLock'
import { beep } from './RestTimer'

const PREP = 5

interface Phase { kind: 'prep' | 'work'; side: 1 | 2; endAt: number; total: number }

/**
 * Cronómetro a pantalla completa para ejercicios de tiempo (plancha, hollow hold…): 5 s para colocarte,
 * cuenta atrás que se lee desde el suelo y, al llegar a cero, la serie queda apuntada sin tocar nada.
 */
export function WorkTimer({ name, seconds, perSide, onDone, onCancel }: {
  name: string; seconds: number; perSide?: boolean; onDone: (sec: number) => void; onCancel: () => void
}) {
  const target = useRef(seconds)
  const finished = useRef(false)
  const [phase, setPhase] = useState<Phase>(() => ({ kind: 'prep', side: 1, endAt: Date.now() + PREP * 1000, total: PREP }))
  const [now, setNow] = useState(Date.now)
  useWakeLock(true)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [])

  const remaining = Math.max(0, (phase.endAt - now) / 1000)

  const go = (kind: Phase['kind'], side: Phase['side']) => {
    const total = kind === 'prep' ? PREP : target.current
    setNow(Date.now())
    setPhase({ kind, side, endAt: Date.now() + total * 1000, total })
  }
  const finish = (sec: number) => {
    if (finished.current) return
    finished.current = true
    onDone(sec)
  }
  const endWork = (sec: number) => {
    target.current = sec
    if (perSide && phase.side === 1) go('prep', 2)
    else finish(sec)
  }

  useEffect(() => {
    if (remaining > 0 || finished.current) return
    if (phase.kind === 'prep') { beep('go'); go('work', phase.side) }
    else { beep('end'); endWork(target.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, phase])

  const stop = () => {
    const sec = Math.round((Date.now() - (phase.endAt - phase.total * 1000)) / 1000)
    if (phase.kind === 'prep' || sec < 1) return onCancel()
    endWork(Math.min(sec, phase.total))
  }

  const working = phase.kind === 'work'
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Cronómetro de ${name}`} className="fixed inset-0 z-50 flex flex-col bg-bg px-6 pt-safe pb-safe text-center">
      <div aria-hidden className="absolute inset-0 origin-bottom bg-accent-soft transition-transform duration-100 ease-linear"
        style={{ transform: `scaleY(${working ? 1 - remaining / phase.total : 0})` }} />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-3">
        <div className="text-[17px] text-muted">{name}{perSide && ` · lado ${phase.side} de 2`}</div>
        <div className={`font-display text-[34px] ${working ? 'text-accent' : ''}`}>{working ? 'Aguanta' : phase.side === 2 ? 'Cambia de lado' : 'Colócate'}</div>
        <div className="tabular font-display text-[150px]" role="timer">{phase.total >= 60 && working ? fmtClock(Math.ceil(remaining)) : Math.ceil(remaining)}</div>
        <div className="text-sm text-muted">Al llegar a cero se apunta sola.</div>
      </div>
      <div className="relative pb-6">
        <button onClick={stop} className={`press mx-auto flex h-16 w-full max-w-sm items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold ${working ? 'solid-accent text-accent-ink' : 'bg-surface-2'}`}>
          {working ? <><Square size={18} fill="currentColor" /> Parar y apuntar</> : <><X size={18} /> Cancelar</>}
        </button>
        <button onClick={onCancel} className={`mt-3 h-11 w-full text-sm text-muted ${working ? '' : 'invisible'}`}>Cancelar sin apuntar</button>
      </div>
    </div>,
    document.body,
  )
}
