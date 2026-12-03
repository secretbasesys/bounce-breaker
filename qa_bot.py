import os, sys, time, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/bounce-breaker.html"
HERO = sys.argv[1] if len(sys.argv) > 1 else "lumi"
errs = []

FIRE = """() => {
  const B = BB.battle;
  if (!B || B.phase !== 'aim' || BBUI.busy) return null;
  const pegs = B.pegs.filter(p => p.alive && p.y > B.h * 0.18 && p.y < B.h * 0.55);
  if (!pegs.length) return null;
  // 주변에 페그가 많은 지점을 고른다
  let best = null, bs = -1;
  for (const p of pegs) {
    let s = 0;
    for (const q of pegs) if (Math.hypot(p.x - q.x, p.y - q.y) < 60) s++;
    s += (p.y < B.h * 0.5 ? 2 : 0);
    if (s > bs) { bs = s; best = p; }
  }
  BB.aimAt(best.x + (Math.random() * 10 - 5), best.y - 18);
  BB.fire();
  return {x: Math.round(best.x), y: Math.round(best.y), pegs: pegs.length};
}"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(250)
    pg.evaluate(f"document.querySelector('[data-hero=\"{HERO}\"]').click()"); pg.wait_for_timeout(200)
    pg.click('[data-act="go"]'); pg.wait_for_timeout(500)
    pg.evaluate('BBUI.speed=3')

    t0 = time.time()
    shots_total = 0
    battles = 0
    log = []
    while time.time() - t0 < 260:
        st = pg.evaluate("""() => ({scr: BBUI.screen, modal: !!document.querySelector('#modal .modal'), battle: !!BB.battle, hp: BB.run?BB.run.hp:null, zone: BB.run?BB.run.zone:null, gold: BB.run?BB.run.gold:null})""")
        if st['scr'] == 'title':
            print('END title')
            break
        if st['modal']:
            # 우선순위대로 모달 처리
            handled = pg.evaluate("""() => {
              const m = document.querySelector('#modal');
              if (!m) return null;
              if (m.querySelector('#rewardCards [data-i]')) { m.querySelector('#rewardCards [data-i]').click(); return 'reward'; }
              if (m.querySelector('[data-act="leave"]')) { m.querySelector('[data-act="leave"]').click(); return 'shop-leave'; }
              if (m.querySelector('[data-act="heal"]')) { m.querySelector('[data-act="heal"]').click(); return 'camp-heal'; }
              if (m.querySelector('[data-ev="0"]')) { m.querySelector('[data-ev="0"]').click(); return 'event'; }
              if (m.querySelector('[data-act="evgo"]')) { m.querySelector('[data-act="evgo"]').click(); return 'event-go'; }
              if (m.querySelector('[data-close]')) { m.querySelector('[data-close]').click(); return 'close'; }
              return 'unknown:' + m.innerText.slice(0, 60);
            }""")
            if handled and handled.startswith('unknown'):
                print('UNHANDLED MODAL', handled)
                print(pg.inner_text('#modal')[:300])
                break
            pg.wait_for_timeout(350)
            continue
        if st['scr'] == 'battle':
            bstat = pg.evaluate("() => ({kind: BB.battle.kind, e: BB.battle.enemies.map(e=>[e.name,Math.round(e.hp),e.maxHp,e.atk,e.every]), sh: BB.run.stats.shots})")
            if not getattr(pg, '_blog', None) or pg._blog != bstat['e']:
                log.append(bstat); pg._blog = bstat['e']
            res = pg.evaluate(FIRE)
            if res:
                shots_total += 1
            # 기다리기: aim 복귀 또는 전투 종료
            for _ in range(40):
                pg.wait_for_timeout(180)
                s2 = pg.evaluate("() => ({b: !!BB.battle, aim: BB.battle ? BB.battle.phase : null, busy: BBUI.busy})")
                if not s2['b'] or (s2['aim'] == 'aim' and not s2['busy']):
                    break
            continue
        if st['scr'] == 'map':
            n = pg.query_selector('.node.avail')
            if not n:
                print('NO NODES'); break
            n.evaluate('n=>n.click()')
            pg.wait_for_timeout(600)
            continue
        pg.wait_for_timeout(300)

    end = pg.evaluate("""() => ({scr: BBUI.screen, zone: BB.run?BB.run.zone:null, hp: BB.run?BB.run.hp:null, gold: BB.run?BB.run.gold:null, shots: BB.run?BB.run.stats.shots:null, kills: BB.run?BB.run.stats.kills:null, modal: document.querySelector('#modal')?document.querySelector('#modal').innerText.slice(0,120):null})""")
    print('END', end)
    print('shots fired by bot', shots_total, 'errors', len(errs), errs[:6])
    print('battle log', json.dumps(log, ensure_ascii=False)[:1200])
    pg.screenshot(path=os.path.join(os.path.dirname(__file__), 'shots', f'bot_{HERO}.png'))
    b.close()
