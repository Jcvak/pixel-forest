/* ───────── 走進水上小屋 ─────────
   點一下小屋，鏡頭走近、屋頂退開，就到了房間裡：左右拖曳看看四周，往下拖是俯看、往上拖是平視。
   點玻璃地板會蹲下來看底下的海；點屋外的木平台或梯子就往海裡跳；點外面、按 Esc 就離開 */
const VIN = { th: [0.16, 1.16], room: { x: 18, y: Villa.D + 8, z: -20, th: 0.6, w: 126 }, glass: { x: 22, y: Villa.D, z: -23, th: 1.1, w: 50 } };
/* 像有重量的鏡頭：從靜止慢慢加速，再慢慢停下，中途改變目標也不會頓一下。o[k] 是位置、v[k] 是速度 */
function glide(o, v, k, to, w, dt) { const x = o[k] - to, a = v[k] || 0, n = a + w * x, e = Math.exp(-w * dt); o[k] = to + (x + n * dt) * e; v[k] = (a - w * n * dt) * e; }
Object.assign(Villa, {
  look: 'room', c: null, g: null, cv: {}, kv: 0, leap: 0,
  /* 可以碰的東西：在造型座標裡占的範圍。at 是名牌掛在哪裡，沒有名字的只是擋住後面 */
  PARTS: [
    { k: 'ladder', b: [-46, -8, 56, -22, 18, 70], thing: '下海的梯子', say: '點一下跳進海裡', at: [-34, 17, 62] },
    { k: 'net0', b: [3, 5, 39, 29, 10, 63], thing: '海上吊床', say: '點一下彈一彈', at: [16, 9, 51] }, { k: 'net1', b: [31, 5, 39, 57, 10, 63], thing: '海上吊床', say: '點一下彈一彈', at: [44, 9, 51] },
    { k: 'glass', b: [8, 12, -34, 36, 15.4, -14], thing: '玻璃地板', say: '點一下往下看', at: [22, 15, -24] }, { k: 'lamp', b: [36, 14, -49, 45, 36, -41], thing: '落地燈', say: '點一下開關燈', at: [40.6, 36, -45] },
    { k: 'tub', b: [46, 14, -41, 66, 24, -21], thing: '浴缸', say: '點一下玩水', at: [56, 24, -31] }, { k: 'pool', b: [4, 6, 2, 74, 14.6, 28], thing: '無邊際泳池', say: '點一下踢踢水', at: [39, 14, 14] },
    { k: 'swing', b: [-80, 17, -28, -52, 28, -14], thing: '鞦韆沙發', say: '點一下盪一盪', at: [-66, 28, -20] }, { k: 'day', b: [104, 14, -27, 130, 25, -5], thing: '吊著的躺床', say: '點一下盪一盪', at: [117, 26, -16] },
    { k: '', b: [-30, 14, -50, -4, 24, -17] }, { k: '', b: [9, 14, -49, 35, 25, -38] }, { k: '', b: [-35, 14, -52, 71, 44, -48] }, { k: '', b: [-93, 3, -54, 93, 14, 29] }, { k: '', b: [-63, 2, 27, 1, 13, 64] }, { k: '', b: [96, 8, -38, 138, 13, 6] }, { k: '', b: [-93, 40, -41, -39, 73, 13], roof: true }, { k: '', b: [-45, 42, -62, 81, 81, 6], roof: true }, { k: '', b: [-34, 14, -50, 70, 44, -5], shell: true }, { k: '', b: [96, 12, -38, 138, 52, 6], shell: true }, { k: '', b: [-84, 14, -32, -48, 41, 4], shell: true },
  ],
  /* 畫面上的一點打到小屋的哪裡 */
  hit(sx, sy) {
    if (CAM.dep > 0 || !Life.seen(this.at[0], 30, this.at[1], 220 + 230 * this.K)) return null; const r = rayAt(sx, sy), c = Math.cos(this.yaw), s = Math.sin(this.yaw), K = this.K, X = CAM.px - this.at[0], Z = CAM.z - this.at[1], o = [(X * c + Z * s) / K, CAM.y / K, (-X * s + Z * c) / K], d = [(r[0] * c + r[2] * s) / K, r[1] / K, (-r[0] * s + r[2] * c) / K], inn = this.k > 0.5; let best = null, bt = 1e9;
    for (const p of this.PARTS) { if (inn && (p.shell || p.roof)) continue; let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { const lo = (p.b[i] - o[i]) / d[i], hi = (p.b[i + 3] - o[i]) / d[i]; a = Math.max(a, Math.min(lo, hi)); b = Math.min(b, Math.max(lo, hi)); } if (a < b && a > 0 && a < bt) { bt = a; best = p; } } this.hz = o[2] + d[2] * bt; return best;
  },
  /* 給滑鼠用：這裡有什麼、按下去會怎樣 */
  probe(sx, sy) {
    const p = this.hit(sx, sy); if (!p) return this.on ? { villa: 'out' } : null; const inn = this.on, tag = (thing, say, at) => { const w = this.w(...at); return { villa: p.k || 'body', thing, say, x: w[0], y: w[1], z: w[2], up: 4 }; };
    if (!inn) return p.k === 'ladder' ? tag(p.thing, p.say, p.at) : { ...tag('水上小屋', '點一下進去看看', [18, 80, -28]), villa: 'enter' };
    if (p.k === 'glass' && this.look === 'glass') return tag(p.thing, '點一下站起來', [22, 15, -36]);
    if (!p.k && this.hz > -3) return { ...tag('木平台', '點一下跳進海裡', p.b[2] > 20 ? [-34, 15, 46] : [-16, 24, 12]), villa: 'ladder' }; return p.k ? tag(p.thing, p.say, p.at) : { villa: 'body' };
  },
  tap(k) {
    const spray = (x, y, z, n, w, d) => { for (let i = 0; i < n; i++) { const p = this.w(x + R.range(-w, w), y, z + R.range(-d, d)); Fx.add(p[0], p[1], p[2], R.range(-9, 9), R.range(14, 34), R.range(-7, 7), R.range(0.35, 0.62), M.foam, 0, R.range(0.5, 1), 0.8, { g: 96, k: R.range(-0.1, 0.1) }); } }, snd = (s, x, y, z, v) => { const p = this.w(x, y, z); Sound.at(s, p[0], p[1], p[2], v); };
    if (k === 'enter') return this.enter(); if (k === 'out') return this.leave(); if (k === 'ladder') return this.jump();
    if (k === 'glass') { this.aimAt(this.look === 'glass' ? 'room' : 'glass'); if (this.look === 'glass') for (let i = 0; i < 9; i++) later(0.5 + i * 0.22, () => { const p = this.w(R.range(10, 34), -2, R.range(-32, -16)); Food.add(p[0], -3, p[2], 'feed', R.range(1, 1.6)); }); return; }
    if (k === 'lamp') { this.lampT = this.lit > 0.5 ? 0 : 1; snd('tick', 40, 30, -45, 0.5); } else if (k === 'swing') this.swing = 1; else if (k === 'day') this.swing2 = 1; else if (k === 'net0') this.bounce[0] = 1; else if (k === 'net1') this.bounce[1] = 1; else if (k === 'tub') { spray(56, 21, -31, 22, 5, 5); snd('drop', 56, 20, -31, 0.8); } else if (k === 'pool') { spray(R.range(18, 60), 13, R.range(8, 20), 34, 6, 4); snd('splash', 40, 13, 14, 0.35); }
  },
  /* 要退多遠，畫面才放得下這麼寬 */
  far() { return clamp(this.g.w * this.K * CAM.f / VIEW.W, 72 * this.K, 350 * this.K); },
  /* 看著房間的哪裡 */
  aimAt(k) { this.look = k; this.g = { ...VIN[k] }; this.g.d = this.far(); if (!this.c) { this.c = { ...this.g }; this.cv = {}; } },
  enter() { if (this.on || CAM.q < 0 || !Land.lead()) return; this.on = true; this.leap = 0; this.aimAt('room'); this.cx = {}; Cam.release(); Cam.touch(); Cam.goal = null; Cam.v = Cam.qv = 0; Cam.goalX = clamp(this.at[0], XL, XR); UI.unhint(UI.hintK); UI.told.dive = false; Sign.show('水上小屋', '踩在海上的茅草屋', 'villa', 4.2, 'villa'); if (!UI.told.villa) later(1.6, () => { if (this.on) UI.hint('villa', COARSE.matches ? '點玻璃地板看海底，點木平台跳下海，點外面離開' : '點玻璃地板看海底，點木平台跳下海，點外面或按 Esc 離開', 8); }); },
  leave() { if (!this.on) return; this.on = false; Cam.goalX = Cam.goal = null; Cam.touch(); UI.unhint('villa'); if (Sign.place === 'villa') Sign.away(); },
  /* 直接回到原本的鏡頭，不慢慢退（換到森林那邊時用） */
  quit() { this.on = false; this.k = this.kv = 0; this.leap = 0; this.c = null; },
  /* 從平台跳下去：一朵水花，鏡頭跟著沉進小屋前面的海裡 */
  jump() {
    const p = this.w(-34, 0, 74), x = clamp(Math.max(this.w(34, 0, 0)[0], diveX(-118)), XL, XR); Fx.splash(p[0], p[2], 1.5); later(0.12, () => Fx.splash(p[0] + 4, p[2] + 2, 0.7)); later(0.3, () => Fx.bubbles(p[0], -16, p[2], 26, 9, 1.1)); UI.unhint('villa'); if (Sign.place === 'villa') Sign.away(); Cam.release(); Cam.touch(); UI.did('dive', 'dived');
    if (this.on && this.k > 0.9) { this.on = false; Cam.x = x; Cam.q = 0; Cam.goal = Cam.goalX = null; Cam.v = Cam.qv = 0; this.leap = 1; } else { this.on = false; Cam.to(-118, x); }
  },
  drag(dx, dy) { const g = this.g, w = this.K; g.x = clamp(g.x - dx * CAM.unit / w, -78, 122); g.th = clamp(g.th + dy, ...VIN.th); if (this.look === 'glass' && (Math.abs(g.x - 22) > 16 || g.th < 0.8)) { const q = { x: g.x, th: g.th }; this.aimAt('room'); Object.assign(this.g, q); } },
  /* 進出的快慢，和屋裡的鏡頭 */
  visit(dt) {
    const still = REDUCED.matches, c = this.c, g = this.g; if (this.on) { if (Cam.keys) this.drag(-Cam.keys * dt * 70 * this.K / CAM.unit, 0); if (Cam.qkeys) this.drag(0, Cam.qkeys * dt * 0.8); }
    const ready = this.k > 0 || Land.clear() || Cam.goalX === null; this.kv = approach(this.kv, (this.on ? (ready ? 1 : 0) : -1) * (still ? 9 : this.leap ? 0.95 : 0.76), still ? 60 : 9, dt); this.k = clamp(this.k + this.kv * dt); if (this.k === 0 && !this.on || this.k === 1) this.kv = 0; if (c) { if (this.look === 'room') { const t = sstep(0.55, 0.24, g.th), o = VIN.room; g.y = lerp(o.y, 16, t); g.z = lerp(o.z, 2, t); g.w = o.w * lerp(1, 1.14, t); } g.d = this.far(); } /* 越接近平視越往外站，看得到平台下的吊床 */ if (c) for (const q of ['x', 'y', 'z', 'th', 'd']) glide(c, this.cv, q, g[q], still ? 60 : Cam.drag ? 26 : 5.4, dt);
    if (this.k <= 0 && !this.on) { this.c = null; if (this.leap) { this.leap = 0; Cam.to(-118, Cam.x); Fx.bubbles(Cam.x - 20, -30, -20, 34, 60, 1.2); } }
  },
  /* 把鏡頭從原本的位置帶到屋裡。D 是原本的注視點與距離 */
  aim(px, py, pz, dist) {
    const C = CAM, c = this.c, k = this.k, s = k * k * k * (k * (k * 6 - 15) + 10), t = this.w(c.x, c.y, c.z), D = Math.exp(lerp(Math.log(dist), Math.log(c.d), s)), th = lerp(C.th, c.th, s); C.th = th; C.s = Math.sin(th); C.c = Math.cos(th); C.dist = D; C.unit = D / FOC * SEAV.wide;
    const x = lerp(px, t[0], s), y = lerp(py, t[1], s), z = lerp(pz, t[2], s), sx = Math.floor(x / C.unit) * C.unit; C.rx = (x - sx) / C.unit; C.px = sx; C.hx = Math.max(sx, XG); C.y = y + D * C.s; C.z = z + D * C.c; const yc = lerp(C.yc + C.ry, VIEW.H * 0.52, s); C.yc = Math.round(yc); C.ry = 0; C.e = lerp(C.e, 0.55, s); C.g = lerp(C.g, 40, s); C.zg = C.z - C.g * C.c; C.dep = 0;
  },
});
