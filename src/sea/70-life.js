/* ───────── 生物的共同行為 ─────────
   每一隻都是獨立的個體，自己決定去哪裡、躲誰、追誰。大魚照著「頭朝哪就往哪游」的方式轉彎，小魚可以隨時停下或倒退。
   地形、獵食者、食物、血腥味都是牠們感覺到的東西，沒有事先寫好的路線。誰什麼時候進來、什麼時候離開，由 71-gate 決定 */
const SPEC = {}, hyp = Math.hypot, _g = [0, 0, 0], _m = [0, 0, 0];
/* 登記一種生物的習性。v 巡游速度、vm 最快速度、turn 轉彎快慢、r 身體佔的半徑、y 出沒的深度、z 前後範圍、beat 擺尾頻率、eats 菜單、fear 多近會怕 */
const spec = (k, o) => (SPEC[k] = { k, v: 14, vm: 90, turn: 1.6, acc: 1.8, r: 10, y: [-40, -300], z: [-80, 115], beat: 6, mp: 0.6, bend: 0.5, lean: 0, top: 8, cur: 0.35, fear: 70, fright: 80, meal: 0.4, hungry: 0.02, sight: 260, stam: 9, bite: 9, flee: 1, eats: [], fears: [], ...o });

/* 定居的和貼著水面的小魚：不算進「畫面熱不熱鬧」 */
const LOCAL = new Set(['moray', 'stingray', 'grouper', 'octopus', 'parrot', 'flying']);
/* 活動的前後範圍：遠遠路過的那幾趟，整趟都待在後面 */
const laneOf = (f) => f.Z || (f.sch && f.sch.Z) || f.S.z;

class Mob {
  constructor(k, x, y, z, o) {
    const S = SPEC[k]; Object.assign(this, { k, S, mo: Models[k], id: Life.nid++, x, y, z, vx: 0, vy: 0, vz: 0, yaw: R() < 0.5 ? 0 : PI, pitch: 0, roll: 0, w: 0, v: S.v * R.range(0.5, 1), sc: (S.sc ?? 1) * R.range(...(S.vary || [0.92, 1.08])), s: R() * 1000, hun: R() * 0.9, st: '', t: 0, tt: 0, tx: x, ty: y, tz: z, dir: R.sign(), jaw: 0, cool: R.range(4, 14), lum: R.range(-0.05, 0.05), flash: 0, fade: 1, fr: 0, say: S.say || '', ok: false, dead: false, shake: 0, skip: 0 });
    this.a = { ph: R() * TAU, amp: 0.6, turn: 0, jaw: 0, roll: 0 }; this.M = new Float32Array(this.mo.nb * 12); if (o) Object.assign(this, o);
  }
}
const SMALL = new Set(['silverside', 'anthias', 'sardine', 'clown', 'seahorse', 'butterfly', 'pilot', 'idol', 'remora', 'lionfish', 'flying', 'tang', 'fusilier', 'snapper', 'puffer', 'sweetlips']);
const Life = {
  list: [], by: {}, schools: [], pool: [], nid: 1, frame: 0, crowd: 0, small: 0, local: 0,
  add(k, x, y, z, o) { const f = new Mob(k, x, y, z, o); this.list.push(f); (this.by[k] ??= []).push(f); return f; },
  /* 畫面上看不看得到（pad 是額外留的邊） */
  seen(x, y, z, pad = 0) { const p = proj(x, y, z); return p.p > 0 && p.x > -pad && p.y > -pad && p.x < VIEW.W + pad && p.y < VIEW.H + pad; },
  /* 觀者現在注意的深度；在某個前後位置，畫面有半個多寬 */
  get look() { return CAM.e > 0 ? -70 : Math.min(-26, CAM.y); },
  span(f) { const h = this.half(f.z); return f.bg ? Math.min(h, 340) : h; },
  half(z, y = this.look) { const C = CAM; return VIEW.W / 2 * Math.max(60, (C.y - y) * C.s + (C.z - z) * C.c) / CAM.f; },
  /* 附近最近的獵食者：正在追獵的感覺特別近，悠哉路過的沒那麼可怕 */
  scare(f, r) { let best = null, bd = r; for (const k of f.S.fears) { const L = this.by[k]; if (L) for (const t of L) { if (t.dead || t.calm || t === f) continue; const d = (hyp(t.x - f.x, t.y - f.y, t.z - f.z) - t.S.r * t.sc * 0.7) * (t.st === 'hunt' ? 0.7 : 1.7); if (d < bd) { bd = d; best = t; } } } if (Poke.t > 0) { const d = hyp(Poke.x - f.x, Poke.y - f.y) * 1.1; if (d < bd && Math.abs(Poke.z - f.z) < 120) { bd = d; best = Poke; } } return best; },
  /* 找獵物：先看近的、前方的，也偏好觀者看得到的 */
  prey(f, range) { const S = f.S; let best = null, bs = range; for (const k of S.eats) { const L = this.by[k]; if (!L) continue; const n = L.length, bias = R() * 150 + (k === 'puffer' ? 90 : 0), j = n > 60 ? 3 : 1; for (let i = n > 60 ? this.frame % 3 : 0; i < n; i += j) { const p = L[i]; if (p.dead || p.hid || p.safe || p.y > S.y[0] + 90 || p.y < S.y[1] - 90 || p.z < laneOf(f)[0] - 50) continue; const dx = p.x - f.x, dy = p.y - f.y, dz = p.z - f.z, d = hyp(dx, dy, dz); if (d > range) continue; const fr = (dx * Math.cos(f.yaw) + dz * Math.sin(f.yaw)) / (d + 1), s = d * (1.15 - fr * 0.35) - (p.st === 'stun' ? 200 : 0) - (this.seen(p.x, p.y, p.z) ? 120 : 0) + bias; if (s < bs) { bs = s; best = p; } } } return best && f.S.r > 12 && !LOCAL.has(f.k) && this.taken(f, best) ? null : best; },
  /* 那邊是不是已經有別的大魚在追獵：一次只讓一組上場，才不會全部擠成一團 */
  taken(f, p) { if (this.crowd > 4 && !f.ok && this.seen(p.x, p.y, p.z)) return true; const s = p.sch || p; if (s.raider && s.raider !== f.sch && s.raidT > World.time) return true; for (const o of this.list) if (o !== f && !o.dead && o.S.r > 12 && !LOCAL.has(o.k) && (o.st === 'hunt' || o.st === 'rush' || o.st === 'whip') && !(f.sch && o.sch === f.sch) && hyp(o.x - p.x, o.y - p.y) < 300) return true; return false; },
  /* 血的味道：只引來最近的一隻；小魚的血很快就散了，偶爾才會被聞到 */
  smell(x, y, z, k) { if (k < 0.3 && R() > 0.1) return; let f = null, bd = 300 + 260 * k; for (const n of ['shark', 'hammer']) for (const o of this.by[n] || []) { if (o.dead || o.st === 'hunt' || y <= o.S.y[1] - 60) continue; const d = hyp(o.x - x, o.y - y); if (d < bd) { bd = d; f = o; } } if (!f) { if (k > 0.6 && R() < 0.3 && this.crowd < 2) Gate.call('shark', y); return; } if ((this.crowd > 4 && !f.ok) || f.leave) return; f.sx = x; f.sy = y; f.sz = z; f.sent = 10 + k * 8; f.hun += 0.12 * k; },
  mouth(f, o = _m) { const c = Math.cos(f.pitch), l = f.mo.x1 * f.sc * 0.9; o[0] = f.x + Math.cos(f.yaw) * c * l; o[1] = f.y + Math.sin(f.pitch) * l; o[2] = f.z + Math.sin(f.yaw) * c * l; return o; },
  /* 咬下去：一口吞得下的直接消失，太大的要咬好幾口 */
  bite(f, p) {
    if (p.dead) return; p.by = f; const S = f.S, big = p.S.r * p.sc > S.r * f.sc * 0.42, m = this.mouth(f), x = lerp(m[0], p.x, 0.5), y = lerp(m[1], p.y, 0.5), z = lerp(m[2], p.z, 0.5) + 3, near = this.seen(x, y, z, 60); f.snap = 0.22;
    if (p.k === 'puffer') return this.spit(f, p);
    if (big) { p.hp = (p.hp ?? (p.S.hp || 2)) - 1; p.hurt = 7; p.fr = 3; f.shake = 0.8; f.ht = Math.min(f.ht, S.stam - 4); if (near) { Fx.blood(x, y, z, 1.25); Fx.scales(x, y, z, 7, p.S.scale ?? M.silver); Sound.at('bite', x, y, z, 1); } if (p.hp > 0) { f.cool = 0.5; f.rest = 0.7; return; } }
    else if (near) { Fx.blood(x, y, z, clamp(p.S.r / 26, 0.12, 0.7)); Fx.scales(x, y, z, p.S.r > 7 ? 6 : 3, p.S.scale ?? M.silver); Sound.at('bite', x, y, z, 0.35 + p.S.r / 40); }
    f.hun -= big ? 2 : S.meal; f.eaten = (f.eaten || 0) + 1; if (big) { for (let i = 0; i < 9; i++) Food.add(p.x + R.range(-12, 12), p.y + R.range(-6, 6), p.z + R.range(-6, 6), 'meat', R.range(1, 2.6)); f.st = ''; f.prey = null; f.cool = R.range(24, 44); f.shake = 1.4; f.say = S.full || '吃飽了，慢慢游'; }
    else if (R() < 0.3) Food.add(x, y, z, 'meat', 1); this.kill(p);
  },
  /* 河豚的防身術：灌水脹大，讓對方吞不下去 */
  spit(f, p) { if (!p.puffT || p.puffT < 2) { p.puffT = R.range(6, 9); } const m = this.mouth(f); Fx.bubbles(m[0], m[1], m[2], 16, 6); if (this.seen(p.x, p.y, p.z, 40)) { Fx.blood(m[0], m[1], m[2], 0.2); Sound.at('puff', p.x, p.y, p.z, 1); } p.vx = Math.cos(f.yaw) * 90; p.vy = 26; p.vz = Math.sin(f.yaw) * 60; p.spin = 5; p.safe = 14; f.st = 'spit'; f.ht = 0; f.prey = null; f.shake = 1.8; f.hun = 0.2; f.cool = R.range(26, 40); f.say = '被刺到嘴，吐出來了'; },
  /* 被吃掉的過客就此離場，下次再有別隻進來；定居的過一陣子由新的一隻補上，趁那裡沒人看著 */
  kill(p) { p.dead = true; p.st = ''; p.prey = null; p.hurt = 0; p.hp = undefined; p.back = p.den || p.home || p.S.re ? World.time + R.range(...(p.S.back || [14, 34])) : 1e9; },
  revive(p) { const d = p.den; if (p.S.re) return p.S.re(p); if (d && !this.seen(d[0], d[1], d[2], 70)) { this.place(p, d[0], d[1], d[2]); p.sp = null; p.set = false; return true; } p.back = World.time + 5; return false; },
  place(p, x, y, z) { const S = p.S, cx = S.alt ? CAM.hx : CAM.fx; p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; p.dead = false; p.fade = 1; p.hun = R() * 0.6; p.cool = R.range(6, 16); p.yaw = x > cx ? PI : 0; p.dir = x > cx ? -1 : 1; p.pitch = 0; p.w = 0; p.v = S.v; p.tt = 0; p.tx = cx + R.range(-160, 160); p.ty = y; p.tz = z; p.st = ''; p.hid = false; p.up = false; p.say = S.say || ''; p.ok = false; p.sc = (S.sc ?? 1) * R.range(...(S.vary || [0.92, 1.08])); p.fr = 0; p.shake = 0; p.leave = false; p.enter = 0; p.Z = null; p.sent = 0; p.run = 0; p.food = null; },
  step(dt) {
    this.frame++; Food.step(dt); Poke.t = Math.max(0, Poke.t - dt); for (const s of this.schools) s.step(dt);
    const C = CAM, hi = C.e > 0 ? 400 : C.y + 430, lo = C.e > 0 ? -520 : C.y - 430, L = this.list, now = World.time;
    for (let i = 0; i < L.length; i++) {
      const f = L[i]; if (f.dead) { if (now > f.back && (this.frame + i) % 30 === 0) this.revive(f); continue; } let d = dt; if (f.y > hi || f.y < lo || f.x > C.px + 1000 || f.x < C.px - 1000) { f.skip += dt; if ((this.frame + i) % 7) continue; d = Math.min(0.13, f.skip); /* 7 和其他分批更新的間隔互質，遠處的魚才輪得到每一種檢查 */ f.skip = 0; } else if (f.skip) f.skip = 0;
      f.t += d; if (f.hurt > 0) { f.hurt -= d; if (R() < d * 7) Fx.add(f.x, f.y, f.z + 2, R.range(-4, 4), R.range(-3, 4), R.range(-3, 3), 3.4, M.blood, 2, 2, 7, { a: 0.8 }); } if (f.snap > 0) f.snap -= d; if (f.flash > 0) f.flash = Math.max(0, f.flash - d * 5); f.S.brain(f, d); if (f.z > 172) f.z = Math.max(172, f.z - 240 * d); 
      f.a.jaw += ((f.snap > 0 ? 0 : f.jaw) - f.a.jaw) * Math.min(1, d * 12); if (f.shake > 0) f.shake -= d;
    }
  },
  /* 把看得到的個體交給骨架系統：姿勢和位置每一幀都重新計算，動作才順 */
  push() {
    this.crowd = this.small = 0; let local = 0; for (const f of this.list) {
      if (f.dead) continue; const mo = f.mo, p = proj(f.x, f.y, f.z), r = mo.r * f.sc * p.p + 6; if (p.p <= 0 || p.x < -r || p.y < -r || p.x > VIEW.W + r || p.y > VIEW.H + r) { f.ok = false; f.came = World.time; continue; }
      if (f.bg) { /* 後排的和淺海的住戶不算 */ } else if (f.S.r > 12) { if (f.den) local++; if (!LOCAL.has(f.k)) this.crowd += f.sch ? 0.6 : 1; } else if (f.sch) { if (f.sch.vis !== this.frame) { f.sch.vis = this.frame; if (!LOCAL.has(f.k)) this.crowd++; } } else if (!f.home && f.y < 0) this.small++; f.ok = true; this.pose(f); const b = Herd.push(mo, f.x, f.y, f.z, f.id, f.lum, f.fade, f.flash, this.tiny(f)); if (b >= 0) Herd.M.set(f.M, b * 12);
    } this.local = local;
  },
  /* 四線笛鯛和比牠小的魚，加上花紋密的河豚和條紋胡椒鯛，用大格子畫不出眼睛和花紋，改用細格子。只看種類，不看遠近和視角，才不會游到一半忽然變粗變細 */
  tiny(f) { return FX.fine > 0 && !!RT.fine && SMALL.has(f.k); },
  pose(f) { const mo = f.mo; mo.rot.fill(0); mo.scl.fill(1); mo.off.fill(0); f.a.roll = f.roll; mo.pose(mo, f.a); const k = f.shake > 0 ? Math.sin(f.shake * 24) * 0.24 : 0; solve(mo, f.yaw + k, f.pitch, f.roll, f.sc, f.M, 0); },
  /* 滑鼠底下是哪一隻 */
  pick(sx, sy) { let best = null, bs = 1e9; for (const f of this.list) { if (f.dead || !f.ok || f.fade < 0.4) continue; const p = proj(f.x, f.y, f.z), mo = f.mo, hw = (mo.x1 - mo.x0) / 2 * f.sc * p.p, hh = Math.max(3, (Math.min(40, mo.y1) - Math.max(-60, mo.y0)) / 2 * f.sc * p.p), c = Math.cos(f.yaw), cp = Math.cos(f.pitch), sp = Math.sin(f.pitch), mx = (mo.x0 + mo.x1) / 2 * f.sc * p.p; const dx = sx - p.x - mx * c * cp, dy = sy - p.y + mx * sp, ax = Math.max(hh, hw * Math.max(0.35, Math.abs(c)) * Math.max(0.3, cp)) + 2.5, ay = Math.max(hh, hw * Math.abs(sp)) + 2.5, d = (dx / ax) ** 2 + (dy / ay) ** 2; if (d > 1) continue; if (f.y < 0 && CAM.e < 0.02 && CAM.y > 0 && p.y < CAM.yc) continue; const s = d * 20 + PR.w * 0.05 + ax * 0.2; if (s < bs) { bs = s; best = f; } } return best; },
};
/* 觀者用滑鼠戳水：附近的小魚會嚇一跳 */
const Poke = { x: 0, y: 0, z: 0, t: 0, S: { r: 0, fright: 90 }, sc: 1, st: 'hunt', vx: 0, vz: 0, at(x, y, z) { this.x = x; this.y = y; this.z = z; this.t = 0.5; } };

/* ── 食物：飼料、咬剩的肉屑。沒人吃就一路沉到沙地 ── */
const Food = {
  L: [], add(x, y, z, k, s = 1.4) { if (this.L.length < 160) this.L.push({ x, y, z, k, s, v: k === 'meat' ? R.range(9, 16) : R.range(5, 9), t: 0, w: R() * 9, rest: false }); },
  step(dt) { for (let i = 0; i < this.L.length; i++) { const f = this.L[i]; f.t += dt; if (f.t > (f.rest ? 60 : 200)) { this.L.splice(i--, 1); continue; } if (f.rest) continue; f.y -= f.v * dt * (f.t < 0.5 ? 0.4 : 1); f.x += Math.sin(f.t * 1.7 + f.w) * 3 * dt; f.z += Math.cos(f.t * 1.3 + f.w) * 2 * dt; if ((Life.frame + i) % 5 === 0 && Sea.dist(f.x, f.y, f.z) < 6 && Sea.sdf(f.x, f.y - 1, f.z) < 1) { f.rest = true; f.t = 0; } } },
  near(x, y, z, r) { let b = null, bd = r; for (const f of this.L) { const d = hyp(f.x - x, f.y - y, f.z - z); if (d < bd) { bd = d; b = f; } } return b; },
  eat(f) { f.gone = true; const i = this.L.indexOf(f); if (i >= 0) this.L.splice(i, 1); },
};

/* ── 動作 ── */
function beat(f, dt) { const S = f.S, q = f.v / S.v, a = f.a; a.ph += dt * S.beat * (0.35 + 0.65 * q); a.amp += (clamp(0.45 + 0.42 * q, 0.3, 1.5) - a.amp) * Math.min(1, dt * 3); a.turn += (clamp(f.w / S.turn, -1.3, 1.3) * S.bend - a.turn) * Math.min(1, dt * 5); f.roll += (f.w * S.lean + (f.tilt || 0) - f.roll) * Math.min(1, dt * 3); }
function unstick(f, dt, k = 0.5) { const rad = f.S.r * f.sc * k + 1, d = Sea.dist(f.x, f.y, f.z); if (d < rad) { Sea.away(f.x, f.y, f.z, _g); const q = d < 0 ? rad * 0.4 - d : (rad - d) * Math.min(1, dt * 6); f.x += _g[0] * q; f.y += _g[1] * q; f.z += _g[2] * q; } }
function advance(f, dt) { const c = Math.cos(f.pitch); f.vx = Math.cos(f.yaw) * c * f.v; f.vy = Math.sin(f.pitch) * f.v; f.vz = Math.sin(f.yaw) * c * f.v; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; }
/* 大魚的游法：想往 (dx, dy, dz) 去，但只能慢慢轉過去；前面是沙坡或石頭就順著滑開 */
function cruise(f, dx, dy, dz, spd, dt, k = 1) {
  const S = f.S, [za, zb] = laneOf(f), rad = S.r * f.sc, l = hyp(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const cp = Math.cos(f.pitch), la = rad * 0.7 + f.v * 0.5, mar = rad * 0.55 + 16, X = f.x + Math.cos(f.yaw) * cp * la, Y = f.y + Math.sin(f.pitch) * la, Z = f.z + Math.sin(f.yaw) * cp * la, d = Sea.dist(X, Y, Z);
  if (d < mar) { Sea.away(X, Y, Z, _g); const into = Math.min(0, dx * _g[0] + dy * _g[1] + dz * _g[2]), w = (mar - d) / mar * 1.8 - into; dx += _g[0] * w; dy += _g[1] * w; dz += _g[2] * w; }
  if (!f.den && !f.host && !f.leave) { const lx = CAM.fx - Life.span(f) * (f.bg ? 0.85 : 0.62); if (f.x < lx) dx += Math.min(3, (lx - f.x) * 0.03); } // 左邊是沙灘，沒有出口：靠近左緣就轉回來
  if (f.y > -S.top) dy = Math.min(dy, (-S.top - f.y) * 0.08); if (f.z > zb) dz -= (f.z - zb) * 0.03; else if (f.z < za) dz += (za - f.z) * 0.03; if (f.z > zb + 14) f.z -= (f.z - zb - 14) * Math.min(1, dt * 1.5);
  const T = S.turn * k; let wp = clamp(Math.atan2(dy, hyp(dx, dz)), -S.mp, S.mp);
  if (S.r > 41 && !S.scary && f.y > -200) { const lo = -Math.asin(clamp((10 - f.y - f.mo.y1 * f.sc) / (-f.mo.x0 * f.sc), -0.06, 1)); if (wp < lo) { f.y -= (lo - wp) * f.v * 0.6 * dt; wp = lo; } } // 大鯊魚在水面附近放平身體往下沉，尾巴才不會整支豎出水面
  f.w += (clamp(angd(f.yaw, Math.atan2(dz, dx)) * 2.6, -T, T) - f.w) * Math.min(1, dt * 5 * k); f.yaw += f.w * dt; f.pitch += (wp - f.pitch) * Math.min(1, dt * 2 * k); f.v += (spd - f.v) * Math.min(1, dt * (spd > f.v ? S.acc * k : S.acc * 0.5)); advance(f, dt); unstick(f, dt); if (f.y > -S.top * 0.6) f.y = -S.top * 0.6; beat(f, dt);
}
/* 小魚的游法：靈活地往目標點移動，隨時可以停住 */
function dart(f, tx, ty, tz, spd, dt, k = 3) { const S = f.S; const dx = tx - f.x, dy = ty - f.y, dz = tz - f.z, d = hyp(dx, dy, dz) || 1, s = Math.min(spd, d * 2.2) / d, e = Math.min(1, dt * k); f.vx += (dx * s - f.vx) * e; f.vy += (dy * s - f.vy) * e; f.vz += (dz * s - f.vz) * e; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y > -S.top) f.y = -S.top; if ((f.id + Life.frame) % 3 === 0) unstick(f, dt * 3); face(f, dt); return d; }
function face(f, dt, min = 4) { const S = f.S, h = hyp(f.vx, f.vz); f.v = hyp(h, f.vy); if (h > min) { f.w = clamp(angd(f.yaw, Math.atan2(f.vz, f.vx)) * 7, -S.turn * 3, S.turn * 3); f.yaw += f.w * dt; } else f.w *= 0.9; f.pitch += (clamp(Math.atan2(f.vy, Math.max(h, 9)), -S.mp, S.mp) - f.pitch) * Math.min(1, dt * 5); beat(f, dt); }
/* 那個地方附近有沒有別的大魚或魚群 */
const roomy = (f, x, y) => { for (const s of Life.schools) if (s !== f && s !== f.sch && hyp(s.x - x, s.y - y) < 170) return false; for (const o of Life.list) if (o.S.r > 12 && !o.sch && o !== f && !o.dead && !o.host && hyp(o.x - x, o.y - y) < 60 + o.S.r + f.S.r * 0.6) return false; return true; };
/* 挑下一個目的地。過客在觀者附近來回，游到左邊就轉身，不會從左邊出去；該走了就一路往右。定居的只在自己的地盤裡 */
function roam(f) {
  const S = f.S, Z = laneOf(f), C = CAM, ly = Life.look, d = f.den; if (f.leave) { f.dir = 1; f.tx = Math.max(f.x, C.px) + 760; f.ty = clamp(f.y + R.range(-50, 24), S.y[1], S.y[0]); f.tz = lerp(Z[0], Z[1], 0.5); f.tt = 7; return; }
  for (let i = 0; i < 12; i++) {
    const z = R.range(Z[0], Z[1]), h = Life.span({ z, bg: f.bg }), a = d ? d[0] - d[3] : C.px - h * 0.7, b = d ? d[0] + d[3] : C.px + h * 0.9; if (R() < 0.2) f.dir = -f.dir; let x = f.x + f.dir * R.range(150, 400); if (x > b) { f.dir = -1; x = b - R.range(0, 0.45) * (b - a); } else if (x < a) { f.dir = 1; x = a + R.range(0, 0.45) * (b - a); }
    const y = clamp(lerp(f.y, d ? d[1] : ly, 0.55) + R.range(-85, 85), S.y[1], S.y[0]); if (Sea.dist(x, y, z) > S.r * f.sc * 0.6 + 14 && (i > 7 || roomy(f, x, y))) { f.tx = x; f.ty = y; f.tz = z; f.tt = R.range(7, 16); return; }
  } f.dir = 1; f.tx = f.x + 240; f.ty = Math.min(S.y[0], f.y + 30); f.tz = Z[1]; f.tt = 3;
}
/* 剛進場和要離開的時候游快一點，慢吞吞的種類才不會卡在門口 */
const hurry = (f) => (f.leave || f.enter > 0 ? clamp(30 / f.S.v, 1.12, 2.7) : 1);
function wander(f, dt, spd = f.S.v, k = 1) { if (f.enter > 0) f.enter -= dt; if ((f.tt -= dt) < 0 || hyp(f.tx - f.x, f.ty - f.y) < f.S.r + 26) roam(f); cruise(f, f.tx - f.x, f.ty - f.y, f.tz - f.z, spd * hurry(f) * (0.9 + 0.25 * n1(f.t * 0.15 + f.s, 3)), dt, k); }
/* 逃命：背向獵食者，帶一點左右閃躲 */
function escape(f, t, dt, spd = f.S.vm) { let dx = f.x - t.x, dy = f.y - t.y, dz = f.z - t.z; const l = hyp(dx, dy, dz) || 1, z = Math.sin(f.t * 7 + f.s) * 0.7; dx = dx / l + (t.vx || 0) * 0.002; dy = dy / l * 0.7; dz = dz / l; f.fr = 1; cruise(f, dx - dz * z, dy + Math.cos(f.t * 5 + f.s) * 0.3, dz * 0.7 + dx * z * 0.5, spd, dt, 2.2); }
/* 在表面爬行：沿著岩石或沙地走，身體貼著坡度 */
function crawl(f, tx, tz, spd, off, dt) { const S = f.S, dx = tx - f.x, dz = tz - f.z, d = hyp(dx, dz), wy = Math.atan2(dz, dx); f.w = clamp(angd(f.yaw, wy) * 3, -S.turn, S.turn); f.yaw += f.w * dt; const g = d > 4 && Math.abs(angd(f.yaw, wy)) < 1.2 ? spd : 0; f.v += (g - f.v) * Math.min(1, dt * 4); f.vx = Math.cos(f.yaw) * f.v; f.vz = Math.sin(f.yaw) * f.v; f.vy = 0; f.x += f.vx * dt; f.z += f.vz * dt; f.a.ph += dt * S.beat * f.v / S.v; f.a.amp += (clamp(f.v / S.v, 0.05, 1.3) - f.a.amp) * Math.min(1, dt * 5); f.a.turn = f.w * 0.3; settle(f, off, dt); return d; }
/* 貼著地面：地面的高度和坡度每 0.09 秒量一次，身體則每一幀平順地靠過去 */
function settle(f, off, dt) {
  if ((f.gt = (f.gt || 0) - dt) < 0) { f.gt = 0.09; let y = f.y + 26; for (let i = 0; i < 26; i++) { const d = Sea.sdf(f.x, y, f.z); if (d < 0.5) break; y -= Math.max(0.6, d * 0.85); if (y < f.y - 90) break; } Sea.grad(f.x, y, f.z, _g, 4); f.gy0 = y; f.gnx = _g[0]; f.gnz = _g[2]; f.gnu = Math.max(0.3, _g[1]); }
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw), k = 1 - Math.exp(-dt * 7), e = 1 - Math.exp(-dt * 5); f.y += (f.gy0 + off - f.y) * (f.set ? k : 1); f.set = true;
  f.pitch += (clamp(-Math.atan2(f.gnx * c + f.gnz * s, f.gnu), -0.9, 0.9) - f.pitch) * e; f.roll += (clamp(Math.atan2(-f.gnx * s + f.gnz * c, f.gnu), -0.8, 0.8) - f.roll) * e;
}
/* 貼在別人身上 */
const _q = [0, 0, 0]; function cling(f, h, bone, x, y, z) { boneAt(h.M, 0, bone, x, y, z, _q); f.x = h.x + _q[0]; f.y = h.y + _q[1]; f.z = h.z + _q[2]; f.yaw = h.yaw; f.pitch = h.pitch; f.vx = h.vx; f.vy = h.vy; f.vz = h.vz; }

/* ── 追獵 ── */
function hunting(f, dt) {
  const S = f.S, p = f.prey; f.ht += dt; if (f.rest > 0) { f.rest -= dt; f.jaw = 0.2; cruise(f, Math.cos(f.yaw), f.pitch, Math.sin(f.yaw), S.v * 1.2, dt); return; }
  if (!p || p.dead || p.hid || p.safe > 0 || f.ht > S.stam || p.y > 3) { if ((f.eaten || 0) > 0 && f.hun > 0.35 && f.ht < S.stam * 0.8) { const q = Life.prey(f, S.sight); if (q) { f.prey = q; return; } } f.st = ''; f.prey = null; f.jaw = 0; f.cool = (f.eaten || 0) > 0 ? R.range(16, 34) : R.range(7, 14); f.hun = Math.min(f.hun, (f.eaten || 0) > 0 ? 0.3 : 0.8); f.eaten = 0; f.say = f.hun < 0.4 ? S.full || '吃飽了，慢慢游' : S.say || ''; return; }
  const m = Life.mouth(f), dx = p.x - m[0], dy = p.y - m[1], dz = p.z - m[2], d = hyp(dx, dy, dz), lead = clamp(d / (f.v + 60), 0, 0.7), bite = S.bite * f.sc + p.S.r * p.sc * 0.35; f.say = '追捕' + p.S.name; f.jaw = d < 46 + S.r * 0.5 ? 1 : 0; const near = d < 330;
  // 衝過頭就先拉開再回頭
  const bx = Math.cos(f.yaw) * dx + Math.sin(f.yaw) * dz; if (bx < 0 && d < S.r * 1.6) f.over = 0.55; if (f.over > 0) { f.over -= dt; cruise(f, Math.cos(f.yaw), dy * 0.004, Math.sin(f.yaw), S.vm * 0.8, dt, 0.6); } else cruise(f, dx + p.vx * lead, dy + p.vy * lead, dz + p.vz * lead, near ? S.vm : S.v * 2, dt, near ? 1.9 : 1.2);
  if (d < bite) Life.bite(f, p); else if (p.sch && S.sweep) for (const q of p.sch.m) if (!q.dead && !q.out && Math.abs(q.x - m[0]) < bite && Math.abs(q.y - m[1]) < bite && Math.abs(q.z - m[2]) < bite) { Life.bite(f, q); break; }
}
/* 大型掠食者的日常：巡游 → 餓了找獵物 → 追；聞到血就繞過去看 */
function predator(f, dt) {
  const S = f.S; if (f.st === 'hunt') return hunting(f, dt); f.jaw = 0; if (f.leave && !f.st) return wander(f, dt); f.hun += dt * S.hungry; f.cool -= dt;
  if (f.st === 'spit') { f.ht += dt; f.jaw = f.ht < 1.2 ? 1 : 0.2; if (f.ht > 2.4) { f.st = ''; f.say = S.say || ''; } return cruise(f, Math.cos(f.yaw), -0.15, Math.sin(f.yaw), S.v * 1.6, dt); }
  if (f.hun > 1 && f.cool < 0 && (f.lk = (f.lk || 0) - dt) < 0) { f.lk = 0.9; const p = Life.prey(f, S.sight); if (p) { f.prey = p; f.st = 'hunt'; f.ht = 0; f.eaten = 0; f.over = 0; return; } }
  if (f.sent > 0) { f.sent -= dt; const a = f.t * 0.5 + f.s, dx = f.sx + Math.cos(a) * 80 - f.x, dz = clamp(f.sz + Math.sin(a) * 50, S.z[0], S.z[1]) - f.z; f.say = '聞到血的味道'; const c = Food.near(...Life.mouth(f), 26); if (c && c.k === 'meat') { Food.eat(c); f.snap = 0.2; } f.jaw = c ? 1 : 0; if (f.sent <= 0) f.say = S.say || ''; return cruise(f, dx, f.sy + Math.sin(a * 1.3) * 24 - f.y, dz, S.v * 1.9, dt, 1.4); }
  const t = S.fears.length && f.id % 4 === Life.frame % 4 ? Life.scare(f, S.fear) : null; if (t) f.run = 1.6; if (t) f.rf = t; if (f.run > 0) { f.run -= dt; return escape(f, f.rf, dt, S.vm * 0.85); } wander(f, dt);
}

/* ── 魚群 ──
   每隻都有自己在隊伍裡的位置：平常順著行進方向拉成長長一條，受到威脅就縮成一顆旋轉的球 */
class School {
  constructor(k, n, o) {
    const S = SPEC[k]; Object.assign(this, { k, S: { ...S, r: (o.H || 30) * 0.8, turn: o.turn ?? 0.7, z: o.rz || S.z, y: o.ry || S.y, lean: 0 }, L: 90, H: 30, W: 34, Rb: 40, sc: 1, id: Life.nid++, yaw: R() < 0.5 ? 0 : PI, pitch: 0, roll: 0, w: 0, v: S.v, vx: 0, vy: 0, vz: 0, dir: R.sign(), t: 0, tt: 0, s: R() * 99, ball: 0, alarm: 0, spin: 0, m: [], near: [], a: { ph: 0, amp: 0, turn: 0 }, x: o.at[0], y: o.at[1], z: o.at[2] }, o); this.tx = this.x; this.ty = this.y; this.tz = this.z;
    for (let i = 0; i < n; i++) { const uy = 1 - (i + 0.5) / n * 2, q = Math.cbrt((h2(i, 7, 3) * 0.93) + 0.07), th = i * 2.39996, rr = Math.sqrt(1 - uy * uy), few = n < 14, sp = (k) => mod(i * k + 0.3, 1) * 2 - 1, f = Life.add(k, this.x + R.range(-30, 30), this.y + R.range(-16, 16), this.z + R.range(-16, 16), { sch: this, ux: few ? 1 - (i + 0.5) / n * 2 : Math.cos(th) * rr * q, uy: few ? sp(0.618) : uy * q, uz: few ? sp(0.755) : Math.sin(th) * rr * q, q, th, rr }); // 只有幾隻的時候前後排開、高低錯落，才不會疊在一起
      f.dead = true; f.back = 1e9; this.m.push(f); } Life.pool.push(this); // 平常都在外海，輪到了才進場
  }
  step(dt) {
    const S = this.S; this.t += dt; this.alarm = Math.max(0, this.alarm - dt); this.near.length = 0; const rad = Math.max(this.L * 0.6, this.Rb) + 120; for (const k of S.fears) for (const t of Life.by[k] || []) if (!t.dead && !t.calm && Math.abs(t.x - this.x) < rad + t.S.r && Math.abs(t.y - this.y) < rad && Math.abs(t.z - this.z) < rad + 60) { this.near.push(t); if (t.st === 'hunt' || t.S.scary) this.alarm = Math.max(this.alarm, 5); } if (Poke.t > 0 && hyp(Poke.x - this.x, Poke.y - this.y) < rad) this.near.push(Poke);
    this.ball += ((this.alarm > 0 || this.mill && !this.leave && Math.abs(this.x - CAM.fx) < 190 ? 1 : 0) - this.ball) * Math.min(1, dt * 1.1); this.spin += dt * (0.5 + 0.7 * (this.alarm > 0 ? 1 : 0)) * (this.sp || 1);
    if (!this.leave && this.brain && this.brain(this, dt)) return; const v = lerp(S.v, S.v * 0.35, this.ball) * (this.leave ? Math.max(1.15, 34 / S.v) : 1); if ((this.tt -= dt) < 0 || hyp(this.tx - this.x, this.ty - this.y) < 60) roam(this); cruise(this, this.tx - this.x, this.ty - this.y, this.tz - this.z, v, dt);
  }
  /* 第 f 隻現在應該在哪裡 */
  slot(f, o) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw), b = this.ball, u = f.ux, L = this.L * u, H = this.H * (f.uy + 0.32 * Math.sin(this.t * 0.8 + u * 3.4)), W = this.W * f.uz; o[0] = this.x + c * L - n * W; o[1] = this.y + H; o[2] = this.z + n * L + c * W; if (b > 0.01) { const h = this.hole || 0, q = h + f.q * (1 - h), a = f.th + this.spin / (0.35 + q * 0.75), rr = (h ? 0.5 + 0.5 * f.rr : f.rr) * q * this.Rb; o[0] = lerp(o[0], this.x + Math.cos(a) * rr, b); o[1] = lerp(o[1], this.y + f.uy * this.Rb * (this.tall || 0.8), b); o[2] = lerp(o[2], this.z + Math.sin(a) * rr * 0.9, b); } return o; }
}
const _t = [0, 0, 0];
function schooling(f, dt) {
  const s = f.sch, S = f.S; if (f.st === 'stun') { f.t2 -= dt; { const e = Math.exp(-1.9 * dt); f.vx *= e; f.vz *= e; } f.x += f.vx * dt; f.z += f.vz * dt; f.y -= 5 * dt; unstick(f, dt, 1); f.roll += (PI * 0.8 - f.roll) * Math.min(1, dt * 2); f.a.ph += dt * 3; f.a.amp = 0.2; f.v = 4; f.say = '被打昏了'; if (f.t2 < 0) { f.st = ''; f.roll = 0; f.say = S.say || ''; } return; }
  s.slot(f, _t); if (Food.L.length && s.alarm <= 0 && (f.ft = (f.ft ?? R()) - dt) < 0) { f.ft = R.range(0.4, 0.9); f.food = R() < 0.6 ? Food.near(f.x, f.y, f.z, 150) : null; } const c = f.food && !f.food.gone ? f.food : null; if (c) { _t[0] = c.x; _t[1] = c.y; _t[2] = c.z; f.say = '搶食物'; if (hyp(c.x - f.x, c.y - f.y, c.z - f.z) < 7 + S.r) { Food.eat(c); f.food = null; f.snap = 0.12; f.say = S.say || ''; } } else if (f.food) { f.food = null; f.say = S.say || ''; }
  let vx = (_t[0] - f.x) * 1.9, vy = (_t[1] - f.y) * 1.9, vz = (_t[2] - f.z) * 1.9; const l = hyp(vx, vy, vz), mx = l > 160 ? S.vm : S.v * 1.7 + (s.alarm > 0 ? 40 : 0); if (l > mx) { vx *= mx / l; vy *= mx / l; vz *= mx / l; } vx += s.vx; vy += s.vy; vz += s.vz; let k = 3.2; f.fr = Math.max(0, f.fr - dt * 1.6);
  for (const t of s.near) { const dx = f.x - t.x - t.vx * 0.12, dy = f.y - t.y, dz = f.z - t.z - t.vz * 0.12, r = t.S.fright + t.S.r * 0.4, d = hyp(dx, dy, dz); if (d < r) { const q = 1 - d / r, p = q * 330 / (d + 1) * (t.st === 'hunt' ? 1 : 0.55); vx += dx * p; vy += dy * p; vz += dz * p; k = 8; f.fr = 1; } }
  const v = hyp(vx, vy, vz), lim = f.fr > 0.2 ? S.vm : S.vm * 0.7; if (v > lim) { vx *= lim / v; vy *= lim / v; vz *= lim / v; } const e = Math.min(1, dt * k); f.vx += (vx - f.vx) * e; f.vy += (vy - f.vy) * e; f.vz += (vz - f.vz) * e; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; { const up = 4 - Math.max(8, S.top); if (f.y > up) { f.y = up; f.vy = Math.min(0, f.vy); } } // 背鰭高的魚離海面遠一點，才不會整片鰭露出水面
  if ((f.id + Life.frame) % 3 === 0) unstick(f, dt * 3, 1.2); face(f, dt, 3); if (S.glint && R() < dt * S.glint) f.flash = 0.55;
}
