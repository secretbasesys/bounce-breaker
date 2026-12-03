import os,time,statistics,sys
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
JS="""()=>{const B=BB.battle;if(!B||B.phase!=='aim'||BBUI.busy)return null;
  const ps=B.pegs.filter(p=>p.alive&&p.y>B.h*0.2&&p.y<B.h*0.75);
  let bi=0,bd=-1;BB.run.balls.forEach((b,i)=>{const d=(BB.BALL[b.id].dmg||0)+(b.lv-1)*0.8;if(d>bd){bd=d;bi=i}});BB.run.ballSel=bi;
  let best=ps[0],bs=-1;
  for(const p of ps){let s=0;for(const q of ps)if(Math.hypot(p.x-q.x,p.y-q.y)<70)s++;
    if(p.type==='crit')s+=7; if(p.type==='bomb')s+=2; if(p.y<B.h*0.55)s+=4;
    if(s>bs){bs=s;best=p}}
  window.__jit = window.__jit || 0;
  const j = 12 + window.__jit;
  BB.aimAt(best.x+(Math.random()*j*2-j),best.y-16-(Math.random()*14));if(!BB.fire())return 'noaim';
  let n=0;while(B.phase==='fly'&&n<1200){BB.step(1/60);n++}
  const pow=Math.round(B.power);
  window.__jit = pow < 70 ? Math.min(64, window.__jit + 20) : 0;
  return {pow:pow,hits:B.hitCount,combo:B.maxCombo,jit:j};}"""
hero=sys.argv[1] if len(sys.argv)>1 else 'bram'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/downloads/bounce-breaker.html?dev=1');pg.wait_for_timeout(300)
    pg.evaluate(f"BBDEV.start('{hero}',0)");pg.evaluate("BBDEV.battle('battle')");pg.wait_for_timeout(300)
    pg.evaluate("BBUI.speed=30")
    vals=[]
    for i in range(10):
        r=pg.evaluate(JS)
        if r and r!='noaim': vals.append(r)
        for _ in range(200):
            st=pg.evaluate("()=>({p:BB.battle?BB.battle.phase:null,b:BBUI.busy,m:!!document.querySelector('#modal .modal')})")
            if st['m'] or (st['p']=='aim' and not st['b']): break
            pg.wait_for_timeout(20)
        if pg.evaluate("!!document.querySelector('#modal .modal')"): break
    print(vals)
    print('median power', statistics.median([v['pow'] for v in vals]) if vals else None)
    b.close()
