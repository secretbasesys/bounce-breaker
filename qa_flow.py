import os, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
errs = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/bb_v5_1796329563.html?f=' + str(int(time.time()))); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(250); pg.click('[data-act="go"]'); pg.wait_for_timeout(400)

    visited = []
    seen_modals = set()
    t0 = time.time()
    shotN = 0
    while time.time() - t0 < 240:
        scr = pg.evaluate("() => ({scr: BBUI.screen, battle: !!BB.battle, modal: !!document.querySelector('#modal .modal'), zone: BB.run && BB.run.zone, hp: BB.run && BB.run.hp})")
        if scr['scr'] == 'title':
            print('TITLE reached'); break
        if scr['modal']:
            txt = pg.inner_text('#modal')[:40].replace('\n', ' ')
            key = txt[:12]
            if key not in seen_modals:
                seen_modals.add(key)
                pg.screenshot(path=f"{SHOTS}/flow_modal_{len(seen_modals)}.png")
            r = pg.evaluate("""() => {
              const m = document.querySelector('#modal');
              const pick = (sel) => { const e = m.querySelector(sel); if (e) { e.click(); return sel; } return null; };
              return pick('#rewardCards [data-card="0"]') || pick('#rewardCards [data-i]') || pick('[data-act="leave"]') || pick('[data-act="heal"]') ||
                     pick('[data-ev="0"]') || pick('[data-act="evgo"]') || pick('[data-close]') || null;
            }""")
            if not r:
                print('STUCK MODAL', pg.inner_text('#modal')[:200]); break
            pg.wait_for_timeout(380)
            continue
        if scr['battle']:
            st = pg.evaluate("() => ({phase: BB.battle.phase, n: BB.battle.enemies.filter(e=>e.alive).length, kind: BB.battle.kind})")
            if st['kind'] == 'boss' and 'boss' not in visited:
                visited.append('boss')
                pg.screenshot(path=f"{SHOTS}/flow_boss.png")
            if st['n'] > 0:
                # 승리 플로우 테스트를 위해 적 체력을 1로
                pg.evaluate("BB.battle.enemies.forEach(e=>{if(e.alive){e.hp=1;e.maxHp=Math.max(e.maxHp,20);}})")
                if st['phase'] == 'aim':
                    pg.evaluate("""() => { const B=BB.battle; const ps=B.pegs.filter(p=>p.alive&&p.y>60&&p.y<B.h*0.8);
                      let best=ps[0],bs=-1; for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<80)s++;if(s>bs){bs=s;best=p}}
                      B.aim={dx:0,dy:-1,power:0.8}; BB.aimAt(best.x,best.y); BB.fire(); }""")
                    shotN += 1
                for _ in range(30):
                    pg.wait_for_timeout(200)
                    s2 = pg.evaluate("() => ({b:!!BB.battle, ph: BB.battle?BB.battle.phase:null, modal:!!document.querySelector('#modal .modal')})")
                    if not s2['b'] or s2['modal'] or (s2['ph'] == 'aim' and not pg.evaluate('BBUI.busy')):
                        break
            continue
        if scr['scr'] == 'map':
            info = pg.evaluate("""() => { const n=document.querySelector('.node.avail'); if(!n) return null;
              const t=n.querySelector('.nname').innerText; n.click(); return t; }""")
            if not info:
                print('NO AVAIL NODES'); break
            visited.append(info)
            pg.wait_for_timeout(700)
            continue
        pg.wait_for_timeout(250)
    print('visited', visited)
    print('modals', seen_modals)
    print('errors', len(errs), errs[:8])
    pg.screenshot(path=f"{SHOTS}/flow_end.png")
    b.close()
