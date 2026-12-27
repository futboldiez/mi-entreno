import type { Routine } from '../db'
import { planKind, switchPlan } from '../lib/plans'

/** Elegir la rutina de 3 o de 5 días. Misma pieza deslizante que las pestañas de arriba. */
export function PlanSwitch({ routine }: { routine: Routine }) {
  const plans = [3, 5] as const
  const current = planKind(routine)
  const idx = plans.findIndex((p) => p === current)
  return (
    <div role="group" aria-label="Días por semana" className="relative flex rounded-[18px] bg-surface-2 p-1">
      {idx >= 0 && (
        <span aria-hidden className="absolute inset-y-1 left-1 w-[calc((100%-8px)/2)] rounded-[14px] bg-[var(--raise)] shadow-[0_1px_3px_rgb(0_0_0/0.18)] transition-transform duration-[220ms] ease-[var(--ease-out)] motion-reduce:transition-none"
          style={{ transform: `translateX(${idx * 100}%)` }} />
      )}
      {plans.map((p) => (
        <button key={p} type="button" aria-pressed={p === current} onClick={() => void switchPlan(p)}
          className={`relative z-10 h-11 flex-1 rounded-[14px] text-[14px] font-semibold transition-colors duration-200 ${p === current ? 'text-ink' : 'text-muted'}`}>
          {p} días
        </button>
      ))}
    </div>
  )
}
