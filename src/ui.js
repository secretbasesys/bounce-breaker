/* 바운스 브레이커 — UI */
(function () {
  const BB = window.BB;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const url = n => (window.BB_ASSETS && window.BB_ASSETS[n]) || ("assets/" + n + ".webp");
  const ico = (n, c) => `<img src="${url(n)}" class="${c || ""}" alt="">`;
  const clamp = BB.clamp, rnd = BB.rnd, pick = BB.pick;
  const wait = ms => new Promise(r => setTimeout(r, Math.max(16, ms / (S.speed || 1))));
  const buzz = p => { try { if (navigator.vibrate && !BB.audio.isMuted()) navigator.vibrate(p); } catch (e) {} };

  const S = {
    screen: "title", speed: 1, busy: false, battle: null, arena: null, board: null,
    ctxA: null, ctxB: null, raf: 0, last: 0, guideShown: false, arenaFloats: [], proj: null,
    atkFx: [], reticle: 0, meta: null, selHero: "lumi", dailyMode: false, time: 0
  };
  window.BBUI = S;

  /* ---------------------------------------------------------- 저장 */
  const SAVE_KEY = "bb_save_v1", META_KEY = "bb_meta_v1";
  function loadMeta() {
    try { S.meta = JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { S.meta = {}; }
    S.meta.asc = S.meta.asc || 0;
    S.meta.clears = S.meta.clears || 0;
    S.meta.daily = S.meta.daily || {};
    S.meta.seen = S.meta.seen || {};
    S.meta.help = !!S.meta.help;
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(S.meta)); } catch (e) {} }
  function saveRun() {
    if (!BB.run || BB.run.over) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} return; }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ run: BB.run, t: Date.now() }));
    } catch (e) {}
  }
  function loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (d && d.run && d.run.hp > 0) return d.run;
    } catch (e) {}
    return null;
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  /* ---------------------------------------------------------- 공용 */
  function setScreen(html) {
    $("#screen").innerHTML = html;
  }
  function toast(msg, ms) {
    const t = $("#toast");
    t.innerHTML = msg;
    t.classList.add("on");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("on"), ms || 1900);
  }
  function openModal(html, opts) {
    opts = opts || {};
    const m = $("#modal");
    m.innerHTML = `<div class="modal">${html}</div>`;
    m.hidden = false;
    m.onclick = e => { if (e.target === m && opts.dismiss) { closeModal(); opts.dismiss(); } };
    const c = m.querySelector("[data-close]");
    if (c) c.onclick = () => { closeModal(); if (opts.onClose) opts.onClose(); };
    return m;
  }
  function closeModal() { const m = $("#modal"); m.hidden = true; m.innerHTML = ""; m.onclick = null; }
  function iconsRow(relics) {
    return relics.map(id => BB.RELIC[id] ? ico(BB.RELIC[id].icon) : "").join("");
  }
  BB.hpPct = () => BB.run ? clamp(BB.run.hp / BB.run.maxHp, 0, 1) : 0;

  /* ---------------------------------------------------------- 타이틀 */
  function localDay() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function titleScreen() {
    S.screen = "title";
    stopLoop();
    const save = loadSave();
    const daily = new Date();
    const dailyKey = localDay();
    const dailyHero = BB.HEROES[(daily.getDate() + daily.getMonth()) % 4];
    const dailyDone = S.meta.daily[dailyKey];
    const deco = Array.from({ length: 14 }).map((_, i) => {
      const c = ["#8fe8ff", "#ffe066", "#ff8fc7", "#8ff2b0", "#c58bff"][i % 5];
      const x = (i * 137) % 100, y = 6 + (i * 53) % 60, d = (i % 5) * 0.4;
      return `<i style="left:${x}%;top:${y}%;background:${c};box-shadow:0 0 10px ${c};animation-delay:${d}s;width:${6 + (i % 3) * 3}px;height:${6 + (i % 3) * 3}px"></i>`;
    }).join("");
    const html = `
      <section class="screen title">
        <div class="bg" style="background-image:url('${url("bg_title")}')"></div>
        <div class="veil"></div>
        <div class="pegs-deco">${deco}</div>
        <div class="content">
          <div class="logo">
            <span class="star a"></span><span class="star b"></span>
            <div class="sub">별빛 연금 던전</div>
            <h1>바운스<br><span class="accent">브레이커</span></h1>
            <div class="en">BOUNCE BREAKER · PACHINKO DUNGEON</div>
            <div class="tagline">구슬을 튕겨 페그를 맞히고, 모은 힘으로 몬스터를 쓰러뜨려라!</div>
          </div>
          <div class="spacer"></div>
          <div class="menu">
            <button class="btn gold" data-act="new">모험 시작</button>
            ${save ? `<button class="btn purple" data-act="continue">이어하기 <span style="font-size:10px;opacity:.8">${save.hero.name} · ${BB.ZONES[save.zone].name}</span></button>` : ""}
            <button class="btn teal" data-act="daily">오늘의 시련<span class="sub2">${dailyHero.name} · 적 체력 +25% · 시작 유물 1개</span></button>
            ${S.meta.clears > 0 ? `<button class="btn purple" data-act="endless" style="flex-direction:column;align-items:center;line-height:1.1">끝없는 심연<span class="sub2">3구역 이후 계속 · 최고 ${(S.meta.endlessBest || 0)}층</span></button>` : ""}
            <div class="daily-note">${dailyDone ? `오늘 기록: ${dailyDone.zone + 1}구역 · ${dailyDone.score}점` : "매일 다른 영웅과 유물로 도전해요"}</div>
            <div style="display:flex;gap:7px">
              <button class="btn ghost small" style="flex:1" data-act="codex">도감</button>
              <button class="btn ghost small" style="flex:1" data-act="help">도움말</button>
              <button class="btn ghost small" data-act="mute">${BB.audio.isMuted() ? "소리 끔" : "소리 켬"}</button>
            </div>
          </div>
          <div class="foot">v${BB.VERSION.replace("v", "")} · ${S.meta.clears > 0 ? "클리어 " + S.meta.clears + "회 · 승천 " + S.meta.asc : "첫 클리어에 승천이 열려요"}</div>
        </div>
      </section>`;
    setScreen(html);
    $("#screen").querySelectorAll("[data-act]").forEach(b => b.onclick = () => {
      BB.audio.unlock(); BB.audio.click();
      const a = b.dataset.act;
      if (a === "new") { S.mode = null; heroSelect(); }
      else if (a === "continue") { const run = loadSave(); if (run) { BB.run = run; BB.run.hero = BB.HEROES.find(h => h.id === run.heroId) || BB.HEROES[0]; showMap(); } }
      else if (a === "daily") startDaily(dailyHero);
      else if (a === "endless") { S.mode = "endless"; heroSelect(); }
      else if (a === "codex") codexModal();
      else if (a === "help") helpModal();
      else if (a === "mute") { BB.audio.setMute(!BB.audio.isMuted()); titleScreen(); }
    });
  }

  /* ---------------------------------------------------------- 영웅 선택 */
  function heroSelect() {
    S.screen = "hero";
    const asc = S.meta.asc || 0;
    const cards = BB.HEROES.map(h => `
      <button class="hero-card ${S.selHero === h.id ? "sel" : ""}" data-hero="${h.id}">
        <div class="spr">${ico(h.sprite)}</div>
        <div class="nm">${h.name}</div>
        <div class="tt">${h.title}</div>
        <div class="ps"><b style="color:#ffe066">${h.passive}</b> — ${h.passiveDesc}</div>
        <div class="hp">${ico("r_heart")} ${h.hp}</div>
        <div class="balls">${h.balls.map(b => ico(BB.BALL[b].icon)).join("")}</div>
      </button>`).join("");
    setScreen(`
      <section class="screen scroll hero-pick">
        <div class="top"><button class="btn ghost small" data-act="back">←</button><h2>${S.mode === "endless" ? "끝없는 심연 · 영웅 선택" : "영웅 선택"}</h2></div>
        <div class="hero-cards">${cards}</div>
        <div class="asc-row">
          <span>승천</span>
          <select id="ascSel">
            ${BB.ASC.map(a => `<option value="${a.lv}" ${a.lv === asc ? "selected" : ""} ${a.lv > (S.meta.asc || 0) ? "disabled" : ""}>${a.lv} · ${a.name}${a.lv > (S.meta.asc || 0) ? " (잠김)" : ""}</option>`).join("")}
          </select>
        </div>
        <div class="asc-row" id="ascDesc" style="padding-top:0">${BB.ASC[asc].desc}</div>
        <div class="spacer"></div>
        <div class="cta">
          <button class="btn gold wide" data-act="go" style="font-size:17px">${S.mode === "endless" ? "심연에 들어간다" : "던전에 들어간다"}</button>
        </div>
      </section>`);
    const scr = $("#screen");
    scr.querySelectorAll("[data-hero]").forEach(b => b.onclick = () => { S.selHero = b.dataset.hero; BB.audio.click(); heroSelect(); });
    scr.querySelector('[data-act="back"]').onclick = () => titleScreen();
    const sel = scr.querySelector("#ascSel");
    sel.onchange = () => { scr.querySelector("#ascDesc").innerHTML = BB.ASC[+sel.value].desc; };
    scr.querySelector('[data-act="go"]').onclick = () => {
      BB.audio.unlock(); BB.audio.click();
      if (S.mode === "endless") {
        const hero = BB.HEROES.find(h => h.id === S.selHero) || BB.HEROES[0];
        S.mode = null;
        startEndless(hero, +sel.value);
      } else startRun(S.selHero, { asc: +sel.value });
    };
  }

  function startRun(heroId, opts) {
    S.dailyMode = !!(opts && opts.daily);
    BB.run = BB.newRun(heroId, opts || {});
    BB.makeMap(BB.run);
    BB.run.map.r = -1;
    saveRun();
    showMap();
    if (!S.meta.help) { S.meta.help = true; saveMeta(); }
  }

  function startEndless(hero, asc) {
    startRun(hero.id, { asc: (asc != null ? asc : (S.meta.asc || 0)), endless: true });
    toast("끝없는 심연 — 층마다 적이 강해집니다", 2200);
  }

  function startDaily(hero) {
    const key = localDay();
    const seed = key.split("-").join("") | 0;
    const relic = BB.RELICS[seed % BB.RELICS.length].id;
    startRun(hero.id, { asc: 2, daily: key, relics: [relic] });
    S.dailyMode = true;
    toast("오늘의 시련 — 적 체력 +25% · 시작 유물 " + BB.RELIC[relic].name, 2600);
    BB.run.dailyMul = 1.25;
    saveRun();
  }

  /* ---------------------------------------------------------- 지도 */
  function showMap() {
    const run = BB.run;
    if (!run) return titleScreen();
    S.screen = "map";
    stopLoop();
    closeModal();
    BB.battle = null;
    const z = BB.ZONES[run.zone];
    const map = run.map;
    const rows = map.zones[run.zone];
    const nextRow = map.r + 1;
    const nodeIcon = { battle: "n_battle", elite: "n_elite", shop: "n_shop", camp: "n_camp", event: "n_event", treasure: "n_treasure", boss: "n_boss" };
    const nodeName = { battle: "전투", elite: "정예", shop: "상점", camp: "모닥불", event: "사건", treasure: "보물", boss: "보스" };
    const rowsHtml = rows.map((row, ri) => {
      const nodes = row.nodes.map((n, ci) => {
        const isNext = ri === nextRow;
        const isCur = ri === map.r;
        const cls = n.done ? "done" : (isNext ? "avail" : (isCur ? "cur" : ""));
        return `<button class="node ${cls}" data-row="${ri}" data-col="${ci}" ${isNext ? "" : "disabled"}>
          <span class="nicon">${ico(nodeIcon[n.type], "nodeimg")}</span>
          <span class="nname">${nodeName[n.type]}</span>
        </button>`;
      }).join("");
      return `<div class="map-row ${ri === 5 ? "last" : ""}" style="--i:${ri}"><div class="link"></div>${nodes}</div>`;
    }).join("");
    const dots = BB.ZONES.map((zz, i) => `<span class="zone-dot ${i === run.zone ? "on" : (i < run.zone ? "done" : "")}"></span>`).join("");
    const depthChip = run.endless ? `<span class="chip" style="border-color:#c58bff;color:#e4d1ff">심연 ${run.depth + 1}층</span>` : "";
    setScreen(`
      <section class="screen map-scr">
        <div class="map-bg" style="background-image:url('${url("bg_map")}')"></div>
        <div class="map-veil"></div>
        <div class="map-body">
          <div class="map-head">
            <div class="zrow"><h2 style="--z:${z.accent}">${run.endless ? "심연 " + (run.depth + 1) + "층 · " : ""}${!run.endless ? run.zone + 1 + "구역 · " : ""}${z.name}</h2><span class="chip">${run.asc > 0 ? "승천 " + run.asc : "일반"}</span><span class="zones">${dots}</span></div>
            <div class="zsub">${z.desc}</div>
            <div class="stats">
              <span class="chip">${ico("r_heart")} ${run.hp}/${run.maxHp}</span>
              <span class="chip">${ico("ball_shield")} ${run.shield}</span>
              <span class="chip gold">${ico("r_coin")} ${run.gold}</span>
              <span class="chip">구슬 ${run.balls.length}</span>
              ${depthChip}
              <span style="flex:1"></span>
            </div>
          </div>
          <div class="map-panel"><div class="map-rows">${rowsHtml}</div></div>
          <div class="map-foot">
            <div class="relic-strip">${iconsRow(run.relics) || `<span style="font-size:9px;color:#8d7fae">유물 없음</span>`}</div>
            <button class="btn ghost small" data-act="codex">도감</button>
            <button class="btn ghost small" data-act="pause">메뉴</button>
          </div>
        </div>
      </section>`);
    const scr = $("#screen");
    scr.querySelectorAll(".node.avail").forEach(b => b.onclick = () => {
      BB.audio.click();
      enterNode(+b.dataset.row, +b.dataset.col);
    });
    scr.querySelector('[data-act="codex"]').onclick = codexModal;
    scr.querySelector('[data-act="pause"]').onclick = pauseModal;
    BB.audio.startBgm();
  }

  function enterNode(row, col) {
    const run = BB.run;
    const node = run.map.zones[run.zone][row].nodes[col];
    run.pending = { row, col, type: node.type };
    saveRun();
    if (node.type === "battle" || node.type === "elite" || node.type === "boss") startBattle(node.type);
    else if (node.type === "shop") shopModal();
    else if (node.type === "camp") campModal();
    else if (node.type === "event") eventModal();
    else if (node.type === "treasure") treasureModal();
  }

  function completeNode() {
    const run = BB.run;
    if (!run.pending) return;
    const p = run.pending;
    const node = run.map.zones[run.zone][p.row].nodes[p.col];
    node.done = true;
    run.map.r = p.row;
    run.pending = null;
    saveRun();
    if (p.type === "boss") {
      if (run.endless) return endlessNext();
      if (run.zone >= 2) return victoryScreen();
      run.zone++;
      run.map.r = -1;
      const heal = Math.round(run.maxHp * 0.3);
      run.hp = Math.min(run.maxHp, run.hp + heal);
      BB.gainGold(run, 30);
      saveRun();
      openModal(`
        <div class="mhead"><h3>${BB.ZONES[run.zone].name} 도착</h3></div>
        <div class="mbody">
          <div class="mart" style="background-image:url('${url(BB.ZONES[run.zone].bg)}')"></div>
          <p>구역을 넘었다. 체력 <b>+${heal}</b>, 골드 <b>+30</b>을 얻었다.</p>
          <p style="color:#cbb8ff">${BB.ZONES[run.zone].desc}</p>
        </div>
        <div class="mfoot"><button class="btn gold wide" data-close>다음 구역으로</button></div>`, { onClose: showMap });
      BB.audio.win();
      return;
    }
    showMap();
  }

  function endlessNext() {
    const run = BB.run;
    run.depth = (run.depth || 0) + 1;
    run.endlessMul = 1 + 0.22 * run.depth;
    run.zone = 0;
    BB.makeMap(run);
    run.map.r = -1;
    const heal = Math.round(run.maxHp * 0.25);
    run.hp = Math.min(run.maxHp, run.hp + heal);
    BB.gainGold(run, 40);
    if ((S.meta.endlessBest || 0) < run.depth) { S.meta.endlessBest = run.depth; }
    saveMeta(); saveRun();
    openModal(`
      <div class="mhead"><h3>심연 ${run.depth}층 돌파</h3></div>
      <div class="mbody">
        <div class="mart" style="background-image:url('${url("bg_ending")}')"></div>
        <p>더 깊은 어둠이 열렸다. 체력 <b>+${heal}</b>, 골드 <b>+40</b>을 얻었다.</p>
        <p style="color:#cbb8ff">심연 ${run.depth + 1}층 — 적 체력 +${Math.round((run.endlessMul - 1) * 100)}%, 보스가 광폭해진다.</p>
        <div class="result"><div class="stats"><span class="chip">최고 ${S.meta.endlessBest}층</span><span class="chip">샷 ${run.stats.shots}</span><span class="chip">처치 ${run.stats.kills}</span></div></div>
      </div>
      <div class="mfoot"><button class="btn gold wide" data-close>${run.depth + 1}층으로</button></div>`, { onClose: showMap });
    BB.audio.win();
  }

  /* ---------------------------------------------------------- 전투 준비 */
  function startBattle(type) {
    const run = BB.run;
    const z = BB.ZONES[run.zone];
    const rect = { w: 360, h: 440 };
    const B = BB.makeBattle({
      zone: run.zone, boss: type === "boss", elite: type === "elite",
      w: rect.w, h: rect.h,
      hpMul: run.dailyMul || (run.daily ? 1.25 : 1),
      variant: (run.asc >= 4) || (run.endless && (type === "boss" || (run.depth || 0) >= 1))
    });
    B.kind = type;
    S.dailyMode = !!run.dailyMul;
    if (type === "boss") run.shield += BB.fx(run).bossShield || 0;
    if (BB.fx(run).battleHeal) { run.hp = Math.min(run.maxHp, run.hp + BB.fx(run).battleHeal); }
    S.guideShown = false;
    S.speed = 1;
    S.arenaFloats = []; S.proj = null; S.atkFx = [];
    BattleUI();
    BB.audio.startBgm(true);
  }

  function BattleUI() {
    S.screen = "battle";
    const run = BB.run, B = BB.battle, z = BB.ZONES[run.zone];
    setScreen(`
      <section class="screen battle">
        <div class="hud">
          <div class="zone">${run.endless ? `<b>심연 ${run.depth + 1}층</b> · ` : `<b>${run.zone + 1}구역</b> · `}${B.kind === "boss" ? "보스" : B.kind === "elite" ? "정예" : (run.pending ? run.pending.row + 1 : 1) + "층"}</div>
          <div class="hp-wrap"><div class="hpbar"><i id="hpFill"></i><span id="hpTxt"></span></div></div>
          <div class="stat" id="shieldStat">${ico("ball_shield")}<span>0</span></div>
          <div class="stat" id="goldStat">${ico("r_coin")}<span>0</span></div>
          <button class="iconb" id="codexBtn">${ico("r_book")}</button>
          <button class="iconb" data-act="pause">Ⅱ</button>
        </div>
        <div class="arena">
          <canvas id="cvArena"></canvas>
          <div class="hint-target" id="hintTarget" style="display:none">적 탭=표적 · ⚔피해 · ④남은샷</div>
          ${B.kind === "boss" ? `<div class="boss-banner"><span class="tag">BOSS</span><b>${B.enemies[0].name}</b><span>${[B.enemies[0].gimmick, B.enemies[0].gimmick2].filter(Boolean).map(g => g === "crystal" ? "수정 소환" : g === "rotate" ? "보드 회전" : "용암 페그").join(" · ")}</span></div>` : B.kind === "elite" ? `<div class="boss-banner"><span class="tag">ELITE</span><b>${B.enemies[0].name}</b><span>강력한 적이 길을 막는다</span></div>` : ""}
        </div>
        <div class="board-wrap">
          <canvas id="cvBoard"></canvas>
          <div class="frame"></div>
          <button class="speed-btn" id="speedBtn">2×</button>
          <div class="guide" id="guide" style="display:none">끌어서 조준, 떼면 발사!</div>
        </div>
        <div class="ballbar">
          <div class="powerbox"><div class="lb">이번 샷 위력</div><div class="val" id="powerVal">0</div><div class="sub" id="powerSub">피해 0</div></div>
          <div class="slots" id="slots"></div>
          <div class="side">
            <button class="mini" id="swapBtn">교체</button>
            <button class="mini" id="rerollBtn">리롤</button>
          </div>
        </div>
        <aside class="duo-panel left" aria-hidden="true">
          <div class="dhead">이번 샷</div>
          <div class="dpower"><span id="spPower">0</span><small>누적 위력</small></div>
          <div class="drow"><span>콤보</span><b id="spCombo">0</b></div>
          <div class="drow"><span>최고 콤보</span><b id="spComboMax">0</b></div>
          <div class="drow"><span>표적</span><b id="spTarget">—</b></div>
          <div class="dhp"><i id="spTargetHp"></i></div>
          <div class="dhead">장착 구슬</div>
          <div class="dballs" id="spBalls"></div>
        </aside>
        <aside class="duo-panel right" aria-hidden="true">
          <div class="dhead">모험 정보</div>
          <div class="dhero" id="spHero"></div>
          <div class="dchips" id="spChips"></div>
          <div class="dhead">장착 유물 <em id="spRelicCount"></em></div>
          <div class="drelics" id="spRelics"></div>
        </aside>
      </section>`);
    const cvA = $("#cvArena"), cvB = $("#cvBoard");
    S.ctxA = cvA.getContext("2d"); S.ctxB = cvB.getContext("2d");
    fitCanvas(cvA); fitCanvas(cvB);
    BB.resize(cvB.clientWidth, cvB.clientHeight);
    renderSlots(true);
    updateHud();
    bindBoard(cvB);
    cvA.onpointerdown = e => {
      const r = cvA.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      hitEnemy(x, y);
    };
    $("#speedBtn").onclick = () => { S.speed = S.speed === 1 ? 2 : 1; $("#speedBtn").classList.toggle("on", S.speed === 2); $("#speedBtn").textContent = S.speed === 2 ? "2× 빠름" : "2×"; };
    $("#swapBtn").onclick = swapModal;
    $("#codexBtn").onclick = () => { S.paused = false; codexModal(); };
    S.rerolled = false;
    $("#rerollBtn").onclick = () => {
      if (S.rerolled) { toast("리롤은 전투당 1회예요", 1200); return; }
      const run = BB.run;
      const pool = run.balls.concat(run.bag);
      const eq = run.balls.length;
      for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
      run.balls = pool.slice(0, eq);
      run.bag = pool.slice(eq);
      S.rerolled = true;
      BB.audio.click(); renderSlots(); toast("구슬을 다시 뽑았다!", 1100);
    };
    $('[data-act="pause"]').onclick = pauseModal;
    const ro = new ResizeObserver(() => { fitCanvas(cvA); fitCanvas(cvB); BB.resize(cvB.clientWidth, cvB.clientHeight); });
    ro.observe(cvA); ro.observe(cvB);
    S.ro = ro;
    S.last = performance.now();
    startLoop();
    // 첫 전투 가이드
    if (!S.meta.firstShot) {
      $("#guide").style.display = "block";
      S.guideTimer = setTimeout(() => { const g = $("#guide"); if (g && BB.battle && BB.battle.phase === "aim") g.style.display = "block"; }, 0);
    }
    S.firstBattleEver = !S.meta.seenBattle;
    if (S.firstBattleEver) {
      const ht = $("#hintTarget");
      if (ht) { ht.style.display = "block"; setTimeout(() => { if (ht) ht.style.display = "none"; }, 5200); }
    }
    S.meta.seenBattle = true; saveMeta();
  }

  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(2, Math.round(r.width * dpr));
    cv.height = Math.max(2, Math.round(r.height * dpr));
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderSlots(force) {
    const run = BB.run, B = BB.battle, slots = $("#slots");
    if (!slots) return;
    const n = run.slots;
    let html = "";
    for (let i = 0; i < n; i++) {
      const b = run.balls[i];
      if (!b) { html += `<div class="slot empty">빈 슬롯</div>`; continue; }
      const def = BB.BALL[b.id];
      html += `<button class="slot ${run.ballSel === i ? "sel" : ""}" data-slot="${i}">
        ${ico(def.icon)}<span class="nm">${def.name}</span><span class="lv">Lv.${b.lv}</span></button>`;
    }
    slots.innerHTML = html;
    slots.querySelectorAll("[data-slot]").forEach(s => s.onclick = () => {
      run.ballSel = +s.dataset.slot; BB.audio.click(); renderSlots(); updatePower();
    });
    renderDuo();
  }

  /* 데스크톱 양옆 패널 (전투 화면에서만, 과밀 대시보드 금지) */
  function renderDuo() {
    const run = BB.run, B = BB.battle;
    if (!run || !B || !$("#spHero")) return;
    const hero = $("#spHero");
    hero.innerHTML = `<img src="${url(run.hero.sprite)}" alt=""><div><b>${run.hero.name} · ${run.hero.title}</b><span>${run.hero.passiveDesc}</span></div>`;
    const chips = $("#spChips");
    if (chips) chips.innerHTML = `
      <span class="chip">${run.asc > 0 ? "승천 " + run.asc : "일반"}</span>
      <span class="chip gold">${ico("r_coin")} ${run.gold}</span>
      <span class="chip">샷 ${run.stats.shots}</span>
      <span class="chip">처치 ${run.stats.kills}</span>`;
    const balls = $("#spBalls");
    if (balls) balls.innerHTML = run.balls.map((b, i) => {
      const d = BB.BALL[b.id];
      return `<div class="dball ${run.ballSel === i ? "on" : ""}">${ico(d.icon)}<span>${d.name}</span><b>Lv.${b.lv}</b></div>`;
    }).join("") + (run.bag.length ? `<div class="dbag">가방 ${run.bag.length}</div>` : "");
    const rc = $("#spRelicCount");
    if (rc) rc.textContent = run.relics.length ? run.relics.length + "개" : "";
    const rel = $("#spRelics");
    if (rel) rel.innerHTML = run.relics.length
      ? run.relics.map(id => { const r = BB.RELIC[id]; return r ? `<div class="dr" title="${r.name} — ${r.desc}">${ico(r.icon)}</div>` : ""; }).join("")
      : `<div class="dnone">아직 없음</div>`;
    refreshDuoStats();
  }

  function refreshDuoStats() {
    const B = BB.battle;
    if (!B || !$("#spPower")) return;
    const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
    set("#spPower", Math.round(B.power));
    set("#spCombo", B.combo || 0);
    set("#spComboMax", B.maxCombo || 0);
    const t = B.enemies[B.target];
    set("#spTarget", t ? t.name : "—");
    const hp = $("#spTargetHp");
    if (hp) hp.style.width = t ? Math.round(clamp(t.hp / t.maxHp, 0, 1) * 100) + "%" : "0%";
  }

  function updateHud() {
    const run = BB.run, B = BB.battle; if (!run || !B) return;
    const fill = $("#hpFill"), txt = $("#hpTxt");
    if (fill) {
      const pct = clamp(run.hp / run.maxHp, 0, 1) * 100;
      fill.style.width = pct + "%";
      fill.style.background = pct < 0.3 ? "linear-gradient(#ff6a8a,#b52f4a)" : "linear-gradient(#ff8a7a,#d24a48)";
      txt.textContent = Math.max(0, run.hp) + " / " + run.maxHp;
      const sh = $("#shieldStat span"); if (sh) sh.textContent = run.shield;
      const gs = $("#goldStat span"); if (gs) gs.textContent = run.gold;
      const mm = $("#shieldMini"); if (mm) mm.textContent = run.shield;
    }
  }

  function updatePower() {
    const B = BB.battle; if (!B) return;
    const p = $("#powerVal");
    if (p) {
      p.textContent = Math.round(B.power);
      p.classList.toggle("hot", B.power >= 30);
      const fx = BB.run ? BB.fx(BB.run) : { dmgMul: 0 };
      const est = Math.round(B.power * (1 + (fx.dmgMul || 0)));
      const sub = $("#powerSub");
      if (sub) {
        if (B.critMul && B.critMul > 1) { sub.textContent = "치명타 ×" + (B.critMul % 1 ? B.critMul.toFixed(1) : B.critMul); sub.classList.add("crit"); }
        else { sub.textContent = "피해 " + est; sub.classList.remove("crit"); }
      }
    }
    updateHud();
    refreshDuoStats();
  }
  function boardPos(e, cv) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left), y: (e.clientY - r.top) };
  }
  function bindBoard(cv) {
    let down = false;
    const handle = e => {
      if (S.busy || !BB.battle || BB.battle.phase !== "aim") return;
      const p = boardPos(e, cv);
      if (p.y > cv.clientHeight - 62) { BB.aimAt(p.x, p.y - 60); return; }
      BB.aimAt(p.x, p.y);
    };
    cv.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (S.busy || !BB.battle || BB.battle.phase !== "aim") return;
      down = true;
      cv.setPointerCapture(e.pointerId);
      BB.audio.unlock();
      const gd = $("#guide"); if (gd) gd.style.display = "none";
      handle(e);
    });
    cv.addEventListener("pointermove", e => { if (down) { e.preventDefault(); handle(e); } });
    const up = e => {
      if (!down) return;
      down = false;
      if (S.busy || !BB.battle) return;
      if (BB.battle.phase === "aim" && BB.battle.aim) {
        if (BB.fire()) {
          $("#guide").style.display = "none";
          S.meta.firstShot = true; saveMeta();
          S.busy = false;
        }
      }
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", () => { down = false; if (BB.battle) BB.battle.aim = null; });
  }

  function hitEnemy(nx, ny) {
    const B = BB.battle; if (!B || S.busy) return;
    const rect = $("#cvArena").getBoundingClientRect();
    const x = nx * rect.width, y = ny * rect.height;
    const list = B.enemies.filter(e => e.alive);
    if (!list.length) return;
    const spots = enemySpots(list.length, rect.width, rect.height);
    let best = -1, bd = 1e9;
    list.forEach((e, i) => {
      const sp = spots[i];
      const d = Math.hypot(x - sp.x, y - (sp.baseY - sp.h * 0.5));
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) {
      const target = list[best];
      B.target = B.enemies.indexOf(target);
      S.reticle = 1;
      BB.audio.click();
    }
  }

  /* ---------------------------------------------------------- 루프 */
  function startLoop() {
    stopLoop();
    S.last = performance.now();
    const tick = now => {
      const raw = (now - S.last) / 1000;
      S.last = now;
      const dt = Math.min(0.05, raw) * S.speed;
      S.time += dt;
      if (BB.battle) {
        if (!S.paused) BB.step(dt);
        drawBoardFrame(dt);
        drawArena(dt);
        updatePower();
        if (S.busy && BB.battle.phase === 'aim' && !document.querySelector('#modal .modal')) {
          S.busy = false;
        }
      }
      S.raf = requestAnimationFrame(tick);
    };
    S.raf = requestAnimationFrame(tick);
  }
  function stopLoop() { if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; if (S.ro) { try { S.ro.disconnect(); } catch (e) {} S.ro = null; } }

  function drawBoardFrame(dt) {
    const cv = $("#cvBoard"); if (!cv || !S.ctxB) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    S.ctxB.clearRect(0, 0, w, h);
    BB.drawBoard(S.ctxB, dt);
    // 보스 기믹 표시 없음
  }

  /* ---------------------------------------------------------- 아레나 */
  function enemySpots(n, w, h) {
    const baseY = h * 0.9;
    const xs = n === 1 ? [0.64] : n === 2 ? [0.56, 0.82] : [0.48, 0.70, 0.91];
    return xs.map((x, i) => {
      const e = BB.battle ? BB.battle.enemies.filter(q => q.alive)[i] : null;
      const size = e ? e.size : 1;
      let hh = h * 0.55 * size;
      hh = Math.min(hh, h * 0.82);
      return { x: x * w, baseY, h: hh, w: hh * 0.86 };
    });
  }

  S.arenaParts = [];
  S.burstArena = function (x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 190;
      S.arenaParts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.5 + Math.random() * 0.4, max: 0.9, color, r: 1.5 + Math.random() * 2.6 });
    }
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawArena(dt) {
    const cv = $("#cvArena"); if (!cv || !S.ctxA) return;
    const ctx = S.ctxA, w = cv.clientWidth, h = cv.clientHeight;
    const B = BB.battle, run = BB.run;
    ctx.clearRect(0, 0, w, h);
    const sh = (B.shake || 0) * 0.5;
    ctx.save();
    if (sh > 0.3) ctx.translate(rnd(-sh, sh), rnd(-sh, sh));
    // 배경
    const bg = BB.img(BB.ZONES[B.zone].bg);
    if (bg && bg.complete) {
      const iw = bg.naturalWidth, ih = bg.naturalHeight;
      const s = Math.max(w / iw, h / ih);
      const dw = iw * s, dh = ih * s;
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2 - (dh - h) * 0.15, dw, dh);
    } else { ctx.fillStyle = "#1a1738"; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = "rgba(8,6,18,.18)"; ctx.fillRect(0, 0, w, h);
    // 바닥
    const gy = h * 0.9;
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath(); ctx.ellipse(w * 0.16, gy + 2, w * 0.13, 8, 0, 0, Math.PI * 2); ctx.fill();

    const alive = B.enemies.filter(e => e.alive);
    const spots = enemySpots(alive.length, w, h);

    // 영웅
    const heroSpr = BB.img(run.hero.sprite);
    const hh = h * 0.7, hw = hh * 0.786;
    const hx = w * 0.17, hy = gy - hh + 4;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.beginPath(); ctx.ellipse(hx, gy + 2, hw * 0.42, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (run.shield > 0) {
      ctx.strokeStyle = "rgba(120,200,255," + (0.28 + Math.sin(S.time * 3) * 0.1) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(hx, gy - hh * 0.45, hw * 0.58, hh * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (heroSpr && heroSpr.complete) ctx.drawImage(heroSpr, hx - hw / 2, hy + Math.sin(S.time * 2) * 1.5, hw, hh);
    if (S.charge > 0) {
      const cx0 = hx + hw * 0.42, cy0 = hy + hh * 0.4;
      const rr = 6 + (1 - S.charge) * 26;
      const col = run.hero.shot === "fire" ? "255,140,60" : run.hero.shot === "bolt" ? "255,230,100" : run.hero.shot === "wave" ? "140,230,255" : "180,140,255";
      ctx.globalAlpha = 0.55;
      const g2 = ctx.createRadialGradient(cx0, cy0, 1, cx0, cy0, rr);
      g2.addColorStop(0, "rgba(255,255,255,.95)");
      g2.addColorStop(0.4, "rgba(" + col + ",.8)");
      g2.addColorStop(1, "rgba(" + col + ",0)");
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(cx0, cy0, rr, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      S.charge = Math.max(0, S.charge - dt * 4);
    }
    if (S.heroHurt > 0) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255,90,80," + S.heroHurt * 0.5 + ")";
      ctx.fillRect(hx - hw / 2, hy, hw, hh);
      ctx.globalCompositeOperation = "source-over";
      S.heroHurt = Math.max(0, S.heroHurt - dt * 2.5);
    }
    ctx.restore();

    // 적
    alive.forEach((e, i) => {
      const sp = spots[i];
      const bob = Math.sin(S.time * 2 + i) * 1.6;
      const lunge = e.lunge > 0 ? e.lunge * 18 : 0;
      // 라벨 스택(공격 의도 → HP → 이름)이 잘리지 않도록 스프라이트를 아래로 밀고 줄인다.
      const STACK = 52;
      let top = sp.baseY - sp.h + 4;
      if (top < STACK + 4) top = STACK + 4;
      const eh = Math.min(sp.h, Math.max(26, sp.baseY + 4 - top));
      const ew = eh * 0.86;
      const ey = top + bob;
      const ex = sp.x - lunge;
      const isTarget = B.target === B.enemies.indexOf(e);
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.beginPath(); ctx.ellipse(sp.x, sp.baseY + 2, ew * 0.36, 7, 0, 0, Math.PI * 2); ctx.fill();
      if (isTarget) {
        const g = ctx.createRadialGradient(sp.x, ey + eh * 0.45, 4, sp.x, ey + eh * 0.45, ew * 0.9);
        g.addColorStop(0, "rgba(255,220,110," + (0.16 + Math.sin(S.time * 4) * 0.05) + ")");
        g.addColorStop(1, "rgba(255,207,77,0)");
        ctx.fillStyle = g;
        ctx.fillRect(sp.x - ew, ey - 4, ew * 2, eh + 10);
      }
      const spr = BB.img(e.sprite);
      if (spr && spr.complete) {
        if (e.hitFlash > 0) ctx.filter = "brightness(2.4) saturate(.3)";
        ctx.drawImage(spr, ex - ew / 2, ey, ew, eh);
        ctx.filter = "none";
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      if (e.lunge > 0) e.lunge = Math.max(0, e.lunge - dt * 5);

      // --- 이름표 (스프라이트 바로 위, 좌우 클램프)
      ctx.font = "9px Galmuri11, sans-serif";
      ctx.textAlign = "center";
      const nm = e.name;
      const nameW = Math.min(94, Math.max(34, ctx.measureText(nm).width + 12), w - 8);
      const nameX = clamp(sp.x - nameW / 2, 3, Math.max(3, w - 3 - nameW));
      const nameY = ey - 17;
      ctx.fillStyle = isTarget ? "rgba(72,48,8,.95)" : "rgba(12,8,24,.78)";
      roundRect(ctx, nameX, nameY, nameW, 13, 4); ctx.fill();
      if (isTarget) { ctx.strokeStyle = "rgba(255,207,77,.9)"; ctx.lineWidth = 1.2; ctx.stroke(); }
      ctx.fillStyle = isTarget ? "#ffe066" : e.boss ? "#ffcf4d" : e.elite ? "#ff9a7a" : "#e9ddff";
      ctx.fillText(nm, nameX + nameW / 2, nameY + 10, nameW - 8);

      // --- HP 바 (이름표 위)
      const bw = Math.min(70, Math.max(40, ew * 0.95), w - 10);
      const bx = clamp(sp.x - bw / 2, 5, Math.max(5, w - 5 - bw));
      const by = ey - 30;
      ctx.fillStyle = "rgba(10,6,20,.82)";
      roundRect(ctx, bx - 2, by - 2, bw + 4, 10, 4); ctx.fill();
      ctx.fillStyle = "#4a1f2c"; ctx.fillRect(bx, by, bw, 6);
      const hpw = clamp(e.hp / e.maxHp, 0, 1) * bw;
      ctx.fillStyle = e.hp / e.maxHp < 0.3 ? "#ff6a8a" : "#ff8a7a";
      ctx.fillRect(bx, by, hpw, 6);
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(bx, by, hpw, 2);

      // --- 공격 의도 (HP 바 위): ⚔피해 + 공격까지 남은 샷
      const danger = e.timer <= 1;
      const pillW = 46, pillX = clamp(sp.x - pillW / 2, 4, Math.max(4, w - 4 - pillW)), pillY = ey - 50;
      ctx.fillStyle = danger ? "rgba(104,18,28,.96)" : "rgba(22,16,44,.92)";
      roundRect(ctx, pillX, pillY, pillW, 16, 6); ctx.fill();
      ctx.strokeStyle = danger ? "#ff6a6a" : "#6a4bd8"; ctx.lineWidth = 1.4; ctx.stroke();
      // 검 아이콘
      ctx.strokeStyle = danger ? "#ffd0d0" : "#cfd6e6"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pillX + 6, pillY + 11.5); ctx.lineTo(pillX + 10, pillY + 4.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pillX + 4, pillY + 9.5); ctx.lineTo(pillX + 8, pillY + 12.5); ctx.stroke();
      ctx.textAlign = "left";
      ctx.font = "bold 10px Galmuri11, sans-serif";
      ctx.fillStyle = danger ? "#ffd0c8" : "#e9ddff";
      ctx.fillText(String(e.atk), pillX + 13, pillY + 11.5);
      // 남은 샷 배지
      ctx.beginPath(); ctx.arc(pillX + pillW - 8, pillY + 8, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = danger ? "#ffcf4d" : "#3a2f63"; ctx.fill();
      ctx.strokeStyle = danger ? "#7a3f10" : "#120c22"; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = danger ? "#3a2405" : "#cbb8ff";
      ctx.font = "bold 9px Galmuri11, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(danger ? "!" : String(e.timer), pillX + pillW - 8, pillY + 11);

      // --- 중독 표시는 이름표 왼쪽에 조그맺게
      if (e.poison) {
        const pw = 22, px = nameX - pw - 2 >= 3 ? nameX - pw - 2 : Math.min(w - 3 - pw, nameX + nameW + 2);
        ctx.fillStyle = "rgba(20,54,26,.92)";
        roundRect(ctx, px, nameY + 1, pw, 11, 3); ctx.fill();
        ctx.strokeStyle = "#5fe08a"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#a8ffc0"; ctx.font = "bold 8px Galmuri11, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("독" + e.poison.turns, px + pw / 2, nameY + 9.5);
      }

      // --- 표적 레티클 (이름표 아래에서 몸통을 감싼다)
      if (isTarget) {
        const rx0 = clamp(sp.x - ew / 2 - 5, 3, w), rx1 = clamp(sp.x + ew / 2 + 5, 0, w - 3);
        const ry0 = ey - 2, ry1 = sp.baseY + 3;
        ctx.strokeStyle = "rgba(255,240,180,.95)"; ctx.lineWidth = 2;
        const c = 9;
        [[rx0, ry0, 1, 1], [rx1, ry0, -1, 1], [rx0, ry1, 1, -1], [rx1, ry1, -1, -1]].forEach(([x, y, dx, dy]) => {
          ctx.beginPath(); ctx.moveTo(x, y + dy * c); ctx.lineTo(x, y); ctx.lineTo(x + dx * c, y); ctx.stroke();
        });
        // 발밑의 삼각 표적 포인터
        const py = ry1 + 4 + Math.sin(S.time * 5) * 1.5;
        ctx.fillStyle = "#ffe066";
        ctx.beginPath(); ctx.moveTo(sp.x - 5, py + 5); ctx.lineTo(sp.x + 5, py + 5); ctx.lineTo(sp.x, py); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });

    // 투사체
    if (S.proj) drawProjectile(ctx, dt);
    // 적 공격 이펙트
    drawAtkFx(ctx, dt);
    // 데미지 숫자
    S.arenaFloats.forEach(f => {
      const a = clamp(f.life / 0.9, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = "bold " + (f.big ? 20 : 14) + "px Galmuri11, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(20,10,30,.9)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    });
    S.arenaFloats.forEach(f => { f.y += f.vy * dt; f.vy *= 0.97; f.life -= dt; });
    S.arenaFloats = S.arenaFloats.filter(f => f.life > 0);
    // 임팩트 파티클/링
    S.arenaParts.forEach(q => {
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 300 * dt; q.life -= dt;
      ctx.globalAlpha = clamp(q.life / 0.6, 0, 1);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    });
    ctx.globalAlpha = 1;
    S.arenaParts = S.arenaParts.filter(q => q.life > 0);
    if (S.impactRing) {
      S.impactRing.r += dt * 260;
      S.impactRing.life -= dt * 2.4;
      ctx.globalAlpha = Math.max(0, S.impactRing.life) * 0.8;
      ctx.strokeStyle = "#fff0a8"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(S.impactRing.x, S.impactRing.y, S.impactRing.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      if (S.impactRing.life <= 0) S.impactRing = null;
    }
    // 화면 플래시
    if (S.arenaFlash > 0) {
      ctx.fillStyle = "rgba(255,240,200," + S.arenaFlash * 0.45 + ")";
      ctx.fillRect(0, 0, w, h);
      S.arenaFlash = Math.max(0, S.arenaFlash - dt * 3);
    }
    if (S.heroHurt > 0.2) {
      const g3 = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.8);
      g3.addColorStop(0, "rgba(220,40,50,0)");
      g3.addColorStop(1, "rgba(220,40,50," + S.heroHurt * 0.5 + ")");
      ctx.fillStyle = g3; ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  function drawProjectile(ctx, dt) {
    const p = S.proj;
    p.t += dt / p.dur;
    const t = clamp(p.t, 0, 1);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * p.arc;
    const type = p.type;
    const R = 9 + clamp((p.dmg || 0) / 10, 0, 16);
    if (!isFinite(x) || !isFinite(y) || !isFinite(R)) { console.error('BADPROJ', JSON.stringify(p)); S.proj = null; return; }
    const col = type === "fire" ? "#ff8a3a" : type === "bolt" ? "#ffe066" : type === "wave" ? "#8fe8ff" : "#b48aff";
    p.trail = p.trail || [];
    p.trail.push({ x, y, life: 0.34, r: R * 0.8 });
    p.trail.forEach(q => {
      if (q.life > 0) {
        q.life -= dt;
        ctx.globalAlpha = Math.max(0, q.life / 0.34) * 0.35;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r * Math.max(0.1, q.life / 0.34), 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    if (type === "bolt") {
      ctx.strokeStyle = "rgba(255,240,150,.35)"; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = "#fffdf0"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(x, y); ctx.stroke();
    } else {
      // 큰 발광 구체
      const g = ctx.createRadialGradient(x, y, R * 0.2, x, y, R * 2.4);
      g.addColorStop(0, "rgba(255,255,255,0.9)");
      g.addColorStop(0.35, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R * 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff6e0";
      ctx.beginPath(); ctx.arc(x - R * 0.22, y - R * 0.24, R * 0.5, 0, Math.PI * 2); ctx.fill();
      // 회전하는 별 조각
      for (let i = 0; i < 4; i++) {
        const a = S.time * 8 + i * Math.PI / 2;
        ctx.fillStyle = "rgba(255,255,255,.85)";
        ctx.fillRect(x + Math.cos(a) * R * 1.25 - 1.5, y + Math.sin(a) * R * 1.25 - 1.5, 3, 3);
      }
    }
    if (t >= 1) {
      const target = BB.battle.enemies[p.target];
      S.arenaFlash = 1;
      S.burstArena(p.x1, p.y1, col, 26);
      S.impactRing = { x: p.x1, y: p.y1, r: 8, life: 1 };
      S.arenaFloats.push({ x: p.x1, y: p.y1 - 22, text: "-" + p.dmg, color: type === "fire" ? "#ffb066" : "#fff0a8", vy: -46, life: 1.1, big: true });
      if (BB.audio) BB.audio.impact();
      BShake(8);
      if (target) { target.hitFlash = 1; target.lunge = 0.35; }
      S.proj = null;
    }
  }

  function BShake(n) { if (BB.battle) BB.battle.shake = Math.max(BB.battle.shake || 0, n); }

  function drawAtkFx(ctx, dt) {
    S.atkFx.forEach(f => {
      f.t += dt / f.dur;
      const t = clamp(f.t, 0, 1);
      const x = f.x0 + (f.x1 - f.x0) * t;
      const y = f.y0 + (f.y1 - f.y0) * t;
      ctx.strokeStyle = "rgba(255,90,80," + (1 - t * 0.3) + ")";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 10); ctx.lineTo(x + 10, y + 10);
      ctx.moveTo(x + 10, y - 10); ctx.lineTo(x - 10, y + 10);
      ctx.stroke();
      if (t >= 1) f.done = true;
    });
    S.atkFx = S.atkFx.filter(f => !f.done);
  }

  function arenaFloat(x, y, text, color, big) {
    S.arenaFloats.push({ x, y, text, color: color || "#fff", vy: -38, life: 0.9, big: !!big });
  }

  /* ---------------------------------------------------------- 샷 해소 */
  BB.hooks = {
    shotResolved: () => { resolveShot(); }
  };

  async function resolveShot() {
    const B = BB.battle, run = BB.run;
    if (!B || S.busy) return;
    S.busy = true;
    try { await resolveShotInner(B, run); }
    catch (e) {
      console.error('resolveShot', e && (e.stack || e.message || e));
      S.busy = false;
      if (BB.battle) { BB.battle.phase = 'aim'; }
      toast('전투 처리 중 문제가 있었어요. 계속 진행합니다.', 1600);
    }
  }

  async function resolveShotInner(B, run) {
    S.firstShotDone = true;
    const fx = BB.fx(run);
    const ballDef = BB.currentBall();
    const ballInfo = ballDef ? BB.BALL[ballDef.id] : null;
    let dmg = Math.round(B.power);
    if (fx.dmgMul) dmg = Math.round(dmg * (1 + fx.dmgMul));
    if (B.power >= 25 && fx.bigShot) dmg = Math.round(dmg * (1 + fx.bigShot));
    const aliveNow = B.enemies.filter(e => e.alive);
    if (!aliveNow.length) return;
    let target = B.enemies[B.target];
    if (!target || !target.alive) { target = aliveNow[0]; B.target = B.enemies.indexOf(target); }
    if (target.boss || target.elite) dmg = Math.round(dmg * (1 + (fx.eliteMul || 0)));
    if (target.hp / target.maxHp > 0.5 && fx.highHp) dmg = Math.round(dmg * (1 + fx.highHp));
    dmg = Math.max(1, dmg);

    // 영웅 투사체
    const rect = $("#cvArena").getBoundingClientRect();
    const spots = enemySpots(aliveNow.length, rect.width, rect.height);
    const ti = aliveNow.indexOf(target);
    const sp = spots[ti] || spots[0];
    S.proj = {
      type: run.hero.shot, x0: rect.width * 0.19, y0: rect.height * 0.62,
      x1: sp.x, y1: sp.baseY - sp.h * 0.4, arc: rect.height * 0.12,
      t: 0, dur: 0.42, dmg, target: B.enemies.indexOf(target), trail: []
    };
    S.charge = 1;
    if (BB.audio) BB.audio.shoot();
    await wait(180);
    S.charge = 0;
    await wait(430);

    // 피해 적용
    hitEnemyByIndex(B.enemies.indexOf(target), dmg, true);
    // 린 패시브: 5콤보 이상이면 번개가 다른 적을 한 번 더 때린다
    if (run.heroId === "rin" && (B.maxCombo || 0) >= 4) {
      const others = B.enemies.filter(e => e.alive && e !== target);
      const victim = others[0] || (target.alive ? target : null);
      if (victim) {
        const rect2 = $("#cvArena").getBoundingClientRect();
        const alive2 = B.enemies.filter(e => e.alive);
        const sp2 = enemySpots(alive2.length, rect2.width, rect2.height)[alive2.indexOf(victim)];
        if (sp2) {
          S.burstArena(sp2.x, sp2.baseY - sp2.h * 0.45, "#ffe066", 16);
          arenaFloat(sp2.x, sp2.baseY - sp2.h * 0.55, "번개 -11", "#ffe066", true);
        }
        hitEnemyByIndex(B.enemies.indexOf(victim), 11, false);
      }
    }
    if (B.enemyBomb) {
      B.enemies.forEach(e => { if (e.alive) hitEnemyByIndex(B.enemies.indexOf(e), Math.round(B.enemyBomb), false); });
      B.enemyBomb = 0;
    }
    // 속성·유물 전체 피해 (화염 공명, 폭풍의 눈)
    if (B.enemyBolt) {
      B.enemies.forEach(e => { if (e.alive) hitEnemyByIndex(B.enemies.indexOf(e), Math.round(B.enemyBolt), false); });
      B.enemyBolt = 0;
    }
    // 구슬 부가 효과
    if (ballInfo) {
      if (ballInfo.special === "poison" && B.hitCount > 0) {
        target.poison = { dmg: 2, turns: 3 };
        toast("적이 중독되었다 — 턴마다 2 피해", 1400);
      }
      if (ballInfo.special === "frost" && B.hitCount > 0) {
        target.timer += 1;
        toast(target.name + "의 행동이 1턴 늦춰졌다", 1400);
      }
    }
    // 골드
    if (B.gold) { const g = BB.gainGold(run, B.gold); if (g) toast("구슬이 골드를 흘렸다 +" + g, 1000); }
    await wait(260);
    if (checkWin()) return;

    // 적 턴
    await enemyPhase();
    if (checkLose()) return;
    // 정리
    endShotCleanup();
  }

  function hitEnemyByIndex(i, dmg, main) {
    const B = BB.battle, e = B.enemies[i], run = BB.run;
    if (!e || !e.alive) return;
    e.hp -= dmg;
    e.hitFlash = 1;
    if (dmg >= 30) buzz(12);
    const rect = $("#cvArena") ? $("#cvArena").getBoundingClientRect() : { width: 360, height: 180 };
    const alive = B.enemies.filter(q => q.alive);
    const spots = enemySpots(alive.length, rect.width, rect.height);
    const idx = alive.indexOf(e);
    const sp = spots[idx] || { x: rect.width * 0.7, y: rect.height * 0.4, h: 100 };
    arenaFloat(sp.x + (Math.random() * 14 - 7), sp.baseY - sp.h * 0.26, "-" + dmg, main ? "#fff0a8" : "#ffb0a0", true);
    if (e.hp <= 0) {
      e.hp = 0; e.alive = false; e.dead = 1;
      run.stats.kills++;
      const heal = BB.fx(run).killHeal;
      if (heal) { run.hp = Math.min(run.maxHp, run.hp + heal); arenaFloat(rect.width * 0.18, rect.height * 0.5, "+" + heal, "#7ee06a"); }
      BB.audio.impact();
      BShake(8);
      if (B.target === i) {
        const nxt = B.enemies.findIndex(q => q.alive);
        if (nxt >= 0) B.target = nxt;
      }
    }
  }

  async function enemyPhase() {
    const B = BB.battle, run = BB.run;
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (!e.alive) continue;
      if (e.poison && e.poison.turns > 0) {
        e.hp -= e.poison.dmg; e.poison.turns--;
        e.hitFlash = 1;
        const rect = $("#cvArena").getBoundingClientRect();
        const alive = B.enemies.filter(q => q.alive);
        const sp = enemySpots(alive.length, rect.width, rect.height)[alive.indexOf(e)] || { x: rect.width * .7, y: rect.height * .4, h: 100 };
        arenaFloat(sp.x, sp.baseY - sp.h * .22, "독 -" + e.poison.dmg, "#7ee06a");
        if (e.hp <= 0) { e.hp = 0; e.alive = false; run.stats.kills++; if (B.target === i) { const n = B.enemies.findIndex(q => q.alive); if (n >= 0) B.target = n; } }
        await wait(220);
      }
    }
    if (checkWin()) return;
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (!e.alive) continue;
      e.timer--;
      if (e.timer <= 0) {
        e.lunge = 1;
        const rect = $("#cvArena").getBoundingClientRect();
        const alive = B.enemies.filter(q => q.alive);
        const sp = enemySpots(alive.length, rect.width, rect.height)[alive.indexOf(e)];
        S.atkFx.push({ x0: sp.x, y0: sp.baseY - sp.h * 0.5, x1: rect.width * 0.2, y1: rect.height * 0.55, t: 0, dur: 0.3 });
        await wait(280);
        // 피해
        const atk = Math.max(1, e.atk);
        const before = run.shield;
        BB.damage(run, atk);
        const lost = Math.max(0, atk - before);
        const absorbed = Math.min(before, atk);
        const sg = BB.fx(run).shieldGold;
        if (sg && absorbed > 0) {
          const gg = BB.gainGold(run, sg);
          arenaFloat(rect.width * 0.3, rect.height * 0.3, "성배 +" + gg, "#ffe066");
        }
        S.heroHurt = 1;
        BShake(6);
        BB.audio.hurt();
        buzz(28);
        arenaFloat(rect.width * 0.19, rect.height * 0.35, lost > 0 ? "-" + lost : "방어!", lost > 0 ? "#ff9a8a" : "#9fd0ff", true);
        updateHud();
        e.timer = e.every;
        await wait(260);
        if (checkLose()) return;
      }
    }
    // 보스 기믹
    if (B.boss) bossGimmick();
    // 방어막 유지 유물
    const keep = BB.fx(run).shieldKeep;
    if (keep && run.shield < keep) { run.shield = keep; }
    updateHud();
  }

  function bossGimmick() {
    const B = BB.battle;
    const boss = B.enemies.find(e => e.boss && e.alive);
    if (!boss) return;
    const apply = kind => {
      if (kind === "crystal") {
        let added = 0;
        const normals = B.pegs.filter(p => !p.alive && p.type === "normal");
        normals.slice(0, 2).forEach(p => { p.alive = true; p.type = "crystal"; p.hp = 2; p.born = 0.8; added++; });
        if (added) toast(boss.name + "이(가) 수정 페그를 세웠다", 1500);
      } else if (kind === "rotate") {
        const cx = B.w / 2, cy = B.h * 0.42, a = 0.20;
        B.pegs.forEach(p => {
          const dx = p.x - cx, dy = p.y - cy;
          p.x = cx + dx * Math.cos(a) - dy * Math.sin(a);
          p.y = cy + dx * Math.sin(a) + dy * Math.cos(a);
        });
        B.gimmickBurst = 1;
        toast(boss.name + "이(가) 보드를 돌렸다", 1400);
      } else if (kind === "lava") {
        const cand = B.pegs.filter(p => p.alive && p.type === "normal");
        if (cand.length) {
          const p = pick(cand); p.type = "lava";
          BB.burst(p.x, p.y, "#ff7a3a", 16);
          toast(boss.name + "이(가) 페그를 녹였다", 1400);
        }
      }
    };
    apply(boss.gimmick);
    if (boss.gimmick2) apply(boss.gimmick2);
  }

  function endShotCleanup() {
    const B = BB.battle, run = BB.run;
    if (!B) return;
    B.enemies.forEach(e => { if (e.hitFlash) e.hitFlash = 0; });
    // 시간의 모래 유물: 확률로 모든 적 행동 지연
    const sandC = BB.fx(run).delayChance;
    if (sandC && Math.random() < sandC) {
      B.enemies.forEach(e => { if (e.alive) e.timer += 1; });
      toast("시간의 모래 — 모든 적의 행동이 1샷 늦춰졌다", 1400);
    }
    BB.nextShot();
    // 마력탄 회복: 루미 패시브 외 추가 없음
    updateHud(); renderSlots();
    S.busy = false;
    if (B.phase !== "aim") { B.phase = "aim"; }
  }

  function checkWin() {
    const B = BB.battle;
    if (!B) return false;
    if (B.enemies.every(e => !e.alive)) {
      if (S.busy) { S.busy = false; }
      winBattle();
      return true;
    }
    return false;
  }

  function checkLose() {
    const run = BB.run;
    if (run.hp <= 0) {
      run.hp = 0; updateHud();
      loseBattle();
      return true;
    }
    return false;
  }

  /* ---------------------------------------------------------- 승리/보상 */
  function winBattle() {
    const run = BB.run, B = BB.battle;
    if (S.won) return;
    S.won = true;
    S.busy = true;
    BB.audio.stopBgm();
    BB.audio.win();
    buzz([0, 40, 50, 40]);
    const gold = Math.round((B.kind === "boss" ? 60 : B.kind === "elite" ? 32 : 18) * (1 + (BB.fx(run).goldMul || 0)));
    BB.gainGold(run, gold);
    BB.heal(run, 6);
    run.stats.zones = Math.max(run.stats.zones, run.zone + (B.kind === "boss" ? 1 : 0));
    $("#cvArena") && toast("전투 승리! +" + gold + " 골드", 1400);
    setTimeout(() => {
      S.won = false;
      rewardModal(gold);
    }, 650);
  }

  function rewardOptions() {
    const run = BB.run;
    const opts = [];
    const owned = new Set(run.balls.concat(run.bag).map(b => b.id));
    const bp = BB.BALLS.filter(b => !owned.has(b.id));
    if (bp.length) opts.push({ kind: "ball", data: pick(bp) });
    const rp = BB.RELICS.filter(r => !run.relics.includes(r.id));
    if (rp.length) opts.push({ kind: "relic", data: pick(rp) });
    const extras = [
      { kind: "heal", amount: Math.round(run.maxHp * 0.28) },
      { kind: "gold", amount: 34 },
      { kind: "upgrade" }
    ];
    const ex = (run.hp < run.maxHp * 0.55) ? extras[0] : pick(extras);
    if (ex.kind === "upgrade" && !run.balls.concat(run.bag).some(b => b.lv < 3)) ex.kind = "gold", ex.amount = 34;
    opts.push(ex);
    while (opts.length < 3) opts.push({ kind: "gold", amount: 22 });
    return opts;
  }

  function rewardCardHtml(o, i) {
    if (o.kind === "ball") return `<button class="rcard" data-i="${i}">
      <span class="ric">${ico(o.data.icon)}</span><span class="rt"><b>${o.data.name}</b><span>${o.data.desc}</span></span><span class="tag ball">구슬</span></button>`;
    if (o.kind === "relic") return `<button class="rcard" data-i="${i}">
      <span class="ric">${ico(o.data.icon)}</span><span class="rt"><b>${o.data.name}</b><span>${o.data.desc}</span></span><span class="tag relic">유물</span></button>`;
    if (o.kind === "heal") return `<button class="rcard" data-i="${i}">
      <span class="ric">${ico("r_heart")}</span><span class="rt"><b>체력 회복</b><span>체력 ${o.amount} 회복</span></span><span class="tag buff">회복</span></button>`;
    if (o.kind === "gold") return `<button class="rcard" data-i="${i}">
      <span class="ric">${ico("r_coin")}</span><span class="rt"><b>골드 ${o.amount}</b><span>다음 상점에서 쓸 수 있어요</span></span><span class="tag gold">골드</span></button>`;
    return `<button class="rcard" data-i="${i}">
      <span class="ric">${ico("r_star")}</span><span class="rt"><b>구슬 강화</b><span>무작위 구슬 1개를 1강화</span></span><span class="tag buff">강화</span></button>`;
  }

  function rewardModal(gold) {
    S.screen = "modal";
    const opts = rewardOptions();
    openModal(`
      <div class="mhead"><h3>전투 승리!</h3><span class="chip gold" style="margin-left:auto">${ico("r_coin")} +${gold}</span></div>
      <div class="mbody">
        <p style="margin-top:0">보상을 하나 고르세요.</p>
        <div class="reward-cards" id="rewardCards">${opts.map((o, i) => rewardCardHtml(o, i)).join("")}</div>
      </div>`, {});
    $("#rewardCards").querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
      const o = opts[+b.dataset.i];
      const run = BB.run;
      let msg = "";
      if (o.kind === "ball") {
        const item = { id: o.data.id, lv: 1 };
        if (run.balls.length < run.slots) run.balls.push(item); else run.bag.push(item);
        msg = o.data.name + " 획득!";
        if (!run.balls.includes(item) && run.bag.includes(item)) msg += " (가방에 보관)";
      } else if (o.kind === "relic") { BB.addRelic(run, o.data.id); msg = "유물 " + o.data.name + " 획득!"; renderDuo(); }
      else if (o.kind === "heal") { BB.heal(run, o.amount); msg = "체력 +" + o.amount; }
      else if (o.kind === "gold") { BB.gainGold(run, o.amount); msg = "골드 +" + o.amount; }
      else if (o.kind === "upgrade") {
        const cand = run.balls.concat(run.bag).filter(x => x.lv < 3);
        if (cand.length) { const x = pick(cand); x.lv++; msg = BB.BALL[x.id].name + " Lv." + x.lv + " 강화!"; }
        else { BB.gainGold(run, 30); msg = "골드 +30"; }
      }
      BB.audio.level();
      toast(msg, 1400);
      closeModal();
      S.won = false;
      completeNode();
    });
  }

  /* ---------------------------------------------------------- 상점 */
  function priceOf(base) {
    const run = BB.run;
    const fx = BB.fx(run);
    let m = 1 + (BB.ASC[run.asc] && BB.ASC[run.asc].price || 0) + (fx.priceMul || 0) - (run.buffs.discount || 0);
    return Math.max(5, Math.round(base * m / 5) * 5);
  }

  function shopModal() {
    const run = BB.run;
    const owned = new Set(run.balls.concat(run.bag).map(b => b.id));
    const pool = BB.BALLS.filter(b => !owned.has(b.id) && b.price > 0).sort(() => Math.random() - 0.5).slice(0, 3);
    const relics = BB.RELICS.filter(r => !run.relics.includes(r.id));
    const relic = relics.length ? pick(relics) : null;
    const stock = { balls: pool, relic };
    let bought = { ball: -1, relic: false, heal: false, lv: false, remove: false };
    const render = () => {
      const cat = k => k === "ball" ? `<span class="cat ball">구슬</span>` : k === "relic" ? `<span class="cat relic">유물</span>` : `<span class="cat buff">회복·강화</span>`;
      const lines = [];
      stock.balls.forEach((b, i) => {
        const p = priceOf(b.price);
        lines.push(`<button class="rcard" data-buy="ball" data-i="${i}" ${bought.ball === i || run.gold < p ? "disabled" : ""}>
          <span class="ric">${ico(b.icon)}</span><span class="rt"><b>${b.name}</b><span>${b.desc}</span></span>
          ${cat("ball")}
          <span class="price">${ico("r_coin")} ${bought.ball === i ? "구매됨" : p}</span></button>`);
      });
      if (stock.relic) {
        const p = priceOf(stock.relic.price);
        lines.push(`<button class="rcard" data-buy="relic" ${bought.relic || run.gold < p ? "disabled" : ""}>
          <span class="ric">${ico(stock.relic.icon)}</span><span class="rt"><b>${stock.relic.name}</b><span>${stock.relic.desc}</span></span>
          ${cat("relic")}
          <span class="price">${ico("r_coin")} ${bought.relic ? "구매됨" : p}</span></button>`);
      }
      const healP = 30;
      lines.push(`<button class="rcard" data-buy="heal" ${bought.heal || run.gold < healP || run.hp >= run.maxHp ? "disabled" : ""}>
        <span class="ric">${ico("r_heart")}</span><span class="rt"><b>따뜻한 수프</b><span>체력 30% 회복</span></span>
        ${cat("heal")}
        <span class="price">${ico("r_coin")} ${bought.heal ? "완료" : healP}</span></button>`);
      const rmP = 35;
      const canRm = run.balls.concat(run.bag).length > 1;
      lines.push(`<button class="rcard" data-buy="remove" ${bought.rm || run.gold < rmP || !canRm ? "disabled" : ""}>
        <span class="ric">${ico("r_skull")}</span><span class="rt"><b>구슬 버리기</b><span>가장 약한 구슬 하나를 버린다</span></span>
        ${cat("remove")}
        <span class="price">${ico("r_coin")} ${bought.rm ? "완료" : rmP}</span></button>`);
      const upP = 45;
      const canUp = run.balls.concat(run.bag).some(b => b.lv < 3);
      lines.push(`<button class="rcard" data-buy="upgrade" ${bought.lv || run.gold < upP || !canUp ? "disabled" : ""}>
        <span class="ric">${ico("r_star")}</span><span class="rt"><b>구슬 강화</b><span>구슬 하나를 1강화</span></span>
        ${cat("upgrade")}
        <span class="price">${ico("r_coin")} ${bought.lv ? "완료" : upP}</span></button>`);
      openModal(`
        <div class="mhead"><h3>유령 상점</h3><span class="chip gold" style="margin-left:auto">${ico("r_coin")} ${run.gold}</span></div>
        <div class="mbody">
          <div class="shop-scene">
            <div class="mart" style="background-image:url('${url("bg_shop")}')"></div>
            <img class="merchant" src="${url("shop_merchant")}" alt="">
            <div class="shelf"></div>
            <div class="counter"></div>
            <div class="shop-sign">한 번뿐인 거래</div>
          </div>
          <p style="margin-top:0;font-size:10.5px;color:#cbb8ff">필요한 것만 사 가세요. 상점은 한 번뿐입니다.</p>
          <div class="shop-grid" id="shopGrid">${lines.join("")}</div>
        </div>
        <div class="mfoot"><button class="btn ghost wide" data-act="leave">가게를 나선다</button></div>`, {});
      $("#shopGrid").querySelectorAll("[data-buy]").forEach(btn => btn.onclick = () => buy(btn.dataset.buy, +btn.dataset.i));
      $('[data-act="leave"]').onclick = () => { closeModal(); completeNode(); };
    };
    const buy = (kind, i) => {
      const run = BB.run;
      if (kind === "ball") {
        const b = stock.balls[i]; const p = priceOf(b.price);
        if (run.gold < p) return;
        run.gold -= p;
        const item = { id: b.id, lv: 1 };
        if (run.balls.length < run.slots) run.balls.push(item); else run.bag.push(item);
        bought.ball = i; BB.audio.coin(); toast(b.name + " 구매!", 1200);
      } else if (kind === "relic") {
        const p = priceOf(stock.relic.price);
        if (run.gold < p) return;
        run.gold -= p; BB.addRelic(run, stock.relic.id);
        bought.relic = true; BB.audio.coin(); toast(stock.relic.name + " 획득!", 1200);
        if (BB.fx(run).slot) renderSlots();
        renderDuo();
      } else if (kind === "heal") {
        if (run.gold < 30 || run.hp >= run.maxHp) return;
        run.gold -= 30; BB.heal(run, Math.round(run.maxHp * 0.3));
        bought.heal = true; BB.audio.heal();
      } else if (kind === "remove") {
        if (run.gold < 35) return;
        const pool = run.balls.concat(run.bag).filter(b => (run.balls.length + run.bag.length) > 1);
        if (!pool.length) return;
        pool.sort((a, b) => (a.lv - b.lv) || (BB.BALL[a.id].dmg - BB.BALL[b.id].dmg));
        const worst = pool[0];
        let idx = run.bag.indexOf(worst);
        if (idx >= 0) run.bag.splice(idx, 1);
        else { idx = run.balls.indexOf(worst); if (idx >= 0) run.balls.splice(idx, 1); }
        run.gold -= 35; bought.rm = true; BB.audio.click();
        toast(BB.BALL[worst.id].name + "을(를) 버렸다", 1100);
        renderSlots();
      } else if (kind === "upgrade") {
        if (run.gold < 45) return;
        const cand = run.balls.concat(run.bag).filter(b => b.lv < 3);
        if (!cand.length) return;
        const b = pick(cand); b.lv++;
        run.gold -= 45; bought.lv = true; BB.audio.level();
        toast(BB.BALL[b.id].name + " Lv." + b.lv + "!", 1200);
      }
      updateHud(); render();
      saveRun();
    };
    render();
  }

  /* ---------------------------------------------------------- 모닥불 */
  function campModal() {
    const run = BB.run;
    const healAmt = Math.round(run.maxHp * (0.35 + (BB.fx(run).campMul || 0)) );
    openModal(`
      <div class="mhead"><h3>모닥불</h3></div>
      <div class="mbody">
        <div class="mart" style="background-image:url('${url("bg_camp")}')"></div>
        <p style="margin-top:0">불씨가 아직 살아 있다. 무엇을 할까?</p>
        <div class="reward-cards">
          <button class="rcard" data-act="heal"><span class="ric">${ico("r_heart")}</span><span class="rt"><b>쉬어 간다</b><span>체력 ${healAmt} 회복</span></span></button>
          <button class="rcard" data-act="upgrade"><span class="ric">${ico("r_star")}</span><span class="rt"><b>구슬을 단련한다</b><span>구슬 하나를 1강화</span></span></button>
        </div>
        <div id="campPick" style="margin-top:8px"></div>
      </div>
      <div class="mfoot"><button class="btn ghost wide" data-act="leave">떠난다</button></div>`, {});
    $('[data-act="heal"]').onclick = () => { BB.heal(run, healAmt); BB.audio.heal(); toast("체력 +" + healAmt, 1100); closeModal(); completeNode(); };
    $('[data-act="leave"]').onclick = () => { closeModal(); completeNode(); };
    $('[data-act="upgrade"]').onclick = () => {
      const cand = run.balls.concat(run.bag).filter(b => b.lv < 3);
      if (!cand.length) { toast("강화할 구슬이 없어요", 1200); return; }
      $("#campPick").innerHTML = `<div class="shop-grid">${cand.map((b, i) => `<button class="rcard" data-up="${i}">
        <span class="ric">${ico(BB.BALL[b.id].icon)}</span><span class="rt"><b>${BB.BALL[b.id].name}</b><span>Lv.${b.lv} → Lv.${b.lv + 1}</span></span></button>`).join("")}</div>`;
      $("#campPick").querySelectorAll("[data-up]").forEach(btn => btn.onclick = () => {
        const b = cand[+btn.dataset.up]; b.lv++; BB.audio.level(); toast(BB.BALL[b.id].name + " Lv." + b.lv + "!", 1200);
        closeModal(); completeNode();
      });
    };
  }

  /* ---------------------------------------------------------- 사건 */
  function eventModal() {
    const run = BB.run;
    const ev = pick(BB.EVENTS);
    openModal(`
      <div class="mhead"><h3>${ev.title}</h3></div>
      <div class="mbody">
        <div class="mart" style="background-image:url('${url(ev.art)}')"></div>
        <p style="margin-top:0">${ev.text}</p>
        <div class="reward-cards" id="evChoices">${ev.choices.map((c, i) => `<button class="rcard" data-ev="${i}">
          <span class="ric">${ico(i === 0 ? "r_star" : "r_compass")}</span>
          <span class="rt"><b>${c.label}</b><span>${c.hint}</span></span></button>`).join("")}</div>
        <div id="evResult"></div>
      </div>`, {});
    $("#evChoices").querySelectorAll("[data-ev]").forEach(btn => btn.onclick = () => {
      const c = ev.choices[+btn.dataset.ev];
      const res = c.run(run);
      BB.audio.click();
      $("#evChoices").innerHTML = "";
      $("#evResult").innerHTML = `<div class="evresult">${res}</div><button class="btn gold wide" style="margin-top:10px" data-act="evgo">계속</button>`;
      $('[data-act="evgo"]').onclick = () => { closeModal(); saveRun(); completeNode(); };
      updateHud(); renderDuo();
    });
  }

  function treasureModal() {
    const run = BB.run;
    const gold = 30 + run.zone * 15;
    const relic = BB.grantRandomRelic(run);
    BB.gainGold(run, gold);
    if (relic) renderDuo();
    BB.audio.coin();
    openModal(`
      <div class="mhead"><h3>보물 상자</h3></div>
      <div class="mbody">
        <p style="margin-top:0">상자 안에서 빛이 쏟아졌다. 골드 <b>+${gold}</b>${relic ? `, 유물 <b>${relic.name}</b>` : ""} 획득!</p>
        <div class="reward-cards">${relic ? `<div class="rcard"><span class="ric">${ico(relic.icon)}</span><span class="rt"><b>${relic.name}</b><span>${relic.desc}</span></span></div>` : ""}</div>
      </div>
      <div class="mfoot"><button class="btn gold wide" data-close>챙긴다</button></div>`, { onClose: () => { saveRun(); completeNode(); } });
    BB.audio.win();
  }

  /* ---------------------------------------------------------- 구슬 교체 */
  function swapModal() {
    const run = BB.run;
    const all = run.balls.map((b, i) => ({ b, i, eq: true })).concat(run.bag.map((b, i) => ({ b, i, eq: false })));
    openModal(`
      <div class="mhead"><h3>구슬 교체</h3><button class="close" data-close>✕</button></div>
      <div class="mbody">
        <p style="margin-top:0;font-size:10px;color:#cbb8ff">장착할 구슬을 고르세요. 최대 ${run.slots}개.</p>
        <div class="shop-grid" id="swapGrid">${all.map((x) => `<button class="rcard ${x.eq ? "sel" : ""}" data-sw="${x.eq ? "e" : "b"}:${x.i}">
          <span class="ric">${ico(BB.BALL[x.b.id].icon)}</span>
          <span class="rt"><b>${BB.BALL[x.b.id].name} <span class="lv" style="color:#ffe066">Lv.${x.b.lv}</span></b><span>${BB.BALL[x.b.id].desc}</span></span>
          <span class="tag">${x.eq ? "장착" : "가방"}</span></button>`).join("")}</div>
      </div>
      <div class="mfoot"><button class="btn ghost wide" data-close>닫기</button></div>`, {});
    $("#swapGrid").querySelectorAll("[data-sw]").forEach(btn => btn.onclick = () => {
      const [k, si] = btn.dataset.sw.split(":");
      const i = +si;
      if (k === "e") { run.ballSel = i; renderSlots(); closeModal(); return; }
      // 가방 -> 선택된 슬롯과 교체
      const slot = run.ballSel || 0;
      if (slot >= run.balls.length) run.balls.push(run.bag[i]); else { const tmp = run.balls[slot]; run.balls[slot] = run.bag[i]; run.bag[i] = tmp; }
      if (!run.balls[slot]) run.balls.splice(slot, 1);
      BB.audio.click(); renderSlots(); toast("구슬을 교체했다", 1000); closeModal();
    });
  }

  /* ---------------------------------------------------------- 일시정지/도움말 */
  function pauseModal() {
    const run = BB.run;
    S.paused = true;
    const inBattle = !!BB.battle && S.screen === "battle";
    openModal(`
      <div class="mhead"><h3>잠시 쉼</h3><button class="close" data-close>✕</button></div>
      <div class="mbody">
        <div class="result" style="padding:2px 0">
          <div class="sub">${run.hero.name} · ${run.hero.title}</div>
          <div class="big" style="font-size:22px">${run.zone + 1}구역 · ${BB.ZONES[run.zone].name}</div>
          <div class="stats">
            <span class="chip">${ico("r_heart")} ${run.hp}/${run.maxHp}</span>
            <span class="chip">${ico("r_coin")} ${run.gold}</span>
            <span class="chip">샷 ${run.stats.shots}</span>
            <span class="chip">최고 콤보 ${run.stats.maxCombo}</span>
          </div>
        </div>
        <ul class="help-list">
          <li>아래에서 위로 <b>끌어서 조준</b>, 손을 떼면 발사!</li>
          <li>구슬이 떨어지면 모은 위력만큼 영웅이 공격해요.</li>
          <li>적 머리 위 <b>⚔피해</b>는 그 공격의 피해, 오른쪽 동그라미는 <b>공격까지 남은 샷</b>이에요.</li>
        </ul>
      </div>
      <div class="mfoot" style="flex-wrap:wrap">
        <button class="btn ghost small" data-act="mute" style="flex:1">${BB.audio.isMuted() ? "소리 켜기" : "소리 끄기"}</button>
        <button class="btn ghost small" data-act="codex" style="flex:1">도감</button>
        <button class="btn red small" data-act="quit" style="flex:1 0 100%">모험 포기</button>
        <button class="btn gold wide" data-close>계속하기</button>
      </div>`, {});
    const m = $("#modal");
    m.querySelector('[data-act="mute"]').onclick = () => { BB.audio.setMute(!BB.audio.isMuted()); pauseModal(); };
    m.querySelector('[data-act="codex"]').onclick = () => { S.paused = false; codexModal(); };
    m.querySelector('[data-act="quit"]').onclick = () => {
      if (!confirm("정말 모험을 포기할까요? 이번 기록은 사라져요.")) return;
      S.paused = false; BB.run.over = true; clearSave(); closeModal(); titleScreen();
    };
    const resume = () => { S.paused = false; closeModal(); };
    m.querySelector("[data-close]").onclick = resume;
    m.querySelectorAll("[data-close].wide").forEach(b => b.onclick = resume);
    m.onclick = e => { if (e.target === m) resume(); };
  }

  function helpModal() {
    openModal(`
      <div class="mhead"><h3>어떻게 하는 게임인가요?</h3><button class="close" data-close>✕</button></div>
      <div class="mbody">
        <p><b>구슬을 튕겨 페그를 맞히고, 모은 위력으로 적을 쓰러뜨리는 파칭코 던전</b>이에요.</p>
        <ol class="help-list">
          <li><b>끌어서 조준</b> — 보드 아래에서 위로 드래그하면 점선 궤적이 보여요. 손을 떼면 발사!</li>
          <li><b>페그를 맞힐 때마다 위력이 쌓여요.</b> 황금 별은 그 샷의 위력을 2배로!</li>
          <li><b>구슬이 바닥으로 떨어지면</b> 모은 위력만큼 영웅이 적에게 기술을 날려요.</li>
          <li><b>적 머리 위 숫자</b>는 공격까지 남은 샷. 0이 되면 적이 공격해요.</li>
          <li>아래 <b>구슬 슬롯</b>을 눌러 다음에 쏠 구슬을 바꿀 수 있어요.</li>
          <li>에메랄드 페그는 부서진 페그를 되살리고, 폭탄 통은 두 번 맞히면 터져요.</li>
          <li><b>불·얼음·번개 페그</b>를 한 샷에 3개 맞히면 속성 공명이 터져요. 보드 왼쪽 위 게이지로 확인해요.</li>
          <li><b>청록 가속 링</b>을 통과하면 구슬이 빨라지고 위력이 붙어요. 금빛 범퍼는 튕겨내고, 하나는 좌우로 움직여요.</li>
          <li>3구역 보스를 넘으면 <b>끝없는 심연</b>이 열려요. 층마다 적이 강해지고 보스가 광폭해져요.</li>
        </ol>
      </div>
      <div class="mfoot"><button class="btn gold wide" data-close>알겠어요</button></div>`, {});
    $("#modal").querySelectorAll("[data-close]").forEach(b => b.onclick = () => closeModal());
  }

  /* ---------------------------------------------------------- 도감 */
  function codexModal() {
    let tab = "ball";
    const render = () => {
      let grid = "";
      if (tab === "ball") {
        grid = BB.BALLS.map(b => `<div class="cx"><img src="${url(b.icon)}"><div><b>${b.name}</b><span>${b.desc}</span></div></div>`).join("");
      } else if (tab === "relic") {
        grid = BB.RELICS.map(r => `<div class="cx"><img src="${url(r.icon)}"><div><b>${r.name}</b><span>${r.desc}</span></div></div>`).join("");
      } else if (tab === "mon") {
        grid = Object.keys(BB.ENEMIES).map(k => { const e = BB.ENEMIES[k]; return `<div class="cx"><img src="${url(e.sprite)}"><div><b>${e.name}</b><span>체력 ${e.hp} · 공격 ${e.atk} · ${e.every}샷마다</span></div></div>`; }).join("");
      } else {
        grid = BB.HEROES.map(h => `<div class="cx"><img src="${url(h.sprite)}"><div><b>${h.name} · ${h.title}</b><span>${h.passiveDesc}</span></div></div>`).join("");
      }
      openModal(`
        <div class="mhead"><h3>도감</h3><button class="close" data-close>✕</button></div>
        <div class="codex-tabs">
          ${[["ball", "구슬"], ["relic", "유물"], ["mon", "몬스터"], ["hero", "영웅"]].map(([k, n]) => `<button class="tab ${tab === k ? "on" : ""}" data-tab="${k}">${n}</button>`).join("")}
        </div>
        <div class="mbody"><div class="codex-grid">${grid}</div></div>`, { dismiss: true });
      $("#modal").querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
      $("#modal").querySelectorAll("[data-close]").forEach(b => b.onclick = () => closeModal());
    };
    render();
  }

  /* ---------------------------------------------------------- 패배/승리 */
  function loseBattle() {
    if (S.over) return;
    S.over = true; S.busy = true;
    BB.audio.stopBgm(); BB.audio.lose();
    BB.run.over = true; clearSave();
    if (BB.run.endless) {
      if ((S.meta.endlessBest || 0) < (BB.run.depth || 0)) S.meta.endlessBest = BB.run.depth || 0;
      saveMeta();
    }
    setTimeout(() => {
      openModal(`
        <div class="mhead"><h3>모험이 끝났다</h3></div>
        <div class="mbody">
          <div class="result">
            <div class="spr">${ico(BB.run.hero.sprite)}</div>
            <div class="big">쓰러졌다…</div>
            <div class="sub">${BB.run.endless ? "심연 " + ((BB.run.depth || 0) + 1) + "층 · " : ""}${BB.ZONES[BB.run.zone].name} · ${BB.run.stats.kills}마리 처치 · ${BB.run.stats.shots}샷</div>
            <div class="stats">
              <span class="chip">도달 ${BB.run.endless ? "심연 " + ((BB.run.depth || 0) + 1) + "층" : BB.run.zone + 1 + "구역"}</span>
              <span class="chip">골드 ${BB.run.gold}</span>
              <span class="chip">최고 콤보 ${BB.run.stats.maxCombo}</span>
            </div>
          </div>
          <p style="text-align:center;color:#cbb8ff">다시 도전하면 더 강한 구슬 조합을 만들 수 있어요.</p>
        </div>
        <div class="mfoot"><button class="btn gold wide" data-close>다시 도전</button></div>`, { onClose: () => { S.over = false; S.busy = false; closeModal(); titleScreen(); } });
      const m = $("#modal");
      m.querySelector("[data-close]").onclick = () => { S.over = false; S.busy = false; closeModal(); titleScreen(); };
    }, 700);
  }

  function victoryScreen() {
    const run = BB.run;
    run.over = true; clearSave();
    S.screen = "modal";
    S.meta.clears++;
    // 승천 해금: 클리어할 때마다 +1 (최대 5)
    S.meta.asc = Math.min(5, Math.max(S.meta.asc, S.meta.clears));
    saveMeta();
    if (run.daily) {
      const key = run.daily;
      const score = (run.zone + 1) * 500 + run.stats.kills * 20 + run.gold + run.stats.maxCombo * 5;
      if (!S.meta.daily[key] || S.meta.daily[key].score < score) S.meta.daily[key] = { score, zone: run.zone };
      saveMeta();
    }
    BB.audio.stopBgm(); BB.audio.win();
    openModal(`
      <div class="mhead"><h3>던전 정복!</h3></div>
      <div class="mbody">
        <div class="result">
          <div class="spr">${ico(run.hero.sprite)}</div>
          <div class="big">심연의 끝을 넘었다</div>
          <div class="sub">${run.hero.name} · ${run.hero.title} · 승천 ${run.asc}</div>
          <div class="stats">
            <span class="chip">3구역 완주</span>
            <span class="chip">${run.stats.kills}마리 처치</span>
            <span class="chip">${run.stats.shots}샷</span>
            <span class="chip">최고 콤보 ${run.stats.maxCombo}</span>
            <span class="chip gold">${run.gold} 골드</span>
          </div>
        </div>
        <p style="text-align:center;color:#ffe9a8">승천 ${Math.min(5, S.meta.clears)}단계가 열렸어요. 더 어려운 던전에 도전해 보세요.</p>
      </div>
      <div class="mfoot"><button class="btn gold wide" data-close>타이틀로</button></div>`, { onClose: () => titleScreen() });
    $("#modal").querySelector("[data-close]").onclick = () => { closeModal(); titleScreen(); };
  }

  /* ---------------------------------------------------------- 시작 */
  // QA/개발용 진입점 — ?dev=1 일 때만 열린다.
  if (location.search.indexOf("dev") >= 0) {
    window.BBDEV = {
      start: (hero, asc) => startRun(hero || "lumi", { asc: asc || 0 }),
      battle: (kind) => startBattle(kind || "battle"),
      shop: shopModal, event: eventModal, camp: campModal, treasure: treasureModal,
      reward: rewardModal, title: titleScreen, codex: codexModal, map: showMap,
      victory: victoryScreen, pause: pauseModal
    };
  }
  loadMeta();
  titleScreen();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) BB.audio.stopBgm();
  });
  // 키보드: 스페이스/엔터로 발사 보조는 없음 (드래그가 핵심)
})();
