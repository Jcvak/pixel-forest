/* ───────── 狗狗來到海邊 ─────────
   狗狗住在森林那一側，走上沙灘以後就由海這一側來畫：同一張像素圖，套上海的光線、影子、倒影，
   每個像素都有自己的深度，所以能一半在水上、一半在水下，也會被椰子樹和小屋擋住 */
const PET_MATS = { fur: 'fur', furTan: 'furTan', furWet: 'furWet', earPink: 'earPink', tongue: 'tongue', dark: 'petDark', eye: 'eye', eyeShine: 'eyeShine', love: 'cRed', mark: 'white', fire: 'cYellow', red: 'cRed' };
const GLSL_PET = `uniform vec4 uO,uQ,uA0,uK;uniform sampler2D uA,uB,uC;
/* uO 腳下的世界座標與大小；uQ 小圖相對於腳的像素範圍；uA0 在圖集裡的位置；uK 有沒有深度、是不是平光、透明度、是不是細格子 */
vec3 petUp(){return vec3(0.,uBas.y,-uBas.x);}vec3 petBack(){return vec3(0.,uBas.x,uBas.y);}`;
const VS_PET = GLSL_PET + `out vec2 vT;out vec3 vP;void main(){vT=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*uQ.zw;vec2 d=uQ.xy+vT;vP=uO.xyz+(vec3(1.,0.,0.)*d.x-petUp()*d.y)/uO.w;gl_Position=uVP*vec4(vP,1.);}`;
const VS_PETSH = GLSL_PET + `void main(){int w=int(uQ.z)/2;ivec2 t=ivec2(gl_VertexID%w,gl_VertexID/w)*2;vec4 A=texelFetch(uA,ivec2(uA0.xy)+t,0);float z=uK.x>.5?texelFetch(uC,t,0).r:0.;vec2 d=uQ.xy+vec2(t)+1.;vec3 P=uO.xyz+(vec3(1.,0.,0.)*d.x-petUp()*d.y+petBack()*z)/uO.w;gl_Position=A.a<.5?vec4(2.,2.,2.,1.):uVP*vec4(P,1.);gl_PointSize=3.;}`;
const fsPet = () => GLSL_PET + `in vec2 vT;in vec3 vP;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;${GLSL}${GLSL_LIT}
int petMat(int a){${Object.entries(PET_MATS).map(([a, b]) => `if(a==${Land.mat(a)})return ${M[b]};`).join('')}return ${M.white};}
void main(){ivec2 q=ivec2(uA0.xy)+ivec2(vT);vec4 A=texelFetch(uA,q,0);if(A.a<.5||uK.z<bayer(gl_FragCoord.xy))discard;vec2 b=texelFetch(uB,q,0).rg*2.-1.;bool mir=uPass.x>1.5;
  float z=uK.x>.5?texelFetch(uC,ivec2(vT),0).r:0.;vec3 P=mir?vP:mix(vP,uCam.xyz,z/uCam.w);if(uK.y<.5&&cutSea(P))discard;
  vec3 N=normalize(vec3(1.,0.,0.)*b.x-petUp()*b.y+petBack()*sqrt(max(0.,1.-dot(b,b))));int m=petMat(int(A.r*255.+.5));float k=A.g*1.25;gDit=.5;
  vec3 c=uK.y>.5?rampC(m,clamp(k*.62,0.,.99),.5):lit(N,P,m,k,0.,1.,gl_FragCoord.xy);
  if(uK.y<.5&&P.y>0.&&(m==${M.fur}||m==${M.furTan}||m==${M.furWet}))c=mix(c,vec3(1.03,1.,.96)*(max(c.r,max(c.g,c.b))*.5+dot(c,vec3(.17,.2,.13)))*1.1,.5); // 白毛只帶一點環境的顏色
  o0=vec4(c,uK.w>.5&&uPass.x>.5&&uPass.x<1.5?.5:1.);o1=vec4(uK.w*.5,0.,uK.y*.25,N.y*.5+.5);vec4 h=uVP*vec4(P,1.);gl_FragDepth=mir?gl_FragCoord.z:h.z/h.w*.5+.5;}`;
const Pet = {
  L: [], bb: null, tz: null, z0: null, at: [0, 0, 1, 0],
  init() { this.tz = makeTex(256, 256, { ifmt: gl.R16F, fmt: gl.RED, type: gl.FLOAT }); compileProg('pet', VS_PET, fsPet()); compileProg('petsh', VS_PETSH, 'void main(){}'); compileProg('furin', VS_FULL, FurDog.FURIN); },
  /* 給通行圖用：椰子樹的位置、畫面上的點落在某個高度的哪裡、鏡頭是不是在水下 */
  palms: () => Palms, plane: (sx, sy, y) => planeAt(sx, sy, y), under: () => CAM.dep > 0, half: (z) => { const p = proj(CAM.px, CAM.e > 0 ? 0 : 6, z).p; return p > 0 ? VIEW.W / 2 / p : 0; },
  /* 這一幀要畫的小圖：狗狗自己、球、骨頭、心情符號；每一張都對齊自己的格線 */
  prepare() {
    this.L.length = 0; this.bb = null; this.at = [0, 0, 1, 0]; Land.round.fill(); const S = Land.pet.sprites(); if (!S.length) return; Land.pet.upload(); const C = CAM;
    for (const s of S) {
      const dy = s.y - C.y, dz = s.z - C.z, w = -dy * C.s - dz * C.c; if (w < 40) continue; const p = C.f / w, X = C.xc + (s.x - C.px) * p, Y = C.yc - (dy * C.c - dz * C.s) * p, H = VIEW.H + PAD * 2, k = s.zd ? VIEW.dk : 1, e = 1 / (s.k || 1), Xs = Math.floor((X + PAD) * k + 0.5) / k - PAD, Ys = H - PAD - Math.floor((H - PAD - Y) * k + 0.5) / k, ox = (Xs - X) / p, oy = -(Ys - Y) / p, r = s.ref; if (X < -160 || X > VIEW.W + 160 || Y < -160 || Y > VIEW.H + 160) continue;
      this.L.push({ o: [s.x + ox, s.y + oy * C.c, s.z - oy * C.s, p / e], q: [-r.ax, -r.ay, r.w, r.h], a: [r.u, r.v, 0, 0], k: [s.zd ? 1 : 0, s.flat ? 1 : 0, s.al ?? 1, s.zd ? 1 : 0], zd: s.zd, sh: s.sh });
      if (s.zd) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.tz.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, r.w, r.h, gl.RED, gl.FLOAT, s.zd); } if (s.foot) this.at = s.foot; if (s.zd) this.bb = [Xs + PAD - r.ax * e - 3, H - PAD - Ys - (r.h - r.ay) * e - 3, r.w * e + 6, r.h * e + 6];
      if (s.face && !Fur.on) { const E = Weather.env; Land.round.fill(s.face, PAD + Xs - r.ax * e, PAD + Ys - r.ay * e, 0.75 / VIEW.S, (q) => { const z = w - q.z * e / p; return [z - 7, 1e9]; }, e); Land.round.up(H); Land.round.light(E, 1 - Math.exp(-Math.max(w - 180, 0) * E.hazeD * 0.00033), E.hazeCol); }
    }
  },
  bind(q) { const [a, b] = Land.pet.sheet(); bindT(8, a); bindT(9, b); bindT(10, this.tz); return { uO: q.o, uQ: q.q, uA0: q.a, uK: q.k }; },
  /* 狗狗在細格子畫面上佔的範圍；不在畫面裡就是 null */
  box() { const b = this.bb; if (!b) return null; const k = VIEW.dk, W = (VIEW.W + PAD * 2) * k, H = (VIEW.H + PAD * 2) * k, x0 = Math.max(0, Math.floor(b[0] * k)), y0 = Math.max(0, Math.floor(b[1] * k)), x1 = Math.min(W, (b[0] + b[2]) * k), y1 = Math.min(H, (b[1] + b[3]) * k); return x1 > x0 && y1 > y0 ? [x0, y0, Math.ceil(x1 - x0), Math.ceil(y1 - y0)] : null; },
  /* m：0 是大格子（狗狗以外的），1 是細格子（只有狗狗），2 全部，畫倒影用 */
  draw(m) { if (!this.L.length) return; gl.bindVertexArray(GLX.empty); for (const q of this.L) { if (m < 2 && !!q.zd !== (m === 1)) continue; useP('pet', this.bind(q)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } },
  /* 毛茸茸的樣子（src/fur/）：整隻一次畫好，記下每一點離鏡頭多遠、在水面上還是水面下，再跟小魚一樣套上水色和霧 */
  furry(F, R) {
    const P = FurDog, C = CAM, d = Dog, k = VIEW.S, W = Math.round((VIEW.W + PAD * 2) * k), H = Math.round((VIEW.H + PAD * 2) * k), E = Weather.env, V = viewProj(new Float32Array(16), false), M = P.MD, G = gl, B = P.BX, x = M.o[0], z = M.o[2]; F.pk = 0; M.px = C.f * k * P.SCL; M.eye = P.toLocal([C.px, C.y, C.z]); if (!P.boxOf(V, W, H)) return;
    const h = Waves.h(x, z), L = Fur.beach(), wet = Terra.at(d.x, d.z), dry = wet.w - wet.f < -30;
    P.frameOf(L, M.eye, { uWl: [dry ? -9999 : h, dry ? 0 : (Waves.h(x + 8, z) - Waves.h(x - 8, z)) / 16, dry ? 0 : (Waves.h(x, z + 8) - Waves.h(x, z - 8)) / 16, 3], uShW: [0, R.shOn ? 46 / 1280 : 0, 0, 0], uShM: FRAME.d.slice(FRAME.o.uShM, FRAME.o.uShM + 16), uGain: [...Fur.gain(d, L), Weather.flash * E.storm * FX.flash * 0.9] });
    P.draw(V, W, H, false)(FIX.shadow.z.t ?? FIX.shadow.z); Fur.reset();
    let A = RT.fur, Q = RT.furC; if (!A || A.w < B.w || A.h < B.h) { const w = Math.max(A ? A.w : 256, Math.ceil(B.w / 64) * 64), hh = Math.max(A ? A.h : 256, Math.ceil(B.h / 64) * 64); if (A) { freeRT(A); freeRT(Q); } A = RT.fur = makeRT(w, hh, '88', true, false); Q = RT.furC = makeRT(w, hh, 'h', false, false); }
    G.clearColor(0, 0, 0, 0); G.clearDepth(1); bindRT(A); G.enable(G.DEPTH_TEST); G.depthMask(true); G.depthFunc(G.LEQUAL); G.clear(G.COLOR_BUFFER_BIT | G.DEPTH_BUFFER_BIT); useP('furin', { uZz: [(FAR + NEAR) / (FAR - NEAR), -2 * FAR * NEAR / (FAR - NEAR)], uK: P.out.k }); bindT(8, P.out.m); bindT(9, P.out.d); fullTri(); G.disable(G.DEPTH_TEST);
    R.lens(k, { w: W, h: H }); R.pass(0, false); bindRT(Q); G.clear(G.COLOR_BUFFER_BIT); useP('fine', { uFk: k, uFo: [B.x, B.y] }); bindT(8, A.tex[0]); bindT(9, A.tex[1]); bindT(10, A.z); bindT(11, RT.sea.z); bindT(12, RT.air.z); G.enable(G.SCISSOR_TEST); G.scissor(0, 0, B.w, B.h); fullTri(); G.disable(G.SCISSOR_TEST); R.lens(1, RT.sea); R.pass(0, false);
    F.pk = k; F.pi = Q.t; F.pc = 1; F.pm = P.out.m; F.po = [B.x, B.y, B.w, B.h];
  },
  shadow() { gl.bindVertexArray(GLX.empty); for (const q of this.L) if (q.sh) { useP('petsh', this.bind(q)); gl.drawArrays(gl.POINTS, 0, (q.q[2] >> 1) * (q.q[3] >> 1)); } },
  /* 水花、沙粒、漣漪、氣泡 */
  splash: (x, z, k) => Fx.splash(x, z, k), ripple: (x, z, r, s) => Ripple.add(x, z, r, s), bubbles: (x, y, z, n) => Fx.bubbles(x, y, z, n, 5, 0.8),
  spray(x, y, z, n, w = 1) { for (let i = 0; i < n; i++) { const a = R() * TAU, s = R.range(10, 44) * w; Fx.add(x + Math.cos(a) * 4, y + R.range(-3, 5), z + Math.sin(a) * 4, Math.cos(a) * s, R.range(10, 46) * w, Math.sin(a) * s * 0.7, R.range(0.35, 0.8), M.foam, 0, R.range(0.6, 1.2), 0.7, { g: 110, k: R.range(-0.1, 0.1) }); } },
  drop: (x, y, z, vx, vy, vz) => Fx.add(x, y, z, vx, vy, vz, R.range(0.35, 0.8), M.foam, 0, R.range(0.6, 1.3), 0.7, { g: 120, k: R.range(-0.1, 0.1) }),
  sand(x, y, z, n, w = 1, dx = 0, dz = 0) { const wet = Land.cover() > 0.4; for (let i = 0; i < n; i++) Fx.add(x + R.range(-4, 4), y + 0.6, z + R.range(-3, 3), dx + R.range(-20, 20) * w, R.range(12, 44) * w, dz + R.range(-14, 14) * w, R.range(0.25, 0.55), wet ? M.white : M.sand, 0, R.range(0.5, 1), 0.5, { g: 150, k: R.range(-0.2, 0.05) }); },
  /* 海邊的朋友 */
  pals(x, z, r) { const L = []; for (const k of ['crab', 'hermit', 'sandpiper', 'heron', 'tern', 'booby']) for (const f of Life.by[k] || []) if (!f.dead && !f.hid && !(f.dn > 0.4) && f.y < 60 && hyp(f.x - x, f.z - z) < r && (k === 'crab' || k === 'hermit' || k === 'sandpiper' ? f.st !== 'fly' : f.st === 'perch' && f.y < 40 && Sea.top(f.x, f.z) > -3)) L.push(f); return L; },
  flush: () => flockUp(), hide(f, s = 4) { f.hide = s; }, takeoff(f) { if (f.st === 'perch') takeoff(f); },
  top: (x, z) => Sea.top(x, z), out: (x, z) => Shore.out(x, z), later: (s, f) => later(s, f),
};
