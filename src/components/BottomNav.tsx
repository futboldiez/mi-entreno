import { Link, useLocation } from 'react-router'
import { Home, Dumbbell, LineChart, Utensils, Menu } from 'lucide-react'

const TABS = [
  { to: '/', label: 'Hoy', icon: Home, match: [] as string[] },
  { to: '/train', label: 'Entreno', icon: Dumbbell, match: ['/train', '/cardio', '/history', '/library', '/exercise', '/routine', '/rir'] },
  { to: '/food', label: 'Comida', icon: Utensils, match: ['/food'] },
  { to: '/progress', label: 'Progreso', icon: LineChart, match: ['/progress', '/evaluation', '/photos', '/report', '/timeline'] },
  { to: '/more', label: 'Más', icon: Menu, match: ['/more', '/assistant', '/health', '/pain', '/checkin', '/profile', '/data', '/about'] },
]

/** Alto de la barra más su separación del borde (para lo que flota encima). */
export const NAV_HEIGHT = 76

/**
 * Barra flotante. La pastilla amarilla se desliza hasta la pestaña elegida:
 * así se ve de dónde vienes y a dónde vas (220 ms, sin rebote).
 */
export function BottomNav() {
  const { pathname } = useLocation()
  const idx = TABS.findIndex(({ to, match }) => (to === '/' ? pathname === '/' : match.some((m) => pathname === m || pathname.startsWith(m + '/'))))
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-safe" aria-label="Secciones">
      <div className="relative mx-auto mb-2 flex h-[64px] max-w-md rounded-[26px] bg-surface/85 p-1.5 shadow-[0_8px_30px_-12px_rgb(0_0_0/0.45)] ring-1 ring-line/70 backdrop-blur-xl">
        {idx >= 0 && (
          <span aria-hidden className="nav-indicator absolute inset-y-1.5 left-1.5 rounded-[20px] bg-accent-fill transition-transform duration-[220ms] ease-[var(--ease-out)]"
            style={{ width: `calc((100% - 12px) / ${TABS.length})`, transform: `translateX(${idx * 100}%)` }} />
        )}
        {TABS.map(({ to, label, icon: Icon }, i) => {
          const active = i === idx
          return (
            <Link key={to} to={to} aria-current={active ? 'page' : undefined}
              className={`relative z-10 flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-semibold transition-colors duration-200 ${active ? 'text-accent-ink' : 'text-muted'}`}>
              <Icon size={21} strokeWidth={active ? 2.4 : 2} />
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
