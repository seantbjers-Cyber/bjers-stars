import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT='/home/claude/stars'; OUT='/home/claude/shots/app'
seed=json.load(open(f'{ROOT}/scripts/seed.json'))
srv=subprocess.Popen([sys.executable,'-m','http.server','4177','--directory',f'{ROOT}/dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
errs=[]
def page(b,w,h,scale=1,theme=None):
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=scale,timezone_id='America/New_York')
    p=ctx.new_page(); p.clock.set_fixed_time('2026-12-02T20:30:00-05:00')
    p.on('pageerror',lambda e: errs.append(str(e)))
    p.goto('http://localhost:4177/index.html'); p.evaluate('s=>localStorage.setItem("bjers-stars-local-v1",JSON.stringify(s))',seed); p.reload(); p.wait_for_selector('.proto')
    if theme: p.evaluate(f'document.documentElement.dataset.theme="{theme}"')
    return p
def go(p,h): p.goto(f'http://localhost:4177/index.html#{h}'); p.wait_for_timeout(400)
def theme(p,t): p.evaluate(f'document.documentElement.dataset.theme="{t}"') if t else None
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    p=page(b,1280,800)
    p.click('.pick-tile >> nth=0'); p.wait_for_timeout(200); p.screenshot(path=f'{OUT}/v-wall-jordan.png')
    go(p,'kids-kellan'); p.screenshot(path=f'{OUT}/v-kids-kellan.png')
    go(p,'kids-family'); p.screenshot(path=f'{OUT}/v-kids-family.png')
    go(p,'parents'); p.click('.pd-tab >> text=Points'); p.wait_for_timeout(200); p.screenshot(path=f'{OUT}/v-parents-points.png')
    d=page(b,1280,800,theme='dark')
    go(d,'kids-jordan'); theme(d,'dark'); d.wait_for_timeout(200); d.screenshot(path=f'{OUT}/d-kids-jordan.png')
    go(d,'panel'); theme(d,'dark'); d.wait_for_timeout(200); d.screenshot(path=f'{OUT}/d-panel.png')
    t=page(b,800,1280)
    go(t,'wall'); t.click('.pick-tile >> nth=1'); t.wait_for_timeout(200); t.screenshot(path=f'{OUT}/t-wall-kellan-portrait.png')
    ph=page(b,390,844,2)
    go(ph,'kids-jordan'); ph.screenshot(path=f'{OUT}/ph-kids-jordan.png')
    go(ph,'panel-chores'); ph.screenshot(path=f'{OUT}/ph-panel-chores.png')
    b.close()
srv.terminate(); print(errs or 'no errors')
