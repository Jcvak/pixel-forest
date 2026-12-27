/* ───────── 森林走到海邊 ─────────
   兩個場景是同一個世界，往右一直走就從樹林走到沙灘。這裡負責三件事：
   鏡頭現在由哪一邊帶（side）、這一幀畫哪一邊（mode），以及天氣、聲音、介面跟著位置慢慢交接。
   mode：land 只有森林、sea 只有海、mix 兩邊都看得到——先畫海，再把森林的地面和樹一層層疊上去 */
const Shore = {
  side: 'land', mode: 'land', src: null, k: 1, w: 0, t: 0,
  get sea() { return this.side === 'sea'; },
  /* 畫面左右兩緣在深度 z 的世界座標 */
  span(z) { const C = CAM, p = C.f / Math.max(60, C.d - z * C.c); return [C.x - (VIEW.half + 30) / p, C.x + (VIEW.half + 30) / p]; },
  look() {
    const C = CAM; this.w = clamp((C.x - SHORE.A) / (SHORE.END - SHORE.A)); this.k = 1 - sstep(560, 1150, C.x);
    if (Room.on || C.x <= SHORE.A) return (this.mode = 'land'); if (Ocean.CAM.q < 0 || Ocean.Villa.k > 0) return (this.mode = 'sea');
    let m = C.x >= SHORE.END; if (m) for (let z = Math.max(-600, C.zF); z <= 260; z += 86) if (this.span(z)[0] < shoreEdge(z) + 40) { m = false; break; } return (this.mode = m ? 'sea' : 'mix');
  },
  /* 樹林裡才有的東西（花粉、螢火蟲、從樹間落下的雨）還剩多少 */
  get wood() { return this.mode === 'land' ? 1 : 1 - sstep(0.18, 0.8, this.w); },
  /* 太陽和月亮只有一個：從森林畫面裡的位置，順著路慢慢移到海那邊的位置。回傳平視時的畫面座標 */
  sun() {
    const E = Weather.env, a = E.sunX * VIEW.W, b = E.sunY * VIEW.H, u = this.mode === 'land' ? 0 : sstep(SHORE.A, 1250, CAM.x); if (!u) return [a, b];
    const Q = Ocean.Weather.env, h = CAM.hz - CAM.dy; return [lerp(a, VIEW.half + Q.sunX - Ocean.CAM.px * 0.05, u), lerp(b, h - Q.sunY, u)];
  },
  sunSea() { const Q = Ocean.Weather.env; if (this.mode !== 'mix') return [Q.sunX, Q.sunY]; const [x, y] = this.sun(); return [x - VIEW.half + Ocean.CAM.px * 0.05, CAM.hz - CAM.dy - y]; },
  /* 天氣由森林這邊決定，海跟著換 */
  weather(now) { if (now) Ocean.Weather.init(Weather.key); else Ocean.Weather.go(Weather.key, Weather.dur); },
  /* 遠方的樹林退到畫面的哪裡（從正中央算起的像素）：q = 0 開始變少，q = 1 就沒有了 */
  far(q) { return lerp(575, -360, this.w) - 230 * (1 - q); },
  /* 換另一邊帶鏡頭：位置、速度、拖到一半的手都接著走 */
  swap(to) {
    const L = Cam, O = Ocean.Cam; if (to === this.side) return; Ocean.Villa.quit(); this.side = to; document.body.classList.toggle('sea', to === 'sea'); if (to === 'sea') { Play.close(); if (!Prefs.v.beach) { Prefs.v.beach = true; Prefs.save(); } }
    if (to === 'sea') { O.x = L.x + L.over - SHORE.OFF; L.over = 0; O.q = L.e * Ocean.TILT; O.v = L.v; O.qv = L.ev * Ocean.TILT; O.px = L.px; O.py = 0; O.roll = L.roll; L.roll = 0; O.goal = L.goal === null ? null : L.goal * Ocean.TILT; O.goalX = null; O.slide = 0; O.follow = O.who = null; O.userT = Math.max(O.userT, L.userT, 8); O.from = 1; L.to = null; L.goal = null; L.py = 0; L.v = L.ev = 0; if (L.walk) { L.walk = false; O.userT = 0; O.tx = Ocean.homeX(); O.tq = 0; O.shotT = 0; O.dur = 30; O.leg = 0; } }
    else { L.x = O.x + O.over + SHORE.OFF; O.over = 0; L.e = clamp(O.q / Ocean.TILT); L.v = O.v; L.ev = O.qv / Ocean.TILT; L.px = O.px; L.py = 0; L.roll = O.roll; O.roll = 0; L.goal = O.goal === null ? null : clamp(O.goal / Ocean.TILT); L.to = L.who = null; L.userT = Math.max(L.userT, O.userT, 8); L.shotT = L.dur; if (O.stroll) { O.stroll = false; L.userT = 0; L.walk = true; L.shotT = 0; L.dur = 90; L.te = 0; L.tx = 330; } O.goal = O.goalX = null; O.v = O.qv = 0; O.follow = O.who = null; }
    const S = Ocean.CAM; if (to === 'sea') { S.x = O.x + O.px; S.q = CAM.e * Ocean.TILT; } else { CAM.x = L.x + L.px; CAM.e = clamp(S.q / Ocean.TILT); } // 換手的那一格也要照樣往前走，不能停頓
    Pointer.pass(to);
  },
  /* 人在海邊時要回小屋或去看森林裡的動物：畫面暗下來，直接回到森林 */
  home(x) { this.swap('land'); Sign.away(); Cam.x = CAM.x = clamp(x, -CAMR, CAMR); Cam.e = CAM.e = Math.min(Cam.e, 0.3); Cam.v = Cam.ev = Cam.px = Cam.roll = 0; Cam.goal = null; Cam.walk = false; Cam.userT = 22; },
  /* 聲音依位置交換大小聲；海這一側的介面也在這裡更新 */
  after(dt) {
    const x = CAM.x; Sound.near(Room.on ? 1 : 1 - sstep(1000, 1850, x), dt); Ocean.Sound.near(Room.on ? 0 : sstep(500, 1700, x), dt); Ocean.Sound.update(dt);
    if (this.sea) { Ocean.Mouse.tick(dt); Ocean.UI.tick(dt); Ocean.Gauge.tick(dt); Ocean.Tag.tick(dt); }
  },
  tick(dt) {
    if (Room.on || !this.sea) { Cam.tick(dt); if (!Room.on && Cam.x > SHORE.HAND + 20) this.swap('sea'); }
    else { Ocean.Cam.tick(dt); if (Ocean.Cam.x + SHORE.OFF < SHORE.HAND - 20) this.swap('land'); }
    const S = Ocean.CAM; if (this.sea && !Room.on) { CAM.x = S.x + SHORE.OFF; CAM.e = clamp(S.q / Ocean.TILT); CAM.sway *= Math.exp(-dt * 3); Cam.x = Ocean.Cam.x + SHORE.OFF; Cam.e = CAM.e; } else if (!Room.on) { S.x = CAM.x - SHORE.OFF; S.q = CAM.e * Ocean.TILT; Ocean.Cam.x = Math.max(Ocean.XL, Cam.x - SHORE.OFF); Ocean.Cam.q = S.q; }
    aimCam(); if (!Room.on) Ocean.aimCam();
  },
  render() { resizeView(); const m = this.look(); if (m === 'sea') return Ocean.Render.frame(false); this.src = m === 'mix' ? Ocean.Render.frame(true) : null; renderFrame(); },
};
