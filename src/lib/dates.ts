const pad = (n: number) => String(n).padStart(2, '0')

export const nowIso = () => new Date().toISOString()

export function toDateStr(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const todayStr = () => toDateStr(new Date())

/** Fecha local (YYYY-MM-DD) de una marca ISO guardada en UTC. Cortar el texto daría el día UTC. */
export const localDate = (iso: string) => toDateStr(new Date(iso))
/** Hora local HH:MM. */
export const localTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

export function parseDate(s: string) {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** 1 = lunes … 7 = domingo */
export function weekdayOf(s: string) {
  const d = parseDate(s).getDay()
  return d === 0 ? 7 : d
}

export function addDays(s: string, n: number) {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

export function addMonths(s: string, n: number) {
  const d = parseDate(s)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toDateStr(d)
}

export const startOfWeek = (s: string) => addDays(s, 1 - weekdayOf(s))

export function daysBetween(a: string, b: string) {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000)
}

const WD = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']
const WD_LONG = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const MO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export const weekdayName = (n: number) => WD_LONG[n - 1]
export const weekdayShort = (n: number) => WD[n - 1]

export function fmtDate(s: string, withWeekday = true) {
  const d = parseDate(s)
  const base = `${d.getDate()} ${MO[d.getMonth()]}`
  const y = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''
  return (withWeekday ? `${weekdayShort(weekdayOf(s))} ` : '') + base + y
}

export function fmtDuration(ms: number) {
  const min = Math.round(ms / 60000)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${pad(min % 60)} min`
}

export function fmtClock(sec: number) {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}
