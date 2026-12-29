/* ───────── 每一幀的繪製流程 ───────── */
const PAD = 14;
const VIEW = { W: 480, H: 288, S: 4, cw: 0, ch: 0, yo: 0, half: 240, pixel: 288, cap: 2 };
const DOF = { focus: 1, target: 1, amt: 1 };
const FX = { particles: 1, shafts: 1, bloom: 1, flash: 0, flashK: 1 };
const RT = {};

function resizeView(force) {
  const c = gl.canvas, dpr = Math.min(window.devicePixelRatio || 1, VIEW.cap), W = Math.max(64, Math.round(c.clientWidth * dpr)), H = Math.max(64, Math.round(c.clientHeight * dpr));
  if (!force && W === VIEW.cw && H === VIEW.ch && VIEW.lens === VIEW.pixel) return; VIEW.lens = VIEW.pixel;
  let S = Math.max(1, Math.round(H / VIEW.pixel)); while (H / S > VIEW.pixel * 1.14) S++; while (W / S > 660) S++;
  Object.assign(VIEW, { cw: W, ch: H, S, k: dpr, W: Math.ceil(W / S), H: Math.ceil(H / S) }); VIEW.half = Math.floor(VIEW.W / 2); VIEW.yo = Math.round((VIEW.H - HREF) * 0.72); VIEW.dc = Math.max(1, Math.round(S * 0.75)); VIEW.dk = S / VIEW.dc; // 狗狗的像素是其他東西的 3/4：dc 是一格佔螢幕幾個點，dk 是比大格子密幾倍
  c.width = W; c.height = H; for (const k in RT) { if (!RT[k].shared) freeRT(RT[k]); delete RT[k]; }
  const w = VIEW.W + PAD * 2, h = VIEW.H + PAD * 2, h2 = (v) => Math.max(8, Math.ceil(v / 2)), h4 = (v) => Math.max(8, Math.ceil(v / 4));
  RT.L = makeRT(w, h, { count: 2, depth: true }); // 深度帶：顏色＋輔助（水面遮罩、自發光）
  { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.L.t.t, 0); RT.Lc = { fb, t: RT.L.t, tex: [], w, h, shared: true }; }
  RT.L2 = makeRT(w, h); RT.B = makeRT(w, h); RT.sky = makeRT(w, h); RT.shadow = makeRT(w, h); RT.back = makeRT(w, h, { hdr: true }); RT.light = makeRT(h2(w), h2(h)); RT.gnd = makeRT(w, h, { hdr: true });
  RT.b1 = makeRT(h2(w), h2(h), { hdr: true }); RT.b1t = makeRT(h2(w), h2(h), { hdr: true }); RT.b2 = makeRT(h4(w), h4(h), { hdr: true }); RT.b2t = makeRT(h4(w), h4(h), { hdr: true }); RT.r1 = makeRT(h2(w), h2(h)); RT.r2 = makeRT(h2(w), h2(h));
  RT.hi = makeRT(W, H, { hdr: true }); RT.pet = makeRT(Math.ceil(w * VIEW.dk), Math.ceil(h * VIEW.dk), { depth: true });
}

/* 物件實例：24 個浮點數，順序與 VS_SPRITE 的六個屬性相同 */
function pushInst(I, x, y, z, flags, ref, bx, by, fl, ph, br, fog, gx, gy, mist, alpha, kx = 1, w1 = 0, ky = kx, kz = 0) {
  if (I.n >= I.cap) return; const d = I.data; let k = I.n++ * 24;
  d[k++] = x; d[k++] = y; d[k++] = z; d[k++] = flags; d[k++] = ref.u; d[k++] = ref.v; d[k++] = ref.w; d[k++] = ref.h; d[k++] = ref.ax; d[k++] = ref.ay; d[k++] = bx; d[k++] = by; d[k++] = fl; d[k++] = ph; d[k++] = br; d[k++] = fog; d[k++] = gx; d[k++] = gy; d[k++] = mist; d[k++] = alpha; d[k++] = kx; d[k++] = w1; d[k++] = kz; d[k] = ky;
}
function pushShadow(x, z, h, flags, ref, bend, ppu) { const I = GLX.shInst; if (I.n >= I.cap) return; const d = I.data; let k = I.n++ * 12; d[k++] = x; d[k++] = z; d[k++] = h; d[k++] = flags; d[k++] = ref.u; d[k++] = ref.v; d[k++] = ref.w; d[k++] = ref.h; d[k++] = ref.ax; d[k++] = ref.ay; d[k++] = bend; d[k] = ppu; }
const depthOf = (b, z) => clamp(0.1 + 0.8 * (z - b.z0) / (b.z1 - b.z0), 0.06, 0.94);
/* 距離造成的霧濃度：與地面著色器用同一條公式 */
const fogOf = (p) => { const D = Weather.env.fogD; return clamp(1 - Math.exp(-D * Math.max(0, 1 / p - 1) * FOGK - sstep(1, 0.7, p) * Math.max(0, D - 1.6) * 0.1), 0, 0.95); };
const mistOf = (p) => Weather.env.mist * (p < 1 ? 0.62 * (1.15 - p * 0.75) * sstep(1.04, 0.7, p) : 0) * (1 - 0.6 * CAM.top);

/* 平視立面上的一點 → 目前鏡頭的位置與單應係數：ex 是橫向像素位移，up 是離地像素 */
const HM = { X: 0, Y: 0, kx: 1, ky: 1, w1: 0, kz: 0, p: 1, gx: 0, gy: 0 };
function homo(p, ex, up) {
  const C = CAM, z = p.z, B = C.d - z * C.c, zs = z * C.s - C.y, W1 = B * SIN0 - C.s * p.A, w0 = B * p.E + up * W1; if (B < 36 || w0 < 36 * p.E) return false;
  const inv = C.f / w0, lp = p.E * inv, dx = p.x - C.x + ex / p.p0, l1 = (1 - C.L) * SIN0, le = p.E + l1 * up; HM.X = C.xc + dx * le * inv; HM.kz = l1 / le; HM.Y = C.yc + (zs * p.E + up * (zs * SIN0 - C.c * p.A)) * inv; HM.p = lp; HM.kx = lp / p.p0; HM.ky = (C.c * p.A - zs * SIN0) * inv; HM.w1 = W1 / w0; HM.gx = C.xc + dx * C.f / B; HM.gy = C.yc + zs * C.f / B; return true;
}
/* 鏡頭繞著樹幹的方位角：左右移動時，看到的是樹幹的不同側面 */
const azim = (p) => clamp(Math.atan2(CAM.x - p.x, Math.max(70, CAM.d * CAM.c - p.z)) * CYL.gain, -1.3, 1.3), CYL = { gain: 1 };
const Over = { n: 0, p: 9, a: [] }; // 俯視時離鏡頭很近的樹冠，最後才畫，並帶散景

/* 往海邊走的時候，遠方的樹林從右邊開始一棵棵變矮、消失；gFar 是還剩多高（1 是原樣） */
function gFar(p) { while (p.par) p = p.par; const C = CAM; if (p.z < -9000) return 1 - sstep(540, 1250, C.x); return 1 - sstep(Shore.far(0), Shore.far(1), (p.x - C.x) * C.f / (C.d - p.z * C.c)); }
function buildPlants(b) {
  const thin = b.i < 3 && Shore.w > 0 && !FX.win;
  const I = GLX.inst, C = CAM, ox = b.fx + PAD, oy = b.fy + PAD, wn = Math.abs(Wind.now), W = VIEW.W, H = VIEW.H, tall = b.i >= 4 && b.i <= 7, sHas = Weather.env.shI > 0.03 && b.i >= 2; b.i0 = I.n;
  for (const p of b.plants) {
    const want = p.tl > C.top ? 0 : 1; if (Math.abs(p.x - C.x) > b.hw + p.W / p.p0 + 40) { p.gr = want; p.sy = -9999; continue; }
    if (p.gr !== want) p.gr = want ? Math.min(1, p.gr + VIEW.gt * 2.4) : Math.max(0, p.gr - VIEW.gt * 3); if (p.gr <= 0) { p.sy = -9999; continue; } const far = thin ? gFar(p) : 1, hill = p.z < -9000; p.far = far; if (far < 0.05) { p.sy = -9999; continue; }
    let ex = p.dx, up = p.up - p.dy, bx = 0, by = 0; if (p.mode === 0) { ex += p.th * p.ca; up -= p.th * p.sa + p.sagNow; } else if (p.mode === 2) by = p.th + p.sagNow; else bx = p.th;
    const fl = p.fl ? p.fl * (0.2 + Math.min(1.35, wn) * 0.95 + p.puff * 0.9) : 0, ref = p.alt ? p.alt[C.ti] : p.ref;
    if (far < 1 && !hill) { let q = p; while (q.par) q = q.par; ex = ex * far + (q.x - p.x) * (1 - far) * p.p0; up *= far; }
    if (sHas && p.cast && !ref.mesh && far > 0.6) pushShadow(p.x + ex / p.p0, p.z, up ? hOf(p.z, up) : 0, p.flags, ref, bx, p.p0);
    if (!homo(p, ex, up)) { p.sy = -9999; continue; } if (far < 1 && !hill) { HM.kx *= far; HM.ky *= far; }
    if (ref.mesh) { const m = ref.w * 0.8 * HM.kx, tip = HM.Y - ref.ay * HM.ky / Math.max(0.3, 1 + HM.w1 * ref.ay); p.sx = HM.X; p.sk = HM.kx; p.sy = HM.Y + m < -6 || tip - m > H + 6 || HM.X + m < -10 || HM.X - m > W + 10 ? -9999 : HM.Y; p.fog = fogOf(HM.p); p.mist = mistOf(HM.p); p.my = HM.gy; continue; } // 立體的樹另外畫
    const gs = p.gr < 1 && p.sq !== 1 && p.kind !== 'static' ? 0.25 + 0.75 * sstep(0, 1, p.gr) : 1, kx = HM.kx * gs, ky = p.sq === 1 ? HM.ky : p.sq === 2 ? kx : p.sq === 3 ? kx * C.s : kx * C.up, w1 = p.sq === 1 ? HM.w1 : HM.w1 * 0.4, X = HM.X, Y = HM.Y, kz = p.sq === 1 ? HM.kz : 0, kY = ky + (Y - C.yc) * kz; p.sx = X; p.sy = Y; p.sk = kx;
    if (Y + (ref.h - ref.ay) * ky < -6 || Y - ref.ay * ky / (p.sq === 1 ? Math.max(0.3, 1 + HM.w1 * ref.ay) : 1) > H + 6 || X + ref.w * kx * 1.4 < -10 || X - ref.w * kx * 1.4 > W + 10) { p.sy = -9999; continue; }
    const near = tall && C.e > 0.12 && HM.p > b.p * 1.3 && (p.kind === 'cluster' || p.kind === 'limb'); let al = clamp(p.gr * (gs < 1 ? 2.2 : 1)); if (HM.p > 2.1) al *= clamp((2.9 - HM.p) / 0.8); if (hill) al *= far; if (p.kind === 'lily') al *= 1 - sstep(0.3, 0.7, Weather.acc.ice); if (al <= 0.03) continue;
    // 草被風壓彎時露出較亮的葉背，陣風經過就看得見浪
    const br = p.br + (p.lum ? p.lum * C.top : 0) + (p.mode === 1 && p.H < 70 ? Math.min(1.1, Math.abs(p.th) / p.H * 1.5) : 0), fog = p.kind === 'far' && p.z < -9000 ? Math.min(0.86, 1 - Math.exp(-Weather.env.fogD * 0.95)) : fogOf(HM.p), mist = mistOf(HM.p);
    if (near) { const o = Over.a[Over.n] || (Over.a[Over.n] = []); Over.n++; o[0] = X; o[1] = Y; o[2] = p.d; o[3] = p.flags; o[4] = ref; o[5] = bx; o[6] = by; o[7] = fl; o[8] = p.ph; o[9] = br; o[10] = fog; o[11] = HM.gx; o[12] = HM.gy; o[13] = mist; o[14] = al; o[15] = kx; o[16] = w1; o[17] = kY; o[18] = HM.p; o[19] = kz; continue; }
    if (ref.cyl) { pushInst(I, Math.floor(X + ox + 0.5), Math.floor(Y + oy + 0.5), p.d, p.flags | F_CYL, ref.cyl, bx, azim(p), fl, p.ph, br, fog, HM.gx + ox, HM.gy + oy, mist, al, kx, w1, kY, kz); continue; }
    pushInst(I, Math.floor(X + ox + 0.5), Math.floor(Y + oy + 0.5), p.d, p.flags, ref, bx, by, fl, p.ph, br, fog, HM.gx + ox, HM.gy + oy, mist, al, kx, w1, kY, kz);
  }
  for (const v of World.vines) if (v.b === b) { const q = v.par; for (let i = 0; i < v.N.length - 1; i++) { const n = v.N[i], m = v.N[i + 1]; if (!homo(q, Math.floor(n.x + 0.5) - q.x * q.p0, -Math.floor(n.y + 0.5))) break; n.sx = HM.X; n.sy = HM.Y; if (HM.X < -20 || HM.X > W + 20) continue; pushInst(I, Math.floor(HM.X + ox + 0.5), Math.floor(HM.Y + oy + 0.5), Math.min(0.98, q.d + 0.08), 6 | (n.f ? 1 : 0), n.r, Math.floor(m.x + 0.5) - Math.floor(n.x + 0.5), 0, 0.4 * wn, i, 0, fogOf(HM.p), HM.gx + ox, HM.gy + oy, 0, clamp((2.9 - HM.p) / 0.8), HM.kx, HM.w1, HM.ky + 0.06 + (HM.Y - C.yc) * HM.kz, HM.kz); } }
  if (window.buildLeafSprites) buildLeafSprites(b);
  b.i1 = I.n;
}
/* 眼前的大葉子：平視時框住畫面，鏡頭升起時上緣往上、下緣往下退場 */
function buildFore() {
  const I = GLX.inst, C = CAM, wn = Math.abs(Wind.now), b = FORE, sl = C.e * 620; b.i0 = I.n; b.vis = C.e < 0.42; b.fx = C.x * 2.6 - Math.floor(C.x * 2.6); b.fy = 0; b.hw = VIEW.half / 2.6 + 30; if (!b.vis) { b.i1 = I.n; return; }
  for (const p of b.plants) { const X = C.xc + p.X0 - C.x * 2.6, Y = p.sy0 + VIEW.yo - C.y * 2.6 + (p.mode === 2 ? -sl : sl * 0.8); if (X < -190 || X > VIEW.W + 190) continue; p.sx = X; p.sy = Y; p.sk = 1; pushInst(I, Math.floor(X + b.fx + PAD + 0.5), Math.floor(Y + PAD + 0.5), 0.5, p.flags, p.ref, p.mode === 1 ? p.th : 0, p.mode === 2 ? p.th : 0, p.fl * (0.2 + Math.min(1.35, wn) * 0.95 + p.puff * 0.9), p.ph, 0, 0, X, Y, 0, 1); }
  b.i1 = I.n;
}

const BLEND = { over: () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); }, layer: () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }, veil: () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }, add: () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }, off: () => gl.disable(gl.BLEND) };
/* 模糊圈半徑（像素畫像素），與遠近差距成正比，符合薄透鏡近似 */
function coc(p) { const d = DOF.focus - p; return (d > 0 ? Math.max(0, d - 0.16) * 1.9 : Math.max(0, -d - 0.25) * 2.2) * DOF.amt; }

function toBoth(name, vals, blend) {
  const S = VIEW.S; blend(); if (!FX.win) { bindRT(RT.hi); useP(name, { ...vals, uScale: S, uO: 0 }); drawFull(); } bindRT(RT.back); useP(name, { ...vals, uScale: 1, uO: PAD }); drawFull();
}
/* cut：和海疊在一起時，海那邊比這個深度帶更近的東西會擋在前面；給 0 就不比 */
function compositeLayer(src, b, r = coc(b.p), cut = b.z1 === undefined ? 0 : bandCut(b)) {
  const pet = src === RT.pet, dk = pet ? VIEW.dk : 1; // 狗狗那一層的格子比較細，還要自己比深度
  const mix = sstep(0.3, 0.85, r); let blurT = src;
  if (mix > 0.001) { bindRT(RT.B); BLEND.off(); useP('blur', { uT: bindT(7, src.t), uR: r, uPx: [dk / src.w, dk / src.h] }); drawFull(); blurT = RT.B; }
  BLEND.over(); const S = VIEW.S, v = { uT: bindT(7, src.t), uB: bindT(8, blurT.t), uRTs: [blurT.w, blurT.h], uMix: mix, uAlpha: 1 }, P = (MIX && cut ? 'compM' : 'comp') + (pet ? 'P' : ''); if (pet) Object.assign(v, { uFk: dk, uLz: bindT(9, RT.L.z), uPz: bindT(10, src.z) }); if (MIX && cut) Object.assign(v, MIX, { uCut: cut });
  if (!FX.win) { bindRT(RT.hi); useP(P, { ...v, uScale: S, uPadd: PAD, uO: 0, uOff: [Math.round(b.fx * S), Math.round(b.fy * S)] }); drawFull(); }
  bindRT(RT.back); useP(P, { ...v, uScale: 1, uPadd: 0, uO: PAD, uOff: [0, 0] }); drawFull(); BLEND.off();
}

/* 走在森林和海之間時，海那邊先畫好的畫面；平常是 null */
let MIX = null;
const bandCut = (b) => { const w = CAM.d - b.z1 * CAM.c; return w < 60 ? 0 : CAM.f / w * 1.04 + 2 / Math.max(6, CAM.gd); };
const EXPO = { sky: 1, far: 0.99, mid: 0.95, back: 0.94, near: 0.76, fore: 0.48 };
let sunK = [0, 0];
const cam3 = () => [CAM.f, CAM.L, CAM.gd + CAM.y - CAM.y0, 0];
function lightUniforms(b) {
  const E = Weather.env, A2 = Weather.acc, far = b.p < 0.5, wn = Math.abs(Wind.now), t = World.time, c = CAM;
  return {
    uRamp: bindT(2, GLX.ramp), uNoise: bindT(3, GLX.noise), uGobo: bindT(4, GLX.gobo), uLight: bindT(5, RT.light.t), uShadow: bindT(6, RT.shadow.t),
    uL: E.light, uSunTint: E.sunTint, uAmbTint: E.ambTint, uFogCol: E.fogCol, uGlowCol: E.glowCol, uSunI: E.sunI * (far ? 0.85 : 1), uAmbI: E.ambI, uRim: E.rim, uDapple: E.dapple * (far ? 0.3 : 1), uSnow: A2.cover, uWet: A2.wet, uTime: t % 1000, uLayerExp: EXPO[b.id] ?? 1, uCloudSh: E.cloudShadow, uFlash: FX.flash * (b.p < 0.7 ? 1.3 : 0.9), uGlowMat: E.glowMat * (0.82 + 0.18 * Math.sin(t * 1.3)), uLamp: Home.lampI * (0.96 + 0.04 * n1(t * 5, 21)), uTop: c.top,
    uSunPx: [(FX.win ? E.sunX * VIEW.W : Shore.sun()[0]) + PAD, (FX.win ? E.sunY * VIEW.H : Shore.sun()[1]) + PAD + c.dy], uRTs: [RT.L.w, RT.L.h], uGoboT: [t * (1.2 + E.cloudSpd * 2) + Math.sin(t * 0.7) * 1.6 * (0.4 + wn * 2.4) + Math.sin(t * 1.9) * wn * 2.2, Math.cos(t * 0.53) * 1.2 * (0.4 + wn * 2)], uFlutT: World.flutT, uShadowI: E.shI, uShO: [b.fx, b.fy],
    uCam: [c.xc + PAD + b.fx, c.yc + PAD + b.fy, c.s, c.c], uCam2: [c.x, c.y, 0, c.d], uCam3: cam3(), uFk: 1,
  };
}
/* 太陽方向換算成地面上的影子方向：鏡頭越高，深度方向縮得越少，影子也跟著收短，畫面上的長度才不會突變 */
function sunShadow() { const k = Weather.env.shK, c = CAM; return [k[0], k[1] / lerp(SIN0, 0.92, sstep(0, 0.75, c.e))]; }

function drawSprites(b, LU) {
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); useP('sprite', { ...LU, uA: bindT(0, MAIN_ATLAS.tA), uB: bindT(1, MAIN_ATLAS.tB) }); drawInst(GLX.inst, b.i0, b.i1 - b.i0);
  if (window.PUP && b.a1 > b.a0) { bindT(0, PUP.tA); bindT(1, PUP.tB); drawInst(GLX.inst, b.a0, b.a1 - b.a0); } gl.disable(gl.DEPTH_TEST);
}
/* 狗狗單獨畫在格子比較細的一層，光照和其他動物完全相同 */
function drawPet(b, LU) {
  const k = VIEW.dk, r = RT.pet; bindRT(r); BLEND.off(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  useP('sprite', { ...LU, uFk: k, uRTs: [r.w / k, r.h / k], uA: bindT(0, PUP.tA), uB: bindT(1, PUP.tB) }); drawInst(GLX.inst, b.d0, b.d1 - b.d0); gl.disable(gl.DEPTH_TEST);
}
/* 緊貼鏡頭的雨雪與散景 */
const AIR = { id: 'air', i: 12, p: 1, zc: 0, fx: 0, fy: 0, vis: true, p0: 0, p1: 0 };
const GTOP = { id: 'top', i: 15, p: 2.4, zc: 0, fx: 0, fy: 0, vis: true, p0: 0, p1: 0 }; // 俯視時落在樹冠上方的雨雪
const PONDB = { id: 'pond', i: 7, p: 1, zc: 0, fx: 0, fy: 0, i0: 0, i1: 0, a0: 0, a1: 0 };

/* 泛光：取出亮處，兩種大小的模糊 */
function gaussTo(src, dst, tmp, k, s = 1) { for (let i = 0; i < k; i++) { bindRT(tmp); useP('gauss', { uT: bindT(7, src.t), uD: [s / dst.w, 0] }); drawFull(); bindRT(dst); useP('gauss', { uT: bindT(7, tmp.t), uD: [0, s / dst.h] }); drawFull(); src = dst; } }
/* sea：0 是森林的泛光，1 是海邊的（門檻高一點、暈得小一點） */
function bloomPass(src, th, sea = 0) { BLEND.off(); bindRT(RT.b1); useP('bright', { uT: bindT(7, src.t), uTh: th }); drawFull(); gaussTo(RT.b1, RT.b1, RT.b1t, 2, lerp(1, 0.707, sea)); bindRT(RT.b2); useP('copy', { uT: bindT(7, RT.b1.t), uK: 1 }); drawFull(); gaussTo(RT.b2, RT.b2, RT.b2t, 3, lerp(1, 0.577, sea)); }
const screenUV = () => { const S = VIEW.S, w = RT.L.w, h = RT.L.h; return [VIEW.cw / S / w, VIEW.ch / S / h, PAD / w, PAD / h]; };

function renderFrame() { resizeView(); if (Room.on && RM.mesh) Room.render(); else renderScene(); }
/* win：從小屋的窗戶往外看，只畫小屋後方的景物，也不需要輸出解析度的那一份 */
function renderScene(win = false) {
  const E = Weather.env, A2 = Weather.acc, C = CAM, S = VIEW.S; FX.win = win; aimCam(); const w = win ? 0 : Shore.w, src = win || Shore.mode !== 'mix' ? null : Shore.src, O = Ocean.CAM; MIX = src && { uSea: 15, uSo: [Ocean.PAD + O.rx, src.h - Ocean.PAD + O.ry, src.w, src.h], uSf: O.f }; if (win) for (const b of BANDS) if (b.i > 5) b.vis = false; sunK = sunShadow(); VIEW.gt = clamp(World.time - (VIEW.gl ?? -9), 0, 9); VIEW.gl = World.time; PONDB.fx = C.x - Math.floor(C.x); PONDB.fy = Math.ceil(C.yc) - C.yc;
  // 收集所有實例
  GLX.inst.n = GLX.shInst.n = Stage.n = 0; Over.n = 0; if (window.posePuppets) posePuppets();
  for (const b of BANDS) { b.i0 = b.i1 = b.a0 = b.a1 = b.d0 = b.d1 = GLX.inst.n; if (!b.vis) { for (const p of b.plants) { p.sy = -9999; p.gr = p.tl > C.top ? 0 : 1; } continue; } buildPlants(b); if (window.buildAnimals) buildAnimals(b); }
  if (win) FORE.vis = false; else buildFore(); FORE.a0 = FORE.a1 = 0; PONDB.a0 = PONDB.a1 = GLX.inst.n; if (!win && window.buildPondLife) buildPondLife(PONDB);
  // 靠近鏡頭的樹冠：由遠到近排序
  const ov = { id: 'over', i: 11, p: 1.6, fx: 0, fy: 0, i0: GLX.inst.n, a0: 0, a1: 0 }; if (Over.n) { const L = Over.a.slice(0, Over.n).sort((a, b) => a[18] - b[18]); let s = 0; L.forEach((o, i) => { s += o[18]; pushInst(GLX.inst, Math.floor(o[0] + PAD + 0.5), Math.floor(o[1] + PAD + 0.5), 0.05 + 0.9 * i / L.length, o[3], o[4], o[5], o[6], o[7], o[8], o[9], o[10], o[11] + PAD, o[12] + PAD, o[13], o[14], o[15], o[16], o[17], o[19]); }); ov.p = s / Over.n; Over.p = ov.p * 0.97; } ov.i1 = GLX.inst.n; if (window.buildOver) buildOver(ov);
  const shN = GLX.shInst.n; if (window.animalShadows) animalShadows(); buildParticles(); if (window.animalParticles) animalParticles(); flushParticles(); const [c0, c1] = GLX.contacts;
  uploadInst(GLX.inst); uploadInst(GLX.shInst); uploadInst(GLX.part); if (window.uploadPuppets) uploadPuppets(); Pond.upload();
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true);
  const S0 = win ? [E.sunX * VIEW.W, E.sunY * VIEW.H] : Shore.sun(), sun = [S0[0], S0[1] + C.dy], sunR = [sun[0] + PAD, sun[1] + PAD], rts = [RT.L.w, RT.L.h], view = [VIEW.W, VIEW.H], sunOn = sstep(-70, -10, sun[1]);
  // 螢火蟲與發光菇的點光
  bindRT(RT.light); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (GLX.lights[1] > GLX.lights[0]) { BLEND.add(); useP('part', { uRTs: rts }); drawInst(GLX.part, GLX.lights[0], GLX.lights[1] - GLX.lights[0]); }
  // 投影與接觸陰影：整片地面共用一張
  bindRT(RT.shadow); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); BLEND.off(); const cam0 = [C.xc + PAD, C.yc + PAD, C.s, C.c], cam2 = [C.x, C.y, 0, C.d];
  if (GLX.shInst.n) { gl.colorMask(true, false, true, false); useP('shadow', { uRTs: rts, uK: sunK, uFlat: sstep(0.1, 0.8, C.e), uCam: cam0, uCam2: cam2, uCam3: cam3(), uA: bindT(0, MAIN_ATLAS.tA) }); drawInst(GLX.shInst, 0, shN); if (window.PUP && GLX.shInst.n > shN) { bindT(0, PUP.tA); drawInst(GLX.shInst, shN, GLX.shInst.n - shN); } }
  if (E.shI > 0.03) coniferShadows(rts, cam0, cam2); if (E.shI > 0.03 && !win) homeShadow(rts, cam0, cam2);
  if (c1 > c0) { gl.colorMask(false, true, false, false); BLEND.add(); useP('part', { uRTs: rts }); drawInst(GLX.part, c0, c1 - c0); }
  gl.colorMask(true, true, true, true); BLEND.off();
  // 天空
  bindRT(RT.sky); useP('sky', { uRTs: rts, uSunPx: [sunR[0], sunR[1] - C.dy], uSunCol: E.sunCol, uCloudLit: E.cloudLit, uCloudSh2: E.cloudSh, uSunSize: E.sunSize, uHalo: E.halo, uMoon: E.moon > 0.5 ? 1 : 0, uStars: E.stars * (E.moon > 0.5 ? 1 : 0.2), uAurora: E.aurora, uCloud: E.cloud, uTime: World.time % 1000, uCloudT: World.cloudT || 0, uFlash: FX.flash, uCamX: C.x, uDy: C.dy, uNoise: bindT(3, GLX.noise) });
  gl.uniform3fv(GLX.progs.sky.U.uSky.l, new Float32Array([...E.sky0, ...E.sky1, ...E.sky2, ...E.sky3])); drawFull();
  if (MIX) { bindT(15, src.t); const F = Ocean.Render.fine, v = { ...MIX, uSky: bindT(7, RT.sky.t), uK: Shore.k, uPad: PAD, uFk: F.k, uFi: bindT(8, F.k ? F.fi : src.t), uFx: bindT(9, F.fx || src.t), uFb: bindT(10, F.fb || src.t), uPk: F.pk, uPi: bindT(11, F.pk ? F.pi : src.t), uPm: bindT(12, F.pc ? F.pm : src.t), uPc: F.pc, uPo: F.po }; bindRT(RT.back); useP('seed', { ...v, uRd: Round.none, uScale: 1, uO: PAD }); drawFull(); bindRT(RT.hi); useP('seed', { ...v, ...Round.u, uScale: S, uO: 0 }); drawFull(); }
  else { bindRT(RT.back); useP('copy', { uT: bindT(7, RT.sky.t), uK: 1 }); drawFull(); }
  if (!win && !MIX) { bindRT(RT.hi); useP('comp', { uT: bindT(7, RT.sky.t), uB: bindT(8, RT.sky.t), uRTs: rts, uScale: S, uPadd: PAD, uOff: [0, 0], uMix: 0, uAlpha: 1 }); drawFull(); }
  // 地面：一整片連續的平面，直接以輸出解析度計算，像素格貼在地上
  {
    const G = { id: 'gnd', p: 1, fx: 0, fy: 0 }, U = { ...lightUniforms(G), uCam: [C.xc, C.yc, C.s, C.c], uShO: [0, 0], uMap: bindT(11, Gmap.tex), uPondE: bindT(12, Pond.eT), uMapR: [Gmap.x0, Gmap.z0, Gmap.w, Gmap.d], uPondR: Pond.rect, uPuddle: A2.puddle, uRain: E.rain, uSheet: Sheet.p, uFogD: E.fogD, uMist: E.mist * (1 - 0.6 * C.top), uPad: PAD }, g = MIX ? 'groundM' : 'ground', gb = MIX ? 'gblurM' : 'gblur'; if (MIX) Object.assign(U, MIX, { uEdge: [940, 1400, Shore.far(0), Shore.far(1)] });
    if (MIX) BLEND.over(); else BLEND.off(); if (!win) { bindRT(RT.hi); useP(g, { ...U, uScale: S, uO: 0 }); drawFull(); }
    BLEND.off(); bindRT(RT.gnd); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); useP(g, { ...U, uScale: 1, uO: PAD }); drawFull();
    BLEND.over(); bindRT(RT.back); useP('copy', { uT: bindT(7, RT.gnd.t), uK: 1 }); drawFull();
    if (DOF.amt > 0.02 && !win && C.gd > 4) { const row = C.yc - C.dt, k = 1 / C.gd; bindRT(RT.hi); useP(gb, { uT: bindT(7, RT.gnd.t), uPx: [1 / rts[0], 1 / rts[1]], uG: [row * S, k / S, 0, 0], uF: [DOF.focus, DOF.amt, 0], uBk: [VIEW.cw / S / rts[0], VIEW.ch / S / rts[1], PAD / rts[0], PAD / rts[1]] }); drawFull(); bindRT(RT.back); setU(GLX.progs[gb], { uG: [row + PAD, k, 0, 0], uBk: [1, 1, 0, 0] }); drawFull(); }
    BLEND.off();
  }
  const veil = (b, amt) => { const k = amt * (1 - w) * clamp(E.mist * 1.15) * (1 - 0.75 * sstep(0.05, 0.6, C.e)); if (k > 0.01) toBoth('fog', { uNoise: bindT(3, GLX.noise), uCol: E.fogCol, uGlowCol: E.glowCol, uSunPx: sun, uView: view, uBand: [b.gy + 4, 20 + 46 * b.p + 30 * E.mist, 2.2], uScroll: [C.x * b.p + World.fogT * (0.5 + b.p), World.time * 0.6], uAmt: k, uPar: lerp(1.5, 0.75, b.p), uSeed: b.i * 0.173, uTop: C.top }, BLEND.veil); };
  const shafts = (b, amt) => { const k = E.shaft * FX.shafts * amt * (1 - w) * (1 - 0.62 * C.top); if (k > 0.004) toBoth('shaft', { uNoise: bindT(3, GLX.noise), uSunPx: [sun[0], Math.min(S0[1], VIEW.H * 0.1) - 24], uView: view, uCol: E.rayCol, uAmt: k, uTime: World.time % 2000, uSeed: b.i * 0.37, uSway: Math.sin(World.time * 0.6 + b.i) * Math.abs(Wind.now) * 2.2 + C.x * b.p * 0.05 }, BLEND.add); };

  for (const b of BANDS) {
    if (win && b.i > 5) break; if (b.id === 'b') drawPond(E, A2, rts, sunR);
    if (b.vis && (b.i1 > b.i0 || b.a1 > b.a0 || b.d1 > b.d0 || b.p1 > b.p0 || (b.i > 4 && b.i < 8 && homeSeen()))) {
      const LU = lightUniforms(b); bindRT(RT.L); BLEND.off(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawSprites(b, LU); if (b.i > 1) drawConifers(b, LU); if (!win && b.i > 3) drawHome(b, LU);
      if (b.d1 > b.d0) { compositeLayer(RT.L, b); if (Fur.on) Fur.land(b, LU, win); else { drawPet(b, LU); compositeLayer(RT.pet, b); if (!win) Round.land(b); } bindRT(RT.Lc); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } // 狗狗疊在這一層的草木上，雨雪和灰塵再疊在狗狗上
      if (b.p1 > b.p0) { bindRT(RT.Lc); BLEND.layer(); useP('part', { uRTs: rts }); drawInst(GLX.part, b.p0, b.p1 - b.p0); }
      if (b.d1 <= b.d0 || b.p1 > b.p0) compositeLayer(RT.L, b);
    }
    // 深度帶之間的霧幕、光束、彩虹
    const fa = { sky: 0.5, far: 0.6, mid: 0.6, back: 0.55, a2: 0.3 }[b.id], sa = { far: 0.42, mid: 0.4, back: 0.36, b: 0.2 }[b.id]; if (fa && b.vis) veil(b, fa); if (sa) shafts(b, sa);
    if (b.id === 'far' && E.rainbow > 0.01 && C.hz > -20) toBoth('bow', { uCen: [VIEW.W * 0.3 - C.x * 0.06, VIEW.H * 0.94 + C.dy], uRad: VIEW.H * 0.8, uAmt: E.rainbow * Shore.k }, BLEND.over);
  }
  if (win) { FX.win = false; BLEND.off(); return; }
  if (AIR.p1 > AIR.p0) { bindRT(RT.Lc); BLEND.layer(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); useP('part', { uRTs: rts }); drawInst(GLX.part, AIR.p0, AIR.p1 - AIR.p0); compositeLayer(RT.L, AIR, 0); }
  for (const b of [ov, FORE]) if (b.i1 > b.i0 || b.a1 > b.a0) { bindRT(RT.L); BLEND.off(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawSprites(b, lightUniforms(b)); compositeLayer(RT.L, b, b === FORE ? coc(2.6) * 1.5 : Math.min(3.2, coc(b.p))); }
  if (GTOP.p1 > GTOP.p0) { bindRT(RT.hi); BLEND.over(); const P = useP('part', { uRTs: [VIEW.cw / S, VIEW.ch / S], uOf: [PAD, PAD] }); drawInst(GLX.part, GTOP.p0, GTOP.p1 - GTOP.p0); setU(P, { uOf: [0, 0] }); BLEND.off(); } // 失焦的東西本來就柔和，直接以輸出解析度畫
  // 泛光
  bloomPass(RT.back, lerp(E.moon > 0.5 ? 0.42 : 0.74, 0.74, w), w);
  // 放射光：由實際看得到天空的縫隙擴散出來，樹葉搖動時光也會跟著變
  const su = [sunR[0] / rts[0], sunR[1] / rts[1]]; bindRT(RT.r1); useP('raymask', { uT: bindT(7, RT.back.t), uSun: su, uAsp: rts[0] / rts[1] }); drawFull(); bindRT(RT.r2); useP('radial', { uT: bindT(7, RT.r1.t), uSun: su, uLen: 0.72 }); drawFull(); bindRT(RT.r1); useP('radial', { uT: bindT(7, RT.r2.t), uSun: su, uLen: 0.3 }); drawFull();
  // 輸出：調色跟著位置從森林的慢慢換成海的
  const Q = Ocean.Weather.env, gr = (k) => (w ? Array.isArray(E[k]) ? E[k].map((v, i) => lerp(v, Q[k][i], w)) : lerp(E[k], Q[k], w) : E[k]);
  bindRT(null); useP('final', { uT: bindT(7, RT.hi.t), uBloom: bindT(8, RT.b1.t), uBloom2: bindT(9, RT.b2.t), uRays: bindT(10, RT.r1.t), uBk: screenUV(), uRayCol: E.rayCol, uRayI: E.rayI * FX.shafts * sunOn * (1 - w), uBloomI: gr('bloom') * FX.bloom * (1 - 0.45 * C.top * A2.cover * (1 - w)), uLift: gr('lift'), uGain: gr('gain'), uExp: gr('exp'), uCon: gr('con'), uSat: gr('sat'), uVig: gr('vig'), uTime: World.time, uAsp: VIEW.W / VIEW.H, uFlash: FX.flash * (1 - w), uSeaK: w, uFade: (FX.fade ?? 1) * Room.dim }); drawFull();
}
/* 池塘：先把水中的魚與倒影畫進圖層，再由水面著色器扭曲、折射、反射 */
function drawPond(E, A2, rts, sunR) {
  const C = CAM, b = PONDB, LU = lightUniforms(b), sh = (z) => { proj(Pond.cx, Pond.H, z); return PR.y; }; if (sh(-86) > VIEW.H + 8 || sh(88) < -8) return;
  bindRT(RT.L); BLEND.off(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (b.i1 > b.i0 || b.a1 > b.a0) drawSprites(b, LU);
  bindRT(RT.L2); gl.clear(gl.COLOR_BUFFER_BIT); useP('water', { ...LU, uSelf: bindT(7, RT.L.tex[0]), uAux: bindT(8, RT.L.tex[1]), uBack: bindT(9, RT.back.t), uWave: bindT(10, Pond.tex), uPondE: bindT(12, Pond.eT), uPondR: Pond.rect, uWTx: [1 / Pond.W, 1 / Pond.D], uShoreY: sh(-80) + PAD + b.fy, uHz: C.hz + PAD + b.fy, uFallX: World.fallX, uIce: A2.ice, uHw: Pond.H, uTilt: C.e, uDeep: E.deep, uShallow: E.shallow, uRain: E.rain, uSheet: Sheet.p }); drawFull();
  compositeLayer(RT.L2, b);
}
