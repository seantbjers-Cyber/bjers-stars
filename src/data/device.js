import { EMBED } from '../config.js'

// What this device is paired as: its key, and whether it is the kitchen screen,
// a child's tablet or a grown-up's phone. Kept only on this device.
const KEY = 'bjers-stars-device-v1'

// Inside Treehouse the device comes from Treehouse each time and is kept only in memory.
let held = null

export function getDevice() {
  if (EMBED) return held
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}

export function setDevice(d) {
  if (EMBED) { held = d; return }
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* storage off */ }
}

export function clearDevice() {
  if (EMBED) { held = null; return }
  try { localStorage.removeItem(KEY) } catch { /* storage off */ }
}
