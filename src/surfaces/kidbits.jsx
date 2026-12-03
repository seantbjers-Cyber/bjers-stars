import React, { useEffect, useMemo, useState } from 'react'
import { useStore } from '../data/store.jsx'
import { claimMap, choresFor, goalProgress, openRepairs, pendingRewardFor, repairExpired, stateOf, toList, byOrder, unit } from '../data/model.js'
import { PERIODS, currentPeriod, fmtShortDay, untilMidnight } from '../data/time.js'
import { Icon } from '../ui/icons.jsx'
import { Bar, Modal, burst, chime } from '../ui/common.jsx'

export const ROW_COLORS = ['#e57373', '#90a4ae', '#81c784', '#ff8a65', '#9575cd', '#4db6ac', '#f6b74a', '#64b5f6']

export function useKid(child) {
  const st = useStore()
  const { actions, settings } = st
  return {
    claim: async (chore, el) => {
      const ok = await actions.claimChore(child, chore)
      if (ok) { burst(el); chime(settings.sounds !== false) }
      return ok
    },
    withdraw: (e) => actions.withdraw(e),
    help: async (chore) => { const ok = await actions.askHelp(child, chore); if (ok) st.flash('A grown-up has been asked to help', 'good') },
    redeem: async (reward) => {
      const ok = await actions.requestReward(child, reward)
      if (ok) { chime(settings.sounds !== false); st.flash(`Asked for ${reward.name}. A grown-up will check.`, 'good') }
      return ok
    },
    repair: async (e) => { const ok = await actions.claimRepair(e); if (ok) st.flash('Thank you. A grown-up will check.', 'good') },
  }
}

export function useKidDay(child) {
  const { chores, entries, today } = useStore()
  return useMemo(() => {
    if (!child) return { list: [], cm: {}, helps: {} }
    const list = choresFor(chores, child.id, today)
    const cm = claimMap(entries, child.id, today)
    const helps = {}
    for (const e of entries) if (e.kind === 'help' && e.childId === child.id && e.day === today && e.status === 'open') helps[e.refId] = e
    return { list, cm, helps }
  }, [child, chores, entries, today])
}

export function groupByPeriod(list) {
  const groups = []
  for (const p of PERIODS) {
    const items = list.filter((c) => (c.period || 'anytime') === p.id)
    if (items.length) groups.push({ period: p, items })
  }
  return groups
}

export function ResetChip() {
  const { now } = useStore()
  const left = untilMidnight(new Date(now))
  return <span className="chip"><Icon name="clock" size={15} />Chores reset in {left.h}h {left.m}m</span>
}

export function WithdrawModal({ claim, onClose, onConfirm }) {
  return (
    <Modal open={!!claim} onClose={onClose} title={claim ? `Take back "${claim.label}"?` : ''}
      actions={<><button className="btn" onClick={onClose}>Keep it</button><button className="btn primary" onClick={() => { onConfirm(claim); onClose() }}>Take it back</button></>}>
      <p className="muted" style={{ margin: 0 }}>A grown-up has not checked it yet, so you can take it back and do it later.</p>
    </Modal>
  )
}

export function MakeItRight({ child, kiosk = false }) {
  const { entries, today, settings } = useStore()
  const kid = useKid(child)
  const list = openRepairs(entries, child.id).filter((e) => !repairExpired(e, today))
  if (!list.length) return null
  return list.map((e) => (
    <div className={kiosk ? `krow repair ${e.repair.status === 'claimed' ? 'pending' : ''}` : `mir`} key={e.id}>
      {kiosk ? <span className="ic" style={{ background: '#fde3c4', color: '#c25e00' }}><Icon name="handshake" size={34} /></span> : <Icon name="handshake" size={30} color="#c27c00" />}
      <div className="main">
        <b>Make it right</b>
        <span>Do &ldquo;{e.repair.task}&rdquo; by {e.repair.dueDay === today ? 'tonight' : fmtShortDay(e.repair.dueDay)} to earn back {e.repair.refund} {unit(e.repair.refund, settings.pointsName)}.</span>
      </div>
      {e.repair.status === 'claimed'
        ? <span className="chip wait">A grown-up will check</span>
        : <button className={kiosk ? 'k-done' : 'btn green'} onClick={() => kid.repair(e)}><Icon name="check" size={kiosk ? 30 : 18} color="#fff" />I did it</button>}
    </div>
  ))
}

export function ChoreRow({ chore, idx, claim, onClaim, onWithdraw, onHelp, help, pointsName }) {
  const s = stateOf(claim)
  const color = ROW_COLORS[idx % ROW_COLORS.length]
  const border = s === 'todo' ? { borderColor: `color-mix(in srgb, ${color} 45%, white)` } : undefined
  return (
    <div className={`crow ${s}`} style={border}>
      <span className="num" style={{ background: chore.icon ? color : color }}>
        {chore.icon ? <Icon name={chore.icon} size={22} color="#fff" /> : idx + 1}
      </span>
      <div className="main">
        <span className="name">{chore.name}</span>
        {chore.description ? <span className="desc">{chore.description}</span> : null}
        <span className="meta">
          <span className="pts"><Icon name="star" size={18} color="#f5b301" />+{chore.points || 0}</span>
          {s === 'todo' && chore.needsApproval !== false ? <span className="chip check">A grown-up will check</span> : null}
          {s === 'pending' ? <span className="chip wait">Waiting for a grown-up</span> : null}
          {s === 'todo' && onHelp ? (help ? <span className="chip blue">Help is coming</span> : <button className="chip stuck" onClick={() => onHelp(chore)}><Icon name="hand" size={14} color="#fff" />I&apos;m stuck</button>) : null}
        </span>
        {s === 'rejected' ? <span className="reject-note">Not yet{claim.reason ? `: ${claim.reason}` : ''}. Try again.</span> : null}
      </div>
      <button className="box" aria-label={s === 'done' ? `${chore.name} is done` : s === 'pending' ? `Take back ${chore.name}` : `Mark ${chore.name} done`}
        disabled={s === 'done'}
        onClick={(ev) => { if (s === 'pending') onWithdraw(claim); else if (s !== 'done') onClaim(chore, ev.currentTarget) }}>
        {s === 'done' ? <Icon name="check-bold" size={30} color="#fff" /> : s === 'pending' ? <Icon name="timer" size={28} color="#5c3d00" /> : null}
      </button>
    </div>
  )
}

export function PreReaderTiles({ list, cm, onClaim, onWithdraw }) {
  return (
    <div className="tiles">
      {list.map((c) => {
        const s = stateOf(cm[c.id])
        const n = Math.min(5, Math.max(0, Number(c.points) || 0))
        return (
          <button key={c.id} className={`tile ${s}`} aria-label={`${c.name}, ${c.points} stars, ${s === 'done' ? 'done' : s === 'pending' ? 'waiting' : 'to do'}`}
            onClick={(ev) => { if (s === 'pending') onWithdraw(cm[c.id]); else if (s !== 'done') onClaim(c, ev.currentTarget) }}>
            {s === 'done' ? <span className="tick"><Icon name="check-bold" size={20} color="#fff" /></span> : null}
            {s === 'pending' ? <span className="tick" style={{ background: '#f3c25a' }}><Icon name="timer" size={18} color="#4d3500" /></span> : null}
            <Icon name={c.icon || 'star'} size={64} color="#3d8fd1" />
            <span>{c.name}</span>
            <span className="stars">{Array.from({ length: n }, (_, i) => <Icon key={i} name="star" size={20} color="#f5b301" />)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ChildChoresBody({ child, onHelp = true }) {
  const { settings } = useStore()
  const kid = useKid(child)
  const { list, cm, helps } = useKidDay(child)
  const [withdrawing, setWithdrawing] = useState(null)
  if (!list.length) return <div className="empty"><Icon name="party" size={36} color="var(--muted)" /><b>No chores today</b></div>
  return (
    <>
      {child.preReader
        ? <PreReaderTiles list={list} cm={cm} onClaim={kid.claim} onWithdraw={setWithdrawing} />
        : <div className="chore-list">
          {list.map((c, i) => (
            <ChoreRow key={c.id} chore={c} idx={i} claim={cm[c.id]} help={helps[c.id]} pointsName={settings.pointsName}
              onClaim={kid.claim} onWithdraw={setWithdrawing} onHelp={onHelp && settings.helpButtons !== false ? kid.help : null} />
          ))}
        </div>}
      <WithdrawModal claim={withdrawing} onClose={() => setWithdrawing(null)} onConfirm={kid.withdraw} />
    </>
  )
}

export function RoutineCard({ child, color = '#7c3aed' }) {
  const { settings, now } = useStore()
  const kid = useKid(child)
  const { list, cm } = useKidDay(child)
  const [period, setPeriod] = useState(() => currentPeriod(new Date(now)))
  const steps = useMemo(() => {
    const inPeriod = list.filter((c) => (c.period || 'anytime') === period)
    const routine = inPeriod.filter((c) => c.routine)
    return routine.length ? routine : inPeriod
  }, [list, period])
  const firstOpen = steps.findIndex((c) => stateOf(cm[c.id]) === 'todo' || stateOf(cm[c.id]) === 'rejected')
  const [i, setI] = useState(Math.max(0, firstOpen))
  useEffect(() => { setI(Math.max(0, steps.findIndex((c) => ['todo', 'rejected'].includes(stateOf(cm[c.id]))))) }, [period]) // eslint-disable-line
  const allDone = steps.length > 0 && steps.every((c) => ['done', 'pending'].includes(stateOf(cm[c.id])))
  const step = steps[Math.min(i, steps.length - 1)]
  const nextOpen = (from) => {
    for (let k = 1; k <= steps.length; k++) {
      const j = (from + k) % steps.length
      if (['todo', 'rejected'].includes(stateOf(cm[steps[j].id]))) return j
    }
    return from
  }
  const periodsWithSteps = PERIODS.filter((p) => list.some((c) => (c.period || 'anytime') === p.id))
  return (
    <div className="card">
      <div className="card-hd" style={{ background: color }}>
        <h3 className="grow" style={{ fontWeight: 700 }}>{child.name}&apos;s routine</h3>
      </div>
      <div className="rt-bd">
        {periodsWithSteps.length > 1 ? (
          <div className="period-switch" role="tablist" aria-label="Routine">
            {periodsWithSteps.map((p) => <button key={p.id} className={`pick ${period === p.id ? 'on' : ''}`} onClick={() => setPeriod(p.id)}>{p.label}</button>)}
          </div>
        ) : null}
        {!steps.length ? <div className="empty"><b>Nothing in this routine</b><span>Pick another time of day.</span></div>
          : allDone ? (
            <div className="rt-finish">
              <Icon name="party" size={64} color={color} />
              <h4>All done!</h4>
              <span className="muted">Every step of this routine is finished. A grown-up will check the rest.</span>
            </div>
          ) : (
            <>
              <div className="rt-top">
                <Bar value={steps.filter((c) => ['done', 'pending'].includes(stateOf(cm[c.id]))).length} total={steps.length} color={color} />
                <span>Task {Math.min(i, steps.length - 1) + 1} of {steps.length}</span>
              </div>
              <div className="rt-dots">{steps.map((c, k) => <i key={c.id} className={k === i ? 'on' : ['done', 'pending'].includes(stateOf(cm[c.id])) ? 'did' : ''} />)}</div>
              <div className="rt-icon"><Icon name={step.icon || 'star'} size={80} color={color} /></div>
              <div className="rt-name">{step.name}</div>
              <span className="rt-pts"><Icon name="star" size={18} color="#8a4500" />+{step.points || 0}</span>
              {['done', 'pending'].includes(stateOf(cm[step.id]))
                ? <button className="rt-done" style={{ background: '#d9f2e2', color: '#157a47' }} onClick={() => setI(nextOpen(i))}>Already done. Next</button>
                : <button className="rt-done" onClick={async (ev) => { const el = ev.currentTarget; const ok = await kid.claim(step, el); if (ok) setI(nextOpen(i)) }}>Done &#10003;</button>}
              <div className="rt-nav">
                <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>&larr; Back</button>
                <button className="skip" onClick={() => setI(nextOpen(i))}>Skip for now</button>
              </div>
            </>
          )}
      </div>
    </div>
  )
}

export function RedeemModal({ child, reward, onClose }) {
  const { settings, balances } = useStore()
  const kid = useKid(child)
  if (!reward) return null
  const bal = balances[child.id] || 0
  return (
    <Modal open onClose={onClose} title={`Get ${reward.name}?`}
      actions={<><button className="btn" onClick={onClose}>Not now</button>
        <button className="btn green" onClick={async () => { await kid.redeem(reward); onClose() }}>Spend {reward.cost} {unit(reward.cost, settings.pointsName)}</button></>}>
      <p style={{ margin: 0 }}>You have {bal} {unit(bal, settings.pointsName)}. After this you will have {bal - reward.cost}.</p>
      <p className="muted" style={{ margin: 0 }}>A grown-up will check your request.</p>
    </Modal>
  )
}

export function RewardsCard({ child, color = '#e67e22' }) {
  const { rewards, balances, entries, settings } = useStore()
  const [asking, setAsking] = useState(null)
  const list = toList(rewards).filter((r) => r.active !== false).sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0) || byOrder(a, b))
  const bal = balances[child.id] || 0
  return (
    <div className="card">
      <div className="card-hd" style={{ background: color }}>
        <Icon name="gift-outline" size={34} color="#fff" />
        <h3 className="grow" style={{ fontWeight: 700 }}>Rewards</h3>
        <span className="count">{list.length} rewards</span>
      </div>
      <div className="card-bd" style={{ padding: '12px 16px 0' }}>
        <div className="ov-row spend">
          <Icon name="star" size={22} color="#9b59b6" />
          <span className="main" style={{ letterSpacing: '.04em', fontSize: 13, fontWeight: 500 }}>SPENDABLE</span>
          <b style={{ fontSize: 21 }}>{bal}</b><span style={{ fontSize: 14 }}>{settings.pointsName}</span>
        </div>
      </div>
      <div className="rw-list">
        {!list.length ? <div className="empty"><b>No rewards yet</b><span>Grown-ups add them in the admin panel.</span></div> : null}
        {list.map((r) => {
          const cost = Number(r.cost) || 0
          const pend = pendingRewardFor(entries, child.id, r.id)
          const ready = !pend && bal >= cost
          return (
            <div className={`rw ${ready ? 'ready' : ''}`} key={r.id}>
              <div className="rw-cost"><Icon name="star" size={22} color="#fff" /><b>{cost}</b><small>{settings.pointsName.toUpperCase()}</small></div>
              <div className="rw-main">
                <h5>{r.name}</h5>
                {r.description ? <p>{r.description}</p> : null}
                <div className="rw-prog"><Bar value={pend ? cost : Math.min(bal, cost)} total={cost} height={14} color={ready || pend ? '#2ecc71' : '#e85d75'} /><span className="nowrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{pend ? cost : Math.min(bal, cost)}/{cost}<Icon name="star" size={16} color="#7b8490" /></span></div>
                {pend ? <span className="chip wait" style={{ alignSelf: 'flex-start' }}>Waiting for a grown-up</span>
                  : ready ? <button className="btn green" style={{ alignSelf: 'flex-start', minWidth: 150, borderRadius: 999 }} onClick={() => setAsking(r)}><Icon name="check-circle" size={18} color="#fff" />Redeem</button>
                    : <span className="muted" style={{ fontSize: 14 }}>{cost - bal} more to go</span>}
              </div>
              <span className="rw-icon"><Icon name={r.icon || 'gift'} size={28} color="#8a939d" /></span>
            </div>
          )
        })}
      </div>
      {asking ? <RedeemModal child={child} reward={asking} onClose={() => setAsking(null)} /> : null}
    </div>
  )
}

export function FamilyGoalCard() {
  const { goal, entries, kids, settings } = useStore()
  if (!goal) return null
  const { total, by } = goalProgress(goal, entries)
  const target = Math.max(1, Number(goal.target) || 1)
  const done = total >= target
  return (
    <div className="card">
      <div className="card-hd" style={{ background: '#d4881f' }}>
        <Icon name="trophy" size={32} color="#fff" />
        <h3 className="grow" style={{ fontWeight: 700 }}>Family goal</h3>
      </div>
      <div className="card-bd">
        <div className="rw jackpot">
          <div className="rw-cost"><Icon name="star" size={22} color="#fff" /><b>{target}</b><small>GOAL</small></div>
          <div className="rw-main">
            <span className="jp-tag"><Icon name="family" size={14} color="#fff" />EVERYONE</span>
            <h5>{goal.name}</h5>
            {goal.description ? <p>{goal.description}</p> : null}
            <div className="rw-prog"><Bar value={total} total={target} height={14} color="#e85d75" /><span className="nowrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{Math.min(total, target)}/{target}<Icon name="star" size={16} color="#7b8490" /></span></div>
            <div className="contrib">
              {kids.map((k) => (
                <span className="chip" key={k.id}><i style={{ background: k.color }} />{k.name}: {by[k.id] || 0} &#9733; ({total ? Math.round(((by[k.id] || 0) / total) * 100) : 0}%)</span>
              ))}
            </div>
            {done ? <span className="chip good" style={{ alignSelf: 'flex-start' }}><Icon name="party" size={14} />Goal reached. Time for {goal.name}!</span> : <span className="muted" style={{ fontSize: 14 }}>Every {settings.pointsName.toLowerCase().replace(/s$/, '')} anyone earns counts toward this.</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
