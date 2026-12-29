/* ───────── 狗狗走得到的地方 ─────────
   其他動物只在樹林裡活動，狗狗則從樹林、池塘、沙灘一路走到海裡，也走得上水上小屋的棧橋和平台。
   Terra 回答「這裡的地面多高、水面多高」；Range 是狗狗自己的通行圖，範圍更大，水面也算能走的路（游過去） */
const SWIM = 19, DEEP = 11.5;          // 游泳時水面在身體的哪個高度；水多深就踩不到底
/* 森林座標 → 畫面。到了海邊改用海那一側的鏡頭（潛水時兩邊的鏡頭不一樣） */
const petEye = (x) => Shore.mode !== 'land' && x > SHORE.B - 700;
function petProj(x, h, z) { return petEye(x) ? Ocean.proj(x - SHORE.OFF, h + SHORE.LIFT, z) : proj(x, h, z); }

const Terra = {
  f: 0, w: -1e4, k: 0, rail: false,      // 地面高度、水面高度、種類（0 陸地、2 木頭地板）、有沒有繩索欄杆
  /* 世界座標 → 小屋的造型座標 */
  villa(x, z) { const V = Ocean.Villa, c = Math.cos(V.yaw), s = Math.sin(V.yaw), dx = x - SHORE.OFF - V.at[0], dz = z - V.at[1]; return [(dx * c + dz * s) / V.K, (-dx * s + dz * c) / V.K]; },
  /* 小屋的甲板、階梯、平台、棧橋：站得上去的地方回傳高度，擋住的地方回傳 -1，都不是就回傳 null */
  deck(u, v) {
    const V = Ocean.Villa, D = V.D; this.rail = false;
    if (u >= V.end && u < -91 && v > -36 && v < -21) { this.rail = u > V.end + 12; return lerp(D, Math.max(4, V.bed(V.end, -28) + 0.8), sstep(-116, V.end + 6, u)); }
    if (u > -92 && u < 92 && v > -52 && v < 28) { this.rail = true; return u > -36 && u < 78 && (v < -4 || u > 0) || u > -82 && u < -50 && v < -13 && v > -29 || u > 76 || u > -32 && u < -2 && v > 2 && v < 26 ? -1 : D; }
    if (u > -46 && u < -20 && v >= 28 && v < 41) { this.rail = true; return D - 1.6 - clamp((v - 27) / 3.4, 0, 3) * 2; }
    if (u > -62 && u < 0 && v >= 40 && v < 63) return u > -40 && u < -28 && v > 57 ? -1 : 6;
    return u > 0 && u < 60 && v > 38 && v < 64 || u > 90 && u < 138 && v > -38 && v < 6 ? -1 : null;
  },
  at(x, z) {
    this.f = 0; this.w = -1e4; this.k = 0; this.rail = false;
    if (x < 1300) {
      if (Math.abs(x - Pond.cx) < 190 && Math.abs(z - Pond.cz) < 120) { const e = Pond.e(x, z); if (e > 0) { if (Weather.acc.ice > 0.5) this.f = Pond.H; else { this.w = Pond.H + Pond.h(x, z) * 1.6; this.f = Pond.H - Math.min(26, e * 85); } } }
      else if (Math.abs(x - Home.cx) < 100 && Math.abs(z - Home.cz) < 100) { const [u, v] = Home.lc(x, z), d = Home.deck; if (u > d[0] && u < d[1] && v > Home.z1 - 1 && v < 5.5 && (v < d[2] || Math.abs(u - Home.dx) < 14)) { this.f = v < d[2] ? 4 : 2; this.k = 2; } }
      return this;
    }
    const X = x - SHORE.OFF; this.f = Ocean.Sea.top(X, z) - SHORE.LIFT; if (x > 1700) this.w = Ocean.Waves.h(X, z) - SHORE.LIFT;
    const [u, v] = this.villa(x, z); if (u > Ocean.Villa.end - 2 && u < 140 && v > -56 && v < 68) { const d = this.deck(u, v); if (d !== null && d >= 0) { this.f = d * Ocean.Villa.K - SHORE.LIFT; this.k = 2; this.w = -1e4; } }
    return this;
  },
};

const Range = Object.assign(Object.create(Nav), {
  W: 376, run: 0, WET: 1, DECK: 2, RAIL: 3,
  init() {
    const { W, D, S } = this, n = W * D; this.b = new Uint8Array(n); this.c = new Float32Array(n); this.gs = new Float64Array(n); this.fr = new Int32Array(n); this.id = new Int32Array(n); this.cl = new Int32Array(n); this.t = new Uint8Array(n); this.y = new Float32Array(n);
    const ring = (x, z, q) => { const [i0, j0] = this.ij(x - q, z - q), [i1, j1] = this.ij(x + q, z + q); for (let j = Math.max(0, j0); j <= Math.min(D - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) if (Math.hypot(this.x0 + (i + 0.5) * S - x, this.z0 + (j + 0.5) * S - z) < q) this.b[j * W + i] = 1; };
    for (const [x, z, r] of World.block) ring(x, z, r + 5); for (const p of Ocean.Pet.palms()) ring(p.x + SHORE.OFF, p.z, 9);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = this.x0 + (i + 0.5) * S, z = this.z0 + (j + 0.5) * S; if (i < 1 || j < 1 || i > W - 2 || j > D - 2) this.b[k] = 1; Terra.at(x, z); let w = Terra.w; if (x < 1300 && Pond.e(x, z) > 0) { w = Pond.H; Terra.f = Pond.H - Math.min(26, Pond.e(x, z) * 85); } else if (x > 1700 && Terra.k !== 2) w = -SHORE.LIFT;
      const wet = Terra.k !== 2 && w - Terra.f > DEEP - 2; this.t[k] = wet ? this.WET : Terra.k === 2 ? (Terra.rail ? this.RAIL : this.DECK) : 0; this.y[k] = wet ? w : Terra.f; this.c[k] = wet ? 2.3 : w > Terra.f ? 1.35 : x < 1100 && Gmap.trail(x, z) > 0.45 ? 0.75 : 1;
      if (x > 1700) { const [u, v] = Terra.villa(x, z); if (u > Ocean.Villa.end && u < 146 && v > -60 && v < 70 && Terra.deck(u, v) === -1) this.b[k] = 1; }
      if (Math.abs(x - Home.cx) < 100 && Math.abs(z - Home.cz) < 100) { const [u, v] = Home.lc(x, z), [x0, z0, x1, z1] = World.rects[0]; if (u > x0 - 5 && u < x1 + 5 && v > z0 - 5 && v < z1 + 5 && Terra.k !== 2) this.b[k] = 1; }
    }
    // 走不到的小空隙也算擋住
    const see = new Uint8Array(n), s0 = this.free(-296, 90), q = [s0]; see[s0] = 1; while (q.length) { const k = q.pop(); for (const m of [k - 1, k + 1, k - W, k + W]) if (!see[m] && this.pass(k, m)) { see[m] = 1; q.push(m); } } for (let k = 0; k < n; k++) if (!see[k]) this.b[k] = 1; this.ready = true;
  },
  /* 從這一格到隔壁那一格過不過得去：高低差太多不行；有欄杆的地方不能翻過去；水裡只爬得上低的平台 */
  pass(a, b) {
    if (this.b[b]) return false; const p = this.t[a], q = this.t[b], d = Math.abs(this.y[a] - this.y[b]); if (p === q) return p === this.WET || d < 9; if (p === this.RAIL || q === this.RAIL) return p !== this.WET && q !== this.WET && d < 9 && (p === this.DECK || q === this.DECK || d < 4); return p === this.WET || q === this.WET ? d < 12 : d < 9;
  },
  line(ax, az, bx, bz, any) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 5), dry = this.t[this.k(ax, az)] !== 1 && this.t[this.k(bx, bz)] !== 1; let p = -1;
    for (let i = 0; i <= n; i++) { const k = this.k(lerp(ax, bx, i / n || 0), lerp(az, bz, i / n || 0)); if (k < 0 || this.b[k] || (dry && !any && this.t[k] === 1)) return false; if (p >= 0 && p !== k && !this.pass(p, k)) return false; p = k; } return true;
  },
  /* A* 找路，再把鋸齒拉直 */
  find(ax, az, bx, bz) {
    if (Math.hypot(bx - ax, bz - az) < 160 && this.line(ax, az, bx, bz)) return [[bx, bz]];
    const { W, c, gs, fr, id, cl } = this, s = this.free(ax, az), e = this.free(bx, bz), run = ++this.run; if (s < 0 || e < 0) return null; const ei = e % W, ej = (e / W) | 0, H = [], hz = (k) => { const u = Math.abs(k % W - ei), v = Math.abs(((k / W) | 0) - ej); return (Math.max(u, v) + 0.414 * Math.min(u, v)) * 0.9; };
    const up = (f, k) => { let i = H.length; H.push([f, k]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, k]; }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= H.length) break; if (j + 1 < H.length && H[j + 1][0] < H[j][0]) j++; if (H[j][0] >= l[0]) break; H[i] = H[j]; i = j; } H[i] = l; } return t[1]; };
    gs[s] = 0; fr[s] = -1; id[s] = run; up(hz(s), s); let hit = false;
    while (H.length) { const k = pop(); if (k === e) { hit = true; break; } if (cl[k] === run) continue; cl[k] = run;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const n = k + v * W + u; if (cl[n] === run) continue; if (u && v ? !(this.pass(k, k + u) && this.pass(k, k + v * W) && this.pass(k + u, n) && this.pass(k + v * W, n)) : !this.pass(k, n)) continue; const g = gs[k] + (u && v ? 1.414 : 1) * c[n]; if (id[n] === run && gs[n] <= g) continue; id[n] = run; gs[n] = g; fr[n] = k; up(g + hz(n), n); } }
    if (!hit) return null; const P = []; for (let k = e; k >= 0; k = fr[k]) P.push(this.at(k)); P.reverse(); const out = []; let [x, z] = this.ok(ax, az) ? [ax, az] : P[0], i = 0; if (!this.ok(ax, az)) out.push(P[0]);
    while (i < P.length - 1) { let j = i + 1; while (j + 1 < P.length && Math.hypot(P[j + 1][0] - x, P[j + 1][1] - z) < 90 && this.line(x, z, P[j + 1][0], P[j + 1][1])) j++; [x, z] = P[j]; out.push(P[j]); i = j; }
    if (this.ok(bx, bz) && out.length) out[out.length - 1] = [bx, bz]; else out.push([bx, bz]); return out;
  },
  /* 離 (x, z) 最近、站得下的地方 */
  clear(x, z) { if (this.ok(x, z)) return [x, z]; const k = this.free(x, z); return k < 0 ? null : this.at(k); },
  /* 畫面上點到的地方：先看是不是點在小屋的木頭地板上，再看地面和水面。回傳 [x, z] 或 null */
  aim(sx, sy) {
    if (!petEye(CAM.x)) { const f = Play.floor(sx, sy); return f.k === 'sky' ? null : [f.x, f.z]; }
    if (Ocean.CAM.q < 0 && Ocean.Pet.under()) return null; for (const y of [18.2, 12, 7.8]) { const p = Ocean.Pet.plane(sx, sy, y); if (!p) continue; const [u, v] = Terra.villa(p[0] + SHORE.OFF, p[2]); if (u > Ocean.Villa.end && u < 140 && v > -56 && v < 68) { const d = Terra.deck(u, v); if (d !== null && d > 0 && Math.abs(d * Ocean.Villa.K - y) < 3.4) return [p[0] + SHORE.OFF, p[2]]; } }
    const w = Ocean.Mouse.world(sx, sy); return w.t === 'surface' || w.t === 'land' ? [w.x + SHORE.OFF, w.z] : null;
  },
});
