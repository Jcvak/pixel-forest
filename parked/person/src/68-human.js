/* ───────── 住在森林裡的人：行動 ─────────
   使用者在畫面裡的化身。每次點擊都變成一串步驟（走過去 → 面向 → 做事），一步一步做完；
   中途再點別的地方，剩下的步驟就作廢 */
const Me = {
  c: null, plan: [], inside: false, mark: null, idle: 0, away: 0, seat: null, bag: { berry: 0, nut: 0, flower: 0 },
  init() {
    const c = this.c = new Critter('human', { x: Home.yard[0], z: Home.yard[1], a: 0.7, hid: false, shadow: 8, rad: 6, zmin: -560, zmax: 206, h: 0, pv: {}, pl: {} });
    c.fix = { hold: null, seat: 3.4, bare: 0, at: null, both: 0, ft: null, lift: 0 }; c.st = 'idle'; Body.plant(c, 1); return c;
  },
  get busy() { const p = this.plan[0]; return !!p && p.k !== 'sit'; },
  /* 放下手邊的事，重新安排。坐著的話會先站起來 */
  run(steps, mark = null) { const c = this.c; this.stop(); if (this.inside) Room.leave(); const D = Home.dx; if (Home.floor(c.x, c.z) > 0.5 || (Math.abs(c.x - D) < 26 && c.z > Home.z1 - 8 && c.z < 5)) steps = [this.go(D, 18, { raw: 1 }), ...steps]; this.plan = [...this.plan, ...steps]; this.mark = mark; this.idle = 0; Cam.follow = true; if (Cam.to !== c) Cam.to = null; Cam.userT = Math.max(Cam.userT, 22); Cam.who = null; if (!Prefs.v.walked) UI.usedWalk(); return c; },
  stop() { const c = this.c, p = this.plan[0]; if (p && p.quit) p.quit(); this.mark = null; this.idle = 0; c.path = null; c.fix.hold = null; c.sleep = false; if (!this.seat) c.thru = false; this.plan = this.seat ? [{ k: 'rise' }] : []; },
  /* 換地方（進出小屋）時一切歸零 */
  reset() { const c = this.c; this.stop(); this.seat = null; this.plan = []; c.thru = c.pin = false; c.band = null; c.depth = 0; c.v = c.om = 0; c.ta = null; c.fix.at = null; for (const k in c.po) c.po[k] = c.pv[k] = 0; Body.plant(c, 1); },
  next() { this.plan.shift(); if (!this.plan.length) this.mark = null; },
  /* ── 步驟 ── */
  go(x, z, o = {}) { return { k: 'go', x, z, ...o }; },
  act(dur, g, o = {}) { return { k: 'act', dur, g, ...o }; },
  /* 站到某個東西旁邊：優先選左右兩側，側面看得清楚 */
  beside(x, z, r, tilt = 0.25) { const c = this.c; let b = null, bs = 1e9; for (const [a, w] of [[tilt, 0], [PI - tilt, 0], [-0.2, 6], [PI + 0.2, 6], [0.8, 14], [PI - 0.8, 14], [PI / 2, 70], [-0.8, 30], [PI + 0.8, 30]]) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!Nav.ok(X, Z) || Z > 206) continue; const s = Math.hypot(X - c.x, Z - c.z) + w + covered(X, Z) * 170; if (s < bs) { bs = s; b = [X, Z]; } } return b || clear(x, z); },
  /* 手要碰的地方：東西靠近自己這一側、離它中心 d、離地 h */
  touch(x, z, h, d = 0) { return () => { const [X, Z] = Body.rim(this.c, x, z, d); return [X, h, Z]; }; },

  walkTo(x, z, run) { const [X, Z] = clear(x, Math.min(z, 206)); this.run([this.go(X, Z, { run })], { x: X, z: Z }); },
  /* 池邊：挑離點擊處最近的岸，把飼料撒進水裡 */
  feedPond(x, z) {
    const a0 = Math.atan2((z - Pond.cz) / Pond.rz, (x - Pond.cx) / Pond.rx), c = this.c; let b = null, bs = 1e9;
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, [X, Z] = Pond.shore(a, 13); if (!Nav.ok(X, Z)) continue; const s = Math.hypot(X - x, Z - z) + 0.35 * Math.hypot(X - c.x, Z - c.z) + (Math.sin(a) < -0.3 ? 20 : 0) + Math.abs(angd(a, a0)) * 8 + covered(X, Z) * 120; if (s < bs) { bs = s; b = [X, Z]; } } if (!b) return this.walkTo(x, z);
    this.run([this.go(...b), this.act(1.1, { reach: 1 }, { face: [x, z], at: 0.45, do: () => { this.toss(x, z, 6, 'crumb'); } }), this.act(1.8, {}, { face: [x, z] })], { x, z, h: Pond.H });
  },
  /* 從手裡拋出去，落在指定的地方 */
  toss(x, z, n = 5, k = null) {
    const c = this.c, q = c.cell.P.hand || [Math.cos(c.a) * 12, 34, Math.sin(c.a) * 12], h0 = c.h + q[1]; for (let i = 0; i < n; i++) { if (Zoo.food.length > 26) Zoo.food.shift(); const X = x + R.range(-6, 6), Z = z + R.range(-6, 6), t = R.range(0.5, 0.68), x0 = c.x + q[0], z0 = c.z + q[2]; Zoo.food.push({ x: x0, z: z0, h: h0, vx: (X - x0) / t, vz: (Z - z0) / t, vh: (120 * t * t - h0) / t, k: k || R.pick(['berry', 'nut', 'seed', 'seed']), t: 0, wet: false, by: null, me: true }); } snd('rustle', c, 0.25);
  },
  scatter() { const c = this.c, a = CAM.e < 0.5 ? (Math.cos(c.a) >= 0 ? 0.35 : PI - 0.35) : c.a, x = c.x + Math.cos(a) * 30, z = c.z + Math.sin(a) * 30; this.run([this.act(1.1, { reach: 1 }, { face: [x, z], at: 0.45, do: () => this.toss(x, z, 7) }), this.act(1, {}, { face: [x, z] })]); },
  /* 手指放到嘴邊吹口哨，附近的動物聽了會過來 */
  whistle() {
    const c = this.c; this.run([this.act(1.5, { sip: 1 }, { at: 0.35, do: () => { snd('whistle', c); Emote.pop(c, 'note'); let n = 0; for (const o of Zoo.list) if (o !== c && o.kind !== 'human' && n < 7 && Life.trust(o) > 0.3 && (o.hid || gap2(o, c) < 420) && R() < 0.5 + Life.trust(o)) { n++; later(R.range(0.6, 2), () => comeTo(o, c)); } } })]);
  },
  wave() { this.run([this.act(2, { wave: 1 }, { face: CAM.e < 0.5 ? 1.2 : undefined, at: 0.2, do: () => { for (const o of Zoo.list) if (o !== this.c && !o.hid && gap2(o, this.c) < 190 && o.kind !== 'koi') { o.lookT = 2.4; o.ta = o.land === true && o.v < 3 ? Math.atan2(this.c.z - o.z, this.c.x - o.x) : o.ta; } } })]); },
  /* 坐在樹墩、倒木或石頭上：走到它前面，轉過身再坐下 */
  sitOn(s) {
    const c = this.c; let b = null, bs = 1e9; for (const a of [PI / 2 - 0.45, PI / 2 + 0.45, 0.4, PI - 0.4]) { const C = Math.cos(a), S = Math.sin(a), r = Math.max(2, s.r - 4.8), x = s.x + C * r, z = s.z + S * r, st = [x + C * SIT, z + S * SIT]; let at = null; for (let d = 0; d < 44 && !at; d += 4) if (Nav.ok(st[0] + C * d, st[1] + S * d)) at = [st[0] + C * d, st[1] + S * d]; if (!at) continue; const k = Math.hypot(at[0] - c.x, at[1] - c.z) + covered(...st) * 170; if (k < bs) { bs = k; b = { at, st, x, z, a }; } }
    if (!b) return this.walkTo(s.x, s.z + 30); this.run([...Body.seatSteps(this.go, b.at, b.st, b.a, 1), { k: 'sit', seat: s, x: b.x, z: b.z, a: b.a, h: s.h, start: () => { c.thru = true; c.band = s.p.b; c.depth = Math.min(0.97, s.p.d + 0.04); snd('step', c, 'soft', 1); }, done: () => { c.thru = false; c.band = null; c.depth = 0; } }], { x: s.x, z: s.z, h: s.h });
  },
  rest(o = {}) { const c = this.c; return { k: 'sit', a: CAM.e < 0.5 ? (Math.cos(c.a) >= 0 ? 0.6 : PI - 0.6) : c.a, h: 3.4, ...o }; },
  /* 盤腿坐下時膝蓋會往兩邊伸出去：緊鄰石頭、樹幹、水邊的話，先走開幾步 */
  roomy(x, z) { const far = (X, Z) => Nav.ok(X, Z) && Pond.e(X, Z) < -0.12 && !World.block.some(([u, v, r]) => Math.hypot(X - u, Z - v) < r + 11) && !World.rects.some(([a, b, c, d]) => X > a - 11 && X < c + 11 && Z > b - 11 && Z < d + 11); if (far(x, z)) return null; for (let r = 6; r < 60; r += 6) for (let i = 0; i < 12; i++) { const X = x + Math.cos(i * TAU / 12) * r, Z = z + Math.sin(i * TAU / 12) * r; if (Z < 206 && far(X, Z) && covered(X, Z) < 0.4) return [X, Z]; } return null; },
  sitHere(o) { const c = this.c, q = Home.floor(c.x, c.z) > 0.5 ? null : this.roomy(c.x, c.z); this.run([...(q ? [this.go(...q)] : []), this.rest(o)]); },
  /* 摘花、逗蘑菇、採莓果、搖樹 */
  pickFlower(p) {
    const at = this.beside(p.x, p.z, 13); this.run([this.go(...at), this.act(1.3, { kneel: 1, reach: 1 }, { face: [p.x, p.z], hand: [p.x, hOf(p.z, p.H * 0.45), p.z], at: 0.62, do: () => { if (p.tl === 9) return; const tl = p.tl; p.tl = 9; p.gr = 0; later(80, () => { p.tl = tl; }); this.bag.flower++; this.c.fix.hold = FLOWER_HUE[flowerOf(p)] ?? 'pink'; snd('pluck', this.c); for (let i = 0; i < 4; i++) bit(p.x, hOf(p.z, p.H * 0.8), p.z, R.range(-14, 14), R.range(6, 22), R.range(-10, 10), { life: 0.8, g: 60, c: [1, 0.86, 0.9], a: 0.9, wind: 20 }); Play.bag('flower'); } }), this.act(1.6, { carry: 1, graze: 0.25, look: -0.5 })], { x: p.x, z: p.z });
  },
  touchMush(p) { const at = this.beside(p.x, p.z, 13); this.run([this.go(...at), this.act(1.9, { kneel: 1, reach: 1 }, { face: [p.x, p.z], hand: () => [p.x, 7 + Math.sin(World.time * 7) * 0.8, p.z], at: 0.45, do: () => { p.om += 60; p.puff = 2.2; const glow = World.glows.includes(p); snd('chime', 0); for (let i = 0; i < 14; i++) bit(p.x + R.range(-4, 4), 7, p.z + R.range(-3, 3), R.range(-9, 9), R.range(6, 24), R.range(-9, 9), { life: R.range(1.2, 2.6), g: -5, type: 1, s: 2, c: glow ? [0.4, 0.98, 0.86] : [1, 0.86, 0.66], a: 0.7, add: 1, wind: 20, drag: 0.8 }); } })], { x: p.x, z: p.z }); },
  pickBerry(p) { const h = { x: p.x, z: p.z, p }, at = this.beside(h.x, h.z + 4, 21, 0.7); this.run([this.go(...at), this.act(1.8, { reach: 1 }, { face: [h.x, h.z], hand: this.touch(h.x, h.z + 4, 25, 8), at: 0.5, do: () => { rustle(h.p, 0.7); snd('rustle', this.c, 0.6); this.bag.berry += 3; this.c.fix.hold = 'red'; Play.bag('berry'); } }), this.act(0.7, { carry: 1, look: -0.4 })], { x: h.x, z: h.z }); },
  /* 撥開樹叢：躲在裡面的兔子會探出頭 */
  partBush(p) { const at = this.beside(p.x, p.z + 4, 21, 0.7); this.run([this.go(...at), this.act(1.6, { reach: 1 }, { face: [p.x, p.z], hand: this.touch(p.x, p.z + 4, 24, 9), both: 1, at: 0.4, do: () => { rustle(p, 1); snd('rustle', this.c, 0.8); let n = 0; for (const c of Zoo.list) if (c.kind === 'rabbit' && c.hid && c.bush && c.bush.p === p) { c.gone = 0; c.want = true; n++; } if (!n && R() < 0.5) for (let i = 0; i < 2; i++) dropLeaf(p.x + R.range(-10, 10), R.range(14, 26), p.z + 4, R.int(0, 3), R.range(-20, 20)); } })], { x: p.x, z: p.z }); },
  /* 吹蒲公英 */
  blow(p) { const at = this.beside(p.x, p.z, 14); this.run([this.go(...at), this.act(1.9, { kneel: 1, graze: 0.5 }, { face: [p.x, p.z], at: 0.45, do: () => { const a = this.c.a; snd('huff', this.c); p.om += 40 * Math.cos(a); for (const q of World.flowers) if (q.kind === 'dandelion' && Math.hypot(q.x - p.x, q.z - p.z) < 26) { q.puff = 1; for (let i = 0; i < 5; i++) spawnSeed(q.x + q.th / q.p0, q.H * 0.85 / q.p0, q.z, Math.cos(a) * R.range(20, 60), R.range(8, 26)); } } })], { x: p.x, z: p.z }); },
  doing() { const p = this.plan[0], c = this.c; if (this.inside) return Room.doing(); if (c.sleep) return '睡著了'; if (p && p.k === 'sit') return '坐著休息'; if (p && p.k === 'go') return c.dash ? '跑步中' : '散步中'; return Home.floor(c.x, c.z) > 1 ? '站在門廊上' : '看著森林'; },
  /* 兩手扶著樹幹搖一搖 */
  shakeTree(t) {
    const w = trunkR(t, 4), r = w + 12, at = this.beside(t.x, t.z + 2, r, 0.5); this.run([this.go(...at), this.act(1.8, { reach: 1 }, { face: [t.x, t.z], both: 1, hand: () => { const s = this.plan[0]?.t > 0.4 ? Math.sin(this.c.t * 24) * 1.1 : 0, [X, Z] = Body.rim(this.c, t.x, t.z, w + 0.5 - s); return [X, 33, Z]; }, at: 0.35, do: () => {
      snd('thump', this.c, false); snd('rustle', this.c, 1); let n = 0; for (const p of t.parts || []) if (p.kind === 'cluster') { rustle(p, 0.9); if (n++ < 6) dropLeaf(p.x + R.range(-0.3, 0.3) * p.W / p.p0, hOf(p.z, p.up - 6), p.z + 2, R.int(0, 3)); }
      for (let i = 0; i < 3; i++) later(R.range(0.3, 1.1), () => { const a = R.range(0.2, 2.9), d = r + R.range(2, 22); if (Zoo.food.length < 26) Zoo.food.push({ x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, h: R.range(90, 130), vx: 0, vz: 0, vh: 0, k: 'nut', t: 0, wet: false, by: null }); }); for (const c of Zoo.list) if (c.kind === 'bird' && !c.hid && Math.hypot(c.x - t.x, c.z - t.z) < 90) c.fear = 1.2;
    } }), this.act(1, { look: 0.9 }, { face: [t.x, t.z] })], { x: at[0], z: at[1] });
  },
  /* 附近值得看一眼的動物；A 是可以轉頭看到的範圍 */
  near(r = 190, A = PI) { const c = this.c, L = Zoo.list.filter((o) => o !== c && !o.hid && !o.dead && o.kind !== 'koi' && gap2(o, c) < r && Math.abs(angd(Math.atan2(o.z - c.z, o.x - c.x), c.a)) < A); return L.length ? R.pick(L) : null; },

  /* 走過去。o.who 是要走到牠旁邊的動物，raw 是直直走過去（上門廊、靠近椅子） */
  walk(p, dt) {
    const c = this.c, g = c.g; if (!Body.ready(c)) return Body.halt(c, dt); const first = !p.on; p.on = true; if (p.back !== undefined) { c.thru = true; if (Body.retreat(c, 1, p, dt)) { c.thru = false; this.next(); } return; }
    if (first) {
      c.thru = !!p.raw; if (p.who) { p.rT = 0; c.dash = gap2(p.who, c) > 210; } else if (p.raw) { c.path = [[p.x, p.z]]; c.far = Math.hypot(p.x - c.x, p.z - c.z); c.walkT = 0; } else if (Math.hypot(p.x - c.x, p.z - c.z) < 5) return this.next(); else if (!c.go(p.x, p.z)) { this.stop(); UI.toast('那裡走不過去'); return; } if (!p.who) c.dash = p.run ?? c.far > 210;
    }
    if (p.who) { // 走到動物旁邊：牠停在哪裡就跟到哪裡；站在正前方會把牠擋住，要再往旁邊走一步
      const o = p.who; if (o.hid || o.dead || (p.tt = (p.tt || 0) + dt) > 26) { UI.toast(p.tt > 26 ? '牠走遠了' : '牠跑掉了'); this.stop(); return; } const q = o.cell.P.head, D = Math.hypot(q[0], q[2]) * o.size + p.extra, d = gap2(o, c), front = c.z > o.z + 2 && Math.abs(c.x - o.x) < D * 0.72 && (p.tries || 0) < 3; if (d < D + 3 && d > D - 7 && !front) { c.path = null; this.next(); return; }
      if ((p.rT -= dt) < 0 && (!c.path || Math.hypot(o.x - p.x, o.z - p.z) > 7)) { p.rT = 0.5; p.x = o.x; p.z = o.z; const [X, Z] = this.beside(o.x, o.z, D); if (!c.go(X, Z)) { UI.toast('那裡走不過去'); this.stop(); return; } } if (this.mark) { this.mark.x = o.x; this.mark.z = o.z; }
    }
    // 眼睛看著要去的地方，路上偶爾瞄一眼旁邊的動物
    const nx = this.plan[1], f = nx && nx.face && typeof nx.face !== 'number' ? nx.face : null, to = p.who || (f && Math.hypot(p.x - c.x, p.z - c.z) < 70 ? (Array.isArray(f) ? { x: f[0], z: f[1], h: 14 } : f) : null); if ((this.gT = (this.gT ?? 2) - dt) < 0) { this.gl = this.gl ? null : this.near(170, 1.15); this.gT = this.gl ? R.range(0.8, 1.5) : R.range(2.5, 6); } if (!to && this.gl && !this.gl.hid && !c.dash) Body.lookAt(c, 1, this.gl, 0.9); else Body.ahead(c, 1, to);
    // 前面有動物就繞過去；牠佔住了要去的地方又不肯讓，就停在旁邊
    const V = c.dash ? Body.R : Body.V, stuck = c.jam > 0.7 && c.path && c.path.length === 1 && Math.hypot(c.path[0][0] - c.x, c.path[0][1] - c.z) < 34; if (stuck) c.jam = 0;
    const there = stuck || Body.advance(c, 1, dt, V, c.dash ? 6 : 5, c.dash ? 5 : 7, p.raw ? null : (x, z) => Flesh.skirt(c, x, z)) || c.walkT > 6 + c.far / V * 2.2; if (!there) { if (c.path.length > 1 || Math.hypot(c.path[0][0] - c.x, c.path[0][1] - c.z) > 34) solid(c, dt); return; }
    c.path = null; { c.thru = false; if (p.who) { p.rT = 0; p.x = 1e9; if ((p.tries = (p.tries || 0) + 1) > 6) this.next(); } else this.next(); if (!this.plan.length && !p.keep && CAM.e < 0.5) c.ta = Math.cos(c.a) >= 0 ? 0.55 : PI - 0.55; }
  },
};

/* 過一會兒再做的事（跟著場景時間走，畫面停住就一起停） */
const Later = [];
const later = (s, fn) => Later.push({ t: World.time + s, fn });

AI.human = (c, dt) => {
  const g = c.g, E = Weather.env, p = Me.plan[0], fix = c.fix; if (Me.inside) return Room.live(c, dt);
  const wet = E.rain > 0.15 || E.snow > 0.15, dim = Eco.night || Eco.storm || Weather.key === 'fog'; g.hood = wet ? 1 : 0; breath(c, dt); c.hid = false;
  const deck = () => Home.floor(c.x, c.z) > 1, land = (f, k, mv) => { const [X, L] = Body.to(c, 1, f.x, f.z); print(c, X, L, 1.9); if (mv > 0.2) snd('step', c, deck() ? 'wood' : 'boot', 0.35 + 0.25 * mv + k * 0.5); if (k > 0.5) dust(c, 1, 0.7); };
  c.st = p ? p.k : 'idle'; c.sleep = false; if (!Me.seat) c.h = approach(c.h, Home.floor(c.x, c.z), 16, dt); if ((c.po.reach || 0) < 0.04 && !(p && p.hand)) { fix.at = null; fix.both = 0; }
  if (!p) { // 沒有事做的時候看看附近的動物；站久了就坐下來
    Me.idle += dt; Body.halt(c, dt); Body.idle(c, 1, dt, () => Me.near(), watch(c)); if (Me.idle > 45 && !wet) Me.sitHere({ auto: true });
  } else if (p.k === 'go') Me.walk(p, dt); else if (p.k === 'act') Body.act(Me, p, c, 1, dt); else if (p.k === 'rise') Body.rise(Me, c, 1, dt);
  else if (p.k === 'sit' && Body.sit(Me, p, c, 1, dt)) {
    Me.mark = null; if (p.auto && wet) return Me.stop(); if (p.t > 30 && Eco.night) c.sleep = true; if (c.sleep) g.nap = 1; else Body.idle(c, 1, dt, () => Me.near(230, 1.3), watch(c), true); if (R() < dt * 0.02) Emote.pop(c, c.sleep ? 'zzz' : 'note');
  }
  if (Me.holdT > 0 && (Me.holdT -= dt) <= 0) fix.hold = null; if (fix.hold && !g.reach) g.carry = 1; g.lamp = dim && !g.reach && !g.wave && !g.cheer && !c.sleep ? 1 : 0;
  if ((c.sp || 0) > 3) push(c, 15 + (g.run || 0) * 8, 2, Math.cos(c.a) * c.v * 0.09); Body.feet(c, 1, dt, land);
};

/* 人站在 (x, z) 時有幾成會被前面的石頭、樹幹、樹叢或小屋擋住 */
const COVER = { static: 1, trunk: 1, log: 1, bush: 1, stump: 1 }, BODY = [[0, 6], [0, 18], [-4, 29], [4, 29], [0, 39], [0, 48]];
function covered(x, z, h = 0, f = 1, g = 1) {
  proj(x, h, z); const p = PR.p, X = PR.x, Y = PR.y, k = p * lerp(1, 0.55, CAM.top), L = []; if (p <= 0 || X < -20 || X > VIEW.W + 20) return 0;
  for (const b of BANDS) if (b.vis && b.i > 3 && b.i < 11 && b.z1 > z) for (const q of b.plants) if (COVER[q.kind] && q.z > z + 2 && q.sy > -900 && q.gr > 0.5 && Math.abs(q.sx - X) < q.ref.w * q.sk + 8 * p) L.push(q);
  let n = 0; for (const [a, u] of BODY) { const sx = X + a * g * p, sy = Y - u * f * k, H = z < Home.z1 && Math.abs(x - Home.dx) < 170 ? Home.hit(sx, sy) : null; if ((H && H.z > z) || L.some((q) => onSprite(q, sx, sy, 0))) n++; } return n / BODY.length;
}
const FLOWER_HUE = { daisy: 'white', butter: 'yellow', star: 'blue', bell: 'violet', cosmos: 'pink', foxglove: 'pink', lavender: 'violet', poppy: 'red', dandelion: 'white', tulip: 'red' };
const flowerOf = (p) => { for (const k in A.flower) if (A.flower[k].includes(p.ref)) return k; return 'daisy'; };

/* ── 動物看到人 ──
   慢慢走近時只有很膽小的會退開；跑起來才會嚇跑附近的動物。混熟以後就不怕了 */
function wary(c, r) {
  const m = Me.c; if (!m || Me.inside || c.kind === 'human' || c.hid || c.duty || c.calm > World.time) return null; const T = Life.trust(c), dx = m.x - c.x, dz = m.z - c.z, d = Math.hypot(dx, dz), fast = m.v > 70 ? 1.25 : m.v > 8 ? 0.36 : 0.16, q = r * fast * (1.15 - T * 1.3) * Life.shy(c); if (d > q) return null; return { x: m.x, z: m.z, me: true };
}

/* ── 暫時放下作息的事：等人走近、讓人摸、求偶、道別 ──
   回傳 true 表示這一刻由這裡接手；正在跳躍、飛行的動物先把動作做完 */
function Duty(c, dt) {
  const d = c.duty, g = c.g; d.t += dt; if (c.hid && d.k !== 'die') { c.duty = null; return false; }
  if (c.kind === 'rabbit' && c.st === 'hop' || c.kind === 'fox' && c.st === 'jump' || c.kind === 'frog' && c.st === 'jump' || c.kind === 'bird' && c.st === 'fly' || c.kind === 'owl' && c.st === 'fly') return false;
  if (c.kind === 'squirrel' && c.mode !== 'ground') return false; if (d.t > (d.max ?? 16)) { relax(c); return false; }
  c.fast = false; c.sleep = false; const o = d.o, face = o && Math.atan2(o.z - c.z, o.x - c.x); if (c.kind !== 'frog' && c.kind !== 'owl' && c.kind !== 'duck') rest(c, dt, 8); else { c.v = 0; if (c.ta !== null && Math.abs(steer(c, c.ta, 4, dt)) < 0.06) c.ta = null; }
  c.h = c.kind === 'duck' ? Pond.H + Pond.h(c.x, c.z) * 1.6 : c.kind === 'frog' || c.kind === 'owl' || c.pc ? c.h : approach(c.h, 0, 12, dt); if (o && c.v < 4 && Math.abs(angd(face, c.a)) > 0.2) c.ta = face; if (c.kind !== 'rabbit') g.mv = clamp((c.v + Math.abs(c.om) * 6) / 20); if (c.kind !== 'rabbit' && c.kind !== 'bird') c.ph = mod(c.ph + (c.v + Math.abs(c.om) * 5) * dt / 16, 1);
  if (d.k === 'wait') { g.look = 0.5; if (c.kind === 'rabbit') g.up = 1; if (c.kind === 'fox') g.sit = 1; if (c.kind === 'deer' || c.kind === 'stag') g.alert = 0.6; }
  else if (d.k === 'pet') {
    const w = Math.sin(d.t * 5.2); c.sleep = d.t > 0.5; if (c.kind === 'deer' || c.kind === 'stag') { g.graze = 0.22 + w * 0.03; g.look = -0.4; c.tailV += Math.sin(d.t * 15) * 40 * dt; } else if (c.kind === 'fox') { g.sit = 1; g.look = 0.7; c.tailV += Math.sin(d.t * 11) * 90 * dt; } else if (c.kind === 'rabbit') g.graze = 0.4 + w * 0.04; else if (c.kind === 'squirrel') { g.look = 0.6; c.tailV += Math.sin(d.t * 9) * 60 * dt; } else if (c.kind === 'hedgehog') g.graze = 0.35; else if (c.kind === 'bird') g.puff = 0.8;
  } else if (d.k === 'nuzzle') { const w = Math.sin(d.t * 3); c.sleep = w > 0.2; if (c.kind === 'deer' || c.kind === 'stag') { g.graze = 0.1; g.yaw = w * 0.5; } else if (c.kind === 'rabbit') g.up = d.t % 2.4 < 1 ? 0.8 : 0; else if (c.kind === 'fox') g.sit = 1; else g.look = w; }
  else if (d.k === 'die') return Life.fadeAway(c, d, dt);
  if (d.tick) d.tick(dt); return true;
}
/* 事情結束，回到原本的作息 */
function relax(c) { c.duty = null; c.sleep = false; c.path = null; c.food = null; c.ta = null; c.v = 0; if (c.kind === 'rabbit') { c.hurry = 0; c.to = null; c.set('idle', 1.4); } else if (c.kind === 'deer' || c.kind === 'stag') { c.fear = 0; c.leave = 0; c.drinkAt = undefined; c.set('idle', 1.6); } else if (c.kind === 'fox') { c.leave = 0; c.rest = 0; c.fix.pitch = 0; c.set('sit', 2.4); } else if (c.kind === 'hedgehog') { c.leave = 0; c.fear = 0; c.set('sniff', 1.4); } else if (c.kind === 'squirrel') { c.q = [['sit', 1.4, 0]]; c.dashed = 0; c.wait = 0; } else if (c.kind === 'bird') { if (!c.pc) { c.h = 0; c.set('ground', 4); } } else if (c.kind === 'duck') c.set('rest', 1.5); }

/* 請某隻動物過來（或到某個地方去）；用牠自己的方式移動 */
function comeTo(c, o, r) {
  if (c.duty) return; const near = r ?? 22 + CELL[c.kind][0] * c.size * 0.5; c.want = true;
  if (c.hid) { if (c.kind === 'rabbit') c.bush = null; c.gone = Math.min(c.gone, R.range(0, 0.6)); c.call = { o, near }; return; } const a = Math.atan2(c.z - o.z, c.x - o.x) + R.range(-0.5, 0.5), [x, z] = clear(o.x + Math.cos(a) * near, o.z + Math.sin(a) * near);
  c.sleep = false; c.leave = 0; c.food = null; c.call = null; if (R() < 0.8) Emote.pop(c, 'ask'); if (c.kind === 'fox') c.stay = Math.max(c.stay || 0, 30);
  if (['rabbit', 'deer', 'stag', 'hedgehog', 'fox'].includes(c.kind) || (c.kind === 'squirrel' && c.mode === 'ground')) sendTo(c, x, z, true);
  else if (c.kind === 'squirrel') { c.path = null; c.dashed = 0; c.wait = 0; c.fix.nut = 0; c.q = c.mode === 'limb' ? [['along', 0.06], ['climb', 0], ['dash', x, z], ['sit', 4, 0]] : [['climb', 0], ['dash', x, z], ['sit', 4, 0]]; }
  else if (c.kind === 'bird') { if (c.pc && c.pc.lim) c.pc.lim.p.om -= 9; c.pc = null; c.tx = x; c.tz = z; c.th = 0; c.leave = 0; c.set('fly'); c.glideT = 0.8; c.gl = false; c.vh = 40; c.ta = null; }
  else if (c.kind === 'duck') { const [ox, oz] = Pond.out(o.x, o.z); let k = 0; while (Pond.e(o.x - ox * k, o.z - oz * k) < 0.18 && k < 200) k += 6; c.tx = o.x - ox * k; c.tz = o.z - oz * k; c.set('swim', 9); }
}

/* ── 心情符號：愛心、音符、問號、睡著的 Z，浮在頭上慢慢飄起 ── */
const Emote = {
  list: [], ref: {},
  init() { const k = { r: [M.love, 0.72], R: [M.love, 0.95], w: [M.mark, 1.05], g: [M.mark, 0.62], d: [M.dark, 0.6], y: [M.fire, 0.62] }; const S = (rows) => PUP.still(rows, k, 3, 6);
    this.ref = { heart: S(['.rr.rr.', 'rRRrrrr', 'rRrrrrr', '.rrrrr.', '..rrr..', '...r...']), note: S(['..www', '..w.w', '..w.w', 'www.w', 'wwwww', '.w.ww']), ask: S(['.www.', 'w..ww', '...ww', '..ww.', '.....', '..ww.']), bang: S(['.yy.', '.yy.', '.yy.', '.yy.', '....', '.yy.']), zzz: S(['www..', '..w..', '.w.ww', 'www.w', '...w.', '...ww']), food: S(['..gg.', '.g...', 'rrrr.', 'rRrrr', 'rrrrr', '.rrr.']) }; },
  pop(c, k) { if (!this.ref[k] || c.hid || c.dead) return; if (this.list.length > 26) this.list.shift(); this.list.push({ c, k, t: 0, life: k === 'heart' ? 1.7 : 1.5, dx: k === 'heart' ? R.range(-7, 7) : R.range(-1, 3), ph: R() * TAU }); },
  tick(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; e.t += dt; if (e.t > e.life || e.c.hid || e.c.dead) this.list.splice(i, 1); } },
  build(b, I) {
    for (const e of this.list) { const c = e.c; if (c.bd !== b || !c.cell) continue; const q = c.cell.P.head, s = c.size || 1; if (!q) continue; proj(c.x + q[0] * s * 0.6, c.h + q[1] * s + (c.kind === 'human' ? 10 : 9 + 5 * s), c.z + q[2] * s); if (PR.p <= 0) continue; const u = e.t / e.life; pushInst(I, Math.floor(PR.x + b.fx + PAD + e.dx + Math.sin(e.ph + e.t * 4) * 1.6), Math.floor(PR.y + b.fy + PAD - 2 - u * 13), 0.985, F_NOSNOW | F_NODAP, this.ref[e.k], 0, 0, 0, 0, 1.2, 0, 0, 0, 0, clamp(e.t * 6) * clamp((1 - u) * 3)); }
  },
};
/* 走路的目標：地上一圈光，上面一個跳動的小箭頭 */
const ARROW = ['..OOO..', '..OYO..', '..OYO..', 'OOOYOOO', 'OYYYYYO', '.OYYYO.', '..OYO..', '...O...'].flatMap((r, y) => [...r].map((c, x) => [x - 3, y - 7, c])).filter((q) => q[2] !== '.');
/* 向下的小箭頭，(x, y) 是尖端；深色描邊讓它在草地、屋頂和雪地上都看得見 */
function drawArrow(g, x, y, a) { const X = Math.floor(x) + 0.5, Y = Math.floor(y) + 0.5; for (const [i, j, c] of ARROW) if (c === 'O') pp(g, X + i, Y + j, 0.5, 0, 0, 0, 0, 0.16, 0.1, 0.05, a * 0.85); else pp(g, X + i, Y + j, 0.5, 0, 0, 0, 0, 1, 0.97 + j * 0.025, 0.7 + j * 0.06, a); }
/* 被樹幹、石頭或小屋擋住時，浮出一圈淡淡的輪廓，隨時找得到在哪裡 */
function outline(c, on) {
  const q = c.vl || (c.vl = { n: 0, to: 0, v: 0 }), P = c.cell && c.cell.P, me = c.kind === 'human'; if (--q.n < 0) { q.n = 6; q.to = on && P && !c.hid && !c.dead && covered(c.x, c.z, c.h, me ? 1 : clamp(P.head[1] * c.size / 42, 0.16, 1.3), me ? 1 : clamp(c.size * CELL[c.kind][0] / 12, 0.6, 2)) > 0.6 ? 1 : 0; } q.v += (q.to - q.v) * 0.12; if (q.v < 0.04 || !on || !P || c.hid) return;
  const [x0, y0, x1, y1] = P.bb, w = P.w, m0 = P.m; proj(c.px, c.h, c.pz); const X = Math.floor(PR.x + PAD + 0.5) - P.ox, Y = Math.floor(PR.y + PAD + 0.5) - P.oy, a = q.v * (0.62 + 0.14 * Math.sin(World.time * 2.6)); for (let y = Math.max(1, y0); y <= y1 && y < P.h - 1; y++) for (let x = Math.max(1, x0); x <= x1 && x < w - 1; x++) { const i = y * w + x; if (!m0[i]) continue; const edge = !m0[i - 1] || !m0[i + 1] || !m0[i - w] || !m0[i + w]; if (edge) pp(G_TOP, X + x + 0.5, Y + y + 0.5, 0.5, 0, 0, 0, 0, 1, 0.9, 0.66, a); else if ((x + y) % 2) pp(G_TOP, X + x + 0.5, Y + y + 0.5, 0.5, 0, 0, 0, 0, 1, 0.62, 0.4, a * 0.3); }
}
window.animalParticles = () => {
  const t = World.time, m = Me.mark, c = Me.c; if (!c) return;
  if (m && !Me.inside && Me.plan.some((p) => p.k === 'go')) { const g = spot3(m.x, m.h ?? 0, m.z, 20); if (g >= 0) { const x = Q.x, y = Q.y, p = Q.p, u = (t * 1.1) % 1; pp(g, x, y, (4 + u * 9) * p, 3, CAM.sr, 0, 0.5, 1, 0.92, 0.6, (1 - u) * 0.9); pp(g, x, y, 5 * p, 5, CAM.sq, 0, 0.7, 1, 0.9, 0.55, 0.45); drawArrow(g, x, y - (8 + Math.abs(Math.sin(t * 5)) * 4) * p, 1); } }
  // 從動物狀態視窗帶鏡頭過去時，在對方頭上標一個箭頭
  const w = Cam.to; if (w && Cam.toHold && Cam.toT < 7 && !Me.inside) { const s = w.size || 1, r = Life.of(w), hd = w.kind !== 'koi' && w.cell && w.cell.P.head, g = hd ? spot3(w.x + hd[0] * s * 0.8, w.h + hd[1] * s + 7 + 5 * s + (r && r.sp === 'deer' && r.s === 'm' ? 10 * s : 0), w.z + hd[2] * s, 40) : spot3(w.x, w.kind === 'koi' ? Pond.H + 5 : 12, w.z, 40); if (g >= 0) drawArrow(g, Q.x, Q.y - Math.abs(Math.sin(t * 5)) * 4, clamp((7 - Cam.toT) * 2)); }
  // 手上的燈
  if (!c.hid && (c.po.lamp || 0) > 0.4 && c.cell.P.lampAt && !Me.inside) { const q = c.cell.P.lampAt, k = c.po.lamp * (0.92 + 0.08 * n1(t * 7, 31)), g = spot3(c.x + q[0], c.h + q[1], c.z + q[2], 40); if (g >= 0) { pp(g, Q.x, Q.y, 13 * Q.p, 1, 0, 0, 1, 1, 0.66, 0.26, 0.2 * k); pp(G_LIGHT, PR.x + PAD, PR.y + PAD, 62 * Q.p, 1, 0, 0, 1, 1, 0.6, 0.24, 0.2 * k); } }
  // 自己、選單正對著的動物、鏡頭正跟著的動物
  outline(c, !Me.inside); const o = Play.who && Play.who !== c ? Play.who : Cam.toHold ? Cam.to : null; if (o && o !== c && o.kind !== 'koi') outline(o, !Me.inside);
  homeParticles();
};
