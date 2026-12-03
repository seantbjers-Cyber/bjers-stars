import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright

ROOT = '/home/claude/stars'
OUT = '/home/claude/shots/app'
seed = json.load(open(f'{ROOT}/scripts/seed.json'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4173', '--directory', f'{ROOT}/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
errors = []

def new_page(b, w, h, scale=1):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale, timezone_id='America/New_York', locale='en-US')
    p = ctx.new_page()
    p.clock.set_fixed_time('2026-12-02T20:30:00-05:00')
    p.on('console', lambda m: errors.append(f'console {m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    p.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    p.goto('http://localhost:4173/index.html')
    p.evaluate('s => localStorage.setItem("bjers-stars-local-v1", JSON.stringify(s))', seed)
    p.reload()
    p.wait_for_selector('.proto', timeout=8000)
    return p

def shot(p, name, full=False):
    p.wait_for_timeout(250)
    p.screenshot(path=f'{OUT}/{name}.png', full_page=full)

steps = sys.argv[1:] or ['all']
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    p = new_page(b, 1280, 800)
    shot(p, 'wall-picker')
    p.click('.pick-tile >> nth=0')
    shot(p, 'wall-jordan')
    shot(p, 'wall-jordan-full', full=True)
    # claim a chore on the kiosk
    btn = p.locator('.krow:not(.done):not(.pending) .k-done').first
    btn.click(); p.wait_for_timeout(400)
    shot(p, 'wall-after-claim')
    p.click('.k-big-btn'); p.wait_for_timeout(300)
    shot(p, 'wall-routine')
    p.keyboard.press('Escape')
    p.goto('http://localhost:4173/index.html#kids'); p.wait_for_timeout(500)
    shot(p, 'kids-jordan', full=True)
    p.click('.ha-tab >> nth=1'); p.wait_for_timeout(300)
    shot(p, 'kids-kellan', full=True)
    p.click('.ha-tab >> text=Family'); p.wait_for_timeout(300)
    shot(p, 'kids-family', full=True)
    p.goto('http://localhost:4173/index.html#parents'); p.wait_for_timeout(500)
    shot(p, 'parents', full=True)
    p.goto('http://localhost:4173/index.html#panel'); p.wait_for_timeout(500)
    shot(p, 'panel-today', full=True)
    p.goto('http://localhost:4173/index.html#panel-chores'); p.wait_for_timeout(400)
    shot(p, 'panel-chores')
    p.click('.tbl tbody tr >> nth=2'); p.wait_for_timeout(300)
    shot(p, 'panel-chore-editor')
    p.keyboard.press('Escape')
    p.goto('http://localhost:4173/index.html#panel-setup'); p.wait_for_timeout(400)
    shot(p, 'panel-setup', full=True)
    # phone
    ph = new_page(b, 390, 844, 2)
    shot(ph, 'phone-wall-picker')
    ph.click('.pick-tile >> nth=1'); ph.wait_for_timeout(300)
    shot(ph, 'phone-wall-kellan')
    ph.goto('http://localhost:4173/index.html#panel'); ph.wait_for_timeout(400)
    shot(ph, 'phone-panel-today')
    ph.goto('http://localhost:4173/index.html#parents'); ph.wait_for_timeout(400)
    shot(ph, 'phone-parents')
    b.close()
srv.terminate()
print('\n'.join(errors) or 'no console errors')
