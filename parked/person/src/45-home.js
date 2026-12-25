/* ───────── 小屋：位置、周圍的整地、外觀的立體模型 ───────── */

/* 立體模型的組裝：每一面貼上圖集裡的一格紋理。
   一個頂點 19 個數：位置 3、紋素座標 2、紋理原點與大小 4、紋理往右與往下在世界中的方向 3＋3、(部件, 亮度, 積雪, 遮蔽) 4 */
class MeshB {
  constructor() { this.v = []; this.o = {}; }
  /* P：從外側看去順時針的頂點 [x, h, z]；T：對應的紋素座標 */
  poly(P, T, ref, o = {}) {
    const q = { ...this.o, ...o }, [a, b, c] = [P[0], P[1], P[2]], e1 = b.map((v, i) => v - a[i]), e2 = c.map((v, i) => v - a[i]), u1 = T[1][0] - T[0][0], v1 = T[1][1] - T[0][1], u2 = T[2][0] - T[0][0], v2 = T[2][1] - T[0][1], det = u1 * v2 - u2 * v1 || 1, nm = (w) => { const l = Math.hypot(...w) || 1; return w.map((k) => k / l); };
    const r = nm(e1.map((v, i) => (v * v2 - e2[i] * v1) / det)), d = nm(e2.map((v, i) => (v * u1 - e1[i] * u2) / det)), ao = q.ao, at = (i) => (Array.isArray(ao) ? ao[i] : ao ?? 1), V = P.map((p, i) => [...p, ...T[i], ref.u, ref.v, ref.w, ref.h, ...r, ...d, q.part ?? 0, q.br ?? 0, q.sn ?? 1, at(i)]);
    for (let i = 1; i < P.length - 1; i++) this.v.push(...V[0], ...V[i], ...V[i + 1]);
  }
  /* a 左上、b 右上、c 右下、d 左下（從外側看）。預設一個單位一格紋素、超出就重複；fit 則把整張紋理撐滿 */
  quad(a, b, c, d, ref, o = {}) { const L = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), e = 0.02, w = o.fit ? ref.w - e : L(a, b), h = o.fit ? ref.h - e : L(a, d), u = o.u ?? e, v = o.v ?? e; this.poly([a, b, c, d], [[u, v], [u + w, v], [u + w, v + h], [u, v + h]], ref, o); }
  /* 長方體：T 指定各面的紋理（f 前、b 後、l 左、r 右、t 上、d 下），沒寫的面就省略 */
  box(x0, x1, h0, h1, z0, z1, T, o = {}) {
    const f = (k, ...p) => { const t = T[k] ?? (k === 't' || k === 'd' ? null : T.s); if (t) this.quad(...p, t, { ...o, ...(o[k] || {}) }); };
    f('f', [x0, h1, z1], [x1, h1, z1], [x1, h0, z1], [x0, h0, z1]); f('b', [x1, h1, z0], [x0, h1, z0], [x0, h0, z0], [x1, h0, z0]); f('r', [x1, h1, z1], [x1, h1, z0], [x1, h0, z0], [x1, h0, z1]); f('l', [x0, h1, z0], [x0, h1, z1], [x0, h0, z1], [x0, h0, z0]);
    f('t', [x0, h1, z0], [x1, h1, z0], [x1, h1, z1], [x0, h1, z1]); f('d', [x0, h0, z1], [x1, h0, z1], [x1, h0, z0], [x0, h0, z0]);
  }
  /* 兩點之間的方料：up 是截面的上方向，w、h 是寬與高 */
  bar(A0, B0, w, h, up, ref, o = {}) {
    const x = B0.map((v, i) => v - A0[i]), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm = (v) => { const l = Math.hypot(...v) || 1; return v.map((k) => k / l); }, s = nm(cr(x, up)).map((v) => v * w / 2), u = nm(up).map((v) => v * h / 2), p = (q, i, j) => q.map((v, k) => v + s[k] * i + u[k] * j);
    this.quad(p(A0, 1, 1), p(B0, 1, 1), p(B0, 1, -1), p(A0, 1, -1), ref, o); this.quad(p(B0, -1, 1), p(A0, -1, 1), p(A0, -1, -1), p(B0, -1, -1), ref, o); this.quad(p(A0, -1, 1), p(B0, -1, 1), p(B0, 1, 1), p(A0, 1, 1), ref, o); this.quad(p(A0, 1, -1), p(B0, 1, -1), p(B0, -1, -1), p(A0, -1, -1), ref, o);
    const e = o.end ?? ref; this.quad(p(A0, -1, 1), p(A0, 1, 1), p(A0, 1, -1), p(A0, -1, -1), e, o); this.quad(p(B0, 1, 1), p(B0, -1, 1), p(B0, -1, -1), p(B0, 1, -1), e, o);
  }
  /* 直立的圓柱（多邊形近似） */
  drum(cx, cz, r, h0, h1, n, ref, top, o = {}) { for (let i = 0; i < n; i++) { const a = -i / n * TAU + 0.3, b = -(i + 1) / n * TAU + 0.3, p = (t, h) => [cx + Math.cos(t) * r, h, cz + Math.sin(t) * r]; this.quad(p(a, h1), p(b, h1), p(b, h0), p(a, h0), ref, { ...o, u: i * r * TAU / n + 0.02 }); } if (top) { const P = [], T = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3; P.push([cx + Math.cos(a) * r, h1, cz + Math.sin(a) * r]); T.push([r + Math.cos(a) * r * 0.98, r + Math.sin(a) * r * 0.98]); } this.poly(P, T, top, o); } }
  /* 參數曲面：f(u, v) 回傳 [x, h, z]，從外側看 u 往右、v 往下。逐點算切線，圓的東西就會有圓滑的明暗 */
  grid(f, nu, nv, ref, o = {}) {
    const q = { ...this.o, ...o }, W = (o.tw ?? ref.w) - 0.02, H = (o.th ?? ref.h) - 0.02, u0 = o.u0 ?? 0.01, v0 = o.v0 ?? 0.01, e = 0.004, V = [], nm = (a, b) => { const w = b.map((k, i) => k - a[i]), l = Math.hypot(...w); return l > 1e-7 ? w.map((k) => k / l) : null; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), s = clamp(u, e, 1 - e), t = clamp(v, 0.02, 0.98), r = nm(f(s - e, t), f(s + e, t)) || [1, 0, 0], d = nm(f(s, t - e), f(s, t + e)) || [0, -1, 0], ao = typeof q.ao === 'function' ? q.ao(u, v, p) : q.ao ?? 1; V.push([...p, u * W + u0, v * H + v0, ref.u, ref.v, ref.w, ref.h, ...r, ...d, q.part ?? 0, q.br ?? 0, q.sn ?? 1, ao]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = V[j * (nu + 1) + i], b = V[j * (nu + 1) + i + 1], c = V[(j + 1) * (nu + 1) + i + 1], d = V[(j + 1) * (nu + 1) + i]; this.v.push(...a, ...b, ...c, ...a, ...c, ...d); }
  }
  /* 平面切成小格 */
  sheet(a, b, c, d, nu, nv, ref, o = {}) { const L = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); this.grid((u, v) => a.map((k, i) => lerp(lerp(k, b[i], u), lerp(d[i], c[i], u), v)), nu, nv, ref, { tw: L(a, b), th: L(a, d), ...o }); }
  /* 旋轉體：輪廓由上往下列出 [半徑, 高度] */
  lathe(cx, cz, P, n, ref, o = {}) { const m = P.length - 1; this.grid((u, v) => { const k = Math.min(m - 1, Math.floor(v * m)), t = v * m - k, r = lerp(P[k][0], P[k + 1][0], t), a = (u * 2 - 1) * PI; return [cx + Math.sin(a) * r, lerp(P[k][1], P[k + 1][1], t), cz + Math.cos(a) * r]; }, n, m, ref, o); }
  /* 軟墊：四角圓潤的方塊，e 越小越方 */
  pad(x0, x1, h0, h1, z0, z1, ref, o = {}) { const C = (a, e) => Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, S = (a, e) => Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e, e1 = o.e ?? 0.4, e2 = o.f ?? 0.5; this.grid((u, v) => { const a = (u * 2 - 1) * PI, b = (0.5 - v) * PI, k = C(b, e2); return [(x0 + x1) / 2 + (x1 - x0) / 2 * k * S(a, e1), (h0 + h1) / 2 + (h1 - h0) / 2 * S(b, e2), (z0 + z1) / 2 + (z1 - z0) / 2 * k * C(a, e1)]; }, o.nu ?? 20, o.nv ?? 10, ref, { tw: Math.min(ref.w * 4, 2 * (x1 - x0 + z1 - z0)), th: Math.min(ref.h * 2, h1 - h0 + (z1 - z0)), ...o }); }
  build() { const data = new Float32Array(this.v), vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let o = 0; [3, 2, 4, 3, 3, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 76, o * 4); o += n; }); gl.bindVertexArray(null); this.v = null; return { vao, n: data.length / 19 }; }
}

const Home = {
  x0: -350, x1: -234, z0: -60, z1: -14, wall: 63, peak: 106, zr: -37, eave: 6.5, // 牆的外緣、牆高、屋脊
  dx: -312, deck: [-336, -288, 1.5], // 門的中線、門前平台
  mesh: null, door: 0, doorTo: 0, lampI: 0.6, gloom: 0.3, vane: 0, vaneV: 0, swing: 0, swingV: 0,
  yard: [-296, 74], // 一開始站的地方
  roofAt(x, z) { const g = (this.peak - this.wall) / (this.z1 - this.zr); if (x > this.x0 - 7 && x < this.x1 + 7 && z > this.z0 - this.eave && z < this.z1 + this.eave) return this.peak - Math.abs(z - this.zr) * g; if (Math.abs(x - this.dx) < 27 && z >= this.z1 && z < 3) return 74 - Math.abs(x - this.dx) * 0.82; return 0; },
  /* 從現在的角度看，站在 (x, z) 會不會整個藏在屋子後面 */
  hides(x, z) { return z < this.z0 + 4 && x > this.x0 - 10 && x < this.x1 + 10 && (z - this.zr) * CAM.s > -(this.peak - 22) * CAM.up; },
  /* 請屋後的動物 c 走到哪裡才看得見：算上繞過牆角的路程，優先選屋前（兩側的空隙會隨鏡頭移動被遮住） */
  open(c) {
    const { x0, x1, z0, z1 } = this, big = clamp(c.size * CELL[c.kind][0] / 5, 0.8, 4), up = clamp(c.cell.P.head[1] * c.size / 42, 0.16, 1.3); let b = null, bs = 1e9;
    for (const X of [x0 - 70, x0 - 50, x0 - 32, x0 + 24, x0 + 74, x1 - 14, x1 + 20, x1 + 38, x1 + 56]) for (const Z of [z0 - 8, -40, -14, 22, 42, 62]) {
      if (!Nav.ok(X, Z)) continue; const S = X < (x0 + x1) / 2 ? x0 - 16 : x1 + 16, inn = X > x0 - 16 && X < x1 + 16, d = Math.hypot(S - c.x, z0 - 10 - c.z) + (inn ? z1 - z0 + 34 + Math.hypot(X - S, Z - z1 - 24) : Math.hypot(X - S, Z - z0 + 10)), s = d * 0.6 + covered(X, Z, 0, up, big) * 170 + (Z < z1 ? 70 : 0); if (s < bs) { bs = s; b = [X, Z]; }
    } return b;
  },
  /* 站在平台上會高一階 */
  floor(x, z) { const [a, b, c] = this.deck; return x > a - 2 && x < b + 2 && z < c + 3 && z > this.z1 - 4 ? 4 * sstep(c + 3, c - 1, z) : 0; },
  /* 畫面上的一點打到小屋的哪裡：順著視線由近往遠走，第一個落在屋子裡的點就是看得到的那一面。
     不能照高度一層一層找：平視時眼睛和屋頂差不多高，視線幾乎是平的，差一層就會跨過整個屋頂 */
  hit(sx, sy) {
    const { x0, x1, z0, z1 } = this, a = DIST - 3 * CAM.c - 139 * CAM.s, b = DIST - (z0 - this.eave) * CAM.c, n = Math.ceil((b - a) / 1.6), xa = airAt(sx, sy, DIST / a)[0], xb = airAt(sx, sy, DIST / b)[0]; if (Math.max(xa, xb) < x0 - 8 || Math.min(xa, xb) > x1 + 8) return null;
    for (let i = 0; i <= n; i++) {
      const [x, h, z] = airAt(sx, sy, DIST / lerp(a, b, i / n)); if (h < 0) return null;
      if (h <= this.roofAt(x, z) && h > (z > z1 - 1 ? 50 : this.wall - 4) || (h > 74 && h < 139 && x > -264 && x < -244 && z > -56 && z < -38)) return { x, h, z, part: 'roof' };
      if (x > x0 - 2 && x < x1 + 2 && z > z0 && z < z1 + 1.5 && h < this.wall) return { x, h, z: z1, part: Math.abs(x - this.dx) < 15 && h < 60 ? 'door' : 'wall' };
    } return null;
  },
  get dark() { return ['night', 'aurora', 'storm', 'fog'].includes(Weather.key); },
};
const LAMPS = { sunny: 0.42, dawn: 0.9, sunset: 0.95, overcast: 0.8, windy: 0.55, rain: 0.95, storm: 1, rainbow: 0.55, fog: 0.95, snow: 0.95, night: 1, aurora: 1 };

/* 在原本的森林裡清出空地：小屋的地基、門前的小路，池塘左岸另外接一條路，動物照樣能繞過去 */
function layoutHome() {
  const H = Home, r = RNG(4242), old = Trail.pts.slice(); Trail.pts.length = 0;
  Trail.add([[-1250, 118], [-980, 150], [-700, 112], [-470, 138], [-290, 118], [-120, 128], [30, 120], [180, 110], [330, 128], [520, 92], [720, 118], [980, 142], [1250, 110]], 8.5);
  Trail.add([[-290, 118], [-298, 88], [-310, 58], [-313, 26], [-312, -4]], 6.8); Trail.add([[-352, 34], [-330, 32], [-300, 24], [-262, 14], [-232, 2]], 4.2); // 門口被踩得光禿禿的一塊
  Trail.add([[-120, 128], [-108, 88], [-102, 46], [-116, -8], [-128, -64], [-136, -112], [-120, -134], [-10, -142], [110, -160], [230, -134], [318, -72], [372, 8], [402, 70], [430, 112]], 6);
  Trail.add([[-120, -134], [-232, -122], [-300, -190], [-370, -330], [-400, -560], [-380, -700]], 6); Trail.add([[318, -72], [420, -190], [470, -340], [430, -560], [440, -700]], 6); Trail.add([[180, 110], [210, 76], [220, 40]], 5.5); Gmap.init();
  // 清掉地基與小路上的草木（花床裡靠牆的毛地黃留著）
  const soft = ['', 'flower', 'dandelion', 'mush', 'bush', 'static'], inFoot = (x, z, m = 0) => x > H.x0 - 9 - m && x < H.x1 + 9 + m && z > H.z0 - 12 - m && z < H.z1 + 17 + m, gone = new Set(), cut = (p) => { gone.add(p); return false; };
  for (const b of BANDS) if (b.i > 2) b.plants = b.plants.filter((p) => { if (!soft.includes(p.kind) || p.b === FORE) return true; if (inFoot(p.x, p.z, p.kind === 'bush' ? 8 : 0)) return cut(p); if (p.kind !== 'static' && p.kind !== 'bush' && p.x < -90 && p.z > -240 && p.z < 118 && Gmap.trail(p.x, p.z) > 0.42) return cut(p); if (p.x > -352 && p.x < -262 && p.z > 0 && p.z < 60 && p.H > 16 && Math.abs(p.x + 311) < 26) return cut(p); return true; });
  for (const k of ['flowers', 'glows']) World[k] = World[k].filter((p) => !gone.has(p)); World.hides = World.hides.filter((h) => !gone.has(h.p)); World.block = World.block.filter(([x, z, q]) => q > 25 || !inFoot(x, z, 6));
  // 池塘左岸的小路：把壓在路上的灌木往兩旁挪，人和動物才走得過去
  for (const q of World.block) { const [x, z, rad] = q; if (x < -200 || x > -60 || z < -150 || z > -20) continue; const p = BANDS.flatMap((b) => b.plants).find((k) => k.kind === 'bush' && k.x === x && k.z === z); if (!p) continue; let t = null, d = 1e9; for (const k of Trail.pts) { const e = Math.hypot(k[0] - x, k[1] - z); if (e < d) { d = e; t = k; } } const m = rad + 17 - d; if (m > 0) { p.x += (x < t[0] ? -1 : 1) * m; q[0] = p.x; const h = World.hides.find((k) => k.p === p); if (h) h.x = p.x; } }
  World.rects = [[H.x0, H.z0, H.x1, H.z1], [H.dx - 26, H.z1, H.dx + 26, 4]]; // 牆、門前平台（連同廊柱）：動物不上來，人從正面走上去
  // 舊的小路不再有人走，補上草；屋角種花，屋頂也冒出幾叢草
  const was = (x, z) => old.some((q) => Math.abs(q[0] - x) < 14 && Math.abs(q[1] - z) < 14), ok = (x, z) => !inFoot(x, z) && Gmap.trail(x, z) < 0.42 && Pond.e(x, z) < -0.05 && Math.hypot(x - World.giant.x, z - World.giant.z) > 34;
  for (let i = 0; i < 900; i++) { const x = r.range(-372, -110), z = r.range(-140, 112); if (!was(x, z) || !ok(x, z) || r() < 0.35) continue; plant(r.pick(r() < 0.55 ? A.tuftS : A.tuft), x, z, { f: r.range(1.5, 2.4), flags: F_BASE, tl: r() < 0.5 ? 0 : r.range(0.05, 0.6) }); }
  const bloom = (t, x, z, tl = 0) => { if (!ok(x, z)) return; World.flowers.push(plant(r.pick(A.flower[t]), x, z, { f: r.range(1.3, 1.9), zeta: 0.13, flip: r() < 0.5, flags: F_BASE, kind: 'flower', tl })); };
  for (let i = 0; i < 13; i++) bloom(r.pick(['tulip', 'daisy', 'poppy', 'butter']), r.range(-286, -240), r.range(6, 15)); for (let i = 0; i < 8; i++) bloom(r.pick(['daisy', 'bell', 'lavender']), r.range(-366, -342), r.range(4, 14)); for (const [x, z] of [[-331, 74], [-326, 92], [-280, 96], [-278, 84], [-334, 58]]) bloom('daisy', x + r.range(-4, 4), z + r.range(-4, 4));
  for (const [x, dz, k] of [[-345, 0, 0], [-300, 0, 1], [-281, -3, 0], [-238, 0, 1], [-229, 2, 0], [-324, 3, 1]]) { const z = H.zr + dz + 1.5, h = H.roofAt(x, z) - 1; plant(r.pick(k ? A.tuft : A.tuftS), x, z, { up: upOf(z, h), f: r.range(1.5, 2.2), kind: 'roof', b: BD.b, zb: 0.02 }); }
  for (const [x, z, q, a] of [[-292, -30, 96, 0.5], [-335, -10, 34, 0.42], [-292, -8, 34, 0.42], [-250, -10, 34, 0.42], [-352, -36, 30, 0.4], [-232, -36, 30, 0.4]]) Gmap.stamp(Gmap.g, x, z, q, (d) => a * (1 - d), true); // 牆腳的陰影
}

/* ── 外觀 ── */
function buildHomeMesh() {
  const m = new MeshB(), H = Home, { x0, x1, z0, z1, wall: W, peak, zr, eave: E } = H, T = TX, D = H.dx, d0 = D - 12, d1 = D + 12;
  // 前牆：門的兩側與上方
  const front = (a, b, h0, h1, o) => m.quad([a, h1, z1], [b, h1, z1], [b, h0, z1], [a, h0, z1], T.log, { u: a - x0 + 0.02, v: W - h1 + 0.02, ao: [0.62, 0.62, 1, 1], ...o }); front(x0, d0, 0, W); front(d1, x1, 0, W); front(d0, d1, 58, W, { ao: 0.6 });
  m.quad([x1, W, z1], [x1, W, z0], [x1, 0, z0], [x1, 0, z1], T.logSide, { ao: [0.74, 0.74, 1, 1] }); m.quad([x0, W, z0], [x0, W, z1], [x0, 0, z1], [x0, 0, z0], T.logSide, { ao: [0.74, 0.74, 1, 1] });
  for (const [x, s] of [[x1, 1], [x0, -1]]) { const f = (z, h) => [x, h, z], uv = (z, h) => [(z1 - z) * s + (s < 0 ? 46 : 0) + 0.02, peak - h + 0.02], q = s > 0 ? [[z1, W], [zr, peak - 2], [z0, W]] : [[z0, W], [zr, peak - 2], [z1, W]]; m.poly(q.map((k) => f(...k)), q.map((k) => uv(...k)), T.gable, { ao: [0.9, 0.7, 0.9] }); // 山牆與閣樓的小圓窗
    m.quad([x + s * 0.6, 82, zr + 5 * s], [x + s * 0.6, 82, zr - 5 * s], [x + s * 0.6, 72, zr - 5 * s], [x + s * 0.6, 72, zr + 5 * s], T.window, { fit: 1 }); m.quad([x + s * 0.7, 44, zr + 9 * s], [x + s * 0.7, 44, zr - 9 * s], [x + s * 0.7, 26, zr - 9 * s], [x + s * 0.7, 26, zr + 9 * s], T.window, { fit: 1 }); }
  // 屋角交錯凸出的圓木
  for (let j = 0; j < 9; j++) { const h0 = j * 7, h1 = h0 + 6.4; for (const x of [x0, x1]) { const s = x === x0 ? -1 : 1, a = Math.min(x, x + s * 5), b = Math.max(x, x + s * 5); if (j % 2) for (const z of [z1 - 6, z0]) m.box(a, b, h0, h1, z, z + 6, { f: T.log, l: T.ring, r: T.ring, t: T.beam }, { l: { fit: 1 }, r: { fit: 1 }, f: { v: 0.4 }, ao: 0.6 + 0.4 * sstep(8, 5, j) }); else if (j < 7) m.box(s < 0 ? x : x - 6, s < 0 ? x + 6 : x, h0, h1, z1, z1 + 4.6, { f: T.ring, l: T.logSide, r: T.logSide, t: T.beam }, { f: { fit: 1 }, l: { v: 0.4 }, r: { v: 0.4 }, ao: 0.6 + 0.4 * sstep(8, 5, j) }); } }
  // 屋頂：一排排往下疊的木瓦，每排下緣都翹起一點，斜著看有真正的厚度
  const g = (peak - W) / (z1 - zr), run = z1 - zr + E, rows = 9, sl = Math.hypot(1, g), X0 = x0 - 8, X1 = x1 + 8;
  for (const s of [1, -1]) for (let i = 0; i < rows; i++) { const pt = (k, up) => [peak - run * k * g + up / sl, zr + s * (run * k + up * g / sl)], [ha, za] = pt(i / rows, 0.2), [hb, zb] = pt((i + 1) / rows, 2), [hc, zc] = pt((i + 1) / rows, -0.4), L = s > 0 ? X0 : X1, Q = s > 0 ? X1 : X0, u = (i * 53) % 90 + 0.02, ao = 1 - 0.05 * (i === 0); m.quad([L, ha, za], [Q, ha, za], [Q, hb, zb], [L, hb, zb], T.shingle[i % 5], { u, ao }); m.quad([L, hb, zb], [Q, hb, zb], [Q, hc, zc], [L, hc, zc], T.dark, { ao: 0.7, sn: 9 }); for (const [x, o] of [[X0, -1], [X1, 1]]) { const p = [[x, ha, za], [x, hb, zb], [x, hc, zc]]; m.poly(o * s > 0 ? p.reverse() : p, [[0, 0], [4, 0], [4, 4]], T.dark); } }
  m.bar([X0 - 1, peak + 1.2, zr], [X1 + 1, peak + 1.2, zr], 5, 4, [0, 1, 0], T.beam, { end: T.ring, sn: 1.6 }); // 屋脊木，上半截會積雪
  for (const s of [1, -1]) { const L = s > 0 ? X0 - 1 : X1 + 1, Q = s > 0 ? X1 + 1 : X0 - 1, z = zr + 2.56 * s; m.quad([L, peak + 3.2, z], [Q, peak + 3.2, z], [Q, peak + 0.6, z], [L, peak + 0.6, z], T.beam, { sn: 9 }); }
  for (const x of [X0 + 0.8, X1 - 0.8]) for (const s of [1, -1]) m.bar([x, peak - 1.6, zr], [x, peak - run * g - 3, zr + s * run], 2, 5, [0, 1 / sl, s * g / sl], T.trim); // 封簷板
  // 煙囪
  m.box(-262, -246, 74, 130, -54, -40, { s: T.stone }, { ao: [1, 1, 0.8, 0.8] }); m.box(-264.5, -243.5, 130, 134, -56.5, -37.5, { s: T.sill, t: T.sill }); m.box(-259, -249, 134, 139, -51, -43, { s: T.clay, t: T.dark });
  // 風向雞
  m.bar([-341, peak + 2, zr], [-341, peak + 16, zr], 1, 1, [0, 0, 1], T.iron); m.quad([-351, peak + 28, zr], [-331, peak + 28, zr], [-331, peak + 14, zr], [-351, peak + 14, zr], T.vane, { fit: 1, part: 2 });
  // 門前平台、廊柱與小門廊
  const [a, b, c] = H.deck; m.box(a, b, 0, 4, z1, c, { f: T.beam, l: T.beam, r: T.beam, t: T.deck }, { f: { v: 0.3 } }); m.box(D - 14, D + 14, 0, 2, c, c + 4, { f: T.sill, t: T.sill, l: T.sill, r: T.sill }); // 台階
  for (const x of [D - 22, D + 22]) { m.box(x - 2, x + 2, 4, 53, -2.4, 1.4, { s: T.beam }, { br: 0.1 }); m.bar([x + (x < D ? 1.5 : -1.5), 40, -0.5], [x + (x < D ? 10 : -10), 51, -0.5], 2, 2.4, [0, 1, 0.01], T.beam); } m.box(D - 26, D + 26, 51, 54.5, -2.6, 1.6, { s: T.beam, d: T.beam });
  const pk = 75, pe = 53, pw = 28, zf = 3.4, zb = -21; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const L = Math.hypot(pw, pk - pe), nx = s * (pk - pe) / L, nh = pw / L, pt = (k, u) => [D + s * pw * k + nx * u, pk - (pk - pe) * k + nh * u], [xa, ha] = pt(i / 4, 0.2), [xb, hb] = pt((i + 1) / 4, 1.8), [xc, hc] = pt((i + 1) / 4, -0.3), N = s < 0 ? zb : zf, F = s < 0 ? zf : zb; m.quad([xa, ha, N], [xa, ha, F], [xb, hb, F], [xb, hb, N], T.shingleS[i % 2], { u: i * 13 + 0.02 }); m.quad([xb, hb, N], [xb, hb, F], [xc, hc, F], [xc, hc, N], T.dark, { ao: 0.7, sn: 9 }); m.poly(s > 0 ? [[xa, ha, zf], [xb, hb, zf], [xc, hc, zf]] : [[xb, hb, zf], [xa, ha, zf], [xc, hc, zf]], [[0, 0], [4, 0], [4, 4]], T.dark); }
  m.poly([[D - pw + 4, pe + 1, 0.6], [D, pk - 1.5, 0.6], [D + pw - 4, pe + 1, 0.6]], [[0, 24], [24, 0.02], [48, 24]], T.gable, { ao: [0.9, 0.7, 0.9] }); for (const s of [-1, 1]) m.bar([D, pk - 0.6, zf - 1], [D + s * pw, pe - 1.4, zf - 1], 2, 3.6, [s * (pk - pe) / 40, 1, 0], T.trim); m.quad([D - 4.5, pk - 7, 0.9], [D + 4.5, pk - 7, 0.9], [D + 4.5, pk - 15, 0.9], [D - 4.5, pk - 15, 0.9], T.heart, { fit: 1 });
  // 門框、門（部件 1，會打開）、門裡透出來的光
  m.box(d0 - 3, d0, 4, 60, z1 - 3, z1 + 1.2, { f: T.trim, l: T.trim, r: T.beam }); m.box(d1, d1 + 3, 4, 60, z1 - 3, z1 + 1.2, { f: T.trim, l: T.beam, r: T.trim }); m.box(d0 - 4, d1 + 4, 58, 61.5, z1 - 3, z1 + 1.8, { s: T.trim, t: T.trim }); m.quad([d0, 58, z1 - 9], [d1, 58, z1 - 9], [d1, 4, z1 - 9], [d0, 4, z1 - 9], T.glowIn, { fit: 1 });
  m.quad([d0, 58, z1 - 2], [d1, 58, z1 - 2], [d1, 4, z1 - 2], [d0, 4, z1 - 2], T.door, { fit: 1, part: 1, ao: [0.82, 0.82, 1, 1] }); m.quad([d1, 58, z1 - 2], [d1, 58, z1 - 4], [d1, 4, z1 - 4], [d1, 4, z1 - 2], T.beam, { part: 1 });
  // 窗、百葉、花箱、窗下的柴堆
  const wx = -262, w0 = wx - 16, w1 = wx + 16; m.box(w0 - 1.5, w1 + 1.5, 19, 21, z1, z1 + 3, { s: T.trim, t: T.trim }); m.box(w0 - 1.5, w1 + 1.5, 48, 50, z1, z1 + 2, { s: T.trim, t: T.trim }); m.quad([w0, 48, z1 + 0.8], [w1, 48, z1 + 0.8], [w1, 20, z1 + 0.8], [w0, 20, z1 + 0.8], T.window, { fit: 1 }); for (const x of [w0 - 9.5, w1 + 1.5]) { m.box(x, x + 8, 21, 48, z1, z1 + 1.6, { f: T.shutter, l: T.beam, r: T.beam, t: T.beam }, { f: { fit: 1 } }); }
  m.box(w0 - 2, w1 + 2, 12, 18.5, z1, z1 + 7, { s: T.beam, t: T.dirt }, { br: 0.2 }); m.quad([w0 - 1, 27, z1 + 3], [w1 + 1, 27, z1 + 3], [w1 + 1, 16, z1 + 3], [w0 - 1, 16, z1 + 3], T.blooms[0], { fit: 1, part: 5 }); m.quad([w0 - 1, 24, z1 + 6], [w1 + 1, 24, z1 + 6], [w1 + 1, 15, z1 + 6], [w0 - 1, 15, z1 + 6], T.blooms[1], { fit: 1, part: 5 });
  m.box(w0 - 2, w1 + 2, 0, 11.5, z1, z1 + 8, { f: T.pile, l: T.logSide, r: T.logSide, t: T.beam });
  // 雨水桶、門邊的燈
  m.drum(-342, -5, 6, 0, 17, 10, T.barrel, T.water); m.bar([D + 22, 45, 1], [D + 22, 45, 7], 1.2, 1.2, [0, 1, 0], T.iron); const lx = D + 22, lz = 6; m.box(lx - 2, lx + 2, 35, 40.5, lz - 2, lz + 2, { s: T.lampM }, { part: 4 }); m.box(lx - 2.6, lx + 2.6, 40.5, 42, lz - 2.6, lz + 2.6, { s: T.iron, t: T.iron }, { part: 4 }); m.box(lx - 2.6, lx + 2.6, 34, 35, lz - 2.6, lz + 2.6, { s: T.iron, t: T.iron }, { part: 4 }); m.bar([lx, 42, lz], [lx, 45, lz], 0.8, 0.8, [0, 0, 1], T.iron, { part: 4 });
  H.mesh = m.build();
}
/* 會動的部件：[x, z, cos, sin] 繞直軸轉；第 4 號是吊燈，[x, 吊點高, 擺角, 旗標] */
const homeParts = () => { const H = Home, D = H.dx, da = -H.door * 1.75, va = H.vane; return new Float32Array([0, 0, 1, 0, D - 12, H.z1 - 2, Math.cos(da), Math.sin(da), -341, H.zr, Math.cos(va), Math.sin(va), 0, 0, 1, 0, D + 22, 45, H.swing, 9, 0, 16, Wind.local(-262, -10) * 0.09, 9]); };

function updateHome(dt) {
  const H = Home, w = Wind.local(-300, H.zr), T = LAMPS[Weather.key] ?? 0.7; H.lampI = approach(H.lampI, T, 0.7, dt); H.door = approach(H.door, H.doorTo, 5.5, dt); H.gloom = approach(H.gloom, GLOOM[Weather.key] ?? 0.3, 0.6, dt); tickSmoke(dt);
  H.vaneV += ((w >= 0 ? 0.25 : PI - 0.25) - H.vane + n1(World.time * 0.6, 12) * (0.25 + Math.abs(w) * 0.7)) * Math.min(6, 1 + Math.abs(w) * 9) * dt - H.vaneV * 1.6 * dt; H.vane += H.vaneV * dt; H.swingV += (w * 0.16 - H.swing) * 22 * dt - H.swingV * 1.1 * dt; H.swing = clamp(H.swing + H.swingV * dt, -0.5, 0.5);
}
