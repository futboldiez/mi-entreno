import { NavLink, useLocation } from 'react-router'

/** Pestañas superiores. La pieza clara se desliza a la pestaña elegida (mismo gesto que la barra inferior). */
export function SubTabs({ tabs }: { tabs: { to: string; label: string; end?: boolean }[] }) {
  const { pathname } = useLocation()
  const idx = tabs.findIndex((t) => (t.end ? pathname === t.to : pathname === t.to || pathname.startsWith(t.to + '/')))
  const many = tabs.length > 4
  return (
    <div className="relative flex rounded-[18px] bg-surface-2 p-1">
      {idx >= 0 && (
        <span aria-hidden className="nav-indicator absolute inset-y-1 left-1 rounded-[14px] bg-[var(--raise)] shadow-[0_1px_3px_rgb(0_0_0/0.18)] transition-transform duration-[220ms] ease-[var(--ease-out)]"
          style={{ width: `calc((100% - 8px) / ${tabs.length})`, transform: `translateX(${idx * 100}%)` }} />
      )}
      {tabs.map((t, i) => (
        <NavLink key={t.to} to={t.to} end={t.end} replace
          className={`relative z-10 flex-1 rounded-[14px] py-2 text-center font-semibold whitespace-nowrap transition-colors duration-200 ${many ? 'px-0.5 text-[13px] [font-stretch:72%]' : 'text-[14px]'} ${i === idx ? 'text-ink' : 'text-muted'}`}>
          {t.label}
        </NavLink>
      ))}
    </div>
  )
}

export const TrainTabs = () => <SubTabs tabs={[{ to: '/train', label: 'Gimnasio' }, { to: '/cardio', label: 'Cardio', end: true }]} />

export const ProgressTabs = () => (
  <SubTabs tabs={[
    { to: '/progress', label: 'Resumen', end: true },
    { to: '/progress/strength', label: 'Fuerza' },
    { to: '/photos', label: 'Fotos', end: true },
    { to: '/report', label: 'Informe' },
  ]} />
)
