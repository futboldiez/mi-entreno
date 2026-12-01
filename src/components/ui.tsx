import { useEffect, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react'
import { useNavigate } from 'react-router'
import { ChevronLeft, ChevronRight, X, AlertTriangle, Info } from 'lucide-react'

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

export function Page({ title, subtitle, back, action, children, wide }: {
  title: string; subtitle?: string; back?: boolean | string; action?: ReactNode; children: ReactNode; wide?: boolean
}) {
  const nav = useNavigate()
  return (
    <div className={cx('mx-auto px-4 pt-safe pb-28', wide ? 'max-w-3xl' : 'max-w-xl')}>
      <header className="flex items-end gap-2 pt-5 pb-4">
        {back && (
          <button aria-label="Volver" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}
            className="-ml-2 mb-0.5 grid size-10 place-items-center rounded-full text-muted active:bg-surface-2">
            <ChevronLeft size={26} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className={cx('font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]', title.length > 22 ? 'text-[23px]' : 'text-[28px]')}>{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="space-y-3">{children}</div>
    </div>
  )
}

export function Card({ children, className, onClick, as }: { children: ReactNode; className?: string; onClick?: () => void; as?: 'button' }) {
  const cls = cx('block w-full rounded-2xl border border-line bg-surface p-4 text-left', onClick && 'active:scale-[0.99] transition-transform', className)
  if (onClick || as === 'button') return <button className={cls} onClick={onClick}>{children}</button>
  return <div className={cls}>{children}</div>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pt-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{children}</h2>
      {action}
    </div>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'md' | 'lg' | 'sm'; full?: boolean }
export function Button({ variant = 'primary', size = 'md', full, className, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100',
        size === 'lg' && 'h-14 px-5 text-[17px]', size === 'md' && 'h-12 px-4 text-[15px]', size === 'sm' && 'h-9 px-3 text-sm',
        variant === 'primary' && 'bg-accent text-accent-ink',
        variant === 'secondary' && 'border border-line bg-surface-2 text-ink',
        variant === 'ghost' && 'text-accent',
        variant === 'danger' && 'border border-danger/40 text-danger',
        full && 'w-full', className,
      )}
    />
  )
}

export function Row({ label, value, sub, onClick, icon }: { label: ReactNode; value?: ReactNode; sub?: ReactNode; onClick?: () => void; icon?: ReactNode }) {
  const inner = (
    <>
      {icon && <span className="text-muted">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {sub && <span className="block truncate text-sm text-muted">{sub}</span>}
      </span>
      {value !== undefined && <span className="tabular shrink-0 text-muted">{value}</span>}
      {onClick && <ChevronRight size={18} className="shrink-0 text-muted" />}
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left'
  return onClick ? <button className={cx(cls, 'active:bg-surface-2')} onClick={onClick}>{inner}</button> : <div className={cls}>{inner}</div>
}

export function List({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">{children}</div>
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('h-12 w-full rounded-xl border border-line bg-surface-2 px-3 text-ink outline-none focus:border-accent', props.className)} />
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx('w-full rounded-xl border border-line bg-surface-2 p-3 text-ink outline-none focus:border-accent', props.className)} />
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx('h-12 w-full rounded-xl border border-line bg-surface-2 px-3 text-ink outline-none focus:border-accent', props.className)} />
}

export function Chips<T extends string | number>({ options, value, onChange, size = 'md' }: {
  options: { value: T; label: ReactNode }[]; value: T | undefined; onChange: (v: T) => void; size?: 'md' | 'sm'
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={String(o.value)} type="button" onClick={() => onChange(o.value)}
          className={cx('rounded-xl border font-medium transition', size === 'md' ? 'h-11 min-w-11 px-3.5' : 'h-9 min-w-9 px-2.5 text-sm',
            value === o.value ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-2 text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t border-line bg-surface pb-safe" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button aria-label="Cerrar" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-surface-2 text-muted"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-4 pb-8">{children}</div>
      </div>
    </div>
  )
}

export function Banner({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'accent'; children: ReactNode }) {
  return (
    <div className={cx('flex gap-3 rounded-2xl p-3.5 text-sm leading-snug',
      tone === 'info' && 'bg-info-soft text-ink', tone === 'warn' && 'bg-warn-soft text-ink', tone === 'accent' && 'bg-accent-soft text-ink')}>
      <span className={cx('mt-0.5 shrink-0', tone === 'warn' ? 'text-warn' : tone === 'accent' ? 'text-accent' : 'text-info')}>
        {tone === 'warn' ? <AlertTriangle size={18} /> : <Info size={18} />}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">{children}</div>
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular truncate text-xl font-semibold">{value}</div>
      {sub && <div className="truncate text-xs text-muted">{sub}</div>}
    </div>
  )
}

export function Stepper({ value, onChange, step = 1, min = 0, decimals = 0, label }: {
  value: number | undefined; onChange: (v: number | undefined) => void; step?: number; min?: number; decimals?: number; label: string
}) {
  const v = value ?? 0
  const set = (n: number) => onChange(Math.max(min, Math.round(n * 10 ** decimals) / 10 ** decimals))
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 text-center text-xs text-muted">{label}</div>
      <div className="flex h-14 items-stretch overflow-hidden rounded-xl border border-line bg-surface-2">
        <button type="button" aria-label={`Restar ${label}`} className="w-11 shrink-0 text-2xl text-muted active:bg-line" onClick={() => set(v - step)}>−</button>
        <input
          inputMode={decimals ? 'decimal' : 'numeric'}
          value={value === undefined ? '' : String(value).replace('.', ',')}
          onChange={(e) => {
            const t = e.target.value.replace(',', '.')
            if (t === '') return onChange(undefined)
            const n = Number(t)
            if (Number.isFinite(n)) onChange(n)
          }}
          onFocus={(e) => e.target.select()}
          className="tabular w-full min-w-0 bg-transparent text-center text-[22px] font-semibold outline-none"
        />
        <button type="button" aria-label={`Sumar ${label}`} className="w-11 shrink-0 text-2xl text-muted active:bg-line" onClick={() => set(v + step)}>+</button>
      </div>
    </div>
  )
}
