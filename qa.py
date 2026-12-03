import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
import time
URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/bounce-breaker.html?v=" + str(int(time.time()))
SHOTS = os.path.join(ROOT, "shots")
os.makedirs(SHOTS, exist_ok=True)
SIZES = [(360, 640, "360"), (390, 844, "390"), (1280, 800, "1280")]

errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for w, h, tag in SIZES:
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
        page.on('pageerror', lambda e, t=tag: errs.append(t + ' PAGE:' + str(e)))
        page.on('console', lambda m, t=tag: errs.append(t + ' CONS:' + m.text) if m.type == 'error' else None)
        page.goto(URL, wait_until='load')
        page.wait_for_timeout(700)
        page.screenshot(path=f"{SHOTS}/q_{tag}_title.png")
        # 새 모험
        page.click('[data-act="new"]')
        page.wait_for_timeout(400)
        page.screenshot(path=f"{SHOTS}/q_{tag}_hero.png")
        page.click('[data-act="go"]')
        page.wait_for_timeout(500)
        page.screenshot(path=f"{SHOTS}/q_{tag}_map.png")
        node = page.query_selector(".node.avail")
        if node:
            node.evaluate("n => n.click()")
            page.wait_for_timeout(800)
            page.screenshot(path=f"{SHOTS}/q_{tag}_battle.png")
            # 드래그 조준
            cv = page.query_selector("#cvBoard")
            box = cv.bounding_box()
            cx = box['x'] + box['width'] / 2
            cy = box['y'] + box['height'] - 44
            page.mouse.move(cx, cy)
            page.mouse.down()
            page.mouse.move(cx + 60, cy - 190, steps=8)
            page.wait_for_timeout(250)
            page.screenshot(path=f"{SHOTS}/q_{tag}_aim.png")
            page.mouse.up()
            page.wait_for_timeout(500)
            page.screenshot(path=f"{SHOTS}/q_{tag}_fire.png")
            page.wait_for_timeout(2200)
            page.screenshot(path=f"{SHOTS}/q_{tag}_after.png")
        ov = page.evaluate("() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, board: (()=>{const c=document.querySelector('#cvBoard'); if(!c) return null; const r=c.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),bottom:Math.round(r.bottom)};})()})")
        print(tag, "overflow", ov)
        page.close()
    b.close()
print("ERRORS:", len(errs))
for e in errs[:40]:
    print(" ", e)
