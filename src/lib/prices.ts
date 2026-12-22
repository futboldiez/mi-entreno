import type { Ingredient, Recipe, ShoppingItem } from '../db'

/**
 * Precios de referencia: tienda online de Mercadona (tienda.mercadona.es), consultados el 2026-12-23.
 * Son un punto de partida: cada uno se puede cambiar en la app por lo que pagas tú (Profile.prices).
 */
export const PRICES_DATE = '2026-12-23'

export interface Price {
  /** Lo que cuesta el envase o la pieza, en euros. */
  price: number
  pack: string
  /** Cuánto trae, en cada unidad que usan las recetas. */
  per: Record<string, number>
  /** Dura semanas (aceite, especias…): no se suma a la compra de cada semana. */
  staple?: boolean
}
const p = (price: number, pack: string, per: Price['per'], staple?: boolean): Price => ({ price, pack, per, staple })

/** Cucharadas de 15 ml, cucharaditas de unos 3 g y piezas de tamaño medio. */
const PRICES: Record<string, Price> = {
  'pan': p(0.90, 'barra integral 100 % (230 g)', { g: 230 }),
  'pan de molde': p(0.90, 'integral 100 %, 16 rebanadas', { rebanadas: 16, g: 460 }),
  'pan de hamburguesa': p(0.95, 'pan rústico, paquete de 4', { ud: 4 }),
  'pan de pita': p(2.00, 'paquete de 5', { ud: 5 }),
  'tortillas de trigo': p(1.55, 'integrales, paquete de 10', { ud: 10 }),
  'masa de pizza': p(1.50, 'masa de 400 g', { ud: 1, g: 400 }),
  'tomate': p(0.53, 'pieza', { ud: 1, g: 210 }),
  'fruta de temporada': p(0.44, 'pieza', { ud: 1, g: 220 }),
  'platano': p(0.42, 'pieza', { ud: 1, g: 170 }),
  'platano o fresas': p(0.42, 'pieza', { 'ración': 1 }),
  'naranja': p(0.60, 'pieza', { ud: 1, g: 310 }),
  'fresas': p(6.00, 'bandeja de 500 g', { g: 500 }),
  'limon': p(0.48, 'pieza', { ud: 1, g: 190 }),
  'brocoli': p(1.16, 'pieza de 430 g', { g: 430, ud: 1 }),
  'calabacin': p(0.76, 'pieza', { ud: 1, g: 400 }),
  'pimiento': p(1.02, 'pieza', { ud: 1, g: 350 }),
  'patatas': p(0.46, 'patata de 240 g', { g: 240, ud: 1 }),
  'cebolla': p(1.40, 'malla de 1 kg', { ud: 6, g: 1000 }),
  'zanahoria': p(0.80, 'bolsa de 500 g', { ud: 5, g: 500 }),
  'lechuga': p(0.90, 'pieza', { hojas: 12, ud: 1 }),
  'ajo': p(1.70, 'malla de 250 g', { diente: 45, dientes: 45 }, true),
  'jamon serrano': p(2.45, 'paquete de 120 g', { g: 120 }),
  'jamon cocido': p(2.00, 'jamón extra, paquete de 200 g', { g: 200 }),
  'pechuga de pavo en lonchas': p(2.85, 'pavo 92 %, paquete de 200 g', { g: 200 }),
  'bacon o panceta': p(1.95, 'paquete de 260 g', { g: 260 }),
  'pechuga de pollo': p(4.31, 'bandeja de 560 g', { g: 560 }),
  'contramuslo de pollo': p(3.74, 'bandeja de 550 g', { g: 550 }),
  'pechuga o contramuslo de pollo': p(3.74, 'bandeja de 550 g', { g: 550 }),
  'filetes de lomo de cerdo': p(3.91, 'bandeja de 550 g', { g: 550 }),
  'filetes de pavo': p(5.16, 'bandeja de 590 g', { g: 590 }),
  'carne picada de ternera': p(5.50, 'bandeja de 500 g', { g: 500 }),
  'salmon': p(8.22, 'bandeja de 350 g', { g: 350 }),
  'merluza': p(5.15, 'bolsa de 500 g', { g: 500 }),
  'gambas peladas': p(4.90, 'bolsa de 360 g', { g: 360 }),
  'yogur natural': p(1.00, 'pack de 6', { ud: 6 }),
  'huevos': p(3.05, 'docena', { ud: 12 }),
  'leche': p(0.83, 'brik de 1 l', { ml: 1000 }),
  'queso en lonchas': p(2.50, 'paquete de 12 lonchas', { g: 300, loncha: 12 }),
  'queso fresco': p(1.15, 'pack de 4 (250 g)', { g: 250 }),
  'queso fresco o en porciones': p(1.95, 'caja de 24 porciones', { 'porción': 24 }),
  'queso rallado': p(1.60, 'bolsa de 200 g', { g: 200 }),
  'queso parmesano': p(1.65, 'bolsa de 100 g', { g: 100 }),
  'mozzarella': p(0.90, 'bola de 125 g', { g: 125 }),
  'cereales': p(1.50, 'copos de maíz 0 % azúcar añadido, 500 g', { g: 500 }),
  'copos de avena': p(1.30, 'caja de 800 g', { g: 800 }),
  'chocolate negro': p(1.75, '85 % cacao, tableta de 100 g', { g: 100 }),
  'arroz': p(1.20, 'paquete de 1 kg', { g: 1000 }),
  'pasta': p(0.85, 'paquete de 500 g', { g: 500 }),
  'tomate triturado': p(0.55, 'bote de 400 g', { g: 400 }),
  'tomate frito': p(1.10, 'sin azúcar añadido, tarro de 560 g', { g: 560 }),
  'atun en lata': p(4.20, 'al natural, pack de 6 latas', { latas: 6, lata: 6 }),
  'maiz dulce': p(1.55, 'pack de 3 latas (450 g)', { g: 450 }),
  'garbanzos cocidos': p(0.80, 'tarro de 400 g escurrido', { g: 400 }),
  'alubias cocidas': p(1.20, 'tarro de 400 g escurrido', { g: 400 }),
  'aceite de oliva': p(4.00, 'botella de 1 l', { cda: 66, ml: 1000 }, true),
  'salsa de soja': p(1.20, 'botella de 250 ml', { cda: 16, ml: 250 }, true),
  'cacao puro': p(4.40, 'bote de 265 g', { cdta: 88, g: 265 }, true),
  'pimenton': p(1.30, 'bote de 75 g', { cdta: 25, g: 75 }, true),
  'pimienta negra': p(1.30, 'bote de 70 g', { cdta: 23, g: 70 }, true),
  'sesamo': p(1.50, 'bolsa de 150 g', { cdta: 50, g: 150 }, true),
  'especias mexicanas': p(0.90, 'sobre de 17 g', { cdta: 6, g: 17 }, true),
  'especias para kebab': p(1.10, 'bote de 57 g', { cdta: 19, g: 57 }, true),
}

/** Formas cortas de escribirlo en una receta propia. */
const ALIAS: Record<string, string> = {
  pollo: 'pechuga de pollo', pavo: 'filetes de pavo', ternera: 'carne picada de ternera', cerdo: 'filetes de lomo de cerdo', lomo: 'filetes de lomo de cerdo', 'carne picada': 'carne picada de ternera',
  atun: 'atun en lata', gambas: 'gambas peladas', yogur: 'yogur natural', aceite: 'aceite de oliva', avena: 'copos de avena',
  macarrones: 'pasta', espaguetis: 'pasta', garbanzos: 'garbanzos cocidos', alubias: 'alubias cocidas', bacon: 'bacon o panceta', parmesano: 'queso parmesano',
}

export type OwnPrices = Record<string, number> | undefined

export const priceKey = (name: string) =>
  name.replace(/ \(opcional\)$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const singular = (s: string) => s.replace(/(es|s)$/, '')
const BY_SINGULAR = new Map(Object.keys(PRICES).map((k) => [singular(k), k]))

export function priceOf(name: string, own?: OwnPrices): (Price & { own: boolean }) | undefined {
  const key = priceKey(name)
  const base = PRICES[key] ?? PRICES[ALIAS[key]] ?? PRICES[BY_SINGULAR.get(singular(key)) ?? '']
  const mine = own?.[key]
  if (mine !== undefined) return { ...(base ?? { pack: '', per: {} }), price: mine, own: true }
  return base && { ...base, own: false }
}

/** Parte del envase que se usa. undefined: no se puede calcular con esa unidad. */
function share(pr: Price, qty: number, unit = 'ud') {
  const [q, u] = unit === 'kg' ? [qty * 1000, 'g'] : unit === 'l' ? [qty * 1000, 'ml'] : [qty, unit === 'uds' ? 'ud' : unit]
  return pr.per[u] ? q / pr.per[u] : undefined
}

/** Lo que cuesta la cantidad que lleva la receta, no el envase entero. */
export function ingredientCost(ing: Ingredient, own?: OwnPrices) {
  const pr = priceOf(ing.name, own)
  const s = pr && ing.qty !== undefined ? share(pr, ing.qty, ing.unit) : undefined
  return pr && s !== undefined ? pr.price * s : undefined
}

export interface Cost { total: number; /** Ingredientes con cantidad pero sin precio. */ missing: number }

export function recipeCost(r: Recipe, own?: OwnPrices): Cost {
  const c: Cost = { total: 0, missing: 0 }
  for (const ing of r.ingredients) {
    const v = ingredientCost(ing, own)
    if (v !== undefined) c.total += v
    else if (ing.qty !== undefined) c.missing++
  }
  return c
}

export interface ItemCost { cost: number; packs: number; pack: string; staple: boolean; own: boolean }

/** Lo que pagas en caja por una línea de la lista: envases enteros. */
export function itemCost(it: ShoppingItem, own?: OwnPrices): ItemCost | undefined {
  const pr = priceOf(it.name, own)
  if (!pr) return undefined
  // Lo añadido a mano no lleva cantidad: se cuenta uno.
  const s = it.amount === undefined ? 1 : share(pr, it.amount, it.unit)
  if (s === undefined && !pr.own) return undefined
  const packs = Math.max(1, Math.ceil((s ?? 1) - 0.001))
  return { cost: packs * pr.price, packs, pack: pr.pack, staple: !!pr.staple, own: pr.own }
}

export function shoppingCost(items: ShoppingItem[], own?: OwnPrices) {
  const out = { total: 0, pending: 0, staples: 0, missing: 0 }
  for (const it of items) {
    const c = itemCost(it, own)
    if (!c) out.missing++
    else if (c.staple) out.staples += it.checked ? 0 : c.cost
    else { out.total += c.cost; if (!it.checked) out.pending += c.cost }
  }
  return out
}

/** Lo que cuesta lo que se come en esas comidas («en casa» y «libre» no suman). */
export function slotsCost(slots: (string | null | undefined)[], recipes: Map<string, Recipe>, own?: OwnPrices): Cost {
  const out: Cost = { total: 0, missing: 0 }
  for (const s of slots) {
    const r = s ? recipes.get(s) : undefined
    if (!r) continue
    const c = recipeCost(r, own)
    out.total += c.total
    out.missing += c.missing
  }
  return out
}

export const eur = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€'
/** Coste con aviso cuando falta algún precio: «desde 1,80 €». */
export const costText = (c: Cost) => (c.total === 0 ? '' : (c.missing ? 'desde ' : '') + eur(c.total))
