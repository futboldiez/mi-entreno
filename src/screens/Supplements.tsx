import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { AlertTriangle, Pause, Play, Plus, Trash2 } from 'lucide-react'
import { db, type Supplement, type SupplementEffect } from '../db'
import { Page, Card, Button, Banner, SectionTitle, List, Row, Empty, Chips, Field, Input, TextArea, Select } from '../components/ui'
import { FoodTabs } from './Food'
import { SupplementsToday } from '../components/SupplementsToday'
import { useProfile } from '../lib/data'
import { addDays, fmtDate, nowIso, startOfWeek, todayStr } from '../lib/dates'
import { fmtNum, parseNum } from '../lib/format'
import { GUIDE, KIND_LABEL, TEMPLATES, UNITS, currentPeriod, isActiveNow, supplementAllergen, weekUsage } from '../lib/supplements'

export function SupplementsScreen() {
  const nav = useNavigate()
  const profile = useProfile()
  const today = todayStr()
  const weekStart = startOfWeek(today)
  const data = useLiveQuery(async () => ({
    supps: await db.supplements.toArray(),
    logs: await db.supplementLogs.where('date').between(weekStart, addDays(weekStart, 6), true, true).toArray(),
  }), [weekStart])
  if (!data || !profile) return null
  const active = data.supps.filter((s) => isActiveNow(s, today))
  const has = (k: Supplement['kind']) => data.supps.some((s) => s.kind === k)

  return (
    <Page title="Suplementos">
      <FoodTabs />
      {data.supps.length === 0 ? (
        <Card className="space-y-3">
          <p className="text-[15px] leading-relaxed">Añade los suplementos que vas a tomar para marcar las tomas, ver el historial y que el análisis del peso tenga en cuenta la creatina.</p>
          <p className="text-sm text-muted">Pondrás tú la fecha de inicio. La app no recomienda suplementos ni cambia dosis.</p>
        </Card>
      ) : (
        <>
          <SectionTitle>Hoy</SectionTitle>
          {active.length ? <SupplementsToday date={today} showProtein={profile.showProtein} /> : <Empty>Ningún suplemento activo ahora mismo.</Empty>}

          {active.length > 0 && (
            <>
              <SectionTitle>Esta semana</SectionTitle>
              <Card className="space-y-4">
                {active.map((s) => {
                  const u = weekUsage(s, data.logs, weekStart, today)
                  const servings = u.days.reduce((a, d) => a + d.servings, 0)
                  return (
                    <div key={s.id}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="tabular shrink-0 text-sm text-muted">
                          {s.schedule === 'daily' ? `${u.taken} de ${u.activeDays} días` : `${servings} ${servings === 1 ? 'ración' : 'raciones'}${s.proteinPerServing ? ` · ~${fmtNum(servings * s.proteinPerServing)} g prot.` : ''}`}
                        </span>
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {u.days.map((d, i) => (
                          <div key={d.date} className="text-center">
                            <div className={`mx-auto grid size-8 place-items-center rounded-full text-[11px] font-semibold ${d.servings ? 'bg-accent-fill text-accent-ink' : d.active ? 'bg-surface-2 text-muted' : 'text-muted/40'}`}>
                              {d.servings > 1 ? d.servings : 'LMXJVSD'[i]}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
                <p className="text-xs text-muted">Es un registro, no una nota. Si un día se olvida, se sigue al siguiente con normalidad.</p>
              </Card>
            </>
          )}

          <SectionTitle>Mis suplementos</SectionTitle>
          <List>
            {data.supps.map((s) => {
              const p = currentPeriod(s)
              const on = isActiveNow(s, today)
              return <Row key={s.id} label={s.name} sub={`${fmtNum(s.dose)} ${s.unit} · ${on ? `desde ${fmtDate(p!.start, false)}` : p?.end ? `en pausa desde ${fmtDate(p.end, false)}` : p ? `empieza el ${fmtDate(p.start, false)}` : ''}${s.product ? ` · ${s.product}` : ''}`} onClick={() => nav(`/food/supplement/${s.id}`)} />
            })}
          </List>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        {!has('creatina') && <Button variant="secondary" onClick={() => nav('/food/supplement/new?tipo=creatina')}><Plus size={16} /> Creatina</Button>}
        {!has('proteina') && <Button variant="secondary" onClick={() => nav('/food/supplement/new?tipo=proteina')}><Plus size={16} /> Proteína</Button>}
        <Button variant="ghost" onClick={() => nav('/food/supplement/new?tipo=otro')}><Plus size={16} /> Otro</Button>
      </div>
    </Page>
  )
}

export function SupplementDetail() {
  const id = useParams().id
  const isNew = id === 'new'
  const [params] = useSearchParams()
  const existing = useLiveQuery(async () => (isNew ? null : (await db.supplements.get(Number(id))) ?? null), [id])
  const profile = useProfile()
  if (existing === undefined || !profile) return null
  if (!isNew && existing === null) return <Navigate to="/food/supplements" replace />
  const kind = (existing?.kind ?? (['creatina', 'proteina', 'otro'].includes(params.get('tipo') ?? '') ? params.get('tipo') : 'otro')) as Supplement['kind']
  return <SupplementEditor key={id} initial={existing ?? undefined} kind={kind} allergies={profile.allergies} />
}

function SupplementEditor({ initial, kind, allergies }: { initial?: Supplement; kind: Supplement['kind']; allergies: string[] }) {
  const nav = useNavigate()
  const today = todayStr()
  const tpl = kind === 'otro' ? undefined : TEMPLATES[kind]
  const [f, setF] = useState({
    name: initial?.name ?? tpl?.name ?? '',
    product: initial?.product ?? '',
    dose: String(initial?.dose ?? tpl?.dose ?? '').replace('.', ','),
    unit: initial?.unit ?? tpl?.unit ?? 'g',
    schedule: initial?.schedule ?? tpl?.schedule ?? 'daily',
    protein: initial?.proteinPerServing !== undefined ? String(initial.proteinPerServing).replace('.', ',') : '',
    composition: initial?.composition ?? '',
    checked: initial?.allergensChecked ?? false,
    reminder: initial?.reminder ?? '',
    notes: initial?.notes ?? '',
    start: today,
  })
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))
  const found = supplementAllergen({ name: f.name, product: f.product, composition: f.composition }, allergies)
  const valid = f.name.trim() && parseNum(f.dose) && (initial || f.start)

  const save = async () => {
    const base = {
      name: f.name.trim(), kind, product: f.product.trim() || undefined, dose: parseNum(f.dose)!, unit: f.unit, schedule: f.schedule,
      proteinPerServing: parseNum(f.protein), composition: f.composition.trim() || undefined, allergensChecked: f.checked,
      reminder: f.reminder || undefined, notes: f.notes.trim() || undefined,
    }
    if (initial?.id) await db.supplements.update(initial.id, base)
    else await db.supplements.add({ ...base, periods: [{ start: f.start }], createdAt: nowIso() })
    nav('/food/supplements', { replace: true })
  }

  return (
    <Page title={initial ? initial.name : `Añadir ${KIND_LABEL[kind].toLowerCase()}`} back>
      {GUIDE[kind].length > 0 && (
        <Banner>
          <ul className="list-disc space-y-1 pl-4">{GUIDE[kind].map((g) => <li key={g}>{g}</li>)}</ul>
        </Banner>
      )}
      <Card className="space-y-4">
        <Field label="Nombre"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Producto / marca (opcional)"><Input value={f.product} onChange={(e) => set({ product: e.target.value })} placeholder="Tal como aparece en el envase" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dosis por toma"><Input inputMode="decimal" value={f.dose} onChange={(e) => set({ dose: e.target.value })} /></Field>
          <Field label="Unidad"><Select value={f.unit} onChange={(e) => set({ unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
        </div>
        <Field label="Frecuencia">
          <Chips size="sm" value={f.schedule} onChange={(v) => set({ schedule: v })} options={[{ value: 'daily' as const, label: 'Todos los días' }, { value: 'asNeeded' as const, label: 'Según el día' }]} />
        </Field>
        {(kind === 'proteina' || f.protein) && (
          <Field label="Proteína por ración (g)" hint="Míralo en la etiqueta de tu producto. Se suma a la proteína del día.">
            <Input inputMode="decimal" value={f.protein} onChange={(e) => set({ protein: e.target.value })} placeholder="p. ej. 22" />
          </Field>
        )}
        {!initial && (
          <Field label="Fecha de inicio" hint="La usa el análisis del peso (la creatina puede subirlo por agua)."><Input type="date" value={f.start} onChange={(e) => set({ start: e.target.value })} /></Field>
        )}
      </Card>

      <Card className="space-y-3">
        <Field label="Composición nutricional e ingredientes" hint="Copia la etiqueta: valores por ración, ingredientes y advertencias de alérgenos o trazas.">
          <TextArea rows={4} value={f.composition} onChange={(e) => set({ composition: e.target.value })} />
        </Field>
        {found && <Banner tone="warn">La composición menciona <b>{found}</b>, que está en tus alergias. No lo tomes sin confirmarlo.</Banner>}
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={f.checked} onChange={(e) => set({ checked: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" />
          <span className="text-sm leading-snug">He revisado ingredientes y trazas{allergies.length ? ` (alergias: ${allergies.join(', ')})` : ''}.</span>
        </label>
      </Card>

      <Card className="space-y-3">
        <Field label="Recordatorio (opcional)" hint="Desde esa hora, si no lo has marcado, aparece destacado en Hoy. El iPhone no permite avisos con sonido a una web app sin servidor: si los quieres, crea una alarma en la app Reloj.">
          <Input type="time" value={f.reminder} onChange={(e) => set({ reminder: e.target.value })} />
        </Field>
        <Field label="Notas"><TextArea value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </Card>
      <Button size="lg" full disabled={!valid} onClick={save}>Guardar</Button>

      {initial && <PeriodsCard s={initial} />}
      {initial && <EffectsCard s={initial} />}
      {initial && <HistoryCard s={initial} />}
      {initial && (
        <Button variant="danger" full onClick={async () => {
          if (!confirm(`¿Eliminar ${initial.name} y todo su historial? No se puede deshacer. Si solo lo dejas de tomar, usa «Interrumpir».`)) return
          await db.transaction('rw', db.supplements, db.supplementLogs, db.supplementEffects, async () => {
            await db.supplementLogs.where('supplementId').equals(initial.id!).delete()
            await db.supplementEffects.where('supplementId').equals(initial.id!).delete()
            await db.supplements.delete(initial.id!)
          })
          nav('/food/supplements', { replace: true })
        }}><Trash2 size={18} /> Eliminar</Button>
      )}
    </Page>
  )
}

function PeriodsCard({ s }: { s: Supplement }) {
  const today = todayStr()
  const [date, setDate] = useState(today)
  const [reason, setReason] = useState('')
  const on = isActiveNow(s, today)
  const last = currentPeriod(s)
  const update = (periods: Supplement['periods']) => db.supplements.update(s.id!, { periods })
  return (
    <>
      <SectionTitle>Inicio e interrupciones</SectionTitle>
      <List>
        {[...s.periods].reverse().map((p, i) => (
          <Row key={i} label={`${fmtDate(p.start)} → ${p.end ? fmtDate(p.end) : 'ahora'}`} sub={p.reason} />
        ))}
      </List>
      <Card className="space-y-3">
        <Field label={on || (last && !last.end) ? 'Fecha de interrupción' : 'Fecha para reanudar'}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        {last && !last.end ? (
          <>
            <Field label="Motivo (opcional)"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <Button variant="secondary" full disabled={!date || date < last.start} onClick={() => { update([...s.periods.slice(0, -1), { ...last, end: date, reason: reason.trim() || undefined }]); setReason('') }}>
              <Pause size={16} /> Interrumpir
            </Button>
          </>
        ) : (
          <Button variant="secondary" full disabled={!date || (!!last?.end && date <= last.end)} onClick={() => update([...s.periods, { start: date }])}><Play size={16} /> Reanudar</Button>
        )}
      </Card>
    </>
  )
}

function EffectsCard({ s }: { s: Supplement }) {
  const effects = useLiveQuery(() => db.supplementEffects.where('supplementId').equals(s.id!).reverse().sortBy('date'), [s.id])
  const [open, setOpen] = useState(false)
  const [e, setE] = useState<{ date: string; description: string; intensity: SupplementEffect['intensity'] }>({ date: todayStr(), description: '', intensity: 'leve' })
  if (!effects) return null
  const serious = effects.some((x) => !x.resolved && (x.intensity === 'fuerte' || effects.filter((y) => !y.resolved).length >= 3))
  return (
    <>
      <SectionTitle action={!open && <button className="text-sm text-accent" onClick={() => setOpen(true)}>+ Registrar</button>}>Posibles efectos adversos</SectionTitle>
      {serious && <Banner tone="warn">Hay efectos fuertes o repetidos sin resolver. Consulta con un profesional sanitario y no cambies la dosis por tu cuenta.</Banner>}
      {open && (
        <Card className="space-y-3">
          <Field label="Fecha"><Input type="date" value={e.date} onChange={(ev) => setE({ ...e, date: ev.target.value })} /></Field>
          <Field label="Qué notas"><TextArea value={e.description} onChange={(ev) => setE({ ...e, description: ev.target.value })} placeholder="p. ej. molestias de estómago al tomarla en ayunas" /></Field>
          <Chips size="sm" value={e.intensity} onChange={(v) => setE({ ...e, intensity: v })} options={(['leve', 'moderado', 'fuerte'] as const).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} />
          <div className="flex gap-2">
            <Button className="flex-1" disabled={!e.description.trim()} onClick={async () => { await db.supplementEffects.add({ supplementId: s.id!, ...e, description: e.description.trim() }); setOpen(false); setE({ ...e, description: '' }) }}>Guardar</Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
          </div>
        </Card>
      )}
      {effects.length === 0 ? !open && <p className="px-1 text-sm text-muted">Ninguno registrado.</p> : (
        <List>
          {effects.map((x) => (
            <div key={x.id} className="flex items-start gap-3 px-4 py-3">
              <AlertTriangle size={16} className={`mt-0.5 shrink-0 ${x.resolved ? 'text-muted' : x.intensity === 'fuerte' ? 'text-danger' : 'text-warn'}`} />
              <div className="min-w-0 flex-1">
                <div className={`text-sm ${x.resolved ? 'text-muted line-through' : ''}`}>{x.description}</div>
                <div className="text-xs text-muted">{fmtDate(x.date)} · {x.intensity}</div>
              </div>
              <button className="text-xs text-accent" onClick={() => db.supplementEffects.update(x.id!, { resolved: !x.resolved })}>{x.resolved ? 'Reabrir' : 'Resuelto'}</button>
              <button aria-label="Borrar" className="text-muted" onClick={() => db.supplementEffects.delete(x.id!)}><Trash2 size={15} /></button>
            </div>
          ))}
        </List>
      )}
    </>
  )
}

function HistoryCard({ s }: { s: Supplement }) {
  const logs = useLiveQuery(() => db.supplementLogs.where('supplementId').equals(s.id!).reverse().sortBy('date'), [s.id])
  if (!logs) return null
  const since = addDays(todayStr(), -29)
  const last30 = logs.filter((l) => l.date >= since)
  return (
    <>
      <SectionTitle>Historial</SectionTitle>
      <Card>
        <div className="text-sm">
          {s.schedule === 'daily'
            ? <>Últimos 30 días: <b>{last30.length}</b> días con toma.</>
            : <>Últimos 30 días: <b>{last30.reduce((a, l) => a + l.servings, 0)}</b> raciones{s.proteinPerServing ? ` (~${fmtNum(last30.reduce((a, l) => a + l.servings, 0) * s.proteinPerServing)} g de proteína)` : ''}.</>}
          <span className="text-muted"> Total registrado: {logs.length} días.</span>
        </div>
        {logs.length > 0 && (
          <div className="mt-3 max-h-56 divide-y divide-line overflow-y-auto">
            {logs.slice(0, 60).map((l) => (
              <div key={l.id} className="flex justify-between py-1.5 text-sm">
                <span>{fmtDate(l.date)}</span>
                <span className="tabular text-muted">{l.servings > 1 ? `${l.servings} × ` : ''}{fmtNum(s.dose)} {s.unit}{l.time ? ` · ${l.time}` : ''}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}
