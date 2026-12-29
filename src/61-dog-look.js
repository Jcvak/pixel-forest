/* ───────── 狗狗的樣子 ─────────
   白色的狐狸犬米克斯，照著本尊的照片定比例：腿長不到身高的一半，站著坐著前腿都是直的，胸口厚實、胸前一點長毛，三角耳朵裡是粉紅的，尾巴翹起來在背上捲成一團。
   比狐狸大一點點。姿勢全部由連續的參數混合出來（坐、趴、伏身、低頭、張嘴…），動作之間才不會跳格 */
/* 每單位最多佔幾格（大格子）；DOG_SIZE 是牠在這個世界裡的大小，DOG_FINE 是細格子最多比大格子密幾倍（見 VIEW.dk） */
const DOG_SIZE = 0.94, DOG_FINE = 1.5, CELL_DOG = [32 * DOG_FINE, 36 * DOG_FINE, 26 * DOG_FINE, 1.62 * DOG_SIZE, 15];
/* 眼睛和鼻子不用像素拼：這裡只記下圓心和半徑，由 src/81-round.js 用螢幕的完整解析度畫成真正的圓。
   k：0 眼睛、1 鼻子、3 閉著（睡覺、眨眼）；開心的時候眼睛一樣睜得圓圓的，用張嘴笑和搖尾巴表現。小圖裡仍然墊幾格黑，給水面倒影這種只看得到小圖的地方用；墊的都在圓裡面，不會露出方角 */
function dogDot(P, x, y, l, r, k, n, on) {
  const F = P.F, f = n[0] * F.x[2] + n[1] * F.y[2] + n[2] * F.l[2]; if (f < (k === 1 ? -0.62 : 0.2) || F.x[2] < -0.6) return; const [X, Y] = P.px(x, y, l), w = k === 1 ? 1 : clamp(0.3 + f * 1.5, 0.4, 1), R0 = r * P.sc * (k === 1 ? clamp((f + 1.5) / 1.35, 0.6, 1) : 1), z = P.near(x, y, l), ix = Math.floor(X), iy = Math.floor(Y), px = [];
  const add = (i, j) => { px.push((iy + j) * P.w + ix + i); P.q.push({ t: 1, x: ix + i, y: iy + j, m: M.eye, s: 1, w: 1, h: 1, free: k === 1, zn: z, key: on.key + 5e-4 + P.q.length * 1e-6 }); };
  if (k > 1) { if (!P.smooth) for (const i of [-1, 0, 1]) add(i, 0); } else for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const u = Math.max(Math.abs(ix + i - X), Math.abs(ix + i + 1 - X)) / w, v = Math.max(Math.abs(iy + j - Y), Math.abs(iy + j + 1 - Y)); if (!i && !j || (P.smooth ? Math.hypot(u, v) < R0 - 0.12 : Math.hypot((ix + i + 0.5 - X) / w, iy + j + 0.5 - Y) < R0)) add(i, j); }
  P.rd.push({ x: X, y: Y, r: R0, k, w, z, px });
}
/* 被自己的耳朵、腳掌或尾巴蓋住的就不畫，墊在底下的幾格也改回毛色，才不會露出一小塊方格 */
function dogSeen(P) {
  P.rd = P.smooth ? P.rd.filter((q) => {
    const i = Math.floor(q.y) * P.w + Math.floor(q.x), m = P.m[i]; if (q.k > 1) return m === M.fur || m === M.furWet || m === M.furTan; if (m === M.eye) return true;
    for (const j of q.px) if (P.m[j] === M.eye) { P.A[j * 4] = M.fur; P.A[j * 4 + 1] = 190; } return false;
  }) : [];
}
/* 甩水甩多久（秒）；第 u 段身體在第 t 秒轉到幾度，頭（0）先開始也先停，尾巴（1）最後。env 為 1 時只回傳力道 */
const DOG_SHK = 1.75;
function dogTwist(t, u, env) { if (t === undefined) return 0; const t0 = Math.max(0, u) * 0.4, k = sstep(t0, t0 + 0.22, t) * (1 - sstep(1.0 + Math.max(0, u) * 0.4, 1.3 + Math.max(0, u) * 0.4, t)); return env ? k : k * lerp(1.15, 0.85, clamp(u)) * Math.sin(TAU * 4.4 * (t - u * 0.12)); }
/* 狗爬式一圈的路線（相對於肩膀或髖部）：前四點用力往下往後划，後四點收起來帶回前面。
   前腳第三個數是手腕彎多少，後腳是腳背的角度 */
const DOG_FORE = [[7.6, -6.8, 0.5], [6.4, -9.4, 0.45], [2.4, -11.4, 0.3], [-1.8, -10.4, 0], [-2.8, -7.6, -0.8], [0.2, -5.8, -1.5], [3.8, -5, -1.5], [6.4, -5.4, -0.5]];
const DOG_HIND = [[4.6, -8.2, 1.75], [3.6, -10.4, 1.55], [0.2, -11.8, 1.25], [-4.6, -11, 0.85], [-7.2, -9.2, 0.5], [-5, -8.4, 0.6], [-0.8, -8.2, 1], [2.6, -7.8, 1.5]];
function dogPath(K, u) { const n = K.length, q = mod(u, 1) * n, i = Math.floor(q), t = q - i, [a, b, c, d] = [-1, 0, 1, 2].map((j) => K[(i + j + n) % n]); return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t * t * t)); }
{
  const S = Math.sin, C0 = Math.cos;
  /* 頭可以左右轉，也可以歪頭 */
  const headFrame = (P, yaw, tilt, px, py) => {
    const f = P.F0, cy = C0(yaw), sy = S(yaw), X = f.X.map((v, i) => v * cy + f.L[i] * sy), L1 = f.L.map((v, i) => v * cy - f.X[i] * sy), ct = C0(tilt), st = S(tilt), Y = f.Y.map((v, i) => v * ct + L1[i] * st), L = L1.map((v, i) => v * ct - f.Y[i] * st);
    P.F = P.mk(X, Y, L, f.O.map((v, i) => v + px * (f.X[i] - X[i]) + py * (f.Y[i] - Y[i])));
  };
  DRAW.dog = (P, a) => {
    P.rd = []; const wet = a.wet || 0, W0 = wet > 0.5 ? M.furWet : M.fur, T0 = wet > 0.5 ? M.furWet : M.furTan, fl = 1 - wet * 0.26; // 淋濕了毛會塌下來
    /* ── 蜷成一圈睡覺，尾巴蓋住鼻子 ── */
    if ((a.curl || 0) > 0.5) {
      P.begin(a.sc); const b = S(a.t * 1.25) * 0.4, pt = (u, r) => [C0(u) * r, S(u) * r], arc = (u0, u1, n, r, y, w0, w1, m) => Array.from({ length: n }, (_, i) => { const p = pt(lerp(u0, u1, i / n), r), q = pt(lerp(u0, u1, (i + 1) / n), r), k0 = lerp(w0, w1, i / n), k1 = lerp(w0, w1, (i + 1) / n); return [p[0], y(i / n), k0, q[0], y((i + 1) / n), k1, m, p[1], q[1]]; });
      P.group(arc(3.4, 6.15, 5, 5.2, () => 5.4 + b * 0.5, 4.9 + b, 4.4 + b * 0.7, W0), { k: 1.3, paint: (m, x, y, nx, ny) => (ny < -0.72 && x < 3 ? T0 : m) });
      P.group([[-1.6, 4.4, 4.2, 1.8, 4, 4, W0, 0, 0.6]], { s: 0.9, z: -0.6 }); P.group([[-3.4, 1.2, 1.2, 3.6, 1, 1.1, W0, 5.6, 6.6]], { s: 0.9 });
      const hd = P.group([[5.4, 6.6, 3.7, 7.4, 5.2, 2.6, W0, -1.2, 1.4], [7.4, 5, 2.1, 7.8, 3.8, 1.2, W0, 1.4, 4.2]], { k: 1.7, z: 1.2 }), aw = (a.peek || 0) > 0.5;
      dogDot(P, 7.9, 4.3, 5.2, 0.95, 1, [0.3, 0.2, 0.9], hd);
      for (const sd of PAIR) { const ex = 4.4 + sd * 2, tw = (sd > 0 ? 1 : 0.4) * (a.ear || 0) * 1.6; P.group([[ex, 8.6, 1.6, ex - 0.3 - tw * 0.8, 12.3, 0.45, W0, -1.6]], { k: 2.2, z: 1.6, paint: (m, x, y, nx, ny, l, nl) => (nl > 0.15 && y > 8.8 && y < 11.5 ? M.earPink : m) }); dogDot(P, 6.2 + sd * 1.9, 6.6, 2.2, aw ? 0.85 : 0.95, aw ? 0 : 3, [0.2, 0.5, 0.8], hd); }
      P.group(arc(3.0, 0.5, 6, 7.2, (t) => 3.4 - t * 0.3 + S(a.t * 0.7) * 0.15, 2, 2.6 * fl, W0), { k: 1.5, s: 1.03, z: 0.8 }); P.group([[6.3, 3.2, 2.4 * fl, 7.4, 3.6, 1, W0, 3.4, -0.4]], { k: 1.5, s: 1.03, z: 1 });
      P.head = P.at(7, 9, 1); P.back = P.at(-2, 10); P.finish({ outline: 0.86 }); dogSeen(P); return;
    }
    const run = a.run || 0, mv = a.mv || 0, sit = a.sit || 0, lie = a.lie || 0, bow = a.bow || 0, sw = a.swim || 0, sn = a.graze || 0, dig = a.dig || 0, how = a.howl || 0, chin = a.chin || 0, still = 1 - mv, w0 = Math.max(0, 1 - sit - lie - bow), ws = w0 + sit + lie + bow || 1, mix = (s0, s1, s2, s3) => (s0 * w0 + s1 * sit + s2 * lie + s3 * bow) / ws;
    /* 甩水：從頭開始，像擰毛巾一樣順時針、逆時針地轉，一路傳到尾巴。u 是在身上的哪裡（0 頭、1 尾巴） */
    const sk = a.shk, tw = sk === undefined ? () => 0 : (u) => dogTwist(sk, u);
    const phi = TAU * a.ph, bob = mv * S(phi * 2) * lerp(lerp(0.5, 1.4, run), 0.3, sw) + S(a.t * (a.pant ? 9 : 2.2)) * (a.pant ? 0.28 : 0.16) * still, gal = run * S(phi + 1.1), low = Math.abs(tw(0.4)) * 0.5;
    const C = [mix(6.4, 3.9, 6, 8.2), mix(15, 15.3, 7.2, 7.4) + bob - sn * (1.7 + lie * 1.2) - gal * 1 - dig * 2.6 + sw * 1.1 - low], H = [mix(-6.9, -5.2, -6.7, -6.6), mix(14.7, 6.1, 5.6, 15.5) - bob * 0.5 + gal * 1.1 - sw * 2.2 - low];
    /* 仰躺打滾：繞著身體的中線翻過去 */
    P.begin(a.sc, a.pitch || 0, 0, a.lift || 0); if (a.belly) { const f = P.F0, yc = lerp((C[1] + H[1]) / 2, 6.2, Math.min(1, lie)), r = 5.3; P.F = P.F0 = P.mk(f.X, f.Y, f.L, [0, 1, 2].map((i) => (i === 1 ? r : 0) - f.Y[i] * yc)); P.Ld = f.L[2]; } if (a.cut !== undefined) P.cut = a.cut;
    /* ── 腿：前腳直直的，後腳有往後折的腳踝 ── */
    const stride = lerp(8.2, 18.5, run), lift = lerp(2.5, 5, run), duty = lerp(0.58, 0.4, run), off = run > 0.55 ? [0, 0.12, 0.52, 0.66] : [0, 0.5, 0.55, 0.05], up = a.belly ? 1 : 0, wide = sk === undefined ? 1 : 1 + 0.3 * clamp(sk * 5) * clamp((DOG_SHK - sk) * 5);
    const paw = (x, y, l, dn = 0) => [x - 0.2, y + 1, 1.25, x + 1.5, y + 0.85 - dn, 1.12, W0, l], toes = (x, y) => (m, X, Y, nx) => (nx > 0.76 && X > x + 0.6 && Y < y + 0.9 ? M.furTan : m);
    const step = (i) => { if (a.air) return [i < 2 ? 5 * a.air : -5.4 * a.air, i < 2 ? 1.4 + a.air : 1.6]; const [gx, gy] = gait(a.ph, off[i], duty); return [gx * stride * mv, gy * lift * mv]; };
    const fore = (i) => {
      const sd = i ? -1 : 1, l = mix(2.1, 2.1, 2.7, 2.6) * sd * wide, s = P.side(sd), z = 5 * sd * P.Ld, so = [C[0] + mix(0.4, 1, 0.6, 0.6), C[1] - 2.2];
      /* 狗爬式：往前伸、往下划到肚子底下，再把手腕收起來貼著身體帶回前面；手肘一直在後面 */
      if (sw) { const [px, py, bend] = dogPath(DOG_FORE, a.ph + (i ? 0.5 : 0)), f = [so[0] + px, so[1] + py], el = ik(so[0], so[1], f[0], f[1], 5.9, 6.4, -1), q = Math.atan2(f[1] - el[1], f[0] - el[0]) + bend; P.group([[so[0], so[1], 2.9, el[0], el[1], 1.9, W0, l * 0.9, l], [el[0], el[1], 1.75, f[0], f[1], 1.2, W0, l, l], [f[0], f[1], 1.2, f[0] + C0(q) * 1.9, f[1] + S(q) * 1.9, 1.35, W0, l]], { s, k: 2.1, z }); return; }
      let [gx, gy] = step(i), x = C[0] + mix(0.4, 1.1, 8.6, 7.8), y = 0, dn = gy * 0.3;
      if (dig) { const q = a.t * 17 + (i ? PI : 0); gx = 3.2 + C0(q) * 3; gy = Math.max(0, S(q)) * 2.4; } if (i === 0 && a.paw) { gx += a.paw * 5; gy += a.paw * (7 + S(a.t * 9) * 0.7); dn = a.paw * 1.4; } if (up) { const q = a.t * 7 + i * 2.2; x = C[0] + 1.6; gx = C0(q) * 1.4; gy = C[1] - 10 + S(q) * 1.2; dn = 1.6; }
      /* 腳踩在地上時腿是一直線，只有抬起來的時候才彎：腿長跟著「肩膀到地面」走 */
      const fx = x + gx, fy = y + gy, st = up ? 0 : (w0 + sit) / ws * (1 - dig), L = lerp(12.2, Math.max(so[1] - 1.4, Math.hypot(fx - so[0], fy + 1.4 - so[1])) * 1.001, st), el = ik(so[0], so[1], fx, fy + 1.4, L * 0.465, L * 0.535, up ? 1 : -1); if (!up && el[1] < 1.6) el[1] = 1.6;
      P.group([[so[0], so[1], 3, el[0], el[1], 1.85, W0, l * 0.9, l], [el[0], el[1], 1.7, fx, fy + 1.4, lerp(1.1, 1.28, st), W0, l, l * 0.96], paw(fx, fy, l * 0.96, dn)], { s, k: 2.1, z, paint: toes(fx, fy) });
    };
    const hind = (i) => {
      const sd = i === 3 ? -1 : 1, l = mix(2.4, 3.4, i === 2 ? 5.2 : 3.6, 2.8) * sd * wide, s = P.side(sd), z = 5 * sd * P.Ld, hp = [H[0] + mix(-0.2, 1.1, 0.8, 0), H[1] - mix(1.5, 0.4, 0.6, 1.3)]; let [gx, gy] = step(i), tx = H[0] + mix(-0.5, 4.7, i === 2 ? 3.8 : 6.2, -0.8), kx = mix(-0.7, -4.7, -5.3, -0.8), ky = mix(3.9, 0.6, 0.6, 3.9), ty = 0;
      if (up) { const q = a.t * 7 + i * 1.7; tx = H[0] + 1; gx = C0(q) * 1.2; gy = H[1] - 11.4 + S(q); kx = -2.4; ky = 3.8; }
      if (i === 2 && a.scratch) { const q = S(a.t * 34); tx = lerp(tx, C[0] + 1.2 + q * 1.2, a.scratch); ty = lerp(ty, C[1] + 2.6 + q * 1.6, a.scratch); kx = lerp(kx, -3.2, a.scratch); ky = lerp(ky, -3.6, a.scratch); }
      let toe = [tx + gx, ty + gy]; const lk = clamp(gy / 5) * mv; let hk = [toe[0] + kx - lk * 1.3, toe[1] + ky + lk * 0.4];
      if (sw) { const [px, py, q] = dogPath(DOG_HIND, a.ph + (i === 3 ? 0.1 : 0.6)); toe = [hp[0] + px, hp[1] + py]; hk = [toe[0] + C0(q) * 3.7, toe[1] + 1 + S(q) * 3.7]; }
      const st = sw || up ? 0 : (w0 + bow) / ws * (1 - (i === 2 ? a.scratch || 0 : 0)), L = lerp(11, Math.max(hp[1] - ky, Math.hypot(hk[0] - hp[0], hk[1] - hp[1])) * 1.012, st), kn = ik(hp[0], hp[1], hk[0], hk[1], L * 0.49, L * 0.51, 1), q = Math.atan2(toe[1] - hk[1], toe[0] - hk[0]) + 0.35;
      P.group([[hp[0], hp[1], mix(3.9, 4.5, 4.3, 4) * lerp(1, 0.92, wet), kn[0], kn[1], mix(2.4, 2.9, 2.9, 2.4), W0, l * 0.82, l], [kn[0], kn[1], 2.2, hk[0], hk[1], 1.35, W0, l, l], [hk[0], hk[1], 1.28, toe[0], toe[1] + 1.1, 1.15, W0, l], sw ? [toe[0], toe[1] + 1, 1.15, toe[0] + C0(q) * 1.7, toe[1] + 1 + S(q) * 1.7, 1.2, W0, l] : paw(toe[0], toe[1], l)], { s, k: 2, z, paint: sw ? undefined : toes(toe[0], toe[1]) });
    };
    fore(1); fore(0); hind(3); hind(2);
    /* ── 尾巴：短短的一截往後上方翹，尾端捲成一團；tu 是翹多高、cu 是捲多少 ── */
    const tu = a.tailUp ?? 1, cu = a.tailCurl ?? 0.8, rest = clamp((sit + lie * 0.75) / ws), tb = [H[0] - mix(3.2, 4, 3.7, 2.8), H[1] + mix(3, -0.8, 0.6, 3), 0], tl = [3.1, 2.8, 2.6, 2.4, 2], T = [tb]; let el = lerp(-1.15, lerp(0.95, 0.3, rest), tu) - run * 0.35 - sw * 0.35;
    for (let i = 0; i < 5; i++) { const p = T[i], w = (a.tail || 0) * (0.34 + i * 0.09) + (a.tailV || 0) * 0.11 * i + dogTwist(sk, 1 + i * 0.08) * (0.3 + i * 0.2) + sw * 0.16 * S(phi - i * 0.7), q = [p[0] - C0(el) * C0(w) * tl[i], p[1] + S(el) * C0(w) * tl[i], p[2] + S(w) * tl[i]]; if (!sw && !up && q[1] < 1.9) q[1] = 1.9; T.push(q); el += lerp(0.16, lerp(0.05, [0.3, 0.85, 1.05, 1.05, 0][i], cu / 0.8) - rest * 0.3, tu) * (1 - run * 0.4) * (1 - sw * 0.7); }
    const tr = [1.75, 2.05, 2.45, 2.5, 2.1, 1.1].map((v, i) => (i ? lerp(1.2, v, fl) : v)); P.group([0, 1, 2, 3, 4].map((i) => [T[i][0], T[i][1], tr[i], T[i + 1][0], T[i + 1][1], tr[i + 1], W0, T[i][2], T[i + 1][2]]), { k: 1.5, s: 1, z: -0.4, paint: (m, x, y) => (Math.hypot(x - tb[0], y - tb[1]) < 3.8 ? T0 : m) });
    if (wet < 0.5) for (const [i, u] of [[2, 0.5], [3, 0.6]]) { const p = T[i], q = T[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1, r = lerp(tr[i], tr[i + 1], u), x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u), l = lerp(p[2], q[2], u); P.group([[x - dy / n * r * 0.4, y + dx / n * r * 0.4, 1.4, x - dy / n * (r + 0.4) + dx / n * 1.1, y + dx / n * (r + 0.4) + dy / n * 1.1, 0.5, W0, l]], { k: 1.6, z: -0.42 }); } // 尾巴外側的長毛
    /* ── 身體和脖子連成一整塊：胸口深、腰微微往上收，背上帶一點奶茶色 ── */
    const look = (a.look || 0) * (1 - sn * 0.7), na = lerp(mix(1.12, 1.36, 1.22, 0.6), mix(-1.08, -0.8, -0.42, -0.6), sn) + look * 0.1 - run * 0.55 + how * 0.2 - dig * 1.1 - sw * 0.34 - chin * 1.15, nl = lerp(mix(6.7, 6.9, 6.7, 6.5), mix(8.4, 9.4, 8, 8), Math.max(sn, dig * 0.5)) - chin * 0.4 - how * 0.4, nb = [C[0] + mix(2, 1.6, 1.7, 1.5), C[1] + 1.5 - sn * 1.6 * (1 - lie)], ne = [nb[0] + C0(na) * nl, nb[1] + S(na) * nl]; if (chin) ne[1] = Math.max(ne[1], 4.5);
    const ha = lerp(mix(-0.05, -0.05, -0.08, -0.14), mix(-1.04, -0.95, -0.7, -0.86), Math.max(sn, dig * 0.85)) + look * 0.2 + how * 1.02 - run * 0.02 + sw * 0.2 + chin * 0.12, wk = lerp(1, 0.93, wet), mid = [lerp(H[0], C[0], 0.46) + mix(0, 0.8, 0, 0), lerp(H[1], C[1], 0.46) + mix(0.25, -0.5, -0.1, 0)], br = 1 + 0.012 * S(a.t * 2.2) * still, nm = [lerp(nb[0], ne[0], 0.5), lerp(nb[1], ne[1], 0.5)];
    const sway = (u) => S(tw(u)) * 1.1, bodyU = (x) => clamp(0.86 - (x - H[0]) / (C[0] - H[0] || 1) * 0.5, 0.2, 0.95), torso = [[H[0], H[1], mix(5, 5.6, 5.2, 5) * wk, mid[0], mid[1], mix(4.6, 5, 5, 4.6) * wk * br, W0, sway(0.86), sway(0.6)], [mid[0], mid[1], mix(4.6, 5, 5, 4.6) * wk * br, C[0], C[1] - 0.1, mix(5.5, 5.1, 5.4, 5.5) * wk * br, W0, sway(0.6), sway(0.36)], [C[0] + mix(0.8, 1, 0.8, 0.5), C[1] - 0.7, 4.9 * wk, nb[0] + 0.2, nb[1], 4.5 * wk, W0, sway(0.36), sway(0.25)], [nb[0], nb[1], 4.4 * wk, nm[0], nm[1], 3.7 * wk, W0, sway(0.25), 0], [nm[0], nm[1], 3.7 * wk, ne[0], ne[1], 3.1, W0]];
    /* 鬆鬆的皮毛跟著轉：每一段身體外圍有三道鼓起來的毛，各段轉到的角度不同，看起來就像整隻被擰過去；邊緣甩出一撮撮濕毛 */
    const key = torso.reduce((v, q) => v + P.dep(q[0], q[1], q[7] || 0) + P.dep(q[3], q[4], q[8] ?? (q[7] || 0)), 0) / torso.length / 2; if (sk !== undefined) for (let j = 0; j < 8; j++) {
      const v = j / 7, x = lerp(H[0] - 2.4, nb[0] + 1.2, v), y = lerp(H[1], nb[1] - 0.2, v), u = 0.92 - v * 0.7, th = tw(u) * 1.5, kk = clamp(dogTwist(sk, u, 1)), r = lerp(4.8, 4.9, v); if (kk < 0.03) continue;
      if (j & 1) for (const q of [0.5, 2.6, 4.7]) torso.push([x, y + S(q + th) * r * 0.5 * kk, 2.9 * kk + 0.6, x + 1.6, y + S(q + th) * r * 0.5 * kk, 2.9 * kk + 0.6, W0, C0(q + th) * r * 0.5 * kk + sway(u)]);
      const lag = clamp((tw(u + 0.14) - tw(u)) * 1.1, -0.9, 0.9); for (let i = 0; i < 9; i++) { const h = hash2(i, j, 5), q = (i + h * 0.7) / 9 * TAU + th, q1 = q + lag * (0.6 + h), r1 = r + (1.2 + 2.3 * hash2(j, i, 8)) * kk, lx = (hash2(i, j, 11) - 0.5) * 2.2, face = S(q) * P.F.y[2] + C0(q) * P.F.l[2]; if (Math.abs(face) < 0.6 && S(q1) > -0.45) P.group([[x + lx * 0.3, y + S(q) * r * 0.8, 1.1, x + lx * 1.5, y + S(q1) * r1, 0.35, W0, C0(q) * r * 0.8 + sway(u), C0(q1) * r1 + sway(u)]], { k: 2, z: -2.2 }); }
    }
    P.group(torso, { k: 1.25, paint: (m, x, y, nx, ny, l, nl) => { const q = sk === undefined ? 0 : tw(bodyU(x)) * 1.4, d = -ny * C0(q) - nl * S(q), v = !up && d > 0.46 + 0.16 * hash2(Math.floor(x * 1.3), 3, 9) && x < C[0] + 0.5 && y > 4 ? T0 : m; return sk !== undefined && S((Math.atan2(-ny, nl) - q) * 4 + x * 0.35) < -0.3 ? [v, 1 - 0.18 * clamp(dogTwist(sk, bodyU(x), 1))] : v; } }).key = key;
    /* 胸前一點長毛 */
    if (wet < 0.5 && sn < 0.6) for (const sd of [-1, 0, 1]) { const x = lerp(nb[0], ne[0], 0.05), y = lerp(nb[1], ne[1], 0.05), nx0 = S(na), ny0 = -C0(na); P.group([[x + nx0 * 2.6, y + ny0 * 2.6, 1.5, x + nx0 * 4.7 - 0.4, y + ny0 * 4.7 - 0.9, 0.5, W0, sd * 1.5, sd * 1.9]], { k: 1.8, z: 0.9, s: 0.99 }); }
    P.back = P.at(-2, H[1] + 4.6);
    /* ── 頭：圓圓的額頭、短短的嘴 ── */
    const yaw = (a.yaw || 0) + tw(-0.06) * 0.3, tilt = (a.tilt || 0) * 0.55 + tw(0) + (a.nod || 0), fling = sk === undefined ? -(a.nod || 0) * 0.8 : (tw(0.1) - tw(0)) * 1.7;
    headFrame(P, yaw, tilt, ne[0], ne[1]); const at = (x, y) => { const v = rotV(ha, x, y); return [ne[0] + 1 + v[0], ne[1] + 0.9 + v[1]]; }, grin = a.happy ? 0.42 * clamp(a.happy) : 0, op = clamp(Math.max(a.mouth || 0, grin)), nz = at(6.35, -0.75), h1 = at(0, 0), h2 = at(2.9, -0.95), h3 = at(5.6, -1.5), ck = at(-0.3, -1.4), jw = -0.1 - op * 0.62, jb = at(2.1, -2.4), je = [jb[0] + C0(ha + jw) * 3.1, jb[1] + S(ha + jw) * 3.1]; P.head = P.at(nz[0], nz[1], 0);
    if (op > 0.12) { P.group([[jb[0], jb[1], 1.35, je[0], je[1], 0.9, W0]], { k: 2.2, z: 1.1, s: 0.86 }); const tg = a.pant ? 1.7 : 0.5, t0 = [lerp(jb[0], je[0], 0.45), lerp(jb[1], je[1], 0.45) + 0.7], t9 = [je[0] + C0(ha + jw - 0.5) * tg * 0.7, je[1] + 0.5 + S(ha + jw - 0.5) * tg]; P.group([[t0[0], t0[1], 0.85, t9[0], t9[1], 0.9, M.tongue]], { k: 2, z: 1.5 }); }
    const hd = P.group([[...h1, 4.1, ...h2, 2.75, W0], [...h2, 2.4, ...h3, 1.5, W0], [...ck, 3.3 * lerp(1, 0.94, wet), ...h1, 3.5, W0], [...at(0.1, -1.4), 2.8, ...at(0, -1.4), 2.8, W0, -2.1, 2.1]], { k: 1.75, z: 1.6, paint: (m, x, y) => { const v = -(x - h1[0]) * S(ha) + (y - h1[1]) * C0(ha), u = (x - h1[0]) * C0(ha) + (y - h1[1]) * S(ha); return u > 2.7 && v < -1.95 + (u - 2.7) * 0.14 && v > -2.6 + (u - 2.7) * 0.14 && op < 0.12 ? [M.dark, 1.1] : m; } });
    const er = a.ear || 0, eb = (a.earBack || 0) + sn * 0.12 + sw * 0.35; for (const sd of PAIR) { const b = at(-1.2, 2.4), tp = at(-1.5 - er * (sd > 0 ? 0.8 : 0.55) - eb * 2.6, 6.9 - eb * 1.6 - Math.abs(fling) * 1.3), md = [lerp(b[0], tp[0], 0.45), lerp(b[1], tp[1], 0.45)], l0 = 2.5 * sd, l1 = (3.8 + eb * 0.6) * sd + fling * 3; P.group([[...b, 2.1, ...md, 1.65, W0, l0, lerp(l0, l1, 0.5)], [...md, 1.65, ...tp, 0.45, W0, lerp(l0, l1, 0.5), l1]], { s: P.side(sd), k: 2.1, z: 0.5 + 0.6 * sd * P.Ld, paint: (m, x, y, nx, ny, l) => { const v = -(x - b[0]) * S(ha) + (y - b[1]) * C0(ha), q = Math.abs(l - lerp(l0, l1, clamp(v / 5.2))); return nx > 0.22 && v > 0.1 && v < 3.7 && q < 1.25 - v * 0.16 ? [M.earPink, 0.96] : m; } }); }
    /* 眼睛和鼻子：平滑的正圓，見 dogDot */
    const shut = a.blink && a.shk === undefined && (a.mouth || 0) < 0.15 && (a.happy || 0) < 0.3; // 張著嘴或開心的時候不閉眼，才不會變成瞇眼笑
    const e = at(2.8, 1.05); for (const sd of PAIR) dogDot(P, e[0], e[1] + 0.35, 2.35 * sd, 1.14, shut ? 3 : 0, [0.5, 0.18, 0.82 * sd], hd);
    dogDot(P, nz[0] - 0.1 + 0.9 * clamp(-P.F.x[2] * 2.2), nz[1] + 0.35, 0, 1.2, 1, [1, 0.1, 0], hd); P.unframe(); P.finish({ outline: 0.8, seam: 0.88 }); dogSeen(P);
  };
}
