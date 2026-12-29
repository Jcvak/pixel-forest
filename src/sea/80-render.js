/* ───────── 繪製流程 ─────────
   影子 → 水下 → 水下成色 → 水上 → 倒影 → 小魚（細格子） → 合成海面 → 粒子 → 景深與泛光 → 放大到螢幕，同時疊上小魚 */
const RT = {};
const FX = { shafts: 1, dof: 1, dust: 1, fade: 1, flash: 1, fine: 1 };
/* 小魚用的細格子：c 是一格佔螢幕幾個點，k 是一個大格子的邊長切成幾格。哪些魚要用，看 70-life.js 的 SMALL */
const FINE = { c: 1, k: 0 };
/* 畫面大小由森林決定，這裡只跟著換緩衝區 */
let fitted = '';
function fitRT() {
  const k = VIEW.W + '|' + VIEW.H + '|' + VIEW.S; if (k === fitted) return; fitted = k; for (const k in RT) { freeRT(RT[k]); delete RT[k]; }
  const w = VIEW.W + PAD * 2, h = VIEW.H + PAD * 2, d = (v, n) => Math.max(8, Math.ceil(v / n));
  RT.sea = makeRT(w, h, '88', true, false); RT.air = makeRT(w, h, '88', true, false); RT.refl = makeRT(w, h, '88', true, false); RT.seaC = makeRT(w, h, 'h', false, false); RT.main = makeRT(w, h, 'hh'); RT.dof = makeRT(w, h, 'h');
  RT.b1 = makeRT(d(w, 2), d(h, 2), 'h'); RT.b1t = makeRT(d(w, 2), d(h, 2), 'h'); RT.b2 = makeRT(d(w, 4), d(h, 4), 'h'); RT.b2t = makeRT(d(w, 4), d(h, 4), 'h');
  FINE.c = Math.max(1, Math.round(VIEW.S / 3.3)); FINE.k = VIEW.S / FINE.c; const fw = Math.ceil(w * FINE.k), fh = Math.ceil(h * FINE.k); if (FINE.k > 1.4) { RT.fine = makeRT(fw, fh, '88', true, false); RT.fineC = makeRT(fw, fh, 'h', false, false); }
  const pw = Math.ceil(w * VIEW.dk), ph = Math.ceil(h * VIEW.dk); RT.pet = makeRT(pw, ph, '88', true, false); RT.petC = makeRT(pw, ph, 'h', false, false); // 狗狗的格子大小和小魚不同，另外一組
}
/* 不隨視窗大小改變的目標 */
const FIX = {};
function initTargets() { FIX.shadow = makeRT(1024, 896, '', true); FIX.rip = [makeRT(600, 256, 'h'), makeRT(600, 256, 'h')]; for (const r of FIX.rip) { bindRT(r); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); bindT(15, r.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); } }

/* ── 漣漪與泡沫：把這一幀要加的水花交給著色器 ── */
const Ripple = { q: [], add(x, z, r, s) { if (this.q.length < 48) this.q.push([x, z, r, s]); }, step() { const a = FIX.rip[0], b = FIX.rip[1]; const d = this.q.splice(0, 12), u = new Float32Array(48); d.forEach((v, i) => u.set(v, i * 4)); bindRT(b); const P = useP('ripple', { uN: d.length, uRain: Weather.env.rain }); gl.uniform4fv(P.U.uDrop.l, u); bindT(8, a.t); fullTri(); FIX.rip = [b, a]; } };

/* ── 每一幀的共用參數 ── */
function fillFrame() {
  const E = Weather.env, C = CAM, W = VIEW.W + PAD * 2, H = VIEW.H + PAD * 2, t = World.time;
  setF('uCam', C.px, C.y, C.z, C.f); setF('uBas', C.s, C.c, C.xc + PAD, H - (C.yc + PAD)); setF('uRes', W, H, 1 / W, 1 / H); setF('uGl', C.zg, C.g, C.sub, C.e); setF('uT', t % 3600, 0, Weather.flash * E.storm * FX.flash, (t * 7.13) % 1);
  setF3('uSun', E.light, E.sunI); setF3('uSunC', E.sunTint, E.shaft * FX.shafts); setF3('uAmb', E.ambTint, E.ambI); { const l = E.light, x = l[0] / 1.33, z = l[2] / 1.33, y = Math.sqrt(1 - x * x - z * z), N = BASE_ENV.light; setF3('uSunW', nrm(lerp(x, N[0], 0.35), lerp(y, N[1], 0.35), lerp(z, N[2], 0.7)), 0); }
  const D = [0, 60, 210, 440, 700, 1100], CALM = [0, 0.12, 0.38, 0.85, 1, 1], S = ENVS.sunny; for (let i = 0; i < 6; i++) { const a = E['w' + i], b = S['w' + i], k = CALM[i]; setF('uWat', lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), D[i], i); }
  setF('uWatP', E.turb / 285, 156, 1 / 700, 1 / 2200); setF('uWatQ', E.caus, E.turb, E.bio, 0); FRAME.d.set(Waves.w, FRAME.o.uSw); { const w = World.waveMul; setF('uSea', E.wave * w, E.chop * w, E.foam, (E.wave * 2.25 + E.chop * 2.15) * w + 0.4); }
  for (let i = 0; i < 4; i++) setF3('uSky', E['sky' + i], 0, i);
  { const [sx, sy] = Land.sun(); setF('uSunP', sx, sy, E.sunSize, E.halo); } setF('uSnw', Land.cover(), E.snow, E.aurora, 0); setF3('uSunK', E.sunCol, E.moon); setF('uSkyP', E.stars, E.meteor, E.rainbow, World.cloudT); setF3('uCl0', E.cloudLit, E.cloud); setF3('uCl1', E.cloudSh, E.stratus); setF3('uHaz', E.hazeCol, E.hazeD);
  setF('uWet', Weather.wet, E.rain, Weather.now, Waves.h(Sea.coast(-20), -20) * 0.8); const k = FX.dof * Land.cam.t, u = C.sub, v = sstep(18, -14, C.y); setF('uFocus', lerp(150, 215, u), lerp(1400, 620, v), lerp(1.6, 0.9, u) * k * (1 - 0.6 * C.e) * (1 - Villa.k), lerp(1, 0.75, v) * k * (1 - sstep(0, 0.4, C.e))); // 陸地上遠近都會糊；水裡幾乎不糊，只有最遠處輕輕柔一點，遠近交給顏色，水才清澈
  // 影子鏡頭：從光的方向正交投影，中心對齊格線避免閃動。潛下去之後改用折射過、比較直的光，日出日落時沙坡上才不會拖著長長的影子
  const w0 = FRAME.o.uSunW, ku = sstep(10, 80, C.dep), l0 = E.light, L = nrm(lerp(l0[0], FRAME.d[w0], ku), lerp(l0[1], FRAME.d[w0 + 1], ku), lerp(l0[2], FRAME.d[w0 + 2], ku)), RX = nrm(L[1], -L[0], 0), UX = [L[1] * RX[2] - L[2] * RX[1], L[2] * RX[0] - L[0] * RX[2], L[0] * RX[1] - L[1] * RX[0]], near = sstep(0.3, 1, Villa.k), vc = Villa.w(16, 10, -6), hw = lerp(410, 174 * Villa.K, near), hh = lerp(360, 153 * Villa.K, near), hd = 640, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ctr = [lerp(C.px, vc[0], near), lerp(-Math.min(430, C.dep * 0.85 + 60), vc[1], near), lerp(-50, vc[2], near)], tx = 2 * hw / 1024, ty = 2 * hh / 896;
  const cx = Math.round(dot(ctr, RX) / tx) * tx, cy = Math.round(dot(ctr, UX) / ty) * ty, cz = dot(ctr, L), o = FRAME.o.uShM, d = FRAME.d; for (let i = 0; i < 3; i++) { d[o + i * 4] = RX[i] / hw; d[o + i * 4 + 1] = UX[i] / hh; d[o + i * 4 + 2] = -L[i] / hd; d[o + i * 4 + 3] = 0; } d[o + 12] = -cx / hw; d[o + 13] = -cy / hh; d[o + 14] = cz / hd; d[o + 15] = 1;
  Render.shOn = E.sunI > 0.1 && C.dep < 640; setF('uShP', 0.86, 1 / 1024, Render.shOn ? 1 : 0, 2.6 / (2 * hd));
}
const Render = {
  shOn: true, stats: {}, fine: { k: 0, fi: null, fx: null, fb: null, pk: 0, pi: null, pm: null, pc: 0, po: [0, 0, 1e5, 1e5] },
  /* 換成細格子的畫面：同一個鏡頭，只是一格變小 */
  lens(k, r) { const C = CAM, H = VIEW.H + PAD * 2; this.zoom = k === 1 ? null : [(VIEW.W + PAD * 2) * k / r.w, H * k / r.h]; setF('uCam', C.px, C.y, C.z, C.f * k); setF('uBas', C.s, C.c, (C.xc + PAD) * k, (H - (C.yc + PAD)) * k); setF('uRes', r.w, r.h, 1 / r.w, 1 / r.h); },
  /* 用細格子畫的東西（小型生物、狗狗）：水裡和空中的各畫一次，再套上水色或霧，留到最後才疊上去 */
  small(airOn, k, A, B, who, box) {
    const G = gl, cut = () => { if (box) { G.enable(G.SCISSOR_TEST); G.scissor(...box); } }; this.lens(k, A); bindRT(A); G.enable(G.DEPTH_TEST); G.depthMask(true); G.clear(G.COLOR_BUFFER_BIT | G.DEPTH_BUFFER_BIT); if (airOn) { this.pass(1, false); who.draw(1); } this.pass(0, false); who.draw(1);
    G.disable(G.DEPTH_TEST); bindRT(B); if (box) G.clear(G.COLOR_BUFFER_BIT); cut(); useP('fine', { uFk: k, uFo: [0, 0] }); bindT(8, A.tex[0]); bindT(9, A.tex[1]); bindT(10, A.z); bindT(11, RT.sea.z); bindT(12, RT.air.z); fullTri(); G.disable(G.SCISSOR_TEST); this.lens(1, RT.sea); this.pass(0, false);
  },
  pass(mode, mirror) { setF('uPass', mode, mirror ? -1 : 1, NEAR, FAR); const V = FRAME.d.subarray(FRAME.o.uVP, FRAME.o.uVP + 16), Q = this.zoom; viewProj(V, mirror); if (Q) for (let i = 0; i < 16; i += 4) for (const j of [0, 1]) V[i + j] = V[i + j] * Q[j] + V[i + 3] * (Q[j] - 1); if (mode === 3) FRAME.d.copyWithin(FRAME.o.uVP, FRAME.o.uShM, FRAME.o.uShM + 16); pushFrame(); },
  /* mixed：還看得到森林，只畫到景深為止，剩下的由森林那邊接著合成；回傳這一幀的畫面（透明度存的是距離） */
  frame(mixed) {
    fitRT(); const C = CAM, G = gl, tri = fullTri; fillFrame(); this.pass(0, false); bindT(0, GLX.pal); bindT(1, GLX.noise); bindT(2, GLX.hgt); bindT(3, GLX.dummyZ); bindT(6, FIX.rip[0].t);
    G.disable(G.BLEND); G.disable(G.DEPTH_TEST); Ripple.step(); bindT(6, FIX.rip[0].t); Scene.prepare(); G.depthFunc(G.LEQUAL); G.clearColor(0, 0, 0, 0); G.clearDepth(1);
    const airOn = C.yc + C.y * C.f / C.g > -12 || C.e > 0, compOn = C.dep < 420;
    if (this.shOn) { this.pass(3, false); bindRT(FIX.shadow); G.enable(G.DEPTH_TEST); G.depthMask(true); G.clear(G.DEPTH_BUFFER_BIT); Scene.shadow(); }
    // 水下
    this.pass(0, false); bindT(3, this.shOn ? FIX.shadow.z : GLX.dummyZ); bindRT(RT.sea); G.enable(G.DEPTH_TEST); G.depthMask(true); G.clear(G.COLOR_BUFFER_BIT | G.DEPTH_BUFFER_BIT); Scene.sea();
    G.disable(G.DEPTH_TEST); bindRT(RT.seaC); useP('sea'); bindT(8, RT.sea.tex[0]); bindT(9, RT.sea.tex[1]); bindT(10, RT.sea.z); tri();
    if (airOn) {
      for (const [rt, m, md] of [[RT.air, false, 1], [RT.refl, true, 2]]) { this.pass(md, m); bindRT(rt); G.disable(G.DEPTH_TEST); G.depthMask(true); G.clear(G.COLOR_BUFFER_BIT | G.DEPTH_BUFFER_BIT); G.depthMask(false); useP('sky'); tri(); drawClouds(); G.enable(G.DEPTH_TEST); G.depthMask(true); Scene.air(m); }
      this.pass(0, false);
    }
    const F = this.fine, fine = FX.fine && RT.fine && Herd.nf > 0; F.k = fine ? FINE.k : 0; F.fi = fine && RT.fineC.t; F.fx = RT.main.tex[1]; F.fb = RT.seaC.t; if (fine) this.small(airOn, FINE.k, RT.fine, RT.fineC, Herd); const pet = Pet.box(); F.pk = pet ? VIEW.dk : 0; F.pi = RT.petC.t; F.pc = 0; F.po = [0, 0, 1e5, 1e5]; if (pet && Fur.on) Pet.furry(F, this); else if (pet) this.small(airOn, VIEW.dk, RT.pet, RT.petC, Pet, pet);
    G.disable(G.DEPTH_TEST); bindRT(RT.main); G.drawBuffers([G.COLOR_ATTACHMENT0, G.COLOR_ATTACHMENT1]); useP('comp', { uHasAir: compOn ? 1 : 0, uFk: mixed ? F.k : 0, uPk: mixed ? F.pk : 0, uPo: F.po }); bindT(15, F.pi); bindT(14, fine ? RT.fineC.t : RT.seaC.t); bindT(8, RT.seaC.t); bindT(9, RT.air.tex[0]); bindT(10, RT.air.tex[1]); bindT(11, RT.air.z); bindT(12, RT.refl.tex[0]); bindT(13, RT.refl.z); tri(); G.drawBuffers([G.COLOR_ATTACHMENT0, G.NONE]);
    Scene.overlay(airOn); G.disable(G.BLEND);
    // 泛光
    const E = Weather.env, blur = (a, b) => { bindRT(b); useP('gauss', { uD2: [1 / a.w, 0] }); bindT(8, a.t); tri(); bindRT(a); useP('gauss', { uD2: [0, 1 / a.h] }); bindT(8, b.t); tri(); };
    let src = RT.main; if (FX.dof > 0.02 && C.e < 0.98) { bindRT(RT.dof); useP('dof'); bindT(8, RT.main.t); tri(); src = RT.dof; } if (mixed) { G.bindVertexArray(null); return src; }
    bindRT(RT.b1); useP('bright', { uTh: 0.74 }); bindT(8, src.t); tri(); blur(RT.b1, RT.b1t); bindRT(RT.b2); useP('copy'); bindT(8, RT.b1.t); tri(); blur(RT.b2, RT.b2t);
    bindRT(null); const ck = sstep(40, 330, C.dep), gr = (k) => lerp(E[k], BASE_ENV[k], ck), W = VIEW.W + PAD * 2, H = VIEW.H + PAD * 2; // 放大：補回鏡頭的次像素位移
    useP('final', { uView: [PAD + C.rx, H - PAD - VIEW.ch / VIEW.S + C.ry, VIEW.S, 0], uGrade: [gr('exp'), gr('con'), gr('sat'), gr('vig') * (1 - 0.5 * C.sub)], uMisc: [gr('bloom'), Land.fade(), 0, 0], uLift: E.lift, uGain: E.gain, uFk: F.k, uPk: F.pk, uPc: F.pc, uPo: F.po, ...Land.round.u }); bindT(8, src.t); bindT(9, RT.b1.t); bindT(10, RT.b2.t); bindT(11, fine ? F.fi : F.fb); bindT(12, F.fx); bindT(13, F.fb); bindT(14, F.pi); bindT(15, F.pc ? F.pm : F.pi); tri(); G.bindVertexArray(null);
  },
};
function buildPrograms() {
  const L = [['sky', FS_SKY], ['sea', FS_SEA], ['fine', '#define FINE\n' + FS_SEA], ['comp', FS_COMP], ['ripple', FS_RIPPLE], ['bright', FS_BRIGHT], ['gauss', FS_GAUSS], ['copy', `in vec2 uv;out vec4 o;uniform sampler2D uA;void main(){o=texture(uA,uv);}`], ['dof', FS_DOF], ['final', FS_FINAL]]; for (const [n, f] of L) compileProg(n, VS_FULL, f);
  compileProg('cloud', VS_CLOUD, FS_CLOUD); compileProg('terrain', VS_TERRAIN, GLSL_M + FS_TERRAIN); compileProg('prop', VS_PROP, '#define PROP\n' + GLSL_M + FS_BODY); compileProg('propdot', VS_PROPDOT, '#define DOTS\n#define PROP\n' + GLSL_M + FS_BODY);
}
