import os
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
URL='https://secretbasesys.github.io/bounce-breaker/?live=1'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror',lambda e:errs.append('PAGE '+str(e)))
    pg.on('console',lambda m:errs.append('CONS '+m.text) if m.type=='error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(800)
    ver=pg.evaluate("()=>BB.VERSION")
    pg.screenshot(path='shots/live_title.png')
    pg.click('[data-act="new"]'); pg.wait_for_timeout(300)
    pg.click('[data-act="go"]'); pg.wait_for_timeout(400)
    pg.eval_on_selector('.node.avail','n=>n.click()'); pg.wait_for_timeout(700)
    box=pg.query_selector('#cvBoard').bounding_box()
    pg.mouse.move(box['x']+box['width']/2, box['y']+box['height']-44)
    pg.mouse.down(); pg.mouse.move(box['x']+box['width']*0.6, box['y']+110, steps=12); pg.wait_for_timeout(120); pg.mouse.up()
    pg.wait_for_timeout(500)
    ph=pg.evaluate("()=>BB.battle?BB.battle.phase:null")
    pg.screenshot(path='shots/live_battle.png')
    print('live version', ver, 'phase after drag', ph, 'errors', len(errs), errs[:3])
    b.close()
