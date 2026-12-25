/* ───────── 住在森林裡的人：造型 ─────────
   像素畫的畫法：八個方向、一格一格的動作、平塗的色塊加上深色描邊，不做光影漸層。
   底下仍是一副立體骨架，所以從平視到俯視都擺得出正確的姿勢，手也碰得到東西。
   黑色短髮、蓋到眉毛的瀏海；亞麻襯衫外面罩著及膝的長罩衫，繫皮帶、掛小皮袋，穿長筒靴，
   肩上一件帶尖兜帽的短披肩：下雨下雪會拉起來，進屋就脫下。夜裡手上提著燈 */
const WEAR = { cape: M.ochre, tunic: M.woad, trim: M.linen, shirt: M.linen, hose: M.hose, boot: M.leather };

/* ── 墨線與色塊 ── 每種料子只用四個顏色：線、暗、底、亮（色階裡的第幾階） */
const INK = [], OTHER = [1, 3, 4, 6];
for (const [k, v] of Object.entries({ hair: [0, 2, 4, 7, 5], skin: [2, 3, 5, 6, 4], linen: [1, 3, 5, 6], woad: [1, 3, 4, 5], madder: [1, 3, 4, 5], ochre: [1, 3, 4, 5], moor: [1, 3, 4, 5], hose: [0, 2, 3, 4], leather: [0, 2, 3, 5], cream: [1, 3, 5, 6], dark: [0, 1, 2, 4], red: [1, 2, 3, 5], lamp: [1, 3, 5, 7], eye: [0, 0, 0, 0], eyeShine: [7, 7, 7, 7], pink: [2, 3, 4, 5], beak: [1, 2, 4, 5] })) INK[M[k]] = v;

/* 讓某一點剛好落在像素中央，接著畫的東西都跟著對齊，形狀才不會隨著移動忽胖忽瘦 */
Puppet.prototype.pin = function (x, y, l = 0) { this.fx = this.fy = 0; const p = this.px(x, y, l); this.fx = Math.floor(p[0]) + 0.5 - p[0]; this.fy = Math.floor(p[1]) + 0.5 - p[1]; };
/* 平塗的收尾：外圍一圈深色線，部位交疊的地方也描線，背光那一側一排暗色。
   每一塊的 fam 是所屬的部位（同一部位之間不描線）、ln 是蓋住別的部位時描多深、sh 是要不要暗邊、d 是整塊深淺 */
Puppet.prototype.ink = function () {
  const { w, h, m, g, s, wz, A, B, flat: G } = this, NO = {}, of = (i) => G[g[i]] || NO, bb = this.bb, edge = []; if (bb[2] >= 0) this.bb = [Math.max(0, bb[0] - 1), Math.max(0, bb[1] - 1), Math.min(w - 1, bb[2] + 1), Math.min(h - 1, bb[3] + 1)]; else this.bb = [0, 0, 0, 0];
  const un = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], ub = un(this.bb, this.lb); this.ub = this.dirty ? un(this.ub, ub) : ub; const [x0, y0, x1, y1] = ub;
  const put = (i, mt, t, z) => { const k = i * 4; A[k] = mt; A[k + 1] = Math.round((INK[mt] || OTHER)[t] / 7 * 255); A[k + 2] = wz ? clamp(Math.round(z * 4) + 128, 0, 255) : 0; A[k + 3] = 255; B[k] = B[k + 1] = 128; B[k + 2] = 0; B[k + 3] = 128; };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x, L = x > 0 ? i - 1 : -1, r = x < w - 1 ? i + 1 : -1, U = y > 0 ? i - w : -1, D = y < h - 1 ? i + w : -1, on = (j) => j >= 0 && m[j] > 0;
    if (!m[i]) { A[i * 4 + 3] = 0; const j = on(D) ? D : on(U) ? U : on(L) ? L : on(r) ? r : -1; if (j >= 0) edge.push(i, j); continue; }
    const q = of(i); let t = s[i] === 2 && q.d ? 2 + q.d : s[i]; const over = (j) => { if (!on(j) || g[j] <= g[i]) return 0; const o = of(j); return o.ln && o.fam !== q.fam ? o.ln : 0; }, k = Math.max(over(D), over(U), over(L), over(r));
    if (k && !q.dot) t = Math.min(t, 2 - k); else if (q.sh && (t === 2 || t === 3)) { const off = (j) => !on(j) || (g[j] < 250 && of(j).fam !== q.fam); if (off(r) || off(D)) t--; }
    put(i, m[i], Math.max(0, t), wz ? wz[i] : 0);
  }
  for (let k = 0; k < edge.length; k += 2) { const i = edge[k], j = edge[k + 1]; if (wz) wz[i] = wz[j]; put(i, A[j * 4], 0, wz ? wz[j] : 0); edge[k + 1] = A[j * 4]; } for (let k = 0; k < edge.length; k += 2) { m[edge[k]] = edge[k + 1]; g[edge[k]] = 251; }
  this.dirty = true;
};

/* 步伐：踩在地上的那一段，腳往後退的速度固定，和身體前進剛好抵消，所以不會滑步。
   腳跟先著地、踩平，最後用腳尖推離地面。p 是一隻腳在一個步伐裡的進度（0 著地），傾角正是腳尖翹起 */
const STEP = { S: 22, walk: 0.6, run: 0.34, up: 2.4 };
const stepLen = (run) => STEP.S / lerp(STEP.walk, STEP.run, run); // 走完一個完整步伐前進多遠
const footTilt = (p, run, D) => { const on = lerp(0.34, 0.1, run), off = lerp(-0.8, -1.05, run), u = p / D; return p < D ? (u < 0.2 ? on * (1 - u / 0.2) : u > 0.55 ? off * ((u - 0.55) / 0.45) ** 1.5 : 0) : kf((p - D) / (1 - D), [[0, off], [0.3, off * 0.85], [0.74, 0.1], [1, on]])[0]; };
/* 腳掌踩在 X、傾角 a 時，腳踝在哪裡（繞著腳跟或腳尖轉） */
const ankle = (X, a) => { const c = Math.cos(a), s = Math.sin(a), k = a > 0 ? 1.4 : -3.2; return [X - k + k * c - STEP.up * s, k * s + STEP.up * c]; };
/* 等速直走時，一隻腳在進度 p 的 [前後位置, 離地高度, 傾角] */
function tread(p, run) { const { S } = STEP, D = lerp(STEP.walk, STEP.run, run), x0 = S * lerp(0.5, 0.34, run), th = footTilt(p, run, D); if (p < D) return [x0 - S * p / D, 0, th]; const q = (p - D) / (1 - D), e = q * q * (3 - 2 * q); return [x0 - S + S * e + S * (1 - D) / D * (e - q), lerp(2.2, 9.5, run) * Math.sin(PI * q ** 0.8), th]; }

/* ── 頭 ──
   T 把頭上的 (往前 u, 往上 v) 換成骨架座標，U 反過來；睡覺時躺著也用同一顆頭 */
const HK = 0.92;
/* 瀏海：四撮斜斜的髮束，往同一邊梳，長短不齊 */
const BANG = [[-9, 1.2, 0.2], [-2.5, 1.9, -0.35], [-0.35, 1.7, 0.1], [2, 1.9, -0.5], [4.2, 1.4, 0.4], [9, 1, 1]], fringe = (l) => { for (let i = 1; i < BANG.length; i++) if (l < BANG[i][0]) { const [a, p] = BANG[i - 1], [b, , q] = BANG[i]; return lerp(p, q, clamp((l - Math.max(a, -4.6)) / (Math.min(b, 4.6) - Math.max(a, -4.6)))); } return 1; };
const lockAt = (u, l) => { const s = clamp(Math.abs(l) - 2.8); return lerp(fringe(l), u < 2.6 ? 1.9 : lerp(1.1, -0.3, clamp((u - 2.6) / 2.2)), s); }; // 側面看：太陽穴露出來，瀏海往前垂
function drawHead(P, T, U, a) {
  const sc = a.sc, fine = sc > 1.3, h = sstep(0, 1, a.hood || 0), wind = Math.round(clamp(a.tail || 0, -1, 1) * 1.6) / 1.6, cap = (u0, v0, r0, u1, v1, r1, m, l0 = 0, l1 = l0) => [...T(u0, v0), r0 * HK, ...T(u1, v1), r1 * HK, m, l0 * HK, l1 * HK];
  const C = P.px(...T(-0.3, 1), 0), Rh = 5.8 * HK * sc, tooth = (v) => Math.abs(mod(v, 1) - 0.5) * 2;
  // 頭髮：一整塊黑，左上方一道斷開的亮痕，髮尾附近幾條髮絲
  const shine = () => { const X = (P.X - C[0]) / Rh, Y = (P.Y - C[1]) / Rh, r = Math.hypot(X, Y), d = angd(Math.atan2(Y, X), -2.15); return Math.abs(d) < 0.78 && r > 0.48 + (fine ? 0.14 * tooth(d * 2.6 + 0.3) : 0) && r < 0.74 && !(d > 0.2 && d < 0.4); };
  const hair = (m, u, v, l) => { if (shine()) return [m, 3]; const k = tooth(Math.atan2(l, u) * 1.75 + 0.3); return v < 0.6 && k > 0.86 ? [m, 1] : v < 1.6 && k < 0.2 ? [m, 4] : m; };
  // 疊放順序固定：遠側髮束 → 臉 → 近側髮束 → 瀏海與頭頂 → 帽子。後面的頭髮照遠近排，正面看會在脖子後面
  const back = P.F.X[2] < 0.1, base = Math.max(P.dep(...T(0.5, 0), 0) + 1.5, (a.under ?? -1e9) + 0.02), over = (it, k) => { it.key = base + k * 0.01; return it; }, blow = Math.abs(wind) * 0.4;
  const nape = P.group([...PAIR.map((q) => cap(-1.3, 1.3, 4.9, -1.7 - blow, -2.2, h > 0.5 ? 3 : 3.9, M.hair, 0.5 * q, 1.6 * q + wind)), ...(h > 0.5 ? [] : [cap(-4.2, -2.4, 1.5, -5.7 - blow, -4.3, 0.5, M.hair, -1.6, -2.4 + wind), cap(-4.2, -2.8, 1.4, -5.5 - blow, -4.7, 0.5, M.hair, 1.8, 2.5 + wind)])], { k: 1.8, fam: 'hair', ln: 1, paint: (m, x, y, nx, ny, l) => { const [u, v] = U(x, y); return v < -4.9 - 1.5 * tooth(Math.atan2(l, u) * 1.75 + 0.8) ? 0 : hair(m, u, v, l / HK); } }); if (a.under !== undefined) nape.key = back ? Math.max(nape.key, a.under + 0.01) : Math.min(nape.key, a.under - 0.03); // 蓋到後頸，髮尾參差，被風吹動
  const face = over(P.group([...PAIR.map((q) => cap(-0.2, 0.6, 4.7, 0.6, -1.5, 4, M.skin, 0.45 * q)), cap(1, -2.9, 2.7, 1.5, -3.6, 2.1, M.skin), cap(4.2, -1.5, 0.75, 4.7, -2, 0.6, M.skin)], { k: 1.8, fam: 'face', ln: 2, paint: (m, x, y, nx, ny, l) => { const [u, v] = U(x, y); return u < -0.4 ? [M.hair, 1] : v > lockAt(u, l / HK) - 0.95 / (fine ? 1.3 : 1) || u < 0.5 ? [m, 4] : m; } }), 1);
  // 臉兩側的髮束、瀏海和頭頂翹起來的兩撮
  for (const sd of PAIR) { const far = P.F.l[2] * sd < -0.2; over(P.group([cap(-0.7, 0.8, 1.5, -0.4, -3.4, 0.55, M.hair, 4 * sd, 4.3 * sd + wind * 0.6)], { k: 1.8, fam: 'hair' }), far ? 0 : 2); }
  over(P.group([...PAIR.flatMap((q) => [cap(-0.6, 1.35, 5.2, -0.3, 1.4, 5.15, M.hair, 0.3 * q), cap(0.6, 2.2, 4.4, 1, 1, 4.1, M.hair, 1 * q, 1.2 * q)]), cap(-3, 4.2, 1.5, -5.7 - blow, 5.3, 0.4, M.hair, 0.4, 0.9 + wind)], { k: 1.9, fam: 'hair', paint: (m, x, y, nx, ny, l) => { const [u, v] = U(x, y); l /= HK; return u > 0.4 + clamp(Math.abs(l) - 3, 0, 2) * 0.35 && v < lockAt(u, l) ? 0 : hair(m, u, v, l); } }), 3);
  // 尖尖的兜帽：從背後翻上來罩住頭，前緣留出瀏海和臉；還在半路上時，被頭擋住的部分不畫
  if (h > 0.03) { const w = Math.sin(PI * h), cut = 1 - sstep(0.72, 0.9, h), u0 = lerp(-4.2, -0.7, h) - w * 2.4, v0 = lerp(-6.5, 0.9, h) + w, r = lerp(2.4, 6.2, h), H = WEAR.cape, it = P.group([...PAIR.map((q) => cap(u0, v0, r, u0 + 0.9 * h, v0 - 0.2, r * 0.98, H, 0.3 * q)), ...PAIR.map((q) => cap(-1.2, -2, 5 * h, -1.7, -6, 3.7 * h, H, 0.4 * q, 0.9 * q)), cap(-1.6, 4, 4.4 * h, -4.6, 8.6, 1.9 * h, H, 0, wind * 0.5), cap(-4.6, 8.6, 1.9 * h, -8.6, 8.2, 0.7 * h, H, wind * 0.5, wind * 2)], { k: 1.5, fam: 'hood', ln: 1, sh: 1, paint: (m, x, y, nx, ny, l) => { const [u, v] = U(x, y), L = l / HK, e = 2.5 + clamp(v, -2, 3) * 0.32 + Math.min(0, v + 2) * 0.45 - clamp(Math.abs(L) - 3, 0, 3) * 0.55, top = 4.7 - L * L * 0.09, gap = v < top + 0.9 && v > -6, seam = h > 0.6 && u < 1 && Math.abs(l - wind * clamp(v - 4, 0, 4) * 0.12) < 0.52 / sc; l *= l / HK / HK; if (cut > 0 && ((u + 0.3) ** 2 + (v - 1.3) ** 2 + l < 32 * cut || (u - 0.2) ** 2 + (v + 0.8) ** 2 + l < 26 * cut)) return 0; return h > 0.6 && gap && v < top && u > e ? 0 : gap && u > e - 0.95 ? [m, 3] : seam || (h > 0.6 && v < -4.6 && v > -5.6 && u < 1) ? [m, 1] : m; } }); if (h > 0.3) { over(it, 4); it.key = Math.max(it.key, nape.key + 0.01); } }
  // 五官：依臉朝向的八個方向擺，只有正面、斜側和側面看得到。x 是臉上往左右的距離，k 是第幾隻眼睛
  const [fx, , fz] = P.F.X, side = Math.abs(fx) > 0.85, turn = side || Math.abs(fx) < 0.38 ? 0 : 1, q0 = Math.sign(fx) || 1, shut = a.blink || (a.nap || 0) > 0.5, cx = P.px(...T(0, 0), 0)[0], u = HK * sc, rowOf = (v) => P.px(...T(side ? 0.6 : turn ? 3 : 4.4, v), 0)[1], spot = (x, v, m, t, w, hh, z = 0) => { const X = cx + x * u; P.q.push({ t: 1, x: Math.floor(X - (x < 0 ? w - 1 : 0) + (x === 0 ? -(w - 1) / 2 : 0)), y: Math.floor(rowOf(v)), m, s: t, w, h: hh, free: false, wz: P.wz ? P.at(...T(4.4, v), 0)[2] : 0, key: face.key + 5e-4 + z * 1e-5 }); };
  if (fz > -0.3 && h < 0.98 || fz > -0.3) {
    const eyes = side ? [[3.05 * q0, 0]] : turn ? [[0.35 * q0, 0], [3.5 * q0, 1]] : [[-2.05, 0], [2.05, 0]], H = fine ? 3 : 2;
    for (const [x, far] of eyes) { const W = fine && !far && !side ? 2 : 1; if (shut) spot(x, -1.9, M.skin, 0, fine ? W + 1 : 2, 1); else { spot(x, -0.75, M.eye, 0, W, H); if (W > 1) P.q.push({ ...P.q[P.q.length - 1], y: Math.floor(rowOf(-0.75)), m: M.eyeShine, w: 1, h: 1, key: face.key + 6e-4 }); } if (fine && !far) spot(side ? 2.4 * q0 : turn ? -0.9 * q0 : x * 1.45, -2.95, M.pink, 3, 2, 1); }
    if (fine) spot(side ? 3.9 * q0 : turn ? 2.2 * q0 : 0, -3.7, M.skin, 3 - 3, side ? 1 : 2, 1);
  }
}

DRAW.human = (P, a) => {
  const S = Math.sin, C = Math.cos, mv = a.mv || 0, run = a.run || 0, sit = a.sit || 0, kn = (a.kneel || 0) * (1 - sit), rc = a.reach || 0, wv = a.wave || 0, gz = a.graze || 0, yaw = a.yaw || 0, seat = a.seat ?? 3.4, ch = a.cheer || 0, sip = a.sip || 0, brush = a.brush || 0, wt = clamp(a.wt || 0, -1, 1) * (1 - mv) * (1 - kn) * (1 - sit), bare = a.bare, hood = a.hood || 0, LEG = 11.3, W0 = WEAR;
  P.begin(a.sc, a.rot || 0, 0, a.lift || 0); P.flat = []; P.fx = P.fy = 0; const one = 1 / a.sc; // 一個像素有多大
  // 身體的位置：走路時雙腳著地最低、單腳站立最高；坐下的途中身體會先往前傾，重心才穩。呼吸是整個上身抬高一格
  const lw = sstep(9, 6, seat), mix = (st, k, h, l) => lerp(lerp(st, k, kn), lerp(h, l, lw), sit), br = S(a.t * 1.8) > 0.3 && mv < 0.3 ? one : 0, wob = lerp(-C(TAU * 2 * (a.ph - 0.06)) * 0.75, -C(TAU * 2 * (a.ph - 0.17)) * 1.7, run) * mv;
  const hip = [mix(0, -2.6, -1.2, -2.2), mix(lerp(25.1 - Math.abs(wt) * 0.3, lerp(23.9, 22.7, run), mv) + wob, 10.4, seat + 3.1, seat + 1.6)], ln = mix(mv * lerp(0.05, 0.2, run), 0.1, -0.04, 0.06) + S(PI * sit) * 0.45 * (1 - lw * 0.5) + rc * lerp(0.07, 0.3, kn) + gz * 0.3 * (1 - sit * 0.4) + (a.at ? rc * clamp((Math.hypot(a.at[0] - lerp(0.9, 2.5, kn), a.at[1] - lerp(37.5, 23, kn)) - 14.5) * 0.05, 0, 0.42) : 0), up = (x, y) => { const v = rotV(-ln, x, y); return [hip[0] + v[0], hip[1] + v[1]]; };
  const tws = C(TAU * a.ph) * mv * lerp(0.15, 0.24, run), sway = wt * 0.9, HP = [], KN = []; let kz = -1e9;
  // 腿：走路是步態；蹲下時左腳踩地、右膝著地；坐椅子小腿垂下來，坐地上盤腿
  for (const sd of PAIR) {
    const W = 2.2 * sd, far = sd * P.Ld < -0.3 ? -1 : 0, idle = 1 - mv, t0 = a.ft ? null : tread(mod(a.ph + (sd > 0 ? 0 : 0.5), 1), run), q = a.ft ? a.ft[sd > 0 ? 1 : 0] : [t0[0] * mv - sd * 0.8 * idle, t0[1] * mv, W * lerp(1.25, 1, mv), t0[2] * mv, idle * 0.2 * sd], a0 = ankle(q[0], q[3]), H = [hip[0] + sd * 1.5 * tws, hip[1] - 0.3 - Math.max(0, -wt * sd) * 0.5, W + sway];
    let A = [a0[0], a0[1] + q[1], q[2]], th = q[3], fy = q[4]; { const d = Math.hypot(A[0] - H[0], A[1] - H[1]), m = LEG * 2 - 0.15; if (d > m) { A[0] = H[0] + (A[0] - H[0]) * m / d; A[1] = H[1] + (A[1] - H[1]) * m / d; } } let k = ik(H[0], H[1], A[0], A[1], LEG, LEG, 1), K = [k[0], k[1], lerp(H[2], A[2], 0.55) + sd * 0.15];
    const to = (w, A1, K1, th1, fy1) => { if (w < 0.01) return; A = A.map((v, i) => lerp(v, A1[i], w)); K = K.map((v, i) => lerp(v, K1[i], w)); th = lerp(th, th1, w); fy = lerp(fy, fy1, w); };
    const kl = S(PI * kn) * 2.4; if (sd < 0) to(kn, [6.2, STEP.up + kl, -2.6], [8, 13.2, -3.3], 0, -0.1); else to(kn, [-6.4, 4.4 + kl * 0.4, 2.5], [4.3, 2.4, 2.9], -1.25, 0);
    if (sit > 0.01) { if (lw < 1) { const x = hip[0] + LEG, y = Math.max(STEP.up, seat - 8.6), dg = y > 3 ? S(a.t * 1.3 + sd) * 0.7 : 0, j = ik(H[0], H[1], x + dg, y, LEG, LEG, 1); to(sit * (1 - lw), [x + dg - (y > 3 ? 1 : 0), y, W * 1.15], [j[0], j[1], W * 1.25], y > 3 ? -0.25 : 0, 0.12 * sd); } if (lw > 0) to(sit * lw, [sd > 0 ? 7.6 : 5, STEP.up - 0.4, -1.2 * sd], [5.2, 4.9, 9.4 * sd], 0, -1.15 * sd); }
    const c = C(th), n = S(th), cy = C(fy), sy = S(fy), J = (x, y, r, m) => [A[0] + (x * c - y * n) * cy, A[1] + x * n + y * c, r, m], L = (x, y) => A[2] + (x * c - y * n) * sy, F = (x0, y0, r0, x1, y1, r1) => [...J(x0, y0, r0).slice(0, 3), ...J(x1, y1, r1).slice(0, 3), W0.boot, L(x0, y0), L(x1, y1)], z = 3.2 * sd * P.Ld + lerp(-7, 1.5, Math.max(sit, kn * 0.7)), fam = 'leg' + sd, at = (t) => K.map((v, i) => lerp(v, A[i], t)), B = at(0.42), dx = K[0] - A[0], dy = K[1] - A[1], dl = K[2] - A[2], len = Math.hypot(dx, dy, dl) || 1;
    // 褲管塞進長筒靴；靴口翻出一圈淺色
    const hs = P.group([[H[0], H[1], 1.95, K[0], K[1], 1.7, W0.hose, H[2], K[2]], [K[0], K[1], 1.7, ...at(0.6).slice(0, 2), 1.45, W0.hose, K[2], at(0.6)[2]]], { k: 3, snap: 1, z, fam, ln: 1, sh: 1, d: far });
    const it = P.group([[B[0], B[1], 1.85, ...J(-0.2, 1.4, 1.6).slice(0, 3), W0.boot, B[2], A[2]], F(-0.4, -0.7, 1.55, 2.3, -0.9, 1.45), F(2.3, -0.9, 1.45, 3.2, -1, 1.25)], { k: 2.4, snap: 1, z: z + 0.4, fam, ln: 1, sh: 1, d: far, paint: (m, x, y, nx, ny, l) => { const t = ((x - A[0]) * dx + (y - A[1]) * dy + (l - A[2]) * dl) / len / len, e = one * 1.2 / len; return t > 0.58 + e ? 0 : t > 0.58 - e * (a.sc > 1.3 ? 1.4 : 0.4) ? [m, 3] : m; } });
    it.key = Math.max(it.key, hs.key + 0.01); HP.push(H); KN.push(K); kz = Math.max(kz, hs.key, sit + kn > 0.3 ? -1e9 : it.key);
  }
  // 長罩衫的下襬：蓋住大腿，跟著兩條腿張開，邊上縫一道亞麻滾邊
  const avg = (A) => A[0].map((v, i) => (v + A[1][i]) / 2), hm = avg(HP), km = avg(KN), hd = [km[0] - hm[0], km[1] - hm[1]], hl = Math.hypot(...hd) || 1, HEM = 0.76, hem = LEG * lerp(HEM, 0.86, Math.max(sit, kn * 0.6)), ends = KN.map((K, i) => K.map((v, j) => lerp(HP[i][j], v, HEM + 0.1))), em = avg(ends), te = ends.reduce((s, q) => s + ((q[0] - hm[0]) * hd[0] + (q[1] - hm[1]) * hd[1]) / hl / 2, 0), cut = Math.min(hem, te + 0.4), wd = Math.round(clamp(a.tail || 0, -1, 1) * 1.4) * 0.4;
  P.pin(hip[0], hip[1], 0);
  { const it = P.group([...HP.map((H, i) => [H[0], H[1] + 0.8, 2.7, ends[i][0] + wd * 0.4, ends[i][1], 2.9, W0.tunic, H[2] * 0.85, ends[i][2] * 1.12 + wd]), [hip[0], hip[1] + 0.5, 2.6, em[0], em[1], 2.6, W0.tunic, sway * 0.5, em[2]], [ends[0][0], ends[0][1], 2.7, ends[1][0], ends[1][1], 2.7, W0.tunic, ends[0][2], ends[1][2]]], { k: 1.2, fam: 'tunic', ln: 1, sh: 1, paint: (m, x, y, nx, ny, l) => { const t = ((x - hm[0]) * hd[0] + (y - hm[1]) * hd[1]) / hl; if (t > cut) return 0; const e = (cut - t) * a.sc; return e < 1.05 + (a.sc > 1.3 ? 0.9 : 0) ? [W0.trim, 1] : a.sc > 0.9 && t > 2.6 && t < cut * 0.78 && Math.abs(mod(Math.atan2(l, x - lerp(hm[0], em[0], t / cut) + 0.6) / TAU * 7 + 0.5, 1) - 0.5) < 0.09 ? [m, 1] : m; } }); it.key = Math.max(kz + 0.01, P.dep(hip[0], hip[1], 0) - 0.3); kz = it.key; }
  // 上身與皮帶
  const J = (v, r, x = 0) => [...up(x, v), r], seg = (p, q, l0, l1) => PAIR.map((s) => [...p, ...q, W0.tunic, l0 * s + sway * 0.5, l1 * s + sway * 0.2]), vOf = (x, y) => rotV(ln, x - hip[0], y - hip[1]);
  const body = P.group([...seg(J(0.6, 2.85), J(5.2, 2.5), 1.4, 1.15), ...seg(J(5.2, 2.5), J(10, 2.9, 0.25), 1.15, 1.75), ...seg(J(10, 2.9, 0.25), J(13 + br, 1.9, -0.1), 1.75, 2.4)], { k: 1.7, fam: 'tunic', ln: 1, sh: 1, paint: (m, x, y, nx, ny, l) => {
    const v = vOf(x, y)[1], b = Math.abs(l - sway * 0.4), f = nx > 0.3; if (v < -0.6) return m; if (v < 1.1) return f && b < 0.8 ? [M.ochre, 3] : [M.leather, 2];
    if (bare && f && v > 8.4) { const e = b - (v - 8.4) * 0.52; if (e < 0) return b < 0.5 && mod(v * a.sc, 3) < 1 ? [M.leather, 2] : [W0.shirt, 2]; if (e < one * 1.2) return [W0.trim, 1]; } // 在家不穿披肩：看得到領口的襯衫和繫帶
    return v < 2 + one && v > 1.1 ? [m, 1] : m; } });
  if (body.key < kz) body.key = kz + 0.01;
  // 腰側的小皮袋
  if (!bare) { const b = up(0.3 + wd * 0.4, -1.4), it = P.group([[b[0] - 0.7, b[1], 1.75, b[0] + 0.7, b[1], 1.75, W0.boot, 4.5, 4.5], [b[0] - 0.7, b[1] - 1.2, 1.75, b[0] + 0.7, b[1] - 1.2, 1.75, W0.boot, 4.5, 4.5]], { k: 3, fam: 'bag', ln: 1, sh: 1, paint: (m, x, y) => (y > b[1] - 0.2 ? [m, 3] : m) }); it.key = Math.max(it.key, P.Ld > -0.3 ? body.key + 0.01 : it.key); }
  const nk = up(0.1, 15.2), hc = [nk[0] + 0.9 + gz * 1.4, nk[1] + 6.3 + br - gz * 0.6];
  const neck = P.group([[nk[0] - 0.2, nk[1] - 2, 1.8, nk[0] + 0.5, nk[1] + 1.6, 1.8, M.skin, sway * 0.2]], { z: 0.3, fam: 'neck', paint: (m) => [m, 1] });
  const bs = P.F.l[2] > 0.15 ? -1 : 1, keys = [body.key, neck.key]; let under = 0; // 用離鏡頭遠的那隻手撥瀏海，才不會擋到臉
  // 手臂：走路時和腳相反方向擺，往前時手肘多彎一點；跑步時手肘彎成直角。其他動作各有手要去的地方
  for (const sd of PAIR) {
    const s0 = up(-0.1, 12.8 + br), W = 3.8 * sd, far = sd * P.Ld < -0.3 ? -1 : 0, sw = -sd * C(TAU * (a.ph - 0.03)), al = lerp(0.03 + sw * 0.33 * mv + S(a.t * 1.1 + sd) * 0.015, 0.02 + sw * 0.72, run * mv) + ln * 0.5 * (1 - run), fl = lerp(0.2 + mv * (0.08 + 0.18 * Math.max(0, sw)), 1.6 + 0.2 * sw, run * mv), U1 = 8.1, U2 = 7.4; s0[0] -= sd * 4 * tws;
    let h = [s0[0] + U1 * S(al) + U2 * S(al + fl), s0[1] - U1 * C(al) - U2 * C(al + fl), W * 1.16 + sway * 0.3]; const elbow = [], to = (w, x, y, l, e) => { if (w > 0.02) { h = [lerp(h[0], x, w), lerp(h[1], y, w), lerp(h[2], l, w)]; if (e) elbow.push([w, e]); } };
    to(kn, ...(sd < 0 ? [8.2, 15.4, -3] : [2.6, 9.4, 3.6])); to(sit * (1 - lw), hip[0] + 8, hip[1] + 3.3, 2.6 * sd); to(sit * lw, hip[0] + 6.4, hip[1] + 2.2, 5 * sd);
    if (sd > 0) to((a.carry || 0) * (1 - rc), s0[0] + 6.6, s0[1] - 6.6, 2.2); else to(a.lamp || 0, s0[0] + 7, s0[1] - 8.4 + wob * 0.3, W * 1.3);
    if (sd > 0 || a.both) { const pt = (a.pet || 0) * S(a.t * 4.6), g = a.at ? [Math.max(2, a.at[0]), a.at[1]] : kn > 0.5 ? [s0[0] + 11.4, s0[1] - 10.4] : [s0[0] + 13, s0[1] - 4]; to(rc, g[0] + pt * 1.3, g[1] + Math.abs(pt) * 0.8, clamp(a.at ? a.at[2] : 0.8, -7, 7) + (a.both ? 2.2 * sd : 0)); }
    if (sd > 0) { const w = S(a.t * 8.4); to(wv, s0[0] + 4, s0[1] + 4.2 - Math.abs(w) * 0.5, W + 5.4 + w * 2.6, [s0[0] + 2.4, s0[1] - 3.4, W + 7]); to(sip, hc[0] + 6, hc[1] - 5, 1.2, [s0[0] + 6, s0[1] - 6, W + 2.4]); } if (sd === bs) to(brush, hc[0] + 5, hc[1] + 0.8, (2.4 + S(a.t * 5) * 1.1) * sd, [s0[0] + 6.4, s0[1] - 0.6, W + 4 * sd]); to(ch, s0[0] + 2, s0[1] + 12.2, W + 5 * sd, [s0[0] + 1.5, s0[1] + 5, W + 6 * sd]);
    { const dx = h[0] - s0[0], dy = h[1] - s0[1], d = Math.hypot(dx, dy), m = U1 + U2 - 0.3; if (d > m) { h[0] = s0[0] + dx * m / d; h[1] = s0[1] + dy * m / d; } } const j = ik(s0[0], s0[1], h[0], h[1], U1, U2, -1); let e = [j[0], j[1], lerp(W, h[2], 0.5) + sd * 0.25]; for (const [w, q] of elbow) e = e.map((v, i) => lerp(v, q[i], w));
    const z = 3 * sd * P.Ld + (sip + (sd === bs ? brush : 0)) * 2 + sit * 1.6, v = [h[0] - e[0], h[1] - e[1], h[2] - e[2]], L = Math.hypot(...v) || 1, tip = (k) => [h[0] + v[0] / L * k, h[1] + v[1] / L * k], fam = 'arm' + sd;
    // 寬鬆的亞麻袖子，袖口束起來
    const u = P.group([[s0[0], s0[1], 1.7, e[0], e[1], 1.7, W0.shirt, W * 0.95, e[2]]], { snap: 1, z, fam, ln: 1, sh: 1, d: far }); keys.push(u.key);
    P.group([[e[0], e[1], 1.7, h[0], h[1], 1.8, W0.shirt, e[2], h[2]]], { snap: 1, z: z + 0.2, fam, ln: 1, sh: 1, d: far, paint: (m, x, y, nx, ny, l) => (((x - h[0]) * v[0] + (y - h[1]) * v[1] + (l - h[2]) * v[2]) / L > 0.4 ? [m, 1] : m) });
    P.group([[...tip(1.6), 1.2, ...tip(2.5), 1.1, M.skin, h[2] + v[2] / L, h[2] + v[2] / L * 2]], { z: z + 0.5, fam, ln: 1, d: far });
    if ((a.lamp || 0) > 0.4 && sd < 0) { const [x, y] = tip(2.2), l = h[2], sn = S(a.t * 2.4 + 1) * 0.5 * (0.3 + mv), o = { fam: 'lamp', ln: 1 }; P.line(x, y, x + sn * 0.4, y - 2, M.dark, 1, l); P.group([[x + sn, y - 4, 1.9, x + sn, y - 5.6, 1.9, M.lamp, l]], { z: z + 1.4, fat: 0.05, ...o }); P.group([[x + sn, y - 2.4, 1.6, x + sn, y - 2.5, 1.7, M.dark, l]], { z: z + 1.6, ...o }); P.group([[x + sn, y - 7.6, 1.7, x + sn, y - 7.6, 1.8, M.dark, l]], { z: z + 1.5, ...o }); P.lampAt = P.at(x + sn, y - 4.8, l); }
    if (sd > 0) P.hand = P.at(...tip(2.4), h[2]);
    if (a.hold && sd > 0) { const [x, y] = tip(2.6), l = h[2]; if (a.hold === 'mug') { P.group([[x + 1.2, y - 0.8, 1.7, x + 1.2, y + 1.3, 1.8, M.madder, l]], { z: z + 1.5, fam: 'mug', ln: 1, sh: 1, paint: (m, X, Y) => (Y > y + 2.2 ? [M.cream, 2] : m) }); P.dot(x + 1.2, y + 2.6, M.chestnut, 2, 2, 1, { l, n: [0, 1, 0] }); } else P.group([[x, y, 1.4, x + 0.4, y + 0.6, 1.3, M[a.hold] ?? M.red, l]], { z: z + 1.5, fam: 'held', ln: 1 }); }
  }
  under = Math.max(...keys);
  // 短披肩蓋住肩膀，下緣剪成一片片尖角；沒戴上的兜帽垂在背後
  if (!bare) {
    const top = Math.max(...keys) + 0.02, cw = 2.9, it = P.group(PAIR.map((q) => [...up(0.1, 14.3 + br), 2, ...up(0.15, 10.9 + br), 3, W0.cape, 0.5 * q, cw * q]), { k: 1.3, fam: 'cape', ln: 1, sh: 1, paint: (m, x, y, nx, ny, l) => { const [u, v] = vOf(x, y), an = Math.atan2(l / 1.5, u), c = 8.7 + br + 1.5 * Math.abs(mod(an * 1.6 + 0.5, 1) - 0.5) * 2; if (v < c) return 0; return v > 13.6 + br ? [m, 1] : m; } }); it.key = top; P.dot(...up(3.2, 12 + br), M.leather, 1, a.sc > 1.3 ? 2 : 1, a.sc > 1.3 ? 2 : 1, { n: [0.95, 0.2, 0], on: it, v: 0.35 });
    if (hood < 0.9) { const r = 1 - hood * 0.6, k = P.group([[...up(-2.2, 14 + br), 2.3 * r, ...up(-3.3, 11.6 + br), 2 * r, W0.cape, -1.3, -0.7], [...up(-2.2, 14 + br), 2.3 * r, ...up(-3.3, 11.6 + br), 2 * r, W0.cape, 1.3, 0.7], [...up(-3.3, 11.6 + br), 1.9 * r, ...up(-4.3, 7.4 + br), 0.7 * r, W0.cape, 0, wd]], { k: 1.8, fam: 'hood', ln: 1, sh: 1 }); k.key = top + (P.F.X[2] < 0.1 ? 0.01 : -0.01); } under = top + 0.01;
  }
  // 頭：身體前傾或上下起伏時，頭會自己穩住
  P.fx = P.fy = 0; const hp = P.px(hc[0], hc[1], 0), cs = CAM.s, cc = CAM.c; { const th = TH0 + (Math.asin(cs) - TH0) * 0.62; CAM.s = Math.sin(th); CAM.c = Math.cos(th); }
  P.frame(yaw || 1e-6, hc[0], hc[1], 0); { const p = P.px(hc[0], hc[1], 0); P.fx = Math.floor(hp[0]) + 0.5 - p[0]; P.fy = Math.floor(hp[1]) + 0.5 - p[1]; } const tl = (a.look || 0) * 0.15 - gz * 0.42 - kn * 0.1 - (a.nap || 0) * 0.25 - ln * 0.25, T = (u, v) => { const q = rotV(tl, u * HK, v * HK); return [hc[0] + q[0], hc[1] + q[1]]; }, U = (x, y) => { const q = rotV(-tl, x - hc[0], y - hc[1]); return [q[0] / HK, q[1] / HK]; }; P.head = P.at(...T(6, -1), 0); P.back = P.at(...T(0, 7), 0);
  drawHead(P, T, U, { ...a, under }); CAM.s = cs; CAM.c = cc; P.unframe(); P.finish(); P.fx = P.fy = 0;
};
/* 躺在枕頭上：身體蓋在被子底下，只看得到頭。x 是臉的方向，y 是頭頂的方向 */
DRAW.sleeper = (P, a) => { P.begin(a.sc, 0, 16 + Math.sin(a.t * 1.5) * 0.3, 0); P.flat = []; P.pin(0, 0); drawHead(P, (u, v) => [u * HK, v * HK], (x, y) => [x / HK, y / HK], { sc: a.sc, blink: 1 }); P.finish(); P.fx = P.fy = 0; };
