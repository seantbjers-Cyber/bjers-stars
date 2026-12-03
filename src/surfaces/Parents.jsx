import React, { useState } from 'react'
import { useStore } from '../data/store.jsx'
import { needsYou, toList, byOrder, unit } from '../data/model.js'
import { fmtWhen } from '../data/time.js'
import { Icon } from '../ui/icons.jsx'
import { Avatar, StarPill } from '../ui/common.jsx'
import { ActivityFeed, AdjustModal, BonusModal, ChoreBoardCard, NeedsList, OverviewRows, PenaltyModal, RejectModal } from './familybits.jsx'

function PointsTab() {
  const { kids, balances, actions, settings } = useStore()
  const [bonus, setBonus] = useState(null)
  const [pen, setPen] = useState(null)
  const [adj, setAdj] = useState(null)
  return (
    <div>
      {kids.map((k) => (
        <div className="pts-row" key={k.id}>
          <span className="who"><Avatar child={k} size={40} />{k.name}<StarPill n={balances[k.id] || 0} size="sm" /></span>
          <span className="acts">
            <button className="btn sm" onClick={() => actions.adjust(k.id, -1, '')} aria-label={`Take 1 from ${k.name}`}>-1</button>
            <button className="btn sm" onClick={() => actions.adjust(k.id, 1, '')} aria-label={`Give ${k.name} 1`}>+1</button>
            <button className="btn sm" onClick={() => setAdj(k.id)}>Adjust</button>
            <button className="btn sm" onClick={() => setBonus(k.id)}><Icon name="bolt" size={16} />Bonus</button>
            <button className="btn sm danger" onClick={() => setPen(k.id)}><Icon name="alert" size={16} />Penalty</button>
          </span>
        </div>
      ))}
      <span className="field-hint">Quick buttons change {settings.pointsName.toLowerCase()} right away and show in Activity.</span>
      <BonusModal open={!!bonus} childId={bonus} onClose={() => setBonus(null)} />
      <PenaltyModal open={!!pen} childId={pen} onClose={() => setPen(null)} />
      <AdjustModal open={!!adj} childId={adj} onClose={() => setAdj(null)} />
    </div>
  )
}

function ClaimsTab() {
  const { entries, childMap, actions, settings, now } = useStore()
  const [declining, setDeclining] = useState(null)
  const list = entries.filter((e) => e.kind === 'reward' && e.status === 'pending')
  if (!list.length) return <div className="empty"><Icon name="gift-outline" size={36} /><b>No reward requests</b></div>
  return (
    <div className="stack">
      {list.map((e) => {
        const k = childMap[e.childId]
        const n = Math.abs(e.delta)
        return (
          <div className="ap-row" key={e.docId + e.id}>
            <button className="round no" onClick={() => setDeclining(e)} aria-label={`Decline ${e.label}`}><Icon name="close" size={28} color="#fff" /></button>
            <div className="main"><b>{e.label}</b><span className="sub"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="account" size={18} />{k ? k.name : 'Someone'}</span><span className="chip" style={{ background: '#f3a43a', color: '#fff' }}><Icon name="star" size={14} color="#fff" />{n}</span>{fmtWhen(e.ts, now)}</span></div>
            <button className="round yes" onClick={() => actions.approveReward(e)} aria-label={`Approve ${e.label}`}><Icon name="check" size={28} color="#fff" /></button>
          </div>
        )
      })}
      <span className="field-hint">The {settings.pointsName.toLowerCase()} are set aside when a child asks, and go back if you decline.</span>
      <RejectModal entry={declining} onClose={() => setDeclining(null)} />
    </div>
  )
}

export function ParentDashboardCard() {
  const { entries, today } = useStore()
  const [tab, setTab] = useState('overview')
  const items = needsYou(entries, today)
  const nApprovals = items.filter((x) => x.type !== 'reward').length
  const nClaims = items.filter((x) => x.type === 'reward').length
  return (
    <div className="card">
      <div className="card-hd" style={{ background: '#c0392b' }}>
        <Icon name="shield" size={32} color="#fff" />
        <h3 className="grow" style={{ fontWeight: 700 }}>Parent Dashboard</h3>
        {items.length ? <span className="count"><Icon name="bell" size={16} color="#fff" style={{ display: 'inline', verticalAlign: '-3px' }} /> {items.length}</span> : null}
      </div>
      <div className="pd-tabs" role="tablist">
        {[['overview', 'dashboard', 'Overview', 0], ['approvals', 'check-circle', 'Approvals', nApprovals], ['claims', 'gift', 'Claims', nClaims], ['points', 'star', 'Points', 0]].map(([id, ic, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`pd-tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
            <Icon name={ic} size={18} />{label}{n ? <span className="nb">{n}</span> : null}
          </button>
        ))}
      </div>
      <div className="card-bd">
        {tab === 'overview' ? <OverviewRows /> : null}
        {tab === 'approvals' ? <NeedsList compact /> : null}
        {tab === 'claims' ? <ClaimsTab /> : null}
        {tab === 'points' ? <PointsTab /> : null}
      </div>
    </div>
  )
}

function PendingApprovalsCard() {
  const { entries, childMap, actions, today, now } = useStore()
  const [rejecting, setRejecting] = useState(null)
  const list = entries.filter((e) => e.kind === 'chore' && e.status === 'pending')
  const groups = [['Today', list.filter((e) => e.day === today)], ['Earlier', list.filter((e) => e.day !== today)]].filter(([, l]) => l.length)
  return (
    <div className="card">
      <div className="card-hd" style={{ background: '#5aad6a' }}>
        <Icon name="check-circle" size={32} color="#fff" />
        <h3 className="grow" style={{ fontWeight: 700 }}>Pending Approvals</h3>
        {list.length ? <span className="badge">{list.length}</span> : null}
      </div>
      <div className="card-bd stack">
        {!list.length ? <div className="empty"><Icon name="check-all" size={36} color="#27ae60" /><b>Nothing to approve</b></div> : null}
        {groups.map(([label, l]) => (
          <React.Fragment key={label}>
            <div className="daygroup">{label}</div>
            {l.map((e) => {
              const k = childMap[e.childId]
              return (
                <div className="ap-row" key={e.docId + e.id}>
                  <button className="round no" onClick={() => setRejecting(e)} aria-label={`Send back ${e.label}`}><Icon name="close" size={28} color="#fff" /></button>
                  <div className="main"><b>{e.label}</b>
                    <span className="sub"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="account" size={18} />{k ? k.name : 'Someone'}</span>
                      <span className="chip" style={{ background: '#f3a43a', color: '#fff' }}><Icon name="star" size={14} color="#fff" />{e.delta}</span>{fmtWhen(e.ts, now)}</span>
                  </div>
                  <button className="round yes" onClick={() => actions.approve(e)} aria-label={`Approve ${e.label}`}><Icon name="check" size={28} color="#fff" /></button>
                </div>
              )
            })}
          </React.Fragment>
        ))}
      </div>
      <RejectModal entry={rejecting} onClose={() => setRejecting(null)} />
    </div>
  )
}

function PenaltiesCard() {
  const { penalties, settings } = useStore()
  const [applying, setApplying] = useState(null)
  const list = toList(penalties).filter((p) => p.active !== false).sort(byOrder)
  return (
    <div className="card">
      <div className="card-hd" style={{ background: '#8e44ad' }}>
        <Icon name="alert" size={30} color="#fff" />
        <h3 className="grow" style={{ fontWeight: 700 }}>Penalties</h3>
        <span className="count">{list.length}</span>
      </div>
      <div className="card-bd stack">
        {!list.length ? <div className="empty"><b>No penalties set up</b></div> : null}
        {list.map((p) => (
          <div className="pen-row" key={p.id}>
            <Icon name={p.icon || 'alert'} size={26} color="#c0392b" />
            <div className="main"><b>{p.name}</b><small>-{p.points} {unit(p.points, settings.pointsName)}{p.makeItRight && p.makeItRight.task ? ` · make it right: ${p.makeItRight.task}` : ''}</small></div>
            <button className="btn sm danger" onClick={() => setApplying(p.id)}>Apply</button>
          </div>
        ))}
      </div>
      <PenaltyModal open={!!applying} penaltyId={applying} onClose={() => setApplying(null)} />
    </div>
  )
}

function ActivityCard() {
  return (
    <div className="card">
      <div className="card-hd" style={{ background: '#546e7a' }}><Icon name="history" size={30} color="#fff" /><h3 className="grow" style={{ fontWeight: 700 }}>Activity</h3></div>
      <div className="card-bd"><ActivityFeed limit={14} allowUndo /></div>
    </div>
  )
}

export default function Parents() {
  return (
    <div className="ha">
      <nav className="ha-tabs" aria-label="Dashboard"><span className="ha-tab on"><Icon name="shield" size={24} />Parents</span></nav>
      <div className="masonry">
        <div className="col"><ParentDashboardCard /><PendingApprovalsCard /></div>
        <div className="col"><PenaltiesCard /><ChoreBoardCard /></div>
        <div className="col"><ActivityCard /></div>
      </div>
    </div>
  )
}
