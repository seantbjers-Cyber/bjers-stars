import { SUPA_KEY, SUPA_URL } from '../config.js'

export async function rpc(name, body) {
  let r
  try {
    r = await fetch(`${SUPA_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPA_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body || {}),
    })
  } catch (e) {
    const err = new Error('offline')
    err.code = 'unavailable'
    throw err
  }
  const text = await r.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!r.ok) {
    const msg = (data && data.message) || String(text || r.status)
    const err = new Error(msg)
    err.status = r.status
    err.code = /bad_key/.test(msg) ? 'revoked' : /bad_code/.test(msg) ? 'bad_code' : r.status >= 500 ? 'unavailable' : 'invalid_argument'
    throw err
  }
  return data
}
