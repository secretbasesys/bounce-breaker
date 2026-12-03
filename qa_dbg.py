import os,time
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror',lambda e:print('PAGEERR',e))
    pg.on('console',lambda m:print('CONSOLE',m.type,m.text) if m.type in ('error','warning') else None)
    pg.add_init_script("window.addEventListener('unhandledrejection',e=>console.log('REJECTION', e.reason && (e.reason.stack||e.reason.message||e.reason)));")
    pg.goto('file:///workspace/downloads/bounce-breaker.html'); pg.wait_for_timeout(300)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(200); pg.click('[data-act="go"]'); pg.wait_for_timeout(300)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(600)
    for i in range(14):
        st=pg.evaluate("()=>({p:BB.battle&&BB.battle.phase,busy:BBUI.busy,t:BB.battle&&+BB.battle.shotTime.toFixed(1),hp:BB.battle&&BB.battle.enemies.map(e=>Math.round(e.hp)),target:BB.battle&&BB.battle.target, n:BB.battle&&BB.battle.enemies.filter(e=>e.alive).length})")
        print(i,st)
        if st['p']=='aim' and not st['busy']:
            print(' fire', pg.evaluate("""()=>{const B=BB.battle;const ps=B.pegs.filter(p=>p.alive&&p.y>60&&p.y<B.h*0.8);let best=ps[0],bs=-1;for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<70)s++;if(s>bs){bs=s;best=p}}BB.aimAt(best.x,best.y-18);return BB.fire();}"""))
        pg.wait_for_timeout(600)
    print('final', pg.evaluate("()=>({p:BB.battle&&BB.battle.phase,busy:BBUI.busy,hp:BB.run.hp,modal:!!document.querySelector('#modal .modal')})"))
    b.close()
