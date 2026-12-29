/* ───────── 把毛茸茸的阿土畫進場景 ─────────
   先把牠畫在一塊剛好包住牠的小畫面上（每個點取樣四次，毛邊才乾淨），再疊到森林或海的畫面上。
   小畫面有兩張：顏色，以及「離鏡頭多遠、蓋住多少」 */
const TU = { sh: 20, gobo: 21, noi: 22, tree: 23, seaZ: 24, lz: 25, lit: 26 }; // 用後面的貼圖位置，才不會蓋掉森林和海正在用的
const BX = { x: 0, y: 0, w: 0, h: 0, k: 2 }, TG4 = { w: 0, h: 0 }; // k：小畫面比螢幕細幾倍；毛比一個點還細，要先畫大再縮回來才不會有網點
function rbo(fmt, w, h) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, fmt, w, h); return r; }
function tex2(fmt, w, h) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + TU.sh); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
/* 小畫面不夠大時換一張大一點的 */
function fitTarget(w, h) {
  if (w <= TG4.w && h <= TG4.h) return; const W = Math.max(TG4.w, Math.ceil(w * 1.15 / 64) * 64), H = Math.max(TG4.h, Math.ceil(h * 1.15 / 64) * 64), T = TG4; if (T.fb) { for (const r of T.rb) gl.deleteRenderbuffer(r); for (const t of [T.c, T.d, T.m]) gl.deleteTexture(t); for (const b of [T.fb, T.fc, T.fd, T.fm]) gl.deleteFramebuffer(b); }
  T.w = W; T.h = H; T.rb = [rbo(gl.RGBA8, W, H), rbo(gl.RG16F, W, H), rbo(gl.DEPTH_COMPONENT24, W, H)]; T.c = tex2(gl.RGBA8, W, H); T.d = tex2(gl.RG16F, W, H); T.m = tex2(gl.RGBA8, W, H); [T.fb, T.fc, T.fd, T.fm] = [0, 0, 0, 0].map(() => gl.createFramebuffer());
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT].forEach((a, i) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, T.rb[i])); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('這張顯示卡沒辦法畫細毛');
  for (const [b, t] of [[T.fc, T.c], [T.fd, T.d], [T.fm, T.m]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }
}
/* 縮回螢幕的大小：顏色已經乘過「蓋住多少」，那個數字放進第四格 */
const FS_FOLD = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uT,uE;uniform float uK;void main(){ivec2 q=ivec2(gl_FragCoord.xy)*int(uK);o=vec4(0.);for(int y=0;y<int(uK);y++)for(int x=0;x<int(uK);x++)o+=vec4(texelFetch(uT,q+ivec2(x,y),0).rgb,texelFetch(uE,q+ivec2(x,y),0).g);o/=uK*uK;}`;
function fold() { const B = BX; gl.bindFramebuffer(gl.FRAMEBUFFER, TG4.fm); gl.viewport(0, 0, B.w, B.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bindAt(TU.lz, TG4.c); bindAt(TU.lit, TG4.d); GL.frame = {}; use('fold', { uT: TU.lz, uE: TU.lit, uK: B.k }); gl.bindVertexArray(GL.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); }
const COMP = (def) => `out vec4 o;uniform sampler2D uT;uniform vec4 uBox;uniform float uScale,uO,uR,uLow;
${def}
#ifdef MIX
${GLSL_SEA}uniform float uCut;
#endif
vec4 at(vec2 p){ivec2 q=ivec2(floor(p));if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,uBox.zw)))return vec4(0.);return texelFetch(uT,q,0);}
void main(){vec2 a=gl_FragCoord.xy;
#ifdef MIX
if(seaP(a/uScale-uO)>uCut)discard;
#endif
o=vec4(0.);if(uLow>.5){ /* 粗格子的那一份：一格裡的點平均 */ vec2 b=(a-.5-uO)*uLow-uBox.xy;float n=0.;for(float y=.5;y<uLow;y+=1.5)for(float x=.5;x<uLow;x+=1.5){o+=at(b+vec2(x,y));n++;}o/=n;}
else{vec2 p=a-uBox.xy;if(uR<.6)o=at(p);else{for(int i=0;i<32;i++){float f=(float(i)+.5)/32.,t=float(i)*2.399963;o+=at(p+vec2(cos(t),sin(t))*sqrt(f)*uR);}o/=32.;}}
if(o.a<=.002)discard;}`;
/* 腳底和肚子下面的柔和影子，讓牠踩在地上：把畫面上的一點換算成地面上的位置，再看離腳多近。乘在地面的顏色上，邊緣跟著森林的像素格 */
const FS_FOOT = `out vec4 o;uniform vec4 uF0,uF1,uF2,uF3,uB,uCa,uCb,uGr;uniform vec2 uFx,uFz;uniform float uScale,uO,uK;
float ft(vec4 f,vec2 g){vec2 d=(g-f.xy)/vec2(1.,uFz.x);return 1.-f.w*exp(-dot(d,d)/(f.z*f.z));}
void main(){vec2 a=(floor((gl_FragCoord.xy+uFx)/uScale)+.5)-uFx/uScale-uO;float Y=a.y-uCa.y,h=uGr.x,z=(Y*(uCb.y-h*uCb.z)+uCb.x*(h*uCb.w+uCa.w))/max(uCb.x*uCb.z+Y*uCb.w,.5),w=uCb.y-z*uCb.w-h*uCb.z;vec2 g=vec2(uCa.z+(a.x-uCa.x)*w/uCb.x/uGr.y,z);
float s=ft(uF0,g)*ft(uF1,g)*ft(uF2,g)*ft(uF3,g);vec2 e=uB.zw-uB.xy;float t=clamp(dot(g-uB.xy,e)/max(dot(e,e),.01),0.,1.);vec2 d=(g-uB.xy-e*t)/vec2(1.,uFz.y);s*=1.-uGr.w*exp(-dot(d,d)/(uGr.z*uGr.z));o=vec4(mix(vec3(1.),vec3(.34,.42,.50),(1.-s)*uK),1.);}`;
/* 交給海那一側：這一格的顏色、離鏡頭多遠、在水面上還是水面下；套上水色和霧之後，再照「蓋住多少」疊到畫面上 */
const FS_FURIN = `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D uA,uB;uniform vec2 uZz;uniform float uK;void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uA,q,0);if(c.a<.03)discard;vec2 e=vec2(0.);for(int y=0;y<int(uK);y++)for(int x=0;x<int(uK);x++)e+=texelFetch(uB,q*int(uK)+ivec2(x,y),0).rg;if(e.g<=0.)discard;
o0=vec4(c.rgb/c.a,e.r<0.?.5:1.);o1=vec4(.5,0.,0.,.5);gl_FragDepth=(uZz.x+uZz.y*e.g/max(abs(e.r),1.))*.5+.5;}`;

/* 建模型、長毛、編譯著色器：分成幾步做，載入畫面才不會停住 */
let ready = false;
function* build(ctx, half) {
  gl = ctx; if (!half || gl.getParameter(gl.MAX_SAMPLES) < 4) throw new Error('這張顯示卡沒辦法畫細毛'); initBody(1024); prog('fold', VS_FULL, FS_FOLD); GL.empty = gl.createVertexArray(); fitTarget(320, 320); yield 0.1;
  const M = new Mesh(); buildBody(M); yield 0.4; buildFace(M); buildEars(M); buildBits(M); yield 0.55; uploadMesh(M); toonInit(M); uploadBall(); growFur(M, DENSE, TUFT, VARY, 1 / COARSE); // 身體的毛變粗，眼皮和鬍鬚維持原來的細度
  yield 0.9; GL.long = uploadFur(FUR.long); GL.short = uploadFur(FUR.short); FUR.long = FUR.short = null; gl.bindVertexArray(null); ready = true; yield 1;
}
/* 光：太陽和天色跟著天氣走；白毛只帶一點環境的顏色 */
const lin = (c) => c.map((v) => Math.pow(Math.max(v, 0), 2.2)), calm3 = (t, k) => { const g = Math.max(...t) * 0.62 + (t[0] + t[1] + t[2]) * 0.15; return t.map((v, i) => lerp(v, [1.02, 1, 0.97][i] * g, k)); };
function lightOf(E, sun, s0 = 0.72, a0 = 0.43) {
  const dk = 1 - sstep(0.42, 0.72, E.ambTint[0] * 0.3 + E.ambTint[1] * 0.59 + E.ambTint[2] * 0.11), S = E.sunI / s0, A = E.ambI / a0, sc = lin(calm3(E.sunTint, 0.5 - dk * 0.12)).map((v) => v * 2.05 * Math.pow(S, 1.15)), sk = lin(calm3(E.ambTint, 0.55 - dk * 0.2)).map((v) => v * 0.74 * Math.pow(A, 0.9)); return { sun: vnorm(sun), dim: 1 - dk * 0.15, sunC: sc, sky: sk, gnd: sk.map((v, i) => v * [0.44, 0.4, 0.31][i] + sc[i] * [0.05, 0.052, 0.03][i]), rimC: sk.map((v, i) => v * 0.9 + sc[i] * 0.08) };
}
const m4 = (q, k, o) => { const m = qmat(q).map((v) => v * k); return new Float32Array([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, o[0], o[1], o[2], 1]); };
/* 狗狗身上的座標 → 世界；o 是腳下的位置 */
function place(d, ox, oy) { const f = d.fix, k = SCL, q = qmul(qy((Math.PI / 2 - d.a) / D2R), qx(-(f.pitch || 0) / D2R)), c = qrot(q, [0, 0, 1.6 * k]); MD.q = q; MD.o = [d.x - ox + c[0], d.base + oy + (f.lift || 0), d.z + c[2]]; MD.M = m4(q, k, MD.o); }
const toLocal = (v) => vmul(qrot(qinv(MD.q), vsub(v, MD.o)), 1 / SCL), dirLocal = (v) => qrot(qinv(MD.q), v), mouthW = () => vadd(MD.o, qrot(MD.q, vmul(at(BN.hd, vadd(NOSE, [0, -3.5, -2.2])), SCL)));
/* 畫面上包住整隻狗的方框（螢幕上的點）；V 是世界 → 整張畫面 */
function boxOf(V, W, H, up) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, s = 0; const M = m4mul(V, MD.M); for (let i = 0; i < NB; i++) { const p = POSM[i].p, w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; if (w < 30) return false; const X = ((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w * 0.5 + 0.5) * W, Y = ((M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w * 0.5 + 0.5) * H; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); s = Math.max(s, MD.px / w); }
  const m = s * 12; x0 = Math.max(0, Math.floor(x0 - m)); y0 = Math.max(0, Math.floor(y0 - m)); x1 = Math.min(W, Math.ceil(x1 + m)); y1 = Math.min(H, Math.ceil(y1 + m)); if (x1 - x0 < 4 || y1 - y0 < 4) return false; BX.x = x0; BX.y = y0; BX.w = x1 - x0; BX.h = y1 - y0; MD.scale = s; if (TOON.on) toonBox(V, W, H); void up; return true;
}
/* 太陽看出去的深度：毛自己的影子。同一格只要做一次 */
function shade() {
  const G = GL.frame; gl.bindFramebuffer(gl.FRAMEBUFFER, GL.shF); gl.viewport(0, 0, GL.shN, GL.shN); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0 + TU.sh); gl.bindTexture(gl.TEXTURE_2D, null); G.uLight = 1; use('skinD', { uPuff: 0 }); gl.bindVertexArray(GL.mesh.v); gl.drawElements(gl.TRIANGLES, GL.mesh.n, gl.UNSIGNED_INT, 0); drawFur(GL.long, 'hairD', 0.42 * FURQ.k, 2 * COARSE, 2); drawFur(GL.short, 'hairD', 0.25 * FURQ.k, 2 * COARSE, 2); G.uLight = 0;
}
const COARSE = 2, DENSE = 0.24 / COARSE ** 1.35, TUFT = 26 / COARSE, VARY = 0.12, FURQ = { k: 1 }; // COARSE：毛的粗細，1 最細，越粗畫得越少根；FURQ.k：跟不上時少畫一點毛
function drawFur(F, prog, frac, wide, seg) { const n = Math.floor(F.n * Math.min(1, frac)); if (!n) return; use(prog, { uSeg: seg, uWide: wide }); gl.bindVertexArray(F.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, seg * 2 + 1, n); }
/* 這一幀共用的數字 */
function frameOf(L, eye, extra) {
  const lc = [0, 22, 0], sun = vnorm(dirLocal(L.sun)), up = Math.abs(sun[2]) > 0.9 ? X1 : Z1, LVP = m4mul(m4ortho(62, 0, 190), m4look(vmad(lc, sun, 95), lc, up)), eyeM = new Float32Array(32), shut = 1 - sstep(0, 0.55, MD.lid), eyeS = [lerp(1, 1.34, shut), lerp(1, 0.47, shut)];
  [1, -1].forEach((s, i) => { const c = at(BN.hd, mir(J.eye, s)), R = mmulT(POSM[BN.hd].R, mmulT([1, 0, 0, 0, 1, 0, 0, 0, 1], qmat(mq(EYEQ, s)))); eyeM.set([0, 1, 2].flatMap((k) => [...R.slice(k * 3, k * 3 + 3).map((v) => v * EYER * eyeS[k >> 1]), 0]).concat(c, 1), i * 16); });
  GL.frame = { uEyeM: eyeM, uEyeS: eyeS, uLidH: MD.lid, uLVP: LVP, uEye: eye, uSun: sun, uSunC: L.sunC, uSkyC: L.sky, uGndC: L.gnd, uRim: dirLocal(L.rim), uRimC: L.rimC, uTime: [MD.t, 0, 0, 0], uExpo: 1.08, uLight: 0, uPuff: 0, uWind: MD.wind, uWet: [MD.wet, 0, 0, 0], uMode: [0, 0, MD.lid, 0], uFurC: [0.78, 0.74, 0.68], uFloor: MD.floor, uGlint: L.glint, uW: MD.M, uSh: TU.sh, uGobo: TU.gobo, uNoi: TU.noi, uTree: TU.tree, uSeaZ: TU.seaZ, uLz: TU.lz, uLit: TU.lit, uLitS: [1, 1], uShM: LVP, uGob: [0, 0, 0, 0], uRoot: [MD.o[0], MD.o[2], 0, 0], uShW: [0, 0, 0, 0], uWl: [0, 0, 0, 0], uOcc: [0, 0, 0, 0], uDz: [0, 0, 0, 0], uFogC: [0, 0, 0, 0], uGain: [1, 1, 1, 0], uDot: [0, 1, 2].map((i) => clamp(L.sky[i] * 0.5 + L.sunC[i] * 0.42, 0.42, 1)), ...extra }; MD.eyeM = eyeM;
  gl.bindBufferBase(gl.UNIFORM_BUFFER, PLACE.ubo, GL.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, BM);
}
const bindAt = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
/* 鏡頭只對準包住牠的方框，每個螢幕點再細分成 K 份 */
function boxVP(V, W, H, K) { const G = GL.frame, B = BX, VP = m4mul(V, MD.M), kx = W / B.w, ky = H / B.h, ox = (W - 2 * B.x) / B.w - 1, oy = (H - 2 * B.y) / B.h - 1; for (let i = 0; i < 16; i += 4) { VP[i] = VP[i] * kx + VP[i + 3] * ox; VP[i + 1] = VP[i + 1] * ky + VP[i + 3] * oy; } G.uVP = VP; G.uPx = MD.px * K; G.uOcc = [G.uOcc[0] * K, G.uOcc[1] * K, G.uOcc[2] / K, G.uOcc[3]]; }
/* 一次畫好整隻：毛髮或三渲二，out 是畫好的結果 */
const out = { m: null, d: null, k: 1 };
function draw(V, W, H, flip) {
  if (TOON.on) { toonShade(); return (seaZ) => { if (seaZ) bindAt(TU.seaZ, seaZ); toonPaint(V, W, H, flip); out.m = TN.m; out.d = TN.e; out.k = 1; }; }
  shade(); return (seaZ) => { if (seaZ) bindAt(TU.seaZ, seaZ); paint(V, W, H, flip); fold(); out.m = TG4.m; out.d = TG4.d; out.k = BX.k; };
}
/* 畫進小畫面。V 是世界 → 整張畫面（W×H 個點），flip：畫面由上往下算的時候，正反面會顛倒 */
function paint(V, W, H, flip) {
  const B = BX, K = B.k, w = B.w * K, h = B.h * K; fitTarget(w, h); boxVP(V, W, H, K);
  gl.bindFramebuffer(gl.FRAMEBUFFER, TG4.fb); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); if (flip) gl.frontFace(gl.CW); bindAt(TU.sh, GL.sh);
  use('skin'); gl.bindVertexArray(GL.mesh.v); gl.drawElements(gl.TRIANGLES, GL.mesh.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(GL.ball.v); for (const s of [1, -1]) { use('eye', { uM: MD.eyeM.subarray(s > 0 ? 0 : 16, s > 0 ? 16 : 32), uLid: [MD.lid, 1, 0, s], uGaze: [MD.gaze[0] - 0.22 * s, MD.gaze[1] + 0.02, 0.46, 0] }); gl.drawElements(gl.TRIANGLES, GL.ball.n, gl.UNSIGNED_SHORT, 0); }
  /* 越小隻看到的毛越少根，每根畫粗一點補回來 */
  const n = clamp(FURQ.k * clamp(MD.scale * K / 10, 0.35, 1)), wd = COARSE * Math.sqrt(1 / (0.24 * Math.max(n, 0.2))); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); drawFur(GL.long, 'hair', n, wd, MD.scale > 4 ? 5 : 4); drawFur(GL.short, 'hair', n, wd, 2); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (flip) gl.frontFace(gl.CCW); gl.disable(gl.DEPTH_TEST);
  for (const [i, fb] of [[0, TG4.fc], [1, TG4.fd]]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, TG4.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
}
return { build, get ready() { return ready; }, toon: TOON, draw, out, pose: poseFur, place, dirLocal, toLocal, mouthW, boxOf, frameOf, shade, paint, lightOf, BX, TG4, TU, MD, Q: FURQ, SCL, at, BN, POSM, J, COMP, FURIN: FS_FURIN, fold, FOOT: FS_FOOT, spot: (n) => vadd(MD.o, qrot(MD.q, vmul(POSM[BN[n]].p, SCL))), bindAt, joint: (n, end) => vadd(MD.o, qrot(MD.q, vmul(jointW(n, end), SCL))) };
