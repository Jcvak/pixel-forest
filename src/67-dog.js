/* ───────── 狗狗 ─────────
   這個世界的主角。點畫面上的地方，牠就走過去、跑過去，點水面就跳下去游；沒有人叫牠的時候，照著自己的心情和天氣過日子。
   每一種行為是一段會自己往下走的劇本（ACT），演完或被打斷就換下一段；心情（體力、開心、無聊、濕、怕、餓）決定下一段演什麼。
   牠在水面上游泳，不會潛水；其他動物都不怕牠 */
CELL.dog = CELL_DOG; GROWN.dog = 1; TRUNK.dog = [11.5, -10.5, 4.2];
Object.assign(RATE, { mouth: 22, paw: 9, scratch: 12, bow: 7, chin: 4, howl: 5, tilt: 7, happy: 30, pant: 60, wet: 60, earBack: 6 });
const DOG_G = 420;
const DOG_ZH = { idle: '東張西望', stroll: '散步', trot: '小跑步', run: '奔跑', zoom: '開心地繞圈狂奔', sit: '坐著', lie: '趴著休息', sleep: '蜷起來睡覺', sniff: '低頭聞來聞去', bark: '汪汪叫', dig: '挖洞', roll: '躺在地上打滾', shake: '甩乾身體', stretch: '伸懶腰', scratch: '抓癢', tilt: '歪著頭看你', beg: '想跟你握手', howl: '仰頭長嚎', drink: '喝水', eat: '吃點心', swim: '用狗爬式游泳', order: '聽你的話過去', come: '跑過來找你', greet: '跑來跟你打招呼', bug: '追蝴蝶', nose: '鼻子上停了一隻蝴蝶', leaf: '追著落葉跑', flake: '張嘴接雪花', pounce: '撲進雪裡', view: '看風景', shelter: '找地方躲雨', spook: '被雷聲嚇到了', fetch: '撿球', tide: '跟海浪玩', dip: '想下水玩', ashore: '游回岸上', wait: '在水面等你', pet: '被摸得很舒服', chew: '啃骨頭', pal: '找朋友玩' };
/* 各種天氣讓牠多開心 */
const DOG_JOY = { sunny: 0.75, dawn: 0.65, sunset: 0.7, overcast: 0.55, windy: 0.65, rain: 0.42, storm: 0.15, rainbow: 0.92, fog: 0.5, snow: 0.95, night: 0.55, aurora: 0.75, tears: 0.75, meteor: 0.75 };
let Dog = null;

class Doggy extends Critter {
  constructor() {
    super('dog', { x: -560, z: 116, a: 0, hid: false, gone: 0, rad: 9, shadow: 8.5, size: DOG_SIZE, fk: 1 }); const P = this.cell.P; P.zd = new Float32Array(P.w * P.h);
    Object.assign(this, { mode: 'foot', side: 'land', base: 0, dip: 0, vt: 0, acc: 5, dt: 0, acts: [], fresh: null, last: '', en: 0.95, joy: 0.85, bore: 0.2, wetK: 0, tum: 0.5, tu: 1, tc: 0.8, wag: 0.4, jolt: 0, offT: 0, dryT: 0, jam: 0, lone: 0, cool: {}, toys: [], held: null, pal: null, follow: false, n: '', bond: 20, touch: -99, note: '', soak: 0, slope: 0 }); this.load();
  }
  /* 名字和感情記在這台電腦上 */
  load() { try { const d = JSON.parse(localStorage.getItem('pixel-forest-dog-v1') || 'null'); if (d) { this.n = String(d.n || '').slice(0, 16); if (Number.isFinite(d.bond)) this.bond = clamp(d.bond, 0, 100); } } catch {} }
  save() { try { localStorage.setItem('pixel-forest-dog-v1', JSON.stringify({ n: this.n, bond: this.bond })); } catch {} }
  love(k) { this.bond = clamp(this.bond + k, 0, 100); this.joy = clamp(this.joy + k * 0.03); this.save(); }
  get call() { return this.n || '狗狗'; }
  get sea() { return this.side === 'sea'; }
  /* 牠現在的心情 */
  feel() { return this.fear > 0.45 ? '有點害怕' : this.wetK > 0.55 && this.mode !== 'swim' ? '全身濕答答' : this.st === 'sleep' ? '睡得很香' : this.en < 0.25 ? '有點睏了' : this.tum < 0.12 ? '肚子餓了' : this.joy > 0.85 ? '超級開心' : this.bore > 0.8 ? '有點無聊' : this.joy > 0.55 ? '心情很好' : this.joy < 0.32 ? '悶悶的' : '很放鬆'; }
  saying() { return this.note || (this.mode === 'swim' && !['order', 'fetch', 'wait'].includes(this.st) ? DOG_ZH.swim : DOG_ZH[this.st] || DOG_ZH.idle); }

  /* ── 每一格 ── */
  tick(dt) {
    this.dt = dt; this.t += dt; this.sT += dt; this.g = {}; this.fix = {}; this.vt = 0; this.wagT = 0.25 + this.joy * 0.35; this.tuT = 1; this.tcT = 0.8; this.fast = false; this.sleep = false; this.tkBow = 0; this.limbs(dt); this.moods(dt); if (this.mode !== 'air') this.alarm(dt);
    if (!this.acts.length) this.begin(...this.choose()); const top = this.acts[this.acts.length - 1]; if (top && top.next().done) { const i = this.acts.indexOf(top); if (i >= 0) this.acts.splice(i, 1); }
    this.body(dt); this.toyTick(dt); this.lead(dt); this.show(dt);
  }
  /* 換一段劇本；over 是先插播一小段，演完再接著演原來的 */
  begin(st, ...o) { this.halt(); this.last = this.st; this.st = st; this.sT = 0; this.note = ''; this.dur = 0; this.acts = [ACT[st](this, ...o)]; }
  over(st, ...o) { this.acts.push(ACT[st](this, ...o)); }
  halt() { const L = this.acts; this.acts = []; for (const a of L.reverse()) a.return(); this.path = null; this.ta = null; this.setFree(); }
  /* 跟朋友玩到一半被叫走：讓對方也回去做自己的事 */
  setFree() { const c = this.pal; this.pal = null; if (c && c.duty && c.duty.o === this) relax(c); }

  /* ── 心情 ── */
  moods(dt) {
    const v = this.v, night = Eco.night, rest = this.st === 'sleep' ? 0.022 : this.st === 'lie' ? 0.007 : 0, home = Terra.k === 2; this.fear = Math.max(0, this.fear - dt * (home ? 0.09 : 0.05));
    this.en = clamp(this.en + (rest || -(v > 90 ? 0.011 : v > 40 ? 0.005 : 0.0016) * (night ? 1.5 : 1)) * dt); this.joy += (clamp((DOG_JOY[Weather.key] ?? 0.6) + this.bond * 0.0015 - this.fear * 0.4) - this.joy) * dt * 0.02; this.bore = clamp(this.bore + (v > 60 || this.pal ? -0.05 : this.st === 'sleep' ? -0.02 : 0.008) * dt); this.tum = clamp(this.tum - dt * 0.0016);
    const rain = this.roof() ? 0 : Eco.rain; this.wetK = this.mode === 'swim' ? 1 : clamp(this.wetK + (rain * 0.05 - (rain > 0.1 ? 0 : ['sunny', 'sunset', 'rainbow', 'windy'].includes(Weather.key) ? 0.035 : 0.018)) * dt);
    this.fur ??= 0; if (this.wetK > 0.62) this.fur = 1; else if (this.wetK < 0.4) this.fur = 0; for (const k in this.cool) this.cool[k] -= dt;
  }
  roof() { return this.x < 1300 && Terra.at(this.x, this.z).k === 2; }

  /* ── 會打斷現在這件事的狀況 ── */
  alarm(dt) {
    const st = this.st, under = Shore.sea && Ocean.Pet.under(); if (this.fear > 0.9 && !['spook', 'shelter', 'order', 'come'].includes(st)) { this.begin('spook'); return; }
    // 從水裡上來，或淋得濕透：先把水甩乾
    if (this.mode === 'foot' && this.wetK > 0.75 && !this.dry && Terra.at(this.x, this.z).w < Terra.f + 0.4 && (this.dryT += dt) > (this.vt > 80 ? 1.6 : 0.6) && this.acts.length === 1 && !(Eco.rain > 0.2 && !this.soak)) { this.dryT = 0; this.over('shake'); return; }
    if (this.mode === 'swim') { this.dryT = 0; this.soak = 1; }
    // 鏡頭離開了：跟上去；潛到海裡：在水面上等
    if (under) { if (st !== 'wait' && st !== 'order') this.begin('wait'); this.offT = 0; return; } if (st === 'wait') { this.begin('come'); return; }
    if (Room.on) { this.offT = 0; return; }
    // 主角不要一直躲在屋子、大石頭或樹幹後面：被擋住一陣子就跑出來
    if (this.sea || this.x > 1300 || this.mode !== 'foot' || ['order', 'come', 'greet', 'fetch', 'shelter', 'spook'].includes(st) || !this.veiled()) this.hidT = 0; else if ((this.hidT = (this.hidT || 0) + dt) > (this.pal ? 3.2 : 1.6)) { this.hidT = 0; this.begin('come'); return; }
    if (this.onView(-6)) this.offT = 0; else if ((this.offT += dt) > (st === 'sleep' ? 2.4 : 0.8) && st !== 'come' && !(st === 'greet' && this.sT < 9) && !(st === 'order' && this.sT < 9) && !(st === 'fetch' && this.sT < 14)) this.begin('come');
  }

  /* ── 身體：走、跑、跳、游 ── */
  body(dt) {
    const a = this.a, C = Math.cos(a), S = Math.sin(a); if (this.jolt > 0) { this.jolt = Math.max(0, this.jolt - dt * 7); this.fix.lift = Math.sin(this.jolt * PI) * 2.6; this.fix.pitch = Math.sin(this.jolt * PI) * 0.09; }
    if (this.mode === 'air') return this.fly(dt);
    if (this.ta !== null && this.vt < 4) { if (Math.abs(steer(this, this.ta, 5, dt)) < 0.05) this.ta = null; } else if (this.vt < 1) this.om = approach(this.om, 0, 12, dt);
    this.v = approach(this.v, this.vt, this.vt > this.v ? this.acc : this.mode === 'swim' ? 3 : 7, dt); if (this.v < 0.4 && !this.vt) this.v = 0; const q = this.v * dt;
    if (q > 0) { const k0 = Range.k(this.x, this.z), ok = (x, z) => { const k = Range.k(x, z); return k >= 0 && (k === k0 || Range.b[k0] || Range.pass(k0, k)); }, nx = this.x + C * q, nz = this.z + S * q; if (ok(nx, nz)) { this.x = nx; this.z = nz; this.jam = Math.max(0, this.jam - dt); } else { this.jam += dt; if (ok(nx, this.z)) this.x = nx; else if (ok(this.x, nz)) this.z = nz; else this.v *= 0.8; } }
    const T = Terra.at(this.x, this.z), f = T.f, w = T.w, deep = w - f > DEEP; this.wl = w; this.dep = w - f;
    if (this.mode === 'foot') {
      if (deep) { if (this.base - w > 4) return this.leap(C * Math.max(40, this.v), S * Math.max(40, this.v), 70); this.mode = 'swim'; this.dip = -14; this.wetFx(0.35); } else if (this.base - f > 7) return this.leap(C * Math.max(34, this.v), S * Math.max(34, this.v), 50); else this.base = approach(this.base, f, 20, dt);
      // 前面就是深水：跑起來的話直接跳下去；從平台上也用跳的
      if (this.v > 24 && this.vt > 24) { const L = this.base - w > 4 && w > -900 ? 15 : 24, B = Terra.at(this.x + C * L, this.z + S * L), d2 = B.w - B.f > DEEP, high = this.base - B.w > 6 && this.base - B.w < 30; if (d2 && (high || (this.v > 72 && this.dep < 4 && !this.shy)) && Range.line(this.x, this.z, this.x + C * L, this.z + S * L, true)) return this.leap(C * Math.max(high ? 74 : 96, this.v), S * Math.max(high ? 74 : 96, this.v), high ? 118 : 104); }
      this.slope = 0; if (this.x > 1400 && T.k !== 2) { const p = Terra.at(this.x + C * 11, this.z + S * 11).f - Terra.at(this.x - C * 11, this.z - S * 11).f; this.slope = clamp(Math.atan(p / 22), -0.4, 0.4); }
      if (this.dep > 0.8 && this.v > 6 && R() < dt * (6 + this.v * 0.16)) this.wade(); this.stride(dt);
    } else {
      this.slope = 0; const ahead = Terra.at(this.x + C * 15, this.z + S * 15), want = w - SWIM + Math.sin(this.t * 3.1) * 0.7 + Math.sin(this.ph * TAU * 2) * 0.35;
      if (ahead.k === 2 && this.vt > 4 && Range.line(this.x, this.z, this.x + C * 22, this.z + S * 22, true)) return this.leap(C * 52, S * 52, 172); if (!deep && w - f < DEEP - 3) { this.mode = 'foot'; this.v *= 0.7; return; }
      this.dip += ((want - this.base) * 38 - this.dip * 6.5) * dt; this.base = Math.max(w - SWIM - 7, this.base + this.dip * dt); this.ph = mod(this.ph + dt * (0.95 + this.v / 34), 1); this.g.mv = 1; this.fix.swim = 1; this.fix.bank = Math.sin(this.ph * TAU) * 0.05; this.tuT = 0.62; this.tcT = 0.55; this.wagT *= 0.4;
      if ((this.wake = (this.wake || 0) + this.v * dt + dt * 2) > 6) { this.wake = 0; this.ripple(this.x - C * 8, this.z - S * 8, 0.35 + this.v * 0.012); if (this.v > 20 && R() < 0.5) this.drops(2, 0.5); if (R() < 0.35) this.voice('paddle', 0.5); }
    }
  }
  fly(dt) {
    let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt; const k = Range.k(nx, nz); if (k < 0 || Range.b[k] && !Range.b[Range.k(this.x, this.z)]) { nx = this.x; nz = this.z; } this.x = nx; this.z = nz; this.vh -= DOG_G * dt; this.base += this.vh * dt; this.fix.air = clamp(0.6 + this.vh / 220, 0.35, 1); this.fix.pitch = clamp(this.vh / 260, -0.5, 0.45) * (Math.hypot(this.vx, this.vz) > 20 ? 1 : 0.2); this.g.run = 1; this.fast = true;
    const T = Terra.at(nx, nz), deep = T.w - T.f > DEEP; this.wl = T.w; this.dep = T.w - T.f; if (this.vh > 0) return;
    if (deep ? this.base < T.w - 8 : this.base <= T.f) { const hit = -this.vh; this.fell = true; this.v = Math.hypot(this.vx, this.vz) * (deep ? 0.35 : 0.8); this.vh = 0; if (deep) { this.mode = 'swim'; this.dip = -Math.min(70, hit * 0.4); this.wetFx(clamp(hit / 120, 0.5, 1.4)); } else { this.mode = 'foot'; this.base = T.f; if (T.w > T.f + 0.6) this.wetFx(0.4); else this.dust(hit > 90 ? 6 : 3, 0.9); this.voice('land', clamp(hit / 160, 0.3, 1)); } }
  }
  leap(vx, vz, vh) { this.vx = vx; this.vz = vz; this.vh = vh; this.mode = 'air'; this.dust(3, 0.7); }
  /* 原地或往前一小跳 */
  hop(vh = 80, fwd = 0) { if (this.mode !== 'foot') return; this.leap(Math.cos(this.a) * fwd, Math.sin(this.a) * fwd, vh); }
  stride(dt) {
    stride(this, dt, 24, 120, 14.1, 45, (k) => { if (!this.onView(20)) return; if (this.dep > 0.8) { this.voice('wade', 0.5); return; } if (this.sea) { if (k > 0.5) this.dust(1, 0.7); } else { print(this, 8, this.foot * 1.6, 1.4); print(this, -7, this.foot * 1.6, 1.4); if (k > 0.5) dust(this, 1, 0.8); } this.voice('step', 0.5 + k * 0.4); });
    this.tuT -= (this.g.run || 0) * 0.25; if ((this.g.run || 0) > 0.6 && this.fear < 0.4) { this.g.mouth = Math.max(this.g.mouth || 0, 0.45); this.g.pant = 1; this.g.earBack = 0.55; }
  }
  /* 沿著路線走；回傳是否到了 */
  walk(v, turn = 5.5) {
    // 跳過一段距離後，從落腳的地方重新找路，才不會回頭去踩已經跳過的點
    if (this.jam > 0.4 && !(this.re > this.t)) { this.re = this.t + 1.2; this.fell = true; this.jam = 0; }
    if (this.fell && this.mode !== 'air') { this.fell = false; const L = this.path; if (L && L.length) this.path = Range.find(this.x, this.z, ...L[L.length - 1]) || L; }
    const P = this.path, dt = this.dt; this.walkT += dt; if (!P || !P.length) { this.path = null; return true; } if (this.mode === 'air') return false; if (this.mode === 'swim') v = v > 90 ? 50 : Math.min(36, v < 20 ? v : 36); else if (this.dep > 3) v *= 0.62;
    let [wx, wz] = P[0], d = Math.hypot(wx - this.x, wz - this.z); while (P.length > 1 && d < Math.max(10, this.v * 0.15)) { P.shift(); [wx, wz] = P[0]; d = Math.hypot(wx - this.x, wz - this.z); }
    if (P.length === 1 && d < Math.max(4, this.v * 0.06) || this.jam > (d < 50 ? 0.6 : 1.8) || this.walkT > 7 + this.far / v * 2.4) { this.path = null; this.jam = 0; return true; }
    const a = d > 8 && this.x < 1100 && this.mode === 'foot' ? Flesh.skirt(this, wx, wz) : Math.atan2(wz - this.z, wx - this.x), da = steer(this, a, turn, dt); this.ta = null; this.vt = v * clamp(1.3 - Math.abs(da) / 1.15, 0.12, 1) * (P.length === 1 ? clamp(d / (v * 0.35), 0.25, 1) : 1); return false;
  }
  send(x, z) { const q = Range.clear(x, z); if (!q) return false; [this.tx, this.tz] = q; this.fell = false; this.path = Range.find(this.x, this.z, ...q); this.walkT = 0; this.jam = 0; this.far = this.path ? this.path.reduce((s, p, i, P) => s + Math.hypot(p[0] - (i ? P[i - 1][0] : this.x), p[1] - (i ? P[i - 1][1] : this.z)), 0) : 0; return !!this.path; }

  /* ── 水、沙、聲音：在樹林和在海邊各有各的畫法 ── */
  get X() { return this.x - SHORE.OFF; }
  wetFx(k) { this.wetK = 1; if (this.x > 1300) { Ocean.Pet.splash(this.X, this.z, 0.35 + k * 0.75); if (k > 0.6) Ocean.Pet.bubbles(this.X, -10, this.z, Math.round(8 * k)); } else { splash(this.x, this.z, Math.round(5 + 12 * k), 0.7 + k * 0.5, undefined, Pond.H); ring(this.x, this.z, 8 + 8 * k, 0.6, 0.5, Pond.H); Pond.drop(this.x, this.z, 0.8 + 1.6 * k, 7); snd('splash', this, 0.35 + k * 0.5); } }
  ripple(x, z, k) { if (this.x > 1300) Ocean.Pet.ripple(x - SHORE.OFF, z, 6, -k * 0.9); else Pond.drop(x, z, k * 0.5, 3); }
  drops(n, w = 1, h = 18) { if (this.x > 1300) Ocean.Pet.spray(this.X, Math.max(this.base + 4, this.wl) + SHORE.LIFT + (h - 18), this.z, n, w); else for (let i = 0; i < n; i++) { const a = R() * TAU, s = R.range(12, 46) * w; bit(this.x + Math.cos(a) * 5, Math.max(this.base + h * 0.6, this.wl + 1), this.z + Math.sin(a) * 4, Math.cos(a) * s, R.range(12, 48) * w, Math.sin(a) * s * 0.7, { life: R.range(0.35, 0.7), g: 150, c: [0.82, 0.93, 1], a: 0.9, s: R() < 0.4 ? 1 : 0.5 }); } }
  /* 甩水：水珠從身上的第 u 段（0 頭、1 尾巴）往兩側甩出去 */
  sling(u) {
    const C = Math.cos(this.a), S = Math.sin(this.a), o = lerp(13, -11, u), x = this.x + C * o, z = this.z + S * o, h = this.base + lerp(21, 14, u) + R.range(-3, 4), v = R.sign() * R.range(30, 86), f = R.range(-14, 14), vx = -S * v + C * f, vz = C * v + S * f, vh = R.range(-6, 66), e = R.sign() * 3;
    if (this.x > 1300) Ocean.Pet.drop(x - SHORE.OFF - S * e, h + SHORE.LIFT, z + C * e, vx, vh, vz); else bit(x - S * e, h, z + C * e, vx, vh, vz * 0.8, { life: R.range(0.35, 0.75), g: 170, c: [0.82, 0.93, 1], a: 0.9, s: R() < 0.45 ? 1 : 0.5 });
  }
  wade() { this.ripple(this.x + R.range(-6, 6), this.z + R.range(-4, 4), 0.4); this.drops(this.v > 60 ? 3 : 1, 0.55); }
  dust(n, pw) { if (this.x > 1300) { if (this.dep < 1 && Terra.at(this.x, this.z).k !== 2) Ocean.Pet.sand(this.X, this.base + SHORE.LIFT, this.z, n, pw); } else if (this.dep < 1) dust(this, n, pw); }
  voice(k, v = 1) { if (CAM.x > 1250) Ocean.Sound.at(k, this.X, this.base + SHORE.LIFT + 16, this.z, v); else snd('dog', k, this, v); }
  bark(k = 1) { this.voice(k < 0.6 ? 'boof' : 'bark', k); this.jolt = 1; this.mouthT = 0.17; this.earV -= 6; }

  /* ── 眼睛看哪裡 ── */
  cursor() { const s = Shore.sea, M2 = s ? Ocean.Mouse : Mouse, still = s ? M2.still : M2.idle; if (!M2.on || still < 0.35 || still > 9 || this.p <= 0) return null; const dx = M2.sx - this.sx, dy = M2.sy - this.sy, d = Math.hypot(dx, dy); return d > 150 ? null : { dx, dy, d }; }
  gaze(k = 1) {
    const g = this.g, c = this.cursor(); if (c) { const top = this.eye().top, d = angd(Math.atan2(lerp(16, c.dy / Math.max(0.35, this.eye().s), top), c.dx), this.a); if (Math.abs(d) > 1.5 && this.v < 2 && R() < 0.03) this.ta = this.a + d; g.yaw = clamp(d, -1.15, 1.15); g.look = clamp(-c.dy / 46, -1, 1) * (1 - top); g.tilt = Math.sin(this.t * 0.9) > 0.55 ? 1 : 0; return; }
    if ((this.lookT -= this.dt) < 0) { this.lookT = R.range(0.7, 2.8); this.look = R() < 0.45 ? 0 : R.range(-0.8, 1); this.yaw = R() < 0.4 ? 0 : R.range(-0.95, 0.95); } g.look = this.look * k; g.yaw = this.yaw * k * (this.v > 6 ? 0.45 : 1);
  }
  peer(x, h, z) { const g = this.g; g.yaw = clamp(angd(Math.atan2(z - this.z, x - this.x), this.a), -1.15, 1.15); g.look = clamp((h - this.base - 26) / 34, -1.2, 1.3); }
  face(x, z) { this.ta = Math.atan2(z - this.z, x - this.x); }
  /* 平視時側著身子比較好看 */
  settle() { if (this.eye().top > 0.35) return; const b = Math.cos(this.a) >= 0 ? 0 : PI, d = angd(this.a, b); if (Math.abs(d) > 0.8) this.ta = b + Math.sign(d) * R.range(0.15, 0.7); }
  eye() { return petEye(this.x) ? { s: Ocean.CAM.s, top: clamp(Ocean.CAM.e) } : { s: CAM.s, top: CAM.top }; }
  onView(m = 0) { const p = petProj(this.x, this.base + 14, this.z); return p.p > 0 && p.x > -m && p.x < VIEW.W + m && p.y > -m && p.y < VIEW.H + m * 1.5; }
  /* 在深度 z，畫面有多寬（從中間到旁邊） */
  veiled(x = this.x, z = this.z) { return Home.hides(x, z) || covered(x, z) > 0.62 || this.blurred(x, z); }
  /* 鏡頭前面那排模糊的樹叢有沒有擋到 */
  blurred(x, z) { if (CAM.e > 0.45 || x > 1300) return false; const q = petProj(x, 12, z), m = q.x, n = q.y; if (q.p <= 0) return false; for (const p of FORE.plants) if (p.mode === 1 && Math.abs(p.sx - m) < p.ref.w * 0.5 + 6 && onSprite(p, m, n, 2)) return true; return false; }
  half(z) { const x = clamp(CAM.x, -1000, 3300), p = petProj(x, x > 1400 ? Terra.at(x, z).f : 0, z).p; return p > 0 ? VIEW.half / p : 240; }
  /* 畫面裡的一塊空地；o: { wet 要水面、near 不要離太遠、front 靠近觀者 } */
  spot(o = {}) {
    let b = null, bs = -1e9; const zs = this.x < 1300 ? roamZ(this) : [-190, 150]; if (zs[0] > zs[1]) zs.reverse();
    for (let i = 0; i < 26; i++) {
      const z = o.front ? R.range(lerp(zs[0], zs[1], 0.62), zs[1]) : R.range(...zs), x = CAM.x + R.range(-0.8, 0.8) * this.half(z), k = Range.k(x, z); if (k < 0 || Range.b[k]) continue; const wet = Range.t[k] === 1; if (wet !== !!o.wet) continue; const T = Terra.at(x, z), q = petProj(x, T.f > T.w ? T.f : T.w, z); if (q.p <= 0 || q.x < 34 || q.x > VIEW.W - 34 || q.y < 44 || q.y > VIEW.H - 26) continue; const d = Math.hypot(x - this.x, z - this.z);
      let s = R() * 60 + Math.min(1.2, q.p) * 34 - (o.near ? Math.max(0, d - o.near) * 1.2 : 0) - (d < 40 ? 60 : 0); if (x < 1500) { if (Home.hides(x, z)) s -= 200; if (s > bs && this.blurred(x, z)) s -= 90; if (s > bs) s -= covered(x, z) * 90; } if (s > bs) { bs = s; b = [x, z]; }
    } return b;
  }

  /* ── 畫出來 ── */
  /* 樹林裡由森林畫，走上沙灘之後換海那一側畫；交界在樹林的邊緣，兩邊各退一點才不會來回跳 */
  place() { const m = Shore.mode; if (m === 'land') return 'land'; if (m === 'sea') return 'sea'; return this.x > shoreEdge(this.z) + (this.side === 'sea' ? 20 : 60) ? 'sea' : 'land'; }
  show(dt) {
    const g = this.g, F = this.fix; if (this.mouthT > 0) { this.mouthT -= dt; g.mouth = 1; this.po.mouth = Math.max(this.po.mouth || 0, 0.8); } if (this.fur) g.wet = 1; this.blend(dt); this.h = this.base; this.side = this.place(); this.land = this.x < 1250 && this.mode === 'foot' ? true : this.mode;
    this.tu = approach(this.tu, clamp(this.tuT - this.fear * 1.1), 5, dt); this.tc = approach(this.tc, this.tcT, 5, dt); F.tailUp = this.tu; F.tailCurl = this.tc; this.wag = approach(this.wag, this.wagT, 4, dt); this.wagP = (this.wagP || 0) + dt * (7 + this.wag * 12); this.tail = clamp(this.tail * 0.5 + Math.sin(this.wagP) * this.wag * 0.85, -1.2, 1.2); this.tailV = Math.cos(this.wagP) * this.wag * 7; if (this.slope) F.pitch = (F.pitch || 0) + this.slope * 0.8; if (!this.sea && this.wl > this.base) F.cut = (this.wl - this.base) / this.size; this.shadow = this.mode === 'swim' ? 0 : 8.5; if (this.fk !== VIEW.dk) this.poseT = 0;
    const q = petProj(this.x, this.base + this.hb, this.z); this.sx = q.x; this.sy = q.y; this.p = q.p; const on = q.p > 0 && q.x > -80 && q.x < VIEW.W + 80 && q.y > -90 && q.y < VIEW.H + 110, e = this.sea ? Ocean.CAM.s : CAM.e;
    const fast = this.fast || this.v > 40 || Math.abs(this.om) > 2.4 || Math.abs(e - (this.pe ?? -1)) > 0.002 || this.fix.shk !== undefined, rate = fast ? 1 / 30 : 1 / 18; this.poseT -= dt; if (this.poseT > rate) this.poseT = rate; if (on && this.poseT <= 0) { this.poseT = rate; this.pe = e; this.paint(e); } if (fast || this.mode !== 'foot' || Math.abs(this.x - this.px) + Math.abs(this.z - this.pz) > 5) { this.px = this.x; this.pz = this.z; }
    if (Fur.on) { if (Fur.step(this, dt, fast)) { this.px = this.x; this.pz = this.z; } }
  }
  /* 嘴巴在哪裡：叼東西、停蝴蝶用 */
  mark(k) { return k === 'head' && Fur.on ? Fur.mouth(this) : super.mark(k); }
  paint(e) { const s = petEye(this.x); this.cell.P.cam = s ? Ocean.CAM : null; this.cell.P.smooth = !(s && Ocean.CAM.dep > 0); this.fk = VIEW.dk; super.paint(); this.pe = e; }

  /* ── 玩具：球、骨頭，還有點地面時的小腳印記號 ── */
  toyTick(dt) {
    for (let i = this.toys.length - 1; i >= 0; i--) {
      const q = this.toys[i]; q.t += dt; if (q.k === 'mark') { if (q.t > 0.9) this.toys.splice(i, 1); else q.al = clamp((0.9 - q.t) * 3); continue; } if (q.held) { const [x, h, z] = this.mark('head'); q.x = x + Math.cos(this.a) * 1.5; q.h = h - (Fur.on ? 1 : 3.4); q.z = z + Math.sin(this.a) * 1.5 + 0.5; q.vx = q.vh = q.vz = 0; continue; } if (q.life && q.t > q.life) { this.toys.splice(i, 1); continue; }
      const T = Terra.at(q.x, q.z), y = Math.max(T.f, T.w); q.vh -= 300 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.h += q.vh * dt; const fl = T.w > T.f ? T.w - 1 : T.f; void y;
      if (q.h <= fl) { if (T.w > T.f) { if (q.vh < -60) { if (q.x > 1300) Ocean.Pet.splash(q.x - SHORE.OFF, q.z, 0.3); else { splash(q.x, q.z, 5, 0.7, undefined, Pond.H); Pond.drop(q.x, q.z, 1, 4); snd('splash', q, 0.25); } } q.h = fl; q.vh = 0; q.vx *= Math.exp(-dt * 2.4); q.vz *= Math.exp(-dt * 2.4); } else { q.h = fl; if (q.vh < -40) { q.vh *= q.k === 'ball' ? -0.52 : -0.2; this.voice('tock', clamp(-q.vh / 90, 0.2, 0.8)); } else q.vh = 0; q.vx *= Math.exp(-dt * 1.7); q.vz *= Math.exp(-dt * 1.7); if (T.k === 0 && q.x > 1400) { const p = Terra.at(q.x + 6, q.z).f - Terra.at(q.x - 6, q.z).f; if (Math.abs(p) > 3) q.vx -= p * 2 * dt; } } }
      const k = Range.k(q.x, q.z); if (k >= 0 && Range.b[k] && q.h < fl + 14) { q.vx *= -0.6; q.vz *= -0.6; q.x += q.vx * dt * 2; q.z += q.vz * dt * 2; }
    }
  }
  toy(k, o) { const q = { k, x: this.x, h: 20, z: this.z, vx: 0, vh: 0, vz: 0, t: 0, al: 1, held: false, ref: DogArt[k], ...o }; this.toys.push(q); return q; }
  drop(q) { const i = this.toys.indexOf(q); if (i >= 0) this.toys.splice(i, 1); if (this.held === q) this.held = null; }
  /* 鏡頭跟著狗狗走，直到使用者自己移動畫面 */
  lead() { if (!this.follow) return; const s = Shore.sea, C = s ? Ocean.Cam : Cam; if (C.drag || C.keys || C.roll || C.goalX || Room.on || (s && Ocean.Villa.on) || C.to || s && C.follow) { this.follow = false; return; } C.userT = Math.max(C.userT, 8); const d = this.x + Math.cos(this.a) * 26 - CAM.x; C.v = approach(C.v, clamp(d * 1.6, -300, 300), 5, this.dt); }

  /* ── 使用者叫牠做事 ── */
  /* 點地面或水面：過去。連點兩下就全速衝刺 */
  order(x, z) {
    const q = Range.clear(x, z); if (!q) return; if (this.st === 'fetch' && this.note === '等你再丟一次') return this.throwBall(q); // 牠叼著球回來等：點哪裡，球就丟到哪裡
    const n = performance.now(), fast = n - (this.clickT || 0) < 380; this.clickT = n; const wet = Range.t[Range.k(...q)] === 1, T = Terra.at(...q); this.toys = this.toys.filter((t) => t.k !== 'mark'); this.toy('mark', { x: q[0], z: q[1], h: Math.max(T.f, T.w) + 0.6 }); this.earV += 9; if (this.held && this.st !== 'fetch') { this.held.held = false; this.held = null; } this.bore = Math.max(0, this.bore - 0.3); this.begin('order', q[0], q[1], fast, wet);
  }
  pet() { const fresh = this.t - this.touch > 25; this.touch = this.t; this.love(fresh ? 4 : 0.8); this.begin('pet', fresh); }
  feed() { this.begin('eat'); }
  throwBall(p) { for (const q of this.toys.filter((q) => q.k === 'ball')) this.drop(q); this.begin('fetch', p); }
}

/* 小圖：球、骨頭、腳印 */
const DogArt = { init() { const k = { r: [M.red, 0.95], R: [M.red, 1.2], d: [M.red, 0.6], w: [M.mark, 1.08], g: [M.mark, 0.72], b: [M.fur, 1.02], s: [M.fur, 0.74], y: [M.fire, 0.7] }; this.ball = PUP.still(['.rr.', 'rRrw', 'rrwd', '.wd.'], k, 2, 4); this.bone = PUP.still(['b....b', 'bbbbbb', 'bssssb', 's....s'], k, 3, 3); this.mark = PUP.still(['.w.w.w.', '.w.w.w.', '...w...', '.wwwww.', '.wwgww.'], k, 3, 3); } };
/* 建好通行圖之後才放狗狗進場 */
function buildDog() { DogArt.init(); Range.init(); Dog = new Doggy(); Dog.begin('greet', true); Dog.cool.sleep = 75; }
