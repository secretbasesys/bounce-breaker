import base64, os
os.environ['LD_LIBRARY_PATH']='/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=os.path.dirname(os.path.abspath(__file__))

def b64(p):
    return base64.b64encode(open(p,'rb').read()).decode()

bg=b64('assets/bg_title.webp')
act=b64('shots/thumb_action.png')
font=b64('fonts/Galmuri11-Bold.woff2')
font2=b64('fonts/Galmuri11.woff2')
html=f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:G;src:url(data:font/woff2;base64,{font}) format("woff2");font-weight:700}}
@font-face{{font-family:G;src:url(data:font/woff2;base64,{font2}) format("woff2");font-weight:400}}
*{{margin:0;box-sizing:border-box}}
body{{width:960px;height:540px;overflow:hidden;font-family:G,sans-serif;background:#0d0a1c;position:relative}}
.bg{{position:absolute;inset:-30px;background:url(data:image/webp;base64,{bg}) center/cover;filter:saturate(1.1) brightness(.85)}}
.veil{{position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,6,20,.94) 0%,rgba(8,6,20,.7) 42%,rgba(8,6,20,.1) 72%,rgba(8,6,20,.45) 100%)}}
.glow{{position:absolute;left:60px;top:80px;width:520px;height:380px;background:radial-gradient(50% 50% at 50% 50%,rgba(122,90,240,.35),transparent 70%)}}
.left{{position:absolute;left:64px;top:52px;width:520px;color:#f7edd8}}
.sub{{display:inline-block;font-size:19px;letter-spacing:.18em;color:#e9d9ff;background:#2a1c52;border:3px solid #6a4bd8;border-radius:999px;padding:6px 18px;margin-bottom:18px}}
h1{{font-size:92px;line-height:.96;letter-spacing:-.06em;color:#fff3c9;text-shadow:0 4px 0 #ffcf4d,0 9px 0 #e0992a,0 14px 0 #8b4f14,0 16px 0 #241a33,0 22px 30px rgba(0,0,0,.6);-webkit-text-stroke:3px #241a33}}
h1 .a{{color:#ffe066}}
.tag{{margin-top:20px;font-size:18px;line-height:1.6;color:#ffe9a8;text-shadow:0 2px 0 #000}}
.chips{{display:flex;gap:8px;margin-top:20px;flex-wrap:wrap}}
.chip{{font-size:14px;color:#e9ddff;background:rgba(40,28,80,.85);border:2px solid #6a4bd8;border-radius:999px;padding:6px 12px}}
.phone{{position:absolute;right:54px;top:24px;width:236px;height:500px;border:5px solid #241a33;border-radius:22px;box-shadow:0 0 0 4px #b4791f,0 0 0 8px #241a33,0 26px 50px rgba(0,0,0,.7);overflow:hidden;transform:rotate(-2deg);background:#14102a}}
.phone img{{width:100%;height:100%;object-fit:cover;object-position:top center;image-rendering:pixelated}}
.badge{{position:absolute;left:66px;bottom:22px;font-size:13px;color:#cbb8ff;text-shadow:0 2px 0 #000}}
</style></head><body>
<div class="bg"></div><div class="veil"></div><div class="glow"></div>
<div class="left">
  <div class="sub">별빛 연금 던전</div>
  <h1>바운스<br><span class="a">브레이커</span></h1>
  <div class="tag">구슬을 튕겨 페그를 맞히고,<br>모은 힘으로 몬스터를 쓰러뜨린다!</div>
  <div class="chips"><span class="chip">파칭코 던전 로그라이트</span><span class="chip">영웅 4</span><span class="chip">구슬 17</span><span class="chip">유물 24</span></div>
</div>
<div class="phone"><img src="data:image/png;base64,{act}"></div>
<div class="badge">v1.0.0 · 16비트 픽셀 · BOUNCE BREAKER</div>
</body></html>'''
open('thumb.html','w').write(html)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':960,'height':540},device_scale_factor=2)
    pg.goto('file://'+os.path.join(ROOT,'thumb.html')); pg.wait_for_timeout(500)
    pg.screenshot(path='shots/thumb_big.png')
    b.close()
im=Image.open('shots/thumb_big.png').convert('RGB').resize((960,540),Image.LANCZOS)
im.save('/workspace/work/arcade-hub/thumbs/bounce-breaker.webp','WEBP',quality=88,method=6)
print('thumb saved', os.path.getsize('/workspace/work/arcade-hub/thumbs/bounce-breaker.webp')//1024, 'KB')
