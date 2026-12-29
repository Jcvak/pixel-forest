/* ───────── 狗狗的一天 ─────────
   ACT 裡每一段劇本是一個產生器：每一格往下走一步，yield 就是「等下一格」。
   d.g 是會慢慢變過去的姿勢（坐、趴、低頭…），d.fix 是立刻生效的姿勢（翻身、挖土、離地…） */
/* 維持一段時間；f(姿勢, 過了多久) */
function* hold(d, s, f) { for (let t = 0; t < s; t += d.dt) { if (f) f(d.g, t); yield; } }
/* 走到某個地方；v 是速度 */
function* to(d, x, z, v = 26, f) { if (!d.send(x, z)) return false; while (!d.walk(v)) { if (f) f(d.g); else if (v < 40) d.gaze(0.5); yield; } return Math.hypot(d.x - x, d.z - z) < 30; }
/* 叫幾聲 */
function* woof(d, n, k = 1, f) { for (let i = 0; i < n; i++) { d.bark(k); yield* hold(d, R.range(0.26, 0.46), f); } }
/* 坐、趴的共同姿勢：偶爾轉頭看看，天氣熱會吐舌頭 */
const hot = () => ['sunny', 'sunset'].includes(Weather.key);
const DOGVIEW = { sunset: 1, rainbow: 1, aurora: 1, meteor: 1, tears: 1, dawn: 0.5, night: 0.6 };

Doggy.prototype.choose = function () {
  const d = this, k = Weather.key, night = Eco.night, rain = Eco.rain > 0.2, snowy = Weather.acc.cover > 0.4, sand = d.x > 1420, wood = d.x < 1250, tired = 1 - d.en, C = (n, s) => ((d.cool[n] || 0) > 0 ? 0 : s); if (d.fresh) { const f = d.fresh; d.fresh = null; return f; }
  if (d.mode === 'swim') return d.last !== 'dip' && d.sT < 1 && R() < 0.5 || R() < 0.35 ? ['swim'] : ['ashore']; const roofed = d.roof();
  if ((Eco.storm || rain && d.joy < 0.72) && !roofed && C('shelter', 1)) { d.cool.shelter = Eco.storm ? 8 : 24; return ['shelter']; } if (Eco.storm && roofed) return ['shelter'];
  const w = { stroll: 2.6 + d.bore * 2, sniff: 1.8, idle: 0.8, sit: 1.1 + tired, lie: 0.8 + tired * 2, stretch: C('stretch', 0.4), scratch: C('scratch', 0.35), tilt: C('tilt', d.cursor() ? 1.6 : 0.3), beg: C('beg', 0.25 + (d.tum < 0.15 ? 0.6 : 0)), bark: C('bark', 0.5) };
  w.sleep = C('sleep', Math.max(0, tired - 0.45) * 7 + (night ? 1.1 : 0.12) + (k === 'fog' || k === 'overcast' ? 0.2 : 0)); w.zoom = C('zoom', d.en > 0.4 ? d.joy * 0.8 + (snowy ? 0.8 : 0) + d.bore * 0.8 : 0); w.roll = C('roll', rain ? 0 : 0.5 + (snowy ? 0.8 : 0) + (hot() ? 0.3 : 0)); w.dig = C('dig', 0.45 + (sand ? 0.7 : 0)); w.view = C('view', (DOGVIEW[k] || 0.05) * 1.7); w.howl = C('howl', k === 'aurora' ? 0.7 : night ? 0.45 : 0);
  if (snowy && !sand) { w.pounce = C('pounce', 1.6); w.flake = C('flake', Weather.env.snow > 0.2 ? 1.2 : 0); } if (wood) { w.drink = C('drink', offView(Pond.cx, Pond.cz, 120) ? 0 : 0.7); w.bug = C('bug', d.nearBug() ? 1.5 : 0); w.leaf = C('leaf', Eco.wind > 0.45 && Px.leaves.length ? 1.2 : 0); w.nose = C('nose', !Eco.night && !rain && Bugs.b.some((b) => b.on && !b.guest) ? 0.45 : 0); }
  w.dip = C('dip', d.en > 0.3 && !night && !Eco.cold && (sand || wood && Weather.acc.ice < 0.3 && !offView(Pond.cx, Pond.cz, 40)) ? (hot() || k === 'rainbow' ? 0.9 : 0.3) * (sand ? 1.4 : 0.8) : 0); if (sand) w.tide = C('tide', rain ? 0.3 : 1.3); const p = d.friend(); w.pal = p ? C('pal', 3.4 + d.bore * 3) : 0;
  if (rain) { w.sleep *= 0.4; w.view *= 0.3; w.sniff *= 0.6; } if (roofed) { w.sit += 1; w.lie += 1.5; if (rain) { w.stroll *= 0.3; w.zoom = 0; w.pal *= 0.2; } } w[d.last] = (w[d.last] || 0) * 0.15; w[d.st] = (w[d.st] || 0) * 0.15; const o = pickW(w);
  d.cool[o] = { zoom: 38, roll: 30, dig: 26, stretch: 45, scratch: 40, tilt: 12, beg: 50, bark: 18, view: 46, howl: 50, pounce: 14, flake: 24, drink: 60, bug: 22, leaf: 22, nose: 90, dip: 60, tide: 30, pal: 16, sleep: 70 }[o] || 0; return o === 'pal' ? ['pal', p] : [o];
};
/* 附近的蝴蝶 */
Doggy.prototype.nearBug = function () { let b = null, bd = 190; for (const q of Bugs.b) if (q.on && !q.guest && q.h < 80) { const d = Math.hypot(q.x - this.x, q.z - this.z); if (d < bd && !offView(q.x, q.z, -10)) { bd = d; b = q; } } return b; };

const ACT = {
  /* ── 平常的樣子 ── */
  *idle(d) { d.settle(); yield* hold(d, R.range(1.2, 3), () => d.gaze()); },
  *stroll(d) {
    const n = R.int(1, 2); for (let i = 0; i <= n; i++) { const p = d.spot({ near: 170 }); if (!p) return; const quick = R() < 0.25 + d.joy * 0.35, v = quick ? 58 : 25; d.note = quick ? DOG_ZH.trot : ''; if (d.held && R() < 0.5) { d.held.held = false; d.held = null; } yield* to(d, p[0], p[1], v, (g) => { d.gaze(0.5); if (!quick && Math.sin(d.t * 0.8) > 0.75) { g.graze = 1; g.look = Math.sin(d.t * 7) * 0.5; } d.wagT = quick ? 0.75 : 0.5; }); yield* hold(d, R.range(0.5, 1.6), () => d.gaze()); }
  },
  /* 鼻子貼地，曲曲折折地追氣味；有時候聞到東西就開始挖，有時候打噴嚏 */
  *sniff(d) {
    const s = R.range(3, 6.5), b = R() * 9; for (let t = 0; t < s; t += d.dt) { d.g.graze = 1; d.g.look = Math.sin(d.t * 7) * 0.5; const C = Math.cos(d.a), S = Math.sin(d.a), k = Range.k(d.x + C * 26, d.z + S * 26), open = k >= 0 && !Range.b[k] && Range.t[k] !== 1; steer(d, d.a + n1(d.t * 0.5 + b, 7) * 0.9 + (open ? 0 : 0.9), 1.7, d.dt); d.vt = open ? 11 : 2; d.wagT = 0.6; if (R() < d.dt * 1.7) d.voice('sniff', 0.8); yield; }
    const o = R(); if (o < 0.25) { yield* sneeze(d); } else if (o < 0.6 && !(d.cool.dig > 0) && Terra.at(d.x, d.z).k === 0) { d.cool.dig = 20; Emote.pop(d, 'bang'); yield* hold(d, 0.5, (g) => { g.graze = 1; }); d.fresh = ['dig']; }
  },
  *sit(d) { d.settle(); const s = R.range(3.5, 9); yield* hold(d, s, (g, t) => { g.sit = 1; d.gaze(); if (hot() && t > 1.5) { g.mouth = 0.6; g.pant = 1; } }); },
  *lie(d) { d.settle(); const s = R.range(6, 14), low = R() < 0.55 + (1 - d.en) * 0.4; yield* hold(d, s, (g, t) => { g.lie = 1; if (low && t > 3) { g.chin = 1; g.look = 0; g.yaw = d.yaw * 0.3; d.wagT = 0.12; d.tuT = 0.35; if (Math.sin(d.t * 0.7) > 0.3) d.sleep = true; } else { d.gaze(); if (hot()) { g.mouth = 0.6; g.pant = 1; } } }); },
  /* 找個舒服的地方，轉兩圈，蜷起來睡；睡著了會做夢 */
  *sleep(d) {
    let p = null; const rain = Eco.rain > 0.15; if (!d.roof()) { if (d.x < 1250) { const h = Home.wc(-300, -6); if ((rain || Eco.night) && !offView(h[0], h[1], -10) && R() < 0.7) p = h; else p = underTree(d, 30); } p ??= d.spot({ near: 120 }); if (p) yield* to(d, p[0], p[1], 25); }
    const s0 = R.sign(); for (let t = 0; t < 2.3; t += d.dt) { steer(d, d.a + s0 * 1.2, 4.4, d.dt); d.vt = 9; d.g.graze = 0.7; yield; } d.settle(); yield* hold(d, 1.1, (g) => { g.lie = 1; g.graze = 0.4; }); const s = Eco.night ? R.range(35, 70) : R.range(16, 34); let zt = 1.5, dream = R.range(8, 14);
    for (let t = 0; t < s && !(d.fear > 0.6); t += d.dt) { d.sleep = true; d.g.lie = 1; d.g.curl = 1; d.wagT = 0; if ((zt -= d.dt) < 0) { zt = R.range(3, 4.6); Emote.pop(d, 'zzz'); } if ((dream -= d.dt) < 0) { dream = R.range(9, 20); d.earV += R.range(9, 14); if (R() < 0.45) d.voice('boof', 0.3); } if (R() < d.dt * 0.3) d.earV += 8; yield; }
    yield* hold(d, 1.3, (g, t) => { g.lie = 1; g.curl = t < 0.9 ? 1 : 0; g.peek = 1; }); d.en = Math.max(d.en, 0.6); yield* ACT.stretch(d);
  },
  /* 朝著某個東西叫 */
  *bark(d) {
    const b = Zoo.list.filter((c) => c.kind === 'bird' && !c.hid && Math.hypot(c.x - d.x, c.z - d.z) < 260), t = d.x < 1250 && b.length ? R.pick(b) : null; if (t) { d.face(t.x, t.z); yield* hold(d, 0.6, () => d.peer(t.x, t.h, t.z)); yield* woof(d, R.int(2, 4), 0.9, () => d.peer(t.x, t.h, t.z)); if (R() < 0.5) t.fear = Math.max(t.fear, 0.9); } else { if (d.x > 1500) d.face(d.x + 90, d.z - 20); yield* hold(d, 0.5, () => d.gaze()); yield* woof(d, R.int(2, 3), 0.85); }
    yield* hold(d, 1.2, (g) => { d.gaze(); g.tilt = 1; });
  },
  /* 前腳刨土，土往後面飛；偶爾挖出一根骨頭 */
  *dig(d) {
    if (Terra.at(d.x, d.z).k !== 0 || d.dep > 0) return; d.settle(); yield* hold(d, 0.5, (g) => { g.graze = 1; }); const s = R.range(1.8, 3.2); let n = 0;
    for (let t = 0; t < s; t += d.dt) { d.fix.dig = 1; d.g.graze = 0.6; d.wagT = 0.9; if ((n -= d.dt) < 0) { n = 0.07; const C = Math.cos(d.a), S = Math.sin(d.a); if (d.x > 1300) Ocean.Pet.sand(d.X + C * 4, d.base + SHORE.LIFT, d.z + S * 4, 2, 1, -C * 46, -S * 46); else { const sn = Weather.acc.cover > 0.4; for (let i = 0; i < 2; i++) bit(d.x + C * 6, 1.5, d.z + S * 6, -C * R.range(20, 60) + R.range(-9, 9), R.range(20, 52), -S * R.range(20, 60) + R.range(-9, 9), { life: R.range(0.3, 0.6), g: 170, c: sn ? [0.95, 0.98, 1] : R.pick([[0.5, 0.38, 0.25], [0.4, 0.3, 0.2]]), a: 0.95, s: R() < 0.4 ? 1 : 0.5 }); } if (R() < 0.35) d.voice('dig', 0.7); } yield; }
    if (R() < 0.32) { Emote.pop(d, 'bang'); d.held = d.toy('bone', { held: true, life: 90 }); d.note = DOG_ZH.chew; yield* hold(d, 0.7, (g) => { g.happy = 1; }); yield* ACT.chew(d); } else { yield* hold(d, 0.8, (g) => { g.graze = 1; }); yield* hold(d, 1, () => d.gaze()); }
  },
  *chew(d) { yield* hold(d, R.range(4, 7), (g) => { g.lie = 1; g.graze = 0.35; g.mouth = 0.25 + 0.25 * Math.sin(d.t * 11); d.wagT = 0.6; if (R() < d.dt * 1.6) d.voice('munch', 0.4); }); if (d.held) d.drop(d.held); d.tum = Math.min(1, d.tum + 0.15); },
  /* 四腳朝天扭來扭去 */
  *roll(d) {
    if (d.dep > 0) return; d.settle(); yield* hold(d, 0.7, (g) => { g.lie = 1; }); const s = R.range(2.6, 4.6), sn = R.sign(); for (let t = 0; t < s; t += d.dt) { const u = sstep(0, 0.45, t) * (1 - sstep(s - 0.4, s, t)); d.fix.bank = sn * (3.2 * u + Math.sin(t * 6.5) * 0.4 * u); d.g.lie = 1; if (u > 0.12) d.fix.belly = 1; d.g.happy = 1; d.g.mouth = 0.6; d.wagT = 0.8; d.fast = true; if (R() < d.dt * 9) d.dust(1, 0.7); yield; } d.fur = d.wetK > 0.5 ? 1 : 0; yield* hold(d, 0.4, (g) => { g.lie = 0.6; }); if (R() < 0.7) yield* ACT.shake(d);
  },
  /* 甩一甩：濕的時候水珠四濺 */
  *shake(d) { const wet = d.wetK; d.soak = 0; d.voice('shake', wet > 0.5 ? 1 : 0.5); yield* hold(d, DOG_SHK, (g, t) => { d.fix.shk = t; d.wagT = 0; d.fast = true; if (wet > 0.35) for (let i = 0; i < 3; i++) { const u = R(); if (R() < dogTwist(t, u, 1) * d.dt * 42) d.sling(u); } }); d.wetK = Math.min(d.wetK, 0.28); yield* hold(d, 0.4); },
  *stretch(d) { d.settle(); d.voice('yawn', 0.6); yield* hold(d, 1.9, (g, t) => { g.bow = 1; g.look = 0.8; d.wagT = 0.1; if (t > 0.5 && t < 1.5) { g.mouth = 1; d.sleep = true; } }); yield* hold(d, 0.5); },
  *scratch(d) { d.settle(); yield* hold(d, 0.6, (g) => { g.sit = 1; }); yield* hold(d, 1.9, (g) => { g.sit = 1; g.scratch = 1; g.tilt = -0.8; g.happy = 1; d.fast = true; }); yield* hold(d, 0.7, (g) => { g.sit = 1; }); },
  *tilt(d) { d.ta = PI / 2 + R.range(-0.7, 0.7); yield* hold(d, 0.7, (g) => { g.sit = 1; g.look = 0.7; }); let k = R.sign(); for (let i = R.int(2, 3); i--;) { k = -k; d.earV += 9; yield* hold(d, R.range(0.8, 1.5), (g) => { g.sit = 1; g.look = 0.6; g.tilt = k; }); } if (R() < 0.4) { Emote.pop(d, 'ask'); d.voice('whine', 0.5); } },
  /* 坐在前面伸出一隻手 */
  *beg(d) { const p = d.spot({ near: 200, front: true }); if (p) yield* to(d, p[0], p[1], 50); d.ta = PI / 2 + R.sign() * R.range(0.4, 0.8); yield* hold(d, 0.8, (g) => { g.sit = 1; g.look = 0.8; }); for (let i = R.int(2, 3); i--;) yield* hold(d, 1.4, (g, t) => { g.sit = 1; g.look = 0.8; g.paw = t < 1 ? 1 : 0; d.wagT = 0.9; }); if (R() < 0.5) d.bark(0.5); yield* hold(d, 1, (g) => { g.sit = 1; g.happy = 1; }); },
  *howl(d) {
    d.settle(); yield* hold(d, 0.8, (g) => { g.sit = 1; g.look = 1; }); for (let i = R.int(1, 3); i--;) { d.voice('howl', 1); yield* hold(d, 1.9, (g) => { g.sit = 1; g.howl = 1; g.mouth = 0.45; d.wagT = 0; }); const o = d.x < 1250 && Zoo.list.find((c) => c.kind === 'owl' && !c.hid && c.st !== 'fly'); if (o && Eco.night) { yield* hold(d, 0.5, (g) => { g.sit = 1; }); o.hoot = 2.2; snd('owl', o); Emote.pop(o, 'note'); yield* hold(d, 2, (g, t) => { g.sit = 1; d.peer(o.x, o.h, o.z); g.tilt = t > 0.6 ? 1 : 0; }); } else yield* hold(d, 0.9, (g) => { g.sit = 1; g.look = 0.7; }); }
  },
  *drink(d) {
    const w = waterside(d, 10); if (!w) return; if (!(yield* to(d, w[3], w[4], 30))) return; yield* to(d, w[0], w[1], 16); d.ta = w[2]; yield* hold(d, 0.6, (g) => { g.graze = 0.8; }); const s = R.range(3, 5); let n = 0;
    yield* hold(d, s, (g, t) => { g.graze = 1; g.look = -0.4; g.mouth = 0.3 + 0.3 * Math.sin(t * 17); d.wagT = 0.35; if ((n -= d.dt) < 0) { n = 0.3; const x = d.x + Math.cos(d.a) * 15, z = d.z + Math.sin(d.a) * 15; if (Pond.e(x, z) > 0) Pond.drop(x, z, 0.5, 2.4); d.voice('lap', 0.6); } }); yield* hold(d, 1, (g) => { d.gaze(); g.mouth = 0.4; });
  },
  /* 坐下來看風景：夕陽、彩虹、極光、流星、會發光的浪 */
  *view(d) {
    const p = d.spot({ near: 160 }); if (p) yield* to(d, p[0], p[1], 30); const k = Weather.key, sea = d.x > 1450, a0 = sea && (k === 'tears' || k === 'sunset' || k === 'dawn') ? -0.5 : -PI / 2 + (Weather.env.sunX - 0.5) * 1.3; d.ta = a0 + R.range(-0.15, 0.15); yield* hold(d, 1, (g) => { g.sit = 1; }); let c = Px.meteor;
    yield* hold(d, R.range(9, 17), (g, t) => { g.sit = 1; g.look = 0.7; g.yaw = Math.sin(d.t * 0.35) * 0.4; d.wagT = 0.3; if (Px.meteor && Px.meteor !== c) { c = Px.meteor; d.earV += 12; if (R() < 0.5) Emote.pop(d, 'bang'); } if (Px.meteor) g.yaw = clamp(Px.meteor.x / 160 + Px.meteor.d * Px.meteor.t, -1, 1); if (t > 5) g.tilt = Math.sin(d.t * 0.5) > 0.6 ? 0.7 : 0; });
  },
  /* 突然很開心，繞著圈子狂奔 */
  *zoom(d) {
    const cx = d.x, cz = d.z, s = R.sign(); yield* hold(d, 0.5, (g) => { g.bow = 1; g.look = 0.6; d.wagT = 1; }); d.bark(0.8); let a = R() * TAU; for (let i = R.int(6, 10); i--;) { a += s * R.range(0.9, 1.7) * (R() < 0.15 ? -1 : 1); const r = R.range(44, 96); let x = cx + Math.cos(a) * r * 1.25, z = cz + Math.sin(a) * r * 0.75; const k = Range.k(x, z); if (k < 0 || Range.b[k] || Range.t[k] === 1) continue; d.shy = true; if (!d.send(x, z)) continue; while (d.path && Math.hypot(d.x - x, d.z - z) > 24 && !d.walk(158, 7.5)) { d.wagT = 1; yield; } } d.shy = false;
    yield* hold(d, 0.7, (g) => { g.bow = 1; g.mouth = 0.7; g.pant = 1; g.happy = 1; d.wagT = 1; }); yield* hold(d, 2.2, (g) => { d.gaze(); g.mouth = 0.8; g.pant = 1; }); d.bore = Math.max(0, d.bore - 0.5); d.joy = Math.min(1, d.joy + 0.08);
  },

  /* ── 追著會動的小東西 ── */
  *bug(d) {
    const b = d.nearBug(); if (!b) return; yield* hold(d, 0.7, () => d.peer(b.x, b.h, b.z)); let n = 0, tries = R.int(2, 4); const s = R.range(6, 10); for (let t = 0; t < s && b.on && tries > 0; t += d.dt) { d.wagT = 0.9; if ((n -= d.dt) < 0 || !d.path) { n = 0.3; if (!d.send(b.x - Math.cos(d.a) * 8, b.z)) break; } d.walk(74, 6.5); const q = Math.hypot(b.x - d.x, b.z - d.z); d.peer(b.x, b.h, b.z); if (d.mode === 'foot' && q < 24 && b.h < 62) { tries--; d.mouthT = 0.4; d.face(b.x, b.z); d.hop(R.range(110, 135), 20); b.st = 0; b.tgt = null; b.t = 0; b.vh = 70; b.vx += R.range(-60, 60); b.vz += R.range(-40, 40); n = 0.9; d.path = null; while (d.mode === 'air') yield; yield* hold(d, 0.4, () => d.peer(b.x, b.h, b.z)); } yield; }
    yield* hold(d, 1.8, (g) => { g.sit = 1; if (b.on) d.peer(b.x, b.h, b.z); g.mouth = 0.6; g.pant = 1; });
  },
  /* 蝴蝶停在鼻子上：不敢動，最後忍不住打噴嚏 */
  *nose(d) {
    const L = Bugs.b.filter((b) => b.on && b.i !== 0 && Math.hypot(b.x - d.x, b.z - d.z) < 330), b = L.length ? R.pick(L) : null; if (!b) return; d.note = DOG_ZH.lie; d.settle(); const at = () => { const q = d.mark('head'); return [q[0] + Math.cos(d.a) * 0.6, q[1] + 1.6, q[2] + 0.8]; };
    try { yield* hold(d, 1.4, (g) => { g.lie = 1; d.gaze(0.6); }); b.tgt = { at }; b.st = 0; b.t = 0; for (let t = 0; t < 12 && b.on && b.st !== 1; t += d.dt) { d.g.lie = 1; d.peer(b.x, b.h, b.z); if (b.tgt === null) b.tgt = { at }; b.t = Math.min(b.t, 9); yield; } if (b.st !== 1) return; d.note = ''; b.rest = 9; yield* hold(d, R.range(2.8, 4), (g) => { g.lie = 1; g.look = 0.1; d.wagT = 0; d.tuT = 0.6; g.earBack = 0.3; }); } finally { if (b.tgt && b.tgt.at === at) { b.st = 0; b.tgt = null; b.t = 0; b.vh = 60; } } yield* sneeze(d, 1); yield* hold(d, 1.6, (g) => { g.lie = 1; d.peer(b.x, b.h, b.z); g.tilt = 1; });
  },
  *leaf(d) {
    let q = null, bd = 230; for (const l of Px.leaves) if (l.h > 2 && l.h < 90 && Number.isFinite(l.x)) { const u = Math.hypot(l.x - d.x, l.z - d.z); if (u < bd && !offView(l.x, l.z, -20)) { bd = u; q = l; } } if (!q) return; let n = 0; const s = R.range(3, 5.5); for (let t = 0; t < s; t += d.dt) { const h = q.h || 0; if ((n -= d.dt) < 0 || !d.path) { n = 0.35; if (!d.send(q.x, q.z)) break; } d.wagT = 0.8; d.walk(112, 6); d.peer(q.x, h, q.z); if (d.mode === 'foot' && Math.hypot(q.x - d.x, q.z - d.z) < 26) { d.hop(h > 14 ? 118 : 70, 40); d.mouthT = 0.4; while (d.mode === 'air') yield; break; } yield; }
    yield* hold(d, 0.8, (g) => { g.graze = 1; }); yield* hold(d, 1.4, (g) => { d.gaze(); g.mouth = 0.5; g.pant = 1; });
  },
  *flake(d) { yield* hold(d, 0.6, (g) => { g.look = 1.3; }); for (let i = R.int(3, 5); i--;) { d.a += R.range(-0.5, 0.5); d.hop(R.range(80, 118), R.range(6, 24)); d.mouthT = 0.32; while (d.mode === 'air') { d.g.look = 1.4; yield; } yield* hold(d, R.range(0.25, 0.7), (g) => { g.look = 1.3; g.mouth = R() < 0.5 ? 0.5 : 0; d.wagT = 1; }); } yield* sneeze(d); },
  /* 壓低身子，屁股搖一搖，整隻撲進雪堆裡 */
  *pounce(d) {
    if (Terra.at(d.x, d.z).k) return; let a = d.a; for (let i = 0; i < 14; i++) { const k = Range.k(d.x + Math.cos(a) * 60, d.z + Math.sin(a) * 60); if (k >= 0 && !Range.b[k] && Range.t[k] === 0) break; a += 0.5; } d.ta = a; yield* hold(d, 1.3, (g, t) => { g.bow = 1; g.look = -0.3; if (t > 0.5) d.fix.bank = Math.sin(t * 24) * 0.05; d.wagT = 1; }); d.leap(Math.cos(d.a) * 96, Math.sin(d.a) * 96, 128); while (d.mode === 'air') yield; dust(d, 18, 1.4); for (let i = 0; i < 3; i++) ring(d.x + Math.cos(d.a) * 12, d.z + Math.sin(d.a) * 12, 9 + i * 3, 0.4, 0.5);
    yield* hold(d, 1.2, (g) => { d.fix.dig = 1; g.graze = 1; if (R() < d.dt * 16) dust(d, 1, 1); }); if (R() < 0.5) yield* ACT.shake(d); else yield* sneeze(d);
  },

  /* ── 天氣不好 ── */
  *shelter(d) {
    const storm = Eco.storm; let p = null; if (!d.roof()) { if (d.x < 1250) { const h = Home.wc(-312 + R.range(-14, 14), -6), t = Home.lc(CAM.x, 60); void t; if (!offView(h[0], h[1], -6)) p = h; else p = underTree(d, 22); } else { let b = 1e9; for (const q of Ocean.Pet.palms()) { const x = q.x + SHORE.OFF, m = Math.abs(x - CAM.x) + Math.abs(q.z) * 0.4; if (m < b) { b = m; p = [x + 14, q.z + 12]; } } } if (p) { d.g.earBack = 1; yield* to(d, p[0], p[1], storm ? 128 : 74, (g) => { g.earBack = 1; d.tuT = 0.5; }); } }
    if (d.wetK > 0.4) yield* ACT.shake(d); d.note = d.roof() ? '躲在屋簷下' : d.x < 1250 ? '躲在樹下' : '躲在椰子樹下'; const h = Home.wc(-312, 60); if (d.roof()) d.face(...h); else d.settle(); const s = R.range(9, 16), low = R() < 0.5 || storm;
    yield* hold(d, s, (g, t) => { if (low) g.lie = 1; else g.sit = 1; d.tuT = storm ? 0.12 : 0.5; g.earBack = storm ? 0.8 : 0.3; d.wagT = 0.1; d.gaze(0.6); if (storm) { d.fix.bank = Math.sin(d.t * 46) * 0.018; if (R() < d.dt * 0.13) d.voice('whine', 0.5); } else if (t > 6 && low) g.chin = 1; });
  },
  /* 打雷：先跳一下，再夾著尾巴躲起來 */
  *spook(d) { Emote.pop(d, 'bang'); d.earV -= 16; if (d.mode === 'foot') { d.hop(84, -30); while (d.mode === 'air') yield; } d.voice('whine', 0.9); yield* hold(d, 0.7, (g) => { g.earBack = 1; g.lie = 0.6; d.tuT = 0; d.fix.bank = Math.sin(d.t * 46) * 0.03; }); d.fear = 0.85; d.cool.shelter = 0; yield* ACT.shelter(d); },

  /* ── 水 ── */
  /* 自己跑去玩水：在樹林是池塘，在沙灘是海 */
  *dip(d) {
    let p = d.spot({ wet: true, near: 260 }); if (!p) return; d.bark(0.7); yield* hold(d, 0.4, () => { d.wagT = 1; }); yield* to(d, p[0], p[1], 124); if (d.mode !== 'swim') return; for (let i = R.int(1, 3); i--;) { p = d.spot({ wet: true, near: 90 }); if (!p) break; yield* to(d, p[0], p[1], 36, (g) => { g.look = 0.5; g.happy = R() < 0.5 ? 1 : 0; }); } yield* ACT.ashore(d);
  },
  *swim(d) { const p = d.spot({ wet: true, near: 80 }); if (p) yield* to(d, p[0], p[1], 34, () => d.gaze(0.6)); yield* hold(d, R.range(1, 2.5), () => { d.gaze(0.7); }); },
  *ashore(d) { let p = d.spot({ near: 60 }); if (!p) { const k = R() < 0 ? 0 : d.nearLand(); p = k; } if (!p) return; yield* to(d, p[0], p[1], 40, (g) => { g.look = 0.4; }); d.dry = false; },
  /* 追著退去的浪，浪回來了又趕快跑 */
  *tide(d) {
    const z = clamp(d.z + R.range(-40, 40), -120, 130), edge = (q, o) => Ocean.Sea.coast(q) + SHORE.OFF + o; if (!(yield* to(d, edge(z, -14), z, 62))) return; d.shy = true; for (let i = R.int(3, 5); i--;) { const q = clamp(d.z + R.range(-34, 34), -130, 140); yield* to(d, edge(q, R.range(10, 17)), q, 84, () => { d.wagT = 1; }); if (R() < 0.6) d.bark(0.8); d.hop(62, 0); while (d.mode === 'air') yield; const q2 = clamp(d.z + R.range(-30, 30), -130, 140); yield* to(d, edge(q2, R.range(-40, -26)), q2, 112, (g) => { d.wagT = 1; g.happy = 1; }); d.face(edge(d.z, 40), d.z); yield* hold(d, R.range(0.5, 1.1), (g) => { g.bow = 1; d.wagT = 1; }); } d.shy = false; yield* hold(d, 1.4, (g) => { g.mouth = 0.7; g.pant = 1; d.gaze(); });
  },
  /* 鏡頭潛到海裡：牠不會潛水，就在頭頂的水面上划，划累了回岸上等 */
  *wait(d) {
    const t0 = d.t; while (Ocean.Pet.under()) { const C = Ocean.CAM, x = CAM.x + 24, far = Math.abs(x - d.x) > 700; if (far && !d.onView(60)) { const k = Range.free(x - 90, -30); if (k >= 0 && Range.t[k] === 1) { [d.x, d.z] = Range.at(k); d.mode = 'swim'; d.base = -SHORE.LIFT - SWIM; d.v = 0; d.path = null; } } if (C.dep < 260 && d.t - t0 < 60 || d.mode === 'swim' && C.dep < 420) { const p = [x + R.range(-60, 60), R.range(-56, 6)]; d.note = '在水面上等你'; yield* to(d, p[0], p[1], 52); yield* hold(d, R.range(1.5, 3), (g) => { g.look = -0.5; }); } else { d.note = '在岸邊等你'; const k = d.nearLand(); if (k && d.mode === 'swim') yield* to(d, k[0], k[1], 40); d.face(d.x + 80, d.z); yield* hold(d, 2.5, (g) => { g.lie = 1; }); } yield; } d.fresh = ['greet'];
  },

  /* ── 跟著你 ── */
  /* 不在畫面裡了：從旁邊跑進來 */
  *come(d, near) {
    for (let i = 0; i < 40; i++) { const side = d.x < CAM.x ? -1 : 1, h = d.half(d.z), gap = Math.abs(d.x - CAM.x) - h; if (gap > 420) { const z = clamp(d.z, -140, 130), k = Range.free(CAM.x + side * (d.half(z) + 70), z); if (k >= 0) { [d.x, d.z] = Range.at(k); const T = Terra.at(d.x, d.z), wet = Range.t[k] === 1; d.mode = wet ? 'swim' : 'foot'; d.base = wet ? T.w - SWIM : T.f; d.px = d.x; d.pz = d.z; } } const p = near && i > 1 ? null : d.spot({ near: 260 }) || (Range.clear(CAM.x + side * h * 0.5, 40)); if (!p || !d.send(p[0], p[1])) { yield* hold(d, 0.4); continue; } const cx = CAM.x; while (!d.walk(gap > 160 ? 172 : 128, 6)) { d.wagT = 0.8; if (Math.abs(CAM.x - cx) > d.half(d.z) * 0.6) break; yield; } if (d.onView(-20)) break; }
    if (d.mode === 'foot') { d.ta = PI / 2 + R.sign() * 0.6; yield* hold(d, 1.4, (g) => { g.mouth = 0.7; g.pant = 1; g.look = 0.5; d.wagT = 1; }); }
  },
  /* 跑到最前面，坐下來搖尾巴 */
  *greet(d, first) {
    if (!d.onView(-10)) { const s = d.x < CAM.x ? -1 : 1, z = 96, k = Range.free(CAM.x + s * (d.half(z) + 40), z); if (k >= 0 && Math.abs(d.x - CAM.x) > d.half(z) + 240) { [d.x, d.z] = Range.at(k); d.base = Terra.at(d.x, d.z).f; d.mode = Range.t[k] === 1 ? 'swim' : 'foot'; } } const p = d.spot({ near: first ? 999 : 300, front: true }); if (p) yield* to(d, p[0], p[1], 126, () => { d.wagT = 1; }); if (d.mode !== 'foot') return; d.ta = PI / 2 + R.sign() * R.range(0.35, 0.7); yield* hold(d, 0.6, (g) => { g.look = 0.7; d.wagT = 1; }); d.bark(0.9); yield* hold(d, 0.5); if (R() < 0.6) d.bark(0.7); Emote.pop(d, 'heart'); yield* hold(d, 2.6, (g, t) => { g.sit = 1; g.look = 0.7; g.mouth = 0.6; g.pant = t > 0.5 ? 1 : 0; g.happy = t < 1.2 ? 1 : 0; d.wagT = 1; });
  },
  /* 使用者點了一個地方 */
  *order(d, x, z, fast, wet) {
    const l = Math.hypot(x - d.x, z - d.z), v = fast ? 176 : l < 60 ? 30 : l < 190 ? 66 : 126; d.cool.shelter = Math.max(d.cool.shelter || 0, 14); d.shy = !wet; const got = yield* to(d, x, z, v, (g) => { d.wagT = 0.8; if (v < 100) g.look = 0.3; }); d.shy = false;
    d.note = d.mode === 'swim' ? '浮在水面上等你' : '在這裡等你'; if (d.mode === 'swim') { yield* hold(d, 3.5, (g, t) => { d.gaze(0.8); g.happy = t < 1 ? 1 : 0; }); return; } if (!got && Math.hypot(d.x - x, d.z - z) > 40) { d.note = '過不去，歪頭看你'; yield* hold(d, 1.6, (g) => { g.tilt = 1; g.look = 0.5; }); return; }
    d.ta = PI / 2 + (Math.cos(d.a) > 0 ? -1 : 1) * 0.7; yield* hold(d, 1, (g) => { g.look = 0.6; g.mouth = v > 60 ? 0.7 : 0; g.pant = v > 60 ? 1 : 0; d.wagT = 0.95; }); yield* hold(d, R.range(3, 5), (g) => { g.sit = 1; d.gaze(0.7); g.mouth = v > 100 ? 0.5 : 0; g.pant = v > 100 ? 1 : 0; });
  },
  *pet(d, fresh) { d.ta = PI / 2 + (Math.cos(d.a) > 0 ? -1 : 1) * 0.75; if (d.mode === 'swim') { yield* hold(d, 1.6, (g) => { g.happy = 1; }); Emote.pop(d, 'heart'); return; } const flop = fresh && d.bond > 34 && R() < 0.45 && d.dep <= 0; yield* hold(d, 0.4, (g) => { g.sit = 1; }); for (let i = 0; i < 3; i++) later(0.35 + i * 0.6, () => { if (d.st === 'pet') Emote.pop(d, i || fresh ? 'heart' : 'note'); }); d.voice('purr', 0.6); yield* hold(d, 2.2, (g) => { g.sit = 1; g.happy = 1; g.look = 0.7; g.tilt = Math.sin(d.t * 2.4) * 0.6; g.mouth = 0.4; g.earBack = 0.7; d.wagT = 1; }); if (flop) { d.note = '翻肚子撒嬌'; yield* ACT.roll(d); } else yield* hold(d, 1, (g) => { g.sit = 1; g.look = 0.7; g.paw = 1; d.wagT = 0.9; }); },
  /* 丟一塊點心，牠跳起來接，或是低頭吃掉 */
  *eat(d) {
    if (d.mode === 'swim') { const p = d.nearLand(); if (p) yield* to(d, p[0], p[1], 46); } d.ta = PI / 2 + (Math.cos(d.a) > 0 ? -1 : 1) * 0.8; yield* hold(d, 0.7, (g) => { g.sit = 1; g.look = 1; d.wagT = 1; }); const C = Math.cos(d.a), S = Math.sin(d.a), q = d.toy('bone', { x: d.x + C * 34 + R.range(-8, 8), z: d.z + S * 20 + 26, h: d.base + 60, vx: -C * 14, vz: -20, vh: 60, life: 40 }); let t = 0;
    try { while (t < 1 && q.h > d.base + 34) { t += d.dt; d.peer(q.x, q.h, q.z); yield; } if (R() < 0.6) { d.hop(96, 10); d.mouthT = 0.4; yield; while (d.mode === 'air' && Math.hypot(q.x - d.x, q.z - d.z) > 6) { q.vx = (d.x + C * 14 - q.x) * 7; q.vz = (d.z + S * 14 - q.z) * 7; if (Math.abs(q.h - d.base - 28) < 14) { q.held = true; d.held = q; } yield; } q.held = true; d.held = q; while (d.mode === 'air') yield; } else { yield* hold(d, 0.5, () => d.peer(q.x, q.h, q.z)); yield* to(d, q.x - C * 12, q.z - S * 7, 40, (g) => { g.graze = 0.5; }); yield* hold(d, 0.4, (g) => { g.graze = 1; }); q.held = true; d.held = q; } yield* hold(d, 2.6, (g) => { g.lie = 1; g.graze = 0.3; g.mouth = 0.25 + 0.25 * Math.sin(d.t * 12); d.wagT = 1; if (R() < d.dt * 2) d.voice('munch', 0.5); }); } finally { d.drop(q); } d.tum = 1; d.love(3); Emote.pop(d, 'heart'); yield* hold(d, 1.6, (g) => { g.sit = 1; g.happy = 1; g.look = 0.6; d.wagT = 1; });
  },
  /* 丟球：衝出去、咬回來、放在你面前 */
  *fetch(d, aim) {
    const fr = d.spot({ near: 200, front: true }) || [d.x, d.z], wet = d.x > 1400 && R() < 0.4, p = aim || d.spot({ wet }) || d.spot(); if (!p) return; if (d.mode === 'foot') { d.ta = PI / 2 + 0.5; yield* hold(d, 0.4, (g) => { g.bow = 1; d.wagT = 1; }); } const x0 = fr[0], z0 = Math.max(fr[1], 90), T = 1.05, h0 = Terra.at(x0, z0).f + 26, q = d.toy('ball', { x: x0, z: z0, h: h0, vx: (p[0] - x0) / T * 0.86, vz: (p[1] - z0) / T * 0.86, vh: 150, life: 80 }); d.voice('toss', 0.6); yield* hold(d, 0.45, () => { d.peer(q.x, q.h, q.z); d.face(q.x, q.z); d.wagT = 1; }); let n = 0; const s = d.t;
    while (d.t - s < 26 && d.toys.includes(q)) { if ((n -= d.dt) < 0 || !d.path) { n = 0.35; if (!d.send(q.x + clamp(q.vx * 0.3, -30, 30), q.z + clamp(q.vz * 0.3, -24, 24))) break; } d.walk(150, 6.5); d.wagT = 1; const l = Math.hypot(q.x - d.x, q.z - d.z); if (l < 46) d.peer(q.x, q.h, q.z); if (l < 18 && Math.abs(q.h - d.base) < (d.mode === 'swim' ? 34 : 24)) { if (d.mode === 'foot') yield* hold(d, 0.28, (g) => { g.graze = 1; d.face(q.x, q.z); }); d.held = q; q.held = true; q.life = 0; break; } yield; }
    if (d.held !== q) { d.drop(q); return; } d.note = '把球咬回來'; const b = d.spot({ near: 300, front: true }) || fr; yield* to(d, b[0], b[1], 96, (g) => { d.wagT = 1; g.look = 0.5; }); if (d.mode === 'swim') return; d.ta = PI / 2 + (Math.cos(d.a) > 0 ? -1 : 1) * 0.6; yield* hold(d, 0.7, (g) => { g.graze = 0.6; d.wagT = 1; }); q.held = false; d.held = null; q.vh = 20; q.life = q.t + 14; d.love(2); d.note = '等你再丟一次'; Emote.pop(d, 'heart'); d.bark(0.8); yield* hold(d, 0.9, (g) => { g.bow = 1; g.mouth = 0.7; d.wagT = 1; }); yield* hold(d, 5, (g) => { g.sit = 1; g.look = 0.6; g.mouth = 0.6; g.pant = 1; d.wagT = 0.9; });
  },
  *pal(d, c) { yield* PALS.play(d, c); },
};
/* 打噴嚏 */
function* sneeze(d, big) { yield* hold(d, 0.5, (g, t) => { g.look = 0.6 + t; g.mouth = 0.5; g.blink = 1; d.sleep = true; if (big) g.lie = 1; }); d.voice('sneeze', 0.8); d.jolt = 1; d.earV -= 14; yield* hold(d, 0.35, (g) => { g.graze = 0.5; d.sleep = true; if (big) g.lie = 1; }); yield* hold(d, 0.4); }
/* 最近的岸 */
Doggy.prototype.nearLand = function () { const { W, D, t, b } = Range, [i, j] = Range.ij(this.x, this.z); let best = null, bd = 1e9; for (let r = 1; r < 40 && !best; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r) continue; const x = i + u, y = j + v; if (x < 0 || y < 0 || x >= W || y >= D) continue; const k = y * W + x; if (b[k] || t[k] === 1 || t[k] === 3) continue; const q = Range.at(k), l = Math.hypot(q[0] - this.x, q[1] - this.z); if (l < bd) { bd = l; best = q; } } if (!best) return null; const l = bd || 1, x = best[0] + (best[0] - this.x) / l * 34, z = best[1] + (best[1] - this.z) / l * 20; return Range.ok(x, z) && Range.t[Range.k(x, z)] !== 1 ? [x, z] : best; };
/* 選單開著的時候：坐好看著你 */
ACT.heed = function* (d) { d.ta = PI / 2 + (Math.cos(d.a) > 0 ? -1 : 1) * 0.65; d.earV += 9; for (;;) { if (d.mode === 'swim') d.gaze(0.6); else { d.g.sit = 1; d.g.look = 0.7; d.g.tilt = Math.sin(d.t * 0.8) > 0.4 ? 1 : 0; } d.wagT = 0.9; yield; } };
DOG_ZH.heed = '看著你';
