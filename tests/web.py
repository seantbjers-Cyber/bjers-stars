# End-to-end test of the web build against a fake of the bs_ database functions.
import json, subprocess, sys, time, secrets
from playwright.sync_api import sync_playwright

ROOT = '/home/claude/bjers-stars'
seed = json.load(open(f'{ROOT}/scripts/seed.json'))
SUPA = 'https://npmcpbepoylgvyeuhsos.supabase.co'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4180', '--directory', f'{ROOT}/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)

class Fake:
    def __init__(self):
        self.rev = 0
        self.docs = {}
        for p, v in seed.items():
            if not p.startswith('log/'):
                self.put(p, v)
        self.codes = {'TESTCODE': 5}
        self.devices = {}
        self.calls = []
    def put(self, path, data, deleted=False):
        self.rev += 1
        self.docs[path] = {'data': data, 'deleted': deleted, 'rev': self.rev}
    def merge(self, a, b):
        if not isinstance(a, dict) or not isinstance(b, dict): return b
        out = dict(a)
        for k, v in b.items():
            out[k] = self.merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
        return out
    def dev(self, key):
        d = self.devices.get(key)
        return d if d and not d['revoked'] else None
    def handle(self, name, body):
        self.calls.append(name)
        if name == 'bs_pair_redeem':
            c = ''.join(ch for ch in (body.get('p_code') or '').upper() if ch.isalnum())
            if self.codes.get(c, 0) <= 0: return 400, {'message': 'bad_code', 'code': '28000'}
            self.codes[c] -= 1
            key = secrets.token_hex(24)
            self.devices[key] = {'id': secrets.token_hex(4), 'label': body.get('p_label'), 'role': body.get('p_role'), 'revoked': False}
            return 200, {'key': key, 'family': 'The Bjers Family'}
        d = self.dev(body.get('p_key'))
        if not d: return 403, {'message': 'bad_key', 'code': '28000'}
        if name == 'bs_pull':
            since = body.get('p_since') or 0
            rows = [{'path': p, 'data': v['data'], 'deleted': v['deleted'], 'rev': v['rev']} for p, v in self.docs.items() if v['rev'] > since]
            rows.sort(key=lambda r: r['rev'])
            return 200, {'rows': rows, 'family': 'The Bjers Family', 'role': d['role'], 'label': d['label']}
        if name == 'bs_set':
            self.put(body['p_path'], body['p_data']); return 200, self.rev
        if name == 'bs_merge':
            cur = self.docs.get(body['p_path'])
            base = cur['data'] if cur and not cur['deleted'] else {}
            self.put(body['p_path'], self.merge(base, body['p_patch'])); return 200, self.rev
        if name == 'bs_delete':
            self.put(body['p_path'], None, True); return 200, self.rev
        if name == 'bs_pair_create':
            self.codes['NEWCODE2'] = 5; return 200, {'code': 'NEWCODE2', 'expires_at': '2026-12-03T20:00:00Z'}
        if name == 'bs_devices_list':
            return 200, [{'id': v['id'], 'label': v['label'], 'role': v['role'], 'created_at': '2026-12-03T13:00:00Z', 'last_seen_at': '2026-12-03T13:00:00Z', 'me': k == body['p_key']} for k, v in self.devices.items() if not v['revoked']]
        if name == 'bs_device_revoke':
            for v in self.devices.values():
                if v['id'] == body['p_device']: v['revoked'] = True
            return 200, True
        if name == 'bs_device_update':
            if body.get('p_label'): d['label'] = body['p_label']
            if body.get('p_role') in ('parent', 'kitchen', 'child'): d['role'] = body['p_role']
            return 200, True
        return 404, {'message': 'unknown'}

fake = Fake()
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type, accept', 'Access-Control-Allow-Methods': 'POST, OPTIONS'}

def route(r):
    req = r.request
    if req.method == 'OPTIONS':
        return r.fulfill(status=204, headers=CORS)
    name = req.url.rsplit('/', 1)[-1]
    status, payload = fake.handle(name, json.loads(req.post_data or '{}'))
    r.fulfill(status=status, headers={**CORS, 'Content-Type': 'application/json'}, body=json.dumps(payload))

ok = []
def check(n, c):
    ok.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
errors = []

def device(b, w=1280, h=800):
    ctx = b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/New_York')
    ctx.route(f'{SUPA}/rest/v1/rpc/*', route)
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    p.goto('http://localhost:4180/')
    return p

def pair(p, code='TESTCODE'):
    p.wait_for_selector('.pair-code')
    p.fill('.pair-code', code)
    p.click('button:has-text("Pair this device")')
    p.wait_for_selector('text=What is this device?', timeout=8000)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # Kitchen screen
    k = device(b)
    k.wait_for_selector('.pair-code')
    k.fill('.pair-code', 'WRONG123'); k.click('button:has-text("Pair this device")'); k.wait_for_timeout(500)
    check('bad code refused', 'did not work' in k.locator('.pin-msg').inner_text())
    pair(k)
    k.click('.role:has-text("Kitchen screen")'); k.wait_for_selector('.pick-tile', timeout=8000)
    check('kitchen opens the picker with no admin bar', k.locator('.proto').count() == 0 and k.locator('.pick-tile').count() == 2)
    k.click('.pick-tile >> nth=1'); k.wait_for_timeout(300)
    k.locator('.krow', has_text='Get dressed').locator('.k-done').click(); k.wait_for_timeout(1200)
    doc = next((v['data'] for p_, v in fake.docs.items() if p_.startswith('log/kellan.')), None)
    check('kitchen claim reached the database', bool(doc) and doc.get('childId') == 'kellan' and any(e.get('refId') == 'm-dressed' and e['status'] == 'approved' for e in doc['entries'].values()))
    check('kitchen shows Done', 'Done!' in k.locator('.krow', has_text='Get dressed').inner_text())
    # No PIN yet: the grown-ups box offers to set one and goes straight to it
    k.click('.k-bar button[aria-label="Grown-ups"]'); k.wait_for_timeout(300)
    check('no-PIN box offers Set a PIN', k.locator('.modal button:has-text("Set a PIN")').count() == 1)
    k.screenshot(path='/home/claude/shots/app/web-gate-nopin.png')
    k.click('.modal button:has-text("Set a PIN")'); k.wait_for_timeout(600)
    check('Set a PIN opens Setup with the PIN section first', k.locator('.pbody h1:has-text("Setup")').count() == 1 and k.locator('.pbody .setup-sec h3').first.inner_text() == 'Parent PIN')
    k.set_viewport_size({'width': 1333, 'height': 582}); k.wait_for_timeout(300)
    box = k.locator('.side-foot .side-item').bounding_box()
    check('Setup stays in view on a short tablet screen', box is not None and box['y'] + box['height'] <= 582)
    k.screenshot(path='/home/claude/shots/app/web-setup-short.png')
    k.set_viewport_size({'width': 1280, 'height': 800})
    k.click('button[aria-label="Lock the grown-up screens"]'); k.wait_for_timeout(400)
    # Jordan's tablet
    j = device(b, 1200, 760)
    pair(j)
    j.click(".role:has-text(\"Jordan's tablet\")"); j.wait_for_selector('.crow', timeout=8000)
    check("Jordan's tablet shows only Jordan", j.locator('.cc-hd').count() == 1 and 'Jordan' in j.locator('.cc-hd').inner_text())
    check("Jordan's tablet has no bar across the top", j.locator('.ha-tabs').count() == 0 and j.locator('.proto').count() == 0)
    j.click('.cc-hd button[aria-label="Grown-ups"]'); j.wait_for_timeout(300)
    check("Jordan's tablet keeps a way in for grown-ups", j.locator('.modal').count() == 1)
    j.click('.modal button:has-text("Cancel")'); j.wait_for_timeout(200)
    j.screenshot(path='/home/claude/shots/app/web-jordan-tablet.png')
    j.locator('.crow', has_text='Set the table').locator('.box').click(); j.wait_for_timeout(1200)
    check('tablet claim is waiting', 'Waiting for a grown-up' in j.locator('.crow', has_text='Set the table').inner_text())
    # Kimi's phone
    m = device(b, 390, 844)
    pair(m)
    m.click(".role:has-text(\"A grown-up\")"); m.fill('.role-name input', "Kimi's phone"); m.click('.role-name button'); m.wait_for_timeout(800)
    m.wait_for_selector('.need, .ap-row', timeout=10000)
    row = m.locator('.ap-row', has_text='Set the table')
    check('phone sees the claim', row.count() == 1)
    row.locator('.round.yes').click(); m.wait_for_timeout(600)
    j.wait_for_timeout(5000)
    check('tablet sees the approval within a few seconds', 'Waiting' not in j.locator('.crow', has_text='Set the table').inner_text())
    names = [v['label'] for v in fake.devices.values()]
    check('device names recorded', "Kimi's phone" in names and 'Kitchen screen' in names and "Jordan's tablet" in names)
    # Parent PIN set from the phone, then used on the kitchen screen
    m.goto('http://localhost:4180/#panel-setup'); m.wait_for_selector('text=Parent PIN', timeout=8000)
    m.fill('input[aria-label="New parent PIN"]', '1234'); m.click('button:has-text("Set PIN")'); m.wait_for_timeout(800)
    m.click('button[aria-label="Menu"]'); m.wait_for_timeout(400)
    box = m.locator('.side-foot .side-item').bounding_box()
    check('Setup stays in view in the phone menu', box is not None and box['x'] >= 0 and box['y'] + box['height'] <= 844)
    m.click('.side-foot .side-item'); m.wait_for_timeout(300)
    k.wait_for_timeout(4500)
    if k.locator('.switch-btn').count(): k.click('.switch-btn'); k.wait_for_timeout(200)
    k.click('.k-bar button[aria-label="Grown-ups"]'); k.wait_for_timeout(300)
    for dgt in '1111': k.click(f'.gate .pin-pad >> text="{dgt}"')
    k.wait_for_timeout(400)
    check('wrong parent PIN refused', 'not it' in k.locator('.gate .pin-msg').inner_text())
    for dgt in '1234': k.click(f'.gate .pin-pad >> text="{dgt}"')
    k.wait_for_timeout(500)
    check('right parent PIN unlocks grown-up screens', k.locator('.proto').count() == 1)
    k.click('button[aria-label="Lock the grown-up screens"]'); k.wait_for_timeout(300)
    check('lock returns to the kitchen screen', k.locator('.proto').count() == 0 and k.locator('.pick-tile').count() == 2)
    # Remove Jordan's tablet from the phone; the tablet drops back to pairing
    m.goto('http://localhost:4180/#panel-setup'); m.wait_for_timeout(1500)
    m.locator('.dev-row', has_text="Jordan's tablet").locator('button:has-text("Remove")').click()
    m.click('.modal button:has-text("Remove")'); m.wait_for_timeout(600)
    j.wait_for_timeout(5000)
    check('removed tablet returns to pairing', j.locator('.pair-code').count() == 1)
    m.click('button:has-text("Pair another device")'); m.wait_for_timeout(600)
    check('new pairing code shown', 'NEWCODE2' in m.locator('.code-big').inner_text())
    m.screenshot(path='/home/claude/shots/app/web-phone-setup.png', full_page=True)
    k.screenshot(path='/home/claude/shots/app/web-kitchen.png')
    b.close()
srv.terminate()
print('\n'.join(errors) or 'no page errors')
print(f'{sum(ok)}/{len(ok)} passed; calls: ' + ', '.join(f'{n}={fake.calls.count(n)}' for n in sorted(set(fake.calls))))
