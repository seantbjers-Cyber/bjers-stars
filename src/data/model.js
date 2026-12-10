import { PERIOD_ORDER, addDays, weekday } from './time.js'

export const DEFAULT_SETTINGS = {
  familyName: 'Our family',
  pointsName: 'Stars',
  kioskIdleSeconds: 60,
  showPointsOnKiosk: true,
  showRewardsOnKiosk: true,
  autoApproveHours: 0,
  allowNegative: false,
  undoSeconds: 10,
  sounds: true,
  helpButtons: true,
  weatherOn: true,
  weatherPlace: 'Bristol, CT',
  weatherLat: 41.6718,
  weatherLon: -72.9493,
}

export const CHILD_COLORS = ['#ff7043', '#42a5f5', '#ab47bc', '#26a69a', '#ec407a', '#ffa726', '#5c6bc0', '#8d6e63']

export function singular(pointsName) {
  const n = String(pointsName || 'Stars')
  return n.endsWith('s') ? n.slice(0, -1) : n
}

export function unit(n, pointsName) {
  return Math.abs(n) === 1 ? singular(pointsName).toLowerCase() : String(pointsName || 'Stars').toLowerCase()
}

export function toList(map) {
  return Object.entries(map || {}).map(([id, v]) => ({ ...v, id }))
}

export function byOrder(a, b) {
  return (a.order ?? 999) - (b.order ?? 999) || String(a.name || '').localeCompare(String(b.name || ''))
}

export function sortChores(list) {
  return [...list].sort((a, b) =>
    (PERIOD_ORDER[a.period] ?? 9) - (PERIOD_ORDER[b.period] ?? 9) || byOrder(a, b))
}

// Every entry from every day document, newest first.
export function flatten(log) {
  const out = []
  for (const [docId, doc] of Object.entries(log || {})) {
    const entries = doc && typeof doc.entries === 'object' ? doc.entries : {}
    for (const [id, e] of Object.entries(entries)) {
      if (!e || typeof e !== 'object' || !e.kind) continue
      out.push({ ...e, id, docId, childId: doc.childId, day: doc.day })
    }
  }
  out.sort((a, b) => (b.ts || 0) - (a.ts || 0))
  return out
}

// Whether an entry moves a child's balance. Chores pay on approval, as in TaskMate;
// a reward request holds its stars from the moment it is asked for.
export function counts(e) {
  if (e.status === 'undone') return false
  switch (e.kind) {
    case 'chore': return e.status === 'approved'
    case 'reward': return e.status === 'pending' || e.status === 'approved'
    case 'penalty':
    case 'bonus':
    case 'adjust':
    case 'refund': return true
    default: return false
  }
}

export function balancesOf(entries) {
  const b = {}
  for (const e of entries) if (counts(e)) b[e.childId] = (b[e.childId] || 0) + (Number(e.delta) || 0)
  return b
}

export function choreAppliesTo(chore, childId, day) {
  if (!chore || chore.active === false) return false
  const assigned = Array.isArray(chore.assigned) ? chore.assigned : []
  if (assigned.length && !assigned.includes(childId)) return false
  const days = Array.isArray(chore.days) && chore.days.length ? chore.days : [0, 1, 2, 3, 4, 5, 6]
  return days.includes(weekday(day))
}

export function choresFor(chores, childId, day) {
  return sortChores(toList(chores).filter((c) => choreAppliesTo(c, childId, day)))
}

// The latest live claim for each chore, for one child on one day.
export function claimMap(entries, childId, day) {
  const m = {}
  for (const e of entries) {
    if (e.kind !== 'chore' || e.childId !== childId || e.day !== day) continue
    if (e.status === 'withdrawn' || e.status === 'undone') continue
    if (!m[e.refId]) m[e.refId] = e
  }
  return m
}

export function stateOf(claim) {
  if (!claim) return 'todo'
  if (claim.status === 'approved') return 'done'
  if (claim.status === 'pending') return 'pending'
  if (claim.status === 'rejected') return 'rejected'
  return 'todo'
}

export function progressOf(chores, entries, childId, day) {
  const list = choresFor(chores, childId, day)
  const cm = claimMap(entries, childId, day)
  let done = 0
  let pending = 0
  for (const c of list) {
    const s = stateOf(cm[c.id])
    if (s === 'done') done++
    else if (s === 'pending') pending++
  }
  return { total: list.length, done, pending, claimed: done + pending, left: list.length - done - pending }
}

export function earnedOn(entries, childId, day) {
  let sum = 0
  for (const e of entries) {
    if (e.childId !== childId || e.day !== day || !counts(e)) continue
    const d = Number(e.delta) || 0
    if (d > 0 && (e.kind === 'chore' || e.kind === 'bonus' || e.kind === 'refund')) sum += d
  }
  return sum
}

export function streakOf(entries, childId, today) {
  const days = new Set()
  for (const e of entries) {
    if (e.childId === childId && e.kind === 'chore' && (e.status === 'approved' || e.status === 'pending')) days.add(e.day)
  }
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d) && n < 400) { n++; d = addDays(d, -1) }
  return n
}

export function openRepairs(entries, childId) {
  return entries.filter((e) => e.kind === 'penalty' && e.childId === childId && e.status !== 'undone' &&
    e.repair && (e.repair.status === 'open' || e.repair.status === 'claimed'))
}

export function repairExpired(e, today) {
  return !!(e.repair && e.repair.status === 'open' && e.repair.dueDay && e.repair.dueDay < today)
}

export function needsYou(entries, today) {
  const items = []
  for (const e of entries) {
    if (e.kind === 'chore' && e.status === 'pending') items.push({ type: 'chore', e })
    else if (e.kind === 'reward' && e.status === 'pending') items.push({ type: 'reward', e })
    else if (e.kind === 'help' && e.status === 'open' && e.day === today) items.push({ type: 'help', e })
    else if (e.kind === 'penalty' && e.status !== 'undone' && e.repair && e.repair.status === 'claimed') items.push({ type: 'repair', e })
  }
  return items
}

export function goalProgress(goal, entries) {
  const by = {}
  let total = 0
  if (!goal) return { total, by }
  const since = goal.since || 0
  for (const e of entries) {
    if (e.kind !== 'chore' || e.status !== 'approved') continue
    if ((e.decidedAt || e.ts || 0) < since) continue
    const d = Math.max(0, Number(e.delta) || 0)
    total += d
    by[e.childId] = (by[e.childId] || 0) + d
  }
  return { total, by }
}

export function pendingRewardFor(entries, childId, rewardId) {
  return entries.find((e) => e.kind === 'reward' && e.childId === childId && e.refId === rewardId && e.status === 'pending')
}

export function describeEntry(e, pointsName) {
  const n = Math.abs(Number(e.delta) || 0)
  switch (e.kind) {
    case 'chore':
      if (e.status === 'pending') return `Finished ${e.label}, waiting for a grown-up`
      if (e.status === 'approved') return `Completed: ${e.label}`
      if (e.status === 'rejected') return `Not yet: ${e.label}${e.reason ? ` (${e.reason})` : ''}`
      if (e.status === 'withdrawn') return `Took back: ${e.label}`
      return e.label
    case 'reward':
      if (e.status === 'pending') return `Asked for ${e.label}`
      if (e.status === 'approved') return `Got ${e.label}`
      if (e.status === 'declined') return `Request declined: ${e.label}`
      return e.label
    case 'bonus': return `Bonus: ${e.label || 'well done'}`
    case 'adjust': return `Adjusted ${e.delta > 0 ? 'up' : 'down'} ${n} ${unit(n, pointsName)}${e.label ? `: ${e.label}` : ''}`
    case 'penalty': return `Penalty: ${e.label}`
    case 'refund': return `Made it right: ${e.label}`
    case 'help': return `Asked for help with ${e.label}`
    default: return e.label || e.kind
  }
}
