import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { CalendarDays, Plus, Trash2, RotateCcw } from 'lucide-react'
import { db, type RoutineDay } from '../db'
import { Page, Card, Button, Field, Input, Select, TextArea, SectionTitle, List, Row, Banner } from '../components/ui'
import { Sortable, moved } from '../components/Sortable'
import { ExercisePicker } from '../components/ExercisePicker'
import { LONG_MIN, estimateMinutes, useExerciseMap } from '../lib/data'
import { fmtDate, localDate, weekdayName } from '../lib/dates'
import { saveVersion } from '../lib/routine'

const NumBox = ({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) => (
  <label className="flex flex-col items-center">
    <span className="text-[10px] text-muted">{label}</span>
    <input inputMode="numeric" aria-label={label} value={value} onFocus={(e) => e.target.select()}
      onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(n) }}
      className="tabular h-10 w-12 rounded-lg border border-line bg-surface-2 text-center outline-none focus:border-accent" />
  </label>
)

export default function RoutineEditor() {
  const nav = useNavigate()
  const active = useLiveQuery(() => db.routines.where('active').equals(1).first())
  const versions = useLiveQuery(() => db.routines.orderBy('version').reverse().toArray())
  const exMap = useExerciseMap()
  const [days, setDays] = useState<RoutineDay[] | null>(null)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [picker, setPicker] = useState<{ day: number; idx?: number } | null>(null)

  useEffect(() => {
    if (active && days === null) { setDays(structuredClone(active.days)); setName(active.name) }
  }, [active, days])

  if (!active || !days || !versions || !exMap) return null

  const dirty = JSON.stringify(days) !== JSON.stringify(active.days) || name !== active.name
  const upd = (d: number, fn: (day: RoutineDay) => RoutineDay) => setDays(days.map((x, i) => (i === d ? fn(structuredClone(x)) : x)))

  return (
    <Page title="Editar rutina" back subtitle={`Versión actual: v${active.version} · ${fmtDate(localDate(active.createdAt))}`}>
      <Banner>Cada cambio guardado crea una versión nueva y conserva las anteriores. Cambia la rutina por rendimiento, dolor, recuperación, equipo o preferencia, no cada semana.</Banner>
      <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>

      {days.map((day, d) => {
        const min = estimateMinutes(day.items, exMap)
        return (
          <Card key={day.key}>
            <div className="flex gap-2">
              <Input value={day.name} onChange={(e) => upd(d, (x) => ({ ...x, name: e.target.value }))} className="min-w-0 flex-1 font-semibold" />
              <div className="w-36 shrink-0"><Select value={day.weekday} onChange={(e) => upd(d, (x) => ({ ...x, weekday: Number(e.target.value) }))}>
                {[1, 2, 3, 4, 5, 6, 7].map((w) => <option key={w} value={w}>{weekdayName(w)}</option>)}
              </Select></div>
            </div>
            <div className={`mt-1 text-sm ${min > LONG_MIN ? 'text-warn' : 'text-muted'}`}>≈ {min} min (sin readaptación)</div>
            <Sortable className="mt-3 divide-y divide-line" count={day.items.length} keyOf={(i) => `${i}-${day.items[i].exerciseId}`}
              label={(i) => exMap.get(day.items[i].exerciseId)?.name ?? day.items[i].exerciseId}
              onMove={(from, to) => upd(d, (x) => ({ ...x, items: moved(x.items, from, to) }))}>
              {(i, handle) => {
                const it = day.items[i]
                return (
                <div className="py-2.5">
                  <button className="w-full truncate text-left font-medium text-accent" onClick={() => setPicker({ day: d, idx: i })}>{exMap.get(it.exerciseId)?.name ?? it.exerciseId}</button>
                  {(it.setsMax || it.note) && <div className="text-sm text-muted">{[it.setsMax && `${it.sets}–${it.setsMax} series`, it.note].filter(Boolean).join(' · ')}</div>}
                  <div className="mt-1.5 flex items-end gap-2">
                    <NumBox label="Series" value={it.sets} onChange={(n) => upd(d, (x) => { x.items[i].sets = n; delete x.items[i].setsMax; return x })} />
                    <NumBox label="Mín" value={it.repMin} onChange={(n) => upd(d, (x) => { x.items[i].repMin = n; return x })} />
                    <NumBox label="Máx" value={it.repMax} onChange={(n) => upd(d, (x) => { x.items[i].repMax = n; return x })} />
                    <span className="flex-1" />
                    {days.length > 1 && (
                      <span className="relative grid size-10 place-items-center text-muted">
                        <CalendarDays size={18} />
                        <select aria-label="Pasar a otro día" value="" className="absolute inset-0 opacity-0"
                          onChange={(e) => {
                            const to = Number(e.target.value)
                            setDays(days.map((x, j) => (j === d ? { ...x, items: x.items.filter((_, k) => k !== i) } : j === to ? { ...x, items: [...x.items, it] } : x)))
                          }}>
                          <option value="" disabled>Pasar a…</option>
                          {days.map((x, j) => j !== d && (
                            <option key={x.key} value={j} disabled={x.items.some((y) => y.exerciseId === it.exerciseId)}>{weekdayName(x.weekday)} · {x.name}</option>
                          ))}
                        </select>
                      </span>
                    )}
                    <button aria-label="Quitar" className="grid size-10 place-items-center text-danger"
                      onClick={() => upd(d, (x) => { x.items.splice(i, 1); return x })}><Trash2 size={18} /></button>
                    {handle}
                  </div>
                </div>
                )
              }}
            </Sortable>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPicker({ day: d })}><Plus size={16} /> Ejercicio</Button>
              <span className="flex-1" />
              <Button size="sm" variant="danger" onClick={() => { if (confirm(`¿Quitar el día "${day.name}"?`)) setDays(days.filter((_, i) => i !== d)) }}>Quitar día</Button>
            </div>
          </Card>
        )
      })}
      <Button variant="secondary" full onClick={() => setDays([...days, { key: 'd' + Date.now().toString(36), weekday: 6, name: 'Nuevo día', items: [] }])}><Plus size={18} /> Añadir día</Button>

      {dirty && (
        <Card className="border-accent/60">
          <Field label="Motivo del cambio" hint="Queda guardado en el historial de versiones.">
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="p. ej. Viernes demasiado largo: quito curl femoral" />
          </Field>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => { setDays(structuredClone(active.days)); setName(active.name); setNote('') }}>Descartar</Button>
            <Button className="flex-1" disabled={!note.trim()} onClick={async () => {
              await saveVersion(active, [...days].sort((a, b) => a.weekday - b.weekday), note.trim(), name)
              setDays(null); setNote('')
              nav('/train')
            }}>Guardar versión</Button>
          </div>
        </Card>
      )}

      <SectionTitle>Historial de versiones</SectionTitle>
      <List>
        {versions.map((v) => (
          <Row key={v.id} label={`v${v.version}${v.active ? ' · actual' : ''}`} sub={`${fmtDate(localDate(v.createdAt))} · ${v.note}`}
            value={!v.active ? <button className="flex items-center gap-1 text-sm text-accent" onClick={async () => {
              if (!confirm(`¿Volver a la v${v.version}? Se guardará como una versión nueva.`)) return
              await saveVersion(active, v.days, `Restaurada la v${v.version}`, v.name)
              setDays(null)
            }}><RotateCcw size={14} /> Restaurar</button> : undefined} />
        ))}
      </List>

      <ExercisePicker open={!!picker} onClose={() => setPicker(null)}
        suggestedIds={picker?.idx !== undefined ? exMap.get(days[picker.day].items[picker.idx].exerciseId)?.alternatives : []}
        onPick={(id) => {
          if (!picker) return
          upd(picker.day, (x) => {
            if (picker.idx !== undefined) x.items[picker.idx].exerciseId = id
            else x.items.push({ exerciseId: id, sets: 3, repMin: 8, repMax: 12 })
            return x
          })
        }} />
    </Page>
  )
}
