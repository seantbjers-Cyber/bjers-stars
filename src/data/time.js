// Dates are local calendar days ("2026-12-02"), never UTC.

export const PERIODS = [
  { id: 'morning', label: 'Morning', icon: 'weather-sunny' },
  { id: 'afternoon', label: 'Afternoon', icon: 'white-balance-sunny' },
  { id: 'night', label: 'Night', icon: 'weather-night' },
  { id: 'anytime', label: 'Anytime', icon: 'clock-outline' },
]
export const PERIOD_ORDER = { morning: 0, afternoon: 1, night: 2, anytime: 3 }
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// The family's rule for every calendar and list of days: Monday first, the weekend together at the end.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const isWeekend = (i) => i === 0 || i === 6

export function dayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key, n) {
  const d = parseDay(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

export function weekday(key) {
  return parseDay(key).getDay()
}

export function currentPeriod(d = new Date()) {
  const h = d.getHours()
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'night'
}

export function untilMidnight(now = new Date()) {
  const t = new Date(now)
  t.setHours(24, 0, 0, 0)
  const ms = t - now
  return { h: Math.floor(ms / 3.6e6), m: Math.floor((ms % 3.6e6) / 6e4) }
}

export function fmtClock(d = new Date()) {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function fmtLongDate(d = new Date()) {
  return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
}

export function fmtShortDay(key) {
  return parseDay(key).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
}

export function fmtWhen(ts, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}
