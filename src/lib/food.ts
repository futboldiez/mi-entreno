import { db, MEALS, type Meal, type MealPlan, type Recipe, type ShoppingItem, type Slot } from '../db'
import { addDays } from './dates'
import { fmtNum } from './format'

export const MEAL_LABEL: Record<Meal, string> = { desayuno: 'Desayuno', comida: 'Comida', merienda: 'Merienda', cena: 'Cena' }
export const SLOT_CASA = 'casa'
export const SLOT_LIBRE = 'libre'

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** 'Lentejas' → 'lenteja' para detectar también el singular. */
const stem = (s: string) => norm(s).replace(/(es|s)$/, '')

/** Devuelve el alérgeno encontrado en la receta, o undefined si es apta. */
export function allergenIn(recipe: Pick<Recipe, 'name' | 'ingredients'>, allergies: string[]): string | undefined {
  const text = norm([recipe.name, ...recipe.ingredients.map((x) => x.name)].join(' | '))
  return allergies.find((a) => a.trim() && text.includes(stem(a)))
}

export function allowedRecipes(recipes: Recipe[], allergies: string[]) {
  return recipes.filter((r) => !allergenIn(r, allergies))
}

export function slotLabel(slot: Slot | undefined, recipes: Map<string, Recipe>) {
  if (!slot) return undefined
  if (slot === SLOT_CASA) return 'Lo que haya en casa'
  if (slot === SLOT_LIBRE) return 'Comida libre / fuera'
  return recipes.get(slot)?.name ?? 'Receta eliminada'
}

export interface GenOptions {
  meals: Meal[]
  homeMeals: Meal[] // las cocina casa
  freeMeals: number // comidas libres en la semana
  weekdayMaxMin?: number
  favorites: string[]
}

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let k = b.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [b[k], b[j]] = [b[j], b[k]] } return b }

export type FoodGroup = 'pescado' | 'legumbre' | 'carne roja' | 'ave' | 'huevo' | 'embutido' | 'verdura' | 'fruta'
const GROUPS: [FoodGroup, RegExp][] = [
  ['embutido', /jamon|pavo en lonchas|bacon|panceta|chorizo|salchich|fuet|lomo embuchado/],
  ['pescado', /salmon|merluza|atun|gamba|bacalao|sardina|dorada|lubina|langostino|pescado/],
  ['legumbre', /garbanzo|alubia|judias blancas|guisante|soja texturizada/],
  ['carne roja', /ternera|cerdo|carne picada|vacuno|cordero/],
  ['ave', /pollo|pavo/],
  ['huevo', /huevo/],
  ['verdura', /tomate(?! frito)|brocoli|calabacin|zanahoria|lechuga|pimiento|cebolla|espinaca|judias verdes|champinon|calabaza|pepino|esparrago/],
  ['fruta', /platano|fruta|naranja|fresa|manzana|pera|mandarina|kiwi|uva|sandia|melon|pina/],
]
/** Qué aporta un plato, según sus ingredientes (los opcionales no cuentan). Un chorrito de cebolla no es verdura. */
export function groupsIn(r: Recipe): Set<FoodGroup> {
  const out = new Set<FoodGroup>()
  for (const ing of r.ingredients) {
    if (ing.optional) continue
    const g = GROUPS.find(([, re]) => re.test(norm(ing.name)))?.[0]
    if (g === 'verdura' && ing.unit === 'ud' && (ing.qty ?? 1) < 0.5) continue
    if (g) out.add(g)
  }
  return out
}

/** Comidas y cenas de la semana con cada cosa, y días con fruta y verdura. Lo de casa y lo libre no se sabe. */
export function weekMix(plan: MealPlan, recipes: Map<string, Recipe>) {
  const m = { pescado: 0, legumbre: 0, roja: 0, embutido: 0, fruta: 0, verdura: 0 }
  for (const day of Object.values(plan.days)) {
    const all = MEALS.map((k) => ({ k, r: day[k] ? recipes.get(day[k]!) : undefined })).filter((x) => x.r).map((x) => ({ k: x.k, g: groupsIn(x.r!) }))
    const main = all.filter((x) => x.k === 'comida' || x.k === 'cena')
    m.pescado += main.filter((x) => x.g.has('pescado')).length
    m.legumbre += main.filter((x) => x.g.has('legumbre')).length
    m.roja += main.filter((x) => x.g.has('carne roja')).length
    m.embutido += all.filter((x) => x.g.has('embutido')).length
    if (all.some((x) => x.g.has('fruta'))) m.fruta++
    if (all.some((x) => x.g.has('verdura'))) m.verdura++
  }
  return m
}

/**
 * Lo lejos que queda un menú de un reparto variado (0 = perfecto). Orientado por las recomendaciones de AESAN (2022):
 * pescado al menos 3 veces por semana, más legumbre, menos carne roja y embutido, fruta y verdura a diario.
 * Es flexible a propósito: ningún plato queda prohibido.
 */
function imbalance(plan: MealPlan, recipes: Map<string, Recipe>) {
  const m = weekMix(plan, recipes)
  const days = Object.values(plan.days).map((d) => MEALS.map((k) => (d[k] ? recipes.get(d[k]!) : undefined)))
  const mains = days.reduce((n, d) => n + (d[1] ? 1 : 0) + (d[3] ? 1 : 0), 0)
  // Con pocas comidas planificadas se pide en proporción.
  const want = (n: number) => Math.min(n, Math.round((mains * n) / 7))
  let bad = 0
  bad += 6 * Math.max(0, want(3) - m.pescado) + 6 * Math.max(0, want(2) - m.legumbre)
  bad += 4 * Math.max(0, m.pescado - Math.ceil(mains * 0.5)) + 4 * Math.max(0, m.roja - 2) + 4 * Math.max(0, m.embutido - 3)
  const snack = days.some((d) => d[0] || d[2])
  bad += (snack ? 3 : 0) * (days.length - m.fruta) + 2 * (days.length - m.verdura)
  const times = new Map<string, number>()
  let before = new Set<FoodGroup>()
  for (const d of days) {
    const ids = d.filter((r) => !!r).map((r) => r!.id)
    bad += 10 * (ids.length - new Set(ids).size) // el mismo plato dos veces en un día
    for (const id of ids) times.set(id, (times.get(id) ?? 0) + 1)
    const g = d.map((r) => (r ? groupsIn(r) : new Set<FoodGroup>()))
    if (g.filter((x) => x.has('embutido')).length > 1) bad += 4
    if (g.filter((x) => x.has('huevo')).length > 1) bad += 2
    const proteins = (x: Set<FoodGroup>) => (['pescado', 'carne roja', 'ave'] as const).filter((k) => x.has(k))
    if (proteins(g[1]).some((k) => g[3].has(k))) bad += 2
    if (proteins(g[3]).some((k) => before.has(k))) bad += 1
    before = g[3]
  }
  for (const n of times.values()) bad += n > 2 ? 3 * (n - 2) : 0
  return bad
}

/** Hace muchos menús al azar y se queda con el más variado. */
export function generatePlan(weekStart: string, recipes: Recipe[], o: GenOptions): MealPlan {
  const map = new Map(recipes.map((r) => [r.id, r]))
  let best = randomPlan(weekStart, recipes, o), score = imbalance(best, map)
  for (let k = 0; k < 400 && score > 0; k++) {
    const p = randomPlan(weekStart, recipes, o), v = imbalance(p, map)
    if (v < score) { best = p; score = v }
  }
  return best
}

function randomPlan(weekStart: string, recipes: Recipe[], o: GenOptions): MealPlan {
  const days: MealPlan['days'] = {}
  const used = new Map<Meal, Set<string>>()
  // Comidas libres: cena del viernes, cena del sábado, comida del sábado…
  const freeSlots: [number, Meal][] = ([[4, 'cena'], [5, 'cena'], [5, 'comida'], [6, 'comida']] as [number, Meal][]).slice(0, o.freeMeals)
  for (let d = 0; d < 7; d++) {
    const date = addDays(weekStart, d)
    days[date] = {}
    for (const m of MEALS) {
      if (!o.meals.includes(m)) continue
      if (freeSlots.some(([fd, fm]) => fd === d && fm === m)) { days[date][m] = SLOT_LIBRE; continue }
      if (o.homeMeals.includes(m)) { days[date][m] = SLOT_CASA; continue }
      const weekday = d < 5
      let pool = recipes.filter((r) => r.meals.includes(m) && (!weekday || !o.weekdayMaxMin || r.timeMin <= o.weekdayMaxMin))
      if (pool.length === 0) pool = recipes.filter((r) => r.meals.includes(m))
      const u = used.get(m) ?? new Set<string>()
      const fresh = pool.filter((r) => !u.has(r.id))
      const candidates = fresh.length ? fresh : pool
      // Las favoritas tienen el doble de probabilidad.
      const weighted = shuffle(candidates.flatMap((r) => (o.favorites.includes(r.id) ? [r, r] : [r])))
      const pick = weighted[0]
      if (pick) { days[date][m] = pick.id; u.add(pick.id); used.set(m, u) }
    }
  }
  return { weekStart, days }
}

/** Un mismo producto con dos unidades salía en dos líneas y se habría comprado dos veces. */
function sameUnit(ing: Recipe['ingredients'][number]) {
  if (ing.unit === 'diente') return { ...ing, unit: 'dientes' }
  if (ing.unit === 'loncha' && ing.qty !== undefined && ing.name === 'Queso en lonchas') return { ...ing, unit: 'g', qty: ing.qty * 25 }
  return ing
}

export function buildShopping(plan: MealPlan, recipes: Map<string, Recipe>, people: number, previous?: ShoppingItem[]): ShoppingItem[] {
  const acc = new Map<string, { name: string; unit?: string; qty: number; hasQty: boolean; aisle: ShoppingItem['aisle']; check?: boolean; optional: boolean }>()
  for (const day of Object.values(plan.days)) {
    for (const slot of Object.values(day)) {
      const r = slot ? recipes.get(slot) : undefined
      if (!r) continue
      for (const raw of r.ingredients) {
        const ing = sameUnit(raw)
        const key = norm(ing.name) + '|' + (ing.unit ?? '')
        const cur = acc.get(key) ?? { name: ing.name, unit: ing.unit, qty: 0, hasQty: false, aisle: ing.aisle, check: ing.check, optional: !!ing.optional }
        if (ing.qty !== undefined) { cur.qty += ing.qty * people; cur.hasQty = true }
        cur.optional = cur.optional && !!ing.optional
        acc.set(key, cur)
      }
    }
  }
  const prevChecked = new Set((previous ?? []).filter((x) => x.checked).map((x) => norm(x.name)))
  const items: ShoppingItem[] = [...acc.values()].map((x) => ({
    name: x.name + (x.optional ? ' (opcional)' : ''),
    qty: x.hasQty ? `${fmtNum(roundQty(x.qty, x.unit))}${x.unit ? ' ' + x.unit : ''}` : '',
    amount: x.hasQty ? x.qty : undefined, unit: x.unit,
    aisle: x.aisle, check: x.check, checked: prevChecked.has(norm(x.name + (x.optional ? ' (opcional)' : ''))),
  }))
  const manual = (previous ?? []).filter((x) => x.manual)
  return [...items, ...manual].sort((a, b) => a.aisle.localeCompare(b.aisle) || a.name.localeCompare(b.name))
}

function roundQty(q: number, unit?: string) {
  // Siempre hacia arriba: mejor que sobre a que falte.
  if (unit === 'g' || unit === 'ml') return q >= 100 ? Math.ceil(q / 50) * 50 : Math.ceil(q / 10) * 10
  return Math.ceil(q * 2) / 2
}

export function shoppingText(items: ShoppingItem[]) {
  const groups = new Map<string, ShoppingItem[]>()
  for (const it of items.filter((x) => !x.checked)) groups.set(it.aisle, [...(groups.get(it.aisle) ?? []), it])
  return [...groups].map(([aisle, list]) => `${aisle}\n${list.map((x) => `• ${x.name}${x.qty ? ' — ' + x.qty : ''}`).join('\n')}`).join('\n\n')
}

/** Ingredientes parseados de líneas tipo "150 g pollo" o "2 huevos". */
export function parseIngredientLine(line: string) {
  const m = line.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|ud|uds|cda|cdta|latas?|dientes?|rebanadas?)?\s+(?:de\s+)?(.+)$/i)
  if (!m) return { name: line.trim() }
  return { qty: Number(m[1].replace(',', '.')), unit: m[2]?.toLowerCase(), name: m[3].trim() }
}

/**
 * Rehace la lista de la compra de esa semana a partir de su menú, conservando lo ya tachado y lo añadido a mano.
 * Solo escribe si algo cambia. Sin menú, no toca nada.
 */
export async function syncShopping(weekStart: string, people?: number) {
  const plan = await db.mealPlans.get(weekStart)
  if (!plan) return
  const [list, profile, recipes] = await Promise.all([db.shopping.get(weekStart), db.profile.get('me'), db.recipes.toArray()])
  const p = people ?? list?.people ?? profile?.shoppingPeople ?? 1
  const items = buildShopping(plan, new Map(recipes.map((r) => [r.id, r])), p, list?.items)
  if (list && list.people === p && JSON.stringify(list.items) === JSON.stringify(items)) return
  await db.shopping.put({ weekStart, people: p, items })
}

export async function setSlot(weekStart: string, date: string, meal: Meal, slot: Slot) {
  const plan = (await db.mealPlans.get(weekStart)) ?? { weekStart, days: {} }
  plan.days[date] = { ...(plan.days[date] ?? {}), [meal]: slot }
  await db.mealPlans.put(plan)
}

export const PORTION_GUIDE = [
  { label: 'Proteína', amount: '1–2 palmas', detail: 'Pollo, pavo, ternera, pescado, huevos, gambas…' },
  { label: 'Hidratos', amount: '1–2 puños', detail: 'Arroz, pasta, patata, pan. Más cantidad los días de entreno.' },
  { label: 'Verdura', amount: '1–2 puños', detail: 'Calabacín, brócoli… o la que vayas probando.' },
  { label: 'Grasas', amount: '1 pulgar', detail: 'Aceite de oliva, queso, chocolate negro.' },
  { label: 'Fruta', amount: '1 pieza', detail: 'En desayuno, merienda o postre.' },
]
