import os,sys,time
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
URL='file://'+sys.argv[1] if len(sys.argv)>1 else 'file:///workspace/downloads/bounce-breaker.html'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append('PAGE '+str(e)))
    pg.on('console',lambda m:errs.append('CONS '+m.text) if m.type=='error' else None)
    pg.goto(URL); pg.wait_for_timeout(500)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(250); pg.click('[data-act="go"]'); pg.wait_for_timeout(350)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(700)
    # 실제 드래그
    box=pg.query_selector('#cvBoard').bounding_box()
    lx=box['x']+box['width']/2; ly=box['y']+box['height']-44
    pg.mouse.move(lx,ly); pg.mouse.down(); pg.mouse.move(box['x']+box['width']*0.62, box['y']+120, steps=12); pg.wait_for_timeout(120); pg.mouse.up()
    pg.wait_for_timeout(200)
    print('drag fired', pg.evaluate("()=>BB.battle.phase"), 'guide', pg.evaluate("()=>getComputedStyle(document.querySelector('#guide')).display"))
    # 해소 대기
    for _ in range(60):
        pg.wait_for_timeout(150)
        if pg.evaluate("BB.battle&&BB.battle.phase")=='aim' and not pg.evaluate('BBUI.busy'): break
    print('after shot maxCombo', pg.evaluate("BB.battle.maxCombo"), 'power', pg.evaluate("Math.round(BB.battle.power)"), 'enemyHP', pg.evaluate("BB.battle.enemies.map(e=>Math.round(e.hp))"))
    # 승리까지
    for i in range(6):
        pg.evaluate("BB.battle.enemies.forEach(e=>{if(e.alive){e.hp=1;e.maxHp=Math.max(20,e.maxHp)}})")
        pg.evaluate("""()=>{const B=BB.battle;const ps=B.pegs.filter(p=>p.alive&&p.y>B.h*0.2&&p.y<B.h*0.6);let best=ps[0],bs=-1;for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<50)s++;if(s>bs){bs=s;best=p}}BB.aimAt(best.x,best.y-30);BB.fire();}""")
        for _ in range(50):
            pg.wait_for_timeout(150)
            if pg.evaluate("!!document.querySelector('#rewardCards [data-i]')") or pg.evaluate("!!document.querySelector('#modal .modal')"): break
            if pg.evaluate("BB.battle&&BB.battle.phase")=='aim' and not pg.evaluate('BBUI.busy'): break
        if pg.evaluate("!!document.querySelector('#rewardCards [data-i]')"): break
    print('reward modal', pg.evaluate("!!document.querySelector('#rewardCards [data-i]')"), 'text', pg.inner_text('#modal')[:40] if pg.query_selector('#modal .modal') else '')
    pg.screenshot(path='shots/final_reward.png')
    if pg.query_selector('#rewardCards [data-i]'):
        pg.eval_on_selector('#rewardCards [data-i]','n=>n.click()'); pg.wait_for_timeout(600)
        print('back to map', pg.evaluate("()=>BBUI.screen"), pg.evaluate("()=>!!document.querySelector('.map-head h2')"))
    print('errors',len(errs),errs[:4])
    b.close()
