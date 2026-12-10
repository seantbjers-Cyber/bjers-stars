// The playground's starting data. A family copy kept beside this file as sandbox-seed.local.json
// (not in git) is used when present; otherwise the sample family from scripts/seed.json.
import sample from '../../scripts/seed.json'

const KEY = 'bjers-stars-local-v1'
const local = import.meta.glob('./sandbox-seed.local.json', { eager: true, import: 'default' })
export const SANDBOX_SEED = Object.values(local)[0] || sample

// Fills the practice copy the first time it opens, and again after Start over empties it.
export function seedSandbox() {
  try {
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify(SANDBOX_SEED))
  } catch { /* storage may be off: the store starts empty */ }
}

// Which device this frame acts as: ?as=child&child=jordan, ?as=kitchen, or a grown-up
// (optionally opening on another screen with &start=panel).
export function sandboxDevice() {
  try {
    const q = new URLSearchParams(window.location.search)
    const as = q.get('as')
    if (as === 'child' && q.get('child')) return { role: 'child', childId: q.get('child') }
    if (as === 'kitchen') return { role: 'kitchen' }
    return { role: 'parent', start: q.get('start') || null }
  } catch {
    return { role: 'parent', start: null }
  }
}
