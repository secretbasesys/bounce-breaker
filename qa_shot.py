import os
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file:///workspace/downloads/bounce-breaker.html'); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(250); pg.click('[data-act="go"]'); pg.wait_for_timeout(400)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(700)
    print('pattern',pg.evaluate("BB.battle.pattern"),'pegs',pg.evaluate("BB.battle.pegs.length"))
    for shot in range(6):
        # aim at densest y-band
        info=pg.evaluate("""()=>{const B=BB.battle,r=document.querySelector('#cvBoard').getBoundingClientRect();
          const ys={}; B.pegs.filter(p=>p.alive).forEach(p=>{const k=Math.round(p.y/40); ys[k]=(ys[k]||0)+1});
          let bk=null,bv=0; for(const k in ys) if(k>1 && k<9 && ys[k]>bv){bv=ys[k];bk=+k}
          let cand=B.pegs.filter(p=>p.alive&&Math.abs(p.y-bk*40)<22); const t=cand[(cand.length/2)|0]||{x:B.w/2,y:B.h*0.4};
          return {lx:r.left+B.launcher.x,ly:r.top+B.launcher.y,tx:r.left+t.x,ty:r.top+t.y-30, band:bk, n:bv};}""")
        pg.mouse.move(info['lx'],info['ly']); pg.mouse.down(); pg.mouse.move(info['tx'],info['ty'],steps=10); pg.wait_for_timeout(100); pg.mouse.up()
        pg.wait_for_timeout(300)
        print('shot',shot,'band',info['band'],'pegs',info['n'],'power',pg.evaluate("BB.battle.power"),'hits',pg.evaluate("BB.battle.hitCount||0"),'alive',pg.evaluate("BB.battle.balls.filter(x=>x.alive).length"))
        for _ in range(25):
            pg.wait_for_timeout(200)
            if pg.evaluate("BB.battle.phase")=='aim': break
        print('  resolved power',pg.evaluate("BB.battle.power"),'shotTime',pg.evaluate("BB.battle.shotTime"))
    print('errors',errs)
    b.close()
