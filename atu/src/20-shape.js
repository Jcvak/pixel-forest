/* ───────── 身體的外形 ─────────
   一塊一塊圓潤的肌肉平滑地融合成一體。每一塊都記得自己屬於哪根骨頭、毛有多長、往哪裡長、有多膨、多偏奶油色 */
const PRIM = [];
const prim = (o) => { PRIM.push({ k: 3, s: 1.4, L: 2.4, lf: 0.36, cr: 0.1, xs: 1, sided: 0, ...o }); return PRIM.at(-1); };
const low = (b, p) => (JS.has(p) || /^(hd|jaw|e0|t\d)/.test(b) ? p : LOW(p));
const cone = (b, a, c, ra, rc, o = {}) => { a = low(b, a); c = low(b, c); const ba = vsub(c, a), l2 = vdot(ba, ba), rr = ra - rc; return prim({ t: 0, b, a, c, ra, rc, ba, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, fl: vnorm(ba), mx: (a[0] + c[0]) / 2, ...o }); };
const ell = (b, a, r, o = {}) => prim({ t: 1, b, a: low(b, a), r, fl: [0, -0.4, -1], ...o });
const HL = (x, y, z) => [HD[0] + x, HD[1] + y, HD[2] + z], ML = (x, y, z) => HL(x, y - MDN, z), S = { sided: 1 };
/* 軀幹 */
ell('che', [0, 29.1, 7.2], [7.0, 9.4, 10.4], { k: 0.01, s: 2.6, L: 2.6, fl: [0, -0.55, -1], cr: 0.15 });
ell('sp2', [0, 29.2, -1.5], [6.8, 8.7, 9.2], { s: 3, L: 2.5, fl: [0, -0.4, -1], cr: 0.18, k: 4 });
ell('sp1', [0, 29.8, -8.4], [6.5, 7.8, 8.6], { s: 3, L: 2.5, fl: [0, -0.35, -1], cr: 0.18, k: 4 });
ell('pel', [0, 31.2, -15.6], [6.2, 7.2, 6.6], { s: 2.8, L: 2.5, fl: [0, -0.45, -1], cr: 0.2, k: 4 });
cone('che', [0, 34.8, 10], [0, 35.4, 2], 3.9, 3.5, { s: 2.4, L: 2.3, lf: 0.3, cr: 0.6 });
cone('sp2', [0, 35.4, 2], [0, 35.3, -6], 3.5, 3.4, { s: 2.4, L: 2.2, lf: 0.28, cr: 0.72 });
cone('sp1', [0, 35.2, -6], [0, 35.0, -12], 3.4, 3.7, { s: 2.4, L: 2.2, lf: 0.28, cr: 0.75 });
cone('pel', [0, 35.0, -12], [0, 34.3, -18.6], 3.7, 3.4, { s: 2, L: 2.3, lf: 0.3, cr: 0.72 });
ell('che', [0, 29.4, 11.2], [5.7, 7.6, 4.8], { L: 2.9, lf: 0.36, fl: [0, -1, 0], cr: 0.2, s: 3.4 });
/* 脖子：前面的毛往下長，後面的往背上長 */
cone('nk1', [0, 35.2, 7.6], [0, 40.6, 11.8], 3.6, 4.7, { L: 2.5, lf: 0.36, fl: [0, -0.4, -1], cr: 0.4, s: 2.6, k: 4 }); // 後頸到肩膀順順地接下來
cone('nk1', [0, 34.5, 11], [0, 41.2, 14.8], 6.7, 5.9, { L: 3, lf: 0.46, fl: [0, -0.8, -0.55], cr: 0.2, s: 2.2, k: 4 });
cone('nk2', [0, 41.2, 14.8], [0, 48, 18.6], 5.9, 5.0, { L: 2.7, lf: 0.46, fl: [0, -0.8, -0.6], cr: 0.18, s: 2, k: 3 });
cone('nk1', [0, 33, 14.6], [0, 40, 19.2], 5.5, 4.3, { L: 2.9, lf: 0.42, fl: [0, -1, 0.05], cr: 0.2, s: 3, k: 3 });
cone('nk2', [0, 40, 19.6], [0, 45.2, 22.6], 4.0, 3.2, { L: 2.6, lf: 0.42, fl: [0, -1, -0.1], cr: 0.12, s: 1.8, k: 3 });
/* 頭 */
/* 每個數字都寫成（圓臉, 瘦臉），實際的臉在兩者之間，比例由 FACE 決定 */
ell('hd', HL(0, 1.8, mf(2.6, 2.5)), mf([5.4, 4.1, 5], [5.0, 4.1, 4.9]), { L: 1.2, lf: 0.3, fl: [0, 0.2, -1], cr: 0.34, k: 2.5, s: 1.6 });
ell('hd', HL(0, 1.55, mf(5.4, 5.3)), mf([4.4, 2.9, 2.9], [3.9, 2.8, 2.9]), { L: 0.8, lf: 0.24, fl: [0, 0.4, -1], cr: 0.42, k: 2.2 });
ell('hd', HL(0, mf(2, 2.5), mf(2, 1.3)), mf([4.6, 2.8, 3.4], [5.5, 3.0, 3.6]), { L: 1.2, lf: 0.3, fl: [0, 0.2, -1], cr: 0.34, k: mf(0.3, 2), s: 1.4 }); // 頭頂兩耳之間
ell('hd', mf(HL(3.3, -0.9, 3.0), HL(2.5, -0.4, 1.1)), mf([2.9, 3.2, 3.6], [2.2, 2.9, 3.2]), { ...S, L: mf(2.1, 1.55), lf: mf(0.5, 0.32), fl: mf([0.5, -0.5, -0.8], [0.18, -0.7, -0.75]), cr: 0.04, k: mf(2.6, 2.4) }); // 臉頰
cone('hd', mf(HL(2.0, -0.8, 5.2), HL(1.65, -1.0, 5.0)), mf(HL(0.72, -1.3, 11.2), HL(0.52, -1.95, 11.3)), mf(1.9, 1.7), mf(1.08, 0.94), { ...S, L: mf(0.6, 0.55), lf: mf(0.25, 0.22), fl: [0.35, -0.1, -0.9], cr: 0.02, k: mf(2, 1.5) });
cone('hd', mf(HL(0, -0.7, 6.6), HL(0, -0.95, 6.4)), mf(HL(0, -1.3, 12.0), HL(0, -1.95, 12.0)), mf(2.7, 2.25), mf(1.42, 1.25), { L: 0.42, lf: 0.2, fl: [0, 0.1, -1], cr: 0.02, k: mf(2, 1.6) });
cone('hd', mf(HL(0, 0.75, 6.6), HL(0, 0.55, 6.4)), mf(HL(0, -0.38, 12.1), HL(0, -1.18, 12.1)), 1.8, 0.98, { L: 0.36, lf: 0.18, fl: [0, 0.2, -1], cr: 0.08, k: 1.4 });
ell('hd', HL(2.4, 2.35, 6.1), [1.6, 0.9, 1.3], { ...S, L: 0.6, lf: 0.3, fl: [0.4, 0.6, -0.8], cr: 0.2, k: 1.2 });
ell('e0', mf(HL(3.5, 1.9, 2.4), HL(3.9, 2.3, 2.7)), mf([1.1, 1.3, 1.1], [1.5, 1.7, 1.5]), { ...S, s: 1, L: 1.0, lf: 0.35, fl: [0.2, 0.7, -0.7], cr: 0.3, k: mf(0.6, 1.6) }); // 耳朵前緣埋進這裡
cone('e0', mf(HL(3.7, 1.9, 1.5), HL(3.95, 1.9, 1.3)), mf(HL(4.1, 4.0, 1.2), HL(4.45, 3.9, 0.8)), 2.0, mf(1.1, 1.15), { ...S, s: 1, L: 1.1, lf: 0.35, fl: [0.1, 0.9, -0.5], cr: 0.34, k: 1.8 });
/* 前腿 */
cone('sc', [4.0, 36.6, 8.4], [5.3, 29.4, 12.2], 3.1, 3.3, { ...S, k: 3.6, L: 2.4, cr: 0.16, fl: [0, -0.9, -0.5], s: 2.6 });
cone('hu', [5.3, 28.4, 12.2], J.el, 3.2, 2.8, { ...S, k: 3, L: 2.2, cr: 0.08, fl: [0, -1, -0.35], s: 2.2 });
cone('fo', J.el, J.wr, 2.7, 1.5, { ...S, k: 1.8, L: 1.2, lf: 0.3, cr: 0.03, fl: [0, -1, -0.2] });
cone('mc', J.wr, J.mc, 1.42, 1.5, { ...S, k: 0.9, L: 0.7, lf: 0.28, cr: 0, s: 1 });
ell('tf', [5.6, 1.75, 11.6], [1.95, 1.55, 2.4], { ...S, k: 1, L: 0.5, lf: 0.28, cr: 0, fl: [0, -0.2, 1], s: 1 });
/* 後腿 */
cone('fe', [4.0, 30.8, -15.6], J.kn, 6.2, 3.4, { ...S, k: 4, xs: 0.72, L: 2.4, cr: 0.12, fl: [0, -1, -0.35], s: 3.2 });
ell('fe', [4.3, 26.2, -17.6], [3.2, 7.6, 4.3], { ...S, k: 3.4, L: 2.3, lf: 0.38, cr: 0.1, fl: [0, -1, -0.15], s: 2.4 });
ell('ti', [5.2, 17.4, -15.2], [1.9, 5, 2.3], { ...S, k: 2.6, L: 1.4, lf: 0.34, cr: 0.04, fl: [0, -1, 0.05], s: 1.6 });
cone('ti', J.kn, J.hk, 3.1, 1.4, { ...S, k: 2.2, L: 1.2, lf: 0.32, cr: 0.04, fl: [0, -1, -0.3], s: 1.9 });
cone('mt', J.hk, J.mt, 1.35, 1.4, { ...S, k: 0.8, L: 0.8, lf: 0.28, cr: 0, s: 1.7 });
ell('th', [5.0, 1.7, -12.5], [1.85, 1.5, 2.4], { ...S, k: 1, L: 0.5, lf: 0.28, cr: 0, fl: [0, -0.2, 1], s: 1 });
/* 腳趾：前後各四趾 */
for (const [b, z] of [['tf', 13.2], ['th', -10.9]]) [[-1.42, -0.55], [-0.5, 0.15], [0.5, 0.15], [1.42, -0.55]].forEach(([dx, dz]) => ell(b, [J[b][0] + dx * 0.96, 1.15, z + dz], [0.7, 0.98, 1.35], { ...S, k: 0.35, L: 0.42, lf: 0.25, cr: 0, fl: [0, -0.1, 1], s: 0.8 }));
/* 尾巴：根部短毛，中段最蓬 */
for (let i = 0; i < TAIL; i++) { const r = (u) => lerp(2.0, 1.05, u / TAIL); cone('t' + i, tailAt(i), tailAt(i + 1), r(i), r(i + 1), { k: i ? 0.5 : 2.4, L: [2.2, 2.6, 3, 3.3, 3.5, 3.6, 3.5][i], lf: [0.36, 0.42, 0.48, 0.5, 0.48, 0.42, 0.32][i], cr: i < 2 ? 0.45 : 0.1, s: 1.1 }); }

/* 點到一塊肌肉的距離（圓頭圓尾的圓錐、或橢球） */
function pd(q, x, y, z) {
  if (q.t) { const ax = x - q.a[0], ay = y - q.a[1], az = z - q.a[2], [r0, r1, r2] = q.r, u = ax / r0, v = ay / r1, w = az / r2, k0 = Math.sqrt(u * u + v * v + w * w), k1 = Math.sqrt((u / r0) ** 2 + (v / r1) ** 2 + (w / r2) ** 2); return k1 < 1e-6 ? -Math.min(r0, r1, r2) : k0 * (k0 - 1) / k1; }
  if (q.xs !== 1) x = q.mx + (x - q.mx) / q.xs; const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2], [bx, by, bz] = q.ba, Y = px * bx + py * by + pz * bz, Z = Y - q.l2, ux = px * q.l2 - bx * Y, uy = py * q.l2 - by * Y, uz = pz * q.l2 - bz * Y, x2 = ux * ux + uy * uy + uz * uz, y2 = Y * Y * q.l2, z2 = Z * Z * q.l2, k = Math.sign(q.rr) * q.rr * q.rr * x2;
  let d; if (Math.sign(Z) * q.a2 * z2 > k) d = Math.sqrt(x2 + z2) * q.il2 - q.rc; else if (Math.sign(Y) * q.a2 * y2 < k) d = Math.sqrt(x2 + y2) * q.il2 - q.ra; else d = (Math.sqrt(x2 * q.a2 * q.il2) + Y * q.rr) * q.il2 - q.ra; return q.xs !== 1 ? d * (q.xs + 1) / 2 : d;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
/* 下巴是另外一塊，才能真的張開 */
const JAW = [cone('jaw', mf(HL(0, -2.6, 4.8), HL(0, -1.9, 3.4)), mf(HL(0, -2.75, 11.0), HL(0, -3.2, 11.1)), mf(2.5, 1.85), mf(1.0, 0.92), { L: 0.75, lf: 0.3, fl: [0, -0.3, -1], cr: 0 })]; PRIM.pop();
const lipY = (z) => MY - 2.2 + 1.15 * sstep(HD[2] + 10, HD[2] + 5, z), jawD = (x, y, z) => Math.max(pd(JAW[0], x, y, z), y - lipY(z)); // 上緣削平，是下排牙齦
const NOSE = ML(0, mf(-0.58, -0.55), mf(13.1, 12.9)), EYER = 1.08;
/* 沒有挖嘴巴和眼窩的整體 */
/* 每塊肌肉先用外接球粗略判斷：遠到不可能影響結果的就不細算 */
for (const q of PRIM) { if (q.t) { q.bc = q.a; q.R = Math.max(...q.r); q.g = Math.min(...q.r) / q.R; } else { const b = vadd(q.a, q.ba); q.bc = vlerp(q.a, b, 0.5); q.R = vlen(q.ba) / 2 + Math.max(q.ra, q.rc); q.g = q.xs !== 1 ? (q.xs + 1) / 2 : 1; } }
function solid(x, y, z) { x = Math.abs(x); let d = 1e9; for (const q of PRIM) { if (d < 1e8) { const T = q.R + Math.max(0, d + q.k) / q.g, a = x - q.bc[0], b = y - q.bc[1], c = z - q.bc[2]; if (a * a + b * b + c * c > T * T) continue; } const e = pd(q, x, y, z); d = d > 1e8 ? e : smin(d, e, q.k); } return d; }
/* 眼睛：沿著看出去的方向找到臉的表面，眼球大半埋在裡面，臉皮順著眼球包上來 */
const EYEQ = qmul(qy(mf(20, 23)), qx(-5)), EYEA = qrot(EYEQ, Z1); { let p = [2.5, HD[1] + 1.3, HD[2] + 14]; for (let i = 0; i < 60; i++) p[2] -= solid(...p) * 0.8; J.eye = vmad(p, EYEA, mf(-0.4, -0.32)); }
const eyeD = (x, y, z) => Math.hypot(x - J.eye[0], y - J.eye[1], z - J.eye[2]), LIDC = vmad(J.eye, EYEA, 0.4);
function bodyD(x, y, z) {
  let d = solid(x, y, z); if (z > HD[2] + 2 && y > HD[1] - 7) { x = Math.abs(x); const c = HD[2] + 6.4; if (z > c - 2) d = smax(d, -(jawD(x, y, z) - 0.06) - Math.max(0, c - z) * 1.2, 0.12); if (eyeD(x, y, z) < 3) { const q = [x - J.eye[0] - EYEA[0] * 0.55, y - J.eye[1] - EYEA[1] * 0.55, z - J.eye[2] - EYEA[2] * 0.55]; d = smax(smin(d, eyeD(x, y, z) - EYER * 0.92, 0.6), 0.99 - vlen(q), 0.2); } } return d;
}
/* 沒有毛的地方：眼線、鼻子、嘴唇。皮膚的顏色在著色器裡用同樣的算法畫，邊緣才會平滑 */
const rimR = (x, y, z) => { const d = vsub([Math.abs(x), y, z], LIDC), h = vdot(d, EYEA); return h < -0.75 ? 9 : Math.sqrt(Math.max(0, vdot(d, d) - h * h)); };
const noseR = (x, y, z) => Math.hypot(x / 1.2, (y - NOSE[1] + 0.1) / 1.04, (z - NOSE[2]) / 1.05);
/* 眼眶邊緣一圈不長毛，內側眼角多留一點，邊緣才乾淨 */
const rimBare = (x, y, z) => { const r = rimR(x, y, z); if (r > 1.3) return false; const h = vdot(vsub([Math.abs(x), y, z], LIDC), EYEA); return r < 1 + 0.24 * clamp(h, 0, 0.45) + 0.07 * sstep(0.2, -0.6, Math.abs(x) - LIDC[0]); };
const bare = (x, y, z, jaw) => (jaw ? y > lipY(z) - 0.22 - 0.2 * sstep(HD[2] + 10, HD[2] + 8, z) : rimBare(x, y, z) || noseR(x, y, z) < 1 || (z > HD[2] + 5 && y > lipY(z) - 0.25 && jawD(Math.abs(x), y, z) < 0.3) || (y < 0.5 && z > -40 && y < 0.35));
const gradN = (f, x, y, z, e = 0.06) => vnorm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
/* 某一點的毛：長度、方向、膨度、顏色，還有跟著哪些骨頭動 */
const _e = new Float64Array(PRIM.length);
function furAt(x, y, z) {
  const sd = x < 0 ? -1 : 1, ax = Math.abs(x); let mn = 1e9; PRIM.forEach((q, i) => { _e[i] = pd(q, ax, y, z); if (_e[i] < mn) mn = _e[i]; });
  const W = new Map(), o = { L: 0, lf: 0, cr: 0, fl: [0, 0, 0], w: null, hd: 0 }; let sum = 0;
  PRIM.forEach((q, i) => { const w = Math.exp(-(_e[i] - mn) / q.s * 1.6); if (w < 0.01) return; const n = BN[q.b] ?? BN[q.b + (sd > 0 ? 'L' : 'R')]; W.set(n, Math.max(W.get(n) || 0, w)); sum += w; o.L += q.L * w; o.lf += q.lf * w; o.cr += q.cr * w; o.fl = vmad(o.fl, [q.fl[0] * sd, q.fl[1], q.fl[2]], w); if (q.b === 'hd') o.hd += w; });
  o.L /= sum; o.lf /= sum; o.cr /= sum; o.hd /= sum; let L = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4), t = L.reduce((s, e) => s + e[1], 0); o.w = L.map(([i, w]) => [i, w / t]); while (o.w.length < 4) o.w.push([0, 0]); return o;
}
