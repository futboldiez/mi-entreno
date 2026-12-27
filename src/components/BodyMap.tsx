/** Figura de frente y espalda con cada grupo muscular como zona tocable. El color lo decide quien la usa. */

type Shape = { group: string; d?: string; e?: [number, number, number, number]; r?: [number, number, number, number, number] }

// Silueta base (maniquí) sobre la que van los músculos. Coordenadas de una figura de 120 × 250.
const BASE = (
  <>
    <circle cx="60" cy="17" r="12" />
    <rect x="54" y="27" width="12" height="10" rx="3" />
    <path d="M36 40 Q60 31 84 40 Q88 46 85 58 L78 100 Q60 108 42 100 L35 58 Q32 46 36 40 Z" />
    <path d="M42 98 L78 98 Q82 112 80 126 L40 126 Q38 112 42 98 Z" />
    <rect x="23" y="40" width="15" height="40" rx="7" transform="rotate(8 30 40)" />
    <rect x="82" y="40" width="15" height="40" rx="7" transform="rotate(-8 90 40)" />
    <rect x="18" y="78" width="13" height="40" rx="6" transform="rotate(6 25 78)" />
    <rect x="89" y="78" width="13" height="40" rx="6" transform="rotate(-6 95 78)" />
    <circle cx="20" cy="124" r="6" />
    <circle cx="100" cy="124" r="6" />
    <rect x="42" y="118" width="17" height="64" rx="8" />
    <rect x="61" y="118" width="17" height="64" rx="8" />
    <rect x="43" y="180" width="14" height="52" rx="7" />
    <rect x="63" y="180" width="14" height="52" rx="7" />
    <rect x="40" y="230" width="18" height="8" rx="4" />
    <rect x="62" y="230" width="18" height="8" rx="4" />
  </>
)

const FRONT: Shape[] = [
  { group: 'delt-lat', e: [30, 49, 7, 10] },
  { group: 'delt-lat', e: [90, 49, 7, 10] },
  { group: 'delt-ant', e: [38.5, 46, 7, 8.5] },
  { group: 'delt-ant', e: [81.5, 46, 7, 8.5] },
  { group: 'pecho', r: [44, 41, 15, 22, 6] },
  { group: 'pecho', r: [61, 41, 15, 22, 6] },
  { group: 'biceps', e: [29, 66, 6, 12] },
  { group: 'biceps', e: [91, 66, 6, 12] },
  { group: 'antebrazo', e: [24, 97, 5.5, 15] },
  { group: 'antebrazo', e: [96, 97, 5.5, 15] },
  { group: 'core', r: [50, 66, 20, 40, 7] },
  { group: 'abductores', e: [43.5, 114, 4.5, 11] },
  { group: 'abductores', e: [76.5, 114, 4.5, 11] },
  { group: 'cuadriceps', e: [50.5, 148, 8, 26] },
  { group: 'cuadriceps', e: [69.5, 148, 8, 26] },
  { group: 'aductores', e: [56.5, 135, 3.6, 13] },
  { group: 'aductores', e: [63.5, 135, 3.6, 13] },
  { group: 'gemelo', e: [50, 204, 5, 18] },
  { group: 'gemelo', e: [70, 204, 5, 18] },
]

const BACK: Shape[] = [
  { group: 'espalda', d: 'M48 37 L72 37 L82 50 L76 92 L60 101 L44 92 L38 50 Z' },
  { group: 'delt-lat', e: [30, 49, 7, 10] },
  { group: 'delt-lat', e: [90, 49, 7, 10] },
  { group: 'delt-post', e: [38.5, 46, 7, 8.5] },
  { group: 'delt-post', e: [81.5, 46, 7, 8.5] },
  { group: 'triceps', e: [29, 66, 6, 12] },
  { group: 'triceps', e: [91, 66, 6, 12] },
  { group: 'antebrazo', e: [24, 97, 5.5, 15] },
  { group: 'antebrazo', e: [96, 97, 5.5, 15] },
  { group: 'core', r: [52, 95, 16, 13, 5] },
  { group: 'abductores', e: [42, 114, 4.5, 11] },
  { group: 'abductores', e: [78, 114, 4.5, 11] },
  { group: 'gluteo', e: [51, 120, 9.5, 10] },
  { group: 'gluteo', e: [69, 120, 9.5, 10] },
  { group: 'femoral', e: [50.5, 156, 8, 22] },
  { group: 'femoral', e: [69.5, 156, 8, 22] },
  { group: 'gemelo', e: [50, 200, 6.5, 17] },
  { group: 'gemelo', e: [70, 200, 6.5, 17] },
]

function Figure({ shapes, x, label, fill, selected, onSelect }: { shapes: Shape[]; x: number; label: string; fill: (g: string) => { color: string; opacity: number }; selected?: string; onSelect: (g: string) => void }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g fill="var(--surface-2)">{BASE}</g>
      {shapes.map((s, i) => {
        const { color, opacity } = fill(s.group)
        const common = {
          fill: color, fillOpacity: opacity,
          stroke: s.group === selected ? 'var(--ink)' : 'var(--surface)', strokeWidth: s.group === selected ? 1.6 : 1,
          onClick: () => onSelect(s.group), style: { cursor: 'pointer' },
        }
        if (s.d) return <path key={i} d={s.d} {...common} />
        if (s.e) return <ellipse key={i} cx={s.e[0]} cy={s.e[1]} rx={s.e[2]} ry={s.e[3]} {...common} />
        const [rx, ry, w, h, rr] = s.r!
        return <rect key={i} x={rx} y={ry} width={w} height={h} rx={rr} {...common} />
      })}
      <text x="60" y="252" fontSize="9" textAnchor="middle" fill="var(--muted)">{label}</text>
    </g>
  )
}

export function BodyMap({ fill, selected, onSelect }: { fill: (g: string) => { color: string; opacity: number }; selected?: string; onSelect: (g: string) => void }) {
  return (
    <svg viewBox="0 0 260 256" className="mx-auto block h-64 w-auto max-w-full" role="img" aria-label="Figura con los grupos musculares">
      <Figure shapes={FRONT} x={4} label="Delante" fill={fill} selected={selected} onSelect={onSelect} />
      <Figure shapes={BACK} x={136} label="Detrás" fill={fill} selected={selected} onSelect={onSelect} />
    </svg>
  )
}
