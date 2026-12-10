import React, { useEffect, useRef, useState } from 'react'
import { useStore } from '../data/store.jsx'
import { rpc } from '../data/rpc.js'
import { setDevice } from '../data/device.js'
import { Icon } from '../ui/icons.jsx'
import { Avatar, Modal, useTick } from '../ui/common.jsx'

// Shown on a device that has not been paired with the family yet.
export function PairScreen() {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    const c = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (c.length !== 8) { setErr('The code has eight letters and numbers.'); return }
    setBusy(true)
    setErr('')
    try {
      const res = await rpc('bs_pair_redeem', { p_code: c, p_label: 'New device', p_role: 'parent' })
      setDevice({ key: res.key, family: res.family, role: null, label: 'New device' })
      location.reload()
    } catch (e2) {
      setErr(e2.code === 'bad_code'
        ? 'That code did not work. Check it, or make a new one in Setup on a paired phone.'
        : 'Could not reach the family data. Check the Wi-Fi and try again.')
      setBusy(false)
    }
  }
  return (
    <div className="pair">
      <form className="pair-card" onSubmit={submit}>
        <span className="pair-logo"><Icon name="star" size={40} color="#fff" /></span>
        <h1>Treehouse Stars</h1>
        <p>Pair this device with the family. Enter the code from the setup message, or make a new one in Setup on a grown-up&apos;s phone.</p>
        <input className="pair-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))}
          autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="ABCD2345" aria-label="Pairing code" />
        <div className="pin-msg" role="alert">{err}</div>
        <button className="btn primary big" disabled={busy}>{busy ? 'Pairing' : 'Pair this device'}</button>
      </form>
    </div>
  )
}

// Shown right after pairing, and when a grown-up changes what a device is for.
export function RoleChooser() {
  const { kids, saveDevice, settings } = useStore()
  const [asking, setAsking] = useState(false)
  const [name, setName] = useState('')
  return (
    <div className="pair">
      <div className="pair-card wide">
        <h1>What is this device?</h1>
        <p>Paired with {settings.familyName}. Pick how this screen works. A grown-up can change it later in Setup.</p>
        <div className="role-grid">
          <button className="role" onClick={() => saveDevice({ role: 'kitchen', childId: null, label: 'Kitchen screen' })}>
            <span className="role-ic"><Icon name="tablet" size={30} color="#fff" /></span><b>Kitchen screen</b><span>The shared screen everyone taps</span>
          </button>
          {kids.map((k) => (
            <button className="role" key={k.id} onClick={() => saveDevice({ role: 'child', childId: k.id, label: `${k.name}'s tablet` })}>
              <Avatar child={k} size={52} /><b>{k.name}&apos;s tablet</b><span>Opens straight to {k.name}&apos;s jobs</span>
            </button>
          ))}
          <button className={`role ${asking ? 'on' : ''}`} onClick={() => setAsking(true)}>
            <span className="role-ic" style={{ background: '#c0392b' }}><Icon name="shield" size={30} color="#fff" /></span><b>A grown-up&apos;s phone or tablet</b><span>Approvals, rewards and setup</span>
          </button>
        </div>
        {asking ? (
          <form className="role-name" onSubmit={(e) => { e.preventDefault(); saveDevice({ role: 'parent', childId: null, label: name.trim() || "Grown-up's phone" }) }}>
            <input className="inp" autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Whose is it? For example, Kimi's phone" aria-label="Device name" />
            <button className="btn primary">Done</button>
          </form>
        ) : null}
      </div>
    </div>
  )
}

// A four-digit parent PIN in front of grown-up screens on shared and kids' devices.
export function ParentGate({ open, onClose, onOk, onSetPin }) {
  const { settings } = useStore()
  const pin = settings.parentPin ? String(settings.parentPin) : ''
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const lock = useRef({ fails: 0, until: 0 })
  useTick(1000, open)
  useEffect(() => { if (open) { setCode(''); setMsg('') } }, [open])
  if (!open) return null
  if (!pin) {
    return (
      <Modal open onClose={onClose} title="Grown-ups"
        actions={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn" onClick={onOk}>Continue without one</button>{onSetPin ? <button className="btn primary" onClick={onSetPin}>Set a PIN</button> : null}</>}>
        <p style={{ margin: 0 }}>No parent PIN is set yet, so anyone can open the grown-up screens.</p>
      </Modal>
    )
  }
  const waitFor = Math.max(0, Math.ceil((lock.current.until - Date.now()) / 1000))
  const press = (d) => {
    if (waitFor > 0) return
    const next = (code + d).slice(0, 4)
    setCode(next)
    if (next.length === 4) {
      if (next === pin) { lock.current.fails = 0; onOk(); return }
      lock.current.fails += 1
      if (lock.current.fails >= 5) { lock.current.until = Date.now() + 30000; lock.current.fails = 0 }
      setMsg('That is not it.')
      setTimeout(() => setCode(''), 300)
    }
  }
  return (
    <Modal open onClose={onClose} title="Grown-ups only">
      <div className="gate">
        <div className="pin-dots">{[0, 1, 2, 3].map((i) => <i key={i} className={i < code.length ? 'on' : ''} />)}</div>
        <div className="pin-msg" role="status">{waitFor > 0 ? `Locked for ${waitFor} seconds` : msg}</div>
        <div className="pin-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)}>{d}</button>)}
          <button onClick={onClose} aria-label="Cancel"><Icon name="close" size={26} /></button>
          <button onClick={() => press('0')}>0</button>
          <button onClick={() => setCode(code.slice(0, -1))} aria-label="Delete"><Icon name="backspace" size={26} /></button>
        </div>
      </div>
    </Modal>
  )
}
