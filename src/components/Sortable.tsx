import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { GripVertical } from 'lucide-react'

interface Gesture {
  from: number; to: number; y: number; startY: number
  scroller: Element; scroll0: number
  rects: { top: number; h: number }[]
  raf: number
}

/**
 * Lista que se ordena arrastrando del asa (o con las flechas del teclado).
 * 'insert' coloca el elemento entre los demás; 'swap' lo intercambia con el de destino.
 */
export function Sortable({ count, keyOf, label, onMove, children, mode = 'insert', locked, className }: {
  count: number
  keyOf: (i: number) => string
  /** Nombre del elemento, para lectores de pantalla. */
  label: (i: number) => string
  onMove: (from: number, to: number) => void
  children: (i: number, handle: ReactNode) => ReactNode
  mode?: 'insert' | 'swap'
  /** No se puede mover ni usar como destino. */
  locked?: (i: number) => boolean
  className?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const g = useRef<Gesture | null>(null)
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null)
  useEffect(() => () => { if (g.current) cancelAnimationFrame(g.current.raf) }, [])

  const update = () => {
    const s = g.current
    if (!s) return
    const me = s.rects[s.from], last = s.rects[s.rects.length - 1]
    const raw = s.y - s.startY + (s.scroller.scrollTop - s.scroll0)
    const dy = Math.max(s.rects[0].top - me.top, Math.min(last.top + last.h - me.top - me.h, raw))
    const mid = me.top + me.h / 2 + dy
    let to = s.from
    if (mode === 'swap') {
      const hit = s.rects.findIndex((r) => mid >= r.top && mid <= r.top + r.h)
      to = hit === -1 || locked?.(hit) ? s.from : hit
    } else {
      s.rects.forEach((r, i) => {
        // Cuenta como pasado al cruzar el borde del vecino con el borde propio a mitad de su alto.
        const c = r.top + r.h / 2
        if (i > s.from && me.top + me.h + dy > c) to = Math.max(to, i)
        if (i < s.from && me.top + dy < c) to = Math.min(to, i)
      })
    }
    s.to = to
    setDrag((d) => (d && d.dy === dy && d.to === to ? d : { from: s.from, to, dy }))
  }

  const frame = () => {
    const s = g.current
    if (!s) return
    // Desplaza la página al acercarse a los bordes.
    const isPage = s.scroller === document.scrollingElement
    const top = isPage ? 0 : s.scroller.getBoundingClientRect().top
    if (s.y < top + 100) s.scroller.scrollTop -= 8
    else if (s.y > innerHeight - 120) s.scroller.scrollTop += 8
    update()
    s.raf = requestAnimationFrame(frame)
  }

  const begin = (i: number, e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || g.current || !root.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const scroller = root.current.closest('.sheet-panel') ?? document.scrollingElement ?? document.documentElement
    g.current = {
      from: i, to: i, y: e.clientY, startY: e.clientY, scroller, scroll0: scroller.scrollTop,
      rects: [...root.current.children].map((el) => { const r = el.getBoundingClientRect(); return { top: r.top, h: r.height } }),
      raf: requestAnimationFrame(frame),
    }
    setDrag({ from: i, to: i, dy: 0 })
  }
  const end = (commit: boolean) => {
    const s = g.current
    if (!s) return
    cancelAnimationFrame(s.raf)
    g.current = null
    setDrag(null)
    if (commit && s.to !== s.from) onMove(s.from, s.to)
  }

  const shift = (i: number) => {
    const rects = g.current?.rects
    if (!drag || !rects) return 0
    const { from, to, dy } = drag
    if (i === from) return dy
    if (mode === 'swap') return i === to ? rects[from].top - rects[to].top : 0
    const step = from < rects.length - 1 ? rects[from + 1].top - rects[from].top : rects[from].top + rects[from].h - rects[from - 1].top - rects[from - 1].h
    if (from < to && i > from && i <= to) return -step
    if (from > to && i < from && i >= to) return step
    return 0
  }

  return (
    <div ref={root} className={className}>
      {Array.from({ length: count }, (_, i) => {
        const mine = drag?.from === i
        const handle = locked?.(i) ? null : (
          <button type="button" aria-label={`Mover ${label(i)}`}
            className="grid size-10 shrink-0 cursor-grab touch-none place-items-center text-muted select-none active:text-accent"
            onPointerDown={(e) => begin(i, e)}
            onPointerMove={(e) => { if (g.current) { g.current.y = e.clientY; update() } }}
            onPointerUp={() => end(true)} onPointerCancel={() => end(false)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              const dir = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
              if (!dir) return
              e.preventDefault()
              let to = i + dir
              while (to >= 0 && to < count && locked?.(to)) to += dir
              if (to >= 0 && to < count) onMove(i, to)
            }}>
            <GripVertical size={20} />
          </button>
        )
        return (
          <div key={keyOf(i)} className={mine ? 'relative z-10 rounded-2xl bg-[var(--float)] opacity-95 shadow-[0_12px_30px_-10px_rgb(0_0_0/0.5)]' : drag ? 'transition-transform duration-200 ease-[var(--ease-out)]' : ''}
            style={drag ? { transform: `translateY(${shift(i)}px)` } : undefined}>
            {children(i, handle)}
          </div>
        )
      })}
    </div>
  )
}

/** Copia de la lista con un elemento cambiado de sitio. */
export function moved<T>(list: T[], from: number, to: number) {
  const out = [...list]
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}
