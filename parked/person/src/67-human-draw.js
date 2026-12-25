/* ───────── 住在森林裡的人：造型 ─────────
   粗粗的大像素、一格一格手繪：不描線、不打光，每個顏色就是一整塊。
   頭是一張張字元圖，五個方向各一張（朝左就翻過來）；身體照著骨架的姿勢，用同樣粗的像素當場畫，
   所以能走、能跑、能蹲、能坐，手也碰得到東西。一個手繪像素等於 n×n 個場景像素。
   黑色短髮、蓋到眉毛的瀏海；赭黃短披肩、藍色長罩衫、亞麻袖子、深色長襪和皮靴。
   下雨下雪會拉起尖尖的兜帽，進屋就脫下披肩；夜裡手上提著燈 */

/* 顏料：一個字母一種顏色 */
const DYE = {
  H: ['dollA', 1], h: ['dollA', 2], k: ['dollA', 0], E: ['dollA', 3], s: ['dollA', 4], p: ['dollA', 5], S: ['dollA', 6], w: ['dollA', 7], // 頭髮、眼睛、皮膚
  c: ['dollB', 0], C: ['dollB', 1], y: ['dollB', 2], u: ['dollB', 3], t: ['dollB', 4], T: ['dollB', 5], l: ['dollB', 6], L: ['dollB', 7], // 披肩、罩衫、長襪
  o: ['dollC', 0], O: ['dollC', 1], B: ['dollC', 2], n: ['dollC', 3], N: ['dollC', 4], W: ['dollC', 5], r: ['dollC', 6], R: ['dollC', 7], // 皮靴、皮帶、亞麻、杯子
  d: ['dark', 2], D: ['dark', 4], F: ['lamp', 5], f: ['lamp', 7],
};
const INKS = [null], INK = {}; for (const k in DYE) { INK[k] = INKS.length; INKS.push([M[DYE[k][0]], Math.round(DYE[k][1] / 7 * 255)]); }
const inkOf = (m, l) => { const k = m + ':' + l; if (!INK[k]) { INK[k] = INKS.length; INKS.push([M[m] ?? M.red, Math.round(l / 7 * 255)]); } return INK[k]; };
const rnd = (v) => Math.sign(v) * Math.round(Math.abs(v)); // 左右對稱的四捨五入

/* ── 粗像素的畫布 ── (0, 0) 是腳底中央的上面那一格 */
class Pix {
  constructor(w, h, ox, oy) { Object.assign(this, { w, h, ox, oy, c: new Uint8Array(w * h), z: new Float32Array(w * h), bb: [0, 0, w - 1, h - 1] }); }
  clear() { const { w, c } = this, [x0, y0, x1, y1] = this.bb; for (let y = y0; y <= y1; y++) c.fill(0, y * w + x0, y * w + x1 + 1); this.bb = [w, this.h, -1, -1]; }
  set(x, y, k, z = 0) { x += this.ox; y += this.oy; if (!k || x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x, b = this.bb; this.c[i] = k; this.z[i] = z; if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y; }
  get(x, y) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.c[y * this.w + x]; }
  row(x0, x1, y, k, z) { for (let x = x0; x <= x1; x++) this.set(x, y, k, z); }
  /* 手腳：從一格畫到另一格，粗細固定；dir 是加粗的那一側 */
  limb(a, b, w, k, dir = 1) { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dy)), up = Math.abs(dy) >= Math.abs(dx); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0, x = rnd(a[0] + dx * t), y = rnd(a[1] + dy * t), z = lerp(a[2], b[2], t); for (let j = 0; j < w; j++) up ? this.set(x + j * dir, y, k, z) : this.set(x, y + j, k, z); } }
  /* 字元圖 */
  map(rows, x, y, z) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) this.set(x + i, y + j, INK[r[i]], z); }); }
  /* 每一格放大成 n×n，寫進圖集的格子；flip 是整張左右翻 */
  ship(P, n, flip) {
    const { w, c, z, ox, oy } = this, { A, B, m, wz } = P, W = P.w, H = P.h, [x0, y0, x1, y1] = this.bb, b = [W, H, -1, -1], o = n >> 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = c[y * w + x]; if (!k) continue; const [mt, lv] = INKS[k], X = P.ox + (flip ? ox - x : x - ox) * n - o, Y = P.oy + (y - oy) * n, d = wz ? clamp(Math.round(z[y * w + x] * 4) + 128, 0, 255) : 0; if (X < 0 || Y < 0 || X + n > W || Y + n > H) continue;
      for (let j = Y; j < Y + n; j++) for (let i = X; i < X + n; i++) { const q = j * W + i, e = q * 4; m[q] = mt; A[e] = mt; A[e + 1] = lv; A[e + 2] = d; A[e + 3] = 255; B[e] = B[e + 1] = B[e + 3] = 128; B[e + 2] = 0; if (wz) wz[q] = z[y * w + x]; }
      if (X < b[0]) b[0] = X; if (Y < b[1]) b[1] = Y; if (X + n > b[2]) b[2] = X + n; if (Y + n > b[3]) b[3] = Y + n;
    }
    P.bb = b[2] < 0 ? [0, 0, 0, 0] : [b[0], b[1], Math.min(W - 1, b[2]), Math.min(H - 1, b[3])]; const un = (p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])], ub = un(P.bb, P.lb); P.ub = P.dirty ? un(P.ub, ub) : ub; P.dirty = true;
    for (let y = ub[1]; y <= ub[3]; y++) for (let x = ub[0]; x <= ub[2]; x++) if (!m[y * W + x]) A[(y * W + x) * 4 + 3] = 0;
  }
}
/* 把幾個點包起來的凸形，一列一列回傳 [y, x0, x1] */
function wrap(P) { const Y = P.map((p) => rnd(p[1])), y0 = Math.min(...Y), y1 = Math.max(...Y), R = []; for (let y = y0; y <= y1; y++) { let a = 1e9, b = -1e9; for (let i = 0; i < P.length; i++) for (let j = i; j < P.length; j++) { const u = Y[i], v = Y[j]; if ((y < u && y < v) || (y > u && y > v)) continue; const put = (x) => { if (x < a) a = x; if (x > b) b = x; }; if (u === v) { put(P[i][0]); put(P[j][0]); } else put(P[i][0] + (P[j][0] - P[i][0]) * (y - u) / (v - u)); } R.push([y, rnd(a), rnd(b)]); } return R; }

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
   原稿寬十三格，欄的編號從 x 開始。要畫得小一點，就照 cut 的順序抽掉整欄；畫大就照 dup 重複，
   五官和瀏海的形狀才不會糊掉。fly 是跑起來、風吹過來時頭髮往後飄的樣子 */
const HEAD = (() => {
  const g = (s) => s.trim().split(/\s+/), F = { cut: [[6], [3, 9], [3, 9, 6], [3, 9, 0, 12], [3, 9, 0, 12, 6], [3, 9, 0, 12, 5, 7]], dup: [[6], [3, 9], [3, 9, 6], [3, 9, 1, 11]] }, Q = { cut: [[7], [7, 1], [7, 1, 4], [7, 1, 4, 6], [7, 1, 4, 6, 12], [7, 1, 4, 6, 12, 2]], dup: [[7], [7, 1], [7, 1, 4], [7, 1, 4, 9]] }, S = { cut: [[3], [3, 7], [3, 7, 1], [3, 7, 1, 4], [3, 7, 1, 4, 10], [3, 7, 1, 4, 10, 2]], dup: [[7], [7, 2], [7, 2, 10], [7, 2, 10, 4]] };
  return {
    front: { ...F, x: 0, m: g(`
      ....HHHHH....
      ..HHHHHHHHH..
      .HHHHHHHHHHH.
      HHHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHSHHHSHHHH
      HHHSSHHSSHSHH
      HHSSSSSSSSSHH
      HHSSESSSESSHH
      HHSSESSSESSHH
      HHSpSSSSSpSHH
      .HHSSSSSSSHH.
      HHHHSSSSSHHHH
      H.H...s...H.H`), fly: { x: -1, m: g(`
      .....HHHHH.....
      ...HHHHHHHHH...
      ..HHHHHHHHHHH..
      .HHHHHHHHHHHHH.
      .HHHHHHHHHHHHH.
      .HHHHSHHHSHHHH.
      .HHHSSHHSSHSHH.
      .HHSSSSSSSSSHH.
      .HHSSESSSESSHH.
      HHHSSESSSESSHHH
      HHHSpSSSSSpSHHH
      H.HHSSSSSSSHH.H
      ....HSSSSSH....
      .......s.......`) } },
    q: { ...Q, x: 0, m: g(`
      .....HHHHH...
      ...HHHHHHHHH.
      ..HHHHHHHHHHH
      .HHHHHHHHHHHH
      .HHHHHHHHHHHH
      .HHHHSHHHSHHH
      HHHHSSHHSSHSH
      HHHSSSSSSSSSH
      HHHSSESSSSES.
      HHHSSESSsSES.
      HHHSpSSSSSSp.
      .HHHSSSSSSS..
      HHHHHSSSSS...
      H.HH..ss.....`), fly: { x: -2, m: g(`
      .......HHHHH...
      .....HHHHHHHHH.
      ....HHHHHHHHHHH
      ...HHHHHHHHHHHH
      ..HHHHHHHHHHHHH
      .HHHHHHSHHHSHHH
      HHHHHHSSHHSSHSH
      HHHHHSSSSSSSSSH
      .HHHHSSESSSSES.
      HHHHHSSESSsSES.
      HH.HHSpSSSSSSp.
      H..HHHSSSSSSS..
      ....HHHSSSSS...
      ........ss.....`) } },
    side: { ...S, x: 0, m: g(`
      ....HHHHH....
      ..HHHHHHHHH..
      .HHHHHHHHHHH.
      HHHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHHHHHSHHHH
      HHHHHHSHSSHSH
      HHHHHHSSSSSS.
      HHHHHSSSSESS.
      .HHHHSSSSESSs
      .HHHHHSpSSSS.
      HHHHHHSSSSS..
      HHHHH.sSSS...
      H.HH..ss.....`), fly: { x: -2, m: g(`
      ......HHHHH....
      ....HHHHHHHHH..
      ...HHHHHHHHHHH.
      ..HHHHHHHHHHHHH
      ..HHHHHHHHHHHHH
      .HHHHHHHHHSHHHH
      HHHHHHHHSHSSHSH
      HHHHHHHHSSSSSS.
      .HHHHHHSSSSESS.
      HHHHHHHSSSSESSs
      HH.HHHHHSpSSSS.
      H...HHHHSSSSS..
      .....HH.sSSS...
      ........ss.....`) } },
    bq: { ...Q, x: 0, m: g(`
      .....HHHHH...
      ...HHHHHHHHH.
      ..HHHHHHHHHHH
      .HHHHHHHHHHHH
      .HHHHHHHHHHHH
      .HHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHHHHHHHHSH
      HHHHkHHHHHHSS
      HHHHkHHkHHSS.
      HkHHHHHkHHSS.
      .kHHHkHHHHHS.
      HHHHHkHHHHH..
      H.HH.HH.HH...`), fly: { x: -2, m: g(`
      .......HHHHH...
      .....HHHHHHHHH.
      ....HHHHHHHHHHH
      ...HHHHHHHHHHHH
      ..HHHHHHHHHHHHH
      .HHHHHHHHHHHHHH
      HHHHHHHHHHHHHHH
      HHHHHHHHHHHHHSH
      .HHHHHkHHHHHHSS
      HHkHHHkHHkHHSS.
      HH.kHHHHHkHHSS.
      H..HHHHkHHHHHS.
      ....HHH.HHHHH..
      .....H...HH....`) } },
    back: { ...F, x: 0, m: g(`
      ....HHHHH....
      ..HHHHHHHHH..
      .HHHHHHHHHHH.
      HHHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHHHHHHHHHH
      HHHHHkHHHkHHH
      HHkHHkHHHkHHH
      HHkHHkHHHHHkH
      .HHHHHHkHHHk.
      HHkHHHHkHHHHH
      H.HH.HH.HH.HH`), fly: { x: -1, m: g(`
      .....HHHHH.....
      ...HHHHHHHHH...
      ..HHHHHHHHHHH..
      .HHHHHHHHHHHHH.
      .HHHHHHHHHHHHH.
      .HHHHHHHHHHHHH.
      .HHHHHHHHHHHHH.
      .HHHHHHHHHHHHH.
      .HHHHHkHHHkHHH.
      HHHkHHkHHHkHHHH
      HHHkHHkHHHHHkHH
      H.HHHHHHkHHHk.H
      ..H.HHHHkHHH.H.
      ....HH.HH.H....`) } },
  };
})();
/* 兜帽：尖角往後垂，前緣一道亮邊，留出瀏海和臉 */
const HOOD = (() => {
  const g = (s) => s.trim().split(/\s+/), F = { cut: [[6], [1, 11], [1, 11, 6], [1, 11, 0, 12], [1, 11, 0, 12, 6], [1, 11, 0, 12, 4, 8]], dup: [[6], [1, 11], [1, 11, 6], [1, 11, 5, 7]] }, Q = { cut: [[8], [8, 2], [8, 2, 0], [8, 2, 0, 3], [8, 2, 0, 3, 7], [8, 2, 0, 3, 7, 10]], dup: [[8], [8, 2], [8, 2, 7], [8, 2, 7, 3]] };
  return {
    front: { ...F, x: 0, m: g(`
      ......C......
      .....CCC.....
      ...CCCCCCC...
      ..CCCCCCCCC..
      .CCCCCCCCCCC.
      .CCCyyyyyCCC.
      CCCyHHHHHyCCC
      CCyHSHHHSHyCC
      CCyHSSHSSHyCC
      CCySSSSSSSyCC
      CCySESSSESyCC
      CCySESSSESyCC
      cCypSSSSSpyCc
      .cCySSSSSyCc.
      .ccCyySyyCcc.`) },
    q: { ...Q, x: -1, m: g(`
      ...CC.........
      ..CCCCC.......
      ..cCCCCCCC....
      .ccCCCCCCCCC..
      .cCCCCCCCCCCC.
      .cCCCCyyyyyCC.
      .cCCCyHHHHHyC.
      ccCCyHHSHHHSy.
      ccCCyHSSHSSHy.
      ccCCyHSSSSSSS.
      ccCCyHSESSSES.
      .cCCyHSESSsES.
      .ccCCySpSSSSp.
      .ccCCCySSSSS..
      ..ccCCCyySy...`) },
    side: { ...Q, x: -1, m: g(`
      ..CC..........
      .CCCCC........
      .cCCCCCCC.....
      ..cCCCCCCCCC..
      .ccCCCCCCCCCC.
      .cCCCCCCyyyyC.
      .cCCCCCyHHHHy.
      ccCCCCyHHHSHH.
      ccCCCCyHHSSSH.
      ccCCCCyHSSSSS.
      ccCCCCyHSSESS.
      .cCCCCyHSSESSs
      .ccCCCCySpSSS.
      .ccCCCCCySSS..
      ..ccCCCCyyy...`) },
    bq: { ...Q, x: -1, m: g(`
      ...CC.........
      ..CCCCC.......
      ..cCCCCCCC....
      .ccCCCCCCCCC..
      .cCCcCCCCCCCC.
      .cCCcCCCCCCCC.
      .cCCCcCCCCCCy.
      ccCCCcCCCCCCy.
      ccCCCcCCCCCyS.
      ccCCCCcCCCCyS.
      ccCCCCcCCCCyS.
      .cCCCCcCCCCy..
      .ccCCCcCCCCC..
      .cccCCCCCCC...
      ..cccccccc....`) },
    back: { ...F, x: 0, m: g(`
      ......C......
      .....CCC.....
      ...CCCcCCC...
      ..CCCCcCCCC..
      .CCCCCcCCCCC.
      .CCCCCcCCCCC.
      CCCCCCcCCCCCC
      CCCCCCcCCCCCC
      CCCCCCcCCCCCC
      CCCCCCcCCCCCC
      cCCCCCcCCCCCc
      cCCCCCCCCCCCc
      cCCCCCCCCCCCc
      .cCCCCCCCCCc.
      .ccccccccccc.`) },
  };
})();
/* 仰角越高看到越多頭頂、臉越短；抬頭低頭也是同樣的幾張。數字是原稿的第幾列；less、more 是縮小、放大時抽掉或重複的順序 */
const HAIR_ROWS = { less: [4, 7, 11, 3, 9, 1], more: [4, 7, 9, 11], up: [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 11, 12, 13], 0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 1: [0, 1, 2, 3, 3, 4, 5, 6, 8, 9, 10, 11, 12], 2: [0, 1, 2, 3, 3, 4, 4, 5, 6, 8, 9, 10, 12], 3: [0, 1, 2, 3, 3, 3, 4, 4, 5, 6, 8, 9, 12] };
const HOOD_ROWS = { less: [4, 9, 13, 3, 11, 2], more: [4, 9, 11, 13], up: [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 13, 14], 0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], 1: [0, 1, 2, 3, 4, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14], 2: [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 8, 10, 11, 12, 14], 3: [0, 1, 2, 3, 3, 4, 4, 4, 5, 6, 7, 10, 11, 12, 14] };
/* 取得某個方向、寬度、仰角的頭：{ m 字元圖, x 左邊多出來幾格 } */
const headMap = (() => {
  const C = {}; return (set, id, W, lv, fly, shut) => {
    const key = [set === HOOD, id, W, lv, fly, shut].join(); if (C[key]) return C[key]; const o = set[id], src = fly && o.fly ? o.fly : o, n = src.m[0].length, R = set === HOOD ? HOOD_ROWS : HAIR_ROWS; let cols = Array.from({ length: n }, (_, i) => i + src.x), rows = [...R[lv]];
    if (W < 13) for (const k of o.cut[12 - W]) cols.splice(cols.indexOf(k), 1); else if (W > 13) for (const k of o.dup[W - 14]) cols.splice(cols.indexOf(k), 0, k);
    for (let i = 0; i < 13 - W; i++) { const j = rows.indexOf(R.less[i]); if (j >= 0) rows.splice(j, 1); } for (let i = 0; i < W - 13; i++) { const j = rows.indexOf(R.more[i]); if (j >= 0) rows.splice(j, 0, R.more[i]); }
    let m = rows.map((r) => cols.map((c) => src.m[r][c - src.x]));
    if (shut) { const at = []; m.forEach((r, y) => r.forEach((c, x) => { if (c === 'E') at.push([x, y]); })); const lo = Math.max(...at.map((q) => q[1])), mid = n / 2; for (const [x, y] of at) { if (y < lo) m[y][x] = 'S'; else if (W > 10) { const s = at.length > 2 ? (x < (at[0][0] + at[at.length - 1][0]) / 2 ? -1 : 1) : 1; if (m[y][x + s] === 'S') m[y][x + s] = 'E'; else if (m[y][x - s] === 'S') m[y][x - s] = 'E'; } } }
    return (C[key] = { m: m.map((r) => r.join('')), x: cols.filter((c) => c < 0).length });
  };
})();

const VIEWS = ['back', 'bq', 'side', 'q', 'front'];
DRAW.human = (P, a) => {
  const S = Math.sin, C = Math.cos, mv = a.mv || 0, run = a.run || 0, sit = a.sit || 0, kn = (a.kneel || 0) * (1 - sit), rc = a.reach || 0, wv = a.wave || 0, gz = a.graze || 0, seat = a.seat ?? 3.4, ch = a.cheer || 0, sip = a.sip || 0, brush = a.brush || 0, wt = clamp(a.wt || 0, -1, 1) * (1 - mv) * (1 - kn) * (1 - sit), bare = a.bare, LEG = 11.3;
  const n = a.n || 2, q = a.sc / n, W = clamp(Math.round(30.6 * q), 7, 17), G = P.pix || (P.pix = new Pix(56, 76, 28, 60)); G.clear(); P.begin(a.sc, 0, 0, a.lift || 0);
  // 只畫朝右的五個方向，朝左的整張翻過來；o：-2 背面 -1 斜背 0 側面 1 斜前 2 正面
  const hd = Math.round(Math.atan2(P.ex[2], P.ex[0]) / OCT), flip = Math.abs(hd) > 2, mr = flip ? -1 : 1, o = flip ? Math.sign(hd) * 4 - hd : hd, fx = C(o * OCT), fz = S(o * OCT), st = CAM.s, ct = CAM.c, tb = TH0 + (Math.asin(st) - TH0) * 0.65, sb = S(tb), cb = C(tb), top = sstep(0.3, 0.85, Math.asin(st));
  // 骨架：走路時雙腳著地最低、單腳站立最高；坐下的途中身體會先往前傾，重心才穩
  const lw = sstep(9, 6, seat), mix = (s, k, h, l) => lerp(lerp(s, k, kn), lerp(h, l, lw), sit), wob = lerp(-C(TAU * 2 * (a.ph - 0.06)) * 1.1, -C(TAU * 2 * (a.ph - 0.17)) * 2.2, run) * mv, br = S(a.t * 1.8) < -0.35 && mv < 0.3 ? 1 : 0;
  const hip = [mix(0, -2.6, -1.2, -2.2), mix(lerp(25.1 - Math.abs(wt) * 0.3, lerp(24.4, 23.6, run), mv) + wob, 10.4, seat + 3.1, seat + 1.6)], ln = mix(mv * lerp(0.05, 0.24, run), 0.1, -0.04, 0.06) + S(PI * sit) * 0.45 * (1 - lw * 0.5) + rc * lerp(0.07, 0.3, kn) + gz * 0.3 * (1 - sit * 0.4) + (a.at ? rc * clamp((Math.hypot(a.at[0] - lerp(0.9, 2.5, kn), a.at[1] - lerp(37.5, 23, kn)) - 18) * 0.05, 0, 0.42) : 0), up = (x, y) => { const v = rotV(-ln, x, y); return [hip[0] + v[0], hip[1] + v[1]]; };
  // 投影到粗像素：身體 B 不壓得那麼扁，俯視時才看得到衣服；腳和手要碰的地方 T 用真正的仰角
  const hz = hip[0] * fz, base = (hz * st - hip[1] * lerp(cb, ct, sit)) * q, B3 = (x, y, l) => { const z = x * fz + l * fx; return [(x * fx - l * fz) * q, base + ((z - hz) * sb - (y - hip[1]) * cb) * q, z]; }, T3 = (x, y, l) => { const z = x * fz + l * fx; return [(x * fx - l * fz) * q, (z * st - y * ct) * q, z]; }, snap = (v) => [rnd(v[0]), Math.ceil(v[1]) - 1, v[2]];
  const hp = snap(B3(hip[0], hip[1], 0)), nk = (() => { const h = B3(hip[0], hip[1], 0), k = B3(...up(0.1, 15.6), 0); return [hp[0] + rnd(k[0] - h[0]), hp[1] + rnd(k[1] - h[1]) + br, k[2]]; })();
  const fit = (v) => { const r = Math.round(v); return (r ^ W) & 1 ? (v > r ? r + 1 : r - 1) : r; }, tw = Math.max(3, fit(0.42 * W)) + (Math.abs(o) === 1 ? 1 : 0), half = (tw - 1) >> 1, even = tw % 2 ? 0 : 0.5, big = W > 10, I = INK, todo = [], add = (key, fn) => todo.push([key + todo.length * 1e-3, fn]);

  // ── 腿 ──
  const lat = Math.abs(o) === 1 ? 1.41 : 1, HP = [], KN = [], legW = W > 15 ? 3 : W > 10 ? 2 : 1;
  for (const s0 of PAIR) {
    const sd = s0 * mr, w0 = 3.5 * sd, idle = 1 - mv, t0 = a.ft ? null : tread(mod(a.ph + (s0 > 0 ? 0 : 0.5), 1), run), f = a.ft ? a.ft[s0 > 0 ? 1 : 0] : [t0[0] * mv - s0 * 0.8 * idle, t0[1] * mv, 3.6 * s0, t0[2] * mv, 0], a0 = ankle(f[0], f[3]), H = [hip[0], hip[1] - 0.3 - Math.max(0, -wt * sd) * 0.5, w0 * 0.8];
    let A = [a0[0], a0[1] + f[1], f[2] * mr], th = f[3]; { const d = Math.hypot(A[0] - H[0], A[1] - H[1]), m = LEG * 2 - 0.15; if (d > m) { A[0] = H[0] + (A[0] - H[0]) * m / d; A[1] = H[1] + (A[1] - H[1]) * m / d; } } const k = ik(H[0], H[1], A[0], A[1], LEG, LEG, 1); let K = [k[0], k[1], lerp(H[2], A[2], 0.55)];
    const to = (w, A1, K1, th1) => { if (w < 0.01) return; A = A.map((v, i) => lerp(v, A1[i], w)); K = K.map((v, i) => lerp(v, K1[i], w)); th = lerp(th, th1, w); }, kl = S(PI * kn) * 2.4;
    if (s0 < 0) to(kn, [6.2, STEP.up + kl, 3.6 * sd], [8, 13.2, 4.4 * sd], 0); else to(kn, [-6.4, 4.4 + kl * 0.4, 3.4 * sd], [4.3, 2.4, 4 * sd], -1.25);
    if (sit > 0.01) { if (lw < 1) { const x = hip[0] + LEG, y = Math.max(STEP.up, seat - 8.6), dg = y > 3 ? S(a.t * 1.3 + s0) * 1.4 : 0, j = ik(H[0], H[1], x + dg, y, LEG, LEG, 1); to(sit * (1 - lw), [x + dg - (y > 3 ? 1 : 0), y, w0 * 1.1], [j[0], j[1], w0 * 1.1], y > 3 ? -0.2 : 0); } if (lw > 0) to(sit * lw, [s0 > 0 ? 8.4 : 6, STEP.up - 0.4, -3 * sd], [5.2, 4.9, 11 * sd], 0); }
    HP.push(H); KN.push(K);
    // 襪子兩格寬，靴子兩列高：腳跟離地、腳尖翹起、往後踢各有一種畫法
    const far = sd * fx < -0.3, sx = Math.abs(o) === 1 ? -sd * 0.75 : 0, ac = T3(...A), kc = B3(...K), hc = B3(...H), flat = T3(A[0], A[1] - STEP.up, A[2]), x = rnd(ac[0] + sx + even - (legW - 1) / 2), y = Math.ceil(flat[1] - 0.12) - 1, kx = rnd(kc[0] + sx + even - (legW - 1) / 2), ky = Math.ceil(lerp(kc[1], y, 0.1)) - 1, X0 = rnd(hc[0] + sx * 0.6 + even - (legW - 1) / 2), z = A[2] * fx + A[0] * fz, dir = 1;
    add(-3 + (far ? -0.5 : 0) + (K[0] * fz + K[2] * fx) * 0.01, () => {
      const c1 = far && big ? I.l : I.L, b1 = far && big ? I.o : I.O, tw1 = o === 0 ? (big ? 2 : 1) : Math.abs(o) === 1 ? 1 : 0, r = legW - 1; G.limb([X0, hp[1] + 1, z], [kx, ky, z], legW, c1, dir); G.limb([kx, ky, z], [x, y - 1, z], legW, c1, dir);
      if (th < -0.62 && Math.abs(o) < 2) { G.row(x, x + r, y - 1, b1, z); G.row(x, x + r, y, b1, z); if (big) G.row(x, x + (r >> 1), y + 1, b1, z); }
      else if (th < -0.2 && Math.abs(o) < 2) { G.row(x, x + r, y - 1, b1, z); G.row(x + 1, x + r + tw1, y, b1, z); }
      else if (th > 0.14 && Math.abs(o) < 2) { G.row(x, x + r + tw1, y - 1, b1, z); G.row(x, x + r, y, b1, z); }
      else { if (big) G.row(x, x + r, y - 1, o < -1 ? I.o : b1, z); G.row(x, x + r + tw1, y, b1, z); }
    });
  }

  // ── 長罩衫 ── 上身窄、下襬寬，蓋住大腿，跟著兩條腿張開；邊上一道亞麻滾邊
  const ends = KN.map((K, i) => { const t = lerp(1.05, 0.98, sit), v = K.map((u, j) => lerp(HP[i][j], u, t)); return B3(...v); }), pad = (tw + 1) / 2 - Math.min(1.4, 1.3 * q / 0.425) + (Math.abs(o) === 1 ? 0.2 : 0), cx = hp[0] + even, sag = sit * (3.6 * cb * q), mid = [(ends[0][0] + ends[1][0]) / 2 - hp[0], (ends[0][1] + ends[1][1]) / 2 - hp[1]], flow = clamp(-(a.tail || 0) * 0.6 + mv * 0.35 + run * 0.7, -1, 1.2);
  const lap = Math.abs(mid[0]) > 1.3 * Math.abs(mid[1]), zS = hz + 5;
  add(-1, () => {
    const pts = [[hp[0] - half, hp[1]], [hp[0] - half + tw - 1, hp[1]]]; if (sit + kn > 0.05) pts.push([hp[0] - half, hp[1] + sag + kn * 2 * q / 0.425], [hp[0] - half + tw - 1, hp[1] + sag + kn * 2 * q / 0.425]);
    for (const e of ends) pts.push([e[0] + even - pad - (o === 0 ? 0.4 : 0), e[1]], [e[0] + even + pad, e[1]]); const R = wrap(pts), y1 = R[R.length - 1][0], inn = (x, y) => { const r = R[y - R[0][0]]; return !!r && x >= r[1] && x <= r[2]; };
    if (flow > 0.5 && !sit && !kn && Math.abs(o) < 2) for (const r of R) if (r[0] >= y1 - 1) r[1] -= 1; // 跑起來裙襬往後飄
    for (const [y, x0, x1] of R) for (let x = x0; x <= x1; x++) { const edge = lap ? !inn(x + 1, y) : !inn(x, y + 1), hem = edge && (lap ? x > hp[0] + mid[0] * 0.55 : y > hp[1] + 1); if (top > 0.5 && !lap && !sit && y === y1 && (x === x0 || x === x1)) continue; G.set(x, y, hem ? (x === x0 && Math.abs(o) < 2 ? I.n : I.N) : x - x0 < (o === 0 ? (W > 11 ? 2 : 1) : Math.abs(o) === 1 ? (y > y1 - 3 && big ? 2 : 1) : 0) ? I.t : I.T, zS + (y - hp[1]) * 0.1); }
  });
  // 上身：從領口到皮帶
  add(0, () => {
    const h = hp[1] - nk[1], sh = Math.max(1, Math.round(h * 0.62)); for (let y = nk[1]; y <= hp[1]; y++) { const t = h ? (y - nk[1]) / h : 1, c = rnd(lerp(nk[0], hp[0], t)), w = y - nk[1] < sh && o !== 0 ? 1 : 0; G.row(c - half - w, c - half + tw - 1 + w, y, I.T, hz + 4); if (Math.abs(o) < 2) G.set(c - half - w, y, I.t, hz + 4); }
    if (bare) { const y = nk[1], c = nk[0]; if (o > 0) { G.row(c - 1, c + 1 + (o === 1 ? 1 : 0), y, I.N, hz + 5); G.set(c + (o === 1 ? 1 : 0), y, I.s, hz + 5); if (h > 5) G.set(c + (o === 1 ? 1 : 0), y + 1, I.N, hz + 5); } else if (o === 0) { G.row(c, c + half, y, I.N, hz + 5); } else G.row(c - 1, c + 1, y, I.N, hz + 4); }
    const c = hp[0]; G.row(c - half, c - half + tw - 1, hp[1], I.B, hz + 5); if (o > 0) G.set(c - half + (o === 1 ? (tw >> 1) : half), hp[1], I.y, hz + 5);
  });

  // ── 頭要放在哪裡 ──（手要碰臉時得先知道）
  const yaw = clamp(Math.round((a.yaw || 0) / OCT), -1, 1) * mr, ho0 = o + yaw, hflip = Math.abs(ho0) > 2, ho = hflip ? Math.sign(ho0) * 4 - ho0 : ho0, hood = (a.hood || 0) > 0.5 && !bare, look = (a.look || 0) + (gz > 0.4 ? -0.8 : 0) - (a.nap || 0) * 0.8, tl = Math.asin(st) > 0.62 ? 2 : Math.asin(st) > 0.32 ? 1 : 0, lv = clamp(tl - Math.round(clamp(look * 1.1, -1, 1)), -1, 3), shut = a.blink || (a.nap || 0) > 0.5 ? 1 : 0, bounce = run > 0.5 ? mod(a.ph * 2 - 0.1, 1) < 0.62 : flow > 0.62;
  const hm = headMap(hood ? HOOD : HEAD, VIEWS[ho + 2], W, lv < 0 ? 'up' : lv, bounce && !hood ? 1 : 0, shut), hw = hm.m[0].length, hx = nk[0] + rnd(gz * 1.4 * q * fx), left = (W - 1) >> 1, hy = nk[1] - hm.m.length + (lv > 0 ? 1 : 0) + (hood ? 1 : 0) + Math.round(top * 0.6), hX = hflip ? hx - (hw - 1 - hm.x - left) : hx - left - hm.x, face = hflip ? -1 : 1;

  // ── 手臂 ── 袖子細細的，和身體之間留一點空隙；手是一格皮膚色
  const col = (tw + 1) / 2 + 1 - even, ls = o === 0 ? 5 : col / q / Math.abs(fz), arm = 10, armW = W > 15 ? 2 : 1, bs = o === 0 ? 1 : fx * mr > 0 ? -1 : 1, held = [];
  for (const s0 of PAIR) {
    const sd = s0 * mr, sg = -sd * Math.sign(fz || 1), s3 = [...up(-0.1, 12.6), ls * sd], sw = -s0 * C(TAU * (a.ph - 0.03)), al = lerp(0.04 + sw * 0.42 * mv, 0.02 + sw * 0.8, run * mv) + ln * 0.5 * (1 - run), fl = lerp(0.12 + mv * (0.1 + 0.3 * Math.max(0, sw)), 1.5 + 0.2 * sw, run * mv), out = o === 0 ? 0 : 1 / q / Math.abs(fz);
    let h = [s3[0] + arm * (S(al) + S(al + fl)), s3[1] - arm * (C(al) + C(al + fl)), s3[2] + out * sd]; const to = (w, x, y, l) => { if (w > 0.02) h = [lerp(h[0], x, w), lerp(h[1], y, w), lerp(h[2], l, w)]; };
    to(kn, ...(s0 < 0 ? [8.6, 15, 5 * sd] : [4, 10, 7 * sd])); to(sit * (1 - lw), hip[0] + 9, hip[1] + 3.6, 4 * sd); to(sit * lw, hip[0] + 7.4, hip[1] + 3, 8 * sd);
    if (s0 > 0) to((a.carry || 0) * (1 - rc), s3[0] + 10, s3[1] - 9.5, 3 * sd); else to(a.lamp || 0, s3[0] + 9, s3[1] - 10 + wob * 0.3, s3[2] * 1.15);
    if (s0 > 0 || a.both) { const pt = (a.pet || 0) * S(a.t * 4.6), g = a.at ? [Math.max(2, a.at[0]), a.at[1], a.at[2] * mr] : kn > 0.5 ? [s3[0] + 13, s3[1] - 12, 1] : [s3[0] + 17, s3[1] - 5, 1]; to(rc, g[0] + pt * 1.3, g[1] + Math.abs(pt) * 0.8, clamp(g[2], -8, 8) + (a.both ? 2.6 * sd : 0)); }
    { const w = S(a.t * 8.4); if (s0 > 0) to(wv, s3[0] + 3, s3[1] + 13 - Math.abs(w), s3[2] * 1 + (8.5 + w * 3) * sd / (o === 0 ? 1 : Math.abs(fz)) + 0); to(ch, s3[0] + 1, s3[1] + 17, s3[2] + 7 * sd / (o === 0 ? 1 : Math.abs(fz))); if (o === 0) { if (s0 > 0) h[0] += wv * (6 + w * 4); h[0] += ch * 7 * (s0 > 0 ? 1 : -1); } }
    { const d = [0, 1, 2].map((i) => h[i] - s3[i]), L = Math.hypot(d[0], d[1], d[2] * 0.6), m = arm * 2 + 1.5; if (L > m) h = h.map((v, i) => s3[i] + d[i] * m / L); }
    const Sp = snap(B3(...s3)), Hb = B3(...h), Ht = T3(...h), Hf = Hb.map((v, i) => lerp(v, Ht[i], a.at ? rc : 0)); Sp[1] += br; if (rc < 0.5 && sit < 0.5 && kn < 0.5) Hf[1] += br;
    const fc = (dx, dy, w) => { Hf[0] = lerp(Hf[0], hx + dx * face, w); Hf[1] = lerp(Hf[1], nk[1] + dy + 1, w); Hf[2] = lerp(Hf[2], hz + 12, w); }; if (s0 > 0) fc(ho === 0 ? Math.round(W * 0.42) : ho === 1 ? Math.round(W * 0.2) : 1, -Math.round(W * 0.2), sip); if (s0 === bs) fc((ho === 0 ? 0.38 : ho === 1 ? 0.24 : 0.1) * W + S(a.t * 5) * 0.8, -W * 0.6, brush);
    const Hp = snap([Hf[0] + (o === 0 ? 0 : even), Hf[1], Hf[2]]), slack = Math.sqrt(Math.max(0, arm * arm - (Math.hypot(h[0] - s3[0], h[1] - s3[1], (h[2] - s3[2]) * 0.6) / 2) ** 2)) * (sip + brush > 0.5 ? 0.5 : 1); if (o !== 0 && even) Sp[0] = rnd(Sp[0] + (sg > 0 ? even : 0));
    const Ep = [rnd((Sp[0] + Hp[0]) / 2 + (o === 0 ? -0.25 * slack * q : 0.3 * slack * q * sg)), rnd((Sp[1] + Hp[1]) / 2 + slack * 0.72 * q * cb), (Sp[2] + Hp[2]) / 2], zf = Hp[2] + Ep[2] - 2 * hz, near = o === 0 ? sd > 0 : zf > (rc + (a.carry || 0) + sit + kn > 0.3 ? 1 : 12), fold = sip + (s0 === bs ? brush : 0) > 0.5, back = o === 0 && sd < 0, c1 = back && big ? I.n : I.N, w1 = o === 0 && W > 11 && !back ? 2 : armW, dir = o === 0 ? 1 : -sg;
    add(fold ? 6 : near ? 1 : -2 + (o === 0 ? -2 : 0), () => { const E2 = [Ep[0], Ep[1], Ep[2] + (near ? 4 : 0)], S2 = [Sp[0], Sp[1], Sp[2] + (near ? 4 : 0)], H2 = [Hp[0], Hp[1], Hp[2] + (near ? 3 : 0)]; if (o === 1 && sg < 0 && W > 11 && rc + wv + ch < 0.3) G.limb([E2[0] + 1, E2[1], E2[2]], [H2[0] + 1, H2[1] - 1, H2[2]], 1, I.n); G.limb(S2, E2, w1, c1, dir); G.limb(E2, H2, w1, c1, dir); if (w1 > 1 && o === 0) G.set(Hp[0], Hp[1], c1, H2[2]); G.set(Hp[0], Hp[1], I.S, H2[2]); if (armW > 1) G.set(Hp[0] + dir, Hp[1], I.S, H2[2]); });
    if (s0 > 0) P.hand = P.at(h[0], h[1], h[2] * mr); held.push([s0, Hp, near, fold]);
    if ((a.lamp || 0) > 0.4 && s0 < 0) { const sn = S(a.t * 2.4 + 1) * (0.3 + mv) > 0.6 ? 1 : 0, x = Hp[0] + sn, y = Hp[1], z = Hp[2] + 4, b = W > 12 ? ['.d.', 'ddd', 'FfF', 'FfF', 'ddd'] : ['d', 'f', 'F', 'd'], hw2 = b[0].length >> 1; add(near || o >= 0 ? 1.5 : -1.8, () => G.map(b, x - hw2, y + 1, z)); P.lampAt = P.at(h[0], h[1] - 6, h[2] * mr); }
    if (a.hold && s0 > 0) { const [x, y] = Hp, z = Hp[2] + 5, f1 = fold ? 6.5 : near ? 1.6 : -1.7; add(f1, () => { if (a.hold === 'mug') G.map(W > 11 ? ['WWW', 'RRr', 'RRr'] : ['WW', 'Rr'], x - (o === 0 || ho === 0 ? 0 : 1), y - 2, z); else if (a.hold === 'red') { const k = inkOf('red', 4); G.set(x, y - 1, k, z); G.set(x + 1, y - 1, k, z); if (big) G.set(x, y - 2, inkOf('red', 5), z); } else { const k = inkOf(a.hold, 5), g = inkOf('ivy', 4); G.set(x, y - 1, g, z); if (big) { G.set(x, y - 2, g, z); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) G.set(x + i, y - 4 + j, k, z); G.set(x, y - 4, I.y, z); } else { G.set(x, y - 2, k, z); G.set(x + 1, y - 2, k, z); } } }); }
  }

  // ── 短披肩 ── 蓋住肩膀，下緣剪成一片片尖角；兜帽沒戴上時垂在背後
  if (!bare) add(2, () => {
    const rows = Math.max(2, Math.round(0.3 * W) + Math.round(top * 1.4)), w0 = Math.max(3, fit(0.52 * W)), w1 = fit(0.68 * W), h = Math.max(1, hp[1] - nk[1]), z = hz + 7, sidew = o === 0 ? -1 : 0;
    for (let i = 0; i < rows; i++) { const y = nk[1] + i, c = rnd(lerp(nk[0], hp[0], i / h)), w = (i === 0 ? w0 : w1) + sidew * (i === 0 ? 1 : 2) + (o === 0 ? 1 : 0), x0 = c - ((w - 1) >> 1) - (o === 0 && i > 0 && i < rows - 1 ? 1 : 0), x1 = c - ((w - 1) >> 1) + w - 1, lst = i === rows - 1;
      for (let x = x0; x <= x1; x++) { const dag = lst && mod(x - c + (o === 0 ? 1 : 0), 3) === (o === 1 ? 2 : 1) % 3, edge = Math.abs(o) < 2 && x === x0; if (lst && top > 0.6 && (x === x0 || x === x1)) continue; G.set(x, y, dag || edge ? I.c : I.C, z); }
      if (o < 0 && big) { const s = o === -1 ? -1 : 0; if (i < 2) { G.set(c - 1 + s, y, I.c, z); G.set(c + 1 + s, y, I.c, z); } else if (i === 2) G.set(c + s, y, I.c, z); }
      if (bounce && Math.abs(o) < 2 && i > 0 && i < rows) { G.row(x0 - (i === 1 ? 1 : 2), x0 - 1, y, i === rows - 1 ? 0 : I.c, z - 2); } }
  });

  // ── 頭 ──
  add(4, () => {
    const z = hz + 9; hm.m.forEach((r, j) => { for (let i = 0; i < hw; i++) { const c = r[hflip ? hw - 1 - i : i]; if (c !== '.') G.set(hX + i, hy + j, I[c], z); } });
    if (!hood) { const k = flip ? -1 : 1, at = (dx, dy) => { const x = hx + rnd((dx - 6) / 13 * W) * k + (flip && !(W & 1) ? 1 : 0), y = hy + dy; if (G.get(x, y) === I.H) G.set(x, y, I.h, z); }, sh = (ho === 0 ? 0 : ho === 2 || ho === -2 ? 0 : hflip === flip ? 1 : -1), r = W > 14 ? 4 : W > 9 ? 3 : 2; for (const [dx, dy] of W > 11 ? [[3, r], [4, r], [5, r], [2, r + 1], [3, r + 1]] : W > 8 ? [[3, r], [4.2, r], [2, r + 1]] : [[3, r], [4.6, r]]) at(dx + sh, dy); }
  });
  P.head = P.at(4, up(0, 15.6)[1] + 14, 0); P.back = P.at(-1, up(0, 15.6)[1] + 28, 0);
  todo.sort((x, y) => x[0] - y[0]); for (const [, f] of todo) f(); G.ship(P, n, flip);
};
/* 躺在枕頭上：身體蓋在被子底下，只看得到頭；頭頂朝右 */
DRAW.sleeper = (P, a) => {
  const n = a.n || 3, W = clamp(Math.round(30.6 * a.sc / n), 7, 17), G = P.pix || (P.pix = new Pix(56, 76, 28, 60)), hm = headMap(HEAD, 'front', W, 0, 0, 1).m, H = hm.length - 1, w = hm[0].length; G.clear(); P.begin(a.sc, 0, 0, 0);
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const c = hm[j][i]; if (c !== '.') G.set((H >> 1) - j, i - w + 1, INK[c], 0); }
  G.ship(P, n, false); P.head = P.at(0, 6, 0);
};
