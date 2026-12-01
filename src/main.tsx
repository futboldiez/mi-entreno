import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { ensureSeed } from './seed'
import { closeStaleSessions } from './lib/data'
import { RestTimerProvider } from './components/RestTimer'

// Las actualizaciones se aplican solas, pero nunca en mitad de un entreno (recargar la página cortaría el registro).
let updatePending = false
const inSession = () => location.hash.startsWith('#/session/')
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    if (inSession()) updatePending = true
    else updateSW(true)
  },
})
addEventListener('hashchange', () => {
  if (reloadPending && !inSession()) location.reload()
  else if (updatePending && !inSession()) updateSW(true)
})
// Si la versión nueva se activa sin que el plugin recargue (p. ej. si se detecta con la app ya abierta
// hace rato), recarga igualmente; en mitad de un entreno espera a que salgas de la sesión.
let reloadPending = false
const hadController = !!navigator.serviceWorker?.controller
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  if (!hadController) return
  if (inSession()) reloadPending = true
  else location.reload()
})

// Sigue el tema del sistema si el usuario eligió "Automático".
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if ((localStorage.getItem('theme') ?? 'system') === 'system') document.documentElement.classList.toggle('dark', e.matches)
})

ensureSeed()
  .then(() => closeStaleSessions())
  .catch((e) => console.error('Error preparando la base de datos', e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <RestTimerProvider>
          <App />
        </RestTimerProvider>
      </StrictMode>,
    )
  })
