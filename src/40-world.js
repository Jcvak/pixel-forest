/* ───────── 森林本身：池塘、素材、佈局、風 ───────── */

/* ── 池塘：不規則的卵形，水面比地面低一些 ── */
const Pond = {
  cx: 62, cz: 0, rx: 138, rz: 82, H: -3, q: 1.5, W: 0, D: 0,
  e(x, z) { const dx = (x - this.cx) / this.rx, dz = (z - this.cz) / this.rz, a = Math.atan2(dz, dx), th = 1 + 0.075 * Math.sin(2 * a + 0.6) + 0.06 * Math.sin(3 * a + 2.2) + 0.035 * Math.sin(5 * a + 1) + (vnoise(x * 0.05, z * 0.05, 21) - 0.5) * 0.1; return 1 - Math.hypot(dx, dz) / th; },
  out(x, z) { const d = 3, gx = this.e(x - d, z) - this.e(x + d, z), gz = this.e(x, z - d) - this.e(x, z + d), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; }, // 往岸外的方向
  /* 從池心往某個角度走到岸邊，off > 0 在岸上 */
  shore(a, off = 0) { const c = Math.cos(a), s = Math.sin(a); let k = 40; while (k < 260 && this.e(this.cx + c * k, this.cz + s * k) > 0) k += 1.5; return [this.cx + c * (k + off), this.cz + s * (k + off)]; },
  init() {
    const q = this.q; this.x0 = this.cx - this.rx * 1.22; this.z0 = this.cz - this.rz * 1.26; this.W = Math.ceil(this.rx * 2.44 / q); this.D = Math.ceil(this.rz * 2.52 / q);
    const n = this.W * this.D, ef = new Float32Array(n); this.a = new Float32Array(n); this.b = new Float32Array(n); this.mask = new Uint8Array(n); this.px = new Uint8Array(n);
    for (let j = 0; j < this.D; j++) for (let i = 0; i < this.W; i++) { const e = this.e(this.x0 + (i + 0.5) * q, this.z0 + (j + 0.5) * q); ef[j * this.W + i] = e; this.mask[j * this.W + i] = i > 0 && j > 0 && i < this.W - 1 && j < this.D - 1 && e > 0 ? 1 : 0; }
    this.tex = makeTex(this.W, this.D, { linear: true, ifmt: gl.R8, fmt: gl.RED, data: this.px }); this.eT = makeTex(this.W, this.D, { linear: true, ifmt: gl.R16F, fmt: gl.RED, type: gl.FLOAT, data: ef });
    this.rect = [this.x0, this.z0, this.W * q, this.D * q];
  },
  drop(x, z, amp, r = 3) { const q = this.q, X = (x - this.x0) / q, Y = (z - this.z0) / q, rr = Math.max(1.2, r / q), n = Math.ceil(rr), cx = Math.round(X), cy = Math.round(Y); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = cx + i, v = cy + j; if (u < 1 || v < 1 || u >= this.W - 1 || v >= this.D - 1) continue; const d = Math.hypot(u - X, v - Y) / rr; if (d < 1) this.a[v * this.W + u] += amp * (1 - d); } },
  acc: 0,
  update(dt, ice) {
    this.acc = Math.min(this.acc + dt, 0.05); const W = this.W, D = this.D, m = this.mask;
    while (this.acc > 1 / 60) {
      this.acc -= 1 / 60; const a = this.a, b = this.b, damp = 0.982 - ice * 0.1;
      for (let y = 1; y < D - 1; y++) for (let x = 1, k = y * W + 1; x < W - 1; x++, k++) { if (!m[k]) continue; const c = a[k], l = m[k - 1] ? a[k - 1] : c, r = m[k + 1] ? a[k + 1] : c, u = m[k - W] ? a[k - W] : c, d = m[k + W] ? a[k + W] : c; b[k] = (c * 2 - b[k] + (l + r + u + d - 4 * c) * 0.2) * damp; }
      this.a = b; this.b = a;
    }
  },
  h(x, z) { const X = ((x - this.x0) / this.q) | 0, Y = ((z - this.z0) / this.q) | 0; return X < 0 || Y < 0 || X >= this.W || Y >= this.D ? 0 : this.a[Y * this.W + X]; },
  upload() { const a = this.a, p = this.px; for (let i = 0; i < a.length; i++) p[i] = clamp(a[i] * 0.5 + 0.5) * 255; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.bindTexture(gl.TEXTURE_2D, this.tex.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.W, this.D, gl.RED, gl.UNSIGNED_BYTE, p); },
};

/* ── 動物踏出來的小徑 ── */
const Trail = {
  pts: [],
  add(P, w) { for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 6); for (let k = 0; k < n; k++) { const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); this.pts.push([f(0), f(1), w * (0.8 + 0.4 * vnoise(this.pts.length * 0.13, 2, 3))]); } } },
  d(x, z) { let b = 9; for (const q of this.pts) { const dx = q[0] - x, dz = q[1] - z; if (dx * dx + dz * dz < 2500) b = Math.min(b, Math.hypot(dx, dz) / q[2]); } return b; }, // 小於 1 就在小徑上
};

function genMountain(r, W, H, o) {
  const S = new Spr(W, H), seed = r.int(1, 999);
  for (let x = 0; x < W; x++) {
    const n = fbm(x * 0.0085, 1, 4, seed), rg = 1 - Math.abs(vnoise(x * 0.013, 5, seed) * 2 - 1); const top = H * (1 - clamp(0.15 + o.h * (n * 0.65 + rg * 0.5))) + (hash2(x >> 1, 0, seed) - 0.5) * 1.6;
    for (let y = Math.max(0, Math.floor(top)); y < H; y++) {
      const d = y - top, f = vnoise(x * 0.055 + d * 0.028, d * 0.03, seed + 2) - 0.5, f2 = vnoise(x * 0.16 - d * 0.05, d * 0.09, seed + 3) - 0.5, nx = clamp(f * 2.2 + f2 * 1.1, -0.85, 0.85);
      const cap = o.snow && d < (H * 0.3 - top * 0.35) * (0.6 + f2 * 1.8), tree = d > H * 0.34 + f * 16;
      S.put(x, y, cap ? M.snow : tree ? M.farTree : M.mount, nx, tree ? -0.3 + (hash2(x, y >> 1, 4) - 0.5) : -0.28, tree ? 0.62 + hash2(x >> 1, y >> 1, 5) * 0.3 : 0.9 + f2 * 0.3, 0, 0.5);
      S.sn[y * W + x] = clamp(1.1 - d / (H * 0.8) + f2);
    }
  }
  return { S, ax: W / 2, ay: H };
}

/* ───────── 素材目錄 ───────── */
const A = {}; let MAIN_ATLAS;
const TILTS = [0.36, 0.5, 0.63, 0.75, 0.86]; // 平躺物件的俯視程度，依鏡頭挑最接近的一張
const tiltIdx = () => { const s = Math.max(0.36, CAM.s); let b = 0; for (let i = 1; i < 5; i++) if (Math.abs(TILTS[i] - s) < Math.abs(TILTS[b] - s)) b = i; return b; };
function* buildAssets() {
  const at = (MAIN_ATLAS = new Atlas(2048, 2048)), r = RNG(20261224), many = (n, f) => Array.from({ length: n }, (_, i) => at.add(f(i)));
  const oak = [M.leafC, M.leafA, M.leafB], deep = [M.leafC, M.leafC, M.leafA], lime = [M.leafA, M.leafB, M.leafB], gold = [M.leafOrange, M.leafGold, M.leafGold], pine = [M.leafC, M.pine, M.leafA];
  const solid = (g) => ({ w: g.S.w, h: g.S.h, ax: g.ax, ay: g.ay, tiers: g.tiers, mesh: null }); // 近處的針葉樹是立體的，圖只用來決定每一層枝條的高度與寬度
  A.mount = [at.add(genMountain(r, 780, 112, { h: 0.95, snow: true })), at.add(genMountain(r, 780, 70, { h: 0.72 }))]; yield 0.06;
  A.far1 = [...many(7, () => genConifer(r, { h: r.int(34, 62), w: r.int(15, 24), mats: [M.pine, M.farTree, M.farTree] })), ...many(4, () => genRoundTree(r, { h: r.int(34, 48), w: r.int(26, 36), len: 2.2, wid: 1.6, mats: [M.pine, M.farTree, M.farTree], nb: 6 }))]; yield 0.12;
  A.far2 = [...many(5, () => genConifer(r, { h: r.int(70, 112), w: r.int(28, 42), mats: pine })), ...many(5, (i) => genRoundTree(r, { h: r.int(74, 104), w: r.int(46, 66), len: 2.8, wid: 1.9, mats: i === 4 ? gold : i % 2 ? oak : deep, nb: 8 }))]; yield 0.2;
  A.far3 = [...many(4, () => genConifer(r, { h: r.int(118, 158), w: r.int(44, 62), mats: pine })), ...many(5, (i) => genRoundTree(r, { h: r.int(128, 168), w: r.int(76, 104), len: 3.4, wid: 2.3, mats: i === 1 ? gold : i % 2 ? oak : lime, nb: 11, tr: 4 }))]; yield 0.3;
  A.midTrunk = many(4, () => genTrunk(r, { h: 290, r0: r.range(6, 8.5), r1: 4.5, flare: 4, fk: 7, rootLen: 7, roots: 3, mat: M.barkDark, cw: 4, ch: 12, moss: 0.35, wob: 14, below: 5 }));
  A.midCluster = many(6, (i) => genCluster(r, { w: r.int(52, 78), h: r.int(34, 46), len: 4, wid: 2.6, mats: i === 4 ? gold : i % 2 ? oak : deep })); A.midPine = Array.from({ length: 3 }, () => solid(genConifer(r, { h: r.int(158, 196), w: r.int(64, 84), mats: pine }))); A.midBush = many(4, (i) => genCluster(r, { w: r.int(38, 58), h: r.int(20, 28), len: 3.6, wid: 2.4, mats: i % 2 ? oak : deep })); yield 0.4;
  A.backTrunk = many(4, () => genTrunk(r, { h: 300, r0: r.range(11, 15), r1: 8, flare: 6, fk: 12, rootLen: 14, roots: 5, mat: M.barkDark, cw: 5, ch: 14, moss: 0.55, ivy: r.int(0, 2), wob: 16, below: 7 }));
  A.backCluster = many(7, (i) => genCluster(r, { w: r.int(66, 98), h: r.int(42, 58), len: 5, wid: 3.2, mats: i === 5 ? gold : i % 2 ? oak : deep, dangle: i % 3 })); A.backBush = many(5, (i) => genCluster(r, { w: r.int(46, 72), h: r.int(28, 36), len: 4.4, wid: 2.9, mats: i === 3 ? lime : i % 2 ? oak : deep })); yield 0.52;
  const twin = (o) => { const q = r.fork(), a = at.add(genTrunk(r, o)), b = at.add(genTrunk(q, { ...o, bare: true })); a.tilts = TILTS.map((t, i) => (i ? b : a)); return a; }; // 平視與俯視兩個版本
  A.giant = twin({ h: 306, r0: 31, r1: 21, flare: 15, fk: 22, rootLen: 38, roots: 8, mat: M.bark, cw: 7, ch: 18, moss: 0.72, ivy: 3, hole: { x: 4, y: 128, rx: 8, ry: 11 }, wob: 10, lean: 8, below: 11 }); A.giantRoot = at.add(genRoots(RNG(71), { rad: 44, len: 44, n: 8 }));
  A.oakTrunk = twin({ h: 304, r0: 22, r1: 15, flare: 11, fk: 18, rootLen: 26, roots: 7, mat: M.bark, cw: 6, ch: 16, moss: 0.6, ivy: 2, wob: 14, lean: -14, below: 10 }); A.oakRoot = at.add(genRoots(RNG(72), { rad: 31, len: 32, n: 7 }));
  A.birch = many(3, () => genTrunk(r, { h: 298, r0: r.range(7.5, 10), r1: 5, flare: 3, fk: 8, rootLen: 5, roots: 3, mat: M.birch, kind: 'birch', wob: 16, lean: r.range(-16, 16), below: 6 })); yield 0.62;
  A.limb = [at.add(genLimb(r, { len: 178, rise: 26, r0: 9, arch: 1.25, moss: 0.55, twigs: 7 })), at.add(genLimb(r, { len: 124, rise: 34, r0: 7.5, arch: 1.1, moss: 0.4, twigs: 5 })), at.add(genLimb(r, { len: 78, rise: 22, r0: 4.5, arch: 0.9, moss: 0.3, twigs: 4 }))];
  A.oak = many(8, (i) => genCluster(r, { w: r.int(78, 116), h: r.int(50, 68), len: 6.6, wid: 4.2, mats: i % 3 === 0 ? deep : oak, dangle: i % 3 + 1 })); A.oakS = many(5, (i) => genCluster(r, { w: r.int(48, 66), h: r.int(30, 40), len: 6, wid: 3.8, mats: i % 2 ? oak : lime, dangle: 2 })); yield 0.72;
  A.birchLeaf = many(5, (i) => genCluster(r, { w: r.int(52, 80), h: r.int(34, 48), len: 4.4, wid: 3, mats: i % 2 ? [M.leafB, M.leafGold, M.leafGold] : [M.leafA, M.leafB, M.leafGold], dangle: 3, holes: 0.5 }));
  A.bush = many(6, (i) => genCluster(r, { w: r.int(44, 66), h: r.int(28, 36), len: 5, wid: 3.4, mats: [deep, oak, lime, oak, deep, oak][i] }));
  A.berryBush = many(2, (i) => { const g = genCluster(r, { w: 54, h: 34, len: 4.8, wid: 3.2, mats: deep }); for (let k = 0; k < 46; k++) { const x = r.int(4, 49) + g.pad, y = r.int(4, 28) + g.pad; if (g.S.solid(x, y) && g.S.solid(x + 1, y)) { const m = i ? M.pink : M.red; g.S.put(x, y, m, -0.3, -0.4, 1.02, 0.4, 0.4); g.S.put(x + 1, y, m, 0.4, -0.1, 0.84, 0.4, 0.4); if (i) { g.S.put(x, y - 1, m, 0, -0.6, 1.08, 0.4, 0.4); g.S.put(x, y + 1, m, 0, 0.4, 0.8, 0.4, 0.4); } } } return g; });
  A.bigPine = Array.from({ length: 2 }, () => solid(genConifer(r, { h: r.int(250, 280), w: r.int(120, 138), mats: pine, bare: 0.12 }))); yield 0.8;
  const gm = [M.grassA, M.grassA, M.grassB];
  A.tuftS = many(10, (i) => genTuft(r, { n: r.int(4, 7), h: r.range(4, 7), spread: r.range(5, 8), mats: gm })); A.tuft = many(12, (i) => genTuft(r, { n: r.int(6, 10), h: r.range(7, 12), spread: r.range(6, 11), mats: i % 4 === 0 ? [M.grassB, M.grassB, M.grassDry] : gm }));
  A.tall = many(7, (i) => genTuft(r, { n: r.int(7, 12), h: r.range(17, 27), spread: r.range(7, 12), mats: gm, seed: i % 2 ? M.grassDry : 0, fan: 0.34 })); A.wide = many(4, () => genTuft(r, { n: 7, h: r.range(15, 22), spread: 9, mats: [M.leafA, M.grassA], wide: true, fan: 0.6 }));
  A.fernS = many(3, () => genFern(r, { L: 13, n: 7, mats: [M.leafC, M.fern, M.grassB] })); A.fern = many(4, () => genFern(r, { L: r.int(20, 26), n: 8, mats: [M.leafC, M.fern, M.grassB] }));
  A.flower = {}; for (const [k, h] of [['daisy', 10], ['cosmos', 14], ['butter', 8], ['poppy', 12], ['tulip', 12], ['star', 8], ['lavender', 17], ['foxglove', 24], ['bell', 13], ['dandelion', 12]]) A.flower[k] = many(4, () => genFlower(r, k, h * r.range(0.85, 1.15)));
  A.mush = many(4, () => genMushroom(r, { w: r.int(9, 13), h: r.int(8, 12), cap: M.mushRed, stem: M.mushStem, spots: true, n: r.int(2, 4) })); A.mushT = many(3, () => genMushroom(r, { w: r.int(7, 10), h: r.int(6, 9), cap: M.mushTan, stem: M.mushStem, n: r.int(2, 5) })); A.mushG = many(4, () => genMushroom(r, { w: r.int(6, 9), h: r.int(7, 11), cap: M.glow, stem: M.mushStem, n: r.int(3, 5) })); yield 0.88;
  A.rock = many(5, () => genRock(r, { w: r.int(30, 50), h: r.int(20, 32), moss: 0.6 })); A.rockS = many(6, () => genRock(r, { w: r.int(10, 20), h: r.int(7, 12), moss: 0.4 })); A.rockL = many(3, () => genRock(r, { w: r.int(56, 72), h: r.int(40, 52), moss: 0.7 }));
  A.log = at.add(genLog(r, { len: 96, rad: 13 })); A.stump = TILTS.map((t) => at.add(genStump(RNG(515), { rad: 15, h: 15, t })));
  A.cattail = many(4, () => genCattail(r, r.int(34, 46))); A.lily = Array.from({ length: 7 }, (_, i) => TILTS.map((t) => at.add(genLily(RNG(900 + i * 7), 7 + (i * 5 % 6), i > 4, t))));
  A.frond = [-2.75, -2.45, -2.1, -1.8, -1.5, -1.2, -0.95, -0.6, -0.35].map((a) => at.add(genFrond(r, { L: r.int(46, 62), ang: a, curl: (a < -PI / 2 ? -1 : 1) * r.range(0.7, 1.2), lm: 10, mats: [M.leafC, M.fern, M.grassA] })));
  A.blade = many(5, () => genTuft(r, { n: 9, h: r.range(38, 58), spread: 16, mats: [M.grassA, M.leafA], wide: true, fan: 0.4 }));
  const big = (o) => { const g = genBigLeaves(r, { w: 170, h: 130, n: 26, len: 34, mats: [M.leafA, M.leafC, M.leafA], ...o }); return at.add({ ...g, ax: o.a[0], ay: o.a[1] }); };
  A.foreTop = [big({ a: [4, 6], b: [70, 10], c: [150, 74] }), big({ a: [4, 20], b: [60, 60], c: [120, 118], n: 22 })]; A.foreLow = [big({ a: [20, 126], b: [40, 60], c: [120, 30], n: 24 }), big({ a: [85, 128], b: [82, 70], c: [90, 16], n: 26, len: 38 })];
  A.vine = many(6, () => { const S = new Spr(11, 10); for (let y = 0; y < 9; y++) S.put(5, y, M.ivy, -0.2, 0, 0.6, 0.3, 0.2); const n = r.int(1, 3); for (let i = 0; i < n; i++) { const sd = r.sign(); leafStamp(S, 5 + sd * 2.4, r.range(2, 7), sd > 0 ? r.range(0.3, 1.1) : PI - r.range(0.3, 1.1), 5, 3.2, r() < 0.3 ? M.leafB : M.ivy, sd * 0.4, -0.3, r.range(0.8, 1.04), 0.9, r(), 0.8); } bakeSnow(S, { depth: 1, face: 0.4 }); return { S, ax: 5, ay: 0 }; });
  A.leafF = [M.leafA, M.leafB, M.leafGold, M.leafOrange].map((m) => genLeafFrames(m).map((g) => at.add(g)));
  A.seed = [0, 1].map((k) => { const S = new Spr(5, 6); if (k) { S.put(1, 1, M.white, -0.3, -0.5, 1.05, 0.9); S.put(3, 0, M.white, 0.3, -0.5, 1.05, 0.9); S.put(2, 1, M.white, 0, -0.5, 0.95, 0.9); S.put(2, 2, M.white, 0, 0, 0.8, 0.5); S.put(1, 3, M.grassDry, 0, 0, 0.8, 0.5); } else { S.put(1, 0, M.white, -0.3, -0.5, 1.05, 0.9); S.put(3, 0, M.white, 0.3, -0.5, 1.05, 0.9); S.put(2, 0, M.white, 0, -0.5, 1, 0.9); S.put(2, 1, M.white, 0, 0, 0.85, 0.5); S.put(2, 2, M.grassDry, 0, 0, 0.85, 0.5); S.put(2, 3, M.grassDry, 0, 0, 0.7, 0.5); } return at.add({ S, ax: 2, ay: 1 }); });
  { const S = new Spr(28, 62); for (let y = 0; y < 62; y++) { const w = 7 + Math.min(4, y * 0.09) + (hash2(y >> 1, 1) - 0.5) * 1.6; for (let x = 0; x < 28; x++) { const u = (x - 13.5) / w; if (Math.abs(u) <= 1 && !(y < 3 && Math.abs(u) > 0.8)) S.put(x, y, M.fall, 0, -0.2, 0.9, 0.2, hash2(x, 3)); } } A.fall = at.add({ S, ax: 14, ay: 61 }); }
  yield 0.93;
  buildHomeTextures(at); buildRoomTextures(at); yield 0.96;
  buildConiferTextures(at); Pond.init(); at.upload(); [...A.bigPine, ...A.midPine].forEach((g, i) => { g.mesh = buildConifer(g, 600 + i); }); yield 1;
}

/* ───────── 地面資料圖：小徑、樹蔭、草色、花叢 ───────── */
const Gmap = {
  W: 656, D: 224, x0: -1150, z0: -640, w: 2946.875, d: 980, t: null, g: null, tex: null,
  init() { const n = this.W * this.D; this.t = new Float32Array(n); this.g = new Float32Array(n); for (const [x, z, w] of Trail.pts) this.stamp(this.t, x, z, w * 2, (d) => 1 - d); },
  stamp(a, x, z, r, f, add) { const cx = this.w / this.W, cz = this.d / this.D, i0 = Math.max(0, Math.floor((x - r - this.x0) / cx)), i1 = Math.min(this.W - 1, Math.ceil((x + r - this.x0) / cx)), j0 = Math.max(0, Math.floor((z - r - this.z0) / cz)), j1 = Math.min(this.D - 1, Math.ceil((z + r - this.z0) / cz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(this.x0 + (i + 0.5) * cx - x, this.z0 + (j + 0.5) * cz - z) / r; if (d < 1) { const k = j * this.W + i, v = f(d); a[k] = add ? Math.min(1, a[k] + v) : Math.max(a[k], v); } } },
  at(a, x, z) { const i = ((x - this.x0) / this.w * this.W) | 0, j = ((z - this.z0) / this.d * this.D) | 0; return i < 0 || j < 0 || i >= this.W || j >= this.D ? 0 : a[j * this.W + i]; },
  trail(x, z) { return this.at(this.t, x, z); }, // 0.5 以上是踩禿的路面
  bake() { const { W, D } = this, px = new Uint8Array(W * D * 4); for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const x = this.x0 + (i + 0.5) * this.w / W, z = this.z0 + (j + 0.5) * this.d / D, k = j * W + i, e = i === 0 || j === 0 || i === W - 1 || j === D - 1; px[k * 4] = e ? 0 : this.t[k] * 255; px[k * 4 + 1] = this.g[k] * 255; px[k * 4 + 2] = fbm(x * 0.009, z * 0.011, 3, 45) * 255; px[k * 4 + 3] = sstep(0.5, 0.68, fbm(x * 0.012, z * 0.014, 3, 61)) * (1 - this.g[k] * 0.8) * 255; } this.tex = makeTex(W, D, { linear: true, data: px }); },
};

/* ───────── 植物與物件 ───────── */
const F_FLIP = 1, F_BASE = 8, F_NODAP = 16, F_NOSNOW = 32, F_CYL = 2048;
/* (x, z) 是地面位置，up 是平視時錨點離地的像素高度。
   mode：0 平移、1 直立擺動、2 橫枝上下擺、3 懸垂
   sq：0 小植物（俯視時稍微壓扁）、1 高大的立面（完整透視）、2 圓團（不壓扁）、3 平貼地面
   tl：鏡頭升到多高才長出來，讓俯視的地面夠豐富而平視時不擁擠；gr 是目前長了多少 */
function plant(ref, x, z, o = {}) {
  const b = o.b ?? bandOf(z), f = o.f ?? 1.6, k = (TAU * f) ** 2, A = DIST - z * COS0;
  const P = { ref, x, z, up: o.up ?? 0, A, E: DIST / A * (COS0 * DIST - z), p0: DIST / A, b, flip: o.flip ?? 0, mode: o.mode ?? 1, k, c: 2 * (o.zeta ?? 0.16) * TAU * f, amp: o.amp ?? ref.h * 0.45, th: 0, om: 0, ph: o.ph ?? R() * 50, tq: o.tq ?? 1, fl: o.fl ?? 0, br: o.br ?? 0, flags: (o.mode ?? 1) << 1 | (o.flags ?? 0) | (o.flip ? F_FLIP : 0), cast: o.cast ?? 0, par: o.par ?? null, hk: o.hk ?? 0, q: o.q ?? -1, ca: o.ca ?? 0, sa: o.sa ?? 0, push: o.push ?? 1, kind: o.kind ?? '', dx: 0, dy: 0, sag: o.sag ?? 0, sagNow: 0, puff: 0, H: ref.ay, W: ref.w, sq: o.sq ?? 0, tl: o.tl ?? 0, gr: o.tl ? 0 : 1, alt: o.alt ?? null, d: clamp(0.1 + 0.8 * (z - b.z0) / (b.z1 - b.z0), 0.06, 0.94) + (o.zb ?? 0), sx: 0, sy: -9999, sk: 1 };
  b.plants.push(P); if (ref.mesh) { P.ro = hash2(Math.round(x), Math.round(z), 5) * TAU; P.fog = P.mist = P.my = 0; Conifer.list.push(P); } return P;
}
const World = { trees: [], limbs: [], clusters: [], flowers: [], lilies: [], vines: [], glows: [], hides: [], block: [], rects: [], pushers: [], kicks: [], flutT: [0, 0], time: 0 };
/* 眼前的大葉子：固定框住平視畫面，鏡頭升起時往上下退場 */
const FORE = { id: 'fore', i: 12, z0: 290, z1: 330, zc: 311, p: 2.6, fx: 0, fy: 0, plants: [], vis: true, hw: 300 };

/* 樹冠是一團有前有後的葉叢：X、up 是平視畫面上的位置，dz 是離樹幹平面多遠（正的在前面）。
   平視時每一叢都待在原來的地方，鏡頭升起或左右移動時才各走各的，看得出樹冠是圓的 */
function crownPart(ref, tr, X, up, dz, o) {
  const z = tr.z + dz, p = plant(ref, X / pEye(z), z, { mode: 0, zeta: 0.09, cast: 1, kind: 'cluster', sag: 2, sq: 2, flip: R() < 0.5, ...o, b: tr.trunk.b, up: up + rowOf(z) - rowOf(tr.z) });
  p.d = tr.trunk.d + (o.zb ?? 0); p.lum = o.lum ?? 0; World.clusters.push(p); return p;
}
function addTree(trunk, x, z, o) {
  const t = plant(trunk, x, z, { mode: 1, f: o.f ?? 0.3, zeta: 0.1, amp: o.amp ?? 5, flip: o.flip, cast: 1, push: 0, tq: 0.5, kind: 'trunk', sq: 1, tl: o.tl, alt: trunk.tilts });
  if (o.root) plant(o.root, x, z, { mode: 0, amp: 0, push: 0, kind: 'root', sq: 3, tl: 0.1, zb: -0.07 });
  const tr = { x, z, trunk: t, parts: [] }; World.trees.push(tr); tr.at = (up) => (o.flip ? -1 : 1) * trunk.cxAt(up); World.block.push([x, z, (trunk.rAt ? trunk.rAt(4) : 10) * 1.25 / t.p0 + 3]);
  const rc = RNG(Math.round(Math.abs(x * 7 + z * 13)) + 5), dome = o.dome ?? {}, C = o.crown ?? [], ups = C.map((q) => q[2]), lo = Math.min(...ups), hi = Math.max(...ups), cu = dome.up ?? (lo + hi) / 2, Ry = dome.ry ?? (hi - lo) / 2 + 14, Rx = dome.rx ?? Math.max(...C.map((q) => Math.abs(q[1]))) + 10, Rf = dome.rf ?? Rx * 0.8, Rb = dome.rb ?? Rx * 0.8, thick = (up) => (trunk.rAt ? trunk.rAt(up) : 8);
  const put = (ref, dx, up, dz, front = dz > 0) => { if (dome.keep) dz = Math.min(dz, dome.keep(dx)); const k = clamp((up - cu) / Ry, -1, 1), q = dz / (dz > 0 ? Rf : Rb); tr.parts.push(crownPart(ref, tr, x * t.p0 + tr.at(up) + dx, up, dz, { f: R.range(0.5, 0.85), amp: o.camp ?? 4, fl: o.fl ?? 1, par: t, hk: up / trunk.ay, ca: R.range(0.6, 1), sa: R.range(-0.7, 0.7), zb: (front ? 0.05 : -0.05) + clamp(q, -1, 1) * 0.03, push: 0.25, tl: o.tl, lum: k * 0.75 + 0.1 })); };
  for (const [ref, dx, up, front, dz] of C) { const q = 1 - (dx / Rx) ** 2 - ((up - cu) / Ry) ** 2, far = Math.sqrt(Math.max(0.1, q)) * rc.range(0.6, 1), m = thick(up) * 0.7 + ref.h * 0.16; put(ref, dx, up, dz ?? (front ? Math.max(m, far * Rf) : -Math.max(m, far * Rb)), !!front); }
  // 補滿樹冠的背面和頂端：平視時多半在畫面上緣外或被前面的葉叢擋住，俯視時樹冠才是一整團
  for (let i = 0, n = dome.n ?? 0; i < n; i++) { const v = lerp(-0.25, 0.95, (i + 0.5) / n), w = Math.sqrt(1 - v * v), a = i * 2.39996 + (dome.a ?? 0), dx = Math.cos(a) * w * Rx * 0.86, q = Math.sin(a) * w, dz = q * (q > 0 ? Rf : Rb); put(rc.pick(dome.refs), dx, cu + v * Ry, dz); }
  return tr;
}
function addLimb(tr, ref, up, side, o = {}) {
  const p0 = tr.trunk.p0, x = tr.x + (tr.at(up) + side * (o.in ?? 14)) / p0, L = plant(ref, x, tr.z, { up, mode: 2, f: 0.55, zeta: 0.08, amp: o.amp ?? 5, flip: side < 0, par: tr.trunk, hk: up / tr.trunk.ref.ay, zb: o.zb ?? 0.04, cast: 1, push: 0.2, kind: 'limb', sag: 3, sq: 1 });
  const lim = { p: L, ref, side, tr }; World.limbs.push(lim);
  for (const [cref, q, dx, dy, front] of o.leaves ?? []) { const a = ref.P(q); crownPart(cref, tr, x * p0 + side * a[0] + dx, up - a[1] - dy, cref.h * (front ? 0.42 : -0.42), { f: R.range(0.6, 0.95), amp: 3.6, fl: 1.1, par: L, q, ca: R.range(0.5, 1), sa: R.range(-0.8, 0.8), zb: (o.zb ?? 0.04) + (front ? 0.02 : -0.02), push: 0.3 }); }
  return lim;
}
/* 橫枝上某一點目前的位置（會隨風擺動）：limbEye 回傳平視像素（x、離地高度），limbPoint 回傳世界座標 */
function limbEye(lim, q) { const a = lim.ref.P(q), p = lim.p; return [p.x * p.p0 + p.dx + lim.side * a[0], p.up - p.dy - a[1] + lim.ref.rad(q) - (p.th + p.sagNow) * Math.pow(clamp(Math.abs(a[0]) / p.W), 1.5)]; }
function limbPoint(lim, q) { const a = limbEye(lim, q); return [a[0] / lim.p.p0, hOf(lim.p.z, a[1]), lim.p.z]; }

function layoutWorld() {
  const r = RNG(77), P = (a) => r.pick(a), hw = (z) => CAMR + 345 / Math.min(1, pEye(z)), at = (X, row) => { const z = zy(row); return [X / pEye(z), z]; };
  // 小徑：沿著池塘前岸橫越整片草地，另一條繞到池後、通往林子深處
  Trail.add([[-1250, 118], [-980, 150], [-700, 112], [-470, 138], [-290, 118], [-120, 128], [30, 120], [180, 110], [330, 128], [520, 92], [720, 118], [980, 142], [1250, 110], [1400, 128], [1540, 92]], 8.5);
  Trail.add([[-290, 118], [-330, 58], [-300, -24], [-232, -88], [-140, -128], [-10, -142], [110, -160], [230, -134], [318, -72], [372, 8], [402, 70], [430, 112]], 6.5);
  Trail.add([[-232, -88], [-300, -190], [-370, -330], [-400, -560], [-380, -700]], 6); Trail.add([[318, -72], [420, -190], [470, -340], [430, -560], [440, -700]], 6);
  Trail.add([[-120, 128], [-108, 88], [-100, 46]], 5.5); Trail.add([[180, 110], [210, 76], [220, 40]], 5.5); Gmap.init();
  // 山
  plant(A.mount[0], 0, -9500, { mode: 0, amp: 0, kind: 'far', sq: 1 }); plant(A.mount[1], 0, -9400, { mode: 0, amp: 0, kind: 'far', up: -4, zb: 0.1, sq: 1 });
  // 遠景：一排排往後退的樹，中央留出透光的缺口
  const row = (refs, z0, z1, step, gap, o = {}) => { const p1 = pEye((z0 + z1) / 2), X1 = CAMR * p1 + 350; for (let X = -X1; X < X1; X += r.range(...step)) { if (Math.abs(X - 30) < gap && r() < 0.86) continue; const ref = P(refs), z = r.range(z0, z1); plant(ref, X / pEye(z), z, { mode: 1, f: r.range(0.4, 0.7), zeta: 0.12, amp: ref.h * 0.05, fl: o.fl ?? 0.6, flip: r() < 0.5, push: 0, sq: 1, kind: 'far' }); } };
  row(A.far1, -5200, -4600, [11, 20], 0, { fl: 0.35 }); row(A.far1, -4300, -3500, [12, 22], 0, { fl: 0.35 }); row(A.far2, -3000, -2400, [30, 54], 30, { fl: 0.5 }); row(A.far2, -2300, -1750, [34, 58], 36, { fl: 0.5 }); row(A.far3, -1600, -1360, [58, 100], 58, { fl: 0.7 }); row(A.far3, -1300, -1090, [62, 104], 66, { fl: 0.7 });
  for (const [z0, z1, n] of [[-3000, -1700, 60], [-1600, -1070, 70]]) for (let i = 0; i < n; i++) { const z = r.range(z0, z1), w = CAMR + 350 / pEye(z), ref = P(A.midBush); plant(ref, r.range(-w, w), z, { up: ref.h * 0.3, mode: 0, amp: 1, fl: 0.6, f: 0.9, ca: 1, sa: 0.2, push: 0, sq: 2 }); }
  // 中景樹幹與樹冠
  for (let X = -545; X < 545; X += r.range(30, 56)) {
    const z = r.range(-1000, -625), pe = pEye(z), x = X / pe; if (Math.abs(X - 50) < 80 && r() < 0.95) continue;
    if (r() < 0.26) { plant(P(A.midPine), x, z, { mode: 1, f: 0.42, zeta: 0.1, amp: 7, fl: 0.8, flip: r() < 0.5, push: 0.1, cast: 1, sq: 1, kind: 'pine' }); continue; }
    const cr = [], n = r.int(7, 10); for (let i = 0; i < n; i++) cr.push([P(A.midCluster), r.range(-46, 46), r.range(140, 262), i % 2]); addTree(P(A.midTrunk), x, z, { amp: 7, f: r.range(0.32, 0.45), crown: cr, flip: r() < 0.5, camp: 3, fl: 0.9 });
  }
  for (let X = -540; X < 540; X += r.range(17, 38)) { const z = r.range(-1030, -610), ref = P(A.midBush); plant(ref, X / pEye(z), z, { up: ref.h * 0.36, mode: 0, f: 1.1, amp: 2, fl: 0.9, ca: 0.9, sa: 0.3, sq: 2, cast: 1 }); }
  for (let i = 0; i < 420; i++) { const z = r.range(-1050, -600), w = hw(z); plant(P(A.tuftS), r.range(-w, w), z, { f: 1.9, amp: 3 }); }
  // 後景
  for (const X of [-606, -508, -398, -286, -112, 268, 356, 452, 566, 660]) { const z = r.range(-560, -285), cr = [], n = r.int(9, 12); for (let i = 0; i < n; i++) cr.push([P(A.backCluster), r.range(-66, 66), i < 3 ? r.range(150, 190) : r.range(178, 275), i % 2]); addTree(P(A.backTrunk), X / pEye(z), z, { amp: 5, f: r.range(0.28, 0.4), crown: cr, flip: r() < 0.5, camp: 3.6, fl: 1, dome: { n: 6, refs: A.backCluster, up: 236, ry: 58, rf: 48, rb: 56 } }); }
  const bush = (ref, x, z, o = {}) => { const p = plant(ref, x, z, { up: ref.h * 0.39, mode: 0, f: 1.03, zeta: 0.13, amp: 2.7, fl: 1.05, ca: 0.9, sa: 0.35, cast: 1, kind: 'bush', sag: 1.5, sq: 2, ...o }); World.block.push([x, z, ref.w * 0.3 / p.p0]); return p; };
  for (const X of [-600, -520, -440, -330, -236, -150, -34, 74, 186, 300, 396, 480, 590]) { const z = r.range(-575, -262); bush(r() < 0.2 ? P(A.berryBush) : P(A.backBush), X / pEye(z), z); }
  // 主舞台的大樹
  { const c = []; for (const [dx, up, i, f, dz] of [[-96, 244, 0, 0], [-60, 268, 1, 1], [-20, 288, 2, 0], [34, 276, 3, 1], [-118, 206, 4, 1], [70, 258, 5, 0], [-150, 262, 6, 0], [6, 250, 7, 1], [104, 286, 1, 0], [-52, 216, 3, 0], [-6, 280, 2, 1, 30], [44, 236, 5, 1, 40]]) c.push([A.oak[i], dx, up, f, dz]);
    const t = addTree(A.giant, ...at(-188, 235), { amp: 2.4, f: 0.24, crown: c, camp: 4.6, fl: 1.15, root: A.giantRoot, dome: { n: 10, refs: A.oak, up: 262, ry: 50, rx: 130, rf: 44, rb: 84, a: 0.6, keep: (dx) => (dx < -28 ? -72 : 44) } }); World.giant = t;
    const L1 = addLimb(t, A.limb[0], 172, 1, { in: 18, amp: 5, leaves: [[A.oakS[1], 0.34, 0, -10, 1], [A.oakS[0], 0.52, 6, 8, 0], [A.oakS[3], 0.68, 0, -9, 1], [A.oak[4], 0.86, 4, -6, 0], [A.oakS[2], 1, 6, 4, 1]] });
    const L2 = addLimb(t, A.limb[1], 158, -1, { in: 20, amp: 4.4, leaves: [[A.oakS[4], 0.45, 0, -8, 1], [A.oak[2], 0.8, 0, -4, 0], [A.oakS[1], 1, 0, 6, 1]] });
    World.mainLimbs = [L1, L2]; }
  { const c = []; for (const [dx, up, i, f] of [[-70, 262, 1, 0], [-24, 284, 4, 1], [40, 270, 6, 0], [80, 244, 2, 1], [-96, 226, 7, 1], [14, 244, 0, 0]]) c.push([A.oak[i], dx, up, f]); const t = addTree(A.oakTrunk, ...at(704, 236), { amp: 3, f: 0.27, crown: c, camp: 4.4, fl: 1.1, root: A.oakRoot, dome: { n: 8, refs: A.oak, up: 262, ry: 46, rx: 98, rf: 56, rb: 70 } }); World.mainLimbs.push(addLimb(t, A.limb[1], 166, -1, { in: 12, leaves: [[A.oakS[0], 0.5, 0, -6, 1], [A.oak[3], 0.9, 0, 0, 0]] })); }
  for (const [X, y, i, fl] of [[404, 219, 0, 0], [446, 238, 1, 1], [508, 215, 2, 0], [566, 233, 0, 1], [612, 222, 1, 0]]) { const c = []; for (let k = 0; k < 7; k++) c.push([P(A.birchLeaf), r.range(-46, 46), r.range(150, 285), k % 2]); const t = addTree(A.birch[i], ...at(X, y), { amp: 7, f: r.range(0.34, 0.46), crown: c, flip: fl, camp: 4.2, fl: 1.2, dome: { n: 8, refs: A.birchLeaf, up: 232, ry: 62, rx: 54, rf: 44, rb: 48, a: i * 1.3 } }); World.mainLimbs.push(addLimb(t, A.limb[2], r.range(110, 150), fl ? -1 : 1, { in: 5, amp: 6, leaves: [[P(A.birchLeaf), 0.9, 0, 0, 1]] })); }
  for (const [X, y, i] of [[-540, 219, 0], [-640, 236, 1], [-728, 223, 0]]) { const [x, z] = at(X, y); plant(A.bigPine[i], x, z, { mode: 1, f: 0.3, zeta: 0.09, amp: 9, fl: 1, flip: r() < 0.5, cast: 1, push: 0.05, kind: 'pine', sq: 1 }); World.block.push([x, z, 16]); }
  // 瀑布與岩石：石壁是一疊往後堆高的大石
  const S = (ref, x, z, o = {}) => { const p = plant(ref, x, z, { mode: 0, amp: 0, push: 0, cast: 1, kind: 'static', sq: 2, ...o }); if (!o.up && !o.nb) World.block.push([x, z - 2, ref.w * 0.42 / p.p0]); return p; };
  let fz = -90; while (Pond.e(152, fz) < 0.015 && fz < 0) fz += 0.5; // 瀑布正好落在後岸的水邊
  S(A.rockL[0], 116, fz - 5); S(A.rockL[1], 190, fz - 4, { flip: 1 }); S(A.rock[0], 154, fz - 14, { up: 15 }); S(A.rock[2], 136, fz - 26, { up: 32 }); S(A.rock[4], 174, fz - 30, { up: 33, flip: 1 }); S(A.rockL[2], 153, fz - 46, { up: 26, tl: 0.02 }); S(A.rock[3], 97, fz + 1, { nb: 1 }); S(A.rock[1], 212, fz + 3); S(A.rock[3], 112, fz - 40, { up: 8, tl: 0.02 }); S(A.rock[1], 200, fz - 38, { up: 8, tl: 0.02, flip: 1 });
  World.block.push([153, fz - 26, 48]); World.fall = plant(A.fall, 152, fz + 3, { mode: 0, amp: 0, push: 0, kind: 'fall', up: -3, zb: 0.03, sq: 1, flags: F_NOSNOW | F_NODAP }); World.fallX = 152; World.fallZ = fz + 5;
  for (const [i, X, y] of [['1', -76, 240], ['s0', -78, 246], ['s1', -100, 246], ['s2', 236, 243], ['3', 256, 236], ['s4', 218, 247], ['s3', -98, 221], ['L2', -418, 236], ['4', -452, 243], ['s5', -386, 246], ['s1', 372, 247], ['0', 640, 244]]) S(i[0] === 's' ? A.rockS[+i[1]] : i[0] === 'L' ? A.rockL[+i[1]] : A.rock[+i], ...at(X, y));
  World.log = S(A.log, 296, 60, { kind: 'log', nb: 1 }); for (const d of [-34, -12, 12, 34]) World.block.push([296 + d, 58, 14]);
  World.stump = S(A.stump[0], -272, 70, { kind: 'stump', alt: A.stump, nb: 1 }); World.block.push([-272, 66, 17]);
  // 灌木：也是兔子的藏身處
  for (const [X, y, k] of [[-276, 226, 0], [-248, 239, 'b'], [-128, 221, 'c'], [262, 221, 3], [300, 224, 'b'], [474, 228, 2], [540, 246, 'c'], [-470, 225, 0], [-590, 244, 3], [-354, 223, 'c'], [664, 226, 4], [380, 226, 0]]) { const [x, z] = at(X, y), p = bush(k === 'b' ? A.berryBush[0] : k === 'c' ? A.berryBush[1] : A.bush[k], x, z); World.hides.push({ x, z, p }); }
  // 水邊植物
  for (const [a, off, tl] of [[2.92, 2, 0], [3.06, 5, 0], [3.2, 1, 0], [3.34, 4, 0], [3.5, 2, 0], [-0.32, 2, 0], [-0.18, 4, 0], [0.34, 3, 0], [0.42, 1, 0], [-1.42, 1, 0], [-1.95, 2, 0.1], [-2.1, 1, 0.1], [-2.5, 3, 0.1], [2.3, 1, 0.2], [2.2, 3, 0.2]]) { const [x, z] = Pond.shore(a, off); plant(P(A.cattail), x, z, { f: 0.95, zeta: 0.12, amp: 15, cast: 1, kind: 'reed', sq: 1, tl }); }
  for (const [x, z, i] of [[-24, -14, 1], [14, 16, 3], [36, 46, 0], [112, 40, 4], [130, 8, 2], [-44, 24, 0], [84, 62, 1], [-8, 56, 5], [162, 30, 6], [66, -40, 3], [-56, -12, 4]]) { const p = plant(A.lily[i][0], x, z, { mode: 0, amp: 0, push: 0, kind: 'lily', flags: F_NODAP, up: -2.6, alt: A.lily[i], sq: 2, b: bandOf(Math.max(z, -60)) }); p.hx = x; p.hz = z; p.vx = p.vz = 0; p.rad = A.lily[i][0].w / 2 / p.p0; World.lilies.push(p); }
  // 草：平視的密度依畫面排列，俯視時再補滿
  const gx = World.giant.x, gz = World.giant.z, free = (x, z, m = 0.05) => Pond.e(x, z) < -m && Math.hypot(x - gx, z - gz) > 32 && Gmap.trail(x, z) < 0.42 && !(Math.abs(x - 153) < 60 && z < -56 && z > -124);
  const tlOf = (keep) => (r() < keep ? 0 : r.range(0.04, 0.62));
  const front = (x, z) => Math.abs(x - 58) < 128 && z > 24 && z < 152 ? 0.12 + 0.3 * sstep(120, 152, z) : 1; // 擋在池塘前面的草，平視時大多不長出來
  for (let z = -236; z < 215; z += 9) { const pe = pEye(z), w = hw(z), all = Math.pow(pe, 1.5) / 165, eye = Math.min(all, 0.137 * pe * pe * pe / 44), n = all * 2 * w * 9; for (let i = 0; i < n; i++) { const x = r.range(-w, w), zz = z + r.range(0, 9); if (!free(x, zz)) continue; if (fbm(x * 0.014, zz * 0.02, 2, 5) < 0.37 && r() < 0.7) continue; const fk = front(x, zz); plant(r() < (fk < 1 ? 0.92 : 0.6) ? P(A.tuftS) : P(A.tuft), x, zz, { f: r.range(1.5, 2.4), flags: F_BASE, tl: tlOf(eye / all * fk) }); } }
  for (let i = 0; i < 1500; i++) { const z = r.range(-600, -240), w = hw(z), x = r.range(-w, w); if (Gmap.trail(x, z) > 0.45) continue; const u = r(); plant(u < 0.5 ? P(A.tuftS) : u < 0.78 ? P(A.tuft) : P(A.fernS), x, z, { f: r.range(1.5, 2.2), tl: tlOf(0.55) }); }
  for (let i = 0; i < 250; i++) { const a = r() * TAU, [x, z] = Pond.shore(a, 2 + Math.pow(r(), 1.6) * 20); if (free(x, z, 0)) { const fk = front(x, z); plant(fk < 1 ? P(A.tuftS) : r() < 0.55 ? P(A.tuft) : r() < 0.8 ? P(A.tuftS) : P(A.tall), x, z, { f: r.range(1.4, 2.2), flags: F_BASE, tl: tlOf(0.6 * fk) }); } }
  const tall = (n, z0, z1, keep, skip) => { for (let i = 0; i < n; i++) { const z = r.range(z0, z1), w = hw(z), x = r.range(-w, w); if (!free(x, z) || (Math.abs(x - 58) < 118 && z > 20 && z < 200 && r() < (skip ? 0.86 : 1))) continue; plant(r() < 0.7 ? P(A.tall) : P(A.wide), x, z, { f: r.range(1.05, 1.5), amp: 13, flags: F_BASE, tl: tlOf(keep) }); } };
  tall(110, -236, -120, 0.6); tall(60, -590, -250, 0.7); tall(76, 118, 214, 1, true); tall(70, -110, 110, 0.35);
  const fern = (n, z0, z1, keep) => { for (let i = 0; i < n; i++) { const z = r.range(z0, z1), w = hw(z), x = r.range(-w, w); if (free(x, z) && !(Math.abs(x - 58) < 122 && z > 40 && z < 176)) plant(P(A.fern), x, z, { f: 1.13, amp: 7.5, fl: 0.4, flags: F_BASE, cast: 1, tl: tlOf(keep) }); } };
  for (const [X, y] of [[-236, 240], [-148, 243], [-222, 246], [-160, 238], [-300, 238], [-430, 246], [-398, 240], [276, 230], [392, 246], [-560, 246], [500, 246], [-344, 246], [650, 238], [724, 246]]) { const [x, z] = at(X, y); if (free(x, z)) plant(P(A.fern), x, z, { f: 1.15, amp: 7, fl: 0.4, flags: F_BASE, cast: 1 }); }
  fern(26, 130, 214, 1); fern(90, -236, -90, 0.12); fern(50, -580, -250, 0.4);
  // 俯視時才看得到的林下灌木、石頭與倒木
  for (let i = 0; i < 46; i++) { const z = r.range(-236, -96), w = hw(z), x = r.range(-w, w); if (!free(x, z, 0.2) || Gmap.trail(x, z) > 0.2) continue; if (r() < 0.62) bush(P(A.bush), x, z, { tl: r.range(0.06, 0.3) }); else S(P(A.rockS), x, z, { tl: r.range(0.06, 0.3) }); }
  const flower = (type, x, z, o = {}) => { const p = plant(P(A.flower[type]), x, z, { f: r.range(1.3, 1.9), zeta: 0.13, flip: r() < 0.5, flags: F_BASE, kind: type === 'dandelion' ? 'dandelion' : 'flower', ...o }); World.flowers.push(p); return p; };
  const patch = (type, cx, cz, n, sx, sz, tl) => { for (let i = 0; i < n; i++) { const x = cx + r.gauss() * sx, z = clamp(cz + r.gauss() * sz, -590, 213); if (free(x, z)) flower(type, x, z, tl ? { tl: r.range(0.05, tl) } : {}); } };
  for (const [t, X, y, n, sx, sz] of [['daisy', -30, 215, 9, 30, 26], ['butter', -140, 246, 14, 26, 14], ['star', 268, 247, 14, 26, 14], ['bell', -238, 243, 8, 14, 16], ['cosmos', 460, 246, 16, 40, 18], ['daisy', 560, 244, 14, 34, 22], ['foxglove', -274, 236, 5, 12, 14], ['lavender', 340, 222, 8, 18, 18], ['poppy', -500, 246, 10, 26, 16], ['dandelion', 250, 249, 5, 20, 12], ['dandelion', -360, 248, 6, 22, 14], ['butter', 620, 247, 12, 30, 16], ['star', -600, 247, 10, 26, 16]]) patch(t, ...at(X, y), n, sx, sz);
  for (const [t, x, z, n, sx, sz] of [['cosmos', -128, 178, 13, 20, 20], ['daisy', 34, 184, 15, 28, 18], ['lavender', 156, 176, 14, 20, 18], ['poppy', 236, 172, 12, 24, 22], ['butter', -46, 158, 16, 30, 20], ['star', 96, 156, 14, 22, 18], ['tulip', -236, 176, 13, 22, 20], ['bell', -320, 180, 10, 20, 20], ['foxglove', 318, 178, 7, 16, 18], ['dandelion', 198, 160, 7, 24, 20], ['cosmos', 420, 168, 18, 30, 22], ['daisy', 520, 176, 14, 30, 20], ['dandelion', -90, 160, 6, 20, 20], ['lavender', -450, 172, 14, 24, 20], ['tulip', 610, 170, 12, 26, 20], ['star', -590, 174, 12, 30, 20], ['poppy', 720, 172, 12, 28, 20], ['butter', -720, 170, 14, 30, 22]]) patch(t, x, z, n, sx, sz);
  for (const [t, x, z, n, sx, sz] of [['daisy', -60, -172, 16, 34, 22], ['bell', -190, -170, 12, 24, 22], ['cosmos', 40, -200, 12, 30, 16], ['lavender', 270, -176, 14, 26, 20], ['butter', 180, -190, 14, 32, 18], ['star', -330, -130, 14, 28, 24], ['tulip', 440, -120, 12, 26, 24], ['daisy', -480, -150, 14, 34, 28], ['foxglove', -110, -210, 8, 20, 14], ['poppy', 560, -160, 12, 30, 24]]) patch(t, x, z, n, sx, sz, 0.35);
  const mush = (arr, x, z, o) => { const p = plant(P(arr), x, z, { f: 3.2, zeta: 0.12, amp: 1.4, cast: 1, flags: F_BASE, kind: 'mush', fl: 0, sq: 2, ...o }); if (arr === A.mushG) World.glows.push(p); return p; };
  for (const [k, x, z] of [['mush', -132, 92], ['mushT', 262, 82], ['mushG', 330, 72], ['mushG', -206, 92], ['mush', 510, 88], ['mushG', -262, 92], ['mushT', -300, 92], ['mush', -410, 92], ['mushG', 72, 100], ['mushG', 226, -86], ['mush', -62, 196], ['mushG', 2, 204], ['mushG', 118, 188], ['mushT', 160, 204], ['mush', 270, 198], ['mushG', -176, 200], ['mushG', 326, 204], ['mush', -356, 198], ['mushG', 440, 198], ['mushG', -290, 206]]) mush(A[k], x, z);
  for (const [k, x, z] of [['mushG', -150, -60], ['mushG', -250, -140], ['mush', -40, -186], ['mushG', 60, -178], ['mushT', 210, -200], ['mushG', 300, -150], ['mushG', 420, -60], ['mush', 460, -150], ['mushT', -200, -120], ['mushG', -420, -60]]) mush(A[k], x, z, { tl: 0.12 });
  for (const [x, z, i] of [[-20, 200, 0], [64, 210, 1], [-168, 172, 2], [216, 174, 3], [-262, 210, 4], [370, 206, 5], [-460, 186, 0], [500, 196, 2]]) S(A.rockS[i], x, z);
  // 近景蕨葉與長草（略微失焦）
  for (let X = -1250; X < 1250; X += r.range(56, 124)) { const z = r.range(226, 286), pe = pEye(z), x = X / pe, c = Math.abs(X - 40) < 140; if (c && r() < 0.62) continue; const zz = c ? z + 20 : z; if (r() < 0.55) { for (const f of A.frond) if (r() < 0.62) plant(f, x + r.range(-2, 2), zz, { mode: 1, f: r.range(0.7, 1.0), zeta: 0.1, amp: 10, fl: 0.5, zb: r.range(-0.1, 0.1) }); } else for (let i = 0; i < 4; i++) plant(P(A.blade), x + r.range(-14, 14), zz + r.range(-8, 8), { f: r.range(0.75, 1.05), zeta: 0.1, amp: 18 }); }
  // 前景大葉（強烈失焦，框住平視的畫面）：sy0 是畫面上的列。鏡頭常停留的位置正中央只露出葉尖，不擋住主角
  { const stops = [...Cam.SPOTS, ...Object.values(Cam.VIEWS).flat()], put = (ref, X, y, o) => { y += (o.mode === 2 ? -46 : 46) * (1 - sstep(130, 240, Math.min(...stops.map((q) => Math.abs(X - q * 2.6))))); const p = plant(ref, X / 2.6, 311, { b: FORE, f: r.range(0.38, 0.55), zeta: 0.08, push: 0.6, ...o }); p.sy0 = y; p.X0 = X; };
    for (let X = -1560; X < 1600; X += r.range(330, 470)) { const q = r.sign(); if (Math.abs(X) < 420) continue; put(A.foreTop[r.int(0, 1)], X, r.range(-30, -8), { mode: 2, flip: q < 0, amp: 12, fl: 0.7 }); }
    for (let X = -1500; X < 1560; X += r.range(280, 460)) { if (Math.abs(X - 40) < 130) continue; put(A.foreLow[r.int(0, 1)], X, r.range(346, 372), { mode: 1, flip: r() < 0.5, amp: 14, fl: 0.7 }); }
    put(A.foreTop[0], -352, -30, { mode: 2, flip: 0, amp: 12, fl: 0.7 }); put(A.foreTop[1], 356, -34, { mode: 2, flip: 1, amp: 12, fl: 0.7 }); put(A.foreLow[1], 250, 350, { mode: 1, flip: 1, amp: 14, fl: 0.7 }); }
  // 藤蔓：在所屬大樹的立面上模擬，座標是平視像素（y 向下）
  const vine = (par, anchor, n) => { const N = [], [x, y] = anchor(); for (let i = 0; i <= n; i++) N.push({ x, y: y + i * 8, px: x, py: y + i * 8, r: P(A.vine), f: r() < 0.5 }); World.vines.push({ anchor, N, par, b: par.b, len: 8 }); };
  const onLimb = (L, q) => () => { const a = limbEye(L, q); return [a[0], -a[1] + 4]; }, [L1, L2, L3] = World.mainLimbs; for (const [q, n] of [[0.22, 7], [0.44, 11], [0.62, 8], [0.8, 12], [0.94, 6]]) vine(L1.p, onLimb(L1, q), n); for (const [q, n] of [[0.5, 9], [0.85, 7]]) vine(L2.p, onLimb(L2, q), n); for (const q of [0.4, 0.75]) vine(L3.p, onLimb(L3, q), 8);
  for (const c of [World.giant.parts[3], World.giant.parts[5], World.giant.parts[8]]) vine(c, () => [c.x * c.p0 + c.dx, -c.up + c.dy + c.ref.h * 0.2], r.int(6, 10));
  layoutHome(r); // 大石頭和大樹之間的小屋：清出空地、把小徑接到門口
  Shoreline.layout(); // 往右走到海邊的那一段
  // 樹蔭與落葉
  for (const t of World.trees) if (t.z > -640) Gmap.stamp(Gmap.g, t.x, t.z, 110, (d) => 0.62 * (1 - d) * (1 - d * 0.4), true); for (const t of Conifer.list) if (t.z > -640) Gmap.stamp(Gmap.g, t.x, t.z, 120, (d) => 0.85 * (1 - d * d), true); Gmap.bake();
}

/* ───────── 風：一波波從遠方斜斜推過草原的陣風 ───────── */
const Wind = {
  t: 0, adv: 0, now: 0, a: new Float32Array(160), s0: 0,
  at(s) { const E = Weather.env, g = n1((s - this.adv) / 190, 1) * 0.62 + n1((s - this.adv * 1.35) / 70, 2) * 0.32 + n1(this.t * 0.33, 3) * 0.42; return E.wind * Weather.windMul * (0.42 + 0.42 * (1 - E.gust) + E.gust * Math.max(0, g + 0.28) * 1.55) * Weather.windDir; },
  update(dt) {
    const w = Weather.env.wind * Weather.windMul; this.t += dt; this.adv += dt * (46 + 150 * w) * Weather.windDir; this.s0 = CAM.x - 1120; for (let i = 0; i < 160; i++) this.a[i] = this.at(this.s0 + i * 14);
    this.now = this.at(CAM.x); World.flutT[0] += dt * (0.25 + Math.abs(this.now) * 1.9) * (Weather.windDir >= 0 ? -1 : 1); World.flutT[1] += dt * (0.12 + Math.abs(this.now) * 0.7);
  },
  /* 地面上任一點的風：波前與 x 軸斜交，俯視時看得出一道道草浪 */
  local(x, z = 0) { const dx = x - CAM.x, s = (z < -600 ? dx * 0.3 : dx) + clamp(z, -600, 400) * 0.55 + 1120, f = clamp(s / 14, 0, 158.99), i = f | 0; return lerp(this.a[i], this.a[i + 1], f - i); },
};

/* 每株植物是一個阻尼彈簧：受風、受動物與游標推擠 */
function updatePlants(dt) {
  const h = Math.min(dt, 1 / 30), t = World.time, cover = Weather.acc.cover, top = CAM.top, ms = Mouse.on && Mouse.speed > 14 ? clamp(Mouse.speed / 260) : 0, mr = 26 + 20 * ms, mv = clamp(Mouse.vx * 0.018, -9, 9);
  const spring = (p, F) => { p.om += (F - p.k * p.th - p.c * p.om) * h; p.th += p.om * h; const mx = p.mode === 1 ? p.H * 0.95 : p.amp * 3 + 4; if (p.th > mx) { p.th = mx; p.om *= -0.2; } else if (p.th < -mx) { p.th = -mx; p.om *= -0.2; } };
  const byMouse = (p) => { const k0 = p.sk, dx = p.sx - Mouse.sx, ax = Math.abs(dx); if (ax > mr) return 0; const dy = Math.abs(p.sy - p.H * (p.mode === 1 ? 0.4 : 0) * k0 - Mouse.sy); if (dy > 34) return 0; const k = (1 - ax / mr) * p.push * clamp(1.6 - dy / 24); p.puff = Math.max(p.puff, k * ms); return k * (Math.sign(dx || 1) * 1.2 * ms + mv); };
  for (const b of [...BANDS, FORE]) {
    if (!b.vis) continue; const push = b.i < 3 ? [] : World.pushers.filter((q) => q.z > b.z0 - q.r && q.z < b.z1 + q.r), xw = b.hw + 60 / (b.i < 3 ? 0.2 : 1);
    for (const p of b.plants) {
      if (p.tl > top + 0.05 || Math.abs(p.x - CAM.x) > xw + p.W / p.p0) continue;
      if (p.par) { const q = p.par; if (p.q >= 0) { const e = Math.pow(clamp(Math.abs(p.x - q.x) * p.p0 / q.W), 1.5); p.dx = q.dx; p.dy = q.dy + (q.th + q.sagNow) * e; } else { p.dx = q.th * Math.pow(p.hk, 1.7); p.dy = 0; } }
      if (p.amp > 0) {
        const w = Wind.local(p.x, p.z), turb = 1 + 0.4 * n1(t * 1.7 * p.tq + p.ph, 4); let F = p.amp * w * turb * p.k;
        if (p.mode === 2) F = p.amp * (Math.abs(w) * n1(t * 0.9 + p.ph, 6) * 1.5) * p.k;
        if (p.push > 0) {
          const g = Math.min(1, p.amp / 6 + 0.35); if (ms > 0) F += p.k * byMouse(p) * g;
          if (p.up < 40) for (const q of push) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz * 1.15); if (d < q.r) { const k = (1 - d / q.r) * p.push; F += p.k * k * ((dx / (d || 1)) * q.s + q.v) * g; if (q.s > 2 || Math.abs(q.v) > 4) p.puff = Math.max(p.puff, k); } }
        }
        spring(p, F);
      }
      p.sagNow = p.sag * cover; p.puff *= 1 - h * 2;
    }
  }
  // 荷葉隨水波在水面漂移，彼此輕碰會彈開
  for (const p of World.lilies) {
    const e = Pond.h(p.x, p.z), w = Wind.local(p.x, p.z), a = 3; p.vx += (w * 2.2 - (p.x - p.hx) * 0.5 - p.vx * 0.8 + (Pond.h(p.x - a, p.z) - Pond.h(p.x + a, p.z)) * 10) * h; p.vz += (-(p.z - p.hz) * 0.5 - p.vz * 0.8 + (Pond.h(p.x, p.z - a) - Pond.h(p.x, p.z + a)) * 10) * h;
    for (const o of World.lilies) if (o !== p) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, r = p.rad + o.rad; if (d < r) { p.vx += dx / d * (r - d) * 2 * h; p.vz += dz / d * (r - d) * 2 * h; } } p.x += p.vx * h; p.z += p.vz * h; p.A = DIST - p.z * COS0; p.dy = -e * 2.2 + Math.sin(t * 0.9 + p.ph) * 0.35;
  }
  // 藤蔓：Verlet 繩索
  for (const v of World.vines) {
    const N = v.N, [ax, ay] = v.anchor(); if (!v.b.vis || Math.abs(ax / v.par.p0 - CAM.x) > v.b.hw + 80) { const dx = ax - N[0].x, dy = ay - N[0].y; for (const n of N) { n.x += dx; n.px += dx; n.y += dy; n.py += dy; } continue; }
    for (let i = 1; i < N.length; i++) { const n = N[i], vx = (n.x - n.px) * 0.985, vy = (n.y - n.py) * 0.985; n.px = n.x; n.py = n.y; const w = Wind.local(n.x / v.par.p0, v.par.z); let fx = w * (150 + 60 * n1(t * 2.1 + i * 0.4 + v.par.ph, 8)), fy = 260; if (ms > 0 && n.sy !== undefined) { const dx = n.sx - Mouse.sx, dy = n.sy - Mouse.sy, d = Math.hypot(dx, dy); if (d < mr) { const k = 1 - d / mr; fx += k * (mv * 90 + Math.sign(dx) * ms * 48); fy += k * clamp(Mouse.vy * 0.018, -9, 9) * 60; } } n.x += vx + fx * h * h; n.y += vy + fy * h * h; }
    N[0].x = ax; N[0].y = ay;
    for (let it = 0; it < 4; it++) for (let i = 1; i < N.length; i++) { const a = N[i - 1], b = N[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - v.len) / d; if (i === 1) { b.x -= dx * k; b.y -= dy * k; } else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; } }
  }
}
