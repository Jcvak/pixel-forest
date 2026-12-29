/* ───────── 毛茸茸的阿土：接到森林裡 ─────────
   牠要做什麼、走到哪裡都由 src/67-dog.js 決定；像素小圖照樣在背後畫，影子、水面的倒影和「有沒有點到牠」都用它。
   畫面上看到的則是 FurDog（atu/src/ 的骨架和毛）。設定裡可以切回像素版；顯示卡畫不動或出錯時也會自動退回像素版 */
const Fur = {
  bad: false, t: -1,
  /* 狗狗怎麼畫：0 像素小圖、1 三渲二（src/fur/68-toon.js）、2 毛髮 */
  get kind() { return this.bad || !FurDog.ready ? 0 : Prefs.v.dog; }, get on() { return this.kind > 0; },
  *build() {
    try { for (const k of FurDog.build(gl, GLX.half)) yield k; for (const [n, f] of [['furC', FurDog.COMP('')], ['furCM', FurDog.COMP('#define MIX')], ['furS', FurDog.FOOT]]) compileProg(n, VS_FULL, f); } catch (e) { console.warn('毛髮版畫不出來，改用像素版：' + e.message); this.bad = true; } this.reset();
  },
  /* 森林這邊的繪製流程認定的初始狀態 */
  reset() { gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); },
  pose(d, dt) {
    FurDog.toon.on = this.kind === 1; const M = FurDog.MD, w = Wind.local(d.x, d.z), sea = d.sea, f = d.wl - d.dep; FurDog.place(d, sea ? SHORE.OFF : 0, sea ? SHORE.LIFT : 0); M.floor = d.mode === 'swim' ? -90 : Math.min(0, (f - d.base - (d.fix.lift || 0)) / FurDog.SCL);
    const a = FurDog.dirLocal([w * 0.42, 0, 0]), k = Math.min(1, dt * 9), v = [a[0] + d.om * 0.06, a[1], a[2] - d.v * 0.0034]; for (let i = 0; i < 3; i++) M.wind[i] += (v[i] - M.wind[i]) * k; FurDog.pose(d, dt);
  },
  /* 三渲二一秒只換 15 張姿勢（跑動時 24 張），像手繪的動畫，每一格像素也才不會一直閃；毛髮版每一格都算 */
  acc: 0, was: '',
  step(d, dt, fast) {
    const k = this.kind + (d.sea ? 's' : 'l'); this.acc += dt; if (this.kind === 1 && k === this.was && this.acc < (fast || d.v > 4 || d.mode !== 'foot' ? 1 / 24 : 1 / 15)) return false; this.was = k; this.pose(d, this.acc); this.acc = 0; return true;
  },
  mouth(d) { const p = FurDog.mouthW(); return d.sea ? [p[0] + SHORE.OFF, p[1] - SHORE.LIFT, p[2]] : p; },
  /* 整體亮度：滑鼠指著牠時亮一點；雪地裡白狗其實是奶油色的，這樣才看得到牠 */
  gain(d, L, k = 1) { const c = Math.min(1, Weather.acc.cover * 1.2) * (d.mode === 'swim' ? 0.4 : 1), h = L.dim * k * (d === Play.hot || d === Play.who ? 1.07 : 1); return [0.95, 0.915, 0.86].map((v) => h * lerp(1, v, c)); },
  /* 海邊的光：沙子很亮，從下面反光上來 */
  beach() { const E = Ocean.Weather.env, l = E.light, L = FurDog.lightOf(E, l, 0.5, 0.42); L.gnd = L.gnd.map((v, i) => v * [1.2, 1.12, 1][i]); L.sky = L.sky.map((v) => v * 0.8); L.sunC = L.sunC.map((v) => v * 0.86); L.rim = [-Math.sign(l[0] || 1) * 0.55, 0.5, -0.67]; L.glint = clamp(E.sunI * 1.4 + E.ambI * 0.7, 0.3, 1); return L; },
  /* 森林的鏡頭寫成矩陣：世界（x、高度、z）→ 整張畫面，上下顛倒（森林的畫面由上往下算） */
  view(d) {
    const C = CAM, S = VIEW.S, W = VIEW.cw, H = VIEW.ch, q = (d.x - C.x) * C.L * SIN0 / (DIST - d.z * COS0), w0 = C.d - d.z * C.c - (d.base + 14) * C.s, N = Math.max(12, w0 - 60), F = N + 120, a = (F + N) / (F - N), b = -2 * F * N / (F - N), X = 2 * S / W, Y = 2 * S / H;
    return new Float32Array([X * C.f, 0, 0, 0, X * (-C.xc * C.s - C.f * q) + C.s, Y * (-C.yc * C.s - C.f * C.c) + C.s, -C.s * a, -C.s, -X * C.xc * C.c + C.c, Y * (-C.yc * C.c + C.f * C.s) + C.c, -C.c * a, -C.c, X * (C.xc * C.d - C.f * C.x) - C.d, Y * (C.yc * C.d - C.f * C.y) - C.d, C.d * a + b, C.d]);
  },
  /* 狗狗所在的那一層草木剛疊上去，接著畫牠；更前面的樹叢之後才蓋上來 */
  land(b, LU, win) {
    const d = Dog, C = CAM, E = Weather.env, S = VIEW.S, W = VIEW.cw, H = VIEW.ch, F = FurDog, T = F.TU, B = F.BX; proj(d.x, d.base, d.z); const p = PR.p, X = PR.x, Yf = PR.y; if (p <= 0) return; proj(d.x, 0, d.z); const gy = PR.y;
    F.MD.px = C.f * S * F.SCL; const V = this.view(d); F.MD.eye = F.toLocal([C.x, C.d * C.s - C.y * C.c, C.d * C.c + C.y * C.s]); if (!F.boxOf(V, W, H)) return;
    const l = E.light, L = F.lightOf(E, [l[0], -l[1], l[2]]), u = sstep(1230, 1590, d.x), sx = LU.uSunPx[0], sy = LU.uSunPx[1], fd = Math.hypot(X + PAD - sx, (Yf - 14 + PAD - sy) * 1.15) / RT.L.h, fg = 1 - (1 - fogOf(p)) * (1 - mistOf(p) * 0.7), gk = Math.exp(-fd * 3.2) * 0.62, x = EXPO[b.id] ?? 1; L.rim = [-Math.sign(l[0] || 1) * 0.55, 0.5, -0.67]; L.glint = clamp(E.sunI + E.ambI * 0.7, 0.3, 1);
    if (u > 0) { const M = this.beach(); for (const k in L) L[k] = Array.isArray(L[k]) ? L[k].map((v, i) => lerp(v, M[k][i], u)) : lerp(L[k], M[k], u); } // 走向沙灘的路上，光慢慢換成海邊的，換邊時才不會突然變亮
    F.frameOf(L, F.MD.eye, {
      uGob: [LU.uGoboT[0], LU.uGoboT[1], LU.uDapple * (1 - u), LU.uCloudSh * (1 - u)], uRoot: [d.x, d.z, (X + PAD) / RT.L.w, (gy + PAD - 3 * (1 - C.top)) / RT.L.h], uShW: [LU.uShadowI, 0, 0, 0], uWl: d.wl > d.base - 1 ? [d.wl, 0, 0, 2] : [0, 0, 0, 0],
      uOcc: [B.x + Math.round(b.fx * S), B.y + Math.round(b.fy * S), 1 / S, PAD], uDz: [d.depth || depthOf(b, d.z) + 0.002, 0.8 / (b.z1 - b.z0), d.z, 0], uFogC: [...[0, 1, 2].map((i) => lerp(E.fogCol[i], E.glowCol[i], gk)), clamp(fg, 0, 0.97)], uGain: [...this.gain(d, L, x), FX.flash * 0.9], uLitS: [RT.L.w, RT.L.h],
    });
    const go = F.draw(V, W, H, true); for (const [u, t] of [[T.gobo, GLX.gobo], [T.noi, GLX.noise], [T.tree, RT.shadow.t], [T.lz, RT.L.z], [T.lit, RT.light.t]]) F.bindAt(u, t.t ?? t); go(); this.reset();
    /* 疊上去：清楚的那一份，和給泛光、霧、水面用的粗格子那一份 */
    const cut = MIX && b.z1 !== undefined ? bandCut(b) : 0, R0 = coc(b.p) * S, r = R0 > 0.6 ? R0 : 0, v = { uT: bindT(7, F.out.m), uBox: [B.x, B.y, B.w, B.h], uR: r, ...(cut ? { ...MIX, uCut: cut } : {}) }, P = cut ? 'furCM' : 'furC'; BLEND.over(); gl.enable(gl.SCISSOR_TEST);
    /* 腳下的影子：離地越高越淡 */
    if (!d.fix.swim && !(d.wl > d.base + 0.5)) {
      const ft = (n) => { const q = F.spot(n), u = Math.max(0, q[1] - d.base); return [q[0], q[2], 3.4 + u * 0.5, 0.62 * Math.exp(-u * 0.22)]; }, a = F.spot('pel'), c = F.spot('che'), up = Math.max(0, (a[1] + c[1]) / 2 - d.base), s = { uF0: ft('tfL'), uF1: ft('tfR'), uF2: ft('mtL'), uF3: ft('mtR'), uB: [a[0], a[2], c[0], c[2]], uCa: [C.xc, C.yc, C.x, C.y], uCb: [C.f, C.d, C.s, C.c], uGr: [d.base, 1 - C.L * d.base * SIN0 / (DIST - d.z * COS0), 7.5, 0.7 * Math.exp(-up * 0.035)], uK: lerp(1, 0.75, E.snow || 0) * (1 - u * 0.45), uFz: [Math.max(0.9, 0.8 / (C.s * p)), Math.max(1, 0.5 / (C.s * p))] }; // 平視時地面很扁，影子至少要有幾個像素厚
      const x0 = B.x - 16 * p * S, y0 = Math.max(0, (Yf - 26 * p) * S), bw = B.w + 32 * p * S, bh = 52 * p * S; gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); if (!win) { bindRT(RT.hi); gl.scissor(Math.max(0, x0), y0, bw, bh); useP('furS', { ...s, uScale: S, uO: 0, uFx: [Math.round(b.fx * S), Math.round(b.fy * S)] }); drawFull(); } bindRT(RT.back); gl.scissor(Math.max(0, x0 / S + PAD), y0 / S + PAD, bw / S, bh / S); useP('furS', { ...s, uScale: 1, uO: PAD, uFx: [0, 0] }); drawFull(); BLEND.over();
    }
    if (!win) { const m = Math.ceil(r) + 1; bindRT(RT.hi); gl.scissor(Math.max(0, B.x - m), Math.max(0, B.y - m), B.w + 2 * m, B.h + 2 * m); useP(P, { ...v, uScale: S, uO: 0, uLow: 0 }); drawFull(); }
    bindRT(RT.back); gl.scissor(Math.max(0, Math.floor(B.x / S) + PAD - 1), Math.max(0, Math.floor(B.y / S) + PAD - 1), Math.ceil(B.w / S) + 3, Math.ceil(B.h / S) + 3); useP(P, { ...v, uScale: 1, uO: PAD, uLow: S }); drawFull(); gl.disable(gl.SCISSOR_TEST); BLEND.off();
  },
};
