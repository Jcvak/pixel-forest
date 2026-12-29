/* ───────── 海這一側的鏡頭、滑鼠與操作 ───────── */

/* ── 鏡頭 ──
   左邊是整片沙灘：畫面裡還有四分之一以上是沙灘時，往下滑到底就是平視；海水占到七成五以上才潛得下去。
   潛下去碰到沙坡，就順著坡往右下走，一路到坡底的沉船。每次經過海平面都會停住，要再滑一次才會繼續。
   沒人操作時自己慢慢巡游，遇到精采的就跟上去看。使用者一動手就讓出控制權 */
/* 畫面裡還有四分之一以上是沙灘時，最低就到平視；海水占到七成五，才能往下潛 */
const diveFrom = () => Sea.coast(0) + VIEW.W * SEAV.wide / 4;
/* 在這個位置最低能潛到哪裡：剛過界線時慢慢放深，再往右就順著沙坡 */
const floorQ = (x) => { const a = diveFrom(); return x <= a ? 0 : clamp((Sea.low(x) - EYE) * sstep(a - 8, a + 90, x), QMIN, 0); };
/* 反過來：想潛到這個深度，至少要往右到哪裡 */
const diveX = (q) => { let a = diveFrom(), b = XR; if (q >= 0) return a; if (floorQ(b) > q) return b; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (floorQ(m) > q) a = m; else b = m; } return b; };
const Cam = {
  x: 90, q: TILT, v: 0, qv: 0, goal: null, goalX: null, slide: 0, mx: 0, mq: 0, over: 0, roll: 0, /* 橫向滾輪還沒走完的距離，分幾格慢慢補上 */ keys: 0, qkeys: 0, drag: false, px: 0, py: 0, userT: 0, intro: 0, from: 0, halt: false, follow: null, who: null, tx: 90, tq: 0, shotT: 0, dur: 11, leg: 0, star: '', stroll: false,
  /* 自動巡游的路線：沙灘 → 空中 → 半水面 → 順著沙坡一路往下 → 沉船 → 浮上外海，再回到沙灘 */
  ROUTE: ['sea', 'top', 'split', 'slope', 'slope', 'blue', 'blue', 'deep', 'wreck', 'deep', 'blue', 'far', 'top', 'slope', 'home', 'split', 'sea', 'home'],
  DEPTH: { slope: [-170, -60], blue: [-390, -190], deep: [-520, -390] },
  STARS: { slope: ['whaleShark', 'thresher', 'shark', 'puffer', 'manta', 'turtle', 'eagle', 'napoleon', 'mola', 'gt', 'octopus', 'stingray', 'clown'], blue: ['thresher', 'whaleShark', 'shark', 'hammer', 'manta', 'napoleon', 'eagle', 'mola', 'tuna'], deep: ['thresher', 'hammer', 'whaleShark', 'shark', 'comb', 'mola'] },
  /* 導演正在演的戲由誰主演 */
  LEAD: { thresher: 'thresher', whaleShark: 'whaleShark', sharkSardine: 'shark', sharkTuna: 'shark', puffer: 'puffer', turtle: 'turtle', mantas: 'manta', mola: 'mola', hammer: 'hammer', eagle: 'eagle', gt: 'gt' },
  near(k, lo, hi) { let b = null, bd = 620; for (const f of Life.by[k] || []) { if (f.dead || f.hid || f.leave || f.y > hi || f.y < lo || f.x > XR + 60 || f.z < -120) continue; const d = hyp(f.x - this.x, (f.y - (this.q + EYE)) * 0.9); if (d < bd) { bd = d; b = f; } } return b; },
  shot() {
    this.shotT = 0; this.who = null; this.stroll = false; this.leg = (this.leg + (R() < 0.15 ? 2 : 1)) % this.ROUTE.length; const k = this.ROUTE[this.leg], sky = Weather.env.rainbow > 0.5 || Weather.env.stars > 0.6; this.dur = R.range(13, 20);
    if (k === 'sea' || sky && k === 'split') { this.tq = 0; this.tx = homeX() + R.range(-40, 50); } else if (k === 'top') { this.tq = R.range(250, TILT); this.tx = clamp(this.x + R.range(-120, 120), 60, 460); } else if (k === 'split') { this.tq = R.range(-52, -36); this.tx = diveX(this.tq) + R.range(10, 130); } else if (k === 'home') { this.tq = 0; this.tx = XL; this.dur = 60; this.stroll = true; } else if (k === 'far') { this.tq = 0; this.tx = R.range(480, 700); } else if (k === 'wreck') { this.tq = -556; this.tx = Marks.wreck[0]; this.dur = 17; }
    else { const [lo, hi] = this.DEPTH[k]; this.tq = R.range(lo, hi); const a = diveX(this.tq); this.tx = clamp(this.x + R.range(-200, 260), a, Math.min(XR, a + 300)); const L = this.STARS[k].slice(); for (let i = 0; i < 6 && L.length; i++) { const f = this.near(L.splice((R() * R() * L.length) | 0, 1)[0], lo - 60, hi + 60); if (f) { this.who = f; this.dur = R.range(15, 24); Tag.lead = 0; this.named = false; break; } } }
  },
  /* 使用者把鏡頭送到某個高度（滾輪、標尺、按鍵），有給 x 就連左右一起去 */
  to(q, x = null) {
    Villa.leave();
    q = clamp(q, QMIN, TILT); if (x === null) {
      if (this.from) q = this.from > 0 ? Math.max(q, 0) : Math.min(q, 0); if (q < 0 && this.x <= diveFrom() + 1) { if (this.q < 1) UI.shore(); q = 0; }
      if (q < 0) q = clamp(q, this.q - 170, this.q + 260); // 手一停，鏡頭很快就跟著停
    } this.touch(); this.goal = q; this.goalX = x === null ? null : clamp(q < 0 ? Math.max(x, diveX(q)) : x, XL, XR);
  },
  /* 一次連續的滾動或拖曳從哪一邊開始：1 在海面上、-1 在海面下、0 就在海平面。從哪一邊來，最多就到海平面為止 */
  begin() { this.from = Math.abs(this.q) < 3 ? 0 : Math.sign(this.q); },
  touch() { this.stroll = false; this.userT = Math.max(this.userT, 38); this.intro = 0; this.who = null; this.goalX = null; if (this.follow && !(this.q > 0)) this.follow = null; },
  release() { if (this.follow) { this.follow = null; this.userT = Math.max(this.userT, 20); } },
  chase(f) { this.follow = f; this.who = null; this.goal = this.goalX = null; this.intro = 0; this.userT = 30; Tag.lead = 5; Tag.noteT = 0; UI.did('feed', 'fed'); },
  /* 真正移動鏡頭。往左走海床變淺，就順著坡抬上來；往下潛碰到沙坡，就順著坡往右滑，lim 是滑動的最快速度，0 表示停在坡上 */
  move(dx, dq, lim, dt) {
    let x = this.x + dx, q = this.q, s = 0; this.over = Math.min(0, x - XL); if (x < XL || x > XR) { if (x > XR) this.v = this.roll = 0; x = clamp(x, XL, XR); } /* 超過左端的部分，換到森林那邊時補上 */ if (q < 0) q = Math.max(q, floorQ(x)); const w = clamp(q + dq, QMIN, TILT);
    if (w < 0 && dq < 0 && lim && this.goalX === null && x > diveFrom()) { const need = diveX(w) - x; if (need > 0) s = Math.min(lim, need / dt); }
    this.slide = approach(this.slide, s, s > this.slide ? 13 : 10, dt); if (this.slide > 1.5) x = Math.min(XR, x + this.slide * dt); else this.slide = 0; this.x = x; this.q = w < 0 ? Math.max(w, floorQ(x)) : w; if (this.q <= QMIN || this.q >= TILT) this.qv = 0;
  },
  tick(dt) {
    if (Villa.on || Villa.k > 0) { this.userT = Math.max(this.userT, 14); this.mx = this.mq = this.v = this.qv = this.roll = 0; if (Villa.on) this.goal = null; if (this.goalX !== null) { glide(this, Villa.cx, 'x', this.goalX, REDUCED.matches ? 60 : 4.6, dt); if (Math.abs(this.x - this.goalX) < 0.4) this.goalX = null; } this.px = approach(this.px, 0, 3, dt); CAM.x = clamp(this.x + this.px, XL, XR); CAM.q = this.q; return; }
    if (this.roll) { const m = Math.abs(this.roll) < 0.05 ? this.roll : this.roll * (1 - Math.exp(-dt * 20)); this.roll -= m; this.mx += m; }
    const still = REDUCED.matches; this.shotT += dt; if (!this.follow) this.userT -= dt; const auto = Prefs.v.cam && this.userT <= 0 && !still && !this.intro && !this.follow && Land.ui.quiet;
    // 跟著的那隻被吃掉了：改看是誰吃的
    if (this.follow && this.follow.dead) { const g = this.follow, e = g.by; if (e && !e.dead) { this.follow = e; Tag.note = `剛吃掉${g.S.name}`; Tag.noteT = 4.5; Tag.lead = 6; } else this.release(); } if (this.who && (this.who.dead || this.who.hid)) { this.who = null; this.tx = this.x; this.tq = this.q; this.dur = this.shotT + 3; }
    if (auto) { if (this.shotT > this.dur) this.shot(); if (Director.now !== this.star) { this.star = Director.now; const k = this.LEAD[this.star], f = k && this.q < -30 && this.near(k, this.q - 220, this.q + 270); if (f) { this.who = f; this.shotT = 0; this.dur = 19; this.named = false; } } if (this.who && !this.named && Life.seen(this.who.x, this.who.y, this.who.z, -60)) { this.named = true; Tag.lead = 5; } } else if (!this.follow) this.who = null;
    const f = this.follow || (auto ? this.who : null), top = this.q > 0, spd = this.follow ? 1.7 : 0.9; let lim = 380, dq = this.mq;
    // 左右
    if (this.keys) { this.v = approach(this.v, this.keys * 200, 5, dt); this.touch(); this.release(); }
    else if (f && !this.drag) this.v = approach(this.v, clamp((clamp(f.x + Math.cos(f.yaw) * Math.min(46, f.S.r * 0.6), XL, XR) - this.x) * spd, -260, 260), this.follow ? 4.5 : 1.6, dt);
    else if (this.goalX !== null) { const d = this.goalX - this.x; this.v = approach(this.v, clamp(d * 2.8, -820, 820), 8, dt); if (Math.abs(d) < 0.8 && Math.abs(this.v) < 12) this.goalX = null; }
    else if (auto) { const d = this.tx - this.x, m = this.stroll ? 44 : Math.max(36, Math.abs(d) * 0.13); this.v = approach(this.v, clamp(d * 0.35, -m, m), 0.8, dt); }
    else if (!this.drag) this.v = approach(this.v, 0, 2.6, dt);
    // 上下
    const q0 = this.q; if (this.intro) { this.intro = Math.max(0, this.intro - dt / 8); const u = this.intro; this.q = TILT * u * u * u * (u * (u * 6 - 15) + 10); this.qv = 0; if (!this.intro) { this.userT = 9; this.shotT = 0; } }
    else if (this.qkeys) { this.goal = null; this.follow = null; if (this.qkeys < 0 && this.q <= 0 && this.x <= diveFrom() + 1) { this.qv = 0; UI.shore(); } else this.qv = approach(this.qv, this.qkeys * (top ? 250 : 210), 5, dt); this.touch(); lim = 260; }
    else if (this.drag) { this.goal = null; lim = 640; if (this.from > 0) dq = Math.max(dq, -Math.max(0, this.q)); else if (this.from < 0) dq = Math.min(dq, Math.max(0, -this.q)); if (dq < -1 && this.q <= 0 && this.x <= diveFrom() + 1) UI.shore(); }
    else if (this.goal !== null) { const d = approach(this.q, this.goal, still ? 60 : 6, dt) - this.q; dq += this.goalX === null || still ? d : clamp(d, -900 * dt, 900 * dt); this.qv = 0; if (Math.abs(this.goal - this.q) < 0.3) { dq = this.goal - this.q; this.goal = null; } }
    else if (f && !top) { const ty = clamp(f.y > 2 ? 0 : Math.min(f.y - EYE, -28), QMIN, 0); this.qv = approach(this.qv, clamp((ty - this.q) * spd, this.follow ? -260 : -95, this.follow ? 260 : 95), this.follow ? 4.5 : 1.6, dt); lim = 0; }
    else if (auto) { const d = this.tq - this.q, m = this.q > 0 || this.tq > 0 && this.q > -10 ? 62 : Math.abs(d) > 420 ? 150 : 72; this.qv = approach(this.qv, clamp(d * 0.42, -m, m), 0.9, dt); lim = 0; }
    else { this.qv = still || this.from * this.q <= 0 && this.from * this.qv < 0 ? 0 : approach(this.qv, 0, 2.8, dt); if (Math.abs(this.q) < 15 && Math.abs(this.qv) < 34 && this.q !== 0) this.goal = 0; }
    if (!this.intro) { if (!this.drag && this.goal === null) dq += this.qv * dt; this.move(this.mx + (this.drag ? 0 : this.v * dt), dq, lim, dt); } this.mx = this.mq = 0;
    if (!this.drag && !this.intro && !auto && this.goal === null && q0 * this.q < 0) { this.q = 0; this.qv = 0; if (this.qkeys) { this.qkeys = 0; this.halt = true; } }
    // 滑鼠位置帶來些微視差
    const mx = Mouse.on && !still && !this.drag ? Mouse.x / innerWidth - 0.5 : 0, my = Mouse.on && !still && !this.drag ? Mouse.y / innerHeight - 0.5 : 0; this.px = approach(this.px, mx * 16, 2.2, dt); this.py = approach(this.py, my * -7, 2.2, dt); const dep = sstep(-30, -140, this.q);
    CAM.x = clamp(this.x + this.px, XL, XR); CAM.q = this.q + (this.q < 0 ? (this.py + (still ? 0 : Math.sin(World.time * 0.31) * 1.6)) * dep : 0);
  },
};

/* ── 滑鼠在海裡碰到什麼 ── */
const Mouse = {
  on: false, touch: false, x: 0, y: 0, lx: 0, ly: 0, v: 0, hover: null, t: 0, still: 0,
  get sx() { return this.x * VIEW.k / VIEW.S; }, get sy() { return this.y * VIEW.k / VIEW.S; },
  /* 看穿到哪裡：空中、海面、陸地還是水下 */
  world(sx = this.sx, sy = this.sy) {
    if (CAM.e > 0) { const p = planeAt(sx, sy, 0); if (!p) return { t: 'sky' }; const h = Sea.top(p[0], p[2]); if (h > 1) { const q = planeAt(sx, sy, h * 0.8) || p; return { t: 'land', x: q[0], y: Sea.top(q[0], q[2]), z: q[2] }; } return { t: 'surface', x: p[0], y: 0, z: p[2] }; }
    const g = pointAt(sx, sy, CAM.zg); if (g[1] > Waves.h(g[0], CAM.zg)) { const p = planeAt(sx, sy, 0); if (!p) return { t: 'sky' }; const h = Sea.top(p[0], p[2]); return { t: h > 1 ? 'land' : p[2] < -900 ? 'sky' : 'surface', x: p[0], y: Math.max(0, h), z: p[2] }; }
    for (const z of [74, 92, 108, 122]) { const p = pointAt(sx, sy, z); if (Sea.dist(p[0], p[1], p[2]) > 5) return { t: 'water', x: p[0], y: Math.min(p[1], -3), z }; }
    for (let z = 150, l = null; z > -260; z -= 9) { const p = pointAt(sx, sy, z); if (Sea.sdf(p[0], p[1], p[2]) < 3) return l && l[1] < -6 ? { t: 'water', x: l[0], y: Math.min(l[1] + 14, -3), z: Math.min(l[2] + 6, 122) } : { t: 'rock' }; l = p; } return { t: 'rock' }; // 點在沙地上，就落在那裡的上方
  },
  /* 看得到、能點的東西 */
  look() {
    const sx = this.sx, sy = this.sy; if (!Villa.on && Land.pet.hit(sx, sy)) return Land.pet.tag(); const f = Life.pick(sx, sy), v = Villa.probe(sx, sy); if (v && !(f && f.y > 0 && !Villa.on)) return v; if (f) return { f }; const at = (x, y, z, r) => { const p = proj(x, y, z); return p.p > 0 && hyp(p.x - sx, p.y - sy) < r * p.p + 3; };
    if (CAM.dep < 40) { for (const p of Palms) { const c = Models['palm' + p.i].crownAt; if (at(p.x + c[0], p.y + c[1], p.z + c[2], 15) || at(p.x + c[0] * 0.5, p.y + c[1] * 0.55, p.z, 7)) return { palm: p, thing: '椰子樹', say: '點一下搖搖看', x: p.x + c[0], y: p.y + c[1], z: p.z + c[2], up: 16 }; } if (at(Buoy.x, 14, Buoy.z, 15)) return { buoy: true, thing: '浮標', say: '點一下會響', x: Buoy.x, y: 14, z: Buoy.z, up: 18 }; }
    if (Math.abs(CAM.y - Marks.chest[1]) < 170 && at(Chest.x, Marks.chest[1] + 5, Chest.z, 13)) return { chest: true, thing: '寶箱', say: '點一下打開', x: Chest.x, y: Marks.chest[1] + 5, z: Chest.z, up: 14 }; return null;
  },
  tick(dt) {
    if (!this.on) { this.hover = null; this.v = 0; return; } const dx = this.x - this.lx, dy = this.y - this.ly, d = hyp(dx, dy) * VIEW.k / VIEW.S; this.still = d > 0.7 ? 0 : this.still + dt; this.lx = this.x; this.ly = this.y; this.v = approach(this.v, d / Math.max(dt, 0.004), 12, dt); if ((this.t -= dt) < 0) { this.t = 0.07; this.hover = Cam.drag ? null : this.look(); }
    if (Cam.drag || d < 0.5 || Villa.on || this.hover && this.hover.villa) return; const w = this.world(); if (w.t === 'surface' && d > 0.8) { if (R() < Math.min(1, d * 0.16)) Ripple.add(w.x, w.z, 6 + Math.min(5, d * 0.3), -0.34 - Math.min(0.5, d * 0.02)); if (this.v > 420) Poke.at(w.x, -16, w.z); }
    else if (w.t === 'water') { if (this.v > 300) { Poke.at(w.x, w.y, w.z); if (R() < dt * 14) Fx.bubbles(w.x, w.y, w.z, 1, 3, 0.7); } }
  },
  click() {
    const h = this.look(); if (h && h.pet) return Land.pet.click(); if (Land.pet.busy()) Land.pet.close(); if (h && h.villa) return Villa.tap(h.villa); if (h && h.f) { const f = h.f; if (f.k === 'puffer') { f.puffT = Math.max(f.puffT || 0, R.range(5, 7)); Sound.at('puff', f.x, f.y, f.z, 0.9); } else if (f.k === 'crab' || f.k === 'hermit') f.hide = 2; else if (f.k === 'sandpiper') flockUp(); else if (f.st === 'perch') takeoff(f); Cam.chase(f); return; }
    if (h && h.palm) return Coco.drop(h.palm); if (h && h.buoy) { Buoy.hit = 1; Sound.at('bell', Buoy.x, 14, Buoy.z, 1); return; } if (h && h.chest) { Chest.t = 2.2; return; }
    const had = Cam.follow; Cam.release(); if (had && !had.dead) return; const w = this.world(); if (w.t === 'sky' || w.t === 'rock') return; if (!this.shift && !Villa.on && Land.pet.send(this.sx, this.sy)) return; const n = R.int(6, 9); // 沙灘、海面、棧橋：叫狗狗過去；水裡（或按著 Shift）才撒飼料
    if (w.t === 'surface') { for (let i = 0; i < n; i++) { const x = w.x + R.range(-9, 9), z = w.z + R.range(-6, 6); later(i * 0.05, () => { Ripple.add(x, z, 5, -0.5); Food.add(x, -1.5, z, 'feed', R.range(1, 1.8)); }); } Sound.at('drop', w.x, 1, w.z, 0.9); }
    else if (w.t === 'land') for (let i = 0; i < n; i++) { const x = w.x + R.range(-6, 6), z = w.z + R.range(-4, 4); Food.add(x, Sea.top(x, z) + 1, z, 'feed', 1.2); } else { for (let i = 0; i < n; i++) Food.add(w.x + R.range(-9, 9), Math.min(-2, w.y + R.range(-5, 5)), w.z + R.range(-5, 5), 'feed', R.range(1, 1.8)); Sound.at('bubble', w.x, w.y, w.z, 0.4); } if (w.t !== 'land') { UI.did('feed', 'fed'); Gate.lure(w.x, w.t === 'surface' ? -40 : w.y); }
  },
};

