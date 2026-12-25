/* ───────── 小屋裡面：鏡頭、行動與互動 ─────────
   進門後換成室內的鏡頭。人在屋裡有自己的位置與步驟，屋外的時間照樣往前走，
   窗戶看出去就是正在下雨或放晴的同一片森林 */
const ROOM_K = 1.7; // 屋裡的人比在森林裡畫得大，表情和手上的東西才看得清楚

/* 屋裡的通行圖：身體有寬度，肩膀和手臂也不能碰到家具 */
const RNav = Object.assign(Object.create(Nav), {
  S: 4, W: 93, D: 38, x0: RM.x0, z0: RM.z0, run: 0,
  init() {
    const { W, D, S } = this, n = W * D; this.b = new Uint8Array(n); this.c = new Float32Array(n).fill(1); this.gs = new Float64Array(n); this.fr = new Int32Array(n); this.id = new Int32Array(n); this.cl = new Int32Array(n);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const x = this.x0 + (i + 0.5) * S, z = this.z0 + (j + 0.5) * S; this.b[j * W + i] = x < RM.x0 + 12 || x > RM.x1 - 12 || z < RM.z0 + 11 || z > RM.z1 - 5 || RM.nav.some((f) => this.gap(f, x, z) < (f.low ? 8.5 : 12)) ? 1 : 0; }
    // 走不到的死角也算擋住
    const see = new Uint8Array(n), q = [this.free(-30, -14)]; see[q[0]] = 1; while (q.length) { const k = q.pop(); for (const m of [k - 1, k + 1, k - W, k + W]) if (m >= 0 && m < n && !see[m] && !this.b[m]) { see[m] = 1; q.push(m); } } for (let k = 0; k < n; k++) if (!see[k]) this.b[k] = 1;
  },
  /* 離某件家具的邊緣多遠；在裡面就是負的 */
  gap(f, x, z) { if (f.c) return Math.hypot(x - f.c[0], z - f.c[1]) - f.c[2]; const [x0, x1, z0, z1] = f.r, dx = Math.max(x0 - x, x - x1), dz = Math.max(z0 - z, z - z1); return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); },
  line(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2); for (let i = 0; i <= n; i++) if (!this.ok(lerp(ax, bx, i / n || 0), lerp(az, bz, i / n || 0))) return false; return true; },
});

const Room = {
  cam: { x: 0, e: 0.26, v: 0, ev: 0, goal: null, D: 560, Z: 1, s: 0, c: 1, xc: 240, yc: 200, lim: 26, px: 0 },
  b: { x: -30, z: -10, a: -PI / 2, ta: null, om: 0, v: 0, ph: 0, path: null, t: 0, poseT: 0 },
  plan: [], idle: 0, seat: null, lie: false, dim: 1, tr: null, fuel: 0.85, lampOn: null, oilOn: true, lampK: 0, oilK: 0.8, lump: 0, sway: 0, sw: 0, swV: 0, vase: 2, mug: false, fire: 0.8, P: [], motes: null, emo: [], fr: 0, mark: null, lit: { l: [0, -0.6, 0.6], i: 0.6, t: [1, 0.8, 0.6] }, back: null, ear0: { x: 33, cx: 0 }, steamT: 0,
  ear(x) { return { room: 1, x, cx: this.cam.x }; },

  /* ── 進出 ── */
  swap(fn) { if (this.tr) return; this.tr = { t: 0, fn, done: false }; },
  enter() { this.swap(() => this.arrive()); },
  arrive() {
    UI.usedWalk();
    const c = Me.c, b = this.b; if (!Object.hasOwn(RNav, 'b')) RNav.init(); /* 不能只看 RNav.b：那會讀到森林的地圖 */ Me.reset(); this.reset(); Me.inside = true; c.hid = true; this.back = { e: Cam.e }; Cam.follow = false; Cam.goal = null; Cam.v = Cam.ev = 0; Cam.intro = 0; Play.close(); Home.doorTo = 0;
    Object.assign(b, { x: -30, z: -5, a: -PI / 2 + 0.2, v: 50 }); Body.plant(b, ROOM_K); this.aim(); this.cam.x = this.cam.wide ? 0 : clamp(-30 - this.cam.sh, -this.cam.lim, this.cam.lim); this.cam.e = 0.26; this.cam.goal = null; this.cam.v = this.cam.ev = 0; this.plan = [this.go(-16, -42)]; this.idle = 0; this.fr = 0; this.ear0.cx = this.cam.x; Sound.inside && Sound.inside(this.ear0); snd('door', this.ear(-30), 0); if (!this.told) { this.told = true; UI.toast('點家具會有事情發生，點門口的踏墊就能出門', 4.5); }
  },
  /* 直接站到門外。外面有事要做時用這個 */
  leave() {
    if (!Me.inside) return; const c = Me.c; this.reset(); Me.inside = false; c.hid = false; c.x = c.px = Home.dx; c.z = c.pz = -9; c.h = Home.floor(c.x, c.z); c.a = PI / 2; c.fix.bare = 0; c.fix.seat = 3.4; c.poseT = 0; Me.reset();
    Cam.x = clamp(Home.dx + 70, -CAMR, CAMR); Cam.e = CAM.e = this.back ? this.back.e : 0; Cam.v = Cam.ev = 0; Cam.goal = null; Cam.follow = true; Cam.userT = Math.max(Cam.userT, 22); Sound.inside && Sound.inside(false); Home.door = Home.doorTo = 1; later(1.5, () => { if (!Me.inside) { Home.doorTo = 0; snd('door', { x: Home.dx, z: -10 }, 0); } });
  },
  exit() { if (!Me.inside || this.tr) return; const D = Home.dx; this.run([this.go(-30, -14), this.act(0.35, {}, { face: PI / 2, start: () => snd('door', this.ear(-30), 1), end: () => this.swap(() => { this.leave(); Me.run([Me.go(D, 26, { raw: 1 })]); }) })], [-30, -14]); },

  /* ── 步驟：與屋外同一套寫法 ── */
  go: (x, z, o = {}) => ({ k: 'go', x, z, ...o }),
  act: (dur, g, o = {}) => ({ k: 'act', dur, g, ...o }),
  /* 躺著的話先眨一下眼起床，坐著的話先站起來 */
  run(steps, mark = null) { if (this.tr) return; this.stop(); this.plan = [...this.plan, ...steps]; this.mark = mark; },
  stop() { const p = this.plan[0], b = this.b, c = Me.c; if (p && p.quit) p.quit(); this.mark = null; this.idle = 0; b.path = null; c.poseT = 0; if (this.mug) { this.mug = false; c.fix.hold = null; } if (this.lie) { this.lie = false; Life.boost = 1; this.tr = { t: 0.36, fn: () => {}, done: false }; this.dim = 0; } this.plan = this.seat ? [{ k: 'rise' }] : []; },
  reset() { const b = this.b, c = Me.c; this.stop(); this.seat = null; this.plan = []; this.mug = false; c.fix.hold = null; c.fix.at = null; b.pin = false; b.skip = null; b.v = b.om = 0; b.ta = null; for (const k in c.po) c.po[k] = c.pv[k] = 0; Body.plant(b, ROOM_K); },
  next() { this.plan.shift(); if (!this.plan.length) this.mark = null; },
  walkTo(x, z) { const q = this.roomy(x, z, 14.5); this.run([this.go(...q)], q); },
  /* 離 (x, z) 最近、四周離家具至少 r 的地方；矮的東西（柴堆、爐台）站著時可以靠近一點 */
  roomy(x, z, r, low = 9) {
    const far = (X, Z) => !RM.nav.some((f) => RNav.gap(f, X, Z) < (f.low ? low : r)); if (RNav.ok(x, z) && far(x, z)) return [x, z];
    let b = null, bd = 1e9; for (let k = 0; k < RNav.b.length; k++) if (!RNav.b[k]) { const [X, Z] = RNav.at(k), d = Math.hypot(X - x, Z - z); if (d < bd && far(X, Z)) { bd = d; b = [X, Z]; } } return b || [this.b.x, this.b.z];
  },
  /* 坐到某張椅子上：走到前面，轉過身，坐下 */
  SEAT: { chair: { h: 11.2 }, chair2: { h: 11.2 }, sofa: { x: 91.5, z: -54, a: PI - 0.12, h: 11.4, d: 10 }, bed: { x: 140, z: -109, a: PI / 2, h: 18.4 } },
  sit(id, ...more) {
    const s = { ...this.SEAT[id] }, q = RM.chairs[id]; if (q) { s.a = q[2]; s.x = q[0] + Math.cos(s.a); s.z = q[1] + Math.sin(s.a); } const C = Math.cos(s.a), S = Math.sin(s.a), st = [s.x + C * SIT * ROOM_K, s.z + S * SIT * ROOM_K]; let at = st; for (let d = s.d || 0; d < 40; d += 2) if (RNav.ok(st[0] + C * d, st[1] + S * d)) { at = [st[0] + C * d, st[1] + S * d]; break; }
    return [...Body.seatSteps(this.go, at, st, s.a, ROOM_K, { skip: id }), { k: 'sit', ...s, ...(more[0] || {}) }];
  },
  floor: (o = {}) => ({ k: 'sit', h: 3.4, ...o }),

  /* ── 家具可以做什麼 ── */
  NAME: { door: '出門', fire: '添柴烤火', rug: '坐在爐邊', chair: '坐下', chair2: '坐下', tea: '泡杯茶', books: '翻開森林紀錄', window: '看看窗外', bed: '睡一下', sofa: '窩進扶手椅', lamp: '關燈', oil: '關燈', plant: '幫盆栽澆水', basket: '拿幾顆莓果' },
  use(id) {
    const at = (x, z, ...s) => this.run([this.go(x, z), ...s], [x, z]); switch (id) {
      case 'door': return this.exit();
      case 'fire': return at(20, -80, this.act(1.7, { kneel: 1, reach: 1 }, { face: [31, -124], hand: [28, 24, -112], at: 0.5, do: () => { this.fuel = 1.3; snd('thump', this.ear(33), false); for (let i = 0; i < 16; i++) this.spark(1.6); } }), this.act(8, { kneel: 1, reach: 0.9 }, { face: [31, -124], hand: () => [27, 30 + Math.sin(this.b.t * 2.2) * 0.8, -104], both: 1, at: 0.2, do: () => this.pop('note') }));
      case 'rug': return at(8, -60, this.floor({ a: -0.3 }));
      case 'chair': case 'chair2': case 'sofa': { const s = this.sit(id); return this.run(s, [s[0].x, s[0].z]); }
      case 'tea': return at(-54, -76, this.act(1.9, { reach: 1 }, { face: [-81, -76], hand: () => [-73, 49 - Math.sin(this.b.t * 3) * 0.7, -79], at: 0.4, do: () => { snd('pour', this.ear(-80)); this.puff(-75, 42, -64, 7); } }), this.act(0.9, { reach: 1 }, { face: [-75, -64], hand: [-73.5, 38, -64], at: 0.6, do: () => { this.mug = true; Me.c.fix.hold = 'mug'; } }), ...this.sit('chair', { sip: 1 }));
      case 'vase': { const n = Me.bag.flower, k = Math.min(n, 7 - this.vase); return at(-58, -92, this.act(1.9, { reach: 1 }, { face: [-91, -90], hand: [-86, 62, -90], start: () => { if (k > 0) Me.c.fix.hold = 'pink'; }, at: 0.6, do: () => { Me.c.fix.hold = null; if (k > 0) { this.vase += k; Me.bag.flower -= k; UI.toast(`把 ${k} 朵花插進花瓶`, 2.4); snd('pluck', this.ear(-91)); this.pop('heart'); Life.save(); } else UI.toast(n ? '花瓶已經插滿了' : '到森林裡摘些花，就能插進花瓶', 2.8); }, quit: () => { Me.c.fix.hold = null; } })); }
      case 'books': return at(-147, -112, this.act(1.3, { reach: 1 }, { face: [-152, -140], hand: [-137, 84, -128], at: 0.6, do: () => { snd('page', this.ear(-156)); Folk.panel(true); } }));
      case 'window': return at(-70, -137, this.act(14, { look: 0.2 }, { face: -1.25, at: 0.05, do: () => this.pop('note') }));
      case 'bed': if (this.lie) return; { const s = this.sit('bed', { dur: 0.7 }); return this.run([...s, { k: 'bed' }], [s[0].x, s[0].z]); }
      case 'lamp': this.lampOn = !(this.lampOn ?? true); snd('step', this.ear(-97), 'soft', 1); this.swV += 1.2; return;
      case 'oil': return at(148, -88, this.act(1.1, { reach: 1 }, { face: [176, -89], hand: [172, 36, -89], at: 0.55, do: () => { this.oilOn = !this.oilOn; snd('step', this.ear(176), 'soft', 0.8); } }));
      case 'basket': return at(134, -36, this.act(1.5, { reach: 1 }, { face: [160, -38], hand: [156, 30, -38], at: 0.55, do: () => { snd('rustle', this.ear(160), 0.3); if (Life.yr - (this.took ?? -9) < 0.12) { UI.toast('籃子裡的果子留著慢慢吃吧', 2.2); return; } this.took = Life.yr; Me.bag.berry += 4; UI.toast(`拿了 4 顆莓果，口袋裡有 ${Me.bag.berry} 顆，可以拿去餵動物`, 2.8); this.pop('food'); Life.save(); } }));
      case 'plant': return at(-132, -26, this.act(2.2, { reach: 1 }, { face: [-165, -30], hand: [-149, 46, -28], at: 0.25, do: () => { snd('pour', this.ear(-165)); this.sw = 2.6; for (let i = 0; i < 26; i++) later(i * 0.045, () => this.P.push({ k: 'drop', x: -153 + R.range(-7, 4), h: 44, z: -28 + R.range(-6, 6), vx: R.range(-14, -4), vh: R.range(-6, 12), vz: 0, g: 200, t: 0, life: 0.6 })); this.pop('heart'); } }));
    }
  },
  /* 盤腿坐下時膝蓋會往兩邊伸出去：旁邊有家具的話，先走到空一點的地方 */
  sitHere() { const b = this.b, q = this.roomy(b.x, b.z, 25, 25); this.run([...(Math.hypot(q[0] - b.x, q[1] - b.z) > 2 ? [this.go(...q)] : []), this.floor({ a: Math.cos(b.a) >= 0 ? 0.6 : PI - 0.6 })]); },
  /* 點自己時的選單 */
  menu(add) { if (this.seat) add(this.lie ? '起床' : '站起來', () => this.run([])); else add('坐下', () => this.sitHere()); if (!this.lie) add('睡一下', () => this.use('bed')); add('揮揮手', () => this.run([this.act(2, { wave: 1 }, { face: 1.2, at: 0.2, do: () => this.pop('note') })])); add('出門', () => this.exit()); },
  doing() { const p = this.plan[0]; return this.lie ? '睡著了' : !p ? '在小屋裡' : p.k === 'sit' && p.down ? (p.sip ? '喝著熱茶' : '坐著休息') : p.k === 'act' && p.dur > 6 ? (this.b.z < -120 ? '看著窗外' : '烤著火') : '在小屋裡'; },

  /* ── 每一刻的行動（由 AI.human 呼叫） ── */
  live(c, dt) {
    const b = this.b, g = c.g, p = this.plan[0], K = ROOM_K, fix = c.fix; b.t += dt; fix.bare = 1; g.hood = g.lamp = 0; c.sleep = this.lie; if ((c.po.reach || 0) < 0.04 && !(p && p.hand)) { fix.at = null; fix.both = 0; }
    if (this.seat && this.seat.u >= 1) { c.po.sit = g.sit = 1; c.pv.sit = 0; }
    if (!p) { Body.halt(b, dt); this.idle += dt; Body.idle(b, K, dt, () => this.sight(), this.cursor()); if (this.idle > 26 && !Play.who && $('folk').hidden && !this.tr) this.use(R.pick(['sofa', 'rug', 'chair'])); }
    else if (p.k === 'go') this.walk(p, dt); else if (p.k === 'act') Body.act(this, p, b, K, dt); else if (p.k === 'rise') Body.rise(this, b, K, dt);
    else if (p.k === 'sit') {
      if (Body.sit(this, p, b, K, dt)) {
        if (p.dur && p.t > p.dur) return this.next(); Body.idle(b, K, dt, () => this.sight(), this.cursor(), true);
        if (p.sip) { const k = mod(p.t, 5.2); g.sip = k > 2.4 && k < 3.9 ? 1 : 0; if (g.sip) { g.yaw = 0; g.look = 0.1; g.brush = 0; } if (k > 2.4 && k - dt <= 2.4) snd('step', this.ear(b.x), 'tiny', 0.5); const q = c.cell.P.hand; if (q && R() < dt * 1.4) this.puff(b.x + q[0] * K, q[1] * K + 5, b.z + q[2] * K + 1, 1); if (p.t > 1.5 && !p.warm) { p.warm = 1; this.pop('heart'); } } else if (R() < dt * 0.05) this.pop('note');
      }
    } else if (p.k === 'bed') { // 眼睛一閉就躺好了；睡著時森林的時間走得比較快
      if (!p.on) { p.on = true; p.t = 0; this.swap(() => { this.lie = true; c.poseT = 0; snd('step', this.ear(130), 'soft', 1); UI.toast('睡著的時候，森林裡的時間過得比較快', 3.2); }); }
      if (this.lie) { p.t += dt; Life.boost = p.t > 1.6 ? 8 : 1; if (p.t > 2 && mod(p.t, 2.6) < dt) this.pop('zzz'); } else g.nap = 1;
    }
    if (fix.hold && !g.reach && !g.sip) g.carry = 1; this.lump = approach(this.lump, this.lie ? 1 : 0, 6, dt); Body.feet(b, K, dt, (f, k, mv) => snd('step', this.ear(b.x), 'wood', 0.2 + 0.24 * mv));
  },
  /* 屋裡值得看一眼的地方；不特地轉身 */
  sight() { const b = this.b, L = [[33, 26, -118], [-73, 92, -150], [-97, 48, -74], [150, 84, -150], [176, 40, -89], [-156, 90, -130], [20, 60, 160]].filter(([x, , z]) => Math.abs(angd(Math.atan2(z - b.z, x - b.x), b.a)) < 1.25 && Math.hypot(x - b.x, z - b.z) > 30); if (!L.length) return null; const [x, h, z] = R.pick(L); return { x, h, z }; },
  /* 游標停在附近就看過去 */
  cursor() { const b = this.b; if (!Mouse.on || Mouse.down || Mouse.idle < 0.35 || Mouse.idle > 7 || !b.sx) return null; const dx = Mouse.sx - b.sx, dy = Mouse.sy - b.sy + 76 * b.p; if (Math.hypot(dx, dy) > 150) return null; const d = angd(Math.atan2(26, dx), b.a); return Math.abs(d) > 1.5 ? null : [clamp(d, -1.1, 1.1), clamp(-dy / 60, -0.9, 0.9)]; },
  walk(p, dt) {
    const b = this.b, V = Body.V * ROOM_K * 0.86; if (!Body.ready(Me.c)) return Body.halt(b, dt); if (!p.on) { p.on = true; if (p.skip) b.skip = p.skip; if (p.back === undefined && Math.hypot(p.x - b.x, p.z - b.z) < 2.5) return this.next(); b.path = p.raw ? [[p.x, p.z]] : RNav.find(b.x, b.z, p.x, p.z); b.walkT = 0; if (!b.path) { this.stop(); return; } }
    if (p.back !== undefined) { if (Body.retreat(b, ROOM_K, p, dt)) this.next(); return; }
    const nx = this.plan[1], f = nx && Array.isArray(nx.face) && Math.hypot(p.x - b.x, p.z - b.z) < 70 ? nx.face : null; Body.ahead(b, ROOM_K, f ? { x: f[0], z: f[1], h: 50 } : null);
    if (Body.advance(b, ROOM_K, dt, V, 6, 8) || b.walkT > 14) { b.path = null; Body.halt(b, dt); this.next(); if (!this.plan.length && !p.keep) b.ta = Math.cos(b.a) >= 0 ? 0.6 : PI - 0.6; return; } this.solid(b);
  },
  /* 不管怎麼走，身體都不會進到家具裡：碰到邊緣就被推開。正要坐的那張椅子例外 */
  solid(b) {
    for (const f of RM.nav) {
      const m = f.low ? 7.5 : 10.8, g = RNav.gap(f, b.x, b.z); if (f.id === b.skip) { if (g > m && !(this.plan[0] && this.plan[0].skip)) b.skip = null; continue; } if (g >= m) continue;
      if (f.c) { const dx = b.x - f.c[0], dz = b.z - f.c[1], d = Math.hypot(dx, dz) || 1; b.x += dx / d * (m - g); b.z += dz / d * (m - g); continue; }
      const [x0, x1, z0, z1] = f.r, X = clamp(b.x, x0, x1), Z = clamp(b.z, z0, z1), dx = b.x - X, dz = b.z - Z, d = Math.hypot(dx, dz); if (d > 1e-3) { b.x = X + dx / d * m; b.z = Z + dz / d * m; } else { const e = [b.x - x0, x1 - b.x, b.z - z0, z1 - b.z], k = e.indexOf(Math.min(...e)); if (k === 0) b.x = x0 - m; else if (k === 1) b.x = x1 + m; else if (k === 2) b.z = z0 - m; else b.z = z1 + m; }
    }
    b.x = clamp(b.x, RM.x0 + 10, RM.x1 - 10); b.z = clamp(b.z, RM.z0 + 10, RM.z1 - 4);
  },

  /* ── 鏡頭 ── */
  aim() {
    const K = this.cam, th = lerp(0.1, 0.74, clamp(K.e)); K.s = Math.sin(th); K.c = Math.cos(th); K.Z = clamp(Math.min(VIEW.H / 262, VIEW.W > 330 ? VIEW.W / 416 : 9), 0.84, 1.24); K.xc = VIEW.half; const H1 = RM.H + 9, top = -H1 * K.c * K.D / (K.D - H1 * K.s), bot = 15 * K.c; K.yc = VIEW.H * 0.468 - K.Z * (top + bot) / 2; const lim = Math.max(22, RM.x1 + 22 - VIEW.half / K.Z), sh = Folk.shift() / K.Z; K.wide = lim <= 60 && !sh; K.sh = sh; K.lim = lim + sh;
  },
  proj(x, h, z) { const K = this.cam, w0 = K.D - z * K.c, w = w0 - h * K.s; return [K.xc + K.Z * (x - K.x) * K.D / w0, K.yc + K.Z * (z * K.s - h * K.c) * K.D / w, K.Z * K.D / w]; },
  /* 畫面上的一點往屋裡射出的直線：x、h 都是 z 的一次式 */
  line(sx, sy) { const K = this.cam, v = (sy - K.yc) / K.Z, u = (sx - K.xc) / K.Z, q = K.c - v * K.s / K.D; return { x: (z) => K.x + u * (K.D - z * K.c) / K.D, h: (z) => (z * K.s - v * (1 - z * K.c / K.D)) / q, z: v / (K.s + v * K.c / K.D) }; },
  drag(dx, de, ms) { const K = this.cam; if (dx) { const m = dx / K.Z; K.x = clamp(K.x - m, -K.lim, K.lim); K.v = clamp(lerp(K.v, -m / ms * 1000, 0.4), -420, 420); this.held = 8; } if (de) { const e0 = K.e; K.goal = null; K.e = clamp(K.e + de); K.ev = clamp(lerp(K.ev, (K.e - e0) / ms * 1000, 0.4), -1.6, 1.6); } },
  eye(dt) {
    const K = this.cam, still = REDUCED.matches; this.held = (this.held || 0) - dt; if (Cam.keys) { K.v = approach(K.v, Cam.keys * 130, 5, dt); this.held = 6; } else if (!Cam.drag) { // 窄螢幕上鏡頭跟著人走；寬螢幕放得下整個房間，放手後慢慢回到正中央
      const wide = K.wide, d = (wide ? 0 : clamp(this.b.x - K.sh, -K.lim, K.lim)) - K.x, free = wide ? 3 : VIEW.half * 0.35; K.v = this.held > 0 || Math.abs(d) < free && (wide || !this.plan.length) ? approach(K.v, 0, 3, dt) : approach(K.v, clamp(d * (wide ? 0.7 : 1.6), -120, 120), 2.6, dt); }
    if (!Cam.drag) K.x += K.v * dt; if (Math.abs(K.x) > K.lim) { K.x = approach(K.x, clamp(K.x, -K.lim, K.lim), 9, dt); K.v = 0; } if (Cam.ekeys) { K.goal = null; K.ev = approach(K.ev, Cam.ekeys * 0.6, 6, dt); } else if (K.goal !== null) { K.e = approach(K.e, K.goal, still ? 60 : 6.5, dt); K.ev = 0; if (Math.abs(K.goal - K.e) < 0.001) K.goal = null; } else if (!Cam.drag) K.ev = approach(K.ev, 0, 3.4, dt); if (!Cam.drag) K.e += K.ev * dt; if (K.e < 0 || K.e > 1) { K.e = clamp(K.e); K.ev = 0; }
    // 屋外的鏡頭站在小屋後窗的位置，平視林子深處；和屋裡的鏡頭一起左右移動，窗景就有真正的視差
    Cam.x = CAM.x = -290 + K.x; Cam.e = CAM.e = 0; CAM.y = 0; Cam.shotT = 0; DOF.focus = approach(DOF.focus, 0.72, 1.7, dt); this.ear0.cx = K.x;
  },

  /* ── 點擊 ── */
  pick(sx, sy) {
    const L = this.line(sx, sy); let id = null, zb = -1e9; for (const t of RM.things) { const [x0, x1, h0, h1, z0, z1] = t.b; let a = z0, b = z1; const cut = (f, lo, hi) => { const p = f(0), q = f(-100), k = (p - q) / 100; if (Math.abs(k) < 1e-6) { if (p < lo || p > hi) b = -1e9; return; } const u = (lo - p) / k, v = (hi - p) / k; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }; cut(L.x, x0, x1); cut(L.h, h0, h1); if (a <= b && b > zb) { zb = b; id = t.id; } }
    const f = L.z; if (!id && f >= RM.z0 && f <= 3) { const x = L.x(f); if (Math.abs(x) < RM.x1) return { k: 'floor', x, z: Math.min(f, -8) }; } return id ? { k: id } : null;
  },
  onMe(sx, sy) { const b = this.b; if (b.sx === undefined) return false; if (this.lie) { const [X, Y] = this.proj(168, 40, -128); return Math.hypot(sx - X, sy - Y) < 16; } return Math.abs(sx - b.sx) < 15 * b.p && sy < b.sy + 4 && sy > b.sy - (Me.c.cell.P.head[1] + 8) * ROOM_K * b.p; },
  label(sx, sy) { if (this.tr) return ''; if (this.onMe(sx, sy)) return '你'; const h = this.pick(sx, sy); if (!h || h.k === 'floor') return ''; if (h.k === 'vase') return Me.bag.flower ? '把花插進花瓶' : '花瓶'; if (h.k === 'lamp') return (this.lampOn ?? true) ? '關燈' : '開燈'; if (h.k === 'oil') return this.oilOn ? '熄掉油燈' : '點亮油燈'; return this.NAME[h.k] || ''; },
  click(sx, sy) { if (this.tr) return; if (Play.who) { Play.close(); } if (this.onMe(sx, sy)) return Play.open(Me.c); const h = this.pick(sx, sy); if (!h) return; if (h.k === 'floor') return this.walkTo(h.x, h.z); this.use(h.k); },
  headAt() { const b = this.b; if (this.lie) { const q = this.proj(168, 54, -128); return [q[0], q[1]]; } const [x, y, z] = Me.c.cell.P.head, q = this.proj(b.x + x * ROOM_K * 0.4, (y + 7) * ROOM_K, b.z + z * ROOM_K * 0.4); return [q[0], q[1]]; },

  /* ── 細小的東西：火星、蒸氣、浮塵、水滴 ── */
  spark(k = 1) { this.P.push({ k: 'spark', x: R.range(20, 46), h: R.range(14, 24), z: R.range(-140, -126), vx: R.range(-14, 14) * k, vh: R.range(26, 58) * Math.sqrt(k), vz: R.range(0, 5) * k, g: -4, t: 0, life: R.range(0.5, 1.3), ph: R() * 9 }); },
  puff(x, h, z, n = 1) { for (let i = 0; i < n; i++) this.P.push({ k: 'steam', x: x + R.range(-1, 1), h, z, vx: R.range(-2, 2), vh: R.range(8, 13), vz: 0, g: 0, t: -i * 0.16, life: R.range(1.4, 2.2), ph: R() * 9 }); },
  pop(k) { if (Emote.ref[k]) this.emo.push({ k, t: 0, dx: R.range(-3, 5) }); },
  tick(dt) {
    if (this.tr) { const q = this.tr; q.t += dt; if (!q.done && q.t >= 0.36) { q.done = true; q.fn(); } this.dim = q.done ? clamp((q.t - 0.42) / 0.5) : 1 - q.t / 0.36; if (q.t > 0.95) { this.tr = null; this.dim = 1; } } if (!Me.inside) return;
    const t = World.time, dark = Home.gloom; this.fuel = approach(this.fuel, 0.85, 0.05, dt); this.fire = clamp(this.fuel * (0.93 + 0.1 * n1(t * 6.1, 41) + 0.07 * n1(t * 15, 43)), 0.3, 1.4);
    this.lampK = approach(this.lampK, (this.lampOn ?? true) ? (this.lie ? 0.05 : lerp(0.55, 1, dark)) : 0, 5, dt); this.oilK = approach(this.oilK, this.oilOn ? (this.lie ? 0.3 : lerp(0.6, 1, dark)) : 0, 5, dt); this.swV += (-this.sway * 9 - this.swV * 0.7 + n1(t * 0.7, 17) * 0.05) * dt; this.sway = clamp(this.sway + this.swV * dt, -0.3, 0.3); this.sw = approach(this.sw, 0.8 + 0.4 * n1(t * 0.5, 19), 0.8, dt);
    if (R() < dt * (2.2 + 5 * Math.max(0, this.fuel - 0.9))) this.spark(0.8); if ((this.steamT -= dt) < 0) { this.steamT = R.range(0.7, 1.3); this.puff(-81, 53, -78, 1); }
    for (let i = this.P.length - 1; i >= 0; i--) { const q = this.P[i]; q.t += dt; if (q.t < 0) continue; if (q.t > q.life || (q.k === 'drop' && q.h < 1)) { this.P.splice(i, 1); continue; } q.vh -= q.g * dt; q.x += (q.vx + (q.k === 'spark' ? Math.sin(q.t * 9 + q.ph) * 10 : q.k === 'steam' ? Math.sin(q.t * 3 + q.ph) * 3 : 0)) * dt; q.h += q.vh * dt; q.z += q.vz * dt; if (q.k === 'spark' && q.h > 44 && q.z < -118) q.t = q.life; }
    for (let i = this.emo.length - 1; i >= 0; i--) if ((this.emo[i].t += dt) > 1.7) this.emo.splice(i, 1);
    if (!this.motes) this.motes = Array.from({ length: 70 }, () => ({ x: R.range(-170, 170), h: R.range(6, 150), z: R.range(-145, -4), ph: R() * TAU, s: R.range(0.6, 1.3) })); for (const m of this.motes) { m.x += Math.sin(t * 0.35 + m.ph) * 3 * dt; m.h += (Math.sin(t * 0.27 + m.ph * 2) * 2 - 0.5) * dt; m.z += Math.cos(t * 0.31 + m.ph) * 2 * dt; if (m.h < 2) { m.h = 150; m.x = R.range(-170, 170); } }
  },

  /* ── 光 ── */
  /* 日光、月光與燈火此刻的顏色與強度 */
  lights() {
    const E = Weather.env, moon = E.moon > 0.5, t = World.time, sky = E.sky2.map((v, i) => v * 0.55 + E.sky3[i] * 0.45), day = moon ? 0.34 + E.aurora * 0.4 : clamp(E.ambI * 0.9 + E.sunI * 1.1, 0.3, 1.25), fl = this.fire, jx = n1(t * 9, 51) * 1.4, jh = n1(t * 8, 53) * 1.6, K = (moon ? [0.5, 0.62, 0.9] : E.sunTint), s = (moon ? 0.42 : E.sunI * 1.05) * sstep(0.1, 0.45, moon ? 1 : E.sunI), [lx, lh, lz] = RM.lamp, th = this.sway, w = E.wet;
    const skyC = sky.map((v) => v * day * 1.35), swing = [lx + (180 - lh) * th, lh, lz]; return {
      uLp: [RM.fire[0] + jx, RM.fire[1] + jh, RM.fire[2], ...swing, ...RM.oil], uLc: [2.35 * fl, 1.12 * fl, 0.4 * fl, 1.42 * this.lampK, 1.02 * this.lampK, 0.56 * this.lampK, 1.1 * this.oilK, 0.7 * this.oilK, 0.32 * this.oilK], uSky: skyC, uSunC: K.map((v) => v * s), uAmb: [0.13 + skyC[0] * 0.13, 0.115 + skyC[1] * 0.13, 0.12 + skyC[2] * 0.13],
      uSunK: [clamp((0.5 - E.sunX) * 1.7, -0.6, 0.6), moon ? 0.95 : lerp(1.12, 0.52, sstep(0.12, 0.44, E.sunY)), 0], uEnv: [E.rain, Weather.acc.cover, w, FX.flash], day };
  },
  /* 人身上的受光方向：把每個光源依距離加權，中間隔著家具就變暗 */
  shine(L, dt) {
    const b = this.b, K = this.cam, x = b.x, h = this.lie ? 44 : 44, z = this.lie ? -120 : b.z, S = RM.shade, clearTo = (X, H, Z) => { const d = [X - x, H - h, Z - z], o = [x, h, z]; for (let i = 0; i < RM.nb0; i++) { let a = 0.02, c = 0.98; for (let k = 0; k < 3 && a <= c; k++) { const q = 1 / (d[k] || 1e-6), u = (S[i * 8 + k] - o[k]) * q, v = (S[i * 8 + 4 + k] - o[k]) * q; a = Math.max(a, Math.min(u, v)); c = Math.min(c, Math.max(u, v)); } if (a <= c) return 0.25; } return 1; };
    let vx = 0, vh = 0.05, vz = 0.1, T = [0.02, 0.02, 0.02]; for (let i = 0; i < 3; i++) { const p = L.uLp.slice(i * 3, i * 3 + 3), C = L.uLc.slice(i * 3, i * 3 + 3), d = [p[0] - x, p[1] - h, p[2] - z], l = Math.hypot(...d), f = clearTo(...p) / (1 + l * l / [5200, 6400, 1500][i]), w = f * (C[0] + C[1] + C[2]) / 3; vx += d[0] / l * w; vh += d[1] / l * w; vz += d[2] / l * w; for (let k = 0; k < 3; k++) T[k] += C[k] * f; }
    { const [a0, h0, a1, h1] = RM.win, d = [(a0 + a1) / 2 - x, (h0 + h1) / 2 - h, RM.z0 - z], l = Math.hypot(...d), f = Math.max(0, -d[2] / l) * 1.2 / (1 + l * l / 4600), w = f * (L.uSky[0] + L.uSky[1] + L.uSky[2]) / 3; vx += d[0] / l * w; vh += d[1] / l * w; vz += d[2] / l * w; for (let k = 0; k < 3; k++) T[k] += L.uSky[k] * f; }
    const l = Math.hypot(vx, vh, vz) || 1, q = this.lit, I = Math.max(...T), m = [vx / l, (vz * K.s - vh * K.c) / l, (vz * K.c + vh * K.s) / l * 0.6 + 0.4]; for (let i = 0; i < 3; i++) { q.l[i] = approach(q.l[i], m[i], 6, dt); q.t[i] = approach(q.t[i], lerp(1, T[i] / I * 1.18, 0.62), 6, dt); } q.i = approach(q.i, clamp(I * 0.72, 0.22, 1.1), 8, dt); const n = Math.hypot(...q.l) || 1; q.n = q.l.map((v) => v / n);
  },

  /* ── 繪製 ── */
  paintMe() {
    const c = Me.c, b = this.b, K = this.cam, P = c.cell.P, s = CAM.s, k = CAM.c, th = CAM.th; const q = this.lie ? this.proj(166, 24, -143) : this.proj(b.x, 0, b.z); b.sx = q[0]; b.sy = q[1]; b.p = q[2]; const lv = Body.level(K.e), rate = this.lie ? 1 / 7 : Body.rate(c, b); if (c.poseT > rate) c.poseT = rate; if (c.poseT > 0 && lv === b.pe) return; c.poseT = rate; b.pe = lv; P.wz = this.lie ? null : this.wz || (this.wz = new Float32Array(P.w * P.h)); 
    const sc = Math.round(Math.min(c.smax, ROOM_K * q[2]) * 24) / 24; if (!this.lie) { c.tail = 0; return Body.draw(c, b, ROOM_K, P, sc, Math.asin(K.s), b.t); }
    CAM.s = K.s; CAM.c = K.c; CAM.th = Math.asin(K.s); P.basis([0, 0.75, 0.66], [1, 0, 0], [0, 0.66, -0.75]); DRAW.sleeper(P, { sc, t: b.t }); CAM.s = s; CAM.c = k; CAM.th = th;
  },
  render() {
    const K = this.cam, W = RT.L.w, H = RT.L.h, rts = [W, H], S = VIEW.S, c = Me.c, b = this.b, now = World.time, dt = clamp(now - (this.rt ?? now), 0, 0.1); this.rt = now; this.aim(); c.poseT -= dt; if (this.fr++ % 2 === 0) { renderScene(true); BLEND.off(); bindRT(RT.r1); useP('copy', { uT: bindT(7, RT.back.t), uK: 0.5 }); drawFull(); gaussTo(RT.r1, RT.r1, RT.r2, 4); }
    const L = this.lights(), [wx, wh] = [(RM.win[0] + RM.win[2]) / 2, 77], q0 = this.proj(wx, wh, RM.glass), O = [Math.round(VIEW.half - (K.xc + K.Z * wx * K.D / (K.D - RM.glass * K.c))), Math.round(CAM.hz - q0[1] + (K.e - 0.26) * 30)]; this.shine(L, dt); this.paintMe();
    // 人也會擋光：身體與頭各一個方塊
    const nb = RM.nb0, sh = RM.shade; let n = nb; if (!this.lie) { const w = c.po.sit || 0, h = lerp(25.1, (c.fix.seat ?? 11) + 3.1, w) * ROOM_K - (c.po.kneel || 0) * 24, put = (r, h0, h1, d) => { sh.set([b.x - r, h0, b.z - d, 0, b.x + r, h1, b.z + d, 0], n++ * 8); }; put(7, w * (h - 6), h + 24, 5); put(8.5, h + 28, h + 45, 7.5); }
    // 收集人、心情符號與粒子
    const I = GLX.inst, dz = RM.z1 + 10 - (RM.z0 - 15), dep = (z) => clamp(0.1 + 0.8 * (z - (RM.z0 - 15)) / dz, 0.06, 0.94); I.n = 0; const X = Math.floor(b.sx + PAD + 0.5), Y = Math.floor(b.sy + PAD + 0.5); pushInst(I, X, Y, this.lie ? dep(-112) : dep(b.z), F_ANIM | F_FLAT, c.cell.ref, 0, 0, 0, 0, 0.3 + (c === Play.who ? 0.5 : 0), 0, X, Y, 0, 1);
    { const [hx, hy] = this.headAt(); for (const e of this.emo) { const u = e.t / 1.7; pushInst(I, Math.floor(hx + PAD + e.dx + Math.sin(e.t * 4 + e.dx) * 1.6), Math.floor(hy + PAD - 4 - u * 15), 0.985, F_NOSNOW | F_NODAP, Emote.ref[e.k], 0, 0, 0, 0, 1.2, 0, 0, 0, 0, clamp(e.t * 6) * clamp((1 - u) * 3)); } }
    Stage.n = 0; this.emit(L); flushParticles(); uploadInst(I); uploadInst(GLX.part); PUP.upload();
    gl.disable(gl.CULL_FACE); gl.depthMask(true); bindRT(RT.light); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); bindRT(RT.L); BLEND.off(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const base = { uRTs: rts, uTime: now % 1000, uCam: [K.xc + PAD, K.yc + PAD, K.s, K.c], uRamp: bindT(2, GLX.ramp), uNoise: bindT(3, GLX.noise), uGobo: bindT(4, GLX.gobo), uA: bindT(0, MAIN_ATLAS.tA), uB: bindT(1, MAIN_ATLAS.tB) }, wn = Math.abs(Wind.now);
    useP('room', { ...base, ...L, uCam2: [K.x, 0, K.Z, K.D], uAct: [this.sway, this.lump, this.vase + (this.mug ? 100 : 0), this.sw], uWin: RM.win, uWinO: O, uWinT: bindT(7, RT.back.t), uBandZ: [RM.z0 - 15, dz, RM.z0, 0], uGoboT: [now * 1.6 + Math.sin(now * 0.7) * (1.6 + wn * 3), Math.cos(now * 0.5) * (1.2 + wn * 2)], uBx: sh, uNB: n, uFire: this.fire, uLampI: this.lampK, uOver: sstep(0.3, 0.62, K.e) });
    gl.bindVertexArray(RM.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, RM.mesh.n); gl.bindVertexArray(null);
    const q = this.lit, U = { ...base, uA: bindT(0, PUP.tA), uB: bindT(1, PUP.tB), uLight: bindT(5, RT.light.t), uShadow: bindT(6, RT.shadow.t), uL: q.n, uSunTint: q.t, uAmbTint: [0.98, 0.94, 0.98], uFogCol: [0, 0, 0], uGlowCol: [0, 0, 0], uSunI: q.i, uAmbI: 0.3 + L.day * 0.1, uRim: 0.5, uDapple: 0, uSnow: 0, uWet: 0, uLayerExp: 1, uCloudSh: 0, uFlash: FX.flash * 0.25, uGlowMat: 1, uLamp: 1, uTop: 0, uSunPx: [-999, -999], uGoboT: [0, 0], uFlutT: World.flutT, uShadowI: 0, uShO: [0, 0], uCam2: [K.x, 0, 0, K.D] }; if (!this.lie) { useP('spriteZ', { ...U, uDz: 0.2 * ROOM_K / dz }); drawInst(I, 0, 1); } useP('sprite', U); drawInst(I, this.lie ? 0 : 1, I.n - (this.lie ? 0 : 1)); gl.disable(gl.DEPTH_TEST);
    if (AIR.p1 > AIR.p0) { bindRT(RT.Lc); BLEND.layer(); useP('part', { uRTs: rts, uOf: [0, 0] }); drawInst(GLX.part, AIR.p0, AIR.p1 - AIR.p0); BLEND.off(); }
    bindRT(RT.hi); BLEND.off(); useP('copy', { uT: bindT(7, RT.r1.t), uK: lerp(0.5, 0.3, L.day) }); drawFull(); BLEND.over(); useP('comp', { uT: bindT(7, RT.L.t), uB: bindT(8, RT.L.t), uRTs: rts, uScale: S, uPadd: PAD, uOff: [0, 0], uMix: 0, uAlpha: 1 }); drawFull(); bloomPass(RT.L, 0.62);
    bindRT(null); useP('final', { uT: bindT(7, RT.hi.t), uBloom: bindT(8, RT.b1.t), uBloom2: bindT(9, RT.b2.t), uRays: bindT(10, RT.r1.t), uBk: screenUV(), uRayCol: [0, 0, 0], uRayI: 0, uBloomI: 0.42 * FX.bloom, uLift: [0.006, 0.004, 0.01], uGain: [1.02, 1, 0.98], uExp: 1.04, uCon: 0.3, uSat: 1.08, uVig: 0.42, uTime: now, uAsp: VIEW.W / VIEW.H, uFlash: 0, uFade: (FX.fade ?? 1) * this.dim }); drawFull();
  },
  emit(L) {
    const t = World.time, put = (x, h, z, s, ty, add, r, g, b, a) => { const q = this.proj(x, h, z); pp(G_AIR, q[0] + PAD, q[1] + PAD, s * q[2], ty, 0, 0, add, r, g, b, a); }, [a0, h0, a1, h1] = RM.win, K = L.uSunK, sun = L.uSunC[0] + L.uSunC[2];
    const F = this.fire; put(33, 26, -120, 74, 1, 1, 1, 0.5, 0.2, 0.13 * F); put(33, 16, -112, 34, 1, 1, 1, 0.62, 0.28, 0.16 * F); if (this.lampK > 0.05) put(RM.lamp[0] + 68 * this.sway, 112, RM.lamp[2], 42, 1, 1, 1, 0.72, 0.4, 0.16 * this.lampK); if (this.oilK > 0.05) put(RM.oil[0], RM.oil[1], RM.oil[2], 26, 1, 1, 1, 0.66, 0.34, 0.17 * this.oilK);
    for (const m of this.motes || []) { const d = m.z - RM.z0, x = m.x - K[0] * d, h = m.h + K[1] * d, in1 = sun > 0.1 && x > a0 && x < a1 && h > h0 && h < h1, near = Math.max(0, 1 - Math.hypot(m.x - 33, m.h - 30, m.z + 110) / 90) * F; const a = in1 ? 0.5 : 0.05 + near * 0.2; put(m.x, m.h, m.z, in1 ? 0.7 : 0.5, 0, 1, 1, in1 ? 0.94 : 0.8, in1 ? 0.76 : 0.56, a * (0.6 + 0.4 * Math.sin(t * 0.8 + m.ph))); }
    for (const q of this.P) { if (q.t < 0) continue; const u = q.t / q.life; if (q.k === 'spark') put(q.x, q.h, q.z, 0.6, 0, 1, 1, 0.75 - u * 0.4, 0.3 - u * 0.2, 1 - u * u); else if (q.k === 'steam') put(q.x, q.h, q.z, 2 + u * 5, 1, 0, 0.95, 0.95, 0.98, Math.sin(PI * Math.min(1, u * 1.1)) * 0.26); else put(q.x, q.h, q.z, 0.6, 0, 0, 0.62, 0.82, 0.92, 0.9); }
    if (this.mark && this.plan[0]?.k === 'go') { const u = (t * 1.1) % 1, q = this.proj(this.mark[0], 1, this.mark[1]), k = Math.max(0.3, this.cam.s); pp(G_AIR, q[0] + PAD, q[1] + PAD, (6 + u * 11) * q[2], 3, k, 0, 0.5, 1, 0.92, 0.6, (1 - u) * 0.85); pp(G_AIR, q[0] + PAD, q[1] + PAD, 7 * q[2], 5, k, 0, 0.7, 1, 0.9, 0.55, 0.4); }
  },
};
