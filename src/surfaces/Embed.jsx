import React, { useEffect, useState } from 'react'
import { TREEHOUSE_ORIGIN } from '../config.js'
import { setDevice } from '../data/device.js'
import { Icon } from '../ui/icons.jsx'

// Inside the Treehouse command center: asks Treehouse for this grown-up device's Stars key,
// accepts it only from Treehouse, and then shows the parents' side of Stars.
export function TreehouseHandoff({ children }) {
  const [ready, setReady] = useState(false)
  const [late, setLate] = useState(false)

  useEffect(() => {
    if (ready) return undefined
    const ask = () => { try { window.parent.postMessage({ type: 'stars:ready' }, TREEHOUSE_ORIGIN) } catch { /* not in Treehouse */ } }
    const on = (e) => {
      if (e.origin !== TREEHOUSE_ORIGIN || e.source !== window.parent) return
      const m = e.data || {}
      if (m.type === 'stars:key' && typeof m.key === 'string' && m.key.length >= 32) {
        setDevice({ key: m.key, family: m.family || '', label: m.label || 'Grown-up', role: 'parent', childId: null, via: 'treehouse', start: 'parents' })
        setReady(true)
      }
    }
    window.addEventListener('message', on)
    ask()
    // Treehouse may still be loading; ask again until it answers.
    const again = setInterval(ask, 1500)
    const slow = setTimeout(() => setLate(true), 12000)
    return () => { window.removeEventListener('message', on); clearInterval(again); clearTimeout(slow) }
  }, [ready])

  if (ready) return children
  return (
    <div className="empty" style={{ minHeight: '100vh', justifyContent: 'center' }}>
      <Icon name="star" size={48} color="#f5b301" />
      <b>Opening Stars</b>
      {late ? <span>Stars opens from the Stars tab of the Treehouse command center.</span> : null}
    </div>
  )
}
