/* ───────── 動物的生活（二）：枝頭、水面、空中 ───────── */
/* 素材上某一欄的頂端離地多高（平視像素）；沒有東西就回傳 null */
function surfUp(p, d) { const f = p.ref, i = Math.round(d), sx = p.flags & 1 ? f.ax - 1 - i : f.ax + i, W = MAIN_ATLAS.w; if (sx < 0 || sx >= f.w) return null; for (let y = 0; y < f.h; y++) if (MAIN_ATLAS.A[((f.v + y) * W + f.u + sx) * 4 + 3]) return f.ay - y + p.up; return null; }
/* 停棲點：會搖的橫枝、倒木、樹墩、石頭，還有母鹿的背 */
function buildPerches() {
  for (const lim of World.limbs) for (const q of lim.ref.w > 120 ? [0.24, 0.36, 0.48, 0.6, 0.72, 0.86] : [0.45, 0.75]) Zoo.perches.push({ lim, q, x: limbPoint(lim, q)[0], z: lim.p.z });
  const top = (p, dxs) => { for (const d of dxs) { const up = surfUp(p, d); if (up !== null) Zoo.perches.push({ on: p, x: p.x + d / p.p0, h: hOf(p.z, up - 0.5), z: p.z, low: true }); } };
  top(World.log, [-30, -10, 14, 32]); top(World.stump, [-6, 6]); for (const b of BANDS) for (const p of b.plants) if (p.kind === 'static' && p.ref.h > 18 && p.z > -240 && p.z < 150) top(p, [R.range(-5, 5)]);
}
const perchAt = (p) => (p.lim ? limbPoint(p.lim, p.q) : p.c ? p.c.mark('back') : [p.x, p.h, p.z]);
/* 停在上面時要畫在樹枝或石頭的前面 */
const perchBand = (c, p) => { if (p.lim) { c.band = p.lim.p.b; c.depth = Math.min(0.97, p.lim.p.d + 0.13); c.over = p.lim.p; } else if (p.on) { c.band = p.on.b; c.depth = Math.min(0.97, p.on.d + 0.03); } else { c.band = bandOf(p.c.pz); c.depth = depthOf(c.band, p.c.pz) + 0.008; } };
/* 飛行共用：朝目標加速，朝向與側傾跟著速度走 */
function fly(c, dt, tx, th, tz, sp, k, lift = 0) {
  const dx = tx - c.x, dh = th - c.h, dz = tz - c.z, d = Math.hypot(dx, dh, dz) || 1, w = Wind.local(c.x, c.z); c.vx = approach(c.vx, dx / d * sp + w * 16, k, dt); c.vh = approach(c.vh, dh / d * sp + lift, k, dt); c.vz = approach(c.vz, dz / d * sp, k, dt); c.x += c.vx * dt; c.h += c.vh * dt; c.z += c.vz * dt;
  const hv = Math.hypot(c.vx, c.vz); if (hv > 8) { const a0 = c.a; steer(c, Math.atan2(c.vz, c.vx), 7, dt); c.fix.bank = approach(c.fix.bank || 0, clamp(angd(c.a, a0) / dt * 0.16, -0.7, 0.7), 6, dt); } return d;
}

/* ── 小鳥 ── */
const SONG = { robin: 0, tit: 1, blue: 2, sparrow: 3, red: 4, finch: 5 };
AI.bird = (c, dt) => {
  const g = c.g, s = absent(c, dt); c.over = null;
  if (s) { if (s === 'enter') { const z = R.range(-160, 90), sd = R.sign(), p = DIST / (DIST - z * CAM.c - 90 * CAM.s); c.z = z; c.x = CAM.x + sd * (VIEW.half + 18) / Math.max(0.5, p); c.h = R.range(70, 150); c.hid = false; c.vx = -sd * 70; c.vh = c.vz = 0; c.a = sd > 0 ? PI : 0; flyTo(c); } return; }
  c.fast = false; const th = threat(c, 58), wet = Eco.rain > 0.25 || Eco.cold;
  if (c.st === 'fly') {
    if (c.pc) [c.tx, c.th, c.tz] = perchAt(c.pc); const hd = Math.hypot(c.tx - c.x, c.tz - c.z), d0 = Math.hypot(hd, c.th - c.h), arc = c.leave ? 0 : clamp(hd / 160) * 26; c.fast = true;
    c.glideT -= dt; if (c.glideT < 0) { c.gl = !c.gl && d0 > 60; c.glideT = c.gl ? R.range(0.2, 0.45) : R.range(0.5, 1.1); } if (d0 < 50) c.gl = false;
    const d = fly(c, dt, c.tx, c.th + arc * sstep(20, 120, hd), c.tz, clamp(d0 * 2.4, 34, c.leave ? 128 : 104), 4.4, (c.gl ? -12 : 6) + (d0 > 90 ? 10 : 0)), p = c.ph; if (c.h < 3 && d0 > 14) { c.h = 3; c.vh = Math.max(0, c.vh); }
    c.ph = mod(c.ph + dt * (c.gl ? 0 : d0 < 34 ? 15 : 10.5), 1); if (c.ph < p && c.seen()) snd('flap', c, 0.5);
    c.fix.fly = 1; g.glide = c.gl ? 1 : 0; c.fix.tilt = clamp(c.vh / 150, -0.6, 0.5) + (d0 < 26 ? 0.4 : 0); c.band = null; c.depth = 0; if (c.pc && d0 < 20) perchBand(c, c.pc);
    if (c.leave) { if (c.h > 330 || !c.seen(30) || (c.sy < -20 && c.h > 60)) { c.hid = true; c.leave = 0; c.gone = R.range(4, 14); c.st = ''; } return; }
    if (d < 3.6 || d0 < 3.6) { c.fix.fly = 0; c.fix.tilt = 0; c.fix.bank = 0; c.vx = c.vh = c.vz = 0; c.x = c.tx; c.h = c.th; c.z = c.tz; c.v = 0;
      if (c.pc) { c.ta = c.pc.c ? null : CAM.e < 0.4 ? (Math.cos(c.a) >= 0 ? R.range(-0.2, 0.7) : PI - R.range(-0.2, 0.7)) : R() * TAU; if (c.pc.lim) { c.pc.lim.p.om += 13; if (R() < 0.35) dropLeaf(c.x + R.range(-8, 8), c.h - 5, c.z + 2, R.int(0, 3)); if (Weather.acc.cover > 0.5) for (let i = 0; i < 6; i++) bit(c.x + R.range(-10, 10), c.h - 3, c.z + 2, R.range(-6, 6), 0, R.range(-3, 5), { life: 1.1, g: 70, c: [0.95, 0.98, 1], a: 0.9 }); } c.set('perch', R.range(4, 12)); } else { c.h = 0; c.set('ground', R.range(5, 13)); } }
    return;
  }
  c.v = 0; c.fix.bank = 0;
  if (c.pc) { [c.x, c.h, c.z] = perchAt(c.pc); perchBand(c, c.pc); if (c.pc.c) c.a = c.pc.c.a + (c.side || 0); if (c.pc.c && (c.pc.c.hid || c.pc.c.st === 'flee' || c.pc.c.po.run > 0.3 || c.pc.c.po.lie > 0.4 !== c.pc.lie)) { flyTo(c); return; } } else { c.band = null; c.depth = 0; }
  if (c.ta !== null) { if (Math.abs(steer(c, c.ta, 9, dt)) < 0.08) c.ta = null; } else c.om = 0;
  if (th || c.fear > 0.8) { snd('flap', c, 1); if (th) c.fear = 0.6; if (R() < 0.5) flyTo(c); else flyOut(c); return; }
  if (!c.want || !c.seen(70)) { flyOut(c); return; }
  g.puff = wet ? 0.8 : Eco.wind > 0.6 ? 0.3 : 0;
  if (c.st === 'ground') { // 在地上啄食、小跳，跳的方向可以是任何方向
    const f = c.food; if (f && !Zoo.food.includes(f)) c.food = null; c.hopT -= dt;
    if (c.vh || c.h > 0) { c.h += c.vh * dt; c.vh -= 190 * dt; c.x += c.vx * dt; c.z += c.vz * dt; if (c.h <= 0) { c.h = 0; c.vh = c.vx = c.vz = 0; print(c, 0, 0, 0.7); snd('step', c, 'tiny', 0.5); } }
    else if (c.pk > 0) { c.pk -= dt; g.peck = Math.sin(c.pk * 22) > -0.2 ? 1 : 0; if (c.pk <= 0 && f && gap2(f, c) < 9) { eatFood(c, f); c.food = null; } }
    else if (c.hopT < 0) {
      c.hopT = R.range(0.3, 1.3); const nf = c.food || forage(c, 130, ['seed', 'berry']); let a = c.a;
      if (nf) { nf.by = c; c.food = nf; c.dur = Math.max(c.dur, c.sT + 3); if (gap2(nf, c) < 7) { c.pk = 0.7; c.ta = Math.atan2(nf.z - c.z, nf.x - c.x); return; } a = Math.atan2(nf.z - c.z, nf.x - c.x); c.hopT = 0.14; } else if (R() < 0.45) { c.pk = R.range(0.3, 0.8); return; } else a += R.range(-1.3, 1.3);
      for (let i = 0; i < 8 && !Nav.ok(c.x + Math.cos(a) * 14, c.z + Math.sin(a) * 14); i++) a += 0.8; const v = R.range(15, 26); c.a = a; c.vh = 30; c.vx = Math.cos(a) * v; c.vz = Math.sin(a) * v;
    } else gaze(c, dt);
    if (c.done) flyTo(c); return;
  }
  gaze(c, dt); if (R() < dt * 0.35) { if (c.pc && c.pc.c) c.side = R.pick([0, PI, 0.6]); else c.ta = CAM.e < 0.4 ? PI - c.a + R.range(-0.3, 0.3) : R() * TAU; } if (R() < dt * 0.5) c.tailV += 14;
  // 歌唱與聲音同步：叫聲響起時鳥嘴才張開
  c.songT -= dt; if (c.songT < 0) { c.songT = R.range(3.5, 11) / Math.max(0.25, Weather.env.aBird); if (Weather.env.aBird > 0.12 && c.seen()) { c.singT = snd('bird', c, SONG[c.fix.kind]) || R.range(0.5, 1.2); } } if (c.singT > 0) { c.singT -= dt; g.sing = Math.sin(c.singT * 40) > -0.3 ? 1 : 0; g.look = 0.8; }
  if (c.done) flyTo(c);
};
/* 鏡頭升高後，太靠近鏡頭的高枝會淡出，鳥就改停在低處 */
const perchOK = (p) => { proj(p.x, p.lim ? 150 : p.h, p.z); return PR.p > 0 && PR.p < (p.lim ? 1.75 : 9) && PR.x > 24 && PR.x < VIEW.W - 24 && PR.y > 14 && PR.y < VIEW.H - 14 && !(p.lim && p.lim.p.tl && p.lim.p.tl > CAM.top) && !(p.lim && CAM.top > 0.35 && R() < CAM.top); };
function flyTo(c) {
  const taken = new Set(Zoo.list.filter((b) => b.kind === 'bird' && b !== c && b.pc).map((b) => b.pc)); c.glideT = 0.8; c.gl = false; if (c.pc && c.pc.lim) c.pc.lim.p.om -= 9;
  const f = forage(c, 260, ['seed', 'berry']), doe = Zoo.doe, land = () => { [c.tx, c.tz] = spot(c, 0.4); c.th = 0; }; c.pc = null; c.side = 0;
  if (f && R() < 0.7) { const a = Math.atan2(c.z - f.z, c.x - f.x), x = f.x + Math.cos(a) * 10, z = f.z + Math.sin(a) * 10; c.food = f; f.by = c; if (Nav.ok(x, z)) { c.tx = x; c.tz = z; c.th = 0; } else land(); }
  else if (!doe.hid && doe.st === 'graze' && !doe.leave && doe.seen(-40) && !Zoo.rider && R() < 0.3) c.pc = { c: doe, lie: doe.po.lie > 0.4 };
  else if (R() < (Eco.rain > 0.2 ? 0.05 : 0.4)) land();
  else { const P = Zoo.perches.filter((p) => !taken.has(p) && perchOK(p)); c.pc = P.length ? R.pick(P) : null; if (!c.pc) land(); }
  c.st = 'fly'; c.sT = 0; c.pk = 0; c.hopT = 0.4; c.vh = Math.max(c.vh, 0) + 40; c.ta = null; c.over = null;
}
function flyOut(c) { c.pc = null; c.leave = 1; const a = Math.atan2(c.z, c.x - CAM.x) + R.range(-0.7, 0.7); c.tx = c.x + Math.cos(a) * 700; c.tz = Math.min(150, c.z + Math.sin(a) * 300 - 80); c.th = R.range(230, 330); c.st = 'fly'; c.sT = 0; c.glideT = 0.8; c.gl = false; c.vh = 60; c.ta = null; }

/* ── 貓頭鷹：白天在左側橫枝打瞌睡，入夜飛到池塘上方的枝頭；俯視時偶爾從樹冠間滑翔而過 ── */
AI.owl = (c, dt) => {
  const g = c.g, night = Weather.env.moon > 0.5, home = (c.alt = night !== c.dark ? !night : c.alt) ? [World.mainLimbs[1], 0.42] : [World.mainLimbs[0], 0.58]; c.dark = night; if (night && c.st === 'perch' && (c.roam = (c.roam ?? R.range(15, 35)) - dt) <= 0) { c.roam = R.range(22, 55); c.alt = !c.alt; } // 夜裡會在兩根大樹枝之間巡飛
  c.hid = false; if (!c.pc) { c.pc = home; c.set('perch', 5); c.a = PI / 2; } c.over = null;
  if (c.st === 'fly') { const [tx, th, tz] = limbPoint(c.pc[0], c.pc[1]), d0 = Math.hypot(tx - c.x, th - c.h, tz - c.z), sweep = sstep(60, 200, d0) * 46; c.fast = true; c.fix.fly = 1; const d = fly(c, dt, tx, th - sweep * 0.8, tz + sweep, clamp(d0 * 1.8, 30, 84), 2.6, d0 > 60 ? 8 : 0); c.ph = mod(c.ph + dt * (d0 < 40 ? 4.6 : 3), 1); g.glide = d0 > 70 && Math.sin(c.t * 1.7) > 0 ? 1 : 0; c.band = null; c.depth = 0; if (d0 < 24) { c.band = c.pc[0].p.b; c.depth = c.pc[0].p.d + 0.12; c.over = c.pc[0].p; } if (d < 4 || d0 < 5) { c.fix.fly = 0; c.fix.bank = 0; c.fast = false; c.vx = c.vh = c.vz = 0; c.pc[0].p.om += 17; c.ta = PI / 2 + R.range(-0.3, 0.3); c.set('perch', 9); dropLeaf(c.x, c.h - 8, c.z + 3, 1); } return; }
  [c.x, c.h, c.z] = limbPoint(c.pc[0], c.pc[1]); c.v = 0; c.band = c.pc[0].p.b; c.depth = Math.min(0.97, c.pc[0].p.d + 0.12); c.over = c.pc[0].p; if (c.ta !== null && Math.abs(steer(c, c.ta, 4, dt)) < 0.05) c.ta = null;
  if (c.pc[0] !== home[0] && c.done) { c.pc = home; c.ta = null; c.set('fly'); c.vh = 20; snd('flap', c, 0.25); return; }
  const th = threat(c, 60); c.sleep = !night && c.fear < 0.2; if (th) { c.fear = 1; g.yaw = clamp((c.x - th.x) / 40, -1, 1) * 1.6; c.blinkT = 1; }
  if (night) { const w = Mouse.on && Mouse.idle < 9 ? clamp((c.sx - Mouse.sx) / 80, -1, 1) : null; c.lookT -= dt; if (c.lookT < 0) { c.lookT = R.range(1.2, 4); c.look = R.pick([-1, -0.6, 0, 0, 0.6, 1]); } g.yaw = (w ?? c.look) * 1.5; c.songT -= dt; if (c.songT < 0) { c.songT = R.range(9, 20); c.hoot = 2.2; snd('owl', c); } if (c.hoot > 0) { c.hoot -= dt; g.bobY = Math.max(0, Math.sin(c.hoot * 5.5)) * 1.3; } } else if (!c.sleep) g.yaw = g.yaw ?? 0;
};

/* ── 鴨子一家：母鴨帶隊，小鴨排成一列跟在後面，在整片池面上游 ── */
const inPond = (e = 0.24) => { for (let i = 0; i < 40; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.95, x = Pond.cx + Math.cos(a) * r * Pond.rx, z = Pond.cz + Math.sin(a) * r * Pond.rz; if (Pond.e(x, z) > e) return [x, z]; } return [Pond.cx, Pond.cz]; };
AI.duck = (c, dt) => {
  const g = c.g, ice = Weather.acc.ice, lead = Zoo.hen, kid = c.fix.kind === 'duckling', C = Math.cos(c.a), S = Math.sin(c.a); c.hid = false; c.land = 'pond'; const v0 = kid ? 17 : 13;
  // 結冰就爬上冰面走，融化時噗通掉回水裡
  if (ice > 0.55 && c.fix.swim) { c.fix.swim = 0; c.vh = 46; splash(c.x, c.z, 3, 0.8, undefined, Pond.H); } else if (ice < 0.45 && !c.fix.swim) { c.fix.swim = 1; Pond.drop(c.x, c.z, 1.4, 4); splash(c.x, c.z, 6, 1, undefined, Pond.H); snd('splash', c, 0.5); }
  if (c.vh || c.jy > 0) { c.jy = (c.jy || 0) + c.vh * dt; c.vh -= 170 * dt; if (c.jy <= 0) { c.jy = 0; c.vh = 0; } }
  const th = threat(c, 62) || (c.fear > 1 ? { x: c.fx ?? c.x - C * 30, z: c.fz ?? c.z - S * 30 } : null); if (th && c.rushT <= 0) { c.rushT = 1.8; c.sleep = false; c.fix.dab = 0; const a = Math.atan2(c.z - th.z, c.x - th.x); let k = 90; while (k > 10 && Pond.e(c.x + Math.cos(a) * k, c.z + Math.sin(a) * k) < 0.2) k -= 10; if (k > 20) { c.tx = c.x + Math.cos(a) * k; c.tz = c.z + Math.sin(a) * k; } else [c.tx, c.tz] = inPond(0.3); c.set('swim', 3); snd(kid ? 'peep' : 'quack', c, 1); if (!kid && R() < 0.5) c.flapT = 1; }
  c.rushT -= dt; if (c.flapT > 0) { c.flapT -= dt; g.flap = 1; c.po.flap = Math.max(c.po.flap || 0, 0.5); if (R() < dt * 20 && c.fix.swim) { splash(c.x + R.range(-8, 8), c.z + R.range(-8, 8), 1, 0.7, undefined, Pond.H); Pond.drop(c.x, c.z, 0.35, 3); } } c.fast = c.flapT > 0;
  let v = c.rushT > 0 ? 52 : v0, goal = false; const f = Zoo.food.find((q) => q.wet && (!q.by || q.by === c) && gap2(q, c) < 150);
  if (f && c.st !== 'dab' && !c.sleep) { f.by = c; const d = gap2(f, c) || 1; c.tx = f.x - (f.x - c.x) / d * 7 * c.size; c.tz = f.z - (f.z - c.z) / d * 7 * c.size; v = Math.max(v, 30); if (d < 11 * c.size + 3) { g.graze = 1; c.ta = Math.atan2(f.z - c.z, f.x - c.x); if ((c.eatT = (c.eatT || 0) + dt) > 0.4) { c.eatT = 0; Zoo.food.splice(Zoo.food.indexOf(f), 1); Pond.drop(f.x, f.z, 0.7, 2); snd('munch', c); } } c.st = 'swim'; goal = true; }
  else if (kid && c.st !== 'dab') { const p = c.pred, gap = p === lead ? 17 : 11; c.tx = p.x - Math.cos(p.a) * gap; c.tz = p.z - Math.sin(p.a) * gap + n1(c.t * 0.4, c.i) * 1.6; if (Math.hypot(c.tx - c.x, c.tz - c.z) > 26) v = 30; c.st = 'swim'; if (R() < dt * 0.12 && c.seen()) snd('peep', c, 0.6); c.sleep = lead.sleep; }
  let want = 0; if (c.st === 'swim') { const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz); if (d > (kid ? 3 : 5)) { const da = steer(c, Math.atan2(dz, dx), c.rushT > 0 ? 5 : kid ? 3.4 : 1.7, dt); want = v * clamp(d / 16, 0.15, 1) * clamp(1.25 - Math.abs(da) / 1.3, 0.12, 1); } else if (!kid && !goal) c.set('rest', R.range(2, 7)); }
  if (!want) { if (c.ta !== null) { if (Math.abs(steer(c, c.ta, 2, dt)) < 0.05) c.ta = null; } else c.om = approach(c.om, 0, 6, dt); }
  c.v = approach(c.v, want, want ? 2.4 : 1.4, dt);
  if (c.st === 'dab') { c.fix.dab = 1; if (R() < dt * 9) Pond.drop(c.x + R.range(-4, 4), c.z + R.range(-4, 4), 0.4, 2); if (c.done) { c.fix.dab = 0; c.set(kid ? 'swim' : 'rest', 2); Pond.drop(c.x, c.z, 0.9, 3); splash(c.x, c.z, 3, 0.7, undefined, Pond.H); } } else if (c.st === 'rest') { gaze(c, dt); if (c.sleep) { g.sleep = 1; if (!Eco.night) c.sleep = false; } }
  if (kid && c.sleep && c.v < 4) g.sleep = 1; if (c.quackT > 0) { c.quackT -= dt; g.quack = Math.sin(c.quackT * 24) > 0 ? 1 : 0; }
  // 邊界：碰到岸就往池心推；水面上會被風輕輕吹走
  const w = Wind.local(c.x, c.z) * (c.fix.swim ? 1 : 0); c.x += (Math.cos(c.a) * c.v + w * 2.4) * dt; c.z += Math.sin(c.a) * c.v * dt; const e = Pond.e(c.x, c.z); if (e < 0.13) { const [ox, oz] = Pond.out(c.x, c.z), k = (0.13 - e) * 60 * dt * 4; c.x -= ox * k; c.z -= oz * k; }
  for (const o of Zoo.ducks) if (o !== c) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || 1, r = 11 * (c.size + o.size) * 0.5; if (d < r) { c.x += dx / d * (r - d) * 3 * dt; c.z += dz / d * (r - d) * 3 * dt; } }
  const sp = c.v, p0 = c.ph; g.mv = clamp(sp / 8); c.ph = mod(c.ph + sp * dt / (c.fix.swim ? 14 : 7 * c.size), 1); c.fix.tilt = 0;
  if (c.fix.swim) { if (sp > 3 && (c.wake = (c.wake || 0) + dt * sp) > 5) { c.wake = 0; Pond.drop(c.x - Math.cos(c.a) * 5 * c.size, c.z - Math.sin(c.a) * 5 * c.size, 0.16 + sp * 0.007, kid ? 1.6 : 2.4); } c.h = Pond.H + (c.jy || 0) + Pond.h(c.x, c.z) * 1.6; }
  else { c.h = Pond.H + (c.jy || 0); if (Math.floor(p0 * 2) !== Math.floor(c.ph * 2) && sp > 3) snd('step', c, 'tiny'); if (sp > 4 && R() < dt * 0.25) c.slip = 0.9; if (c.slip > 0) { c.slip -= dt; c.fix.tilt = Math.sin(c.slip * 9) * 0.5; } }
  if (kid) return; c.songT -= dt; if (c.songT < 0) { c.songT = R.range(9, 26); if (!c.sleep && c.seen()) { c.quackT = 0.7; snd('quack', c, 0.6, c.fix.kind === 'drake'); } }
  if (c.done && c.st !== 'swim') { const o = pickW({ swim: 4, dab: c.fix.swim ? 1.6 : 0, flap: 0.6, rest: 1.4, sleep: Eco.night ? 6 : 0 });
    if (o === 'swim') { [c.tx, c.tz] = inPond(); c.set('swim', 20); } else if (o === 'dab') { c.set('dab', R.range(1.6, 3.2)); splash(c.x, c.z, 4, 0.7, undefined, Pond.H); snd('drip', c.x, c.z); if (R() < 0.4) for (const k of Zoo.ducks) if (k.fix.kind === 'duckling' && R() < 0.6) k.set('dab', R.range(1, 2)); } else if (o === 'flap') { c.flapT = 1.1; snd('flap', c, 0.8); c.set('rest', 2.4); } else { c.sleep = o === 'sleep'; c.set('rest', c.sleep ? R.range(14, 30) : R.range(2, 5)); } }
};

/* ── 青蛙：荷葉與岸邊之間跳來跳去 ── */
AI.frog = (c, dt) => {
  const g = c.g; if (c.hid) { if (c.want && (c.gone -= dt) < 0) { const s = frogSpot(c); if (s) { c.pc = s; [c.x, c.h, c.z] = s.at(); c.hid = false; c.a = R() * TAU; settle(c); c.set('sit', 3); Pond.drop(c.x, c.z, 0.9, 3); splash(c.x, c.z, 3, 0.6, undefined, Pond.H); } else c.gone = 3; } return; }
  c.fast = false; const th = threat(c, 40); c.v = 0;
  if (c.st === 'jump') {
    const u = clamp(c.sT / c.dur); c.fast = true; const [tx, ty, tz] = c.pc ? c.pc.at() : [c.tx, Pond.H, c.tz]; c.x = lerp(c.x0, tx, u); c.z = lerp(c.z0, tz, u); c.h = lerp(c.h0, ty, u) + 4 * u * (1 - u) * c.jh; c.fix.jump = u < 0.92 ? Math.max(0.41, 1 - u * 1.2) : 0; c.depth = 0; c.band = null;
    if (u >= 1) { c.fix.jump = 0; c.fast = false; if (!c.pc) { c.hid = true; c.gone = R.range(3, 9); Pond.drop(c.x, c.z, 2, 5); splash(c.x, c.z, 9, 1.05, undefined, Pond.H); ring(c.x, c.z, 9, 0.6, 0.5, Pond.H); snd('splash', c, 0.5); } else { if (c.pc.lily) { Pond.drop(c.x, c.z, 1.1, 5); c.pc.lily.vx += Math.cos(c.a) * 5; c.pc.lily.vz += Math.sin(c.a) * 5; } c.set('sit', R.range(4, 12)); } } return;
  }
  [c.x, c.h, c.z] = c.pc.at(); if (c.pc.lily) { c.band = c.pc.lily.b; c.depth = Math.min(0.97, c.pc.lily.d + 0.02); } else { c.band = null; c.depth = 0; } gaze(c, dt); if (c.ta !== null) { if (Math.abs(steer(c, c.ta, 2.4, dt)) < 0.06) c.ta = null; } else { c.om = 0; if (R() < dt * 0.12) c.ta = c.a + R.range(-0.9, 0.9); }
  c.songT -= dt; if (c.songT < 0) { c.songT = R.range(2.2, 7) / Math.max(0.2, Weather.env.aFrog); if (Weather.env.aFrog > 0.1) c.cr = snd('frog', c, c.i) || 0.9; } if (c.cr > 0) { c.cr -= dt; g.croak = 0.6 + 0.4 * Math.sin(c.cr * 34); if (c.pc.lily && R() < dt * 10) Pond.drop(c.x, c.z, 0.16, 5); }
  if (th || c.fear > 0.8 || !c.want) { frogJump(c, null); return; } if (c.done) frogJump(c, R() < 0.24 ? null : frogSpot(c, 120));
};
function frogJump(q, s) {
  let t = s ? s.at() : null; if (!t) { for (let i = 0; i < 12 && !t; i++) { const a = q.a + R.range(-1.6, 1.6) + (i > 6 ? R.range(-1.5, 1.5) : 0), d = R.range(16, 34), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (Pond.e(x, z) > 0.12) t = [x, Pond.H, z]; } if (!t) { const [x, z] = inPond(0.3); t = [lerp(q.x, x, 0.4), Pond.H, lerp(q.z, z, 0.4)]; } }
  if (q.pc && q.pc.lily) { Pond.drop(q.x, q.z, 1, 5); const d = Math.hypot(t[0] - q.x, t[2] - q.z) || 1; q.pc.lily.vx -= (t[0] - q.x) / d * 6; q.pc.lily.vz -= (t[2] - q.z) / d * 6; }
  q.fear = 0; q.x0 = q.x; q.z0 = q.z; q.h0 = q.h; q.tx = t[0]; q.tz = t[2]; q.pc = s; q.ta = null; q.a = Math.atan2(t[2] - q.z, t[0] - q.x); const d = Math.hypot(t[0] - q.x, t[2] - q.z); q.jh = 9 + d * 0.16; q.set('jump', 0.34 + d * 0.0042); snd('hop', q);
}
function frogSpot(c, r = 999) { const used = Zoo.frogs.filter((q) => q !== c && !q.hid && q.pc).map((q) => q.pc.lily || q.pc.k), S = []; for (const p of World.lilies) if (!used.includes(p) && gap2(p, c) < r) S.push({ lily: p, at: () => [p.x + 0.5, Pond.H + 0.6 + p.dy * 0.4, p.z + 0.5] }); for (let k = 0; k < 6; k++) { const a = R() * TAU, [x, z] = Pond.shore(a, 5); if (Math.hypot(x - c.x, z - c.z) < r && Nav.ok(...Pond.shore(a, 18)) && !offView(x, z, -8)) S.push({ k: k + a, at: () => [x, 0, z] }); } return S.length ? R.pick(S) : null; }

/* ── 錦鯉、蝴蝶、蜻蜓、蝙蝠、雁群 ── */
const Koi = { fish: [], jumper: null, jt: R.range(14, 30) };
const Bugs = { b: [], d: [], bats: [], flock: null, flockT: 6, geese: [], ref: {} };
const flier = (r, up, dn, s) => { const c = PUP.body(r, up, dn, s); c.pT = R() * 0.04; return c; };
function buildZoo() {
  PUP.init(); Nav.init(); buildPerches(); const [px, pz] = [Pond.cx, Pond.cz];
  Zoo.doe = new Critter('deer', { roll: 0.35, shadow: 15, rad: 15 }); Zoo.fawn = new Critter('deer', { size: 0.62, fawn: true, roll: 0.35, fix: { fawn: 1 }, shadow: 15, rad: 9, gone: 0.5 });
  Zoo.stag = new Critter('stag', { draw: 'deer', fix: { antler: 1 }, shadow: 15, rad: 16, zmin: -560, zmax: -290 }); Zoo.fox = new Critter('fox', { size: 0.92, shadow: 12, rad: 11, zmax: 180, gone: R.range(6, 20) });
  for (const [mat, size] of [[M.rabbit, 1], [M.cream, 0.94], [M.rabbitGrey, 1.02], [M.rabbit, 1], [M.rabbit, 0.66]]) new Critter('rabbit', { size, fix: { mat }, shadow: 7, rad: 7, zmax: 192 });
  new Critter('squirrel', { shadow: 6, size: 1.05, rad: 6, zmax: 185, mode: 'ground' }); new Critter('squirrel', { shadow: 6, rad: 6, zmax: 185, mode: 'ground', gone: 14 }); new Critter('hedgehog', { shadow: 7, rad: 6, zmax: 190 }); new Critter('hedgehog', { shadow: 7, rad: 6, zmax: 190, size: 0.96, gone: 9 });
  Zoo.ducks = []; const swim = Weather.acc.ice > 0.55 ? 0 : 1, D = (kind, x, z, size, o = {}) => { const c = new Critter('duck', { x, z, h: Pond.H, tx: x, tz: z, size, fix: { kind, swim, dab: 0 }, shadow: 0, rad: 6, land: 'pond', rushT: 0, songT: R.range(4, 16), st: 'rest', dur: 2, a: 0, hid: false, ...o }); Zoo.ducks.push(c); return c; };
  Zoo.hen = D('hen', px - 6, pz + 14, 0.92); let pr = Zoo.hen; for (let i = 0; i < 4; i++) pr = D('duckling', px - 24 - i * 11, pz + 14, R.range(0.54, 0.62), { pred: pr, i, st: 'swim' }); D('drake', px + 46, pz - 12, 0.96);
  Zoo.frogs = [0, 1, 2].map((i) => new Critter('frog', { size: [1, 0.86, 1.06][i], i, shadow: 3.4, rad: 4, land: false, songT: R.range(1, 5), gone: R.range(0, 5) }));
  ['robin', 'tit', 'blue', 'sparrow', 'red', 'finch', 'sparrow'].forEach((kind, i) => new Critter('bird', { fix: { kind }, songT: R.range(1, 9), glideT: 0, hopT: 0.5, shadow: 4, rad: 4, land: false, gone: i * 0.7, size: R.range(0.92, 1.02) }));
  Zoo.owl = new Critter('owl', { songT: 4, shadow: 0, hoot: 0, land: false, a: PI / 2 });
  for (let i = 0; i < 6; i++) { const [x, z] = inPond(0.35), cell = flier(12, 12, 13, 1.1); Koi.fish.push({ x, z, a: R() * TAU, sp: 8, ph: R() * 9, sz: R.range(0.78, 1.08), col: [M.leafOrange, M.yellow, M.white, M.red, M.leafOrange, M.white][i], id: [2, 1, 1, 4, 5, 1][i], t: R() * 9, away: 0, cell }); }
  Koi.jumper = new Critter('koi', { shadow: 0, land: false, fix: { col: M.leafOrange, id: 3 } });
  for (let i = 0; i < 3; i++) Bugs.d.push({ x: px + R.range(-80, 80), h: 26, z: pz, vx: 0, vh: 0, vz: 0, tx: 0, th: 0, tz: 0, a: 0, t: 0, col: i % 2 ? M.red : M.blue, i, on: false, wait: R.range(0, 6), cell: flier(9, 7, 6, 1.5) });
  for (let i = 0; i < 9; i++) Bugs.geese.push({ cell: flier(20, 24, 16, 1.7) });
  PUP.y += PUP.rowH + 1; PUP.x = 0; PUP.rowH = 0;
  // 蝴蝶：展開、半開、合起
  const bf = (a, b) => { const k = { o: [b, 0.9], O: [a, 1], w: [a, 1.15], b: [M.dark, 0.8] }; return [PUP.still(['oo...oo', 'oOw.wOo', '.oObOo.', '.oObOo.', '..o.o..'], k, 3, 3), PUP.still(['.o...o.', '.oO.Oo.', '..ObO..', '..obo..', '...b...'], k, 3, 3), PUP.still(['..oo...', '.oOw...', '.oOO...', '..obb..'], k, 3, 3), PUP.still(['.......', '..ObO..', '.oObOo.', '.oO.Oo.', '.o...o.'], k, 3, 2)]; };
  Bugs.ref.bf = [bf(M.white, M.white), bf(M.yellow, M.leafOrange), bf(M.blue, M.dark), bf(M.leafOrange, M.dark), bf(M.violet, M.violet), bf(M.pink, M.red)];
  const d = { d: [M.dark, 0.7] }; Bugs.ref.bat = [PUP.still(['d.......d', 'dd.....dd', '.ddd.ddd.', '...ddd...', '....d....'], d, 4, 3), PUP.still(['ddd.d.ddd', '.ddddddd.', '....d....'], d, 4, 1), PUP.still(['...d.d...', '..ddddd..', '.dd.d.dd.', 'dd.....dd'], d, 4, 1)];
  Bugs.ref.far = [PUP.still(['d...d', '.d.d.', '..d..'], d, 2, 2), PUP.still(['dd.dd', '..d..'], d, 2, 1), PUP.still(['..d..', '.d.d.', 'd...d'], d, 2, 0)];
  const fr = { r: [M.red, 1], R: [M.red, 1.2], n: [M.chestnut, 1], N: [M.chestnut, 1.2], c: [M.bark, 0.8], s: [M.yellow, 1] }; Bugs.ref.food = { berry: PUP.still(['Rr', 'rr'], fr, 1, 2), nut: PUP.still(['cc', 'Nn', 'nn'], fr, 1, 3), seed: PUP.still(['s'], fr, 0, 1), crumb: PUP.still(['Ns'], fr, 1, 1) };
  for (let i = 0; i < 9; i++) Bugs.b.push({ x: 0, h: 40, z: 40, vx: 0, vh: 0, vz: 0, st: 0, k: i % 6, ph: R() * 9, t: 0, i, on: false, tgt: null, wait: R.range(0, 8) });
  for (let i = 0; i < 4; i++) Bugs.bats.push({ x: 0, h: 160, z: -160, vx: 0, vh: 0, vz: 0, ph: R(), i, on: false, wait: R.range(0, 9) });
  Weather.listeners.push(() => { for (const c of Zoo.list) { c.roll = c.kind === 'deer' ? 0.35 : R(); c.mood = R.range(0.5, 7); } });
  for (const c of Zoo.list) c.want = habit(c.kind) > c.roll; Zoo.ready = true;
}
AI.koi = (c, dt) => { // 偶爾有一條躍出水面
  if (c.hid) { Koi.jt -= dt * (Weather.key === 'rainbow' || Weather.key === 'sunset' ? 2 : 1); if (Koi.jt < 0) { Koi.jt = R.range(18, 45); const f = R.pick(Koi.fish), C = Math.cos(f.a), S = Math.sin(f.a); if (Weather.acc.ice > 0.2 || offView(f.x, f.z, -10) || Pond.e(f.x, f.z) < 0.25) return; let a = f.a; for (let i = 0; i < 8 && Pond.e(f.x + Math.cos(a) * 32, f.z + Math.sin(a) * 32) < 0.15; i++) a += 0.8; c.x = f.x; c.z = f.z; c.a = a; c.hid = false; c.fix.col = f.col; c.fix.id = f.id; c.size = f.sz; f.away = 1.3; f.x += Math.cos(a) * 30; f.z += Math.sin(a) * 30; f.a = a; c.set('jump', 0.86); splash(c.x, c.z, 8, 1, undefined, Pond.H); Pond.drop(c.x, c.z, 1.6, 4); snd('splash', c, 0.35); } return; }
  const u = clamp(c.sT / c.dur); c.fast = true; c.x += Math.cos(c.a) * 34 * dt; c.z += Math.sin(c.a) * 34 * dt; c.h = Pond.H + 4 * u * (1 - u) * 26; c.fix.rot = lerp(1.15, -1.25, u); if (R() < dt * 26) bit(c.x, c.h, c.z, R.range(-8, 8), 0, R.range(-8, 8), { life: 0.5, g: 260, c: Px.wcol, a: 0.85 }); if (u >= 1) { c.hid = true; splash(c.x, c.z, 14, 1.25, undefined, Pond.H); Pond.drop(c.x, c.z, 2.4, 6); ring(c.x, c.z, 12, 0.7, 0.55, Pond.H); snd('splash', c, 0.8); }
};
function updateKoi(dt) {
  const ice = Weather.acc.ice, food = Zoo.food.filter((f) => f.wet); let mx = null; if (Mouse.on && Mouse.idle > 0.4 && Mouse.idle < 12) { const p = groundAt(Mouse.sx, Mouse.sy, Pond.H); if (p && Pond.e(p[0], p[1]) > 0.1) mx = p; }
  for (const f of Koi.fish) {
    f.t += dt; f.away = Math.max(0, f.away - dt); let ta = f.a + n1(f.t * 0.35 + f.ph, 3) * 1.6 * dt, sp = lerp(9, 3, ice) + n1(f.t * 0.2 + f.ph, 5) * 4; const goal = food.length ? food.reduce((a, b) => (gap2(b, f) < gap2(a, f) ? b : a)) : null, seek = (x, z, s, k = 3.4) => { const d = Math.hypot(x - f.x, z - f.z), da = angd(Math.atan2(z - f.z, x - f.x), f.a); ta = f.a + clamp(da, -1, 1) * k * dt; sp = Math.min(s, 6 + d * 0.8) * clamp(1.3 - Math.abs(da) * 0.4, 0.4, 1); return d; };
    if (goal) { if (seek(goal.x, goal.z, 40) < 7) { const i = Zoo.food.indexOf(goal); if (i >= 0) { Zoo.food.splice(i, 1); food.splice(food.indexOf(goal), 1); } Pond.drop(f.x, f.z, 1.1, 3); splash(f.x, f.z, 3, 0.6, undefined, Pond.H); snd('lap', f); } } else if (mx) seek(mx[0] + Math.cos(f.ph * 3 + f.t * 0.5) * 20, mx[1] + Math.sin(f.ph * 3 + f.t * 0.5) * 16, 24);
    if (Pond.e(f.x + Math.cos(f.a) * 18, f.z + Math.sin(f.a) * 18) < 0.16) { const da = angd(Math.atan2(Pond.cz - f.z, Pond.cx - f.x), f.a); ta = f.a + clamp(da, -1, 1) * 4 * dt; } if (f.fear > 0) { f.fear -= dt; sp = 60; }
    for (const o of Koi.fish) if (o !== f) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < 13) { f.x += dx / d * (13 - d) * dt; f.z += dz / d * (13 - d) * dt; } }
    f.a = ta; f.sp = approach(f.sp, sp, 2, dt); f.x += Math.cos(f.a) * f.sp * dt; f.z += Math.sin(f.a) * f.sp * dt; const e = Pond.e(f.x, f.z); if (e < 0.1) { const [ox, oz] = Pond.out(f.x, f.z); f.x -= ox * (0.1 - e) * 60 * dt; f.z -= oz * (0.1 - e) * 60 * dt; } if (R() < dt * 0.09 * (1 - ice)) Pond.drop(f.x, f.z, 0.5, 2.4);
    proj(f.x, Pond.H - 3, f.z); f.p = PR.p; if ((f.cell.pT -= dt) <= 0 && PR.p > 0) { f.cell.pT = 1 / 16; const P = f.cell.P; P.view(f.a); DRAW.koi(P, { sc: Math.min(1.1, f.sz * PR.p), t: f.t, wag: 5 + f.sp * 0.3, wa: 1.7, col: f.col, id: f.id }); }
  }
}

function updateBugs(dt) {
  const t = World.time, wB = habit('butterfly'), wD = habit('dragonfly'), wBat = habit('bat'), side = (z) => CAM.x + R.sign() * (VIEW.half + 12) * (1 - z * CAM.c / DIST), move = (b) => { b.x += b.vx * dt; b.h += b.vh * dt; b.z += b.vz * dt; };
  for (const b of Bugs.b) { // 蝴蝶：訪花、歇腳，游標停久了會來停在上面
    const want = b.i / 9 < wB && Eco.rain < 0.1; b.t += dt; if (!b.on) { if (want && (b.wait -= dt) < 0) { b.on = true; b.z = R.range(-60, 130); b.x = side(b.z); b.h = R.range(10, 60); b.st = 0; b.tgt = null; b.t = 0; } continue; } const w = Wind.local(b.x, b.z);
    let tgt = b.tgt; const guest = b.i === 0 && Mouse.on && Mouse.idle > 2.2 && Mouse.idle < 60 && !Mouse.down, near = () => airAt(Mouse.sx, Mouse.sy, 1.18); if (guest) tgt = { at: near, m: 1 }; else if (b.st === 1 && b.guest) { b.st = 0; b.tgt = null; b.guest = 0; b.t = 0; b.vh = 40; }
    if (!tgt || (b.st === 0 && b.t > 14 && !guest)) { b.t = 0; const F = World.flowers.filter((q) => q.H > 7 && q.sy > -900 && q.z > -190 && q.z < 190 && q.sx > 16 && q.sx < VIEW.W - 16); if (F.length && R() < 0.8) { const q = R.pick(F); tgt = b.tgt = { q, at: () => [q.x + q.th / q.p0, hOf(q.z, q.H - 1), q.z + 0.6] }; } else { const [x, z] = spot({ x: b.x, z: b.z, zmin: -160, zmax: 160 }, 0.44), h = R.range(8, 70); tgt = b.tgt = { at: () => [x, h, z], air: 1 }; } }
    const [tx, th, tz] = tgt.at();
    if (b.st === 1) { b.x = tx; b.h = th; b.z = tz; proj(b.x, b.h, b.z); const sc = Mouse.on && !b.guest && Mouse.speed > 420 && Mouse.idle < 0.2 && Math.hypot(Mouse.sx - PR.x, Mouse.sy - PR.y) < 34; if (sc || (tgt.q && (Math.abs(tgt.q.om) > 60 || tgt.q.sy < -900)) || Math.abs(w) > 0.85 || (b.t > b.rest && !b.guest) || !want) { b.st = 0; b.tgt = null; b.t = 0; b.vh = 34; b.vx = R.range(-20, 20); b.vz = R.range(-20, 20); } continue; }
    b.ph += dt * 13; const dx = tx - b.x, dh = th - b.h, dz = tz - b.z, d = Math.hypot(dx, dh, dz) || 1, sp = clamp(d * 1.6, 12, 34), j = clamp(d / 24); b.vx = approach(b.vx, dx / d * sp + n1(t * 1.6 + b.i * 9, 3) * 42 * j + w * 38, 4, dt); b.vh = approach(b.vh, dh / d * sp + n1(t * 1.9 + b.i * 7, 4) * 34 * j + 5, 4, dt); b.vz = approach(b.vz, dz / d * sp + n1(t * 1.4 + b.i * 5, 6) * 42 * j, 4, dt); move(b); b.h = Math.max(3, b.h + Math.sin(b.ph) * 13 * j * dt);
    if (!want) { b.vh += 60 * dt; if (b.h > 260 || offView(b.x, b.z, 20)) { b.on = false; b.wait = R.range(1, 9); } b.tgt = { at: () => [b.x + Math.sign(w || 1) * 90, 300, b.z], air: 1 }; } else if (d < 3.4) { if (tgt.air) b.tgt = null; else { b.st = 1; b.t = 0; b.guest = guest; b.rest = R.range(2.5, 8); if (tgt.q) tgt.q.om += 8; } } if (offView(b.x, b.z, 90)) { b.on = false; b.wait = R.range(0, 3); }
  }
  for (const q of Bugs.d) { // 蜻蜓：在池面上忽停忽衝，偶爾點水
    const want = q.i / 3 < wD && Eco.rain < 0.1; q.t -= dt; if (!q.on) { if (want && (q.wait -= dt) < 0) { q.on = true; q.z = R.range(-60, 60); q.x = side(q.z); q.h = R.range(20, 50); q.t = 0; } continue; }
    if (q.t < 0) { q.t = R.range(0.7, 2.6); [q.tx, q.tz] = inPond(0.02); if (!want) { q.tx = CAM.x + (Math.sign(q.x - CAM.x) || 1) * VIEW.W; q.tz = q.z; } q.th = R() < 0.3 ? 2 : R.range(6, 34); }
    q.vx = approach(q.vx, clamp((q.tx - q.x) * 5, -150, 150) + Wind.local(q.x, q.z) * 12, 6, dt); q.vh = approach(q.vh, clamp((q.th + Math.sin(t * 3 + q.i) * 1.5 - q.h) * 5, -90, 90), 6, dt); q.vz = approach(q.vz, clamp((q.tz - q.z) * 5, -150, 150), 6, dt); move(q); const v = Math.hypot(q.vx, q.vz); if (v > 14) q.a += clamp(angd(Math.atan2(q.vz, q.vx), q.a), -14 * dt, 14 * dt); if (v < 8 && q.h < 6 && R() < dt * 2.4) Pond.drop(q.x - Math.cos(q.a) * 6, q.z - Math.sin(q.a) * 6, 0.4, 1.6);
    if (!want && offView(q.x, q.z, 20)) { q.on = false; q.wait = R.range(1, 8); } proj(q.x, q.h, q.z); if (PR.p > 0 && (q.cell.pT -= dt) <= 0) { q.cell.pT = 1 / 30; q.cell.P.view(q.a); DRAW.dragonfly(q.cell.P, { sc: Math.min(1.5, PR.p), t, col: q.col }); }
  }
  for (const b of Bugs.bats) { // 蝙蝠：林間繞圈追蟲
    const want = b.i / 4 < wBat; if (!b.on) { if (want && (b.wait -= dt) < 0) { b.on = true; b.z = R.range(-300, -80); b.x = side(b.z); b.h = R.range(90, 170); } continue; } b.ph += dt * 9; const zc = lerp(-190, -20, CAM.top), cx = CAM.x + n1(t * 0.22 + b.i * 5, 2) * VIEW.W * 0.6, cz = zc + n1(t * 0.19 + b.i * 3, 7) * 150, ch = lerp(150, 95, CAM.top) + n1(t * 0.31 + b.i * 8, 3) * 55;
    b.vx = approach(b.vx, clamp((cx - b.x) * 1.3, -110, 110) + n1(t * 2 + b.i, 5) * 70, 3, dt); b.vz = approach(b.vz, clamp((cz - b.z) * 1.3, -110, 110) + n1(t * 1.8 + b.i, 8) * 70, 3, dt); b.vh = approach(b.vh, clamp((ch - b.h) * 1.6, -60, 60) + n1(t * 2.6 + b.i, 6) * 60 + (want ? 0 : 140), 3.5, dt); move(b); if (!want && b.h > 300) { b.on = false; b.wait = R.range(1, 8); }
  }
  updateGeese(dt);
}
/* 雁群：平視時在遠方天際列隊飛過；俯視時從鏡頭下方掠過，影子滑過林地 */
function updateGeese(dt) {
  const K = Bugs; if (!K.flock) {
    K.flockT -= dt; if (K.flockT > 0) return; K.flockT = R.range(26, 60); if (!['dawn', 'sunset', 'overcast', 'sunny', 'windy', 'rainbow', 'fog'].includes(Weather.key)) return; const d = R.sign(), low = CAM.e > 0.42, n = low ? R.int(5, 9) : R.int(7, 13);
    const V = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2); return { k, s, ox: -k * 9 + R.range(-1.5, 1.5), oy: s * k * 3.4 + k * 1.2 + R.range(-1, 1), ph: R() * 0.3 + k * 0.12 }; }); K.flock = low ? { low, a: (d > 0 ? 0 : PI) + R.range(-0.45, 0.45), x: 0, z: 0, h: 150, v: 74, t: 0, b: V } : { d, x: -d * (VIEW.W / 2 + 20), y: R.range(16, 62), v: R.range(11, 17), t: 0, b: V };
    if (low) { const F = K.flock; F.x = CAM.x - Math.cos(F.a) * 420; F.z = R.range(-90, -20) - Math.sin(F.a) * 420; snd('geese', { x: F.x, z: F.z }); } return;
  }
  const F = K.flock; F.t += dt; if (!F.low) { F.x += F.d * F.v * dt; F.y += Math.sin(F.t * 0.3) * 1.2 * dt; if (F.x * F.d > VIEW.W / 2 + 90) K.flock = null; return; }
  F.x += Math.cos(F.a) * F.v * dt; F.z += Math.sin(F.a) * F.v * dt; if (F.t > 13) { K.flock = null; return; } if (F.t > 2.2 && !F.hk) { F.hk = 1; snd('geese', { x: F.x, z: F.z }); }
  const C = Math.cos(F.a), S = Math.sin(F.a); F.b.forEach((b, i) => { const q = K.geese[i], f = -b.k * 25, l = b.s * b.k * 23 + Math.sin(F.t * 0.8 + b.ph * 9) * 2; q.x = F.x + C * f - S * l; q.z = F.z + S * f + C * l; q.h = F.h + Math.sin(F.t * 1.1 + b.ph * 7) * 3; proj(q.x, q.h, q.z); q.p = PR.p; q.on = PR.p > 0 && PR.p < 2.4 && PR.x > -50 && PR.x < VIEW.W + 50 && PR.y > -40 && PR.y < VIEW.H + 50; if (q.on && (q.cell.pT -= dt) <= 0) { q.cell.pT = 1 / 20; q.cell.P.view(F.a); DRAW.goose(q.cell.P, { sc: Math.min(1.7, PR.p), t: F.t, ph: mod(F.t * 1.9 + b.ph, 1), glide: Math.sin(F.t * 0.9 + b.k) > 0.75 ? 1 : 0 }); } });
}

/* ── 投餵：點一下地面撒莓果和堅果，點池塘撒飼料 ── */
function updateFood(dt) {
  for (let i = Zoo.food.length - 1; i >= 0; i--) {
    const f = Zoo.food[i]; f.t += dt; const pond = Pond.e(f.x, f.z) > 0.05, g0 = pond ? Pond.H : 0;
    if (!f.wet && (f.h > 0 || f.vh)) { f.vh -= 240 * dt; f.h += f.vh * dt; f.x += f.vx * dt; f.z += f.vz * dt; if (f.h <= g0) { f.h = 0; if (pond && Weather.acc.ice < 0.5) { f.wet = true; f.vh = 0; Pond.drop(f.x, f.z, 1.1, 2.2); splash(f.x, f.z, 2, 0.6, undefined, Pond.H); snd('drip', f.x, f.z); } else if (f.vh < -40) { f.vh *= -0.35; f.h = 0.01; f.vx *= 0.5; f.vz *= 0.5; snd('step', f, 'tiny', 0.6); } else f.vh = 0; } } else if (f.wet) f.x += Wind.local(f.x, f.z) * 3 * dt;
    if (f.t > 70) Zoo.food.splice(i, 1);
  }
}
Zoo.toss = (x, z, n = 5) => { const pond = Pond.e(x, z) > 0.05; for (let i = 0; i < n; i++) { if (Zoo.food.length > 26) Zoo.food.shift(); Zoo.food.push({ x: x + R.range(-4, 4), z: z + R.range(-4, 4), h: R.range(16, 26), vx: R.range(-24, 24), vz: R.range(-20, 20), vh: R.range(10, 50), k: pond ? 'crumb' : R.pick(['berry', 'berry', 'nut', 'seed', 'seed']), t: 0, wet: false, by: null }); } };
/* 回傳這次點擊碰到什麼，供介面顯示提示 */
Zoo.click = () => {
  const mx = Mouse.sx, my = Mouse.sy; let best = null, bd = 1e9; for (const c of Zoo.list) { if (c.hid || c.kind === 'koi' || c.p < 0.45) continue; const r = 9 + CELL[c.fix.antler ? 'stag' : c.kind][4] * c.size * c.p * 0.75, d = Math.hypot(mx - c.sx, my - c.sy); if (d < r && d < bd) { bd = d; best = c; } }
  if (best) { poke(best); return 'animal'; }
  // 樹冠：看得到的葉團被點到就搖一搖
  let hit = 0; for (const b of BANDS) { if (!b.vis || b.i < 3 || b.i > 10) continue; for (const p of b.plants) if (p.kind === 'cluster' && p.sy > -900 && p.sk < 2.4 && Math.abs(p.sx - mx) < p.ref.w * 0.42 * p.sk && Math.abs(p.sy - my) < p.ref.h * 0.55 * p.sk) { rustle(p, 0.9); hit++; if (hit < 4) for (let i = 0; i < 2; i++) dropLeaf(p.x + R.range(-0.4, 0.4) * p.W / p.p0, hOf(p.z, p.up - 6), p.z + 2, R.int(0, 3)); } }
  const G = groundAt(mx, my), far = !G || G[1] < -290 || G[2] < 0.3; if (hit && (far || hit > 1 || CAM.e > 0.3)) { const a = far ? airAt(mx, my, 0.85) : [G[0], 90, G[1]]; snd('rustle', { x: a[0], z: a[2] }, 1); for (const c of Zoo.list) if (c.kind === 'bird' && !c.hid && Math.hypot(c.sx - mx, c.sy - my) < 70) c.fear = 1.2; return 'tree'; }
  if (far) return 'sky'; const W = groundAt(mx, my, Pond.H), pond = Pond.e(W[0], W[1]) > 0.05, [x, z] = pond ? W : G; Zoo.toss(x, z); return pond ? 'pond' : 'food';
};
function poke(c) {
  c.sleep = false; c.earV += 14; c.tailV += 14; const from = { x: c.x + (Mouse.sx - c.sx) / c.p + 0.5, z: c.z + (Mouse.sy - c.sy) / (c.p * Math.max(0.35, CAM.s)) + 4 }; if (c.kind === 'hedgehog') c.fear = 1; else if (c.kind === 'duck') { c.quackT = 0.7; c.flapT = 1; snd(c.fix.kind === 'duckling' ? 'peep' : 'quack', c, 1, c.fix.kind === 'drake'); } else if (c.kind === 'frog' || c.kind === 'bird') c.fear = 1; else if (c.kind === 'owl') { c.fear = 2; c.songT = 0.3; } else if (c.kind === 'rabbit') bolt(c, from);
  else if (c.kind === 'deer') { c.fear += 0.8; c.path = null; c.set('alert', 2); c.ta = Math.atan2(from.z - c.z, from.x - c.x); snd('snort', c); } else if (c.kind === 'fox') { c.path = null; c.h = 0; c.fix.pitch = 0; c.fast = false; c.set('sit', 4); c.ta = Math.atan2(from.z - c.z, from.x - c.x); snd('yip', c); } else if (c.kind === 'squirrel') { c.fear = 0; c.tailV += 20; snd('chatter', c); }
}

/* 雷聲、突來的巨響 */
window.scareAll = (pw = 1) => { for (const c of Zoo.list) { if (c.hid || !c.seen(20)) continue; const from = { x: c.x - Math.cos(c.a) * 30, z: c.z - Math.sin(c.a) * 30 }; if (c.kind === 'rabbit') bolt(c, from); else if (c.kind === 'deer') { c.fear += pw * 0.7; if (c.st !== 'flee') { c.path = null; c.set('alert', 2); } } else if (c.kind === 'duck') { c.fear = 1.3 * pw; c.fx = from.x; c.fz = from.z; } else c.fear = Math.max(c.fear, pw * 1.1); } };

function updateAnimals(dt) {
  const T = ENVS[Weather.key], E = Weather.env; Eco.night = T.moon > 0.5; Eco.rain = E.rain; Eco.storm = T.storm > 0.5; Eco.cold = T.cover > 0.5 || Weather.acc.cover > 0.4; Eco.wind = Math.abs(Wind.now); if (!Zoo.ready || !Zoo.on) return;
  Zoo.rider = Zoo.list.some((c) => c.kind === 'bird' && c.pc && c.pc.c); for (const c of Zoo.list) c.tick(dt); updateKoi(dt); updateBugs(dt); updateFood(dt);
}

/* ───────── 繪製掛鉤 ───────── */
function uploadPuppets() { if (Zoo.ready) PUP.upload(); }
const HOT = []; // 停在貼近鏡頭的樹枝上：跟著那層樹冠一起畫
/* 決定每隻動物這一幀屬於哪個深度帶 */
function posePuppets() { HOT.length = 0; if (!Zoo.ready || !Zoo.on) return; for (const c of Zoo.list) { if (c.hid) { c.bd = null; continue; } c.bd = c.band || bandOf(c.pz); if (c.over && CAM.e > 0.12) { homo(c.over, c.over.dx, c.over.up); if (HM.p > c.bd.p * 1.3) { HOT.push(c); c.bd = null; } } } }
function pushCritter(I, c, b, z, al = 1) {
  proj(c.px, c.h, c.pz); const p = PR.p; if (p <= 0 || PR.x < -60 * p || PR.x > VIEW.W + 60 * p || PR.y < -50 || PR.y > VIEW.H + 90 * p) return; const X = Math.floor(PR.x + b.fx + PAD + 0.5), Y = Math.floor(PR.y + b.fy + PAD + 0.5); proj(c.px, 0, c.pz);
  pushInst(I, X, Y, z, F_ANIM, c.cell.ref, 0, 0, 0, 0, c.kind === 'stag' ? 0.1 : 0.35, fogOf(p), X, (c.shadow ? Math.floor(PR.y + b.fy + PAD + 0.5) : Y) - 3 * (1 - CAM.top), mistOf(p), al);
}
function buildAnimals(b) {
  const I = GLX.inst; b.a0 = b.a1 = I.n; if (!Zoo.ready || !Zoo.on) return; const ref = Bugs.ref, t = World.time, N = F_NOSNOW | F_NODAP, at = (x, h, z) => { if (bandOf(z) !== b) return false; proj(x, h, z); return PR.p > 0 && PR.x > -20 && PR.x < VIEW.W + 20 && PR.y > -20 && PR.y < VIEW.H + 20; }, X = () => Math.floor(PR.x + b.fx + PAD + 0.5), Y = () => Math.floor(PR.y + b.fy + PAD + 0.5);
  for (const c of Zoo.list) if (c.bd === b) pushCritter(I, c, b, c.depth || depthOf(b, c.pz) + 0.002);
  for (const q of Bugs.b) if (q.on && at(q.x, q.h, q.z)) { const fr = q.st === 1 ? (Math.sin(t * 2.2 + q.i) > 0.35 ? 1 : CAM.e > 0.5 ? 0 : 2) : [0, 1, CAM.e > 0.5 ? 1 : 2, 3][Math.floor(q.ph) & 3]; pushInst(I, X(), Y(), Math.min(0.96, depthOf(b, q.z) + 0.012), N | (q.vx < 0 ? 1 : 0), ref.bf[q.k][fr], 0, 0, 0, 0, 1.6, fogOf(PR.p), 0, 0, 0, 1); }
  for (const q of Bugs.d) if (q.on && at(q.x, q.h, q.z)) pushInst(I, X(), Y(), Math.min(0.96, depthOf(b, q.z) + 0.01), N, q.cell.ref, 0, 0, 0, 0, 1.2, fogOf(PR.p), 0, 0, 0, 1);
  for (const q of Bugs.bats) if (q.on && at(q.x, q.h, q.z)) pushInst(I, X(), Y(), depthOf(b, q.z), N, ref.bat[[0, 1, 2, 1][Math.floor(q.ph) & 3]], 0, 0, 0, 0, 0, fogOf(PR.p), 0, 0, 0, 1);
  const F = Bugs.flock; if (F && !F.low && b.id === 'sky') for (const q of F.b) pushInst(I, Math.floor(F.x + F.d * q.ox) + VIEW.half + PAD, Math.floor(F.y + q.oy + Math.sin(F.t * 1.1 + q.ph * 9) * 1.2 + CAM.dy) + VIEW.yo + PAD, 0.93, N, ref.far[[0, 1, 2, 1][Math.floor((F.t * 2.6 + q.ph) * 4) & 3]], 0, 0, 0, 0, 0, 0, 0, 0, 0, 1);
  for (const f of Zoo.food) if (at(f.x, f.wet ? Pond.H + Pond.h(f.x, f.z) * 2 : f.h, f.z)) pushInst(I, X(), Y(), Math.min(0.96, depthOf(b, f.z) + 0.008), F_NOSNOW, ref.food[f.k], 0, 0, 0, 0, 0.8, fogOf(PR.p), X(), Y(), 0, clamp((70 - f.t) / 4));
  b.a1 = I.n;
}
/* 貼近鏡頭的一層：高枝上的鳥、從鏡頭下掠過的雁群 */
function buildOver(b) {
  const I = GLX.inst; b.a0 = b.a1 = I.n; if (!Zoo.ready || !Zoo.on) return; for (const c of HOT) { homo(c.over, c.over.dx, c.over.up); pushCritter(I, c, b, 0.98, clamp((2.9 - HM.p) / 0.8)); }
  const F = Bugs.flock; if (F && F.low) F.b.forEach((_, i) => { const q = Bugs.geese[i]; if (!q.on) return; proj(q.x, q.h, q.z); pushInst(I, Math.floor(PR.x + PAD + 0.5), Math.floor(PR.y + PAD + 0.5), 0.985, F_NOSNOW | F_NODAP, q.cell.ref, 0, 0, 0, 0, 0.6, 0, 0, 0, 0, 1); }); b.a1 = I.n;
}
/* 池中：游動的錦鯉、水鳥的倒影 */
function buildPondLife(b) {
  const I = GLX.inst; b.a0 = b.a1 = I.n; if (!Zoo.ready || !Zoo.on) return; const ice = Weather.acc.ice, put = (x, h, z, d, fl, ref, br, k) => { proj(x, h, z); if (PR.p > 0 && PR.x > -30 && PR.x < VIEW.W + 30) pushInst(I, Math.floor(PR.x + b.fx + PAD + 0.5), Math.floor(PR.y + b.fy + PAD + 0.5), d, fl, ref, 0, 0, 0, 0, br, 0, 0, 0, k, 1); }, dz = (z) => clamp(0.1 + 0.8 * (z + 100) / 200, 0.06, 0.94);
  if (ice < 0.8) for (const f of Koi.fish) if (f.away <= 0) put(f.x, Pond.H - 3, f.z, dz(f.z) * 0.5, F_KOI, f.cell.ref, 0, clamp(Pond.e(f.x, f.z) * 6) * (1 - ice));
  const k = 1 - 0.72 * CAM.top; if (ice < 0.6) for (const c of Zoo.ducks) if (c.fix.swim) put(c.px, Pond.H * 2 - c.h, c.pz, 0.5 + dz(c.pz) * 0.45, F_REFL, c.cell.ref, -0.8, clamp(Pond.e(c.x, c.z) * 1.2 + 0.2) * k); b.a1 = I.n;
}
/* 影子：陽光下投出動物的輪廓；腳下另有一塊柔和的接觸陰影 */
function animalShadows() {
  if (!Zoo.ready || !Zoo.on) return; const sun = Weather.env.shI > 0.03;
  for (const c of Zoo.list) { if (c.hid || c.p <= 0) continue; const perch = c.over || (c.kind === 'squirrel' && c.mode !== 'ground') || (c.pc && c.kind !== 'frog' && c.st !== 'fly'); if (sun && !perch && !(c.kind === 'duck' && c.fix.swim) && c.kind !== 'koi') pushShadow(c.px, c.pz, Math.max(0, c.h), 1024, c.cell.ref, 0, c.dsc / c.size);
    if (!c.shadow || perch) continue; const h = Math.max(0, c.h), k = 0.95 * clamp(1 - h / 60); if (k <= 0.02) continue; proj(c.px, 0, c.pz); if (PR.p > 0 && PR.x > -30 && PR.x < VIEW.W + 30 && PR.y > -10 && PR.y < VIEW.H + 14) pp(G_CONTACT, PR.x + PAD, PR.y + PAD + 1 - CAM.top, c.shadow * c.size * PR.p * (1 + h * 0.012), 5, CAM.sq, 0, 0, 0, 1, 0, k); }
  const F = Bugs.flock; if (sun && F && F.low) F.b.forEach((_, i) => { const q = Bugs.geese[i]; if (q.on) pushShadow(q.x, q.z, q.h, 1024, q.cell.ref, 0, Math.min(1.7, q.p)); });
  if (sun) for (const q of Bugs.d) if (q.on) pushShadow(q.x, q.z, q.h, 1024, q.cell.ref, 0, 1);
}
