export function fmtNum(n: number | undefined, digits = 1) {
  if (n === undefined || n === null || Number.isNaN(n)) return '—'
  return n.toLocaleString('es-ES', { maximumFractionDigits: digits })
}

export function parseNum(v: string): number | undefined {
  const t = v.replace(',', '.').trim()
  if (t === '') return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

export function fmtDelta(n: number | undefined, unit = '') {
  if (n === undefined) return ''
  const r = Math.round(n * 10) / 10
  if (r === 0) return `= ${unit}`.trim()
  return `${r > 0 ? '+' : '−'}${fmtNum(Math.abs(r))}${unit ? ' ' + unit : ''}`
}
