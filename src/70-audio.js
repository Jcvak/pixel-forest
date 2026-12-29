/* ───────── 聲音：全部即時合成 ─────────
   沒有任何音檔。風聲跟著同一個風場、雨滴密度跟著雨量、鳥叫來自畫面上真正停在枝頭的那隻鳥，
   左右聲道與遠近依照聲源在畫面中的位置 */
const Sound = (window.Sound = (() => {
  let ac = null, master, comp, bus = {}, rev, revIn, muffle, noiseB = {}, loops = {}, ready = false, muted = false, vol = 0.8, voices = 0, nearK = 1, far = false, cut = 0, last = {};
  const now = () => ac.currentTime, rnd = (a, b) => a + Math.random() * (b - a), db = (v) => Math.pow(10, v / 20);
  const MIX = { wind: 1, water: 1, animal: 1 }; let indoor = false, inK = 0, tFire = 0;

  /* ── 素材：各種顏色的噪音、森林殘響 ── */
  function noise(sec, kind) {
    const sr = ac.sampleRate, n = Math.floor(sec * sr), b = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, br = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'white') d[i] = w * 0.5; else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; } else { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.2; } } const f = Math.floor(sr * 0.25); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); } }
    return b;
  }
  /* 樹林的殘響：早期反射來自樹幹，尾音短而柔，高頻很快被葉子吸收 */
  function impulse() {
    const sr = ac.sampleRate, n = Math.floor(sr * 2.4), b = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = 1 - Math.exp(-(0.55 * Math.exp(-t * 2.2) + 0.03)); lp += ((Math.random() * 2 - 1) - lp) * a; d[i] = lp * Math.exp(-t * 3.1) * 0.5 * Math.min(1, t / 0.012); } for (let k = 0; k < 26; k++) { const i = Math.floor((0.011 + Math.pow(Math.random(), 1.4) * 0.21) * sr); d[i] += rnd(-0.6, 0.6) * Math.exp(-i / sr * 9); } }
    return b;
  }
  const G = (v = 1, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q = 0.7, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  const src = (buf, loop, rate = 1) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = !!loop; s.playbackRate.value = rate; return s; };
  const pan = (p, to) => { const n = ac.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(to); return n; };

  /* 依世界座標求左右位置與距離衰減 */
  function place(o) {
    if (o.room) return { pan: clamp((o.x - o.cx) / 260, -0.8, 0.8), g: 1, far: 0 };
    const x = o.x ?? o, z = o.z ?? 0, w = Math.max(90, CAM.d - z * CAM.c), p = CAM.f / w, dx = (x - CAM.x) * p / (VIEW.W * 0.5), dy = (z * CAM.s * p) / (VIEW.H * 0.7), a = Math.hypot(dx, dy);
    return { pan: clamp(dx * 0.75, -0.9, 0.9), g: clamp(1.15 - a * 0.45, 0, 1) * (a > 1.25 ? clamp(2.1 - a) : 1) * clamp(Math.pow(p, 0.9), 0.12, 1.3), far: clamp(a * 0.4 + Math.max(0, 1 / p - 1) * 0.5) };
  }
  /* 一次性的發聲點：音量、定位、殘響量；結束後自行釋放 */
  function spotAt(at, gain, wet, busName, life) {
    const q = place(at); if (q.g * gain < 0.004 || voices > 46 || far) return null; voices++; const g = G(gain * q.g), p = pan(q.pan, bus[busName]); g.connect(p); const w = G(wet + q.far * 0.25, revIn); p.connect(w); setTimeout(() => { voices--; g.disconnect(); p.disconnect(); w.disconnect(); }, life * 1000 + 300); return g;
  }
  const env = (p, t, pts) => { p.cancelScheduledValues(t); p.setValueAtTime(Math.max(1e-4, pts[0][1]), t + pts[0][0]); for (let i = 1; i < pts.length; i++) p.exponentialRampToValueAtTime(Math.max(1e-4, pts[i][1]), t + pts[i][0]); };
  /* 音調：頻率曲線、音量曲線，可加顫音與泛音 */
  function tone(out, t, dur, fr, am, o = {}) { const s = ac.createOscillator(), g = G(0, out); s.type = o.type || 'sine'; env(s.frequency, t, fr); env(g.gain, t, am); if (o.vib) { const v = ac.createOscillator(), vg = G(o.vib[1]); v.frequency.value = o.vib[0]; v.connect(vg); vg.connect(s.frequency); v.start(t); v.stop(t + dur + 0.05); } if (o.fm) { const m = ac.createOscillator(), mg = G(o.fm[1]); m.frequency.value = o.fm[0]; m.connect(mg); mg.connect(s.frequency); m.start(t); m.stop(t + dur + 0.05); } if (o.am) { const m = ac.createOscillator(), mg = G(o.am[1]), ag = G(1); m.type = o.am[2] || 'sine'; m.frequency.value = o.am[0]; m.connect(mg); mg.connect(ag.gain); g.disconnect(); g.connect(ag); ag.connect(out); m.start(t); m.stop(t + dur + 0.05); } s.connect(g); s.start(t); s.stop(t + dur + 0.05); return s; }
  /* 噪音顆粒：腳步、撥葉、水花 */
  function grain(out, t, dur, buf, type, f0, f1, q, peak, o = {}) { const s = src(noiseB[buf], true, o.rate || 1), f = F(type, f0, q), g = G(0, out); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const at = o.at ?? 0.006; g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(peak, t + at); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(f); f.connect(g); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02); }
  const lev = () => (muted ? 0 : vol * nearK);
  const gate = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };

  /* ── 環境音床 ── */
  function bed() {
    // 風：低頻隆隆、中頻呼嘯、高頻葉浪，三層各自跟著陣風變化，左右略有時間差
    const W = (loops.wind = {}); const mk = (buf, type, f, q, rate = 1) => { const s = src(noiseB[buf], true, rate), fl = F(type, f, q), g = G(0, bus.wind); s.connect(fl); fl.connect(g); s.start(0, Math.random() * 3); return { s, f: fl, g }; };
    W.low = mk('brown', 'lowpass', 180, 0.4, 0.7); W.mid = mk('pink', 'bandpass', 420, 0.8, 0.8); W.howl = mk('pink', 'bandpass', 620, 7, 0.9); W.leaf = mk('white', 'bandpass', 3800, 0.45); W.leaf2 = mk('white', 'highpass', 6200, 0.4, 0.83);
    // 雨：遠處的整片沙沙聲，加上近處打在葉面的顆粒
    const N = (loops.rain = {}); N.far = mk2('pink', 'highpass', 900, 0.4); N.hiss = mk2('white', 'bandpass', 5200, 0.35); N.low = mk2('brown', 'lowpass', 420, 0.4); function mk2(...a) { const q = mk(...a); q.g.disconnect(); q.g.connect(bus.water); return q; }
    // 瀑布與溪流
    const S = (loops.stream = { p: ac.createStereoPanner(), g: G(0) }); S.g.connect(S.p); S.p.connect(bus.water); S.g.connect(G(0.25, revIn)); const st = (buf, type, f, q, v, r = 1) => { const s = src(noiseB[buf], true, r), fl = F(type, f, q), g = G(v, S.g); s.connect(fl); fl.connect(g); s.start(0, Math.random() * 3); return { f: fl, g }; }; S.a = st('pink', 'bandpass', 820, 0.55, 0.66); S.b = st('white', 'bandpass', 2700, 0.45, 0.3); S.c = st('brown', 'bandpass', 230, 0.8, 0.16, 0.9);
    { const s = src(noiseB.brown, true, 0.9), f = F('lowpass', 320, 0.5), g = G(0, bus.home); s.connect(f); f.connect(g); s.start(0, 1); loops.hearth = { f, g }; }
    // 遠方樹林的底噪
    const A2 = (loops.air = mk('pink', 'lowpass', 520, 0.3, 0.5)); A2.g.gain.value = 0.012;
    // 極光：空心五度的微光，幾乎只聽得到殘響
    loops.aurora = [146.8, 220, 293.7, 440, 659.3].map((f, i) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = G(0), p = pan((i - 2) * 0.36, bus.wind); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 1.0035; o.connect(g); o2.connect(G(0.25, g)); g.connect(p); p.connect(G(1.1, revIn)); o.start(); o2.start(); return { g, i }; });
    // 蟋蟀與蟬：幾個固定位置的聲源，各有節奏
    loops.crickets = Array.from({ length: 5 }, (_, i) => { const g = G(0), p = pan([-0.8, -0.35, 0.15, 0.55, 0.9][i], bus.animal); g.connect(p); p.connect(G(0.22, revIn)); return { g, f: 4100 + i * 230 + rnd(-90, 90), t: 0, rate: rnd(0.7, 1.15), n: [3, 4, 3, 2, 4][i] }; });
    loops.cicada = [0, 1].map((i) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = G(0), a = G(0.5), m = ac.createOscillator(), mg = G(0.5), f = F('bandpass', 5200 + i * 700, 3), p = pan(i ? 0.7 : -0.6, bus.animal); o.type = o2.type = 'sawtooth'; o.frequency.value = 5030 + i * 610; o2.frequency.value = 5087 + i * 640; m.type = 'square'; m.frequency.value = 118 + i * 17; m.connect(mg); mg.connect(a.gain); o.connect(a); o2.connect(a); a.connect(f); f.connect(g); g.connect(p); p.connect(G(0.3, revIn)); [o, o2, m].forEach((q) => q.start()); return { g, m, ph: rnd(0, 20) }; });
  }

  /* 每一幀依畫面狀態調整音床 */
  let tDrop = 0, tRustle = 0, tBub = 0, tFar = 1, tFlake = 0;
  function update(dt) {
    if (far || !ready || ac.state !== 'running') return; const E = Weather.env, t = now(), w = Math.abs(Wind.now), set = (p, v, k = 0.18) => p.setTargetAtTime(v, t, k), quiet = 1 - E.aMuffle * 0.55, cold = Weather.acc.cover;
    inK += ((indoor ? 1 : 0) - inK) * Math.min(1, dt * 5); set(muffle.frequency, lerp(lerp(19000, 5200, clamp(E.aMuffle * 1.2)), 620, inK), 0.15);
    // 屋裡的爐火：低低的呼呼聲，加上不規則的劈啪
    if (indoor) { tFire -= dt; if (tFire < 0) { tFire = Math.random() < 0.3 ? rnd(0.02, 0.08) : rnd(0.12, 0.6); const o = spotAt({ room: 1, x: indoor.x, cx: indoor.cx }, rnd(0.03, 0.11), 0.06, 'home', 0.3); if (o) { grain(o, t, rnd(0.008, 0.03), 'white', 'bandpass', rnd(1500, 4800), rnd(800, 1800), 1.4, rnd(0.7, 1.6), { at: 0.001 }); if (Math.random() < 0.25) grain(o, t, 0.06, 'brown', 'lowpass', 500, 160, 0.8, 1.6, { at: 0.002 }); } } }
    set(loops.hearth.g.gain, inK * 0.075 * (0.85 + 0.15 * Math.sin(t * 1.7) + 0.1 * Math.sin(t * 4.3)), 0.2);
    const W = loops.wind, g2 = w * w / (1 + 0.95 * w * w); set(W.low.g.gain, 0.03 * w + 0.13 * g2); set(W.low.f.frequency, 130 + w * 200); set(W.mid.g.gain, 0.05 * w + 0.17 * g2 + 0.034 * cold); set(W.mid.f.frequency, 320 + w * 480); set(W.howl.g.gain, (0.2 * clamp(w - 0.5, 0, 0.8) + 0.035 * cold * w + 0.05 * cold) * (0.7 + 0.3 * Math.sin(t * 0.7))); set(W.howl.f.frequency, 400 + w * 380 + Math.sin(t * 0.41) * 80, 0.4);
    const leafy = (1 - cold * 0.6) * (1 + 0.35 * CAM.top); set(W.leaf.g.gain, (0.03 * w + 0.17 * g2) * leafy, 0.12); set(W.leaf.f.frequency, 2700 + w * 1500); set(W.leaf2.g.gain, 0.06 * g2 * leafy, 0.1);
    for (const o of loops.aurora) set(o.g.gain, E.aurora * 0.0052 * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (0.11 + o.i * 0.037) + o.i * 1.9), 2)), 0.8);
    const r = E.rain; set(loops.rain.far.g.gain, 0.13 * r + 0.07 * r * r, 0.5); set(loops.rain.hiss.g.gain, 0.11 * r * (0.7 + r * 0.4), 0.5); set(loops.rain.low.g.gain, 0.05 * r * r, 0.5);
    const q = place({ x: World.fallX, z: World.fallZ }), fr = 1 - Weather.acc.ice * 0.75; set(loops.stream.p.pan, q.pan * 0.8, 0.3); set(loops.stream.g.gain, 0.2 * q.g * fr * quiet * (1 - 0.18 * CAM.top), 0.3); set(loops.stream.a.f.frequency, 720 + Math.sin(t * 0.9) * 60 + Math.sin(t * 2.3) * 40); set(loops.air.g.gain, 0.02 + 0.03 * cold);
    // 雪花落在積雪上的細碎聲
    tFlake -= dt; if (E.snow > 0.05 && tFlake < 0) { tFlake = rnd(0.03, 0.16) / E.snow; const o = spotAt(CAM.x + rnd(-0.5, 0.5) * VIEW.W, rnd(0.008, 0.024), 0.1, 'water', 0.1); if (o) grain(o, t, rnd(0.008, 0.02), 'white', 'highpass', rnd(3800, 7200), 3200, 0.8, 1, { at: 0.002 }); }
    // 雨點：密度跟著雨量，落在葉面、泥地、水面的音色不同
    tDrop -= dt; if (r > 0.02 && tDrop < 0) { tDrop = rnd(0.01, 0.05) / Math.max(0.12, r); const x = CAM.x + rnd(-0.5, 0.5) * VIEW.W, z = rnd(-120, 110), o = spotAt({ x, z }, rnd(0.04, 0.13) * (0.5 + r * 0.5), 0.12, 'water', 0.12); if (o) { const wet = Pond.e(x, z) > 0; if (wet) { const f = rnd(900, 2100); tone(o, t, 0.06, [[0, f], [0.05, f * 1.6]], [[0, 0.5], [0.05, 0.001]]); } else grain(o, t, rnd(0.012, 0.03), 'white', 'bandpass', rnd(1400, 5200), rnd(900, 2600), 1.4, rnd(0.5, 1.3), { at: 0.001 }); } }
    // 溪水的咕嚕聲
    tBub -= dt; if (tBub < 0) { tBub = rnd(0.05, 0.22) / Math.max(0.2, fr); const o = spotAt({ x: World.fallX + rnd(-30, 20), z: World.fallZ }, 0.035 * fr * quiet, 0.2, 'water', 0.16); if (o) { const f = rnd(340, 1150); tone(o, t, 0.09, [[0, f], [0.08, f * rnd(1.25, 1.9)]], [[0, 0.001], [0.012, 0.8], [0.09, 0.001]]); } }
    // 陣風吹過時某棵樹沙沙作響
    tRustle -= dt; if (w > 0.3 && tRustle < 0) { tRustle = rnd(0.25, 1.4) / w; const o = spotAt(CAM.x + rnd(-0.5, 0.5) * VIEW.W, 0.05 * w * leafy, 0.2, 'wind', 1); if (o) grain(o, t, rnd(0.35, 0.9), 'white', 'bandpass', rnd(2200, 4200), rnd(2800, 5600), 0.7, 0.8, { at: rnd(0.12, 0.35) }); }
    // 遠方看不見的鳥：清晨最熱鬧；偶爾有啄木鳥與布穀鳥
    tFar -= dt; if (E.aBird > 0.1 && tFar < 0) { tFar = rnd(0.5, 2.6) / E.aBird; const x = CAM.x + rnd(-0.75, 0.75) * VIEW.W, k = Math.random(), o = spotAt(x, 0.075 * clamp(E.aBird, 0.3, 1.2), 1.1, 'animal', 3.2); if (o) { const lp = F('lowpass', 5200, 0.4, o); if (k < 0.05) { const n = 11 + (Math.random() * 6 | 0); for (let i = 0; i < n; i++) grain(lp, t + 0.05 + i * 0.052, 0.035, 'brown', 'bandpass', 940, 720, 5, 5 * Math.sin((i + 1.5) / (n + 2) * PI), { at: 0.001 }); } else if (k < 0.11 && E.sunI > 0.3) { for (let i = 0; i < 3; i++) { tone(lp, t + i * 1.02, 0.17, [[0, 660], [0.17, 640]], [[0, 0.001], [0.03, 0.9], [0.13, 0.7], [0.17, 0.001]]); tone(lp, t + i * 1.02 + 0.3, 0.26, [[0, 540], [0.26, 518]], [[0, 0.001], [0.04, 0.8], [0.2, 0.6], [0.26, 0.001]]); } } else BIRD[Math.random() * 6 | 0](lp, t + 0.03); } }
    // 蟋蟀：每聲由 2 到 4 個脈衝組成，天氣愈冷叫得愈慢
    const cr = E.aCricket; for (const c of loops.crickets) { c.t -= dt; if (cr > 0.03 && c.t < 0) { c.t = rnd(0.42, 0.62) / c.rate; if (Math.random() < 0.9) { const s = ac.createOscillator(), g = G(0, c.g); s.frequency.value = c.f; for (let i = 0; i < c.n; i++) { const a = t + 0.02 + i * 0.044; g.gain.setValueAtTime(1e-4, a); g.gain.linearRampToValueAtTime(0.5, a + 0.009); g.gain.linearRampToValueAtTime(1e-4, a + 0.032); } s.connect(g); s.start(t); s.stop(t + 0.3); } } set(c.g.gain, 0.05 * cr, 0.5); }
    for (const c of loops.cicada) { c.ph += dt; const k = Math.max(0, Math.sin(c.ph * 0.42) * 0.7 + Math.sin(c.ph * 0.17) * 0.5); set(c.g.gain, 0.03 * E.aCicada * k, 0.7); set(c.m.frequency, 100 + k * 46, 0.8); }
  }

  /* ── 雷：先是劈啪撕裂，再來是滾過山谷的低頻 ── */
  function thunder(delay, pw = 1, p = 0) {
    if (!ready || far) return; const t = now() + delay, near = clamp(1 - delay / 2.8), out = G(0.52 * pw), pn = pan(p * 0.6, bus.water); out.connect(pn); pn.connect(G(0.5, revIn)); setTimeout(() => { out.disconnect(); pn.disconnect(); }, (delay + 9) * 1000);
    if (near > 0.3) for (let i = 0; i < 5; i++) grain(out, t + i * rnd(0.015, 0.06), rnd(0.08, 0.3), 'white', 'bandpass', rnd(1200, 4200), rnd(300, 900), 0.6, 0.55 * near, { at: 0.002 });
    const s = src(noiseB.brown, true, 0.6), f = F('lowpass', 90 + near * 240, 0.5), g = G(0, out), dur = rnd(4.5, 7.5); let a = t; g.gain.setValueAtTime(1e-4, t); g.gain.linearRampToValueAtTime(1.5, t + 0.05 + (1 - near) * 0.5); a += 0.4; while (a < t + dur) { const k = 1 - (a - t) / dur; g.gain.linearRampToValueAtTime(rnd(0.35, 1.25) * k * k + 0.02, a); f.frequency.linearRampToValueAtTime(rnd(60, 130) + near * 190 * k, a); a += rnd(0.16, 0.55); } g.gain.linearRampToValueAtTime(1e-4, t + dur + 0.3); s.connect(f); f.connect(g); s.start(t); s.stop(t + dur + 0.5);
    tone(out, t, 1.6, [[0, 58], [1.5, 30]], [[0, 0.001], [0.05, 0.6 * pw], [1.5, 0.001]]);
  }

  /* ── 鳥：六種各有自己的樂句，回傳長度讓鳥嘴同步 ── */
  const BIRD = [
    (o, t) => { let a = 0; const n = 4 + (Math.random() * 5 | 0); for (let i = 0; i < n; i++) { const f = rnd(2100, 3300), d = rnd(0.09, 0.2); tone(o, t + a, d, [[0, f], [d * 0.45, f * rnd(1.12, 1.4)], [d, f * rnd(0.86, 1.1)]], [[0, 0.001], [d * 0.2, 0.5], [d * 0.7, 0.36], [d, 0.001]], { vib: [28, 40] }); a += d + rnd(0.03, 0.12); } return a; }, // 知更鳥：婉轉的長句
    (o, t) => { const n = 3 + (Math.random() * 3 | 0), hi = rnd(4300, 4800), lo = hi * 0.78; for (let i = 0; i < n; i++) { tone(o, t + i * 0.27, 0.1, [[0, hi], [0.1, hi * 0.985]], [[0, 0.001], [0.012, 0.42], [0.08, 0.3], [0.1, 0.001]]); tone(o, t + i * 0.27 + 0.12, 0.12, [[0, lo], [0.12, lo * 0.98]], [[0, 0.001], [0.012, 0.46], [0.1, 0.3], [0.12, 0.001]]); } return n * 0.27; }, // 山雀：滴—答、滴—答
    (o, t) => { const f = rnd(2900, 3500); for (let i = 0; i < 3; i++) tone(o, t + i * 0.22, 0.18, [[0, f * (1.2 - i * 0.12)], [0.06, f * (1.42 - i * 0.14)], [0.18, f * (0.94 - i * 0.05)]], [[0, 0.001], [0.03, 0.46], [0.12, 0.3], [0.18, 0.001]], { vib: [46, 90] }); return 0.68; }, // 藍鶲：三個下滑音
    (o, t) => { const n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const f = rnd(3500, 4300); tone(o, t + i * rnd(0.13, 0.19), 0.075, [[0, f], [0.025, f * 1.32], [0.075, f * 0.82]], [[0, 0.001], [0.008, 0.5], [0.075, 0.001]], { type: 'triangle' }); } return n * 0.17; }, // 麻雀：啾啾
    (o, t) => { const f = rnd(1900, 2300); for (let i = 0; i < 3; i++) tone(o, t + i * 0.34, 0.3, [[0, f * 1.7], [0.1, f * 1.15], [0.3, f]], [[0, 0.001], [0.04, 0.5], [0.22, 0.34], [0.3, 0.001]]); for (let i = 0; i < 5; i++) tone(o, t + 1.08 + i * 0.1, 0.07, [[0, f * 1.05], [0.07, f * 1.4]], [[0, 0.001], [0.015, 0.4], [0.07, 0.001]]); return 1.6; }, // 紅雀：口哨接連音
    (o, t) => { const n = 10 + (Math.random() * 10 | 0), f = rnd(3700, 4400); for (let i = 0; i < n; i++) tone(o, t + i * 0.055, 0.042, [[0, f * (1 + i * 0.008)], [0.042, f * 1.12]], [[0, 0.001], [0.01, 0.3 + 0.2 * Math.sin(i / n * PI)], [0.042, 0.001]]); return n * 0.055; }, // 金翅雀：顫音
  ];
  const API = {
    get ready() { return ready; }, get ctx() { return ac; }, get muted() { return muted; }, get volume() { return vol; },
    /* 瀏覽器規定必須由使用者的動作啟動 */
    async start(ctx) {
      if (ready) { if (ac.resume) await ac.resume(); return true; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC && !ctx) return false; ac = ctx || new AC({ latencyHint: 'interactive' });
      comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = 0.006; comp.release.value = 0.25; master = G(0); const lim = ac.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const y = (i / 1024 - 1) * 3, a = Math.abs(y); cv[i] = Math.sign(y) * (a < 0.6 ? a : 0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34)); } lim.curve = cv; lim.connect(master); comp.connect(G(1.55 / 3, lim)); master.connect(ac.destination); muffle = F('lowpass', 19000, 0.4, comp);
      for (const k of ['wind', 'water', 'animal']) bus[k] = G(MIX[k], muffle); bus.home = G(1, comp); rev = ac.createConvolver(); rev.normalize = false; rev.buffer = impulse(); revIn = G(0.5, rev); rev.connect(G(0.16, muffle));
      noiseB = { white: noise(4, 'white'), pink: noise(5, 'pink'), brown: noise(6, 'brown') }; bed(); ready = true; if (ac.resume && !ctx) await ac.resume().catch(() => {}); master.gain.setTargetAtTime(lev(), now(), ctx ? 0.02 : 0.9); return true;
    },
    update,
    setMuted(m) { muted = m; if (ready) master.gain.setTargetAtTime(lev(), now(), 0.12); }, setVolume(v) { vol = v; if (ready && !muted) master.gain.setTargetAtTime(lev(), now(), 0.05); },
    /* 離得多近：0 完全聽不到，過一會兒就把整組聲音拔掉省電 */
    near(k, dt) { if (Math.abs(k - nearK) > 0.003 || (k === 0) !== (nearK === 0)) { nearK = k; if (ready) master.gain.setTargetAtTime(lev(), now(), 0.12); } if (!ready) return; if (k > 0) { cut = 0; if (far) { far = false; master.connect(ac.destination); } } else if (!far && (cut += dt) > 1.6) { far = true; master.disconnect(); } }, get far() { return far; }, setMix(k, v) { MIX[k] = v; if (ready) bus[k].gain.setTargetAtTime(v, now(), 0.08); }, get mix() { return MIX; },
    tap(n) { master.connect(n); }, untap(n) { try { master.disconnect(n); } catch {} },
    suspend() { if (ready && ac.suspend) ac.suspend(); }, resume() { if (ready && ac.resume) ac.resume(); },
    thunder,
    bird(x, k) { if (!ready) return 0; const o = spotAt(x, 0.14 * clamp(Weather.env.aBird, 0.3, 1), 0.5, 'animal', 2.4); return o ? BIRD[k](o, now() + 0.03) : 0; },
    /* 貓頭鷹：低沉的 呼—呼呼—呼— */
    owl(x) { if (!ready) return; const o = spotAt(x, 0.08, 0.8, 'animal', 3.6); if (!o) return; const t = now() + 0.02, f = rnd(318, 344); for (const [a, d, k] of [[0, 0.42, 1], [0.78, 0.16, 0.97], [1.02, 0.16, 0.97], [1.42, 0.7, 0.95]]) { tone(o, t + a, d, [[0, f * k * 0.92], [d * 0.25, f * k], [d, f * k * 0.9]], [[0, 0.001], [d * 0.24, 0.8], [d * 0.7, 0.55], [d, 0.001]], { vib: [5.5, 4] }); tone(o, t + a, d, [[0, f * k * 1.84], [d, f * k * 1.8]], [[0, 0.001], [d * 0.24, 0.09], [d, 0.001]]); grain(o, t + a, d, 'pink', 'bandpass', 420, 360, 2.5, 0.16, { at: d * 0.25 }); } },
    /* 青蛙：每隻音高不同，由快速脈衝組成 */
    frog(x, i = 0) { if (!ready) return 0; const o = spotAt(x, 0.07, 0.4, 'animal', 1.4); if (!o) return 0; const t = now() + 0.02, base = [430, 640, 310][i % 3] * rnd(0.96, 1.05), n = i % 3 === 1 ? 4 : 2; for (let k = 0; k < n; k++) { const d = i % 3 === 1 ? 0.11 : 0.24, a = k * (d + 0.07); for (const [m, v] of [[1, 0.5], [2.02, 0.4], [3.1, 0.18]]) tone(o, t + a, d, [[0, base * m * 0.86], [d * 0.6, base * m * 1.08], [d, base * m]], [[0, 0.001], [d * 0.2, v], [d * 0.75, v * 0.8], [d, 0.001]], { am: [i % 3 === 2 ? 32 : 58, 0.95, 'square'] }); } return n * (i % 3 === 1 ? 0.18 : 0.31); },
    quack(x, v = 1, deep) { if (!ready) return; const o = spotAt(x, 0.10 * v, 0.25, 'animal', 1.2); if (!o) return; const t = now(), n = 1 + (Math.random() * 3 | 0), f = deep ? 205 : 262, bp = F('bandpass', deep ? 900 : 1250, 1.6, o), bp2 = F('peaking', 2400, 2, bp); bp2.gain.value = 9; for (let i = 0; i < n; i++) { const a = i * 0.21, d = 0.15; tone(bp2, t + a, d, [[0, f * 1.12], [0.04, f * 1.28], [d, f * 0.82]], [[0, 0.001], [0.015, 0.9 - i * 0.18], [0.09, 0.6], [d, 0.001]], { type: 'sawtooth', am: [46, 0.4] }); } },
    peep(x, v = 1) { if (!ready || !gate('peep', 140)) return; const o = spotAt(x, 0.05 * v, 0.3, 'animal', 0.6); if (!o) return; const t = now(), f = rnd(3300, 3900); for (let i = 0; i < 2; i++) tone(o, t + i * 0.13, 0.085, [[0, f], [0.04, f * 1.18], [0.085, f * 0.94]], [[0, 0.001], [0.012, 0.6], [0.085, 0.001]]); },
    snort(x) { if (!ready) return; const o = spotAt(x, 0.16, 0.35, 'animal', 0.6); if (o) { grain(o, now(), 0.24, 'pink', 'bandpass', 1500, 520, 0.9, 1.4, { at: 0.012 }); grain(o, now(), 0.1, 'white', 'highpass', 2600, 1800, 0.6, 0.4, { at: 0.004 }); } },
    yip(x) { if (!ready) return; const o = spotAt(x, 0.08, 0.4, 'animal', 0.8), t = now(); if (o) for (let i = 0; i < 2; i++) tone(o, t + i * 0.19, 0.13, [[0, 720], [0.035, 1180], [0.13, 640]], [[0, 0.001], [0.015, 0.7], [0.08, 0.4], [0.13, 0.001]], { type: 'triangle', am: [70, 0.35] }); },
    chatter(x) { if (!ready || !gate('chat', 500)) return; const o = spotAt(x, 0.07, 0.35, 'animal', 1.4), t = now(); if (o) for (let i = 0; i < 9; i++) { const a = i * 0.075 + rnd(0, 0.012); tone(o, t + a, 0.045, [[0, 2300], [0.045, 1350]], [[0, 0.001], [0.005, 0.5], [0.045, 0.001]], { type: 'square' }); grain(o, t + a, 0.04, 'white', 'bandpass', 3800, 2600, 1.5, 0.35, { at: 0.003 }); } },
    huff(x) { if (!ready) return; const o = spotAt(x, 0.10, 0.15, 'animal', 0.8), t = now(); if (o) for (let i = 0; i < 3; i++) grain(o, t + i * 0.16, 0.1, 'pink', 'bandpass', 1900, 1200, 1.2, 0.9, { at: 0.02 }); },
    /* 狗狗的聲音：和海邊共用同一張表 */
    dog(k, x, v = 1) { const q = DogVox[k]; if (!q || !ready || !gate('d' + k, q[3])) return; const o = spotAt(x, q[0] * clamp(v, 0, 1.4), q[1], q[5] || 'animal', q[2]); if (o) q[4](o, now() + 0.01, clamp(v, 0.2, 1.2), tone, grain); },
    sniff(x) { if (!ready || !gate('sniff', 260)) return; const o = spotAt(x, 0.045, 0.1, 'animal', 0.6), t = now(); if (o) for (let i = 0; i < 3; i++) grain(o, t + i * 0.085, 0.05, 'white', 'bandpass', 2600, 3600, 1.4, 0.8, { at: 0.02 }); },
    /* 腳步：依動物與地面（草、泥、雪、冰）改變 */
    step(x, kind, v = 1) { if (!ready || !gate('s' + kind, kind === 'tiny' ? 70 : 45)) return; const A2 = Weather.acc, snowy = A2.cover > 0.4, wet = A2.wet > 0.6 && !snowy, K = ({ hoof: 0.13, soft: 0.07, tiny: 0.032, boot: 0.095, wood: 0.046 }[kind] ?? 0.05) * v, o = spotAt(x, K, 0.08, kind === 'wood' && indoor ? 'home' : 'animal', 0.4); if (!o) return; const t = now(); if (kind === 'wood') { const f = rnd(150, 200); tone(o, t, 0.09, [[0, f], [0.08, f * 0.62]], [[0, 0.001], [0.004, 0.9], [0.09, 0.001]]); grain(o, t, 0.05, 'brown', 'bandpass', 620, 260, 1.2, 1.3, { at: 0.003 }); if (Math.random() < 0.12) tone(o, t + 0.03, 0.1, [[0, 420], [0.1, 520]], [[0, 0.001], [0.03, 0.05], [0.1, 0.001]], { type: 'triangle' }); } else if (snowy) { for (let i = 0; i < 3; i++) grain(o, t + i * 0.018, 0.05, 'white', 'bandpass', rnd(1700, 3000), rnd(900, 1500), 1.1, 0.8, { at: 0.008 }); if (kind === 'hoof') grain(o, t, 0.12, 'brown', 'lowpass', 260, 120, 0.7, 1.2); } else { grain(o, t, kind === 'hoof' ? 0.09 : 0.06, 'white', 'bandpass', rnd(1500, 3200), rnd(900, 1800), 0.8, 0.55, { at: 0.01 }); if (kind === 'hoof') { grain(o, t, 0.09, 'brown', 'lowpass', 320, 90, 0.8, 1.9, { at: 0.004 }); } else grain(o, t, 0.05, 'brown', 'lowpass', 420, 160, 0.8, 0.7); if (wet) grain(o, t + 0.012, 0.09, 'white', 'bandpass', 900, 420, 2.4, 0.7, { at: 0.015 }); } },
    scurry(x, on) { if (!ready || !gate('scurry', 42)) return; const o = spotAt(x, 0.035, 0.1, 'animal', 0.2); if (o) grain(o, now(), 0.026, 'white', 'bandpass', on === 'ground' ? rnd(1600, 2600) : rnd(2600, 4600), on === 'ground' ? 1200 : 2400, 2.2, 1, { at: 0.002 }); },
    rustle(x, v = 1) { if (!ready || !gate('rustle', 90)) return; const o = spotAt(x, 0.10 * v, 0.15, 'animal', 0.9), t = now(); if (o) for (let i = 0; i < 6; i++) grain(o, t + i * rnd(0.03, 0.08), rnd(0.05, 0.16), 'white', 'bandpass', rnd(2300, 5200), rnd(1800, 3800), 0.9, rnd(0.3, 0.8), { at: 0.02 }); },
    munch(x) { if (!ready || !gate('munch', 120)) return; const o = spotAt(x, 0.055, 0.05, 'animal', 0.8), t = now(); if (o) for (let i = 0; i < 4; i++) grain(o, t + i * 0.13 + rnd(0, 0.02), 0.045, 'white', 'bandpass', rnd(1100, 2100), 700, 1.6, 0.9, { at: 0.004 }); },
    nibble(x) { if (!ready || !gate('nib', 200)) return; const o = spotAt(x, 0.04, 0.1, 'animal', 0.8), t = now(); if (o) for (let i = 0; i < 7; i++) grain(o, t + i * 0.062, 0.018, 'white', 'bandpass', rnd(3000, 4400), 2200, 3, 0.9, { at: 0.001 }); },
    graze(x) { if (!ready || !gate('graze', 380)) return; const o = spotAt(x, 0.05, 0.05, 'animal', 0.5); if (o) grain(o, now(), rnd(0.12, 0.2), 'white', 'bandpass', rnd(900, 1500), rnd(2200, 3200), 1.2, 0.8, { at: 0.08 }); },
    lap(x) { if (!ready || !gate('lap', 200)) return; const o = spotAt(x, 0.05, 0.12, 'water', 0.4), t = now(); if (o) for (let i = 0; i < 2; i++) { const f = rnd(620, 980); tone(o, t + i * 0.09, 0.05, [[0, f], [0.045, f * 1.7]], [[0, 0.001], [0.008, 0.7], [0.05, 0.001]]); } },
    drip(x, z) { x = { x, z: z ?? 0 }; if (!ready || !gate('drip', 90)) return; const o = spotAt(x, 0.06, 0.45, 'water', 0.5), t = now(), f = rnd(780, 1700); if (o) { tone(o, t, 0.12, [[0, f], [0.03, f * 0.86], [0.11, f * 1.75]], [[0, 0.001], [0.004, 0.8], [0.12, 0.001]]); } },
    splash(x, v = 1) { if (!ready || !gate('splash', 80)) return; const o = spotAt(x, 0.15 * v, 0.3, 'water', 1), t = now(); if (!o) return; grain(o, t, 0.2 + v * 0.2, 'white', 'bandpass', 2400, 700, 0.6, 0.9, { at: 0.008 }); grain(o, t, 0.12, 'brown', 'lowpass', 500, 140, 0.7, 1.4); for (let i = 0; i < 6; i++) { const f = rnd(500, 1500), a = rnd(0.04, 0.4); tone(o, t + a, 0.07, [[0, f], [0.06, f * 1.7]], [[0, 0.001], [0.008, rnd(0.1, 0.35)], [0.07, 0.001]]); } },
    flap(x, v = 1) { if (!ready || !gate('flap', 60)) return; const o = spotAt(x, 0.045 * v, 0.1, 'animal', 0.3); if (o) grain(o, now(), 0.055, 'pink', 'bandpass', rnd(700, 1100), 420, 0.9, 1.1, { at: 0.012 }); },
    hop(x) { if (!ready) return; const o = spotAt(x, 0.05, 0.1, 'animal', 0.3); if (o) tone(o, now(), 0.08, [[0, 260], [0.07, 520]], [[0, 0.001], [0.01, 0.4], [0.08, 0.001]]); },
    thump(x, snowy) { if (!ready) return; const o = spotAt(x, 0.2, 0.15, 'animal', 0.8), t = now(); if (!o) return; grain(o, t, 0.16, 'brown', 'lowpass', 300, 80, 0.7, 2, { at: 0.005 }); grain(o, t, snowy ? 0.34 : 0.16, 'white', 'bandpass', snowy ? 1500 : 2200, 700, 0.6, 0.6, { at: 0.012 }); },
    /* 雁群飛過：幾隻此起彼落的鼻音 */
    geese(x) { if (!ready) return; const o = spotAt(x, 0.055, 0.7, 'animal', 4.6), t = now(); if (!o) return; const bp = F('bandpass', 1150, 1.3, o), n = 6 + (Math.random() * 4 | 0); let a = 0.05; for (let i = 0; i < n; i++) { const f = rnd(370, 470) * (i % 2 ? 1.12 : 1), d = rnd(0.13, 0.24), v = rnd(0.35, 0.9); tone(bp, t + a, d, [[0, f * 0.82], [d * 0.3, f * 1.24], [d, f * 0.9]], [[0, 0.001], [0.025, v], [d * 0.7, v * 0.6], [d, 0.001]], { type: 'sawtooth' }); a += rnd(0.1, 0.62); } },
    /* 吹口哨、摘花、開門、翻書、倒茶 */
    whistle(x) { if (!ready) return; const o = spotAt(x, 0.075, 0.5, 'animal', 1.6), t = now(); if (!o) return; for (const [a, d, f0, f1] of [[0, 0.2, 1480, 2080], [0.26, 0.42, 1980, 1560]]) { tone(o, t + a, d, [[0, f0], [d * 0.5, f1], [d, f1 * 0.985]], [[0, 0.001], [0.03, 0.75], [d * 0.75, 0.6], [d, 0.001]], { vib: [6.2, 14] }); grain(o, t + a, d, 'white', 'bandpass', f0 * 1.5, f1 * 1.5, 3, 0.05, { at: 0.03 }); } },
    pluck(x) { if (!ready) return; const o = spotAt(x, 0.09, 0.15, 'animal', 0.5), t = now(); if (!o) return; grain(o, t, 0.03, 'white', 'bandpass', 3200, 1600, 1.6, 1.1, { at: 0.002 }); tone(o, t + 0.01, 0.1, [[0, 620], [0.03, 980], [0.1, 760]], [[0, 0.001], [0.006, 0.3], [0.1, 0.001]]); },
    door(x, open = 1) { if (!ready) return; const o = spotAt(x, 0.12, 0.15, indoor ? 'home' : 'animal', 1.2), t = now(); if (!o) return; grain(o, t, 0.03, 'white', 'bandpass', 2600, 1400, 2, 0.9, { at: 0.001 }); tone(o, t, 0.05, [[0, 340], [0.05, 220]], [[0, 0.001], [0.003, 0.5], [0.05, 0.001]]); const bp = F('bandpass', 760, 5, o); tone(bp, t + 0.08, 0.42, open ? [[0, 92], [0.2, 138], [0.42, 118]] : [[0, 128], [0.42, 84]], [[0, 0.001], [0.06, 0.4], [0.3, 0.26], [0.42, 0.001]], { type: 'sawtooth', am: [21, 0.5] }); if (!open) { grain(o, t + 0.46, 0.14, 'brown', 'lowpass', 340, 90, 0.8, 2.6, { at: 0.003 }); grain(o, t + 0.47, 0.03, 'white', 'bandpass', 1900, 900, 1.6, 0.7, { at: 0.001 }); } },
    page(x) { if (!ready || !gate('page', 200)) return; const o = spotAt(x, 0.07, 0.05, 'home', 0.7), t = now(); if (o) for (let i = 0; i < 3; i++) grain(o, t + i * 0.07, 0.12, 'white', 'bandpass', rnd(2600, 3800), rnd(4600, 6200), 0.9, 0.6 - i * 0.12, { at: 0.03 }); },
    pour(x) { if (!ready) return; const o = spotAt(x, 0.06, 0.1, 'home', 1.6), t = now(); if (o) for (let i = 0; i < 16; i++) { const f = rnd(520, 900) + i * 34; tone(o, t + i * 0.07 + rnd(0, 0.03), 0.06, [[0, f], [0.05, f * 1.5]], [[0, 0.001], [0.008, rnd(0.2, 0.55)], [0.06, 0.001]]); } },
    /* 被摸得很舒服的聲音：每種動物不一樣 */
    purr(x, kind) { if (!ready || !gate('purr', 400)) return; const o = spotAt(x, 0.07, 0.15, 'animal', 1.4), t = now(); if (!o) return; if (kind === 'deer' || kind === 'stag') tone(o, t, 0.34, [[0, 420], [0.12, 520], [0.34, 390]], [[0, 0.001], [0.06, 0.34], [0.24, 0.24], [0.34, 0.001]], { type: 'triangle', vib: [9, 16] }); else if (kind === 'fox') for (let i = 0; i < 4; i++) grain(o, t + i * 0.13, 0.09, 'pink', 'bandpass', 900 + i * 60, 640, 1.6, 1.1, { at: 0.03 }); else if (kind === 'hedgehog') for (let i = 0; i < 6; i++) grain(o, t + i * 0.09, 0.05, 'white', 'bandpass', 2300, 2900, 2, 0.6, { at: 0.02 }); else for (let i = 0; i < 9; i++) grain(o, t + i * 0.055, 0.022, 'white', 'bandpass', rnd(2400, 3200), 1900, 2.6, 0.55, { at: 0.004 }); tone(o, t + 0.1, 0.5, [[0, 880], [0.5, 880]], [[0, 0.001], [0.006, 0.18], [0.5, 0.001]]); tone(o, t + 0.24, 0.6, [[0, 1318.5], [0.6, 1318.5]], [[0, 0.001], [0.006, 0.16], [0.6, 0.001]]); },
    /* 走進屋裡：外面的聲音隔著牆變悶。q = { x: 壁爐的位置, cx: 畫面中心 } */
    inside(q) { indoor = q || false; },
    /* 切換天氣時的一聲木風鈴，輕輕提示場景改變 */
    chime(kind = 0) { if (!ready) return; const o = spotAt(CAM.x, 0.05, 0.9, 'animal', 4), t = now(), sc = [[0, 4, 7, 11], [0, 3, 7, 10], [0, 2, 7, 9]][kind % 3]; if (o) sc.forEach((n, i) => { const f = 523.25 * Math.pow(2, n / 12); tone(o, t + i * 0.11, 1.8, [[0, f], [1.8, f]], [[0, 0.001], [0.006, 0.5], [0.3, 0.16], [1.8, 0.001]]); tone(o, t + i * 0.11, 0.5, [[0, f * 3.01], [0.5, f * 3]], [[0, 0.001], [0.003, 0.1], [0.5, 0.001]]); }); },
  };
  return API;
})());
