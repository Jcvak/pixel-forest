/* ───────── 點擊與互動 ─────────
   先看游標底下是什麼（離鏡頭最近的優先），再讓人走過去做對應的事。
   點動物或點自己會冒出一個小選單；其餘東西點了就做 */

/* 素材在畫面上的位置反推回圖上的格子，確認真的點在有顏色的地方；m 是容許的誤差 */
function onSprite(p, mx, my, m = 1) {
  if (p.sy < -900 || p.gr < 0.6 || !homo(p, p.dx - swing(p), p.up - p.dy)) return null; const f = p.alt ? p.alt[CAM.ti] : p.ref, kx = HM.kx, ky = p.sq === 1 ? HM.ky : p.sq === 2 ? kx : p.sq === 3 ? kx * CAM.s : kx * CAM.up, w1 = p.sq === 1 ? HM.w1 : HM.w1 * 0.4, dX = HM.X - CAM.xc, dY = HM.Y - CAM.yc, W = MAIN_ATLAS.w;
  for (const [a, b] of m ? [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]] : [[0, 0]]) { const rx = mx + a - CAM.xc, ry = my + b - CAM.yc, den = ky + w1 * ry; if (Math.abs(den) < 1e-3) continue; const q = (dY - ry) / den, px = Math.floor((rx * (1 + w1 * q) - dX) / kx), c = p.flags & 1 ? f.ax - 1 - px : f.ax + px, r = f.ay + Math.floor(-q); if (c >= 0 && r >= 0 && c < f.w && r < f.h && MAIN_ATLAS.A[((f.v + r) * W + f.u + c) * 4 + 3]) return { up: q + p.up, px }; } return null;
}
const FLOWER_ZH = { daisy: '雛菊', cosmos: '波斯菊', butter: '毛茛', poppy: '虞美人', tulip: '鬱金香', star: '藍星花', lavender: '薰衣草', foxglove: '毛地黃', bell: '風鈴草' };
const TOUCH = { bush: 1, mush: 1, flower: 1, dandelion: 1, static: 1, stump: 1, log: 1, trunk: 1 };
const inReach = (z) => z > -575 && z < 214;

const Play = {
  who: null, naming: false, hov: null, hovT: 0, last: 0, lx: 0, ly: 0, anchor: [0, 0],
  /* ── 游標底下是什麼 ── */
  pick(mx, my) {
    let b = null, bc = null, bs = 1; const put = (z, k, o) => { if (!b || z > b.z) b = { z, k, o }; }, m = Me.c;
    for (const c of Zoo.list) { if (c.hid || c.p < 0.4 || c === m || (c.fade ?? 1) < 0.6 || c.kind === 'koi') continue; const r = 8 + CELL[c.kind][4] * c.size * c.p * 0.8, d = Math.hypot(mx - c.sx, (my - c.sy) * 1.05) / r; if (d < bs) { bs = d; bc = c; } }
    if (!bc) for (const f of Koi.fish) { if (f.away > 0 || Weather.acc.ice > 0.5) continue; proj(f.x, Pond.H - 3, f.z); const d = Math.hypot(mx - PR.x, (my - PR.y) * 1.6) / (9 + 4 * f.sz * PR.p); if (PR.p > 0 && d < bs) { bs = d; bc = f; } } if (bc) put(bc.z + 7, 'animal', bc);
    if (m && !m.hid && Math.abs(mx - m.sx) < 11 * m.p && Math.abs(my - m.sy) < lerp(28, 18, CAM.top) * m.p) put(m.z + 4, 'human', m);
    const h = Home.hit(mx, my); if (h) put(h.z, 'home', h);
    for (const a of BANDS) { if (!a.vis || a.i < 3 || a.i > 10) continue; for (const p of a.plants) {
      if (!TOUCH[p.kind] || p.sy < -900 || p.gr < 0.6 || !inReach(p.z) || Math.abs(p.sx - mx) > p.W * 0.75 * p.sk + 4 || my > p.sy + p.ref.h * p.sk + 4) continue;
      if (p.kind === 'flower' || p.kind === 'dandelion') { if (p.z > (b ? b.z : -1e9) && Math.hypot(p.sx + p.th * p.sk - mx, p.sy - (p.H - 3) * p.sk * CAM.up - my) < 3.4 + p.sk) put(p.z, p.kind, p); continue; }
      if (b && p.z <= b.z) continue; const q = onSprite(p, mx, my, p.kind === 'mush' ? 1 : 0); if (!q) continue; if (p.kind === 'trunk') { if (q.up < 84) put(p.z, 'trunk', World.trees.find((t) => t.trunk === p)); else put(p.z, 'high', p); } else if (p.kind === 'bush') put(p.z, A.berryBush.includes(p.ref) ? 'berry' : 'bush', p); else if (p.kind === 'mush') put(p.z, 'mush', p); else { const s = this.seat(p, mx); put(p.z, s ? 'seat' : 'rock', s || p); }
    } }
    return b;
  },
  /* 坐得上去的東西：樹墩、倒木，還有高度剛好的石頭 */
  seat(p, mx) { if (p.up && p.kind === 'static') return null; let d = p.kind === 'log' ? clamp((mx - p.sx) / p.sk, -30, 30) : 0, u = surfUp(p, d); if (u === null) return null; const h = hOf(p.z, u - 1); if (h < 6 || h > 27) return null; return { p, x: p.x + d / p.p0, z: p.z, h, r: p.kind === 'log' ? 12 : p.W * 0.3 / p.p0 }; },
  /* 池面、草地、天空 */
  floor(mx, my) { const W = groundAt(mx, my, Pond.H); if (W && Pond.e(W[0], W[1]) > 0.05) return { k: 'pond', x: W[0], z: W[1] }; const G = groundAt(mx, my); return !G || G[2] < 0.33 ? { k: 'sky' } : { k: 'ground', x: G[0], z: G[1] }; },
  /* 游標旁邊的小字 */
  label(h) {
    if (!h) { const f = this.floor(Mouse.sx, Mouse.sy); return f.k === 'pond' ? (Weather.acc.ice > 0.55 ? '' : '餵魚') : ''; } const o = h.o;
    switch (h.k) { case 'animal': { const r = Life.of(o); return r ? `${Life.call(r)}　${doing(o)}` : ''; } case 'human': return '你'; case 'home': return '進屋'; case 'seat': return '坐下來'; case 'berry': return '採莓果'; case 'bush': return '撥開樹叢'; case 'mush': return '摸摸蘑菇'; case 'flower': return '摘' + (FLOWER_ZH[flowerOf(o)] || '花'); case 'dandelion': return '吹蒲公英'; case 'trunk': return '搖一搖樹'; } return '';
  },

  /* ── 點一下 ── */
  click() {
    const mx = Mouse.sx, my = Mouse.sy, t = performance.now(), twice = t - this.last < 380 && Math.hypot(mx - this.lx, my - this.ly) < 12; this.last = t; this.lx = mx; this.ly = my; if (Me.inside) return Room.click(mx, my, twice); if (this.who) this.close(); const h = this.pick(mx, my), o = h && h.o;
    switch (h && h.k) {
      case 'animal': return this.open(o); case 'human': return this.open(o); case 'home': return this.goHome(); case 'seat': return Me.sitOn(o); case 'berry': return Me.pickBerry(o); case 'bush': return Me.partBush(o); case 'mush': return Me.touchMush(o); case 'flower': return Me.pickFlower(o); case 'dandelion': return Me.blow(o); case 'trunk': return Me.shakeTree(o);
      case 'rock': { const at = Me.beside(o.x, o.z, o.W * 0.42 / o.p0 + 9, 0.9); return Me.walkTo(at[0], at[1], twice); }
    }
    // 樹冠：搖一搖葉子；從高處往下看時，人也會走到那棵樹底下
    let hit = 0; for (const b of BANDS) { if (!b.vis || b.i < 3 || b.i > 10) continue; for (const p of b.plants) if (p.kind === 'cluster' && p.sy > -900 && p.sk < 2.4 && Math.abs(p.sx - mx) < p.ref.w * 0.42 * p.sk && Math.abs(p.sy - my) < p.ref.h * 0.55 * p.sk) { rustle(p, 0.9); if (++hit < 4) for (let i = 0; i < 2; i++) dropLeaf(p.x + R.range(-0.4, 0.4) * p.W / p.p0, hOf(p.z, p.up - 6), p.z + 2, R.int(0, 3)); } }
    const f = this.floor(mx, my); if (hit) { const a = airAt(mx, my, 0.85); snd('rustle', { x: a[0], z: a[2] }, 0.8); for (const c of Zoo.list) if (c.kind === 'bird' && !c.hid && Math.hypot(c.sx - mx, c.sy - my) < 60) c.fear = 1.2; if (CAM.e < 0.3 && (f.k === 'sky' || f.z < -290)) return; }
    if (f.k === 'pond' && Weather.acc.ice < 0.55) return Me.feedPond(f.x, f.z); if (f.k !== 'sky') return Me.walkTo(f.x, f.z, twice);
    for (const p of [0.7, 0.9, 1.1, 1.3]) { const [x, , z] = airAt(mx, my, p); World.kicks.push({ x: x - 24, z, r: 70, s: 3, v: -9 }, { x: x + 24, z, r: 70, s: 3, v: 9 }); }
  },
  /* 走上平台、開門、進屋 */
  goHome() { const D = Home.dx; Me.run([Me.go(D, 20), Me.go(D, 1, { raw: 1, keep: 1 }), Me.act(0.9, { reach: 1 }, { face: [D, -30], hand: [D + 6, Home.floor(D, 0) + 25, Home.z1 + 1], at: 0.4, start: () => { Me.mark = null; }, do: () => { Home.doorTo = 1; snd('door', { x: D, z: -10 }, 1); } }), Me.go(D, -11, { raw: 1, keep: 1 }), Me.act(0.1, {}, { end: () => Room.enter() })], { x: D, z: 12 }); },

  /* ── 小選單 ── */
  still: (c) => ['deer', 'stag', 'fox', 'rabbit', 'hedgehog', 'frog', 'owl'].includes(c.kind) || (c.kind === 'squirrel' && c.mode === 'ground'),
  open(c) {
    this.who = c; const m = Me.c, el = $('bubble'), box = $('bub-b'), r = Life.of(c); box.textContent = ''; const add = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => { this.close(true); fn(); }); box.append(b); };
    if (c === m && Me.inside) Room.menu(add); else if (c === m) { if (Me.seat) add('站起來', () => Me.stop()); else add('坐下', () => Me.sitHere()); add('吹口哨', () => Me.whistle()); add('撒種子', () => Me.scatter()); add('揮揮手', () => Me.wave()); }
    else {
      if (!c.duty && c.st !== 'flee' && this.still(c)) { c.duty = { k: 'wait', o: m, t: 0, max: 40 }; c.path = null; c.food = null; } c.earV = 9; const k = c.kind;
      if (['deer', 'stag', 'fox', 'rabbit', 'hedgehog'].includes(k) || (k === 'squirrel' && c.mode === 'ground')) add('摸摸', () => this.pet(c)); if (k === 'squirrel' && c.mode !== 'ground') add('叫牠下來', () => { Me.run([Me.act(1.2, { wave: 1 }, { at: 0.1, do: () => { snd('whistle', m); comeTo(c, m); } })]); }); if (k === 'frog') add('學蛙叫', () => this.greet(c)); if (k === 'owl') add('打招呼', () => this.greet(c)); if (k !== 'frog' && k !== 'owl') add('餵食', () => this.feed(c)); if (r) { add(r.n ? '改名字' : '取名字', () => this.name(c)); add('族譜', () => { this.free(c); Folk.show(r.id); }); }
    }
    el.hidden = false; this.fill(); this.place(); if (this.byKey) box.firstChild?.focus();
  },
  /* 在選單裡直接打名字：打字的時候選單停在原地，動物也多等一會兒 */
  name(c) {
    const r = Life.of(c), box = $('bub-b'); if (!r || c.dead) return; this.who = c; box.replaceChildren(nick(r, (ok) => { if (!this.naming) return; this.naming = false; if (this.who === c) this.open(c); if (ok) Folk.again(); }, true)); $('bubble').hidden = false; this.fill(); this.place(); this.naming = true; box.querySelector('input').focus({ preventScroll: true });
  },
  fill() {
    const c = this.who; if (!c) return; const r = Life.of(c), n = $('bub-n'), s = $('bub-s'), H = $('bub-h'); if (c === Me.c) { n.textContent = '你'; const b = Me.bag, t = [['berry', '莓果'], ['flower', '花']].filter(([k]) => b[k]).map(([k, z]) => `${z} ${b[k]}`).join('、'); s.textContent = t ? `口袋裡有${t}` : Me.doing(); H.hidden = true; return; }
    if (!r) return; n.textContent = `${Life.call(r)} ${r.s === 'f' ? '♀' : '♂'}`; s.textContent = `${r.n ? Life.species(r) + '，' : ''}${ageText(Life.age(r))}，${doing(c)}`; H.hidden = false; hearts(H, r.bond);
  },
  free(c) { if (c && c.duty && c.duty.k === 'wait') relax(c); },
  close(keep) { const c = this.who; if (!c) return; this.who = null; this.naming = false; $('bubble').hidden = true; if (!keep) this.free(c); },
  /* 選單跟著對方的頭頂走，不超出畫面 */
  place() {
    const c = this.who, el = $('bubble'), k = VIEW.S / VIEW.k; if (!c) return; let x, y; if (c.kind === 'koi' && c.cell && !c.go) { proj(c.x, Pond.H + 6, c.z); x = PR.x; y = PR.y; } else if (Me.inside && c === Me.c) [x, y] = Room.headAt(); else { const q = c.cell.P.head, s = c.size; proj(c.x + (c.kind === 'human' ? 0 : q[0] * s * 0.5), c.h + q[1] * s + 9, c.z); x = PR.x; y = PR.y; }
    const m = Me.c, w = el.offsetWidth, h = el.offsetHeight; if (c !== m && !Me.inside && gap2(c, m) < 80) { proj(m.x, m.h + m.cell.P.head[1] + 9, m.z); if (Math.abs(PR.x - x) * k < w / 2 + 16) y = Math.min(y, PR.y); } // 小動物的選單別蓋住旁邊的人
    const X = clamp(x * k - w / 2, Math.min(Folk.edge() + 8, innerWidth - w - 8), innerWidth - w - 8); let Y = y * k - h - 10; if (Y < 8) Y = Math.min(innerHeight - h - 90, (y + 46) * k); el.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px)`;
  },
  tick(dt) {
    const c = this.who; if (c && this.naming) { Cam.userT = Math.max(Cam.userT, 5); if (c.duty && c.duty.k === 'wait') c.duty.t = 0; if (c.dead) this.close(); } else if (c) { Cam.userT = Math.max(Cam.userT, 5); if ((c.hid && !(Me.inside && c === Me.c)) || c.dead || (!Me.inside && c !== Me.c && c.sx !== undefined && c.kind !== 'koi' && (c.sx < -20 || c.sx > VIEW.W + 20))) this.close(); else { this.place(); if ((this.fT = (this.fT || 0) - dt) < 0) { this.fT = 0.4; this.fill(); } } }
    // 指到東西時，在游標旁寫出名字或會發生的事
    this.hovT -= dt; const tag = $('tag'); if (!Mouse.on || Mouse.down || Cam.drag || Cam.intro || Mouse.touch || UI.hidden || this.off) { if (this.hov !== null) { this.hov = null; this.hot = null; tag.classList.remove('on'); } return; } if (this.hovT > 0) { if (this.hov) this.lead(tag); return; } this.hovT = 0.08; if (Mouse.speed > 900) return;
    let s = ''; if (Me.inside) s = Room.label(Mouse.sx, Mouse.sy); else { const h = this.pick(Mouse.sx, Mouse.sy); this.hot = h && h.k === 'animal' ? h.o : null; s = this.who ? '' : this.label(h); } if (s !== this.hov) { this.hov = s; if (s) tag.textContent = s; tag.classList.toggle('on', !!s); } if (s) this.lead(tag);
  },
  lead(tag) { const w = tag.offsetWidth, x = Mouse.x + 26, y = Mouse.y + 20; tag.style.transform = `translate(${Math.round(x + w > innerWidth - 8 ? Mouse.x - w - 10 : x)}px,${Math.round(Math.min(y, innerHeight - 40))}px)`; },
  bag(k) { const n = Me.bag[k]; Me.holdT = 2.2; UI.toast(k === 'berry' ? `採到莓果，口袋裡有 ${n} 顆，可以拿去餵動物` : `摘了一朵花，帶回小屋插進花瓶（${n} 朵）`, 2.6); },

  /* ── 和動物互動 ── */
  /* 走到牠面前。牠會先停下來等人 */
  approach(c, extra) { return { k: 'go', who: c, extra, x: c.x, z: c.z }; },
  pet(c) {
    const m = Me.c, big = c.kind === 'deer' || c.kind === 'stag', r = Life.of(c), wait = () => { c.duty = { k: 'wait', o: m, t: 0, max: 45 }; }; wait(); c.path = null; let n = 0;
    Me.run([this.approach(c, big ? 8 : 12), Me.act(3.2, { kneel: big ? 0 : 1, reach: 1, pet: 1 }, { face: c, hand: () => { const s = big ? 34 : 20, d = (q) => Math.hypot(q[0] - m.x, q[1] - s, q[2] - m.z), a = c.mark('head'), b = c.mark('back'), q = d(a) < d(b) + 4 ? a : b; return [q[0], q[1] + 1.5 * c.size, q[2]]; }, start: () => { c.duty = { k: 'pet', o: m, t: 0, max: 4.4 }; }, tick: () => { c.duty && (c.duty.t = Math.min(c.duty.t, 3)); }, at: 0.25, do: () => { const fresh = !r || Life.yr - (r.touch ?? -9) > 0.08; if (r) r.touch = Life.yr; Life.love(c, fresh ? 9 : 2); snd('purr', c, c.kind); for (let i = 0; i < 3; i++) later(i * 0.55, () => { if (c.duty && c.duty.k === 'pet') Emote.pop(c, n++ ? 'heart' : fresh ? 'heart' : 'note'); }); }, end: () => { if (c.duty) relax(c); }, quit: () => { if (c.duty) relax(c); } })], { x: c.x, z: c.z });
  },
  feed(c) {
    const m = Me.c, k = c.kind; if (k === 'duck' || k === 'koi') return Me.feedPond(c.x, c.z); const like = { deer: 'berry', stag: 'berry', fox: 'berry', rabbit: 'berry', hedgehog: 'berry', squirrel: 'nut', bird: 'seed' }[k], sweet = like === 'berry' && Me.bag.berry > 0;
    if (this.still(c)) { c.duty = { k: 'wait', o: m, t: 0, max: 45 }; c.path = null; }
    const step = this.still(c) ? this.approach(c, 34) : null, throwIt = Me.act(1.2, { reach: 1, kneel: k === 'deer' || k === 'stag' ? 0 : 1 }, { face: c, at: 0.4, do: () => {
      const a = Math.atan2(c.z - m.z, c.x - m.x), d = this.still(c) ? 20 : 24, [x, z] = clear(m.x + Math.cos(a) * d, m.z + Math.sin(a) * d); Me.toss(x, z, sweet ? 2 : 3, like === 'berry' && !sweet ? 'seed' : like); if (sweet) Me.bag.berry = Math.max(0, Me.bag.berry - 2); for (const f of Zoo.food.slice(sweet ? -2 : -3)) f.sweet = sweet; later(0.75, () => { const f = Zoo.food.filter((q) => q.me && !q.by && Math.hypot(q.x - x, q.z - z) < 30); treat(c, f[0]); });
    }, quit: () => this.free(c) }); Me.run([...(step ? [step] : []), throwIt, Me.act(0.8, { kneel: 1 })], step ? { x: c.x, z: c.z } : null);
  },
  greet(c) {
    const m = Me.c, frog = c.kind === 'frog', at = frog ? Pond.shore(Math.atan2((c.z - Pond.cz) / Pond.rz, (c.x - Pond.cx) / Pond.rx), 14) : clear(c.x + 20, c.z + 34); if (frog) c.duty = { k: 'wait', o: m, t: 0, max: 30 };
    Me.run([Me.go(...clear(...at)), Me.act(1.7, frog ? { kneel: 1 } : { wave: 1 }, { face: c, at: 0.25, do: () => { Emote.pop(m, 'note'); if (frog) snd('frog', m, 2); else snd('whistle', m); later(0.9, () => { if (c.duty) relax(c); if (frog) { c.set('sit', 5); c.cr = snd('frog', c, c.i) || 0.9; } else { c.fear = 1.4; c.hoot = 2.2; snd('owl', c); } Emote.pop(c, 'note'); Life.love(c, 5); }); }, quit: () => { if (c.duty) relax(c); } })], { x: at[0], z: at[1] });
  },
};
/* 讓某隻動物過去吃指定的那一份 */
function treat(c, f) {
  if (!f || c.dead) { Play.free(c); return; } const k = c.kind; if (c.duty) relax(c); if (c.hid) return; c.sleep = false; c.leave = 0;
  if (k === 'rabbit') { toFood(c, f, 9); c.set('pause', 0); } else if (k === 'deer' || k === 'stag') { toFood(c, f, 27); c.drinkAt = undefined; c.rest = 0; c.set('walk'); } else if (k === 'fox') { toFood(c, f, 13); c.stay = Math.max(c.stay || 0, 24); c.set('walk'); } else if (k === 'hedgehog') { toFood(c, f, 9); c.set('walk'); }
  else if (k === 'squirrel') { f.by = c; const d = gap2(f, c) || 1, u = Math.max(0, 1 - 6 / d), go = ['dash', lerp(c.x, f.x, u), lerp(c.z, f.z, u)]; c.path = null; c.dashed = 0; c.wait = 0; c.q = [...(c.mode === 'limb' ? [['along', 0.06], ['climb', 0]] : c.mode === 'trunk' ? [['climb', 0]] : []), go, ['take', f], ['sit', 4.5, 1]]; }
  else if (k === 'bird') { const a = R() * TAU, [x, z] = clear(f.x + Math.cos(a) * 9, f.z + Math.sin(a) * 9); if (c.pc && c.pc.lim) c.pc.lim.p.om -= 9; c.pc = null; c.over = null; c.food = f; f.by = c; c.tx = x; c.tz = z; c.th = 0; c.set('fly'); c.glideT = 0.8; c.gl = false; c.vh = 40; c.ta = null; }
}
/* 五顆小愛心：和人的感情 */
function hearts(cv, bond) { const W = 5 * 8, k = clamp(bond / 20, 0, 5); if (cv.dataset.k === String(Math.round(k * 4))) return; cv.dataset.k = Math.round(k * 4); cv.width = W; cv.height = 7; cv.setAttribute('aria-label', `感情 ${Math.floor(k)} 顆心，最多 5 顆`); const g = cv.getContext('2d'), M0 = ['.kk.kk.', 'krrkrrk', 'krrrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...']; for (let i = 0; i < 5; i++) M0.forEach((q, y) => [...q].forEach((ch, x) => { if (ch === '.') return; const on = k >= i + 1 || (k > i && x / 7 < k - i); g.fillStyle = ch === 'k' ? (on ? '#7a2034' : '#3b5a52') : on ? (y < 3 && x < 3 ? '#ffb0a6' : '#ee5a68') : '#1b332e'; g.fillRect(i * 8 + x, y, 1, 1); })); }
