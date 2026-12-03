"""봇 오토시뮬 — 영웅 4 × 승천 0~5 승률/구역 난이도 곡선 검증 (헤드리스, 병렬)"""
import asyncio, json, os, sys, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
URL = 'file:///workspace/downloads/bounce-breaker.html?dev=1&t=' + str(int(time.time()))
HEROES = ['lumi', 'kai', 'rin', 'bram']
ASC = [0, 1, 2, 3, 4, 5]
CONC = 4

FIRE = """() => {
  const B = BB.battle;
  if (!B || B.phase !== 'aim' || BBUI.busy) return null;
  // 가장 강한 구슬 선택
  let bi = 0, bd = -1;
  BB.run.balls.forEach((b, i) => { const d = (BB.BALL[b.id].dmg || 0) + (b.lv - 1) * 0.8; if (d > bd) { bd = d; bi = i; } });
  BB.run.ballSel = bi;
  // 목표 우선순위: 곧 공격할 적 → 체력 낮은 적
  const aliveB = B.enemies.filter(e => e.alive);
  if (aliveB.length) {
    const soon = aliveB.filter(e => e.timer <= 1);
    const tgt = (soon.length ? soon : aliveB).sort((a, b) => a.hp - b.hp)[0];
    if (tgt) B.target = B.enemies.indexOf(tgt);
  }
  // 짧은 물리 시뮬로 각도 후보를 평가한다 (사람이 점선 궤적을 보는 것과 같은 역할)
  const fx = BB.fx(BB.run);
  const speed = (520 + 660 * 0.85) * (1 + (fx.speedMul || 0));
  function sim(ang) {
    let x = B.launcher.x, y = B.launcher.y - 4;
    let vx = Math.sin(ang) * speed, vy = -Math.cos(ang) * speed;
    let hits = 0, score = 0;
    const dt = 1 / 120;
    for (let t = 0; t < 4.2; t += dt) {
      vy += 640 * dt; x += vx * dt; y += vy * dt;
      if (x < 18) { x = 18; vx = Math.abs(vx) * 0.94; } else if (x > B.w - 18) { x = B.w - 18; vx = -Math.abs(vx) * 0.94; }
      if (y < 20) { y = 20; vy = Math.abs(vy) * 0.9; }
      for (const bp of B.bumpers) {
        const d = Math.hypot(x - bp.x, y - bp.y);
        if (d < 8 + bp.r) {
          const nx = (x - bp.x) / (d || 1), ny = (y - bp.y) / (d || 1);
          const dot = vx * nx + vy * ny; vx -= 2 * dot * nx; vy -= 2 * dot * ny;
          x = bp.x + nx * (8 + bp.r + 1); y = bp.y + ny * (8 + bp.r + 1);
          score += 1.5;
        }
      }
      for (const ar of (B.accels || [])) {
        if (Math.hypot(x - ar.x, y - ar.y) < ar.r + 8) { vx *= 1.2; vy *= 1.2; score += 2; }
      }
      for (const p of B.pegs) {
        if (!p.alive) continue;
        if (Math.hypot(x - p.x, y - p.y) < 8 + p.r) {
          hits++;
          score += p.type === 'crit' ? 5 : p.type === 'normal' ? 1 : 1.8;
          const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
          const nx = dx / d, ny = dy / d, dot = vx * nx + vy * ny;
          if (dot < 0) { vx -= 2 * dot * nx * 0.985; vy -= 2 * dot * ny * 0.985; vx += (Math.random() * 30 - 15); }
          x = p.x + nx * (8 + p.r + 1); y = p.y + ny * (8 + p.r + 1);
          break;
        }
      }
      if (y > B.h + 10) break;
    }
    return { hits, score };
  }
  let bestAng = 0, bestScore = -1;
  for (let i = 0; i < 21; i++) {
    const ang = (-1.15 + i * 0.115);
    const s = sim(ang);
    if (s.score > bestScore) { bestScore = s.score; bestAng = ang; }
  }
  const len = B.h * 0.62 * 0.85;
  BB.aimAt(B.launcher.x + Math.sin(bestAng) * len, B.launcher.y - Math.cos(bestAng) * len);
  if (!BB.fire()) return null;
  let n = 0;
  while (B.phase === 'fly' && n < 1200) { BB.step(1 / 60); n++; }
  return { score: Math.round(bestScore), power: Math.round(B.power), hits: B.hitCount || 0 };
}"""

STATE = """() => {
  const run = BB.run;
  return {
    scr: BBUI.screen, busy: !!BBUI.busy,
    modal: !!document.querySelector('#modal .modal'),
    modalText: (document.querySelector('#modal .modal') || {}).innerText || '',
    battle: !!BB.battle, phase: BB.battle ? BB.battle.phase : null,
    hp: run ? run.hp : 0, maxHp: run ? run.maxHp : 0,
    zone: run ? run.zone : 0, depth: run ? (run.depth || 0) : 0,
    over: run ? !!run.over : true,
    shots: run ? run.stats.shots : 0, combo: run ? run.stats.maxCombo : 0
  };
}"""

PICK = """() => {
  const m = document.querySelector('#modal');
  if (!m) return null;
  const q = s => m.querySelector(s);
  const txt = (m.innerText || '');
  if (q('#rewardCards [data-i]')) { q('#rewardCards [data-i]').click(); return 'reward'; }
  if (q('[data-buy="relic"]:not([disabled])')) { q('[data-buy="relic"]:not([disabled])').click(); return 'buyRelic'; }
  if (q('[data-buy="upgrade"]:not([disabled])')) { q('[data-buy="upgrade"]:not([disabled])').click(); return 'buyUp'; }
  if (q('[data-buy="heal"]:not([disabled])')) { q('[data-buy="heal"]:not([disabled])').click(); return 'buyHeal'; }
  if (q('[data-buy="ball"]:not([disabled])')) { q('[data-buy="ball"]:not([disabled])').click(); return 'buyBall'; }
  if (q('[data-up]')) { q('[data-up]').click(); return 'up'; }
  if (q('#evChoices [data-ev]')) { q('#evChoices [data-ev]').click(); return 'event'; }
  if (q('[data-act="evgo"]')) { q('[data-act="evgo"]').click(); return 'evgo'; }
  if (q('[data-act="heal"]') && BB.run && BB.run.hp < BB.run.maxHp * 0.8) { q('[data-act="heal"]').click(); return 'heal'; }
  if (q('[data-act="leave"]')) { q('[data-act="leave"]').click(); return 'leave'; }
  if (q('[data-close]')) { q('[data-close]').click(); return 'close'; }
  if (q('[data-act="campPick"], [data-up]')) { q('[data-up]').click(); return 'up'; }
  return 'stuck:' + txt.slice(0, 40).replace(/\\n/g, ' ');
}"""

MAP = """(json) => {
  const o = JSON.parse(json);
  const nodes = [...document.querySelectorAll('.node.avail')];
  if (!nodes.length) return null;
  let pickNode = nodes[0];
  const hpLow = o.hp / o.maxHp < 0.5;
  // 체력이 낮으면 모닥불, 골드가 많으면 상점 우선
  const camp = nodes.find(n => n.querySelector('.nname') && n.querySelector('.nname').textContent === '모닥불');
  const shop = nodes.find(n => n.querySelector('.nname') && n.querySelector('.nname').textContent === '상점');
  const event = nodes.find(n => n.querySelector('.nname') && n.querySelector('.nname').textContent === '사건');
  if (hpLow && camp) pickNode = camp;
  else if (o.gold > 110 && shop) pickNode = shop;
  else if (event && Math.random() < 0.25) pickNode = event;
  pickNode.click();
  return pickNode.innerText;
}"""


async def run_one(browser, hero, asc, idx):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844})
    page = await ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    await page.goto(URL)
    await page.wait_for_timeout(300)
    await page.evaluate(f"BBDEV.start('{hero}', {asc})")
    await page.evaluate("BBUI.speed = 20")
    t0 = time.time()
    result = {'hero': hero, 'asc': asc, 'win': False, 'lose': False, 'zone': 0, 'maxHp': 0,
              'shots': 0, 'combo': 0, 'secs': 0, 'errors': 0, 'stuck': ''}
    last = {}
    for step in range(4000):
        if time.time() - t0 > 120:
            result['stuck'] = 'timeout'; break
        st = await page.evaluate(STATE)
        if step % 60 == 0 and os.environ.get('BOTDBG'):
            print(f"  [{hero} asc{asc}] step{step} scr={st['scr']} battle={st['battle']} phase={st['phase']} busy={st['busy']} modal={st['modal']} hp={st['hp']} zone={st['zone']} shots={st['shots']}", flush=True)
        last = st
        if '모험이 끝났다' in st.get('modalText', ''):
            result['lose'] = True
            await page.evaluate(PICK); await page.wait_for_timeout(150)
            break
        if '던전 정복' in st.get('modalText', ''):
            result['win'] = True
            await page.evaluate(PICK); await page.wait_for_timeout(150)
            break
        if st['scr'] == 'title':
            break
        if st['modal']:
            r = await page.evaluate(PICK)
            if r and str(r).startswith('stuck'):
                result['stuck'] = r
                # 닫기 시도
                await page.keyboard.press('Escape')
                break
            await page.wait_for_timeout(120)
            continue
        if st['battle']:
            if st['phase'] == 'aim' and not st['busy']:
                await page.evaluate("() => { BBUI.speed = 30; }")
                rr = await page.evaluate(FIRE)
                if os.environ.get('BOTDBG') and rr:
                    print(f"    shot pow={rr.get('power')} hits={rr.get('hits')} score={rr.get('score')} t={round(time.time()-t0,1)}", flush=True)
                await page.wait_for_timeout(40)
            else:
                await page.wait_for_timeout(50)
            continue
        if st['scr'] == 'map':
            await page.evaluate("BBUI.speed = 20")
            gold = await page.evaluate("()=>BB.run?BB.run.gold:0")
            r = await page.evaluate(MAP, json.dumps({'hp': st['hp'], 'maxHp': st['maxHp'] or 1, 'gold': gold}))
            if not r:
                result['stuck'] = 'no-node'; break
            await page.wait_for_timeout(180)
            continue
        await page.wait_for_timeout(100)
    result['zone'] = last.get('zone', 0)
    result['depth'] = last.get('depth', 0)
    result['shots'] = last.get('shots', 0)
    result['combo'] = last.get('combo', 0)
    result['secs'] = round(time.time() - t0, 1)
    result['errors'] = len(errs)
    if errs:
        result['err'] = errs[:2]
    await ctx.close()
    print(f"[done] {hero} asc{asc} win={result['win']} lose={result['lose']} zone={result['zone']} depth={result['depth']} {result['secs']}s", flush=True)
    return result


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',
                                          args=['--no-sandbox', '--mute-audio'])
        hs = os.environ.get('BOT_HEROES')
        ascs = os.environ.get('BOT_ASC')
        jobs = [(h, a) for h in (hs.split(',') if hs else HEROES) for a in ([int(x) for x in ascs.split(',')] if ascs else ASC)]
        if len(sys.argv) > 2:
            jobs = [(sys.argv[1], int(sys.argv[2]))]
        sem = asyncio.Semaphore(CONC)
        results = []

        async def guarded(h, a, i):
            async with sem:
                results.append(await run_one(browser, h, a, i))

        await asyncio.gather(*[guarded(h, a, i) for i, (h, a) in enumerate(jobs)])
        await browser.close()

    out = os.path.join(ROOT, os.environ.get('BOT_OUT', 'bot_matrix.json'))
    json.dump(results, open(out, 'w'), ensure_ascii=False, indent=1)
    # 요약
    print('\n=== 승률 (승천별) ===')
    for a in ASC:
        rs = [r for r in results if r['asc'] == a]
        w = sum(1 for r in rs if r['win'])
        print(f"asc{a}: {w}/{len(rs)}")
    print('\n=== 영웅별 ===')
    for h in HEROES:
        rs = [r for r in results if r['hero'] == h]
        w = sum(1 for r in rs if r['win'])
        print(f"{h}: {w}/{len(rs)}  zones={[r['zone'] for r in rs]}")
    print('\n=== 사망 구역 분포 ===')
    dist = {}
    for r in results:
        if r['lose']:
            dist[r['zone']] = dist.get(r['zone'], 0) + 1
    print(json.dumps(dist, ensure_ascii=False))
    print('errors', sum(r['errors'] for r in results), 'stuck', [r for r in results if r['stuck']][:3])

asyncio.run(main())
