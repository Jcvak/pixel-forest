/* ───────── 空氣中的一切：光塵、螢火蟲、落葉、飛絮、雨、雪、水花、閃電 ─────────
   每一顆都有自己的 (x, h, z)，所以鏡頭俯仰時雨會朝畫面中心收攏、落葉會往地面飄遠 */
const Px = {
  motes: [], bokeh: [], flies: [], leaves: [], seeds: [], rain: [], snow: [], bits: [], rings: [], glints: [], prints: [], contacts: [], bolt: null, flashSeq: null, nextBolt: 4, meteor: null, spawnLeaf: 0, drip: 0, glint: 0, wcol: [1, 1, 1],
};
/* 游標：吹起一陣小風。sx、sy 是像素畫座標，ground 是指到的地面位置 */
const Mouse = { on: false, x: 0, y: 0, vx: 0, vy: 0, sx: 0, sy: 0, down: false, idle: 9, speed: 0, px: 0, py: 0, ground: null };

/* ── 粒子緩衝：先收集，再依深度帶排好（第 12 組在所有景物之前，13 是接觸陰影，14 是點光，15 比俯視時的樹冠更靠近鏡頭） ── */
const G_AIR = 12, G_CONTACT = 13, G_LIGHT = 14, G_TOP = 15;
const Stage = { n: 0, cap: 11000, d: new Float32Array(11000 * 12), g: new Uint8Array(11000), c: new Int32Array(17) };
function pp(g, x, y, s, type, dx, dy, add, r, gr, b, a) { const S = Stage; if (a <= 0.004 || S.n >= S.cap) return; const d = S.d; let k = S.n * 12; S.g[S.n++] = g; d[k++] = x; d[k++] = y; d[k++] = s; d[k++] = type; d[k++] = dx; d[k++] = dy; d[k++] = add; d[k++] = 0; d[k++] = r; d[k++] = gr; d[k++] = b; d[k] = a; }
function flushParticles() {
  const S = Stage, I = GLX.part, c = S.c; c.fill(0); for (let i = 0; i < S.n; i++) c[S.g[i] + 1]++; for (let i = 0; i < 16; i++) c[i + 1] += c[i];
  for (const b of BANDS) { b.p0 = c[b.i]; b.p1 = c[b.i + 1]; } AIR.p0 = c[G_AIR]; AIR.p1 = c[G_AIR + 1]; GTOP.p0 = c[G_TOP]; GTOP.p1 = c[G_TOP + 1]; GLX.contacts = [c[G_CONTACT], c[G_CONTACT + 1]]; GLX.lights = [c[G_LIGHT], c[G_LIGHT + 1]];
  for (let i = 0; i < S.n; i++) { const k = c[S.g[i]]++ * 12, j = i * 12; for (let q = 0; q < 12; q++) I.data[k + q] = S.d[j + q]; } I.n = S.n;
}
/* 投影後放進所屬的深度帶；離鏡頭很近的改放最前面。回傳組別，-1 表示看不到 */
const Q = { x: 0, y: 0, p: 0 };
function spot3(x, h, z, m = 12, top = false) {
  proj(x, h, z); const p = PR.p; if (p <= 0 || PR.x < -m || PR.x > VIEW.W + m || PR.y < -m || PR.y > VIEW.H + m) return -1; const b = (Over.n ? top || p > Over.p : p > (FORE.vis ? 2.6 : 1.9)) ? GTOP : p > 1.9 ? AIR : bandOf(z); if (!b.vis) return -1; Q.x = PR.x + b.fx + PAD; Q.y = PR.y + b.fy + PAD; Q.p = p; return b.i;
}
const layOf = (g) => g === G_AIR ? AIR : g === G_TOP ? GTOP : BANDS[g];
const inView = (x, z, m = 0) => { proj(x, 0, z); return PR.p > 0 && PR.x > -m && PR.x < VIEW.W + m && PR.y > -m && PR.y < VIEW.H + 60 + m; };
/* 畫面上隨機一點的空中位置：不會落在地面以下 */
function airSpawn(q, sx, sy, lo = 0.55, hi = 1.75) { const C = CAM, pg = (sy - C.yc + C.dt) / Math.max(12, C.gd), a = Math.max(lo, pg + 0.02), p = a + Math.pow(R(), 1.3) * (Math.max(hi, a + 0.6) - a), [x, h, z] = airAt(sx, sy, p); q.x = x; q.h = h; q.z = z; }
/* 從天而降的東西：先選落點，再推回畫面上緣（或鏡頭前）的高度 */
function fallStart(d, drift, k = 1, near = 0.24) {
  const C = CAM, den = Math.max(12, C.gd), lo = Math.max(0.24, (-8 - C.yc + C.dt) / den), hi = (VIEW.H + lerp(62, 120, C.e) - C.yc + C.dt) / den, pg = lo + (hi - lo) * Math.pow(R(), lerp(1.35, 1.12, C.e)), z = (C.d - C.f / pg) / C.c, Y0 = -24 - C.yc;
  const h = Math.min((Y0 * (C.d - z * C.c) - (z * C.s - C.y) * C.f) / (Y0 * C.s - C.c * C.f), (C.d - DIST * near - z * C.c) / Math.max(1e-3, C.s)) * k; d.pg = pg; d.z = z; d.h = Math.max(2, h); d.x = C.x + (R() - 0.5) * (VIEW.W + 100) / pg - drift * d.h;
}

/* 雨勢的疏密：一片片雨幕隨風掃過地面。地面與水面的著色器用同一條公式，雨絲密的地方水花也密 */
const Sheet = { p: [0, 0, 0], tick() { const a = Wind.adv; this.p[0] = (a * 0.019) % TAU; this.p[1] = (a * 0.031) % TAU; this.p[2] = (a * 0.0176) % TAU; }, at(x, z) { const p = this.p; return sstep(-1.1, 1.2, Math.sin(x * 0.019 + z * 0.008 - p[0] + 1.1 * Math.sin(z * 0.017)) + 0.6 * Math.sin(x * 0.031 - z * 0.027 - p[1]) + 0.5 * Math.sin(x * 0.011 + z * 0.037 - p[2])); } };
/* 雨會先打到什麼：樹冠與大石頭的頂面高度圖 */
const Roof = {
  q: 8, x0: -1150, z0: -640, W: 350, D: 112, h: null,
  init() {
    this.h = new Float32Array(this.W * this.D); const put = (x, z, r, h, dome) => { const q = this.q; for (let j = Math.max(0, Math.floor((z - r - this.z0) / q)); j <= Math.min(this.D - 1, (z + r - this.z0) / q); j++) for (let i = Math.max(0, Math.floor((x - r - this.x0) / q)); i <= Math.min(this.W - 1, (x + r - this.x0) / q); i++) { const d = Math.hypot(this.x0 + (i + 0.5) * q - x, this.z0 + (j + 0.5) * q - z) / r; if (d < 1) { const k = j * this.W + i; this.h[k] = Math.max(this.h[k], h + dome * (1 - d * d)); } } };
    for (const c of World.clusters) if (!c.tl) put(c.x, c.z, c.W * 0.44 / c.p0, hOf(c.z, c.up), c.W * 0.12 / c.p0);
    for (const b of BANDS) if (b.i > 2) for (const p of b.plants) if (p.kind === 'static' && !p.tl && !p.up && p.H > 16) put(p.x, p.z, p.W * 0.42 / p.p0, p.H * 0.35 / p.p0, p.H * 0.3 / p.p0);
    for (let j = 0; j < this.D; j++) for (let i = 0; i < this.W; i++) { const h = Home.roofAt(this.x0 + (i + 0.5) * this.q, this.z0 + (j + 0.5) * this.q); if (h) this.h[j * this.W + i] = h; }
  },
  at(x, z) { const i = ((x - this.x0) / this.q) | 0, j = ((z - this.z0) / this.q) | 0; return i < 0 || j < 0 || i >= this.W || j >= this.D ? 0 : this.h[j * this.W + i]; },
};
/* 雨滴的起點。整條落下的路徑都在世界裡：在鏡頭旁邊出現時又大又快，落到地面時又小又慢 */
function rainStart(d, k = 1) {
  const C = CAM, dr = d.vx / d.V;
  for (let i = 0; i < 4; i++) { fallStart(d, 0, k, lerp(0.24, 0.3, C.e)); d.lim = (VIEW.half + 34) / d.pg + Math.abs(dr) * 150; d.x = C.x + (R() * 2 - 1) * d.lim; if (R() > C.top * 0.6 * (1 - Sheet.at(d.x, d.z))) break; }
  d.x -= dr * d.h; d.rf = Roof.at(d.x, d.z); d.un = d.h < d.rf;
}

function bit(x, h, z, vx, vh, vz, o = {}) { if (Px.bits.length > 1100) return; Px.bits.push({ x, h, z, vx, vh, vz, g: o.g ?? 220, t: 0, life: o.life ?? 0.4, s: o.s ?? 0.5, c: o.c ?? Px.wcol, a: o.a ?? 0.9, add: o.add ?? 0, drag: o.drag ?? 0, type: o.type ?? 0, floor: o.floor ?? (o.type === 6), grow: o.grow ?? 0, wind: o.wind ?? 0, top: o.top ?? false }); }
function ring(x, z, r, life = 0.5, a = 0.5, h = 0) { if (Px.rings.length < 170) Px.rings.push({ x, z, h, r, t: 0, life, a }); }
function splash(x, z, n = 3, pw = 1, c, h = 0, top = false) { for (let i = 0; i < n; i++) { const a = R() * TAU, v = R.range(4, 26) * pw; bit(x + R.range(-1, 1), h + 0.5, z + R.range(-1, 1), Math.cos(a) * v, R.range(20, 52) * pw, Math.sin(a) * v, { life: R.range(0.16, 0.34) * (0.7 + pw * 0.4), g: 260, c, a: 0.75, top }); } }
function spawnSeed(x, h, z, vx = 0, vh = 8) { if (Px.seeds.length < 90) Px.seeds.push({ x, h, z, vx, vh, vz: R.range(-6, 6), ph: R() * 9, t: 0, life: R.range(9, 18), b: bandOf(z) }); }
function dropLeaf(x, h, z, kind, vx = 0) { if (Px.leaves.length < 140) Px.leaves.push({ x, h, z, vx, vh: -R.range(4, 10), vz: R.range(-6, 6), ph: R() * TAU, sp: R.range(1.4, 3), k: kind, t: 0, st: 0, rest: R.range(4, 12), sz: R.range(0.8, 1.2), b: bandOf(z) }); }

function initParticles() {
  const W = VIEW.W, H = VIEW.H, sx = () => R.range(-20, W + 20), sy = () => R.range(-10, H + 10);
  for (let i = 0; i < 150; i++) { const m = { x: 0, h: 0, z: 0, ph: R() * 99, sp: R.range(0.5, 1.4), s: 0.5, i }; airSpawn(m, sx(), sy()); Px.motes.push(m); }
  for (let i = 0; i < 18; i++) Px.bokeh.push({ x: R() * W, y: R() * H, ph: R() * 99, r: R.range(4, 12), i });
  for (let i = 0; i < 64; i++) { const f = { x: 0, h: 0, z: 0, ph: R() * 99, vx: 0, vh: 0, vz: 0, i, b: 0, out: 0 }; flyHome(f); Px.flies.push(f); }
  Roof.init(); for (let i = 0; i < 2300; i++) { const d = { x: 0, h: 0, z: 0, v: R.range(0.85, 1.15), pg: 1, vx: 0, vz: 0, V: 430, i, rf: 0, un: false, lim: 300, k: (i * 0.618034) % 1 }; rainStart(d, R()); Px.rain.push(d); }
  for (let i = 0; i < 640; i++) { const d = { x: 0, h: 0, z: 0, v: R.range(0.65, 1.3), pg: 1, ph: R() * 99, s: R(), i }; fallStart(d, 0, R()); Px.snow.push(d); }
  Px.contacts = []; for (const b of BANDS) if (b.i >= 2 && b.i <= 10) for (const p of b.plants) if (['trunk', 'static', 'bush', 'log', 'stump', 'pine'].includes(p.kind) && (p.kind === 'bush' || !p.up)) Px.contacts.push({ p, r: (p.kind === 'pine' ? p.W * 0.3 : p.W * 0.56) / p.p0, a: p.kind === 'bush' ? 0.75 : 0.95 });
}
const flyHome = (f) => { const zf = Math.max(-760, CAM.zF), z = lerp(CAM.zN, zf, Math.pow(R(), 1.5)); f.z = clamp(z, -760, 260); f.x = CAM.x + (R() - 0.5) * (VIEW.W + 60) * Math.max(0.2, (CAM.d - f.z * CAM.c) / CAM.f); f.h = R.range(6, 58); f.out = 0; };
/* 隨機挑一叢看得到的樹冠 */
function pickCluster() { for (let i = 0; i < 24; i++) { const c = R.pick(World.clusters); if (c.b.vis && c.sy > -30 && c.sx > -20 && c.sx < VIEW.W + 20 && c.gr > 0.5) return c; } return null; }

function updateParticles(dt) {
  const E = Weather.env, K = FX.particles, wn = Wind.now, t = World.time, W = VIEW.W, H = VIEW.H, C = CAM, cdx = C.x - (Px.cx ?? C.x), cde = C.e - (Px.ce ?? C.e); Px.cx = C.x; Px.ce = C.e;
  Px.wcol = E.fogCol.map((c) => Math.min(1, c * 0.75 + 0.36));
  // 光塵：在光束裡特別明顯
  if (E.pollen > 0.01) for (const m of Px.motes) { const w = Wind.local(m.x, m.z); m.x += (w * 34 * m.sp + n1(t * 0.4 + m.ph, 1) * 7) * dt; m.h -= (n1(t * 0.35 + m.ph, 2) * 7 - 1.2) * dt; m.z += (w * 7 + n1(t * 0.31 + m.ph, 3) * 9) * dt; proj(m.x, m.h, m.z); if (PR.p <= 0 || PR.p > 3 || m.h < 0 || PR.y < -24 || PR.y > H + 24) airSpawn(m, R.range(-20, W + 20), R.range(-20, H + 20)); else if (PR.x < -26) m.x += (W + 50) / PR.p; else if (PR.x > W + 26) m.x -= (W + 50) / PR.p; }
  for (const b of Px.bokeh) { b.x += (wn * 16 + n1(t * 0.12 + b.ph, 1) * 9) * dt - cdx * 1.6; b.y += n1(t * 0.14 + b.ph, 2) * 7 * dt - cde * 420; b.x = mod(b.x + 26, W + 52) - 26; b.y = mod(b.y + 26, H + 52) - 26; }
  // 螢火蟲：在林間低空繞圈、一亮一滅，偶爾一起亮
  if (E.firefly > 0.01) for (const f of Px.flies) {
    const w = Wind.local(f.x, f.z), a = n1(t * 0.23 + f.ph, 3) * 7; f.vx = approach(f.vx, Math.cos(a) * 12 + w * 22, 1.6, dt); f.vz = approach(f.vz, Math.sin(a) * 13 + w * 5, 1.6, dt); f.vh = approach(f.vh, n1(t * 0.4 + f.ph, 6) * 9 + (26 - f.h) * 0.12, 1.6, dt);
    proj(f.x, f.h, f.z); if (Mouse.on && PR.p > 0) { const dx = Mouse.sx - PR.x, dy = Mouse.sy - PR.y, d = Math.hypot(dx, dy); if (d < 80 && d > 9) { const k = 34 * dt / d; f.vx += dx * k; f.vh -= dy * k * C.c; f.vz += dy * k * C.s; } }
    f.x += f.vx * dt; f.z += f.vz * dt; f.h = Math.max(3, f.h + f.vh * dt); const syn = sstep(0.45, 0.8, n1(t * 0.05, 9)), ph = lerp(f.ph, 0, syn); f.b = Math.pow(Math.max(0, Math.sin(t * 1.15 + ph)), 1.6) * (f.i / 64 < E.firefly * Shore.wood ? 1 : 0);
    if (PR.p <= 0 || PR.x < -40 || PR.x > W + 40 || PR.y < -40 || PR.y > H + 40) { f.out += dt; if (f.b < 0.03 && f.out > 0.3) flyHome(f); } else f.out = 0;
  }
  // 落葉：從真正的樹冠掉下來，陣風越強掉得越多；落地後可能再被吹起，落在水面會漂
  Px.spawnLeaf += dt * E.leaf * K * Shore.wood * (0.7 + 9 * Math.max(0, Math.abs(wn) - 0.18)) * (1 + 0.9 * C.top);
  while (Px.spawnLeaf > 1) { Px.spawnLeaf--;
    if (Math.abs(wn) > 0.55 - 0.2 * C.top && R() < 0.55 + 0.2 * C.top) { const q = { x: 0, h: 0, z: 0 }; airSpawn(q, wn > 0 ? -12 : W + 12, R.range(-10, H * 0.8), 0.7, 1.7); dropLeaf(q.x, q.h, q.z, R.int(0, 3), wn * 60); }
    else { const q = pickCluster(); if (q) dropLeaf(q.x + (q.dx + R.range(-0.4, 0.4) * q.W) / q.p0, hOf(q.z, Math.max(20, q.up - R.range(-0.2, 0.4) * q.ref.h)), q.z + R.range(-14, 14), q.puff > 0.1 ? R.int(0, 1) : R.pick([0, 1, 1, 2, 3])); } }
  for (let i = Px.leaves.length - 1; i >= 0; i--) {
    const f = Px.leaves[i], w = Wind.local(f.x, f.z), aw = Math.abs(w); f.t += dt;
    if (f.st === 0) {
      f.ph += dt * f.sp * (1.4 + aw * 2.6); f.vx = approach(f.vx, w * 92 + Math.sin(f.ph) * 13, 2.2, dt); f.vz = approach(f.vz, w * 16 + Math.cos(f.ph * 0.83 + f.sp * 3) * 12, 2.2, dt); f.vh = approach(f.vh, -(15 + Math.cos(f.ph * 2) * 9) * f.sz + Math.max(0, aw - 0.6) * 24 * Math.sin(f.ph * 0.7), 2.4, dt);
      if (Mouse.speed > 14 && f.sx !== undefined) { const dx = f.sx - Mouse.sx, dy = f.sy - Mouse.sy; if (dx * dx + dy * dy < 1600) { f.vx += Mouse.vx * dt * 1.3; f.vh -= Mouse.vy * dt * 0.9 * C.c; f.vz += Mouse.vy * dt * 0.9 * C.s; } }
      for (const q of World.pushers) if (f.h < 40) { const dx = f.x - q.x, dz = f.z - q.z; if (dx * dx + dz * dz < q.r * q.r) f.vx += q.v * 60 * dt; }
      f.x += f.vx * dt; f.z += f.vz * dt; f.h += f.vh * dt; if (f.h <= 0) { const wet = Pond.e(f.x, f.z) > 0.04; f.h = wet ? Pond.H : 0; f.wet = wet; f.st = wet && Weather.acc.ice < 0.4 ? 2 : 1; f.t = 0; if (wet) { Pond.drop(f.x, f.z, 0.35, 1.6); f.rest += 12; } } f.b = bandOf(f.z);
    } else if (f.st === 1) { if (aw > 0.72 && R() < dt * 1.6) { f.st = 0; f.h = 1; f.vh = R.range(22, 46); f.vx = w * 60; f.vz = R.range(-16, 16); } }
    else { const a = 2.5; f.vx = approach(f.vx, w * 8 + (Pond.h(f.x - a, f.z) - Pond.h(f.x + a, f.z)) * 26, 1.5, dt); f.vz = approach(f.vz, w * 2 + (Pond.h(f.x, f.z - a) - Pond.h(f.x, f.z + a)) * 26, 1.5, dt); f.x += f.vx * dt; f.z += f.vz * dt; if (Pond.e(f.x, f.z) < 0.05) { const [ox, oz] = Pond.out(f.x, f.z); f.x -= ox * dt * 8; f.z -= oz * dt * 8; } f.ph += dt * 0.1; f.b = bandOf(f.z); }
    proj(f.x, f.h, f.z); if ((f.st && f.t > f.rest) || PR.p <= 0 || PR.x < -90 || PR.x > W + 90 || PR.y > H + 60 || (f.t > 3 && PR.y < -140)) Px.leaves.splice(i, 1);
  }
  // 蒲公英：有風或被碰到就飛散
  for (const p of World.flowers) if (p.kind === 'dandelion' && p.sy > 0 && p.gr > 0.5) { const w = Math.abs(Wind.local(p.x, p.z)); if (R() < dt * (Math.max(0, w - 0.42) * 0.9 * E.seed + (p.puff > 0.25 ? 3 : 0))) spawnSeed(p.x + p.th / p.p0, p.H * 0.85 / p.p0, p.z, wn * 30 + p.th * 3, R.range(8, 22)); }
  if (R() < dt * E.seed * 1.4 * K * Shore.wood) { const q = { x: 0, h: 0, z: 0 }; airSpawn(q, wn >= 0 ? -6 : W + 6, R.range(H * 0.15, H * 0.85), 0.65, 1.5); spawnSeed(q.x, q.h, q.z, wn * 40, 0); }
  for (let i = Px.seeds.length - 1; i >= 0; i--) { const s = Px.seeds[i], w = Wind.local(s.x, s.z); s.t += dt; s.vx = approach(s.vx, w * 62 + n1(t * 0.8 + s.ph, 3) * 8, 1.4, dt); s.vz = approach(s.vz, w * 10 + n1(t * 0.7 + s.ph, 4) * 11, 1.2, dt); s.vh = approach(s.vh, -2.5 + n1(t * 0.6 + s.ph, 5) * 12 + Math.abs(w) * 5, 1.2, dt); s.x += s.vx * dt; s.z += s.vz * dt; s.h = Math.max(1, s.h + s.vh * dt); s.b = bandOf(s.z); proj(s.x, s.h, s.z); if (s.t > s.life || PR.p <= 0 || PR.x < -44 || PR.x > W + 44) Px.seeds.splice(i, 1); }
  // 雨
  Sheet.tick(); if (E.rain > 0.01) { const N = rainCount(), ice = Weather.acc.ice, C = CAM, top = C.top;
    for (let i = 0; i < N; i++) {
      const d = Px.rain[i], w = lerp(Wind.local(d.x, d.z), wn, 0.7 * top), V = 430 * d.v * (0.55 + 0.45 / Math.max(0.35, d.pg)); d.V = V; d.vx = w * 165 * (0.5 + 0.5 / Math.max(0.5, d.pg)); d.vz = w * 34; d.x += d.vx * dt; d.z += d.vz * dt; d.h -= V * dt;
      if (d.h < 0) {
        // 落地：雨絲消失的那一點就是水花的位置。俯視時雨滴比較多，每一滴的水花就少一些
        if (d.pg > 0.5 && inView(d.x, d.z, 6)) {
          const p = PR.p; if (Pond.e(d.x, d.z) > 0.02) { if (ice < 0.5) { if (R() > top * 0.45) Pond.drop(d.x, d.z, R.range(0.2, 0.45), 1.5); if (R() < 0.4) ring(d.x, d.z, R.range(3, 6.5), 0.55, 0.5, Pond.H); if (R() < 0.5) splash(d.x, d.z, 1, 0.7, undefined, Pond.H); } }
          else { if (R() < 0.6 + 0.2 * top) splash(d.x, d.z, R.int(1, 2), 0.75); if (R() < 0.22 - 0.1 * top) ring(d.x, d.z, R.range(2, 4), 0.32, 0.4); if (R() < 0.12 - 0.07 * top && p > 0.7) World.kicks.push({ x: d.x, z: d.z, r: 9, s: R.range(1, 3), v: 0 }); }
        }
        rainStart(d); continue;
      }
      // 打在樹冠或石頭上就停在那裡，只有少數從葉縫穿過去
      const rf = d.rf = Roof.at(d.x, d.z); if (!d.un && d.h < rf) { proj(d.x, rf, d.z); if (PR.p > 2.6 || (rf > 60 && R() < 0.14)) d.un = true; else { if (PR.p > 0.45 && PR.x > -6 && PR.x < W + 6 && PR.y > -6 && PR.y < H + 6 && R() < 0.75) splash(d.x, d.z, R.int(1, 2), 0.7, undefined, rf + 1, rf > 60); rainStart(d); continue; } }
      const lx = d.x + d.vx / V * d.h - C.x; if (Math.abs(lx) > d.lim) { proj(d.x, d.h, d.z); if (PR.p <= 0 || PR.x < -40 || PR.x > W + 40) d.x -= Math.sign(lx) * d.lim * 2; } // 只有在畫面外才換位置
    } }
  // 雪
  if (E.snow > 0.01) { const N = Math.min(Px.snow.length, Px.snow.length * E.snow * K * Shore.wood);
    for (let i = 0; i < N; i++) {
      const d = Px.snow[i], w = Wind.local(d.x, d.z), q = 0.6 + 0.4 / Math.max(0.4, d.pg); d.x += (w * 78 + Math.sin(t * 0.9 * d.v + d.ph) * 10) * dt * q; d.z += (w * 14 + Math.cos(t * 0.8 * d.v + d.ph * 1.7) * 9) * dt; d.h -= 27 * d.v * q * dt * (1 + 0.25 * Math.sin(t * 1.3 + d.ph));
      proj(d.x, d.h, d.z); if (d.h < 0) fallStart(d, w * 78 / 27 / d.v); else if (PR.p <= 0 || PR.p > 4.6 || PR.y > H + 40 || PR.y < -90) fallStart(d, 0, R()); else if (PR.x < -30) d.x += (W + 58) / PR.p; else if (PR.x > W + 30) d.x -= (W + 58) / PR.p;
    } }
  // 樹梢滴水
  Px.drip += dt * E.drip * (1 - 0.4 * E.rain) * 5 * K; while (Px.drip > 1) { Px.drip--; const q = pickCluster(); if (q && q.b.p > 0.7) { bit(q.x + (q.dx + R.range(-0.45, 0.45) * q.W) / q.p0, hOf(q.z, Math.max(8, q.up - q.ref.h * 0.35)), q.z + R.range(-10, 10), 0, 0, 0, { g: 330, life: 2.4, a: 0.85, type: 6 }); q.om += R.range(-6, 6); } }
  // 露珠閃光：依附在草葉上
  Px.glint += dt * E.dew * 8 * K; while (Px.glint > 1) { Px.glint--; for (let i = 0; i < 6; i++) { const c = BANDS[R.int(4, 9)].plants, p = c[R.int(0, c.length - 1)]; if (p && p.mode === 1 && p.H < 40 && p.sy > 0 && p.sx > 0 && p.sx < W) { Px.glints.push({ q: p, u: R.range(0.6, 1), t: 0, life: R.range(0.35, 0.8), b: R() < 0.35 }); break; } } }
  for (let i = Px.glints.length - 1; i >= 0; i--) if ((Px.glints[i].t += dt) > Px.glints[i].life) Px.glints.splice(i, 1);
  // 瀑布水花與漣漪
  { const fx = World.fallX, fz = World.fallZ; if (inView(fx, fz, 80)) { const fr = 1 - Weather.acc.ice * 0.7; if (R() < dt * 40 * fr) Pond.drop(fx + R.range(-10, 10), fz + R.range(-1, 6), R.range(0.14, 0.46), 2); if (R() < dt * 34 * fr * K) bit(fx + R.range(-11, 11), 0, fz + R.range(-1, 4), R.range(-16, 16), R.range(12, 34), R.range(-4, 20), { life: R.range(0.25, 0.5), g: 120, a: 0.7 }); if (R() < dt * 5 * fr * K) bit(fx + R.range(-13, 13), 3, fz + R.range(0, 8), R.range(-5, 5) + wn * 8, R.range(2, 6), R.range(0, 5), { life: R.range(1.2, 2.2), g: 0, type: 1, s: R.range(6, 11), c: E.fogCol, a: 0.13, grow: 4 }); } }
  if (R() < dt * Math.abs(wn) * 26) Pond.drop(Pond.cx + R.range(-0.95, 0.95) * Pond.rx, Pond.cz + R.range(-0.9, 0.9) * Pond.rz, 0.07 + Math.abs(wn) * 0.13, 3);
  // 小碎屑
  for (let i = Px.bits.length - 1; i >= 0; i--) {
    const b = Px.bits[i]; b.t += dt; b.vh -= b.g * dt; if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vh *= k; b.vz *= k; } b.x += (b.vx + b.wind * wn) * dt; b.h += b.vh * dt; b.z += b.vz * dt; b.s += b.grow * dt;
    if (b.floor && b.h < 0) { if (b.type === 6) { if (Pond.e(b.x, b.z) > 0.02) { Pond.drop(b.x, b.z, 0.7, 1.8); ring(b.x, b.z, 5, 0.6, 0.5, Pond.H); if (window.Sound) Sound.drip(b.x, b.z); } else splash(b.x, b.z, 2, 0.7); } Px.bits.splice(i, 1); } else if (b.t > b.life) Px.bits.splice(i, 1);
  }
  for (let i = Px.rings.length - 1; i >= 0; i--) if ((Px.rings[i].t += dt) > Px.rings[i].life) Px.rings.splice(i, 1);
  for (let i = Px.prints.length - 1; i >= 0; i--) { const q = Px.prints[i]; q.t += dt; if (q.t > q.life || (Weather.acc.cover < 0.25 && !q.mud)) Px.prints.splice(i, 1); }
  // 閃電：先閃光，雷聲依距離延遲
  FX.flash = approach(FX.flash, 0, 7, dt);
  if (E.storm > 0.6) { Px.nextBolt -= dt; if (Px.nextBolt < 0) { Px.nextBolt = R.range(5, 14); strike(); } }
  if (Px.bolt) { Px.bolt.t += dt; if (Px.bolt.t > 0.12 && !Px.bolt.re) { Px.bolt.re = true; FX.flash = Math.max(FX.flash, Px.bolt.pw * 0.75 * FX.flashK); } if (Px.bolt.t > 0.42) Px.bolt = null; }
  // 流星
  if (E.stars > 0.6 && !Px.meteor && R() < dt * (1 / 14 + E.meteor * 0.8)) Px.meteor = { x: R.range(-0.3, 0.45) * W, y: R.range(8, 60), t: 0, d: R.sign() }; if (Px.meteor && (Px.meteor.t += dt) > 0.9) Px.meteor = null;
}
/* 在畫面上找一處樹木較少的天空，閃電才不會整條被樹幹擋住 */
function openSky() {
  let bx = 0, bs = 1e9; for (let i = 0; i < 14; i++) { const x = (i / 13 - 0.5) * 0.84 * VIEW.W + R.range(-8, 8); let s = R() * 25; for (const b of BANDS) { if (b.i < 1 || b.i > 8 || !b.vis) continue; for (const p of b.plants) { const q = p.ref; if (q.h < 24 || p.sy < -900 || p.sy - q.ay * p.sk > 150 + VIEW.yo) continue; const a = p.sx - VIEW.half - q.ax * p.sk; if (x > a - 5 && x < a + q.w * p.sk + 5) s += Math.min(q.h, 120) * (b.p < 0.5 ? 0.35 : 1); } } if (s < bs) { bs = s; bx = x; } } return bx;
}
function strike(pw = R.range(0.55, 1)) {
  const segs = [], go = (x0, y0, x1, y1, d, a) => { if (d === 0) { segs.push([x0, y0, x1, y1, a]); return; } const k = Math.hypot(x1 - x0, y1 - y0) * 0.17, mx = (x0 + x1) / 2 + R.range(-k, k), my = (y0 + y1) / 2 + R.range(-k, k) * 0.4; go(x0, y0, mx, my, d - 1, a); go(mx, my, x1, y1, d - 1, a); if (d > 1 && R() < 0.42) go(mx, my, mx + R.range(-46, 46), my + R.range(18, 52), d - 2 > 0 ? d - 2 : 1, a * 0.55); };
  const x = openSky(); go(x, -50, x + R.range(-50, 50), 172, 4, 1); Px.bolt = { segs, t: 0, pw }; FX.flash = pw * FX.flashK; const delay = R.range(0.25, 2.6); const pan = clamp(x / VIEW.W * 1.6, -1, 1); Ocean.Weather.strike(pw, x); (Shore.sea ? Ocean.Sound : Sound).thunder(delay, pw, pan); if (window.scareAll) setTimeout(() => scareAll(pw), delay * 1000);
}

/* 葉子與飛絮用真正的小圖，會受光影影響 */
function buildLeafSprites(b) {
  const I = GLX.inst;
  for (const f of Px.leaves) if (f.b === b) {
    const h = f.st === 2 ? Pond.H + Pond.h(f.x, f.z) * 2 : f.h; proj(f.x, h, f.z); f.sx = PR.x; f.sy = PR.y; if (PR.p <= 0 || PR.x < -10 || PR.x > VIEW.W + 10 || PR.y < -10 || PR.y > VIEW.H + 10) continue;
    const fr = f.st === 0 ? Math.floor(mod(f.ph / TAU, 1) * 8) : Math.floor(mod(f.ph * 3, 8)), a = f.st ? clamp((f.rest - f.t) / 1.2) : PR.p > 2.2 ? clamp((3.4 - PR.p) / 1.2) : 1, k = clamp(PR.p, 1, 2.6), X = PR.x + b.fx + PAD, Y = PR.y + b.fy + PAD;
    if (f.st === 0 && f.h > 4) { proj(f.x, 0, f.z); if (PR.p > 0) pp(G_CONTACT, PR.x + PAD, PR.y + PAD, 2.4 * PR.p, 5, CAM.sq, 0, 0, 0, 1, 0, 0.5 * clamp(1.3 - f.h / 90)); }
    pushInst(I, Math.floor(X), Math.floor(Y), f.st ? depthOf(b, f.z) + 0.01 : 0.9, F_NOSNOW, A.leafF[f.k][fr], 0, 0, 0, 0, 0.3, fogOf(PR.p), X, Y, 0, a, k, 0, k);
  }
  for (const s of Px.seeds) if (s.b === b) { proj(s.x, s.h, s.z); if (PR.p <= 0 || PR.y < -10 || PR.y > VIEW.H + 10) continue; const k = clamp(PR.p, 1, 2), X = PR.x + b.fx + PAD, Y = PR.y + b.fy + PAD; pushInst(I, Math.floor(X), Math.floor(Y), 0.9, F_NOSNOW, A.seed[Math.sin(s.ph + s.t * 1.6) > 0 ? 0 : 1], 0, 0, 0, 0, 0.6, 0, X, Y, 0, clamp(s.t * 2) * clamp((s.life - s.t) / 1.5), k, 0, k); }
}
const rainCount = () => Math.min(Px.rain.length, Px.rain.length * Weather.env.rain * Shore.wood * FX.particles * lerp(0.47, 1, CAM.top)); // 俯視時要填滿鏡頭到地面的整個空間
function buildParticles() {
  const E = Weather.env, K = FX.particles, t = World.time, w = Px.wcol, S = E.sunTint, night = E.moon > 0.5, C = CAM, W = VIEW.W, H = VIEW.H; let g;
  if (BANDS[0].vis) {
    if (Px.bolt && (Px.bolt.t < 0.09 || (Px.bolt.t > 0.12 && Px.bolt.t < 0.3))) for (const [a, b, c, d, k] of Px.bolt.segs) { const mx = (a + c) / 2 + VIEW.half + PAD, my = (b + d) / 2 + VIEW.yo + PAD + C.dy; pp(0, mx, my, 1, 2, c - a, d - b, 0.4, 1, 1, 1, k * Shore.k); pp(0, mx, my, 13, 1, 0, 0, 1, 0.55, 0.65, 1, k * 0.5 * Shore.k); }
    if (Px.meteor) { const m = Px.meteor, k = m.t / 0.9; pp(0, m.x + m.d * k * 90 + VIEW.half + PAD, m.y + k * 34 + VIEW.yo + PAD + C.dy, 1, 2, m.d * 20, 7.5, 1, 0.9, 0.96, 1, Math.sin(k * PI)); }
  }
  if (E.pollen > 0.01) { const c = night ? [0.6, 0.75, 1] : [Math.min(1.25, S[0]), Math.min(1.1, S[1]), S[2] * 0.85], n = Px.motes.length * E.pollen * K * Shore.wood; for (const m of Px.motes) { if (m.i >= n || (g = spot3(m.x, m.h, m.z)) < 0) continue; const tw = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * n1(t * 0.7 + m.ph, 7), 2), v = vnoise((m.x + m.h * 0.3) * 0.02 + 5, m.z * 0.02, 3), a = tw * (0.25 + 0.9 * sstep(0.42, 0.7, v)), s = Q.p > 1.4 ? 1 : 0.5; pp(g, Q.x, Q.y, s, 0, 0, 0, 0.8, ...c, a * 0.85); pp(g, Q.x, Q.y, 3.2 + s * 1.6, 1, 0, 0, 1, ...c, a * 0.2); } }
  if (E.bokeh > 0.01) for (const b of Px.bokeh) if (b.i < 18 * E.bokeh * K * Shore.wood) { const a = 0.035 + 0.075 * Math.pow(0.5 + 0.5 * n1(t * 0.3 + b.ph, 8), 2); pp(G_AIR, b.x + PAD, b.y + PAD, b.r, 4, 0, 0, 1, S[0], S[1] * 0.96, S[2] * 0.8, a); }
  if (E.firefly > 0.01) for (const f of Px.flies) if (f.b > 0.02) {
    if ((g = spot3(f.x, f.h, f.z, 30)) < 0) continue; const X = Q.x, Y = Q.y, p = Q.p, z = p > 1.5 ? 1.8 : 1; pp(g, X, Y, 5.5 * z, 1, 0, 0, 1, 0.75, 1, 0.3, f.b * 0.55); pp(g, X, Y, 0.5 * z, 0, 0, 0, 0.6, 1, 1, 0.65, f.b); if (p > 1.5) pp(g, X, Y, 5, 4, 0, 0, 1, 0.8, 1, 0.35, f.b * 0.35);
    if (p > 0.5) { proj(f.x, f.h * (1 - C.top), f.z); pp(G_LIGHT, PR.x + PAD, PR.y + PAD, 30 * clamp(p, 0.6, 1.6), 1, 0, 0, 1, 0.42, 0.54, 0.14, f.b * (0.5 - 0.24 * C.top)); }
  }
  /* 雨：和其他景物共用同一個焦平面。俯視時焦點在地面，所以雨滴落到地面附近才清楚；越靠近鏡頭越模糊、越淡，也越稀疏。
     半空中的雨絲兩端都是散開的，眼睛才不會把它當成落點；真正的落點一定在地面或水面上 */
  if (E.rain > 0.01) { const N = rainCount(), top = C.top, r0 = w[0], g0 = w[1], b0 = w[2], kb = lerp(1.5, 3, top) * DOF.amt; for (let i = 0; i < N; i++) {
    const d = Px.rain[i]; if (!d.V || (g = spot3(d.x, d.h, d.z, 40, d.rf > 60 && !d.un)) < 0) continue; const p = Q.p, few = top > 0 ? clamp((1 - 0.72 * top * sstep(1.25, 2.4, p) - d.k) * 5) : 1; if (few <= 0) continue;
    const soft = Math.max(0, p - DOF.focus - 0.1) * kb; let b = layOf(g); if (soft > 0.5 && top > 0.3 && !d.un) { g = G_TOP; b = GTOP; Q.x = PR.x + PAD; Q.y = PR.y + PAD; }
    const x = Q.x, y = Q.y, T = Math.min((5 + 8 * Math.min(2.2, p)) * d.v / (430 * (0.45 + 0.55 * p)) * (0.9 + 0.2 * E.rain), (d.h - (d.un ? 0 : d.rf)) / d.V); // 雨絲的前端不會穿進地面
    proj(d.x + d.vx * T, d.h - d.V * T, d.z + d.vz * T); if (PR.p <= 0) continue; const dx = PR.x + b.fx + PAD - x, dy = PR.y + b.fy + PAD - y, a0 = p > 2 ? 0.34 : 0.2 + 0.24 * Math.min(1, p), a = lerp(a0, lerp(0.66, 0.34, sstep(1.02, 1.4, p)), top) * 0.62 / (0.62 + soft * 0.36) * few;
    pp(g, x + dx / 2, y + dy / 2, soft > 0.5 ? 0.7 + soft : 1, soft > 0.5 ? 6 : 2, dx, dy, 0.35, r0, g0, b0, a);
  } }
  if (E.snow > 0.01) { const N = Math.min(Px.snow.length, Px.snow.length * E.snow * K * Shore.wood), c = night ? [0.72, 0.9, 1] : [1, 1, 1]; for (let i = 0; i < N; i++) { const d = Px.snow[i]; if ((g = spot3(d.x, d.h, d.z)) < 0) continue; const p = Q.p, s = p > 2.3 ? 2.2 + d.s * 1.6 : p > 1.6 ? 1.5 + d.s : p > 1.05 ? (d.s < 0.33 ? 0.5 : 1) : p > 0.7 ? (d.s < 0.67 ? 0.5 : 1) : 0.5; pp(g, Q.x, Q.y, s, p > 1.6 ? 4 : 0, 0, 0, 0, ...c, (p < 0.7 ? 0.6 : p > 1.6 ? 0.75 : 0.92) * clamp(d.h / 5)); } }
  for (const b of Px.bits) { if ((g = spot3(b.x, b.h, b.z, 20, b.top)) < 0) continue; const k = 1 - b.t / b.life; if (b.type === 1) pp(g, Q.x, Q.y, b.s * clamp(Q.p, 0.5, 1.6), 1, 0, 0, b.add, ...b.c, b.a * Math.sin(PI * clamp(b.t / b.life))); else if (b.type === 6) { const x = Q.x, y = Q.y; proj(b.x, b.h + 3 - b.vh * 0.012, b.z); const o = layOf(g); pp(g, x, y, 1, 2, x - PR.x - o.fx - PAD, Math.max(1.2, y - PR.y - o.fy - PAD), 0.3, ...b.c, b.a); } else if (b.top && Over.n) pp(g, Q.x, Q.y, 1.9, 1, 0, 0, 0.4, ...b.c, b.a * 0.8 * Math.min(1, k * 2)); else pp(g, Q.x, Q.y, b.s, b.type, 0, 0, b.add, ...b.c, b.a * Math.min(1, k * 2)); }
  for (const r of Px.rings) { if ((g = spot3(r.x, r.h, r.z)) < 0) continue; const k = r.t / r.life; pp(g, Q.x, Q.y, Math.max(1, r.r * (0.3 + 0.7 * k) * Q.p), 3, C.sr, 0, 0.3, ...w, r.a * (1 - k)); }
  for (const q of Px.glints) { const p = q.q; if (p.sy < 0) continue; const k = Math.sin(PI * q.t / q.life), b = p.b, X = Math.floor(p.sx + p.th * q.u + b.fx + PAD), Y = Math.floor(p.sy - p.H * q.u * p.sk * C.up + b.fy + PAD), c = [Math.min(1.2, S[0] + 0.2), Math.min(1.2, S[1] + 0.25), Math.min(1.2, S[2] + 0.35)]; pp(b.i, X, Y, 0.5, 0, 0, 0, 0.4, ...c, k); if (q.b && k > 0.45) for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pp(b.i, X + a, Y + d, 0.5, 0, 0, 0, 0.8, ...c, k * 0.55); if (k > 0.85) pp(b.i, X + a * 2, Y + d * 2, 0.5, 0, 0, 0, 1, ...c, 0.3); } }
  // 接觸陰影與腳印
  for (const c of Px.contacts) { const p = c.p; if (!p.b.vis || p.gr <= 0 || p.far < 0.6) continue; proj(p.x, 0, p.z); if (PR.p <= 0 || PR.x < -90 || PR.x > W + 90 || PR.y < -40 || PR.y > H + 40) continue; pp(G_CONTACT, PR.x + PAD, PR.y + PAD + 1, c.r * PR.p, 5, C.sq, 0, 0, 0, 1, 0, c.a * p.gr); }
  for (const q of Px.prints) { proj(q.x, 0, q.z); if (PR.p > 0.5 && PR.x > -5 && PR.x < W + 5 && PR.y > -5 && PR.y < H + 5) pp(G_CONTACT, Math.floor(PR.x) + PAD + 0.5, Math.floor(PR.y) + PAD + 0.5, q.r * Math.max(1, PR.p), 5, Math.max(0.6, C.s), 0, 0, 0, 1, 0, clamp((q.life - q.t) / 5) * q.a); }
  // 發光的菇
  if (E.glowMat > 0.01) for (const p of World.glows) if (p.sy > -900 && p.gr > 0) { const k = E.glowMat * (0.75 + 0.25 * Math.sin(t * 1.3 + p.ph)) + p.puff * 0.5; pp(G_LIGHT, p.sx + PAD, p.sy + PAD - 5, 30 * p.sk, 1, 0, 0, 1, 0.05, 0.36, 0.44, k * p.gr * (0.5 - 0.16 * C.top)); }
}
