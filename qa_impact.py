import os,time
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/downloads/bounce-breaker.html?i='+str(int(time.time()))); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(200); pg.click('[data-act="go"]'); pg.wait_for_timeout(300)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(700)
    info=pg.evaluate("""()=>{const B=BB.battle,r=document.querySelector('#cvBoard').getBoundingClientRect();
      const ps=B.pegs.filter(p=>p.alive&&p.y>60&&p.y<B.h*0.8); let best=ps[0],bs=-1;
      for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<70)s++;if(s>bs){bs=s;best=p}}
      return {lx:r.left+B.launcher.x, ly:r.top+B.launcher.y, tx:r.left+best.x, ty:r.top+best.y-20};}""")
    pg.mouse.move(info['lx'],info['ly']); pg.mouse.down(); pg.mouse.move(info['tx'],info['ty'],steps=9); pg.wait_for_timeout(100); pg.mouse.up()
    pg.wait_for_timeout(400); pg.screenshot(path='shots/impact_flight.png')
    # 대기 후 임팩트 순간
    for i in range(30):
        pg.wait_for_timeout(100)
        st=pg.evaluate("()=>({proj:!!BBUI.proj, t:BBUI.proj?BBUI.proj.t:null, phase:BB.battle&&BB.battle.phase, fl:BBUI.arenaFloats.length})")
        if st['proj'] and st['t']>0.8:
            pg.screenshot(path='shots/impact_hit.png'); break
    pg.wait_for_timeout(300); pg.screenshot(path='shots/impact_after.png')
    print(pg.evaluate("()=>BB.battle.enemies.map(e=>({n:e.name,hp:Math.round(e.hp),m:e.maxHp}))"))
    b.close()
