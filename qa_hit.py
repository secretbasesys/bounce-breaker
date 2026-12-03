import os,time
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/downloads/bounce-breaker.html?h='+str(int(time.time()))); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(200); pg.click('[data-act="go"]'); pg.wait_for_timeout(300)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(600)
    # aim and fire via engine for determinism
    pg.evaluate("""()=>{const B=BB.battle;const ps=B.pegs.filter(p=>p.alive&&p.y>60&&p.y<B.h*0.8);let best=ps[0],bs=-1;for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<75)s++;if(s>bs){bs=s;best=p}}BB.aimAt(best.x,best.y-18);BB.fire();}""")
    got=0
    for i in range(160):
        pg.wait_for_timeout(50)
        st=pg.evaluate("()=>({pr:!!BBUI.proj,t:BBUI.proj?BBUI.proj.t:0,ph:BB.battle&&BB.battle.phase,sp:BB.battle&&BB.battle.power})")
        if st['pr'] and got==0:
            pg.screenshot(path='shots/hitA.png'); got=1
        elif st['pr'] and st['t']>0.7 and got==1:
            pg.screenshot(path='shots/hitB.png'); got=2
        elif got==2 and not st['pr']:
            pg.wait_for_timeout(60); pg.screenshot(path='shots/hitC.png'); break
    print('got',got, pg.evaluate("()=>({hp:BB.battle.enemies.map(e=>Math.round(e.hp)), power:Math.round(BB.battle.power)})"))
    b.close()
