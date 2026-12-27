/* ───────── 淺海的住戶與後排的魚群 ───────── */
/* 黑鰭礁鯊：貼著水面沿岸邊來回巡，偶爾衝進小魚群裡 */
function shoreSharks(f, dt) {
  const S = f.S; f.jaw = 0; if (f.st === 'hunt') return hunting(f, dt); f.hun += dt * S.hungry; f.cool -= dt; if (f.hun > 1 && f.cool < 0 && f.id % 30 === Life.frame % 30) { const p = Life.prey(f, S.sight); if (p) { f.prey = p; f.st = 'hunt'; f.ht = 0; f.eaten = 0; f.over = 0; return; } }
  f.way ??= R.sign(); if ((f.tt -= dt) < 0 || hyp(f.tx - f.x, f.tz - f.z) < 24) { let z = f.z + f.way * R.range(60, 130); if (z < S.z[0] + 20 || z > S.z[1] - 10) { f.way = -f.way; z = f.z + f.way * 90; } f.tz = z; f.tx = Sea.coast(z) + R.range(58, 128); f.tt = R.range(4, 9); }
  const g = Sea.ground(f.x, f.z); cruise(f, f.tx - f.x, clamp(g * 0.42, -26, -12) - f.y, f.tz - f.z, S.v * (0.85 + 0.35 * n1(f.t * 0.2 + f.s)), dt);
}
/* 護士鯊：白天趴在沙地上打盹，隔一陣子才換個地方；天黑之後就到處找東西吃 */
function nurseSharks(f, dt) {
  const S = f.S, D = f.den, night = Weather.env.stars > 0.5; if (f.st === 'rest') { f.v = 0; f.w = 0; f.a.amp = approach(f.a.amp, 0.07, 2, dt); f.a.turn = approach(f.a.turn, 0.25 * Math.sign(n1(f.s, 2)), 1, dt); f.a.ph += dt * 1.1; settle(f, 4.6 * f.sc, dt); f.say = '趴在沙地上打盹'; if ((f.tt -= dt * (night ? 5 : 1)) < 0 || (Poke.t > 0 && hyp(Poke.x - f.x, Poke.y - f.y) < 60)) { f.st = ''; f.set = false; f.sp = null; Fx.sand(f.x, f.y - 3, f.z, 14, 12); } return; }
  if (!f.sp) { for (let i = 0; i < 8; i++) { f.sp = Spots.near(Spots.flat, D[0], D[1], D[2], 0, D[3]); if (hyp(f.sp.x - f.x, f.sp.z - f.z) > 60) break; } f.gd = 0; } const p = f.sp, d = hyp(p.x - f.x, p.z - f.z); f.say = night ? '出來找東西吃' : S.say;
  if (d > 44 && !f.gd) return cruise(f, p.x - f.x, Math.max(p.y, Sea.ground(f.x, f.z)) + 24 - f.y, p.z - f.z, S.v, dt); f.gd = 1; if (dart(f, p.x, p.y + 5 * f.sc, p.z, 15, dt, 1.2) < 7) { f.st = 'rest'; f.tt = R.range(26, 60); Fx.sand(f.x, f.y - 3, f.z, 16, 14); }
}
/* 蘇眉：悠哉地晃過來，停下來轉著眼睛打量你 */
function napoleons(f, dt) { f.lk = (f.lk ?? R.range(8, 22)) - dt; if (f.lk < 0 && !f.leave && f.ok) { f.say = '停下來打量你'; const a = Math.cos(f.yaw) > 0 ? 0.9 : PI - 0.9; cruise(f, Math.cos(a), Math.sin(f.t) * 0.1, Math.sin(a), f.S.v * 0.35, dt, 1.4); if (f.lk < -5) { f.lk = R.range(24, 46); f.say = f.S.say; f.tt = 0; } return; } if (!f.leave && snack(f, dt, 170)) return; f.say = f.S.say; wander(f, dt); }

function defineCoast() {
  const A = (k, name, o) => spec(k, { name, ...o }), few = { turn: 3, beat: 7, top: 8, brain: schooling };
  A('blacktip', '黑鰭礁鯊', { sc: 0.74, v: 27, vm: 170, turn: 1.7, acc: 2.4, r: 13, y: [-10, -200], z: [-310, 130], beat: 5, lean: 0.35, bend: 0.8, sight: 150, fright: 64, bite: 11, stam: 4, meal: 0.4, hungry: 0.012, top: 11, eats: ['silverside'], say: '沿著岸邊巡游', full: '吃飽了，慢慢游', back: [40, 70], brain: (f, dt) => (f.den ? shoreSharks(f, dt) : wander(f, dt)) });
  A('nurse', '護士鯊', { sc: 0.80, v: 20, vm: 70, turn: 1.1, acc: 1, r: 22, y: [-30, -260], z: [-220, 118], beat: 3.4, lean: 0.2, bend: 0.8, fright: 30, top: 24, say: '貼著海床慢慢游', brain: nurseSharks });
  A('eagle', '斑點鷹魟', { sc: 0.92, v: 34, vm: 110, turn: 1, acc: 1.2, r: 24, y: [-26, -300], z: [-30, 112], beat: 2.9, lean: 0.7, mp: 0.5, far: true, top: 30, say: '排成一隊滑翔', brain: pack });
  A('napoleon', '蘇眉', { sc: 1.02, v: 16, vm: 70, turn: 0.9, acc: 0.9, r: 26, y: [-40, -320], z: [20, 112], beat: 3, mp: 0.4, top: 22, say: '慢悠悠地晃', brain: napoleons });
  A('gt', '浪人鰺', { sc: 0.82, v: 46, vm: 210, turn: 1.9, acc: 2.6, r: 17, y: [-20, -340], beat: 7, lean: 0.3, sight: 300, fright: 62, fear: 90, bite: 12, stam: 5, hungry: 0.016, sweep: true, top: 15, eats: ['silverside', 'fusilier', 'sardine'], say: '在淺水裡巡獵', scale: M.silver, brain: pack });
  A('fusilier', '烏尾鮗', { ...few, sc: 1, v: 34, vm: 165, r: 4.4, beat: 12, y: [-20, -340], z: [-10, 112], glint: 0.05, meal: 0.12, scale: M.cBlue, say: '像河流一樣游過', brain: schooling });
  A('snapper', '四線笛鯛', { ...few, top: 11, sc: 0.92, v: 14, vm: 120, r: 6.4, y: [-24, -320], z: [10, 112], meal: 0.2, scale: M.yellow, say: '一大群擠在一起' });
  A('tang', '粉藍倒吊', { ...few, top: 14, sc: 0.86, v: 17, vm: 105, r: 7, y: [-20, -260], z: [0, 112], scale: M.powder, say: '成群路過' });
  A('sweetlips', '條紋胡椒鯛', { ...few, top: 16, sc: 0.84, v: 9, vm: 90, r: 11, beat: 4, y: [-34, -280], z: [20, 110], hp: 1, scale: M.white, say: '聚在一起發呆' });
  A('batfish', '燕魚', { ...few, top: 27, sc: 0.90, v: 13, vm: 80, r: 11, beat: 4.4, y: [-16, -260], z: [20, 110], hp: 1, scale: M.silver, say: '好奇地靠過來' });
  A('silverside', '銀漢魚', { ...few, sc: 0.95, v: 13, vm: 150, r: 3, beat: 14, y: [-8, -60], z: [-330, 120], top: 4, glint: 0.12, meal: 0.1, scale: M.silver, say: '聚成一團影子', back: [6, 16] });
  A('clown', '馬爾地夫小丑魚', { sc: 0.95, v: 8, vm: 80, turn: 5, r: 4, beat: 10, y: [-30, -580], fear: 60, say: '在海葵裡鑽進鑽出', scale: M.clownfish, brain: hover });
}

/* ── 後排的魚群 ──
   眼前這一層的過客由 Gate 安排，數量不多，平視時才看得清楚誰是誰。這裡管的是更後面的一層：同一片海、同樣的魚，只是離得遠。
   從上往下看時沒有前後之分，牠們就全部看得到；平視和潛水時，牠們落在焦點外面，模糊地襯在後頭 */
const Shoals = Object.assign(Object.create(Gate), {
  BOOK: {
    fusilier: [7, 1, 60, 110], snapper: [4.4, 0.9, 70, 120], tang: [4, 0.8, 60, 110], sardine: [3.6, 1, 55, 95], batfish: [2.8, 0.7, 60, 110], sweetlips: [2.6, 0.7, 60, 110], gt: [3, 0.9, 45, 80], eagle: [4, 1, 60, 100],
    turtle: [3.4, 0.6, 60, 100, 1, 2], blacktip: [3, 0.6, 60, 100, 1, 2], napoleon: [2.4, 0.6, 60, 110], barracuda: [2, 0.9, 50, 85], manta: [2, 1.1, 50, 90], puffer: [1.4, 0.3, 60, 100, 1, 2], butterfly: [1.4, 0.3, 50, 90, 2, 3],
  },
  FAV: new Set(), guests: [], last: {}, count: {}, next: null, old: null, hold: 0, burst: 14, max: 19, gap: [0.6, 2], keepR: 520, near: 1, swift: 0.06, ahead: 1.5, high: false,
  /* 越往深處越少，下面才安靜 */
  aim() { return (lerp(9, 3, sstep(-100, -300, Life.look)) + 4 * (this.high ? 1 : 0) + 0.9 * n1(World.time / 37, 5)) * clamp(0.4 + VIEW.W / 760, 0.85, 1.25) * (CAM.away ? 0.9 : 1); },
  BACK: [[-190, -110], [-330, -180]], FRONT: [[-90, 20], [0, 100]],
  /* 人在水面上平視的時候，水裡被反光遮著看不到：趁這時把前前後後的魚都擺好，拉到俯視才不會空蕩蕩 */
  veil() { return CAM.away || CAM.y > 21 && CAM.e < 0.1 && !Villa.on; },
  /* 多試幾個位置，挑離其他魚群最遠的，才會散得平均 */
  spot(S, r, o) { if (!o.at) return Gate.spot.call(this, S, r, o); let best = null, bd = -1; for (let i = 0; i < 5; i++) { const p = Gate.spot.call(this, S, r, o); if (!p) continue; let d = 1e9; for (const u of this.guests) { const g = u.s || u.L[0]; d = Math.min(d, hyp(g.x - p[0], (g.y - p[1]) * 0.5, g.z - p[2])); } if (!CAM.away && Math.abs(p[0] - o.at[0]) > Life.half(0) * 1.05) d *= 0.4; if (d > bd) { bd = d; best = p; } } return best; },
  /* 準備潛下去的那一刻，還看不到水裡，先把前面的那些移到後排，眼前才不會擠成一團。移不過去的就自己慢慢游過去。浮上來的時候反過來，請一半回到前面 */
  step(dt) {
    const h = CAM.e > 0.02 || CAM.y > 21; if (h !== this.high) { this.high = h; if (!h) this.trim(); for (const u of this.guests) if (h ? !u.front && R() < 0.5 : u.front) this.shift(u, h); } Gate.step.call(this, dt);
  },
  /* 俯視時魚多才好看，潛下去就嫌擠：趁還看不到水裡，先收到水下該有的數量。看不到的、離得遠的先收 */
  trim() { const L = this.guests.map((u) => [u, (u.L.some((f) => f.ok) ? 0 : 1e4) + Math.abs((u.s || u.L[0]).x - CAM.fx)]).sort((a, b) => b[1] - a[1]); for (const [u] of L) { if (this.load(CAM.fx) <= this.aim() + 0.6) break; if (u.L.some((f) => f === Cam.follow)) continue; this.retire(this.guests.indexOf(u)); } },
  shift(u, front) {
    u.front = front; const g = u.s || u.L[0], r = Math.min(g.S.r, 90) * 0.7 + 14, B = front ? this.FRONT : this.BACK, k = R() < 0.5 ? 0 : 1; let Z = B[k], d = 0; for (let i = 0; i < 12 && !d; i++) { Z = B[(i + k) % 2]; const z = R.range(...Z); if (Sea.dist(g.x, g.y, z) > r) d = z - g.z; }
    if (d) { if (u.s) { u.s.z += d; u.s.tz = u.s.z; } for (const f of u.L) f.z += d; } if (u.s) u.s.Z = Z; for (const f of u.L) { f.Z = Z; if (!u.s) f.tz = f.z; }
  },
  enter(k, o = {}) { const u = Gate.enter.call(this, k, { ...o, near: true, Z: (o.front = this.high && R() < 0.5) ? this.FRONT[R() < 0.5 ? 0 : 1] : this.BACK[R() < 0.4 ? 0 : 1] }); if (!u) return null; u.front = o.front; if (u.s) u.s.bg = true; for (const f of u.L) f.bg = true; return u; },
  retire(i) { const u = this.guests[i]; Gate.retire.call(this, i); if (u.s) { u.s.bg = false; u.s.Z = null; } for (const f of u.L) f.bg = false; },
});

/* ── 海葵：長在大石頭側邊的一叢，小丑魚的家 ── */
ASSETS.push(() => { const m = new Model('anemone'); m.ball(0, 1.4, 0, 6.4, 3, 6, { skin: Skin.make(16, 6, (u, v, i, j) => [M.cPink, -0.1 + (h2(i, j, 7) - 0.5) * 0.2]), bones: m.one('root'), seg: 12, n: 6 }); const sk = Skin.make(10, 3, (u, v) => (u > 0.82 ? [M.cYellow, 0.18, 0.05] : [M.cPink, 0.16 - u * 0.16])); for (let b = 0; b < 5; b++) m.bone('b' + b, 'root', 0, 2, 0); for (let i = 0; i < 46; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 46), x = Math.cos(a) * q * 6, z = Math.sin(a) * q * 5.6, l = 6.4 - q * 1.4 + h2(i, 3) * 2, o = 0.35 + q * 0.6; m.tube([[x, 2.8 - q * 1.6, z, 1], [x * (1 + o * 0.3), 2.8 + l * 0.6, z * (1 + o * 0.3), 0.9], [x * (1 + o * 0.75), 2.6 + l, z * (1 + o * 0.75), 0.95]], { skin: sk, bones: (x, y) => [m.b('root'), m.b('b' + i % 5), sstep(2, 8, y)], seg: 4, n: 4 }); } m.ol = 0.4; reg('anemone', m.done(), 1, (mo, a) => { for (let b = 0; b < 5; b++) setR(mo, 'b' + b, Math.sin(a.t * 0.8 + b * 1.3) * 0.16, Math.sin(a.t * 0.63 + b * 2.1) * 0.1, Math.sin(a.t * 0.9 + b) * 0.14 + Weather.now * 0.06); }); });
const Anemone = { b: 3, dx: 9, dz: 25, x: 0, y: 0, z: 0, a: { t: 0 }, build() { const [x, z] = Sea.BOULD[this.b]; this.x = x + this.dx; this.z = z + this.dz; this.y = Sea.top(this.x, this.z) - 1; }, push(dt) { this.a.t = World.time; Extras.one('anemone', this.x, this.y, this.z, this.a, 0, 0, 0, 1.15, 209); } };

/* 住在淺海的：岸邊巡游的黑鰭礁鯊、小屋柱子下的燕魚和小魚群、沙地上打盹的護士鯊 */
function settleCoast() {
  const add = (k, x, y, z, o) => Life.add(k, x, y, z, { bg: true, ...o }), home = (k, n, d, o) => { const s = new School(k, n, { at: d, den: d, bg: true, ...o }); for (const m of s.m) { m.dead = false; m.back = 0; m.bg = true; m.den = d; s.slot(m, _t); m.x = _t[0]; m.y = Math.min(-4, _t[1]); m.z = _t[2]; } Life.schools.push(s); return s; };
  for (const [z, y] of [[-150, -14], [40, -14], [-40, -16]]) { const x = Sea.coast(z) + 90; add('blacktip', x, y, z, { den: [x, y, z, 200] }); }
  for (const [x, z, r] of [[236, 30, 90], [300, -120, 100]]) { const y = Sea.ground(x, z); add('nurse', x, y + 16, z, { den: [x, y, z, r] }); }
  const vz = Villa.at[1], vp = (x, y, z, r) => { const p = Villa.w(x, 0, z); return [p[0], y, p[2], r]; }; home('batfish', 4, vp(20, -34, 44, 80), { L: 30, H: 12, W: 26, Rb: 24, ry: [-22, -52], rz: [vz - 40, vz + 90], turn: 0.6 }); home('silverside', 48, vp(-30, -17, 70, 50), { L: 34, H: 6, W: 28, Rb: 24, ry: [-12, -26], rz: [vz + 20, vz + 110], turn: 0.6 }); home('snapper', 8, vp(24, -46, -6, 66), { L: 30, H: 12, W: 22, Rb: 22, ry: [-40, -74], rz: [vz - 50, vz + 60], turn: 0.6 });
  for (const [z, n] of [[70, 38], [-20, 34]]) { const x = Sea.coast(z) + 66; home('silverside', n, [x, -12, z, 40], { L: 30, H: 4.5, W: 26, Rb: 21, ry: [-9, -16], rz: [z - 50, z + 50], turn: 0.6 }); }
  Anemone.build(); const h = { x: Anemone.x, y: Anemone.y, z: Anemone.z, up: 11, R: 9, at: '海葵' }; for (let i = 0; i < 4; i++) Life.add('clown', h.x, h.y + 10, h.z, { home: h, hx: Math.cos(i * 1.9) * 7, hz: Math.sin(i * 1.9) * 5 + 5, hy: i * 2.4 - 3, sc: [1.1, 0.86, 0.72, 0.66][i] });
}
