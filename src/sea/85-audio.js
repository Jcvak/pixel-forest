/* ───────── 聲音：全部即時合成 ─────────
   沒有任何音檔。海面上是浪、風、雨與海鳥；頭一沉進水裡，上面的聲音立刻變悶，換成低沉的水聲、氣泡，淺處還有沙粒被湧浪推著滾的細碎聲；
   再往下只剩低沉的水聲、沉船的吱嘎聲和遠方的鯨歌。每一聲咬合、水花、鳥叫都來自畫面上真的在發生的事，左右與遠近依位置而定 */
const Sound = ((() => {
  let ac = null, master, comp, mix = {}, airF, airG, seaG, rev, revIn, noiseB = {}, L = {}, ready = false, muted = false, vol = 0.8, voices = 0, nearK = 1, far = false, cut = 0, last = {}, sub = 0;
  const MIX = { surf: 1, under: 1, animal: 1 }, now = () => ac.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
  function noise(sec, kind) { const sr = ac.sampleRate, n = Math.floor(sec * sr), b = ac.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, br = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'white') d[i] = w * 0.5; else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; } else { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.2; } } const f = Math.floor(sr * 0.25); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); } } return b; }
  /* 大空間的殘響：尾音長、高頻很快消失，像在水裡聽見的回聲 */
  function impulse() { const sr = ac.sampleRate, n = Math.floor(sr * 3.6), b = ac.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = Math.exp(-t * 1.5) * (t < 0.012 ? t / 0.012 : 1), k = 0.62 * Math.exp(-t * 1.9) + 0.03; lp += ((Math.random() * 2 - 1) * a - lp) * k; d[i] = lp * 0.5; } } return b; }
  const G = (v = 1, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q = 0.7, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  const src = (buf, rate = 1) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; return s; };
  const env = (p, t, pts) => { p.cancelScheduledValues(t); p.setValueAtTime(Math.max(1e-4, pts[0][1]), t + pts[0][0]); for (let i = 1; i < pts.length; i++) p.exponentialRampToValueAtTime(Math.max(1e-4, pts[i][1]), t + pts[i][0]); };
  function tone(out, t, dur, fr, am, o = {}) { const s = ac.createOscillator(), g = G(0, out); s.type = o.type || 'sine'; env(s.frequency, t, fr); env(g.gain, t, am); if (o.vib) { const v = ac.createOscillator(), vg = G(o.vib[1]); v.frequency.value = o.vib[0]; v.connect(vg); vg.connect(s.frequency); v.start(t); v.stop(t + dur + 0.05); } if (o.am) { const m = ac.createOscillator(), mg = G(o.am[1]), a = G(1 - o.am[1], g); m.frequency.value = o.am[0]; m.connect(mg); mg.connect(a.gain); s.connect(a); m.start(t); m.stop(t + dur + 0.05); } else s.connect(g); s.start(t); s.stop(t + dur + 0.05); }
  function grain(out, t, dur, buf, type, f0, f1, q, peak, o = {}) { const s = src(noiseB[buf], o.rate || 1), f = F(type, f0, q), g = G(0, out), at = o.at ?? 0.006; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(peak, t + at); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(f); f.connect(g); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02); }
  const gate = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };
  /* 依世界座標定位：離畫面中心越遠越小聲；隔著海面的聲音會悶掉一大半 */
  function place(x, y, z) { const p = proj(x, y, z), dx = p.p > 0 ? (p.x - VIEW.W / 2) / (VIEW.W / 2) : (x - CAM.px) / 260, dy = p.p > 0 ? (p.y - VIEW.H / 2) / (VIEW.H / 2) : 0, a = Math.hypot(dx, dy * 0.8), wet = y < -2, cross = wet ? 1 - sub * 0.86 : sub; return { pan: clamp(dx * 0.7, -0.9, 0.9), g: clamp(1.12 - a * 0.42, 0, 1) * (a > 1.3 ? clamp(2.2 - a) : 1) * clamp(Math.pow(p.p > 0 ? p.p : 0.4, 0.8), 0.15, 1.3) * (wet ? lerp(CAM.e > 0 ? 0.3 : 0.22, 1, sub) : lerp(1, 0.12, sub)), far: clamp(a * 0.35), wet, cross }; }
  function spot(x, y, z, gain, rv, life) { const q = place(x, y, z); if (q.g * gain < 0.004 || voices > 44 || far) return null; voices++; const g = G(gain * q.g), p = ac.createStereoPanner(), f = F('lowpass', q.cross > 0.5 ? 700 : 16000, 0.5); p.pan.value = q.pan; g.connect(f); f.connect(p); p.connect(mix.animal); const w = G(rv + q.far * 0.25 + sub * 0.25, revIn); p.connect(w); setTimeout(() => { voices--; g.disconnect(); f.disconnect(); p.disconnect(); w.disconnect(); }, life * 1000 + 400); return g; }

  const bub = (o, t, n, v = 0.5, f0 = 420, f1 = 1500, span = 0.6) => { for (let i = 0; i < n; i++) { const f = rnd(f0, f1), a = rnd(0, span), d = rnd(0.04, 0.1); tone(o, t + a, d, [[0, f], [d, f * rnd(1.3, 2)]], [[0, 0.001], [d * 0.2, v * rnd(0.4, 1)], [d, 0.001]]); } };
  /* 每一種聲音：[音量, 殘響, 長度, 最短間隔毫秒, 寫法] */
  const S = {
    bite: [0.34, 0.2, 1, 70, (o, t, k) => { grain(o, t, 0.07 + k * 0.05, 'white', 'bandpass', 1500, 380, 0.9, 0.9, { at: 0.002 }); tone(o, t, 0.16, [[0, 170], [0.15, 52]], [[0, 0.001], [0.006, 0.9 * k], [0.16, 0.001]]); if (k > 0.6) { for (let i = 0; i < 3; i++) grain(o, t + 0.03 + i * 0.035, 0.03, 'white', 'bandpass', rnd(1800, 3000), 900, 2, 0.7, { at: 0.001 }); } bub(o, t + 0.05, 5, 0.22); }],
    crunch: [0.4, 0.1, 0.6, 120, (o, t) => { for (let i = 0; i < 5; i++) grain(o, t + i * rnd(0.03, 0.07), 0.025, 'white', 'bandpass', rnd(2200, 3800), 1500, 2.4, 1, { at: 0.001 }); }],
    puff: [0.3, 0.15, 0.9, 200, (o, t) => { tone(o, t, 0.34, [[0, 130], [0.3, 330]], [[0, 0.001], [0.08, 0.6], [0.3, 0.35], [0.34, 0.001]], { type: 'triangle' }); grain(o, t, 0.36, 'pink', 'bandpass', 320, 1300, 0.8, 1.1, { at: 0.12 }); bub(o, t + 0.2, 8, 0.25); }],
    splash: [0.32, 0.25, 1.2, 60, (o, t, k) => { grain(o, t, 0.24 + k * 0.4, 'white', 'bandpass', 2600, 620, 0.5, 0.9, { at: 0.008 }); grain(o, t, 0.2 + k * 0.25, 'brown', 'lowpass', 620, 120, 0.7, 1.7 * k + 0.2); for (let i = 0; i < 7; i++) { const f = rnd(460, 1500); tone(o, t + rnd(0.05, 0.5), 0.07, [[0, f], [0.06, f * 1.7]], [[0, 0.001], [0.008, rnd(0.08, 0.3)], [0.07, 0.001]]); } }],
    ink: [0.2, 0.2, 0.9, 200, (o, t) => { grain(o, t, 0.55, 'pink', 'lowpass', 1500, 220, 0.6, 1.3, { at: 0.03 }); bub(o, t, 6, 0.16, 300, 800); }],
    whoosh: [0.32, 0.25, 1.1, 300, (o, t) => { grain(o, t, 0.75, 'pink', 'bandpass', 240, 1500, 0.9, 1.5, { at: 0.42 }); tone(o, t, 0.6, [[0, 62], [0.4, 96], [0.6, 50]], [[0, 0.001], [0.3, 0.4], [0.6, 0.001]]); }],
    crack: [0.5, 0.5, 1.6, 200, (o, t) => { grain(o, t, 0.045, 'white', 'highpass', 1800, 900, 0.7, 1.7, { at: 0.001 }); tone(o, t, 0.4, [[0, 210], [0.36, 40]], [[0, 0.001], [0.004, 1.1], [0.4, 0.001]]); bub(o, t + 0.05, 16, 0.3, 380, 1700, 0.9); }],
    blow: [0.42, 0.4, 2, 800, (o, t) => { grain(o, t, 1.15, 'white', 'bandpass', 760, 420, 0.7, 1.2, { at: 0.05 }); grain(o, t, 0.8, 'brown', 'lowpass', 520, 130, 0.6, 1.3, { at: 0.03 }); grain(o, t + 1.25, 0.6, 'white', 'bandpass', 500, 950, 1.4, 0.35, { at: 0.35 }); }],
    breath: [0.16, 0.15, 1, 400, (o, t) => { grain(o, t, 0.4, 'white', 'bandpass', 900, 500, 0.9, 0.9, { at: 0.04 }); grain(o, t + 0.5, 0.34, 'white', 'bandpass', 600, 1100, 1.4, 0.4, { at: 0.2 }); }],
    tern: [0.075, 0.35, 2.4, 260, (o, t) => { const n = 1 + (Math.random() * 4 | 0), f = rnd(1250, 1500), bp = F('bandpass', 2900, 1.2, o); let a = 0; for (let i = 0; i < n; i++) { const d = i ? rnd(0.09, 0.15) : rnd(0.16, 0.3); tone(bp, t + a, d, [[0, f * 0.8], [d * 0.22, f * 1.55], [d * 0.6, f * 1.3], [d, f * 0.92]], [[0, 0.001], [d * 0.15, 0.7], [d * 0.7, 0.5], [d, 0.001]], { type: 'sawtooth', vib: [31, 26] }); tone(o, t + a, d, [[0, f * 1.7], [d * 0.25, f * 3.1], [d, f * 1.9]], [[0, 0.001], [d * 0.2, 0.12], [d, 0.001]]); a += d + rnd(0.05, 0.12); } }],
    piper: [0.09, 0.3, 1.8, 500, (o, t) => { for (let i = 0; i < 9; i++) { const f = rnd(3100, 3900), a = i * rnd(0.09, 0.16); tone(o, t + a, 0.09, [[0, f], [0.04, f * 1.16], [0.09, f * 0.9]], [[0, 0.001], [0.01, rnd(0.2, 0.6)], [0.09, 0.001]]); } }],
    bell: [0.1, 0.6, 3.6, 500, (o, t) => { for (const [k, v, d] of [[1, 0.6, 3], [2.41, 0.34, 1.9], [3.9, 0.2, 1.1], [5.3, 0.1, 0.6]]) tone(o, t, d, [[0, 520 * k], [d, 518 * k]], [[0, 0.001], [0.003, v], [d * 0.25, v * 0.4], [d, 0.001]]); }],
    thud: [0.3, 0.1, 0.5, 80, (o, t, k) => { tone(o, t, 0.13, [[0, 210], [0.12, 74]], [[0, 0.001], [0.004, 1 * k], [0.13, 0.001]]); grain(o, t, 0.07, 'white', 'bandpass', 1300, 600, 1, 0.5 * k, { at: 0.002 }); }],
    bubble: [0.12, 0.15, 1.3, 150, (o, t) => bub(o, t, 14, 0.55, 360, 1400, 1)],
    dolphin: [0.055, 0.7, 2.4, 900, (o, t) => { const n = 1 + (Math.random() * 3 | 0); let a = 0; for (let i = 0; i < n; i++) { const f = rnd(3600, 6200), d = rnd(0.25, 0.6), up = Math.random() < 0.5; tone(o, t + a, d, [[0, f], [d * 0.4, f * (up ? 1.7 : 0.72)], [d, f * (up ? 1.2 : 1.5)]], [[0, 0.001], [0.04, 0.6], [d * 0.8, 0.45], [d, 0.001]], { vib: [9, 60] }); a += d + rnd(0.06, 0.2); } if (Math.random() < 0.6) for (let i = 0; i < 16; i++) grain(o, t + a + i * (0.045 - i * 0.0016), 0.008, 'white', 'bandpass', 5200, 4200, 3, 0.8, { at: 0.0008 }); }],
    song: [0.05, 1.1, 9, 6000, (o, t) => { let a = 0; for (let i = 0; i < 3 + (Math.random() * 2 | 0); i++) { const f = rnd(120, 260), d = rnd(1.2, 2.4), g = rnd(0.7, 2.1); tone(o, t + a, d, [[0, f], [d * 0.4, f * g], [d, f * rnd(0.7, 1.3)]], [[0, 0.001], [d * 0.25, 0.7], [d * 0.75, 0.5], [d, 0.001]], { vib: [4.6, 5] }); tone(o, t + a, d, [[0, f * 2.02], [d * 0.4, f * g * 2.02], [d, f * 1.9]], [[0, 0.001], [d * 0.3, 0.16], [d, 0.001]]); a += d + rnd(0.15, 0.7); } }],
    creak: [0.1, 0.8, 2.4, 2500, (o, t) => { const b = F('bandpass', rnd(420, 700), 6, o), f = rnd(46, 70), d = rnd(0.8, 1.6); tone(b, t, d, [[0, f], [d * 0.5, f * 1.5], [d, f * 0.9]], [[0, 0.001], [d * 0.3, 1.4], [d * 0.8, 0.8], [d, 0.001]], { type: 'sawtooth', am: [17, 0.5] }); }],
    drop: [0.12, 0.2, 0.7, 60, (o, t) => { for (let i = 0; i < 4; i++) { const f = rnd(700, 1500); tone(o, t + i * rnd(0.03, 0.09), 0.09, [[0, f], [0.03, f * 0.85], [0.09, f * 1.7]], [[0, 0.001], [0.004, 0.6], [0.09, 0.001]]); } }],
    dive: [0.3, 0.3, 1.8, 900, (o, t) => { grain(o, t, 0.6, 'white', 'lowpass', 3200, 260, 0.6, 1, { at: 0.02 }); bub(o, t + 0.08, 22, 0.3, 300, 1300, 1.2); }],
  };

  function bed() {
    const mk = (to, buf, type, f, q, rate = 1) => { const s = src(noiseB[buf], rate), fl = F(type, f, q), g = G(0, to); s.connect(fl); fl.connect(g); s.start(0, Math.random() * 3); return { f: fl, g }; }, A = mix.surf, U = mix.under;
    L.far = mk(A, 'brown', 'lowpass', 260, 0.4, 0.8); L.wash = mk(A, 'pink', 'bandpass', 900, 0.4); L.fizz = mk(A, 'white', 'highpass', 3600, 0.4, 0.8); L.shore = mk(A, 'pink', 'bandpass', 520, 0.5, 0.7); L.shoreHi = mk(A, 'white', 'bandpass', 2900, 0.5, 0.9);
    L.wind = mk(A, 'pink', 'bandpass', 420, 0.8, 0.8); L.howl = mk(A, 'pink', 'bandpass', 640, 7, 0.9); L.rain = mk(A, 'white', 'bandpass', 3600, 0.35); L.rainLo = mk(A, 'pink', 'highpass', 700, 0.4);
    L.hum = mk(U, 'brown', 'lowpass', 190, 0.6, 0.6); L.flow = mk(U, 'pink', 'bandpass', 420, 0.7, 0.5); L.patter = mk(U, 'white', 'bandpass', 2400, 0.8, 0.8);
  }
  let tSand = 0, tBub = 0, tTern = 4, tDol = 3, tSong = 14, tCreak = 5, wasSub = 0;
  const lev = () => (muted ? 0 : vol * nearK);
  function update(dt) {
    if (!ready || far || ac.state !== 'running') return; const E = Weather.env, C = CAM, t = now(), set = (p, v, k = 0.2) => p.setTargetAtTime(v, t, k), w = Math.abs(Weather.now), g2 = w * w / (1 + 0.9 * w * w); sub = approach(sub, sstep(5, -9, C.y), 9, dt); const s = sub, dep = C.dep, shal = 1 - sstep(60, 420, dep), hi = C.e;
    set(airF.frequency, lerp(19000, 480, Math.sqrt(s)), 0.08); set(airG.gain, lerp(1 - hi * 0.25, 0.34 * (1 - sstep(20, 420, dep)), s), 0.1); set(seaG.gain, s, 0.1);
    if (s > 0.5 && wasSub < 0.5 && gate('dv', 900)) api.at('dive', C.px, C.y - 4, 60, 1); wasSub = s;
    // 浪：遠處海面的低鳴，加上一波一波拍上沙灘的浪花
    const wave = clamp(E.wave / 9), sw = Math.pow(0.5 + 0.5 * Math.sin(t * 0.72), 2.2), sw2 = Math.pow(0.5 + 0.5 * Math.sin(t * 0.72 - 0.9), 3), near = clamp(1.15 - Math.abs(C.px) / 520) * (1 - hi * 0.3), a = E.aSurf;
    set(L.far.g.gain, 0.12 + 0.32 * wave); set(L.far.f.frequency, 220 + 260 * wave); set(L.wash.g.gain, (0.022 + 0.09 * wave) * (0.6 + 0.4 * sw)); set(L.fizz.g.gain, 0.007 * a + 0.03 * wave * sw); set(L.shore.g.gain, near * a * (0.045 + 0.23 * sw), 0.12); set(L.shore.f.frequency, 400 + 500 * sw); set(L.shoreHi.g.gain, near * a * (0.009 + 0.075 * sw2), 0.12); set(L.shoreHi.f.frequency, 2200 + 1700 * sw2);
    set(L.wind.g.gain, 0.05 * w * E.aWind + 0.16 * g2); set(L.wind.f.frequency, 300 + 460 * w); set(L.howl.g.gain, 0.16 * clamp(w - 0.7, 0, 0.8) * (0.7 + 0.3 * Math.sin(t * 0.7))); set(L.howl.f.frequency, 420 + 330 * w + 70 * Math.sin(t * 0.41), 0.4); set(L.rain.g.gain, 0.15 * E.rain * (0.7 + 0.3 * E.rain), 0.4); set(L.rainLo.g.gain, 0.12 * E.rain, 0.4);
    // 水下
    set(L.hum.g.gain, 0.15 + 0.03 * (1 - shal)); set(L.hum.f.frequency, lerp(150, 210, shal)); set(L.flow.g.gain, 0.06 * shal * (0.7 + 0.3 * Math.sin(t * 0.5)) + 0.022); set(L.patter.g.gain, 0.05 * E.rain * (1 - sstep(10, 260, dep)));
    if (s > 0.4) {
      if (dep < 170 && (tSand -= dt) < 0) { tSand = rnd(0.05, 0.4) * (1.6 - sw) * (1 + dep / 90); const g = G(rnd(0.003, 0.011) * shal), p = ac.createStereoPanner(); p.pan.value = rnd(-0.9, 0.9); g.connect(p); p.connect(mix.under); grain(g, t, 0.006, 'white', 'bandpass', rnd(2600, 6200), 2400, 2.4, 2, { at: 0.0005 }); setTimeout(() => { g.disconnect(); p.disconnect(); }, 200); }
      if ((tBub -= dt) < 0) { tBub = rnd(1.4, 5); api.at('bubble', C.px + rnd(-200, 200), C.y + rnd(-60, 60), 40, rnd(0.2, 0.6)); } if ((tSong -= dt) < 0 && dep > 70) { tSong = rnd(26, 58); api.at('song', C.px + rnd(-240, 240), C.y, -100, rnd(0.5, 1)); } if ((tCreak -= dt) < 0) { tCreak = rnd(5, 13); if (hyp(C.px - Marks.wreck[0], C.y - Marks.wreck[1]) < 300) api.at('creak', Marks.wreck[0], Marks.wreck[1] + 20, 0, 1); }
    } else if (E.aGull > 0.05 && dep < 1 && (tTern -= dt) < 0) { tTern = rnd(3, 9) / E.aGull; const g = Life.by.tern.filter((f) => !f.dead && !f.st); if (g.length) { const f = R.pick(g); api.at('tern', f.x, f.y, f.z, rnd(0.35, 0.8)); } }
    if ((tDol -= dt) < 0) { tDol = rnd(1.6, 6); const d = Life.schools.find((q) => q.k === 'dolphin'); if (d && hyp(d.x - C.px, (d.y - C.y) * 1.2) < 430) api.at('dolphin', d.x, d.y, d.z, s > 0.5 ? 1 : 0.8); }
  }
  /* 雷：先是劈啪撕裂，再來是滾過海面的低頻 */
  function thunder(delay, pw = 1, p = 0) {
    if (!ready || far) return; const t = now() + delay, near = clamp(1 - delay / 2.8), out = G(0.52 * pw), pn = ac.createStereoPanner(); pn.pan.value = clamp(p * 0.6, -1, 1); out.connect(pn); pn.connect(mix.surf); pn.connect(G(0.4 * (1 - sub * 0.7), revIn)); setTimeout(() => { out.disconnect(); pn.disconnect(); }, (delay + 9) * 1000);
    if (near > 0.3) for (let i = 0; i < 5; i++) grain(out, t + i * rnd(0.015, 0.06), rnd(0.08, 0.3), 'white', 'bandpass', rnd(1200, 4200), rnd(300, 900), 0.6, 0.55 * near, { at: 0.002 });
    const s = src(noiseB.brown, 0.6), f = F('lowpass', 90 + near * 240, 0.5), g = G(0, out), dur = rnd(4.5, 7.5); let a = t; g.gain.setValueAtTime(1e-4, t); g.gain.linearRampToValueAtTime(1.5, t + 0.05 + (1 - near) * 0.5); a += 0.4 + (1 - near) * 0.5; while (a < t + dur) { const k = 1 - (a - t) / dur; g.gain.linearRampToValueAtTime(rnd(0.35, 1.25) * k * k + 0.02, a); a += rnd(0.16, 0.55); } g.gain.linearRampToValueAtTime(1e-4, t + dur + 0.5); s.connect(f); f.connect(g); s.start(t); s.stop(t + dur + 0.8); tone(out, t, 1.6, [[0, 58], [1.5, 30]], [[0, 0.001], [0.05, 0.6 * pw], [1.5, 0.001]]);
  }
  const api = {
    get ready() { return ready; }, get ctx() { return ac; }, get muted() { return muted; }, get mix() { return MIX; }, names: Object.keys(S),
    /* 瀏覽器規定必須由使用者的動作啟動 */
    async start(ctx) {
      if (ready) { await ac.resume?.(); return true; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ac = ctx || new AC({ latencyHint: 'interactive' });
      comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = 0.006; comp.release.value = 0.25; master = G(0, ac.destination); const lim = ac.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const y = (i / 1024 - 1) * 3, a = Math.abs(y); cv[i] = Math.sign(y) * (a < 0.6 ? a : 0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34)); } lim.curve = cv; lim.connect(master); comp.connect(G(1.5 / 3, lim));
      airF = F('lowpass', 19000, 0.4, (airG = G(1, comp))); seaG = G(0, comp); mix.surf = G(MIX.surf, airF); mix.under = G(MIX.under, seaG); mix.animal = G(MIX.animal, comp); rev = ac.createConvolver(); rev.normalize = false; rev.buffer = impulse(); revIn = G(0.5, rev); rev.connect(G(0.2, comp));
      noiseB = { white: noise(4, 'white'), pink: noise(5, 'pink'), brown: noise(6, 'brown') }; bed(); ready = true; await ac.resume?.().catch(() => {}); master.gain.setTargetAtTime(lev(), now(), 0.9); return true;
    },
    update, thunder,
    setMuted(m) { muted = m; if (ready) master.gain.setTargetAtTime(lev(), now(), 0.12); }, setVolume(v) { vol = v; if (ready && !muted) master.gain.setTargetAtTime(lev(), now(), 0.05); },
    /* 離得多近：0 完全聽不到，過一會兒就把整組聲音拔掉省電 */
    near(k, dt) { if (Math.abs(k - nearK) > 0.003 || (k === 0) !== (nearK === 0)) { nearK = k; if (ready) master.gain.setTargetAtTime(lev(), now(), 0.12); } if (!ready) return; if (k > 0) { cut = 0; if (far) { far = false; master.connect(ac.destination); } } else if (!far && (cut += dt) > 1.6) { far = true; master.disconnect(); } }, get far() { return far; }, setMix(k, v) { MIX[k] = v; if (ready) mix[k].gain.setTargetAtTime(v, now(), 0.08); },
    tap(n) { master.connect(n); }, suspend() { if (ready) ac.suspend(); }, resume() { if (ready) ac.resume(); },
    at(name, x, y, z, k = 1) { if (!ready || muted || ac.state !== 'running') return; const s = S[name] || Land.vox[name]; if (!s || !gate(name, s[3])) return; const o = spot(x, y, z, s[0] * clamp(k, 0, 1.4), s[1], s[2]); if (o) s[4](o, now() + 0.01, clamp(k, 0.2, 1.2), tone, grain); },
    /* 切換天氣時的一聲輕響 */
    chime(kind = 0) { if (!ready || muted || far) return; const o = G(0.045, mix.animal), t = now(), sc = [[0, 4, 7, 11], [0, 3, 7, 10], [0, 2, 7, 9]][kind % 3]; o.connect(G(0.9, revIn)); sc.forEach((n, i) => { const f = 392 * Math.pow(2, n / 12); tone(o, t + i * 0.12, 2, [[0, f], [2, f]], [[0, 0.001], [0.01, 0.5], [0.4, 0.14], [2, 0.001]]); tone(o, t + i * 0.12, 0.4, [[0, f * 4], [0.4, f * 3.98]], [[0, 0.001], [0.003, 0.08], [0.4, 0.001]]); }); setTimeout(() => o.disconnect(), 4000); },
  };
  return api;
})());
