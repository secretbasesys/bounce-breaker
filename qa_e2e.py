import os, sys, json, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/bb_e2e_1796328705.html"
ROOT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(ROOT, "shots")
errs = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load')
    pg.wait_for_timeout(500)
    print('title', pg.inner_text('.logo h1').replace('\n', ' '))
    pg.click('[data-act="new"]'); pg.wait_for_timeout(300)
    pg.click('[data-act="go"]'); pg.wait_for_timeout(500)
    print('map nodes avail', pg.eval_on_selector_all('.node.avail', 'n=>n.length'))
    pg.eval_on_selector('.node.avail', 'n=>n.click()')
    pg.wait_for_timeout(900)
    print('battle enemies', pg.evaluate("BB.battle.enemies.map(e=>({n:e.name,hp:e.hp,t:e.timer}))"))
    print('pegs', pg.evaluate("BB.battle.pegs.filter(p=>p.alive).length"), 'pattern', pg.evaluate("BB.battle.pattern"))

    def shoot(n=6):
        for i in range(n):
            info = pg.evaluate("""() => {
              const B = BB.battle, r = document.querySelector('#cvBoard').getBoundingClientRect();
              if (!B || B.phase !== 'aim') return null;
              const cand = B.pegs.filter(p => p.alive && p.y > B.h*0.12 && p.y < B.h*0.62 && Math.abs(p.x-B.w/2) < B.w*0.30);
              const t = cand.length ? cand[(cand.length/2)|0] : {x:B.w/2,y:B.h*0.3};
              return {lx:r.left+B.launcher.x, ly:r.top+B.launcher.y, tx:r.left+t.x, ty:r.top+t.y-26, phase:B.phase};
            }""")
            if not info:
                pg.wait_for_timeout(400); continue
            pg.mouse.move(info['lx'], info['ly']); pg.mouse.down()
            pg.mouse.move(info['tx'], info['ty'], steps=10)
            pg.wait_for_timeout(120)
            pg.mouse.up()
            # wait for shot to resolve
            for _ in range(30):
                pg.wait_for_timeout(200)
                ph = pg.evaluate("BB.battle ? BB.battle.phase : null")
                if ph == 'aim':
                    break
            pg.wait_for_timeout(250)

    before = pg.evaluate("BB.battle.enemies.map(e=>e.hp)")
    shoot(6)
    after = pg.evaluate("BB.battle.enemies.map(e=>e.hp)")
    print('enemy hp before', before, 'after', after, 'shots', pg.evaluate("BB.run.stats.shots"), 'hero', pg.evaluate("BB.run.hp"))
    print('power last', pg.evaluate("BB.battle.power"), 'combo max', pg.evaluate("BB.battle.maxCombo"))
    pg.screenshot(path=f"{SHOTS}/e2e_after6.png")

    # 상점/도감/일시정지 UI
    pg.evaluate("BBUI")
    pg.click('[data-act="pause"]') if pg.query_selector('[data-act="pause"]') else None
    pg.wait_for_timeout(300)
    print('pause modal', bool(pg.query_selector('.modal')))
    pg.screenshot(path=f"{SHOTS}/e2e_pause.png")
    pg.evaluate("document.querySelector('#modal [data-act=\"codex\"]')?.click()")
    pg.wait_for_timeout(300)
    print('codex tabs', pg.eval_on_selector_all('.codex-tabs .tab', 'n=>n.length'))
    pg.screenshot(path=f"{SHOTS}/e2e_codex.png")
    pg.evaluate("document.querySelector('#modal [data-close]')?.click()")
    pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('#modal [data-close]')?.click()")
    pg.wait_for_timeout(300)

    # 승리 플로우 확인: 적을 약하게 만든 뒤 한 방
    pg.evaluate("BB.battle.enemies.forEach(e=>{e.hp=1;e.maxHp=20;})")
    shoot(1)
    pg.wait_for_timeout(1200)
    print('win?', pg.evaluate("BB.run.gold"), 'modal', pg.inner_text('#modal')[:80] if pg.query_selector('#modal .modal') else 'none')
    pg.screenshot(path=f"{SHOTS}/e2e_win.png")

    # 보상 선택 → 지도
    if pg.query_selector('#rewardCards [data-i]'):
        pg.eval_on_selector('#rewardCards [data-i]', 'n=>n.click()')
        pg.wait_for_timeout(700)
        print('after reward screen', pg.evaluate("document.querySelector('.map-head h2')?.innerText || (document.querySelector('.title')?'title':'?')"))
        pg.screenshot(path=f"{SHOTS}/e2e_map2.png")

    print('errors', len(errs), errs[:6])
    b.close()
