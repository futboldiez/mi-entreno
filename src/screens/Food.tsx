import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams, useSearchParams, Navigate } from 'react-router'
import { ChevronLeft, ChevronRight, ShoppingBasket, Sparkles, Shuffle, Star, Share2, Plus, Trash2, AlertTriangle, Search, Users } from 'lucide-react'
import { db, MEALS, type HabitDay, type Meal, type Recipe, type ShoppingItem, type Slot } from '../db'
import { Page, Card, Button, Banner, SectionTitle, List, Row, Empty, Sheet, Chips, Field, Input, TextArea, Select } from '../components/ui'
import { SubTabs } from '../components/TrainTabs'
import { HabitsCard } from '../components/HabitsCard'
import { useProfile } from '../lib/data'
import { addDays, fmtDate, startOfWeek, todayStr, weekdayName, weekdayOf } from '../lib/dates'
import { allergenIn, allowedRecipes, generatePlan, MEAL_LABEL, norm, parseIngredientLine, PORTION_GUIDE, setSlot, shoppingText, slotLabel, syncShopping, weekMix, SLOT_CASA, SLOT_LIBRE } from '../lib/food'
import { saveFile } from '../lib/backup'
import { costText, eur, ingredientCost, itemCost, priceKey, priceOf, PRICES_DATE, recipeCost, shoppingCost, slotsCost, type OwnPrices } from '../lib/prices'
import { parseNum } from '../lib/format'

export const FoodTabs = () => <SubTabs tabs={[
  { to: '/food', label: 'Menú', end: true }, { to: '/food/recipes', label: 'Recetas' },
  { to: '/food/shopping', label: 'Compra' }, { to: '/food/habits', label: 'Hábitos' },
  { to: '/food/supplements', label: 'Suplementos' },
]} />

const DIFF = { 1: 'Fácil', 2: 'Media', 3: 'Elaborada' } as const

function useRecipes() {
  const profile = useProfile()
  const all = useLiveQuery(() => db.recipes.orderBy('name').toArray())
  return useMemo(() => {
    if (!profile || !all) return undefined
    const allowed = allowedRecipes(all, profile.allergies)
    return { profile, all, allowed, map: new Map(all.map((r) => [r.id, r])) }
  }, [profile, all])
}

function useWeekParam() {
  const [params, setParams] = useSearchParams()
  const week = params.get('semana') ?? startOfWeek(todayStr())
  return [week, (w: string) => setParams({ semana: w }, { replace: true })] as const
}

function WeekNav({ week, setWeek }: { week: string; setWeek: (w: string) => void }) {
  const current = startOfWeek(todayStr())
  return (
    <div className="flex items-center justify-between glass rounded-[18px] px-2 py-1.5">
      <button aria-label="Semana anterior" className="grid size-9 place-items-center text-muted" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={20} /></button>
      <div className="text-center text-sm">
        <div className="font-semibold">{week === current ? 'Esta semana' : week === addDays(current, 7) ? 'Semana que viene' : `Semana del ${fmtDate(week, false)}`}</div>
        <div className="text-xs text-muted">{fmtDate(week, false)} – {fmtDate(addDays(week, 6), false)}</div>
      </div>
      <button aria-label="Semana siguiente" className="grid size-9 place-items-center text-muted" onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={20} /></button>
    </div>
  )
}

function AllergyNote({ allergies }: { allergies: string[] }) {
  if (!allergies.length) return null
  return (
    <p className="flex gap-2 px-1 text-xs text-muted">
      <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
      <span>Excluido: {allergies.join(', ')}. En productos preparados (⚠) revisa la etiqueta: puede haber ingredientes ocultos o trazas por contaminación cruzada.</span>
    </p>
  )
}

/**
 * La lista de la compra de la semana, siempre al día con su menú: se rehace al abrir la pantalla
 * y cada vez que cambia el menú o una receta (conserva lo tachado y lo añadido a mano).
 */
function useShopping(week: string) {
  const plan = useLiveQuery(async () => (await db.mealPlans.get(week)) ?? null, [week])
  const list = useLiveQuery(async () => (await db.shopping.get(week)) ?? null, [week])
  const recipesVersion = useLiveQuery(() => db.recipes.count())
  useEffect(() => { if (plan) syncShopping(week) }, [week, plan, recipesVersion])
  const update = (items: ShoppingItem[]) => list && db.shopping.put({ ...list, items })
  return { plan, list, update }
}

async function shareList(week: string, items: ShoppingItem[]) {
  const text = `Lista de la compra (${fmtDate(week, false)})

${shoppingText(items)}`
  if (navigator.share) { try { await navigator.share({ text }) } catch { /* cancelado */ } }
  else await saveFile('lista-compra.txt', new Blob([text], { type: 'text/plain' }))
}

/** Cuánto costará la compra: envases enteros, que es lo que pagas en caja. */
function ShoppingTotal({ items, own, eaten }: { items: ShoppingItem[]; own: OwnPrices; /** Lo que cuesta solo lo que se come. */ eaten: number }) {
  const c = shoppingCost(items, own)
  if (!items.length) return null
  return (
    <Card>
      <div className="text-[13px] text-muted">Total de la compra, aproximado</div>
      <div className="tabular font-display mt-1 text-[34px]">{eur(c.total)}</div>
      <div className="mt-1 space-y-0.5 text-sm text-muted">
        {c.pending < c.total && <p>Te queda por comprar: {eur(c.pending)}</p>}
        {eaten > 0 && eaten < c.total && <p>De eso, comes unos {eur(eaten)} esta semana. El resto te sobra: vienen envases enteros.</p>}
        {c.staples > 0 && <p>Aceite, especias y demás de despensa aparte: {eur(c.staples)} si no te queda nada.</p>}
        {c.missing > 0 && <p>{c.missing === 1 ? 'Falta el precio de 1 producto' : `Falta el precio de ${c.missing} productos`}: tócalo para ponerlo.</p>}
      </div>
    </Card>
  )
}

function PriceSheet({ item, own, onClose }: { item: ShoppingItem; own: OwnPrices; onClose: () => void }) {
  const ref = priceOf(item.name)
  const mine = own?.[priceKey(item.name)]
  const [v, setV] = useState(String(mine ?? ref?.price ?? '').replace('.', ','))
  const n = parseNum(v)
  const save = async (value: number | undefined) => {
    await db.profile.where('id').equals('me').modify((p) => {
      const next = { ...p.prices }
      if (value === undefined) delete next[priceKey(item.name)]
      else next[priceKey(item.name)] = value
      p.prices = next
    })
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title={item.name.replace(' (opcional)', '')}>
      <Field label={`Precio en euros${ref ? ` · ${ref.pack}` : ''}`} hint={ref ? `Referencia: ${eur(ref.price)} en Mercadona (${fmtDate(PRICES_DATE)}). Pon lo que pagas tú y se usará siempre.` : 'Pon lo que te cuesta y se usará siempre.'}>
        <Input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} />
      </Field>
      <Button full size="lg" disabled={n === undefined || n < 0} onClick={() => save(n)}>Guardar precio</Button>
      {mine !== undefined && <Button full variant="secondary" onClick={() => save(undefined)}>{ref ? 'Volver al de referencia' : 'Quitar precio'}</Button>}
    </Sheet>
  )
}

/** Lista por pasillos con casillas para ir tachando en el súper. */
function ShoppingChecklist({ items, update, own }: { items: ShoppingItem[]; update: (items: ShoppingItem[]) => void; own: OwnPrices }) {
  const [pricing, setPricing] = useState<ShoppingItem | null>(null)
  const groups = new Map<string, { item: ShoppingItem; idx: number }[]>()
  items.forEach((item, idx) => groups.set(item.aisle, [...(groups.get(item.aisle) ?? []), { item, idx }]))
  return (
    <>
      {[...groups].map(([aisle, list]) => (
        <div key={aisle}>
          <SectionTitle>{aisle}</SectionTitle>
          <div className="mt-2 glass divide-y divide-line overflow-hidden rounded-[22px]">
            {list.map(({ item, idx }) => {
              const c = itemCost(item, own)
              const piece = c?.pack === 'pieza'
              const packs = !c?.pack ? '' : piece ? `${c.packs} ${c.packs === 1 ? 'pieza' : 'piezas'}` : `${c.packs} × ${c.pack}`
              return (
              <label key={idx} className="flex items-center gap-3 px-4 py-2.5">
                <input type="checkbox" checked={item.checked} className="size-5 shrink-0 accent-[var(--accent-fill)]"
                  onChange={() => update(items.map((x, k) => (k === idx ? { ...x, checked: !x.checked } : x)))} />
                <span className={`min-w-0 flex-1 ${item.checked ? 'text-muted line-through' : ''}`}>{item.name}{item.check && <span className="text-warn"> ⚠</span>}
                  {(item.qty || packs) && <span className="tabular block text-[13px] text-muted">{[piece ? '' : item.qty, packs].filter(Boolean).join(' · ')}</span>}
                </span>
                <button className={`tabular -my-1 h-11 shrink-0 pl-2 text-right text-[15px] ${c ? (item.checked || c.staple ? 'text-muted' : 'font-semibold') : 'text-accent'}`}
                  aria-label={`Precio de ${item.name}`} onClick={(e) => { e.preventDefault(); setPricing(item) }}>{c ? eur(c.cost) : 'Precio'}</button>
                {item.manual && <button aria-label="Quitar" className="text-muted" onClick={(e) => { e.preventDefault(); update(items.filter((_, k) => k !== idx)) }}><Trash2 size={16} /></button>}
              </label>
              )
            })}
          </div>
        </div>
      ))}
      {items.some((x) => x.check) && <p className="px-1 text-xs text-muted">⚠ Revisa la etiqueta de estos productos (lentejas como ingrediente oculto o trazas).</p>}
      {items.length > 0 && <p className="px-1 text-xs text-muted">Precios de Mercadona del {fmtDate(PRICES_DATE)}, por envase entero. Toca uno para poner el que pagas tú. Donde hay varias opciones, he puesto una sencilla: integral, sin azúcar añadido o al natural.</p>}
      {pricing && <PriceSheet item={pricing} own={own} onClose={() => setPricing(null)} />}
    </>
  )
}

// ——— Menú semanal ———
export function MenuScreen() {
  const nav = useNavigate()
  const r = useRecipes()
  const [week, setWeek] = useWeekParam()
  const { plan, list, update } = useShopping(week)
  const shopRef = useRef<HTMLDivElement>(null)
  const [gen, setGen] = useState(false)
  const [slot, setSlotSel] = useState<{ date: string; meal: Meal } | null>(null)
  const [guide, setGuide] = useState(false)
  if (!r || plan === undefined) return null
  const today = todayStr()
  const pending = list?.items.filter((x) => !x.checked).length ?? 0
  const own = r.profile.prices
  const mix = plan ? weekMix(plan, r.map) : undefined
  const veces = (n: number) => `${n} ${n === 1 ? 'vez' : 'veces'}`

  return (
    <Page title="Comida">
      <FoodTabs />
      <WeekNav week={week} setWeek={setWeek} />
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={() => setGen(true)}><Sparkles size={18} /> {plan ? 'Regenerar' : 'Generar menú'}</Button>
        <Button variant="secondary" disabled={!plan} onClick={() => shopRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })}>
          <ShoppingBasket size={18} /> {list ? `Compra · ${pending}` : 'Compra'}
        </Button>
      </div>
      <button className="px-1 text-left text-sm text-accent" onClick={() => setGuide(true)}>¿Cuánto me pongo? Guía de raciones con la mano</button>

      {mix && mix.fruta + mix.verdura > 0 && (
        <p className="px-1 text-sm text-muted">En este menú: pescado {veces(mix.pescado)}, legumbre {veces(mix.legumbre)}, fruta {mix.fruta} de 7 días y verdura {mix.verdura} de 7. Lo que comas en casa va aparte.</p>
      )}
      {!plan ? <Empty>Sin menú para esta semana. Genera uno y cambia lo que quieras: es una guía, no una dieta.</Empty> : (
        Array.from({ length: 7 }, (_, d) => {
          const date = addDays(week, d)
          const day = plan.days[date] ?? {}
          return (
            <Card key={date} className={date === today ? 'border-accent/60' : ''}>
              <div className="mb-1 flex items-baseline justify-between">
                <div className="font-semibold">{weekdayName(weekdayOf(date))}</div>
                <div className="tabular text-xs text-muted">{[fmtDate(date, false), costText(slotsCost(Object.values(day), r.map, own))].filter(Boolean).join(' · ')}</div>
              </div>
              {MEALS.map((m) => {
                const s = day[m]
                const rec = s ? r.map.get(s) : undefined
                return (
                  <button key={m} onClick={() => setSlotSel({ date, meal: m })} className="flex w-full items-center gap-3 border-t border-line py-2.5 text-left first:border-t-0">
                    <span className="w-20 shrink-0 text-[13px] font-semibold text-muted">{MEAL_LABEL[m]}</span>
                    <span className={`min-w-0 flex-1 truncate ${s ? '' : 'text-muted'}`}>{slotLabel(s, r.map) ?? 'Sin planificar'}</span>
                    {rec && <span className="tabular shrink-0 text-right text-[13px] text-muted">{costText(recipeCost(rec, own))}</span>}
                  </button>
                )
              })}
            </Card>
          )
        })
      )}
      <AllergyNote allergies={r.profile.allergies} />

      {plan && list && (
        <div ref={shopRef} className="scroll-mt-4 space-y-4 pt-2">
          <div className="flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="font-display text-[30px]">Para comprar</h2>
              <p className="mt-1 text-sm text-muted">
                {list.items.length === 0 ? 'Este menú no necesita compra: solo hay comidas en casa o libres.'
                  : pending === 0 ? 'Ya lo tienes todo.' : `${pending} ${pending === 1 ? 'cosa' : 'cosas'} para ${list.people === 1 ? '1 ración' : `${list.people} raciones`} por comida. Se actualiza al cambiar el menú.`}
              </p>
            </div>
            {pending > 0 && <Button variant="secondary" size="sm" onClick={() => shareList(week, list.items)}><Share2 size={16} /> Compartir</Button>}
          </div>
          <ShoppingTotal items={list.items} own={own} eaten={slotsCost(Object.values(plan.days).flatMap((d) => Object.values(d)), r.map, own).total * list.people} />
          <ShoppingChecklist items={list.items} update={update} own={own} />
          <button className="px-1 text-left text-sm text-accent" onClick={() => nav(`/food/shopping?semana=${week}`)}>Cambiar raciones o añadir otras cosas</button>
        </div>
      )}

      <GenerateSheet open={gen} onClose={() => setGen(false)} week={week} recipes={r.allowed} favorites={r.profile.favoriteRecipes ?? []} />
      <SlotSheet sel={slot} onClose={() => setSlotSel(null)} week={week} recipes={r.allowed} own={own} current={slot ? plan?.days[slot.date]?.[slot.meal] : undefined} />
      <Sheet open={guide} onClose={() => setGuide(false)} title="Raciones con la mano">
        <p className="text-sm text-muted">Una forma sencilla de orientarte sin pesar ni contar. Tu mano escala con tu cuerpo.</p>
        <List>{PORTION_GUIDE.map((p) => <Row key={p.label} label={`${p.label}: ${p.amount}`} sub={p.detail} />)}</List>
        <p className="text-sm text-muted">Si tienes más hambre o has entrenado, añade hidratos. No hace falta que todas las comidas sean perfectas.</p>
      </Sheet>
    </Page>
  )
}

function GenerateSheet({ open, onClose, week, recipes, favorites }: { open: boolean; onClose: () => void; week: string; recipes: Recipe[]; favorites: string[] }) {
  const [meals, setMeals] = useState<Meal[]>([...MEALS])
  const [home, setHome] = useState<Meal[]>(['comida'])
  const [free, setFree] = useState(1)
  const [maxMin, setMaxMin] = useState<number>(30)
  const toggle = (list: Meal[], m: Meal) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m])
  const run = async () => {
    const existing = await db.mealPlans.get(week)
    if (existing && !confirm('Se sustituirá el menú de esta semana. ¿Continuar?')) return
    await db.mealPlans.put(generatePlan(week, recipes, { meals, homeMeals: home, freeMeals: free, weekdayMaxMin: maxMin || undefined, favorites }))
    onClose()
  }
  const chipRow = (value: Meal[], onChange: (m: Meal) => void) => (
    <div className="flex flex-wrap gap-2">
      {MEALS.map((m) => (
        <button key={m} onClick={() => onChange(m)} className={`h-10 rounded-xl border px-3 text-sm font-medium ${value.includes(m) ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-2'}`}>{MEAL_LABEL[m]}</button>
      ))}
    </div>
  )
  return (
    <Sheet open={open} onClose={onClose} title="Generar menú">
      <Field label="Comidas a planificar">{chipRow(meals, (m) => setMeals(toggle(meals, m)))}</Field>
      <Field label="Las cocina casa (se marcan como «lo que haya en casa»)">{chipRow(home, (m) => setHome(toggle(home, m)))}</Field>
      <Field label="Comidas libres o fuera esta semana" hint="Se colocan en el fin de semana. Son parte del plan, no un fallo.">
        <Chips value={free} onChange={setFree} options={[0, 1, 2, 3].map((v) => ({ value: v, label: String(v) }))} />
      </Field>
      <Field label="Tiempo máximo entre semana">
        <Chips value={maxMin} onChange={setMaxMin} options={[{ value: 15, label: '15 min' }, { value: 30, label: '30 min' }, { value: 0, label: 'Sin límite' }]} />
      </Field>
      <Button size="lg" full onClick={run} disabled={meals.length === 0}><Sparkles size={18} /> Generar</Button>
    </Sheet>
  )
}

function SlotSheet({ sel, onClose, week, recipes, current, own }: { own: OwnPrices; sel: { date: string; meal: Meal } | null; onClose: () => void; week: string; recipes: Recipe[]; current?: Slot }) {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  if (!sel) return null
  const pool = recipes.filter((r) => r.meals.includes(sel.meal))
  const shown = (q ? recipes : pool).filter((r) => !q || norm(r.name).includes(norm(q)))
  const choose = async (s: Slot) => { await setSlot(week, sel.date, sel.meal, s); setQ(''); onClose() }
  const random = () => {
    const opts = pool.filter((r) => r.id !== current)
    if (opts.length) choose(opts[Math.floor(Math.random() * opts.length)].id)
  }
  const currentRecipe = current ? recipes.find((r) => r.id === current) : undefined
  return (
    <Sheet open onClose={onClose} title={`${MEAL_LABEL[sel.meal]} · ${fmtDate(sel.date)}`}>
      {currentRecipe && <Button variant="secondary" full onClick={() => { onClose(); nav(`/food/recipe/${currentRecipe.id}`) }}>Ver receta: {currentRecipe.name}</Button>}
      <div className="grid grid-cols-3 gap-2">
        <Button size="sm" variant="secondary" onClick={random}><Shuffle size={16} /> Otra</Button>
        <Button size="sm" variant="secondary" onClick={() => choose(SLOT_CASA)}>En casa</Button>
        <Button size="sm" variant="secondary" onClick={() => choose(SLOT_LIBRE)}>Libre / fuera</Button>
      </div>
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input placeholder="Buscar receta" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" />
      </div>
      <List>
        {shown.map((r) => <Row key={r.id} label={r.name} sub={`${r.timeMin} min · ${DIFF[r.difficulty]}`} value={[costText(recipeCost(r, own)), r.id === current ? '✓' : ''].filter(Boolean).join(' ')} onClick={() => choose(r.id)} />)}
      </List>
      {current && <button className="w-full py-2 text-sm text-danger" onClick={() => choose(null)}>Vaciar</button>}
    </Sheet>
  )
}

// ——— Recetas ———
export function RecipesScreen() {
  const nav = useNavigate()
  const r = useRecipes()
  const [meal, setMeal] = useState<Meal | 'todas'>('todas')
  const [time, setTime] = useState(0)
  const [diff, setDiff] = useState(0)
  const [have, setHave] = useState('')
  const [favOnly, setFavOnly] = useState(false)
  if (!r) return null
  const favs = r.profile.favoriteRecipes ?? []
  const haveWords = have.split(',').map((w) => norm(w)).filter((w) => w.length > 2)
  const matches = (rec: Recipe) => haveWords.filter((w) => rec.ingredients.some((x) => norm(x.name).includes(w))).length
  let list = r.allowed.filter((x) =>
    (meal === 'todas' || x.meals.includes(meal)) && (!time || x.timeMin <= time) && (!diff || x.difficulty <= diff) && (!favOnly || favs.includes(x.id)))
  if (haveWords.length) list = list.filter((x) => matches(x) > 0).sort((a, b) => matches(b) - matches(a))

  return (
    <Page title="Comida">
      <FoodTabs />
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input placeholder="Tengo… (pollo, arroz, huevos)" value={have} onChange={(e) => setHave(e.target.value)} className="pl-10" />
      </div>
      <div className="-mx-4 space-y-2 overflow-x-auto px-4">
        <div className="w-max"><Chips size="sm" value={meal} onChange={setMeal} options={[{ value: 'todas' as const, label: 'Todas' }, ...MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))]} /></div>
        <div className="w-max"><Chips size="sm" value={time} onChange={setTime} options={[{ value: 0, label: 'Cualquier tiempo' }, { value: 10, label: '≤ 10 min' }, { value: 20, label: '≤ 20 min' }, { value: 30, label: '≤ 30 min' }]} /></div>
        <div className="flex w-max gap-2">
          <Chips size="sm" value={diff} onChange={setDiff} options={[{ value: 0, label: 'Cualquier dificultad' }, { value: 1, label: 'Fácil' }, { value: 2, label: 'Hasta media' }]} />
          <button onClick={() => setFavOnly(!favOnly)} className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-sm font-medium ${favOnly ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-2'}`}><Star size={14} /> Favoritas</button>
        </div>
      </div>
      {list.length === 0 ? <Empty>Ninguna receta con esos filtros.</Empty> : (
        <List>
          {list.map((x) => (
            <Row key={x.id} label={<span className="flex items-center gap-1.5">{favs.includes(x.id) && <Star size={14} className="shrink-0 fill-current text-accent" />}{x.name}</span>}
              sub={`${x.timeMin} min · ${DIFF[x.difficulty]} · ${x.meals.map((m) => MEAL_LABEL[m]).join(', ')}${haveWords.length ? ` · ${matches(x)} coincidencia${matches(x) > 1 ? 's' : ''}` : ''}`}
              value={costText(recipeCost(x, r.profile.prices))} onClick={() => nav(`/food/recipe/${x.id}`)} />
          ))}
        </List>
      )}
      <Button variant="secondary" full onClick={() => nav('/food/recipe/new')}><Plus size={18} /> Añadir receta propia</Button>
      <AllergyNote allergies={r.profile.allergies} />
    </Page>
  )
}

export function RecipeDetail() {
  const id = useParams().id!
  const nav = useNavigate()
  const r = useRecipes()
  const [plan, setPlan] = useState(false)
  if (!r) return null
  if (id === 'new') return <RecipeForm allergies={r.profile.allergies} onDone={(nid) => nav(`/food/recipe/${nid}`, { replace: true })} />
  const rec = r.map.get(id)
  if (!rec) return <Navigate to="/food/recipes" replace />
  const blocked = allergenIn(rec, r.profile.allergies)
  const favs = r.profile.favoriteRecipes ?? []
  const fav = favs.includes(rec.id)

  return (
    <Page title={rec.name} back subtitle={`${rec.timeMin} min · ${DIFF[rec.difficulty]} · ${rec.meals.map((m) => MEAL_LABEL[m]).join(', ')}`}
      action={<button aria-label="Favorita" onClick={() => db.profile.update('me', { favoriteRecipes: fav ? favs.filter((x) => x !== rec.id) : [...favs, rec.id] })}
        className={`grid size-10 place-items-center rounded-full ${fav ? 'text-accent' : 'text-muted'}`}><Star size={22} className={fav ? 'fill-current' : ''} /></button>}>
      {blocked && <Banner tone="warn"><b>Contiene {blocked}.</b> Está excluida de menús y sugerencias.</Banner>}
      {r.profile.showProtein && rec.proteinG && <Card><div className="text-sm text-muted">Proteína aproximada por ración</div><div className="text-xl font-semibold">~{rec.proteinG} g</div></Card>}
      <Card>
        <div className="mb-2 font-semibold">Ingredientes · 1 ración</div>
        <ul className="space-y-1.5 text-[15px]">
          {rec.ingredients.map((x, k) => {
            const c = ingredientCost(x, r.profile.prices)
            return (
            <li key={k} className="flex gap-2">
              <span className="flex-1">{x.name}{x.optional && <span className="text-muted"> (opcional)</span>}{x.check && <span className="text-warn"> ⚠</span>}</span>
              {x.qty !== undefined && <span className="tabular text-muted">{String(x.qty).replace('.', ',')}{x.unit ? ' ' + x.unit : ''}</span>}
              <span className="tabular w-16 text-right">{c !== undefined ? eur(c) : <span className="text-muted">—</span>}</span>
            </li>
            )
          })}
        </ul>
        {recipeCost(rec, r.profile.prices).total > 0 && (
          <div className="mt-3 flex border-t border-line pt-3 font-semibold"><span className="flex-1">Coste por ración</span><span className="tabular">{costText(recipeCost(rec, r.profile.prices))}</span></div>
        )}
        <p className="mt-1 text-xs text-muted">Aproximado: solo la cantidad que usas, con precios de Mercadona del {fmtDate(PRICES_DATE)} o los que hayas puesto tú.</p>
        {rec.ingredients.some((x) => x.check) && <p className="mt-2 text-xs text-muted">⚠ Producto preparado: revisa la etiqueta por alérgenos ocultos o trazas.</p>}
      </Card>
      {rec.plate && <Card><div className="text-sm text-muted">Raciones orientativas</div><div className="text-[15px]">{rec.plate}</div></Card>}
      <Card>
        <div className="mb-2 font-semibold">Preparación</div>
        <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-snug">{rec.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
      </Card>
      {rec.tip && <Banner>{rec.tip}</Banner>}
      {!blocked && <Button full onClick={() => setPlan(true)}><Plus size={18} /> Añadir al menú</Button>}
      {rec.custom && <Button variant="danger" full onClick={async () => { if (confirm('¿Borrar esta receta?')) { await db.recipes.delete(rec.id); nav('/food/recipes', { replace: true }) } }}><Trash2 size={18} /> Borrar receta</Button>}
      <AddToPlanSheet open={plan} onClose={() => setPlan(false)} recipe={rec} />
    </Page>
  )
}

function AddToPlanSheet({ open, onClose, recipe }: { open: boolean; onClose: () => void; recipe: Recipe }) {
  const [date, setDate] = useState(todayStr())
  const [meal, setMeal] = useState<Meal>(recipe.meals[0])
  return (
    <Sheet open={open} onClose={onClose} title="Añadir al menú">
      <Field label="Día"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Comida"><Chips value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))} /></Field>
      <Button full size="lg" onClick={async () => { await setSlot(startOfWeek(date), date, meal, recipe.id); onClose() }}>Guardar</Button>
    </Sheet>
  )
}

function RecipeForm({ allergies, onDone }: { allergies: string[]; onDone: (id: string) => void }) {
  const [name, setName] = useState('')
  const [meals, setMeals] = useState<Meal[]>(['comida'])
  const [time, setTime] = useState('20')
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(1)
  const [ings, setIngs] = useState('')
  const [steps, setSteps] = useState('')
  const [protein, setProtein] = useState('')
  const draft = { name, ingredients: ings.split('\n').filter((l) => l.trim()).map((l) => ({ ...parseIngredientLine(l), aisle: 'Despensa' as const })) }
  const blocked = allergenIn(draft, allergies)
  const save = async () => {
    const id = 'custom-' + Date.now().toString(36)
    await db.recipes.add({
      id, name: name.trim(), meals, timeMin: Number(time) || 20, difficulty, custom: true,
      proteinG: Number(protein) || undefined, ingredients: draft.ingredients,
      steps: steps.split('\n').map((s) => s.trim()).filter(Boolean),
    })
    onDone(id)
  }
  return (
    <Page title="Nueva receta" back>
      <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="p. ej. Macarrones de mi madre" /></Field>
      <Field label="Para">
        <div className="flex flex-wrap gap-2">
          {MEALS.map((m) => <button key={m} onClick={() => setMeals(meals.includes(m) ? meals.filter((x) => x !== m) : [...meals, m])}
            className={`h-10 rounded-xl border px-3 text-sm font-medium ${meals.includes(m) ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-2'}`}>{MEAL_LABEL[m]}</button>)}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tiempo (min)"><Input inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <Field label="Dificultad"><Select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value) as 1 | 2 | 3)}><option value={1}>Fácil</option><option value={2}>Media</option><option value={3}>Elaborada</option></Select></Field>
      </div>
      <Field label="Ingredientes (uno por línea)" hint="Ejemplos: «150 g pollo», «2 huevos», «sal». Las cantidades se suman en la lista de la compra.">
        <TextArea rows={6} value={ings} onChange={(e) => setIngs(e.target.value)} />
      </Field>
      <Field label="Pasos (uno por línea)"><TextArea rows={5} value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
      <Field label="Proteína aprox. por ración (g)" hint="Opcional"><Input inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} /></Field>
      {blocked && <Banner tone="warn"><b>Contiene {blocked}</b>, que está en tus alergias. No se puede guardar.</Banner>}
      <Button size="lg" full onClick={save} disabled={!name.trim() || !meals.length || !!blocked}>Guardar receta</Button>
    </Page>
  )
}

// ——— Lista de la compra ———
export function ShoppingScreen() {
  const r = useRecipes()
  const [week, setWeek] = useWeekParam()
  const { plan, list, update } = useShopping(week)
  const [newItem, setNewItem] = useState('')
  if (!r || list === undefined || plan === undefined) return null
  const people = list?.people ?? r.profile.shoppingPeople ?? 1
  const pending = list?.items.filter((x) => !x.checked).length ?? 0

  return (
    <Page title="Comida">
      <FoodTabs />
      <WeekNav week={week} setWeek={setWeek} />
      {!plan ? <Empty>Primero genera el menú de esta semana; la lista sale de ahí y se actualiza sola.</Empty> : (
        <>
          <div className="flex items-center gap-2">
            <Users size={18} className="text-muted" />
            <span className="text-sm text-muted">Raciones por comida</span>
            <span className="flex-1" />
            <Chips size="sm" value={people} onChange={(p) => { db.profile.update('me', { shoppingPeople: p }); syncShopping(week, p) }} options={[1, 2, 3, 4].map((v) => ({ value: v, label: String(v) }))} />
          </div>
          <Button variant="secondary" disabled={!list || pending === 0} onClick={() => shareList(week, list!.items)}><Share2 size={18} /> Compartir lista</Button>
        </>
      )}
      {list && (
        <>
          <div className="px-1 text-sm text-muted">{pending} pendientes de {list.items.length}. Sale del menú de la semana; las comidas «en casa» y «libre» no suman.</div>
          <ShoppingTotal items={list.items} own={r.profile.prices} eaten={plan ? slotsCost(Object.values(plan.days).flatMap((d) => Object.values(d)), r.map, r.profile.prices).total * list.people : 0} />
          <ShoppingChecklist items={list.items} update={update} own={r.profile.prices} />
          <div className="flex gap-2">
            <Input placeholder="Añadir otra cosa" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
            <Button disabled={!newItem.trim()} aria-label="Añadir" onClick={async () => { await update([...list.items, { name: newItem.trim(), qty: '', aisle: 'Otros', checked: false, manual: true }]); setNewItem('') }}><Plus size={18} /></Button>
          </div>
        </>
      )}
    </Page>
  )
}

// ——— Hábitos ———
export function HabitsScreen() {
  const profile = useProfile()
  const [date, setDate] = useState(todayStr())
  const from = addDays(todayStr(), -13)
  const recent = useLiveQuery(() => db.habits.where('date').aboveOrEqual(from).toArray(), [from])
  if (!profile || !recent) return null
  const last7 = recent.filter((h) => h.date >= addDays(todayStr(), -6))
  const sum = (list: HabitDay[], f: (h: HabitDay) => number) => list.reduce((s, h) => s + f(h), 0)
  const stats = [
    { label: 'Días con fruta', v7: last7.filter((h) => (h.fruit ?? 0) > 0).length, v14: recent.filter((h) => (h.fruit ?? 0) > 0).length },
    { label: 'Días con verdura', v7: last7.filter((h) => h.veg).length, v14: recent.filter((h) => h.veg).length },
    { label: 'Días con agua como bebida', v7: last7.filter((h) => h.water).length, v14: recent.filter((h) => h.water).length },
    { label: 'Refrescos', v7: sum(last7, (h) => h.soda ?? 0), v14: sum(recent, (h) => h.soda ?? 0) },
    { label: 'Comida rápida / pedidos', v7: last7.filter((h) => h.fastFood).length, v14: recent.filter((h) => h.fastFood).length },
  ]
  return (
    <Page title="Comida">
      <FoodTabs />
      <Card>
        <div className="mb-1 flex items-center justify-between gap-3">
          <div className="font-semibold">{date === todayStr() ? 'Hoy' : fmtDate(date)}</div>
          <Chips size="sm" value={date} onChange={setDate} options={[{ value: addDays(todayStr(), -1), label: 'Ayer' }, { value: todayStr(), label: 'Hoy' }]} />
        </div>
        <HabitsCard date={date} showProtein={profile.showProtein} />
      </Card>
      <SectionTitle>Resumen</SectionTitle>
      <Card>
        <div className="mb-2 grid grid-cols-[1fr_auto_auto] gap-x-4 text-xs text-muted"><span /><span>7 días</span><span>14 días</span></div>
        {stats.map((s) => (
          <div key={s.label} className="grid grid-cols-[1fr_auto_auto] gap-x-4 border-t border-line py-2 text-[15px]">
            <span>{s.label}</span><span className="tabular w-12 text-right">{s.v7}</span><span className="tabular w-12 text-right">{s.v14}</span>
          </div>
        ))}
      </Card>
      <Banner>
        Objetivos orientativos: fruta a diario, ir introduciendo verdura, agua como bebida habitual, menos refrescos y 1–2 pedidos de comida rápida por semana. Comer fuera también es parte de la vida.
      </Banner>
    </Page>
  )
}
