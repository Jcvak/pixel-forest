/* ───────── 皮膚的網格 ─────────
   從外形取出平滑的表面，每個頂點記住跟著哪些骨頭動；五官另外做 */
const LIN = (r, g, b) => [r, g, b].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const COL = { white: LIN(246, 243, 236), cream: LIN(236, 205, 168), skin: LIN(214, 176, 162), lip: LIN(38, 34, 36), gum: LIN(120, 58, 62), nose: LIN(52, 43, 44), pink: LIN(214, 128, 116), pinkD: LIN(176, 84, 76), grey: LIN(104, 98, 98), tongue: LIN(206, 96, 112), tooth: LIN(238, 230, 212), claw: LIN(70, 60, 58), muz: LIN(186, 172, 170), dot: LIN(58, 42, 42) };
class Mesh {
  constructor() { this.p = []; this.n = []; this.b = []; this.w = []; this.c = []; this.m = []; this.fl = []; this.f = []; this.fc = []; this.i = []; this.k = 0; }
  /* c 皮膚顏色、ao 凹處的暗、m [亮度, 有毛, 透光, 皺紋]；fur 毛的資料，沒有就不長毛 */
  add(p, n, w, c, ao, m, fur) {
    this.p.push(...p); this.n.push(...n); for (let i = 0; i < 4; i++) { this.b.push(w[i] ? w[i][0] : 0); this.w.push(w[i] ? w[i][1] : 0); } this.c.push(...c, ao); this.m.push(...m);
    if (fur) { this.fl.push(...fur.fl); this.f.push(fur.L, fur.lf, fur.dn ?? 1, fur.jit ?? 0.35); this.fc.push(...fur.c); } else { this.fl.push(0, 0, 1); this.f.push(0, 0, 0, 0); this.fc.push(1, 1, 1); } return this.k++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
}
/* 一格一格找出表面經過的地方（surface nets），再推到真正的表面上 */
function netMesh(f, X, Y, Z, put, M) {
  const nx = X.length, ny = Y.length, nz = Z.length, V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), Bk = 4;
  for (let k = 0; k < nz; k += Bk) for (let j = 0; j < ny; j += Bk) for (let i = 0; i < nx; i += Bk) {
    const i1 = Math.min(nx - 1, i + Bk - 1), j1 = Math.min(ny - 1, j + Bk - 1), k1 = Math.min(nz - 1, k + Bk - 1), R = Math.hypot(X[i1] - X[i], Y[j1] - Y[j], Z[k1] - Z[k]) / 2, d = f((X[i] + X[i1]) / 2, (Y[j] + Y[j1]) / 2, (Z[k] + Z[k1]) / 2), far = Math.abs(d) > R * 1.7 + 0.8;
    for (let c = k; c <= k1; c++) for (let b = j; b <= j1; b++) for (let a = i; a <= i1; a++) V[at(a, b, c)] = far ? d : f(X[a], Y[b], Z[c]);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = []; for (let c = 0; c < 8; c++) { const q = V[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(q); if (q < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let p = [0, 0, 0], n = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]), g = (c) => [X[i + (c & 1)], Y[j + ((c >> 1) & 1)], Z[k + (c >> 2)]]; p = vadd(p, vlerp(g(a), g(b), t)); n++; } p = vmul(p, 1 / n);
    const h = Math.max(X[i + 1] - X[i], Y[j + 1] - Y[j], Z[k + 1] - Z[k]) * 0.5; let N = gradN(f, ...p); for (let r = 0; r < 2; r++) { p = vmad(p, N, -clamp(f(...p), -h, h)); N = gradN(f, ...p); } id[at(i, j, k)] = put(p, N);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[at(i, j, k)] < 0, q = (a, b, c, d, r) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (r) { M.tri(a, b, c); M.tri(a, c, d); } else { M.tri(a, c, b); M.tri(a, d, c); } };
    if (s !== V[at(i + 1, j, k)] < 0) q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== V[at(i, j + 1, k)] < 0) q(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== V[at(i, j, k + 1)] < 0) q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);
  }
}
const steps = (...S) => { const o = []; for (const [a, b, h] of S) { const n = Math.round((b - a) / h); for (let i = 0; i < n; i++) o.push(a + (b - a) * i / n); } o.push(S.at(-1)[1]); return o; };
const occ = (f, p, n, D) => { let o = 0; for (const [d, w] of D) o += clamp((d - f(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d)) / d) * w; return clamp(1 - o); };
const only = (b) => [[BN[b], 1]];

/* 身體和頭（不含下巴） */
function buildBody(M) {
  const X = steps([-11.9, -6.6, 0.42], [-6.6, 6.6, 0.24], [6.6, 11.9, 0.42]), Y = steps([-0.6, 5, 0.32], [5, 41, 0.52], [41, 43, 0.34], [43, 50.4, 0.2], [50.4, 57, 0.32]), Z = steps([-41.6, 8, 0.54], [8, 19, 0.42], [19, 34.4, 0.22]);
  netMesh(bodyD, X, Y, Z, (p, n) => {
    const u = furAt(...p), sd = p[0] < 0 ? -1 : 1, h = [Math.abs(p[0]), p[1] - HD[1], p[2] - HD[2]], ao = occ(solid, p, n, [[1.2, 0.2], [3, 0.3], [6, 0.32], [11, 0.25]]); let fl = u.fl, L = u.L, lf = u.lf, dn = 1, c = vlerp(COL.white, COL.cream, clamp(u.cr + (1 - u.hd) * 0.34 * sstep(0, 0.9, n[1]) * sstep(24, 31, p[1]))), sk = COL.skin, gl = 0.25, fur = 1, jit = 0.35;
    if (h[2] > 0.5 && h[1] > -7) { // 臉：毛從鼻子往後長，靠近眼睛和嘴唇的地方變短、變黑
      const k = u.hd * sstep(0.5, 3.5, h[2]); fl = vnorm(vadd(vmul(vnorm(fl), 1 - k * 0.72), vmul(vnorm(vsub(p, ML(0, -0.6, 12.6))), k * 0.72)));
      const rr = rimR(...p), inner = sstep(0.6, -0.8, h[0] - J.eye[0]) * sstep(1.2, -0.4, p[1] - J.eye[1]); if (rr < 4) { fl = vnorm(vmad(fl, vnorm(vsub(p, [J.eye[0] * sd, J.eye[1], J.eye[2]])), 1.8 * sstep(2.8, 1.2, rr))); L *= lerp(0.55, 1, sstep(1.1, 2.4, rr)); c = vlerp(c, COL.grey, sstep(1.3 + inner * 0.75, 1.1, rr) * (0.14 + 0.2 * LINER + (0.62 - 0.12 * LINER) * inner)); }
      const jd = jawD(h[0], p[1], p[2]), nd = noseR(...p), lp = sstep(1.5, 0.3, jd) * sstep(3.5, 5, h[2]) * sstep(-0.4, 0.1, p[1] - lipY(p[2])); if (lp > 0 && h[2] < 11.5) { fl = vnorm(vadd(vnorm(fl), [0, -1.5 * lp, 0])); L = lerp(L, 0.95, lp); lf = lerp(lf, 0.4, lp); } if (h[2] > 5 && jd < 0.75) { const g = sstep(0.7, 0.25, jd); L *= 1 - g * 0.45; c = vlerp(c, COL.grey, g * 0.4); } if (nd < 1.6) { L *= lerp(0.5, 1, sstep(1, 1.6, nd)); c = vlerp(c, COL.grey, sstep(1.3, 1, nd) * 0.45); }
      
    }
    if (p[1] < 0.5 && n[1] < -0.4) { fur = 0; sk = COL.claw; }
    if (p[1] < 3) dn = 1.1; { const g = sstep(5.5, 3, Math.abs(p[1] - J.hk[1] + 1)) * sstep(-0.6, 0.6, p[2] - lerp(J.mt[2], J.hk[2], (p[1] - J.mt[1]) / 7)) * sstep(-8, -9, p[2]); dn += 1.5 * g; L *= 1 + 0.3 * g; } /* 腳踝前面 */ if (n[1] < -0.5 && p[1] > 18 && p[1] < 34) { L *= 0.85; dn = 0.75; }
    return M.add(p, n, u.w, sk, ao, [gl, fur, 0.15, 0], fur ? { fl, L, lf, dn, c, jit } : null);
  }, M);
}
/* 下巴、鼻子 */
function buildFace(M) {
  netMesh(jawD, steps([-3, 3, 0.2]), steps([MY - 5.6, MY - 1, 0.18]), steps([HD[2] + 1.8, HD[2] + 12.8, 0.24]), (p, n) => {
    const h = [Math.abs(p[0]), p[1] - HD[1], p[2] - HD[2]], w = sstep(2.6, 5.4, h[2]), W = [[BN.jaw, w], [BN.nk2, (1 - w) * 0.5], [BN.hd, (1 - w) * 0.5]], fur = true;
    return M.add(p, n, W, COL.skin, lerp(0.55, 0.9, sstep(0.2, 1.6, lipY(p[2]) - p[1])), [0.25, 1, 0.1, 3 / 255], fur ? { fl: vnorm(vlerp([Math.sign(p[0]) * 0.2, -0.25, -1], [p[0] * 0.4, -1, -0.2], sstep(9, 11, h[2]))), L: lerp(0.55, 1.6, sstep(8, 3, h[2])), lf: 0.34, dn: 1, c: COL.white } : null);
  }, M);
  const el = (x, y, z, a, r) => { const u = (x - a[0]) / r[0], v = (y - a[1]) / r[1], w = (z - a[2]) / r[2], k0 = Math.hypot(u, v, w), k1 = Math.hypot(u / r[0], v / r[1], w / r[2]) || 1e-6; return k0 * (k0 - 1) / k1; };
  const NS1 = 0.88, nose = (X, Y, Z) => nose1(X / NS1, (Y - NOSE[1]) / NS1, (Z - NOSE[2]) / NS1) * NS1, nose1 = (x, y, z) => { x = Math.abs(x); let d = smin(el(x, y, z, [0, 0, 0], [1.22, 0.92, 1.02]), el(x, y, z, [0, -0.5, -0.02], [0.85, 0.74, 0.84]), 0.9); d = smax(d, -el(x, y, z, [0.56, -0.12, 0.98], [0.3, 0.32, 0.55]), 0.16); d = smax(d, -el(x, y, z, [0.98, -0.34, 0.5], [0.4, 0.1, 0.36]), 0.16); return smax(d, -el(x, y, z, [0, -0.8, 0.95], [0.06, 0.75, 0.4]), 0.14); };
  netMesh(nose, steps([-1.6, 1.6, 0.085]), steps([NOSE[1] - 1.6, NOSE[1] + 1.2, 0.085]), steps([NOSE[2] - 1.3, NOSE[2] + 1.4, 0.085]), (p, n) => { const ao = occ(nose, p, n, [[0.15, 0.4], [0.35, 0.5], [0.6, 0.3]]); return M.add(p, n, only('hd'), COL.nose, ao, [0.8, 0, 0.05, 1]); }, M);
}
/* 參數曲面：g(u, v) 給出位置，u 橫、v 直 */
function sheet(M, nu, nv, g, put, flip) {
  const id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv, e = 1e-3, du = vsub(g(Math.min(1, u + e), v), g(Math.max(-1, u - e), v)), dv = vsub(g(u, Math.min(1, v + e)), g(u, Math.max(0, v - e))); let n = vcross(du, dv); if (vlen(n) < 1e-12) n = vcross(vsub(g(0.5, 0.97), g(-0.5, 0.97)), vsub(g(0, 0.98), g(0, 0.9))); n = vnorm(n); if (flip) n = vmul(n, -1); id.push(put(g(u, v), n, u, v)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * (nu + 1) + i], b = a + 1, c = a + nu + 1, d = c + 1; if (flip) { M.tri(a, c, b); M.tri(b, c, d); } else { M.tri(a, b, c); M.tri(b, d, c); } }
}
/* 耳朵：三角形、微微捲成杯狀，裡面粉紅、外面短毛。u = -1 是靠頭頂的那一邊 */
function buildEars(M) {
  const wide = (v) => EAR.half * Math.pow(Math.max(0, 1 - v), 0.6) * (1 + 0.62 * v) * lerp(0.7, 1, sstep(0, 0.28, v)), loc = (u, v, back) => { const cup = 1.75 * (1 - v) ** 1.3 + 0.3, w = wide(v); return [u * w + 0.25 * v, v * EAR.len - 1.7 * (1 - v) ** 4 - 0.9 * (1 - v) * (1 - v) * (u * u) * 0.6, cup * (u * u - 0.35) - 0.25 * Math.sin(v * 3) - (back ? 0.28 * (1 - u ** 4) * (1 - v * 0.6) + 0.05 : 0)]; };
  for (const s of [1, -1]) for (const back of [0, 1]) {
    const wd = (l) => { const q = vadd(J.ear, qrot(EAR.q, l)); return [q[0] * s, q[1], q[2]]; }, dir = (l) => { const q = qrot(EAR.q, l); return [q[0] * s, q[1], q[2]]; }, S2 = s > 0 ? 'L' : 'R';
    sheet(M, 14, 18, (u, v) => wd(loc(u, v, back)), (p, n, u, v) => {
      const a = sstep(0.28, 0.52, v), b = sstep(0.6, 0.84, v), W = [[BN['e0' + S2], 1 - a], [BN['e1' + S2], a * (1 - b)], [BN['e2' + S2], a * b]], ed = sstep(0.55, 0.97, Math.abs(u)); let fur, c;
      if (back) { c = vlerp(COL.skin, COL.cream, 0.4); fur = { fl: dir([u * 0.35, 1, 0]), L: lerp(0.95, 0.55, v), lf: 0.3, dn: 2.2, c: vlerp(COL.white, COL.cream, 0.25 + 0.55 * ed) }; }
      else { c = vlerp(vlerp(COL.pinkD, COL.pink, sstep(0, 0.6, v) * 0.7 + 0.3 * u * u), COL.cream, ed * 0.6); const low = sstep(0.34, 0.02, v), e2 = sstep(0.5, 0.9, Math.abs(u)); fur = { fl: dir([u * 0.9 + (u < 0 ? 0.55 : -0.1), 0.9, 0.5]), L: Math.max(lerp(0.32, 0.85, e2), low * (u < -0.2 ? 1.2 : 2.3)), lf: lerp(0.35, 0.6, Math.max(low, e2)), dn: Math.max(0, e2 * 0.95 - 0.03, low * 0.45), c: vlerp(COL.white, COL.cream, 0.2 + ed * 0.3) }; }
      return M.add(p, n, W, c, back ? 0.95 : lerp(0.5, 0.95, sstep(0, 0.55, v)), [0.25, back ? 1 : ed, 1, 0], fur);
    }, back ? s > 0 : s < 0);
  }
}
/* 舌頭、牙齒、爪子 */
function buildBits(M) {
  const z0 = TG[0][2], z1 = TG[3][2], tw = (v) => mf(1.22, 1.02) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.62) / 0.38) ** 2.5)) * lerp(0.85, 1.12, v), TW = (v) => { const z = lerp(z0, z1, v), a = sstep(TG[1][2] - 1.2, TG[1][2] + 1.2, z), b = sstep(TG[2][2] - 1.2, TG[2][2] + 1.2, z); return [[BN.tg0, 1 - a], [BN.tg1, a * (1 - b)], [BN.tg2, a * b]]; };
  const ev = (v) => 1 - (1 - v) ** 1.9; for (const top of [1, 0]) sheet(M, 12, 24, (u, v0) => ((v) => [u * tw(v), TG[0][1] + (top ? 0.2 : -0.2) * Math.sqrt(Math.max(0, 1 - u ** 4)) * (v > 0.995 ? 0 : 1) + (top ? -0.16 * Math.exp(-u * u * 18) + 0.1 * u * u : 0.1 * u * u), lerp(z0, z1, v)])(ev(v0)), (p, n, u, v0) => { const v = ev(v0); return M.add(p, n, TW(v), vmul(COL.tongue, top ? lerp(1, 0.72, Math.exp(-u * u * 22)) : 0.8), 1, [0.5, 0, 0.6, 2]); }, !!top);
  const spike = (a, d, r, L, w, c) => { const q = frame(d, X1), N = 8, id = []; for (let j = 0; j <= 4; j++) for (let i = 0; i < N; i++) { const t = j / 4, R = r * Math.sqrt(1 - t * t * 0.97), an = i / N * TAU, o = [Math.cos(an), Math.sin(an), 0]; id.push(M.add(vadd(a, mrot(q, [o[0] * R, o[1] * R - t * t * L * 0.14, t * L])), mrot(q, o), w, c, 1, [0.8, 0, 0.1, 0])); } for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) { const a0 = id[j * N + i], b0 = id[j * N + (i + 1) % N], c0 = id[(j + 1) * N + i], d0 = id[(j + 1) * N + (i + 1) % N]; M.tri(a0, b0, c0); M.tri(b0, d0, c0); } };
  for (const s of [1, -1]) {
    spike(ML(mf(1.0, 0.64) * s, mf(-2.1, -1.95), 11.0), [0.1 * s, -1, 0.1], 0.2, mf(0.8, 0.66), only('hd'), COL.tooth); spike(ML(mf(0.72, 0.55) * s, -2.3, 11.3), [0.14 * s, 1, 0.12], 0.18, 0.75, only('jaw'), COL.tooth);
    for (const i of [0.18, 0.5]) spike(ML(i * s, -2.0, 12.0 - i * 0.6), [0, -1, 0.1], 0.14, 0.26, only('hd'), COL.tooth);
    for (const [b, z] of [['tf', 14.5], ['th', -9.6]]) [[-1.42, -0.55], [-0.5, 0.15], [0.5, 0.15], [1.42, -0.55]].forEach(([dx, dz]) => spike([(J[b][0] + dx) * s, 1.05, z + dz - 0.3], [0, -0.42, 1], 0.2, 0.95, only(b + (s > 0 ? 'L' : 'R')), COL.claw));
  }
}
