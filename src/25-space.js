/* ───────── 空間：鏡頭、投影、深度帶 ─────────
   世界座標：x 向右、z 朝向觀者、h 向上，單位等於「池畔距離下的一個像素」。
   鏡頭繞著池畔俯仰：e = 0 是平視（約 8 度），e = 1 是俯視（約 63 度） */
const CAMR = 480, HREF = 288, DIST = 500, TH0 = Math.atan(69 / DIST), TH1 = 1.1, SIN0 = Math.sin(TH0), COS0 = Math.cos(TH0);
const CAM = { x: 0, y: 0, e: 0, ti: 0, th: TH0, s: SIN0, c: COS0, dt: 69, xc: 240, yc: 232, hz: 163, dy: 0, top: 0, zN: 220, zF: -900, sq: 0.26, sr: 0.38, up: 1 };
/* 平視時某個深度與高度的縮放倍率；素材都以這個倍率製作，所以平視畫面永遠是一比一的像素 */
const pEye = (z, h = 0) => DIST / (DIST - z * COS0 - h * SIN0);
/* 深度帶：由遠到近分批繪製，各自有景深與次像素位移 */
const BANDS = [['sky', -14000, -3300, -5200], ['far', -3300, -1060, -1800], ['mid', -1060, -600, -800], ['back', -600, -240, -410], ['a1', -240, -140], ['a2', -140, -62], ['b', -62, 0], ['c', 0, 60], ['d', 60, 115], ['e1', 115, 170], ['e2', 170, 215], ['near', 215, 430, 270]]
  .map(([id, z0, z1, zc], i) => ({ id, i, z0, z1, zc: zc ?? (z0 + z1) / 2, plants: [], p: 1, fx: 0, fy: 0, vis: true, hw: 300, gy: 0 }));
const BD = {}; for (const b of BANDS) BD[b.id] = b;
const bandOf = (z) => { for (let i = BANDS.length - 1; i > 0; i--) if (z >= BANDS[i].z0) return BANDS[i]; return BANDS[0]; };

/* 依仰角算出這一幀的鏡頭參數，並決定每個深度帶看不看得到 */
function aimCam() {
  const C = CAM; C.th = lerp(TH0, TH1, C.e); C.s = Math.sin(C.th); C.c = Math.cos(C.th); C.dt = DIST * C.s / C.c; C.xc = VIEW.half; C.yc = lerp(232 + VIEW.yo, VIEW.H * 0.55, sstep(0, 0.85, C.e));
  C.hz = C.yc - C.dt; C.dy = C.hz - (163 + VIEW.yo); C.top = sstep(0.05, 0.85, C.e); C.sq = Math.max(0.26, C.s * 1.02); C.sr = Math.max(0.36, C.s); C.up = lerp(C.c / COS0, 1, 0.62); C.ti = tiltIdx();
  for (const b of BANDS) {
    const w = DIST - b.zc * C.c; b.p = w > 60 ? DIST / w : 8; const sx = C.x * b.p, sy = C.yc + (b.zc * C.s - C.y) * b.p; b.fx = sx - Math.floor(sx); b.fy = Math.ceil(sy) - sy;
    const w0 = DIST - b.z0 * C.c, w1 = DIST - b.z1 * C.c, y0 = w0 > 36 ? C.yc + b.z0 * C.s * DIST / w0 : 1e4, y1 = w1 > 36 ? C.yc + b.z1 * C.s * DIST / w1 : 1e4;
    b.vis = y1 > -26 && y0 < VIEW.H + (b.i < 8 ? 420 : 120); b.hw = (VIEW.half + 30) * Math.max(w0, 60) / DIST; b.gy = C.yc + b.zc * C.s * b.p;
  }
  // 畫面下緣與上緣對應的地面深度
  const gz = (sy) => { const p = (sy - C.yc + C.dt) / (C.dt - C.y); return p < 0.3 ? -900 : (DIST - DIST / p) / C.c; }; C.zN = Math.min(300, gz(VIEW.H)); C.zF = Math.max(-900, gz(0));
}
/* 世界 → 畫面（像素畫座標）。lean 讓平視時的直線在畫面上保持垂直。結果寫進共用物件，避免每幀產生垃圾 */
const PR = { x: 0, y: 0, p: 0 };
function proj(x, h, z) { const C = CAM, w = DIST - z * C.c - h * C.s; if (w < 36) { PR.p = 0; PR.x = PR.y = -9999; return PR; } const p = DIST / w; PR.p = p; PR.x = C.xc + (x - C.x) * p * (1 - h * SIN0 / (DIST - z * COS0)); PR.y = C.yc + (z * C.s - h * C.c - C.y) * p; return PR; }
/* 畫面 → 高度 h 的水平面；指到天空時回傳 null */
function groundAt(sx, sy, h = 0) { const C = CAM, p = (sy - C.yc + C.dt) / (C.dt - C.y - h / C.c); if (p < 0.2) return null; return [C.x + (sx - C.xc) / p, (DIST - DIST / p - h * C.s) / C.c, p]; }
/* 畫面 + 遠近 → 空中的一點 */
function airAt(sx, sy, p) { const C = CAM, u = (sy - C.yc) / p + C.y, v = DIST - DIST / p, z = u * C.s + v * C.c, h = v * C.s - u * C.c; return [C.x + (sx - C.xc) / (p * Math.max(0.3, 1 - h * SIN0 / (DIST - z * COS0))), h, z]; }
/* 平視時離地 up 個像素 ↔ 世界高度 */
const hOf = (z, up) => { const A = DIST - z * COS0; return up * A / (DIST / A * (COS0 * DIST - z) + SIN0 * up); };
const upOf = (z, h) => { const A = DIST - z * COS0; return h * DIST / A * (COS0 * DIST - z) / (A - SIN0 * h); };
const rowOf = (z) => 232 + z * SIN0 * pEye(z); // 深度 z 的地面在平視畫面的第幾列（zy 的反函數）
const zy = (y) => (y - 232) * DIST / (DIST * SIN0 + (y - 232) * COS0); // 平視畫面第 y 列對應的深度
