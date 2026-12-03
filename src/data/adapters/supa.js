// Supabase, reached through the bs_ functions with this device's key.
// Every device keeps its own copy, polls for changes every few seconds while it is on
// screen, and shows its own writes at once while they travel.
import { rpc } from '../rpc.js'
import { deepMerge } from './local.js'

function applyOp(base, o) {
  if (o.op === 'set') return o.data
  if (o.op === 'merge') return deepMerge(base || {}, o.data)
  return undefined
}

export function createSupaAdapter(device, { onRevoked, onStatus } = {}) {
  let server = {}
  let docs = {}
  let rev = 0
  let loaded = false
  let failures = 0
  let timer = null
  let inflight = null
  let started = false
  const pending = new Map()
  const listeners = new Set()

  function collectionOf(path) {
    const out = {}
    const prefix = path + '/'
    for (const [p, d] of Object.entries(docs)) {
      if (p.startsWith(prefix) && !p.slice(prefix.length).includes('/')) out[p.slice(prefix.length)] = d
    }
    return out
  }
  function emit() { for (const l of listeners) l.cb(collectionOf(l.path), { fromCache: false }) }

  function recompute(path) {
    let d = server[path]
    for (const o of pending.get(path) || []) d = applyOp(d, o)
    const next = { ...docs }
    if (d === undefined) delete next[path]
    else next[path] = d
    docs = next
  }

  async function pull() {
    if (inflight) return inflight
    inflight = (async () => {
      try {
        const res = await rpc('bs_pull', { p_key: device.key, p_since: rev })
        let changed = !loaded
        for (const row of (res && res.rows) || []) {
          if (row.rev > rev) rev = row.rev
          const before = JSON.stringify(docs[row.path])
          if (row.deleted) delete server[row.path]
          else server[row.path] = row.data
          recompute(row.path)
          if (JSON.stringify(docs[row.path]) !== before) changed = true
        }
        loaded = true
        if (failures) { failures = 0 }
        if (onStatus) onStatus('ok', res)
        if (changed) emit()
      } catch (e) {
        failures += 1
        if (e && e.code === 'revoked') { if (onRevoked) onRevoked(); return }
        if (onStatus) onStatus('offline')
      } finally {
        inflight = null
      }
    })()
    return inflight
  }

  function schedule() {
    clearTimeout(timer)
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible'
    const ms = !visible ? 30000 : failures ? Math.min(30000, 3000 * 2 ** Math.min(failures, 4)) : 3000
    timer = setTimeout(async () => { await pull(); schedule() }, ms)
  }

  function start() {
    if (started) return
    started = true
    pull().then(schedule)
    try {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { pull(); schedule() } })
      window.addEventListener('online', () => { pull(); schedule() })
    } catch { /* no window */ }
  }

  async function write(path, op, data) {
    const entry = { op, data: data === undefined ? undefined : JSON.parse(JSON.stringify(data)) }
    pending.set(path, [...(pending.get(path) || []), entry])
    recompute(path)
    emit()
    try {
      if (op === 'set') await rpc('bs_set', { p_key: device.key, p_path: path, p_data: entry.data })
      else if (op === 'merge') await rpc('bs_merge', { p_key: device.key, p_path: path, p_patch: entry.data })
      else await rpc('bs_delete', { p_key: device.key, p_path: path })
      server[path] = applyOp(server[path], entry)
      if (server[path] === undefined) delete server[path]
    } catch (e) {
      if (e && e.code === 'revoked' && onRevoked) onRevoked()
      throw e
    } finally {
      pending.set(path, (pending.get(path) || []).filter((x) => x !== entry))
      if (!pending.get(path).length) pending.delete(path)
      recompute(path)
      emit()
      pull()
    }
  }

  return {
    kind: 'web',
    subscribe(path, cb) {
      const l = { path, cb }
      listeners.add(l)
      start()
      if (loaded) setTimeout(() => { if (listeners.has(l)) cb(collectionOf(path), { fromCache: false }) }, 0)
      return () => listeners.delete(l)
    },
    exists(path) { return docs[path] !== undefined },
    set(path, doc) { return write(path, 'set', doc) },
    update(path, patch) { return write(path, 'merge', patch) },
    remove(path) { return write(path, 'delete') },
    refresh() { return pull() },
  }
}
