/* ───────── 狗狗的朋友 ─────────
   除了住在水裡的，每一種動物都有自己和狗狗玩的方式。大家都不怕牠：
   對方停下來陪牠演（duty 'dog'，pose 每一格給對方姿勢），演完再回到原本的作息；中途被叫走也一樣 */
Doggy.prototype.friend = function () {
  const d = this, L = {}, W = []; const add = (k, c, w) => { if ((d.cool['p-' + k] || 0) > 0) return; const q = Math.hypot(c.x - d.x, c.z - d.z); if (q > 430) return; L[W.length] = w / (1 + q / 190); W.push({ k, c }); };
  if (d.x < 1250 && Shore.mode !== 'sea') {
    for (const c of Zoo.list) {
      if (c === d || c.hid || c.dead || c.duty || c.sleep || c.leave || c === Play.who || c === Cam.to || c.st === 'flee' || c.st === 'sleep' || !c.seen(-14) || (c.kind !== 'duck' && c.kind !== 'frog' && !Range.ok(c.x, c.z)) || d.veiled(c.x, c.z)) continue;
      if (c.kind === 'deer') add(c.mom ? 'fawn' : 'deer', c, c.mom ? 3 : 2); else if (c.kind === 'stag') add('stag', c, 1.4); else if (c.kind === 'fox' && c.st !== 'jump') add('fox', c, 3); else if (c.kind === 'rabbit') add('rabbit', c, 2.4); else if (c.kind === 'squirrel' && c.mode !== 'trunk') add('squirrel', c, 2.4); else if (c.kind === 'hedgehog') add('hedgehog', c, 2.4);
      else if (c.kind === 'bird' && c.st === 'ground' && !Zoo.rider) add('bird', c, 1.3); else if (c.kind === 'frog' && c.pc && c.st === 'sit' && !(c.pc.lily && Pond.e(c.x, c.z) > 0.3)) add('frog', c, 1.8); else if (c.kind === 'duck' && !c.mom && Weather.acc.ice < 0.3 && !Eco.night && !Eco.cold) add('duck', c, 1.6);
    }
  }
  if (d.x > 1420 && !(Shore.sea && Ocean.Pet.under())) for (const f of Ocean.Pet.pals(d.x - SHORE.OFF, d.z, 330)) { const c = PALS.mob(f), q = petProj(c.x, c.h, c.z); if (q.p <= 0 || q.x < 20 || q.x > VIEW.W - 20 || !Range.ok(c.x, c.z)) continue; add({ crab: 'crab', hermit: 'hermit', sandpiper: 'piper', heron: 'heron' }[f.k] || 'gull', c, f.k === 'sandpiper' ? 1 : 2.4); }
  const i = W.length ? pickW(L) : null; return i ? W[i] : null;
};
/* 跟著對方跑，直到夠近 */
function* nearTo(d, c, r, v = 60, s = 9) {
  let n = 0; for (let t = 0; t < s; t += d.dt) {
    if (c.hid || c.dead) return false; const q = Math.hypot(c.x - d.x, c.z - d.z); if (q < r + 7) { d.path = null; return true; }
    if ((n -= d.dt) < 0 || !d.path) { n = 0.5; const a = Math.atan2(d.z - c.z, d.x - c.x); if (!d.send(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r)) return false; } d.walk(q > 130 ? Math.max(v, 96) : v); d.wagT = 0.8; if (q < 90) d.peer(c.x, c.h + 14, c.z); yield;
  } return false;
}
const PALS = {
  NAME: { deer: '母鹿', fawn: '小鹿', stag: '公鹿', fox: '狐狸', rabbit: '兔子', squirrel: '松鼠', hedgehog: '刺蝟', bird: '小鳥', frog: '青蛙', duck: '鴨子', crab: '螃蟹', hermit: '寄居蟹', piper: '沙灘上的小鳥', heron: '蒼鷺', gull: '海鳥' },
  /* 海邊的動物用同一套座標 */
  mob: (f) => ({ f, get x() { return f.x + SHORE.OFF; }, get z() { return f.z; }, get h() { return f.y - SHORE.LIFT; }, get dead() { return f.dead; }, hid: false }),
  /* 請對方停下來一起玩 */
  bind(d, c, max = 12) { if (c.hid || c.dead || c.duty && c.duty.o !== d) return false; c.path = null; c.food = null; c.sleep = false; c.duty = { k: 'dog', o: d, t: 0, max, pose: null }; d.pal = c; return true; },
  ok: (d, c) => !c.hid && !c.dead && !!c.duty && c.duty.o === d,
  pose(c, f) { if (c.duty) c.duty.pose = f; },
  *play(d, { k, c }) { d.cool['p-' + k] = 34; d.note = `找${this.NAME[k]}玩`; d.earV += 9; try { yield* this[k](d, c); } finally { d.setFree(); d.bore = Math.max(0, d.bore - 0.4); d.joy = Math.min(1, d.joy + 0.05); d.shy = false; } },
  /* 前腳趴低、屁股翹高：來玩吧 */
  *invite(d, c, n = 2) { d.face(c.x, c.z); yield* hold(d, 0.3); yield* hold(d, 0.7, (g) => { g.bow = 1; g.mouth = 0.4; d.peer(c.x, c.h + 14, c.z); d.wagT = 1; }); for (let i = 0; i < n; i++) { d.bark(0.8); yield* hold(d, 0.34, (g) => { g.bow = 1; g.mouth = 0.4; d.wagT = 1; }); } },
  /* 走到剛好鼻子碰鼻子的距離 */
  *touch(d, c, r, low, s = 2, f) {
    r -= 2.5 + 2 * low; const a = Math.atan2(d.z - c.z, d.x - c.x), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (Math.hypot(x - d.x, z - d.z) > 5) yield* to(d, x, z, 20, (g) => { g.graze = low * 0.5; d.peer(c.x, c.h + 10, c.z); }); d.face(c.x, c.z); yield* hold(d, 0.5, (g) => { g.graze = low; });
    Emote.pop(d, 'heart'); if (c.cell) Emote.pop(c, 'heart'); d.voice('sniff', 0.7); yield* hold(d, s, (g, t) => { g.graze = low; g.happy = t > 0.6 ? 1 : 0; g.look = 0.3 * Math.sin(d.t * 3); d.wagT = 1; if (f) f(g, t); });
  },
  /* 繞著對方小跑；對方會跟著轉身看牠 */
  *circle(d, c, r, n, v = 74) { const s = R.sign(), a0 = Math.atan2(d.z - c.z, d.x - c.x); d.shy = true; for (let i = 1; i <= n && !c.hid; i++) { const a = a0 + s * i * 0.95, k = Range.k(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r); if (k < 0 || Range.b[k] || Range.t[k] === 1) continue; if (!d.send(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r)) continue; for (let t = 0; t < 2 && d.path && !d.walk(v, 7) && Math.hypot(d.tx - d.x, d.tz - d.z) > 16; t += d.dt) { d.wagT = 1; if (d.mode === 'foot' && R() < d.dt * 0.9) d.hop(58, v * 0.8); yield; } } d.shy = false; d.path = null; },
  /* 你追我跑：輪流當鬼。go(x, z) 讓對方跑到某個地方 */
  *tag(d, c, go, n) {
    let it = true; for (let i = 0; i < n && !c.hid && !c.dead; i++) {
      const o = it ? c : d; let p = null, bs = -1; for (let j = 0; j < 14; j++) { const q = d.spot({ near: 230 }); if (!q || !Nav.ok(...q)) continue; const s = Math.hypot(q[0] - (it ? d.x : c.x), q[1] - (it ? d.z : c.z)) - 0.4 * Math.hypot(q[0] - o.x, q[1] - o.z); if (s > bs) { bs = s; p = q; } } if (!p) return;
      let m = 0; d.shy = true; if (it) go(p[0], p[1]); else if (!d.send(p[0], p[1])) return; for (let t = 0; t < 5.5 && !c.hid; t += d.dt) { const q = Math.hypot(c.x - d.x, c.z - d.z); d.wagT = 1; if (it) { if ((m -= d.dt) < 0 || !d.path) { m = 0.3; if (!d.send(c.x, c.z)) break; } d.walk(q > 70 ? 136 : 104, 6.5); } else { if ((m -= d.dt) < 0) { m = 0.45; go(d.x, d.z); } if (d.walk(q < 60 ? 122 : 92, 6.5)) { if (q < 80) break; const e = d.spot({ near: 180 }); if (e) d.send(...e); } } if (q < 25 && t > 0.8) break; yield; }
      d.shy = false; d.path = null; if (c.hid) return; Emote.pop(it ? d : c, 'bang'); if (it) { d.face(c.x, c.z); d.hop(76, 10); while (d.mode === 'air') yield; d.bark(0.8); } else c.earV += 9; yield* hold(d, 0.5, (g) => { g.bow = 1; g.mouth = 0.6; d.peer(c.x, c.h + 12, c.z); d.wagT = 1; }); it = !it;
    }
  },

  /* ── 樹林裡 ── */
  /* 母鹿：低下頭來碰碰鼻子，狗狗繞著牠轉圈 */
  *deer(d, c) {
    if (!(yield* nearTo(d, c, 70, 54)) || !this.bind(d, c, 22)) return; this.pose(c, (g) => { g.alert = 0.5; g.look = 0.2; }); yield* hold(d, 1, (g) => { g.look = 0.6; d.wagT = 0.7; d.peer(c.x, 50, c.z); }); this.pose(c, (g, t) => { g.graze = 0.62 + 0.03 * Math.sin(t * 3); g.look = 0; c.tailV += Math.sin(t * 13) * 2; }); yield* this.touch(d, c, 24 + 21 * c.size, 0, 2.2, (g) => { g.look = 1; });
    if (!this.ok(d, c)) return; this.pose(c, (g) => { g.alert = 0.35; g.yaw = 0.2; }); yield* this.invite(d, c, 1); if (this.ok(d, c)) yield* this.circle(d, c, 58, 7); if (!this.ok(d, c)) return; d.face(c.x, c.z); Emote.pop(c, 'note'); yield* hold(d, 2, (g) => { g.sit = 1; g.mouth = 0.6; g.pant = 1; d.peer(c.x, 50, c.z); d.wagT = 1; });
  },
  /* 小鹿：玩鬼抓人 */
  *fawn(d, c) {
    if (!(yield* nearTo(d, c, 60, 60)) || !this.bind(d, c, 8)) return; this.pose(c, (g, t) => { g.alert = 0.4; g.graze = t % 1.4 < 0.5 ? 0.5 : 0; }); yield* this.invite(d, c, 2); if (!this.ok(d, c)) return; d.setFree(); d.note = '和小鹿玩你追我跑';
    yield* this.tag(d, c, (x, z) => { if (c.duty) relax(c); c.path = Nav.find(c.x, c.z, ...clear(x, z)); if (!c.path) return; c.far = 420; c.walkT = 0; c.jam = 0; c.set('play', 99); }, R.int(3, 5)); if (c.hid || !(yield* nearTo(d, c, 46, 60, 4)) || !this.bind(d, c, 6)) return; this.pose(c, (g) => { g.graze = 0.45; }); yield* this.touch(d, c, 18 + 21 * c.size, 0, 1.6, (g) => { g.look = 0.5; g.mouth = 0.5; g.pant = 1; });
  },
  /* 公鹿：互相鞠躬 */
  *stag(d, c) {
    if (!(yield* nearTo(d, c, 82, 40)) || !this.bind(d, c, 16)) return; this.pose(c, (g) => { g.alert = 0.8; }); d.face(c.x, c.z); yield* hold(d, 1.2, (g) => { g.sit = 1; d.peer(c.x, 60, c.z); d.wagT = 0.5; }); yield* hold(d, 1.4, (g) => { g.bow = 1; g.look = -0.4; d.wagT = 0.7; }); this.pose(c, (g, t) => { g.graze = 0.7; g.look = -0.3; g.yaw = Math.sin(t * 5) * 0.12; }); Emote.pop(c, 'note');
    yield* hold(d, 2, (g) => { g.sit = 1; g.tilt = 0.8; d.peer(c.x, 46, c.z); }); this.pose(c, (g) => { g.alert = 0.4; }); if (this.ok(d, c)) { d.bark(0.6); Emote.pop(d, 'heart'); yield* hold(d, 2, (g) => { g.sit = 1; g.happy = 1; d.peer(c.x, 56, c.z); d.wagT = 1; }); }
  },
  /* 狐狸：長得有點像的好朋友，互相追著跑，最後坐在一起 */
  *fox(d, c) {
    if (!(yield* nearTo(d, c, 54, 66)) || !this.bind(d, c, 9)) return; c.stay = Math.max(c.stay || 0, 40); this.pose(c, (g, t) => { g.crouch = t % 1.6 < 1 ? 0.9 : 0.2; c.tailV += Math.sin(t * 12) * 1.6; }); yield* this.invite(d, c, 2); if (!this.ok(d, c)) return; d.setFree(); d.note = '和狐狸玩你追我跑'; snd('yip', c);
    yield* this.tag(d, c, (x, z) => { if (c.duty) relax(c); c.rest = 0; c.stay = Math.max(c.stay, 20); c.go(...clear(x, z)); c.jam = 0; c.set('run', 9); }, R.int(3, 6)); if (c.hid || !(yield* nearTo(d, c, 40, 50, 5)) || !this.bind(d, c, 9)) return; this.pose(c, (g, t) => { g.graze = t < 2 ? 0.3 : 0; if (t > 2) { g.sit = 1; c.tailV += Math.sin(t * 9); } }); yield* this.touch(d, c, 33, 0.18, 1.6);
    if (!this.ok(d, c)) return; Emote.pop(c, 'note'); yield* hold(d, 3.4, (g) => { g.sit = 1; g.mouth = 0.7; g.pant = 1; d.gaze(0.7); });
  },
  /* 兔子：狗狗趴下來裝乖，兔子繞著牠跳，最後過來碰鼻子 */
  *rabbit(d, c) {
    if (!(yield* nearTo(d, c, 74, 34))) return; d.settle(); d.note = '趴著陪兔子玩'; yield* hold(d, 1.4, (g) => { g.lie = 1; d.peer(c.x, 6, c.z); }); if (c.hid || c.duty) return; const s = R.sign(), a0 = Math.atan2(c.z - d.z, c.x - d.x); c.to = null; c.thru = false; c.food = null; c.path = []; for (let i = 0; i < 8; i++) { const a = a0 + s * i * 0.8, x = d.x + Math.cos(a) * 40, z = d.z + Math.sin(a) * 40; if (Nav.ok(x, z)) c.path.push([x, z]); } if (c.path.length < 3) return; c.far = 400; c.hurry = 0; if (c.st !== 'hop') c.set('pause', 0);
    let u = 0; yield* hold(d, 9, (g) => { g.lie = 1; d.peer(c.x, c.h + 5, c.z); d.wagT = 0.8; if (c.st !== 'hop' && !c.path) u = 1; }); if (c.hid || c.duty || c.st === 'hop' && c.hurry) return; const C = Math.cos(d.a), S = Math.sin(d.a); sendTo(c, d.x + C * 27, d.z + S * 27, false); for (let t = 0; t < 5 && !c.hid && Math.hypot(c.x - d.x - C * 27, c.z - d.z - S * 27) > 9; t += d.dt) { d.g.lie = 1; d.peer(c.x, 5, c.z); yield; } if (Math.hypot(c.x - d.x, c.z - d.z) > 46 || !this.bind(d, c, 7)) return; void u;
    this.pose(c, (g, t) => { g.up = t < 2.2 ? 0.4 : 0; c.sleep = t > 0.8 && t < 2; }); yield* hold(d, 0.6, (g) => { g.lie = 1; g.graze = 0.55; }); Emote.pop(c, 'heart'); Emote.pop(d, 'heart'); d.voice('sniff', 0.5); yield* hold(d, 2.4, (g) => { g.lie = 1; g.graze = 0.6; g.happy = 1; d.wagT = 1; }); if (this.ok(d, c)) { d.setFree(); const p = spot(c, 0.3); if (p) sendTo(c, ...p, true); } yield* hold(d, 1.6, (g) => { g.lie = 1; d.peer(c.x, c.h, c.z); });
  },
  /* 松鼠：被追上樹，然後從樹上丟一顆堅果下來，正中狗狗的頭 */
  *squirrel(d, c) {
    if (c.mode === 'ground') { if (!(yield* nearTo(d, c, 60, 90))) return; d.bark(0.8); const m = squirrelTree(c); c.lim = m; c.face = R.range(0.5, 2.6); c.path = null; c.dashed = 0; c.wait = 0; c.fix.nut = 0; const [x, z] = treeFoot(m.tr, c.face); c.q = [['dash', x, z, 1], ['climb', m.p.up], ['along', R.range(0.45, 0.62)], ['sit', 14, 1]]; snd('chatter', c); }
    else { d.bark(0.5); c.wait = 0; c.fix.nut = 0; c.q = [['along', R.range(0.45, 0.62)], ['sit', 16, 1]]; } d.note = '守在松鼠的樹下'; const t0 = d.t; let on = false; while (d.t - t0 < 12 && !c.hid) { if (c.mode === 'limb' && c.q && c.q[0] && c.q[0][0] === 'sit') { on = true; break; } if (!d.path && Math.hypot(c.x - d.x, c.z - d.z) > 50) d.send(c.x, c.z + 26); if (d.path) d.walk(c.mode === 'ground' ? 104 : 60); d.peer(c.x, c.h, c.z); d.wagT = 0.9; yield; } if (!on) return;
    const q = Range.clear(c.x, c.z + 3); if (!q || Math.hypot(q[0] - c.x, q[1] - c.z) > 34) { yield* woof(d, 2, 0.8, () => d.peer(c.x, c.h, c.z)); return; } yield* to(d, q[0] - 8, q[1], 50, () => d.peer(c.x, c.h, c.z)); d.ta = 0.35; yield* hold(d, 0.7, (g) => { g.sit = 1; g.look = 1.3; }); yield* woof(d, 2, 0.8, (g) => { g.sit = 1; g.look = 1.3; }); if (c.hid || c.mode !== 'limb') return;
    c.fix.nut = 0; snd('chatter', c); const [hx, , hz] = d.mark('head'), f = { x: hx - 1, z: hz + 1, h: c.h - 2, vx: 0, vz: 0, vh: 0, k: 'nut', t: 0, wet: false, by: d }; Zoo.food.push(f); for (let t = 0; t < 3 && f.h > d.base + 31 && Zoo.food.includes(f); t += d.dt) { d.g.sit = 1; d.g.look = 1.4; yield; }
    f.vh = 62; f.vx = 26; f.vz = 12; d.jolt = 1; d.earV -= 20; d.voice('tock', 1); Emote.pop(d, 'bang'); yield* hold(d, 0.4, (g) => { g.sit = 1; g.look = -0.6; g.blink = 1; d.sleep = true; }); f.by = null; Emote.pop(c, 'note'); yield* hold(d, 0.7, (g) => { g.sit = 1; d.fix.nod = Math.sin(d.t * 27) * 0.55; g.earBack = 0.6; }); yield* hold(d, 1.3, (g) => { g.sit = 1; g.look = 1.2; g.tilt = 1; }); if (Zoo.food.includes(f)) { yield* to(d, f.x - 13, f.z, 30); d.face(f.x, f.z); yield* hold(d, 1.4, (g) => { g.graze = 1; if (R() < d.dt * 3) d.voice('sniff', 0.7); }); }
  },
  /* 刺蝟：聞一下就縮成球。狗狗趴著等，等牠自己打開 */
  *hedgehog(d, c) {
    if (!(yield* nearTo(d, c, 30, 34)) || !this.bind(d, c, 20)) return; this.pose(c, (g) => { g.graze = 0.3; }); d.face(c.x, c.z); yield* hold(d, 1.2, (g) => { g.graze = 0.95; d.wagT = 0.6; if (R() < d.dt * 3) d.voice('sniff', 0.8); }); if (!this.ok(d, c)) return; this.pose(c, (g) => { g.curl = 1; c.po.curl = Math.max(c.po.curl || 0, 0.6); }); snd('huff', c);
    Emote.pop(d, 'ask'); d.hop(56, -34); while (d.mode === 'air') yield; yield* hold(d, 1, (g) => { g.tilt = 1; d.peer(c.x, 4, c.z); }); yield* hold(d, 1, (g) => { g.paw = 0.9; g.graze = 0.4; d.peer(c.x, 4, c.z); }); d.note = '等刺蝟打開'; yield* hold(d, R.range(3, 4.5), (g, t) => { g.lie = 1; g.chin = t > 0.8 ? 1 : 0; d.peer(c.x, 3, c.z); d.wagT = 0.3; }); if (!this.ok(d, c)) return;
    this.pose(c, (g, t) => { g.graze = 0.2; g.look = 0.6; void t; }); Emote.pop(c, 'ask'); yield* hold(d, 0.9, (g) => { g.lie = 1; d.peer(c.x, 5, c.z); d.wagT = 0.9; }); yield* this.touch(d, c, 27, 0.95, 1.8);
  },
  /* 小鳥：有時候追著嚇牠們一跳，有時候讓小鳥停在背上散步 */
  *bird(d, c) {
    if (R() < 0.4) { if (!(yield* nearTo(d, c, 90, 30))) return; yield* hold(d, 0.8, (g) => { g.bow = 0.7; g.look = 0; d.peer(c.x, 4, c.z); d.wagT = 0.7; }); d.shy = true; if (d.send(c.x, c.z)) for (let t = 0; t < 1.6 && !d.walk(138, 7); t += d.dt) { for (const b of Zoo.list) if (b.kind === 'bird' && b.st === 'ground' && Math.hypot(b.x - d.x, b.z - d.z) < 60) b.fear = Math.max(b.fear, 0.9); yield; } d.shy = false; yield* woof(d, 2, 0.8, (g) => { g.look = 1; d.wagT = 1; }); yield* hold(d, 1.6, (g) => { g.mouth = 0.6; g.pant = 1; g.look = 0.9; }); return; }
    if (!(yield* nearTo(d, c, 60, 26))) return; const lie = R() < 0.5; d.settle(); yield* hold(d, 1.4, (g) => { if (lie) g.lie = 1; else g.look = 0.2; d.wagT = 0; }); if (c.hid || c.st !== 'ground' || c.duty) return; c.food = null; c.pc = { c: d, lie }; c.side = R.pick([0, 0.6, PI]); c.st = 'fly'; c.sT = 0; c.pk = 0; c.hopT = 0.4; c.glideT = 0.8; c.gl = false; c.vh = 44; c.ta = null; c.over = null; const pc = c.pc;
    for (let t = 0; t < 5 && c.pc === pc && c.st !== 'perch'; t += d.dt) { if (lie) d.g.lie = 1; d.wagT = 0; d.g.yaw = 0.3; yield; } if (c.pc !== pc) return; c.dur = 40; d.note = lie ? '背上停了一隻小鳥' : '背著小鳥散步'; yield* hold(d, 1.2, (g) => { if (lie) g.lie = 1; g.yaw = 0.9; g.look = 0.6; d.wagT = 0; g.tilt = 0.6; });
    if (lie) yield* hold(d, 6, (g) => { g.lie = 1; d.gaze(0.5); d.wagT = 0.1; g.happy = 1; }); else { const p = d.spot({ near: 170 }); if (p) yield* to(d, p[0], p[1], 21, () => { d.wagT = 0.15; }); yield* hold(d, 1.5, (g) => { g.yaw = 0.8; g.look = 0.6; }); } if (c.pc === pc) { Emote.pop(c, 'note'); c.dur = 0; } d.jolt = 0.6; yield* hold(d, 1.4, () => d.peer(c.x, c.h, c.z));
  },
  /* 青蛙：湊過去聞，被跳起來的青蛙嚇一跳 */
  *frog(d, c) {
    const [ox, oz] = Pond.out(c.x, c.z), k = 20 + Math.max(0, Pond.e(c.x, c.z)) * 90; if (!(yield* to(d, c.x + ox * k, c.z + oz * k, 40)) || c.hid || c.st !== 'sit') return; d.face(c.x, c.z); yield* hold(d, 0.6, (g) => { g.graze = 0.5; }); yield* hold(d, 1.3, (g) => { g.graze = 0.9; d.wagT = 0.6; if (R() < d.dt * 3) d.voice('sniff', 0.8); }); if (c.hid || c.st !== 'sit') return; frogJump(c, R() < 0.4 ? null : frogSpot(c, 140));
    Emote.pop(d, 'bang'); d.earV -= 14; d.hop(94, -46); while (d.mode === 'air') { d.peer(c.x, c.h, c.z); yield; } yield* hold(d, 1, (g) => { g.bow = 0.6; d.peer(c.x, c.h, c.z); }); yield* hold(d, 1.4, (g) => { g.tilt = 1; d.peer(c.x, c.h, c.z); }); d.bark(0.5); yield* hold(d, 0.8, () => { d.wagT = 1; });
  },
  /* 鴨子一家：狗狗下水慢慢游，小鴨排成一列跟在後面 */
  *duck(d, c) {
    const kid = Zoo.ducks.find((q) => q.mom === c && q.pred === c), p0 = Pond.shore(Math.atan2(c.z - Pond.cz, c.x - Pond.cx) + PI * 0.6, 22); if (!(yield* to(d, ...p0, 60))) return; d.shy = true; let i = inPond(0.42); d.note = '跟鴨子一起游泳'; if (!d.send(...i)) return; for (let t = 0; t < 9 && !d.walk(60); t += d.dt) yield; d.shy = false; if (d.mode !== 'swim') return; Emote.pop(c, 'ask'); c.quackT = 0.7; snd('quack', c, 0.6);
    try { if (kid) { kid.pred = d; d.note = '帶著小鴨游泳'; } for (let n = 0; n < 4; n++) { i = inPond(0.4); if (Math.hypot(i[0] - d.x, i[1] - d.z) < 46) continue; if (!d.send(...i)) break; for (let t = 0; t < 11 && !d.walk(19, 1.7); t += d.dt) { d.g.yaw = Math.sin(d.t * 0.8) * 0.8; if (kid && R() < d.dt * 0.12) Emote.pop(kid, 'note'); yield; } if (Weather.acc.ice > 0.3) break; } Emote.pop(d, 'heart'); } finally { if (kid && kid.pred === d) kid.pred = c; } yield* ACT.ashore(d);
  },

  /* ── 沙灘上 ── */
  /* 螃蟹：聞過頭，被夾了一下鼻子，跳開之後改用繞的 */
  *crab(d, c) {
    if (!(yield* nearTo(d, c, 24, 34))) return; d.face(c.x, c.z); c.f.hide = 0; yield* hold(d, 1.5, (g) => { g.graze = 1; d.wagT = 0.7; c.f.wait = 1; if (R() < d.dt * 3) d.voice('sniff', 0.8); }); d.voice('yelp', 0.9); Emote.pop(d, 'bang'); d.jolt = 1; d.earV -= 16; d.hop(104, -52); while (d.mode === 'air') yield; yield* hold(d, 0.8, (g) => { d.fix.nod = Math.sin(d.t * 27) * 0.55; g.earBack = 0.8; g.blink = 1; });
    yield* hold(d, 1.1, (g) => { g.tilt = 1; d.peer(c.x, c.h + 3, c.z); }); if (c.dead) return; d.note = '繞著螃蟹打轉'; yield* this.circle(d, c, 40, 5, 64); d.face(c.x, c.z); yield* woof(d, 2, 0.7, (g) => { g.bow = 1; d.wagT = 1; }); c.f.hide = 3; yield* hold(d, 1.8, (g) => { g.lie = 1; g.chin = 1; d.peer(c.x, c.h, c.z); });
  },
  /* 寄居蟹：縮回殼裡，狗狗趴著看牠慢慢探出頭 */
  *hermit(d, c) { if (!(yield* nearTo(d, c, 27, 34))) return; d.face(c.x, c.z); yield* hold(d, 1, (g) => { g.graze = 1; }); c.f.hide = 4.5; Emote.pop(d, 'ask'); yield* hold(d, 1.1, (g) => { g.tilt = 1; d.peer(c.x, c.h, c.z); }); yield* hold(d, 0.9, (g) => { g.paw = 0.8; g.graze = 0.5; }); yield* hold(d, 5, (g) => { g.lie = 1; g.chin = 1; d.peer(c.x, c.h, c.z); d.wagT = 0.5; }); Emote.pop(d, 'heart'); yield* hold(d, 1.6, (g) => { g.lie = 1; g.happy = 1; d.wagT = 1; }); },
  /* 沙灘上成群的小鳥：衝過去，整群飛起來 */
  *piper(d, c) { if (!(yield* nearTo(d, c, 110, 40))) return; yield* hold(d, 0.9, (g) => { g.bow = 0.7; d.peer(c.x, c.h, c.z); d.wagT = 0.8; }); d.shy = true; let go = 0; if (d.send(c.x, c.z)) for (let t = 0; t < 2.4 && !d.walk(142, 7); t += d.dt) { d.wagT = 1; if (!go && Math.hypot(c.x - d.x, c.z - d.z) < 70) { go = 1; Ocean.Pet.flush(); d.bark(0.9); } yield; } d.shy = false; yield* woof(d, 2, 0.8, (g) => { g.look = 1.1; d.wagT = 1; }); yield* hold(d, 2, (g) => { g.mouth = 0.8; g.pant = 1; g.look = 0.9; }); },
  /* 蒼鷺：學牠一動也不動地看海 */
  *heron(d, c) { if (!(yield* nearTo(d, c, 44, 34))) return; d.note = '陪蒼鷺看海'; d.face(d.x + 60, d.z - 30); yield* hold(d, 1, (g) => { g.sit = 1; }); yield* hold(d, 9, (g, t) => { g.sit = 1; d.wagT = 0; if (t % 4 > 2.6) { d.peer(c.x, c.h + 30, c.z); g.tilt = t > 6 ? 1 : 0; } }); d.bark(0.4); yield* hold(d, 1.5, (g) => { g.sit = 1; g.look = 0.8; }); },
  /* 停著的海鳥：叫兩聲，看牠飛走 */
  *gull(d, c) { if (!(yield* nearTo(d, c, 62, 40))) return; d.face(c.x, c.z); yield* hold(d, 0.8, (g) => { g.sit = 1; d.peer(c.x, c.h + 8, c.z); }); yield* woof(d, 3, 0.9, (g) => { d.peer(c.x, c.h + 8, c.z); d.wagT = 1; void g; }); Ocean.Pet.takeoff(c.f); yield* hold(d, 2.4, (g) => { g.look = 1.2; d.peer(c.x, c.h, c.z); g.tilt = 0.8; }); },
};
