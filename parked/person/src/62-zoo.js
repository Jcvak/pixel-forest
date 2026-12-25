/* ───────── 動物的生活（一）：地面與樹上 ─────────
   每隻動物：感知天氣、風、雷聲、游標、同伴與食物 → 決定要做什麼 → 在地面上找路、轉向、前進 → 轉成骨架姿勢。
   位置是平面上的 (x, z)，朝向是任意角度，所以會繞過池塘和樹幹、從林子深處走出來，也會朝鏡頭走近 */
const F_FLAT = 4096, F_ANIM = 256 | F_NOSNOW, F_REFL = 64 | 128 | F_NOSNOW | F_NODAP, F_KOI = 512 | 128 | F_NOSNOW | F_NODAP;
const snd = (fn, ...a) => { const S = window.Sound; if (S && S[fn]) return S[fn](...a); };
const pickW = (o) => { let s = 0; for (const k in o) s += Math.max(0, o[k]); let r = R() * s; for (const k in o) if (o[k] > 0 && (r -= o[k]) <= 0) return k; };
const angd = (a, b) => mod(a - b + PI, TAU) - PI; // 從 b 轉到 a 的最短角度
const gap2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* 動態圖集：每隻動物一格，姿勢改變時才重新上傳畫到的那一塊 */
const PUP = {
  W: 2048, H: 1024, x: 0, y: 0, rowH: 0, cells: [], spare: {}, tA: null, tB: null,
  init() { this.tA = makeTex(this.W, this.H); this.tB = makeTex(this.W, this.H); window.PUP = this; },
  cell(w, h, ox, oy) { const old = this.spare[w + 'x' + h]; if (old && old.length) { const c = old.pop(); c.ref.ax = c.P.ox = ox; c.ref.ay = c.P.oy = oy; return c; } if (this.x + w > this.W) { this.x = 0; this.y += this.rowH + 1; this.rowH = 0; } if (this.y + h > this.H) throw new Error('動物圖集空間不足'); const P = new Puppet(w, h), c = { P, ref: { u: this.x, v: this.y, w, h, ax: ox, ay: oy } }; P.ox = ox; P.oy = oy; this.x += w + 1; this.rowH = Math.max(this.rowH, h); this.cells.push(c); return c; },
  /* 離開森林的動物把格子還回來，給之後出生的用 */
  release(c) { const P = c.P, k = c.ref.w + 'x' + c.ref.h; P.A.fill(0); P.m.fill(0); P.bb = P.ub = [0, 0, P.w - 1, P.h - 1]; P.dirty = true; (this.spare[k] = this.spare[k] || []).push(c); },
  /* 能容納任何朝向與仰角的一格：r 是水平半徑，up、dn 是上下範圍 */
  body(r, up, dn, s) { return this.cell(Math.ceil(r * s) * 2 + 4, Math.ceil(up * s) + Math.ceil(dn * s) + 5, Math.ceil(r * s) + 2, Math.ceil(up * s) + 2); },
  /* 用文字畫的小圖：蝴蝶、蝙蝠、莓果 */
  still(rows, map, ax, ay) { const h = rows.length, w = Math.max(...rows.map((q) => q.length)), c = this.cell(w + 2, h + 2, ax + 1, ay + 1), P = c.P; P.begin(); rows.forEach((q, y) => [...q].forEach((ch, x) => { const m = map[ch]; if (!m) return; const i = (y + 1) * P.w + x + 1; P.m[i] = m[0]; P.s[i] = m[1] ?? 1; P.nx[i] = m[2] ?? 0; P.ny[i] = m[3] ?? -0.35; P.g[i] = 250; })); P.bb = [0, 0, P.w - 1, P.h - 1]; P.finish({ outline: 0 }); return c.ref; },
  upload() {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const { P, ref } of this.cells) { if (!P.dirty) continue; P.dirty = false; const [x0, y0, x1, y1] = P.ub, w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 1 || h < 1) continue; gl.pixelStorei(gl.UNPACK_ROW_LENGTH, P.w); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); for (const [t, d] of [[this.tA, P.A], [this.tB, P.B]]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, ref.u + x0, ref.v + y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); } }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  },
};

/* 各種天氣下會出來活動的機率 */
const HABIT = {
  //          晴   晨   夕   陰   風   雨   雷   虹   霧   雪   夜   極光
  deer:      [1, 1, 1, 1, 0.8, 0.7, 0, 1, 1, 1, 0.7, 1],
  stag:      [0, 0.8, 0.4, 0.2, 0, 0, 0, 0, 1, 0.6, 0.5, 1],
  fox:       [0.5, 0.6, 0.8, 0.6, 0.6, 0.35, 0, 0.6, 0.5, 1, 0.8, 0.9],
  rabbit:    [1, 1, 1, 0.9, 0.8, 0.3, 0, 1, 0.8, 1, 0.5, 0.6],
  squirrel:  [1, 0.8, 0.7, 1, 0.9, 0, 0, 1, 0.4, 0.8, 0, 0],
  hedgehog:  [0, 0.3, 1, 0.5, 0, 0.9, 0, 0.8, 0.8, 0, 1, 0],
  frog:      [0.7, 0.4, 0.8, 0.6, 0.4, 1, 0.4, 1, 0.7, 0, 1, 0],
  bird:      [1, 1, 0.7, 0.8, 0.6, 0.3, 0, 1, 0.5, 0.5, 0, 0],
  butterfly: [1, 0.35, 0.5, 0.35, 0, 0, 0, 1, 0, 0, 0, 0],
  dragonfly: [1, 0.2, 1, 0.5, 0, 0, 0, 1, 0, 0, 0, 0],
  bat:       [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
};
const habit = (k) => (HABIT[k] ? HABIT[k][WEATHER_KEYS.indexOf(Weather.key)] : 1);

const Zoo = { list: [], food: [], perches: [], on: true };
const Eco = { night: false, rain: 0, storm: false, cold: false, wind: 0 };

/* ── 通行圖：水面、樹幹、石頭與灌木不能走，踩出來的小徑比較好走 ── */
const Nav = {
  S: 12, W: 184, D: 72, x0: -1104, z0: -640, run: 0,
  init() {
    const { W, D, S } = this, n = W * D; this.b = new Uint8Array(n); this.c = new Float32Array(n); this.gs = new Float64Array(n); this.fr = new Int32Array(n); this.id = new Int32Array(n); this.cl = new Int32Array(n);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const x = this.x0 + (i + 0.5) * S, z = this.z0 + (j + 0.5) * S, k = j * W + i; this.b[k] = i < 1 || j < 1 || i > W - 2 || j > D - 2 || Pond.e(x, z) > -0.08 ? 1 : 0; this.c[k] = Gmap.trail(x, z) > 0.45 ? 0.6 : 1; }
    for (const [x, z, r] of World.block) { const q = r + 5, [i0, j0] = this.ij(x - q, z - q), [i1, j1] = this.ij(x + q, z + q); for (let j = Math.max(0, j0); j <= Math.min(D - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) if (Math.hypot(this.x0 + (i + 0.5) * S - x, this.z0 + (j + 0.5) * S - z) < q) this.b[j * W + i] = 1; }
    for (const [x0, z0, x1, z1] of World.rects) { const m = 5, [i0, j0] = this.ij(x0 - m, z0 - m), [i1, j1] = this.ij(x1 + m, z1 + m); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = this.x0 + (i + 0.5) * S, z = this.z0 + (j + 0.5) * S; if (x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m) this.b[j * W + i] = 1; } }
    // 被圍住、從院子走不到的小空隙也算擋住：不然會挑中那裡當目的地，結果一步都動不了
    const see = new Uint8Array(n), q = [this.free(Home.yard[0], Home.yard[1])]; see[q[0]] = 1; while (q.length) { const k = q.pop(); for (const m of [k - 1, k + 1, k - W, k + W]) if (!see[m] && !this.b[m]) { see[m] = 1; q.push(m); } } for (let k = 0; k < n; k++) if (!see[k]) this.b[k] = 1;
  },
  ij(x, z) { return [Math.floor((x - this.x0) / this.S), Math.floor((z - this.z0) / this.S)]; },
  k(x, z) { const [i, j] = this.ij(x, z); return i < 0 || j < 0 || i >= this.W || j >= this.D ? -1 : j * this.W + i; },
  at(k) { return [this.x0 + (k % this.W + 0.5) * this.S, this.z0 + (Math.floor(k / this.W) + 0.5) * this.S]; },
  ok(x, z) { const k = this.k(x, z); return k >= 0 && !this.b[k]; },
  /* 最近的可站立格子 */
  free(x, z) { const [i, j] = this.ij(x, z); let b = -1, bd = 1e9; for (let r = 0; r < 14 && b < 0; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r) continue; const a = i + u, c = j + v; if (a < 0 || c < 0 || a >= this.W || c >= this.D) continue; const k = c * this.W + a; if (this.b[k]) continue; const [px, pz] = this.at(k), d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; b = k; } } return b; },
  line(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 5); for (let i = 0; i <= n; i++) if (!this.ok(lerp(ax, bx, i / n || 0), lerp(az, bz, i / n || 0))) return false; return true; },
  /* A* 找路，再把鋸齒拉直；到不了就回傳 null */
  find(ax, az, bx, bz) {
    if (Math.hypot(bx - ax, bz - az) < 130 && this.line(ax, az, bx, bz)) return [[bx, bz]];
    const { W, b, c, gs, fr, id, cl } = this, s = this.free(ax, az), e = this.free(bx, bz), run = ++this.run; if (s < 0 || e < 0) return null; const ei = e % W, ej = (e / W) | 0, H = [], hz = (k) => { const u = Math.abs(k % W - ei), v = Math.abs(((k / W) | 0) - ej); return (Math.max(u, v) + 0.414 * Math.min(u, v)) * 0.6; };
    const up = (f, k) => { let i = H.length; H.push([f, k]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, k]; }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= H.length) break; if (j + 1 < H.length && H[j + 1][0] < H[j][0]) j++; if (H[j][0] >= l[0]) break; H[i] = H[j]; i = j; } H[i] = l; } return t[1]; };
    gs[s] = 0; fr[s] = -1; id[s] = run; up(hz(s), s); let hit = false;
    while (H.length) { const k = pop(); if (k === e) { hit = true; break; } if (cl[k] === run) continue; cl[k] = run; // 每格只展開一次，否則重複的格子會一路倍增
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const n = k + v * W + u; if (b[n] || cl[n] === run) continue; if (u && v && (b[k + u] || b[k + v * W])) continue; const g = gs[k] + (u && v ? 1.414 : 1) * c[n]; if (id[n] === run && gs[n] <= g) continue; id[n] = run; gs[n] = g; fr[n] = k; up(g + hz(n), n); } }
    if (!hit) return null; const P = []; for (let k = e; k >= 0; k = fr[k]) P.push(this.at(k)); P.reverse(); const out = []; let [x, z] = this.ok(ax, az) ? [ax, az] : P[0], i = 0; if (!this.ok(ax, az)) out.push(P[0]);
    while (i < P.length - 1) { let j = i + 1; while (j + 1 < P.length && Math.hypot(P[j + 1][0] - x, P[j + 1][1] - z) < 78 && this.line(x, z, P[j + 1][0], P[j + 1][1])) j++; [x, z] = P[j]; out.push(P[j]); i = j; }
    if (this.ok(bx, bz) && out.length) out[out.length - 1] = [bx, bz]; else out.push([bx, bz]); return out;
  },
};

/* 某個地面位置是不是在畫面外（m 是以世界單位計的邊距） */
const offView = (x, z, m = 0) => { proj(x, 0, z); const p = PR.p; return p <= 0 || PR.x < -m * p || PR.x > VIEW.W + m * p || PR.y < -m * p * CAM.s - 4 || PR.y > VIEW.H + m * p * 1.5; };
const roamZ = (c) => [Math.max(c.zmin, CAM.zF + 26), Math.max(Math.min(c.zmax, CAM.zN - 22), CAM.zF + 60)];
/* 在畫面看得到的地面上挑一塊空地，離其他動物越遠越好 */
function spot(c, k = 0.42) {
  const [z0, z1] = roamZ(c); let best = [c.x, c.z], bs = -1e9;
  for (let i = 0; i < 14; i++) {
    const z = R.range(z0, z1), p = DIST / (DIST - z * CAM.c), x = CAM.x + R.range(-k, k) * VIEW.W / p; if (!Nav.ok(x, z)) continue; let s = R() * 30 + 40 * Math.min(1, p) * (1 - CAM.top) + (Gmap.trail(x, z) > 0.5 ? 8 : 0) - (Home.hides(x, z) ? 160 : 0), m = 90;
    for (const o of Zoo.list) if (o !== c && !o.hid && o.land) m = Math.min(m, Math.hypot(o.x - x, o.z - z), o.v > 2 ? Math.hypot(o.tx - x, o.tz - z) : 90); s += m; if (s > bs) { bs = s; best = [x, z]; }
  }
  return best;
}
/* 畫面外的入口：左右兩側；鏡頭升高後也會從上緣或下緣走進來 */
function gate(c, near, from) {
  const [z0, z1] = roamZ(c), m = 34 * c.size + 12; let best = null, bs = 1e9;
  for (let i = 0; i < 16; i++) {
    let x, z; const r = R(); if (r < (CAM.e > 0.3 ? 0.55 : 1)) { z = R.range(z0, z1); x = CAM.x + R.sign() * (VIEW.half / (DIST / (DIST - z * CAM.c)) + m); } else { z = r < 0.8 ? CAM.zF - 20 : CAM.zN + 40 + 30 * c.size; if (z < Math.min(-240, c.zmin) || z > 208) continue; x = CAM.x + R.range(-0.46, 0.46) * VIEW.W * (1 - z * CAM.c / DIST); }
    if (!Nav.ok(x, z)) continue; let s = R() * 160; if (near) s += Math.hypot(x - near.x, z - near.z); if (from) { const d = angd(Math.atan2(z - c.z, x - c.x), Math.atan2(from.z - c.z, from.x - c.x)); s += Math.max(0, 1.5 - Math.abs(d)) * 420; } if (s < bs) { bs = s; best = [x, z]; }
  }
  return best;
}

/* 每種動物：水平半徑、上下範圍、最大倍率（決定一格要多大），以及軀幹高度 */
const CELL = { human: [25, 60, 22, 2.1, 26], deer: [33, 86, 29, 1.42, 31], stag: [33, 86, 29, 1.42, 31], fox: [32, 48, 29, 1.45, 13], rabbit: [17, 38, 16, 1.58, 7], squirrel: [25, 27, 25, 1.4, 8], hedgehog: [12, 18, 12, 1.58, 5], duck: [15, 20, 14, 1.2, 5], frog: [12, 17, 12, 1.2, 3], bird: [11, 14, 11, 1.6, 5], owl: [19, 30, 18, 1.35, 10], koi: [12, 13, 13, 1.2, 1] };

/* 成年後最大的體型：一格從小就照這個留，長大了也放得下 */
const GROWN = { human: 1, deer: 1.04, stag: 1.04, fox: 1, rabbit: 1.06, squirrel: 1.08, hedgehog: 1.04, duck: 1, frog: 1.08, bird: 1.04, owl: 1.04, koi: 1.08 };

class Critter {
  constructor(kind, o = {}) {
    Object.assign(this, { kind, size: 1, x: 0, z: 60, h: 0, a: R() < 0.5 ? 0.2 : PI - 0.2, ta: null, om: 0, v: 0, vx: 0, vz: 0, vh: 0, tx: 0, tz: 0, path: null, zmin: -225, zmax: 170, land: true, rad: 8, ph: R(), t: R() * 40, st: '', sT: 0, dur: 0, hid: true, gone: R.range(0, 4), want: true, roll: R(), mood: 0, fear: 0, blinkT: R.range(1, 5), bk: 0, sleep: false, ear: 0, earV: 0, tail: 0, tailV: 0, look: 0, yaw: 0, lookT: 0, poseT: R() * 0.07, g: {}, po: {}, fix: {}, depth: 0, band: null, shadow: 6, breathT: R() * 3, foot: 1, p: 1, sx: 0, sy: -999, bd: BD.c }, o);
    const [r, up, dn, pm, hb] = CELL[kind]; this.smax = GROWN[kind] * pm; this.hb = hb * this.size; this.cell = PUP.body(r, up, dn, this.smax); this.dsc = this.smax; this.px = this.x; this.pz = this.z; this.ph0 = 0; Zoo.list.push(this);
  }
  set(st, dur = 1, o) { this.st = st; this.sT = 0; this.dur = (st === 'sleep' || st === 'lie') && Life.is(this, 'sleepy') ? dur * 1.8 : dur; if (o) Object.assign(this, o); return this; }
  get done() { return this.sT >= this.dur; }
  seen(m = 0) { return !offView(this.x, this.z, m); }
  /* 骨架上的一點（頭、背）換成世界座標 */
  mark(k) { const q = this.cell.P[k], s = this.size; return [this.x + q[0] * s, this.h + q[1] * s, this.z + q[2] * s]; }
  /* 規劃路線；到不了就留在原地 */
  go(x, z) { if (this.kind !== 'human' && !this.to) [x, z] = Flesh.room(this, x, z); this.tx = x; this.tz = z; this.path = Nav.find(this.x, this.z, x, z); this.far = this.path ? this.path.reduce((s, q, i, P) => s + Math.hypot(q[0] - (i ? P[i - 1][0] : this.x), q[1] - (i ? P[i - 1][1] : this.z)), 0) : 0; this.walkT = 0; return !!this.path; }
  tick(dt) {
    this.t += dt; this.sT += dt; this.fear = Math.max(0, this.fear - dt * 0.3); this.g = {};
    if (this.mood > 0 && (this.mood -= dt) <= 0) this.want = habit(this.kind) > this.roll;
    // 同一種天氣待久了，動物也會輪流來去（母鹿和小鹿是常客）
    if (this.kind !== 'deer' && this.kind !== 'human' && (this.rota = (this.rota ?? R.range(35, 110)) - dt) <= 0) { this.rota = R.range(45, 120); this.roll = R(); this.mood = 0.01; }
    this.blinkT -= dt; if (this.blinkT < 0) { this.bk = 0.14; this.blinkT = R.range(1.5, 5.5); } this.bk -= dt;
    // 耳朵與尾巴是彈簧：被風吹動，也因自身移動而甩動
    const w = this.hid ? 0 : Wind.local(this.x, this.z) * Math.cos(this.a), h = Math.min(dt, 0.033), tb = n1(this.t * 2.3, 5);
    if (R() < dt * 0.45) this.earV += R.range(3, 7) * R.sign();
    this.earV += (-this.ear * 120 - this.earV * 8 - w * (46 + tb * 30) - this.v * 0.12) * h; this.ear = clamp(this.ear + this.earV * h, -0.9, 0.9);
    this.tailV += (-this.tail * 34 - this.tailV * 3 + w * (16 + tb * 16) + n1(this.t * 0.9, 9) * 10 - this.om * 9) * h; this.tail = clamp(this.tail + this.tailV * h, -1.2, 1.2);
    if (!(this.duty && Duty(this, dt))) AI[this.kind](this, dt);
    for (const k in this.g) if (!(k in this.po)) this.po[k] = 0; if (this.pv) this.ease(dt); else for (const k in this.po) this.po[k] = approach(this.po[k], this.g[k] ?? 0, RATE[k] ?? 7, dt);
    if (this.hid) { this.p = 0; return; }
    proj(this.x, this.h + this.hb, this.z); this.sx = PR.x; this.sy = PR.y; this.p = PR.p; const on = PR.p > 0 && PR.x > -70 && PR.x < VIEW.W + 70 && PR.y > -80 && PR.y < VIEW.H + 110;
    // 每秒約 14 格重畫一次姿勢，維持手繪像素動畫的節奏；奔跑、飛行或鏡頭俯仰時加快
    const fast = this.fast || this.v > 40 || Math.abs(this.om) > 2.4 || Math.abs(CAM.e - (this.pe ?? -1)) > 0.002; this.poseT -= dt; const rate = this.pv ? Body.rate(this, this) : fast ? 1 / 28 : 1 / 14; if (this.poseT > rate) this.poseT = rate;
    if (on && (this.poseT <= 0 || (this.pv && Body.level(CAM.e) !== this.pe))) { this.poseT = rate; this.paint(); }
    if (this.fast || this.pv || this.land === false || Math.abs(this.x - this.px) + Math.abs(this.z - this.pz) > 5) { this.px = this.x; this.pz = this.z; }
  }
  /* 有慣性的過渡：起步慢慢加速、快到時慢慢收住，不會一下彈過去 */
  ease(dt) { for (const k in this.po) { const w = (RATE[k] ?? 7) * 1.6, d = this.po[k] - (this.g[k] ?? 0), v = this.pv[k] || 0, e = Math.exp(-w * dt), t = (v + w * d) * dt; this.po[k] = (this.g[k] ?? 0) + (d + t) * e; this.pv[k] = (v - w * t) * e; } }
  paint() {
    const P = this.cell.P; this.px = this.x; this.pz = this.z; this.pe = this.pv ? Body.level(CAM.e) : CAM.e; this.dsc = clamp(this.size * this.p, 0.2, this.smax); if (this.pv) { P.wz = null; return Body.draw(this, this, 1, P, this.dsc, lerp(TH0, TH1, this.pe), this.t); } if (this.basis) P.basis(...this.basis); else P.view(this.a, this.fix.bank || 0);
    DRAW[this.draw ?? this.kind](P, { ...this.po, sc: this.dsc, t: this.t, ph: this.ph, ear: this.ear, tail: this.tail, tailV: clamp(this.tailV * 0.1, -1, 1), blink: this.sleep || this.bk > 0 ? 1 : 0, ...this.fix });
  }
}
const RATE = { graze: 4.5, munch: 30, up: 6, sit: 5, lie: 3.2, curl: 9, run: 6, mv: 9, look: 5, yaw: 5, hop: 60, eat: 30, croak: 14, sing: 40, peck: 26, sleep: 3, flap: 9, dab: 60, alert: 7, air: 14, crouch: 5, kneel: 6, reach: 6, wave: 8, cheer: 8, hood: 5, lamp: 4, pet: 8, nap: 4, carry: 6, brush: 6, wt: 2.2, quack: 30, jump: 60, groom: 30, puff: 2, swim: 60, glide: 5, drink: 4, sip: 5 };

/* ── 共用的感知與動作 ── */
/* 游標快速揮過身邊：回傳危險的方向（世界座標） */
function threat(c, r) {
  if (!Mouse.on || Mouse.down || Mouse.idle > 0.2 || Mouse.speed < 900 || c.p <= 0) return wary(c, r); const dx = Mouse.sx - c.sx, dy = Mouse.sy - c.sy; if (Math.hypot(dx, dy * 1.1) > r * 0.7 * c.p * Math.max(0.7, c.size)) return wary(c, r); return { x: c.x + dx / c.p, z: c.z + dy / (c.p * Math.max(0.35, CAM.s)) };
}
/* 找最近的一隻；f 可以再加條件 */
const nearest = (c, kind, f) => { let b = null, bd = 1e9; for (const o of Zoo.list) if (o !== c && o.kind === kind && !o.hid && (!f || f(o))) { const d = gap2(o, c); if (d < bd) { bd = d; b = o; } } return b; };
/* 還跟著媽媽的幼獸只在媽媽附近活動 */
const roam = (c, k) => { const m = c.mom; if (m && !m.hid) for (let i = 0; i < 10; i++) { const a = R() * TAU, d = R.range(18, 58), x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; if (Nav.ok(x, z)) return [x, z]; } return spot(c, k); };
const withMom = (c) => (c.mom && !c.mom.hid && c.mom.land === true ? c.mom : null);
/* 游標靜止時好奇地看過去 */
function watch(c, r = 150) {
  if (!Mouse.on || Mouse.down || Mouse.idle < 0.35 || Mouse.idle > 7 || c.p <= 0) return null; const dx = Mouse.sx - c.sx, dy = Mouse.sy - c.sy; if (Math.hypot(dx, dy) > r) return null;
  const top = CAM.top, az = Math.atan2(lerp(16, dy / Math.max(0.35, CAM.s), top), dx), d = angd(az, c.a); if (Math.abs(d) > 1.5 && R() < 0.03 && c.v < 2) c.ta = az; return [clamp(d, -1.15, 1.15), clamp(-dy / 46, -1, 1) * (1 - top)];
}
function gaze(c, dt) { const w = watch(c); if (w) { [c.g.yaw, c.g.look] = w; return; } c.lookT -= dt; if (c.lookT < 0) { c.lookT = R.range(0.7, 2.6); c.look = R() < 0.4 ? 0 : R.range(-1, 1); c.yaw = R() < 0.45 ? 0 : R.range(-0.95, 0.95); } c.g.look = c.look; c.g.yaw = c.yaw * (c.v > 6 ? 0.45 : 1); }
const push = (c, r, s, v) => World.pushers.push({ x: c.x, z: c.z, r: r * c.size, s, v });
/* 腳印：往前 f、往左 s */
function print(c, f, s, r, a = 1) {
  const A2 = Weather.acc, snowy = A2.cover > 0.4; if (!(snowy || (A2.wet > 0.7 && A2.cover < 0.1 && R() < 0.4)) || !c.seen(20)) return; const C = Math.cos(c.a), S = Math.sin(c.a), x = c.x + (C * f - S * s) * c.size, z = c.z + (S * f + C * s) * c.size; if (Pond.e(x, z) > 0) return;
  if (Px.prints.length > 520) Px.prints.shift(); Px.prints.push({ x, z, r: r * c.size, a: snowy ? 0.95 * a : 0.4, t: 0, life: snowy ? 60 : 9, mud: !snowy }); if (snowy && R() < 0.4) bit(x, 0, z, R.range(-12, 12), R.range(10, 26), R.range(-10, 10), { life: 0.35, g: 150, c: [0.95, 0.98, 1], a: 0.8 });
}
function dust(c, n, pw = 1) { const snowy = Weather.acc.cover > 0.4, wet = Weather.acc.wet > 0.6; for (let i = 0; i < n; i++) bit(c.x + R.range(-6, 6) * c.size, 1, c.z + R.range(-5, 5) * c.size, R.range(-34, 34) * pw, R.range(14, 52) * pw, R.range(-28, 28) * pw, { life: R.range(0.25, 0.6), g: 180, c: snowy ? [0.95, 0.98, 1] : wet ? Px.wcol : R.pick([[0.42, 0.55, 0.24], [0.5, 0.4, 0.27], [0.36, 0.48, 0.22]]), a: 0.85, s: R() < 0.3 ? 1 : 0.5 }); }
/* 呼出的白霧 */
function breath(c, dt) { if (!(Weather.acc.cover > 0.4 || Weather.key === 'dawn') || c.hid) return; c.breathT -= dt; if (c.breathT < 0) { c.breathT = R.range(2, 3.4); const [x, h, z] = c.mark('head'), C = Math.cos(c.a), S = Math.sin(c.a); for (let i = 0; i < 3; i++) { const v = R.range(5, 11); bit(x + C * (2 + i * 2), h - 1, z + S * (2 + i * 2), C * v, R.range(1, 5), S * v, { type: 1, life: R.range(0.9, 1.5), g: -4, s: 2.4 * c.size, grow: 4.5 * c.size, a: 0.24, c: [0.95, 0.97, 1], wind: 14 }); } } }

/* 轉向：身體朝 a 轉，角速度平滑 */
function steer(c, a, rate, dt) { const d = angd(a, c.a); c.om = approach(c.om, clamp(d * 5, -rate, rate), 12, dt); const s = c.om * dt; c.a = Math.abs(s) > Math.abs(d) && Math.abs(d) < 0.2 ? a : c.a + s; return d; }
/* 停下來；如果有想面對的方向就慢慢轉過去 */
function rest(c, dt, k = 9) { c.v = approach(c.v, 0, k, dt); c.x += Math.cos(c.a) * c.v * dt; c.z += Math.sin(c.a) * c.v * dt; if (c.ta !== null) { if (Math.abs(steer(c, c.ta, 2, dt)) < 0.05) c.ta = null; } else c.om = approach(c.om, 0, 12, dt); }
/* 平視時停下來會稍微側身，讓輪廓好讀；鏡頭升高後就不必 */
function settle(c) { if (CAM.e > 0.35) return; const b = Math.cos(c.a) >= 0 ? 0 : PI, d = angd(c.a, b); if (Math.abs(d) > 0.75) c.ta = b + Math.sign(d) * R.range(0.15, 0.7); }
/* 不穿過樹幹、石頭和池塘 */
function solid(c, dt) {
  const m = c.rad * 0.55, x0 = c.x, z0 = c.z; if (!c.thru) for (const [x, z, r] of World.block) { const dx = c.x - x, dz = c.z - z, q = r + m; if (dx * dx + dz * dz < q * q) { const d = Math.hypot(dx, dz) || 1; c.x = x + dx / d * q; c.z = z + dz / d * q; } }
  if (!c.thru) for (const [ax, az, bx, bz] of World.rects) { const u0 = ax - m, u1 = bx + m, w0 = az - m, w1 = bz + m; if (c.x > u0 && c.x < u1 && c.z > w0 && c.z < w1) { const d = [c.x - u0, u1 - c.x, c.z - w0, w1 - c.z], k = d.indexOf(Math.min(...d)); if (k === 0) c.x = u0; else if (k === 1) c.x = u1; else if (k === 2) c.z = w0; else c.z = w1; } }
  const e = Pond.e(c.x, c.z); if (e > -0.03) { const [ox, oz] = Pond.out(c.x, c.z); c.x += ox * (e + 0.03) * 90; c.z += oz * (e + 0.03) * 90; }
  const d = Math.hypot(c.x - x0, c.z - z0), k = Math.max(0.6, 130 * dt); if (d > k) { c.x = x0 + (c.x - x0) * k / d; c.z = z0 + (c.z - z0) * k / d; }
}
/* ── 身體不互相穿過 ──
   每個身體在地面上是一條從胸口到臀部的線加上半徑：[往前, 往後, 半徑]。鹿的身體很長，用一個圓來算會漏掉頭尾。
   走路的先繞開（skirt），目的地有別人就停在旁邊（room），真的碰到了會被擋住（apart）；人走過來時，擋在路上的動物往旁邊讓幾步（aside） */
const TRUNK = { human: [0, 0, 4.8], deer: [19, -17, 5], stag: [20, -17, 5.4], fox: [12, -11, 3.8], rabbit: [5, -5, 3.8], hedgehog: [4, -4, 4], squirrel: [4, -3, 3], bird: [1, -2, 2.4] };
const NP = { x: 0, z: 0 }, HIT = { o: 0, nx: 0, nz: 0 };
const Flesh = {
  list: [],
  on: (c) => !c.hid && !c.dead && c.h < 8 && !!TRUNK[c.kind] && !(c.pass > World.time) && (c.land === true || (c.kind === 'bird' && c.st === 'ground')),
  arm: (c) => (TRUNK[c.kind][0] + TRUNK[c.kind][2]) * c.size,
  /* 這一刻身體佔住的地方。狐狸坐下或蜷起來就短了；人盤腿坐在地上會寬一些 */
  span(c) {
    const [f, b, r] = TRUNK[c.kind], s = c.size, u = c.kind === 'fox' ? Math.max(c.po.sit || 0, c.po.curl || 0) : 0, C = Math.cos(c.a) * s, S = Math.sin(c.a) * s, F = lerp(f, 4, u), B = lerp(b, -6, u), k = c.tk || (c.tk = {});
    k.r = (r + (c.kind === 'human' ? (Me.seat && !Me.seat.seat ? 4 : 0) : u * 2)) * s; k.ax = c.x + C * F; k.az = c.z + S * F; k.bx = c.x + C * B; k.bz = c.z + S * B; return k;
  },
  /* 線段上離 (x, z) 最近的點放進 NP，回傳距離 */
  near(k, x, z) { const dx = k.bx - k.ax, dz = k.bz - k.az, l = dx * dx + dz * dz, u = l > 0 ? clamp(((x - k.ax) * dx + (z - k.az) * dz) / l) : 0; NP.x = k.ax + dx * u; NP.z = k.az + dz * u; return Math.hypot(x - NP.x, z - NP.z); },
  /* 兩個身體疊了多深（HIT.o）、該往哪邊分開（從 q 指向 p） */
  meet(p, q) {
    let d = 1e9; const t = (x, z, k, s) => { const e = this.near(k, x, z); if (e < d) { d = e; HIT.nx = (x - NP.x) * s; HIT.nz = (z - NP.z) * s; } }; t(p.ax, p.az, q, 1); t(p.bx, p.bz, q, 1); t(q.ax, q.az, p, -1); t(q.bx, q.bz, p, -1);
    const sd = (k, x, z) => (k.bx - k.ax) * (z - k.az) - (k.bz - k.az) * (x - k.ax), cross = sd(p, q.ax, q.az) * sd(p, q.bx, q.bz) < 0 && sd(q, p.ax, p.az) * sd(q, p.bx, p.bz) < 0; HIT.o = p.r + q.r + (cross ? d : -d);
    if (d < 0.05) { HIT.nx = q.bz - q.az || 1; HIT.nz = q.ax - q.bx; } const l = (Math.hypot(HIT.nx, HIT.nz) || 1) * (cross ? -1 : 1); HIT.nx /= l; HIT.nz /= l; return HIT.o;
  },
  /* 碰在一起時誰讓：正在走的讓，原地轉身的讓一點，站著的不動 */
  gives(c) { if (c.kind === 'human') { const p = Me.plan[0]; return p && p.k === 'go' && !p.raw && c.v > 3 ? 1 : 0; } if (c.duty) return 0.01; return c.v > 4 || c.st === 'hop' || c.vh || c.path ? 1 : Math.abs(c.om) > 0.2 ? 0.3 : 0.01; },
  shove(c, nx, nz, k, dt) {
    if (k <= 0) return true; const w = this.gives(c), go = w === 1, q = Math.min(k, (go ? 260 : w > 0.1 ? 50 : 14) * dt), x = c.x + nx * q, z = c.z + nz * q; if (!Nav.ok(x, z) && Nav.ok(c.x, c.z)) return false; c.x = x; c.z = z; this.span(c); if (c.v < 4) c.sl = Math.min(18, q / dt); // 被推開的時候腳跟著踏步
    // 還想往那邊走的話，貼著對方轉過去，腳步也慢下來
    const C = Math.cos(c.a), S = Math.sin(c.a), h = -(C * nx + S * nz); if (go && h > 0.15) { c.jam = Math.min(3, (c.jam || 0) + dt * 1.7); c.a += (C * nz - S * nx > 0 ? 1 : -1) * h * 3 * dt; c.v *= 1 - Math.min(0.5, h * 5 * dt); } return true;
  },
  apart(dt) {
    const L = this.list = Zoo.list.filter(this.on), m = Me.c; for (const c of L) { this.span(c); c.jam = Math.max(0, (c.jam || 0) - dt * 0.7); }
    for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) {
      const a = L[i], b = L[j]; if (Math.abs(a.x - b.x) > 54 || Math.abs(a.z - b.z) > 54 || this.meet(a.tk, b.tk) <= 0) continue; const { o, nx, nz } = HIT, wa = this.gives(a), wb = this.gives(b), s = wa + wb; if (!s) continue;
      if (!this.shove(a, nx, nz, o * wa / s, dt)) this.shove(b, -nx, -nz, o * wa / s, dt); if (!this.shove(b, -nx, -nz, o * wb / s, dt)) this.shove(a, nx, nz, o * wb / s, dt); if (a === m || b === m) { if (this.gives(m) ? m.jam > 0.25 : o > 1.5) this.aside(a === m ? b : a, m, m.jam > 1); } else if (o > 1.5 && wa < 1 && wb < 1) this.aside(a.size < b.size ? a : b, a.size < b.size ? b : a);
    }
    if (m.jam > 2.4) { m.jam = 0; m.pass = World.time + 2; } // 窄路上誰都讓不開：最後的辦法是擠過去
    // 人要去的地方站著動物：請牠讓一讓
    const p = Me.plan[0]; if (!p || p.k !== 'go' || p.who || !L.includes(m)) return; const P = m.path, [tx, tz] = P && P.length ? P[P.length - 1] : [p.x, p.z], D = Math.hypot(tx - m.x, tz - m.z); if (D > 64) return;
    for (const c of L) if (c !== m) { let q = this.near(c.tk, tx, tz); if (p.raw) for (let s = 0; s < D; s += 5) q = Math.min(q, this.near(c.tk, lerp(m.x, tx, s / D), lerp(m.z, tz, s / D))); if (q < 4.8 + c.tk.r + 4) this.aside(c, m); }
  },
  aside(c, o, must) {
    if (c.duty || c.kind === 'human' || (c.asT || 0) > World.time || (c.path && c.v > 4) || ['jump', 'hop', 'flee'].includes(c.st) || (!must && (c.sleep || c.st === 'lie' || c.st === 'ball'))) return; c.asT = World.time + 1.4;
    const u = Math.atan2(c.z - o.z, c.x - o.x), h = o.v > 3 ? o.a : u, w = angd(u, h) >= 0 ? 1 : -1, d0 = 20 + this.arm(c) * 0.7; for (const [q, k] of [[1.3, 1], [1.8, 1.1], [0.8, 1.3], [-1.4, 1.5], [2.4, 1.2], [0.2, 1.7], [-2.4, 1.6]]) { const x = c.x + Math.cos(h + q * w) * d0 * k, z = c.z + Math.sin(h + q * w) * d0 * k; if (Nav.ok(x, z) && z < c.zmax && this.free(c, x, z)) { sendTo(c, x, z); return; } }
  },
  /* 站在 (x, z) 會不會碰到別人 */
  free(c, x, z) { const r = this.arm(c); return !this.list.some((o) => o !== c && this.near(o.tk, x, z) < r + o.tk.r + 2); },
  /* 朝 a 走 d 這段路上有沒有別人 */
  way(c, a, d) { const r = TRUNK[c.kind][2] * c.size + 4, C = Math.cos(a), S = Math.sin(a); for (const o of this.list) if (o !== c && Math.abs(o.x - c.x) < d + 30 && Math.abs(o.z - c.z) < d + 30) for (let s = 4; s <= d; s += 5) if (this.near(o.tk, c.x + C * s, c.z + S * s) < r + o.tk.r) return false; return true; },
  /* 目的地被站著的人或動物佔住了：改停在旁邊 */
  room(c, x, z) {
    if (!TRUNK[c.kind]) return [x, z]; const r = this.arm(c); for (const o of this.list) { if (o === c || (o.path && o.v > 4)) continue; const need = r + o.tk.r + 3, d = this.near(o.tk, x, z); if (d >= need) continue; const px = NP.x, pz = NP.z, a = d > 0.5 ? Math.atan2(z - pz, x - px) : Math.atan2(c.z - pz, c.x - px); for (const q of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const X = px + Math.cos(a + q) * need, Z = pz + Math.sin(a + q) * need; if (Nav.ok(X, Z)) { x = X; z = Z; break; } } } return [x, z];
  },
  /* 往 (wx, wz) 走的時候前面有別的身體擋著：算出從左邊、右邊繞過去各要轉多少，走轉得少的那一側。回傳該走的方向 */
  skirt(c, wx, wz) {
    const a = Math.atan2(wz - c.z, wx - c.x); if (c.pass > World.time) return a; const D = Math.hypot(wx - c.x, wz - c.z), r = TRUNK[c.kind][2] * c.size + 2.5, see = Math.min(D, 26 + c.v * 0.55), C = Math.cos(a), S = Math.sin(a); let k = null, who = null, first = 1e9;
    for (const o of this.list) { if (o === c || Math.abs(o.x - c.x) > see + 34 || Math.abs(o.z - c.z) > see + 34) continue; const n = r + o.tk.r; if (D < 44 && this.near(o.tk, wx, wz) < n) continue; for (let s = 0; s <= see && s < first; s += 4) if (this.near(o.tk, c.x + C * s, c.z + S * s) < n) { if (s > 0 || (NP.x - c.x) * C + (NP.z - c.z) * S > 0) { first = s; k = o.tk; who = o; } break; } }
    if (!k) return a; const w = r + k.r + 1, turn = (g) => { let t = 0; for (const [x, z] of [[k.ax, k.az], [k.bx, k.bz]]) { const q = angd(Math.atan2(z - c.z, x - c.x), a) + g * Math.asin(Math.min(1, w / (Math.hypot(x - c.x, z - c.z) || 1))); t = g > 0 ? Math.max(t, q) : Math.min(t, q); } return clamp(t, -2, 2); };
    const l = turn(-1), t = turn(1), open = (q) => Nav.ok(c.x + Math.cos(a + q) * 20, c.z + Math.sin(a + q) * 20); let g = Math.abs(t) < Math.abs(l) ? 1 : -1, t0 = World.time; const p = c.sk; if (p && p.o === who && World.time - p.t < 1.2) { g = p.g; t0 = p.t0; } if (!open(g > 0 ? t : l) && open(g > 0 ? l : t)) g = -g; c.sk = { o: who, g, t: World.time, t0 };
    const n = World.time - t0; if (c.kind === 'human') { if (n > 1.3) this.aside(who, c, n > 2.4); if (n > 5) c.pass = World.time + 2; } else if (n > 4) { c.sk = null; c.jam = 2; } return a + (g > 0 ? t : l); // 繞了一陣子還過不去：請對方讓開，動物就改變主意
  },
};
/* 走到某個地方去，用牠自己的方式移動 */
function sendTo(c, x, z, run) {
  c.sleep = false; c.leave = 0; c.food = null; const k = c.kind;
  if (k === 'rabbit') { c.to = null; c.go(x, z); c.hurry = run ? 1 : 0; if (c.st !== 'hop') c.set('pause', 0); }
  else if (k === 'deer' || k === 'stag' || k === 'hedgehog') { c.drinkAt = undefined; c.rest = 0; c.go(x, z); c.set('walk'); }
  else if (k === 'fox') { c.rest = 0; if (c.st !== 'jump') { c.go(x, z); c.set(run ? 'run' : 'walk'); } }
  else if (k === 'squirrel') { if (c.mode === 'ground') { c.path = null; c.dashed = 0; c.wait = 0; c.fix.nut = 0; c.q = [['dash', x, z], ['sit', run ? 4 : 2, 0]]; } }
  else if (k === 'bird' && c.st === 'ground' && !c.vh) { const a = Math.atan2(z - c.z, x - c.x); c.a = a; c.vh = 34; c.vx = Math.cos(a) * 34; c.vz = Math.sin(a) * 34; }
}
/* 沿著路線前進，轉彎時走弧線；回傳是否到達 */
function walk(c, dt, v, turn = 2.2, acc = 4) {
  v *= c.pep || 1;   const P = c.path; c.walkT = (c.walkT || 0) + dt; if (!P || !P.length || c.walkT > 6 + c.far / v * 2.2) { c.path = null; rest(c, dt); return true; }
  let [wx, wz] = P[0], d = Math.hypot(wx - c.x, wz - c.z); const near = Math.max(3, c.v * 0.05); while (P.length > 1 && d < Math.max(9, c.v * 0.16)) { P.shift(); [wx, wz] = P[0]; d = Math.hypot(wx - c.x, wz - c.z); }
  if (P.length === 1 && d < near) { c.path = null; rest(c, dt, 12); return true; }
  if (c.jam > (P.length === 1 && d < 44 ? 0.55 : 1.6)) { c.jam = 0; c.path = null; rest(c, dt, 12); return true; } // 要去的地方被佔住了，就停在旁邊
  const a = d > 8 ? Flesh.skirt(c, wx, wz) : Math.atan2(wz - c.z, wx - c.x);
  c.ta = null; const da = steer(c, a, turn, dt), al = clamp(1.3 - Math.abs(da) / 1.15, 0.1, 1); c.v = approach(c.v, v * al * (P.length === 1 ? clamp(d / (v * 0.4), 0.22, 1) : 1), acc, dt);
  c.x += Math.cos(c.a) * c.v * dt; c.z += Math.sin(c.a) * c.v * dt; if (P.length > 1 || d > 34) solid(c, dt); return false;
}
/* 步伐：由實際移動距離推動相位，腳不會打滑；原地轉身時也會踏步 */
function stride(c, dt, wv, rv, wl, rl, foot) {
  const v = c.v + Math.abs(c.om) * 6 * c.size + (c.sl || 0), k = sstep(wv * 1.5, rv * 0.75, v); if (c.sl > 0) c.sl = Math.max(0, c.sl - dt * 60); c.g.run = k; c.g.mv = clamp(v / wv); const L = lerp(wl * Math.max(0.35, c.po.mv || 0.35), rl, k) * c.size, p = c.ph; c.ph = mod(c.ph + v * dt / L, 1);
  if (v > 3) { push(c, 15 + k * 8, 2, Math.cos(c.a) * c.v * 0.09); if (Math.floor(p * 2) !== Math.floor(c.ph * 2) && foot) { c.foot = -c.foot; foot(k); } }
}
function enter(c, near) { const call = c.call; if (call) near = call.o; const g = gate(c, near); if (!g) return false; [c.x, c.z] = g; c.h = 0; c.hid = false; c.v = c.om = 0; c.ta = null; c.leave = 0; c.go(...spot(c, 0.36)); c.a = c.path ? Math.atan2(c.path[0][1] - c.z, c.path[0][0] - c.x) : R() * TAU; c.from = { x: c.x, z: c.z }; if (call) { c.call = null; later(0.1, () => comeTo(c, call.o, call.near)); } return true; }
/* 落在石頭或樹叢裡的目的地，改到旁邊最近的空地 */
const clear = (x, z) => { if (Nav.ok(x, z)) return [x, z]; const k = Nav.free(x, z); return k < 0 ? [x, z] : Nav.at(k); };
function leaveTo(c, from) { const g = gate(c, c, from); if (g) c.go(...g); else c.path = null; }
/* 共通的「不在場」處理：等待、從畫面邊緣走進來 */
function absent(c, dt) { if (!c.hid) return false; if (c.want) { c.gone -= dt; if (c.gone < 0) return 'enter'; } else c.gone = Math.max(c.gone, 1); return true; }
const strayed = (c) => !c.seen(130 * c.size + 60);
/* 找附近的食物 */
function forage(c, r, types) { let b = null, bd = r * (Life.is(c, 'greedy') ? 1.7 : 1); for (const f of Zoo.food) if (!f.wet && f.h <= 0 && types.includes(f.k) && (!f.by || f.by === c || f.by.hid)) { const d = gap2(f, c); if (d < bd) { bd = d; b = f; } } return b; }
function eatFood(c, f) { const i = Zoo.food.indexOf(f); if (i >= 0) Zoo.food.splice(i, 1); Life.ate(c, f); snd('munch', c); for (let k = 0; k < 3; k++) bit(f.x, 2, f.z, R.range(-10, 10), R.range(8, 22), R.range(-8, 8), { life: 0.35, g: 160, c: f.k === 'nut' ? [0.7, 0.5, 0.3] : [0.85, 0.25, 0.25], a: 0.9 }); }
/* 走到食物前面，嘴巴剛好碰得到 */
function toFood(c, f, reach) {
  f.by = c; c.food = f; const d = gap2(f, c) || 1, r = reach * c.size, a = Math.atan2(c.z - f.z, c.x - f.x); let b = null; for (const q of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6]) { const s = q ? r : Math.min(r, d), x = f.x + Math.cos(a + q) * s, z = f.z + Math.sin(a + q) * s; if (!b) b = [x, z]; if (Nav.ok(x, z) && Flesh.free(c, x, z)) { b = [x, z]; break; } } c.go(...b); c.ta = null;
}
const facing = (c, f) => { c.ta = Math.atan2(f.z - c.z, f.x - c.x); };
/* 看得到的藏身灌木；遠離危險的優先 */
function nearHide(c, from) { let b = null, bs = 330; for (const h of World.hides) { if (offView(h.x, h.z, -12) || (h.p.tl && h.p.tl > CAM.top)) continue; let s = gap2(h, c); if (from) { const d = angd(Math.atan2(h.z - c.z, h.x - c.x), Math.atan2(from.z - c.z, from.x - c.x)); s += Math.max(0, 1.4 - Math.abs(d)) * 160; } if (s < bs) { bs = s; b = h; } } return b; }
const rustle = (p, k = 1) => { p.om += R.range(18, 34) * R.sign() * k; p.puff = 1; if (Weather.acc.cover > 0.4) for (let i = 0; i < 7; i++) bit(p.x + R.range(-0.4, 0.4) * p.W / p.p0, hOf(p.z, Math.max(2, p.up + R.range(-0.2, 0.3) * p.ref.h)), p.z + 4, R.range(-8, 8), R.range(-6, 6), R.range(-3, 8), { life: 0.9, g: 90, c: [0.95, 0.98, 1], a: 0.85, s: R.pick([0.5, 1]) }); };

const AI = {};
/* ── 兔子：一跳一跳地走，每一跳都能換方向 ── */
AI.rabbit = (c, dt) => {
  const g = c.g, s = absent(c, dt), arrive = () => {
    c.path = null; if (c.food) { const f = c.food; c.food = null; if (Zoo.food.includes(f)) { eatFood(c, f); c.set('graze', R.range(1.8, 3)); return; } }
    if (c.to) { const b = c.to; c.to = null; c.thru = false; c.hid = true; c.bush = b; c.hurry = 0; rustle(b.p); snd('rustle', c, 0.8); c.gone = R.range(5, 11) + (c.want ? 0 : 5); return; }
    if (c.leave) { c.leave = 0; c.hid = true; c.hurry = 0; c.gone = R.range(3, 9); return; } if (c.hurry) { c.hurry = 0; c.set('alert', R.range(1.2, 2.4)); return; } settle(c); c.set('graze', R.range(1.6, 4.5));
  }, hop = () => {
    const P = c.path; if (!P) { arrive(); return; } while (P.length > 1 && Math.hypot(P[0][0] - c.x, P[0][1] - c.z) < 10) P.shift(); const [wx, wz] = P[0], d = Math.hypot(wx - c.x, wz - c.z); if (P.length === 1 && (d < 5 * c.size + 2 || (c.jam > 0.35 && d < 36 && !c.to))) { c.jam = 0; arrive(); return; }
    const da = angd(c.thru || d < 8 ? Math.atan2(wz - c.z, wx - c.x) : Flesh.skirt(c, wx, wz), c.a), lim = c.hurry ? 1.7 : 1.15; c.hopA = clamp(da, -lim, lim); c.hopD = Math.min((c.hurry ? R.range(27, 36) : R.range(9, 15)) * c.size, d + 1) * (Math.abs(da) > lim ? 0.35 : 1); c.dirA = c.a + c.hopA; c.hopT = c.hurry ? 0.3 : 0.44; c.fix.hh = c.hurry ? 7.5 : R.range(3.6, 5.6); c.ta = null; c.st = 'hop'; c.sT = 0; c.ph = 0.0001; c.poseT = 0;
  };
  if (s) { if (s === 'enter') { const b = c.bush; if (b && !offView(b.x, b.z, -6)) { c.hid = false; c.a = R.range(0.3, PI - 0.3); c.x = b.x + Math.cos(c.a) * 12; c.z = b.z + 6 + Math.sin(c.a) * 6; c.v = 0; rustle(b.p, 0.7); snd('rustle', c, 0.5); c.bush = null; c.set('peek', R.range(0.8, 2)); } else { c.bush = null; if (enter(c, withMom(c))) c.set('pause', 0.1); else c.gone = 1; } c.hurry = 0; c.thru = false; } return; }
  const th = threat(c, 62); if (th && !c.hurry) bolt(c, th);
  const fox = nearest(c, 'fox', (f) => !f.mom); if (fox && !c.hurry && fox.st !== 'sleep' && fox.st !== 'sit') { const d = gap2(fox, c); if (d < 58) bolt(c, fox); else if (d < 125 && c.st !== 'hop' && c.st !== 'alert') { c.set('alert', R.range(1.4, 2.6)); c.ta = Math.atan2(fox.z - c.z, fox.x - c.x); } }
  if (c.st === 'hop') {
    const p = c.ph; c.ph = Math.min(1, p + dt / c.hopT); const k = sstep(0.14, 0.8, c.ph) - sstep(0.14, 0.8, p); c.a += c.hopA * k; c.x += Math.cos(c.dirA) * c.hopD * k; c.z += Math.sin(c.dirA) * c.hopD * k; c.v = c.hopD / c.hopT * 0.7; g.hop = 1; c.po.hop = 1; c.fast = true; push(c, 13, 2.5, Math.cos(c.a) * (c.hurry ? 5 : 2.4)); if (!(c.to && gap2(c.to, c) < 46)) solid(c, dt);
    if (c.ph >= 1) { c.ph = 0; c.v = 0; for (const q of [-2, 2]) print(c, -4, q, 1.9); print(c, 3.4, 0.6, 1.3); print(c, 5.4, -0.6, 1.3); snd('step', c, 'soft'); if (c.hurry) dust(c, 2, 0.8); if (c.hurry || c.path && Math.abs(c.hopA) >= 1.1) hop(); else if (!c.path) arrive(); else { const [wx, wz] = c.path[0]; if (c.path.length === 1 && Math.hypot(wx - c.x, wz - c.z) < 5 * c.size + 2) arrive(); else c.set('pause', R() < 0.28 ? R.range(0.5, 1.4) : R.range(0.04, 0.2)); } }
    return;
  }
  c.fast = false; c.ph = 0; rest(c, dt); if (strayed(c)) { c.hid = true; c.hurry = 0; c.leave = 0; c.gone = R.range(2, 9); return; }
  if (!c.want && !c.hurry && c.st !== 'peek' && !c.leave) { const b = nearHide(c); if (b) { c.to = b; c.go(b.x, b.z); } else { c.leave = 1; leaveTo(c); } if (!c.path) { c.hid = true; c.gone = 6; return; } c.hurry = 1; hop(); return; }
  if (c.st === 'pause') { if (c.done) hop(); gaze(c, dt); return; }
  if (c.st === 'graze') { g.graze = 1; g.munch = Math.sin(c.t * 26) > 0 ? 1 : 0; if (R() < dt * 0.3) c.earV += 6; }
  else if (c.st === 'alert') { g.up = 1; g.look = 0.6; c.ear = lerp(c.ear, 0.1, 0.2); }
  else if (c.st === 'groom') { g.up = 0.8; g.groom = 0.5 + 0.5 * Math.sin(c.t * 16); g.graze = 0.35 + 0.2 * Math.sin(c.t * 8); }
  else if (c.st === 'sleep') { c.sleep = true; g.graze = 0.35; }
  else gaze(c, dt);
  if (c.done || !c.st) {
    c.sleep = false; const f = forage(c, 210, ['berry', 'nut', 'seed']); if (f && R() < 0.8) { toFood(c, f, 9); hop(); return; }
    const o = pickW({ graze: 3.4, idle: 1.4, alert: 0.9, groom: 0.9, move: 2.8, sleep: Eco.night ? 1.5 : 0.1, zoom: Weather.key === 'snow' || Weather.key === 'rainbow' ? 0.9 : 0.25 });
    if (o === 'move') { const a = c.a + R.range(-1.6, 1.6), d = R.range(28, 90) * c.size, q = R() < 0.55 && Nav.ok(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d) ? [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d] : roam(c); c.go(...q); hop(); }
    else if (o === 'zoom') { // 開心地繞著大圈狂奔
      const n = R.int(5, 9), r = R.range(26, 48), sg = R.sign(), cx = c.x - Math.sin(c.a) * r * sg, cz = c.z + Math.cos(c.a) * r * sg, a0 = Math.atan2(c.z - cz, c.x - cx); c.path = []; for (let i = 1; i <= n; i++) { const a = a0 + sg * i * 1.05, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Nav.ok(x, z)) c.path.push([x, z]); } if (!c.path.length) c.go(...spot(c)); c.hurry = 1; hop();
    } else c.set(o, o === 'graze' ? R.range(2.4, 6) : o === 'sleep' ? R.range(6, 14) : R.range(1.2, 3.4));
  }
};
/* 受驚逃竄：有灌木就鑽進去，沒有就往反方向跑 */
function bolt(c, from) {
  c.sleep = false; c.food = null; c.fear = 1; c.leave = 0; const b = R() < 0.65 ? nearHide(c, from) : null; if (b) { c.to = b; c.go(b.x, b.z); } else { c.to = null; let best = null, bs = -1e9; const a0 = Math.atan2(c.z - from.z, c.x - from.x); for (let i = 0; i < 10; i++) { const a = a0 + R.range(-1.2, 1.2), d = R.range(90, 170), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (!Nav.ok(x, z) || z > 200) continue; const s = Math.hypot(x - from.x, z - from.z) - (offView(x, z, 10) ? 60 : 0); if (s > bs) { bs = s; best = [x, z]; } } if (best) c.go(...best); else c.path = null; }
  c.hurry = 1; c.ta = null; if (c.st !== 'hop') c.set('pause', 0);
}

/* ── 鹿：母鹿帶著幼鹿 ── */
/* 躲雨、睡覺用的樹下 */
const underTree = (c, r = 34) => { let b = null, bs = 1e9; for (const t of World.trees) { if (t.z < -230 || offView(t.x, t.z, -10)) continue; const a = R.range(0.35, 2.8), x = t.x + Math.cos(a) * r * 1.25, z = t.z + Math.sin(a) * r; if (!Nav.ok(x, z)) continue; const s = Math.hypot(x - c.x, z - c.z) + R() * 90; if (s < bs) { bs = s; b = [x, z]; } } return b; };
/* 挑一處看得到、走得到的水邊，回傳站立點與朝向 */
const waterside = (c, off) => { let b = null, bs = 1e9; for (let i = 0; i < 18; i++) { const a = R() * TAU, [x, z] = Pond.shore(a, off), [ax, az] = Pond.shore(a, off + 16); if (!Nav.ok(ax, az) || offView(x, z, -16) || World.block.some(([u, v, r]) => Math.hypot(u - x, v - z) < r + 5)) continue; const s = Math.hypot(x - c.x, z - c.z) + R() * 140 + (Math.abs(Math.cos(a)) < 0.6 && CAM.e < 0.25 ? 90 : 0); if (s < bs) { bs = s; const [ox, oz] = Pond.out(x, z); b = [x, z, Math.atan2(-oz, -ox), ax, az]; } } return b; };
AI.deer = (c, dt) => {
  const g = c.g, mom = c.mom, kid = !!mom, wv = kid ? 21 : 17, rv = kid ? 118 : 132, s = absent(c, dt);
  if (s) { if (s === 'enter' && (!kid || (!mom.hid && !mom.leave && mom.seen(20)))) { if (enter(c, kid ? mom.from : null)) { if (kid) c.go(...clear(mom.x - Math.cos(mom.a) * 40, mom.z - Math.sin(mom.a) * 40)); c.set('walk'); } else c.gone = 1; } return; }
  breath(c, dt); const th = threat(c, 86); if (th && c.st !== 'flee') { c.fear += th.me ? dt * (Me.c.v > 70 ? 2.4 : 0.55) : dt * 6 + 0.25; if (c.st !== 'alert') { c.set('alert', R.range(1.6, 2.8)); c.food = null; c.ta = Math.atan2(th.z - c.z, th.x - c.x); if (!kid) snd('snort', c); } if (c.fear > 1.5) spook(c, th); }
  const foot = () => { if (!c.seen()) return; print(c, 11, c.foot * 2, 1.5); print(c, -9, -c.foot * 2.4, 1.5); snd('step', c, 'hoof', kid ? 0.5 : 1); if (c.po.run > 0.5) dust(c, 2, 0.8); };
  const follow = () => { const a = mom.a + PI + R.range(-0.7, 0.7), d = R.range(34, 48); return c.go(...clear(mom.x + Math.cos(a) * d, mom.z + Math.sin(a) * d)); };
  switch (c.st) {
    case 'flee': g.alert = 1; if (walk(c, dt, rv, 3.6, 5) || !c.seen(60)) { if (!c.seen(20)) { c.hid = true; c.gone = kid ? 1 : R.range(9, 22); c.st = ''; return; } c.set('alert', 1.5); } c.h = c.po.run > 0.6 ? Math.max(0, Math.sin(TAU * c.ph + 0.4)) * 5 * c.size : approach(c.h, 0, 12, dt); break;
    case 'walk': { const v = kid && c.far > 60 && !c.leave ? 60 : c.leave ? 26 : wv; gaze(c, dt); if (c.food && !Zoo.food.includes(c.food)) { c.food = null; c.set('idle', 1); break; } if (kid && !c.leave && mom.st === 'walk' && (c.reT = (c.reT ?? 0) - dt) < 0) { c.reT = 1.2; follow(); }
      if (walk(c, dt, v)) { if (c.leave) { if (!c.seen(10)) { c.hid = true; c.leave = 0; c.gone = R.range(6, 16); return; } c.leave = 0; } if (c.food) { facing(c, c.food); c.set('graze', 2.6); } else if (c.drinkAt !== undefined) { c.ta = c.drinkAt; c.set('drink', R.range(6, 10)); } else if (c.rest) { c.rest = 0; settle(c); c.set('lie', R.range(14, 30)); } else { settle(c); c.set('idle', R.range(0.8, 2.4)); } } break; }
    case 'idle': rest(c, dt); gaze(c, dt); if (R() < dt * 0.5) c.earV += R.range(6, 11) * R.sign(); if (R() < dt * 0.6) c.tailV += 9; break;
    case 'graze': g.graze = 1.1; g.munch = Math.sin(c.t * 9); if (c.food && c.po.graze > 0.95) { eatFood(c, c.food); c.food = null; } // 邊吃邊往前踱步
      if (!c.food && mod(c.t, 5.2) < 0.9 && !kid && Nav.ok(c.x + Math.cos(c.a) * 34, c.z + Math.sin(c.a) * 34) && Flesh.way(c, c.a, 38)) { c.v = approach(c.v, 7, 4, dt); c.x += Math.cos(c.a) * c.v * dt; c.z += Math.sin(c.a) * c.v * dt; if (c.ta !== null) rest(c, 0); } else rest(c, dt, 6); if (R() < dt * 0.7) c.tailV += 8; if (R() < dt * 0.5) snd('graze', c); break;
    case 'drink': rest(c, dt); g.graze = 1.21; if (c.po.graze > 1.05 && R() < dt * 2.4) { const [hx, , hz] = c.mark('head'); Pond.drop(hx, hz, 0.75, 2.4); if (R() < 0.4) snd('lap', c); } if (c.done) c.drinkAt = undefined; break;
    case 'alert': rest(c, dt); g.alert = 1; g.look = 0.7; c.ear = lerp(c.ear, -0.15, 0.15); break;
    case 'lie': rest(c, dt); g.lie = 1; gaze(c, dt); if (Eco.night && c.sT > 4) { g.look = -0.8; c.sleep = Math.sin(c.t * 0.3) > -0.6; } else c.sleep = false; if (!c.want) c.dur = 0; break;
    case 'play': if (walk(c, dt, 100, 4.6, 6)) { c.h = 0; settle(c); c.set('idle', 1.6); } else c.h = Math.abs(Math.sin(c.sT * 7.4)) * 7 * c.size * clamp(c.v / 60); break; // 小鹿繞著媽媽蹦跳
    default: c.set('idle', 1);
  }
  if (c.st !== 'flee' && c.st !== 'play') c.h = approach(c.h, 0, 12, dt); stride(c, dt, wv, rv * 0.8, 20.3, 66, foot); c.sleep = c.st === 'lie' && c.sleep; if (['flee', 'walk', 'play'].includes(c.st)) return;
  if (strayed(c)) { c.hid = true; c.gone = kid ? 0.5 : R.range(1, 5); return; }
  if (!c.want && c.st !== 'alert') { c.leave = 1; c.drinkAt = undefined; leaveTo(c); c.set('walk'); return; }
  if (kid && c.st !== 'alert' && c.st !== 'lie') { if (mom.hid || mom.st === 'flee' || mom.leave) { if (mom.st === 'flee') spook(c, null, mom); else { c.leave = 1; if (mom.path) c.go(mom.tx, mom.tz); else leaveTo(c); c.set('walk'); } return; } const d = gap2(mom, c); if (d > 92 || (mom.st === 'walk' && d > 58)) { if (follow()) c.set('walk'); return; } }
  if (!c.done) return; const f = !Eco.storm && forage(c, 190, ['berry', 'nut']); if (f && R() < 0.75) { toFood(c, f, 27); c.set('walk'); return; }
  const shelter = Eco.rain > 0.3, sunny = ['sunny', 'dawn', 'rainbow', 'snow'].includes(Weather.key), pond = !offView(Pond.cx, Pond.cz, 40);
  const o = pickW(kid ? { graze: 2, idle: 2, play: sunny ? 1.8 : 0.2, lie: mom.st === 'lie' ? 9 : 0, near: 1.4 } : { graze: 3.4, idle: 1.4, walk: shelter ? 0.6 : 2.8, drink: shelter || Weather.acc.ice > 0.4 || !pond ? 0 : 1.7, lie: Eco.night ? 3 : shelter ? 3 : 0.25 });
  if (o === 'walk') { c.go(...spot(c, 0.4)); c.set('walk'); }
  else if (o === 'drink') { const w = waterside(c, 21 * c.size); if (!w) { c.set('idle', 1); return; } c.go(w[3], w[4]); if (c.path) c.path.push([w[0], w[1]]); c.drinkAt = w[2]; c.set('walk'); }
  else if (o === 'lie') { const t = shelter && underTree(c); if (t) { c.go(...t); c.rest = 1; c.set('walk'); } else c.set('lie', R.range(12, 26)); }
  else if (o === 'play') { const n = R.int(6, 12), sg = R.sign(), a0 = Math.atan2(c.z - mom.z, c.x - mom.x), r = R.range(44, 62); c.path = []; for (let i = 1; i <= n; i++) { const a = a0 + sg * i * 0.95, x = mom.x + Math.cos(a) * r, z = mom.z + Math.sin(a) * r * 0.9; if (Nav.ok(x, z)) c.path.push([x, z]); } c.far = n * 60; c.walkT = 0; if (c.path.length > 2) c.set('play', 99); else c.set('idle', 1); }
  else if (o === 'near') { if (follow()) c.set('walk'); else c.set('idle', 1); }
  else c.set(o, o === 'graze' ? R.range(4, 9) : R.range(1.6, 3.6));
};
function spook(c, from, mom) { c.sleep = false; c.drinkAt = undefined; c.rest = c.leave = 0; c.food = null; if (mom && mom.path) c.go(mom.tx, mom.tz); else leaveTo(c, from); c.ta = null; c.set('flee', 9); }

/* ── 公鹿：在遠處林間緩緩走過 ── */
AI.stag = (c, dt) => {
  const s = absent(c, dt); if (s) { if (s === 'enter') { if (CAM.zF < c.zmax - 60 && enter(c)) c.set('walk'); else c.gone = 3; } return; }
  breath(c, dt); const th = threat(c, 90); if (th && c.st !== 'walk') { c.set('alert', 2); c.ta = Math.atan2(th.z - c.z, th.x - c.x); }
  if (c.st === 'walk') { gaze(c, dt); if (c.food && !Zoo.food.includes(c.food)) c.food = null; if (walk(c, dt, 18, 1.4, 3)) { if (c.leave) { c.hid = true; c.leave = 0; c.gone = R.range(14, 34); return; } if (c.food) { facing(c, c.food); c.set('graze', 2.8); return; } settle(c); c.set(R() < 0.6 ? 'idle' : 'graze', R.range(4, 9)); } }
  else { rest(c, dt); if (c.st === 'graze') { c.g.graze = 1.1; c.g.munch = Math.sin(c.t * 9); if (c.food && c.po.graze > 0.95) { eatFood(c, c.food); c.food = null; } } else if (c.st === 'alert') { c.g.alert = 1; c.g.look = 0.7; } else gaze(c, dt); if (c.done) { if (!c.want || R() < 0.3) { c.leave = 1; leaveTo(c); } else c.go(...spot(c, 0.36)); c.set('walk'); } }
  if (strayed(c)) { c.hid = true; c.gone = R.range(6, 20); } stride(c, dt, 18, 90, 20.3, 64);
};

/* ── 狐狸 ── */
AI.fox = (c, dt) => {
  const g = c.g, s = absent(c, dt), snowy = Weather.acc.cover > 0.5; if (s) { if (s === 'enter' && !(c.mom && c.mom.hid)) { if (enter(c, withMom(c))) { c.stay = R.range(34, 70); c.set('walk'); } else c.gone = 1; } return; }
  c.stay = c.mom ? (c.mom.hid || c.mom.leave ? -1 : 9) : c.stay - dt; breath(c, dt); const th = threat(c, 78); if (th && c.st !== 'jump' && c.st !== 'run') { c.sleep = false; c.rest = 0; leaveTo(c, th); if (c.path && c.path.length > 3 && R() < 0.5) c.path.length = 3; c.set('run'); }
  const foot = () => { if (!c.seen()) return; print(c, 7, c.foot * 1.4, 1.3); print(c, -6, c.foot * 1.4, 1.3); snd('step', c, 'soft', 0.7); if (c.po.run > 0.5) dust(c, 1, 0.8); }, C = Math.cos(c.a), S = Math.sin(c.a);
  switch (c.st) {
    case 'walk': gaze(c, dt); if (walk(c, dt, c.leave ? 30 : 23, 2.6)) { if (c.leave) { c.leave = 0; if (!c.seen(10)) { c.hid = true; c.gone = R.range(16, 40); return; } } if (c.food) { if (Zoo.food.includes(c.food)) { facing(c, c.food); c.set('eat', 2.2); break; } c.food = null; } settle(c); if (c.rest) { c.rest = 0; c.set('sleep', R.range(18, 40)); } else c.set('idle', R.range(0.6, 1.8)); } break;
    case 'run': if (walk(c, dt, 118, 4, 6)) { if (!c.seen(20)) { c.hid = true; c.leave = 0; c.gone = R.range(12, 30); return; } c.set('idle', 1); } break;
    case 'sniff': g.graze = 1; g.look = Math.sin(c.t * 7) * 0.5; c.ta = null; steer(c, c.a + n1(c.t * 0.5, 7) * 0.9 + (Nav.ok(c.x + C * 24, c.z + S * 24) ? 0 : 0.9), 1.5, dt); c.v = approach(c.v, Nav.ok(c.x + C * 15, c.z + S * 15) ? 9 : 0, 4, dt); c.x += C * c.v * dt; c.z += S * c.v * dt; if (R() < dt * 1.6) snd('sniff', c); break; // 鼻子貼地，曲曲折折地追氣味
    case 'eat': rest(c, dt); g.graze = 1; g.munch = Math.sin(c.t * 14); c.tailV += Math.sin(c.t * 10) * 30 * dt; if (c.food && c.sT > 0.7) { if (Zoo.food.includes(c.food)) eatFood(c, c.food); c.food = null; } break;
    case 'sit': rest(c, dt); g.sit = 1; gaze(c, dt); if (R() < dt * 0.7) c.tailV += R.range(-9, 9); break;
    case 'sleep': rest(c, dt); g.curl = 1; c.sleep = true; if (R() < dt * 0.25) c.earV += 12; if (c.done || !c.want) { c.sleep = false; c.set('sit', 2.5); } break;
    case 'listen': rest(c, dt); g.crouch = 0.15; g.look = 0.5 + Math.sin(c.sT * 2.2) * 0.8; g.yaw = Math.sin(c.sT * 1.7) * 0.5; g.graze = 0.25; c.ear = Math.sin(c.sT * 5) * 0.2; if (c.done) { let a = c.a, i = 0; c.jd = R.range(40, 58); while (i++ < 12 && !(Nav.ok(c.x + Math.cos(a) * (c.jd + 12), c.z + Math.sin(a) * (c.jd + 12)) && Flesh.way(c, a, c.jd + 16))) a += 0.55; if (i > 12) { c.set('sit', R.range(2, 4)); break; } c.ja = a; c.set('crouch', R.range(0.7, 1.3)); } break;
    case 'crouch': rest(c, dt); g.crouch = 1; g.graze = 0.3; c.x += Math.sin(c.sT * 26) * 0.14; c.ta = null; if (Math.abs(steer(c, c.ja, 2.8, dt)) < 0.1 && c.done) { c.ta = null; c.om = 0; c.x0 = c.x; c.z0 = c.z; c.set('jump', 0.78); snd('step', c, 'soft', 1.4); dust(c, 5); } break; // 壓低身子，先轉向要撲的地方
    case 'jump': { // 高高躍起，頭下腳上栽進雪堆
      const u = clamp(c.sT / c.dur), h = 4 * u * (1 - u); c.x = c.x0 + C * c.jd * u; c.z = c.z0 + S * c.jd * u; c.h = h * 30; g.air = 1 - u * 1.2; c.fast = true; c.fix.pitch = lerp(0.75, -1.05, sstep(0.05, 0.95, u)); g.graze = 0.5; g.run = 1; g.mv = 1; if (u >= 1) { c.h = 0; c.fast = false; c.fix.pitch = -0.5; c.set('dig', 1.5); dust(c, snowy ? 26 : 10, 1.5); if (snowy) for (let i = 0; i < 4; i++) ring(c.x + C * 10, c.z + S * 10, 9 + i * 2, 0.4, 0.5); snd('thump', c, snowy); push(c, 40, 9, 0); } break; }
    case 'dig': rest(c, dt); g.graze = 1; g.crouch = 0.6; c.tailV += Math.sin(c.t * 22) * 60 * dt; c.fix.pitch = approach(c.fix.pitch, 0, 4, dt); if (R() < dt * 14) dust(c, 1, 0.8); if (c.done) { c.fix.pitch = 0; settle(c); c.set(R() < 0.5 ? 'sit' : 'idle', R.range(2, 4)); if (R() < 0.5) snd('yip', c); } break;
    default: rest(c, dt); gaze(c, dt); if (!c.st) c.set('idle', 1);
  }
  if (c.st !== 'jump') stride(c, dt, 21, 105, 15.2, 41, foot); if (['walk', 'run', 'jump', 'sleep', 'crouch', 'listen', 'dig'].includes(c.st)) return;
  if (strayed(c)) { c.hid = true; c.gone = R.range(4, 14); return; } if (!c.want || c.stay < 0) { if (c.done) { c.leave = 1; leaveTo(c); c.set('walk'); } return; } if (!c.done) return;
  const o = pickW({ walk: 3.2, sniff: 2.2, sit: 1.8, idle: 1, hunt: snowy ? 3.4 : 0.9, sleep: Eco.rain > 0.3 || Eco.night ? 0.9 : 0.35 });
  if (o === 'walk') { c.go(...roam(c)); c.set('walk'); } else if (o === 'hunt') c.set('listen', R.range(1.6, 2.8)); else if (o === 'sleep') { const t = underTree(c, 30); if (t) { c.go(...t); c.rest = 1; c.set('walk'); } else c.set('sleep', R.range(18, 40)); } else c.set(o, o === 'sniff' ? R.range(2.4, 5) : R.range(2, 6));
};

/* ── 刺蝟 ── */
AI.hedgehog = (c, dt) => {
  const g = c.g, s = absent(c, dt); if (s) { if (s === 'enter') { if (enter(c, withMom(c))) c.set('walk'); else c.gone = 1; } return; }
  const th = threat(c, 54); if ((th || c.fear > 0.8) && c.st !== 'ball') { c.set('ball', R.range(3, 5)); snd('huff', c); }
  if (c.st === 'ball') { g.curl = 1; c.po.curl = Math.max(c.po.curl || 0, 0.6); c.v = 0; c.om = 0; if (c.done) c.set('peek', 1.2); return; }
  if (c.st === 'walk') { g.graze = 0.5 + 0.5 * Math.sin(c.t * 1.7); g.yaw = Math.sin(c.t * 1.1) * 0.35; if (c.food && !Zoo.food.includes(c.food)) c.food = null; if (walk(c, dt, c.leave ? 16 : 10.5, 1.8)) { if (c.leave) { c.hid = true; c.leave = 0; c.gone = R.range(8, 20); return; } if (c.food) { eatFood(c, c.food); c.food = null; } settle(c); c.set('sniff', R.range(1.6, 4)); } }
  else { rest(c, dt); g.graze = 0.6 + 0.4 * Math.sin(c.t * 9); gaze(c, dt); if (R() < dt * 0.6) snd('sniff', c); if (c.done) { if (strayed(c)) { c.hid = true; c.gone = R.range(3, 9); return; } if (!c.want) { c.leave = 1; leaveTo(c); } else { const f = forage(c, 170, ['berry', 'nut']); if (f) toFood(c, f, 9); else { const a = c.a + R.range(-1.8, 1.8), d = R.range(20, 70), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; c.go(...(!c.mom && R() < 0.6 && Nav.ok(x, z) ? [x, z] : roam(c))); } } c.set('walk'); } }
  const v = c.v + Math.abs(c.om) * 3; g.mv = clamp(v / 8); const p = c.ph; c.ph = mod(c.ph + v * dt / (5 * c.size), 1); if (Math.floor(p * 2) !== Math.floor(c.ph * 2) && v > 3) { snd('step', c, 'tiny'); c.foot = -c.foot; print(c, 0, c.foot * 1.6, 0.8, 0.8); } if (v > 2) push(c, 9, 2.2, Math.cos(c.a) * 0.8);
};

/* ── 松鼠：地面 → 樹幹 → 橫枝，用一串步驟組成行程 ── */
const trunkR = (t, up) => (t.trunk.ref.rAt ? t.trunk.ref.rAt(up) : 9) / t.trunk.p0;
/* 樹幹表面的一點：f 是繞著樹幹的角度，π/2 是朝觀者那一面 */
const trunkPoint = (t, up, f, out = 0.85) => { const p = t.trunk, r = trunkR(t, up) * out; return [t.x + (t.at(up) + p.th * Math.pow(up / p.ref.ay, 1.7)) / p.p0 + Math.cos(f) * r, hOf(t.z, up), t.z + Math.sin(f) * r]; };
const treeFoot = (t, f) => { const r = trunkR(t, 3) + 5; return [t.x + Math.cos(f) * r, t.z + Math.sin(f) * r]; };
function squirrelTree(c) { let b = null, bd = 1e9; for (const m of World.limbs) { if (Zoo.list.some((o) => o.kind === 'squirrel' && o !== c && !o.hid && o.lim === m)) continue; const d = gap2(m.tr, c) + (offView(m.tr.x, m.tr.z, 0) ? 400 : 0); if (d < bd) { bd = d; b = m; } } return b || World.limbs[0]; }
AI.squirrel = (c, dt) => {
  const g = c.g, s = absent(c, dt), limUp = (m) => m.p.up, hideUp = (t) => (t === World.giant ? 128 : 224);
  const toTree = (m) => { c.face = R.range(0.5, 2.6); const [x, z] = treeFoot(m.tr, c.face); return ['dash', x, z, 1]; };
  if (s) { if (s === 'enter') { c.x = CAM.x + R.range(-120, 120); c.z = 30; const m = squirrelTree(c), t = m.tr; c.h = 0; if (offView(t.x, t.z, 10)) { if (!enter(c)) { c.gone = 2; return; } c.mode = 'ground'; c.q = [['dash', c.tx, c.tz]]; } else { c.lim = m; c.tr = t; c.up = t === World.giant ? 128 : 214; c.mode = 'trunk'; c.face = PI / 2; c.hid = false; c.q = [['climb', R() < 0.5 ? limUp(m) : 0]]; [c.x, c.h, c.z] = trunkPoint(t, c.up, c.face); } c.pm = c.mode; c.bt = 0; c.dashed = 0; c.wait = 0; c.lx = c.x; c.lh = c.h; c.lz = c.z; } return; }
  const flee = () => { const m = squirrelTree(c); if (c.mode === 'ground') { c.lim = m; c.q = [toTree(m), ['climb', hideUp(m.tr)], ['hide']]; } else c.q = c.mode === 'limb' ? [['along', 0.06], ['climb', hideUp(c.tr)], ['hide']] : [['climb', hideUp(c.tr)], ['hide']]; c.path = null; c.dashed = 0; c.wait = 0; c.fix.nut = 0; };
  const th = threat(c, 66); if (th && c.fear < 0.3) { c.fear = 1.4; flee(); snd('chatter', c); }
  if (!c.want && !c.leaving) { c.leaving = true; flee(); } if (c.want) c.leaving = false;
  const step = c.q && c.q[0], next = () => { c.q.shift(); c.sT = 0; c.path = null; }, running = (v) => { g.mv = 1; c.po.mv = 1; const p = c.ph; c.ph = mod(c.ph + v * dt / (25 * c.size), 1); if (Math.floor(p * 2) !== Math.floor(c.ph * 2)) snd('scurry', c, c.mode); }, idle = () => { g.mv = 0; c.po.mv = 0; };
  c.fast = false; c.depth = 0; c.band = null; c.basis = null; c.fix.rot = 0; c.land = c.mode === 'ground';
  if (c.mode === 'ground') { c.h = 0; if (strayed(c)) { c.hid = true; c.gone = R.range(2, 7); return; } }
  if (!step) { c.dashed = 0; c.tries = 0; // 安排下一段行程
    const f = c.mode === 'ground' && forage(c, 260, ['nut', 'berry']); if (f) { f.by = c; const d = gap2(f, c) || 1, k = Math.max(0, 1 - 6 / d); c.q = [['dash', lerp(c.x, f.x, k), lerp(c.z, f.z, k)], ['take', f], ['sit', R.range(3, 6), 1]]; return; }
    const m = squirrelTree(c), o = pickW(c.mode === 'ground' ? { sit: 2, dash: 3.2, tree: 2.4, dig: 1.4 } : { stay: 1.4, down: 2, along: 1.6 });
    if (o === 'sit') c.q = [['sit', R.range(2, 5), R() < 0.6]]; else if (o === 'dash') c.q = [['dash', ...roam(c, 0.38)], ['sit', R.range(0.6, 2), 0]]; else if (o === 'dig') c.q = [['dig', R.range(1.6, 2.8)], ['sit', 1.2, 0]];
    else if (o === 'tree') { c.lim = m; c.q = [toTree(m), ['climb', limUp(m)], ['along', R.range(0.3, 0.78)], ['sit', R.range(4, 9), 1]]; }
    else if (c.mode === 'limb') c.q = o === 'stay' ? [['sit', R.range(3, 7), R() < 0.7]] : o === 'along' ? [['along', R.range(0.25, 0.85)], ['sit', R.range(2, 5), 0]] : [['along', 0.06], ['climb', 0], ['dash', ...spot(c, 0.34)]]; else c.q = [['climb', 0], ['dash', ...spot(c, 0.34)]]; return;
  }
  switch (step[0]) {
    case 'dash': { if (!c.path && !c.dashed) { c.go(step[1], step[2]); if (c.path && step[3]) c.path.push([step[1], step[2]]); c.dashed = 1; } if (c.wait > 0) { c.wait -= dt; idle(); rest(c, dt, 14); gaze(c, dt); break; } if (walk(c, dt, 92, 7, 11)) { c.v = 0; c.dashed = 0; next(); break; } c.fast = true; running(c.v); c.fix.lift = 0; push(c, 10, 2, Math.cos(c.a) * c.v * 0.05); if (R() < dt * 0.9 && !c.leaving) c.wait = R.range(0.3, 0.9); if (Weather.acc.cover > 0.4 && R() < dt * 12) print(c, 0, R.range(-1.4, 1.4), 1.1); break; }
    case 'climb': {
      // 還沒真的跑到樹下就先跑過去；一直到不了就改做別的事
      if (c.mode === 'ground') { const [fx, fz] = treeFoot(c.lim.tr, c.face); if (Math.hypot(fx - c.x, fz - c.z) > 15) { c.path = null; c.dashed = 0; if ((c.tries = (c.tries || 0) + 1) > 3) c.q = []; else c.q.unshift(toTree(c.lim)); break; } c.tries = 0; }
      if (c.mode !== 'trunk') { const from = c.mode; c.mode = 'trunk'; c.tr = c.lim.tr; if (from === 'ground') c.up = 2; else { c.up = limUp(c.lim); c.face = c.lim.side > 0 ? 0.5 : PI - 0.5; } } const d = step[1] - c.up; if (c.wait > 0) c.wait -= dt; else { c.up += 74 * Math.sign(d) * dt; c.face = clamp(c.face + Math.sin(c.t * 1.7) * dt * 1.6, 0.25, PI - 0.25); running(74); c.fast = true; if (R() < dt * 0.8 && !c.leaving) c.wait = R.range(0.25, 0.8); if (R() < dt * 5) bit(c.x, c.h, c.z + 2, R.range(-6, 6), 0, R.range(0, 6), { life: 0.6, g: 160, c: [0.45, 0.35, 0.25], a: 0.8 }); if (Math.abs(d) < 2.5) { if (step[1] < 4) { c.mode = 'ground'; c.a = c.face; c.h = 0; } next(); } } g.mv = 1; c.po.mv = 1; c.goingUp = d > 0; break; }
    case 'along': { if (c.mode !== 'limb') { c.mode = 'limb'; c.lq = 0.06; } const d = step[1] - c.lq; c.lq += Math.sign(d) * dt * 60 / c.lim.p.W; c.dirL = Math.sign(d) * c.lim.side || 1; running(60); c.fast = true; c.lim.p.om += Math.sin(c.t * 30) * dt * 26; if (Math.abs(d) < 0.02) { next(); if (R() < 0.4) dropLeaf(c.x + R.range(-20, 20), c.h - 6, c.z, R.int(0, 3)); } break; }
    case 'sit': idle(); if (c.mode === 'ground') rest(c, dt); c.fix.nut = step[2] ? 1 : 0; if (step[2]) { g.eat = Math.sin(c.t * 20) > 0 ? 1 : 0; if (R() < dt * 2.2) bit(c.x + Math.cos(c.a) * 6, c.h + 8, c.z + Math.sin(c.a) * 6, R.range(-6, 6), 0, R.range(-6, 6), { life: 0.5, g: 170, c: [0.75, 0.55, 0.32], a: 0.9 }); if (R() < dt * 0.9) snd('nibble', c); } gaze(c, dt); if (R() < dt * 0.9) c.tailV += R.range(7, 12) * R.sign(); if (c.sT > step[1]) { c.fix.nut = 0; next(); } break;
    case 'dig': idle(); rest(c, dt); g.look = -1; c.fix.lift = Math.abs(Math.sin(c.t * 16)) * 0.8; if (R() < dt * 16) dust(c, 1, 0.7); if (R() < dt * 4) snd('scurry', c, 'ground'); if (c.sT > step[1]) { c.fix.lift = 0; next(); } break;
    case 'take': if (Zoo.food.includes(step[1])) { eatFood(c, step[1]); next(); } else c.q = []; break;
    case 'hide': c.hid = true; c.gone = R.range(4, 12); c.q = []; c.mode = 'ground'; c.path = null; c.dashed = 0; return;
  }
  if (c.mode === 'trunk') { const n = [Math.cos(c.face), 0, Math.sin(c.face)], u = c.goingUp ? 1 : -1; [c.x, c.h, c.z] = trunkPoint(c.tr, c.up, c.face); c.basis = [[0, u, 0], n, [u * n[2], 0, -u * n[0]]]; c.band = c.tr.trunk.b; c.depth = c.tr.trunk.d + 0.035; c.v = 0; }
  else if (c.mode === 'limb') { const a = limbPoint(c.lim, c.lq), b = limbPoint(c.lim, Math.min(1, c.lq + 0.04)); [c.x, c.h, c.z] = a; c.a = (c.dirL ?? 1) > 0 ? 0.12 : PI - 0.12; c.fix.rot = step && step[0] === 'along' ? clamp(Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * (c.dirL === c.lim.side ? 1 : -1), -0.7, 0.7) : 0; c.band = c.lim.p.b; c.depth = c.lim.p.d + 0.05; c.v = 0; c.om = 0; }
  // 在地面、樹幹、橫枝之間換位置時跳過去，距離越遠跳得越久
  if (c.mode !== c.pm) { c.pm = c.mode; c.b0 = [c.lx ?? c.x, c.lh ?? c.h, c.lz ?? c.z]; c.bT = c.bt = clamp(Math.hypot(c.x - c.b0[0], c.h - c.b0[1], c.z - c.b0[2]) / 120, 0.1, 0.5); }
  if (c.mode !== 'ground' && (c.bt -= dt) > 0) { const k = sstep(0, 1, c.bt / c.bT), b = c.b0; c.x = lerp(c.x, b[0], k); c.h = lerp(c.h, b[1], k) + k * (1 - k) * 12; c.z = lerp(c.z, b[2], k); } c.lx = c.x; c.lh = c.h; c.lz = c.z;
  if (c.mode === 'limb') c.over = c.lim.p; else c.over = null;
};
