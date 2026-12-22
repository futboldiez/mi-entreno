import type { Aisle, Ingredient, Recipe } from './db'

const A: Record<string, Aisle> = {
  c: 'Carne y pescado', f: 'Frutas y verduras', l: 'Lácteos y huevos', d: 'Despensa', p: 'Panadería', z: 'Congelados',
}
/** i('Pechuga de pollo', 150, 'g', 'c') — check: producto preparado, revisar etiqueta. */
const i = (name: string, qty: number | undefined, unit: string | undefined, aisle: keyof typeof A, extra: Partial<Ingredient> = {}): Ingredient =>
  ({ name, qty, unit, aisle: A[aisle], ...extra })

const PLATO = 'Proteína: 1–2 palmas · Hidratos: 1–2 puños (más los días de entreno) · Verdura: 1–2 puños'

export const BUILTIN_RECIPES: Recipe[] = [
  // ——— Desayunos ———
  {
    id: 'tostadas-jamon', name: 'Tostadas con tomate y jamón', meals: ['desayuno', 'merienda'], timeMin: 5, difficulty: 1, proteinG: 18,
    ingredients: [i('Pan', 80, 'g', 'p'), i('Tomate', 1, 'ud', 'f'), i('Jamón serrano', 40, 'g', 'c'), i('Aceite de oliva', 1, 'cda', 'd'), i('Fruta de temporada', 1, 'ud', 'f', { optional: true })],
    steps: ['Tuesta el pan.', 'Ralla el tomate y úntalo con un chorrito de aceite.', 'Pon el jamón por encima. Acompaña con una pieza de fruta.'],
  },
  {
    id: 'yogur-fruta-cereales', name: 'Yogur con fruta y cereales', meals: ['desayuno', 'merienda'], timeMin: 3, difficulty: 1, proteinG: 12,
    ingredients: [i('Yogur natural', 2, 'ud', 'l'), i('Plátano o fresas', 1, 'ración', 'f'), i('Cereales', 40, 'g', 'd', { check: true }), i('Chocolate negro', 10, 'g', 'd', { optional: true, check: true })],
    steps: ['Pon los yogures en un bol.', 'Añade la fruta troceada y los cereales.', 'Opcional: ralla un poco de chocolate negro.'],
  },
  {
    id: 'huevos-revueltos-tostada', name: 'Huevos revueltos con tostada', meals: ['desayuno', 'cena'], timeMin: 8, difficulty: 1, proteinG: 22,
    ingredients: [i('Huevos', 3, 'ud', 'l'), i('Pan', 60, 'g', 'p'), i('Naranja', 1, 'ud', 'f')],
    steps: ['Bate los huevos con una pizca de sal.', 'Cuájalos a fuego medio-bajo removiendo, sin que se sequen.', 'Sirve con pan tostado y la naranja.'],
  },
  {
    id: 'tortitas-avena-platano', name: 'Tortitas de avena y plátano', meals: ['desayuno', 'merienda'], timeMin: 15, difficulty: 2, proteinG: 20,
    ingredients: [i('Copos de avena', 50, 'g', 'd', { check: true }), i('Plátano', 1, 'ud', 'f'), i('Huevos', 2, 'ud', 'l'), i('Leche', 50, 'ml', 'l')],
    steps: ['Tritura todo hasta tener una masa.', 'En sartén antiadherente, haz tortitas pequeñas a fuego medio (1–2 min por lado).', 'Sirve con fruta o un poco de chocolate negro.'],
  },
  {
    id: 'leche-cereales-platano', name: 'Leche con cereales y plátano', meals: ['desayuno'], timeMin: 3, difficulty: 1, proteinG: 12,
    ingredients: [i('Leche', 250, 'ml', 'l'), i('Cereales', 50, 'g', 'd', { check: true }), i('Plátano', 1, 'ud', 'f')],
    steps: ['Sirve la leche con los cereales.', 'Añade el plátano en rodajas.'],
  },
  {
    id: 'bocadillo-pavo-queso', name: 'Bocadillo de pavo y queso', meals: ['desayuno', 'merienda', 'cena'], timeMin: 5, difficulty: 1, proteinG: 25,
    ingredients: [i('Pan', 80, 'g', 'p'), i('Pechuga de pavo en lonchas', 60, 'g', 'c', { check: true }), i('Queso en lonchas', 30, 'g', 'l'), i('Tomate', 0.5, 'ud', 'f')],
    steps: ['Abre el pan y monta el pavo, el queso y el tomate.', 'Opcional: tuéstalo en sartén para fundir el queso.'],
  },
  {
    id: 'tostada-atun-tomate', name: 'Tostada de atún y tomate', meals: ['desayuno', 'merienda'], timeMin: 5, difficulty: 1, proteinG: 22,
    ingredients: [i('Pan', 80, 'g', 'p'), i('Atún en lata', 1, 'latas', 'd'), i('Tomate', 1, 'ud', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Tuesta el pan.', 'Pon el tomate en rodajas y el atún escurrido por encima.', 'Termina con un chorrito de aceite.'],
  },
  {
    id: 'yogur-avena-fruta', name: 'Yogur con avena y fruta', meals: ['desayuno', 'merienda'], timeMin: 3, difficulty: 1, proteinG: 15,
    ingredients: [i('Yogur natural', 2, 'ud', 'l'), i('Copos de avena', 40, 'g', 'd', { check: true }), i('Fruta de temporada', 1, 'ud', 'f')],
    steps: ['Mezcla el yogur con la avena.', 'Añade la fruta troceada. Si lo dejas la noche antes en la nevera, queda más cremoso.'],
  },
  // ——— Meriendas ———
  {
    id: 'yogur-fresas-chocolate', name: 'Yogur con fresas y chocolate negro', meals: ['merienda'], timeMin: 2, difficulty: 1, proteinG: 8,
    ingredients: [i('Yogur natural', 1, 'ud', 'l'), i('Fresas', 100, 'g', 'f'), i('Chocolate negro', 10, 'g', 'd', { check: true })],
    steps: ['Trocea las fresas sobre el yogur y añade el chocolate en trocitos.'],
  },
  {
    id: 'fruta-queso-fresco', name: 'Fruta con queso fresco', meals: ['merienda'], timeMin: 2, difficulty: 1, proteinG: 12,
    ingredients: [i('Queso fresco', 100, 'g', 'l'), i('Fruta de temporada', 1, 'ud', 'f')],
    steps: ['Corta el queso fresco en tacos y acompaña con la fruta.'],
  },
  {
    id: 'batido-platano', name: 'Batido de leche y plátano', meals: ['merienda', 'desayuno'], timeMin: 3, difficulty: 1, proteinG: 11,
    ingredients: [i('Leche', 300, 'ml', 'l'), i('Plátano', 1, 'ud', 'f'), i('Cacao puro', 1, 'cdta', 'd', { optional: true, check: true })],
    steps: ['Tritura la leche con el plátano (y el cacao si quieres).'],
  },
  // ——— Comidas ———
  {
    id: 'arroz-pollo-brocoli', name: 'Arroz con pollo y brócoli', meals: ['comida', 'cena'], timeMin: 25, difficulty: 1, proteinG: 40, plate: PLATO,
    ingredients: [i('Pechuga de pollo', 150, 'g', 'c'), i('Arroz', 80, 'g', 'd'), i('Brócoli', 150, 'g', 'f'), i('Ajo', 1, 'diente', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Cuece el arroz.', 'Cuece o haz al vapor el brócoli 5–6 min (que quede al dente, no blando).', 'Dora el pollo en tacos con el ajo, añade el brócoli y saltea 2 min.', 'Mezcla con el arroz. Un toque de salsa de soja le va bien.'],
    tip: 'Si el brócoli no te convence, saltéalo con ajo hasta que se tueste un poco: cambia mucho el sabor.',
  },
  {
    id: 'pasta-bolonesa', name: 'Pasta boloñesa', meals: ['comida'], timeMin: 25, difficulty: 1, proteinG: 38, plate: PLATO,
    ingredients: [i('Pasta', 90, 'g', 'd'), i('Carne picada de ternera', 125, 'g', 'c'), i('Tomate triturado', 200, 'g', 'd'), i('Cebolla', 0.5, 'ud', 'f'), i('Queso rallado', 15, 'g', 'l'), i('Zanahoria', 1, 'ud', 'f', { optional: true })],
    steps: ['Sofríe la cebolla picada (y la zanahoria rallada, que se camufla en la salsa).', 'Añade la carne y dórala.', 'Agrega el tomate y cocina 10–15 min.', 'Mezcla con la pasta cocida y pon el queso.'],
  },
  {
    id: 'pasta-atun', name: 'Pasta con atún y tomate', meals: ['comida', 'cena'], timeMin: 15, difficulty: 1, proteinG: 35, plate: PLATO,
    ingredients: [i('Pasta', 90, 'g', 'd'), i('Atún en lata', 2, 'latas', 'd'), i('Tomate frito', 100, 'g', 'd', { check: true }), i('Calabacín', 0.5, 'ud', 'f'), i('Maíz dulce', 40, 'g', 'd', { optional: true })],
    steps: ['Cuece la pasta.', 'Dora el calabacín en daditos y añade el tomate y el atún escurrido (y el maíz).', 'Mezcla y sirve.'],
  },
  {
    id: 'arroz-cubana', name: 'Arroz a la cubana', meals: ['comida', 'cena'], timeMin: 20, difficulty: 1, proteinG: 18,
    ingredients: [i('Arroz', 80, 'g', 'd'), i('Huevos', 2, 'ud', 'l'), i('Tomate frito', 100, 'g', 'd', { check: true }), i('Calabacín', 0.5, 'ud', 'f'), i('Plátano', 1, 'ud', 'f', { optional: true })],
    steps: ['Cuece el arroz.', 'Haz el calabacín en rodajas a la plancha, bien dorado.', 'Haz los huevos en la misma sartén con muy poco aceite.', 'Sirve con el tomate caliente (y el plátano a la plancha si te gusta).'],
    tip: 'Es bajo en proteína: añade un tercer huevo o acompaña con pollo o pavo.',
  },
  {
    id: 'salmon-patatas', name: 'Salmón al horno con patatas', meals: ['comida', 'cena'], timeMin: 35, difficulty: 1, proteinG: 32, plate: PLATO,
    ingredients: [i('Salmón', 150, 'g', 'c'), i('Patatas', 250, 'g', 'f'), i('Calabacín', 0.5, 'ud', 'f'), i('Limón', 0.5, 'ud', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Corta las patatas en rodajas finas y hornéalas 15 min a 200 °C con aceite y sal.', 'Añade el salmón y el calabacín en rodajas.', 'Hornea 12–15 min más. Termina con limón.'],
  },
  {
    id: 'merluza-horno', name: 'Merluza al horno con patatas', meals: ['comida', 'cena'], timeMin: 30, difficulty: 1, proteinG: 35, plate: PLATO,
    ingredients: [i('Merluza', 200, 'g', 'c'), i('Patatas', 200, 'g', 'f'), i('Brócoli', 100, 'g', 'f'), i('Cebolla', 0.5, 'ud', 'f'), i('Limón', 0.5, 'ud', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Hornea patatas y cebolla en rodajas 15 min a 200 °C.', 'Pon la merluza encima con aceite, sal y limón.', 'Hornea 10–12 min.', 'Acompaña con el brócoli al vapor o salteado con ajo.'],
  },
  {
    id: 'garbanzos-gambas', name: 'Garbanzos con gambas', meals: ['comida', 'cena'], timeMin: 20, difficulty: 1, proteinG: 38,
    ingredients: [i('Garbanzos cocidos', 200, 'g', 'd', { check: true }), i('Gambas peladas', 120, 'g', 'z'), i('Ajo', 2, 'dientes', 'f'), i('Tomate triturado', 100, 'g', 'd'), i('Pimentón', 1, 'cdta', 'd')],
    steps: ['Sofríe el ajo, añade el pimentón y el tomate.', 'Agrega los garbanzos lavados y 5 min de fuego.', 'Añade las gambas al final, 2–3 min.'],
    tip: 'Garbanzos de bote: revisa que la etiqueta no indique lenteja ni trazas de lenteja.',
  },
  {
    id: 'hamburguesa-casera', name: 'Hamburguesa casera con patatas al horno', meals: ['comida', 'cena'], timeMin: 35, difficulty: 1, proteinG: 40,
    ingredients: [i('Carne picada de ternera', 150, 'g', 'c'), i('Pan de hamburguesa', 1, 'ud', 'p', { check: true }), i('Queso en lonchas', 1, 'loncha', 'l'), i('Tomate', 0.5, 'ud', 'f'), i('Lechuga', 1, 'hojas', 'f', { optional: true }), i('Patatas', 250, 'g', 'f')],
    steps: ['Corta las patatas en gajos y hornéalas 25 min a 200 °C con aceite y sal.', 'Forma la hamburguesa con sal y pimienta y hazla a la plancha.', 'Funde el queso encima y monta con tomate y lechuga.'],
  },
  {
    id: 'quesadillas-pollo', name: 'Quesadillas de pollo', meals: ['comida', 'cena'], timeMin: 15, difficulty: 1, proteinG: 42,
    ingredients: [i('Tortillas de trigo', 2, 'ud', 'p', { check: true }), i('Pechuga de pollo', 130, 'g', 'c'), i('Queso rallado', 40, 'g', 'l'), i('Tomate', 1, 'ud', 'f'), i('Cebolla', 0.25, 'ud', 'f', { optional: true }), i('Pimiento', 0.25, 'ud', 'f', { optional: true })],
    steps: ['Haz el pollo en tiras a la plancha con especias.', 'Rellena las tortillas con pollo y queso (y cebolla o pimiento si te animas).', 'Dóralas en sartén 2 min por lado.', 'Acompaña con el tomate en daditos, con sal y limón.'],
  },
  {
    id: 'burritos-ternera', name: 'Burritos de ternera', meals: ['comida', 'cena'], timeMin: 20, difficulty: 1, proteinG: 40,
    ingredients: [i('Tortillas de trigo', 2, 'ud', 'p', { check: true }), i('Carne picada de ternera', 130, 'g', 'c'), i('Arroz', 50, 'g', 'd'), i('Alubias cocidas', 100, 'g', 'd', { check: true }), i('Tomate', 0.5, 'ud', 'f'), i('Queso rallado', 30, 'g', 'l'), i('Especias mexicanas', 1, 'cdta', 'd', { check: true })],
    steps: ['Cuece el arroz.', 'Dora la carne con las especias y añade las alubias.', 'Rellena las tortillas con arroz, carne, tomate en daditos y queso y enróllalas.'],
  },
  {
    id: 'kebab-casero', name: 'Kebab casero de pollo', meals: ['comida', 'cena'], timeMin: 25, difficulty: 1, proteinG: 42,
    ingredients: [i('Pechuga o contramuslo de pollo', 150, 'g', 'c'), i('Pan de pita', 1, 'ud', 'p', { check: true }), i('Yogur natural', 1, 'ud', 'l'), i('Especias para kebab', 1, 'cdta', 'd', { check: true }), i('Tomate', 0.5, 'ud', 'f'), i('Lechuga', 1, 'hojas', 'f')],
    steps: ['Marina el pollo en tiras con las especias 10 min y hazlo a la plancha bien dorado.', 'Salsa: yogur con ajo en polvo, sal y limón.', 'Rellena el pan con pollo, verdura y salsa.'],
  },
  {
    id: 'pizza-casera', name: 'Pizza casera', meals: ['comida', 'cena'], timeMin: 30, difficulty: 2, proteinG: 38,
    ingredients: [i('Masa de pizza', 0.5, 'ud', 'p', { check: true }), i('Tomate frito', 60, 'g', 'd', { check: true }), i('Mozzarella', 80, 'g', 'l'), i('Jamón cocido', 50, 'g', 'c', { check: true }), i('Calabacín', 0.5, 'ud', 'f')],
    steps: ['Extiende la masa y pon el tomate.', 'Añade mozzarella, jamón (o pollo, atún…) y el calabacín en láminas muy finas.', 'Hornea a 220 °C 10–12 min.'],
  },
  {
    id: 'carbonara', name: 'Carbonara', meals: ['comida'], timeMin: 20, difficulty: 2, proteinG: 31,
    ingredients: [i('Pasta', 90, 'g', 'd'), i('Huevos', 2, 'ud', 'l'), i('Bacon o panceta', 40, 'g', 'c'), i('Queso parmesano', 20, 'g', 'l'), i('Brócoli', 100, 'g', 'f'), i('Pimienta negra', undefined, undefined, 'd')],
    steps: ['Cuece la pasta y guarda un poco de agua. Echa el brócoli en la misma olla los últimos 5 min.', 'Dora el bacon sin aceite.', 'Bate huevos con queso y pimienta.', 'Fuera del fuego, mezcla la pasta con el bacon y el huevo, añadiendo agua de cocción hasta que quede cremoso.'],
  },
  {
    id: 'tortilla-patata-calabacin', name: 'Tortilla de patatas y calabacín', meals: ['comida', 'cena'], timeMin: 40, difficulty: 2, proteinG: 22,
    ingredients: [i('Huevos', 3, 'ud', 'l'), i('Patatas', 200, 'g', 'f'), i('Calabacín', 0.5, 'ud', 'f'), i('Aceite de oliva', 2, 'cda', 'd'), i('Tomate', 1, 'ud', 'f'), i('Cebolla', 0.5, 'ud', 'f', { optional: true })],
    steps: ['Pocha la patata y el calabacín en láminas a fuego medio 15–20 min.', 'Escurre y mezcla con los huevos batidos.', 'Cuaja en sartén por ambos lados.', 'Acompaña con tomate aliñado.'],
  },
  {
    id: 'pollo-horno-patatas', name: 'Pollo al horno con patatas', meals: ['comida'], timeMin: 45, difficulty: 1, proteinG: 38, plate: PLATO,
    ingredients: [i('Contramuslo de pollo', 180, 'g', 'c'), i('Patatas', 250, 'g', 'f'), i('Calabacín', 0.5, 'ud', 'f'), i('Limón', 0.5, 'ud', 'f'), i('Ajo', 2, 'dientes', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Pon patatas en gajos y pollo en una bandeja con ajo, limón, aceite y sal.', 'Hornea 40 min a 200 °C, dando la vuelta a mitad y añadiendo entonces el calabacín en rodajas.'],
  },
  {
    id: 'wok-pollo-arroz', name: 'Wok de pollo con arroz', meals: ['comida', 'cena'], timeMin: 20, difficulty: 1, proteinG: 40, plate: PLATO,
    ingredients: [i('Pechuga de pollo', 150, 'g', 'c'), i('Arroz', 80, 'g', 'd'), i('Calabacín', 0.5, 'ud', 'f'), i('Zanahoria', 1, 'ud', 'f'), i('Salsa de soja', 1, 'cda', 'd', { check: true })],
    steps: ['Cuece el arroz.', 'Saltea el pollo en tiras a fuego fuerte.', 'Añade el calabacín y la zanahoria en tiras finas, 3–4 min.', 'Echa la soja y mezcla con el arroz.'],
    tip: 'Las verduras en tiras finas y salteadas con soja suelen entrar mejor que cocidas.',
  },
  {
    id: 'pavo-plancha-arroz', name: 'Pavo a la plancha con arroz', meals: ['comida', 'cena'], timeMin: 15, difficulty: 1, proteinG: 38, plate: PLATO,
    ingredients: [i('Filetes de pavo', 150, 'g', 'c'), i('Arroz', 70, 'g', 'd'), i('Brócoli', 100, 'g', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Cuece el arroz.', 'Haz el pavo a la plancha con sal y especias.', 'Acompaña con brócoli salteado.'],
  },
  {
    id: 'lomo-patatas-brocoli', name: 'Lomo a la plancha con patatas y brócoli', meals: ['comida', 'cena'], timeMin: 30, difficulty: 1, proteinG: 38, plate: PLATO,
    ingredients: [i('Filetes de lomo de cerdo', 150, 'g', 'c'), i('Patatas', 200, 'g', 'f'), i('Brócoli', 100, 'g', 'f'), i('Ajo', 1, 'diente', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Hornea las patatas en gajos 25 min a 200 °C, o cuécelas 15 min.', 'Saltea el brócoli con el ajo hasta que se tueste un poco.', 'Haz el lomo a la plancha 2–3 min por lado.'],
  },
  {
    id: 'merluza-tomate-arroz', name: 'Merluza con tomate y arroz', meals: ['comida', 'cena'], timeMin: 20, difficulty: 1, proteinG: 38, plate: PLATO,
    ingredients: [i('Merluza', 200, 'g', 'c'), i('Tomate triturado', 200, 'g', 'd'), i('Calabacín', 0.5, 'ud', 'f'), i('Arroz', 70, 'g', 'd'), i('Ajo', 1, 'diente', 'f'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Cuece el arroz.', 'Dora el ajo y el calabacín en daditos, añade el tomate y cocina 8 min.', 'Mete la merluza en la salsa, tapa y deja 5–6 min.'],
  },
  {
    id: 'alubias-pollo', name: 'Alubias con pollo y tomate', meals: ['comida', 'cena'], timeMin: 20, difficulty: 1, proteinG: 41,
    ingredients: [i('Alubias cocidas', 200, 'g', 'd', { check: true }), i('Pechuga de pollo', 120, 'g', 'c'), i('Tomate triturado', 150, 'g', 'd'), i('Cebolla', 0.5, 'ud', 'f'), i('Pimentón', 1, 'cdta', 'd'), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Dora el pollo en tacos y resérvalo.', 'Sofríe la cebolla, añade el pimentón y el tomate y cocina 8 min.', 'Echa las alubias lavadas y el pollo, 3–4 min más.'],
    tip: 'Alubias de bote: revisa que la etiqueta no indique lenteja ni trazas de lenteja.',
  },
  // ——— Cenas ———
  {
    id: 'ensalada-garbanzos-atun', name: 'Ensalada de garbanzos y atún', meals: ['cena', 'comida'], timeMin: 10, difficulty: 1, proteinG: 34,
    ingredients: [i('Garbanzos cocidos', 200, 'g', 'd', { check: true }), i('Atún en lata', 1, 'latas', 'd'), i('Huevos', 1, 'ud', 'l'), i('Tomate', 1, 'ud', 'f'), i('Maíz dulce', 40, 'g', 'd', { optional: true }), i('Aceite de oliva', 1, 'cda', 'd')],
    steps: ['Cuece el huevo 10 min.', 'Lava los garbanzos y mézclalos con el atún, el tomate en dados (y el maíz).', 'Añade el huevo y aliña con aceite, sal y limón.'],
    tip: 'Garbanzos de bote: revisa que la etiqueta no indique lenteja ni trazas de lenteja.',
  },
  {
    id: 'tortilla-francesa-pavo', name: 'Tortilla francesa con pavo y pan', meals: ['cena'], timeMin: 10, difficulty: 1, proteinG: 25,
    ingredients: [i('Huevos', 2, 'ud', 'l'), i('Pechuga de pavo en lonchas', 50, 'g', 'c', { check: true }), i('Pan', 60, 'g', 'p'), i('Tomate', 1, 'ud', 'f')],
    steps: ['Haz la tortilla con el pavo picado dentro.', 'Acompaña con pan y tomate aliñado.'],
  },
  {
    id: 'revuelto-calabacin-gambas', name: 'Revuelto de calabacín y gambas', meals: ['cena'], timeMin: 15, difficulty: 1, proteinG: 35,
    ingredients: [i('Huevos', 2, 'ud', 'l'), i('Gambas peladas', 100, 'g', 'z'), i('Calabacín', 0.5, 'ud', 'f'), i('Pan', 50, 'g', 'p')],
    steps: ['Saltea el calabacín en daditos hasta que se dore.', 'Añade las gambas 2 min.', 'Echa los huevos batidos y remueve hasta cuajar.'],
  },
  {
    id: 'sandwich-pollo', name: 'Sándwich de pollo', meals: ['cena', 'comida'], timeMin: 10, difficulty: 1, proteinG: 32,
    ingredients: [i('Pan de molde', 3, 'rebanadas', 'p', { check: true }), i('Pechuga de pollo', 100, 'g', 'c'), i('Queso en lonchas', 1, 'loncha', 'l'), i('Tomate', 0.5, 'ud', 'f'), i('Lechuga', 1, 'hojas', 'f')],
    steps: ['Haz el pollo a la plancha en filetes finos (o usa sobras).', 'Monta el sándwich y tuéstalo.'],
  },
  {
    id: 'crema-calabacin', name: 'Crema de calabacín con huevo y jamón', meals: ['cena'], timeMin: 25, difficulty: 1, proteinG: 20,
    ingredients: [i('Calabacín', 1, 'ud', 'f'), i('Patatas', 100, 'g', 'f'), i('Cebolla', 0.5, 'ud', 'f'), i('Queso fresco o en porciones', 1, 'porción', 'l'), i('Huevos', 1, 'ud', 'l'), i('Jamón serrano', 30, 'g', 'c')],
    steps: ['Cuece calabacín, patata y cebolla troceados 15 min con poca agua.', 'Tritura con el queso hasta que quede cremosa.', 'Sirve con huevo duro picado y taquitos de jamón por encima.'],
    tip: 'Buena forma de introducir verdura: suave, cremosa y con toppings que te gustan.',
  },
  {
    id: 'salmon-plancha-arroz', name: 'Salmón a la plancha con arroz', meals: ['cena', 'comida'], timeMin: 20, difficulty: 1, proteinG: 32, plate: PLATO,
    ingredients: [i('Salmón', 150, 'g', 'c'), i('Arroz', 70, 'g', 'd'), i('Brócoli', 100, 'g', 'f'), i('Salsa de soja', 1, 'cda', 'd', { check: true }), i('Sésamo', 1, 'cdta', 'd', { optional: true })],
    steps: ['Cuece el arroz.', 'Haz el salmón a la plancha por la piel 4 min y 2 min por el otro lado.', 'Sirve en bol con el brócoli salteado, soja (y sésamo): recuerda al sushi.'],
  },
]
