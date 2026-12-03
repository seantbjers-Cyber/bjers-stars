import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from './icons.jsx'

export function useHash(defaultView) {
  const read = () => (typeof location !== 'undefined' ? decodeURIComponent(location.hash.replace(/^#/, '')) : '') || defaultView
  const [view, setView] = useState(read)
  useEffect(() => {
    const on = () => setView(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((name) => {
    if (name === read()) return
    try { location.hash = name } catch { /* hash not allowed here */ }
    setView(name)
  }, [])
  return [view, go]
}

export function useTick(ms = 1000, on = true) {
  const [, set] = useState(0)
  useEffect(() => {
    if (!on) return undefined
    const t = setInterval(() => set((n) => n + 1), ms)
    return () => clearInterval(t)
  }, [ms, on])
}

export function initialOf(name) {
  return (String(name || '?').trim()[0] || '?').toUpperCase()
}

export function Avatar({ child, size = 48, ring = false, lock = false, onColor = false, className = '' }) {
  const color = (child && child.color) || '#9b59b6'
  const s = { width: size, height: size, background: color, fontSize: Math.round(size * 0.46) }
  return (
    <span className={`avatar ${ring ? 'avatar-ring' : ''} ${onColor ? 'avatar-on' : ''} ${className}`} style={{ ...s, '--ring': color }}>
      {child && child.icon ? <Icon name={child.icon} size={Math.round(size * 0.56)} color="#fff" /> : <b>{initialOf(child && child.name)}</b>}
      {lock ? <span className="avatar-lock"><Icon name="lock" size={Math.max(14, Math.round(size * 0.18))} color="#1c1c1c" /></span> : null}
    </span>
  )
}

export function Ring({ value = 0, total = 0, size = 64, stroke = 7, color = '#2ecc71', track = 'var(--track)', children, label }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = total > 0 ? Math.min(1, value / total) : 0
  return (
    <span className="ring" style={{ width: size, height: size }} role="img" aria-label={label || `${value} of ${total}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="butt"
          strokeDasharray={`${c * pct} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="ring-in">{children}</span>
    </span>
  )
}

export function Bar({ value = 0, total = 0, color, height = 8, className = '' }) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0
  return (
    <span className={`bar ${className}`} style={{ height }}>
      <span style={{ width: `${pct}%`, background: color || 'var(--tm-blue)' }} />
    </span>
  )
}

export function StarPill({ n, light = false, size = 'md', title }) {
  return (
    <span className={`star-pill ${light ? 'light' : ''} sp-${size}`} title={title}>
      <Icon name="star" size={size === 'lg' ? 26 : size === 'sm' ? 15 : 20} color={light ? '#fff' : '#f5b301'} />
      <b>{n}</b>
    </span>
  )
}

export function Modal({ open, onClose, title, children, actions, wide = false, tone }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose && onClose() }
    window.addEventListener('keydown', onKey)
    const el = ref.current
    if (el) { const f = el.querySelector('input,select,textarea,button.primary'); if (f) setTimeout(() => f.focus(), 30) }
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose() }}>
      <div className={`modal ${wide ? 'wide' : ''} ${tone ? `tone-${tone}` : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        {title ? <h2 className="modal-title">{title}</h2> : null}
        <div className="modal-body">{children}</div>
        {actions ? <div className="modal-actions">{actions}</div> : null}
      </div>
    </div>
  )
}

export function Sheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose && onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose() }}>
      <aside className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-hd">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer ? <footer className="sheet-ft">{footer}</footer> : null}
      </aside>
    </div>
  )
}

export function Toast({ toast }) {
  if (!toast) return null
  return <div key={toast.id} className={`toast tone-${toast.tone}`} role="status">{toast.msg}</div>
}

export function Field({ label, hint, children, row = false }) {
  return (
    <label className={`field ${row ? 'field-row' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="toggle-row">
      <span>
        <span className="toggle-label">{label}</span>
        {hint ? <span className="field-hint">{hint}</span> : null}
      </span>
      <span className={`toggle ${checked ? 'on' : ''}`}>
        <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="knob" />
      </span>
    </label>
  )
}

export function IconPicker({ value, choices, onChange, color = 'var(--tm-blue)' }) {
  return (
    <div className="icon-picker" role="radiogroup">
      {choices.map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={n}
          className={`ip ${value === n ? 'on' : ''}`} style={value === n ? { background: color, color: '#fff' } : undefined}
          onClick={() => onChange(value === n ? null : n)}>
          <Icon name={n} size={22} />
        </button>
      ))}
    </div>
  )
}

// A short burst of stars from a tapped element.
export function burst(el) {
  try {
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = el.getBoundingClientRect()
    const host = document.createElement('div')
    host.className = 'burst'
    host.style.left = `${r.left + r.width / 2}px`
    host.style.top = `${r.top + r.height / 2}px`
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('i')
      const a = (Math.PI * 2 * i) / 12
      s.style.setProperty('--dx', `${Math.cos(a) * (60 + (i % 3) * 18)}px`)
      s.style.setProperty('--dy', `${Math.sin(a) * (60 + (i % 3) * 18)}px`)
      s.style.animationDelay = `${(i % 4) * 25}ms`
      host.appendChild(s)
    }
    document.body.appendChild(host)
    setTimeout(() => host.remove(), 900)
  } catch { /* decoration only */ }
}

let audioCtx = null
export function chime(on = true) {
  if (!on) return
  try {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return
    audioCtx = audioCtx || new C()
    const t = audioCtx.currentTime
    ;[660, 990].forEach((f, i) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const s = t + i * 0.11
      g.gain.setValueAtTime(0.0001, s)
      g.gain.exponentialRampToValueAtTime(0.2, s + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.34)
      o.connect(g).connect(audioCtx.destination)
      o.start(s)
      o.stop(s + 0.4)
    })
  } catch { /* sound is optional */ }
}

export function Empty({ icon = 'sparkle', title, children }) {
  return (
    <div className="empty">
      <Icon name={icon} size={36} color="var(--muted)" />
      <b>{title}</b>
      {children ? <div>{children}</div> : null}
    </div>
  )
}
