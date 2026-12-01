# Mi Entreno

App personal de entrenamiento, evolución física y salud. Es una PWA: se instala en el iPhone desde Safari y funciona sin conexión. **No hay servidor: los datos viven solo en el dispositivo** (IndexedDB).

## Instalar en el iPhone

1. Abre la dirección de la app en **Safari** (no en Chrome).
2. Botón **Compartir** → **Añadir a pantalla de inicio**.
3. Ábrela siempre desde ese icono. Los datos del icono y los de Safari son independientes.

## Copias de seguridad

- *Más → Copias de seguridad y datos → Hacer copia*: genera un JSON. Guárdalo en Archivos o iCloud Drive.
- Haz una copia cada semana. Si borras el icono de la pantalla de inicio, los datos se pierden.
- La copia normal **no incluye fotos**. Si quieres guardarlas también, usa *Copia completa con fotos* (ocupa más).
- *Importar copia* restaura todo (reemplaza lo que haya; las fotos solo si la copia las incluye).

## Suplementos

*Comida → Suplementos* (y en *Hoy*): creatina, proteína u otros, con dosis, producto, composición, revisión de alérgenos, fechas de inicio e interrupción, tomas, historial, efectos y recordatorio opcional dentro de la app. El análisis del peso marca el inicio de la creatina para no interpretar una subida por agua como grasa. La app no recomienda dosis mayores ni suplementos nuevos.

## Desarrollo (en el PC)

```
npm install
npm run dev      # http://localhost:5173
npm run build    # comprueba tipos y genera dist/
```

## Publicación

Cada `git push` a `main` publica la app en GitHub Pages mediante `.github/workflows/deploy.yml`.
En el repositorio: *Settings → Pages → Source: GitHub Actions*.

## Estructura

- `src/db.ts`: modelo de datos (Dexie / IndexedDB).
- `src/seed.ts`: biblioteca de ejercicios y rutina inicial.
- `src/lib/progression.ts`: doble progresión; con molestias recientes nunca sugiere subir carga.
- `src/lib/pain.ts`: avisos de valoración profesional (dolor ≥ 7, empeora o persiste más de 2 semanas).
- `src/recipes.ts`: recetario. `src/lib/food.ts`: exclusión de alérgenos, generador de menú y lista de la compra.
- `src/lib/cardio.ts`: fases del plan de cardio y señales para avanzar.
- `src/lib/assistant.ts`: reglas del asistente local (hechos / estimación / sugerencia / por qué). `src/lib/aiExport.ts`: texto opcional para IA externa. `src/lib/learn.ts`: explicaciones.
- `src/lib/supplements.ts`: suplementos, tomas y proteína de los batidos.
- `src/lib/photos.ts`: compresión local de fotos (sin metadatos). `src/lib/stats.ts` y `src/lib/report.ts`: gráficas, informe mensual y cronología.
- `src/screens/`: pantallas (Hoy, Entreno, Cardio, Comida, Progreso, Salud, Más).

## Fases

1. ✅ MVP: rutina, registro de series con temporizador, historial, progresión, peso, evaluaciones, molestias y copias.
2. ✅ Cardio progresivo por fases (avanza según tolerancia, no por fecha), registro de actividades, menú semanal generado, recetas sin lentejas, lista de la compra, hábitos y check-in semanal.
3. ✅ Fotos privadas (solo en el dispositivo, sin análisis) con comparador deslizante, gráficas de fuerza, volumen por grupo y constancia, informe mensual y cronología.
4. ✅ Asistente local (sin conexión ni API de pago): resumen semanal, tendencias, estancamientos con posibles causas, sugerencias de carga, recuperación, cardio, recetas y propuestas de rutina que solo se aplican si las apruebas (nueva versión). Opcional y desactivado por defecto: texto para pegar en una IA externa, eligiendo qué datos incluir y con consentimiento explícito; nunca incluye fotos ni nombre.
