/* ───────── 毛 ─────────
   在皮膚上撒下幾十萬個毛根，每一根都有自己的長度、粗細、顏色，並且往附近的一小撮靠攏 */
const FUR = { long: null, short: null, STRIDE: 60 };
/* 嘴邊的鬍鬚根：一排一排深色的小點，鬍鬚就從這些點長出來 */
const DOTS = [[11.9, -1.15], [11.3, -0.95], [10.6, -0.85], [9.8, -0.8], [11.6, -1.5], [10.95, -1.35], [10.2, -1.25], [9.4, -1.2], [11.25, -1.85], [10.55, -1.75], [9.8, -1.68], [9.0, -1.6]].map(([z, y]) => { let p = ML(2.6, y, z); for (let i = 0; i < 40; i++) p[0] -= solid(...p) * 0.7; return p; });
const sn = (v) => clamp(Math.round(v * 32767), -32767, 32767);
/* 每根毛 21 個數字：毛根、皮膚朝向、毛的方向、長度、膨度、頂點編號、粗細、顏色、暗度、種類（1 一般、0 鬍鬚、2 上眼皮、3 下眼皮）、往一撮的中心靠多少 */
const HF = 21;
function growFur(M, dense, tuft = 26, vary = 0, thin = 1) { // tuft：大約幾根毛聚成一撮；vary：每一撮的深淺差多少；thin：眼皮毛和鬍鬚的粗細
 
  const T = M.i, P = M.p, N = M.n, Q = M.f, FL = M.fl, FC = M.fc, MC = M.c; let G = new Float32Array(HF * 540000), cnt = 0, carry = 0;
  const room = () => { if ((cnt + 1) * HF > G.length) { const g = new Float32Array(G.length * 1.4 | 0); g.set(G); G = g; } return HF * cnt++; }, put = (o) => { const i = room(); G.set([...o.p, ...o.n, ...o.f, o.L, o.lf, -1, o.wd * thin, ...o.c, o.ao, o.cp, 0, 0, 0], i); };
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2], La = Q[a * 4], Lb = Q[b * 4], Lc = Q[c * 4]; if (!La || !Lb || !Lc) continue; const a3 = a * 3, b3 = b * 3, c3 = c * 3, ux = P[b3] - P[a3], uy = P[b3 + 1] - P[a3 + 1], uz = P[b3 + 2] - P[a3 + 2], vx = P[c3] - P[a3], vy = P[c3 + 1] - P[a3 + 1], vz = P[c3 + 2] - P[a3 + 2], nx0 = uy * vz - uz * vy, ny0 = uz * vx - ux * vz, nz0 = ux * vy - uy * vx;
    const area = Math.sqrt(nx0 * nx0 + ny0 * ny0 + nz0 * nz0) / 2, L = (La + Lb + Lc) / 3, dn = (Q[a * 4 + 2] + Q[b * 4 + 2] + Q[c * 4 + 2]) / 3, wd = 0.026 + 0.016 * Math.min(L, 3); carry += area * dn * dense * Math.min(620, 7 / (L * wd));
    while (carry >= 1) {
      carry--; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, r = rnd(), jt = (rnd() - 0.5) * 0.55, r1 = rnd(), r2 = rnd(), r3 = rnd(), g = 0.93 + rnd() * 0.09;
      const x = P[a3] * w + P[b3] * u + P[c3] * v, y = P[a3 + 1] * w + P[b3 + 1] * u + P[c3 + 1] * v, z = P[a3 + 2] * w + P[b3 + 2] * u + P[c3 + 2] * v, hz = z - HD[2], hy = y - HD[1]; if (L < 1.7 && (y < 0.5 || (hz > 2 && hy > -7)) && bare(x, y, z, M.m[a * 4 + 3] > 0)) continue;
      let nx = N[a3] * w + N[b3] * u + N[c3] * v, ny = N[a3 + 1] * w + N[b3 + 1] * u + N[c3 + 1] * v, nz = N[a3 + 2] * w + N[b3 + 2] * u + N[c3 + 2] * v, l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l;
      let fx = FL[a3] * w + FL[b3] * u + FL[c3] * v, fy = FL[a3 + 1] * w + FL[b3 + 1] * u + FL[c3 + 1] * v, fz = FL[a3 + 2] * w + FL[b3 + 2] * u + FL[c3 + 2] * v; l = fx * nx + fy * ny + fz * nz; fx -= nx * l; fy -= ny * l; fz -= nz * l; l = Math.sqrt(fx * fx + fy * fy + fz * fz); if (l < 1e-3) { fx = 0; fy = nz; fz = -ny; l = Math.sqrt(fy * fy + fz * fz) || 1; } fx /= l; fy /= l; fz /= l;
      const sx = ny * fz - nz * fy, sy = nz * fx - nx * fz, sz = nx * fy - ny * fx; l = 1 / Math.sqrt(1 + jt * jt); let cr = FC[a3] * w + FC[b3] * u + FC[c3] * v, cg = FC[a3 + 1] * w + FC[b3 + 1] * u + FC[c3 + 1] * v, cb = FC[a3 + 2] * w + FC[b3 + 2] * u + FC[c3 + 2] * v, sc = 1; const to = (C, k) => { cr += (C[0] - cr) * k; cg += (C[1] - cg) * k; cb += (C[2] - cb) * k; };
      if (hz > 7 && hy < 1.6 && hy > -5) { /* 嘴巴的毛很短，透出一點灰；鬍鬚根是深色小點 */ to(COL.muz, 0.55 * sstep(7.5, 11.8, hz) * sstep(1.4, 0, hy)); const ax = Math.abs(x); for (const q of DOTS) { const d = (ax - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2; if (d < 0.0196) { to(COL.dot, 0.65 * (1 - sstep(0.05, 0.14, Math.sqrt(d)))); sc = 0.75; } } }
      const o = room(); G[o] = x; G[o + 1] = y; G[o + 2] = z; G[o + 3] = nx; G[o + 4] = ny; G[o + 5] = nz; G[o + 6] = (fx + sx * jt) * l; G[o + 7] = (fy + sy * jt) * l; G[o + 8] = (fz + sz * jt) * l; G[o + 9] = lerp(La * w + Lb * u + Lc * v, L, 0.2) * lerp(0.62, 1.14, Math.sqrt(r1)) * sc; G[o + 10] = clamp((Q[a * 4 + 1] * w + Q[b * 4 + 1] * u + Q[c * 4 + 1] * v) * lerp(0.7, 1.35, r2), 0.05, 0.95); G[o + 11] = r < w ? a : r < w + u ? b : c; G[o + 12] = wd * lerp(0.75, 1.2, r3); G[o + 13] = cr * g; G[o + 14] = cg * g; G[o + 15] = cb * g; G[o + 16] = MC[a * 4 + 3] * w + MC[b * 4 + 3] * u + MC[c * 4 + 3] * v; G[o + 17] = 1;
    }
  }
  const body = cnt;
  /* 眼皮：p 放的是 [橫的位置, 離邊緣多遠, 左右]，真正的位置在著色器裡跟著眨眼算 */
  for (const s of [1, -1]) for (const [cp, n, w] of [[2, 2300, 1.3], [3, 1500, 0.95]]) for (let i = 0; i < n; i++) {
    const lash = cp === 2 && i < 34, x = lash ? (rnd() * 2 - 1) * 0.8 : Math.sign(rnd() - 0.5) * (1 - rnd() ** 1.5) * 0.985, v = rnd() * w, ax = Math.abs(x), ed = sstep(0.16, 0.02, v), inn = sstep(-0.1, -0.8, x), out = Math.max(sstep(0.1, 0.55, v), sstep(0.78, 0.95, ax)); // 越靠外側的毛越長，蓋過眼眶的邊
    put({ p: [x, lash ? 0 : v, s], n: [0, 0, 1], f: vnorm([x * 1.1 + 0.15 + (rnd() - 0.5) * 0.5, 1.05 - ax ** 3, 0]), L: lash ? 0.42 + rnd() * 0.2 : lerp(0.22, 0.85, out) * lerp(0.75, 1.2, rnd()), lf: lash ? 0.84 : lerp(0.2, 0.42, out) + rnd() * 0.12, k: -1, wd: lash ? 0.03 : 0.038, c: vmul(vlerp(vlerp(COL.white, COL.cream, lerp(0.36, 0.12, out)), lash ? COL.lip : COL.grey, lash ? 0.5 : Math.max(ed * (cp === 3 ? 0.3 : 0.6), inn * 0.5 * (1 - out * 0.4))), (cp === 3 ? 0.98 : lerp(0.86, 0.97, out)) + rnd() * 0.09), ao: cp === 3 ? 1 : lerp(0.82, 1, out), cp }); }
  /* 鬍鬚 */
  const whisk = (q, s, f, L, w) => { const N1 = gradN(bodyD, ...q), p = vmad(q, N1, -bodyD(...q)); p[0] *= s; put({ p, n: [N1[0] * s, N1[1], N1[2]], f: vnorm([f[0] * s, f[1], f[2]]), L, lf: 0.72, k: -1, wd: w, c: COL.white, ao: 1, cp: 0 }); };
  for (const s of [1, -1]) { DOTS.forEach((q, i) => whisk([...q], s, [0.5, -0.35 + rnd() * 0.3, -0.7], 2.6 + rnd() * 2.6, 0.03)); for (let i = 0; i < 4; i++) whisk(HL(1.7 + i * 0.35, 2.5 + rnd() * 0.3, 6.9 - i * 0.2), s, [0.5, 0.9, 0.2 - rnd() * 0.5], 2 + rnd() * 1.4, 0.026); }
  /* 打散順序：毛少畫一點時，每個地方才會平均變少 */
  const O = new Uint32Array(cnt); for (let i = 0; i < cnt; i++) O[i] = i; for (let i = cnt - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = O[i]; O[i] = O[j]; O[j] = t; }
  /* 一撮一撮：每根毛的尾端往最近的那一撮的中心靠 */
  const cell = 0.75, nx = 36, ny = 86, nz = 116, cx = (v) => clamp(Math.floor(v / cell) + 18, 1, nx - 2), cy = (v) => clamp(Math.floor(v / cell) + 3, 1, ny - 2), cz = (v) => clamp(Math.floor(v / cell) + 62, 1, nz - 2), head = new Int32Array(nx * ny * nz).fill(-1), ng = Math.floor(cnt / tuft), next = new Int32Array(ng);
  for (let i = 0; i < ng; i++) { const o = O[i] * HF; if (O[i] >= body) continue; const k = cx(G[o]) + nx * (cy(G[o + 1]) + ny * cz(G[o + 2])); next[i] = head[k]; head[k] = i; }
  for (let h = 0; h < body; h++) { const o = h * HF, x = G[o], y = G[o + 1], z = G[o + 2], X = cx(x), Y = cy(y), Z = cz(z), ax = G[o + 3], ay = G[o + 4], az = G[o + 5]; let bd = 1.21, b = -1; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (let e = head[X + i + nx * (Y + j + ny * (Z + k))]; e >= 0; e = next[e]) { const q = O[e] * HF, dx = G[q] - x, dy = G[q + 1] - y, dz = G[q + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < bd && G[q + 3] * ax + G[q + 4] * ay + G[q + 5] * az > 0.4) { bd = d; b = q; } } if (b >= 0) { G[o + 18] = G[b] - x; G[o + 19] = G[b + 1] - y; G[o + 20] = G[b + 2] - z; if (vary) { const e = 1 + vary * (((b / HF * 0.61803) % 1) - 0.7); G[o + 13] *= e; G[o + 14] *= e; G[o + 15] *= e; } } }
  const pack = (long) => { let n = 0; for (let i = 0; i < cnt; i++) if (G[i * HF + 9] > 1.25 === long) n++; const S = FUR.STRIDE, buf = new ArrayBuffer(n * S), F = new Float32Array(buf), I = new Int16Array(buf), B = new Uint8Array(buf); let m = 0;
    for (let i = 0; i < cnt; i++) { const g = O[i] * HF; if (G[g + 9] > 1.25 !== long) continue; const o = m++ * S, f = o / 4, s = o / 2, k = G[g + 11]; F[f] = G[g]; F[f + 1] = G[g + 1]; F[f + 2] = G[g + 2]; for (let j = 0; j < 3; j++) { I[s + 6 + j] = sn(G[g + 3 + j]); I[s + 10 + j] = sn(G[g + 6 + j]); I[s + 14 + j] = sn(G[g + 18 + j] * 0.5); B[o + 52 + j] = Math.round(clamp(Math.sqrt(G[g + 13 + j])) * 255); } I[s + 9] = sn(G[g + 10]); I[s + 13] = sn(rnd() * 2 - 1); I[s + 17] = sn(rnd() * 2 - 1); F[f + 9] = G[g + 9]; F[f + 10] = G[g + 12]; for (let j = 0; j < 4; j++) { B[o + 44 + j] = k < 0 ? BN.hd : M.b[k * 4 + j]; B[o + 48 + j] = k < 0 ? (j ? 0 : 255) : Math.round(M.w[k * 4 + j] * 255); } B[o + 55] = Math.round(clamp(G[g + 16]) * 255); F[f + 14] = G[g + 17]; } return { data: buf, n }; };
  FUR.long = pack(true); FUR.short = pack(false); return cnt;
}
