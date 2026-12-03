import os,time
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/downloads/bounce-breaker.html?vis='+str(int(time.time()))); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(200); pg.click('[data-act="go"]'); pg.wait_for_timeout(300)
    # 3인 전투가 나올 때까지
    for attempt in range(8):
        pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(500)
        n=pg.evaluate("BB.battle.enemies.length")
        if n==3:
            pg.wait_for_timeout(300); pg.screenshot(path='shots/vis_3enemies.png')
            break
        pg.evaluate("BB.battle.enemies.forEach(e=>{e.hp=1})")
        pg.evaluate("""()=>{const B=BB.battle;const ps=B.pegs.filter(p=>p.alive&&p.y>B.h*0.2&&p.y<B.h*0.6);BB.aimAt(ps[3].x,ps[3].y-30);BB.fire();}""")
        for _ in range(40):
            pg.wait_for_timeout(150)
            if pg.evaluate("!!document.querySelector('#rewardCards [data-i]')"): break
        pg.evaluate("()=>{const r=document.querySelector('#rewardCards [data-i]'); if(r)r.click()}"); pg.wait_for_timeout(500)
        if pg.evaluate("BBUI.screen")=='map': continue
    pg.screenshot(path='shots/vis_3enemies_after.png')
    # 크리티컬 페그 샷
    if pg.evaluate("!!BB.battle"):
        pg.evaluate("""()=>{const B=BB.battle; const p=B.pegs.filter(q=>q.alive&&q.y>B.h*0.2&&q.y<B.h*0.55)[2]; if(p)p.type='crit'; window.__crit=p; BB.aimAt(p.x,p.y-30); BB.fire();}""")
        for _ in range(40):
            pg.wait_for_timeout(120)
            if pg.evaluate("BB.battle.phase")=='resolve': break
        pg.wait_for_timeout(100); pg.screenshot(path='shots/vis_crit.png')
        pg.wait_for_timeout(500); pg.screenshot(path='shots/vis_crit2.png')
    print('done', pg.evaluate("()=>({hp:BB.run.hp, n:BB.battle?BB.battle.enemies.length:0, power:BB.battle?Math.round(BB.battle.power):0})"))
    b.close()
