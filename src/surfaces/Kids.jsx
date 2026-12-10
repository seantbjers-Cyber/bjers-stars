import React from 'react'
import { useStore } from '../data/store.jsx'
import { pendingRewardFor, progressOf, toList, unit } from '../data/model.js'
import { Icon } from '../ui/icons.jsx'
import { Avatar, Bar, StarPill } from '../ui/common.jsx'
import { ChildChoresBody, FamilyGoalCard, MakeItRight, ResetChip, RewardsCard, RoutineCard } from './kidbits.jsx'
import { ChoreBoardCard, OverviewCard } from './familybits.jsx'
import { WeatherCard } from './weather.jsx'

function NextUp({ child }) {
  const { rewards, balances, entries, settings } = useStore()
  const bal = balances[child.id] || 0
  const list = toList(rewards).filter((r) => r.active !== false && !pendingRewardFor(entries, child.id, r.id))
    .sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0))
  const next = list.find((r) => (Number(r.cost) || 0) > bal)
  if (!next) return null
  const cost = Number(next.cost) || 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px', borderBottom: '1px solid var(--line)' }}>
      <span style={{ width: 44, height: 44, borderRadius: '50%', border: '2px dashed #b9c3cc', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon name={next.icon || 'gift'} size={22} color="#6b7280" /></span>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 15 }}>
          <span><span className="muted">Next up</span> <b>{next.name}</b></span>
          <b className="nowrap">{bal} / {cost}</b>
        </div>
        <Bar value={bal} total={cost} color="#1a9bd7" height={8} />
        <span style={{ fontSize: 13, color: '#0d7fb3', fontWeight: 500 }}>{cost - bal} more {unit(cost - bal, settings.pointsName)} to go</span>
      </div>
    </div>
  )
}

export function ChildCard({ child, onGrownups = null }) {
  const { balances, chores, entries, today, settings } = useStore()
  const p = progressOf(chores, entries, child.id, today)
  return (
    <div className="card">
      <div className="card-hd cc-hd" style={{ background: child.color || 'var(--tm-purple)' }}>
        <Avatar child={child} size={64} onColor />
        <div className="who"><b>{child.name}</b><span style={{ opacity: .9, fontSize: 14 }}>{p.claimed} of {p.total} done today</span></div>
        <StarPill n={balances[child.id] || 0} light title={settings.pointsName} />
        {onGrownups ? <button className="icon-btn cc-lock" onClick={onGrownups} aria-label="Grown-ups"><Icon name="lock" size={22} color="#fff" /></button> : null}
      </div>
      <NextUp child={child} />
      <MakeItRight child={child} />
      <div className="card-sec"><Icon name="clock" size={30} color="var(--tm-purple)" /><h4>Today&apos;s Chores</h4><ResetChip /></div>
      <ChildChoresBody child={child} />
    </div>
  )
}

export default function Kids({ view, go, onlyChildId = null, onGrownups = null }) {
  const { kids } = useStore()
  const sel = onlyChildId || (view.startsWith('kids-') ? view.slice(5) : (kids[0] ? kids[0].id : 'family'))
  const child = kids.find((k) => k.id === sel)
  if (onlyChildId) {
    return (
      <div className="ha solo">
        {child ? (
          <div className="masonry">
            <div className="col"><WeatherCard child={child} /><ChildCard child={child} onGrownups={onGrownups} /></div>
            <div className="col"><RoutineCard child={child} /><FamilyGoalCard /></div>
            <div className="col"><RewardsCard child={child} /></div>
          </div>
        ) : (
          <div className="empty">
            <b>This tablet&apos;s child is no longer set up</b>
            <span>A grown-up can choose who it belongs to in Setup.</span>
            {onGrownups ? <button className="btn" onClick={onGrownups}><Icon name="lock" size={18} />Grown-ups</button> : null}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="ha">
      <nav className="ha-tabs" aria-label="Dashboard views">
        {kids.map((k) => (
          <button key={k.id} className={`ha-tab ${child && child.id === k.id ? 'on' : ''}`} onClick={() => go(`kids-${k.id}`)}>
            <Avatar child={k} size={30} />{k.name}
          </button>
        ))}
        <button className={`ha-tab ${!child ? 'on' : ''}`} onClick={() => go('kids-family')}><Icon name="home" size={26} />Family</button>
      </nav>
      {child ? (
        <div className="masonry">
          <div className="col"><ChildCard child={child} /></div>
          <div className="col"><RoutineCard child={child} /><FamilyGoalCard /></div>
          <div className="col"><RewardsCard child={child} /></div>
        </div>
      ) : (
        <div className="masonry">
          <div className="col"><OverviewCard /></div>
          <div className="col"><FamilyGoalCard /></div>
          <div className="col"><ChoreBoardCard /></div>
        </div>
      )}
    </div>
  )
}
