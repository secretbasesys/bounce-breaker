/* 바운스 브레이커 — WebAudio 사운드 */
(function () {
  const BB = window.BB;
  let ctx = null, master = null, sfxGain = null, musicGain = null;
  let muted = false, musicOn = true, bgmTimer = null, bgmStep = 0, bgmFast = null;
  try { muted = localStorage.getItem("bb_mute") === "1"; } catch (e) {}

  const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.7, 1318.5];

  function ensure() {
    if (ctx) return ctx;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.5; sfxGain.connect(master);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.14; musicGain.connect(master);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slide) {
    const c = ensure(); if (!c) return;
    if (c.state === "suspended") c.resume();
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || "triangle";
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), c.currentTime + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, c.currentTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(sfxGain);
    o.start(); o.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur, vol, freq, q) {
    const c = ensure(); if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq || 900; f.Q.value = q || 0.9;
    const g = c.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start();
  }

  const audio = BB.audio = {
    unlock() { ensure(); if (ctx && ctx.state === "suspended") ctx.resume(); },
    setMute(m) { muted = m; try { localStorage.setItem("bb_mute", m ? "1" : "0"); } catch (e) {} if (master) master.gain.value = m ? 0 : 0.9; },
    isMuted() { return muted; },
    note(combo, crit) {
      const i = Math.min(PENTA.length - 1, (combo || 1) % PENTA.length);
      const f = PENTA[i] * (crit ? 2 : 1);
      tone(f, crit ? 0.22 : 0.13, crit ? "square" : "triangle", crit ? 0.16 : 0.1, 1.0);
      if (crit) tone(f * 1.5, 0.25, "sine", 0.08);
    },
    launch() { noise(0.16, 0.12, 700, 0.7); tone(220, 0.12, "sine", 0.09, 0.6); },
    bump() { tone(180, 0.08, "square", 0.08, 1.2); },
    boom() { noise(0.34, 0.34, 260, 0.5); tone(90, 0.34, "sine", 0.26, 0.5); },
    drain() { tone(300, 0.18, 'sine', 0.08, 0.55); noise(0.12, 0.06, 600, 0.8); },
    warp() { tone(600, 0.18, "sine", 0.12, 2.2); tone(900, 0.14, "triangle", 0.07, 1.4); },
    shoot() { noise(0.1, 0.14, 1500, 0.9); tone(520, 0.18, "sawtooth", 0.06, 0.5); },
    impact() { noise(0.22, 0.26, 380, 0.6); tone(110, 0.24, "square", 0.12, 0.5); },
    hurt() { tone(160, 0.2, "sawtooth", 0.14, 0.6); noise(0.16, 0.14, 300, 0.7); },
    heal() { tone(523, 0.14, "sine", 0.1); setTimeout(() => tone(784, 0.2, "sine", 0.1), 90); },
    coin() { tone(988, 0.07, "square", 0.08); setTimeout(() => tone(1319, 0.1, "square", 0.07), 60); },
    click() { tone(660, 0.05, "square", 0.05, 1.1); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, "triangle", 0.12), i * 110)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, "sine", 0.12), i * 150)); },
    level() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, "square", 0.08), i * 80)); },
    startBgm(fast) {
      if (!musicOn || muted) return;
      const c = ensure(); if (!c) return;
      if (bgmTimer) {
        if (bgmFast === !!fast) return;
        clearInterval(bgmTimer); bgmTimer = null;
      }
      bgmFast = !!fast;
      const seq = fast ? [0, 4, 2, 4, 5, 4, 7, 4, 0, 4, 2, 4, 7, 5, 4, 2] : [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 0];
      const bass = fast ? [130.8, 196.0, 174.6, 196.0] : [130.8, 130.8, 174.6, 196.0];
      bgmStep = 0;
      bgmTimer = setInterval(() => {
        if (!ctx || ctx.state !== "running" || muted) return;
        const i = bgmStep % seq.length;
        const f = PENTA[seq[i]] / 2;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
        o.connect(g); g.connect(musicGain); o.start(); o.stop(ctx.currentTime + 0.36);
        if (i % 4 === 0) {
          const b = ctx.createOscillator(), bg = ctx.createGain();
          b.type = "sine"; b.frequency.value = bass[(bgmStep / 4 | 0) % bass.length];
          bg.gain.setValueAtTime(0.0001, ctx.currentTime);
          bg.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.03);
          bg.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
          b.connect(bg); bg.connect(musicGain); b.start(); b.stop(ctx.currentTime + 0.55);
        }
        bgmStep++;
      }, fast ? 195 : 260);
    },
    stopBgm() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }
  };
})();
