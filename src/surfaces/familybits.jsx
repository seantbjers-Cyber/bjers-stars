import React, { useEffect, useMemo, useState } from 'react'
import { useStore } from '../data/store.jsx'
import { choresFor, claimMap, describeEntry, needsYou, progressOf, stateOf, toList, byOrder, unit } from '../data/model.js'
import { PERIODS, fmtWhen } from '../data/time.js'
import { Icon } from '../ui/icons.jsx'
import { Avatar, Bar, Modal, StarPill } from '../ui/common.jsx'

export function useNames(ids) {
  const { resolveNames } = useStore()
  const key = [...new Set(ids.filter((x) => x && x !== 'auto'))].sort().join('|')
  const [names, setNames] = useState({})
  useEffect(() => {
    let live = true
    const list = key ? key.split('|') : []
    if (!list.length) return undefined
    resolveNames(list).then((m) => { if (live) setNames(m) })
    return () => { live = false }
  }, [key, resolveNames])
  return names
}

export function OverviewRows() {
  const { kids, chores, entries, today, balances } = useStore()
  return (
    <div className="stack">
      {kids.map((k) => {
        const p = progressOf(chores, entries, k.id, today)
        return (
          <div className="ov-row" key={k.id}>
            <Avatar child={k} size={48} />
            <div className="main">
              <div className="top"><b>{k.name}</b><StarPill n={balances[k.id] || 0} size="sm" /></div>
              <div className="top"><Bar value={p.claimed} total={p.total} color={k.color} height={8} /><span className="frac">{p.claimed}/{p.total}</span></div>
            </div>
          </div>
        )
      })}
      {!kids.length ? <div className="empty"><b>No children yet</b></div> : null}
    </div>
  )
}

export function OverviewCard() {
  return (
    <div className="card">
      <div className="card-hd"><Icon name="family" size={30} color="#fff" /><h3 className="grow">Today</h3></div>
      <div className="card-bd"><OverviewRows /></div>
    </div>
  )
}

export function ChoreBoard() {
  const { kids, chores, entries, today } = useStore()
  const rows = PERIODS.map((p) => ({ p, byKid: kids.map((k) => choresFor(chores, k.id, today).filter((c) => (c.period || 'anytime') === p.id)) }))
    .filter((r) => r.byKid.some((l) => l.length))
  const maps = useMemo(() => Object.fromEntries(kids.map((k) => [k.id, claimMap(entries, k.id, today)])), [kids, entries, today])
  if (!kids.length) return <div className="empty"><b>No children yet</b></div>
  return (
    <div className="board-wrap">
      <table className="board">
        <thead><tr><th /> {kids.map((k) => <th key={k.id}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Avatar child={k} size={24} />{k.name}</span></th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.p.id}>
              <td className="per"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name={r.p.id === 'night' ? 'moon' : r.p.id === 'anytime' ? 'clock' : 'sun'} size={16} />{r.p.label}</span></td>
              {kids.map((k, i) => (
                <td key={k.id}>
                  <ul>{r.byKid[i].map((c) => { const s = stateOf(maps[k.id][c.id]); return <li key={c.id}><span className={`st ${s}`} />{c.name}</li> })}</ul>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ChoreBoardCard() {
  return (
    <div className="card">
      <div className="card-hd" style={{ background: '#2f80c2' }}><Icon name="calendar" size={30} color="#fff" /><h3 className="grow">Chore board</h3><span className="count">Today</span></div>
      <div className="card-bd"><ChoreBoard /></div>
    </div>
  )
}

const KIND_ICON = { chore: ['check-circle', '#27ae60'], reward: ['gift', '#e67e22'], bonus: ['bolt', '#1a9bd7'], adjust: ['plus-minus', '#6b7280'], penalty: ['alert', '#c0392b'], refund: ['handshake', '#c27c00'], help: ['hand', '#e67e22'] }

export function ActivityFeed({ limit = 12, childId = null, allowUndo = false }) {
  const { entries, childMap, settings, actions, now } = useStore()
  const [confirm, setConfirm] = useState(null)
  const list = entries.filter((e) => (!childId || e.childId === childId) && e.status !== 'withdrawn').slice(0, limit)
  const names = useNames(list.map((e) => e.decidedBy))
  if (!list.length) return <div className="empty"><Icon name="history" size={36} /><b>Nothing yet</b><span>Finished chores and rewards show up here.</span></div>
  return (
    <div className="feed">
      {list.map((e) => {
        const kid = childMap[e.childId]
        let [ic, col] = KIND_ICON[e.kind] || ['star', '#888']
        if (e.kind === 'chore' && e.status === 'pending') [ic, col] = ['timer', '#c98a00']
        if (e.kind === 'chore' && e.status === 'rejected') [ic, col] = ['close-circle', '#c0392b']
        if (e.kind === 'reward' && e.status === 'declined') [ic, col] = ['close-circle', '#6b7280']
        if (e.status === 'undone') [ic, col] = ['undo', '#6b7280']
        const counted = e.status !== 'undone' && e.status !== 'rejected' && e.status !== 'declined' && !(e.kind === 'chore' && e.status !== 'approved')
        const d = Number(e.delta) || 0
        const who = e.decidedBy === 'auto' ? 'auto-approved' : names[e.decidedBy] ? `by ${names[e.decidedBy]}` : ''
        const canUndo = allowUndo && ((e.kind === 'chore' && e.status === 'approved') || (['bonus', 'adjust', 'penalty', 'refund'].includes(e.kind) && e.status !== 'undone'))
        return (
          <div className="feed-row" key={e.docId + e.id}>
            <span className="when">{fmtWhen(e.decidedAt && e.kind === 'chore' ? e.decidedAt : e.ts, now)}</span>
            <span className="dot" style={{ color: col }}><Icon name={ic} size={18} /></span>
            <span className="what"><b>{kid ? kid.name : 'Removed child'}</b> &middot; {describeEntry(e, settings.pointsName)}{e.status === 'undone' ? ' (undone)' : ''}{who ? <span className="muted"> &middot; {who}</span> : null}
              {canUndo ? <> <button className="btn ghost sm" style={{ minHeight: 26, padding: '0 6px' }} onClick={() => setConfirm(e)}><Icon name="undo" size={14} />Undo</button></> : null}
            </span>
            <span className={`delta ${!counted || d === 0 ? 'zero' : d > 0 ? 'pos' : 'neg'}`}>{d === 0 ? '' : `${d > 0 ? '+' : ''}${d}`}</span>
          </div>
        )
      })}
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Undo this?"
        actions={<><button className="btn" onClick={() => setConfirm(null)}>Keep it</button><button className="btn primary" onClick={() => { const e = confirm; setConfirm(null); if (e.kind === 'chore') actions.undoApproval(e); else actions.undoEntry(e) }}>Undo</button></>}>
        {confirm ? <p style={{ margin: 0 }}>{describeEntry(confirm, settings.pointsName)}. {confirm.kind === 'chore' ? 'The job goes back to waiting and its stars come off.' : 'Its stars are reversed.'}</p> : null}
      </Modal>
    </div>
  )
}

export function RejectModal({ entry, onClose }) {
  const { actions } = useStore()
  const [reason, setReason] = useState('')
  useEffect(() => { setReason('') }, [entry])
  if (!entry) return null
  const presets = entry.kind === 'reward' ? ['Not today', 'Let\'s pick a day for it', 'Ask me after dinner'] : ['Not finished yet', 'Let\'s do it together', 'Needs another look']
  const isReward = entry.kind === 'reward'
  return (
    <Modal open onClose={onClose} title={isReward ? `Decline "${entry.label}"?` : `Send "${entry.label}" back?`}
      actions={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={() => { if (isReward) actions.declineReward(entry, reason); else actions.reject(entry, reason); onClose() }}>{isReward ? 'Decline' : 'Send back'}</button></>}>
      <span className="muted">{isReward ? 'The stars go back to their balance.' : 'They see this note and can try again.'}</span>
      <div className="pickrow">{presets.map((p) => <button key={p} type="button" className={`pick ${reason === p ? 'on' : ''}`} onClick={() => setReason(p)}>{p}</button>)}</div>
      <input className="inp" type="text" value={reason} onChange={(e) => setReason(e.target.value.slice(0, 80))} placeholder="Or write a short note" aria-label="Note" />
    </Modal>
  )
}

export function NeedsList({ compact = false, kidFilter = null }) {
  const { entries, today, childMap, settings, actions, now } = useStore()
  const [rejecting, setRejecting] = useState(null)
  const items = needsYou(entries, today).filter((x) => !kidFilter || x.e.childId === kidFilter)
  if (!items.length) return <div className="empty"><Icon name="check-all" size={36} color="#27ae60" /><b>All caught up</b><span>Nothing is waiting for you.</span></div>
  return (
    <div className="stack">
      {items.map(({ type, e }) => {
        const kid = childMap[e.childId]
        const name = kid ? kid.name : 'Someone'
        const n = Math.abs(Number(e.delta) || 0)
        let title, sub, acts
        if (type === 'chore') {
          title = `${name} finished ${e.label}`
          sub = `${fmtWhen(e.ts, now)} · ${n} ${unit(n, settings.pointsName)}`
          acts = <><button className="btn sm" onClick={() => setRejecting(e)}>Not yet</button><button className="btn primary sm" onClick={() => actions.approve(e)}>Approve</button></>
        } else if (type === 'reward') {
          title = `${name} wants ${e.label}`
          sub = `${fmtWhen(e.ts, now)} · ${n} ${unit(n, settings.pointsName)} set aside`
          acts = <><button className="btn sm" onClick={() => setRejecting(e)}>Decline</button><button className="btn primary sm" onClick={() => actions.approveReward(e)}>Approve</button></>
        } else if (type === 'help') {
          title = `${name} is stuck on ${e.label}`
          sub = `${fmtWhen(e.ts, now)} · asked for help`
          acts = <button className="btn primary sm" onClick={() => actions.resolveHelp(e)}>On my way</button>
        } else {
          title = `${name} made it right: ${e.repair.task}`
          sub = `${fmtWhen(e.repair.claimedAt || e.ts, now)} · earns back ${e.repair.refund}`
          acts = <><button className="btn sm" onClick={() => actions.declineRepair(e)}>Not yet</button><button className="btn primary sm" onClick={() => actions.approveRepair(e)}>Approve</button></>
        }
        const icon = type === 'reward' ? 'gift' : type === 'help' ? 'hand' : type === 'repair' ? 'handshake' : 'check-circle'
        return (
          <div className="need" key={e.docId + e.id}>
            {compact ? <Avatar child={kid} size={40} /> : <span className="ic"><Icon name={icon} size={22} /></span>}
            <div className="main"><span>{title}</span><small>{sub}</small></div>
            <div className="acts">{acts}</div>
          </div>
        )
      })}
      <RejectModal entry={rejecting} onClose={() => setRejecting(null)} />
    </div>
  )
}

export function BonusModal({ open, onClose, childId: initial }) {
  const { kids, actions, settings } = useStore()
  const [childId, setChildId] = useState(initial || null)
  const [amount, setAmount] = useState(2)
  const [label, setLabel] = useState('')
  useEffect(() => { if (open) { setChildId(initial || (kids[0] && kids[0].id) || null); setAmount(2); setLabel('') } }, [open, initial]) // eslint-disable-line
  if (!open) return null
  return (
    <Modal open onClose={onClose} title="Give a bonus"
      actions={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!childId || !(amount > 0)} onClick={() => { actions.giveBonus(childId, amount, label || 'Well done'); onClose() }}>Give {amount} {unit(amount, settings.pointsName)}</button></>}>
      <div className="pickrow">{kids.map((k) => <button key={k.id} type="button" className={`pick ${childId === k.id ? 'on' : ''}`} onClick={() => setChildId(k.id)}>{k.name}</button>)}</div>
      <div className="pickrow">{[1, 2, 3, 5, 10].map((n) => <button key={n} type="button" className={`pick ${amount === n ? 'on' : ''}`} onClick={() => setAmount(n)}>+{n}</button>)}</div>
      <input className="inp" type="text" value={label} onChange={(e) => setLabel(e.target.value.slice(0, 60))} placeholder="What for? (Helped without being asked)" aria-label="Reason" />
    </Modal>
  )
}

export function PenaltyModal({ open, onClose, childId: initial, penaltyId: initialPen }) {
  const { kids, penalties, actions, settings } = useStore()
  const list = toList(penalties).filter((p) => p.active !== false).sort(byOrder)
  const [childId, setChildId] = useState(initial || null)
  const [penId, setPenId] = useState(initialPen || null)
  useEffect(() => { if (open) { setChildId(initial || null); setPenId(initialPen || (list[0] && list[0].id) || null) } }, [open, initial, initialPen]) // eslint-disable-line
  if (!open) return null
  const pen = list.find((p) => p.id === penId)
  return (
    <Modal open onClose={onClose} title="Apply a penalty"
      actions={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn red" disabled={!childId || !pen} onClick={() => { actions.applyPenalty(childId, pen); onClose() }}>Apply</button></>}>
      {!list.length ? <span className="muted">No penalties are set up. Add them in the admin panel.</span> : null}
      <div className="pickrow">{kids.map((k) => <button key={k.id} type="button" className={`pick ${childId === k.id ? 'on' : ''}`} onClick={() => setChildId(k.id)}>{k.name}</button>)}</div>
      <div className="stack">
        {list.map((p) => (
          <button key={p.id} type="button" className={`pen-row ${penId === p.id ? 'on' : ''}`} onClick={() => setPenId(p.id)}>
            <Icon name={p.icon || 'alert'} size={24} color="#c0392b" />
            <span className="main" style={{ textAlign: 'left' }}><b>{p.name}</b><small>-{p.points} {unit(p.points, settings.pointsName)}{p.makeItRight && p.makeItRight.task ? ` · make it right: ${p.makeItRight.task}` : ''}</small></span>
          </button>
        ))}
      </div>
      {!settings.allowNegative ? <span className="field-hint">A balance never drops below zero. Change this in Setup.</span> : null}
    </Modal>
  )
}

export function AdjustModal({ open, onClose, childId }) {
  const { childMap, actions, balances, settings } = useStore()
  const [n, setN] = useState(1)
  const [label, setLabel] = useState('')
  useEffect(() => { if (open) { setN(1); setLabel('') } }, [open])
  if (!open || !childMap[childId]) return null
  const kid = childMap[childId]
  return (
    <Modal open onClose={onClose} title={`Adjust ${kid.name}'s ${settings.pointsName.toLowerCase()}`}
      actions={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn" onClick={() => { actions.adjust(childId, -Math.abs(n), label); onClose() }}>Take away {Math.abs(n)}</button>
        <button className="btn primary" onClick={() => { actions.adjust(childId, Math.abs(n), label); onClose() }}>Add {Math.abs(n)}</button></>}>
      <span className="muted">Balance now: {balances[childId] || 0}</span>
      <div className="grid2">
        <input className="inp" type="number" min="1" max="500" value={n} onChange={(e) => setN(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} aria-label="Amount" />
        <input className="inp" type="text" value={label} onChange={(e) => setLabel(e.target.value.slice(0, 60))} placeholder="Reason (optional)" aria-label="Reason" />
      </div>
    </Modal>
  )
}
