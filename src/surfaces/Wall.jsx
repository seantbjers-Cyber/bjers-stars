import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../data/store.jsx'
import { earnedOn, pendingRewardFor, progressOf, stateOf, streakOf, toList, byOrder } from '../data/model.js'
import { fmtClock, fmtLongDate } from '../data/time.js'
import { Icon } from '../ui/icons.jsx'
import { Avatar, Bar, Ring, StarPill, useTick } from '../ui/common.jsx'
import { MakeItRight, RedeemModal, RoutineCard, WithdrawModal, groupByPeriod, useKid, useKidDay, PreReaderTiles } from './kidbits.jsx'
import { WeatherCard } from './weather.jsx'

function KioskRow({ chore, claim, onClaim, onWithdraw, onHelp, help }) {
  const s = stateOf(claim)
  return (
    <div className={`krow ${s}`}>
      <span className="ic" style={s === 'done' ? { background: '#d9f2e2', color: '#27ae60' } : undefined}>
        <Icon name={s === 'done' ? 'check-circle' : (chore.icon || 'check-circle')} size={36} />
      </span>
      <div className="main">
        <b>{chore.name}</b>
        <span className="meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="star" size={20} color="#e67e22" />{chore.points || 0}</span>
          {s === 'todo' && chore.needsApproval !== false ? <span className="chip check">A grown-up will check</span> : null}
          {s === 'todo' && onHelp ? (help ? <span className="chip blue">Help is coming</span>
            : <button className="chip stuck" onClick={() => onHelp(chore)}><Icon name="hand" size={14} color="#fff" />I&apos;m stuck</button>) : null}
        </span>
        {s === 'rejected' ? <span className="reject-note">Not yet{claim.reason ? `: ${claim.reason}` : ''}. Try again.</span> : null}
      </div>
      {s === 'done' ? <span className="k-done did"><Icon name="check-bold" size={26} />Done!</span>
        : s === 'pending' ? <button className="k-done wait" onClick={() => onWithdraw(claim)} aria-label={`Waiting for a grown-up. Take back ${chore.name}`}><Icon name="timer" size={24} />Waiting</button>
          : <button className="k-done" onClick={(e) => onClaim(chore, e.currentTarget)}><Icon name="check-bold" size={30} color="#fff" />Done</button>}
    </div>
  )
}

function PinPad({ child, onOk, onCancel }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [shake, setShake] = useState(false)
  const lock = useRef({ fails: 0, until: 0, wait: 30000 })
  useTick(1000, true)
  const lockedFor = Math.max(0, Math.ceil((lock.current.until - Date.now()) / 1000))
  const press = (d) => {
    if (lockedFor > 0) return
    const next = (code + d).slice(0, 4)
    setCode(next)
    if (next.length === 4) {
      if (next === String(child.pin)) { lock.current.fails = 0; onOk() } else {
        lock.current.fails += 1
        setShake(true); setTimeout(() => setShake(false), 400)
        if (lock.current.fails >= 5) {
          lock.current.until = Date.now() + lock.current.wait
          lock.current.wait = Math.min(lock.current.wait * 2, 8 * 60000)
          lock.current.fails = 0
          setMsg('Too many tries. Wait a moment.')
        } else setMsg('That is not it. Try again.')
        setTimeout(() => setCode(''), 300)
      }
    }
  }
  return (
    <div className="pin">
      <Avatar child={child} size={96} ring />
      <h2>Hi {child.name}</h2>
      <span className="muted">Enter your PIN</span>
      <div className={`pin-dots ${shake ? 'shake' : ''}`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < code.length ? 'on' : ''} />)}</div>
      <div className="pin-msg" role="status">{lockedFor > 0 ? `Locked for ${lockedFor} seconds` : msg}</div>
      <div className="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)} disabled={lockedFor > 0}>{d}</button>)}
        <button onClick={onCancel} aria-label="Back"><Icon name="back" size={28} /></button>
        <button onClick={() => press('0')} disabled={lockedFor > 0}>0</button>
        <button onClick={() => setCode(code.slice(0, -1))} aria-label="Delete"><Icon name="backspace" size={28} /></button>
      </div>
    </div>
  )
}

function KioskRewards({ child }) {
  const { rewards, balances, entries, settings } = useStore()
  const [asking, setAsking] = useState(null)
  const bal = balances[child.id] || 0
  const list = toList(rewards).filter((r) => r.active !== false).sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0) || byOrder(a, b))
  if (!list.length) return null
  return (
    <div className="k-tile">
      <div className="k-sec" style={{ color: '#e67e22', marginBottom: 4 }}><Icon name="gift-outline" size={26} />Rewards</div>
      {list.map((r) => {
        const cost = Number(r.cost) || 0
        const pend = pendingRewardFor(entries, child.id, r.id)
        return (
          <div className="k-rw" key={r.id}>
            <Icon name={r.icon || 'gift'} size={28} color="#8a939d" />
            <span className="nm">{r.name}<br /><span className="muted" style={{ fontWeight: 400, fontSize: 14 }}><Icon name="star" size={14} color="#f5b301" style={{ display: 'inline', verticalAlign: '-2px' }} /> {cost}</span></span>
            {pend ? <span className="chip wait">Asked</span>
              : bal >= cost ? <button className="btn green sm" onClick={() => setAsking(r)}>Get it</button>
                : <span className="muted nowrap" style={{ fontSize: 14 }}>{cost - bal} to go</span>}
          </div>
        )
      })}
      {asking ? <RedeemModal child={child} reward={asking} onClose={() => setAsking(null)} /> : null}
    </div>
  )
}

function ChildScreen({ child, left, idle, onSwitch }) {
  const { settings, balances, entries, today, chores } = useStore()
  const kid = useKid(child)
  const { list, cm, helps } = useKidDay(child)
  const [withdrawing, setWithdrawing] = useState(null)
  const [routine, setRoutine] = useState(false)
  const p = progressOf(chores, entries, child.id, today)
  const earned = earnedOn(entries, child.id, today)
  const streak = streakOf(entries, child.id, today)
  const groups = useMemo(() => groupByPeriod(list), [list])
  useEffect(() => {
    if (!routine) return undefined
    const on = (e) => { if (e.key === 'Escape') setRoutine(false) }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [routine])
  return (
    <>
      <div className="k-band" style={{ background: child.color || '#42a5f5' }}>
        <Avatar child={child} size={84} onColor />
        <div className="who"><b>{child.name}</b><span style={{ opacity: .9 }}>{p.left > 0 ? `${p.left} left today` : 'All done for today'}</span></div>
        {settings.showPointsOnKiosk ? <StarPill n={balances[child.id] || 0} light size="lg" title={settings.pointsName} /> : null}
        <button className="switch-btn" onClick={onSwitch}>
          Not {child.name}? Switch
          <Ring value={left} total={idle} size={50} stroke={5} color="#fff" track="rgba(255,255,255,.25)" label={`${left} seconds`}><b style={{ fontSize: 15 }}>{left}</b></Ring>
        </button>
      </div>
      <div className="k-body">
        <section>
          <div className="k-list" style={{ marginBottom: 14 }}><MakeItRight child={child} kiosk /></div>
          <div className="k-sec" style={{ marginTop: 6 }}><Icon name="calendar" size={28} />Today&apos;s chores</div>
          {!list.length ? <div className="empty"><Icon name="party" size={40} /><b>No chores today</b></div>
            : child.preReader ? <PreReaderTiles list={list} cm={cm} onClaim={kid.claim} onWithdraw={setWithdrawing} />
              : <div className="k-list">
                {groups.map((g) => (
                  <React.Fragment key={g.period.id}>
                    {groups.length > 1 ? <div className="period-h"><Icon name={g.period.id === 'night' ? 'moon' : g.period.id === 'anytime' ? 'clock' : 'sun'} size={16} />{g.period.label.toUpperCase()}</div> : null}
                    {g.items.map((c) => <KioskRow key={c.id} chore={c} claim={cm[c.id]} help={helps[c.id]} onClaim={kid.claim} onWithdraw={setWithdrawing} onHelp={settings.helpButtons !== false ? kid.help : null} />)}
                  </React.Fragment>
                ))}
              </div>}
        </section>
        <aside className="k-side">
          <WeatherCard child={child} />
          <div className="k-tile k-today">
            <h4>Today</h4>
            <Ring value={p.claimed} total={p.total} size={210} stroke={24} color="#2ecc71" label={`${p.claimed} of ${p.total} chores done`}>
              <span className="big">{p.claimed}/{p.total}</span><span className="muted">chores done</span>
            </Ring>
          </div>
          <div className="k-stats">
            <div className="k-tile k-stat"><b><Icon name="star" size={28} color="#f39c12" />+{earned}</b><span>earned today</span></div>
            <div className="k-tile k-stat"><b><Icon name="fire" size={28} color="#e8590c" />{streak}</b><span>day streak</span></div>
          </div>
          <button className="k-big-btn" onClick={() => setRoutine(true)}><Icon name="list" size={28} color="#fff" />Start my routine</button>
          {settings.showRewardsOnKiosk ? <KioskRewards child={child} /> : null}
        </aside>
      </div>
      <WithdrawModal claim={withdrawing} onClose={() => setWithdrawing(null)} onConfirm={kid.withdraw} />
      {routine ? (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setRoutine(false) }}>
          <div style={{ width: 'min(560px,100%)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <RoutineCard child={child} />
            <button className="btn" style={{ alignSelf: 'center', minWidth: 200 }} onClick={() => setRoutine(false)}>Close</button>
          </div>
        </div>
      ) : null}
    </>
  )
}

export default function Wall({ fullscreen, onGrownups = null }) {
  const { kids, settings, balances, chores, entries, today } = useStore()
  const [childId, setChildId] = useState(null)
  const [pinFor, setPinFor] = useState(null)
  const [touch, setTouch] = useState(() => Date.now())
  const child = kids.find((k) => k.id === childId) || null
  useTick(1000, true)
  const idle = Math.max(15, Number(settings.kioskIdleSeconds) || 60)
  const left = child ? Math.max(0, idle - Math.floor((Date.now() - touch) / 1000)) : idle

  useEffect(() => {
    if (!child && !pinFor) return undefined
    const on = () => setTouch(Date.now())
    window.addEventListener('pointerdown', on, true)
    window.addEventListener('keydown', on, true)
    return () => { window.removeEventListener('pointerdown', on, true); window.removeEventListener('keydown', on, true) }
  }, [child, pinFor])

  useEffect(() => { if (child && left <= 0) { setChildId(null); setPinFor(null) } }, [left, child])
  useEffect(() => { if (childId && !child) setChildId(null) }, [childId, child])

  const choose = (k) => {
    setTouch(Date.now())
    if (k.pin) setPinFor(k)
    else setChildId(k.id)
  }

  const toggleFs = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { /* fullscreen not allowed in this frame */ }
  }

  const now = new Date()
  return (
    <div className={`kiosk ${fullscreen ? 'fs' : ''}`}>
      <header className="k-bar">
        <span className="fam"><Icon name="monitor" size={26} color="#fff" />{settings.familyName}</span>
        <span className="clock">{fmtClock(now)}</span>
        <span className="date hide-sm">{fmtLongDate(now)}</span>
        {onGrownups ? <button className="icon-btn" onClick={onGrownups} aria-label="Grown-ups"><Icon name="lock" size={24} color="#fff" /></button> : null}
        <button className="icon-btn" onClick={toggleFs} aria-label={fullscreen ? 'Leave full screen' : 'Full screen'}><Icon name={fullscreen ? 'fullscreen-exit' : 'fullscreen'} size={26} color="#fff" /></button>
      </header>
      {pinFor && !child ? (
        <PinPad child={pinFor} onCancel={() => setPinFor(null)} onOk={() => { setChildId(pinFor.id); setPinFor(null); setTouch(Date.now()) }} />
      ) : child ? (
        <ChildScreen child={child} left={left} idle={idle} onSwitch={() => setChildId(null)} />
      ) : (
        <div className="picker">
          <h1>Who&apos;s there?</h1>
          <p>Tap your face</p>
          {!kids.length ? <div className="empty"><b>No children yet</b><span>Add them in the admin panel.</span></div> : null}
          <div className="pick-tiles">
            {kids.map((k) => {
              const p = progressOf(chores, entries, k.id, today)
              return (
                <button key={k.id} className="pick-tile" onClick={() => choose(k)} aria-label={`${k.name}, ${p.claimed} of ${p.total} done`}>
                  <Avatar child={k} size={140} ring lock={!!k.pin} />
                  <span className="nm">{k.name}</span>
                  <Bar value={p.claimed} total={p.total} color={k.color} height={12} />
                  <span className="sub">{p.claimed} of {p.total} done</span>
                  {settings.showPointsOnKiosk ? <span className="pts"><Icon name="star" size={24} color="#f39c12" />{balances[k.id] || 0}</span> : null}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
