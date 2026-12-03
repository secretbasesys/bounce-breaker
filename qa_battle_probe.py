import os,time
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
FIRE="""()=>{const B=BB.battle; if(!B||B.phase!=='aim'||BBUI.busy)return null; const ps=B.pegs.filter(p=>p.alive&&p.y>60&&p.y<B.h*0.8); if(!ps.length)return null; let best=ps[0],bs=-1; for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<75)s++;if(s>bs){bs=s;best=p}} BB.aimAt(best.x,best.y-18); return BB.fire();}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('console',lambda m:print('C',m.type,m.text) if m.type=='error' else None)
    pg.goto('file:///workspace/downloads/bounce-breaker.html?b='+str(int(time.time()))); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(200); pg.click('[data-act="go"]'); pg.wait_for_timeout(300)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(700)
    print('enemies',pg.evaluate("BB.battle.enemies.map(e=>[e.name,e.hp,e.atk,e.every])"))
    shots=0; caps=0
    while shots<24:
        if pg.evaluate("BB.battle.enemies.every(e=>!e.alive)"): break
        f=pg.evaluate(FIRE)
        if f:
            shots+=1
            # 임팩트 직전 대기 후 스크린샷
            if shots==2:
                for _ in range(40):
                    pg.wait_for_timeout(60)
                    st=pg.evaluate("()=>({pr:!!BBUI.proj, t:BBUI.proj?BBUI.proj.t:0})")
                    if st['pr'] and st['t']>0.55 and caps==0:
                        pg.screenshot(path='shots/hit_'+str(caps)+'.png'); caps+=1
                    if st['pr'] and st['t']>0.9:
                        pg.screenshot(path='shots/hit_'+str(caps)+'.png'); caps+=1; break
        for _ in range(60):
            pg.wait_for_timeout(150)
            s=pg.evaluate("()=>({ph:BB.battle?BB.battle.phase:null,busy:BBUI.busy,dead:BB.battle&&BB.battle.enemies.every(e=>!e.alive)})")
            if s['dead'] or (s['ph']=='aim' and not s['busy']): break
        if pg.evaluate("BB.battle.enemies.every(e=>!e.alive)"): break
    print('shots',shots,'hero',pg.evaluate("BB.run.hp"),'/',pg.evaluate("BB.run.maxHp"),'kills',pg.evaluate("BB.run.stats.kills"),'gold',pg.evaluate("BB.run.gold"))
    print('enemy hp',pg.evaluate("BB.battle?BB.battle.enemies.map(e=>Math.round(e.hp)):null"))
    pg.screenshot(path='shots/probe_end.png')
    b.close()
