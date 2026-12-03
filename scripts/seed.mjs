// Sample family for the prototype. Written to the shared database after publishing,
// and loaded into the browser store for headless tests. Never imported by the app.
import { writeFileSync } from 'node:fs'

const TODAY = process.argv[2] || '2026-12-02'
const UTC_OFFSET_HOURS = Number(process.argv[3] || 5) // America/New_York in December is UTC-5

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}
function weekday(key) { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay() }
function at(key, hh, mm) { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d, hh + UTC_OFFSET_HOURS, mm) }

const docs = {}
docs['family/settings'] = {
  familyName: 'The Bjers Family', pointsName: 'Stars', kioskIdleSeconds: 60, showPointsOnKiosk: true,
  showRewardsOnKiosk: true, autoApproveHours: 0, allowNegative: false, undoSeconds: 10, sounds: true,
}
docs['family/goal'] = { name: 'A trip to the zoo', description: 'We pick the day together when the jar is full', target: 200, icon: 'trophy', since: at(addDays(TODAY, -4), 6, 0) }

const kids = [
  { id: 'jordan', name: 'Jordan', color: '#ff7043', icon: null, pin: null, preReader: false, order: 0 },
  { id: 'kellan', name: 'Kellan', color: '#42a5f5', icon: null, pin: null, preReader: false, order: 1 },
]
for (const k of kids) { const { id, ...rest } = k; docs[`children/${id}`] = rest }

const ALL = [0, 1, 2, 3, 4, 5, 6]
const chores = [
  ['m-dressed', 'Get dressed', 'shirt', 1, 'morning', ALL, true, false],
  ['m-teeth', 'Brush teeth', 'toothbrush', 1, 'morning', ALL, true, false],
  ['m-bed', 'Make bed', 'bed', 2, 'morning', ALL, true, true],
  ['m-bag', 'Shoes and backpack by the door', 'backpack', 1, 'morning', [1, 2, 3, 4, 5], true, false],
  ['a-table', 'Set the table', 'table', 2, 'afternoon', ALL, false, true],
  ['n-pjs', 'Pajamas on', 'hanger', 1, 'night', ALL, true, false],
  ['n-teeth', 'Brush teeth', 'toothbrush', 1, 'night', ALL, true, false],
  ['n-toys', 'Toys away', 'toys', 2, 'night', ALL, true, true],
  ['x-hamper', 'Clothes in the hamper', 'basket', 1, 'anytime', ALL, false, true],
  ['x-dishwasher', 'Help unload the dishwasher', 'dishwasher', 5, 'anytime', ALL, false, true],
  ['x-plants', 'Water the plants', 'watering-can', 3, 'anytime', [0, 3, 6], false, true],
  ['x-socks', 'Match the socks', 'washer', 5, 'anytime', [6], false, true],
]
chores.forEach(([id, name, icon, points, period, days, routine, needsApproval], i) => {
  docs[`chores/${id}`] = { name, description: '', icon, points, period, days, assigned: [], needsApproval, routine, active: true, order: i }
})
const C = Object.fromEntries(chores.map((c) => [c[0], { name: c[1], icon: c[2], points: c[3], period: c[4], days: c[5], approval: c[7] }]))

const rewards = [
  ['r-story', 'Extra bedtime story', 'One more chapter tonight', 'book-page', 5],
  ['r-dessert', "Pick tonight's dessert", '', 'ice-cream', 6],
  ['r-movie', 'Choose the family movie', 'Friday movie night', 'movie', 15],
  ['r-game', 'Board game with a grown-up', 'Your pick, one round', 'dice', 20],
  ['r-cookies', 'Bake cookies together', '', 'cookie', 25],
  ['r-park', 'Playground of your choice', 'Weekend morning trip', 'slide', 30],
  ['r-trampoline', 'Trampoline park trip', '', 'rocket', 80],
]
rewards.forEach(([id, name, description, icon, cost], i) => { docs[`rewards/${id}`] = { name, description, icon, cost, active: true, order: i } })

docs['penalties/p-hurt'] = { name: 'Hurting someone', icon: 'hand', points: 3, makeItRight: { task: 'Do something kind for them', days: 1, refundPct: 100 }, active: true, order: 0 }
docs['penalties/p-break'] = { name: 'Throwing or breaking things', icon: 'alert', points: 2, makeItRight: { task: 'Help clean it up or fix it', days: 0, refundPct: 100 }, active: true, order: 1 }

let n = 0
function entry(kid, day, e) {
  const path = `log/${kid}.${day}`
  if (!docs[path]) docs[path] = { childId: kid, day, entries: {} }
  docs[path].entries[`seed${(++n).toString(36).padStart(3, '0')}`] = e
}
function chore(kid, day, id, hh, mm, status = 'approved', extra = {}) {
  const c = C[id]
  if (!c.days.includes(weekday(day))) return
  const ts = at(day, hh, mm)
  entry(kid, day, {
    kind: 'chore', refId: id, label: c.name, icon: c.icon, delta: c.points, period: c.period, status, ts,
    decidedAt: status === 'pending' ? null : (c.approval ? ts + 25 * 60000 : ts), decidedBy: status === 'pending' ? null : (c.approval ? null : 'auto'), ...extra,
  })
}

// Four past days of ordinary life, then today so far.
for (let back = 4; back >= 1; back--) {
  const day = addDays(TODAY, -back)
  for (const kid of ['jordan', 'kellan']) {
    const off = kid === 'kellan' ? 3 : 0
    chore(kid, day, 'm-dressed', 7, 20 + off)
    chore(kid, day, 'm-teeth', 7, 26 + off)
    if (!(kid === 'kellan' && back === 2)) chore(kid, day, 'm-bed', 7, 31 + off)
    chore(kid, day, 'm-bag', 7, 40 + off)
    chore(kid, day, 'a-table', 17, 40 + off)
    chore(kid, day, 'n-pjs', 19, 25 + off)
    chore(kid, day, 'n-teeth', 19, 31 + off)
    if (back !== 3 || kid === 'jordan') chore(kid, day, 'n-toys', 19, 38 + off)
    if (back % 2 === 0) chore(kid, day, 'x-hamper', 18, 5 + off)
    chore(kid, day, 'x-plants', 10, 15 + off)
  }
}
chore('jordan', addDays(TODAY, -3), 'x-dishwasher', 16, 10)
chore('kellan', addDays(TODAY, -1), 'x-dishwasher', 16, 40)
entry('jordan', addDays(TODAY, -3), { kind: 'bonus', delta: 2, label: 'Helped Kellan find his shoes', status: 'applied', ts: at(addDays(TODAY, -3), 8, 5), decidedBy: null })
entry('kellan', addDays(TODAY, -1), { kind: 'reward', refId: 'r-story', label: 'Extra bedtime story', icon: 'book-page', delta: -5, status: 'approved', ts: at(addDays(TODAY, -1), 19, 50), decidedAt: at(addDays(TODAY, -1), 19, 55), decidedBy: null })

// Today
chore('jordan', TODAY, 'm-dressed', 7, 18)
chore('jordan', TODAY, 'm-teeth', 7, 24)
chore('jordan', TODAY, 'm-bed', 7, 30)
chore('jordan', TODAY, 'm-bag', 7, 41)
chore('jordan', TODAY, 'x-hamper', 16, 50)
chore('jordan', TODAY, 'a-table', 17, 42, 'pending')
chore('jordan', TODAY, 'n-pjs', 19, 55)
chore('kellan', TODAY, 'm-dressed', 7, 22)
chore('kellan', TODAY, 'm-teeth', 7, 29)
chore('kellan', TODAY, 'm-bed', 7, 35, 'rejected', { reason: "Let's do it together", decidedAt: at(TODAY, 7, 50), decidedBy: null })
chore('kellan', TODAY, 'm-bag', 7, 44)
chore('kellan', TODAY, 'x-dishwasher', 18, 20, 'pending')
chore('kellan', TODAY, 'n-pjs', 19, 58)
entry('kellan', TODAY, { kind: 'reward', refId: 'r-dessert', label: "Pick tonight's dessert", icon: 'ice-cream', delta: -6, status: 'pending', ts: at(TODAY, 18, 32) })

// Balances, for the record.
const bal = {}
for (const [p, d] of Object.entries(docs)) {
  if (!p.startsWith('log/')) continue
  for (const e of Object.values(d.entries)) {
    const counted = e.kind === 'chore' ? e.status === 'approved' : e.kind === 'reward' ? ['pending', 'approved'].includes(e.status) : true
    if (counted) bal[d.childId] = (bal[d.childId] || 0) + e.delta
  }
}
writeFileSync(new URL('./seed.json', import.meta.url), JSON.stringify(docs, null, 1))
console.log('docs', Object.keys(docs).length, 'entries', n, 'balances', bal)
