"""v1.2 콘텐츠 기능 검증 — 속성 시너지, 신규 구슬, 유물, 보스 변형, 끝없는 심연"""
import os, sys, time, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(ROOT, "shots")
URL = 'file:///workspace/downloads/bounce-breaker.html?dev=1&t=' + str(int(time.time()))
errs = []
res = {}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',
                          args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL); pg.wait_for_timeout(500)

    res['counts'] = pg.evaluate("() => ({balls: BB.BALLS.length, relics: BB.RELICS.length, events: BB.EVENTS.length, enemies: Object.keys(BB.ENEMIES).length})")

    # --- 보드 기믹: 움직이는 범퍼 / 가속 링 / 황금 별 인장
    pg.evaluate("BBDEV.start('bram',0)")
    pg.evaluate("BB.run.relics.push('r_seal')")
    pg.evaluate("BBDEV.battle('battle')"); pg.wait_for_timeout(400)
    res['gimmicks'] = pg.evaluate("""() => {
      const B=BB.battle;
      return {accels: B.accels.length, mv: B.bumpers.filter(x=>x.mv).length,
              crits: B.pegs.filter(p=>p.type==='crit').length,
              elems: {f: B.pegs.filter(p=>p.type==='elem_fire').length, i: B.pegs.filter(p=>p.type==='elem_ice').length, t: B.pegs.filter(p=>p.type==='elem_thunder').length}};
    }""")
    x0 = pg.evaluate("()=>{const m=BB.battle.bumpers.find(x=>x.mv); return m?m.x:null}")
    pg.wait_for_timeout(900)
    x1 = pg.evaluate("()=>{const m=BB.battle.bumpers.find(x=>x.mv); return m?m.x:null}")
    res['mover'] = {'x0': x0, 'x1': x1, 'moved': (x0 is not None and x1 is not None and abs(x0 - x1) > 1)}

    # --- 속성 시너지: 불 2 + 불 페그 1
    pg.evaluate("""() => {
      const B=BB.battle; const L=B.launcher;
      B.elem.fire = 2;
      const p = B.pegs.filter(q=>q.alive&&q.y>B.h*0.3&&q.y<B.h*0.75).sort((a,b)=>Math.abs(a.x-L.x)-Math.abs(b.x-L.x))[0];
      p.x = L.x; p.type='elem_fire';
      B.pegs.forEach(q=>{ if(q!==p&&q.alive&&Math.abs(q.x-L.x)<14&&q.y>p.y&&q.y<L.y) q.alive=false; });
      BB.aimAt(p.x,p.y);
    }""")
    bhp0 = pg.evaluate("()=>BB.battle.enemies.filter(e=>e.alive).reduce((s,e)=>s+e.hp,0)")
    pg.evaluate("BB.fire()")
    for _ in range(40):
        pg.wait_for_timeout(50)
        if pg.evaluate("!!(BB.battle&&BB.battle.elemPulse)"): break
    pg.screenshot(path=f"{SHOTS}/v12_elem.png")
    res['elem'] = pg.evaluate("() => ({pulse: !!BB.battle.elemPulse, bolt: BB.battle.enemyBolt, elemFire: BB.battle.elem.fire})")
    for _ in range(80):
        pg.wait_for_timeout(100)
        if pg.evaluate("BB.battle && BB.battle.phase==='aim' && !BBUI.busy"): break
    bhp1 = pg.evaluate("()=>BB.battle.enemies.filter(e=>e.alive).reduce((s,e)=>s+e.hp,0)")
    res['elem']['enemyHpDrop'] = round(bhp0 - bhp1)

    # --- 신규 구슬 4종 장착 후 각각 한 샷
    for bid in ("quake", "storm", "magnet", "prism"):
        pg.evaluate(f"""() => {{
          const run=BB.run;
          run.balls[0]={{id:'{bid}', lv:1}}; run.ballSel=0;
          const B=BB.battle;
          B.phase='aim'; B.ended=false; B.balls=[]; BB.nextShot();
          const ps=B.pegs.filter(p=>p.alive&&p.y>B.h*0.25&&p.y<B.h*0.7);
          let best=ps[0],bs=-1;
          for(const p of ps){{let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<60)s++;if(s>bs){{bs=s;best=p}}}}
          BB.aimAt(best.x,best.y);
        }}""")
        pg.wait_for_timeout(150)
        pg.evaluate("BB.fire()")
        for _ in range(90):
            pg.wait_for_timeout(100)
            if pg.evaluate("BB.battle && BB.battle.phase==='aim' && !BBUI.busy"): break
        res['ball_' + bid] = pg.evaluate("() => ({hits: BB.battle.hitCount||0, power: Math.round(BB.battle.power)})")
    pg.screenshot(path=f"{SHOTS}/v12_balls.png")

    # --- 유물 효과: 모루/성배/폭풍/모래/분광
    pg.evaluate("() => { ['r_anvil','r_grail','r_tempest','r_sand','r_spectrum'].forEach(id=>BB.addRelic(BB.run,id)); }")
    res['relicGuard'] = pg.evaluate("""() => {
      const fx = BB.fx(BB.run);
      return {obstacleBreak: fx.obstacleBreak, shieldGold: fx.shieldGold, comboBolt: fx.comboBolt, delayChance: fx.delayChance, specialMul: fx.specialMul};
    }""")

    # --- 보스 변형
    pg.close()

    # --- 끝없는 심연: 3구역 보스 클리어 → 심연 1층 돌파
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.on('pageerror', lambda e: errs.append('PAGE2:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS2:' + m.text) if m.type == 'error' else None)
    pg.goto(URL); pg.wait_for_timeout(400)
    pg.evaluate("() => { BBUI.meta.clears=1; BBDEV.start('lumi',1); BB.run.endless=true; BB.run.zone=2; BB.run.pending={row:5,col:0,type:'boss'}; BB.run.map.zones[2][5].nodes[0].type='boss'; }")
    pg.evaluate("BBDEV.battle('boss')"); pg.wait_for_timeout(600)
    res['variant'] = pg.evaluate("() => ({name: BB.battle.enemies[0].name, g2: BB.battle.enemies[0].gimmick2||null})")
    pg.screenshot(path=f"{SHOTS}/v12_boss_variant.png")
    # 보스 즉사시키고 승리→보상→다음 층
    pg.evaluate("() => { BB.battle.enemies.forEach(e=>{e.hp=1; e.maxHp=Math.max(20,e.maxHp)}); }")
    for i in range(6):
        pg.evaluate("""() => { const B=BB.battle; if(B.phase!=='aim') return;
          const ps=B.pegs.filter(p=>p.alive); let best=ps[0],bs=-1;
          for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<70)s++;if(s>bs){bs=s;best=p}}
          BB.aimAt(best.x,best.y); BB.fire(); }""")
        for _ in range(50):
            pg.wait_for_timeout(120)
            if pg.evaluate("!!document.querySelector('#rewardCards [data-i]')"): break
            if pg.evaluate("BB.battle && BB.battle.phase==='aim' && !BBUI.busy"): break
        if pg.evaluate("!!document.querySelector('#rewardCards [data-i]')"): break
    res['bossReward'] = pg.evaluate("!!document.querySelector('#rewardCards [data-i]')")
    if res['bossReward']:
        pg.eval_on_selector('#rewardCards [data-i]', 'n=>n.click()')
        pg.wait_for_timeout(800)
    res['endless'] = pg.evaluate("() => ({depth: BB.run.depth, zone: BB.run.zone, mul: BB.run.endlessMul, modal: (document.querySelector('#modal h3')||{}).textContent||null})")
    pg.screenshot(path=f"{SHOTS}/v12_endless.png")
    # 모달 닫고 심연 지도·타이틀 확인
    if pg.query_selector('#modal [data-close]'):
        pg.eval_on_selector('#modal [data-close]', 'n=>n.click()')
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{SHOTS}/v12_endless_map.png")
        res['endlessMap'] = pg.evaluate("() => (document.querySelector('.map-head h2')||{}).textContent||''")
    pg.evaluate("BBDEV.title()"); pg.wait_for_timeout(350)
    pg.screenshot(path=f"{SHOTS}/v12_title.png")
    res['titleEndless'] = pg.evaluate("() => !!document.querySelector('[data-act=\"endless\"]')")
    # 타이틀 → 끝없는 심연 → 영웅 선택 → 시작 UI 플로우
    pg2 = b.new_page(viewport={'width': 390, 'height': 844})
    pg2.on('pageerror', lambda e: errs.append('PAGE3:' + str(e)))
    pg2.on('console', lambda m: errs.append('CONS3:' + m.text) if m.type == 'error' else None)
    pg2.goto(URL); pg2.wait_for_timeout(400)
    pg2.evaluate("() => { BBUI.meta.clears = 1; BBDEV.title(); }")
    pg2.wait_for_timeout(250)
    res['endlessBtn'] = pg2.evaluate("!!document.querySelector('[data-act=\"endless\"]')")
    pg2.eval_on_selector('[data-act="endless"]', 'n=>n.click()')
    pg2.wait_for_timeout(300)
    res['endlessPick'] = pg2.evaluate("() => ({title: (document.querySelector('.hero-pick h2')||{}).textContent, cta: (document.querySelector('[data-act=\"go\"]')||{}).textContent})")
    pg2.eval_on_selector('[data-hero="kai"]', 'n=>n.click()')
    pg2.wait_for_timeout(150)
    pg2.eval_on_selector('[data-act="go"]', 'n=>n.click()')
    pg2.wait_for_timeout(400)
    res['endlessStart'] = pg2.evaluate("() => ({hero: BB.run.heroId, endless: !!BB.run.endless, depth: BB.run.depth, scr: BBUI.screen})")
    pg2.screenshot(path=f"{SHOTS}/v13_endless_pick.png")
    pg2.close()
    b.close()

print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERRORS:', len(errs))
for e in errs[:10]:
    print(' ', e)
