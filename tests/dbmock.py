import json, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = '/home/claude/stars'
seed = json.load(open(f'{ROOT}/scripts/seed.json'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4175', '--directory', f'{ROOT}/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
MOCK = """
(() => {
  const store = JSON.parse(JSON.stringify(window.__SEED__ || {}));
  window.__store = store;
  const subs = new Set();
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => { const o = isObj(a) ? {...a} : {}; for (const [k, v] of Object.entries(b)) o[k] = isObj(v) && isObj(o[k]) ? merge(o[k], v) : v; return o };
  const snapOf = (col) => { const docs = []; for (const [p, d] of Object.entries(store)) { const i = p.lastIndexOf('/'); if (p.slice(0, i) === col) docs.push({ id: p.slice(i + 1), exists: true, data: () => Object.freeze(JSON.parse(JSON.stringify(d))) }) } return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] } };
  const emit = () => setTimeout(() => subs.forEach(s => s.next(snapOf(s.col))), 5);
  window.__writes = 0;
  const db = {
    collection: (col) => ({ path: col, onSnapshot: (next, err) => { const s = { col, next }; subs.add(s); setTimeout(() => next(snapOf(col)), 20); return () => subs.delete(s) }, doc: (id) => db.doc(col + '/' + id) }),
    doc: (path) => {
      if (path.split('/').length % 2) throw new TypeError('odd path ' + path);
      return {
        path, id: path.split('/').pop(),
        set: async (d) => { window.__writes++; store[path] = JSON.parse(JSON.stringify(d)); emit() },
        update: async (d) => { window.__writes++; if (!store[path]) throw { code: 'invalid_argument', message: 'missing' }; store[path] = merge(store[path], JSON.parse(JSON.stringify(d))); emit() },
        delete: async () => { window.__writes++; delete store[path]; emit() },
      }
    },
  };
  const user = { id: async () => 'u_test', can: async () => true, isOwner: async () => true, profiles: async (ids) => Object.fromEntries([].concat(ids).map(i => [i, { id: i, name: i === 'u_test' ? 'Sean' : '' }])) };
  setTimeout(() => { window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null } }, 50);
})();
"""
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}, timezone_id='America/New_York')
    ctx.add_init_script('window.__SEED__ = ' + json.dumps(seed) + ';' + MOCK)
    p = ctx.new_page()
    p.clock.set_fixed_time('2026-12-02T20:30:00-05:00')
    p.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    p.goto('http://localhost:4175/index.html#wall'); p.wait_for_selector('.pick-tile', timeout=8000)
    note = p.locator('.proto-note')
    print('note:', note.inner_text() if note.count() else '(none, shared database in use)')
    p.click('.pick-tile >> nth=1')
    row = p.locator('.krow', has_text='Water the plants'); row.locator('.k-done').click(); p.wait_for_timeout(300)
    print('kiosk claim ->', row.locator('.k-done').inner_text().strip())
    p.goto('http://localhost:4175/index.html#panel'); p.wait_for_timeout(400)
    p.locator('.need', has_text='Kellan finished Water the plants').locator('button:has-text("Approve")').click(); p.wait_for_timeout(300)
    doc = p.evaluate("() => window.__store['log/kellan.2026-12-02']")
    st = [e for e in doc['entries'].values() if e.get('refId') == 'x-plants']
    print('stored entry:', st[0]['status'], 'decidedBy', st[0]['decidedBy'])
    # first write of a new day doc: update fails, set succeeds
    p.goto('http://localhost:4175/index.html#panel-bonuses'); p.wait_for_timeout(300)
    p.click('.pick >> text=Jordan'); p.click('button:has-text("Give 2 stars")'); p.wait_for_timeout(300)
    feed = p.locator('.feed-row').first.inner_text()
    print('bonus feed:', feed.replace('\n', ' | '))
    p.goto('http://localhost:4175/index.html#panel-activity'); p.wait_for_timeout(400)
    print('activity names:', 'by Sean' in p.locator('.feed').inner_text())
    print('writes:', p.evaluate('window.__writes'))
    b.close()
srv.terminate()
print('\n'.join(errors) or 'no page errors')
