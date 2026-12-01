import { NavLink } from 'react-router'
import { Home, Dumbbell, LineChart, HeartPulse, Menu } from 'lucide-react'

const TABS = [
  { to: '/', label: 'Hoy', icon: Home, end: true },
  { to: '/train', label: 'Entreno', icon: Dumbbell },
  { to: '/progress', label: 'Progreso', icon: LineChart },
  { to: '/health', label: 'Salud', icon: HeartPulse },
  { to: '/more', label: 'Más', icon: Menu },
]

export const NAV_HEIGHT = 64

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 pb-safe backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl" style={{ height: NAV_HEIGHT }}>
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-muted'}`}>
            <Icon size={22} strokeWidth={2} />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
