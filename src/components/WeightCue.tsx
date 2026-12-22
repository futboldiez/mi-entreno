import { ArrowDown, ArrowUp, Equal, Feather } from 'lucide-react'
import { db } from '../db'
import { fmtNum } from '../lib/format'
import { WEIGHT_STEPS, type Suggestion } from '../lib/progression'
import { Banner } from './ui'

const ICON = { up: ArrowUp, down: ArrowDown, hold: Equal, deload: Feather } as const

/** Qué hacer hoy con el peso: la cifra en grande y el porqué debajo. */
export function WeightCue({ sug }: { sug: Suggestion }) {
  const Icon = ICON[sug.kind as keyof typeof ICON]
  if (!sug.title || !Icon) return <Banner tone={sug.kind === 'pain' ? 'warn' : 'info'}>{sug.title && <b>{sug.title}. </b>}{sug.text}</Banner>
  const strong = sug.kind === 'up'
  return (
    <div className={`flex gap-3 rounded-2xl p-3.5 ${strong ? 'bg-accent-soft' : 'bg-surface-2'}`}>
      <span className={`grid size-10 shrink-0 place-items-center rounded-full ${strong ? 'bg-accent-fill text-accent-ink' : 'bg-surface-2 text-muted'}`}><Icon size={20} strokeWidth={2.6} /></span>
      <div className="min-w-0 flex-1">
        <div className="font-narrow text-[21px] leading-tight font-bold">{sug.title}</div>
        <p className="mt-1 text-sm leading-snug text-muted">{sug.text}</p>
      </div>
    </div>
  )
}

/** Marca breve junto al nombre del ejercicio. */
export function CueBadge({ sug, always }: { sug: Suggestion | undefined; /** También si el peso no cambia. */ always?: boolean }) {
  if (!sug) return null
  const changes = sug.kind === 'up' || sug.kind === 'down'
  if (always && sug.use === undefined) return <span className="shrink-0 text-[13px] text-muted">{sug.kind === 'first' ? 'Primera vez' : 'Sin peso apuntado'}</span>
  if (sug.use === undefined || (!always && !changes)) return null
  const Icon = ICON[sug.kind as keyof typeof ICON] ?? Equal
  return (
    <span className={`tabular inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[13px] font-semibold ${sug.kind === 'up' ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted'}`}
      aria-label={sug.title}><Icon size={14} strokeWidth={2.6} />{sug.range ? `${fmtNum(sug.range[0], 2)}–${fmtNum(sug.range[1], 2)}` : fmtNum(sug.use, 2)} kg</span>
  )
}

export function StepSelect({ exerciseId, value }: { exerciseId: string; value: number }) {
  return (
    <label className="mt-2 flex items-center gap-2 border-t border-line pt-2">
      <span className="flex-1 font-medium">Salto de peso</span>
      <select value={value} className="tabular h-11 rounded-xl bg-surface-2 px-2 text-right font-semibold outline-none"
        onChange={(e) => {
          const n = Number(e.target.value)
          void db.profile.where('id').equals('me').modify((p) => { p.weightSteps = { ...p.weightSteps, [exerciseId]: n } })
        }}>
        {WEIGHT_STEPS.map((s) => <option key={s} value={s}>{fmtNum(s, 2)} kg</option>)}
      </select>
    </label>
  )
}
