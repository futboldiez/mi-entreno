import { Link, useLocation } from 'react-router'
import { Home, Dumbbell, LineChart, Utensils, Menu } from 'lucide-react'

const TABS = [
  { to: '/', label: 'Hoy', icon: Home, match: [] as string[] },
  { to: '/train', label: 'Entreno', icon: Dumbbell, match: ['/train', '/cardio', '/history', '/library', '/exercise', '/routine', '/rir'] },
  { to: '/food', label: 'Comida', icon: Utensils, match: ['/food'] },
  { to: '/progress', label: 'Progreso', icon: LineChart, match: ['/progress', '/evaluation', '/photos', '/report', '/timeline'] },
  { to: '/more', label: 'Más', icon: Menu, match: ['/more', '/assistant', '/health', '/pain', '/checkin', '/profile', '/data', '/about'] },
]

export const NAV_HEIGHT = 64

export function BottomNav() {
  const { pathname } = useLocation()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 pb-safe backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl" style={{ height: NAV_HEIGHT }}>
        {TABS.map(({ to, label, icon: Icon, match }) => {
          const active = to === '/' ? pathname === '/' : match.some((m) => pathname === m || pathname.startsWith(m + '/'))
          return (
            <Link key={to} to={to} aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${active ? 'text-accent' : 'text-muted'}`}>
              <Icon size={22} strokeWidth={2} />
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
