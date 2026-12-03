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
