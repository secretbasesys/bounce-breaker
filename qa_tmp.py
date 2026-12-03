import os
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/downloads/bounce-breaker.html?dev=1');pg.wait_for_timeout(300)
    pg.evaluate("() => { BBUI.meta.clears=1; BBDEV.start('lumi',1); BB.run.endless=true; BB.run.zone=2; BB.run.pending={row:5,col:0,type:'boss'}; BB.run.map.zones[2][5].nodes[0].type='boss'; }")
    pg.evaluate("BBDEV.battle('boss')");pg.wait_for_timeout(500)
    print(pg.evaluate("""()=>{const b=document.querySelector('.boss-banner b');if(!b)return null;const cs=getComputedStyle(b);const r=b.getBoundingClientRect();return {txt:b.textContent,ws:cs.whiteSpace,fs:cs.fontSize,w:r.width,h:r.height,bw:document.querySelector('.boss-banner').getBoundingClientRect().width};}"""))
    pg.screenshot(path='shots/v12_banner_zoom.png', clip={'x':0,'y':40,'width':390,'height':170})
    b.close()
