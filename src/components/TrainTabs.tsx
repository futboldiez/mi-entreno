import { NavLink } from 'react-router'

/** Pestañas superiores reutilizables. */
export function SubTabs({ tabs }: { tabs: { to: string; label: string; end?: boolean }[] }) {
  return (
    <div className="flex gap-1 rounded-xl bg-surface-2 p-1">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} replace
          className={({ isActive }) => `rounded-lg py-2 text-center font-semibold whitespace-nowrap ${tabs.length > 4 ? 'flex-auto px-1.5 text-xs' : 'flex-1 text-sm'} ${isActive ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>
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
