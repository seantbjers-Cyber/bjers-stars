# Stars inside the Treehouse command center: the frame takes its key from Treehouse only.
# Build first with the stand-in's address:
#   VITE_TREEHOUSE_ORIGIN=http://127.0.0.1:5181 npm run build:web && python3 tests/embed.py
import json, os, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SUPA = 'https://npmcpbepoylgvyeuhsos.supabase.co'
STARS = 'http://127.0.0.1:5182'
GOOD = 'a' * 64          # the key Treehouse hands over
OTHER = 'b' * 64         # a key some other site tries to hand over
seed = json.load(open(f'{ROOT}/scripts/seed.json'))
docs = [{'path': p, 'data': v, 'deleted': False, 'rev': i + 1} for i, (p, v) in enumerate(x for x in seed.items() if not x[0].startswith('log/'))]

devices = {
    GOOD: {'id': 'd-th', 'label': "Kimberly's Macbook", 'role': 'parent', 'treehouse': True, 'revoked': False},
    OTHER: {'id': 'd-x', 'label': 'Stranger', 'role': 'parent', 'treehouse': False, 'revoked': False},
    'c' * 48: {'id': 'd-ph', 'label': "Sean's iPhone", 'role': 'parent', 'treehouse': False, 'revoked': False},
}
calls = []

def handle(route):
    req = route.request
    cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type, accept', 'Access-Control-Allow-Methods': 'POST, OPTIONS'}
    if req.method == 'OPTIONS':
        return route.fulfill(status=204, headers=cors)
    name = req.url.rsplit('/', 1)[-1]
    body = json.loads(req.post_data or '{}')
    calls.append((name, body.get('p_key')))
    d = devices.get(body.get('p_key'))
    if not d or d['revoked']:
        return route.fulfill(status=403, headers={**cors, 'Content-Type': 'application/json'}, body=json.dumps({'message': 'bad_key', 'code': '28000'}))
    if name == 'bs_pull':
        out = {'rows': docs if not body.get('p_since') else [], 'family': 'The Bjers Family', 'role': d['role'], 'label': d['label']}
    elif name == 'bs_devices_list':
        out = [{'id': v['id'], 'label': v['label'], 'role': v['role'], 'created_at': '2026-12-11T13:00:00Z', 'last_seen_at': '2026-12-11T19:00:00Z',
                'me': k == body['p_key'], 'treehouse': v['treehouse']} for k, v in devices.items() if not v['revoked'] and v['id'] != 'd-x']
    else:
        out = True
    route.fulfill(status=200, headers={**cors, 'Content-Type': 'application/json'}, body=json.dumps(out))

def host(port, html):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.end_headers(); self.wfile.write(html.encode())
        def log_message(self, *a): pass
    s = socketserver.TCPServer(('127.0.0.1', port), H); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
stars = socketserver.TCPServer(('127.0.0.1', 5182), functools.partial(Quiet, directory=f'{ROOT}/dist'))
threading.Thread(target=stars.serve_forever, daemon=True).start()

FRAME = f'<iframe id="f" src="{STARS}/?embed=treehouse" style="width:390px;height:760px;border:0"></iframe>'
treehouse = host(5181, f'''<!doctype html><body style="margin:0">{FRAME}<script>
window.revoked = 0
addEventListener('message', (e) => {{
  if (e.origin !== '{STARS}') return
  if (e.data.type === 'stars:ready') document.getElementById('f').contentWindow.postMessage({{type: 'stars:key', key: '{GOOD}', family: 'The Bjers Family', label: "Kimberly's Macbook"}}, '{STARS}')
  if (e.data.type === 'stars:revoked') window.revoked++
}})</script>''')
stranger = host(5183, f'''<!doctype html><body style="margin:0">{FRAME}<script>
const f = document.getElementById('f')
const push = () => f.contentWindow.postMessage({{type: 'stars:key', key: '{OTHER}'}}, '*')
f.onload = () => {{ push(); setInterval(push, 500) }}
addEventListener('message', push)</script>''')

results, errors = [], []
def check(name, ok):
    results.append((name, bool(ok))); print(('PASS ' if ok else 'FAIL ') + name)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 760})
    ctx.route(f'{SUPA}/rest/v1/rpc/*', handle)
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto('http://127.0.0.1:5181/')
    fr = p.frame_locator('#f')
    fr.locator('nav.proto-tabs button:has-text("Parents")').wait_for(timeout=10000)
    # textContent, because narrow screens show some tabs as icons only
    tabs = fr.locator('nav.proto-tabs button').evaluate_all('els => els.map((e) => e.textContent)')
    check('only the parents\' screens are offered', [t.strip() for t in tabs] == ['Parents', 'Admin panel'])
    check('pulls with the key Treehouse handed over', ('bs_pull', GOOD) in calls)
    frame = next(f for f in p.frames if f.url.startswith(STARS))
    check('keeps nothing in the frame\'s storage', frame.evaluate("localStorage.getItem('bjers-stars-device-v1')") is None)
    p.screenshot(path='/tmp/stars-embed-parents.png')
    frame.evaluate("location.hash = 'panel-setup'")
    fr.locator('text=Signed in through the Treehouse command center').wait_for(timeout=5000)
    check('Setup says this device comes through Treehouse', True)
    rows = fr.locator('.dev-row')
    rows.first.wait_for(timeout=5000)
    texts = rows.all_inner_texts()
    th = [t for t in texts if 'Kimberly' in t]
    ph = [t for t in texts if 'iPhone' in t]
    check('a Treehouse device is labeled and cannot be removed here', th and 'through Treehouse' in th[0] and 'Remove' not in th[0])
    check('a Stars-only device can still be removed', ph and 'Remove' in ph[0])
    p.screenshot(path='/tmp/stars-embed-setup.png')
    devices[GOOD]['revoked'] = True
    p.wait_for_function('window.revoked > 0', timeout=15000)
    check('tells Treehouse when its key stops working', True)
    check('says so in the frame', fr.locator('text=Stars stopped accepting this device').count() > 0)

    q = ctx.new_page()
    q.on('pageerror', lambda e: errors.append(str(e)))
    q.goto('http://127.0.0.1:5183/')
    q.wait_for_timeout(4000)
    check('another site cannot hand Stars a key', q.frame_locator('#f').locator('text=Opening Stars').count() == 1)
    check('and nothing is read with its key', not any(k == OTHER for _, k in calls))
    b.close()

stars.shutdown(); treehouse.shutdown(); stranger.shutdown()
print('page errors:', errors or 'none')
passed = sum(ok for _, ok in results)
print(f'{passed}/{len(results)} passed')
sys.exit(0 if passed == len(results) and not errors else 1)
