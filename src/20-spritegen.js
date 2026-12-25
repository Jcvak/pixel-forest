/* ───────── 像素素材生成器 ─────────
   每個像素記錄：材質 m、法線 nx/ny（y 向下）、明暗 s、透光 t、葉片編號 id、積雪權重 sn
   光照在 GPU 端用這些資料即時計算，所以同一張素材能適應所有天氣與時間 */
class Spr {
  constructor(w, h) {
    this.w = Math.max(1, Math.ceil(w)); this.h = Math.max(1, Math.ceil(h));
    const n = this.w * this.h;
    this.m = new Uint8Array(n); this.nx = new Float32Array(n); this.ny = new Float32Array(n);
    this.s = new Float32Array(n); this.t = new Float32Array(n); this.id = new Float32Array(n); this.sn = new Float32Array(n);
  }
  at(x, y) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
  put(x, y, m, nx = 0, ny = 0, s = 1, t = 0, id = 0) {
    const i = this.at(x, y); if (i < 0) return;
    this.m[i] = m; this.nx[i] = nx; this.ny[i] = ny; this.s[i] = s; this.t[i] = t; this.id[i] = id;
  }
  mul(x, y, k) { const i = this.at(x, y); if (i >= 0 && this.m[i]) this.s[i] *= k; }
  solid(x, y) { const i = this.at(x, y); return i >= 0 && this.m[i] > 0; }
}

/* 朝上、且上方有空隙的像素會先積雪 */
function bakeSnow(S, o = {}) {
  const depth = o.depth ?? 5, gap = o.gap ?? 3, face = o.face ?? 0.8, seed = o.seed ?? 1;
  for (let x = 0; x < S.w; x++) {
    let empty = 99, run = 0, active = false;
    const d = depth * (0.55 + 0.9 * vnoise(x * 0.35, seed, 7));
    for (let y = 0; y < S.h; y++) {
      const i = y * S.w + x;
      if (!S.m[i]) { empty++; run = 0; active = false; continue; }
      if (run === 0) active = empty >= gap;
      run++; empty = 0;
      let e = active ? 1.05 - (run - 1) / Math.max(1, d) : 0;
      e = Math.max(e, (-S.ny[i] - 0.3) * 1.5 * face);
      S.sn[i] = clamp(e);
    }
  }
  return S;
}

/* 一片葉：尖橢圓，左右半葉明暗不同，並在下方葉片投下陰影 */
function leafStamp(S, cx, cy, a, len, wid, m, nx, ny, s, t, id, sh = 0.64) {
  const c = Math.cos(a), d = Math.sin(a), Rr = Math.ceil(len / 2) + 1;
  const x0 = Math.floor(cx - Rr), x1 = Math.ceil(cx + Rr), y0 = Math.floor(cy - Rr), y1 = Math.ceil(cy + Rr);
  const L = len / 2, W = wid / 2;
  if (sh < 1) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y - 0.5 - cy, u = (dx * c + dy * d) / L, v = (-dx * d + dy * c) / W;
    if (Math.abs(u) <= 1 && Math.abs(v) <= 1.05 - u * u) S.mul(x, y, sh);
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = (dx * c + dy * d) / L, v = (-dx * d + dy * c) / W;
    if (Math.abs(u) <= 1 && Math.abs(v) <= 1.05 - u * u) {
      const k = v < 0 ? 1 : -1;
      S.put(x, y, m, nx - k * d * 0.12, ny - k * 0.1, s + k * 0.06 + u * 0.05, t, id);
    }
  }
}

/* 沿曲線擠出一根圓柱（枝、根、莖）。fn(t,k,len) 回傳 [材質,明暗,法線擾動] */
function stroke(S, P, rad, fn, step = 0.35) {
  let L = 0, a = P(0); for (let i = 1; i <= 16; i++) { const b = P(i / 16); L += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
  const N = Math.max(2, Math.ceil(L / step));
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = P(t), q = P(Math.min(1, t + 0.02)), o = P(Math.max(0, t - 0.02));
    let tx = q[0] - o[0], ty = q[1] - o[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const r = Math.max(0.5, rad(t));
    for (let k = -r; k <= r; k += 0.45) {
      const kk = k / r, x = p[0] - ty * k, y = p[1] + tx * k;
      const f = fn(t, kk, t * L); if (!f) continue;
      S.put(x, y, f[0], -ty * kk * 0.9 + (f[2] || 0), tx * kk * 0.9, f[1], f[3] || 0, f[4] || 0);
    }
  }
}
const quad = (a, b, c) => (t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; };

/* 樹皮：縱向裂紋寬窄不一、會分岔匯合，偶爾有斜向短裂 */
function barkAt(u, v, seed, cw, ch) {
  const uu = u + (vnoise(v * 0.026, seed * 1.7, 3) - 0.5) * cw * 2.8 + (vnoise(u * 0.11, v * 0.03, seed) - 0.5) * cw * 2.4;
  const c = Math.floor(uu / cw), fx = uu / cw - c, wid = 0.35 + 1.5 * vnoise(c * 3.3, v * 0.075, seed + 2), d = Math.min(fx, 1 - fx) * cw;
  if (d < wid * 0.5) return [0, 0.46];
  let ao = 1 + (vnoise(c * 1.7, v * 0.05, seed + 5) - 0.5) * 0.34;
  if (fx * cw < wid * 0.5 + 1) ao += 0.12;
  else {
    const L = ch * (0.8 + 1.1 * hash2(c, seed, 6)), vv = (v + hash2(c, seed, 5) * ch * 2 + fx * 4) / L, rr = Math.floor(vv), fy = (vv - rr) * L;
    if (fy < 1 && fx < 0.3 + 0.6 * hash2(c, rr, seed + 9)) ao *= 0.66; else if (fy < 2 && fx < 0.5) ao += 0.07;
  }
  return [(fx - 0.5) * 0.85, ao];
}

/* ── 樹幹 ── */
function genTrunk(r, o) {
  const seed = r.int(1, 9999), below = o.below ?? 9, rootLen = o.rootLen ?? 0;
  const lean = o.lean ?? 0, wob = o.wob ?? 6, flare = o.flare ?? o.r0 * 0.5, fk = o.fk ?? o.r0 * 0.7;
  const half = o.r0 + flare + rootLen + Math.abs(lean) + wob + 3;
  const S = new Spr(half * 2, o.h + below), cx0 = half, yb = o.h;
  const cxAt = (y) => { const k = (yb - y) / o.h; return cx0 + lean * Math.pow(Math.max(0, k), 1.3) + (vnoise(y * 0.013, seed, 2) - 0.5) * wob * clamp(k * 4); };
  const rAt = (y) => { const k = clamp((yb - y) / o.h); return lerp(o.r0, o.r1, Math.pow(k, 0.8)) + flare * Math.exp(-Math.max(0, yb - y) / fk) + (vnoise(y * 0.06, seed, 4) - 0.5) * o.r0 * 0.12; };
  const mat = o.mat ?? M.bark, cw = o.cw ?? 6, ch = o.ch ?? 15, birch = o.kind === 'birch';
  const mossAmt = o.moss ?? 0;
  const surf = (x, y, u, au, v, th) => { // th 有值時是展開圖：nx 只存樹皮起伏，圓柱的曲面由著色器加上
    const wrap = th !== undefined, cu = wrap ? 0 : u;
    let nx, ny = -0.04, s, m = mat, t = 0, id = hash2(x, y, seed);
    if (birch) {
      nx = cu * 0.92; s = 0.94 + (vnoise(au * 0.3, v * 0.08, seed) - 0.5) * 0.18;
      const row = Math.floor(v / 5.5), rv = v - row * 5.5, h0 = hash2(row, 1, seed);
      const c = (h0 - 0.5) * 2, wl = 0.12 + 0.5 * hash2(row, 2, seed), uu = wrap && Math.abs(th) > 1.45 ? th - Math.sign(th) * 2.4 : u;
      if (rv < 1.2 && Math.abs(uu - c) < wl * 0.8 && h0 > 0.12) { m = M.birchMark; s = 0.9; }
      else if (vnoise(au * 0.35 + 9, v * 0.035, seed + 3) > 0.8) { m = M.birchMark; s = 0.75; }
      const base = clamp((v - (yb - 26)) / 26); if (vnoise(au * 0.4, v * 0.12, seed + 5) < base * 0.75) { m = M.birchMark; s = 0.8; }
    } else {
      const [dn, ao] = barkAt(au, v, seed, cw, ch);
      nx = wrap ? dn : u * 0.9 + dn * (1 - Math.abs(u) * 0.7); s = ao;
    }
    if (mossAmt > 0) {
      const base = clamp(1 - (yb - v) / (o.h * 0.34)), side = clamp(-u * 0.7 + 0.25);
      const n = fbm(x * 0.085, v * 0.05, 3, seed + 8);
      if (n + base * 0.42 + side * 0.22 > 1.14 - mossAmt * 0.42) {
        m = M.moss; const g = hash2(x, y, 5); ny = -0.3 + (vnoise(x * 0.4, y * 0.4, 3) - 0.5) * 0.9; nx = cu * 0.75 + (g - 0.5) * 0.3; s = 0.72 + g * 0.3;
      }
    }
    // 圓柱邊緣輕微壓暗，讓樹幹從背景中分離
    if (!wrap) s *= 1 - Math.pow(Math.abs(u), 5) * 0.35;
    return [m, nx, ny, s, t, id];
  };
  const rootStroke = (sd, len, yEnd, r0, T = S, at = null) => {
    if (o.bare) return;
    const y0 = yb - lerp(5, 15, Math.min(1, Math.abs(sd))) * (o.r0 / 28), y1 = yb + yEnd, x0 = at ? at[0] : cxAt(yb) + sd * o.r0 * 0.72, x1 = at ? at[1] : cxAt(yb) + sd * (o.r0 + len);
    stroke(T, quad([x0, y0], [lerp(x0, x1, 0.45), lerp(y0, y1, 0.75)], [x1, y1]), (t) => lerp(r0, 1.0, Math.pow(t, 0.75)), (t, k, l) => {
      const [dn, ao] = barkAt(k * r0 + 40 * sd, l, seed + 3, Math.max(3, cw * 0.7), ch);
      const mossy = mossAmt > 0 && k < 0.1 && vnoise(l * 0.12, sd * 5, seed) < mossAmt * 0.9 && Math.abs(k) < 0.95;
      return mossy ? [M.moss, 0.8 + hash2(l * 2, k * 8, 3) * 0.3, 0] : [mat, ao * (1 - clamp(k) * 0.35), dn * 0.4];
    });
  };
  const nr = o.roots ?? 0, roots = [];
  for (let i = 0; i < nr; i++) { const sd = nr === 1 ? 0 : (i / (nr - 1)) * 2 - 1; roots.push([sd + r.range(-0.08, 0.08), rootLen * r.range(0.55, 1) * Math.pow(Math.abs(sd), 0.8), lerp(below - 2, 1, Math.abs(sd)), o.r0 * r.range(0.26, 0.36)]); }
  roots.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  for (const q of roots) if (Math.abs(q[0]) > 0.55) rootStroke(...q);
  for (let y = 0; y <= yb + 1; y++) {
    const c = cxAt(y), rr = rAt(y);
    for (let x = Math.floor(c - rr); x <= Math.ceil(c + rr); x++) {
      const u = (x + 0.5 - c) / rr; if (Math.abs(u) > 1) continue;
      S.put(x, y, ...surf(x, y, u, Math.asin(clamp(u, -1, 1)) * rr, y));
    }
  }
  for (const q of roots) if (Math.abs(q[0]) <= 0.55) rootStroke(...q);
  if (o.bare) for (let y = yb + 1; y < yb + below; y++) { const c = cxAt(yb), rr = rAt(yb) * Math.sqrt(1 - ((y - yb) / below) ** 2); for (let x = Math.floor(c - rr); x <= Math.ceil(c + rr); x++) { const u = (x + 0.5 - c) / rr; if (Math.abs(u) > 1) continue; const q = surf(x, y, u, Math.asin(clamp(u, -1, 1)) * rr, y); q[3] *= 0.86; S.put(x, y, ...q); } }
  if (o.hole) {
    const hy = yb - o.hole.y, hx = cxAt(hy) + (o.hole.x || 0), a = o.hole.rx, b = o.hole.ry;
    for (let y = -b - 4; y <= b + 4; y++) for (let x = -a - 4; x <= a + 4; x++) {
      const d = Math.hypot(x / a, y / b), d2 = Math.hypot(x / (a + 2.6), y / (b + 3));
      if (d < 1) S.put(hx + x, hy + y, M.dark, 0.3, 0.5, 0.12 + clamp(y / b) * 0.22, 0, 0);
      else if (d2 < 1) S.put(hx + x, hy + y, mat, -x / a * 0.55, -y / b * 0.55, 1.02 - clamp(y / b) * 0.05, 0, 0);
    }
  }
  const ivy = [];
  if (o.ivy) {
    // 沿樹幹攀爬的常春藤
    for (let v = 0; v < o.ivy; v++) {
      let u = r.range(-0.7, 0.7); const top = yb - o.h * r.range(0.4, 0.8), ph = r() * 9;
      for (let y = yb - 1; y > top; y -= 1.6) {
        u = clamp(u + n1(y * 0.05 + ph, v) * 0.05, -0.85, 0.85);
        const x = cxAt(y) + u * rAt(y), k = (yb - y) / (yb - top);
        S.put(x, y, M.barkDark, u, 0, 0.6); let L = null;
        if (r() < 0.95 - k * 0.45) { L = [r.range(-3.5, 3.5), r.range(-1.5, 1.5), r.range(0.3, 2.8), r.range(3.4, 5), r.range(2.6, 3.4), r() < 0.3 ? M.leafA : M.ivy, r.range(-0.3, 0.3), r.range(-0.5, 0.2), r.range(0.75, 1.08), 0.5, r()]; leafStamp(S, x + L[0], y + L[1], L[2], L[3], L[4], L[5], u * 0.7 + L[6], ...L.slice(7)); }
        ivy.push([v, y, Math.asin(u), L]);
      }
    }
  }
  bakeSnow(S, { depth: 4, gap: 2, face: 0.35, seed });
  return { S, ax: cx0, ay: yb, cxAt: (up) => cxAt(yb - up) - cx0, rAt: (up) => rAt(yb - up), cyl: unrollTrunk() };

  /* 樹皮展開圖：繞著樹幹一整圈，每一列的弧長等於該高度的半徑乘上角度，正面 (角度 0) 與上面的圖相同。
     繪製時依鏡頭方位決定露出哪一面，樹幹就有真正的厚度。左邊另放往兩側伸的根，中間一欄記錄每一列的中心與半徑 */
  function unrollTrunk() {
    const TM = 2.95, H = S.h + 6, rows = []; let rm = 0;
    for (let y = 0; y < H; y++) { const yy = Math.min(y, yb), k = o.bare && y > yb ? Math.sqrt(Math.max(0.02, 1 - ((y - yb) / below) ** 2)) : 1, rr = rAt(yy) * k; rows.push([cxAt(yy), rr]); rm = Math.max(rm, rr); }
    let a = S.w, b = 0; for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.m[y * S.w + x]) { a = Math.min(a, x); b = Math.max(b, x); } a = Math.max(0, a - 4); const wf = Math.min(S.w, b + 5) - a;
    const cu = Math.ceil(TM * rm) + 1, U = new Spr(cu * 2, H), K = new Spr(S.w, H);
    for (let y = 0; y < (o.bare ? yb + below : yb + 2); y++) { const [c, rr] = rows[y]; for (let x = 0; x < U.w; x++) {
      const arc = x + 0.5 - cu, th = arc / rr; if (Math.abs(th) > TM) continue; const u = Math.sin(th), q = surf(Math.floor(c + arc), y, u, arc, y, th); if (y > yb && o.bare) q[3] *= 0.86; U.put(x, y, ...q); } }
    // 根：兩側的留在平面上，前方與背面的畫在樹皮上，跟著一起轉
    const r1 = rAt(yb), arcOf = (v) => Math.asin(clamp(v / r1, -0.97, 0.97)) * r1; for (const q of roots) if (Math.abs(q[0]) > 0.55) rootStroke(...q, K); else rootStroke(...q, U, [cu + arcOf(q[0] * o.r0 * 0.72), cu + arcOf(q[0] * (o.r0 + q[1]))]);
    if (nr > 2) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const g = hash2(i, sd, seed), t0 = sd * lerp(1.15, 2.7, (i + g * 0.7) / 3), t1 = t0 + (hash2(sd, i, seed) - 0.5) * 0.5; rootStroke(sd * 0.4, 0, lerp(below - 3, 3, g), o.r0 * lerp(0.24, 0.34, g), U, [cu + t0 * r1, cu + t1 * r1]); }
    if (o.hole) { const hy = yb - o.hole.y, hx = cu + (o.hole.x || 0), p = o.hole.rx, q = o.hole.ry; for (let y = -q - 4; y <= q + 4; y++) for (let x = -p - 4; x <= p + 4; x++) { const d = Math.hypot(x / p, y / q), d2 = Math.hypot(x / (p + 2.6), y / (q + 3)); if (d < 1) U.put(hx + x, hy + y, M.dark, 0.3, 0.5, 0.12 + clamp(y / q) * 0.22, 0, 0); else if (d2 < 1) U.put(hx + x, hy + y, mat, -x / p * 0.55, -y / q * 0.55, 1.02 - clamp(y / q) * 0.05, 0, 0); } }
    // 藤也爬到背面：每一條在另一側再長一條
    for (const back of [1, 0]) for (const [v, y, t0, L] of ivy) { const th = back ? t0 + (v % 2 ? -2.05 : 2.05) : t0; if (Math.abs(th) > TM - 0.1 || (back && y < yb - o.h * (0.28 + 0.13 * v))) continue; const x = cu + th * rows[Math.floor(y)][1]; U.put(x, y, M.barkDark, 0, 0, 0.6); if (L) leafStamp(U, x + L[0], y + L[1], ...L.slice(2)); }
    bakeSnow(U, { depth: 4, gap: 2, face: 0.35, seed }); bakeSnow(K, { depth: 4, gap: 2, face: 0.35, seed });
    const B = new Spr(wf + 1 + U.w, H); for (const k of ['m', 'nx', 'ny', 's', 't', 'id', 'sn']) for (let y = 0; y < H; y++) { for (let x = 0; x < wf; x++) B[k][y * B.w + x] = K[k][y * K.w + x + a]; for (let x = 0; x < U.w; x++) B[k][y * B.w + wf + 1 + x] = U[k][y * U.w + x]; }
    return { S: B, wf, cu, ax: Math.floor(cx0) - a, ay: yb, rows: rows.map(([c, rr]) => [c - a, rr]) };
  }
}

/* ── 從上方看的板根：接在樹幹底部，往兩側與前方伸展，越遠越細，最後沒入草裡（後方的會被樹幹擋住，不畫） ── */
function genRoots(r, o) {
  const { rad, len, n } = o, half = rad + len + 8, S = new Spr(half * 2, half + 26), cx = half, cy = 18, seed = r.int(1, 999), list = [], pt = (a, d) => [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  for (let i = 0; i < n; i++) {
    const a = lerp(-0.1, PI + 0.1, i / (n - 1)) + r.range(-0.1, 0.1), L = len * r.range(0.55, 1), a2 = a + r.range(-0.22, 0.22), w = rad * r.range(0.24, 0.36); list.push([a, a2, rad * 0.62, rad + L, w]);
    if (r() < 0.6) list.push([lerp(a, a2, 0.6), a2 + r.sign() * r.range(0.2, 0.38), rad + L * 0.28, rad + L * r.range(0.7, 1), w * 0.42]);
  }
  for (const [a, a2, d0, d1, w] of list.sort((p, q) => q[4] - p[4])) stroke(S, quad(pt(a, d0), pt(a, lerp(d0, d1, 0.5)), pt(a2, d1)), (t) => lerp(w, 0.6, Math.pow(t, 0.55)), (t, k, l) => {
    const [dn, ao] = barkAt(k * w + 40 * a, l, seed, 4, 14), sh = 1.02 - clamp(k * Math.cos(a) + 0.1) * 0.3;
    return vnoise(l * 0.11, a * 5 + k, seed) < 0.6 - t * 0.35 ? [M.moss, (0.76 + hash2(l * 2, k * 8, 3) * 0.3) * sh, 0, 0.1, hash2(l, k * 9, 1)] : [M.bark, ao * sh, dn * 0.35];
  });
  // 樹幹底部的前緣：明暗接續立面上的樹皮
  for (let y = -6; y <= rad + 6; y++) for (let x = -rad - 5; x <= rad + 5; x++) {
    const a = Math.atan2(y, x), d = Math.hypot(x, y) / (rad * (0.92 + 0.16 * vnoise(a * 3 + 9, 1, seed))); if (d > 1) continue; const u = clamp(x / rad, -0.98, 0.98), [dn, ao] = barkAt(Math.asin(u) * rad, y * 1.6, seed, 6, 15), mo = fbm(x * 0.085, y * 0.07, 3, seed + 8) + 0.16 > 0.55, g = hash2(x, y, 5);
    S.put(cx + x, cy + y, mo ? M.moss : M.bark, u * 0.8 + (mo ? (g - 0.5) * 0.3 : dn * 0.5), mo ? -0.3 + (vnoise(x * 0.4, y * 0.4, 3) - 0.5) * 0.9 : -0.05, (mo ? 0.72 + g * 0.3 : ao) * (1 - Math.pow(d, 6) * 0.3), mo ? 0.1 : 0, hash2(x, y, 7));
  }
  bakeSnow(S, { depth: 9, gap: 1, face: 0.8, seed });
  return { S, ax: cx, ay: cy };
}

/* ── 橫枝：從左端伸向右端，附著點在左端 ── */
function genLimb(r, o) {
  const seed = r.int(1, 9999), W = o.len + 10, H = o.rise + o.r0 * 2 + 40;
  const S = new Spr(W, H), x0 = 2, y0 = H - o.r0 - 8, p0 = [x0, y0], p2 = [x0 + o.len, y0 - o.rise], p1 = [x0 + o.len * 0.45, y0 - o.rise * (o.arch ?? 0.95)];
  const P = quad(p0, p1, p2), rad = (t) => lerp(o.r0, 1.2, Math.pow(t, 0.8));
  const mat = o.mat ?? M.bark, nodes = [];
  const twigs = o.twigs ?? 5;
  for (let i = 0; i < twigs; i++) {
    const t = r.range(0.25, 0.95), a = P(t), up = i % 2 ? 1 : -1, L = r.range(12, 26), b = [a[0] + L * r.range(0.5, 0.9), a[1] - up * L * r.range(0.3, 0.7)];
    stroke(S, quad(a, [lerp(a[0], b[0], 0.6), a[1] - up * 2], b), (q) => lerp(rad(t) * 0.5, 0.6, q), (q, k, l) => [mat, 0.85 - Math.max(0, k) * 0.3, 0]);
    nodes.push([b[0] - x0, b[1] - y0]);
  }
  stroke(S, P, rad, (t, k, l) => {
    const [dn, ao] = barkAt(k * o.r0, l, seed, 4.5, 16);
    if (k < -0.15 && vnoise(l * 0.09, 1, seed) < (o.moss ?? 0.4)) return [M.moss, 0.78 + hash2(l * 1.7, k * 7, 2) * 0.32, 0, 0.1, hash2(l, k * 9, 1)];
    return [mat, ao * (1 - Math.max(0, k) * 0.4), dn * 0.3];
  });
  for (let i = 0; i <= 8; i++) { const q = P(i / 8); nodes.push([q[0] - x0, q[1] - y0]); }
  bakeSnow(S, { depth: 4, gap: 2, face: 0.5, seed });
  return { S, ax: x0, ay: y0, P: (t) => { const q = P(t); return [q[0] - x0, q[1] - y0]; }, rad, nodes, len: o.len };
}

/* ── 葉叢：多個球狀葉團堆疊，葉片像瓦片一樣由下往上鋪 ── */
function genCluster(r, o) {
  const { w, h, len, wid, mats } = o, pad = Math.ceil(len * 1.1) + 1, S = new Spr(w + pad * 2, h + pad * 2), cx = w / 2, cy = h / 2, mg = len * 0.7; // 四周留白，最外圈的葉子才不會被切平
  const rx = w / 2 - mg, ry = h / 2 - mg, nb = o.nb ?? Math.max(4, Math.round((w * h) / 800) + 2), B = [];
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + r.range(-0.5, 0.5), q = i === 0 ? 0.1 : r.range(0.4, 0.8), br = lerp(0.44, 0.66, r()) * Math.min(ry * 1.1, rx * 0.75);
    B.push({ x: clamp(cx + Math.cos(a) * q * rx, mg + br, w - mg - br), y: clamp(cy + Math.sin(a) * q * ry, mg + br * 0.86, h - mg - br * 0.86), r: br, z: r.range(0, 0.8) + Math.sin(a) * 0.5 });
  }
  B.sort((a, b) => a.z - b.z); for (const b of B) { b.x += pad; b.y += pad; }
  const T = o.trans ?? 0.9;
  if (o.dangle) for (let i = 0; i < o.dangle; i++) {
    const b = r.pick(B); let x = b.x + r.range(-0.7, 0.7) * b.r, y = b.y + b.r * 0.6; const n = r.int(3, 6);
    for (let j = 0; j < n; j++) { S.put(x, y, mats[0], 0, 0, 0.5, 0.5, 0); leafStamp(S, x + r.range(-1.5, 1.5), y + len * 0.4, PI / 2 + r.range(-0.7, 0.7), len, wid * 0.9, r() < 0.5 ? mats[0] : mats[1], r.range(-0.4, 0.4), 0.2, 0.7, T, r()); y += len * 0.62; x += r.range(-1, 1); }
  }
  for (const b of B) {
    for (let y = Math.floor(b.y - b.r); y <= b.y + b.r; y++) for (let x = Math.floor(b.x - b.r); x <= b.x + b.r; x++) {
      const ex = (x + 0.5 - b.x) / (b.r * 0.92), ey = (y + 0.5 - b.y) / (b.r * 0.8), d = ex * ex + ey * ey;
      if (d < 1 && !(d > 0.6 && hash2(x, y, 3) < (o.holes ?? 0.25))) S.put(x, y, mats[0], ex * 0.6, ey * 0.6, lerp(0.42, 0.2, (ey + 1) / 2), T * 0.35, 0.5);
    }
    const n = Math.round((PI * b.r * b.r * 0.8) / (len * wid) * (o.dens ?? 2.1)), L = [];
    for (let i = 0; i < n; i++) { const q = Math.sqrt(r()) * 1.03, a = r() * TAU, ex = Math.cos(a) * q, ey = Math.sin(a) * q; L.push([ex, ey, ey + r.range(-0.3, 0.3)]); }
    L.sort((p, q) => q[2] - p[2]);
    for (const [ex, ey] of L) {
      const up = (1 - ey) / 2, ang = Math.atan2(ey * 0.6 + 0.72, ex + r.range(-0.4, 0.4)) + r.range(-0.4, 0.4);
      const mt = r() < up * up * 0.75 ? mats[2] : r() < 0.3 ? mats[0] : mats[1];
      leafStamp(S, b.x + ex * b.r, b.y + ey * b.r * 0.86, ang, len * r.range(0.8, 1.15), wid * r.range(0.85, 1.1), mt,
        ex * 0.78 + r.range(-0.26, 0.26), ey * 0.72 - 0.12 + r.range(-0.24, 0.24), lerp(0.46, 1.02, up) * r.range(0.86, 1.08), T, r());
    }
  }
  bakeSnow(S, { depth: o.snowDepth ?? 5, gap: 3, face: 0.95, seed: r.int(1, 999) });
  return { S, ax: w / 2 + pad, ay: h / 2 + pad, pad };
}

/* ── 針葉樹：一層層下垂的裙襬 ── */
function genConifer(r, o) {
  const { h, w } = o, S = new Spr(w + 6, h + 5), cx = (w + 6) / 2, yb = h, seed = r.int(1, 999), mats = o.mats, sc = h / 100;
  for (let y = Math.floor(h * 0.3); y <= yb + 1; y++) { const rr = lerp(0.7, Math.max(1, w * 0.045), (y / h)); for (let x = -Math.ceil(rr); x <= rr; x++) if (Math.abs(x + 0.01) <= rr) S.put(cx + x, y, M.barkDark, x / rr * 0.8, 0, 0.75 + hash2(x, y >> 1, seed) * 0.2); }
  const tiers = [], out = []; let y = 1; const bot = h * (o.bare ? 1 - o.bare : 0.93);
  while (y < bot) { const k = y / bot; tiers.push([y, k]); y += lerp(2.6, 9.5, k) * Math.max(0.55, sc) * r.range(0.85, 1.15); }
  for (let i = tiers.length - 1; i >= 0; i--) {
    const [ty, k] = tiers[i], W = (w / 2) * Math.pow(k * 0.96 + 0.04, 0.82) * r.range(0.82, 1.06) + 0.8, th = lerp(3, 14, k) * Math.max(0.5, sc); out[i] = [ty, k, W, th];
    const asym = r.range(-0.12, 0.12), per = r.range(2.6, 4.2) * Math.max(0.8, Math.sqrt(sc)), ph = r() * 9;
    for (let x = -Math.ceil(W * 1.15); x <= W * 1.15; x++) {
      const WW = W * (1 + Math.sign(x) * asym), q = Math.abs(x) / WW; if (q > 1) continue;
      const jag = Math.abs(mod(x + ph, per) / per - 0.5) * 2, y0 = ty + Math.pow(q, 1.25) * W * 0.42 - (q > 0.75 ? (q - 0.75) * W * 0.22 : 0);
      const y1 = y0 + th * (1 - q * 0.62) * (0.62 + 0.55 * jag) * (0.8 + 0.4 * vnoise(x * 0.5, i, seed));
      for (let yy = Math.floor(y0); yy <= y1; yy++) {
        const v = clamp((yy - y0) / Math.max(1, y1 - y0)), n = hash2(x, yy >> 1, seed + i);
        const mt = v < 0.3 && n > 0.45 ? mats[2] : n < 0.25 ? mats[0] : mats[1];
        S.put(cx + x, yy, mt, (x / WW) * 0.72 + (jag - 0.5) * 0.35, lerp(-0.62, 0.35, v), lerp(1.04, 0.42, Math.pow(v, 0.8)) * (0.9 + n * 0.2), 0.45, n);
      }
      if (y1 + 1 < S.h) S.mul(cx + x, Math.floor(y1) + 1, 0.55);
    }
  }
  bakeSnow(S, { depth: lerp(1.6, 4, clamp(sc)), gap: 0, face: 1.0, seed });
  // 每層裙襬的上緣都要積雪
  for (const [ty, k] of tiers) { const W = (w / 2) * Math.pow(k, 0.82); for (let x = -W; x <= W; x++) { const q = Math.abs(x) / W, yy = Math.floor(ty + Math.pow(q, 1.25) * W * 0.42); for (let j = 0; j < 3 * Math.max(0.6, sc) + 1; j++) { const i = S.at(cx + x, yy + j); if (i >= 0 && S.m[i]) S.sn[i] = Math.max(S.sn[i], 0.95 - j * 0.22 - hash2(x, j, 4) * 0.2); } } }
  return { S, ax: cx, ay: yb, tiers: out };
}

/* ── 中遠景闊葉樹（整棵一張） ── */
function genRoundTree(r, o) {
  const { h, w } = o, S = new Spr(w + 4, h + 4), cx = (w + 4) / 2, yb = h, tr = o.tr ?? Math.max(1.2, w * 0.05), seed = r.int(1, 999);
  const lean = r.range(-0.08, 0.08) * w, bark = o.bark ?? M.barkDark, cr = o.crown ?? 0.62;
  const tk = (t) => [cx + lean * t * t, lerp(yb, h * 0.22, t)];
  stroke(S, tk, (t) => lerp(tr * 1.25, tr * 0.5, t), (t, k, l) => [bark, 0.8 + (hash2(k * 3, l * 0.5, seed) - 0.5) * 0.25 - Math.max(0, k) * 0.15, 0]);
  for (let i = 0; i < 4; i++) { const t = r.range(0.4, 0.75), a = tk(t), sd = i % 2 ? 1 : -1; stroke(S, quad(a, [a[0] + sd * w * 0.12, a[1] - h * 0.02], [a[0] + sd * w * r.range(0.22, 0.36), a[1] - h * r.range(0.08, 0.18)]), (q) => lerp(tr * 0.55, 0.5, q), () => [bark, 0.75, 0]); }
  const nb = o.nb ?? 8, B = [];
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + r.range(-0.4, 0.4), q = i < 2 ? r.range(0, 0.3) : r.range(0.45, 0.85), br = w * r.range(0.17, 0.26);
    B.push({ x: clamp(cx + lean + Math.cos(a) * q * w * 0.36, br + 1, w + 3 - br), y: clamp(h * cr * 0.5 + Math.sin(a) * q * h * cr * 0.42, br * 0.9 + 1, h * cr), r: br, z: r() * 0.7 + Math.sin(a) * 0.6 });
  }
  B.sort((a, b) => a.z - b.z);
  const { len, wid, mats } = o;
  for (const b of B) {
    for (let y = Math.floor(b.y - b.r); y <= b.y + b.r; y++) for (let x = Math.floor(b.x - b.r); x <= b.x + b.r; x++) { const ex = (x + 0.5 - b.x) / (b.r * 0.94), ey = (y + 0.5 - b.y) / (b.r * 0.82); if (ex * ex + ey * ey < 1) S.put(x, y, mats[0], ex * 0.7, ey * 0.7, lerp(0.55, 0.26, (ey + 1) / 2), 0.4, 0.5); }
    const n = Math.round((PI * b.r * b.r * 0.8) / (len * wid) * 1.9), L = [];
    for (let i = 0; i < n; i++) { const q = Math.sqrt(r()) * 1.03, a = r() * TAU; L.push([Math.cos(a) * q, Math.sin(a) * q, Math.sin(a) * q + r.range(-0.25, 0.25)]); }
    L.sort((p, q) => q[2] - p[2]);
    for (const [ex, ey] of L) { const up = (1 - ey) / 2; leafStamp(S, b.x + ex * b.r, b.y + ey * b.r * 0.88, Math.atan2(ey * 0.5 + 0.6, ex) + r.range(-0.4, 0.4), len * r.range(0.8, 1.2), wid, r() < up * up * 0.8 ? mats[2] : r() < 0.3 ? mats[0] : mats[1], ex * 0.8 + r.range(-0.2, 0.2), ey * 0.75 - 0.1 + r.range(-0.2, 0.2), lerp(0.5, 1.02, up) * r.range(0.9, 1.08), 0.8, r(), 0.72); }
  }
  bakeSnow(S, { depth: 3, gap: 2, face: 0.95, seed });
  return { S, ax: cx, ay: yb };
}

/* ── 草叢 ── */
function genTuft(r, o) {
  const { n, h, spread, mats } = o, w = spread + h * 1.1 + 6, S = new Spr(w, h + 3), cx = w / 2, yb = h + 1, bl = [];
  for (let i = 0; i < n; i++) { const e = r.range(-1, 1); bl.push({ e, h: h * r.range(0.5, 1) * (1 - 0.3 * e * e), z: r() }); }
  bl.sort((a, b) => b.h * 0.6 + b.z * h - (a.h * 0.6 + a.z * h));
  bl.forEach((b, i) => {
    const bx = cx + b.e * spread / 2, lean = b.e * h * (o.fan ?? 0.42) + r.range(-1, 1) * h * 0.16, m = r.pick(mats), tone = lerp(0.72, 1.06, (i + 1) / n) * r.range(0.92, 1.06), id = r(), N = Math.ceil(b.h * 1.5);
    for (let j = 0; j <= N; j++) {
      const t = j / N, x = bx + lean * t * t, y = yb - b.h * t * (1 - 0.18 * t * Math.abs(lean) / h), wd = o.wide && t < 0.6 ? 2 : 1;
      for (let k = 0; k < wd; k++) S.put(x + k, y, m, Math.sign(lean) * 0.35 + (k ? 0.25 : -0.1), -0.3 - t * 0.3, lerp(0.42, 1.08, Math.pow(t, 0.8)) * tone, 0.85, id);
    }
    if (o.seed && b.h > h * 0.6) { const tx = bx + lean, ty = yb - b.h * (1 - 0.18 * Math.abs(lean) / h); for (let k = 0; k < 5; k++) S.put(tx + (k % 2) * Math.sign(lean || 1), ty + k - 2, o.seed, 0, -0.4, 1.02 - k * 0.05, 0.6, id); }
  });
  bakeSnow(S, { depth: 1, gap: 3, face: 0.1, seed: 3 });
  return { S, ax: cx, ay: yb };
}

/* ── 蕨葉（單支）：葉軸彎曲，兩側小羽片向尖端漸短 ── */
function drawFrond(S, r, x0, y0, ang, L, curl, lm, mats, tone = 1) {
  const pts = []; let x = x0, y = y0; const N = Math.ceil(L * 1.4);
  for (let i = 0; i <= N; i++) { const t = i / N, a = ang + curl * t * t; pts.push([x, y, a]); x += Math.cos(a) * L / N; y += Math.sin(a) * L / N; }
  const gap = Math.max(1.9, L * 0.045);
  let acc = 0;
  for (let i = Math.floor(N * 0.1); i < N; i++) {
    acc += L / N; if (acc < gap) continue; acc = 0;
    const t = i / N, [px, py, a] = pts[i], l = lm * Math.pow(Math.sin(PI * clamp(t * 0.84 + 0.13)), 0.75) + 0.8;
    for (const sd of [-1, 1]) {
      const la = a + sd * lerp(1.25, 0.75, t), up = -Math.sin(la), id = r();
      leafStamp(S, px + Math.cos(la) * l * 0.5, py + Math.sin(la) * l * 0.5, la, l + 1, Math.max(1.5, lm * 0.2), up > 0.1 ? mats[2] : up < -0.5 ? mats[0] : mats[1], Math.cos(la) * 0.35, -up * 0.6 - 0.15, tone * (0.86 + up * 0.18) * r.range(0.92, 1.06), 0.95, id, 0.75);
    }
  }
  for (const [px, py] of pts) S.put(px, py, mats[1], 0, -0.2, tone * 0.72, 0.3, 0);
}
function genFrond(r, o) {
  const pad = o.lm + 4, S = new Spr(o.L * 2 + pad * 2, o.L * 1.5 + pad * 2), ax = o.L + pad, ay = o.L * 1.1 + pad;
  drawFrond(S, r, ax, ay, o.ang, o.L, o.curl, o.lm, o.mats, o.tone ?? 1);
  bakeSnow(S, { depth: 2, gap: 2, face: 0.8, seed: 5 });
  return { S, ax, ay };
}
function genFern(r, o) {
  const L = o.L, pad = 8, S = new Spr(L * 2.2 + pad * 2, L * 1.25 + pad), ax = L * 1.1 + pad, ay = L * 1.25 + pad - 3, n = o.n ?? 7, fr = [];
  for (let i = 0; i < n; i++) { const e = (i / (n - 1)) * 2 - 1; fr.push([e, Math.abs(e)]); }
  fr.sort((a, b) => a[1] - b[1]);
  for (const [e, q] of fr) drawFrond(S, r, ax + e * 2, ay, -PI / 2 + e * 1.05 + r.range(-0.08, 0.08), L * r.range(0.82, 1.05) * (1 - 0.12 * q), e * r.range(0.9, 1.4) + Math.sign(e || r.range(-1, 1)) * 0.25, L * 0.17, o.mats, lerp(0.8, 1, q));
  bakeSnow(S, { depth: 2, gap: 2, face: 0.8, seed: 5 });
  return { S, ax, ay };
}

/* ── 用字元圖蓋章 ── */
function stampMap(S, x, y, rows, key, s = 1, id = 0) {
  const w = rows[0].length, h = rows.length;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = key[rows[j][i]]; if (!k) continue;
    S.put(Math.floor(x - w / 2) + i, Math.floor(y - h / 2) + j, k[0], (i / (w - 1 || 1) - 0.5) * 0.7, (j / (h - 1 || 1) - 0.62) * 0.9, (k[1] ?? 1) * s, 0.6, id);
  }
}
const FLOWERS = {
  daisy: { rows: ['.w.w.', 'wwwww', '.wyw.', 'wwwww', '.w.w.'], key: () => ({ w: [M.white, 1.05], y: [M.yellow, 1] }) },
  cosmos: { rows: ['.p.p.', 'ppPpp', '.PyP.', 'ppPpp', '.p.p.'], key: () => ({ p: [M.pink, 1.05], P: [M.pink, 0.75], y: [M.yellow, 1.1] }) },
  butter: { rows: ['.y.', 'yYy', '.y.'], key: () => ({ y: [M.yellow, 1.05], Y: [M.yellow, 0.7] }) },
  poppy: { rows: ['.rrr.', 'rrrrr', 'rrdrr', '.rRr.'], key: () => ({ r: [M.red, 1.02], R: [M.red, 0.7], d: [M.dark, 0.4] }) },
  tulip: { rows: ['p.p.p', 'ppppp', 'ppPpp', '.PPP.'], key: () => ({ p: [M.pink, 1.05], P: [M.pink, 0.75] }) },
  star: { rows: ['..b..', '.bBb.', 'bBwBb', '.bBb.', '..b..'], key: () => ({ b: [M.blue, 1.05], B: [M.blue, 0.8], w: [M.white, 1.1] }) },
};
function genFlower(r, type, h) {
  const S = new Spr(22, h + 9), cx = 11, yb = h + 7, id = r();
  const stem = (x0, hh, lean, m = M.grassA) => { let x, y; for (let i = 0; i <= hh * 1.5; i++) { const t = i / (hh * 1.5); x = x0 + lean * t * t; y = yb - hh * t; S.put(x, y, m, 0.1, -0.1, lerp(0.5, 0.95, t), 0.6, id); } return [x, y]; };
  const lv = (x, y, a, l) => leafStamp(S, x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, a, l, 2, M.grassA, Math.cos(a) * 0.3, -0.4, r.range(0.75, 0.95), 0.8, id, 1);
  if (type === 'lavender' || type === 'foxglove') {
    const n = type === 'lavender' ? r.int(2, 3) : 1;
    for (let k = 0; k < n; k++) {
      const [x, y] = stem(cx + (k - (n - 1) / 2) * 4, h * r.range(0.8, 1), (k - (n - 1) / 2) * 2 + r.range(-1, 1));
      const len = h * 0.45, m = type === 'lavender' ? M.violet : r.pick([M.pink, M.violet]);
      for (let j = 0; j < len; j++) { const ww = type === 'lavender' ? 1 : lerp(0.6, 2.3, j / len); for (let i = -Math.round(ww); i <= Math.round(ww); i++) if ((i + j) % 2 || type === 'foxglove' && j % 3) S.put(x + i, y + j, m, i * 0.3, -0.2, r.range(0.8, 1.1) - (j % 3 === 2 ? 0.25 : 0), 0.6, id); }
    }
    lv(cx, yb - 1, -2.4, 6); lv(cx, yb - 1, -0.7, 6); lv(cx, yb - 3, -2.0, 5);
  } else if (type === 'bell') {
    let px = cx, py = yb; const dir = r.sign();
    for (let i = 0; i <= h * 1.6; i++) { const t = i / (h * 1.6); px = cx + dir * 6 * t * t * t; py = yb - h * (t < 0.85 ? t : 0.85 - (t - 0.85) * 0.6); S.put(px, py, M.grassA, 0.1, -0.1, lerp(0.5, 0.95, t), 0.6, id); if (t > 0.45 && i % 4 === 0) stampMap(S, px + dir * 1.5, py + 3, ['.v.', 'vvv', 'v.v'], { v: [M.blue, 1] }, r.range(0.9, 1.1), id); }
    lv(cx, yb - 1, -2.5, 7); lv(cx, yb - 1, -0.6, 7);
  } else if (type === 'dandelion') {
    const [x, y] = stem(cx, h, r.range(-1.5, 1.5)); stampMap(S, x, y - 1, ['.www.', 'wWwWw', 'wwWww', 'wWwWw', '.www.'], { w: [M.white, 1.05], W: [M.white, 0.78] }, 1, id); lv(cx, yb - 1, -2.7, 6); lv(cx, yb - 1, -0.4, 6);
  } else {
    const f = FLOWERS[type], n = r.int(1, 3);
    for (let k = 0; k < n; k++) { const [x, y] = stem(cx + (k - (n - 1) / 2) * 3, h * (k === 0 ? 1 : r.range(0.6, 0.85)), (k - (n - 1) / 2) * 4 + r.range(-1.5, 1.5)); stampMap(S, x + 0.5, y, f.rows, f.key(), r.range(0.92, 1.06), id); }
    lv(cx, yb - 1, -2.5, 6); lv(cx, yb - 1, -0.6, 6); lv(cx, yb - h * 0.4, -2.2, 4);
  }
  bakeSnow(S, { depth: 1.5, gap: 2, face: 0.5, seed: 2 });
  return { S, ax: cx, ay: yb };
}

/* ── 蘑菇 ── */
function genMushroom(r, o) {
  const n = o.n ?? 1, S = new Spr(o.w * 2.6 + 6, o.h + 6), cx = S.w / 2, yb = o.h + 3, L = [];
  for (let i = 0; i < n; i++) L.push({ x: i === 0 ? 0 : r.range(-0.9, 0.9) * o.w, k: i === 0 ? 1 : r.range(0.45, 0.75), y: i === 0 ? 0 : r.range(-1, 2) });
  L.sort((a, b) => a.y - b.y);
  for (const q of L) {
    const h = o.h * q.k, w = o.w * q.k, x0 = cx + q.x, y0 = yb + q.y, ch = Math.max(2.4, h * 0.46), sw = Math.max(1, w * 0.17), id = r();
    for (let y = 0; y < h - ch * 0.5; y++) for (let x = -Math.floor(sw); x <= sw; x++) S.put(x0 + x, y0 - y, o.stem, x / (sw + 0.4) * 0.7, 0, lerp(0.8, 0.62, y / h) + 0.15, 0.4, id);
    const yc = y0 - h + ch;
    for (let y = -Math.ceil(ch); y <= 1; y++) for (let x = -Math.ceil(w / 2); x <= w / 2; x++) {
      const ex = x / (w / 2 + 0.2), ey = y / ch; if (y <= 0 ? ex * ex + ey * ey > 1 : Math.abs(ex) > 0.86) continue;
      if (y > 0) { S.put(x0 + x, yc + y, o.stem, ex * 0.4, 0.7, 0.5, 0.3, id); continue; }
      const spot = o.spots && hash2(Math.floor((x + 20) / 2.4), Math.floor((y + 20) / 2.2), r.int(0, 0) + (q.k * 100 | 0)) > 0.66 && y < -0.8;
      S.put(x0 + x, yc + y, spot ? M.white : o.cap, ex * 0.75, ey * 0.85, spot ? 1 : 1 + ey * -0.05, 0.4, id);
    }
  }
  bakeSnow(S, { depth: 2, gap: 2, face: 0.8, seed: 2 });
  return { S, ax: cx, ay: yb };
}

/* ── 岩石：大塊切面、裂縫、頂部青苔 ── */
function genRock(r, o) {
  const { w, h } = o, S = new Spr(w + 4, h + 4), cx = (w + 4) / 2, yb = h + 1, seed = r.int(1, 9999), K = o.k ?? Math.round(5 + w * h / 260), F = [];
  const E = [[0, 0, 1, 1], [r.range(-0.42, -0.2), 0.22, 0.6, 0.72], [r.range(0.2, 0.42), 0.3, 0.6, 0.62]];
  for (let i = 0; i < K; i++) { const a = r() * TAU, q = Math.sqrt(r()); const x = Math.cos(a) * q, y = Math.sin(a) * q; F.push([x, y, x * 0.75 + r.range(-0.3, 0.3), y * 0.7 - 0.12 + r.range(-0.3, 0.3), r.range(0.86, 1.1)]); }
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 4; x++) {
    const X = (x + 0.5 - cx) / (w / 2), Y = (y + 0.5 - (yb - h / 2)) / (h / 2), wb = 1 + (vnoise(X * 2.4 + 5, Y * 2.4, seed) - 0.5) * 0.28;
    let ins = 9; for (const e of E) { const a = (X - e[0]) / (e[2] * wb), b = (Y - e[1]) / (e[3] * wb); ins = Math.min(ins, Math.pow(Math.abs(a), 2.4) + Math.pow(Math.abs(b), 2.4)); }
    if (ins > 1 || y > yb) continue;
    let d1 = 9, d2 = 9, f = F[0];
    for (const q of F) { const d = Math.hypot((X - q[0]) * w / h, Y - q[1]); if (d < d1) { d2 = d1; d1 = d; f = q; } else if (d < d2) d2 = d; }
    let nx = f[2], ny = f[3], s = f[4] * (0.94 + hash2(x, y, seed) * 0.12), m = M.stone; const edge = (d2 - d1) * h / 2;
    if (edge < 0.9) s *= ny > 0.05 ? 0.6 : 0.78; else if (edge < 1.8 && ny < 0) s *= 1.12;
    s *= lerp(1.04, 0.62, sstep(0.1, 1, Y)); if (ins > 0.86 && Y > -0.2) s *= 0.82;
    if (vnoise(x * 0.3, y * 0.3, seed + 4) > 0.82) s *= 0.82;
    const mo = fbm(x * 0.11, y * 0.13, 3, seed + 2) + clamp(-Y * 0.45 + 0.05) + (ny < -0.15 ? 0.1 : -0.1);
    if (mo > 1.06 - (o.moss ?? 0.5) * 0.5) { m = M.moss; const g = hash2(x, y, 9); ny = -0.45 + (g - 0.5) * 0.7; nx = nx * 0.6 + (hash2(x, y, 4) - 0.5) * 0.4; s = 0.74 + g * 0.3 - clamp(Y) * 0.2; }
    S.put(x, y, m, nx, ny, s, 0, hash2(x, y, 1));
  }
  bakeSnow(S, { depth: Math.max(3, h * 0.2), gap: 1, face: 0.95, seed });
  return { S, ax: cx, ay: yb - 1 };
}

/* ── 倒木（中空） ── */
function genLog(r, o) {
  const { len, rad } = o, S = new Spr(len + rad * 2 + 10, rad * 2 + 16), x0 = 6 + rad * 0.55, cy = 8 + rad, seed = r.int(1, 999);
  for (let x = 0; x < len; x++) {
    const t = x / len, rr = lerp(rad, rad * 0.86, t) + (vnoise(x * 0.09, 2, seed) - 0.5) * 2, c = cy + Math.sin(t * 2.4) * 1.4;
    for (let y = -Math.ceil(rr); y <= rr; y++) {
      const v = (y + 0.5) / rr; if (Math.abs(v) > 1) continue;
      const [dn, ao] = barkAt(Math.asin(clamp(v, -1, 1)) * rr, x + 50, seed, 5, 19), mossy = fbm(x * 0.07, y * 0.12, 3, seed) - v * 0.42 > 0.62;
      const g = hash2(x, y, 3);
      if (mossy) S.put(x0 + x, c + y, M.moss, (g - 0.5) * 0.5, v * 0.6 - 0.25 + (g - 0.5) * 0.3, 0.74 + g * 0.32 - clamp(v) * 0.2, 0.1, g);
      else S.put(x0 + x, c + y, M.bark, (hash2(x >> 1, 1, seed) - 0.5) * 0.2, v * 0.9 + dn * 0.3, ao * (1 - clamp(v) * 0.3), 0, g);
    }
  }
  const erx = rad * 0.52;
  for (let y = -Math.ceil(rad); y <= rad; y++) for (let x = -Math.ceil(erx); x <= erx; x++) {
    const d = Math.hypot(x / erx, y / rad); if (d > 1) continue;
    if (d > 0.72) S.put(x0 + x, cy + y, M.wood, -0.5, y / rad * 0.3, 0.86 + (d > 0.9 ? -0.2 : 0.08), 0, 0);
    else S.put(x0 + x, cy + y, M.dark, -0.2, 0.3, lerp(0.5, 0.12, sstep(-1, 0.4, x / erx)), 0, 0);
  }
  const bx = x0 + len * 0.62; stroke(S, quad([bx, cy - rad * 0.7], [bx + 4, cy - rad - 3], [bx + 9, cy - rad - 6]), (t) => lerp(3, 1.6, t), (t, k) => [M.bark, 0.9 - Math.max(0, k) * 0.3, 0]);
  bakeSnow(S, { depth: 5, gap: 2, face: 0.9, seed });
  return { S, ax: x0 + len / 2, ay: cy + rad - 1 };
}

/* ── 樹樁 ── */
function genStump(r, o) {
  const { rad } = o, tl = o.t ?? 0.42, h = o.h * Math.sqrt(1 - tl * tl) * 1.08, S = new Spr(rad * 4, h + rad * 2.4 + 8), cx = rad * 2, ty = rad * tl * 1.15 + 3, yb = ty + h, seed = r.int(1, 999);
  for (let y = ty; y <= yb + 3; y++) { const k = (y - ty) / h, rr = rad + Math.pow(k, 3) * rad * 0.55 + (vnoise(y * 0.2, 1, seed) - 0.5); for (let x = -Math.ceil(rr); x <= rr; x++) { const u = (x + 0.5) / rr; if (Math.abs(u) > 1 || y > yb + (1 - u * u) * 3) continue; const [dn, ao] = barkAt(Math.asin(clamp(u, -1, 1)) * rr, y, seed, 5, 14), g = hash2(x, y, 2), mossy = fbm(x * 0.12, y * 0.1, 3, seed) + k * 0.3 > 0.78; S.put(cx + x, y, mossy ? M.moss : M.bark, u * 0.88 + dn * 0.4, mossy ? -0.3 : 0, mossy ? 0.75 + g * 0.3 : ao, 0, g); } }
  const ry = rad * tl;
  for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rad); x <= rad; x++) { const d = Math.hypot((x + 0.5) / rad, (y + 0.5) / ry); if (d > 1) continue; const ring = Math.sin(d * rad * 1.15 + vnoise(x * 0.3, y * 0.5, seed) * 1.6); S.put(cx + x, ty + y, d > 0.9 ? M.bark : M.wood, 0, -0.55, (d > 0.9 ? 1.05 : 0.7) + ring * 0.15 - (d < 0.1 ? 0.2 : 0), 0, 0); }
  bakeSnow(S, { depth: ry * 2, gap: 1, face: 1, seed });
  return { S, ax: cx, ay: yb };
}

/* ── 水邊植物 ── */
function genCattail(r, h) {
  const S = new Spr(30, h + 4), cx = 15, yb = h + 2;
  for (let i = 0; i < 5; i++) { const lean = r.range(-10, 10), hh = h * r.range(0.6, 0.95), m = r.pick([M.grassB, M.grassA, M.reed ?? M.grassB]), id = r(); for (let j = 0; j <= hh * 1.4; j++) { const t = j / (hh * 1.4), x = cx + (i - 2) * 1.6 + lean * t * t; S.put(x, yb - hh * t, m, Math.sign(lean) * 0.4, -0.2, lerp(0.45, 1, t), 0.8, id); if (t < 0.5) S.put(x + 1, yb - hh * t, m, 0.4, -0.2, lerp(0.35, 0.8, t), 0.8, id); } }
  for (let i = 0; i < 2; i++) { const lean = r.range(-3, 3), hh = h * (i ? 0.8 : 1), id = r(); for (let j = 0; j <= hh * 1.2; j++) { const t = j / (hh * 1.2), x = cx + (i ? 4 : -2) + lean * t * t, y = yb - hh * t; S.put(x, y, M.grassB, 0, -0.1, lerp(0.5, 0.95, t), 0.4, id); if (t > 0.68 && t < 0.92) for (let k = -1; k <= 1; k++) S.put(x + k, y, M.chestnut, k * 0.6, -0.1, 0.85 - k * 0.12, 0.1, id); } }
  bakeSnow(S, { depth: 2, gap: 2, face: 0.3, seed: 1 });
  return { S, ax: cx, ay: yb };
}
function genLily(r, rx, flower, tl = 0.4) {
  const ry = rx * tl, S = new Spr(rx * 2 + 6, ry * 2 + 14), cx = rx + 3, cy = S.h - ry - 3, na = r.range(-0.6, 0.6) + (r() < 0.5 ? 0 : PI);
  for (let y = -Math.ceil(ry) - 1; y <= ry + 1; y++) for (let x = -Math.ceil(rx); x <= rx; x++) { const ex = x / rx, ey = y / ry, d = Math.hypot(ex, ey), a = Math.atan2(ey, ex); if (d > 1) { if (Math.hypot(ex, (y - 1) / ry) <= 1) S.put(cx + x, cy + y, M.lily, 0, 0.6, 0.45, 0, 0); continue; } let da = Math.abs(mod(a - na + PI, TAU) - PI); if (da < 0.24 && d > 0.12) continue; const vein = Math.abs(Math.sin(a * 5)) < 0.16 * (1.4 - d) ? 0.14 : 0; S.put(cx + x, cy + y, M.lily, ex * 0.25, -0.62, 0.84 + vein + (d > 0.86 ? 0.12 : 0) - ey * 0.05, 0.3, 0.2); }
  if (flower) { stampMap(S, cx + 1, cy - 4, ['..p..', '.ppp.', 'pPwPp', 'ppPpp', '.ppp.'], { p: [M.pink, 1.06], P: [M.pink, 0.8], w: [M.yellow, 1] }, 1, 0.3); }
  bakeSnow(S, { depth: 9, gap: 1, face: 1, seed: 4 });
  return { S, ax: cx, ay: cy };
}

/* ── 前景大葉（會被景深模糊） ── */
function genBigLeaves(r, o) {
  const { w, h, n, len, mats } = o, S = new Spr(w, h);
  const P = quad(o.a, o.b, o.c); stroke(S, P, (t) => lerp(o.r0 ?? 3, 1, t), (t, k) => [M.barkDark, 0.75 - Math.max(0, k) * 0.2, 0]);
  const L = []; for (let i = 0; i < n; i++) L.push([r(), r.sign(), r.range(0.7, 1.15), r()]);
  L.sort((a, b) => a[3] - b[3]);
  for (const [t, sd, k, z] of L) { const p = P(t), q = P(Math.min(1, t + 0.03)), a = Math.atan2(q[1] - p[1], q[0] - p[0]) + sd * r.range(0.45, 1.25), l = len * k; leafStamp(S, p[0] + Math.cos(a) * l * 0.52, p[1] + Math.sin(a) * l * 0.52, a, l, l * r.range(0.36, 0.46), r.pick(mats), Math.cos(a) * 0.4 + r.range(-0.2, 0.2), Math.sin(a) * 0.4 - 0.15, lerp(0.6, 1.04, z), 0.95, r(), 0.7); }
  bakeSnow(S, { depth: 3, gap: 3, face: 0.8, seed: 5 });
  return { S };
}

/* ── 落葉的翻滾影格 ── */
function genLeafFrames(m) {
  const out = [];
  for (let f = 0; f < 8; f++) { const S = new Spr(9, 9), a = f / 8 * PI, sq = Math.abs(Math.cos(f / 8 * TAU)) * 0.75 + 0.25; leafStamp(S, 4.5, 4.5, a + 0.5, 6.4, 3.8 * sq + 0.8, m, Math.cos(a) * 0.5, -Math.abs(sq) * 0.6, 0.98, 0.9, f / 8, 1); out.push({ S, ax: 4, ay: 4 }); }
  return out;
}
