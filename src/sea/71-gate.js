/* ───────── 進出場 ─────────
   這片海不是把所有的魚都養在裡面。除了幾隻定居的，其餘都是過客：從最右邊的大海游進來，在這一帶逗留一陣子，再從右邊離開。
   每一種有自己的稀有程度，越稀有的越少來；很久沒露面的，機會會慢慢變大，所以再稀有的也等得到 */
const Gate = {
  EDGE: 1840, // 世界最右邊
  /* 每一種：[多常見, 佔掉多少熱鬧, 逗留最短秒數, 最長秒數, 一次最少幾隻, 最多幾隻] */
  BOOK: {
    // 常見
    fusilier: [7, 1, 55, 95], puffer: [7, 0.4, 60, 110, 1, 3], snapper: [5.4, 0.8, 55, 95], sardine: [4.6, 1, 55, 95], moonJelly: [4.6, 0.5, 80, 140, 2, 4],
    // 普通
    shark: [6.4, 1, 50, 90], turtle: [5.6, 0.8, 55, 95], eagle: [5, 1, 45, 80], gt: [4.4, 1, 40, 70], barracuda: [4, 1, 50, 85], tang: [4, 0.6, 45, 75], batfish: [3.6, 0.6, 55, 90], sweetlips: [3.4, 0.6, 55, 90], tuna: [3.6, 1.3, 28, 50], flying: [3.6, 0.5, 40, 70], squid: [3, 0.8, 45, 75], mahi: [3, 0.8, 32, 56],
    // 少見
    manta: [4.6, 1, 50, 90], thresher: [4, 1, 50, 90], napoleon: [3.8, 0.8, 60, 100], hammer: [3.2, 1.6, 45, 80], dolphin: [3.4, 1.4, 32, 60], comb: [2.4, 0.4, 80, 140, 1, 3], idol: [2.2, 0.3, 45, 75, 2, 3], butterfly: [2.2, 0.3, 45, 75, 2, 4], parrot: [2, 0.4, 45, 75, 1, 2],
    // 稀有
    whaleShark: [2.6, 1.4, 75, 120], mola: [1.6, 0.9, 65, 110],
  },
  FAV: new Set(['whaleShark', 'thresher', 'shark', 'puffer']), // 這幾種隔太久沒來時，機會漲得比較多
  EATERS: ['fusilier', 'snapper', 'sardine', 'tang', 'batfish', 'sweetlips', 'puffer', 'idol', 'butterfly', 'parrot'], // 會吃飼料的
  guests: [], last: {}, count: {}, t: 0.5, beat: 0, quick: 3, cx: 0, cy: 0, lx: 0, ly: 0, vx: 0, vy: 0, lured: 0, next: null, hold: 0, old: null, on: true,
  burst: 3, max: 5.2, gap: [1.5, 4.5], keepR: 330, near: 1e9, swift: 0.25, ahead: 1, // 換到新地方時先補幾組、最多容得下多熱鬧、兩組之間隔幾秒

  /* 還在外海、可以進場的 */
  idle(k) { const P = Life.pool.filter((s) => s.k === k); if (P.length) { const Q = P.filter((s) => !Life.schools.includes(s)), s = Q.length ? R.pick(Q) : null; return s && { s, L: s.m, S: s.S }; } const L = (Life.by[k] || []).filter((f) => f.dead && !f.den && !f.host && f.back >= 1e9); return L.length ? { s: null, L, S: SPEC[k] } : null; },
  /* 現在看的這個深度適不適合牠：0 完全不適合，1 剛好 */
  fit(S, x = CAM.fx, y = Life.look) {
    const top = y > -40 && CAM.y > -30, g = Sea.ground(x + (top ? 330 : 170), 0); if (S.bed && (top || Sea.ground(x, 0) < y - 150)) return 0;
    const hi = Math.min(S.y[0], y + 105), lo = Math.max(S.y[1], y - 105, g + Math.min(S.r, 60) * 0.7 + 14); return clamp((hi - lo) / Math.min(90, S.y[0] - S.y[1]));
  },
  /* 沒有人看得到海的時候，直接擺在該在的地方 */
  veil() { return CAM.away; },
  /* 現在有多熱鬧。鏡頭已經離開、留在別處的不算 */
  load(x = CAM.fx) { let n = 0; for (const u of this.guests) if (!this.gone(u) && Math.abs((u.s || u.L[0]).x - x) < Life.half(0) * (1 + this.near)) n += u.c * (u.leave ? 0.5 : 1); return n; },
  gone(u) { const g = u.s || u.L[0]; return u.lost > 0.3 && (Math.abs(g.x - CAM.fx) > Life.half(g.z) + (this.veil() ? 90 : this.keepR) || Math.abs(g.y - Life.look) > 330); },
  /* 熱鬧的程度自己慢慢起伏：有時清靜，有時一次來兩三組。畫面裡已經有定居的大傢伙（魟魚、石斑）、或是畫面比較窄的時候，過客就少一點 */
  aim() { return (3 + 0.9 * n1(World.time / 41, 8) - Math.min(0.75, Life.local * 0.3) - (CAM.fx < 160 && CAM.y > -40 ? 0.3 : 0)) * clamp(0.4 + VIEW.W / 760, 0.66, 1.2); },
  /* 依稀有程度抽下一位 */
  pick(only, x, y) {
    const now = World.time, L = []; let sum = 0; for (const k in this.BOOK) {
      const w = this.BOOK[k][0]; if (only && !only.includes(k)) continue; const g = this.idle(k); if (!g) continue; const f = this.fit(g.S, x, y); if (f < 0.2) continue; const age = now - (this.last[k] ??= now - (this.FAV.has(k) ? 170 : R.range(0, 160))), cap = this.FAV.has(k) ? 6 : 2.4;
      let p = w * f * Math.min(cap, 0.25 + age / 80); if (this.guests.some((u) => u.k === k)) p *= 0.08; L.push([k, p]); sum += p;
    } let r = R() * sum; for (const [k, p] of L) if ((r -= p) <= 0) return k; return L.length ? L[L.length - 1][0] : null;
  },
  /* 先擺好的時候，從那裡往兩邊散開多遠。人還在森林裡時散得開一點，不管走到海邊的哪裡停下來都有魚 */
  reach(z) { return this.ahead * (CAM.away ? Math.max(320, 1.25 * Life.half(z)) : Life.half(z)); },
  /* 進場的位置：畫面右緣外面一點點。鏡頭正在快速移動時，改放在它要去的地方，趁還沒看到先擺好 */
  spot(S, r, o) {
    for (let i = 0; i < 30; i++) {
      const z = o.Z ? R.range(...o.Z) : lane(S), at = o.at, y = clamp(at ? at[1] + R.range(-90, 90) : (o.y ?? Life.look) + R.range(-80, 80), S.y[1], S.y[0]), x = at ? at[0] + R.range(-0.6, 1) * this.reach(z) : CAM.fx + Life.half(z) + r + 16 + i * 5; if (x > this.EDGE + r || (!o.any && Life.seen(x, y, z, r))) continue;
      if (Sea.dist(x, y, z) < (S.clear || Math.min(S.r, 90) * 0.7 + 14)) continue; return [x, y, z];
    } return null;
  },
  enter(k, o = {}) {
    const g = this.idle(k); if (!g) return null; const B = this.BOOK[k] || [1, 1, 40, 60], now = World.time, S = g.S, far = SPEC[k].far && !o.near && R() < 0.26; if (far) o = { ...o, Z: [-340, -200] }; // 大型的偶爾從遠處經過，只看得到淡淡的影子
    let L = g.L, s = g.s; const r = s ? Math.max(s.L, s.Rb) : L[0].mo.r * (S.sc ?? 1), p = this.spot(S, r, o); if (!p) return null; const d = p[0] > CAM.fx ? -1 : 1, Z = o.Z || null;
    if (s) { Object.assign(s, { x: p[0], y: p[1], z: p[2], yaw: d < 0 ? PI : 0, pitch: 0, w: 0, v: S.v, dir: d, ball: 0, alarm: 0, tgt: null, leave: false, Z, hun: R() * 0.7, tx: CAM.fx + d * R.range(60, 200), ty: p[1], tz: p[2], tt: 14 }); Life.schools.push(s); for (const m of L) { s.slot(m, _t); Life.place(m, _t[0], Math.min(-5, _t[1]), _t[2]); m.yaw = s.yaw; } }
    else { L = L.slice(0, R.int(B[4] || 1, B[5] || 1)); L.forEach((f, i) => { const q = i ? this.spot(S, r, { ...o, y: p[1] }) || [p[0] + i * 40, p[1], p[2]] : p; Life.place(f, ...q); f.Z = Z; f.dir = d; f.tx = CAM.fx + d * R.range(30, 190); f.tz = q[2]; f.tt = 16; f.enter = o.at ? 0 : S.v < 20 ? R.range(5, 16) : 3; f.lead = i && S.bed ? L[0] : null; }); const M = Life.list.filter((q) => q.host === L[0]); for (const q of M) Life.place(q, L[0].x, L[0].y, L[0].z); L = L.concat(M); }
    const u = { k, s, L, c: B[1] * (far ? 0.55 : 1), until: now + R.range(B[2], B[3]), lost: 0, leave: false, born: now }; this.guests.push(u); this.last[k] = now - (far ? 60 : 0); this.count[k] = (this.count[k] || 0) + 1; return u;
  },
  /* 在場的那一組（正要離開的也算） */
  have(k) { return this.guests.find((u) => u.k === k && u.L.some((f) => !f.dead)); },
  /* 導演或食物的味道要牠來：在場的就請牠靠過來，不在的就從右邊進場。fresh 為假時只問在場的 */
  call(k, y = null, fresh = true) {
    let u = this.have(k); if (!u) { u = fresh && this.enter(k, { y, near: true }); return u ? u.s || u.L[0] : null; }
    const g = u.s || u.L.find((f) => !f.dead); if (u.leave && g.x > CAM.fx + 200) return null; this.keep(u); if (g.st || g.tgt) return g; g.Z = null; if (hyp(g.x - CAM.fx, (g.y - Life.look) * 1.4) > 240) { g.tx = CAM.fx + R.range(-90, 90); g.ty = clamp((y ?? Life.look) + R.range(-40, 40), g.S.y[1], g.S.y[0]); g.tz = clamp(60, ...g.S.z); g.tt = 14; } return g;
  },
  keep(u) { u.until = Math.max(u.until, World.time + 30); if (!u.leave) return; u.leave = false; if (u.s) { u.s.leave = false; u.s.tt = 0; } for (const f of u.L) { f.leave = false; f.tt = 0; f.cool = R.range(4, 12); f.fd = f.sn = f.lp = f.air = undefined; } },
  /* 撒了飼料：附近沒有會吃的，過一會兒就有誰聞香從右邊游過來 */
  lure(x, y) { if (World.time < this.lured) return; this.lured = World.time + 14; for (const k of this.EATERS) { const u = this.have(k); if (u && !u.leave) { const g = u.s || u.L[0]; this.keep(u); if (!g.st) { g.tx = x; g.ty = clamp(y, g.S.y[1], g.S.y[0]); g.tt = 12; } return; } } const k = this.pick(this.EATERS), u = k && this.enter(k, { y, near: true }); if (u) { const g = u.s || u.L[0]; g.tx = x; g.ty = clamp(y - 6, g.S.y[1], g.S.y[0]); g.tt = 14; for (const f of u.L) f.enter = 9; } },
  /* 該走了：往右邊的大海游，路上不再分心 */
  leave(u) { u.leave = true; if (u.s) { u.s.leave = true; u.s.tt = 0; u.s.tgt = null; } for (const f of u.L) { f.leave = true; f.tt = f.enter = f.sent = 0; f.hun = 0; f.cool = 99; f.fd = f.sn = f.lp = f.air = 99; } },
  retire(i) { const u = this.guests.splice(i, 1)[0]; if (u.s) { const j = Life.schools.indexOf(u.s); if (j >= 0) Life.schools.splice(j, 1); } for (const f of u.L) { f.dead = true; f.back = 1e9; f.st = ''; f.prey = null; f.ok = f.leave = false; f.fd = f.sn = f.lp = f.air = undefined; } },
  /* 照看在場的每一組：時間到了請牠離開，離開畫面之後就不再計算 */
  tend(e) {
    const now = World.time, star = Cam.follow || Cam.who; let old = null; for (let i = 0; i < this.guests.length; i++) {
      const u = this.guests[i]; let ok = false, n = 0, busy = !!(u.s && (u.s.tgt || u.s.alarm > 0)); for (const f of u.L) if (!f.dead) { n++; if (f.ok) ok = true; if (f.st && f.st !== 'sun') busy = true; } if (!n) { this.retire(i--); continue; }
      u.lost = ok || CAM.away && Math.abs((u.s || u.L[0]).x - CAM.fx) < this.reach(0) + 90 ? 0 : u.lost + e; if (star && u.L.includes(star)) { this.keep(u); u.lost = 0; continue; } const x = (u.s || u.L[0]).x;
      if (u.leave ? u.lost > (x > CAM.fx ? 0.7 : 5) : u.lost > (this.gone(u) ? 3 : 15)) { this.retire(i--); continue; } if (!u.leave && !busy) { if (now > u.until) this.leave(u); else if (now - u.born > 25 && (!old || u.born < old.born)) old = u; }
    } this.old = old; if (old && this.load() > this.max) this.leave(old); // 一時來太多，先請待得最久的離開
  },
  /* 鏡頭跑遠了：留在後頭、已經看不到的直接收起來，前面才有魚可以擺 */
  drop(x, d) { for (let i = this.guests.length - 1; i >= 0; i--) { const u = this.guests[i]; if (Math.abs((u.s || u.L[0]).x - x) > d && !u.L.some((f) => f.ok)) this.retire(i); } },
  step(dt) {
    if ((this.beat -= dt) < 0) { this.beat = 0.4; this.tend(0.4); } if (!this.on) return;
    // 鏡頭移動的時候，先算好再過一會兒會到哪裡，在那裡擺好幾組，才不會游到哪裡都空蕩蕩
    const W = Life.half(0), far = Math.abs(CAM.hx - this.lx) > 160, v = dt * 3; this.vx += (far ? -this.vx : (CAM.hx - this.lx) / dt - this.vx) * Math.min(1, v); this.vy += (far ? -this.vy : (CAM.y - this.ly) / dt - this.vy) * Math.min(1, v); this.lx = CAM.hx; this.ly = CAM.y;
    const go = Cam.goal !== null && Cam.goalX !== null, gy = go ? Cam.goal + EYE : clamp(CAM.y + this.vy * 1.7, QMIN + EYE, 400), run = clamp(this.vx * 1.7, -1.7 * W, 1.7 * W), low = CAM.lead > 0 ? CAM.fx : XG, gx = clamp(Math.max(go ? Cam.goalX : CAM.hx + run, gy < EYE - 1 ? diveX(gy - EYE) : low), XG, XR); // 最多只看到下一個畫面那麼遠，滾得再快也會補在停下來看得到的地方
    if (hyp(gx - this.cx, gy - this.cy) > Math.min(210, W)) { this.cx = gx; this.cy = gy; this.quick = this.burst; this.next = null; this.t = Math.min(this.t, 0.1); if (this.near < 1e9) this.drop(gx, 2 * W + 300); else if (CAM.lead > 0) this.drop(gx, W + 120); }
    if ((this.t -= dt) > 0) return;
    // 先抽好下一位是誰，再等到有空位才放牠進來；不然佔位小的會一直插隊，大型的永遠排不進來
    const veil = this.veil(), ahead = veil || this.quick > 0 && (this.first || hyp(gx - CAM.hx, gy - CAM.y) > 90), px = ahead ? gx : CAM.fx, py = ahead ? Math.min(gy, -40) : Life.look, k = this.next ??= this.pick(null, px, py), g = k && this.idle(k); if (!g || this.fit(g.S, px, py) < 0.2) { this.next = null; this.t = k ? 0.2 : 1.5; return; }
    if (this.aim() - this.load(ahead ? gx : CAM.fx) < this.BOOK[k][1] * 0.6) { this.t = 1; if (++this.hold > 12 && this.old && !this.old.leave) { this.leave(this.old); this.hold = 0; } return; }
    const at = ahead ? { at: [px, py], any: this.first || veil } : null, u = at && this.enter(k, at) || this.enter(k); if (!u) { this.t = 0.7; if (++this.hold > 8) this.next = null; return; }
    this.next = null; this.hold = 0; if (this.quick > 0) this.quick--; this.t = this.quick > 0 || veil ? (Math.abs(this.vx) > 300 ? 0 : this.swift) : R.range(...this.gap);
  },
  /* 開場：先安排幾組已經在這附近的 */
  open() { this.first = true; this.quick = this.burst; this.cx = CAM.fx; this.cy = CAM.y; for (let i = 0; i < this.burst * 2 && this.quick > 0; i++) { this.t = 0; this.step(0.01); } this.first = false; },
};
/* 挑一個前後位置：大多在前面看得清楚，偶爾在後面一點 */
const lane = (S) => { const [a, b] = S.z, m = clamp(0, a, b); return R() < 0.72 ? lerp(m, b, R()) : lerp(a, m, R()); };
