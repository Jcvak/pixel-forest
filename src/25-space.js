/* ───────── 空間：鏡頭、投影、深度帶 ─────────
   世界座標：x 向右、z 朝向觀者、h 向上，單位等於「池畔距離下的一個像素」。
   鏡頭繞著池畔俯仰：e = 0 是平視（約 8 度），e = 1 是俯視（約 63 度） */
const CAMR = 480, HREF = 288, DIST = 500, TH0 = Math.atan(69 / DIST), TH1 = 1.1, SIN0 = Math.sin(TH0), COS0 = Math.cos(TH0);
const CAM = { x: 0, y: 0, y0: 0, sway: 0, e: 0, ti: 0, th: TH0, s: SIN0, c: COS0, f: DIST, d: DIST, L: 1, t: 0, unit: 1, gd: 69, dt: 69, xc: 240, yc: 232, hz: 163, dy: 0, top: 0, zN: 220, zF: -900, sq: 0.26, sr: 0.38, up: 1 };

/* ── 往右走到海邊 ──
   森林和海是同一個世界：海那邊的 x = 森林的 x − OFF，沙灘最上面的平台（海平面上 LIFT）就是森林的地面。
   兩邊的鏡頭不一樣（森林站得高、拍得直；海邊蹲在水面上），從 A 走到 B 的路上一點一點換過去，t 是換了多少。
   地面上的每一點在兩套鏡頭裡都落在同一個位置，所以整段路沒有接縫 */
const SHORE = { OFF: 1960, LIFT: 44, A: 480, B: 1930, HAND: 1380, END: 1970 };
/* 樹林到哪裡為止：越遠的地方越早退開，走到沙灘上時整片樹林正好都在畫面外 */
const EDGE = [[-600, 1190], [-410, 1300], [-190, 1445], [0, 1570], [260, 1640]];
const shoreEdge = (z) => { let i = 0; while (i < EDGE.length - 2 && z > EDGE[i + 1][0]) i++; const a = EDGE[i], b = EDGE[i + 1]; return lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]))); };
const shoreT = (x) => { const u = clamp((x - SHORE.A) / (SHORE.B - SHORE.A)), a = 0.16; return (u < a ? u * u / (2 * a) : u > 1 - a ? 1 - a - (1 - u) * (1 - u) / (2 * a) : u - a / 2) / (1 - a); };
/* 平視時眼睛有多高（從海平面算起）：樹林裡看得高，快到海邊慢慢放低，最後順著沙丘一路走下去 */
const EYES = [[480, 113], [760, 103], [1100, 84], [1420, 69], [1660, 61], [1770, 50], [1860, 33], [1930, 25]].map((q, i, a) => { const m = (j) => (a[j + 1][1] - a[j][1]) / (a[j + 1][0] - a[j][0]); return [...q, i && i < a.length - 1 ? 2 * m(i - 1) * m(i) / (m(i - 1) + m(i)) : 0]; });
const eyeAt = (x) => { if (x <= EYES[0][0]) return EYES[0][1]; let i = 0; while (i < EYES.length - 2 && x > EYES[i + 1][0]) i++; const [x0, y0, m0] = EYES[i], [x1, y1, m1] = EYES[i + 1], d = x1 - x0, u = clamp((x - x0) / d), v = u * u, w = v * u; return y0 * (2 * w - 3 * v + 1) + m0 * d * (w - 2 * v + u) + y1 * (3 * v - 2 * w) + m1 * d * (w - v); };
/* 海邊的鏡頭，寫成森林這一套的參數 */
const SEAV = { FOC: 440, EYE: 25, TH1: 1.13, wide: 1 };
function seaView(e) { const u = sstep(0, 1, e), F = SEAV.FOC, D = lerp(F, 640, u), th = u * SEAV.TH1, s = Math.sin(th), c = Math.cos(th), y = lerp(SEAV.EYE, 0, u) + D * s - SHORE.LIFT, z = lerp(0, -34, u) + D * c; return { th, f: F / SEAV.wide, d: y * s + z * c, cy: z * s - y * c, yc: Math.round(VIEW.H * 0.635) - VIEW.H * 0.135 * sstep(0, 0.75, e), unit: D / F * SEAV.wide }; }
/* 平視時某個深度與高度的縮放倍率；素材都以這個倍率製作，所以平視畫面永遠是一比一的像素 */
const pEye = (z, h = 0) => DIST / (DIST - z * COS0 - h * SIN0);
/* 深度帶：由遠到近分批繪製，各自有景深與次像素位移 */
const BANDS = [['sky', -14000, -3300, -5200], ['far', -3300, -1060, -1800], ['mid', -1060, -600, -800], ['back', -600, -240, -410], ['a1', -240, -140], ['a2', -140, -62], ['b', -62, 0], ['c', 0, 60], ['d', 60, 115], ['e1', 115, 170], ['e2', 170, 215], ['near', 215, 430, 270]]
  .map(([id, z0, z1, zc], i) => ({ id, i, z0, z1, zc: zc ?? (z0 + z1) / 2, plants: [], p: 1, fx: 0, fy: 0, vis: true, hw: 300, gy: 0 }));
const BD = {}; for (const b of BANDS) BD[b.id] = b;
const bandOf = (z) => { for (let i = BANDS.length - 1; i > 0; i--) if (z >= BANDS[i].z0) return BANDS[i]; return BANDS[0]; };

/* 依仰角算出這一幀的鏡頭參數，並決定每個深度帶看不看得到 */
function aimCam() {
  const C = CAM, t = C.t = shoreT(C.x); C.th = lerp(TH0, TH1, C.e); C.xc = VIEW.half; C.yc = lerp(232 + VIEW.yo, VIEW.H * 0.55, sstep(0, 0.85, C.e)); C.f = C.d = DIST; C.L = C.unit = 1; C.y0 = 0;
  if (t > 0) { const N = seaView(C.e); C.th = lerp(C.th, N.th, t); C.yc = lerp(C.yc, N.yc, t); C.f = lerp(DIST, N.f, t); C.d = lerp(DIST, N.d, t); C.y0 = N.cy * t; C.L = 1 - t; C.unit = lerp(1, N.unit, t);
    // 眼睛的高度：平視時照 eyeAt 走，抬高之後慢慢放手。差距是和「同一個地點的平視」比出來的，走到海邊剛好歸零，所以任何角度都接得起來
    const k = t < 1 ? 1 - sstep(0, 0.4, C.e) : 0; if (k > 0) { const s = Math.sin(C.th), c = Math.cos(C.th), h0 = lerp(TH0, 0, t), s0 = Math.sin(h0), c0 = Math.cos(h0), lean = (a, b) => Math.hypot(1, (a - C.L * SIN0) / b), low = (lerp(DIST, SEAV.FOC, t) * s0 / c0 - (SHORE.LIFT - SEAV.EYE) * t) / lean(s0, c0); C.y0 -= k * (eyeAt(C.x) - SHORE.LIFT - low) * lean(s, c); } }
  C.y = C.y0 + C.sway * (1 - t); C.s = Math.sin(C.th); C.c = Math.cos(C.th); C.dt = C.f * C.s / C.c; C.gd = C.d * C.s / C.c - C.y; // gd：眼睛比地面高多少（換算到畫面上），小於 0 就看不到地面
  C.hz = C.yc - C.dt; C.dy = C.hz - (163 + VIEW.yo); C.top = sstep(0.05, 0.85, C.e); C.sq = Math.max(0.26, C.s * 1.02); C.sr = Math.max(0.36, C.s); C.up = lerp(C.c / COS0, 1, 0.62); C.ti = tiltIdx();
  for (const b of BANDS) {
    const w = C.d - b.zc * C.c; b.p = w > 60 ? C.f / w : 8; const sx = C.x * b.p, sy = C.yc + (b.zc * C.s - C.y) * b.p; b.fx = sx - Math.floor(sx); b.fy = Math.ceil(sy) - sy;
    const w0 = C.d - b.z0 * C.c, w1 = C.d - b.z1 * C.c, y0 = w0 > 36 ? C.yc + (b.z0 * C.s - C.y0) * C.f / w0 : 1e4, y1 = w1 > 36 ? C.yc + (b.z1 * C.s - C.y0) * C.f / w1 : 1e4;
    b.vis = y1 > -26 && y0 < VIEW.H + (b.i < 8 ? 420 : 120); b.hw = (VIEW.half + 30) * Math.max(w0, 60) / C.f; b.gy = C.yc + (b.zc * C.s - C.y0) * b.p;
  }
  // 畫面下緣與上緣對應的地面深度
  const gz = (sy) => { const p = (sy - C.yc + C.dt) / Math.max(4, C.gd); return p < 0.3 ? -900 : (C.d - C.f / p) / C.c; }; C.zN = Math.min(300, gz(VIEW.H)); C.zF = Math.max(-900, gz(0));
}
/* 世界 → 畫面（像素畫座標）。lean 讓平視時的直線在畫面上保持垂直。結果寫進共用物件，避免每幀產生垃圾 */
const PR = { x: 0, y: 0, p: 0 };
function proj(x, h, z) { const C = CAM, w = C.d - z * C.c - h * C.s; if (w < 36) { PR.p = 0; PR.x = PR.y = -9999; return PR; } const p = C.f / w; PR.p = p; PR.x = C.xc + (x - C.x) * p * (1 - C.L * h * SIN0 / (DIST - z * COS0)); PR.y = C.yc + (z * C.s - h * C.c - C.y) * p; return PR; }
/* 畫面 → 高度 h 的水平面；指到天空時回傳 null */
function groundAt(sx, sy, h = 0) { const C = CAM, g = C.gd - h / C.c, p = (sy - C.yc + C.dt) / g; if (g < 0.5 || p < 0.2) return null; return [C.x + (sx - C.xc) / p, (C.d - C.f / p - h * C.s) / C.c, p]; }
/* 畫面 + 遠近 → 空中的一點 */
function airAt(sx, sy, p) { const C = CAM, u = (sy - C.yc) / p + C.y, v = C.d - C.f / p, z = u * C.s + v * C.c, h = v * C.s - u * C.c; return [C.x + (sx - C.xc) / (p * Math.max(0.3, 1 - C.L * h * SIN0 / (DIST - z * COS0))), h, z]; }
/* 平視時離地 up 個像素 ↔ 世界高度 */
const hOf = (z, up) => { const A = DIST - z * COS0; return up * A / (DIST / A * (COS0 * DIST - z) + SIN0 * up); };
const upOf = (z, h) => { const A = DIST - z * COS0; return h * DIST / A * (COS0 * DIST - z) / (A - SIN0 * h); };
const rowOf = (z) => 232 + z * SIN0 * pEye(z); // 深度 z 的地面在平視畫面的第幾列（zy 的反函數）
const zy = (y) => (y - 232) * DIST / (DIST * SIN0 + (y - 232) * COS0); // 平視畫面第 y 列對應的深度
