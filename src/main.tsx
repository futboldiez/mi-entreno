import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { ensureSeed } from './seed'
import { RestTimerProvider } from './components/RestTimer'

registerSW({ immediate: true })

// Sigue el tema del sistema si el usuario eligió "Automático".
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if ((localStorage.getItem('theme') ?? 'system') === 'system') document.documentElement.classList.toggle('dark', e.matches)
})

ensureSeed()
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
