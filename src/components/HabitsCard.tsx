import { useLiveQuery } from 'dexie-react-hooks'
import { db, type HabitDay } from '../db'
import { Chips, Input } from './ui'
import { fmtNum, parseNum } from '../lib/format'
import { proteinFromShakes } from '../lib/supplements'

export async function setHabit(date: string, patch: Partial<HabitDay>) {
  const cur = (await db.habits.get(date)) ?? { date }
  await db.habits.put({ ...cur, ...patch })
}

const yesNo = [{ value: 1, label: 'Sí' }, { value: 0, label: 'No' }]

/** Registro rápido de hábitos de un día. Sin juicios: solo datos. */
export function HabitsCard({ date, showProtein, compact }: { date: string; showProtein?: boolean; compact?: boolean }) {
  const h = useLiveQuery(async () => (await db.habits.get(date)) ?? { date }, [date])
  const shakes = useLiveQuery(async () => proteinFromShakes(await db.supplements.toArray(), await db.supplementLogs.where('date').equals(date).toArray(), date), [date])
  if (!h) return null
  const b = (v: boolean | undefined) => (v === undefined ? undefined : v ? 1 : 0)
  const row = (label: React.ReactNode, node: React.ReactNode) => (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-[15px]">{label}</span>
      {node}
    </div>
  )
  return (
    <div className="divide-y divide-line">
      {row('Fruta (piezas)', <Chips size="sm" value={h.fruit} onChange={(v) => setHabit(date, { fruit: v })} options={[0, 1, 2, 3].map((v) => ({ value: v, label: v === 3 ? '3+' : String(v) }))} />)}
      {row('Verdura', <Chips size="sm" value={b(h.veg)} onChange={(v) => setHabit(date, { veg: v === 1 })} options={yesNo} />)}
      {row('Agua como bebida principal', <Chips size="sm" value={b(h.water)} onChange={(v) => setHabit(date, { water: v === 1 })} options={yesNo} />)}
      {row('Refrescos', <Chips size="sm" value={h.soda} onChange={(v) => setHabit(date, { soda: v })} options={[0, 1, 2, 3].map((v) => ({ value: v, label: v === 3 ? '3+' : String(v) }))} />)}
      {!compact && row('Comida rápida / pedido', <Chips size="sm" value={b(h.fastFood)} onChange={(v) => setHabit(date, { fastFood: v === 1 })} options={yesNo} />)}
      {showProtein && !compact && row(shakes ? <>Proteína aprox. (g)<span className="block text-xs text-muted">Batidos de hoy: ~{fmtNum(shakes)} g, inclúyelos</span></> : 'Proteína aprox. (g)', (
        <Input key={date} inputMode="numeric" className="h-9 w-24 text-right" placeholder="opcional" defaultValue={h.protein ?? ''}
          onBlur={(e) => setHabit(date, { protein: parseNum(e.target.value) })} />
      ))}
    </div>
  )
}
