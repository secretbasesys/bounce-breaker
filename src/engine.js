/* 바운스 브레이커 — 전투/물리 엔진 */
(function () {
  const BB = window.BB;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[(Math.random() * arr.length) | 0];
  BB.clamp = clamp; BB.rnd = rnd; BB.pick = pick;

  /* ------------------------------------------------ 이미지 */
  const cache = {};
  BB.img = function (name) {
    if (!name) return null;
    if (cache[name]) return cache[name];
    const im = new Image();
    im.src = (window.BB_ASSETS && window.BB_ASSETS[name]) || ("assets/" + name + ".webp");
    cache[name] = im;
    return im;
  };

  /* ------------------------------------------------ 런 */
  BB.newRun = function (heroId, opts) {
    opts = opts || {};
    const hero = BB.HEROES.find(h => h.id === heroId) || BB.HEROES[0];
    const asc = opts.asc || 0;
    const ascDef = BB.ASC[asc] || BB.ASC[0];
    const run = {
      hero, heroId: hero.id, asc, daily: opts.daily || null, seed: opts.seed || (Date.now() & 0x7fffffff),
      maxHp: hero.hp + (ascDef.startHp || 0), hp: hero.hp + (ascDef.startHp || 0),
      shield: 0, gold: 40, balls: [], bag: [], relics: [], slots: 3,
      zone: 0, map: null, row: 0, node: null, floorName: "",
      endless: !!opts.endless, depth: 0, endlessMul: 1,
      buffs: { nextPower: 0, nextAtkDown: 0, discount: 0 },
      stats: { shots: 0, kills: 0, gold: 0, crits: 0, maxCombo: 0, zones: 0 },
      started: Date.now(), over: false
    };
    hero.balls.forEach(id => run.balls.push({ id, lv: 1 }));
    if (opts.relics) opts.relics.forEach(id => BB.addRelic(run, id, true));
    if (opts.balls) opts.balls.forEach(b => run.balls.push({ id: b.id || b, lv: b.lv || 1 }));
    // 시작 유물이 슬롯/최대체력을 바꿀 수 있음
    BB.applyRelicStart(run);
    run.gold += BB.fx(run).startGold || 0;
    return run;
  };

  BB.fx = function (run) {
    const f = { dmgMul: 0, critAdd: 0, speedMul: 0, slot: 0, bombMul: 1, atkDown: 0, goldMul: 0,
      shotShield: 0, pegBonus: 0, priceMul: 0, eliteMul: 0, firstDelay: 0, predict: 0, allLv: 0,
      bigShot: 0, obstacleDmg: 0, killHeal: 0, shieldKeep: 0, battleHeal: 0, highHp: 0,
      campMul: 0, bossShield: 0, startGold: 0, maxHp: 0,
      critPlus: 0, obstacleBreak: 0, shieldGold: 0, comboBolt: 0, delayChance: 0, specialMul: 0 };
    run.relics.forEach(id => {
      const r = BB.RELIC[id]; if (!r) return;
      Object.keys(r.fx).forEach(k => { if (k in f) f[k] += r.fx[k]; });
    });
    return f;
  };

  BB.applyRelicStart = function (run) {
    const before = BB.fx(run);
    if (before.maxHp) { run.maxHp += before.maxHp; run.hp += before.maxHp; }
    if (before.slot) run.slots = 3 + before.slot;
    if (before.allLv) run.balls.forEach(b => { b.lv = Math.min(3, b.lv + before.allLv); });
  };

  BB.addRelic = function (run, id, silent) {
    if (!BB.RELIC[id] || run.relics.includes(id)) return false;
    run.relics.push(id);
    const f = BB.RELIC[id].fx;
    if (f.maxHp) { run.maxHp += f.maxHp; run.hp += f.maxHp; }
    if (f.slot) run.slots = 3 + BB.fx(run).slot;
    if (f.allLv) run.balls.forEach(b => { b.lv = Math.min(3, b.lv + f.allLv); });
    return true;
  };

  BB.grantRandomRelic = function (run) {
    const pool = BB.RELICS.filter(r => !run.relics.includes(r.id));
    if (!pool.length) return null;
    const r = pick(pool);
    BB.addRelic(run, r.id, true);
    return r;
  };

  BB.grantRandomBall = function (run) {
    const owned = new Set(run.balls.concat(run.bag).map(b => b.id));
    const pool = BB.BALLS.filter(b => !owned.has(b.id) && b.price > 0);
    if (!pool.length) { BB.gainGold(run, 20); return null; }
    const b = pick(pool);
    const owned2 = run.balls.length < run.slots;
    if (owned2) run.balls.push({ id: b.id, lv: 1 });
    else run.bag.push({ id: b.id, lv: 1 });
    return b;
  };

  BB.upgradeRandomBall = function (run) {
    const cand = run.balls.concat(run.bag).filter(b => b.lv < 3);
    if (!cand.length) return null;
    const b = pick(cand);
    b.lv++;
    return BB.BALL[b.id].name;
  };

  BB.heal = function (run, n) { run.hp = Math.min(run.maxHp, run.hp + n); };
  BB.damage = function (run, n) { run.hp = Math.max(0, run.hp - Math.max(0, n - run.shield)); run.shield = Math.max(0, run.shield - n); };
  BB.gainGold = function (run, n) { const add = Math.round(n * (1 + (BB.fx(run).goldMul || 0))); run.gold += add; run.stats.gold += add; return add; };

  /* ------------------------------------------------ 지도 생성 */
  BB.makeMap = function (run) {
    const rows = [];
    const types = [
      ["battle"],
      ["battle", "event"],
      ["battle", "elite"],
      ["shop", "camp", "event"],
      ["battle", "elite", "treasure"],
      ["boss"]
    ];
    for (let z = 0; z < 3; z++) {
      const zr = [];
      for (let r = 0; r < 6; r++) {
        const isBoss = r === 5;
        const cnt = isBoss ? 1 : 2;
        const nodes = [];
        for (let c = 0; c < cnt; c++) {
          let type;
          if (isBoss) type = "boss";
          else if (r === 0) type = "battle";
          else {
            const pool = types[r];
            type = pool[(Math.random() * pool.length) | 0];
          }
          nodes.push({ type, row: r, col: c, done: false, seen: false });
        }
        zr.push({ nodes });
      }
      rows.push(zr);
    }
    // 상점/모닥불은 최소 1개 보장, 정예는 2구역부터
    rows.forEach((zr, z) => {
      if (!zr[3].nodes.some(n => n.type === "shop")) zr[3].nodes[0].type = "shop";
      if (z === 0) zr[2].nodes[1].type = z === 0 ? "battle" : "elite";
      if (z === 1) zr[4].nodes[0].type = "elite";
    });
    run.map = { zones: rows, z: 0, r: -1, path: [] };
    return run.map;
  };

  /* ------------------------------------------------ 보드 생성 */
  function lerp(a, b, t) { return a + (b - a) * t; }

  BB.layoutPegs = function (pattern, zone, w, h, bossGimmick, extraCrit) {
    const pegs = [];
    const push = (x, y, type) => {
      if (x < 22 || x > w - 22 || y < 26 || y > h - 34) return;
      for (const p of pegs) if (Math.hypot(p.x - x, p.y - y) < 21) return;
      pegs.push({ x, y, type: type || "normal", hp: 1, alive: true, born: 0, r: Math.max(8, Math.min(10, w * 0.024)) });
    };
    const W = w, H = h, cx = W / 2;
    const top = H * 0.085, bottom = H * 0.80;
    const rows = H < 420 ? 10 : 9;
    const jit = (i, j) => (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1) * 7;
    const cols = W < 370 ? 7 : 8;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      let y = lerp(top, bottom, t);
      for (let c = 0; c < cols; c++) {
        const u = cols === 1 ? 0.5 : c / (cols - 1);
        let x = lerp(W * 0.10, W * 0.90, u) + ((r % 2) ? (W * 0.055) : -(W * 0.055)) * (c / Math.max(1, cols - 1));
        // 패턴별 마스크
        const dx = Math.abs(x - cx) / (W * 0.42);
        if (pattern === "arch" && (dx > 0.92 - t * 0.28 || r === 6 && dx > 0.82)) continue;
        if (pattern === "diamond" && dx > 0.30 + 0.62 * (1 - Math.abs(t - 0.45) * 1.7)) continue;
        if (pattern === "cross" && dx > 0.40 && Math.abs(t - 0.5) > 0.30) continue;
        if (pattern === "twin" && dx < 0.20) continue;
        if (pattern === "wave") y += Math.sin(c * 1.25 + r * 1.7) * 15;
        if (pattern === "spiral") {
          const a = t * Math.PI * 4.4 + c * 0.5;
          x = cx + Math.cos(a) * (W * 0.10 + t * W * 0.30);
          y = lerp(top, bottom, t) + Math.sin(a) * 26;
        }
        push(x + jit(r, c), y + jit(c + 3, r));
      }
    }
    // 바닥 근처를 지키는 페그 줄: 발사 통로(중앙)는 비워 둔다
    for (let c = 0; c < 6; c++) {
      const x = c < 3 ? lerp(W * 0.07, W * 0.40, c / 2) : lerp(W * 0.60, W * 0.93, (c - 3) / 2);
      push(x, H * 0.872, "normal");
    }

    // 특수 페그 배치
    const specials = [["crit", 4 + (extraCrit || 0)], ["refresh", 2], ["shield", 3], ["coin", 3], ["bomb", 2],
      ["elem_ice", 3], ["elem_fire", 3], ["elem_thunder", 3]];
    const shuffled = pegs.filter(p => p.type === "normal").sort(() => Math.random() - 0.5);
    let idx = 0;
    specials.forEach(([type, n]) => {
      for (let k = 0; k < n && idx < shuffled.length; k++, idx++) {
        shuffled[idx].type = type;
        if (type === "bomb") shuffled[idx].hp = 2;
      }
    });
    if (bossGimmick === "crystal") {
      for (let k = 0; k < 3; k++) {
        const base = pegs[(k * 7 + 3) % pegs.length];
        if (base) { base.type = "crystal"; base.hp = 2; }
      }
    }
    if (bossGimmick === "lava") {
      for (let k = 0; k < 4; k++) {
        const base = pegs[(k * 6 + 2) % pegs.length];
        if (base) base.type = "lava";
      }
    }
    // 좌우 슬링샷 (핀볼식 발사대)
    const slings = [
      { x: W * 0.20, y: H - 92, r: 13, side: -1 },
      { x: W * 0.80, y: H - 92, r: 13, side: 1 }
    ];
    // bumpers
    const bumpers = [];
    if (pattern === "arch" || pattern === "grid" || pattern === "twin") {
      bumpers.push({ x: W * 0.14, y: H * 0.26, r: 16, kind: "bumper" });
      bumpers.push({ x: W * 0.86, y: H * 0.26, r: 16, kind: "bumper" });
    }
    if (pattern === "diamond" || pattern === "wave") {
      bumpers.push({ x: W * 0.50, y: H * 0.26, r: 17, kind: "bumper" });
      bumpers.push({ x: W * 0.22, y: H * 0.58, r: 14, kind: "bumper" });
      bumpers.push({ x: W * 0.78, y: H * 0.58, r: 14, kind: "bumper" });
    }
    // 움직이는 범퍼: 가로로 오가는 범퍼를 하나 더 놓는다
    if (pattern !== "spiral" && pattern !== "cross") {
      bumpers.push({ x: W * 0.5, y: H * 0.40, r: 13, kind: "bumper", mv: { axis: "x", amp: W * 0.17, spd: 0.75, ph: Math.random() * 6.28 } });
    }
    bumpers.forEach(bp => { bp.bx = bp.x; bp.by = bp.y; });
    // 가속 링: 통과하면 구슬이 빨라지고 위력이 붙는다
    const accels = [];
    if (pattern !== "twin") {
      accels.push({ x: W * (pattern === "wave" ? 0.30 : 0.26), y: H * 0.44, r: 17, kind: "accel" });
    }
    if (pattern === "diamond" || pattern === "spiral" || pattern === "cross") {
      accels.push({ x: W * 0.74, y: H * 0.70, r: 15, kind: "accel" });
    }
    const bars = [];
    if (pattern === "cross" || pattern === "spiral") {
      bars.push({ cx: W * 0.5, cy: H * 0.48, len: W * 0.30, ang: 0, speed: 0.6, n: 5 });
    }
    const gates = [];
    if (pattern === "twin") {
      gates.push({ a: { x: W * 0.16, y: H * 0.66 }, b: { x: W * 0.84, y: H * 0.32 } });
    }
    return { pegs, bumpers, bars, gates, slings, accels };
  };

  BB.makeBattle = function (opts) {
    const run = BB.run;
    const zone = opts.zone != null ? opts.zone : run.zone;
    const plan = BB.ZONE_PLAN[zone];
    const ascDef = BB.ASC[run.asc] || BB.ASC[0];
    const w = opts.w || 360, h = opts.h || 460;
    let ids = [];
    if (opts.boss) ids = [plan.boss];
    else if (opts.elite) ids = [plan.elite];
    else if (opts.wave) ids = opts.wave.slice();
    else ids = plan.waves[(Math.random() * plan.waves.length) | 0].slice();

    const enemies = ids.map((id, i) => {
      const def = BB.ENEMIES[id];
      let hp = def.hp * plan.hpScale * (1 + (ascDef.hp || 0)) * (run.endlessMul || 1);
      if (def.boss) hp *= (1 + (ascDef.bossHp || 0));
      if (opts.hpMul) hp *= opts.hpMul;
      hp = Math.round(hp);
      return {
        id, name: def.name, sprite: def.sprite, maxHp: hp, hp,
        atk: Math.max(1, def.atk + (ascDef.atk || 0) + (run.endless ? Math.floor((run.depth || 0) / 2) : 0) - (BB.fx(run).atkDown || 0) - (run.buffs.nextAtkDown || 0)),
        every: def.every, timer: def.every + (BB.fx(run).firstDelay || 0),
        size: def.size * (ids.length >= 3 ? 0.84 : 1), boss: !!def.boss, elite: !!def.elite, gimmick: def.gimmick || null,
        poison: 0, frozen: 0, alive: true, hitFlash: 0, lunge: 0, dead: 0
      };
    });

    const pattern = opts.pattern || BB.BOARD_PATTERNS[(Math.random() * BB.BOARD_PATTERNS.length) | 0];
    const board = BB.layoutPegs(pattern, zone, w, h, opts.boss ? plan.boss && BB.ENEMIES[plan.boss].gimmick : null, (BB.fx(run).critPlus || 0));

    // 보스 변형: 승천 4 이상이나 심연 깊은 층에서 등판
    if (opts.variant) {
      enemies.forEach(e => {
        if (!e.boss && !e.elite) return;
        e.maxHp = Math.round(e.maxHp * 1.3); e.hp = e.maxHp;
        e.atk += 1; e.size *= 1.06;
        e.name = (e.boss ? "광폭한 " : "사나워진 ") + e.name;
        e.gimmick2 = e.gimmick === "crystal" ? "rotate" : e.gimmick === "rotate" ? "lava" : "crystal";
      });
    }

    const B = {
      zone, w, h, pattern,
      pegs: board.pegs, bumpers: board.bumpers, bars: board.bars, gates: board.gates, slings: board.slings,
      accels: board.accels || [], elem: { ice: 0, fire: 0, thunder: 0 }, enemyBolt: 0, elemPulse: null,
      enemies, target: 0, phase: "aim", time: 0, shotTime: 0,
      balls: [], power: 0, shieldGain: 0, gold: 0, combo: 0, lastPower: 0,
      floats: [], particles: [], trail: [], shake: 0, shakeT: 0, flash: 0, hitstop: 0,
      rings: [], goldFlash: 0, critFx: null, fireFlashes: [], streak: 0,
      launcher: { x: w / 2, y: h - 46 },
      aim: null, powerMul: 1, shotIndex: 0, maxCombo: 0, kills: 0,
      refilled: false, ended: false, boss: !!opts.boss, eliteSafe: !!opts.elite,
      nextPowerBuff: run.buffs.nextPower || 0,
      gimmickBurst: 0, banner: null, bgShake: 0
    };
    run.buffs.nextPower = 0; run.buffs.nextAtkDown = 0;
    BB.battle = B;
    return B;
  };

  BB.resize = function (w, h) {
    const B = BB.battle; if (!B) return;
    if (Math.abs(w - B.w) < 2 && Math.abs(h - B.h) < 2) return;
    const sx = w / B.w, sy = h / B.h;
    B.pegs.forEach(p => { p.x *= sx; p.y *= sy; });
    B.bumpers.forEach(b => { b.x *= sx; b.y *= sy; b.bx *= sx; b.by *= sy; if (b.mv) b.mv.amp *= sx; });
    if (B.slings) B.slings.forEach(b => { b.x *= sx; b.y *= sy; });
    if (B.accels) B.accels.forEach(b => { b.x *= sx; b.y *= sy; });
    B.bars.forEach(b => { b.cx *= sx; b.cy *= sy; b.len *= sx; });
    B.gates.forEach(g => { g.a.x *= sx; g.a.y *= sy; g.b.x *= sx; g.b.y *= sy; });
    if (B.balls) B.balls.forEach(b => { b.x *= sx; b.y *= sy; });
    B.w = w; B.h = h; B.launcher = { x: w / 2, y: h - 46 };
  };

  /* ------------------------------------------------ 발사 */
  BB.aimAt = function (px, py) {
    const B = BB.battle; if (!B || B.phase !== "aim") return;
    const L = B.launcher;
    let dx = px - L.x, dy = py - L.y;
    const len = Math.hypot(dx, dy);
    if (len < 6) { B.aim = null; return; }
    const maxLen = B.h * 0.62;
    const power = clamp(len / maxLen, 0.12, 1);
    dx /= len; dy /= len;
    // 위로 쏘는 각도만 허용 (아래로 드래그하면 살짝 보정)
    if (dy > -0.05) dy = -0.05;
    const n = Math.hypot(dx, dy); dx /= n; dy /= n;
    B.aim = { dx, dy, power, px, py };
  };

  BB.fire = function () {
    const B = BB.battle; if (!B || B.phase !== "aim" || !B.aim) return false;
    const run = BB.run;
    const fx = BB.fx(run);
    const speed = (520 + 660 * B.aim.power) * (1 + fx.speedMul) * (B.ballSpeedMul || 1);
    const ballItem = BB.currentBall();
    if (!ballItem) return false;
    const def = BB.BALL[ballItem.id];
    const lvBonus = (ballItem.lv - 1) * 0.8;
    const b = {
      x: B.launcher.x, y: B.launcher.y - 4, vx: B.aim.dx * speed, vy: B.aim.dy * speed,
      r: 8, alive: true, main: true, dmg: def.dmg + lvBonus, special: def.special,
      color: def.color, hits: 0, pierce: def.special === "pierce" ? 4 : (def.special === "drill" ? 1 : 0),
      split: def.special === "split", splitDone: false, comet: 0, lastHit: 0,
      echo: 0, gmul: def.special === "boulder" ? 1.35 : 1, bounce: def.special === "rubber" ? 1.12 : 1,
      trail: [], mirrorDone: false, healCount: 0
    };
    B.balls = [b];
    B.phase = "fly"; B.shotTime = 0; B.power = 0; B.shieldGain = 0; B.gold = 0; B.combo = 0;
    B.maxCombo = 0; B.hitCount = 0; B.critCount = 0; B.poison = 0; B.frost = 0; B.critMul = 1;
    B.floats = []; B.particles = []; B.stuckT = 0; B.lastPower = 0;
    B.shotPowerBuff = 0; B.shotPowerMul = 1 + (B.nextPowerBuff || 0); B.nextPowerBuff = 0;
    run.stats.shots++;
    B.shotIndex++;
    // 영웅 패시브 / 유물
    if (fx.shotShield) BB.addShield(fx.shotShield);
    if (run.heroId === "bram") BB.addShield(Math.max(0, Math.min(2, 8 - run.shield)));
    if (run.heroId === "lumi" && Math.random() < 0.35) {
      const cand = B.pegs.filter(p => p.alive && p.type === "normal");
      if (cand.length) { const p = pick(cand); p.type = "crit"; BB.burst(p.x, p.y, "#ffcf4d", 14); }
    }
    if (def.special === "light") {
      const cand = B.pegs.filter(p => p.alive && p.type === "normal");
      cand.sort(() => Math.random() - 0.5).slice(0, 3).forEach(p => p.type = "crit");
    }
    if (BB.audio) BB.audio.launch();
    B.aim = null;
    return true;
  };

  BB.addShield = function (n) {
    const B = BB.battle, run = BB.run;
    B.shieldGain += n; run.shield += n;
    B.floats.push({ x: B.launcher.x, y: B.launcher.y - 30, text: "🛡+" + n, color: "#9fd0ff", life: 0.9, vy: -38 });
  };

  /* ------------------------------------------------ 물리 */
  function pegColor(B, p) {
    const z = BB.ZONES[B.zone];
    if (p.type === "crit") return "#ffcf4d";
    if (p.type === "refresh") return "#5fe8a8";
    if (p.type === "bomb") return "#8a5a3a";
    if (p.type === "shield") return "#6fa8ff";
    if (p.type === "coin") return "#ffd76a";
    if (p.type === "crystal") return "#bff4ff";
    if (p.type === "lava") return "#ff7a3a";
    if (p.type === "elem_fire") return "#ff7a3a";
    if (p.type === "elem_ice") return "#8fe8ff";
    if (p.type === "elem_thunder") return "#ffe066";
    return z.peg[Math.abs((p.x * 7 + p.y * 3) | 0) % z.peg.length];
  }

  function hitPeg(B, ball, p, stats) {
    if (!p.alive) return false;
    const run = BB.run;
    const fx = BB.fx(run);
    let mult = ball.main ? 1 : 0.6;
    if (ball.comet) mult *= (1 + ball.comet * 0.12);
    let base = (ball.dmg + fx.pegBonus) * mult * (B.shotPowerMul || 1) + (B.shotPowerBuff || 0);
    let isCrit = false, isSpecial = p.type;

    // 거울 구슬: 특수 효과 2배
    const mirror = ball.special === "mirror" && !ball.mirrorDone;

    if (p.type === "crit") {
      isCrit = true;
      B.critCount++;
    }
    if (p.type === "crystal") {
      p.hp -= 1;
      BB.burst(p.x, p.y, "#bff4ff", 10);
      if (p.hp > 0) { BB.floatText(B, p.x, p.y - 12, "단단!", "#bff4ff"); return true; }
    }
    if (p.type === "bomb") {
      p.hp -= ball.special === "mirror" ? 2 : 1;
      if (p.hp > 0) {
        BB.burst(p.x, p.y, "#ffb066", 12);
        BB.floatText(B, p.x, p.y - 12, "쾅!", "#ffb066");
        B.power += base * 0.6;
        return true;
      }
    }

    p.alive = false;
    p.born = 0;
    ball.hits++;
    B.hitCount++;
    B.combo++;
    B.maxCombo = Math.max(B.maxCombo, B.combo);
    run.stats.maxCombo = Math.max(run.stats.maxCombo, B.maxCombo);

    let dmg = base * (B.critMul || 1);
    // 분광 렌즈: 특수 페그 위력 상승
    if (p.type !== "normal" && fx.specialMul) dmg *= (1 + fx.specialMul);
    if (p.type === "crit") {
      const critMul = (run.heroId === "kai" ? 2.6 : 2.0) + fx.critAdd;
      B.critMul = Math.min(8, (B.critMul || 1) * critMul);
      B.power *= critMul;
      dmg = base * B.critMul;
      B.critCount++;
      run.stats.crits++;
      B.shake = Math.max(B.shake, 5);
      B.flash = Math.max(B.flash, 0.2);
      // 보드 전체 황금빛 플래시 + 위력 배율 표시
      B.goldFlash = Math.max(B.goldFlash, 1);
      B.streak = 1;
      B.critFx = { x: p.x, y: p.y, mul: critMul, t: 1 };
      B.rings.push({ x: p.x, y: p.y, r: 10, life: 1, col: "#ffd23a", w: 5 });
      B.rings.push({ x: p.x, y: p.y, r: 4, life: 0.8, col: "#fff6d0", w: 3 });
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        B.particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, color: "#ffe27a", life: 0.5, max: 0.5, r: 2.4 });
      }
    }
    if (p.type === "coin") { const cg = 3 * (mirror ? 2 : 1); B.gold += cg; BB.floatText(B, p.x, p.y - 20, "+" + cg + "골드", "#ffe066"); }
    if (p.type === "shield") { BB.addShield(2 * (mirror ? 2 : 1)); }
    if (p.type === "refresh") {
      let n = 0;
      B.pegs.forEach(q => { if (!q.alive) { q.alive = true; q.hp = q.type === "bomb" ? 2 : 1; q.born = 0.5; n++; } });
      if (n) { BB.floatText(B, p.x, p.y - 16, "부활!", "#5fe8a8"); BB.burst(p.x, p.y, "#5fe8a8", 18); }
    }
    if (p.type === "lava") {
      BB.damage(run, 2);
      BB.floatText(B, p.x, p.y - 14, "화상 -2", "#ff7a3a");
      B.flash = 0.25;
    }
    if (p.type === "bomb") {
      const bd = (8 + B.shotPowerBuff) * fx.bombMul * (mirror ? 2 : 1);
      B.pegs.forEach(q => {
        if (q !== p && q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 92) {
          q.alive = false; B.power += (7 + fx.pegBonus) * mult; B.combo++; B.hitCount++;
          BB.burst(q.x, q.y, "#ffb066", 8);
        }
      });
      BB.burst(p.x, p.y, "#ff8a3a", 26);
      BB.burst(p.x, p.y, "#ffd76a", 14);
      // 화염 충격파 링
      B.rings.push({ x: p.x, y: p.y, r: 8, life: 1, col: "#ff9a3a", w: 7 });
      B.rings.push({ x: p.x, y: p.y, r: 4, life: 0.7, col: "#ffe08a", w: 4 });
      B.fireFlashes.push({ x: p.x, y: p.y, t: 1 });
      B.shake = Math.max(B.shake, 7);
      B.flash = Math.max(B.flash, 0.16);
      if (BB.audio) BB.audio.boom();
      B.enemyBomb = (B.enemyBomb || 0) + Math.round(bd);
    }

    // 구슬 특수효과
    if (ball.special === "chain") {
      const near = B.pegs.filter(q => q.alive && q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 110).slice(0, 2);
      near.forEach(q => {
        q.alive = false;
        const cd = base * 0.7;
        B.power += cd; B.combo++; B.hitCount++;
        BB.burst(q.x, q.y, "#ffe066", 10);
        B.arcs = B.arcs || []; B.arcs.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, life: 0.22 });
        if (BB.audio) BB.audio.note(B.combo);
      });
    }
    if (ball.special === "flame" && ball.hits === 1) {
      B.pegs.forEach(q => {
        if (q !== p && q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 88) {
          q.alive = false; B.power += (base * 0.5); B.combo++; B.hitCount++;
          BB.burst(q.x, q.y, "#ff9a4a", 7);
        }
      });
      BB.burst(p.x, p.y, "#ff7a2a", 22);
    }
    if (ball.special === "split" && !ball.splitDone) {
      ball.splitDone = true;
      for (let s = -1; s <= 1; s += 2) {
        const a = Math.atan2(ball.vy, ball.vx) + s * 0.55;
        const sp = Math.hypot(ball.vx, ball.vy) * 0.85;
        B.balls.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, alive: true,
          main: false, dmg: ball.dmg, special: null, color: ball.color, hits: 0, pierce: 0,
          split: false, splitDone: true, comet: 0, gmul: 1, bounce: 1, trail: [], healCount: 0 });
      }
    }
    if (ball.special === "bat") {
      ball.healCount++;
      if (ball.healCount % 4 === 0) {
        BB.heal(run, 2);
        BB.floatText(B, B.launcher.x, B.launcher.y - 40, "+2 HP", "#7ee06a");
      }
    }
    if (ball.special === "shield") BB.addShield(1);
    if (ball.special === "coin") { B.gold += 1; }
    if (ball.special === "drill") B.gold += 1;
    if (ball.special === "comet") ball.comet++;
    if (ball.special === "echo") {
      ball.echo++;
      if (ball.echo % 3 === 0) { B.power += (ball.lastHit || base) * 0.5; BB.floatText(B, p.x, p.y - 22, "메아리", "#c58bff"); }
    }
    if (ball.special === "mirror" && !ball.mirrorDone && p.type !== "normal") ball.mirrorDone = true;

    // ── 속성 페그 시너지: 같은 속성 3개를 한 샷에 맞히면 발동
    if (p.type && p.type.indexOf("elem_") === 0) {
      const k = p.type.slice(5);
      B.elem[k] = (B.elem[k] || 0) + 1;
      const kname = k === "fire" ? "불" : k === "ice" ? "얼음" : "번개";
      BB.floatText(B, p.x, p.y - 20, kname + " " + B.elem[k] + "/3", k === "fire" ? "#ffb08a" : k === "ice" ? "#bff4ff" : "#fff2a8");
      if (B.elem[k] >= 3) {
        B.elem[k] = 0;
        B.elemPulse = { kind: k, t: 1 };
        B.flash = Math.max(B.flash, 0.18);
        B.shake = Math.max(B.shake, 3);
        if (k === "fire") {
          B.enemyBolt += 8;
          BB.floatText(B, B.w / 2, B.h * 0.24, "화염 공명! 전체 8 피해", "#ff9a5a", true);
        } else if (k === "ice") {
          B.enemies.forEach(e => { if (e.alive) e.timer += 1; });
          BB.floatText(B, B.w / 2, B.h * 0.24, "서리 공명! 적 행동 1샷 지연", "#9fe8ff", true);
        } else {
          const cand = B.pegs.filter(q => q.alive);
          cand.sort(() => Math.random() - 0.5).slice(0, 3).forEach(q => {
            q.alive = false; B.power += base * 0.7; B.combo++; B.hitCount++;
            B.arcs = B.arcs || []; B.arcs.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, life: 0.22 });
            BB.burst(q.x, q.y, "#ffe066", 9);
          });
          BB.floatText(B, B.w / 2, B.h * 0.24, "번개 공명! 페그 3개 파괴", "#ffe066", true);
        }
        if (BB.audio) BB.audio.level();
      }
    }

    // ── 신규 구슬 특수효과
    if (ball.special === "quake") {
      ball.quake = (ball.quake || 0) + 1;
      if (ball.quake % 4 === 0) {
        const near = B.pegs.filter(q => q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 90).slice(0, 4);
        near.forEach(q => {
          q.alive = false; B.power += base * 0.55; B.combo++; B.hitCount++;
          BB.burst(q.x, q.y, "#e8b06a", 8);
        });
        B.rings.push({ x: p.x, y: p.y, r: 6, life: 1, col: "#e8b06a", w: 4 });
        BB.floatText(B, p.x, p.y - 26, "균열! 페그 " + near.length + "개", "#ffd76a", true);
        B.shake = Math.max(B.shake, 4);
      }
    }
    if (ball.special === "prism" && p.type !== "normal") {
      B.gold += 2;
      B.power += base * 0.4;
      BB.floatText(B, p.x, p.y - 30, "프리즘 +" + Math.round(base * 0.4), "#bff4ff");
    }
    if (ball.special === "storm") {
      ball.storm = (ball.storm || 0) + 1;
      if (ball.storm % 3 === 0) {
        const cand = B.pegs.filter(q => q.alive);
        cand.sort(() => Math.random() - 0.5).slice(0, 3).forEach(q => {
          q.alive = false; B.power += base * 0.6; B.combo++; B.hitCount++;
          B.arcs = B.arcs || []; B.arcs.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, life: 0.22 });
          BB.burst(q.x, q.y, "#ffe066", 9);
        });
        BB.floatText(B, p.x, p.y - 26, "번개! 페그 3개", "#ffe066", true);
      }
    }
    // 폭풍의 눈 유물: 10콤보마다 전체 피해
    if (fx.comboBolt && B.combo % 10 === 0) {
      B.enemyBolt += fx.comboBolt;
      BB.floatText(B, B.w / 2, B.h * 0.18, "폭풍의 눈! 전체 " + fx.comboBolt + " 피해", "#9fe8ff", true);
    }

    ball.lastHit = dmg;
    B.power += dmg;
    B.lastPower = dmg;

    BB.floatText(B, p.x + rnd(-6, 6), p.y - 10, "+" + Math.round(dmg), isCrit ? "#ffd23a" : "#fff6dc", isCrit);
    BB.burst(p.x, p.y, pegColor(B, p), isCrit ? 20 : 9);
    if (isCrit) { B.flash = Math.max(B.flash, 0.28); B.shake = Math.max(B.shake, 5); }
    if (B.combo % 6 === 0) B.shake = Math.max(B.shake, 2.5);
    if (B.combo === 10 || B.combo === 20 || B.combo === 30 || B.combo === 40) {
      BB.floatText(B, B.w / 2, B.h * 0.30, B.combo + " 콤보!", "#ffcf4d", true);
      B.flash = Math.max(B.flash, 0.16);
      if (BB.audio) BB.audio.level();
    }
    if (BB.audio) BB.audio.note(B.combo, isCrit);
    return true;
  }

  function bump(G, x, y, gain) {
    G.power += gain; G.combo++;
    BB.burst(x, y, "#9fe8ff", 8);
    BB.floatText(G, x, y - 12, "+" + gain.toFixed(0), "#9fe8ff");
    if (BB.audio) BB.audio.note(G.combo);
  }

  function obstacleBreakAt(B, x, y, fx) {
    if (!fx || !fx.obstacleBreak) return;
    const cand = B.pegs.filter(q => q.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (cand && Math.hypot(cand.x - x, cand.y - y) < 72) {
      cand.alive = false; B.power += 5 + (fx.pegBonus || 0); B.combo++; B.hitCount++;
      BB.burst(cand.x, cand.y, "#ffd76a", 8);
      BB.floatText(B, cand.x, cand.y - 12, "모루!", "#ffd76a");
    }
  }

  function stepPhysics(B, dt) {
    const fx = BB.fx(BB.run);
    const balls = B.balls;
    for (const b of balls) {
      if (!b.alive) continue;
      b.vy += (640 + (B.shotTime > 2.5 ? (B.shotTime - 2.5) * 380 : 0)) * b.gmul * dt;
      // 인력 구슬: 가까운 페그 쪽으로 살짝 휘어진다
      if (b.special === "magnet") {
        let best = null, bd = 150;
        for (const p of B.pegs) { if (!p.alive) continue; const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < bd) { bd = d; best = p; } }
        if (best) {
          const sp0 = Math.hypot(b.vx, b.vy) || 1;
          const tx = best.x - b.x, ty = best.y - b.y, tl = Math.hypot(tx, ty) || 1;
          b.vx += (tx / tl) * sp0 * 1.1 * dt; b.vy += (ty / tl) * sp0 * 1.1 * dt;
        }
      }
      if (b.accelCool > 0) b.accelCool -= dt;
      if (B.shotTime > 3.2) { b.vx *= (1 - 0.18 * dt); }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 2100) { b.vx *= 2100 / sp; b.vy *= 2100 / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      // 벽
      const pad = 10;
      if (b.x < pad + b.r) { b.x = pad + b.r; b.vx = Math.abs(b.vx) * 0.94 * b.bounce; BB.burst(b.x, b.y, "#9fb8d8", 4); }
      if (b.x > B.w - pad - b.r) { b.x = B.w - pad - b.r; b.vx = -Math.abs(b.vx) * 0.94 * b.bounce; BB.burst(b.x, b.y, "#9fb8d8", 4); }
      if (b.y < 12 + b.r) { b.y = 12 + b.r; b.vy = Math.abs(b.vy) * 0.9 * b.bounce; }
      // 가속 링
      if (B.accels) for (const ar of B.accels) {
        const d = Math.hypot(b.x - ar.x, b.y - ar.y);
        if (d < ar.r + b.r && !(b.accelCool > 0)) {
          b.vx *= 1.32; b.vy *= 1.32;
          const sp2 = Math.hypot(b.vx, b.vy);
          if (sp2 > 2300) { b.vx *= 2300 / sp2; b.vy *= 2300 / sp2; }
          b.accelCool = 0.3;
          bump(B, ar.x, ar.y, 4 + (fx.obstacleDmg || 0));
          B.rings.push({ x: ar.x, y: ar.y, r: 6, life: 0.7, col: "#7ff0ff", w: 4 });
          if (BB.audio) BB.audio.warp();
        }
      }
      // 회전 막대
      for (const bar of B.bars) {
        for (let k = 0; k < bar.n; k++) {
          const t = k / (bar.n - 1) - 0.5;
          const x = bar.cx + Math.cos(bar.ang) * bar.len * t;
          const y = bar.cy + Math.sin(bar.ang) * bar.len * t;
          const d = Math.hypot(b.x - x, b.y - y);
          if (d < b.r + 7) {
            const nx = (b.x - x) / (d || 1), ny = (b.y - y) / (d || 1);
            b.x = x + nx * (b.r + 8); b.y = y + ny * (b.r + 8);
            const dot = b.vx * nx + b.vy * ny;
            b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
            b.vx *= 0.98; b.vy *= 0.98;
            bump(B, x, y, 3 + (fx.obstacleDmg || 0));
            obstacleBreakAt(B, x, y, fx);
            break;
          }
        }
      }
      // 슬링샷
      if (B.slings) for (const sl of B.slings) {
        const d = Math.hypot(b.x - sl.x, b.y - sl.y);
        if (d < b.r + sl.r) {
          const nx = (b.x - sl.x) / (d || 1), ny = (b.y - sl.y) / (d || 1);
          b.x = sl.x + nx * (b.r + sl.r + 1); b.y = sl.y + ny * (b.r + sl.r + 1);
          const dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
          b.vy = Math.min(b.vy, -430);
          b.vx += sl.side * 150;
          bump(B, sl.x, sl.y, 2 + (fx.obstacleDmg || 0));
          obstacleBreakAt(B, sl.x, sl.y, fx);
        }
      }
      // 범퍼
      for (const bp of B.bumpers) {
        const d = Math.hypot(b.x - bp.x, b.y - bp.y);
        if (d < b.r + bp.r) {
          const nx = (b.x - bp.x) / (d || 1), ny = (b.y - bp.y) / (d || 1);
          b.x = bp.x + nx * (b.r + bp.r + 1); b.y = bp.y + ny * (b.r + bp.r + 1);
          const dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
          b.vx *= 1.06; b.vy *= 1.06;
          bump(B, bp.x, bp.y, 3 + (fx.obstacleDmg || 0));
          obstacleBreakAt(B, bp.x, bp.y, fx);
        }
      }
      // 텔레포트
      for (const g of B.gates) {
        for (const [from, to] of [[g.a, g.b], [g.b, g.a]]) {
          if (Math.hypot(b.x - from.x, b.y - from.y) < 14 + b.r) {
            b.x = to.x; b.y = to.y;
            BB.burst(from.x, from.y, "#c58bff", 12); BB.burst(to.x, to.y, "#c58bff", 12);
            if (BB.audio) BB.audio.warp();
            break;
          }
        }
      }
      // 페그
      for (const p of B.pegs) {
        if (!p.alive) continue;
        const rr = b.r + p.r;
        const dx = b.x - p.x, dy = b.y - p.y;
        if (dx * dx + dy * dy < rr * rr) {
          const d = Math.hypot(dx, dy) || 1;
          const nx = dx / d, ny = dy / d;
          b.x = p.x + nx * (rr + 0.5); b.y = p.y + ny * (rr + 0.5);
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            if (b.pierce > 0) { b.pierce--; }
            else {
              b.vx -= 2 * dot * nx * 0.985 * b.bounce;
              b.vy -= 2 * dot * ny * 0.985 * b.bounce;
              b.vx *= 1.005; b.vy *= 1.005;
              b.vx += rnd(-26, 26);
            }
          }
          hitPeg(B, b, p, {});
          break;
        }
      }
      // 바닥
      if (b.y > B.h + 40) b.alive = false;
    }
    // 회수 조건
    const anyAlive = B.balls.some(b => b.alive);
    const slow = B.balls.every(b => !b.alive || (Math.hypot(b.vx, b.vy) < 34));
    if (slow) B.stuckT = (B.stuckT || 0) + dt; else B.stuckT = 0;
    if (B.stuckT > 0.55) {
      B.balls.forEach(b => { if (b.alive) { b.vy = -Math.max(180, Math.abs(b.vy)); b.vx += rnd(-70, 70); } });
      B.stuckT = 0;
    }
    if (!anyAlive || B.shotTime > 5.4) {
      B.phase = "resolve";
      B.balls.forEach(b => { b.alive = false; });
      B.flash = Math.max(B.flash, 0.14);
      if (BB.audio) BB.audio.drain();
    }
  }

  /* ------------------------------------------------ 이펙트 */
  BB.floatText = function (B, x, y, text, color, big) {
    B.floats.push({ x, y, text, color: color || "#fff", life: 0.85, vy: -46, big: !!big });
  };

  BB.burst = function (x, y, color, n) {
    const B = BB.battle; if (!B) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = rnd(30, 180);
      B.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, color, life: rnd(0.28, 0.6), max: 0.6, r: rnd(1, 3) });
    }
    if (B.particles.length > 320) B.particles.splice(0, B.particles.length - 320);
  };

  /* ------------------------------------------------ 스텝 */
  BB.step = function (dt) {
    const B = BB.battle; if (!B) return;
    if (B.hitstop > 0) { B.hitstop -= dt; dt *= 0.15; }
    // 움직이는 범퍼
    if (B.bumpers) B.bumpers.forEach(bp => {
      if (!bp.mv) return;
      const s = Math.sin((B.time || 0) * bp.mv.spd * 2 + bp.mv.ph);
      if (bp.mv.axis === "x") bp.x = bp.bx + s * bp.mv.amp; else bp.y = bp.by + s * bp.mv.amp;
    });
    if (B.phase === "aim") {
      B.time += dt;
      B.pegs.forEach(p => { if (p.born > 0) p.born = Math.max(0, p.born - dt); });
    } else if (B.phase === "fly") {
      B.shotTime += dt;
      B.time += dt;
      const n = Math.max(3, Math.min(8, Math.ceil(dt / 0.0075)));
      for (let i = 0; i < n; i++) stepPhysics(B, Math.min(dt, 0.05) / n);
      B.bars.forEach(bar => bar.ang += bar.speed * dt);
      if (B.shotTime > 0.05) B.trail.push({ x: B.balls[0].x, y: B.balls[0].y, life: 0.5 });
      if (B.trail.length > 26) B.trail.shift();
      B.trail.forEach(t => t.life -= dt);
      B.trail = B.trail.filter(t => t.life > 0);
      B.shake *= Math.pow(0.02, dt);
      if (B.phase === "resolve" && !B.ended) {
        B.ended = true;
        if (BB.hooks && BB.hooks.shotResolved) BB.hooks.shotResolved();
      }
    }
    B.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; });
    B.particles = B.particles.filter(p => p.life > 0);
    B.floats.forEach(f => { f.y += f.vy * dt; f.vy *= 0.96; f.life -= dt; });
    B.floats = B.floats.filter(f => f.life > 0);
    if (B.arcs) { B.arcs.forEach(a => a.life -= dt); B.arcs = B.arcs.filter(a => a.life > 0); }
    if (B.rings && B.rings.length) {
      B.rings.forEach(r => { r.life -= dt * 1.5; r.r += dt * 190; });
      B.rings = B.rings.filter(r => r.life > 0);
    }
    if (B.fireFlashes && B.fireFlashes.length) {
      B.fireFlashes.forEach(f => f.t -= dt * 2.4);
      B.fireFlashes = B.fireFlashes.filter(f => f.t > 0);
    }
    if (B.goldFlash > 0) B.goldFlash = Math.max(0, B.goldFlash - dt * 1.7);
    if (B.streak > 0) B.streak = Math.max(0, B.streak - dt * 2.6);
    if (B.critFx) { B.critFx.t -= dt * 1.25; if (B.critFx.t <= 0) B.critFx = null; }
    if (B.flash > 0) B.flash = Math.max(0, B.flash - dt * 2.2);
    B.pegs.forEach(p => { if (p.born > 0) p.born = Math.max(0, p.born - dt); });
  };

  /* ------------------------------------------------ 조준 예측 */
  BB.predict = function (aim) {
    const B = BB.battle; if (!B || !aim) return null;
    const fx = BB.fx(BB.run);
    const speed = (520 + 660 * aim.power) * (1 + fx.speedMul) * (B.ballSpeedMul || 1);
    let x = B.launcher.x, y = B.launcher.y - 4;
    let vx = aim.dx * speed, vy = aim.dy * speed;
    const pts = [{ x, y }];
    let firstHit = null, bounces = 0;
    const maxBounces = 1 + (fx.predict || 0);
    let t = 0, dt = 1 / 90;
    while (t < 2.4 && bounces <= maxBounces) {
      t += dt;
      vy += 640 * dt;
      x += vx * dt; y += vy * dt;
      if (x < 18) { x = 18; vx = Math.abs(vx) * 0.94; bounces++; break; }
      if (x > B.w - 18) { x = B.w - 18; vx = -Math.abs(vx) * 0.94; bounces++; break; }
      if (y < 20) { y = 20; vy = Math.abs(vy) * 0.9; bounces++; break; }
      let hit = null;
      for (const p of B.pegs) {
        if (!p.alive) continue;
        if (Math.hypot(x - p.x, y - p.y) < 8 + p.r) { hit = p; break; }
      }
      if (hit) {
        if (!firstHit) firstHit = hit;
        if (bounces >= maxBounces) break;
        const dx = x - hit.x, dy = y - hit.y, d = Math.hypot(dx, dy) || 1;
        const nx = dx / d, ny = dy / d, dot = vx * nx + vy * ny;
        vx -= 2 * dot * nx * 0.9; vy -= 2 * dot * ny * 0.9;
        x = hit.x + nx * (8 + hit.r + 1); y = hit.y + ny * (8 + hit.r + 1);
        bounces++;
      }
      if (y > B.h + 10) break;
      if (pts.length < 2 || Math.hypot(x - pts[pts.length - 1].x, y - pts[pts.length - 1].y) > 11) pts.push({ x, y });
    }
    return { pts, firstHit };
  };

  /* ------------------------------------------------ 보드 렌더 */
  function S0time() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }
  function drawPeg(ctx, B, p) {
    if (!p.alive) return;
    const c = pegColor(B, p);
    const pulse = p.born > 0 ? 1 + p.born * 0.7 : 1;
    const r = p.r * pulse;
    ctx.save();
    ctx.translate(p.x, p.y);
    // glow
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    if (p.type === "normal") {
      // 보석(다이아) 형태
      ctx.fillStyle = "rgba(26,18,42,0.95)";
      ctx.beginPath(); ctx.moveTo(0, -r - 2); ctx.lineTo(r + 2, 0); ctx.lineTo(0, r + 2); ctx.lineTo(-r - 2, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath(); ctx.moveTo(0, -r + 1); ctx.lineTo(r * 0.45, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath(); ctx.moveTo(0, r - 1); ctx.lineTo(r * 0.55, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(26,18,42,0.95)";
      ctx.beginPath(); ctx.arc(0, 0, r + 1.6, 0, TAU); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, 0, r + 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.34, r * 0.38, 0, TAU); ctx.fill();
    }
    ctx.restore();
    if (p.type !== "normal") {
      const ic = { crit: "ball_light", refresh: "r_leaf", bomb: "r_bomb", shield: "ball_shield", coin: "ball_coin", crystal: "r_crystal", lava: "ball_flame",
        elem_fire: "ball_flame", elem_ice: "ball_frost", elem_thunder: "ball_chain" }[p.type];
      const im = BB.img(ic);
      if (im && im.complete && im.naturalWidth) {
        const s = 15;
        ctx.drawImage(im, p.x - s / 2, p.y - s / 2, s, s);
      }
      if (p.type === "bomb") {
        ctx.fillStyle = "#fff";
        ctx.font = "bold 8px Galmuri11, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(p.hp), p.x, p.y - 9);
      }
    }
  }

  BB.drawBoard = function (ctx, dt) {
    const B = BB.battle; if (!B) return;
    const w = B.w, h = B.h;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    const sh = B.shake;
    if (sh > 0.2) ctx.translate(rnd(-sh, sh), rnd(-sh, sh));
    // 배경
    const tex = BB.img("tex_" + BB.ZONES[B.zone].key);
    if (tex && tex.complete) ctx.drawImage(tex, 0, 0, w, h);
    else { ctx.fillStyle = "#22203f"; ctx.fillRect(0, 0, w, h); }

    // 하단 발사대
    ctx.fillStyle = "rgba(10,8,24,0.55)";
    ctx.beginPath();
    ctx.moveTo(0, h - 78); ctx.quadraticCurveTo(w / 2, h - 112, w, h - 78);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    // 발사대 그림자
    const L = B.launcher;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.ellipse(L.x, L.y + 16, 34, 8, 0, 0, TAU); ctx.fill();

    // 텔레포트 게이트
    B.gates.forEach(g => {
      [g.a, g.b].forEach((p, i) => {
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.strokeStyle = "rgba(197,139,255,0.9)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
        ctx.strokeStyle = "rgba(197,139,255,0.4)";
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke();
        ctx.fillStyle = "rgba(197,139,255,0.18)";
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill();
        ctx.restore();
      });
    });

    // 회전 막대
    B.bars.forEach(bar => {
      for (let k = 0; k < bar.n; k++) {
        const t = k / (bar.n - 1) - 0.5;
        const x = bar.cx + Math.cos(bar.ang) * bar.len * t;
        const y = bar.cy + Math.sin(bar.ang) * bar.len * t;
        ctx.fillStyle = "rgba(20,14,30,0.85)";
        ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = "#d8a13c";
        ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.beginPath(); ctx.arc(x - 2, y - 2, 2.4, 0, TAU); ctx.fill();
      }
    });

    // 슬링샷
    if (B.slings) B.slings.forEach(sl => {
      ctx.save(); ctx.translate(sl.x, sl.y);
      const dir = sl.side;
      ctx.fillStyle = "rgba(18,12,30,0.95)";
      ctx.beginPath(); ctx.arc(0, 0, sl.r + 2, 0, TAU); ctx.fill();
      ctx.fillStyle = "#e8a62a";
      ctx.beginPath(); ctx.arc(0, 0, sl.r, 0, TAU); ctx.fill();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath(); ctx.arc(-2, -2, sl.r - 5, 0, TAU); ctx.fill();
      ctx.fillStyle = "#8a5a1a";
      ctx.beginPath();
      ctx.moveTo(dir * 7, -8); ctx.lineTo(dir * -3, 0); ctx.lineTo(dir * 7, 8);
      ctx.lineTo(dir * 3, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
    // 페그
    B.pegs.forEach(p => drawPeg(ctx, B, p));

    // 범퍼
    B.bumpers.forEach(bp => {
      ctx.save(); ctx.translate(bp.x, bp.y);
      const pu = 0.5 + Math.sin(S0time() * 3 + bp.x) * 0.5;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#ffcf4d";
      ctx.beginPath(); ctx.arc(0, 0, bp.r + 8, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      // 도넛형 범퍼: 구슬과 헷갈리지 않게
      ctx.fillStyle = "rgba(18,12,30,0.95)";
      ctx.beginPath(); ctx.arc(0, 0, bp.r + 2, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#e8a62a"; ctx.lineWidth = bp.r * 0.62;
      ctx.beginPath(); ctx.arc(0, 0, bp.r - 2, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "#ffe066"; ctx.lineWidth = bp.r * 0.3;
      ctx.beginPath(); ctx.arc(0, 0, bp.r - 2, 0, TAU); ctx.stroke();
      ctx.fillStyle = "rgba(30,20,50,0.9)";
      ctx.beginPath(); ctx.arc(0, 0, bp.r * 0.36, 0, TAU); ctx.fill();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath(); ctx.arc(0, 0, 2 + pu * 1.6, 0, TAU); ctx.fill();
      ctx.restore();
    });


    // 가속 링: 통과하면 빨라지는 청록 고리
    if (B.accels) B.accels.forEach(ar => {
      ctx.save();
      ctx.translate(ar.x, ar.y);
      const t = S0time();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#7ff0ff";
      ctx.beginPath(); ctx.arc(0, 0, ar.r + 5, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(20,14,34,.9)"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, ar.r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "#6fe3ff"; ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.arc(0, 0, ar.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(200,250,255,.9)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, ar.r - 4, 0, TAU); ctx.stroke();
      // 안쪽 화살표
      ctx.fillStyle = "rgba(190,245,255,.9)";
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 1); ctx.lineTo(-4.5, 1); ctx.closePath(); ctx.fill();
      ctx.restore();
    });

    // 파티클
    B.particles.forEach(p => {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    });
    ctx.globalAlpha = 1;

    // 번개 아크
    if (B.arcs) B.arcs.forEach(a => {
      ctx.strokeStyle = "rgba(255,235,120," + clamp(a.life / 0.22, 0, 1) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      const mx = (a.x1 + a.x2) / 2 + rnd(-6, 6), my = (a.y1 + a.y2) / 2 + rnd(-6, 6);
      ctx.quadraticCurveTo(mx, my, a.x2, a.y2);
      ctx.stroke();
    });

    // 화염 폭발 섬광 (충격파 링 아래 깔리는 빛)
    if (B.fireFlashes && B.fireFlashes.length) B.fireFlashes.forEach(f => {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const rr = 46 * (1.25 - f.t * 0.35);
      const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, rr);
      g.addColorStop(0, "rgba(255,245,190," + (f.t * 0.75) + ")");
      g.addColorStop(0.4, "rgba(255,150,50," + (f.t * 0.5) + ")");
      g.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, TAU); ctx.fill();
      ctx.restore();
    });

    // 충격파 링 (치명타 · 폭탄)
    if (B.rings && B.rings.length) B.rings.forEach(r => {
      const a = clamp(r.life, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = r.col;
      ctx.lineWidth = Math.max(1, r.w * a);
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
      ctx.globalAlpha = a * 0.35;
      ctx.lineWidth = Math.max(1, r.w * a * 2.4);
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r * 0.82, 0, TAU); ctx.stroke();
      ctx.restore();
    });

    // 조준선
    if (B.phase === "aim" && B.aim) {
      const pr = BB.predict(B.aim);
      if (pr) {
        pr.pts.forEach((pt, i) => {
          const a = 0.75 * (1 - i / pr.pts.length);
          ctx.globalAlpha = a;
          ctx.fillStyle = i === 0 ? "#ffffff" : "#ffe9a8";
          const s = i === 0 ? 4 : 3.2;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, s, 0, TAU); ctx.fill();
        });
        ctx.globalAlpha = 1;
        if (pr.firstHit) {
          ctx.strokeStyle = "rgba(255,230,150,0.95)";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(pr.firstHit.x, pr.firstHit.y, 13, 0, TAU); ctx.stroke();
          ctx.strokeStyle = "rgba(255,230,150,0.35)";
          ctx.beginPath(); ctx.arc(pr.firstHit.x, pr.firstHit.y, 17, 0, TAU); ctx.stroke();
        }
      }
      // 고스트 볼
      const back = Math.min(46, 16 + B.aim.power * 34);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = BB.currentBall() ? BB.BALL[BB.currentBall().id].color : "#7ee0ff";
      ctx.beginPath(); ctx.arc(L.x - B.aim.dx * back, L.y - B.aim.dy * back, 8, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(L.x - B.aim.dx * back, L.y - B.aim.dy * back, 8, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      // 파워 게이지
      const pw = B.aim.power;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(L.x - 46, L.y + 26, 92, 8);
      ctx.fillStyle = pw > 0.8 ? "#ffd23a" : "#7ee0ff";
      ctx.fillRect(L.x - 45, L.y + 27, 90 * pw, 6);
    } else if (B.phase === "aim") {
      // 기본 안내: 발사대 위 점선 화살표
      const t = performance.now() / 500;
      ctx.globalAlpha = 0.55 + Math.sin(t) * 0.2;
      ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.moveTo(L.x, L.y - 30); ctx.lineTo(L.x, L.y - 86); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(L.x - 7, L.y - 78); ctx.lineTo(L.x, L.y - 90); ctx.lineTo(L.x + 7, L.y - 78); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 발사대 본체
    ctx.save(); ctx.translate(L.x, L.y);
    ctx.fillStyle = "#3a2a5e";
    ctx.beginPath(); ctx.moveTo(-26, 20); ctx.lineTo(-14, -10); ctx.lineTo(-7, -10); ctx.lineTo(-12, 20); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, 20); ctx.lineTo(14, -10); ctx.lineTo(7, -10); ctx.lineTo(12, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6b4bd8";
    ctx.fillRect(-30, 18, 60, 8);
    ctx.fillStyle = "#ffcf4d";
    ctx.fillRect(-8, 18, 16, 8);
    ctx.restore();

    // 구슬 궤적
    if (B.phase === "fly") {
      B.trail.forEach(t => {
        ctx.globalAlpha = clamp(t.life / 0.5, 0, 1) * 0.26;
        ctx.fillStyle = "#ffe9a8";
        ctx.beginPath(); ctx.arc(t.x, t.y, 3.4, 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // 구슬
    B.balls.forEach(b => {
      if (!b.alive) return;
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = b.color || "#7ee0ff";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = b.color || "#7ee0ff";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.38, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(24,18,40,0.9)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, TAU); ctx.stroke();
    });

    // 떠오르는 숫자
    B.floats.forEach(f => {
      const a = clamp(f.life / 0.85, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = (f.big ? "bold 17px" : "bold 13px") + " Galmuri11, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(20,12,34,0.9)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    // 보드 전체 황금빛 플래시 (치명타)
    if (B.goldFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const gf = B.goldFlash;
      const g = ctx.createRadialGradient(w / 2, h * 0.42, 8, w / 2, h * 0.42, w * 0.95);
      g.addColorStop(0, "rgba(255,236,160," + (gf * 0.42) + ")");
      g.addColorStop(0.55, "rgba(255,190,70," + (gf * 0.22) + ")");
      g.addColorStop(1, "rgba(255,150,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // 대각선 빛줄기
      if (B.streak > 0) {
        ctx.globalAlpha = Math.min(1, B.streak) * 0.32;
        ctx.translate(w / 2, h / 2); ctx.rotate(-0.5);
        const sg = ctx.createLinearGradient(-w, 0, w, 0);
        sg.addColorStop(0, "rgba(255,240,180,0)");
        sg.addColorStop(0.38, "rgba(255,240,190,0.25)");
        sg.addColorStop(0.5, "rgba(255,250,220,0.9)");
        sg.addColorStop(0.62, "rgba(255,240,190,0.25)");
        sg.addColorStop(1, "rgba(255,240,180,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(-w, -22, w * 2, 44);
      }
      ctx.restore();
    }

    // 치명타 위력 배율 (×2!) — 보드 위에 크게
    if (B.critFx) {
      const t = clamp(B.critFx.t, 0, 1);
      const grow = 1.35 - 0.35 * t;
      const pop = t > 0.82 ? 1 + (t - 0.82) * 2.2 : 1;
      const y = B.critFx.y - 6 - (1 - t) * 16;
      ctx.save();
      ctx.translate(B.critFx.x, y);
      ctx.scale(grow * pop, grow * pop);
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.textAlign = "center";
      ctx.font = "bold 26px Galmuri11, sans-serif";
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(70,36,8,0.95)";
      const mulTxt = "×" + (B.critFx.mul % 1 ? B.critFx.mul.toFixed(1) : B.critFx.mul) + "!";
      ctx.strokeText(mulTxt, 0, 0);
      const cg = ctx.createLinearGradient(0, -18, 0, 8);
      cg.addColorStop(0, "#fffbe0"); cg.addColorStop(0.5, "#ffe066"); cg.addColorStop(1, "#ffab2a");
      ctx.fillStyle = cg;
      ctx.fillText(mulTxt, 0, 0);
      ctx.restore();
    }

    // 속성 시너지 게이지 (보드 좌상단)
    if (B.elem) {
      const keys = [["fire", "#ff7a3a", "ball_flame"], ["ice", "#8fe8ff", "ball_frost"], ["thunder", "#ffe066", "ball_chain"]];
      keys.forEach(([k, c, ic], i) => {
        const n = Math.min(2, B.elem[k] || 0);
        const x = 7 + i * 33, y = 7;
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "rgba(12,8,24,.72)";
        ctx.fillRect(x, y, 30, 18);
        ctx.strokeStyle = n >= 2 ? c : "rgba(110,90,160,.8)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, 29, 17);
        const im = BB.img(ic);
        if (im && im.complete && im.naturalWidth) ctx.drawImage(im, x + 2, y + 3, 12, 12);
        ctx.fillStyle = n >= 2 ? c : "#cbb8ff";
        ctx.font = "bold 9px Galmuri11, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(n + "/3", x + 15, y + 13);
        ctx.restore();
      });
      if (B.elemPulse) {
        const p = B.elemPulse;
        const c = p.kind === "fire" ? "#ff7a3a" : p.kind === "ice" ? "#8fe8ff" : "#ffe066";
        ctx.save();
        ctx.globalAlpha = clamp(p.t, 0, 1) * 0.8;
        ctx.strokeStyle = c; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(w / 2, h * 0.45, (1 - p.t) * w * 0.5 + 20, 0, TAU); ctx.stroke();
        ctx.restore();
        p.t -= 0.018 * dt * 60;
        if (p.t <= 0) B.elemPulse = null;
      }
    }

    // 보스 기믹 표시
    if (B.gimmickBurst > 0) {
      ctx.globalAlpha = B.gimmickBurst;
      ctx.strokeStyle = "#bff4ff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, (1 - B.gimmickBurst) * w * 0.7, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      B.gimmickBurst -= 0.02 * dt * 60;
    }
    // 화면 플래시
    if (B.flash > 0) {
      ctx.fillStyle = "rgba(255,250,220," + B.flash + ")";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  };

  BB.currentBall = function () {
    const run = BB.run; if (!run) return null;
    return run.balls[run.ballSel || 0] || run.balls[0];
  };

  BB.nextShot = function () {
    const B = BB.battle; if (!B) return;
    B.phase = "aim"; B.ended = false; B.balls = []; B.aim = null;
    B.shotTime = 0; B.power = 0; B.shieldGain = 0; B.gold = 0; B.combo = 0;
    B.stuckT = 0; B.trail = [];
    B.elem = { ice: 0, fire: 0, thunder: 0 }; B.elemPulse = null; B.enemyBolt = 0;
    B.pegs.forEach(p => { if (p.born > 0) p.born = Math.max(0, p.born - 0.1); });
    // 페그는 샷마다 다시 자란다 (보드가 비어 보이지 않게)
    B.pegs.forEach(p => {
      if (!p.alive) { p.alive = true; p.born = 0.5; }
      p.hp = p.type === "bomb" || p.type === "crystal" ? 2 : 1;
    });
  };
})();
