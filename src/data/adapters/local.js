// In-browser store with the same shape as the shared database. Used for testing and
// whenever the shared database is not available in this view. It keeps data only in
// this browser.

const KEY = 'bjers-stars-local-v1'

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} }
}

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v) }

export function deepMerge(base, patch) {
  const out = isObj(base) ? { ...base } : {}
  for (const [k, v] of Object.entries(patch || {})) {
    out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v
  }
  return out
}

// initial: what to start from when this browser has nothing saved, including when it
// will not let the page save at all (the screens then work but do not share changes).
export function createLocalAdapter(initial) {
  let data = load()
  if (initial && !Object.keys(data).length) data = JSON.parse(JSON.stringify(initial))
  const listeners = new Set()

  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* storage may be off */ } }

  function collectionOf(path) {
    const out = {}
    const prefix = path + '/'
    for (const [p, d] of Object.entries(data)) {
      if (p.startsWith(prefix) && !p.slice(prefix.length).includes('/')) out[p.slice(prefix.length)] = d
    }
    return out
  }

  function deliver(l) { l.cb(collectionOf(l.path), { fromCache: false }) }
  function emit() { for (const l of listeners) deliver(l) }

  try {
    window.addEventListener('storage', (e) => { if (e.key === KEY) { data = load(); emit() } })
  } catch { /* no window */ }

  return {
    kind: 'local',
    subscribe(path, cb) {
      const l = { path, cb }
      listeners.add(l)
      setTimeout(() => { if (listeners.has(l)) deliver(l) }, 0)
      return () => listeners.delete(l)
    },
    exists(path) { return !!data[path] },
    async set(path, doc) { data = { ...data, [path]: JSON.parse(JSON.stringify(doc)) }; save(); emit() },
    async update(path, patch) {
      if (!data[path]) { const err = new Error('missing'); err.code = 'invalid_argument'; throw err }
      data = { ...data, [path]: deepMerge(data[path], JSON.parse(JSON.stringify(patch))) }
      save(); emit()
    },
    async remove(path) { const next = { ...data }; delete next[path]; data = next; save(); emit() },
  }
}
