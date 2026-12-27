/* ───────── 空間與鏡頭 ─────────
   世界座標：x 向右、y 向上（0 是平均海平面）、z 朝向觀者；單位等於「焦平面（z = 0）上的一個像素」。
   整片海是一道海灘的剖面：左邊整片是沙灘，海床往右一路斜下去，直到沉船躺著的沙地。
   鏡頭的高度由 q 決定：q > 0 是升到海面上空往下看（俯視），q = 0 是貼著海面平視，q < 0 是往下潛，碰到沙坡就沿著坡往右下滑。
   平視時隔著一片看不見的大玻璃看海，玻璃離鏡頭 g；水線就是海面與玻璃的交線，所以能同時看到水上與水下 */
const PAD = 4, FOC = SEAV.FOC, LIFT = SHORE.LIFT; // 焦距、沙灘最上面的平台有多高：和森林共用同一組數字
const XL = SHORE.HAND - 40 - SHORE.OFF, XG = -60, XR = 1250, TILT = 420; // 鏡頭最左（再過去就換森林的鏡頭）、標尺最左、最右（沉船那頭）、俯視行程
const MAP = { x: -700, z: -420, w: 1800, h: 768 };   // 淺水高度圖涵蓋的範圍；漣漪圖用同樣的大小，左右循環
const VIEW = Land.view; // 畫面大小和森林是同一份
const homeX = () => clamp(VIEW.W * SEAV.wide / 2 - 150, 24, 96); // 沙灘的取景位置：畫面窄的時候靠左一點，椰子樹才不會被切掉
const EYE = SEAV.EYE, TH1 = SEAV.TH1;                          // 平視時眼睛離海面的高度、俯視的角度
const CAM = { x: 0, q: 0, e: 0, y: EYE, z: FOC, th: 0, s: 0, c: 1, xc: 256, yc: 184, g: 97, zg: 343, hx: 0, fx: 0, lead: 0, away: false, rx: 0, ry: 0, f: FOC, unit: 1, sub: 0, sx: 0, sy: 0 };

/* 深度刻度：十個單位是一公尺，沉船大約在六十公尺深 */
const metres = (y) => Math.max(0, -y) * 0.1;

/* 還在森林和海之間：鏡頭由森林那一套參數換算過來，地面上的每一點都落在同一格 */
function aimShore() {
  const C = CAM, K = Land.cam, tan = (K.s - K.L * SIN0) / K.c, cos = 1 / Math.sqrt(1 + tan * tan), H = K.gd * cos, px = K.x - SHORE.OFF; C.e = K.e; C.s = tan * cos; C.c = cos; C.th = Math.atan(tan); C.f = K.f * cos / K.c; C.unit = K.unit;
  C.xc = K.xc; C.yc = K.hz + C.f * tan; C.y = LIFT + H; C.z = K.d / K.c - H * tan; C.dist = K.d; C.px = Math.floor(px / C.unit) * C.unit; C.rx = (px - C.px) / C.unit; C.ry = 0; C.hx = Math.max(px, XG); // 人還在森林裡的時候，海裡的動物照樣以沙灘為中心活動
  C.g = lerp(glass(), 60, sstep(0, 0.2, C.e)); C.zg = C.z - C.g * C.c; C.dep = C.sub = 0;
}
/* 魚群以哪裡為中心活動。平常就是鏡頭所在的地方；人還在森林裡、看不到海的時候，先聚在走過來會停下的那片海面，一到海邊就看得到魚。
   看得到海之後，中心再慢慢回到鏡頭這裡 */
const MEET = 360 - XG;
function aimFish(dt) { const C = CAM; C.away = Land.cam.t < 1 && Land.cam.x - SHORE.OFF < -300; C.lead = C.away ? MEET : Math.max(0, C.lead - 45 * dt); C.fx = Math.max(C.hx, XG + C.lead); }
/* 平視時那片大玻璃離鏡頭多遠。直的手機畫面比較高，玻璃拉近一點，底下才不會露出水線 */
const glass = () => Math.min(97, EYE * CAM.f / (VIEW.H * 0.365) * 0.97);
/* 依 q 算出這一幀的鏡頭 */
function aimCam() {
  if (Land.cam.t < 1 && CAM.q >= 0) return aimShore();
  const C = CAM, e = clamp(C.q / TILT), d = Math.max(0, -C.q); C.e = e;
  const u = sstep(0, 1, e), dist = lerp(FOC, 640, u);
  C.th = u * TH1; C.s = Math.sin(C.th); C.c = Math.cos(C.th);
  // 平視看海時地平線放低，天空占大半；下潛後回到畫面中央
  const yc = lerp(Math.round(VIEW.H * 0.635) - VIEW.H * 0.135 * sstep(0, 0.75, e), Math.round(VIEW.H * 0.5), sstep(10, 170, d)); C.yc = yc; C.xc = VIEW.half;
  C.unit = dist / FOC * SEAV.wide; C.f = FOC / SEAV.wide;
  let px = C.x + C.sx, py = EYE - d + C.sy;
  // 鏡頭對齊焦平面的像素格，零頭留到最後放大時再平移，所以靜物不會閃爍
  const sx = Math.floor(px / C.unit) * C.unit; C.rx = (px - sx) / C.unit; px = sx;
  if (e === 0) { const sy = Math.floor(py), y = yc + py - sy; C.yc = Math.floor(y); C.ry = y - C.yc; py = sy; } else C.ry = 0; // 地平線的位置和鏡頭高度的零頭併在一起平移，下潛時才不會一格一格地抖
  const pz = lerp(0, -34, u), piy = lerp(py, 0, u); // 注視點
  C.px = px; C.hx = Math.max(px, XG); C.y = piy + dist * C.s; C.z = pz + dist * C.c; C.dist = dist;
  const g0 = glass();
  C.g = lerp(g0, 200, sstep(EYE, -6, EYE - d)); if (e > 0) C.g = lerp(g0, 60, sstep(0, 0.2, e)); C.zg = C.z - C.g * C.c;
  C.dep = Math.max(0, -(EYE - d)); C.sub = sstep(4, -70, EYE - d); if (Villa.k > 0 && Villa.c) Villa.aim(px, piy, pz, dist);
}
/* 世界 → 畫面（左上角為原點的像素畫座標）。p 是縮放倍率，w 是到鏡頭的深度 */
const PR = { x: 0, y: 0, p: 0, w: 0 };
function proj(x, y, z) {
  const C = CAM, dy = y - C.y, dz = z - C.z, w = -dy * C.s - dz * C.c; PR.w = w; if (w < 24) { PR.p = 0; PR.x = PR.y = -9999; return PR; }
  const p = C.f / w; PR.p = p; PR.x = C.xc + (x - C.px) * p - C.rx; PR.y = C.yc - (dy * C.c - dz * C.s) * p + C.ry; return PR;
}
/* 畫面上的一點 → 從鏡頭射出的方向（未正規化，往前一單位） */
function rayAt(sx, sy) { const C = CAM, a = (sx + C.rx - C.xc) / C.f, b = -(sy - C.ry - C.yc) / C.f; return [a, b * C.c - C.s, -b * C.s - C.c]; }
/* 畫面 → 某個 z 平面上的點（平視時用），或某個高度的水平面（俯視時用） */
function pointAt(sx, sy, z = 0) { const r = rayAt(sx, sy), t = (z - CAM.z) / r[2]; return [CAM.px + r[0] * t, CAM.y + r[1] * t, z, t]; }
function planeAt(sx, sy, y = 0) { const r = rayAt(sx, sy); if (r[1] > -1e-4) return null; const t = (y - CAM.y) / r[1]; return t > 0 ? [CAM.px + r[0] * t, y, CAM.z + r[2] * t, t] : null; }

/* 投影矩陣（欄優先）；mirror 為真時以海平面為鏡面上下翻轉，用來畫倒影 */
const NEAR = 26, FAR = 9000;
function viewProj(out, mirror) {
  const C = CAM, W = VIEW.W + PAD * 2, H = VIEW.H + PAD * 2, a = 2 * C.f / W, b = 2 * C.f / H, xo = 2 * (C.xc + PAD) / W - 1, yo = 1 - 2 * (C.yc + PAD) / H;
  const zz = (FAR + NEAR) / (FAR - NEAR), zo = -2 * FAR * NEAR / (FAR - NEAR), m = mirror ? -1 : 1;
  // 視座標：vx = x - px；vy = dy*c - dz*s；vw = -dy*s - dz*c
  const tx = -C.px, ty = -C.y * C.c + C.z * C.s, tw = C.y * C.s + C.z * C.c;
  const rowX = [a, -C.s * xo, -C.c * xo, a * tx + xo * tw], rowY = [0, b * C.c - C.s * yo, -b * C.s - C.c * yo, b * ty + yo * tw], rowW = [0, -C.s, -C.c, tw], rowZ = rowW.map((v, i) => v * zz + (i === 3 ? zo : 0));
  for (let i = 0; i < 4; i++) { const k = i === 1 ? m : 1; out[i * 4] = rowX[i] * k; out[i * 4 + 1] = rowY[i] * k; out[i * 4 + 2] = rowZ[i] * k; out[i * 4 + 3] = rowW[i] * k; }
  return out;
}
