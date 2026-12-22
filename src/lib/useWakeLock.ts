import { useEffect } from 'react'

/**
 * Mantiene la pantalla encendida mientras corre un temporizador: si el iPhone se bloquea,
 * la app se para y no puede avisar al terminar. Sin soporte, no hace nada.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock: WakeLockSentinel | null = null
    let off = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const l = await navigator.wakeLock.request('screen')
        if (off) void l.release()
        else lock = l
      } catch { /* batería baja o no permitido */ }
    }
    void ask()
    // iOS lo suelta al salir de la app: se vuelve a pedir al volver.
    document.addEventListener('visibilitychange', ask)
    return () => {
      off = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
