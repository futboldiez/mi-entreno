import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { fmtClock } from '../lib/dates'
import { useWakeLock } from '../lib/useWakeLock'
import { cancelarAviso, limpiarAvisos, programarAviso } from '../lib/avisos'

interface TimerState { endAt: number; total: number; label?: string }
interface Ctx {
  timer: TimerState | null
  remaining: number
  start: (sec: number, label?: string) => void
  add: (sec: number) => void
  stop: () => void
}

const TimerCtx = createContext<Ctx>(null as unknown as Ctx)
export const useRestTimer = () => useContext(TimerCtx)

const KEY = 'rest-timer'
let audio: AudioContext | null = null

/** Debe llamarse durante un toque del usuario para que iOS permita el sonido. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch { /* sin audio */ }
}

/** 'end': tres notas al terminar. 'go': una nota al empezar. */
export function beep(kind: 'end' | 'go' = 'end') {
  try {
    if (!audio) return
    const t = audio.currentTime
    for (const [i, f] of kind === 'go' ? [[0, 1175]] : [[0, 880], [0.22, 880], [0.44, 1175]]) {
      const o = audio.createOscillator(), g = audio.createGain()
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t + i)
      g.gain.exponentialRampToValueAtTime(0.3, t + i + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + i + 0.18)
      o.connect(g).connect(audio.destination)
      o.start(t + i); o.stop(t + i + 0.2)
    }
  } catch { /* sin audio */ }
  navigator.vibrate?.([200, 100, 200])
}

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<TimerState | null>(() => {
    try { const t = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return t && t.endAt > Date.now() ? t : null } catch { return null }
  })
  const [now, setNow] = useState(Date.now())
  const fired = useRef(false)

  useEffect(() => {
    if (timer) localStorage.setItem(KEY, JSON.stringify(timer))
    else localStorage.removeItem(KEY)
  }, [timer])

  useEffect(() => {
    if (!timer) return
    // Solo hay intervalo mientras el temporizador está activo.
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [timer])

  useWakeLock(!!timer)

  // Notificación por si al terminar no estás en la app.
  const endAt = timer?.endAt
  useEffect(() => {
    if (endAt === undefined) return
    programarAviso(endAt)
    // Al saltar o cambiar el descanso antes de tiempo, se quita el aviso.
    return () => { if (Date.now() < endAt) cancelarAviso() }
  }, [endAt])
  useEffect(() => {
    const volver = () => { if (document.visibilityState === 'visible') void limpiarAvisos().catch(() => {}) }
    volver()
    document.addEventListener('visibilitychange', volver)
    return () => document.removeEventListener('visibilitychange', volver)
  }, [])

  const remaining = timer ? Math.max(0, (timer.endAt - now) / 1000) : 0

  // Con la app delante basta el pitido: se cancela el aviso justo antes.
  const nearEnd = !!timer && remaining > 0 && remaining <= 2
  useEffect(() => {
    if (nearEnd && document.visibilityState === 'visible') cancelarAviso()
  }, [nearEnd])

  useEffect(() => {
    if (!timer) return
    if (remaining <= 0 && !fired.current) {
      fired.current = true
      // Si vuelves a la app cuando ya había terminado, el aviso ya sonó.
      if (Date.now() - timer.endAt < 5000) beep()
      const id = setTimeout(() => setTimer(null), 4000)
      return () => clearTimeout(id)
    }
  }, [remaining, timer])

  const start = useCallback((sec: number, label?: string) => {
    unlockAudio()
    fired.current = false
    setNow(Date.now())
    setTimer({ endAt: Date.now() + sec * 1000, total: sec, label })
  }, [])
  const add = useCallback((sec: number) => {
    setTimer((t) => (t ? { ...t, endAt: Math.max(Date.now(), t.endAt) + sec * 1000, total: Math.max(1, t.total + sec) } : t))
    fired.current = false
  }, [])
  const stop = useCallback(() => setTimer(null), [])

  return <TimerCtx.Provider value={{ timer, remaining, start, add, stop }}>{children}</TimerCtx.Provider>
}

export function RestTimerBar({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const { timer, remaining, add, stop } = useRestTimer()
  if (!timer) return null
  const done = remaining <= 0
  const pct = Math.min(100, (1 - remaining / timer.total) * 100)
  return (
    <div className="fixed inset-x-0 z-40 px-3" style={{ bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom) + 8px)` }}>
      <div className={`mx-auto max-w-xl overflow-hidden rounded-[22px] transition-colors duration-200 ${done ? 'bg-accent-fill text-accent-ink shadow-[0_10px_30px_-12px_rgb(0_0_0/0.5)]' : 'glass-float'}`}>
        <div className="flex items-center gap-3 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <div className={`truncate text-xs ${done ? '' : 'text-muted'}`}>{done ? '¡Descanso terminado!' : `Descanso${timer.label ? ' · ' + timer.label : ''}`}</div>
            <div className="tabular font-display mt-0.5 text-[38px]">{fmtClock(remaining)}</div>
          </div>
          {!done && <>
            <button onClick={() => add(-15)} className="press h-11 rounded-2xl bg-surface-2 px-3 text-sm font-semibold">−15</button>
            <button onClick={() => add(30)} className="press h-11 rounded-2xl bg-surface-2 px-3 text-sm font-semibold">+30</button>
          </>}
          <button onClick={stop} className={`press h-11 rounded-2xl px-3 text-sm font-semibold ${done ? 'bg-[rgb(27_35_39/0.14)]' : 'bg-surface-2'}`}>{done ? 'OK' : 'Saltar'}</button>
        </div>
        {!done && <div className="h-1 bg-surface-2"><div className="h-full origin-left bg-accent-fill transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${pct / 100})` }} /></div>}
      </div>
    </div>
  )
}
