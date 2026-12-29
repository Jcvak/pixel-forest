/* ───────── 點擊與互動 ─────────
   先看游標底下是什麼（離鏡頭最近的優先），再直接做對應的事。
   點動物會冒出一個小選單；其餘東西點了就有反應 */

/* 採到的東西：莓果可以餵動物，花可以插進小屋的花瓶 */
const Bag = { berry: 0, flower: 0 };

/* 素材在畫面上的位置反推回圖上的格子，確認真的點在有顏色的地方；m 是容許的誤差 */
function onSprite(p, mx, my, m = 1) {
  if (p.sy < -900 || p.gr < 0.6 || !homo(p, p.dx, p.up - p.dy)) return null; const f = p.alt ? p.alt[CAM.ti] : p.ref, kx = HM.kx, ky = p.sq === 1 ? HM.ky : p.sq === 2 ? kx : p.sq === 3 ? kx * CAM.s : kx * CAM.up, w1 = p.sq === 1 ? HM.w1 : HM.w1 * 0.4, dX = HM.X - CAM.xc, dY = HM.Y - CAM.yc, W = MAIN_ATLAS.w;
  for (const [a, b] of m ? [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]] : [[0, 0]]) { const rx = mx + a - CAM.xc, ry = my + b - CAM.yc, den = ky + w1 * ry; if (Math.abs(den) < 1e-3) continue; const q = (dY - ry) / den, px = Math.floor((rx * (1 + w1 * q) - dX) / kx), c = p.flags & 1 ? f.ax - 1 - px : f.ax + px, r = f.ay + Math.floor(-q); if (c >= 0 && r >= 0 && c < f.w && r < f.h && MAIN_ATLAS.A[((f.v + r) * W + f.u + c) * 4 + 3]) return { up: q + p.up, px }; } return null;
}
/* 針葉樹是立體的，沒有圖可以反推：沿著樹幹一層層找，看游標落不落在哪一層枝條的範圍裡 */
function onPine(p, mx, my) {
  if (p.sy < -900 || Math.abs(mx - p.sx) > p.W * p.sk) return false;
  for (const [ty, , W] of p.ref.tiers) { proj(p.x, hOf(p.z, p.ref.ay - ty), p.z); const r = W * PR.p / p.p0; if (PR.p > 0 && ((mx - PR.x) / r) ** 2 + ((my - PR.y - r * 0.2 * CAM.c) / (r * (CAM.s + 0.2) + 1)) ** 2 < 0.9) return true; } return false;
}
const FLOWER_ZH = { daisy: '雛菊', cosmos: '波斯菊', butter: '毛茛', poppy: '虞美人', tulip: '鬱金香', star: '藍星花', lavender: '薰衣草', foxglove: '毛地黃', bell: '風鈴草' };
const TOUCH = { bush: 1, mush: 1, flower: 1, dandelion: 1, static: 1, stump: 1, log: 1, trunk: 1 };
const inReach = (z) => z > -575 && z < 214;

const Play = {
  who: null, naming: false, hov: null, hovT: 0,
  /* ── 游標底下是什麼 ── */
  pick(mx, my) {
    let b = null, bc = null, bs = 1; const put = (z, k, o) => { if (!b || z > b.z) b = { z, k, o }; };
    for (const c of Zoo.list) { if (c.hid || c.p < 0.4 || (c.fade ?? 1) < 0.6 || c.kind === 'koi') continue; const r = 8 + CELL[c.kind][4] * c.size * c.p * 0.8, d = Math.hypot(mx - c.sx, (my - c.sy) * 1.05) / r * (c === Dog ? 0.7 : 1); if (d < bs) { bs = d; bc = c; } }
    if (!bc) for (const f of Koi.fish) { if (f.away > 0 || Weather.acc.ice > 0.5) continue; proj(f.x, Pond.H - 3, f.z); const d = Math.hypot(mx - PR.x, (my - PR.y) * 1.6) / (9 + 4 * f.sz * PR.p); if (PR.p > 0 && d < bs) { bs = d; bc = f; } } if (bc) put(bc.z + 7, 'animal', bc);
    const h = Home.hit(mx, my); if (h) put(h.z, 'home', h); for (const p of Conifer.list) if (inReach(p.z) && (!b || p.z > b.z) && onPine(p, mx, my)) put(p.z, 'pine', p);
    for (const a of BANDS) { if (!a.vis || a.i < 3 || a.i > 10) continue; for (const p of a.plants) {
      if (!TOUCH[p.kind] || p.sy < -900 || p.gr < 0.6 || !inReach(p.z) || Math.abs(p.sx - mx) > p.W * 0.75 * p.sk + 4 || my > p.sy + p.ref.h * p.sk + 4) continue;
      if (p.kind === 'flower' || p.kind === 'dandelion') { if (p.z > (b ? b.z : -1e9) && Math.hypot(p.sx + p.th * p.sk - mx, p.sy - (p.H - 3) * p.sk * CAM.up - my) < 3.4 + p.sk) put(p.z, p.kind, p); continue; }
      if (b && p.z <= b.z) continue; const q = onSprite(p, mx, my, p.kind === 'mush' ? 1 : 0); if (!q) continue; if (p.kind === 'trunk') { if (q.up < 84) put(p.z, 'trunk', World.trees.find((t) => t.trunk === p)); else put(p.z, 'high', p); } else if (p.kind === 'bush') put(p.z, A.berryBush.includes(p.ref) ? 'berry' : 'bush', p); else put(p.z, p.kind === 'mush' ? 'mush' : 'rock', p);
    } }
    return b;
  },
  /* 池面、草地、天空 */
  floor(mx, my) { const W = groundAt(mx, my, Pond.H); if (W && Pond.e(W[0], W[1]) > 0.05) return { k: 'pond', x: W[0], z: W[1] }; const G = groundAt(mx, my); return !G || G[2] < 0.33 ? { k: 'sky' } : { k: 'ground', x: G[0], z: G[1] }; },
  /* 游標旁邊的小字 */
  label(h) {
    if (!h) { const f = this.floor(Mouse.sx, Mouse.sy); return f.k === 'pond' && Weather.acc.ice < 0.55 && Dog ? `叫${Dog.call}去游泳` : ''; } const o = h.o;
    switch (h.k) { case 'animal': { if (o === Dog) return `${Dog.call}　${Dog.saying()}`; const r = Life.of(o); return r ? `${Life.call(r)}　${doing(o)}` : ''; } case 'home': return '進屋'; case 'berry': return '採莓果'; case 'bush': return '撥開樹叢'; case 'mush': return '摸摸蘑菇'; case 'flower': return '摘' + (FLOWER_ZH[flowerOf(o)] || '花'); case 'dandelion': return '吹蒲公英'; case 'trunk': case 'pine': return '搖一搖樹'; } return '';
  },

  /* ── 點一下 ── */
  click() {
    const mx = Mouse.sx, my = Mouse.sy; if (Room.on) return Room.click(mx, my); if (!Prefs.v.met) UI.usedTap(); if (this.who) this.close(); const h = this.pick(mx, my), o = h && h.o;
    if (Dog && o && !Mouse.shift && h.k !== 'animal' && h.k !== 'home' && o.z > -230) Dog.order(o.x, o.z + 14); // 點花草樹木：狗狗也會跑過去看
    switch (h && h.k) { case 'animal': return this.open(o); case 'home': return this.goHome(); case 'berry': return this.berry(o); case 'bush': return this.part(o); case 'mush': return this.mush(o); case 'flower': return this.flower(o); case 'dandelion': return this.blow(o); case 'trunk': return this.shake(o); case 'pine': return this.fir(o); }
    // 樹冠：搖一搖葉子
    let hit = 0; for (const b of BANDS) { if (!b.vis || b.i < 3 || b.i > 10) continue; for (const p of b.plants) if (p.kind === 'cluster' && p.sy > -900 && p.sk < 2.4 && Math.abs(p.sx - mx) < p.ref.w * 0.42 * p.sk && Math.abs(p.sy - my) < p.ref.h * 0.55 * p.sk) { rustle(p, 0.9); if (++hit < 4) for (let i = 0; i < 2; i++) dropLeaf(p.x + R.range(-0.4, 0.4) * p.W / p.p0, hOf(p.z, p.up - 6), p.z + 2, R.int(0, 3)); } }
    const f = this.floor(mx, my), far = f.k === 'sky' || f.z < -290; if (hit && (far || hit > 1 || CAM.e > 0.3)) { const a = far ? airAt(mx, my, 0.85) : [f.x, 90, f.z]; snd('rustle', { x: a[0], z: a[2] }, 1); for (const c of Zoo.list) if (c.kind === 'bird' && !c.hid && Math.hypot(c.sx - mx, c.sy - my) < 70) c.fear = 1.2; if (!far && Dog) Dog.order(f.x, f.z); return; }
    if (f.k !== 'sky') { if (Mouse.shift || !Dog) return Zoo.toss(f.x, f.z); return Dog.order(f.x, f.z); } // 叫狗狗過去；按著 Shift 才是撒一把種子，或把麵包屑撒進池裡
    for (const p of [0.7, 0.9, 1.1, 1.3]) { const [x, , z] = airAt(mx, my, p); World.kicks.push({ x: x - 24, z, r: 70, s: 3, v: -9 }, { x: x + 24, z, r: 70, s: 3, v: 9 }); }
  },
  /* 門打開，走進小屋 */
  goHome() { Home.doorTo = 1; snd('door', Home.out, 1); Room.enter(); },

  /* ── 花草樹木 ── */
  flower(p) {
    if (p.tl === 9) return; const tl = p.tl, x = p.x, z = p.z; p.tl = 9; p.gr = 0; later(80, () => { p.tl = tl; }); Bag.flower++; snd('pluck', p); for (let i = 0; i < 7; i++) bit(x + R.range(-2, 2), hOf(z, p.H * 0.8), z, R.range(-14, 14), R.range(6, 26), R.range(-10, 10), { life: R.range(0.7, 1.2), g: 50, c: [1, 0.86, 0.9], a: 0.9, wind: 20 }); UI.toast(`摘了一朵${FLOWER_ZH[flowerOf(p)] || '花'}，可以插進小屋的花瓶（${Bag.flower} 朵）`, 2.6);
  },
  mush(p) { p.om += 60; p.puff = 2.2; const glow = World.glows.includes(p); snd('chime', 0); for (let i = 0; i < 14; i++) bit(p.x + R.range(-4, 4), 7, p.z + R.range(-3, 3), R.range(-9, 9), R.range(6, 24), R.range(-9, 9), { life: R.range(1.2, 2.6), g: -5, type: 1, s: 2, c: glow ? [0.4, 0.98, 0.86] : [1, 0.86, 0.66], a: 0.7, add: 1, wind: 20, drag: 0.8 }); },
  berry(p) { rustle(p, 0.7); snd('rustle', p, 0.6); Bag.berry += 3; UI.toast(`採到莓果，現在有 ${Bag.berry} 顆，餵動物時會拿出來`, 2.6); },
  /* 撥開樹叢：躲在裡面的兔子會探出頭 */
  part(p) { rustle(p, 1); snd('rustle', p, 0.8); let n = 0; for (const c of Zoo.list) if (c.kind === 'rabbit' && c.hid && c.bush && c.bush.p === p) { c.gone = 0; c.want = true; n++; } if (!n && R() < 0.5) for (let i = 0; i < 2; i++) dropLeaf(p.x + R.range(-10, 10), R.range(14, 26), p.z + 4, R.int(0, 3), R.range(-20, 20)); },
  /* 蒲公英順著風飛走 */
  blow(p) { const s = (Wind.now || 0.1) < 0 ? -1 : 1; snd('huff', p); p.om += 40 * s; for (const q of World.flowers) if (q.kind === 'dandelion' && Math.hypot(q.x - p.x, q.z - p.z) < 26) { q.puff = 1; for (let i = 0; i < 5; i++) spawnSeed(q.x + q.th / q.p0, q.H * 0.85 / q.p0, q.z, s * R.range(20, 60), R.range(8, 26)); } },
  /* 搖一搖樹：葉子和堅果掉下來，停在上面的鳥會飛走 */
  shake(t) {
    const r = trunkR(t, 4) + 12; snd('thump', t, false); snd('rustle', t, 1); let n = 0; for (const p of t.parts || []) if (p.kind === 'cluster') { rustle(p, 0.9); if (n++ < 6) dropLeaf(p.x + R.range(-0.3, 0.3) * p.W / p.p0, hOf(p.z, p.up - 6), p.z + 2, R.int(0, 3)); }
    for (let i = 0; i < 3; i++) later(R.range(0.3, 1.1), () => { const a = R.range(0.2, 2.9), d = r + R.range(2, 22); if (Zoo.food.length < 26) Zoo.food.push({ x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, h: R.range(90, 130), vx: 0, vz: 0, vh: 0, k: 'nut', t: 0, wet: false, by: null }); }); for (const c of Zoo.list) if (c.kind === 'bird' && !c.hid && Math.hypot(c.x - t.x, c.z - t.z) < 90) c.fear = 1.2;
  },

  /* 搖針葉樹：枝條抖動，毬果掉在樹下；積了雪就整片抖落 */
  fir(p) {
    rustle(p, 0.6); p.puff = 1.6; snd('thump', p, false); snd('rustle', p, 1); const T = p.ref.tiers, snow = Weather.acc.cover > 0.4;
    for (let i = 0; i < (snow ? 60 : 12); i++) { const [ty, , W] = R.pick(T), a = R() * TAU, d = W / p.p0 * R.range(0.5, 1); bit(p.x + Math.cos(a) * d, Math.max(1, hOf(p.z, p.ref.ay - ty) - d * 0.35), p.z + Math.sin(a) * d, R.range(-7, 7), R.range(-6, 4), R.range(-7, 7), snow ? { life: R.range(0.9, 1.7), g: 80, c: [0.95, 0.98, 1], a: 0.85, s: R.pick([0.5, 1]) } : { life: R.range(1.2, 2.2), g: 26, c: [0.34, 0.56, 0.28], a: 0.9, drag: 0.7, wind: 16 }); }
    for (let i = 0; i < 3; i++) later(R.range(0.3, 1), () => { const a = R.range(0.1, 3), d = R.range(26, 62) / p.p0; if (Zoo.food.length < 26) Zoo.food.push({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, h: R.range(50, 90), vx: 0, vz: 0, vh: 0, k: 'nut', t: 0, wet: false, by: null }); });
  },

  /* ── 小選單 ── */
  still: (c) => ['deer', 'stag', 'fox', 'rabbit', 'hedgehog', 'frog', 'owl'].includes(c.kind) || (c.kind === 'squirrel' && c.mode === 'ground'),
  /* 停下來，側著身子朝這邊看 */
  hold(c, max = 40) { c.duty = { k: 'wait', o: { x: c.x + (Math.cos(c.a) >= 0 ? 160 : -160), z: c.z + 110 }, t: 0, max }; c.path = null; c.food = null; },
  open(c) {
    if (c === Dog) return this.dog(); this.who = c; const el = $('bubble'), box = $('bub-b'), r = Life.of(c), k = c.kind; box.textContent = ''; const add = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => { this.close(true); fn(); }); box.append(b); };
    if (!c.duty && c.st !== 'flee' && this.still(c)) this.hold(c); c.earV = 9;
    if (['deer', 'stag', 'fox', 'rabbit', 'hedgehog'].includes(k) || (k === 'squirrel' && c.mode === 'ground')) add('摸摸', () => this.pet(c)); if (k === 'squirrel' && c.mode !== 'ground') add('叫牠下來', () => this.down(c)); if (k === 'frog') add('學蛙叫', () => this.greet(c)); if (k === 'owl') add('打招呼', () => this.greet(c)); if (k !== 'frog' && k !== 'owl') add('餵食', () => this.feed(c)); if (r) { add(r.n ? '改名字' : '取名字', () => this.name(c)); add('族譜', () => { this.free(c); Folk.show(r.id); }); }
    el.hidden = false; this.fill(); this.place(); if (this.byKey) box.firstChild?.focus();
  },
  /* 狗狗的選單 */
  dog() {
    const d = Dog, el = $('bubble'), box = $('bub-b'); this.who = d; box.textContent = ''; const add = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => { this.close(true); fn(); }); box.append(b); };
    d.begin('heed'); add('摸摸', () => d.pet()); add('餵點心', () => d.feed()); add('丟球', () => d.throwBall()); add(d.follow ? '不跟了' : '跟著牠', () => { d.follow = !d.follow; d.begin('idle'); }); add(d.n ? '改名字' : '取名字', () => this.name(d));
    el.hidden = false; this.fill(); this.place(); if (this.byKey) box.firstChild?.focus();
  },
  /* 在選單裡直接打名字：打字的時候選單停在原地，動物也多等一會兒 */
  name(c) {
    const r = c === Dog ? c : Life.of(c), box = $('bub-b'); if (!r || c.dead) return; this.who = c; box.replaceChildren(nick(r, (ok) => { if (!this.naming) return; this.naming = false; if (this.who === c) this.open(c); if (ok) Folk.again(); }, true)); $('bubble').hidden = false; this.fill(); this.place(); this.naming = true; box.querySelector('input').focus({ preventScroll: true });
  },
  fill() {
    const c = this.who; if (!c) return; const r = Life.of(c), H = $('bub-h'); if (c === Dog) { $('bub-n').textContent = c.call; $('bub-s').textContent = `${c.feel()}，${c.st === 'heed' ? '看著你' : c.saying()}`; H.hidden = false; hearts(H, c.bond); return; } if (!r) return; $('bub-n').textContent = `${Life.call(r)} ${r.s === 'f' ? '♀' : '♂'}`; $('bub-s').textContent = `${r.n ? Life.species(r) + '，' : ''}${ageText(Life.age(r))}，${doing(c)}`; H.hidden = false; hearts(H, r.bond);
  },
  free(c) { if (c === Dog) { if (c.st === 'heed') c.begin('sit'); return; } if (c && c.duty && c.duty.k === 'wait') relax(c); },
  close(keep) { const c = this.who; if (!c) return; this.who = null; this.naming = false; $('bubble').hidden = true; if (!keep) this.free(c); },
  /* 選單跟著對方的頭頂走，不超出畫面 */
  place() {
    const c = this.who, el = $('bubble'), k = VIEW.S / VIEW.k; if (!c) return; if (c.kind === 'koi' && c.cell && !c.go) proj(c.x, Pond.H + 6, c.z); else { const q = c.cell.P.head, s = c.size; if (c === Dog) { const m = petProj(c.x + q[0] * 0.5, c.h + q[1] + 9, c.z); PR.x = m.x; PR.y = m.y; } else proj(c.x + q[0] * s * 0.5, c.h + q[1] * s + 9, c.z); }
    const x = PR.x, y = PR.y, w = el.offsetWidth, h = el.offsetHeight, X = clamp(x * k - w / 2, Math.min(Folk.edge() + 8, innerWidth - w - 8), innerWidth - w - 8); let Y = y * k - h - 10; if (Y < 8) Y = Math.min(innerHeight - h - 90, (y + 46) * k); el.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px)`;
  },
  tick(dt) {
    const c = this.who; if (c && this.naming) { Cam.userT = Math.max(Cam.userT, 5); if (c.duty && c.duty.k === 'wait') c.duty.t = 0; if (c.dead) this.close(); } else if (c) { Cam.userT = Math.max(Cam.userT, 5); if (c.hid || c.dead || (c.sx !== undefined && c.kind !== 'koi' && (c.sx < -20 || c.sx > VIEW.W + 20))) this.close(); else { this.place(); if ((this.fT = (this.fT || 0) - dt) < 0) { this.fT = 0.4; this.fill(); } } }
    // 指到東西時，在游標旁寫出名字或會發生的事
    this.hovT -= dt; const tag = $('tag'); if (!Mouse.on || Mouse.down || Cam.drag || Cam.intro || Mouse.touch || UI.hidden || this.off) { if (this.hov !== null) { this.hov = null; this.hot = null; tag.classList.remove('on'); } return; } if (this.hovT > 0) { if (this.hov) this.lead(tag); return; } this.hovT = 0.08; if (Mouse.speed > 900) return;
    let s = ''; if (Room.on) s = Room.label(Mouse.sx, Mouse.sy); else { const h = this.pick(Mouse.sx, Mouse.sy); this.hot = h && h.k === 'animal' ? h.o : null; s = this.who ? '' : this.label(h); } if (s !== this.hov) { this.hov = s; if (s) tag.textContent = s; tag.classList.toggle('on', !!s); } if (s) this.lead(tag);
  },
  lead(tag) { const w = tag.offsetWidth, x = Mouse.x + 26, y = Mouse.y + 20; tag.style.transform = `translate(${Math.round(x + w > innerWidth - 8 ? Mouse.x - w - 10 : x)}px,${Math.round(Math.min(y, innerHeight - 40))}px)`; },

  /* ── 和動物互動 ── */
  /* 摸一摸：瞇著眼睛享受，冒出愛心。隔一陣子再摸，感情會增加得比較多 */
  pet(c) {
    const r = Life.of(c), fresh = !r || Life.yr - (r.touch ?? -9) > 0.08; if (c.duty) relax(c); c.path = null; c.duty = { k: 'pet', t: 0, max: 3.4 }; if (r) r.touch = Life.yr; Life.love(c, fresh ? 9 : 2); snd('purr', c, c.kind); for (let i = 0; i < 3; i++) later(0.3 + i * 0.55, () => { if (c.duty && c.duty.k === 'pet') Emote.pop(c, i || fresh ? 'heart' : 'note'); });
  },
  /* 把食物撒在牠面前；有莓果就拿出來 */
  feed(c) {
    const k = c.kind; if (k === 'duck' || k === 'koi') return Zoo.toss(c.x + R.range(-8, 8), c.z + R.range(-4, 10), 6, 'crumb'); const like = { deer: 'berry', stag: 'berry', fox: 'berry', rabbit: 'berry', hedgehog: 'berry', squirrel: 'nut', bird: 'seed' }[k], sweet = like === 'berry' && Bag.berry > 0;
    if (!c.duty && this.still(c)) this.hold(c, 6); const big = k === 'deer' || k === 'stag', C = Math.cos(c.a) >= 0 ? 1 : -1, d = big ? 40 : 18, [x, z] = clear(c.x + C * d * 0.8, c.z + d * 0.6); Zoo.toss(x, z, sweet ? 2 : 3, like === 'berry' && !sweet ? 'seed' : like); if (sweet) { Bag.berry = Math.max(0, Bag.berry - 2); for (const f of Zoo.food.slice(-2)) f.sweet = true; }
    later(0.75, () => { const f = Zoo.food.filter((q) => q.me && !q.by && Math.hypot(q.x - x, q.z - z) < 30); treat(c, f[0]); });
  },
  /* 吹聲口哨，樹上的松鼠就下來 */
  down(c) { snd('whistle', c); let t = null, bd = 1e9; for (const q of World.trees) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd) { bd = d; t = q; } } const [x, z] = clear((t || c).x + R.sign() * 26, (t || c).z + 30); comeTo(c, { x, z }, 4); },
  /* 學牠的叫聲，牠會回應 */
  greet(c) { const frog = c.kind === 'frog'; if (frog) snd('frog', c, 2); else snd('whistle', c); later(0.9, () => { if (c.hid || c.dead) return; if (c.duty) relax(c); if (frog) { c.set('sit', 5); c.cr = snd('frog', c, c.i) || 0.9; } else { c.fear = 1.4; c.hoot = 2.2; snd('owl', c); } Emote.pop(c, 'note'); Life.love(c, 5); }); },
};
/* 讓某隻動物過去吃指定的那一份 */
function treat(c, f) {
  if (!f || c.dead) { Play.free(c); return; } const k = c.kind; if (c.duty) relax(c); if (c.hid) return; c.sleep = false; c.leave = 0;
  if (k === 'rabbit') { toFood(c, f, 9); c.set('pause', 0); } else if (k === 'deer' || k === 'stag') { toFood(c, f, 27); c.drinkAt = undefined; c.rest = 0; c.set('walk'); } else if (k === 'fox') { toFood(c, f, 13); c.stay = Math.max(c.stay || 0, 24); c.set('walk'); } else if (k === 'hedgehog') { toFood(c, f, 9); c.set('walk'); }
  else if (k === 'squirrel') { f.by = c; const d = gap2(f, c) || 1, u = Math.max(0, 1 - 6 / d), go = ['dash', lerp(c.x, f.x, u), lerp(c.z, f.z, u)]; c.path = null; c.dashed = 0; c.wait = 0; c.q = [...(c.mode === 'limb' ? [['along', 0.06], ['climb', 0]] : c.mode === 'trunk' ? [['climb', 0]] : []), go, ['take', f], ['sit', 4.5, 1]]; }
  else if (k === 'bird') { const a = R() * TAU, [x, z] = clear(f.x + Math.cos(a) * 9, f.z + Math.sin(a) * 9); if (c.pc && c.pc.lim) c.pc.lim.p.om -= 9; c.pc = null; c.over = null; c.food = f; f.by = c; c.tx = x; c.tz = z; c.th = 0; c.set('fly'); c.glideT = 0.8; c.gl = false; c.vh = 40; c.ta = null; }
}
/* 五顆小愛心：和你的感情 */
function hearts(cv, bond) { const W = 5 * 8, k = clamp(bond / 20, 0, 5); if (cv.dataset.k === String(Math.round(k * 4))) return; cv.dataset.k = Math.round(k * 4); cv.width = W; cv.height = 7; cv.setAttribute('aria-label', `感情 ${Math.floor(k)} 顆心，最多 5 顆`); const g = cv.getContext('2d'), M0 = ['.kk.kk.', 'krrkrrk', 'krrrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...']; for (let i = 0; i < 5; i++) M0.forEach((q, y) => [...q].forEach((ch, x) => { if (ch === '.') return; const on = k >= i + 1 || (k > i && x / 7 < k - i); g.fillStyle = ch === 'k' ? (on ? '#7a2034' : '#3b5a52') : on ? (y < 3 && x < 3 ? '#ffb0a6' : '#ee5a68') : '#1b332e'; g.fillRect(i * 8 + x, y, 1, 1); })); }
