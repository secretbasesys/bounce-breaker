import os
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/downloads/bounce-breaker.html'); pg.wait_for_timeout(300)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(200); pg.click('[data-act="go"]'); pg.wait_for_timeout(300)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(600)
    print(pg.evaluate("({w:BB.battle.w,h:BB.battle.h,l:BB.battle.launcher,bh:document.querySelector('#cvBoard').clientHeight})"))
    info=pg.evaluate("""()=>{const B=BB.battle,r=document.querySelector('#cvBoard').getBoundingClientRect();
      const t=B.pegs.filter(p=>p.alive).sort((a,b)=>a.y-b.y)[8]||{x:B.w/2,y:200};
      return {lx:r.left+B.launcher.x,ly:r.top+B.launcher.y,tx:r.left+t.x,ty:r.top+t.y-30,px:t.x,py:t.y};}""")
    print('aim',info)
    pg.mouse.move(info['lx'],info['ly']); pg.mouse.down(); pg.mouse.move(info['tx'],info['ty'],steps=8); pg.wait_for_timeout(80); pg.mouse.up()
    for i in range(24):
        pg.wait_for_timeout(80)
        st=pg.evaluate("""()=>{const B=BB.battle; if(!B) return null; const b=B.balls[0]; return {phase:B.phase, t:+(B.shotTime||0).toFixed(2), x:b?Math.round(b.x):null, y:b?Math.round(b.y):null, vx:b?Math.round(b.vx):null, vy:b?Math.round(b.vy):null, alive:b?b.alive:null, hits:B.hitCount, power:Math.round(B.power)};}""")
        print(i, st)
        if st and st['phase']!='fly': break
    b.close()
