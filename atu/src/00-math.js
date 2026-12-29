/* ───────── 數學小工具 ─────────
   單位是公分；y 向上、狗狗面向 +z、+x 是牠的左邊 */
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let seed = 20261228;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const range = (a, b) => a + (b - a) * Math.random(), pick = (L) => L[Math.floor(Math.random() * L.length)];
/* 向量 */
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vmad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vlen = (a) => Math.hypot(a[0], a[1], a[2]);
const vnorm = (a) => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, vlerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/* 四元數 [x, y, z, w]，角度用度 */
const qax = (a, deg) => { const h = deg * D2R / 2, s = Math.sin(h); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(h)]; };
const X1 = [1, 0, 0], Y1 = [0, 1, 0], Z1 = [0, 0, 1];
const qx = (d) => qax(X1, d), qy = (d) => qax(Y1, d), qz = (d) => qax(Z1, d);
const qmul2 = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qmul = (...L) => L.reduce(qmul2), qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
const qrot = (q, v) => { const u = [q[0], q[1], q[2]], t = vmul(vcross(u, v), 2); return vadd(vmad(v, t, q[3]), vcross(u, t)); };
const qslerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let u, v; if (d > 0.9995) { u = 1 - t; v = t; } else { const o = Math.acos(d), k = Math.sin(o); u = Math.sin((1 - t) * o) / k; v = Math.sin(t * o) / k; } const r = [0, 1, 2, 3].map((i) => a[i] * u + b[i] * v * s), l = Math.hypot(...r); return r.map((x) => x / l); };
/* 仰角（抬頭為正）、轉向（往牠的左邊為正）、側滾 */
const qdir = (yaw, elev, roll = 0) => qmul(qy(yaw), qx(-elev), qz(roll));
/* 3×3 矩陣：三個直行接在一起 */
const qmat = (q) => [...qrot(q, X1), ...qrot(q, Y1), ...qrot(q, Z1)];
const mrot = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
const mmulT = (A, B) => { const r = []; for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) r[c * 3 + i] = A[i] * B[c] + A[3 + i] * B[3 + c] + A[6 + i] * B[6 + c]; return r; }; // A · B 的轉置
const frame = (dir, lat) => { const z = vnorm(dir), x = vnorm(vmad(lat, z, -vdot(lat, z))), y = vcross(z, x); return [...x, ...y, ...z]; };
/* 4×4（直行在前），給鏡頭用 */
const m4mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; };
const m4look = (e, t, up) => { const z = vnorm(vsub(e, t)), x = vnorm(vcross(up, z)), y = vcross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vdot(x, e), -vdot(y, e), -vdot(z, e), 1]); };
const m4persp = (fy, as, n, f) => { const s = 1 / Math.tan(fy / 2); return new Float32Array([s / as, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const m4ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
/* 兩節的腿：從 A 到 C，兩段長度固定，關節往 pole 那邊彎；太遠搆不到時回傳拉直的位置 */
function solve2(A, C, l1, l2, pole) {
  let d = vsub(C, A), L = vlen(d); const mx = (l1 + l2) * 0.9985, mn = Math.abs(l1 - l2) * 1.02; const u = vmul(d, 1 / (L || 1)); if (L > mx) L = mx; if (L < mn) L = mn; const E = vmad(A, u, L);
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = vnorm(vmad(pole, u, -vdot(pole, u))); return [vmad(vmad(A, u, a), p, h), E];
}
