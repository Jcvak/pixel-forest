/* ───────── 小動物造型 ─────────
   每隻動物是一副立體骨架加上膠囊體：x 往前、y 往上、l 往身體左右。
   依朝向與鏡頭仰角投影後直接光柵化成像素，所以能朝任何方向走，從側面、正面或正上方看都對；
   姿勢由連續參數控制，走路、坐下、低頭、轉頭、甩尾之間都能平順過渡 */
class Puppet {
  constructor(w, h) {
    Object.assign(this, { w, h, ox: w >> 1, oy: h - 4 }); const n = w * h;
    this.m = new Uint8Array(n); this.g = new Uint8Array(n); this.s = new Float32Array(n); this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.wz = null; this.fx = this.fy = 0;
    this.A = new Uint8Array(n * 4); this.B = new Uint8Array(n * 4); this.dirty = true; this.bb = [0, 0, w - 1, h - 1]; this.ub = this.bb; this.head = [4, 10, 0]; this.back = [0, 10, 0]; this.q = []; this.view(0);
  }
  /* 身體三軸在世界中的方向：heading 是地面上的朝向（0 向右、π/2 朝觀者）；roll 是飛行時的側傾 */
  view(a, roll = 0) { const c = Math.cos(a), s = Math.sin(a), k = Math.cos(roll), r = Math.sin(roll); this.basis([c, 0, s], [-s * r, k, c * r], [-s * k, -r, c * k]); }
  basis(ex, ey, el) { this.ex = ex; this.ey = ey; this.el = el; }
  begin(sc = 1, rot = 0, tx = 0, ty = 0) {
    { const [x0, y0, x1, y1] = this.bb, w = this.w; for (let y = y0; y <= y1; y++) { this.m.fill(0, y * w + x0, y * w + x1 + 1); this.g.fill(0, y * w + x0, y * w + x1 + 1); } this.lb = this.bb; this.bb = [w, this.h, -1, -1]; }
    this.gid = 0; this.flat = null; this.sc = sc; this.cut = -1e9; this.q.length = 0; const { ex: E, ey: U, el: L } = this, c = Math.cos(rot), s = Math.sin(rot);
    this.F = this.mk([E[0] * c + U[0] * s, E[1] * c + U[1] * s, E[2] * c + U[2] * s], [U[0] * c - E[0] * s, U[1] * c - E[1] * s, U[2] * c - E[2] * s], L, [E[0] * tx + U[0] * ty, E[1] * tx + U[1] * ty, E[2] * tx + U[2] * ty]); this.F0 = this.F; this.Ld = this.F.l[2];
  }
  /* 座標框：每軸在畫面上的（右、下、朝鏡頭）分量 */
  mk(X, Y, L, O) { const c = CAM.c, s = CAM.s, p = (v) => [v[0], v[2] * s - v[1] * c, v[2] * c + v[1] * s]; return { X, Y, L, O, x: p(X), y: p(Y), l: p(L), o: p(O) }; }
  /* 頭部等局部繞著某一點左右轉（yaw），也可以側傾 */
  frame(yaw, px, py, pl = 0) {
    const f = this.F0; if (!yaw) { this.F = f; return; } const c = Math.cos(yaw), s = Math.sin(yaw), X = f.X.map((v, i) => v * c + f.L[i] * s), L = f.L.map((v, i) => v * c - f.X[i] * s); this.F = this.mk(X, f.Y, L, f.O.map((v, i) => v + px * (f.X[i] - X[i]) + pl * (f.L[i] - L[i])));
  }
  unframe() { this.F = this.F0; }
  /* 身體座標 → 世界位移（未乘體型） */
  at(x, y, l = 0) { const f = this.F; return [0, 1, 2].map((i) => f.O[i] + x * f.X[i] + y * f.Y[i] + l * f.L[i]); }
  px(x, y, l) { const f = this.F, k = this.sc; return [this.ox + this.fx + (f.o[0] + x * f.x[0] + y * f.y[0] + l * f.l[0]) * k, this.oy + this.fy + (f.o[1] + x * f.x[1] + y * f.y[1] + l * f.l[1]) * k]; }
  dep(x, y, l) { const f = this.F; return f.o[2] + x * f.x[2] + y * f.y[2] + l * f.l[2] * 1.9; }
  /* 左右成對的部位：離鏡頭較遠的那一側畫暗一些 */
  side(sd) { return lerp(0.64, 1, clamp(0.5 + 0.62 * sd * this.Ld)); }
  /* 一組膠囊平滑融合成同一個形體：[x, y, 半徑, x, y, 半徑, 材質, l0, l1] */
  group(prims, o = {}) {
    const it = { t: 0, F: this.F, pr: [], o, key: 0 }; let d = 0;
    for (const q of prims) { const l0 = q[7] || 0, l1 = q[8] ?? l0, a = this.px(q[0], q[1], l0), b = this.px(q[3], q[4], l1), z = this.wz; it.pr.push([a[0], a[1], Math.max(0.45, q[2] * this.sc), b[0], b[1], Math.max(0.45, q[5] * this.sc), q[6], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, q, l0, l1, z ? this.at(q[0], q[1], l0)[2] : 0, z ? this.at(q[3], q[4], l1)[2] : 0]); d += this.dep(q[0], q[1], l0) + this.dep(q[3], q[4], l1); }
    if (this.flat && o.snap) for (const p of it.pr) for (const j of [0, 3]) [p[j], p[j + 1], p[j + 2]] = grid(p[j], p[j + 1], p[j + 2]);
    it.key = d / prims.length / 2 + (o.z ?? 0) + this.q.length * 1e-4; this.q.push(it); return it;
  }
  /* 點：眼睛、鼻頭、斑點。n 是表面朝向（背對鏡頭就不畫），on 指定貼在哪一塊形體上 */
  dot(x, y, m, s = 1, w = 1, h = 1, o = {}) { const f = this.F, l = o.l || 0; if (o.n && o.n[0] * f.x[2] + o.n[1] * f.y[2] + (o.n[2] || 0) * f.l[2] < (o.v ?? 0.12)) return; const p = this.px(x, y, l); this.q.push({ t: 1, x: Math.floor(p[0]), y: Math.floor(p[1]), m, s, w, h, free: o.free, wz: this.wz ? this.at(x, y, l)[2] + 1 : 0, key: (o.on ? o.on.key + 5e-4 : this.dep(x, y, l) + 0.4 + (o.z ?? 0)) + this.q.length * 1e-6 }); }
  line(x0, y0, x1, y1, m, s = 1, l0 = 0, l1 = l0, on) { const a = this.px(x0, y0, l0), b = this.px(x1, y1, l1); this.q.push({ t: 2, a, b, m, s, wz: this.wz ? this.at((x0 + x1) / 2, (y0 + y1) / 2, (l0 + l1) / 2)[2] : 0, key: on ? on.key + 5e-4 : (this.dep(x0, y0, l0) + this.dep(x1, y1, l1)) / 2 }); }
  grow(x0, y0, x1, y1) { const b = this.bb; if (x0 < b[0]) b[0] = x0; if (y0 < b[1]) b[1] = y0; if (x1 > b[2]) b[2] = x1; if (y1 > b[3]) b[3] = y1; }
  put(X, Y, m, s, free, z) { if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) return; const k = Y * this.w + X; if (!this.m[k]) { if (!free) return; this.grow(X, Y, X, Y); this.nx[k] = 0; this.ny[k] = -0.2; this.g[k] = 250; if (this.wz) this.wz[k] = z; } this.m[k] = m; this.s[k] = s; }
  ras(it) {
    const gid = ++this.gid, { F, pr, o } = it, wz = this.wz, cs = CAM.s, cc = CAM.c, flat = this.flat, k = o.k ?? 1.7, base = flat ? 2 : o.s ?? 1, fat = o.fat ?? (flat ? (o.snap ? -0.12 : -0.3) : 0.12), sc = this.sc, w = this.w; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of pr) { const R0 = Math.max(p[2], p[5]) + 1.5; x0 = Math.min(x0, p[0] - R0, p[3] - R0); x1 = Math.max(x1, p[0] + R0, p[3] + R0); y0 = Math.min(y0, p[1] - R0, p[4] - R0); y1 = Math.max(y1, p[1] + R0, p[4] + R0); }
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(this.h - 1, Math.ceil(y1)); if (x1 < x0 || y1 < y0) return; this.grow(x0, y0, x1, y1); const need = o.paint || this.cut > -1e8; if (flat) flat[gid] = o;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5; let sw = 0, nx = 0, ny = 0, bw = 0, b = null, bt = 0;
      for (const p of pr) { let t = p[7] > 1e-6 ? ((X - p[0]) * (p[3] - p[0]) + (Y - p[1]) * (p[4] - p[1])) / p[7] : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const vx = X - p[0] - (p[3] - p[0]) * t, vy = Y - p[1] - (p[4] - p[1]) * t, r = p[2] + (p[5] - p[2]) * t, d = Math.sqrt(vx * vx + vy * vy) - r; if (d > 2.2) continue; const q = Math.exp(-k * d); sw += q; nx += q * vx / r; ny += q * vy / r; if (q > bw) { bw = q; b = p; bt = t; } }
      if (sw <= 0 || -Math.log(sw) / k > fat) continue; nx /= sw; ny /= sw; let m = b[6], s = base;
      if (need) {
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), bx = nx * F.x[0] + ny * F.x[1] + nz * F.x[2], by = nx * F.y[0] + ny * F.y[1] + nz * F.y[2], bl = nx * F.l[0] + ny * F.l[1] + nz * F.l[2], q = b[8], r = (b[2] + (b[5] - b[2]) * bt) / sc, py = q[1] + (q[4] - q[1]) * bt + r * by; if (py < this.cut) continue;
        if (o.paint) { this.X = X; this.Y = Y; const v = o.paint(m, q[0] + (q[3] - q[0]) * bt + r * bx, py, bx, -by, b[9] + (b[10] - b[9]) * bt + r * bl, bl); if (Array.isArray(v)) { m = v[0]; s = flat ? v[1] : s * v[1]; } else m = v; if (!m) continue; }
      }
      const i = y * w + x; this.m[i] = m; this.nx[i] = nx; this.ny[i] = ny; this.s[i] = s; this.g[i] = gid; if (wz) wz[i] = b[11] + (b[12] - b[11]) * bt + (b[2] + (b[5] - b[2]) * bt) / sc * (ny * cs + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * cc);
    }
  }
  /* 由遠到近畫出所有部位，再收尾：輪廓壓暗、部位交界壓暗，讓小身體在草叢裡也讀得清楚 */
  finish(o = {}) {
    this.q.sort((a, b) => a.key - b.key); for (const it of this.q) { if (it.t === 0) this.ras(it); else if (it.t === 1) { for (let j = 0; j < it.h; j++) for (let i = 0; i < it.w; i++) this.put(it.x + i, it.y + j, it.m, it.s, it.free, it.wz); } else { const { a, b } = it, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.4) + 1; for (let i = 0; i <= n; i++) this.put(Math.floor(lerp(a[0], b[0], i / n)), Math.floor(lerp(a[1], b[1], i / n)), it.m, it.s, true, it.wz); } }
    if (this.flat) return this.ink(); const { w, h, m, g, s, A, B, wz } = this, ol = o.outline ?? 1, un = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], ub = un(this.bb, this.lb); this.ub = this.dirty ? un(this.ub, ub) : ub; // 還沒上傳的範圍要累加，不然舊姿勢會殘留
    for (let y = ub[1]; y <= ub[3]; y++) for (let x = ub[0]; x <= ub[2]; x++) {
      const i = y * w + x, k = i * 4, mt = m[i]; if (!mt) { A[k + 3] = 0; continue; }
      let q = s[i]; const L = x > 0 ? i - 1 : -1, R0 = x < w - 1 ? i + 1 : -1, U = y > 0 ? i - w : -1, D = y < h - 1 ? i + w : -1;
      if (mt !== M.eye && mt !== M.eyeShine && mt !== M.eyeGold) {
        const e = (j) => j < 0 || !m[j]; if (e(D)) q *= lerp(1, 0.56, ol); else if (e(L) || e(R0)) q *= lerp(1, 0.7, ol); else if (e(U)) q *= lerp(1, 0.92, ol);
        const f = (j) => j >= 0 && m[j] && g[j] > g[i] && g[j] < 250; if (f(D) || f(L) || f(R0) || f(U)) q *= 0.74;
      }
      let nx = this.nx[i], ny = this.ny[i]; const l = Math.hypot(nx, ny); if (l > 0.96) { nx *= 0.96 / l; ny *= 0.96 / l; }
      A[k] = mt; A[k + 1] = clamp(q / 1.25) * 255; A[k + 2] = wz ? clamp(Math.round(wz[i] * 4) + 128, 0, 255) : 0; A[k + 3] = 255; B[k] = (nx * 0.5 + 0.5) * 255; B[k + 1] = (ny * 0.5 + 0.5) * 255; B[k + 2] = 30; B[k + 3] = 128;
    }
    this.dirty = true;
  }
}
/* 對齊像素格：粗細取整數，線條才會一樣粗、階梯整齊 */
const grid = (x, y, r) => { const d = Math.max(2, Math.round(r * 2)), k = d % 2 ? 0.5 : 0; return [Math.round(x - k) + k, Math.round(y - k) + k, d / 2]; };
/* 兩段骨骼反向運動學：回傳膝關節位置 */
function ik(hx, hy, fx, fy, a, b, dir) { const dx = fx - hx, dy = fy - hy, d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 0.02, a + b - 0.02), t = Math.atan2(dy, dx) + dir * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)); return [hx + Math.cos(t) * a, hy + Math.sin(t) * a]; }
const rotV = (a, x, y) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
/* 步態：回傳腳的水平位移（-0.5..0.5）與抬起量 */
function gait(ph, off, duty) { const p = mod(ph + off, 1); if (p < duty) return [lerp(0.5, -0.5, p / duty), 0]; const q = (p - duty) / (1 - duty), e = q * q * (3 - 2 * q); return [lerp(-0.5, 0.5, e), Math.sin(PI * q)]; }
function kf(u, K) { u = mod(u, 1); for (let i = 0; i < K.length - 1; i++) if (u <= K[i + 1][0]) { const a = K[i], b = K[i + 1], t = (u - a[0]) / (b[0] - a[0]), e = t * t * (3 - 2 * t); return a.slice(1).map((v, j) => lerp(v, b[j + 1], e)); } return K[K.length - 1].slice(1); }
/* 成對的部位：sd = +1 左側、-1 右側 */
const PAIR = [-1, 1];

const DRAW = {
  /* ── 鹿（成鹿、幼鹿、公鹿） ── */
  deer(P, a) {
    P.begin(a.sc); const run = a.run || 0, mv = a.mv, gz = a.graze || 0, lie = a.lie || 0, F = a.fawn ? 1 : 0, S = Math.sin, C0 = Math.cos, yaw = a.yaw || 0, D = M.deer;
    const bob = mv * lerp(S(TAU * a.ph * 2) * 0.7, S(TAU * a.ph + 0.4) * 3, run) + S(a.t * 2.1) * 0.2 * (1 - mv), pit = run * S(TAU * a.ph + 1.2) * 0.13 - gz * 0.13;
    const by = lerp(33.2 - F * 1.2, 8, lie) + bob - gz * 1.4, C = [8.6 * C0(pit), by + 8.6 * S(pit)], H = [-9.8 * C0(pit), by + 0.8 - 9.8 * S(pit)];
    const stride = lerp(13, 27, run), lift = lerp(3.6, 8, run), duty = lerp(0.64, 0.42, run), off = run > 0.5 ? [0, 0.13, 0.52, 0.64] : [0.25, 0.75, 0, 0.5];
    const hf = [C[0] + 0.1, C[1] - 3.6], hh = [H[0] + 0.7, H[1] - 2.4];
    const leg = (hip, i, x0, u, l, dir) => {
      const sd = i % 2 ? -1 : 1, W = (i < 2 ? 2.6 : 3.1) * sd, s = P.side(sd), z = 7 * sd * P.Ld;
      if (lie > 0.5) { const sg = i < 2 ? 1 : -1; P.group([[hip[0], hip[1] - 1, 2.6, hip[0] + 5 * sg, 2.2, 1.7, D, W, W * 1.7], [hip[0] + 5 * sg, 2, 1.4, hip[0] - 1 * sg, 1.3, 1, D, W * 1.7, W * 1.9]], { s, k: 2, z: z * 0.6 }); return; }
      const [gx, gy] = gait(a.ph, off[i], duty), ft = [x0 + gx * stride * mv + (i < 2 ? gz * 1.5 * sd : 0), gy * lift * mv], k = ik(hip[0], hip[1], ft[0], ft[1] + 1.4, u, l, dir);
      P.group([[hip[0], hip[1], i < 2 ? 2.5 : 3.6, k[0], k[1], 1.35, D, W, W], [k[0], k[1], 1.3, ft[0], ft[1] + 1.6, 0.85, D, W, W * 0.9]], { s, k: 2.4, z }); P.group([[ft[0], ft[1] + 1, 0.95, ft[0] + 0.8, ft[1] + 0.6, 0.9, M.dark, W * 0.9]], { s, z });
    };
    leg(hf, 1, C[0] + 1.4, 13.4, 14.6, 1); leg(hf, 0, C[0] + 0.8, 13.4, 14.6, 1); leg(hh, 3, H[0], 14, 16.4, -1); leg(hh, 2, H[0] - 0.6, 14, 16.4, -1);
    const ta = -2.05 + (a.tail || 0) * 0.35 + (a.alert || 0) * 2.3, tb = [H[0] - 5.4, H[1] + 3.6], te = [tb[0] + C0(ta) * 5, tb[1] + S(ta) * 5];
    P.group([[tb[0], tb[1], 1.7, te[0], te[1], 0.9, D, 0, (a.tail || 0) * 1.8]], { z: -1, paint: (m, x, y, nx, ny) => ((a.alert || 0) > 0.4 || ny > 0.1 || nx < -0.4 ? M.cream : m) });
    const na = lerp(1.12, -1.02, gz) + (a.look || 0) * 0.08 + run * -0.24, nl = lerp(15.4, 21.5, gz) * (1 - F * 0.14), nb = [C[0] + 3.2, C[1] + 3.2], ns = S(yaw * 0.35) * nl * 0.32, ne = [nb[0] + C0(na) * nl, nb[1] + S(na) * nl], ha = lerp(-0.2, -1.36, gz) + (a.look || 0) * 0.16 + (a.munch || 0) * 0.05, hl = 7.8 - F * 1.6, nm = [lerp(nb[0], ne[0], 0.5), lerp(nb[1], ne[1], 0.5)];
    P.group([[H[0], H[1], 6.5, 0, by, 5.9, D], [0, by, 5.9, C[0], C[1], 6.7, D], [H[0] - 1.6, H[1] + 0.3, 6, H[0] + 2, H[1] - 1.8, 5.4, D], [nb[0] - 1, nb[1] - 1, 5, nm[0], nm[1], 3.6, D, 0, ns * 0.45]], { k: 1.3, paint: (m, x, y, nx, ny) => (y < by - 3.6 && x > -12 && x < 12 ? M.cream : x < H[0] - 4.2 && ny > -0.35 ? M.cream : m) });
    P.group([[nb[0], nb[1], 4.4, nm[0], nm[1], 3.6, D, 0, ns * 0.45], [nm[0], nm[1], 3.5, ne[0], ne[1], 2.7, D, ns * 0.45, ns]], { k: 1.5, z: 0.8 });
    if (F) for (let i = 0; i < 17; i++) { const sx = -13 + (i % 9) * 2.7 + (i > 8 ? 1.2 : 0), sy = i > 8 ? 1.2 : 3.8, w = Math.sqrt(38 - sy * sy); for (const sd of PAIR) P.dot(lerp(H[0], C[0], (sx + 13) / 22), lerp(H[1], C[1], (sx + 13) / 22) + sy - Math.abs(sx + 2) * 0.05, M.cream, 1.05, 1, 1, { l: w * sd, n: [0, sy / 6.2, w / 6.2 * sd], v: 0.2 }); }
    P.back = P.at(-3, by + 5.6);
    // 頭可以獨立左右轉
    P.frame(yaw, ne[0], ne[1], 0); const L = ns, he = [ne[0] + C0(ha) * hl, ne[1] + S(ha) * hl], hm = [ne[0] + C0(ha) * hl * 0.55, ne[1] + S(ha) * hl * 0.55]; P.head = P.at(he[0], he[1], L);
    for (const sd of PAIR) { const b = rotV(ha, -1.5, 2.1), ea = ha + 2.12 + (sd > 0 ? 0.16 : -0.2) + (a.ear || 0) * (sd > 0 ? 1 : -0.6) + run * 0.35, x = ne[0] + b[0], y = ne[1] + b[1], l = 6.6, c = C0(ea), s = S(ea), w = L + 1.6 * sd; P.group([[x, y, 0.9, x + c * l * 0.55, y + s * l * 0.55, 1.75, D, w, w + 2.1 * sd], [x + c * l * 0.55, y + s * l * 0.55, 1.75, x + c * l, y + s * l, 0.5, D, w + 2.1 * sd, w + 3.5 * sd]], { s: P.side(sd) * 0.98, k: 2.2, z: 1.4 * sd * P.Ld, paint: (m, X, Y, nx, ny, q, nl) => { const u = -(X - x) * s + (Y - y) * c; return nx > 0.3 - nl * sd * 0.25 && Math.abs(u) < 0.95 ? M.nose : m; } }); }
    if (a.antler) for (const sd of PAIR) { const o = rotV(ha, -0.2, 2.6), X = ne[0] + o[0], Y = ne[1] + o[1], T = (p) => { const v = rotV(ha + 0.2, p[0], p[1]); return [X + v[0], Y + v[1], L + sd * (1.1 + p[1] * 0.3)]; }, seg = (p, q, r0, r1) => { const u = T(p), v = T(q); return [u[0], u[1], r0, v[0], v[1], r1, M.mushTan, u[2], v[2]]; }; P.group([seg([0, 0], [-3.4, 6], 1, 0.85), seg([-3.4, 6], [-3.4, 12], 0.85, 0.7), seg([-3.4, 12], [0.6, 17.5], 0.7, 0.45), seg([-1, 2], [3.4, 5.4], 0.7, 0.45), seg([-3.5, 7.5], [1.6, 11], 0.7, 0.45), seg([-3.4, 12], [-6.4, 16], 0.65, 0.45)], { s: P.side(sd), k: 2.6, z: -0.5 }); }
    const hd = P.group([[ne[0], ne[1], 3.4, hm[0], hm[1], 2.5, D, L], [hm[0], hm[1], 2.4, he[0], he[1], 1.75, D, L]], { k: 1.9, z: 2, paint: (m, x, y) => { const u = (x - ne[0]) * C0(ha) + (y - ne[1]) * S(ha), v = -(x - ne[0]) * S(ha) + (y - ne[1]) * C0(ha); return u > hl + 0.3 ? M.dark : v < -1 ? M.cream : u > hl - 1.6 && v < 0.6 ? M.cream : m; } });
    const e = rotV(ha, 2.2, 0.95); for (const sd of PAIR) { const o = { l: L + 2.3 * sd, n: [0.42, 0.18, 0.9 * sd], on: hd, v: 0.2 }; if (a.blink) P.dot(ne[0] + e[0], ne[1] + e[1], M.chestnut, 0.5, 2, 1, o); else { P.dot(ne[0] + e[0], ne[1] + e[1], M.eye, 1, Math.abs(P.F.x[0]) > 0.6 ? 2 : 1, F || a.sc > 0.9 ? 2 : 1, o); P.dot(ne[0] + e[0], ne[1] + e[1], M.eyeShine, 1, 1, 1, o); } }
    P.unframe(); P.finish();
  },
  /* ── 狐狸 ── */
  fox(P, a) {
    const S = Math.sin, C0 = Math.cos, X = M.fox;
    if ((a.curl || 0) > 0.5) { // 蜷成一圈睡覺，尾巴蓋住鼻子
      P.begin(a.sc); const b = S(a.t * 1.3) * 0.35, pt = (u, r) => [C0(u) * r, S(u) * r], arc = (u0, u1, n, r, y, w0, w1, m) => Array.from({ length: n }, (_, i) => { const p = pt(lerp(u0, u1, i / n), r), q = pt(lerp(u0, u1, (i + 1) / n), r), k0 = lerp(w0, w1, i / n), k1 = lerp(w0, w1, (i + 1) / n); return [p[0], y(i / n), k0, q[0], y((i + 1) / n), k1, i === n - 1 && m ? m : X, p[1], q[1]]; });
      P.group(arc(3.5, 6.1, 4, 4.4, () => 4.6 + b * 0.5, 4.2 + b, 3.7 + b * 0.7), { k: 1.4 }); P.group(arc(3.1, 0.35, 5, 6.2, (t) => 3 - t * 0.6, 2.5, 1.5, M.cream), { k: 1.6, s: 1.04, z: 0.4 });
      const hd = P.group([[5, 5.6, 3, 6.4, 4.2, 2.1, X, -0.6, 2], [6.4, 4.1, 1.7, 6.6, 3, 0.9, X, 2, 4.4]], { k: 1.8, z: 1.6, paint: (m, x, y, nx, ny) => (ny > 0.15 ? M.cream : m) }); P.dot(6.6, 3.2, M.dark, 1, 1, 1, { l: 5, on: hd }); for (const sd of PAIR) { P.group([[4.2 + sd * 1.7, 7.4, 1.5, 3.8 + sd * 2, 11, 0.5, X, -1]], { k: 2.2, z: 1.8, paint: (m, x, y, nx, ny, l, nl) => (nl > 0.25 && y > 8 ? M.dark : m) }); P.dot(5.6 + sd * 1.4, 5.8, M.dark, 0.7, 2, 1, { l: 1.6, on: hd, n: [0.2, 0.5, 0.8] }); } P.head = P.at(6.6, 3.2, 5); P.finish(); return;
    }
    const run = a.run || 0, mv = a.mv, sit = a.sit || 0, sn = a.graze || 0, cr = a.crouch || 0, yaw = a.yaw || 0; P.begin(a.sc, a.pitch || 0, 0, a.lift || 0);
    const bob = mv * S(TAU * a.ph * 2) * lerp(0.5, 1.2, run) + S(a.t * 2.4) * 0.15 * (1 - mv), dn = cr * 4;
    const C = [lerp(7, 3.6, sit), lerp(13.6, 12.8, sit) + bob - dn - sn * 1.6], H = [lerp(-7.6, -4.8, sit), lerp(14, 5.8, sit) - bob * 0.6 - dn * 0.8];
    const stride = lerp(8.5, 17, run), lift = lerp(2.4, 4.4, run), duty = lerp(0.56, 0.42, run), off = run > 0.6 ? [0, 0.14, 0.5, 0.64] : [0, 0.5, 0.5, 0];
    const leg = (hip, i, x0, u, l, dir) => { const sd = i % 2 ? -1 : 1, W = (i < 2 ? 1.9 : 2.2) * sd, s = P.side(sd), z = 5 * sd * P.Ld; let gx, gy; if (a.air) { gx = i < 2 ? 4.5 * a.air : -4.5 * a.air; gy = i < 2 ? -1 : 1.5; } else { [gx, gy] = gait(a.ph, off[i], duty); gx *= stride * mv; gy *= lift * mv; } const ft = [x0 + gx, gy], k = ik(hip[0], hip[1], ft[0], ft[1] + 1, u, l, dir); P.group([[hip[0], hip[1], i < 2 ? 2 : 2.7, k[0], k[1], 1.25, X, W], [k[0], k[1], 1.2, ft[0], ft[1] + 1, 0.9, M.dark, W, W * 0.85], [ft[0], ft[1] + 0.8, 0.9, ft[0] + 1.3, ft[1] + 0.7, 0.75, M.dark, W * 0.85]], { s, k: 2.3, z }); };
    // 尾巴：有慣性的四節鏈，坐下時沿地面繞到身側
    const tb = [H[0] - 3.4, H[1] + 0.8, 0], T = [tb], tl = [5.2, 5.6, 5.2, 4.6]; let el = lerp(0.28 - run * 0.22, -0.75, sit), az = PI + (a.tail || 0) * 0.32;
    for (let i = 0; i < 4; i++) { const p = T[i]; el += lerp(-0.12, i < 1 ? 0.3 : 0.24, sit) + (a.tailV || 0) * 0.08 * i; az += sit * (i ? 0.72 : 0.2) + (a.tailV || 0) * 0.13 * i; const q = [p[0] + C0(az) * C0(el) * tl[i], p[1] - S(-el) * tl[i], p[2] - S(az) * C0(el) * tl[i]]; if (q[1] < 1.6) q[1] = 1.6; T.push(q); }
    P.group([0, 1, 2, 3].map((i) => [T[i][0], T[i][1], [1.5, 2.9, 3.3, 2.5][i], T[i + 1][0], T[i + 1][1], [2.9, 3.3, 2.7, 0.9][i], i === 3 ? M.cream : X, T[i][2], T[i + 1][2]]), { k: 1.6, s: 0.96, z: -0.5 });
    if (sit < 0.5) { leg([C[0] + 0.4, C[1] - 2.5], 1, C[0] + 0.8, 6.2, 6.2, 1); leg([C[0] + 0.4, C[1] - 2.5], 0, C[0] + 0.4, 6.2, 6.2, 1); leg([H[0] + 0.5, H[1] - 1.9], 3, H[0], 6.4, 7.4, -1); leg([H[0] + 0.5, H[1] - 1.9], 2, H[0] - 0.3, 6.4, 7.4, -1); }
    else for (const sd of PAIR) { const s = P.side(sd), z = 4 * sd * P.Ld; P.group([[H[0] + 0.6, H[1] - 0.6, 4.2, H[0] + 2.6, H[1] - 1.6, 3.2, X, 1.9 * sd]], { k: 1.5, s, z }); P.group([[H[0] - 1, 1, 1.1, H[0] + 5, 0.9, 1, M.dark, 3 * sd]], { s, z }); P.group([[C[0] + 0.4, C[1] - 2.6, 2, C[0] + 1, 4, 1.3, X, 1.7 * sd], [C[0] + 1, 4, 1.3, C[0] + 1.4, 1, 1, M.dark, 1.7 * sd], [C[0] + 1.4, 0.8, 0.9, C[0] + 2.8, 0.8, 0.8, M.dark, 1.7 * sd]], { k: 2.2, s, z: 1 + z }); }
    const na = lerp(0.72, -0.42, sn) + (a.look || 0) * 0.1 - run * 0.3 + sit * 0.42, nb = [C[0] + 2, C[1] + 1.4], ne = [nb[0] + C0(na) * 6.4, nb[1] + S(na) * 6.4], ha = lerp(-0.12, -0.7, sn) + (a.look || 0) * 0.14;
    P.group([[H[0], H[1], lerp(4.2, 5.2, sit), 0.5 - sit * 1.5, lerp(H[1], C[1], 0.5) + 0.2, 3.9, X], [0.5 - sit * 1.5, lerp(H[1], C[1], 0.5) + 0.2, 3.9, C[0], C[1], 4.5, X], [nb[0], nb[1], 3.8, ne[0], ne[1], 2.7, X]], { k: 1.4, paint: (m, x, y, nx, ny) => (x > C[0] + 1.6 && y < ne[1] - 1.6 && nx > 0.05 && ny > -0.45 ? M.cream : y < Math.min(H[1], C[1]) - 2.6 && x < C[0] && sit < 0.5 ? M.cream : m) });
    P.back = P.at(-1, H[1] + 4); P.frame(yaw, ne[0], ne[1], 0); const at = (x, y) => { const v = rotV(ha, x, y); return [ne[0] + 1 + v[0], ne[1] + 0.8 + v[1]]; }, er = (a.ear || 0) * 0.8, nz = at(8, -1.4); P.head = P.at(nz[0], nz[1], 0);
    const h1 = at(0, 0), h2 = at(3.4, -0.9), h3 = at(7.2, -1.9), ck = at(-0.6, -1.6), hd = P.group([[...h1, 3.4, ...h2, 2.3, X], [...h2, 2, ...h3, 0.95, X], [...ck, 2.6, ...h1, 2.6, X], [...at(0.4, -1), 2, ...at(0, -1), 2, X, -1.7, 1.7]], { k: 1.9, z: 1.6, paint: (m, x, y, nx, ny, l, nl) => { const v = -(x - h1[0]) * S(ha) + (y - h1[1]) * C0(ha), u = (x - h1[0]) * C0(ha) + (y - h1[1]) * S(ha); return v < -0.7 - u * 0.12 + Math.abs(nl) * 0.35 ? M.cream : m; } });
    for (const sd of PAIR) { const b = at(-1.7, 2), t = at(-1.9 - er * (sd > 0 ? 1 : 0.7), 7.7); P.group([[...b, 1.9, ...t, 0.45, X, 1.7 * sd, 2.7 * sd]], { s: P.side(sd), k: 2.2, z: 0.6 + 0.6 * sd * P.Ld, paint: (m, x, y, nx, ny) => { const v = -(x - b[0]) * S(ha) + (y - b[1]) * C0(ha); return v > 4.4 || (nx > 0.35 && v > 0.8) ? M.dark : m; } }); const e = at(2.5, 0.55), o = { l: 2 * sd, n: [0.45, 0.2, 0.85 * sd], on: hd, v: 0.2 }; if (a.blink) P.dot(e[0], e[1], M.dark, 0.8, 2, 1, o); else { P.dot(e[0], e[1], M.eyeGold, 0.85, 2, 1, o); P.dot(e[0], e[1], M.eye, 1, 1, 2, o); } }
    P.dot(nz[0], nz[1], M.dark, 1, 2, 1, { n: [1, 0.1, 0], on: hd, free: true, v: -0.35 }); P.unframe(); P.finish();
  },
  /* ── 兔子 ── */
  rabbit(P, a) {
    const S = Math.sin, C0 = Math.cos, hop = a.hop || 0, u = a.ph, up = a.up || 0, mt = a.mat, gz = a.graze || 0, yaw = a.yaw || 0, air = hop * Math.max(0, S(PI * clamp((u - 0.16) / 0.62))), pit = hop * kf(u, [[0, 0], [0.18, 0.34], [0.45, 0.05], [0.72, -0.3], [0.9, -0.06], [1, 0]])[0] + up * 0.62;
    P.begin(a.sc, 0, 0, air * (a.hh || 6)); const st = hop * kf(u, [[0, 0], [0.2, 1], [0.5, 1], [0.8, -0.3], [1, 0]])[0], br = S(a.t * 5) * 0.12 * (1 - hop);
    const c = C0(pit), s = S(pit), R2 = (x, y) => [x * c - (y - 4) * s - up * 1.6, x * s + (y - 4) * c + 4 + up * 1.2 + br];
    const hip = R2(-4 - st, 5.2), mid = R2(0, 6.2), ch = R2(3.7 + st * 1.2, 5.6 - gz * 1), nk = R2(5.4 + st * 1.2, 8.2 - gz * 2.6);
    const ha = lerp(-0.2, -0.75, gz) + (a.look || 0) * 0.14 + pit * 0.35 - up * 0.45, hd = [nk[0] + 1.3 + gz * 0.8, nk[1] + 2.6 - gz * 1.9], at = (x, y) => { const v = rotV(ha, x, y); return [hd[0] + v[0], hd[1] + v[1]]; };
    const hf = kf(u, [[0, -2.4, 0], [0.18, -5, 0.2], [0.34, -10, 1.6], [0.58, -5, 2.4], [0.8, 1.8, 0.4], [1, -2.4, 0]]), ff = kf(u, [[0, 4.6, 0], [0.18, 7, 3], [0.45, 10.4, 3], [0.7, 8.6, 0], [0.86, 5, 0], [1, 4.6, 0]]);
    const hx = lerp(-3, hf[0], hop) - up * 0.6, hy = hop * hf[1] - air * (a.hh || 6) * 0.35, fx = lerp(5, ff[0], hop), fy = hop * ff[1];
    const tl = R2(-8.4 - st, 5.6); P.group([[tl[0], tl[1] + (a.tail || 0) * 0.5, 2.1, tl[0] - 0.3, tl[1] + 0.6, 1.8, M.cream]]);
    P.group([[...hip, 5 - up * 0.3, ...mid, 4.2, mt], [...mid, 4.2, ...ch, 3.5, mt], [...ch, 3, ...nk, 2.5, mt], [...nk, 2.4, ...hd, 2.6, mt]], { k: 1.4, paint: (m, x, y, nx, ny) => (ny > 0.55 && x > hip[0] - 1 ? M.cream : up > 0.5 && nx > 0.35 && y < nk[1] ? M.cream : m) });
    for (const sd of PAIR) { const q = P.side(sd), z = 3 * sd * P.Ld; P.group([[hip[0] + 0.6, hip[1] - 0.6, 3.5, hx + 1.2, hy + 2.6, 2.3, mt, 2.1 * sd, 2.4 * sd]], { k: 1.6, s: q * 1.01, z }); P.group([[hx - 1.6, hy + 0.9, 1, hx + 3.6, hy + 0.75, 0.9, mt, 2.5 * sd, 2.7 * sd]], { s: q, z: z * 0.8 }); if (up > 0.5) { const p1 = R2(4.4, 3.6), p2 = R2(6.6, 2.4 + (a.groom || 0) * 2.4); P.group([[...p1, 1.2, ...p2, 0.8, mt, 1.7 * sd, 1 * sd]], { s: q * 0.98, z: 1 + z * 0.5 }); } else P.group([[ch[0] + 0.2, ch[1] - 1.8, 1.6, fx, fy + 0.9, 0.9, mt, 1.3 * sd], [fx, fy + 0.8, 0.8, fx + 0.9, fy + 0.7, 0.7, mt, 1.3 * sd]], { k: 2.4, s: q, z }); }
    P.back = P.at(0, 10); P.frame(yaw, nk[0], nk[1], 0); const n = at(5, -0.5); P.head = P.at(n[0], n[1], 0); const m2 = at(3, -0.9 - (a.munch || 0) * 0.25), hg = P.group([[...hd, 3.2, ...m2, 2.1, mt], [...at(0.4, -1.2), 2.2, ...m2, 1.7, mt]], { k: 1.9, z: 1.6, paint: (m, x, y) => { const v = -(x - hd[0]) * S(ha) + (y - hd[1]) * C0(ha), w = (x - hd[0]) * C0(ha) + (y - hd[1]) * S(ha); return w > 1.9 && v < -0.4 ? M.cream : v < -2 ? M.cream : m; } });
    for (const sd of PAIR) {
      const ea = ha + 1.72 + (sd > 0 ? 0.16 : -0.1) + (a.ear || 0) * (sd > 0 ? 1 : 0.7) + hop * 0.62, b = at(-0.8, 2), l = 7.6, e1 = [b[0] + C0(ea) * l * 0.5, b[1] + S(ea) * l * 0.5], ea2 = ea + (a.ear2 || 0) * 0.5, e2 = [e1[0] + C0(ea2) * l * 0.5, e1[1] + S(ea2) * l * 0.5];
      P.group([[...b, 1.05, ...e1, 1.35, mt, 1.1 * sd, 1.6 * sd], [...e1, 1.35, ...e2, 0.75, mt, 1.6 * sd, 2 * sd]], { s: P.side(sd), k: 2.4, z: 1 + sd * P.Ld, paint: (m, x, y, nx, ny, q, nl) => { const v = -(x - b[0]) * S(ea) + (y - b[1]) * C0(ea); return nx > 0.25 - nl * sd * 0.3 && Math.abs(v) < 0.95 ? M.nose : m; } });
      const e = at(1.4, 0.9), o = { l: 2.3 * sd, n: [0.3, 0.2, 0.9 * sd], on: hg, v: 0.18 }; if (a.blink) P.dot(e[0], e[1], M.dark, 0.7, 2, 1, o); else { P.dot(e[0], e[1] + 0.5 / a.sc, M.eye, 1, Math.abs(P.F.x[0]) > 0.5 ? 2 : 1, 2, o); P.dot(e[0], e[1] + 0.5 / a.sc, M.eyeShine, 1, 1, 1, o); }
    }
    P.dot(n[0], n[1], M.nose, 0.85, 1, 1, { on: hg, n: [1, 0.1, 0], v: -0.1 }); P.unframe(); P.finish();
  },
  /* ── 松鼠 ── */
  squirrel(P, a) {
    const S = Math.sin, C0 = Math.cos, run = a.mv, mt = M.squirrel, u = a.ph; P.begin(a.sc, a.rot || 0, 0, a.lift || 0); const tw = a.tail || 0, tv = a.tailV || 0;
    if (run > 0.5) {
      const st = S(TAU * u), by = 4.6 + Math.abs(C0(PI * u)) * 1.6, hip = [-3.4 - st * 0.7, by], ch = [3.2 + st * 0.7, by + 0.2], T = [[-6, by + 0.6, 0]]; for (let i = 0; i < 4; i++) { const an = PI - 0.32 + S(TAU * u - i * 0.9) * 0.3 + tw * 0.1, p = T[i]; T.push([p[0] + C0(an) * 3.9, p[1] + S(an) * 3.9, p[2] + S(TAU * u - i * 1.1) * 0.7 + tw * 0.6]); }
      P.group([0, 1, 2, 3].map((i) => [T[i][0], T[i][1], [1.3, 2.2, 2.7, 2.2][i], T[i + 1][0], T[i + 1][1], [2.2, 2.7, 2.3, 1][i], mt, T[i][2], T[i + 1][2]]), { k: 1.6, s: 0.96, z: -0.4 }); P.group([[...hip, 2.9, ...ch, 2.4, mt], [...ch, 2, ch[0] + 3, by + 1.7, 1.9, mt]], { k: 1.5, paint: (m, x, y, nx, ny) => (ny > 0.35 ? M.cream : m) });
      for (const sd of PAIR) for (const [o, h, x] of [[0, ch, ch[0] + 0.3], [0.5, hip, hip[0] - 0.2]]) { const [gx, gy] = gait(u, o + (sd > 0 ? 0 : 0.1), 0.4), W = (o ? 1.9 : 1.4) * sd; P.group([[h[0], h[1] - 1.2, o ? 1.6 : 1.3, x + gx * 8, gy * 2.4 + 0.8, 0.75, mt, W, W * 1.35]], { s: P.side(sd), z: 2 * sd * P.Ld }); }
      const hd = [ch[0] + 3.8, by + 2.1], hg = P.group([[...hd, 2.3, hd[0] + 2.3, hd[1] - 0.6, 1.3, mt]], { k: 1.9, z: 1, paint: (m, x, y, nx, ny) => (ny > 0.3 ? M.cream : m) }); P.head = P.at(hd[0] + 2, hd[1]); for (const sd of PAIR) { P.group([[hd[0] - 0.8, hd[1] + 1.5, 0.95, hd[0] - 1.4, hd[1] + 3.9, 0.45, mt, 1.2 * sd, 1.6 * sd]], { s: P.side(sd), z: 1 }); P.dot(hd[0] + 0.8, hd[1] + 0.8, M.eye, 1, 1, 1, { l: 1.8 * sd, n: [0.3, 0.3, 0.85 * sd], on: hg }); } P.dot(hd[0] + 3.5, hd[1] - 0.2, M.dark, 1, 1, 1, { on: hg, n: [1, 0, 0], v: -0.1 });
    } else {
      const br = S(a.t * 4.5) * 0.15, eat = a.eat || 0, lk = (a.look || 0) * 0.3, sw = tw * 0.5, T = [[-3.4, 2.2], [-6.6 - sw * 0.3, 5], [-7.4 - sw * 0.8, 9.4], [-5.6 - sw * 1.4, 13.4 + tv * 0.4], [-7.8 - sw * 2.2, 16 + tv * 0.8]], W = [0, 0, tw * 0.3, tw * 0.8, tw * 1.4];
      P.group([0, 1, 2, 3].map((i) => [...T[i], [1.6, 2.7, 3.1, 2.5][i], ...T[i + 1], [2.7, 3.1, 2.8, 1.1][i], mt, W[i], W[i + 1]]), { k: 1.5, s: 0.94, z: -0.6 });
      P.group([[-0.8, 3.6, 3.4 + br, 1.9, 7.4, 2.5, mt], [1.9, 7.4, 2.3, 3 + lk, 10, 2, mt]], { k: 1.4, paint: (m, x, y, nx, ny) => (nx > 0.32 && y < 9.4 ? M.cream : m) }); for (const sd of PAIR) { const s = P.side(sd), z = 2.4 * sd * P.Ld; P.group([[-0.4, 3, 2.4, 1.4, 2, 1.8, mt, 1.6 * sd]], { k: 1.6, s, z }); P.group([[-0.4, 0.9, 0.9, 3.4, 0.8, 0.8, mt, 1.9 * sd]], { s, z }); P.group([[2.4, 7.4, 1.1, a.nut ? 5.8 : 4.4, a.nut ? 8 + eat * 0.4 : 5, 0.75, mt, 1.7 * sd, (a.nut ? 1 : 1.3) * sd]], { k: 2.2, s, z: 1 + z * 0.5 }); }
      P.frame(a.yaw || 0, 3, 10, 0); const hd = [3.5 + lk, 11.3 + br - eat * 0.3], hg = P.group([[...hd, 2.6, hd[0] + 2.4, hd[1] - 0.8, 1.4, mt]], { k: 1.9, z: 1.4, paint: (m, x, y, nx, ny) => (ny > 0.3 && x > hd[0] ? M.cream : m) }); P.head = P.at(hd[0] + 3, hd[1], 0);
      for (const sd of PAIR) { P.group([[hd[0] - 0.7, hd[1] + 1.7, 1.05, hd[0] - 1 + (a.ear || 0), hd[1] + 4.5, 0.45, mt, 1.3 * sd, 1.8 * sd]], { s: P.side(sd), z: 1.2 }); const o = { l: 2 * sd, n: [0.35, 0.25, 0.85 * sd], on: hg }; if (a.blink) P.dot(hd[0] + 0.7, hd[1] + 0.5, M.dark, 0.7, 1, 1, o); else { P.dot(hd[0] + 0.7, hd[1] + 0.9, M.eye, 1, a.sc > 1.1 && Math.abs(P.F.x[0]) > 0.5 ? 2 : 1, 2, o); P.dot(hd[0] + 0.7, hd[1] + 0.9, M.eyeShine, 1, 1, 1, o); } }
      P.dot(hd[0] + 3.7, hd[1] - 0.4, M.dark, 1, 1, 1, { on: hg, n: [1, 0, 0], v: -0.1 }); P.unframe(); if (a.nut) { const nut = [6.7, 8.7 + eat * 0.4]; P.group([[nut[0], nut[1], 1.35, nut[0] + 0.2, nut[1] - 0.6, 1.2, M.chestnut]], { z: 2, paint: (m, x, y) => (y > nut[1] + 0.8 ? M.bark : m) }); }
    }
    P.finish();
  },
  /* ── 刺蝟 ── */
  hedgehog(P, a) {
    P.begin(a.sc); const S = Math.sin, cu = a.curl || 0, w = a.mv, b = Math.abs(S(TAU * a.ph)) * 0.5 * w + S(a.t * 3) * 0.12;
    const spine = (m, x, y, nx, ny, l) => { const h = hash2(Math.floor(x * 0.9 + y * 0.5 + 40), Math.floor(l * 1.1 + y * 0.8 + 40), 4); return h > 0.64 ? [M.spine, 1.5] : h < 0.26 ? [M.spine, 0.62] : m; }, quill = (cx, cy, rx, ry, rl, n, lo) => { for (let i = 0; i < n; i++) { const v = lo + (1 - lo) * (i + 0.5) / n, r = Math.sqrt(Math.max(0, 1 - v * v)), t = i * 2.39996; P.dot(cx + C1(t) * r * rx, cy + v * ry, M.spine, 1.32, 1, 1, { l: S(t) * r * rl, n: [C1(t) * r, v, S(t) * r], v: -0.12, free: true }); } }; function C1(t) { return Math.cos(t); }
    if (cu > 0.5) { P.group([[-0.6, 5 + b, 5.3, 0.8, 4.9 + b, 5.2, M.spine]], { paint: spine }); quill(0, 5 + b, 6.6, 6.2, 6.4, 44, -0.6); P.group([[4, 2.6, 1.5, 4.6, 2.4, 1.1, M.rabbit]], { s: 0.8, z: 1.5 }); P.head = P.at(5, 3); P.finish(); return; }
    for (const [x, o, sd] of [[-3.2, 0, 1], [-3.2, 0.5, -1], [3, 0.5, 1], [3, 0, -1]]) { const [gx, gy] = gait(a.ph, o, 0.6); P.group([[x, 2.4, 1.2, x + gx * 3 * w, gy * 1.2 * w + 0.8, 0.85, M.rabbit, 2.2 * sd, 2.5 * sd]], { s: P.side(sd) * 0.9 }); }
    P.group([[-3.6, 4.6 + b, 4.3, 1.4, 5 + b, 4.6, M.spine], [1.4, 5 + b, 4.6, 4.2, 4.6 + b, 3.4, M.spine]], { k: 1.5, paint: (m, x, y, nx, ny, l) => (y < 1.4 ? M.rabbit : spine(m, x, y, nx, ny, l)) }); quill(0.2, 4.2 + b, 7.8, 6, 5.6, 40, 0.02);
    P.frame(a.yaw || 0, 4, 4, 0); const hy = 3.2 + b * 0.5 - (a.graze || 0) * 0.9, sf = (a.look || 0) * 0.3, hd = P.group([[5, hy + 0.3, 2.5, 7.4 + sf, hy - 0.3, 1.6, M.cream], [7.4 + sf, hy - 0.4, 1.4, 9.8 + sf, hy - 0.9, 0.7, M.cream]], { k: 1.8, s: 0.94, z: 0.5, paint: (m, x, y) => (y > hy + 0.6 ? M.rabbit : m) }); P.head = P.at(10, hy, 0);
    for (const sd of PAIR) { P.group([[4.8, hy + 2.2, 0.9, 5, hy + 2.6, 0.8, M.rabbit, 1.6 * sd]], { s: 0.9 * P.side(sd), z: 1 }); if (!a.blink) P.dot(6.8 + sf, hy + 0.9, M.eye, 1, 1, 1, { l: 1.5 * sd, n: [0.4, 0.4, 0.8 * sd], on: hd }); } P.dot(10.3 + sf, hy - 0.5, M.dark, 1, 2, 2, { on: hd, free: true, n: [1, 0.2, 0], v: -0.4 }); P.unframe(); P.finish();
  },
  /* ── 鴨子（游泳時水線以下不畫） ── */
  duck(P, a) {
    const S = Math.sin, kid = a.kind === 'duckling', hen = a.kind === 'hen', bM = kid ? M.yellow : hen ? M.spine : M.duckGrey, hM = kid ? M.yellow : hen ? M.spine : M.drake, cM = kid ? M.yellow : hen ? M.owl : M.chestnut, sw = a.swim ?? 1;
    if ((a.dab || 0) > 0.5) { P.begin(a.sc); P.cut = 0.6; const w = S(a.t * 9) * 0.5; P.group([[2 + w * 0.4, -1, 3.4, 0.4 + w * 0.5, 3.4, 3, bM], [0.4 + w * 0.5, 3.4, 2.8, -0.8 + w, 7, 1.4, bM]], { k: 1.5, paint: (m, x, y) => (y > 5.6 && !kid ? M.cream : m) }); for (const sd of PAIR) P.group([[2.6, 1.6, 0.8, 4.4 + S(a.t * 14 + sd) * 1.2, 2.6, 0.8, M.beak, 2 * sd, 2.6 * sd]]); P.finish(); return; }
    P.begin(a.sc, (a.tilt || 0), 0, sw ? 0 : 3.4); if (sw) P.cut = 0.7; const b = S(a.t * 2 + 1) * 0.15, fl = a.flap || 0, dn = a.graze || 0;
    if (!sw) for (const sd of PAIR) { const [gx, gy] = gait(a.ph, sd > 0 ? 0 : 0.5, 0.6), fx = 0.4 + gx * 4 * a.mv, fy = -3.4 + gy * 1.6 * a.mv; P.group([[0.4, 0.6, 0.6, fx, fy + 0.7, 0.6, M.beak, 1.5 * sd], [fx, fy + 0.6, 0.6, fx + 1.8, fy + 0.5, 0.75, M.beak, 1.5 * sd, 1.8 * sd]], { s: P.side(sd) }); }
    P.group([[-5.4, 2.6, 2.4, -8.6, 4.4 + (a.tail || 0) * 0.5, 0.8, kid || hen ? bM : M.cream, 0, (a.tail || 0) * 0.8]], { s: 0.95 }); if (a.kind === 'drake') P.group([[-7, 5, 0.6, -7.6, 6.2, 0.45, M.dark]]);
    const sl = a.sleep || 0, nx0 = 4.6 + dn * 1, hd = [lerp(6 + (a.look || 0) * 0.4 + dn * 2, 0.8, sl), lerp((kid ? 7.2 : 9.4) + b + S(TAU * a.ph) * 0.25 * a.mv - dn * 3.4, 6.2 + b, sl)], hs = hen ? (m, x, y, nx, ny, l) => (hash2(Math.floor(x * 0.9 + 30), Math.floor(l * 0.9 + y * 0.6 + 30), 7) > 0.66 ? [m, 1.38] : m) : undefined;
    P.group([[-4.4, 2.6, 3.3, 1, 2.2, 3.7, bM], [1, 2.2, 3.7, 4, 2.8, 3.2, cM]], { k: 1.4, paint: hs });
    for (const sd of PAIR) if (fl > 0.05) { const w = S(a.t * 22), ty = 5 + w * 6 * fl; P.group([[-0.4, 4.4, 1.8, -1.6, lerp(4.4, ty, 0.5), 2, bM, 2 * sd, 5.4 * sd], [-1.6, lerp(4.4, ty, 0.5), 1.9, -3.4, ty, 1, bM, 5.4 * sd, 10 * sd]], { s: 1.05 * P.side(sd), z: 1 }); } else P.group([[-3.8, 4, 1.8, 1, 3.6, 2, bM, 2 * sd, 2.5 * sd]], { s: 1.12 * lerp(0.8, 1, P.side(sd)), k: 1.6, z: 1 + sd * P.Ld, paint: (m, x, y, nx, ny, l, nl) => (!kid && x < -0.6 && x > -3 && nl * sd > 0.55 ? M.blue : hs ? hs(m, x, y, nx, ny, l) : m) });
    P.back = P.at(-1, 6); const wh = lerp(3.6, hd[1], 0.42); P.group([[nx0, 3.6, 2, lerp(nx0, hd[0], 0.6), lerp(3.6, hd[1], 0.6), 1.7, cM], [lerp(nx0, hd[0], 0.55), lerp(3.6, hd[1], 0.55), 1.6, ...hd, 1.8, hM]], { k: 1.8, z: 0.5, paint: (m, x, y) => (a.kind === 'drake' && Math.abs(y - wh) < 0.6 ? M.white : m) });
    P.frame(a.yaw || 0, hd[0], hd[1], 0); P.head = P.at(hd[0] + 4, hd[1] - 1, 0); const hg = P.group([[...hd, kid ? 2.1 : 2.4, hd[0] + 1, hd[1] - 0.3, kid ? 1.8 : 2, hM]], { k: 1.8, z: 1.2 }), q = (a.quack || 0) * 0.8, bs = sl > 0.5 ? -1 : 1;
    if (bs < 0) P.group([[hd[0] - 1.8, hd[1] - 0.9, 0.9, hd[0] - 3.4, hd[1] - 1.7, 0.6, M.beak]], { s: 0.9, z: 1.6 }); else { P.group([[hd[0] + 2.2, hd[1] - 0.6, 1, hd[0] + 4.6, hd[1] - 1 + q * 0.4, 0.8, M.beak]], { z: 1.4 }); if (q > 0.2) P.group([[hd[0] + 2, hd[1] - 1.4, 0.7, hd[0] + 4, hd[1] - 1.8 - q, 0.5, M.beak]], { s: 0.8, z: 1.2 }); }
    for (const sd of PAIR) { const o = { l: 1.7 * sd, n: [0.35 * bs, 0.3, 0.85 * sd], on: hg }; if (a.blink) P.dot(hd[0] + 0.9 * bs, hd[1] + 0.7, M.dark, 1, 1, 1, o); else { P.dot(hd[0] + 0.9 * bs, hd[1] + 0.9, M.eye, 1, 1, 1, o); if (!kid) P.dot(hd[0] + 0.3 * bs, hd[1] + 1.2, M.eyeShine, 0.8, 1, 1, o); } } P.unframe(); P.finish();
  },
  /* ── 青蛙 ── */
  frog(P, a) {
    const S = Math.sin, j = a.jump || 0, G = M.frog; P.begin(a.sc, j * 0.5, 0, a.lift || 0); const b = S(a.t * 3) * 0.12, th = a.croak || 0;
    for (const sd of PAIR) { const s = P.side(sd), z = 1.6 * sd * P.Ld; if (j > 0.4) { P.group([[-2.4, 3, 1.3, -6, 1.6, 0.9, G, 1.8 * sd, 2.6 * sd], [-6, 1.6, 0.9, -9, 0.2, 0.6, G, 2.6 * sd, 2.2 * sd]], { k: 2, s, z }); P.group([[3, 2.6, 0.8, 5.6, 1.4, 0.6, G, 1.6 * sd, 2.4 * sd]], { s: 0.9 * s }); } else { P.group([[-3, 2.2, 1.9, -0.2, 1.7, 1.3, G, 2.2 * sd, 3.4 * sd]], { s: 0.94 * s, z }); P.group([[-2.4, 0.6, 0.75, 1, 0.5, 0.7, G, 2.8 * sd, 3.8 * sd]], { s: 0.95 * s, z }); P.group([[2.4, 2.4, 0.9, 3, 0.5, 0.65, G, 1.9 * sd, 2.7 * sd]], { s, z }); } }
    if (th > 0.05) P.group([[3.6, 2.8 + b, 1 + th * 1.7, 3.9, 2.9 + b, 0.9 + th * 1.6, M.cream]], { s: 1.05, z: 0.6 });
    const bd = P.group([[-2.2, 2.7 + b, 2.3, 1.8, 3.6 + b, 2.3, G], [1.8, 3.6 + b, 2.1, 3.6, 4 + b, 1.6, G], [2.3, 3.6 + b, 1.6, 2.4, 3.6 + b, 1.6, G, -1.1, 1.1]], { k: 1.8, paint: (m, x, y, nx, ny, l) => (ny > 0.4 && x > 0 ? M.cream : hash2(Math.floor(x * 0.8 + 20), Math.floor(l * 0.9 + 20), 3) > 0.72 && ny < 0 ? [M.leafC, 1.2] : m) }); P.head = P.at(5, 4);
    for (const sd of PAIR) { const e = P.group([[2.3, 5.1 + b, 1.1, 2.5, 5.3 + b, 1.1, G, 1.5 * sd]], { z: 1.2 }), o = { l: 2.1 * sd, n: [0.4, 0.5, 0.75 * sd], on: e }; if (a.blink) P.dot(2.8, 5.6 + b, M.leafC, 1, 2, 1, o); else { P.dot(2.7, 5.6 + b, M.eyeGold, 0.9, 2, 1, o); P.dot(3.1, 5.6 + b, M.eye, 1, 1, 1, o); } } P.dot(4.9, 4.3 + b, M.leafC, 0.6, 1, 1, { on: bd, n: [1, 0, 0] }); P.finish({ outline: 0.8 });
  },
  /* ── 小鳥：站立、啄食、飛行 ── */
  bird(P, a) {
    const S = Math.sin, K = BIRDS[a.kind], [bk, bl, wg] = K; P.begin(a.sc, a.tilt || 0, 0, a.lift || 0);
    if (a.fly) {
      const w = S(TAU * a.ph), gl = a.glide || 0, up = lerp(w, 0.2, gl), y = up * 7, x = -1 - Math.abs(up) * 1.2;
      for (const sd of PAIR) P.group([[0.8, 4.6, 1.5, x, 4.6 + y * 0.5, 1.7, wg, 1 * sd, 4.2 * sd], [x, 4.6 + y * 0.5, 1.6, x - 2, 4.6 + y, 0.7, wg, 4.2 * sd, (8.4 - Math.abs(up) * 2) * sd]], { s: 1.05 * P.side(sd), k: 2, z: 0.4 });
      P.group([[-3.4, 3.8, 1, -7.4, 3.6 + (a.tail || 0) * 0.4, 0.8, wg], [-3.4, 3.8, 1, -7.2, 3.6, 0.6, wg, 0, 1.2], [-3.4, 3.8, 1, -7.2, 3.6, 0.6, wg, 0, -1.2]], { k: 2 }); const bd = P.group([[-2, 4, 2, 2, 4.4, 2, bk], [2, 4.6, 1.7, 3.8, 5.2, 1.8, bk]], { k: 1.8, paint: (m, x, q, nx, ny) => (ny > 0.15 ? bl : m) }); P.group([[5.6, 5, 0.6, 6.8, 4.8, 0.45, M.beak]]); for (const sd of PAIR) P.dot(4.5, 5.7, M.eye, 1, 1, 1, { l: 1.3 * sd, n: [0.3, 0.3, 0.85 * sd], on: bd }); P.head = P.at(6, 5); P.finish({ outline: 0.75 }); return;
    }
    const pk = a.peck || 0, b = S(a.t * 5) * 0.1, rt = -pk * 0.95, c = Math.cos(rt), s = S(rt), T = (x, y) => [x * c - (y - 3) * s, x * s + (y - 3) * c + 3 + b], g = (l) => l.map((q) => { const u = T(q[0], q[1]), v = T(q[3], q[4]); return [u[0], u[1], q[2], v[0], v[1], q[5], q[6], q[7], q[8]]; }), pf = a.puff || 0;
    for (const sd of PAIR) { P.line(0.1, 1.8, 0, 0.4, M.beak, 0.8, 0.9 * sd, 1 * sd); P.dot(0.9, 0.3, M.beak, 0.8, 1, 1, { l: 1 * sd, free: true, z: -0.5 }); } P.group(g([[-3, 3.6, 1.1, -7.6, 2.6 + (a.tail || 0) * 1.4, 0.8, wg]]), { s: 0.9 });
    P.group(g([[-1.6, 3.9, 2.7 + pf, 1.3, 4.6, 2.6 + pf, bk]]), { k: 1.7, paint: (m, x, y, nx, ny) => (nx * 0.7 + ny * 0.6 > 0.14 ? bl : m) }); for (const sd of PAIR) P.group(g([[-2.6, 4.6, 1.4, 0.6, 4.7, 1.5, wg, 1.7 * sd, 1.8 * sd], [-2.8, 4.4, 1.2, -5, 3.4, 0.6, wg, 1.7 * sd, 0.9 * sd]]), { k: 2, s: 1.05 * lerp(0.85, 1, P.side(sd)), z: 0.4 + sd * P.Ld });
    const hy = a.yaw || 0, n0 = T(1.6, 5.6); P.frame(hy, n0[0], n0[1], 0); const hg = P.group(g([[1.6, 5.4, 2, 2.4, 7.2, 2.2, bk]]), { z: 0.9, paint: (m, x, y, nx, ny) => (K[4] && y > 8.2 + b && !pk ? K[4] : K[3] === 'mask' && nx > -0.05 && ny > -0.55 ? bl : nx * 0.7 + ny * 0.6 > 0.3 ? bl : m) });
    const h = T(4.6, 7), h2 = T(6.1, 6.7); P.head = P.at(h[0], h[1], 0); P.group([[...h, 0.65, ...h2, 0.45, M.beak]], { z: 0.9 }); if (a.sing) { const q = T(5.6, 6); P.dot(q[0], q[1], M.beak, 0.7, 1, 1, { free: true, z: 1 }); } const e = T(3, 7.9); for (const sd of PAIR) P.dot(e[0], e[1], a.blink ? M.dark : M.eye, 1, 1, 1, { l: 1.7 * sd, n: [0.4, 0.2, 0.85 * sd], on: hg }); P.unframe(); P.finish({ outline: 0.8 });
  },
  /* ── 錦鯉：從上面看有花紋與胸鰭，尾巴左右擺 ── */
  koi(P, a) {
    P.begin(a.sc, a.rot || 0); const w = Math.sin(a.t * (a.wag ?? 26)) * (a.wa ?? 1.3), c = a.col, id = a.id, spot = (m, x, y, nx, ny, l) => { if (ny > 0.45) return M.cream; if (id === 1) return m; const h = vnoise(x * 0.34 + 9, l * 0.3 + 9, id * 7 + 3); return h > 0.52 ? M.white : m; };
    P.group([[-6.2, 0.2, 0.9, -9.6, 1.4, 0.7, M.white, w, w * 1.9 + 1.5], [-6.2, 0.2, 0.9, -9.6, -0.6, 0.7, id === 1 ? c : M.white, w, w * 1.9 - 1.5]], { k: 2.2, s: 0.95 }); P.group([[4, 0, 2, -1, 0.2, 2.6, c, 0, 0], [-1, 0.2, 2.5, -6.4, 0.2, 0.9, c, 0, w]], { k: 1.6, paint: spot }); P.group([[0.6, 2.4, 0.6, -2.8, 2.8, 0.4, c]], { s: 0.86 });
    for (const sd of PAIR) { const f = Math.sin(a.t * 3 + sd) * 0.5; P.group([[2, -0.8, 0.7, 0.4 + f, -1, 0.9, M.white, 1.8 * sd, 4.4 * sd]], { s: 0.9 }); P.dot(4.6, 0.9, M.eye, 1, 1, 1, { l: 1.6 * sd, n: [0.3, 0.3, 0.85 * sd] }); } P.finish({ outline: 0.6 });
  },
  /* ── 蜻蜓 ── */
  dragonfly(P, a) { P.begin(a.sc); const f = Math.sin(a.t * 60) > 0 ? 1.5 : -0.7; for (const sd of PAIR) for (const [x, l] of [[1.6, 6.4], [0.2, 5.8]]) P.line(x, 1, x - (x > 1 ? -1 : 1.4), 1 + f, M.ice, 1.05, 0.7 * sd, l * sd); P.group([[2.4, 0.8, 0.9, 0.4, 0.8, 0.8, a.col], [0.4, 0.8, 0.6, -6.6, 0.4, 0.45, a.col]], { k: 3, z: 0.5 }); P.group([[3.4, 0.9, 0.85, 3.6, 0.9, 0.8, a.col]], { s: 1.2, z: 0.6 }); P.finish({ outline: 0 }); },
  /* ── 雁：伸直脖子、長翼慢拍 ── */
  goose(P, a) {
    const S = Math.sin; P.begin(a.sc); const up = lerp(S(TAU * a.ph), 0.1, a.glide || 0), y1 = 6 + up * 4.2, y2 = 5.6 + up * 8.6;
    for (const sd of PAIR) P.group([[1.6, 6, 2.3, -0.4, y1, 2.6, M.spine, 1.6 * sd, 7.6 * sd], [-0.4, y1, 2.4, -3, y2, 0.9, M.spine, 7.6 * sd, 15.6 * sd]], { k: 1.7, s: 1.08 * lerp(0.86, 1, P.side(sd)), z: 0.3, paint: (m, x, y, nx, ny, l) => (Math.abs(l) > 12 || x < -2.6 - Math.abs(l) * 0.05 ? M.dark : Math.floor(Math.abs(l) * 0.55) % 2 ? [m, 0.84] : m) });
    P.group([[3.2, 6, 2.8, -4, 5.6, 2.3, M.owl], [-4, 5.6, 2.1, -8, 5.6, 1.3, M.owl]], { k: 1.5, paint: (m, x, y, nx, ny) => (x < -7.4 ? M.dark : x < -5.4 || ny > 0.4 ? M.cream : m) }); P.group([[4.8, 6.4, 1.8, 10.6, 7, 1.15, M.dark]], { s: 1.2 });
    P.group([[11, 7.2, 1.5, 12.2, 7.1, 1.2, M.dark]], { s: 1.2, z: 0.4, paint: (m, x, y, nx, ny, l, nl) => (Math.abs(nl) > 0.35 && x < 12 ? M.cream : m) }); P.group([[13.2, 6.9, 0.7, 14.6, 6.7, 0.5, M.dark]], { s: 0.9 }); P.head = P.at(13, 7); P.finish({ outline: 0.7 });
  },
  /* ── 貓頭鷹：x 是牠面對的方向 ── */
  owl(P, a) {
    const S = Math.sin; P.begin(a.sc); const face = (cx, hy) => {
      P.frame(clamp(a.yaw || 0, -2.4, 2.4), 0, hy, 0); const disc = (m, x, y, nx, ny, l) => { const r = Math.min(Math.hypot(l - 2, y - hy + 0.3), Math.hypot(l + 2, y - hy + 0.3)); return nx > 0.3 && r < 2.35 ? (r > 1.95 ? [M.cream, 0.8] : M.cream) : m; }, hd = P.group([[cx, hy, 3.9, cx, hy, 3.9, M.owl, -1.6, 1.6]], { s: 0.97, z: 1.2, k: 1.5, paint: disc });
      for (const sd of PAIR) { P.group([[cx - 0.4, hy + 2.6, 1.5, cx - 0.2, hy + 6.4, 0.45, M.owl, 2 * sd, 4.4 * sd]], { s: 0.88, z: 1 }); if (P.F.x[2] + P.F.l[2] * sd * 0.35 > 0.02) { if (a.blink) P.line(cx + 3.7, hy, cx + 3.7, hy, M.dark, 0.8, 1.2 * sd, 3 * sd, hd); else { const e = P.group([[cx + 2.7, hy, 1.35, cx + 2.7, hy, 1.35, M.eyeGold, 2.1 * sd]], { z: 1.9 }); P.dot(cx + 4, hy + 0.35, M.eye, 1, a.sc > 1.05 && P.F.x[2] > 0.6 ? 2 : 1, 2, { l: 2.1 * sd, on: e }); } } }
      P.group([[cx + 3.4, hy - 1.2, 0.8, cx + 4.3, hy - 2.1, 0.5, M.beak]], { z: 1.4 }); P.head = P.at(cx + 4, hy, 0); P.unframe();
    };
    if (a.fly) { const w = S(TAU * a.ph), up = lerp(w, 0.12, a.glide || 0); for (const sd of PAIR) P.group([[1, 8.5, 2.6, -0.4, 8.5 + up * 5, 3, M.owl, 2.5 * sd, 9 * sd], [-0.4, 8.5 + up * 5, 2.8, -2, 8 + up * 10, 1.1, M.owl, 9 * sd, 17 * sd]], { k: 1.6, s: 0.92, paint: (m, x, y, nx, ny, l) => (ny > 0.3 ? M.cream : Math.floor(Math.abs(l) * 0.7) % 3 === 0 ? [m, 0.72] : m) }); P.group([[2, 9, 3.8, -4.4, 7.2, 2.6, M.owl], [-4.4, 7.2, 2.4, -9, 6.6, 1.8, M.owl]], { paint: (m, x, y, nx, ny) => (ny > 0.2 ? M.cream : Math.floor(x * 0.8 + 30) % 3 === 0 ? [m, 0.8] : m) }); face(3.6, 10.4); P.finish(); return; }
    const b = S(a.t * 1.7) * 0.2; for (const sd of PAIR) P.group([[0.6, 1.6, 1, 1, 0.5, 0.8, M.beak, 1.6 * sd]], { k: 3 });
    P.group([[-0.6, 5.4, 4.4, 0.2, 9.6 + b, 4.6, M.owl], [-2, 5, 2.6, -4.4, 0.6, 1.4, M.owl]], { paint: (m, x, y, nx, ny, l, nl) => (nx > 0.42 ? (Math.floor(y * 0.9) % 2 === 0 && Math.abs(mod(l * 1.1 + Math.floor(y * 0.9), 2)) < 0.9 ? [M.chestnut, 0.95] : M.cream) : Math.floor(y * 0.7 + 9) % 2 && Math.abs(nl) < 0.6 ? [m, 0.84] : m) });
    for (const sd of PAIR) P.group([[0.4, 10 + b, 1.9, -1.4, 4.2, 1.3, M.owl, 4 * sd, 4.4 * sd]], { s: 0.86, z: 0.6, paint: (m, x, y) => (Math.floor(y) % 3 === 0 ? [m, 1.35] : m) }); face(0.4, 14.2 + b + (a.bobY || 0)); P.back = P.at(0, 18); P.finish();
  },
};
/* 背、腹、翼（、花紋、頭頂） */
const BIRDS = { robin: [M.rabbitGrey, M.leafOrange, M.barkDark, 'mask'], tit: [M.leafC, M.yellow, M.blue, '', M.dark], blue: [M.blue, M.cream, M.blue, ''], sparrow: [M.squirrel, M.cream, M.chestnut, ''], red: [M.red, M.red, M.chestnut, '', M.red], finch: [M.yellow, M.yellow, M.dark, ''] };
