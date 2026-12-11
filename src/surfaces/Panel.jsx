import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../data/store.jsx'
import { CHILD_COLORS, needsYou, progressOf, streakOf, toList, byOrder, sortChores, unit } from '../data/model.js'
import { DAY_NAMES, PERIODS, WEEK_ORDER, fmtLongDate, greeting, fmtWhen, isWeekend } from '../data/time.js'
import { ICON_CHOICES, Icon } from '../ui/icons.jsx'
import { Avatar, Field, IconPicker, Modal, Ring, Sheet, Toggle, initialOf } from '../ui/common.jsx'
import { ActivityFeed, AdjustModal, BonusModal, ChoreBoard, NeedsList, PenaltyModal } from './familybits.jsx'

const PAGES = {
  today: 'Today', children: 'Children', chores: 'Chores', rewards: 'Rewards', goal: 'Family goal',
  bonuses: 'Bonuses', penalties: 'Penalties', activity: 'Activity', setup: 'Setup',
}

function schedLabel(days) {
  const d = Array.isArray(days) && days.length ? [...days].sort() : [0, 1, 2, 3, 4, 5, 6]
  if (d.length === 7) return 'Daily'
  if (d.join() === '1,2,3,4,5') return 'Weekdays'
  if (d.join() === '0,6') return 'Weekends'
  return WEEK_ORDER.filter((x) => d.includes(x)).map((x) => DAY_NAMES[x]).join(' · ')
}

/* ---------------- editors ---------------- */

function ChildEditor({ item, onClose }) {
  const { actions, kids } = useStore()
  const [d, setD] = useState(() => ({ name: '', color: CHILD_COLORS[kids.length % CHILD_COLORS.length], icon: null, pin: '', preReader: false, order: kids.length, ...item }))
  const [confirmDel, setConfirmDel] = useState(false)
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }))
  const pinOk = !d.pin || /^\d{4}$/.test(d.pin)
  const save = async () => { if (!d.name.trim() || !pinOk) return; const ok = await actions.saveChild({ ...d, name: d.name.trim(), pin: d.pin || null }); if (ok) onClose() }
  return (
    <Sheet open onClose={onClose} title={item && item.id ? 'Edit child' : 'Add a child'}
      footer={<>{item && item.id ? <button className="btn danger" onClick={() => setConfirmDel(true)}><Icon name="trash" size={18} />Remove</button> : null}<span className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!d.name.trim() || !pinOk} onClick={save}>Save</button></>}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Avatar child={d} size={72} ring /><span className="muted">How {d.name || 'they'} will look on every screen.</span></div>
      <Field label="Name"><input type="text" value={d.name} onChange={(e) => set('name', e.target.value.slice(0, 30))} placeholder="First name" /></Field>
      <Field label="Colour"><div className="swatches">{CHILD_COLORS.map((c) => <button type="button" key={c} className={`swatch ${d.color === c ? 'on' : ''}`} style={{ background: c }} aria-label={c} onClick={() => set('color', c)} />)}</div></Field>
      <Field label="Picture" hint={`Leave empty to show the letter ${initialOf(d.name)}.`}><IconPicker value={d.icon} choices={ICON_CHOICES.kids} onChange={(v) => set('icon', v)} color={d.color} /></Field>
      <Field label="Kitchen screen PIN" hint="Optional. Four digits the child taps before their chores open."><input type="password" inputMode="numeric" autoComplete="off" value={d.pin || ''} onChange={(e) => set('pin', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="None" /></Field>
      {!pinOk ? <span className="field-hint" style={{ color: 'var(--tm-red)' }}>A PIN needs four digits.</span> : null}
      <Toggle checked={!!d.preReader} onChange={(v) => set('preReader', v)} label="Picture mode for early readers" hint="Big picture tiles and stars in place of numbers." />
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title={`Remove ${d.name}?`}
        actions={<><button className="btn" onClick={() => setConfirmDel(false)}>Keep</button><button className="btn red" onClick={async () => { await actions.deleteChild(item.id); onClose() }}>Remove</button></>}>
        <p style={{ margin: 0 }}>Their history stays in Activity, but they disappear from every screen.</p>
      </Modal>
    </Sheet>
  )
}

function ChoreEditor({ item, onClose }) {
  const { actions, kids, chores } = useStore()
  const [d, setD] = useState(() => ({
    name: '', description: '', icon: null, points: 1, period: 'anytime', days: [0, 1, 2, 3, 4, 5, 6], assigned: [],
    needsApproval: true, routine: false, active: true, order: Object.keys(chores).length, ...item,
  }))
  const [confirmDel, setConfirmDel] = useState(false)
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }))
  const toggleIn = (k, v) => setD((p) => { const a = new Set(p[k] || []); if (a.has(v)) a.delete(v); else a.add(v); return { ...p, [k]: [...a].sort() } })
  const save = async () => { if (!d.name.trim()) return; const ok = await actions.saveChore({ ...d, name: d.name.trim(), points: Math.max(0, Number(d.points) || 0) }); if (ok) onClose() }
  return (
    <Sheet open onClose={onClose} title={item && item.id ? 'Edit chore' : 'New chore'}
      footer={<>{item && item.id ? <button className="btn danger" onClick={() => setConfirmDel(true)}><Icon name="trash" size={18} />Delete</button> : null}<span className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!d.name.trim()} onClick={save}>Save</button></>}>
      <div className="sheet-sec">BASICS</div>
      <Field label="Name"><input type="text" value={d.name} onChange={(e) => set('name', e.target.value.slice(0, 40))} placeholder="Make bed" /></Field>
      <Field label="Description (optional)"><input type="text" value={d.description || ''} onChange={(e) => set('description', e.target.value.slice(0, 80))} /></Field>
      <Field label="Picture"><IconPicker value={d.icon} choices={ICON_CHOICES.chores} onChange={(v) => set('icon', v)} /></Field>
      <div className="grid2">
        <Field label="Stars"><input type="number" min="0" max="100" value={d.points} onChange={(e) => set('points', e.target.value)} /></Field>
        <Field label="Time of day"><select value={d.period} onChange={(e) => set('period', e.target.value)}>{PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
      </div>
      <div className="sheet-sec">WHO DOES IT</div>
      <div className="pickrow">{kids.map((k) => <button type="button" key={k.id} className={`pick ${(d.assigned || []).includes(k.id) ? 'on' : ''}`} onClick={() => toggleIn('assigned', k.id)}>{k.name}</button>)}</div>
      <span className="field-hint">Leave everyone unselected to give it to all children.</span>
      <div className="sheet-sec">WHEN</div>
      <div className="pickrow">{WEEK_ORDER.map((i) => <button type="button" key={i} className={`pick ${isWeekend(i) ? 'wk' : ''} ${(d.days || []).includes(i) ? 'on' : ''}`} onClick={() => toggleIn('days', i)}>{DAY_NAMES[i]}</button>)}</div>
      <div className="pickrow">
        <button type="button" className="btn sm" onClick={() => set('days', [0, 1, 2, 3, 4, 5, 6])}>Daily</button>
        <button type="button" className="btn sm" onClick={() => set('days', [1, 2, 3, 4, 5])}>Weekdays</button>
        <button type="button" className="btn sm" onClick={() => set('days', [0, 6])}>Weekends</button>
      </div>
      <div className="sheet-sec">HOW IT COUNTS</div>
      <Toggle checked={d.needsApproval !== false} onChange={(v) => set('needsApproval', v)} label="A grown-up checks it" hint="Stars arrive when a parent approves. Off means they arrive at once." />
      <Toggle checked={!!d.routine} onChange={(v) => set('routine', v)} label="Part of a routine" hint="Shows one step at a time in routine mode, with the other chores of its time of day." />
      <Toggle checked={d.active !== false} onChange={(v) => set('active', v)} label="Active" hint="Turn off to hide it without deleting it." />
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title={`Delete "${d.name}"?`}
        actions={<><button className="btn" onClick={() => setConfirmDel(false)}>Keep</button><button className="btn red" onClick={async () => { await actions.deleteChore(item.id); onClose() }}>Delete</button></>}>
        <p style={{ margin: 0 }}>Past completions stay in Activity.</p>
      </Modal>
    </Sheet>
  )
}

function RewardEditor({ item, onClose }) {
  const { actions, rewards, settings } = useStore()
  const [d, setD] = useState(() => ({ name: '', description: '', icon: 'gift', cost: 10, active: true, order: Object.keys(rewards).length, ...item }))
  const [confirmDel, setConfirmDel] = useState(false)
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }))
  const save = async () => { if (!d.name.trim()) return; const ok = await actions.saveReward({ ...d, name: d.name.trim(), cost: Math.max(1, Number(d.cost) || 1) }); if (ok) onClose() }
  return (
    <Sheet open onClose={onClose} title={item && item.id ? 'Edit reward' : 'New reward'}
      footer={<>{item && item.id ? <button className="btn danger" onClick={() => setConfirmDel(true)}><Icon name="trash" size={18} />Delete</button> : null}<span className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!d.name.trim()} onClick={save}>Save</button></>}>
      <Field label="Name"><input type="text" value={d.name} onChange={(e) => set('name', e.target.value.slice(0, 40))} placeholder="Bake cookies together" /></Field>
      <Field label="Description (optional)"><input type="text" value={d.description || ''} onChange={(e) => set('description', e.target.value.slice(0, 80))} /></Field>
      <Field label={`Cost in ${settings.pointsName.toLowerCase()}`}><input type="number" min="1" max="1000" value={d.cost} onChange={(e) => set('cost', e.target.value)} /></Field>
      <Field label="Picture"><IconPicker value={d.icon} choices={ICON_CHOICES.rewards} onChange={(v) => set('icon', v)} color="#e67e22" /></Field>
      <Toggle checked={d.active !== false} onChange={(v) => set('active', v)} label="In the store" hint="Turn off to hide it for now." />
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title={`Delete "${d.name}"?`}
        actions={<><button className="btn" onClick={() => setConfirmDel(false)}>Keep</button><button className="btn red" onClick={async () => { await actions.deleteReward(item.id); onClose() }}>Delete</button></>}>
        <p style={{ margin: 0 }}>Requests already made stay in Activity.</p>
      </Modal>
    </Sheet>
  )
}

function PenaltyEditor({ item, onClose }) {
  const { actions, penalties, settings } = useStore()
  const [d, setD] = useState(() => ({ name: '', icon: 'alert', points: 2, makeItRight: { task: '', days: 1, refundPct: 100 }, active: true, order: Object.keys(penalties).length, ...item }))
  const [confirmDel, setConfirmDel] = useState(false)
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }))
  const setM = (k, v) => setD((p) => ({ ...p, makeItRight: { ...(p.makeItRight || {}), [k]: v } }))
  const mir = d.makeItRight || {}
  const save = async () => { if (!d.name.trim()) return; const ok = await actions.savePenalty({ ...d, name: d.name.trim(), points: Math.max(0, Number(d.points) || 0) }); if (ok) onClose() }
  return (
    <Sheet open onClose={onClose} title={item && item.id ? 'Edit penalty' : 'New penalty'}
      footer={<>{item && item.id ? <button className="btn danger" onClick={() => setConfirmDel(true)}><Icon name="trash" size={18} />Delete</button> : null}<span className="spacer" />
        <button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!d.name.trim()} onClick={save}>Save</button></>}>
      <Field label="Behavior"><input type="text" value={d.name} onChange={(e) => set('name', e.target.value.slice(0, 40))} placeholder="Hurting someone" /></Field>
      <Field label={`${settings.pointsName} taken`}><input type="number" min="0" max="50" value={d.points} onChange={(e) => set('points', e.target.value)} /></Field>
      <Field label="Picture"><IconPicker value={d.icon} choices={ICON_CHOICES.penalties} onChange={(v) => set('icon', v)} color="#c0392b" /></Field>
      <div className="sheet-sec">MAKE IT RIGHT</div>
      <Field label="Repair task (optional)" hint="Doing it in time earns stars back."><input type="text" value={mir.task || ''} onChange={(e) => setM('task', e.target.value.slice(0, 60))} placeholder="Do something kind for them" /></Field>
      <div className="grid2">
        <Field label="Days to do it"><select value={mir.days || 1} onChange={(e) => setM('days', Number(e.target.value))}>{[0, 1, 2, 3, 7].map((n) => <option key={n} value={n}>{n === 0 ? 'Same day' : `${n} day${n > 1 ? 's' : ''}`}</option>)}</select></Field>
        <Field label="Stars returned"><select value={mir.refundPct ?? 100} onChange={(e) => setM('refundPct', Number(e.target.value))}><option value={100}>All of them</option><option value={50}>Half</option></select></Field>
      </div>
      <Toggle checked={d.active !== false} onChange={(v) => set('active', v)} label="Active" />
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title={`Delete "${d.name}"?`}
        actions={<><button className="btn" onClick={() => setConfirmDel(false)}>Keep</button><button className="btn red" onClick={async () => { await actions.deletePenalty(item.id); onClose() }}>Delete</button></>}>
        <p style={{ margin: 0 }}>Penalties already applied stay in Activity.</p>
      </Modal>
    </Sheet>
  )
}

/* ---------------- pages ---------------- */

function TodayPage({ kidFilter, go, openEditor, openBonus, openPenalty }) {
  const { kids, chores, entries, today, balances, actions, now, settings } = useStore()
  const [adj, setAdj] = useState(null)
  const items = needsYou(entries, today).filter((x) => !kidFilter || x.e.childId === kidFilter)
  const pendingChores = items.filter((x) => x.type === 'chore')
  const shown = kids.filter((k) => !kidFilter || k.id === kidFilter)
  if (!kids.length) {
    return (
      <div className="pcard" style={{ maxWidth: 620 }}>
        <h2 style={{ fontSize: 22 }}>Welcome</h2>
        <p className="muted">Start by adding your children, then a few chores and rewards. Everything here is shared between the grown-ups who open this page.</p>
        <div className="toolbar"><button className="btn primary" onClick={() => openEditor('child', null)}><Icon name="plus" size={18} color="#fff" />Add a child</button></div>
      </div>
    )
  }
  return (
    <>
      <div>
        <h1>{greeting(new Date(now))}</h1>
        <div className="lede">{fmtLongDate(new Date(now))}{items.length ? <> &middot; <b>{items.length} {items.length === 1 ? 'thing needs' : 'things need'} you</b></> : ' · nothing needs you'}</div>
      </div>
      <div className="kid-cards">
        {shown.map((k) => {
          const p = progressOf(chores, entries, k.id, today)
          const streak = streakOf(entries, k.id, today)
          return (
            <div className="kid-card" key={k.id} style={{ '--kc': k.color }}>
              <Ring value={p.claimed} total={p.total} size={74} stroke={7} color={k.color}><b style={{ fontSize: 15 }}>{p.claimed}/{p.total}</b></Ring>
              <div className="main">
                <b style={{ fontSize: 18 }}>{k.name}</b>
                <span className="pts"><b>{balances[k.id] || 0}</b> <span className="muted">{settings.pointsName}</span></span>
                <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {streak ? <span className="chip"><Icon name="fire" size={14} color="#e8590c" />{streak}-day streak</span> : null}
                  <span className="chip">{p.left} left</span>
                  {p.pending ? <span className="chip wait">{p.pending} waiting</span> : null}
                </span>
              </div>
              <button className="icon-btn pm" onClick={() => setAdj(k.id)} aria-label={`Adjust ${k.name}'s ${settings.pointsName}`}><Icon name="plus-minus" size={20} /></button>
            </div>
          )
        })}
      </div>
      <div className="pgrid">
        <div className="pcard">
          <div className="pcard-hd"><h3><Icon name="inbox" size={22} />Needs you {items.length ? <span className="chip wait">{items.length}</span> : null}</h3>
            {pendingChores.length > 1 ? <button className="btn primary sm" onClick={() => pendingChores.forEach((x) => actions.approve(x.e))}>Approve all</button> : null}</div>
          <NeedsList kidFilter={kidFilter} />
        </div>
        <div className="stack">
          <div className="pcard">
            <div className="pcard-hd"><h3><Icon name="bolt" size={22} />Quick actions</h3></div>
            <div className="qa">
              <button onClick={() => openEditor('chore', null)}><Icon name="check-circle" size={20} />New chore</button>
              <button onClick={() => openEditor('reward', null)}><Icon name="gift" size={20} />New reward</button>
              <button onClick={openBonus}><Icon name="bolt" size={20} />Give a bonus</button>
              <button onClick={openPenalty}><Icon name="alert" size={20} />Apply a penalty</button>
            </div>
          </div>
          <div className="pcard">
            <div className="pcard-hd"><h3><Icon name="pulse" size={22} />Recent activity</h3><button className="btn sm" onClick={() => go('panel-activity')}>View all</button></div>
            <ActivityFeed limit={7} childId={kidFilter} />
          </div>
        </div>
      </div>
      <div className="pcard">
        <div className="pcard-hd"><h3><Icon name="calendar" size={22} />Chore board</h3><span className="chip">Today</span></div>
        <ChoreBoard />
      </div>
      <AdjustModal open={!!adj} childId={adj} onClose={() => setAdj(null)} />
    </>
  )
}

function ChildrenPage({ openEditor }) {
  const { kids, balances, chores, entries, today, settings } = useStore()
  return (
    <>
      <div className="toolbar"><h1>Children <small>{kids.length}</small></h1><span className="grow" />
        <button className="btn primary" onClick={() => openEditor('child', null)}><Icon name="plus" size={18} color="#fff" />Add child</button></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Name</th><th className="num">{settings.pointsName}</th><th className="num">Today</th><th className="hide-sm">PIN</th><th className="hide-sm">Picture mode</th></tr></thead>
        <tbody>
          {kids.map((k) => { const p = progressOf(chores, entries, k.id, today); return (
            <tr key={k.id} onClick={() => openEditor('child', k)}>
              <td><span className="nm"><Avatar child={k} size={36} />{k.name}</span></td>
              <td className="num">{balances[k.id] || 0}</td>
              <td className="num">{p.claimed}/{p.total}</td>
              <td className="hide-sm">{k.pin ? 'Set' : <span className="muted">None</span>}</td>
              <td className="hide-sm">{k.preReader ? <span className="yes">On</span> : <span className="muted">Off</span>}</td>
            </tr>) })}
        </tbody>
      </table>{!kids.length ? <div className="empty"><b>No children yet</b></div> : null}</div>
    </>
  )
}

function ChoresPage({ openEditor, go }) {
  const { chores, kids, entries, settings } = useStore()
  const [q, setQ] = useState('')
  const list = sortChores(toList(chores)).filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()))
  const waiting = entries.filter((e) => e.kind === 'chore' && e.status === 'pending').length
  const names = (ids) => (!ids || !ids.length ? 'All children' : ids.map((id) => (kids.find((k) => k.id === id) || {}).name).filter(Boolean).join(', '))
  return (
    <>
      {waiting ? <div className="banner inline"><Icon name="bell" size={20} /><span className="grow">Awaiting your approval: <b>{waiting}</b> chore{waiting === 1 ? '' : 's'}</span><button className="btn primary sm" onClick={() => go('panel-today')}>Review</button></div> : null}
      <div className="toolbar"><h1>Chores <small>{Object.keys(chores).length}</small></h1>
        <input className="inp" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter chores" aria-label="Filter chores" />
        <span className="grow" /><button className="btn primary" onClick={() => openEditor('chore', null)}><Icon name="plus" size={18} color="#fff" />Add chore</button></div>
      <div className="tbl-wrap" style={{ overflowX: 'auto' }}><table className="tbl">
        <thead><tr><th>Name</th><th className="num">{settings.pointsName}</th><th>Time</th><th className="hide-sm">Assigned</th><th className="hide-sm">Schedule</th><th className="hide-sm">Checked</th><th className="hide-sm">Routine</th></tr></thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id} onClick={() => openEditor('chore', c)} style={c.active === false ? { opacity: .55 } : undefined}>
              <td><span className="nm"><Icon name={c.icon || 'check-circle'} size={22} color="#6b7280" />{c.name}</span></td>
              <td className="num"><b>{c.points || 0}</b></td>
              <td><span className="chip">{(PERIODS.find((p) => p.id === (c.period || 'anytime')) || {}).label}</span></td>
              <td className="hide-sm">{names(c.assigned)}</td>
              <td className="hide-sm"><span className="sched">{schedLabel(c.days)}</span></td>
              <td className="hide-sm">{c.needsApproval !== false ? <span className="yes">Yes</span> : 'No'}</td>
              <td className="hide-sm">{c.routine ? 'Yes' : <span className="muted">No</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>{!list.length ? <div className="empty"><b>{q ? 'No chores match' : 'No chores yet'}</b></div> : null}</div>
      <span className="field-hint">Tap a row to edit it.</span>
    </>
  )
}

function RewardsPage({ openEditor }) {
  const { rewards, settings } = useStore()
  const list = toList(rewards).sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0))
  return (
    <>
      <div className="toolbar"><h1>Rewards <small>{list.length}</small></h1><span className="grow" />
        <button className="btn primary" onClick={() => openEditor('reward', null)}><Icon name="plus" size={18} color="#fff" />Add reward</button></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Name</th><th className="num">Cost</th><th className="hide-sm">Description</th><th>Status</th></tr></thead>
        <tbody>{list.map((r) => (
          <tr key={r.id} onClick={() => openEditor('reward', r)}>
            <td><span className="nm"><Icon name={r.icon || 'gift'} size={22} color="#e67e22" />{r.name}</span></td>
            <td className="num"><b>{r.cost}</b> <span className="muted">{unit(r.cost, settings.pointsName)}</span></td>
            <td className="hide-sm muted">{r.description}</td>
            <td>{r.active !== false ? <span className="yes">In the store</span> : <span className="muted">Hidden</span>}</td>
          </tr>))}
        </tbody>
      </table>{!list.length ? <div className="empty"><b>No rewards yet</b></div> : null}</div>
    </>
  )
}

function GoalPage() {
  const { goal, actions, settings } = useStore()
  const [d, setD] = useState(() => ({ name: '', description: '', target: 200, icon: 'trophy', ...(goal || {}) }))
  const [restart, setRestart] = useState(false)
  useEffect(() => { if (goal) setD((p) => ({ ...p, ...goal })) }, [goal && goal.since]) // eslint-disable-line
  const save = () => actions.saveGoal({ ...d, name: d.name.trim(), target: Math.max(1, Number(d.target) || 1), since: d.since || Date.now() })
  return (
    <>
      <div className="toolbar"><h1>Family goal</h1></div>
      <div className="setup-sec">
        <span className="muted">One shared goal everyone fills together. Every approved chore counts toward it, and spending or penalties never pull it back.</span>
        <Field label="What the family is working toward"><input type="text" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value.slice(0, 40) })} placeholder="A trip to the zoo" /></Field>
        <Field label="Description (optional)"><input type="text" value={d.description || ''} onChange={(e) => setD({ ...d, description: e.target.value.slice(0, 80) })} /></Field>
        <Field label={`Target in ${settings.pointsName.toLowerCase()}`}><input type="number" min="1" max="5000" value={d.target} onChange={(e) => setD({ ...d, target: e.target.value })} /></Field>
        {goal ? <span className="field-hint">Counting since {new Date(goal.since || Date.now()).toLocaleDateString([], { month: 'long', day: 'numeric' })}.</span> : null}
        <div className="toolbar">
          <button className="btn primary" disabled={!d.name.trim()} onClick={save}>Save goal</button>
          {goal ? <button className="btn" onClick={() => setRestart(true)}>Start a new count</button> : null}
        </div>
      </div>
      <Modal open={restart} onClose={() => setRestart(false)} title="Start counting again from now?"
        actions={<><button className="btn" onClick={() => setRestart(false)}>Cancel</button><button className="btn primary" onClick={() => { actions.saveGoal({ ...d, name: d.name.trim() || goal.name, target: Math.max(1, Number(d.target) || 1), since: Date.now() }); setRestart(false) }}>Start again</button></>}>
        <p style={{ margin: 0 }}>Use this after the family reaches the goal and picks the next one.</p>
      </Modal>
    </>
  )
}

function BonusesPage() {
  const { kids, entries, actions, settings, childMap, now } = useStore()
  const [childId, setChildId] = useState(null)
  const [amount, setAmount] = useState(2)
  const [label, setLabel] = useState('')
  const recent = entries.filter((e) => e.kind === 'bonus').slice(0, 15)
  return (
    <>
      <div className="toolbar"><h1>Bonuses</h1></div>
      <div className="setup-sec">
        <h3>Give a bonus</h3>
        <div className="pickrow">{kids.map((k) => <button type="button" key={k.id} className={`pick ${childId === k.id ? 'on' : ''}`} onClick={() => setChildId(k.id)}>{k.name}</button>)}</div>
        <div className="pickrow">{[1, 2, 3, 5, 10].map((n) => <button type="button" key={n} className={`pick ${amount === n ? 'on' : ''}`} onClick={() => setAmount(n)}>+{n}</button>)}</div>
        <input className="inp" type="text" value={label} onChange={(e) => setLabel(e.target.value.slice(0, 60))} placeholder="What for?" aria-label="What for" />
        <div><button className="btn primary" disabled={!childId} onClick={async () => { const ok = await actions.giveBonus(childId, amount, label || 'Well done'); if (ok) setLabel('') }}>Give {amount} {unit(amount, settings.pointsName)}</button></div>
      </div>
      <div className="pcard" style={{ maxWidth: 760 }}>
        <div className="pcard-hd"><h3>Recent bonuses</h3></div>
        {!recent.length ? <div className="empty"><b>No bonuses yet</b></div> : recent.map((e) => (
          <div className="feed-row" key={e.docId + e.id}><span className="when">{fmtWhen(e.ts, now)}</span><span className="dot"><Icon name="bolt" size={18} color="#1a9bd7" /></span>
            <span className="what"><b>{(childMap[e.childId] || {}).name || 'Removed child'}</b> &middot; {e.label}{e.status === 'undone' ? ' (undone)' : ''}</span><span className="delta pos">+{e.delta}</span></div>
        ))}
      </div>
    </>
  )
}

function PenaltiesPage({ openEditor, openPenalty }) {
  const { penalties, settings } = useStore()
  const list = toList(penalties).sort(byOrder)
  return (
    <>
      <div className="toolbar"><h1>Penalties <small>{list.length}</small></h1><span className="grow" />
        <button className="btn" onClick={openPenalty}>Apply one</button>
        <button className="btn primary" onClick={() => openEditor('penalty', null)}><Icon name="plus" size={18} color="#fff" />Add penalty</button></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Behavior</th><th className="num">{settings.pointsName}</th><th className="hide-sm">Make it right</th><th className="hide-sm">Time to fix</th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p.id} onClick={() => openEditor('penalty', p)} style={p.active === false ? { opacity: .55 } : undefined}>
            <td><span className="nm"><Icon name={p.icon || 'alert'} size={22} color="#c0392b" />{p.name}</span></td>
            <td className="num"><b>-{p.points}</b></td>
            <td className="hide-sm">{p.makeItRight && p.makeItRight.task ? p.makeItRight.task : <span className="muted">None</span>}</td>
            <td className="hide-sm">{p.makeItRight && p.makeItRight.task ? (p.makeItRight.days ? `${p.makeItRight.days} day${p.makeItRight.days > 1 ? 's' : ''}` : 'Same day') : ''}</td>
          </tr>))}
        </tbody>
      </table>{!list.length ? <div className="empty"><b>No penalties set up</b></div> : null}</div>
      <span className="field-hint">{settings.allowNegative ? 'Balances can go below zero.' : 'Balances never drop below zero.'}</span>
    </>
  )
}

function ActivityPage({ kidFilter }) {
  return (
    <>
      <div className="toolbar"><h1>Activity</h1></div>
      <div className="pcard"><ActivityFeed limit={200} childId={kidFilter} allowUndo /></div>
    </>
  )
}

function DevicesSection() {
  const { device, deviceApi, saveDevice, settings, actions, kids, now } = useStore()
  const [list, setList] = useState(null)
  const [code, setCode] = useState(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(null)
  const [pin, setPin] = useState('')
  const load = () => deviceApi && deviceApi.list().then(setList).catch(() => setList([]))
  useEffect(() => { load() }, [deviceApi]) // eslint-disable-line
  if (!deviceApi) return null
  const roleText = (d) => d.role === 'kitchen' ? 'Kitchen screen' : d.role === 'child' ? "Child's tablet" : 'Grown-up'
  const thisRole = device.role === 'child' ? `${(kids.find((k) => k.id === device.childId) || {}).name || 'A child'}'s tablet` : device.role === 'kitchen' ? 'Kitchen screen' : 'Grown-up phone or tablet'
  return (
    <>
      <div className="setup-sec">
        <h3>Parent PIN</h3>
        <span className="muted">The kitchen screen and the kids' tablets ask for this before showing grown-up screens.{settings.parentPin ? ' A PIN is set.' : ' No PIN is set yet, so anyone can open them.'}</span>
        <div className="toolbar">
          <input className="inp" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Four digits" aria-label="New parent PIN" style={{ maxWidth: 180 }} />
          <button className="btn primary" disabled={pin.length !== 4} onClick={async () => { const ok = await actions.saveSettings({ parentPin: pin }); if (ok) setPin('') }}>{settings.parentPin ? 'Change PIN' : 'Set PIN'}</button>
          {settings.parentPin ? <button className="btn" onClick={() => actions.saveSettings({ parentPin: null })}>Remove PIN</button> : null}
        </div>
      </div>
      <div className="setup-sec">
        <h3>This device</h3>
        {device.via === 'treehouse' ? (
          <>
            <span><b>{device.label || 'This device'}</b> <span className="muted">&middot; Grown-up, through Treehouse</span></span>
            <span className="field-hint">Signed in through the Treehouse command center. Remove it there, in Setup, and it loses Stars too.</span>
          </>
        ) : (
          <>
            <span><b>{device.label || 'This device'}</b> <span className="muted">&middot; {thisRole}</span></span>
            <div className="toolbar">
              <button className="btn" onClick={() => saveDevice({ role: null })}>Change what it is for</button>
              <button className="btn danger" onClick={() => setRemoving({ me: true, label: device.label })}>Unpair this device</button>
            </div>
          </>
        )}
      </div>
      <div className="setup-sec">
        <h3>Family devices</h3>
        {list === null ? <span className="muted">Loading</span> : list.map((d) => (
          <div className="dev-row" key={d.id}>
            <Icon name={d.role === 'kitchen' ? 'tablet' : d.role === 'child' ? 'child' : 'phone'} size={24} color="#6b7280" />
            <span className="main"><b>{d.label}{d.me ? ' (this device)' : ''}</b><small>{roleText(d)}{d.treehouse ? ', through Treehouse' : ''} &middot; last seen {fmtWhen(Date.parse(d.last_seen_at), now)}</small></span>
            {!d.me && !d.treehouse ? <button className="btn sm danger" onClick={() => setRemoving(d)}>Remove</button> : null}
          </div>
        ))}
        <div className="toolbar">
          <button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); try { setCode(await deviceApi.pairCreate(30, 5)) } catch { setCode({ error: true }) } setBusy(false) }}><Icon name="plus" size={18} color="#fff" />Pair another device</button>
        </div>
        {code && code.code ? (
          <>
            <span className="code-big">{code.code}</span>
            <span className="field-hint">Open this app's web address on the new device and enter the code. It works for 30 minutes and up to 5 devices.</span>
          </>
        ) : code && code.error ? <span className="field-hint" style={{ color: 'var(--tm-red)' }}>Could not make a code. Check the connection and try again.</span> : null}
      </div>
      <Modal open={!!removing} onClose={() => setRemoving(null)} title={removing && removing.me ? 'Unpair this device?' : `Remove ${removing ? removing.label : ''}?`}
        actions={<><button className="btn" onClick={() => setRemoving(null)}>Keep it</button><button className="btn red" onClick={async () => { const r = removing; setRemoving(null); if (r.me) deviceApi.unpair(); else { try { await deviceApi.revoke(r.id) } catch { /* shown by reload */ } load() } }}>{removing && removing.me ? 'Unpair' : 'Remove'}</button></>}>
        <p style={{ margin: 0 }}>{removing && removing.me ? 'This device forgets the family. Pairing it again needs a new code.' : 'That device loses access right away. Pairing it again needs a new code.'}</p>
      </Modal>
    </>
  )
}

function SetupPage() {
  const { settings, actions, mode } = useStore()
  const [fam, setFam] = useState(settings.familyName)
  const [pn, setPn] = useState(settings.pointsName)
  const [danger, setDanger] = useState(null)
  useEffect(() => { setFam(settings.familyName); setPn(settings.pointsName) }, [settings.familyName, settings.pointsName])
  const save = (patch) => actions.saveSettings(patch)
  return (
    <>
      <div className="toolbar"><h1>Setup</h1></div>
      {mode === 'web' ? <DevicesSection /> : null}
      <div className="setup-sec">
        <h3>Family</h3>
        <div className="grid2">
          <Field label="Family name"><input type="text" value={fam} onChange={(e) => setFam(e.target.value.slice(0, 40))} onBlur={() => fam.trim() && fam !== settings.familyName && save({ familyName: fam.trim() })} /></Field>
          <Field label="What the points are called"><input type="text" value={pn} onChange={(e) => setPn(e.target.value.slice(0, 16))} onBlur={() => pn.trim() && pn !== settings.pointsName && save({ pointsName: pn.trim() })} /></Field>
        </div>
      </div>
      <div className="setup-sec">
        <h3>Kitchen screen</h3>
        <Field label="Go back to the picker after" row><select value={settings.kioskIdleSeconds} onChange={(e) => save({ kioskIdleSeconds: Number(e.target.value) })}>{[30, 60, 90, 120, 300].map((n) => <option key={n} value={n}>{n < 120 ? `${n} seconds` : `${n / 60} minutes`}</option>)}</select></Field>
        <Toggle checked={settings.showPointsOnKiosk} onChange={(v) => save({ showPointsOnKiosk: v })} label={`Show ${settings.pointsName.toLowerCase()} on the kitchen screen`} hint="TaskMate shows them. The research brief suggests keeping totals on each child's own tablet." />
        <Toggle checked={settings.showRewardsOnKiosk} onChange={(v) => save({ showRewardsOnKiosk: v })} label="Show rewards on the kitchen screen" />
        <Toggle checked={settings.sounds !== false} onChange={(v) => save({ sounds: v })} label="Play a chime when a job is done" />
        <Toggle checked={settings.helpButtons !== false} onChange={(v) => save({ helpButtons: v })} label={"Show I'm stuck buttons"} hint="A child can ask a grown-up for help with a chore." />
      </div>
      <div className="setup-sec">
        <h3>Approvals and balances</h3>
        <Field label="Approve claims nobody reviews after" row><select value={settings.autoApproveHours || 0} onChange={(e) => save({ autoApproveHours: Number(e.target.value) })}><option value={0}>Never</option>{[2, 4, 8, 12, 24].map((n) => <option key={n} value={n}>{n} hours</option>)}</select></Field>
        <Toggle checked={!!settings.allowNegative} onChange={(v) => save({ allowNegative: v })} label="Let a balance go below zero" hint="Off matches TaskMate's default and the research brief." />
      </div>
      <div className="setup-sec">
        <h3>Where this is saved</h3>
        <span className="muted">{mode === 'web' ? 'In the family database. Every paired device sees the same chores, stars and approvals within a few seconds.' : mode === 'db' ? 'In this page\'s shared family database. Anyone you share the page with as a contributor sees the same chores, stars and approvals, live.' : 'In this browser only. Open the page signed in to claude.ai to use the shared family database.'}</span>
        <span className="field-hint">This prototype imitates TaskMate&apos;s layout (MIT license, by tempus2016) for study. See NOTICES in the source.</span>
      </div>
      <div className="setup-sec danger">
        <h3>Start over</h3>
        <div className="toolbar">
          <button className="btn danger" onClick={() => setDanger('activity')}>Clear all activity</button>
          <button className="btn danger" onClick={() => setDanger('all')}>Remove everything</button>
        </div>
      </div>
      <Modal open={!!danger} onClose={() => setDanger(null)} title={danger === 'all' ? 'Remove everything?' : 'Clear all activity?'}
        actions={<><button className="btn" onClick={() => setDanger(null)}>Cancel</button><button className="btn red" onClick={async () => { const d = danger; setDanger(null); if (d === 'all') await actions.removeEverything(); else await actions.clearActivity() }}>{danger === 'all' ? 'Remove everything' : 'Clear activity'}</button></>}>
        <p style={{ margin: 0 }}>{danger === 'all' ? 'Children, chores, rewards, penalties, settings and every star are deleted for everyone. This cannot be undone.' : 'Every completion, request, bonus and penalty is deleted, so every balance returns to zero. Chores and rewards stay. This cannot be undone.'}</p>
      </Modal>
    </>
  )
}

/* ---------------- shell ---------------- */

function Search({ go, openEditor }) {
  const { chores, rewards, kids } = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState(0)
  const ref = useRef(null)
  useEffect(() => {
    const on = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current && ref.current.focus() } }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  const ql = q.trim().toLowerCase()
  const results = !ql ? [] : [
    ...Object.entries(PAGES).filter(([, l]) => l.toLowerCase().includes(ql)).map(([id, l]) => ({ k: `p${id}`, label: l, icon: 'chev-right', run: () => go(`panel-${id}`) })),
    ...kids.filter((k) => k.name.toLowerCase().includes(ql)).map((k) => ({ k: `k${k.id}`, label: k.name, icon: 'account', run: () => openEditor('child', k) })),
    ...toList(chores).filter((c) => c.name.toLowerCase().includes(ql)).map((c) => ({ k: `c${c.id}`, label: c.name, icon: c.icon || 'check-circle', run: () => openEditor('chore', c) })),
    ...toList(rewards).filter((r) => r.name.toLowerCase().includes(ql)).map((r) => ({ k: `r${r.id}`, label: r.name, icon: r.icon || 'gift', run: () => openEditor('reward', r) })),
  ].slice(0, 8)
  const pick = (r) => { r.run(); setQ(''); setOpen(false) }
  return (
    <div className="psearch">
      <span className="ic"><Icon name="search" size={20} /></span>
      <input ref={ref} type="search" value={q} placeholder="Search or jump to" aria-label="Search or jump to"
        onChange={(e) => { setQ(e.target.value); setOpen(true); setSel(0) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
          if (e.key === 'Enter' && results[sel]) pick(results[sel])
          if (e.key === 'Escape') { setQ(''); setOpen(false) }
        }} />
      {open && results.length ? <div className="res">{results.map((r, i) => <button key={r.k} className={i === sel ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); pick(r) }}><Icon name={r.icon} size={18} />{r.label}</button>)}</div> : null}
    </div>
  )
}

export default function Panel({ view, go }) {
  const st = useStore()
  const { kids, chores, rewards, penalties, entries, today } = st
  const page = view === 'panel' ? 'today' : view.replace(/^panel-/, '')
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const [kidFilter, setKidFilter] = useState(null)
  const [newMenu, setNewMenu] = useState(false)
  const [editing, setEditing] = useState(null)
  const [bonus, setBonus] = useState(false)
  const [penalty, setPenalty] = useState(false)
  const needs = needsYou(entries, today).length
  const openEditor = (type, item) => { setEditing({ type, item: item || null }); setNewMenu(false) }
  const nav = useMemo(() => [
    ['today', 'home', 'Today', needs, true], ['FAMILY'], ['children', 'people', 'Children', kids.length],
    ['EARN'], ['chores', 'check-circle', 'Chores', Object.keys(chores).length],
    ['SPEND'], ['rewards', 'gift', 'Rewards', Object.keys(rewards).length], ['goal', 'trophy', 'Family goal'],
    ['ADJUST'], ['bonuses', 'bolt', 'Bonuses'], ['penalties', 'alert', 'Penalties', Object.keys(penalties).length],
    ['REVIEW'], ['activity', 'pulse', 'Activity'],
  ], [needs, kids.length, chores, rewards, penalties])
  const nav2 = (id) => { go(`panel-${id}`); setOpen(false) }
  const PageEl = {
    today: <TodayPage kidFilter={kidFilter} go={go} openEditor={openEditor} openBonus={() => setBonus(true)} openPenalty={() => setPenalty(true)} />,
    children: <ChildrenPage openEditor={openEditor} />, chores: <ChoresPage openEditor={openEditor} go={go} />, rewards: <RewardsPage openEditor={openEditor} />,
    goal: <GoalPage />, bonuses: <BonusesPage />, penalties: <PenaltiesPage openEditor={openEditor} openPenalty={() => setPenalty(true)} />,
    activity: <ActivityPage kidFilter={kidFilter} />, setup: <SetupPage />,
  }[page] || null
  return (
    <div className={`panel ${collapsed ? 'collapsed' : ''} ${open ? 'open' : ''}`}>
      <aside className="side" aria-label="Admin sections">
        <div className="side-brand">
          <span className="logo"><Icon name="star" size={24} color="#fff" /></span>
          <div><b>Treehouse Stars</b><code>v0.1 prototype</code></div>
          <button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}><Icon name={collapsed ? 'chev-right' : 'collapse'} size={20} /></button>
        </div>
        {nav.map((n) => (n.length === 1 ? <div className="side-grp" key={n[0]}>{n[0]}</div> : (
          <button key={n[0]} className={`side-item ${page === n[0] ? 'on' : ''}`} onClick={() => nav2(n[0])} title={n[2]}>
            <Icon name={n[1]} size={21} /><span>{n[2]}</span>{n[3] ? <span className={`n ${n[4] ? 'hot' : ''}`}>{n[3]}</span> : null}
          </button>
        )))}
        <div className="side-foot">
          <button className={`side-item ${page === 'setup' ? 'on' : ''}`} onClick={() => nav2('setup')} title="Setup"><Icon name="cog" size={21} /><span>Setup</span></button>
        </div>
      </aside>
      <div className="pmain">
        <div className="ptop">
          <button className="icon-btn show-sm" onClick={() => setOpen(!open)} aria-label="Menu"><Icon name="menu" size={22} /></button>
          <span className="crumb">Treehouse Stars <span>/</span> <b>{PAGES[page] || 'Today'}</b></span>
          <Search go={go} openEditor={openEditor} />
          {kids.length ? (
            <div className="kidfilter" role="group" aria-label="Filter by child">
              <button className={`all ${!kidFilter ? 'on' : ''}`} onClick={() => setKidFilter(null)}>All</button>
              {kids.map((k) => <button key={k.id} className={kidFilter === k.id ? 'on' : ''} onClick={() => setKidFilter(kidFilter === k.id ? null : k.id)}><Avatar child={k} size={26} />{k.name}</button>)}
            </div>
          ) : null}
          <div style={{ position: 'relative' }}>
            <button className="btn primary" onClick={() => setNewMenu(!newMenu)} aria-expanded={newMenu}><Icon name="plus" size={18} color="#fff" />New</button>
            {newMenu ? (
              <div className="psearch" style={{ position: 'absolute', right: 0, top: 0, width: 220, maxWidth: 'none' }}>
                <div className="res" style={{ top: 46, right: 0, left: 'auto', width: 220 }}>
                  <button onClick={() => openEditor('chore', null)}><Icon name="check-circle" size={18} />Chore</button>
                  <button onClick={() => openEditor('reward', null)}><Icon name="gift" size={18} />Reward</button>
                  <button onClick={() => openEditor('child', null)}><Icon name="account" size={18} />Child</button>
                  <button onClick={() => openEditor('penalty', null)}><Icon name="alert" size={18} />Penalty</button>
                  <button onClick={() => { setBonus(true); setNewMenu(false) }}><Icon name="bolt" size={18} />Bonus</button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        <div className="pbody">{PageEl}</div>
      </div>
      {editing && editing.type === 'child' ? <ChildEditor item={editing.item} onClose={() => setEditing(null)} /> : null}
      {editing && editing.type === 'chore' ? <ChoreEditor item={editing.item} onClose={() => setEditing(null)} /> : null}
      {editing && editing.type === 'reward' ? <RewardEditor item={editing.item} onClose={() => setEditing(null)} /> : null}
      {editing && editing.type === 'penalty' ? <PenaltyEditor item={editing.item} onClose={() => setEditing(null)} /> : null}
      <BonusModal open={bonus} onClose={() => setBonus(false)} childId={kidFilter} />
      <PenaltyModal open={penalty} onClose={() => setPenalty(false)} childId={kidFilter} />
    </div>
  )
}
