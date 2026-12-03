"""v1.1 시각 QA — 적 라벨, 치명타/폭탄 연출, 상점 배너, 데스크톱 패널"""
import os, sys, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(ROOT, "shots")
URL = 'file:///workspace/downloads/bounce-breaker.html?dev=1&t=' + str(int(time.time()))
errs = []

def shot(pg, name):
    pg.screenshot(path=os.path.join(SHOTS, name))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',
                          args=['--no-sandbox', '--mute-audio'])
    for w, h, tag in [(360, 640, '360'), (390, 844, '390'), (1280, 800, '1280')]:
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('pageerror', lambda e, t=tag: errs.append(t + ' PAGE:' + str(e)))
        pg.on('console', lambda m, t=tag: errs.append(t + ' CONS:' + m.text) if m.type == 'error' else None)
        pg.goto(URL); pg.wait_for_timeout(500)
        shot(pg, f'v11_{tag}_title.png')
        # 2적 전투
        pg.evaluate("BBDEV.start('lumi',0)"); pg.wait_for_timeout(350)
        shot(pg, f'v11_{tag}_map.png')
        pg.evaluate("BBDEV.battle('battle')"); pg.wait_for_timeout(700)
        pg.evaluate("BB.battle.enemies.forEach(e=>{e.timer=2})")
        shot(pg, f'v11_{tag}_battle.png')
        # 치명타 연출: 발사대 바로 위 페그를 황금 별로 만들어 정통으로 맞힌다
        pg.evaluate("""() => {
          const B=BB.battle;
          const L=B.launcher;
          const p = B.pegs.filter(q=>q.alive&&q.y>B.h*0.30&&q.y<B.h*0.72)
            .sort((a,b)=>Math.abs(a.x-L.x)-Math.abs(b.x-L.x))[0];
          p.x = L.x; p.type='crit';
          // 발사대에서 이 페그까지 가로막는 페그는 치운다 (테스트 고정)
          B.pegs.forEach(q=>{ if(q!==p && q.alive && Math.abs(q.x-L.x)<16 && q.y>p.y && q.y<L.y) q.alive=false; });
          BB.aimAt(p.x, p.y);
        }""")
        pg.wait_for_timeout(220)
        shot(pg, f'v11_{tag}_aim.png')
        pg.evaluate("BB.fire()")
        hit = False
        for _ in range(40):
            pg.wait_for_timeout(35)
            if pg.evaluate("!!(BB.battle&&BB.battle.critFx)"):
                hit = True; break
        pg.wait_for_timeout(90)
        shot(pg, f'v11_{tag}_crit.png')
        if not hit:
            errs.append(tag + ' CRIT not triggered')
        # 다음 샷 전까지 해소 대기
        for _ in range(80):
            pg.wait_for_timeout(100)
            if pg.evaluate("BB.battle && BB.battle.phase==='aim' && !BBUI.busy"):
                break
        # 폭탄 폭발
        pg.evaluate("""() => {
          const B=BB.battle;
          if (B.phase!=='aim') return;
          const L=B.launcher;
          const p = B.pegs.filter(q=>q.alive&&q.y>B.h*0.35&&q.y<B.h*0.75)
            .sort((a,b)=>Math.abs(a.x-L.x)-Math.abs(b.x-L.x))[0];
          p.type='bomb'; p.hp=1;
          BB.aimAt(p.x, p.y); BB.fire();
        }""")
        for _ in range(40):
            pg.wait_for_timeout(35)
            if pg.evaluate("!!(BB.battle&&BB.battle.fireFlashes&&BB.battle.fireFlashes.length)"):
                break
        pg.wait_for_timeout(80)
        shot(pg, f'v11_{tag}_bomb.png')
        pg.wait_for_timeout(500)
        # 상점
        pg.evaluate("BBDEV.shop()"); pg.wait_for_timeout(450)
        shot(pg, f'v11_{tag}_shop.png')
        pg.close()
    b.close()

print('ERRORS:', len(errs))
for e in errs[:8]:
    print(' ', e)
