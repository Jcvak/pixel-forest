/* ───────── 立體造型與骨架 ─────────
   每種生物是一個有骨架的網格：身體由一圈圈截面放樣而成，鰭與翅膀是薄片，觸手與腳是細管。
   骨架的姿勢每一幀都重新計算，在顯示卡上帶動網格，再照像素格與色階畫出來 */

const ASSETS = []; // 各種造型的建造函式，開機時依序執行

/* ── 皮膚圖集：r 是色階編號，g 是明暗（128 為正常），b 是自發光，a 是不透明度（0 是沒有） ── */
const Skin = {
  W: 1024, H: 1024, d: null, x: 0, y: 0, h: 0, flats: new Map(),
  put(k, v) { const d = this.d; if (!v) { d[k] = 255; d[k + 1] = d[k + 2] = d[k + 3] = 0; return; } const a = typeof v === 'number'; d[k] = a ? v : v[0]; d[k + 1] = clamp(((a ? 0 : v[1]) || 0) * 0.5 + 0.5) * 255; d[k + 2] = clamp((a ? 0 : v[2]) || 0) * 255; d[k + 3] = clamp((a ? 1 : v[3]) ?? 1) * 255; },
  /* fn(u, v, i, j) 回傳色階編號或 [色階, 明暗 -1..1, 自發光, 不透明度]；0 表示透明 */
  make(w, h, fn) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (this.x + w > this.W) { this.x = 0; this.y += this.h; this.h = 0; } if (this.y + h > this.H) throw new Error('皮膚圖集滿了'); const r = { u: this.x, v: this.y, w, h }; this.x += w; this.h = Math.max(this.h, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(((r.v + j) * this.W + r.u + i) * 4, fn((i + 0.5) / w, (j + 0.5) / h, i, j)); return r; },
  flat(m, s = 0, e = 0) { const k = m + '|' + s + '|' + e; let r = this.flats.get(k); if (!r) this.flats.set(k, (r = this.make(1, 1, () => [m, s, e, 1]))); return r; },
};
Skin.d = new Uint8Array(Skin.W * Skin.H * 4);

/* 經過控制點的平滑曲線：pts = [[t, a, b, …], …] 依 t 遞增 */
function curve(pts, t) { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const p1 = pts[i], p2 = pts[i + 1], p0 = pts[i - 1] || p1, p3 = pts[i + 2] || p2, h = p2[0] - p1[0] || 1, u = clamp((t - p1[0]) / h), u2 = u * u, u3 = u2 * u, out = []; for (let k = 1; k < p1.length; k++) { const m1 = i ? (p2[k] - p0[k]) / (p2[0] - p0[0]) * h : p2[k] - p1[k], m2 = pts[i + 2] ? (p3[k] - p1[k]) / (p3[0] - p1[0]) * h : p2[k] - p1[k]; out.push((2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * p2[k] + (u3 - u2) * m2); } return out; }

class Model {
  constructor(name) { this.name = name; this.bones = []; this.ix = {}; this.V = []; this.I = []; this.dots = []; this.n = 0; this.bone('root', null, 0, 0, 0); }
  /* 骨頭：名稱、父骨、關節位置（模型座標：x 往頭、y 往背、z 往身體側面） */
  bone(name, parent, x, y, z = 0) { const i = this.bones.length; this.ix[name] = i; this.bones.push({ name, p: parent === null ? -1 : this.ix[parent], x, y, z }); return i; }
  b(n) { const i = typeof n === 'number' ? n : this.ix[n]; if (i === undefined) throw new Error(`${this.name} 沒有骨頭 ${n}`); return i; }
  v(x, y, z, u, w, s) { this.V.push(x, y, z, 0, 0, 0, u, w, s[0], s[1], s[2]); return this.n++; }
  tri(a, b, c) { this.I.push(a, b, c); }
  /* 沿著身體的一串骨頭：頂點依 x 位置在相鄰兩節之間平滑過渡 */
  chain(names) { const B = names.map((n) => this.b(n)), X = B.map((b) => this.bones[b].x), mid = X.map((x, i) => (i < X.length - 1 ? (x + X[i + 1]) / 2 : x - (X[i - 1] - x) * 0.5)); return (x) => { if (x >= mid[0]) return [B[0], B[0], 0]; for (let i = 1; i < B.length; i++) if (x >= mid[i]) return [B[i - 1], B[i], sstep(0, 1, (mid[i - 1] - x) / (mid[i - 1] - mid[i]))]; const l = B.length - 1; return [B[l], B[l], 0]; }; }
  one(n) { const i = this.b(n), s = [i, i, 0]; return () => s; }
  /* 放樣：stations = [[x, 中心 y, 背高, 腹深, 半寬], …]（x 遞減，從吻端到尾柄），skin 的 u 沿身長、v 從背（0）到腹（1）。open 為真時前端不封口（嘴巴），bend 讓一圈截面前後彎（嘴唇繞過吻端） */
  loft(st, o) {
    const seg = o.seg ?? 10, n = o.n ?? st.length * 3, pts = st.map((s, i) => [i / (st.length - 1), ...s]), rings = [], sk = o.skin, e = o.e ?? 1, w = o.bones, ax = o.axis; const x0 = st[0][0], x1 = st[st.length - 1][0];
    for (let i = 0; i <= n; i++) {
      const [x, cy, up, dn, hw] = curve(pts, i / n), u = sk.u + clamp((x0 - x) / (x0 - x1)) * (sk.w - 0.02) + 0.01, ring = [];
      for (let j = 0; j < seg; j++) { const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a), py = Math.sign(c) * Math.pow(Math.abs(c), e), pz = Math.sign(s) * Math.pow(Math.abs(s), e), v = sk.v + (j <= seg / 2 ? j : seg - j) / (seg / 2) * (sk.h - 0.02) + 0.01; let p = [x, cy + (py > 0 ? Math.max(0, up) : Math.max(0, dn)) * py, Math.max(0, hw) * pz + (o.z || 0)]; if (o.bend) p[0] += o.bend(x, a); if (ax) p = ax(p); ring.push(this.v(p[0], p[1], p[2], u, v, w(x, p[1], p[2], a))); }
      rings.push(ring);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = rings[i][j], b = rings[i][(j + 1) % seg], c = rings[i + 1][j], d = rings[i + 1][(j + 1) % seg]; this.tri(a, b, c); this.tri(b, d, c); }
    for (const [r, s] of [[rings[0], 1], [rings[n], -1]]) if (s < 0 || !o.open) for (let j = 1; j < seg - 1; j++) s > 0 ? this.tri(r[0], r[j + 1], r[j]) : this.tri(r[0], r[j], r[j + 1]);
    return this;
  }
  /* 薄片：前緣與後緣兩條折線之間的面（鰭、尾、翅膀、葉子）。th 是厚度，讓它從側面看也不會消失 */
  fin(lead, trail, o) {
    const n = o.n ?? Math.max(4, lead.length * 2), m = o.m ?? 2, th = (o.th ?? 0.7) / 2, sk = o.skin, w = o.bones, L = lead.map((p, i) => [i / (lead.length - 1), ...p]), T = trail.map((p, i) => [i / (trail.length - 1), ...p]), G = [[], []];
    const P = []; for (let i = 0; i <= n; i++) { const a = curve(L, i / n), b = curve(T, i / n), r = []; for (let j = 0; j <= m; j++) r.push([lerp(a[0], b[0], j / m), lerp(a[1], b[1], j / m), lerp(a[2], b[2], j / m)]); P.push(r); }
    for (const side of [0, 1]) for (let i = 0; i <= n; i++) { const r = []; for (let j = 0; j <= m; j++) { const p = P[i][j], q = P[Math.min(n, i + 1)][j], q0 = P[Math.max(0, i - 1)][j], c = P[i][Math.min(m, j + 1)], c0 = P[i][Math.max(0, j - 1)], ax = q[0] - q0[0], ay = q[1] - q0[1], az = q[2] - q0[2], bx = c[0] - c0[0], by = c[1] - c0[1], bz = c[2] - c0[2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nzz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nzz) || 1, k = (side ? -1 : 1) * th * (j === 0 || j === m ? 0.35 : 1) * (i === n ? 0.4 : 1) / l; nx *= k; ny *= k; nzz *= k; r.push(this.v(p[0] + nx, p[1] + ny, p[2] + nzz, sk.u + i / n * (sk.w - 0.02) + 0.01, sk.v + j / m * (sk.h - 0.02) + 0.01, w(p[0], p[1], p[2], i / n, j / m))); } G[side].push(r); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const s of [0, 1]) { const a = G[s][i][j], b = G[s][i + 1][j], c = G[s][i][j + 1], d = G[s][i + 1][j + 1]; if (s) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); } }
    for (let i = 0; i < n; i++) for (const j of [0, m]) { const a = G[0][i][j], b = G[0][i + 1][j], c = G[1][i][j], d = G[1][i + 1][j]; this.tri(a, c, b); this.tri(b, c, d); } return this;
  }
  /* 左右各一片 */
  fins(lead, trail, o) { const f = (P, s) => P.map((p) => [p[0], p[1], p[2] * s]); for (const s of [1, -1]) this.fin(f(lead, s), f(trail, s), { ...o, bones: o.pair ? o.pair(s) : o.bones }); return this; }
  /* 細管：path = [[x, y, z, 半徑], …] */
  tube(path, o) {
    const seg = o.seg ?? 5, n = o.n ?? (path.length - 1) * 2, sk = o.skin, w = o.bones, P = path.map((p, i) => [i / (path.length - 1), ...p]), R0 = []; let N = [0, 0, 1];
    for (let i = 0; i <= n; i++) { const t = i / n, [x, y, z, r] = curve(P, t), a = curve(P, Math.min(1, t + 0.02)), b = curve(P, Math.max(0, t - 0.02)); let tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let d = N[0] * tx + N[1] * ty + N[2] * tz; if (Math.abs(d) > 0.95) { N = Math.abs(ty) < 0.8 ? [0, 1, 0] : [1, 0, 0]; d = N[0] * tx + N[1] * ty + N[2] * tz; } N = [N[0] - d * tx, N[1] - d * ty, N[2] - d * tz]; const q = Math.hypot(...N) || 1; N = N.map((v) => v / q); const B = [ty * N[2] - tz * N[1], tz * N[0] - tx * N[2], tx * N[1] - ty * N[0]], ring = []; for (let j = 0; j < seg; j++) { const an = j / seg * TAU, c = Math.cos(an) * Math.max(0.05, r), s = Math.sin(an) * Math.max(0.05, r); ring.push(this.v(x + N[0] * c + B[0] * s, y + N[1] * c + B[1] * s, z + N[2] * c + B[2] * s, sk.u + t * (sk.w - 0.02) + 0.01, sk.v + (j <= seg / 2 ? j : seg - j) / (seg / 2) * (sk.h - 0.02) + 0.01, w(x, y, z, t))); } R0.push(ring); }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = R0[i][j], b = R0[i][(j + 1) % seg], c = R0[i + 1][j], d = R0[i + 1][(j + 1) % seg]; this.out ? (this.tri(a, b, c), this.tri(b, d, c)) : (this.tri(a, c, b), this.tri(b, c, d)); } for (const [r, s] of [[R0[0], 1], [R0[n], -1]]) for (let j = 1; j < seg - 1; j++) s > 0 !== !!this.out ? this.tri(r[0], r[j], r[j + 1]) : this.tri(r[0], r[j + 1], r[j]); return this;
  }
  /* 橢球 */
  ball(x, y, z, rx, ry, rz, o) { const seg = o.seg ?? 8, n = o.n ?? 6, sk = o.skin, w = o.bones, R0 = []; for (let i = 0; i <= n; i++) { const a = i / n * PI, r = []; for (let j = 0; j < seg; j++) { const q = j / seg * TAU, s = Math.sin(a) || 1e-3; r.push(this.v(x + Math.cos(q) * s * rx, y + Math.cos(a) * ry, z + Math.sin(q) * s * rz, sk.u + (j <= seg / 2 ? j : seg - j) / (seg / 2) * (sk.w - 0.02) + 0.01, sk.v + i / n * (sk.h - 0.02) + 0.01, w(x + Math.cos(q) * s * rx, y + Math.cos(a) * ry, z))); } R0.push(r); } for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = R0[i][j], b = R0[i][(j + 1) % seg], c = R0[i + 1][j], d = R0[i + 1][(j + 1) % seg]; this.tri(a, b, c); this.tri(b, d, c); } return this; }
  /* 迴轉體：pr = [[半徑, y], …] 由上到下，繞著 y 軸轉一圈 */
  lathe(pr, o) { const seg = o.seg ?? 12, n = o.n ?? pr.length * 2, sk = o.skin, w = o.bones, P = pr.map((p, i) => [i / (pr.length - 1), ...p]), R0 = []; for (let i = 0; i <= n; i++) { const [r, y] = curve(P, i / n), q = []; for (let j = 0; j < seg; j++) { const a = j / seg * TAU, rr = Math.max(0.01, r) * (o.wob ? 1 + o.wob * Math.cos(a * (o.lobes || 8)) * (i / n) : 1), x = (o.x || 0) + Math.cos(a) * rr, z = (o.z || 0) + Math.sin(a) * rr; q.push(this.v(x, y, z, sk.u + (j <= seg / 2 ? j : seg - j) / (seg / 2) * (sk.w - 0.02) + 0.01, sk.v + i / n * (sk.h - 0.02) + 0.01, w(x, y, z, i / n))); } R0.push(q); } for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = R0[i][j], b = R0[i][(j + 1) % seg], c = R0[i + 1][j], d = R0[i + 1][(j + 1) % seg]; this.tri(a, b, c); this.tri(b, d, c); } return this; }
  /* 眼睛、斑點：至少一個像素，背對鏡頭就不畫 */
  dot(x, y, z, bone, m, o = {}) { const n = o.n || [0, 0, z >= 0 ? 1 : -1]; this.dots.push([x, y, z, ...n, this.b(bone), m, o.s ?? 0, o.size ?? 1, o.min ?? 1, o.e ?? 0]); return this; }
  eyes(x, y, z, bone, size = 1.6, m = M.eye, o = {}) { for (const s of [1, -1]) { const n = nrm(o.nx ?? 0.25, o.ny ?? 0.15, s); if (o.ring !== undefined) this.dot(x, y, z * s, bone, o.ring, { n, size: size * (size > 2.1 ? 1.46 : 1.7), min: 2, s: o.rs ?? 0.1 }); this.dot(x, y, z * s, bone, m, { n, size, min: o.min ?? 1, s: 0 }); if (size >= 2 || o.shine) this.dot(x + size * 0.24, y + size * 0.26, (z + 0.2) * s, bone, M.eyeShine, { n, size: size * 0.36, min: size >= 2.4 ? 1 : 0, s: 0.4, e: 0.3 }); } return this; }
  /* 脊椎：xs 由頭到尾遞減，第一節是頭、第二節是身體中心（root），之後 s1…sN 一節接一節 */
  spine(xs, y = 0) { this.bones[0].x = xs[1]; this.bone('head', 'root', xs[0], y); let p = 'root'; const N = ['head', 'root']; for (let i = 2; i < xs.length; i++) { const n = 's' + (i - 1); this.bone(n, p, xs[i], y); N.push(n); p = n; } this.sp = N.slice(2).map((n) => this.b(n)); this.w = this.chain(N); return this; }
  /* 完成：算法線、上傳顯示卡 */
  done() {
    const V = this.V, S = 11, I = this.I; for (let t = 0; t < I.length; t += 3) { const a = I[t] * S, b = I[t + 1] * S, c = I[t + 2] * S, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const q of [a, b, c]) { V[q + 3] += x; V[q + 4] += y; V[q + 5] += z; } }
    let r = 0; this.x0 = this.y0 = 1e9; this.x1 = this.y1 = -1e9; for (let i = 0; i < V.length; i += S) { this.x0 = Math.min(this.x0, V[i]); this.x1 = Math.max(this.x1, V[i]); this.y0 = Math.min(this.y0, V[i + 1]); this.y1 = Math.max(this.y1, V[i + 1]); const l = Math.hypot(V[i + 3], V[i + 4], V[i + 5]) || 1; V[i + 3] /= l; V[i + 4] /= l; V[i + 5] /= l; r = Math.max(r, Math.hypot(V[i], V[i + 1], V[i + 2])); }
    this.r = r; this.nb = this.bones.length; this.P = this.bones.map((b) => b.p); this.rot = new Float32Array(this.nb * 3); this.scl = new Float32Array(this.nb * 3).fill(1); this.off = new Float32Array(this.nb * 3); this.M = new Float32Array(this.nb * 12);
    this.vb = vbo(new Float32Array(V)); this.ib = ibo(new Uint32Array(I)); this.ni = I.length; if (this.dots.length) this.db = vbo(new Float32Array(this.dots.flat())); this.V = this.I = null; return this;
  }
}

/* ── 骨架運算 ── */
/* 由朝向（heading 0 向右、π/2 朝觀者）、俯仰、側傾得到三個軸，寫成 3×3（欄） */
function basisOf(yaw, pitch, roll, sx, sy, sz, o) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const Yx = -sp * ca, Yy = cp, Yz = -sp * sa, Zx = -sa, Zz = ca; o[0] = cp * ca * sx; o[1] = sp * sx; o[2] = cp * sa * sx; o[3] = (Yx * cr + Zx * sr) * sy; o[4] = Yy * cr * sy; o[5] = (Yz * cr + Zz * sr) * sy; o[6] = (Zx * cr - Yx * sr) * sz; o[7] = -Yy * sr * sz; o[8] = (Zz * cr - Yz * sr) * sz; return o;
}
const _B = new Float32Array(9);
/* 把模型目前的姿勢（rot：每根骨頭的 yaw、pitch、roll）算成矩陣，寫到 out 的第 base 根骨頭開始的位置。每根 12 個數：三列 × 四欄 */
function solve(mo, yaw, pitch, roll, sc, out, base) {
  const { bones: B, P, rot: R3, scl: S, off: O, nb } = mo;
  for (let i = 0; i < nb; i++) {
    const b = B[i], k = i * 3, o = (base + i) * 12, r = i ? basisOf(R3[k], R3[k + 1], R3[k + 2], S[k], S[k + 1], S[k + 2], _B) : basisOf(yaw, pitch, roll, sc * S[0], sc * S[1], sc * S[2], _B);
    if (!i) { out[o] = r[0]; out[o + 1] = r[3]; out[o + 2] = r[6]; out[o + 3] = O[0]; out[o + 4] = r[1]; out[o + 5] = r[4]; out[o + 6] = r[7]; out[o + 7] = O[1]; out[o + 8] = r[2]; out[o + 9] = r[5]; out[o + 10] = r[8]; out[o + 11] = O[2]; continue; }
    const p = (base + P[i]) * 12, tx = b.x + O[k] - (r[0] * b.x + r[3] * b.y + r[6] * b.z), ty = b.y + O[k + 1] - (r[1] * b.x + r[4] * b.y + r[7] * b.z), tz = b.z + O[k + 2] - (r[2] * b.x + r[5] * b.y + r[8] * b.z);
    for (let q = 0; q < 12; q += 4) { const a = out[p + q], c = out[p + q + 1], d = out[p + q + 2]; out[o + q] = a * r[0] + c * r[1] + d * r[2]; out[o + q + 1] = a * r[3] + c * r[4] + d * r[5]; out[o + q + 2] = a * r[6] + c * r[7] + d * r[8]; out[o + q + 3] = a * tx + c * ty + d * tz + out[p + q + 3]; }
  }
}
/* 模型上的一點（跟著某根骨頭）→ 相對於生物中心的世界位移 */
function boneAt(M0, base, i, x, y, z, out) { const o = (base + i) * 12; out[0] = M0[o] * x + M0[o + 1] * y + M0[o + 2] * z + M0[o + 3]; out[1] = M0[o + 4] * x + M0[o + 5] * y + M0[o + 6] * z + M0[o + 7]; out[2] = M0[o + 8] * x + M0[o + 9] * y + M0[o + 10] * z + M0[o + 11]; return out; }

/* ── 顯示卡端：骨頭存在一張貼圖裡，同種生物一次畫完 ── */
const Herd = {
  CAP: 9216, M: null, tex: null, n: 0, models: [], IS: 8,
  init() { this.M = new Float32Array(this.CAP * 12); this.tex = makeTex(768, this.CAP / 256, { ifmt: gl.RGBA32F, fmt: gl.RGBA, type: gl.FLOAT, data: null }); GLX.skin = makeTex(Skin.W, Skin.H, { data: Skin.d }); GLX.skinUp = false; compileProg('body', VS_BODY, GLSL_M + FS_BODY); compileProg('dots', VS_DOTS, '#define DOTS\n' + GLSL_M + FS_BODY); },
  add(mo, cap) { mo.inst = new Float32Array(cap * this.IS); mo.cap = cap; mo.k = 0; mo.ibuf = vbo(mo.inst, gl.DYNAMIC_DRAW); mo.vao = gl.createVertexArray(); gl.bindVertexArray(mo.vao); attr(mo.vb, 11, [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 3, 8]]); attr(mo.ibuf, this.IS, [[4, 4, 0], [5, 4, 4]], 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mo.ib); if (mo.db) { mo.dvao = gl.createVertexArray(); gl.bindVertexArray(mo.dvao); attr(mo.db, 12, [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 2, 10]]); attr(mo.ibuf, this.IS, [[4, 4, 0], [5, 4, 4]], 1); } gl.bindVertexArray(null); this.models.push(mo); return mo; },
  begin() { this.n = this.nf = 0; for (const m of this.models) m.k = m.kf = 0; },
  /* 放一隻進來：回傳骨頭起始編號，-1 表示滿了 */
  push(mo, x, y, z, id, lum = 0, fade = 1, flash = 0, fine = false) { if (mo.k >= mo.cap || this.n + mo.nb > this.CAP) return -1; const b = this.n; this.n += mo.nb; const o = mo.k++ * this.IS, d = mo.inst; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = b; d[o + 4] = (1 + id % 254) / 255 + (fine ? 2 : 0); if (fine) { mo.kf++; this.nf++; } d[o + 5] = lum; d[o + 6] = fade; d[o + 7] = flash; return b; },
  upload() { if (!this.n) return; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tex.t); const rows = Math.ceil(this.n / 256); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 768, rows, gl.RGBA, gl.FLOAT, this.M.subarray(0, rows * 256 * 12)); for (const m of this.models) if (m.k) { gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.inst.subarray(0, m.k * this.IS)); } },
  /* part：0 只畫大格子的、1 只畫細格子的、2 全部（影子和倒影） */
  draw(part = 2) { const has = (m) => (part === 2 ? m.k : part ? m.kf : m.k - m.kf); bindT(4, this.tex); bindT(5, GLX.skin); useP('body', { uPart: part }); const P = GLX.progs.body; for (const m of this.models) if (has(m)) { if (P.U.uOl) gl.uniform1f(P.U.uOl.l, m.ol ? 0.85 - m.ol : 0); if (P.U.uMip) gl.uniform1f(P.U.uMip.l, m.mip || 0); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.ni, gl.UNSIGNED_INT, 0, m.k); } if (FRAME.d[FRAME.o.uPass] > 2.5) return; useP('dots', { uPart: part }); for (const m of this.models) if (m.db && has(m)) { gl.bindVertexArray(m.dvao); gl.drawArraysInstanced(gl.POINTS, 0, m.dots.length, m.k); } },
};
const GLSL_BONE = `
layout(location=4) in vec4 iO;layout(location=5) in vec4 iF;uniform sampler2D uBones;uniform float uPart;
/* 這一次不該畫的：大格子和細格子分兩次畫 */
bool skip(){return uPart<1.5&&(iF.x>1.5)!=(uPart>.5);}
vec4 info(){return vec4(iF.x>1.5?iF.x-2.:iF.x,iF.yzw);}
mat3x4 boneM(int b){ivec2 c=ivec2((b&255)*3,b>>8);return mat3x4(texelFetch(uBones,c,0),texelFetch(uBones,c+ivec2(1,0),0),texelFetch(uBones,c+ivec2(2,0),0));}
/* 把輪廓往外推零點幾格像素：鰭和翅膀側面朝著鏡頭時才不會斷成一截一截 */
uniform float uMip;
void fat(vec3 n){if(uPass.x>2.5)return;vec2 q=(uVP*vec4(normalize(n),0.)).xy*uRes.xy;float k=uMip>.5?clamp(2.2-1.6*uCam.w/max(gl_Position.w,1.),0.,1.):1.;gl_Position.xy+=q/(length(q)+.25*length(uRes.xy))*uRes.zw*1.2*k*gl_Position.w;} // 小屋靠近看時已經夠粗，不再往外推，接縫才不會裂開
`;
const VS_BODY = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;layout(location=3) in vec3 aB;${GLSL_BONE}
out vec3 vP,vN;out vec2 vT;flat out vec4 vF;flat out vec2 vO;
void main(){if(skip()){gl_Position=vec4(2.,2.,2.,1.);return;}int b=int(iO.w+.5);mat3x4 m=boneM(b+int(aB.x+.5));if(aB.z>.004)m=m*(1.-aB.z)+boneM(b+int(aB.y+.5))*aB.z;vec4 p=vec4(aP,1.);vP=iO.xyz+p*m;vN=vec4(aN,0.)*m;vT=aT;vF=info();gl_Position=uVP*vec4(vP,1.);vec4 o=uVP*vec4(iO.xyz,1.);vO=floor((o.xy/o.w*.5+.5)*uRes.xy);fat(vN);}`;
const VS_DOTS = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aM;layout(location=3) in vec2 aE;${GLSL_BONE}
out vec3 vP,vN;out vec2 vT;flat out vec4 vF;flat out vec2 vO;flat out vec4 vD;
void main(){if(skip()){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}int b=int(iO.w+.5);mat3x4 m=boneM(b+int(aM.x+.5));vP=iO.xyz+vec4(aP,1.)*m;vN=normalize(vec4(aN,0.)*m);vF=info();vO=vec2(0.);float em=aE.y;if(em>1.5)em=.18+.82*step(.35,sin(uT.x*4.5-fract(em)*12.566+iF.x*40.));vT=vec2(-1.);float sc=length(vec3(m[0].x,m[1].x,m[2].x));
  vec3 V=normalize(vec3(uCam.x,uCam.y*uPass.y,uCam.z)-vP);vD=vec4(aM.y,aM.z,em,0.);vec4 o=uVP*vec4(vP,1.);float px=aM.w*sc*uCam.w/max(o.w,1.);bool fine=uPart>.5&&uPart<1.5;px=max(floor(px+(fine&&px<2.4?.1:.5)),aE.x);if(dot(vN,V)<.10||o.w<1.||px<.5){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  float nw=o.w-1.6*sc-.6;o.z+=(nw-o.w)*(uPass.w+uPass.z)/(uPass.w-uPass.z);gl_Position=vec4(o.xy/o.w*nw,o.z,nw);vD.w=px;vec2 p=(gl_Position.xy/gl_Position.w*.5+.5)*uRes.xy;float odd=mod(px,2.);p=floor(p+(1.-odd)*.5)+odd*.5;gl_Position.xy=(p*uRes.zw*2.-1.)*gl_Position.w;gl_PointSize=px;}`;
const FS_BODY = `in vec3 vP,vN;in vec2 vT;flat in vec4 vF;flat in vec2 vO;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D uSkin;uniform float uOl,uMip,uPart;${GLSL}${GLSL_LIT}
#ifdef DOTS
flat in vec4 vD;
#endif
void main(){
  gDit=mix(.72,.40,uGl.w);bool fine=uPart>.5&&uPart<1.5;if(fine)gDit*=.3;vec2 dc=gl_FragCoord.xy-vO;
#ifdef DOTS
  if(vD.w>3.5&&length(gl_PointCoord*vD.w-vD.w*.5)>vD.w*.5+.05)discard; // 大一點的眼睛削掉四個角，看起來才是圓的
  vec4 s=vec4(vD.x/255.,vD.y*.5+.5,vD.z,1.);vec3 N=vN;
#else
  vec4 s=texelFetch(uSkin,ivec2(vT),0);
  if(uMip>.5){vec2 dx=dFdx(vT),dy=dFdy(vT);float f=max(length(dx),length(dy));if(f>1.15){float a=s.a>.02?s.g:0.,n=s.a>.02?1.:0.,t=1.;for(int i=0;i<8;i++){float r=(i&4)>0?.42:.2;vec2 o=(i&1)>0?dx:dy;if((i&2)>0)o=-o;vec4 q=texelFetch(uSkin,ivec2(vT+o*r),0);if(q.a<.02&&q.r<.5)continue;t+=1.;if(q.a>.02){if(s.a<.02)s=q;if(abs(q.r-s.r)<.002){a+=q.g;}else a+=s.g;n+=1.;}}if(n/t<.38)discard;s.g=mix(a/n,.5,min((f-1.15)*.16,.35));}} // 離得遠、花紋比一格像素還細時取平均，才不會閃
  if(s.a<.02)discard;vec3 N=normalize(vN)*(gl_FrontFacing==(uPass.y>0.)?1.:-1.);
#endif
  if(vF.z<.99&&vF.z<bayer(dc+2.))discard;if(cutSea(vP))discard;
#if defined(PROP)&&!defined(DOTS)
  if(uGl.w>.03){float a=s.g,n=1.;for(int i=0;i<4;i++){vec4 q=texelFetch(uSkin,ivec2(vT)+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),0);if(q.a>.5&&abs(q.r-s.r)<.002){a+=q.g;n+=1.;}}s.g=mix(s.g,mix(a/n,.5,.45),uGl.w);} // 從空中看時花紋比一格像素還細，先抹平才不會變成雜點
#endif
  int m=int(s.r*255.+.5);float k=(1.+(s.g*2.-1.)*1.05+vF.y);
#ifdef DOTS
  if(fine&&vD.w<2.5&&m==M_EYE){m=M_SILVER;k*=vD.w<1.5?.36:.24;} // 最小的魚眼睛只剩一兩點，用深灰藍就好，整群擠在一起才不會變成一堆黑點
#endif
  if(m==M_POOL&&N.y>.6){vec2 q=floor(vP.xz/.9)*.9;float a=abs(nz(q*1.9+vec2(uT.x*2.4,uT.x*.6)).b-.5),b=abs(nz(q*1.5+vec2(40.-uT.x*.7,-uT.x*1.9)).b-.5);k*=.60+.46*smoothstep(.055,.0,min(a,b));} // 泳池的水光一直在動
  if(uSnw.x>.01&&vP.y>3.&&(m==M_PALM||m==M_BARK||m==M_GRASSA||m==M_ROCK||m==M_ROCKWARM||m==M_THATCH||m==M_DECK)&&(N.y>.3||m==M_GRASSA)&&nz(vP.xz*1.7+vP.y).b*.8+(m==M_PALM?.38+abs(s.g-.5)*.4:.14)<uSnw.x*max(N.y,m==M_GRASSA?.62:0.)){m=M_WHITE;k=(m==M_PALM?.46:.62)+s.g*.36;}
  vec3 c=lit(N,vP,m,max(k,.05),s.b,1.,dc);c=mix(c,vec3(1.,.97,.9),vF.w);
  if(s.a<.97&&vP.y<0.)c=mix(c,watC(vP.y)*ambAt(vP.y)*1.05,(1.-s.a)*.85); // 半透明的地方混進周圍的水色，不用網點挖洞，看起來才像玻璃一樣乾淨
#ifdef PROP
  if(vP.y<0.)c=mix(vec3(dot(c,vec3(.30,.59,.11))),c,.74); // 海草和海星的顏色收斂一點，讓魚跳出來
#endif
  float far=vP.y<0.?smoothstep(470.,600.,uCam.z-vP.z)*(1.-uGl.w):0.; // 平視時，後排的魚不描邊，才不會剩一圈線浮在水色上
  o0=vec4(c,fine&&uPass.x>.5?.5:1.);o1=vec4(vF.x,uPass.x<2.5?(.85-uOl)*(1.-far):0.,s.b,N.y*.5+.5);
}`;
