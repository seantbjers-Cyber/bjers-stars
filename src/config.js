// The web build (Vercel) talks to Supabase. The artifact build leaves these empty.
export const SUPA_URL = import.meta.env.VITE_SUPABASE_URL || ''
export const SUPA_KEY = import.meta.env.VITE_SUPABASE_KEY || ''
const WEB_BUILD = import.meta.env.MODE === 'web'
export const WEB = WEB_BUILD && !!(SUPA_URL && SUPA_KEY)
// A web build without its database settings would quietly save to one tablet only.
export const MISCONFIGURED = WEB_BUILD && !WEB
// The playground build: a practice copy whose data stays in this browser, where each frame
// is told which device to act as.
export const SANDBOX = import.meta.env.MODE === 'sandbox'
