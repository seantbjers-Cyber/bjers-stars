import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createLocalAdapter } from './adapters/local.js'
import { createDbAdapter } from './adapters/db.js'
import { createSupaAdapter } from './adapters/supa.js'
import { EMBED, SANDBOX, TREEHOUSE_ORIGIN, WEB } from '../config.js'
import { clearDevice, getDevice, setDevice } from './device.js'
import { SANDBOX_SEED, seedSandbox } from './sandbox.js'
import { rpc } from './rpc.js'
import { DEFAULT_SETTINGS, balancesOf, byOrder, flatten, toList } from './model.js'
import { addDays, dayKey, newId } from './time.js'

const Ctx = createContext(null)
const COLS = ['family', 'children', 'chores', 'rewards', 'penalties', 'log']

function waitForClaude(ms) {
  return new Promise((resolve) => {
    let tries = Math.ceil(ms / 100)
    const tick = () => {
      const c = typeof window !== 'undefined' ? window.claude : undefined
      if (c && typeof c.use === 'function') return resolve(c)
      if (--tries <= 0) return resolve(null)
      setTimeout(tick, 100)
    }
    tick()
  })
}

export function StoreProvider({ children }) {
  const [adapter, setAdapter] = useState(null)
  const [mode, setMode] = useState('connecting')
  const [cols, setCols] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [slow, setSlow] = useState(false)
  const [readOnly, setReadOnly] = useState(false)
  const [fatal, setFatal] = useState(null)
  const [toast, setToast] = useState(null)
  const [meId, setMeId] = useState(null)
  const [device, setDeviceState] = useState(() => (WEB ? getDevice() : null))
  const [net, setNet] = useState('ok')
  const [now, setNow] = useState(() => Date.now())
  const userRef = useRef(null)
  const toastTimer = useRef(null)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20000)
    return () => clearInterval(t)
  }, [])

  // Pick where data lives: the shared database when this view has it, else this browser.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (SANDBOX) {
        seedSandbox()
        setAdapter(createLocalAdapter(SANDBOX_SEED))
        setMode('sandbox')
        setMeId('A grown-up')
        return
      }
      if (WEB) {
        const dev = getDevice()
        if (dev && dev.key) {
          setAdapter(createSupaAdapter(dev, {
            onRevoked: () => {
              if (EMBED) {
                // Treehouse decides who may open Stars from it; tell it, and stop here.
                try { window.parent.postMessage({ type: 'stars:revoked' }, TREEHOUSE_ORIGIN) } catch { /* not in Treehouse */ }
                setFatal('Stars stopped accepting this device. Check its pairing in Treehouse.')
                return
              }
              clearDevice(); try { location.reload() } catch { /* nothing to reload */ }
            },
            onStatus: (st) => setNet(st),
          }))
          setMode('web')
          setMeId(dev.label || 'A grown-up')
          return
        }
      }
      const c = await waitForClaude(4000)
      if (cancelled) return
      if (!c) { setAdapter(createLocalAdapter()); setMode('local'); return }
      let db = null
      try { db = await Promise.race([c.use('db'), new Promise((r) => setTimeout(() => r(null), 10000))]) } catch { db = null }
      if (cancelled) return
      if (db) { setAdapter(createDbAdapter(db)); setMode('db') } else { setAdapter(createLocalAdapter()); setMode('local-fallback') }
      try {
        const u = await c.use('user')
        if (cancelled || !u) return
        userRef.current = u
        const [id, w] = await Promise.all([u.id(), u.can('data.write')])
        if (cancelled) return
        setMeId(id || null)
        if (w === false) setReadOnly(true)
      } catch { /* the viewer stays anonymous */ }
    })()
    return () => { cancelled = true }
  }, [])

  // Subscribe once per collection.
  useEffect(() => {
    if (!adapter) return undefined
    const delivered = new Set()
    const confirmed = new Set()
    let finished = false
    const timer = setTimeout(() => { if (!finished) setSlow(true) }, 10000)
    const unsubs = COLS.map((name) => adapter.subscribe(
      name,
      (docs, meta) => {
        setCols((p) => ({ ...p, [name]: docs }))
        delivered.add(name)
        if (!meta || !meta.fromCache) confirmed.add(name)
        if (delivered.size === COLS.length) setLoaded(true)
        if (confirmed.size === COLS.length && !finished) { finished = true; clearTimeout(timer); setSlow(false) }
      },
      (e) => {
        finished = true
        clearTimeout(timer)
        setSlow(false)
        setLoaded(true)
        const code = e && e.code
        if (code === 'revoked') setFatal('This view can no longer reach the family data.')
        else setFatal('The family data could not be loaded in this view.')
      },
    ))
    return () => { clearTimeout(timer); unsubs.forEach((u) => { try { if (u) u() } catch { /* already closed */ } }) }
  }, [adapter])

  const flash = useCallback((msg, tone = 'info') => {
    clearTimeout(toastTimer.current)
    setToast({ msg, tone, id: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }, [])

  // Derived state
  const family = cols.family || {}
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...(family.settings || {}) }), [family.settings])
  const goal = family.goal && family.goal.name ? family.goal : null
  const kids = useMemo(() => toList(cols.children).sort(byOrder), [cols.children])
  const entries = useMemo(() => flatten(cols.log), [cols.log])
  const balances = useMemo(() => balancesOf(entries), [entries])
  const today = dayKey(new Date(now))

  const stateRef = useRef(null)
  stateRef.current = { cols, settings, entries, balances, today, meId }

  const actions = useMemo(() => {
    if (!adapter) return null

    function fail(e) {
      const code = e && e.code
      if (code === 'short') flash('Not enough stars for that yet.', 'bad')
      else if (code === 'invalid_argument') { setReadOnly(true); flash('This view cannot save changes.', 'bad') } else if (code === 'quota_exceeded') flash('The family database is full. Clear old activity in Setup.', 'bad')
      else flash('That did not save. Try again.', 'bad')
    }

    async function run(op, okMsg) {
      try {
        const r = await op()
        if (okMsg) flash(okMsg, 'good')
        return r === undefined ? true : r
      } catch (e) {
        fail(e)
        return false
      }
    }

    async function addEntry(childId, day, entry) {
      const docId = `${childId}.${day}`
      const path = `log/${docId}`
      const id = newId()
      const full = { ...entry, ts: entry.ts || Date.now() }
      try {
        await adapter.update(path, { childId, day, entries: { [id]: full } })
      } catch (e) {
        if (!e || e.code !== 'invalid_argument') throw e
        await adapter.set(path, { childId, day, entries: { [id]: full } })
      }
      return id
    }

    function patchEntry(e, patch) {
      return adapter.update(`log/${e.docId}`, { entries: { [e.id]: patch } })
    }

    const by = () => stateRef.current.meId || null

    return {
      claimChore: (child, chore) => run(async () => {
        const needs = chore.needsApproval !== false
        const now2 = Date.now()
        await addEntry(child.id, stateRef.current.today, {
          kind: 'chore', refId: chore.id, label: chore.name, icon: chore.icon || null,
          delta: Number(chore.points) || 0, period: chore.period || 'anytime',
          status: needs ? 'pending' : 'approved', decidedAt: needs ? null : now2, decidedBy: needs ? null : 'auto',
        })
      }),
      withdraw: (e) => run(() => patchEntry(e, { status: 'withdrawn', decidedAt: Date.now() })),
      approve: (e) => run(() => patchEntry(e, { status: 'approved', decidedAt: Date.now(), decidedBy: by() }), 'Approved'),
      reject: (e, reason) => run(() => patchEntry(e, { status: 'rejected', reason: reason || '', decidedAt: Date.now(), decidedBy: by() }), 'Sent back'),
      undoApproval: (e) => run(() => patchEntry(e, { status: 'pending', decidedAt: null, decidedBy: null }), 'Back to waiting'),
      undoEntry: (e) => run(() => patchEntry(e, { status: 'undone', decidedAt: Date.now(), decidedBy: by() }), 'Undone'),

      requestReward: (child, reward) => run(async () => {
        const bal = stateRef.current.balances[child.id] || 0
        const cost = Number(reward.cost) || 0
        if (bal < cost) throw Object.assign(new Error('short'), { code: 'short' })
        await addEntry(child.id, stateRef.current.today, {
          kind: 'reward', refId: reward.id, label: reward.name, icon: reward.icon || null, delta: -cost, status: 'pending',
        })
      }),
      approveReward: (e) => run(() => patchEntry(e, { status: 'approved', decidedAt: Date.now(), decidedBy: by() }), 'Reward approved'),
      declineReward: (e, reason) => run(() => patchEntry(e, { status: 'declined', reason: reason || '', decidedAt: Date.now(), decidedBy: by() }), 'Request declined'),

      giveBonus: (childId, amount, label) => run(() => addEntry(childId, stateRef.current.today, {
        kind: 'bonus', delta: Math.abs(Number(amount) || 0), label: label || 'Well done', status: 'applied', decidedBy: by(),
      }), 'Bonus given'),
      adjust: (childId, delta, label) => run(() => {
        const { balances: b, settings: s } = stateRef.current
        let d = Number(delta) || 0
        if (d < 0 && !s.allowNegative) d = -Math.min(-d, Math.max(0, b[childId] || 0))
        return addEntry(childId, stateRef.current.today, { kind: 'adjust', delta: d, label: label || '', status: 'applied', decidedBy: by() })
      }, 'Points adjusted'),
      applyPenalty: (childId, pen) => run(() => {
        const { balances: b, settings: s, today: t } = stateRef.current
        const amount = Math.abs(Number(pen.points) || 0)
        const applied = s.allowNegative ? amount : Math.min(amount, Math.max(0, b[childId] || 0))
        const mir = pen.makeItRight && pen.makeItRight.task ? pen.makeItRight : null
        return addEntry(childId, t, {
          kind: 'penalty', refId: pen.id || null, label: pen.name, icon: pen.icon || null, delta: -applied, status: 'applied', decidedBy: by(),
          repair: mir ? {
            task: mir.task, dueDay: addDays(t, Math.max(0, Number(mir.days) || 1)),
            refund: Math.round(applied * (Number(mir.refundPct ?? 100) / 100)), status: 'open',
          } : null,
        })
      }, 'Penalty applied'),
      claimRepair: (e) => run(() => patchEntry(e, { repair: { status: 'claimed', claimedAt: Date.now() } })),
      approveRepair: (e) => run(async () => {
        await patchEntry(e, { repair: { status: 'done', doneAt: Date.now() } })
        if ((e.repair.refund || 0) > 0) {
          await addEntry(e.childId, stateRef.current.today, {
            kind: 'refund', refId: e.id, label: e.repair.task, delta: e.repair.refund, status: 'applied', decidedBy: by(),
          })
        }
      }, 'Made right'),
      declineRepair: (e) => run(() => patchEntry(e, { repair: { status: 'open', claimedAt: null } }), 'Sent back'),
      askHelp: (child, chore) => run(async () => {
        const { entries: all, today: t } = stateRef.current
        const open = all.find((x) => x.kind === 'help' && x.childId === child.id && x.refId === chore.id && x.status === 'open' && x.day === t)
        if (open) return true
        await addEntry(child.id, t, { kind: 'help', refId: chore.id, label: chore.name, icon: chore.icon || null, delta: 0, status: 'open' })
        return true
      }),
      resolveHelp: (e) => run(() => patchEntry(e, { status: 'resolved', decidedAt: Date.now(), decidedBy: by() })),

      saveChild: (c) => run(() => {
        const id = c.id || newId()
        const { id: _drop, ...rest } = c
        return adapter.set(`children/${id}`, { ...rest, updatedAt: Date.now() })
      }, 'Saved'),
      deleteChild: (id) => run(() => adapter.remove(`children/${id}`), 'Removed'),
      saveChore: (c) => run(() => {
        const id = c.id || newId()
        const { id: _drop, ...rest } = c
        return adapter.set(`chores/${id}`, { ...rest, updatedAt: Date.now() })
      }, 'Saved'),
      deleteChore: (id) => run(() => adapter.remove(`chores/${id}`), 'Removed'),
      saveReward: (r) => run(() => {
        const id = r.id || newId()
        const { id: _drop, ...rest } = r
        return adapter.set(`rewards/${id}`, { ...rest, updatedAt: Date.now() })
      }, 'Saved'),
      deleteReward: (id) => run(() => adapter.remove(`rewards/${id}`), 'Removed'),
      savePenalty: (p) => run(() => {
        const id = p.id || newId()
        const { id: _drop, ...rest } = p
        return adapter.set(`penalties/${id}`, { ...rest, updatedAt: Date.now() })
      }, 'Saved'),
      deletePenalty: (id) => run(() => adapter.remove(`penalties/${id}`), 'Removed'),
      saveSettings: (patch) => run(() => {
        const cur = (stateRef.current.cols.family || {}).settings || {}
        return adapter.set('family/settings', { ...DEFAULT_SETTINGS, ...cur, ...patch })
      }, 'Settings saved'),
      saveGoal: (g) => run(() => adapter.set('family/goal', g), 'Family goal saved'),
      clearActivity: () => run(async () => {
        for (const docId of Object.keys(stateRef.current.cols.log || {})) await adapter.remove(`log/${docId}`)
      }, 'Activity cleared'),
      removeEverything: () => run(async () => {
        const c = stateRef.current.cols
        for (const name of COLS) for (const id of Object.keys(c[name] || {})) await adapter.remove(`${name}/${id}`)
      }, 'Everything removed'),
      autoApproveDue: () => {
        const { entries: all, settings: s } = stateRef.current
        const hours = Number(s.autoApproveHours) || 0
        if (!hours) return
        const cutoff = Date.now() - hours * 3600e3
        for (const e of all) {
          if (e.kind === 'chore' && e.status === 'pending' && (e.ts || 0) < cutoff) {
            patchEntry(e, { status: 'approved', decidedAt: Date.now(), decidedBy: 'auto' }).catch(() => {})
          }
        }
      },
    }
  }, [adapter, flash])

  // Claims nobody reviews approve themselves after the hours set in Setup.
  useEffect(() => {
    if (!actions || !loaded || readOnly || !settings.autoApproveHours) return undefined
    actions.autoApproveDue()
    const t = setInterval(() => { if (document.visibilityState === 'visible') actions.autoApproveDue() }, 5 * 60e3)
    return () => clearInterval(t)
  }, [actions, loaded, readOnly, settings.autoApproveHours])

  const resolveNames = useCallback(async (ids) => {
    if (mode === 'web') return Object.fromEntries(ids.map((i) => [i, i]))
    const u = userRef.current
    if (!u || !ids.length) return {}
    try {
      const ps = await u.profiles(ids)
      const out = {}
      for (const id of ids) out[id] = (ps[id] && ps[id].name) || ''
      return out
    } catch { return {} }
  }, [mode])

  const saveDevice = useCallback((patch) => {
    const next = { ...(getDevice() || {}), ...patch }
    setDevice(next)
    setDeviceState(next)
    if (patch.label) setMeId(patch.label)
    if (next.key && (patch.label || patch.role)) {
      rpc('bs_device_update', { p_key: next.key, p_label: next.label || '', p_role: next.role || '' }).catch(() => {})
    }
    return next
  }, [])

  const deviceApi = useMemo(() => {
    if (!WEB || !device || !device.key) return null
    const k = device.key
    return {
      pairCreate: (minutes = 30, uses = 5) => rpc('bs_pair_create', { p_key: k, p_minutes: minutes, p_uses: uses }),
      list: () => rpc('bs_devices_list', { p_key: k }),
      revoke: (id) => rpc('bs_device_revoke', { p_key: k, p_device: id }),
      unpair: () => { clearDevice(); try { location.reload() } catch { /* nothing to reload */ } },
    }
  }, [device])

  const value = {
    mode, loaded, slow, readOnly, fatal, toast, flash, meId, resolveNames, device, saveDevice, deviceApi, net,
    now, today, settings, goal, kids,
    childMap: cols.children || {}, chores: cols.chores || {}, rewards: cols.rewards || {}, penalties: cols.penalties || {},
    entries, balances, actions,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  return useContext(Ctx)
}
