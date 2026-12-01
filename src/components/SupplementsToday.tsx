import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Minus, Plus, Bell } from 'lucide-react'
import { db, type Supplement } from '../db'
import { fmtNum } from '../lib/format'
import { isActiveNow, proteinFromShakes, setServings } from '../lib/supplements'

/** Tomas de hoy: un toque para marcar. Sin avisos de culpa por olvidos. */
export function SupplementsToday({ date, showProtein }: { date: string; showProtein?: boolean }) {
  const data = useLiveQuery(async () => {
    const [supps, logs] = await Promise.all([db.supplements.toArray(), db.supplementLogs.where('date').equals(date).toArray()])
    return { supps: supps.filter((s) => isActiveNow(s, date)), all: supps, logs }
  }, [date])
  if (!data || data.supps.length === 0) return null
  const now = new Date().toTimeString().slice(0, 5)
  const protein = proteinFromShakes(data.all, data.logs, date)

  const row = (s: Supplement) => {
    const n = data.logs.find((l) => l.supplementId === s.id)?.servings ?? 0
    const due = !!s.reminder && n === 0 && now >= s.reminder
    const dose = `${fmtNum(s.dose)} ${s.unit}`
    if (s.schedule === 'daily') {
      return (
        <button key={s.id} onClick={() => setServings(s.id!, date, n ? 0 : 1)}
          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${n ? 'border-accent bg-accent-soft' : due ? 'border-warn/50' : 'border-line bg-surface-2'}`}>
          <span className={`grid size-7 shrink-0 place-items-center rounded-full ${n ? 'bg-accent-fill text-accent-ink' : 'border-2 border-muted/60'}`}>{n ? <Check size={16} /> : null}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{s.name}</span>
            <span className="block text-xs text-muted">{dose}{n ? ' · tomada' : due ? ' · recordatorio' : ''}</span>
          </span>
          {due && <Bell size={16} className="shrink-0 text-warn" />}
        </button>
      )
    }
    return (
      <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{s.name}</span>
          <span className="block text-xs text-muted">{dose} por ración{s.proteinPerServing ? ` · ${fmtNum(s.proteinPerServing)} g proteína` : ''}</span>
        </span>
        <button aria-label={`Quitar una ración de ${s.name}`} disabled={!n} onClick={() => setServings(s.id!, date, n - 1)} className="grid size-9 place-items-center rounded-full bg-surface text-muted disabled:opacity-30"><Minus size={16} /></button>
        <span className="tabular w-5 text-center font-semibold">{n}</span>
        <button aria-label={`Añadir una ración de ${s.name}`} onClick={() => setServings(s.id!, date, n + 1)} className="grid size-9 place-items-center rounded-full bg-accent-fill text-accent-ink"><Plus size={16} /></button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {data.supps.map(row)}
      {protein > 0 && (
        <p className="px-1 text-xs text-muted">
          Batidos de hoy: ~{fmtNum(protein)} g de proteína{showProtein ? ', que cuentan dentro de tu referencia de 120–140 g' : ''}.
        </p>
      )}
    </div>
  )
}
