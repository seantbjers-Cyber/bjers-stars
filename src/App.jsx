import React, { useEffect, useRef, useState } from 'react'
import { useStore } from './data/store.jsx'
import { Icon } from './ui/icons.jsx'
import { Toast, useHash } from './ui/common.jsx'
import Wall from './surfaces/Wall.jsx'
import Kids from './surfaces/Kids.jsx'
import Parents from './surfaces/Parents.jsx'
import Panel from './surfaces/Panel.jsx'
import { ParentGate, RoleChooser } from './surfaces/Pair.jsx'
import { EMBED, SANDBOX } from './config.js'
import { sandboxDevice } from './data/sandbox.js'

const SURFACES = [
  ['wall', 'tablet', 'Kitchen screen'],
  ['kids', 'child', "Kids' tablets"],
  ['parents', 'shield', 'Parents'],
  ['panel', 'cog', 'Admin panel'],
]
// Inside the Treehouse command center only the parents' side is offered.
const TABS = EMBED ? SURFACES.filter(([id]) => id === 'parents' || id === 'panel') : SURFACES
const LOCK_AFTER_MS = 3 * 60 * 1000
// In the playground each frame is told which device it is by its address.
const SANDBOX_DEVICE = SANDBOX ? sandboxDevice() : null

function surfaceOf(v) {
  if (v.startsWith('kids')) return 'kids'
  if (v.startsWith('parents')) return 'parents'
  if (v.startsWith('panel')) return 'panel'
  return 'wall'
}

export default function App() {
  const st = useStore()
  const web = st.mode === 'web'
  const sandbox = st.mode === 'sandbox'
  // A paired device (or a playground frame) has a role; the old artifact view acts as a parent.
  const asDevice = web || sandbox
  const dev = sandbox ? SANDBOX_DEVICE : st.device
  const role = asDevice ? (dev && dev.role) || null : 'parent'
  const start = !asDevice ? 'wall' : role === 'kitchen' ? 'wall' : role === 'child' ? `kids-${dev.childId}` : (dev && dev.start) || 'parents'
  const [view, go] = useHash(start)
  const [fs, setFs] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [gate, setGate] = useState(false)
  const touched = useRef(Date.now())

  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // After a device is set up (or changed), open its home screen.
  useEffect(() => { if (asDevice && role) go(start) }, [asDevice, role, start]) // eslint-disable-line

  // Grown-up screens on the kitchen screen or a child's tablet lock again after a quiet spell.
  useEffect(() => {
    if (!unlocked || role === 'parent') return undefined
    const on = () => { touched.current = Date.now() }
    window.addEventListener('pointerdown', on, true)
    const t = setInterval(() => { if (Date.now() - touched.current > LOCK_AFTER_MS) { setUnlocked(false); go(start) } }, 5000)
    return () => { window.removeEventListener('pointerdown', on, true); clearInterval(t) }
  }, [unlocked, role, start, go])

  if (!st.loaded) {
    return (
      <div className="empty" style={{ minHeight: '100vh', justifyContent: 'center' }}>
        <Icon name="star" size={48} color="#f5b301" />
        <b>Loading the family</b>
        {st.slow ? <span>The family data is taking a while to reach. It will appear as soon as it arrives.</span> : null}
        {st.fatal ? <span>{st.fatal}</span> : null}
      </div>
    )
  }
  if (web && !role) return <><RoleChooser /><Toast toast={st.toast} /></>

  const locked = asDevice && role !== 'parent' && !unlocked
  const surface = locked ? (role === 'kitchen' ? 'wall' : 'kids') : surfaceOf(view)
  const openGate = () => setGate(true)

  let note = null
  if (st.fatal) note = <div className="proto-note bad">{st.fatal}</div>
  else if (web && st.net === 'offline') note = <div className="proto-note bad">No connection right now. Changes will not save until it is back.</div>
  else if (st.readOnly) note = <div className="proto-note">You can look around, but this view cannot save changes.</div>
  else if (st.mode === 'local-fallback') note = <div className="proto-note">The shared family database is not available in this view, so changes stay in this browser.</div>
  else if (st.mode === 'local') note = <div className="proto-note">Running outside claude.ai, so changes stay in this browser.</div>
  else if (st.slow) note = <div className="proto-note">Still reaching the family data. What you see may be out of date.</div>

  return (
    <>
      {!fs && !locked ? (
        <header className="proto">
          <span className="proto-name"><Icon name="star" size={22} color="#f5b301" /><span className="pn">Treehouse Stars</span> <small>TaskMate-style prototype</small></span>
          <nav className="proto-tabs" aria-label="Screens">
            {TABS.map(([id, icon, label]) => (
              <button key={id} className={surface === id ? 'on' : ''} onClick={() => go(id)} aria-current={surface === id ? 'page' : undefined}>
                <Icon name={icon} size={18} /><span>{label}</span>
              </button>
            ))}
            {asDevice && role !== 'parent' ? (
              <button onClick={() => { setUnlocked(false); go(start) }} aria-label="Lock the grown-up screens"><Icon name="lock" size={18} /><span>Lock</span></button>
            ) : null}
          </nav>
        </header>
      ) : null}
      {note}
      {surface === 'wall' ? <Wall fullscreen={fs} onGrownups={locked ? openGate : null} /> : null}
      {surface === 'kids' ? <Kids view={locked ? start : view} go={go} onlyChildId={locked ? dev.childId : null} onGrownups={locked ? openGate : null} /> : null}
      {surface === 'parents' ? <Parents /> : null}
      {surface === 'panel' ? <Panel view={view} go={go} /> : null}
      <ParentGate open={gate} onClose={() => setGate(false)} onOk={() => { setGate(false); setUnlocked(true); touched.current = Date.now(); go('parents') }} onSetPin={() => { setGate(false); setUnlocked(true); touched.current = Date.now(); go('panel-setup') }} />
      <Toast toast={st.toast} />
    </>
  )
}
