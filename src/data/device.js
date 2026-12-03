// What this device is paired as: its key, and whether it is the kitchen screen,
// a child's tablet or a grown-up's phone. Kept only on this device.
const KEY = 'bjers-stars-device-v1'

export function getDevice() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}

export function setDevice(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* storage off */ }
}

export function clearDevice() {
  try { localStorage.removeItem(KEY) } catch { /* storage off */ }
}
