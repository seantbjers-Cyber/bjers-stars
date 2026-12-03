// The artifact's shared database: Sean's and Kimi's views see each other's changes live.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function withRetry(fn) {
  try {
    return await fn()
  } catch (e) {
    if (e && e.code === 'unavailable') { await sleep(300 + Math.random() * 700); return fn() }
    throw e
  }
}

export function createDbAdapter(db) {
  const queues = new Map()
  const known = new Set()

  // One write at a time per document, in the order they were made.
  function enqueue(path, fn) {
    const prev = queues.get(path) || Promise.resolve()
    const next = prev.catch(() => {}).then(() => withRetry(fn))
    queues.set(path, next)
    return next
  }

  return {
    kind: 'db',
    subscribe(path, cb, onError) {
      return db.collection(path).onSnapshot(
        (snap) => {
          const out = {}
          for (const d of snap.docs) {
            if (!d.exists) continue
            out[d.id] = d.data()
            known.add(path + '/' + d.id)
          }
          cb(out, snap.metadata || { fromCache: false })
        },
        (e) => onError && onError(e),
      )
    },
    exists(path) { return known.has(path) },
    set(path, doc) { known.add(path); return enqueue(path, () => db.doc(path).set(doc)) },
    update(path, patch) { return enqueue(path, () => db.doc(path).update(patch)) },
    remove(path) { known.delete(path); return enqueue(path, () => db.doc(path).delete()) },
  }
}
