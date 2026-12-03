import os,time,json
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
URL='file:///workspace/downloads/bounce-breaker.html?u='+str(int(time.time()))
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    ctx=b.new_context(viewport={'width':360,'height':640})
    pg=ctx.new_page()
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.wait_for_timeout(500)
    pg.screenshot(path='shots/ui360_title.png')
    pg.click('[data-act="new"]'); pg.wait_for_timeout(300)
    pg.screenshot(path='shots/ui360_hero.png')
    print('hero cards',pg.eval_on_selector_all('.hero-card','n=>n.length'),'asc opts',pg.eval_on_selector_all('#ascSel option','n=>n.length'))
    pg.click('[data-act="go"]'); pg.wait_for_timeout(400)
    pg.screenshot(path='shots/ui360_map.png')
    # 저장/이어하기
    pg.reload(); pg.wait_for_timeout(500)
    print('continue button', bool(pg.query_selector('[data-act="continue"]')))
    pg.screenshot(path='shots/ui360_title_continue.png')
    if pg.query_selector('[data-act="continue"]'):
        pg.click('[data-act="continue"]'); pg.wait_for_timeout(400)
        print('resumed map', pg.evaluate("()=>({scr:BBUI.screen, hero:BB.run.heroId, hp:BB.run.hp})"))
    # 일시정지/도감
    pg.evaluate("()=>{const p=document.querySelector('[data-act=\"pause\"]'); if(p)p.click()}"); pg.wait_for_timeout(300)
    pg.screenshot(path='shots/ui360_pause.png')
    pg.evaluate("()=>{const c=document.querySelector('#modal [data-act=\"codex\"]'); if(c)c.click()}"); pg.wait_for_timeout(300)
    print('codex grid', pg.eval_on_selector_all('.cx','n=>n.length'))
    pg.screenshot(path='shots/ui360_codex.png')
    pg.evaluate("()=>{const c=document.querySelector('#modal [data-close]'); if(c)c.click()}"); pg.wait_for_timeout(250)
    pg.evaluate("()=>{const c=document.querySelector('#modal [data-close]'); if(c)c.click()}"); pg.wait_for_timeout(250)
    # 오늘의 시련
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_timeout(400)
    pg.click('[data-act="daily"]'); pg.wait_for_timeout(500)
    print('daily', pg.evaluate("()=>({d:BB.run.daily, asc:BB.run.asc, rel:BB.run.relics, mul:BB.run.dailyMul, ball:BB.run.balls.length})"))
    pg.screenshot(path='shots/ui360_daily_map.png')
    # 승천 해금 상태
    pg.evaluate("localStorage.setItem('bb_meta_v1', JSON.stringify({asc:3,clears:3,daily:{},seen:{},help:true}))")
    pg.reload(); pg.wait_for_timeout(400)
    pg.click('[data-act="new"]'); pg.wait_for_timeout(300)
    print('asc enabled', pg.evaluate("()=>Array.from(document.querySelectorAll('#ascSel option')).map(o=>[o.value,o.disabled])"))
    pg.screenshot(path='shots/ui360_hero_asc.png')
    print('errors',len(errs),errs[:5])
    b.close()
