/* ───────── 小屋裡面：鏡頭與互動 ─────────
   點小屋就會進來，換成室內的鏡頭；點家具會有反應。屋外的時間照樣往前走，
   窗戶看出去就是正在下雨或放晴的同一片森林 */
const Room = {
  on: false, cam: { x: 0, e: 0.26, v: 0, ev: 0, goal: null, D: 560, Z: 1, s: 0, c: 1, xc: 240, yc: 200, lim: 26, px: 0 },
  dim: 1, tr: null, fuel: 0.85, lampOn: true, oilOn: true, lampK: 0, oilK: 0.8, sway: 0, sw: 0, swV: 0, vase: 2, fire: 0.8, P: [], motes: null, emo: [], fr: 0, back: null, ear0: { x: 33, cx: 0 }, steamT: 0,
  ear(x) { return { room: 1, x, cx: this.cam.x }; },

  /* ── 進出 ── */
  swap(fn) { if (this.tr) return; this.tr = { t: 0, fn, done: false }; },
  enter() { this.swap(() => this.arrive()); },
  arrive() {
    if (!Prefs.v.met) UI.usedTap(); if (Shore.sea) Shore.home(-236); const K = this.cam; this.on = true; this.back = { x: Cam.x, e: Cam.e }; Cam.to = null; Cam.goal = null; Cam.v = Cam.ev = 0; Cam.intro = 0; Play.close(); Home.doorTo = 0;
    K.e = 0.26; this.aim(); K.x = K.fit ? this.rest() : clamp(-30 - K.sh, -K.lim, K.lim); K.goal = null; K.v = K.ev = 0; this.held = 0; this.fr = 0; this.ear0.cx = K.x; Sound.inside && Sound.inside(this.ear0); snd('door', this.ear(-30), 0); if (!this.told) { this.told = true; UI.toast('點家具會有反應，點門口的踏墊就能出門', 4.5); }
  },
  /* 回到森林，鏡頭停在進屋前的地方 */
  leave() {
    if (!this.on) return; this.on = false; const q = this.back; Cam.x = q.x; Cam.e = CAM.e = q.e; Cam.v = Cam.ev = 0; Cam.goal = null; Cam.userT = Math.max(Cam.userT, 22); Sound.inside && Sound.inside(false); Home.door = Home.doorTo = 1; later(1.5, () => { if (!this.on) { Home.doorTo = 0; snd('door', Home.out, 0); } });
  },
  exit() { if (!this.on || this.tr) return; Play.close(); snd('door', this.ear(-30), 1); this.swap(() => this.leave()); },

  /* ── 家具可以做什麼 ── */
  NAME: { door: '出門', fire: '添柴', tea: '泡一壺茶', books: '翻開森林紀錄', plant: '幫盆栽澆水', basket: '拿幾顆莓果' },
  use(id) {
    switch (id) {
      case 'door': return this.exit();
      case 'fire': this.fuel = 1.3; snd('thump', this.ear(33), false); for (let i = 0; i < 16; i++) this.spark(1.6); return;
      case 'tea': snd('pour', this.ear(-80)); this.puff(-75, 42, -64, 9); later(0.9, () => this.pop('note', -75, 52, -64)); return;
      case 'vase': { const n = Bag.flower, k = Math.min(n, 7 - this.vase); if (k > 0) { this.vase += k; Bag.flower -= k; UI.toast(`把 ${k} 朵花插進花瓶`, 2.4); snd('pluck', this.ear(-91)); this.pop('heart', -91, 78, -90); Life.save(); } else UI.toast(n ? '花瓶已經插滿了' : '到森林裡摘些花，就能插進花瓶', 2.8); return; }
      case 'books': snd('page', this.ear(-156)); Folk.panel(true); return;
      case 'lamp': this.lampOn = !this.lampOn; snd('step', this.ear(-97), 'soft', 1); this.swV += 1.2; return;
      case 'oil': this.oilOn = !this.oilOn; snd('step', this.ear(176), 'soft', 0.8); return;
      case 'basket': snd('rustle', this.ear(160), 0.3); if (Life.yr - (this.took ?? -9) < 0.12) { UI.toast('籃子裡的果子留著慢慢吃吧', 2.2); return; } this.took = Life.yr; Bag.berry += 4; UI.toast(`拿了 4 顆莓果，現在有 ${Bag.berry} 顆，餵動物時會拿出來`, 2.8); this.pop('food', 160, 34, -38); Life.save(); return;
      case 'plant': snd('pour', this.ear(-165)); this.sw = 2.6; for (let i = 0; i < 26; i++) later(i * 0.045, () => this.P.push({ k: 'drop', x: -153 + R.range(-7, 4), h: 58, z: -28 + R.range(-6, 6), vx: R.range(-14, -4), vh: R.range(-6, 12), vz: 0, g: 200, t: 0, life: 0.7 })); later(0.7, () => this.pop('heart', -165, 62, -30)); return;
    }
  },

  /* ── 鏡頭 ── */
  aim() {
    const K = this.cam, th = lerp(0.1, 0.74, clamp(K.e)); K.s = Math.sin(th); K.c = Math.cos(th); K.Z = clamp(Math.min(VIEW.H / 262, VIEW.W > 330 ? VIEW.W / 416 : 9), 0.84, 1.24); K.xc = VIEW.half; const H1 = RM.H + 9, top = -H1 * K.c * K.D / (K.D - H1 * K.s), bot = 15 * K.c; K.yc = VIEW.H * 0.468 - K.Z * (top + bot) / 2; const lim = Math.max(22, RM.x1 + 22 - VIEW.half / K.Z), sh = Folk.shift() / K.Z; K.fit = lim <= 60; K.sh = sh; K.lim = lim + sh;
  },
  /* 整個房間放得下的時候，鏡頭停在正中央；左邊開著視窗就讓開一點 */
  rest() { const K = this.cam; return clamp(-K.sh, -K.lim, K.lim);
  },
  proj(x, h, z) { const K = this.cam, w0 = K.D - z * K.c, w = w0 - h * K.s; return [K.xc + K.Z * (x - K.x) * K.D / w0, K.yc + K.Z * (z * K.s - h * K.c) * K.D / w, K.Z * K.D / w]; },
  /* 畫面上的一點往屋裡射出的直線：x、h 都是 z 的一次式 */
  line(sx, sy) { const K = this.cam, v = (sy - K.yc) / K.Z, u = (sx - K.xc) / K.Z, q = K.c - v * K.s / K.D; return { x: (z) => K.x + u * (K.D - z * K.c) / K.D, h: (z) => (z * K.s - v * (1 - z * K.c / K.D)) / q, z: v / (K.s + v * K.c / K.D) }; },
  drag(dx, de, ms) { const K = this.cam; if (dx) { const m = dx / K.Z; K.x = clamp(K.x - m, -K.lim, K.lim); K.v = clamp(lerp(K.v, -m / ms * 1000, 0.4), -420, 420); this.held = 8; } if (de) { const e0 = K.e; K.goal = null; K.e = clamp(K.e + de); K.ev = clamp(lerp(K.ev, (K.e - e0) / ms * 1000, 0.4), -1.6, 1.6); } },
  eye(dt) {
    const K = this.cam, still = REDUCED.matches; this.held = (this.held || 0) - dt; if (Cam.keys) { K.v = approach(K.v, Cam.keys * 130, 5, dt); this.held = 6; } else if (!Cam.drag) { // 放得下整個房間時，放手後慢慢回到正中央；窄螢幕就停在原處
      const d = this.rest() - K.x; K.v = this.held > 0 || !K.fit || Math.abs(d) < 3 ? approach(K.v, 0, 3, dt) : approach(K.v, clamp(d * 0.7, -120, 120), 2.6, dt); }
    if (!Cam.drag) K.x += K.v * dt; if (Math.abs(K.x) > K.lim) { K.x = approach(K.x, clamp(K.x, -K.lim, K.lim), 9, dt); K.v = 0; } if (Cam.ekeys) { K.goal = null; K.ev = approach(K.ev, Cam.ekeys * 0.6, 6, dt); } else if (K.goal !== null) { K.e = approach(K.e, K.goal, still ? 60 : 6.5, dt); K.ev = 0; if (Math.abs(K.goal - K.e) < 0.001) K.goal = null; } else if (!Cam.drag) K.ev = approach(K.ev, 0, 3.4, dt); if (!Cam.drag) K.e += K.ev * dt; if (K.e < 0 || K.e > 1) { K.e = clamp(K.e); K.ev = 0; }
    // 屋外的鏡頭站在小屋後窗的位置，平視林子深處；和屋裡的鏡頭一起左右移動，窗景就有真正的視差
    Cam.x = CAM.x = -290 + K.x; Cam.e = CAM.e = 0; CAM.sway = 0; Cam.shotT = 0; DOF.focus = approach(DOF.focus, 0.72, 1.7, dt); this.ear0.cx = K.x;
  },

  /* ── 點擊 ── */
  pick(sx, sy) {
    const L = this.line(sx, sy); let id = null, zb = -1e9; for (const t of RM.things) { const [x0, x1, h0, h1, z0, z1] = t.b; let a = z0, b = z1; const cut = (f, lo, hi) => { const p = f(0), q = f(-100), k = (p - q) / 100; if (Math.abs(k) < 1e-6) { if (p < lo || p > hi) b = -1e9; return; } const u = (lo - p) / k, v = (hi - p) / k; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }; cut(L.x, x0, x1); cut(L.h, h0, h1); if (a <= b && b > zb) { zb = b; id = t.id; } }
    return id;
  },
  label(sx, sy) { const k = this.tr ? null : this.pick(sx, sy); return k === 'vase' ? (Bag.flower ? '把花插進花瓶' : '花瓶') : k === 'lamp' ? (this.lampOn ? '關燈' : '開燈') : k === 'oil' ? (this.oilOn ? '熄掉油燈' : '點亮油燈') : this.NAME[k] || ''; },
  click(sx, sy) { if (this.tr) return; Play.close(); const k = this.pick(sx, sy); if (k) this.use(k); },

  /* ── 細小的東西：火星、蒸氣、浮塵、水滴 ── */
  spark(k = 1) { this.P.push({ k: 'spark', x: R.range(20, 46), h: R.range(14, 24), z: R.range(-140, -126), vx: R.range(-14, 14) * k, vh: R.range(26, 58) * Math.sqrt(k), vz: R.range(0, 5) * k, g: -4, t: 0, life: R.range(0.5, 1.3), ph: R() * 9 }); },
  puff(x, h, z, n = 1) { for (let i = 0; i < n; i++) this.P.push({ k: 'steam', x: x + R.range(-1, 1), h, z, vx: R.range(-2, 2), vh: R.range(8, 13), vz: 0, g: 0, t: -i * 0.16, life: R.range(1.4, 2.2), ph: R() * 9 }); },
  /* 心情符號從 (x, h, z) 飄起來 */
  pop(k, x, h, z) { this.emo.push({ k, t: 0, x, h, z, dx: R.range(-3, 5) }); },
  tick(dt) {
    if (this.tr) { const q = this.tr; q.t += dt; if (!q.done && q.t >= 0.36) { q.done = true; q.fn(); } this.dim = q.done ? clamp((q.t - 0.42) / 0.5) : 1 - q.t / 0.36; if (q.t > 0.95) { this.tr = null; this.dim = 1; } } if (!this.on) return;
    const t = World.time, dark = Home.gloom; this.fuel = approach(this.fuel, 0.85, 0.05, dt); this.fire = clamp(this.fuel * (0.93 + 0.1 * n1(t * 6.1, 41) + 0.07 * n1(t * 15, 43)), 0.3, 1.4);
    this.lampK = approach(this.lampK, this.lampOn ? lerp(0.55, 1, dark) : 0, 5, dt); this.oilK = approach(this.oilK, this.oilOn ? lerp(0.6, 1, dark) : 0, 5, dt); this.swV += (-this.sway * 9 - this.swV * 0.7 + n1(t * 0.7, 17) * 0.05) * dt; this.sway = clamp(this.sway + this.swV * dt, -0.3, 0.3); this.sw = approach(this.sw, 0.8 + 0.4 * n1(t * 0.5, 19), 0.8, dt);
    if (R() < dt * (2.2 + 5 * Math.max(0, this.fuel - 0.9))) this.spark(0.8); if ((this.steamT -= dt) < 0) { this.steamT = R.range(0.7, 1.3); this.puff(-81, 53, -78, 1); }
    for (let i = this.P.length - 1; i >= 0; i--) { const q = this.P[i]; q.t += dt; if (q.t < 0) continue; if (q.t > q.life || (q.k === 'drop' && q.h < 1)) { this.P.splice(i, 1); continue; } q.vh -= q.g * dt; q.x += (q.vx + (q.k === 'spark' ? Math.sin(q.t * 9 + q.ph) * 10 : q.k === 'steam' ? Math.sin(q.t * 3 + q.ph) * 3 : 0)) * dt; q.h += q.vh * dt; q.z += q.vz * dt; if (q.k === 'spark' && q.h > 44 && q.z < -118) q.t = q.life; }
    for (let i = this.emo.length - 1; i >= 0; i--) if ((this.emo[i].t += dt) > 1.7) this.emo.splice(i, 1);
    if (!this.motes) this.motes = Array.from({ length: 70 }, () => ({ x: R.range(-170, 170), h: R.range(6, 150), z: R.range(-145, -4), ph: R() * TAU, s: R.range(0.6, 1.3) })); for (const m of this.motes) { m.x += Math.sin(t * 0.35 + m.ph) * 3 * dt; m.h += (Math.sin(t * 0.27 + m.ph * 2) * 2 - 0.5) * dt; m.z += Math.cos(t * 0.31 + m.ph) * 2 * dt; if (m.h < 2) { m.h = 150; m.x = R.range(-170, 170); } }
  },

  /* ── 光 ── */
  /* 日光、月光與燈火此刻的顏色與強度 */
  lights() {
    const E = Weather.env, moon = E.moon > 0.5, t = World.time, sky = E.sky2.map((v, i) => v * 0.55 + E.sky3[i] * 0.45), day = moon ? 0.34 + E.aurora * 0.4 : clamp(E.ambI * 0.9 + E.sunI * 1.1, 0.3, 1.25), fl = this.fire, jx = n1(t * 9, 51) * 1.4, jh = n1(t * 8, 53) * 1.6, K = (moon ? [0.5, 0.62, 0.9] : E.sunTint), s = (moon ? 0.42 : E.sunI * 1.05) * sstep(0.1, 0.45, moon ? 1 : E.sunI), [lx, lh, lz] = RM.lamp, th = this.sway, w = E.wet;
    const skyC = sky.map((v) => v * day * 1.35), swing = [lx + (180 - lh) * th, lh, lz]; return {
      uLp: [RM.fire[0] + jx, RM.fire[1] + jh, RM.fire[2], ...swing, ...RM.oil], uLc: [2.35 * fl, 1.12 * fl, 0.4 * fl, 1.42 * this.lampK, 1.02 * this.lampK, 0.56 * this.lampK, 1.1 * this.oilK, 0.7 * this.oilK, 0.32 * this.oilK], uSky: skyC, uSunC: K.map((v) => v * s), uAmb: [0.13 + skyC[0] * 0.13, 0.115 + skyC[1] * 0.13, 0.12 + skyC[2] * 0.13],
      uSunK: [clamp((0.5 - E.sunX) * 1.7, -0.6, 0.6), moon ? 0.95 : lerp(1.12, 0.52, sstep(0.12, 0.44, E.sunY)), 0], uEnv: [E.rain, Weather.acc.cover, w, FX.flash], day };
  },
  /* ── 繪製 ── */
  render() {
    const K = this.cam, W = RT.L.w, H = RT.L.h, rts = [W, H], S = VIEW.S, now = World.time; this.aim(); if (this.fr++ % 2 === 0) { renderScene(true); BLEND.off(); bindRT(RT.r1); useP('copy', { uT: bindT(7, RT.back.t), uK: 0.5 }); drawFull(); gaussTo(RT.r1, RT.r1, RT.r2, 4); }
    const L = this.lights(), [wx, wh] = [(RM.win[0] + RM.win[2]) / 2, 77], q0 = this.proj(wx, wh, RM.glass), O = [Math.round(VIEW.half - (K.xc + K.Z * wx * K.D / (K.D - RM.glass * K.c))), Math.round(CAM.hz - q0[1] + (K.e - 0.26) * 30)], dz = RM.z1 + 10 - (RM.z0 - 15);
    // 心情符號與粒子
    const I = GLX.inst; I.n = 0; for (const e of this.emo) { const u = e.t / 1.7, q = this.proj(e.x, e.h, e.z); pushInst(I, Math.floor(q[0] + PAD + e.dx + Math.sin(e.t * 4 + e.dx) * 1.6), Math.floor(q[1] + PAD - 4 - u * 15), 0.985, F_NOSNOW | F_NODAP, Emote.ref[e.k], 0, 0, 0, 0, 1.2, 0, 0, 0, 0, clamp(e.t * 6) * clamp((1 - u) * 3)); }
    Stage.n = 0; this.emit(L); flushParticles(); uploadInst(I); uploadInst(GLX.part); PUP.upload();
    gl.disable(gl.CULL_FACE); gl.depthMask(true); bindRT(RT.light); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); bindRT(RT.L); BLEND.off(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const base = { uRTs: rts, uFk: 1, uTime: now % 1000, uCam: [K.xc + PAD, K.yc + PAD, K.s, K.c], uCam3: [DIST, 1, 0, 0], uRamp: bindT(2, GLX.ramp), uNoise: bindT(3, GLX.noise), uGobo: bindT(4, GLX.gobo), uA: bindT(0, MAIN_ATLAS.tA), uB: bindT(1, MAIN_ATLAS.tB) }, wn = Math.abs(Wind.now);
    useP('room', { ...base, ...L, uCam2: [K.x, 0, K.Z, K.D], uAct: [this.sway, this.vase, this.sw], uWin: RM.win, uWinO: O, uWinT: bindT(7, RT.back.t), uBandZ: [RM.z0 - 15, dz, RM.z0, 0], uGoboT: [now * 1.6 + Math.sin(now * 0.7) * (1.6 + wn * 3), Math.cos(now * 0.5) * (1.2 + wn * 2)], uBx: RM.shade, uNB: RM.nb0, uFire: this.fire, uLampI: this.lampK, uOver: sstep(0.3, 0.62, K.e) });
    gl.bindVertexArray(RM.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, RM.mesh.n); gl.bindVertexArray(null);
    if (I.n) { useP('sprite', { ...base, uA: bindT(0, PUP.tA), uB: bindT(1, PUP.tB), uLight: bindT(5, RT.light.t), uShadow: bindT(6, RT.shadow.t), uL: [0, -0.6, 0.8], uSunTint: [1, 0.9, 0.76], uAmbTint: [0.98, 0.94, 0.98], uFogCol: [0, 0, 0], uGlowCol: [0, 0, 0], uSunI: 0.6, uAmbI: 0.3 + L.day * 0.1, uRim: 0.5, uDapple: 0, uSnow: 0, uWet: 0, uLayerExp: 1, uCloudSh: 0, uFlash: FX.flash * 0.25, uGlowMat: 1, uLamp: 1, uTop: 0, uSunPx: [-999, -999], uGoboT: [0, 0], uFlutT: World.flutT, uShadowI: 0, uShO: [0, 0], uCam2: [K.x, 0, 0, K.D] }); drawInst(I, 0, I.n); } gl.disable(gl.DEPTH_TEST);
    if (AIR.p1 > AIR.p0) { bindRT(RT.Lc); BLEND.layer(); useP('part', { uRTs: rts, uOf: [0, 0] }); drawInst(GLX.part, AIR.p0, AIR.p1 - AIR.p0); BLEND.off(); }
    bindRT(RT.hi); BLEND.off(); useP('copy', { uT: bindT(7, RT.r1.t), uK: lerp(0.5, 0.3, L.day) }); drawFull(); BLEND.over(); useP('comp', { uT: bindT(7, RT.L.t), uB: bindT(8, RT.L.t), uRTs: rts, uScale: S, uPadd: PAD, uOff: [0, 0], uMix: 0, uAlpha: 1 }); drawFull(); bloomPass(RT.L, 0.62);
    bindRT(null); useP('final', { uT: bindT(7, RT.hi.t), uBloom: bindT(8, RT.b1.t), uBloom2: bindT(9, RT.b2.t), uRays: bindT(10, RT.r1.t), uBk: screenUV(), uRayCol: [0, 0, 0], uRayI: 0, uSeaK: 0, uBloomI: 0.42 * FX.bloom, uLift: [0.006, 0.004, 0.01], uGain: [1.02, 1, 0.98], uExp: 1.04, uCon: 0.3, uSat: 1.08, uVig: 0.42, uTime: now, uAsp: VIEW.W / VIEW.H, uFlash: 0, uFade: (FX.fade ?? 1) * this.dim }); drawFull();
  },
  emit(L) {
    const t = World.time, put = (x, h, z, s, ty, add, r, g, b, a) => { const q = this.proj(x, h, z); pp(G_AIR, q[0] + PAD, q[1] + PAD, s * q[2], ty, 0, 0, add, r, g, b, a); }, [a0, h0, a1, h1] = RM.win, K = L.uSunK, sun = L.uSunC[0] + L.uSunC[2];
    const F = this.fire; put(33, 26, -120, 74, 1, 1, 1, 0.5, 0.2, 0.13 * F); put(33, 16, -112, 34, 1, 1, 1, 0.62, 0.28, 0.16 * F); if (this.lampK > 0.05) put(RM.lamp[0] + 68 * this.sway, 112, RM.lamp[2], 42, 1, 1, 1, 0.72, 0.4, 0.16 * this.lampK); if (this.oilK > 0.05) put(RM.oil[0], RM.oil[1], RM.oil[2], 26, 1, 1, 1, 0.66, 0.34, 0.17 * this.oilK);
    for (const m of this.motes || []) { const d = m.z - RM.z0, x = m.x - K[0] * d, h = m.h + K[1] * d, in1 = sun > 0.1 && x > a0 && x < a1 && h > h0 && h < h1, near = Math.max(0, 1 - Math.hypot(m.x - 33, m.h - 30, m.z + 110) / 90) * F; const a = in1 ? 0.5 : 0.05 + near * 0.2; put(m.x, m.h, m.z, in1 ? 0.7 : 0.5, 0, 1, 1, in1 ? 0.94 : 0.8, in1 ? 0.76 : 0.56, a * (0.6 + 0.4 * Math.sin(t * 0.8 + m.ph))); }
    for (const q of this.P) { if (q.t < 0) continue; const u = q.t / q.life; if (q.k === 'spark') put(q.x, q.h, q.z, 0.6, 0, 1, 1, 0.75 - u * 0.4, 0.3 - u * 0.2, 1 - u * u); else if (q.k === 'steam') put(q.x, q.h, q.z, 2 + u * 5, 1, 0, 0.95, 0.95, 0.98, Math.sin(PI * Math.min(1, u * 1.1)) * 0.26); else put(q.x, q.h, q.z, 0.6, 0, 0, 0.62, 0.82, 0.92, 0.9); }
  },
};
