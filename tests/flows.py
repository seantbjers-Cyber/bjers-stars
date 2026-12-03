import json, subprocess, sys, time
from playwright.sync_api import sync_playwright, expect

ROOT = '/home/claude/bjers-stars'
seed = json.load(open(f'{ROOT}/scripts/seed.json'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4174', '--directory', f'{ROOT}/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
errors = []
URL = 'http://localhost:4174/index.html'

def bal(p, kid):
    return p.evaluate("""k => { const d = JSON.parse(localStorage.getItem('bjers-stars-local-v1')); let b = 0;
      for (const [path, doc] of Object.entries(d)) { if (!path.startsWith('log/') || doc.childId !== k) continue;
        for (const e of Object.values(doc.entries)) { if (e.status === 'undone') continue;
          const c = e.kind === 'chore' ? e.status === 'approved' : e.kind === 'reward' ? ['pending','approved'].includes(e.status) : ['penalty','bonus','adjust','refund'].includes(e.kind);
          if (c) b += e.delta } } return b }""", kid)

def go(p, h):
    p.goto(f'{URL}#{h}'); p.wait_for_timeout(350)

ok = []
def check(name, cond):
    ok.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}, timezone_id='America/New_York')
    p = ctx.new_page()
    p.clock.set_fixed_time('2026-12-02T20:30:00-05:00')
    p.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    p.on('console', lambda m: errors.append(f'console {m.type}: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    p.goto(URL); p.evaluate('s => localStorage.setItem("bjers-stars-local-v1", JSON.stringify(s))', seed); p.reload(); p.wait_for_selector('.proto')

    j0, k0 = bal(p, 'jordan'), bal(p, 'kellan')
    check('seed balances 64/44', (j0, k0) == (64, 44))

    # 1. Kellan claims a chore that needs a check on the kitchen screen
    go(p, 'wall'); p.click('.pick-tile >> nth=1')
    row = p.locator('.krow', has_text='Water the plants')
    row.locator('.k-done').click(); p.wait_for_timeout(300)
    check('claim shows Waiting', 'Waiting' in row.inner_text())
    check('pending does not pay yet', bal(p, 'kellan') == k0)

    # withdraw and claim again
    row.locator('.k-done').click(); p.click('.modal button:has-text("Take it back")'); p.wait_for_timeout(300)
    check('withdraw returns it to Done button', row.locator('.k-done').inner_text().strip() == 'Done')
    row.locator('.k-done').click(); p.wait_for_timeout(300)

    # 2. approve in the admin panel
    go(p, 'panel')
    need = p.locator('.need', has_text='Kellan finished Water the plants')
    check('needs-you lists the claim', need.count() == 1)
    need.locator('button:has-text("Approve")').click(); p.wait_for_timeout(300)
    check('approval pays 3 stars', bal(p, 'kellan') == k0 + 3)

    # 3. send Jordan's table back with a reason
    need = p.locator('.need', has_text='Jordan finished Set the table')
    need.locator('button:has-text("Not yet")').click(); p.click('.modal .pick >> text=Let\'s do it together'); p.click('.modal button:has-text("Send back")'); p.wait_for_timeout(300)
    go(p, 'kids-jordan')
    check('kid sees the reason', 'Not yet: Let\'s do it together' in p.locator('.crow', has_text='Set the table').inner_text())

    # 4. reward request sets stars aside, decline returns them
    j1 = bal(p, 'jordan')
    rw = p.locator('.rw', has_text='Choose the family movie')
    rw.locator('button:has-text("Redeem")').click(); p.click('.modal button:has-text("Spend 15 stars")'); p.wait_for_timeout(300)
    check('request sets 15 aside', bal(p, 'jordan') == j1 - 15)
    check('reward shows waiting', 'Waiting for a grown-up' in rw.inner_text())
    go(p, 'parents'); p.click('.pd-tab >> text=Claims'); p.wait_for_timeout(200)
    p.locator('.ap-row', has_text='Choose the family movie').locator('.round.no').click()
    p.click('.modal button:has-text("Decline")'); p.wait_for_timeout(300)
    check('decline returns stars', bal(p, 'jordan') == j1)

    # 5. penalty with make it right
    k1 = bal(p, 'kellan')
    p.locator('.pen-row', has_text='Hurting someone').locator('button:has-text("Apply")').click()
    p.click('.modal .pick >> text=Kellan'); p.click('.modal button:has-text("Apply")'); p.wait_for_timeout(300)
    check('penalty takes 3', bal(p, 'kellan') == k1 - 3)
    go(p, 'wall'); p.click('.pick-tile >> nth=1')
    mir = p.locator('.krow.repair')
    check('make it right shows on kitchen screen', mir.count() == 1 and 'Do something kind' in mir.inner_text())
    mir.locator('button:has-text("I did it")').click(); p.wait_for_timeout(300)
    go(p, 'panel')
    p.locator('.need', has_text='made it right').locator('button:has-text("Approve")').click(); p.wait_for_timeout(300)
    check('repair approval refunds 3', bal(p, 'kellan') == k1)

    # 6. bonus, 7. undo
    p.click('.qa >> text=Give a bonus'); p.click('.modal .pick >> text=Jordan'); p.click('.modal .pick >> text=+5'); p.click('.modal .btn.primary'); p.wait_for_timeout(300)
    check('bonus pays 5', bal(p, 'jordan') == j1 + 5)
    go(p, 'panel-activity')
    p.locator('.feed-row', has_text='Bonus').first.locator('button:has-text("Undo")').click(); p.click('.modal button:has-text("Undo")'); p.wait_for_timeout(300)
    check('undo reverses bonus', bal(p, 'jordan') == j1)

    # 8. new chore through the editor
    go(p, 'panel-chores'); p.click('button:has-text("Add chore")')
    p.fill('.sheet input[placeholder="Make bed"]', 'Feed the fish'); p.fill('.sheet input[type=number]', '4')
    p.click('.sheet .pick >> text=Kellan'); p.click('.sheet button:has-text("Save")'); p.wait_for_timeout(300)
    check('chore in table', p.locator('.tbl tr', has_text='Feed the fish').count() == 1)
    go(p, 'kids-kellan')
    check('chore on Kellan\'s card', p.locator('.crow', has_text='Feed the fish').count() == 1)
    go(p, 'kids-jordan')
    check('not on Jordan\'s card', p.locator('.crow', has_text='Feed the fish').count() == 0)

    # 9. PIN
    go(p, 'panel-children'); p.click('.tbl tr >> text=Jordan')
    p.fill('.sheet input[type=password]', '1234'); p.click('.sheet button:has-text("Save")'); p.wait_for_timeout(300)
    go(p, 'wall'); p.click('.pick-tile >> nth=0')
    for d in '1111': p.click(f'.pin-pad >> text="{d}"')
    p.wait_for_timeout(350)
    check('wrong PIN refused', 'not it' in p.locator('.pin-msg').inner_text())
    for d in '1234': p.click(f'.pin-pad >> text="{d}"')
    p.wait_for_timeout(300)
    check('right PIN opens Jordan', p.locator('.k-band').count() == 1 and 'Jordan' in p.locator('.k-band').inner_text())

    # 10. routine step pays and advances
    j2 = bal(p, 'jordan')
    p.click('.k-big-btn'); p.wait_for_timeout(200)
    name = p.locator('.rt-name').inner_text()
    p.click('.rt-done'); p.wait_for_timeout(400)
    check(f'routine step "{name}" claimed', p.locator('.rt-name').count() == 0 or p.locator('.rt-name').inner_text() != name)

    # 11. setup toggle hides stars on the kitchen screen
    go(p, 'panel-setup')
    p.locator('.toggle-row', has_text='on the kitchen screen').first.locator('input').click(); p.wait_for_timeout(300)
    go(p, 'wall')
    check('kitchen screen hides totals', p.locator('.pick-tile .pts').count() == 0)
    b.close()
srv.terminate()
print('\n'.join(errors) or 'no page errors')
print(f"{sum(1 for _, v in ok if v)}/{len(ok)} passed")
