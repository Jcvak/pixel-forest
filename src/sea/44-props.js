/* ───────── 沙灘和海床上的擺設 ─────────
   海草、貝殼、海星、小石頭、漂流木、沙丘上的草。同一種東西共用一個網格，一次畫幾十個。
   會隨海流、湧浪擺動，大魚游過也會把它們推開（頂點的第三個骨頭欄位放的是柔軟度） */
const Props = { list: [], push: new Float32Array(32), np: 0, grass: [] };
const VS_PROP = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;layout(location=3) in vec3 aB;layout(location=4) in vec4 iO;layout(location=5) in vec4 iF;uniform vec4 uPush[8];uniform float uSoft;
out vec3 vP,vN;out vec2 vT;flat out vec4 vF;flat out vec2 vO;
void main(){float c=cos(iF.x),s=sin(iF.x);vec3 p=aP*iO.w;p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);vec3 n=vec3(c*aN.x-s*aN.z,aN.y,s*aN.x+c*aN.z);vec3 U=normalize(vec3(iF.y,1.,iF.z)),X=normalize(vec3(1.,0.,0.)-U*U.x),Z=cross(X,U);vec3 P=iO.xyz+X*p.x+U*p.y+Z*p.z;n=X*n.x+U*n.y+Z*n.z;
  float w=aB.z*uSoft*iO.w;if(w>.01){float t=uT.x,f=iF.w*6.283;vec3 d=vec3(0.);
    if(iO.y>-1.){float g=uWet.z;d.x=g*(.55+.45*sin(t*3.1+f+P.x*.05))*2.4+sin(t*2.1+f)*.3;d.z=sin(t*2.6+f)*.4*abs(g);}
    else{float dp=exp(iO.y/115.),su=0.;for(int i=0;i<2;i++)su+=sin(dot(P.xz,uSw[i].xy)-uSw[i].z)*uSw[i].w;d.x=sin(t*.62+f+p.y*.045+P.x*.012)*.62+su*dp*.75;d.z=cos(t*.47+f*1.7+p.y*.04)*.42+su*dp*.25;}
    for(int i=0;i<8;i++){if(uPush[i].w<1.)continue;vec3 q=P-uPush[i].xyz;q.y*=.6;float r=length(q);float a=max(1.-r/uPush[i].w,0.);d+=normalize(q+vec3(.01,0.,.02))*vec3(1.,.15,1.)*a*a*3.4;}
    d.y-=dot(d.xz,d.xz)*.05;P+=d*w;}
  vP=P;vN=normalize(n);vT=aT;vF=vec4(0.,(fract(iF.w*7.7)-.5)*.16,1.,0.);gl_Position=uVP*vec4(P,1.);vec4 o=uVP*vec4(iO.xyz,1.);vO=floor((o.xy/o.w*.5+.5)*uRes.xy);if(uPass.x<2.5&&o.w>1.){vec2 q=(o.xy/o.w*.5+.5)*uRes.xy;gl_Position.xy+=(floor(q)+.5-q)*uRes.zw*2.*gl_Position.w;}}`;
/* 可擺動的零件：k 由根部 0 到頂端 1 */
const soft = (f) => (x, y, z, a, b) => [0, 0, f(x, y, z, a, b)], rigid = () => [0, 0, 0];

/* ── 造型 ── */
const PropMesh = {
  grass(c, h, n, w) { const m = new Model('grass'), sk = Skin.make(12, 1, (u) => [c, -0.36 + u * 0.55]); for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n) * 3.4, x = Math.cos(a) * q, z = Math.sin(a) * q, H = h * (0.62 + 0.5 * h2(i, 3, 9)), l = (h2(i, 4, 9) - 0.5) * h * 0.5, b = a * 1.7, cx = Math.cos(b) * w, cz = Math.sin(b) * w; m.fin([[x - cx, -1.4, z - cz], [x + l * 0.4 - cx * 0.8, H * 0.55, z + l * 0.2 - cz * 0.8], [x + l, H, z + l * 0.4]], [[x + cx, -1.4, z + cz], [x + l * 0.4 + cx * 0.8, H * 0.55, z + l * 0.2 + cz * 0.8], [x + l + 0.1, H, z + l * 0.4]], { skin: sk, n: 4, m: 1, th: 0.35, bones: soft((X, y) => clamp(y / h) ** 1.6 * 2.4) }); } return m; },
  /* 沙丘上的草：一根根往四面垂開的長葉 */
  dune(c, h, n) { const m = new Model('dune'), sk = [0, 1].map((s) => Skin.make(12, 1, (u) => [c, -0.10 + s * 0.14 + u * 0.34])); for (let i = 0; i < n; i++) { const a = i * 2.39996, q = 0.6 + 1.6 * h2(i, 5, 2), H = h * (0.6 + 0.5 * h2(i, 3, 2)), o = h * (0.16 + 0.62 * ((i + 0.5) / n)), ca = Math.cos(a), sa = Math.sin(a), at = (t, w) => [ca * (q + o * t * t) - sa * w, -1.2 + (H + 1.2) * (1.5 * t - 0.5 * t * t * (1 + o / h)), sa * (q + o * t * t) + ca * w], L = [0, 0.35, 0.7, 1]; m.fin(L.map((t) => at(t, -0.55 * (1 - t * 0.85))), L.map((t) => at(t, 0.55 * (1 - t * 0.85))), { skin: sk[i % 2], n: 6, m: 1, th: 0.35, bones: soft((X, y) => clamp(y / h) ** 1.4 * 2.2) }); } return m; },
  star(c) { const m = new Model('star'), sk = Skin.make(10, 5, (u, v, i, j) => [c, j === 0 && i % 2 ? 0.5 : -v * 0.2]); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, x = Math.cos(a), z = Math.sin(a); m.tube([[0, 0.8, 0, 2], [x * 3, 0.7, z * 3, 1.5], [x * 7, 0.3, z * 7, 0.5]], { skin: sk, bones: rigid, seg: 6, n: 4 }); } return m; },
  shellBits(c) { const m = new Model('shellBits'); m.ball(0, 0.4, 0, 1.6, 1, 1.3, { skin: Skin.make(5, 3, (u, v, i) => [c, i % 2 ? 0.1 : -0.2]), bones: rigid, seg: 7, n: 4 }); return m; },
  drift() { const m = new Model('drift'); m.tube([[-13, 0.6, 0, 1.6], [-4, 1, 1, 1.9], [6, 1.6, 0, 1.4], [14, 4, -2, 0.6]], { skin: Skin.make(30, 5, (u, v, i, j) => [M.bone, (j + (i >> 3)) % 3 === 0 ? -0.3 : 0.05]), bones: rigid, seg: 7, n: 10 }); m.tube([[2, 1.4, 0.6, 0.9], [6, 5, 3, 0.6], [9, 7, 5, 0.25]], { skin: Skin.flat(M.bone, -0.05), bones: rigid, seg: 5, n: 4 }); return m; },
  vine() { const m = new Model('vine'), lf = Skin.make(4, 4, (u, v, i, j) => [M.grassA, 0.05 - (i === 2 ? 0.2 : 0)]); for (let i = 0; i < 26; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 26) * 9, x = Math.cos(a) * q * 1.5, z = Math.sin(a) * q * 0.8, y = 0.8 + h2(i, 1) * 1.8, b = a * 3; m.fin([[x, y, z], [x + Math.cos(b) * 2.8, y + 1, z + Math.sin(b) * 2.8]], [[x - Math.sin(b) * 2, y + 0.5, z + Math.cos(b) * 2], [x + Math.cos(b) * 2.4 - Math.sin(b) * 1.6, y + 0.9, z + Math.sin(b) * 2.4 + Math.cos(b) * 1.6]], { skin: lf, n: 2, m: 1, th: 0.4, bones: soft((X, Y) => Y * 0.06) }); if (i % 6 === 2) { m.ball(x, y + 2.2, z, 1.3, 0.8, 1.3, { skin: Skin.flat(M.cPink, 0.12), bones: soft(() => 0.2), seg: 6, n: 3 }); m.dot(x, y + 3, z, 'root', M.cCream, { n: [0, 1, 0], size: 0.9, s: 0.3 }); } } return m; },
  pebble(seed) { const m = new Model('pebble'), r = RNG(seed), sk = Skin.make(14, 8, (u, v, i, j) => [M.rock, -0.06 + (vnoise(i / 4, j / 3, seed) - 0.5) * 0.4 + (v < 0.3 ? 0.10 : 0)]); m.lathe([[0.4, 1], [0.62, 0.86], [0.96, 0.4], [1, 0], [0.8, -0.5]].map(([a, b]) => [a * r.range(0.9, 1.1), b * 0.72]), { skin: sk, bones: rigid, seg: 9, n: 6, wob: 0.16, lobes: 3 }); return m; },
};
/* 擺放：東西都放在沙面上，順著坡傾斜。數量刻意少，沙地才乾淨 */
function* buildProps() {
  const P = PropMesh, S = Sea, C = M, r = RNG(20261), set = (mesh, L, soft = 0) => Props.list.push(new PropSet(mesh, L, soft));
  const on = (x, z, s, sink = 0, tilt = 0.8, yaw = r() * TAU) => [x, S.top(x, z) - s * sink, z, s, yaw, (S.top(x - 6, z) - S.top(x + 6, z)) / 12 * tilt, (S.top(x, z - 6) - S.top(x, z + 6)) / 12 * tilt, r()];
  /* 在一塊範圍裡撒 n 個，彼此至少隔 gap */
  const strew = (n, x0, x1, z0, z1, gap, s0, s1, test, o = {}) => { const L = []; for (let g = 0; L.length < n && g < 4000; g++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (test && !test(x, z) || L.some((q) => Math.hypot(q[0] - x, q[2] - z) < gap) || S.rock(x, S.ground(x, z), z) < 5) continue; L.push(on(x, z, r.range(s0, s1), o.sink, o.tilt)); } return L; };
  // 淺水的海草：幾小片，隨湧浪一起擺
  const tufts = []; for (const [cx, cz, rx, rz, n] of S.MEADOW) tufts.push(...strew(n, cx - rx, cx + rx, cz - rz, cz + rz, 4.4, 0.7, 1.2, (x, z) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz) + (vnoise(x / 15, z / 13, 63) - 0.5) * 0.7; return d < 0.86; }, { sink: 0.4, tilt: 0.3 })); if (tufts.length) set(P.grass(C.seagrass, 13, 9, 1), tufts, 1); Props.grass = tufts.map((q) => ({ x: q[0], y: q[1], z: q[2] })); yield 0.4;
  // 沙地上的小東西
  const stars = strew(7, 110, 720, -60, 110, 60, 0.7, 1.1); set(P.star(C.cBlue), strew(5, 300, 1290, -60, 110, 90, 0.7, 1.1, (x, z) => stars.every((q) => Math.hypot(q[0] - x, q[2] - z) > 90))); set(P.star(C.cOrange), stars); set(P.shellBits(C.cPink), strew(10, 90, 640, -70, 120, 40, 0.8, 1.4)); set(P.shellBits(C.cCream), strew(12, 90, 1370, -70, 120, 40, 0.8, 1.5));
  // 大石頭腳邊滾落的小石塊
  for (const seed of [3, 8]) { const L = []; for (const b of S.BOULD) for (let i = 0; i < 3; i++) { const a = r() * TAU, d = b[2] * r.range(1.15, 2.1), x = b[0] + Math.cos(a) * d, z = b[1] + Math.sin(a) * d; if (S.rock(x, S.ground(x, z), z) > 3) L.push(on(x, z, b[2] * r.range(0.08, 0.2) + 0.8, 0.1)); } set(P.pebble(seed), L); } yield 0.7;
  // 沙灘上
  const put = (mesh, list, s = 1) => { const L = []; for (const [x, z, k, a = 0, dy = 0] of list) L.push([x, S.top(x, z) + dy, z, k, a, 0, 0, r()]); set(mesh, L, s); };
  const land = (n, u0, u1, z0, z1, gap, s0, s1, thick, o) => strew(n, -640, 90, z0, z1, gap, s0, s1, (x, z) => { const u = S.reach(x, z); return u > u0 && u < u1 && vnoise(x / 52, z / 40, 71) > thick - sstep(-60, -260, u) * 0.22; }, o); // 沙灘上依離岸多遠撒
  { const L = land(110, -520, -66, -400, 190, 15, 0.7, 1.4, 0.60, { sink: 0.04, tilt: 0.3 }); set(P.dune(C.palm, 14, 13), L.filter((q, i) => i % 2), 1); set(P.dune(C.palm, 12, 10), L.filter((q, i) => !(i % 2)), 1); } set(P.vine(), land(26, -420, -52, -320, 170, 34, 0.8, 1.3, 0.52, { tilt: 0.9 }), 1); yield 0.85;
  const at = (u, z, ...a) => [S.coast(z) + u, z, ...a]; // u 是離岸多遠
  put(P.drift(), [at(-38, -6, 0.95, 0.5, 0.4), at(-64, -196, 1.1, 2.1, 0.4)]); put(P.shellBits(C.cPink), [at(-14, 36, 1, 0.4), at(-26, -34, 0.8, 1), at(-18, -120, 0.9, 2), at(-40, 70, 0.8, 0.7)]); put(P.shellBits(C.cCream), [at(-20, 6, 0.9, 1.4), at(-12, -78, 1, 0.2), at(-34, 104, 0.7, 2.6), at(-30, -160, 0.9, 1.1)]); put(P.star(C.cOrange), [at(-10, 58, 0.55, 0.6, 0.2), at(-22, -98, 0.6, 1.9, 0.2)]); yield 1;
}
class PropSet {
  constructor(m, L, soft) { m.done(); this.m = m; this.soft = soft; this.L = L.sort((a, b) => b[1] - a[1]); this.n = L.length; this.r = m.r; let s = 0; for (const q of L) s = Math.max(s, q[3]); this.R = m.r * s; const d = new Float32Array(L.flat()); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); attr(m.vb, 11, [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 3, 8]]); this.ib = vbo(d); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); if (m.db) { this.dv = gl.createVertexArray(); gl.bindVertexArray(this.dv); attr(m.db, 12, [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 2, 10]]); } gl.bindVertexArray(null); }
  bindI(a) { gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); for (const [l, o] of [[4, 0], [5, 4]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, a * 32 + o * 4); gl.vertexAttribDivisor(l, 1); } }
  /* 只畫高度落在 y1..y0 之間的那一段 */
  range(y0, y1) { const L = this.L; let a = 0, b = this.n; while (a < b && L[a][1] - this.R > y0) a++; while (b > a && L[b - 1][1] + this.R < y1) b--; return [a, b - a]; }
}
/* 大魚經過的位置：把周圍的植物推開 */
const pushAway = (x, y, z, r) => { if (Props.np < 8) Props.push.set([x, y, z, r], Props.np++ * 4); };
function drawProps(y0, y1) {
  bindT(5, GLX.skin); const P = useP('prop'); gl.uniform4fv(P.U.uPush.l, Props.push); for (const s of Props.list) { const [a, n] = s.range(y0, y1); if (n < 1) continue; gl.bindVertexArray(s.vao); s.bindI(a); gl.uniform1f(P.U.uSoft.l, s.soft); gl.drawElementsInstanced(gl.TRIANGLES, s.m.ni, gl.UNSIGNED_INT, 0, n); }
  if (FRAME.d[FRAME.o.uPass] > 2.5) return; const Q = useP('propdot'); if (Q.U.uPush) gl.uniform4fv(Q.U.uPush.l, Props.push); for (const s of Props.list) if (s.dv) { const [a, n] = s.range(y0, y1); if (n < 1) continue; gl.bindVertexArray(s.dv); s.bindI(a); gl.uniform1f(Q.U.uSoft.l, s.soft); gl.drawArraysInstanced(gl.POINTS, 0, s.m.dots.length, n); }
}
/* 擺設上的小光點 */
const VS_PROPDOT = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aM;layout(location=3) in vec2 aE;layout(location=4) in vec4 iO;layout(location=5) in vec4 iF;uniform vec4 uPush[8];uniform float uSoft;
out vec3 vP,vN;out vec2 vT;flat out vec4 vF;flat out vec2 vO;flat out vec4 vD;
void main(){float c=cos(iF.x),s=sin(iF.x);vec3 p=aP*iO.w;p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);vec3 U=normalize(vec3(iF.y,1.,iF.z)),X=normalize(vec3(1.,0.,0.)-U*U.x),Z=cross(X,U);vec3 P=iO.xyz+X*p.x+U*p.y+Z*p.z;float w=pow(clamp(aP.y/30.,0.,1.),1.5)*2.6*uSoft*iO.w,t=uT.x,f=iF.w*6.283;if(iO.y<-1.){P.x+=sin(t*.62+f+p.y*.045+P.x*.012)*.62*w;P.z+=cos(t*.47+f*1.7+p.y*.04)*.42*w;}
  vP=P;vN=vec3(0.,1.,0.);vF=vec4(0.,0.,1.,0.);vO=vec2(0.);vT=vec2(0.);float em=aE.y;if(em>1.5)em=.1+.9*step(.2,sin(uT.x*1.7-fract(em)*9.+iF.w*40.));vD=vec4(aM.y,aM.z,em,0.);gl_Position=uVP*vec4(P,1.);gl_Position.z-=.0004*gl_Position.w;gl_PointSize=max(1.,floor(aM.w*iO.w*uCam.w/max(gl_Position.w,1.)+.5));}`;
