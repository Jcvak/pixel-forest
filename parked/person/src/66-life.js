/* ───────── 生命：年齡、性別、家族、繁衍、離世 ─────────
   每隻動物都有一筆紀錄，身體（場景裡會動的那個）只是紀錄的現在式。離世以後紀錄還在，所以族譜查得到祖先。
   時間只在頁面開著的時候前進；一般流速下，現實的六分鐘是森林裡的一年 */
const KIN = {
  //            名稱        幼年叫法     成年  斷奶  老年  壽命        懷孕   一胎幾隻    隔多久再生  上限  出生時的體型
  deer:     { zh: '鹿',     kid: '小鹿',     grown: 1.5, wean: 1.2, old: 13, life: [13.8, 21], gest: 0.5,  litter: [1, 1, 1, 1, 2],    rest: 1.2, cap: 7,  small: 0.6 },
  fox:      { zh: '狐狸',   kid: '小狐狸',   grown: 1,   wean: 0.8, old: 9,  life: [9.6, 14], gest: 0.3,  litter: [1, 2, 2, 3],       rest: 1.8, cap: 5,  small: 0.5 },
  rabbit:   { zh: '兔子',   kid: '小兔子',   grown: 0.6, wean: 0.4, old: 7,  life: [7.4, 12], gest: 0.18, litter: [1, 2, 2, 3, 3],    rest: 1,   cap: 11, small: 0.5 },
  squirrel: { zh: '松鼠',   kid: '小松鼠',   grown: 0.8, wean: 0.5, old: 7,  life: [7.4, 12], gest: 0.2,  litter: [1, 2, 2],          rest: 1.4, cap: 5,  small: 0.58 },
  hedgehog: { zh: '刺蝟',   kid: '小刺蝟',   grown: 0.8, wean: 0.6, old: 6,  life: [6.6, 11], gest: 0.2,  litter: [1, 2, 3],          rest: 1.4, cap: 6,  small: 0.55 },
  duck:     { egg: 1, zh: '綠頭鴨', kid: '小鴨',     grown: 0.9, wean: 0.8, old: 8,  life: [8.6, 15], gest: 0.22, litter: [3, 4, 4, 5],       rest: 2.2, cap: 9,  small: 0.56 },
  frog:     { zh: '青蛙',   kid: '小青蛙',   grown: 0.7, wean: 0,   old: 7,  life: [7.4, 12], gest: 0.2,  litter: [1, 2, 2],          rest: 1.5, cap: 6,  small: 0.5 },
  bird:     { egg: 1, zh: '小鳥',   kid: '雛鳥',     grown: 0.6, wean: 0,   old: 7,  life: [7.4, 13], gest: 0.18, litter: [1, 1, 2],          rest: 1.6, cap: 13, small: 0.68, per: 3 },
  owl:      { egg: 1, zh: '貓頭鷹', kid: '小貓頭鷹', grown: 1.6, wean: 0,   old: 16, life: [17, 28], gest: 0.3,  litter: [1],                rest: 4,   cap: 3,  small: 0.6 },
  koi:      { zh: '錦鯉',   kid: '小錦鯉',   grown: 2,   wean: 0,   old: 24, life: [25, 40], gest: 0.25, litter: [1, 2],             rest: 3,   cap: 9,  small: 0.45 },
};
const BIRD_ZH = { robin: '知更鳥', tit: '山雀', blue: '藍鳥', sparrow: '麻雀', red: '紅雀', finch: '金翅雀' };
const COAT_ZH = { rabbit: '野兔褐', cream: '奶油白', rabbitGrey: '霧灰' }, KOI_ZH = { leafOrange: '橙', yellow: '金黃', white: '白底紅斑', red: '緋紅' };
/* 個性會真的影響行為：膽小的離人遠、好奇的不怕人、貪吃的老遠就聞到食物、愛睡的睡更久、活潑的跑得快、黏人的更容易親近 */
const TRAITS = { shy: '膽小', curious: '好奇', greedy: '貪吃', sleepy: '愛睡', lively: '活潑', clingy: '黏人' };

const Life = {
  YEAR: 360, yr: 0, pace: 1, boost: 1, seq: 1, recs: new Map(), body: new Map(), log: [], graves: [], ready: false, acc: 0, saveT: 20, pet: 0, fresh: true, quiet: false, dirty: true, friendT: 6,
  /* ── 查詢 ── */
  get(id) { return id ? this.recs.get(id) : null; },
  age(r) { return (r.d ?? this.yr) - r.b; },
  alive(sp, sub) { const L = []; for (const r of this.recs.values()) if (r.d === null && (!sp || r.sp === sp) && (!sub || r.sub === sub)) L.push(r); return L; },
  kids(id) { const L = []; for (const r of this.recs.values()) if (r.ma === id || r.pa === id) L.push(r); return L.sort((a, b) => a.b - b.b); },
  sibs(r) { if (!r.ma && !r.pa) return []; const L = []; for (const q of this.recs.values()) if (q !== r && ((r.ma && q.ma === r.ma) || (r.pa && q.pa === r.pa))) L.push(q); return L.sort((a, b) => a.b - b.b); },
  stage(r) { const K = KIN[r.sp], a = this.age(r); return a < K.wean * 0.5 ? 'baby' : a < K.grown ? 'young' : a < K.old ? 'adult' : 'old'; },
  kidOf(r) { return this.age(r) < KIN[r.sp].grown; },
  species(r) { return r.sp === 'bird' ? BIRD_ZH[r.sub] : KIN[r.sp].zh; },
  /* ── 稱呼 ──
     動物一開始都沒有名字，等使用者取。在那之前就照外表叫：小鹿、母鹿、白兔、紅白錦鯉。t 是哪個時候的牠 */
  kind(r, t = r.d ?? this.yr) {
    const K = KIN[r.sp], kid = t - r.b < K.grown; if (r.sp === 'bird') return (kid ? '小' : '') + BIRD_ZH[r.sub]; if (r.sp === 'rabbit') return (kid ? '小' : '') + { rabbit: '褐兔', cream: '白兔', rabbitGrey: '灰兔' }[r.look];
    if (kid) return K.kid; if (r.sp === 'koi') return { leafOrange: '橙色', yellow: '金色', white: '紅白', red: '紅色' }[r.look[0]] + '錦鯉'; return (r.s === 'f' ? '母' : '公') + (r.sp === 'duck' ? '鴨' : K.zh);
  },
  call(r) { return r.n || this.kind(r); },
  /* 句子裡提到牠：有名字就用名字，沒有就用 w（預設是「一隻母鹿」這種說法） */
  who(r, w) { return r && r.n ? `「${r.n}」` : w ?? (r ? '一隻' + this.kind(r) : ''); },
  /* 去掉多餘的空白，最長八個中文字的寬度。留空就是把名字收回來 */
  rename(r, s) { let w = 0, n = ''; for (const ch of String(s).replace(/\s+/g, ' ').trim()) { w += ch.codePointAt(0) < 0x2e80 ? 0.5 : 1; if (w > 8) break; n += ch; } n = n.trim(); if (n === r.n) return false; r.n = n; this.dirty = true; this.save(); return true; },
  /* 血緣太近的不會在一起：往上兩代有共同的祖先就算（手足、父母、祖父母、叔姨、表親） */
  roots(r) { const S = new Set([r.id]); for (const id of [r.ma, r.pa]) if (id) { S.add(id); const q = this.get(id); if (q) { if (q.ma) S.add(q.ma); if (q.pa) S.add(q.pa); } } return S; },
  kinship(a, b) { const A = this.roots(a); for (const id of this.roots(b)) if (A.has(id)) return true; return false; },
  of(c) { return c && c.who ? this.recs.get(c.who) : null; },
  trust(c) { const r = this.of(c); return r ? clamp(r.bond / 60) : 0; },
  shy(c) { const r = this.of(c); return !r ? 1 : r.tr === 'shy' ? 1.45 : r.tr === 'curious' ? 0.6 : 1; },
  is(c, t) { const r = this.of(c); return !!r && r.tr === t; },

  /* ── 新紀錄 ── */
  make(sp, o) { const K = KIN[sp], r = { id: this.seq++, sp, sub: null, n: '', s: R() < 0.5 ? 'f' : 'm', b: this.yr, life: R.range(...K.life), d: null, ma: null, pa: null, mate: null, look: null, sz: R.range(0.93, 1.04), tr: R.pick(Object.keys(TRAITS)), bond: 0, fed: R.range(55, 90), due: null, by: null, cool: 0, from: 'here', ...o }; this.recs.set(r.id, r); this.dirty = true; return r; },
  /* 長相會遺傳：毛色從父母其中一方來，偶爾出現別的顏色 */
  inherit(ma, pa) { const o = { sub: ma.sub, tr: R() < 0.6 ? R.pick([ma, pa || ma]).tr : R.pick(Object.keys(TRAITS)), sz: clamp(((ma.sz + (pa || ma).sz) / 2) + R.range(-0.04, 0.04), 0.9, 1.05) }; if (ma.sp === 'rabbit') o.look = R() < 0.9 ? R.pick([ma, pa || ma]).look : R.pick(['rabbit', 'cream', 'rabbitGrey']); if (ma.sp === 'koi') { const q = R() < 0.85 ? R.pick([ma, pa || ma]).look : [R.pick(['leafOrange', 'yellow', 'white', 'red']), R.int(1, 5)]; o.look = [q[0], R() < 0.5 ? q[1] : R.int(1, 5)]; } return o; },

  /* ── 身體：依紀錄造出場景裡的動物 ── */
  spawn(r, o = {}) {
    let c; const g = o.gone ?? R.range(0, 5);
    if (r.sp === 'koi') { const [x, z] = o.x !== undefined ? [o.x, o.z] : inPond(0.35); c = { x, z, a: R() * TAU, sp: 8, ph: R() * 9, sz: 1, t: R() * 9, away: 0, cell: PUP.body(12, 12, 13, 1.1), col: M[r.look[0]], id: r.look[1], kind: 'koi', fade: o.born ? 0 : 1 }; c.cell.pT = R() * 0.04; Koi.fish.push(c); }
    else {
      const B = { deer: { shadow: 15, rad: 15 }, fox: { shadow: 12, rad: 11, zmax: 180 }, rabbit: { shadow: 7, rad: 7, zmax: 192 }, squirrel: { shadow: 6, rad: 6, zmax: 185, mode: 'ground' }, hedgehog: { shadow: 7, rad: 6, zmax: 190 }, frog: { shadow: 3.4, rad: 4, land: false, songT: R.range(1, 5), i: r.id % 3 }, bird: { songT: R.range(1, 9), glideT: 0, hopT: 0.5, shadow: 4, rad: 4, land: false }, owl: { songT: 4, shadow: 0, hoot: 0, land: false, a: PI / 2 } }[r.sp];
      if (r.sp === 'duck') { const [x, z] = o.x !== undefined ? [o.x, o.z] : inPond(0.3), swim = Weather.acc.ice > 0.55 ? 0 : 1; c = new Critter('duck', { x, z, h: Pond.H, tx: x, tz: z, fix: { swim, dab: 0 }, shadow: 0, rad: 6, land: 'pond', rushT: 0, songT: R.range(4, 16), st: 'rest', dur: 2, a: R() * TAU, hid: false, ...o, i: r.id % 5 }); }
      else c = new Critter(r.sp, { ...B, gone: g, ...o }); if (r.sp === 'deer') { c.draw = 'deer'; if (r.s === 'f') c.roll = 0.35; }
    }
    c.who = r.id; this.body.set(r.id, c); this.dress(r, c); c.want = c.want ?? true; if (c.roll !== undefined && Zoo.ready) c.want = habit(c.kind) > c.roll; return c;
  },
  /* 體型、花紋、角，都由年齡和性別決定 */
  dress(r, c) {
    const K = KIN[r.sp], a = this.age(r), kid = a < K.grown, k = clamp(a / K.grown), sz = lerp(K.small, 1, 1 - (1 - k) * (1 - k)) * r.sz; if (r.sp === 'koi') { c.sz = sz * 1.06; return; } c.size = Math.min(sz, GROWN[c.kind]); c.hb = CELL[c.kind][4] * c.size; c.young = kid;
    c.pep = r.tr === 'lively' ? 1.2 : a > K.old ? 0.82 : 1;
    if (r.sp === 'deer') { c.fix.fawn = a < K.grown * 0.8 ? 1 : 0; const buck = r.s === 'm' && !kid; c.fix.antler = buck ? 1 : 0; c.rad = kid ? 9 : 15; if (buck && c.kind !== 'stag') { c.kind = 'stag'; c.zmin = -470; c.zmax = -110; c.leave = 0; c.drinkAt = undefined; if (!c.hid) c.set('idle', 1); } }
    else if (r.sp === 'duck') { c.fix.kind = kid ? 'duckling' : r.s === 'f' ? 'hen' : 'drake'; c.rad = 6 * c.size; } else if (r.sp === 'bird') c.fix.kind = r.sub; else if (r.sp === 'rabbit') c.fix.mat = M[r.look]; else if (r.sp === 'owl') c.slot = c.slot ?? 0;
  },
  /* 重新接上親子關係：誰跟著誰走 */
  relink() {
    const slots = [0, 1, 2]; for (const [id, c] of this.body) { const r = this.get(id), K = KIN[r.sp]; c.mom = null; c.pred = null; if (K.wean > 0 && this.age(r) < K.wean && r.ma) { const m = this.body.get(r.ma), q = this.get(r.ma); if (m && q && q.d === null) c.mom = m; } if (r.sp === 'owl' && slots.includes(c.slot)) slots.splice(slots.indexOf(c.slot), 1); else if (r.sp === 'owl') c.slot = null; }
    for (const [id, c] of this.body) if (c.kind === 'owl' && c.slot === null) c.slot = slots.shift() ?? 0;
    Zoo.ducks = Zoo.list.filter((c) => c.kind === 'duck'); Zoo.frogs = Zoo.list.filter((c) => c.kind === 'frog'); for (const m of Zoo.ducks) { let p = m; for (const c of Zoo.ducks) if (c.mom === m) { c.pred = p; p = c; } }
    this.dirty = true;
  },
  remove(r) { const c = this.body.get(r.id); this.body.delete(r.id); if (!c) return; if (r.sp === 'koi') { const i = Koi.fish.indexOf(c); if (i >= 0) Koi.fish.splice(i, 1); } else { const i = Zoo.list.indexOf(c); if (i >= 0) Zoo.list.splice(i, 1); } PUP.release(c.cell); if (Cam.who === c) Cam.who = null; c.gone = 99; c.hid = true; c.dead = true; for (const f of Zoo.food) if (f.by === c) f.by = null; },

  /* ── 事件 ── */
  /* 只記下是誰、發生什麼事，要看的時候才寫成句子，這樣之後取的名字也會出現在裡面。
     這些事不在畫面上通報，想知道的人打開動物狀態視窗，在「最近的事」裡看 */
  note(k, r, o) { const e = { k, t: this.yr, id: r.id, w: this.kind(r), ...o }; this.log.unshift(e); if (this.log.length > 80) this.log.length = 80; this.dirty = true; return e; },
  tell(e) {
    const me = this.who(this.get(e.id), e.w), it = this.who(this.get(e.o), e.ow);
    switch (e.k) {
      case 'grown': return me + '長大成年了'; case 'pair': return `${me}和${it}在一起了`; case 'birth': return `${it}${KIN[e.sp].egg ? '孵出' : '生'}了${this.brood(e.sp, e.L)}`; case 'guest': return (me === e.w ? '一隻' : '') + me + '從遠方搬來了';
      case 'death': return `${me}在 ${e.y} 歲時安詳地離開了`; case 'bond': return me + (e.y >= 5 ? '把你當成家人了' : e.y >= 3 ? '完全信任你了' : e.y === 2 ? '開始喜歡你了' : '記得你了');
    } return '';
  },
  /* 一窩孩子：「一隻小鹿」「 3 隻小兔子」，取了名字的就列出來 */
  brood(sp, L) { const n = L.length, N = L.map((id) => this.get(id)).filter((q) => q && q.n).map((q) => `「${q.n}」`).join(''), z = KIN[sp].kid; return n === 1 ? `一隻${z}${N}` : ` ${n} 隻${z}${!N ? '' : (L.every((id) => this.get(id)?.n) ? '：' : '，包括') + N}`; },

  /* ── 時間前進 ── */
  tick(dt) {
    if (!this.ready) return; const pace = this.pace * this.boost; this.yr += dt * pace / this.YEAR; this.acc += dt; this.saveT -= dt; if (this.saveT < 0) this.save(); if (this.acc < 0.5) return; const T = this.acc, dy = T * pace / this.YEAR; this.acc = 0; let moved = false;
    for (const r of this.alive()) {
      const c = this.body.get(r.id), K = KIN[r.sp], a = this.age(r); if (!c) continue; this.dress(r, c); if (c.fade !== undefined && c.fade < 1 && !c.duty) c.fade = Math.min(1, c.fade + T * 0.5);
      r.fed = clamp(r.fed - dy * (r.tr === 'greedy' ? 78 : 55) + (['graze', 'dab', 'sniff'].includes(c.st) ? T * 2.2 * Math.max(1, pace) : 0) + (c.hid || r.sp === 'koi' || r.sp === 'owl' || r.sp === 'frog' ? dy * 66 : 0), 4, 100); r.bond = Math.max(0, r.bond - dy * 1.2);
      if (r.w !== 1 && K.wean && a > K.wean) { r.w = 1; moved = true; } if (r.g !== 1 && a > K.grown) { r.g = 1; moved = true; if (r.from === 'here' && (this.near(c) || r.bond > 15)) this.note('grown', r, { w: this.kind(r, r.b) }); }
      if (r.due !== null && this.yr >= r.due && !c.nest) this.labor(r, c); if (c.nest) { c.nest += T; if (c.hid || c.nest > 26) { c.nest = 0; this.birth(r, c); moved = true; } }
      if (a > r.life && !(c.duty && c.duty.k === 'die') && r.due === null) this.part(r, c);
    }
    if (moved) this.relink(); this.pairs(T); this.friendT -= T; if (this.friendT < 0) { this.friendT = R.range(7, 16); this.visit(); }
  },
  near(c) { return c.kind === 'koi' ? !offView(c.x, c.z, 0) : !c.hid && c.seen(0); },
  /* 混熟的動物會自己跑來找人 */
  visit() { const m = Me.c; if (!m || Me.inside || Me.busy || m.v > 6) return; const L = Zoo.list.filter((c) => c.who && !c.hid && !c.duty && c.land === true && this.trust(c) > 0.45 && gap2(c, m) < 420 && gap2(c, m) > 46 && !(c.kind === 'squirrel' && c.mode !== 'ground')); if (L.length && R() < 0.7) { const c = R.pick(L); if (R() < this.trust(c)) comeTo(c, m); } },

  /* ── 求偶 ──
     林子容得下的數量有限。老的只算半隻：快要離開的位子先留給下一代，整群才不會一起變老 */
  room(sp) { return KIN[sp].cap + (sp === 'owl' ? 0 : 2) - this.alive(sp).length; },
  pairs(T) {
    const p = T * this.pace * this.boost / this.YEAR, sum = (L, K) => L.reduce((n, r) => n + (this.age(r) > K.old * 0.85 ? 0.5 : 1) + (r.due !== null ? 1 : 0), 0);
    for (const sp in KIN) {
      const K = KIN[sp], all = this.alive(sp), want = sum(all, K); if (want >= K.cap || this.room(sp) <= all.filter((r) => r.due !== null).length) continue; const calm = Math.max(0.08, 1 - (want + 1) / (K.cap + 1)), pair = ['fox', 'owl', 'bird'].includes(sp); // 越接近林子容得下的數量，就生得越慢。狐狸和鳥一次只有一個伴
      for (const sub of sp === 'bird' ? Object.keys(BIRD_ZH) : [null]) {
        const G = sub ? all.filter((r) => r.sub === sub) : all, adult = G.filter((r) => !this.kidOf(r)), F = adult.filter((r) => r.s === 'f' && this.age(r) < K.old * 1.15), single = (r, o) => { const w = this.get(r.mate); return !w || w.d !== null || w === o; }, fit = (f) => adult.filter((m) => m.s === 'm' && !this.kinship(f, m) && (!pair || (single(m, f) && single(f, m))));
        // 沒有伴的物種，會有新成員從遠方搬來
        const lack = !F.length ? 'f' : F.every((f) => !fit(f).length) ? 'm' : null; if (lack && !(sub && !G.length && all.length > 8) && R() < p / (G.length ? 0.5 : 0.2)) { this.guest(sp, sub, lack); break; }
        if (sub && sum(G, K) >= K.per) continue;
        for (const f of F) { if (f.due !== null || f.cool > this.yr || R() > p / 0.2 * calm) continue; const ok = fit(f); if (!ok.length) continue; const old = this.get(f.mate), m = ok.includes(old) ? old : R.pick(ok.filter((q) => single(q))) || R.pick(ok); this.court(f, m); break; }
      }
    }
  },
  court(f, m) {
    const a = this.body.get(f.id), b = this.body.get(m.id), first = f.mate !== m.id; f.cool = this.yr + KIN[f.sp].rest; let done = false; const fin = () => { if (done || f.d !== null) return; done = true; f.mate = m.id; m.mate = f.id; f.due = this.yr + KIN[f.sp].gest; f.by = m.id; if (first) f.wed = m.wed = this.yr; this.dirty = true; if (first) this.note('pair', f, { o: m.id, ow: this.kind(m) }); };
    if (!a || !b || f.sp === 'koi') { fin(); return; } const both = !a.hid && !b.hid && this.near(a) && this.near(b);
    if (!both || a.land !== true || b.land !== true || a.duty || b.duty) { for (const c of [a, b]) if (!c.hid) Emote.pop(c, 'heart'); fin(); return; }
    // 兩隻都在場：公的走過去，靠在一起一會兒
    a.duty = { k: 'wait', o: b, t: 0, max: 18, tick: () => { if (b.hid || b.dead) { relax(a); fin(); return; } if (gap2(a, b) < 26 + (CELL[a.kind][0] * a.size + CELL[b.kind][0] * b.size) * 0.45 && b.v < 30) { for (const [c, o] of [[a, b], [b, a]]) { c.path = null; c.duty = { k: 'nuzzle', o, t: 0, max: 4.2, n: 0, tick: () => { if (c.duty && c.duty.t > c.duty.n * 1.1) { c.duty.n++; Emote.pop(c, 'heart'); } } }; } snd('chime', 0); fin(); } } }; comeTo(b, a, 14); later(20, fin);
  },
  /* ── 出生 ── */
  labor(r, c) { c.nest = 0.01; if (r.sp === 'deer' || r.sp === 'fox' || r.sp === 'hedgehog') { if (c.hid) return; c.duty = null; c.leave = 1; c.food = null; c.drinkAt = undefined; c.rest = 0; if (r.sp === 'fox') c.stay = -1; leaveTo(c); c.set('walk'); } else c.nest = 99; },
  birth(r, c) {
    const K = KIN[r.sp], n = clamp(R.pick(K.litter), 1, Math.max(1, this.room(r.sp))), pa = this.get(r.by), L = []; r.due = null; r.cool = this.yr + K.rest * R.range(0.8, 1.3); if (c.hid) c.gone = Math.min(c.gone, R.range(1.5, 3));
    for (let i = 0; i < n; i++) {
      const k = this.make(r.sp, { ma: r.id, pa: r.by, ...this.inherit(r, pa), fed: 80 }); L.push(k); let o = { gone: c.hid ? 2.2 + i * 0.6 : 0.2 + i * 0.5 };
      if (r.sp === 'duck') o = { x: c.x - Math.cos(c.a) * (16 + i * 9), z: c.z - Math.sin(c.a) * (16 + i * 9), st: 'swim' }; else if (r.sp === 'koi') o = { x: c.x + R.range(-8, 8), z: c.z + R.range(-8, 8), born: true }; else if (r.sp === 'rabbit') { const b = c.hid ? c.bush : nearHide(c); if (b) o.bush = b; } else if (r.sp === 'owl') o = { hid: false };
      const q = this.spawn(k, { ...o, want: true }); q.want = true; if (q.roll !== undefined) q.roll = Math.min(q.roll, 0.3);
    }
    this.relink(); if (!c.hid) { for (let i = 0; i < 3; i++) later(i * 0.35, () => Emote.pop(c, 'heart')); snd('chime', 0); } this.note('birth', L[0], { sp: r.sp, L: L.map((k) => k.id), o: r.id, ow: this.kind(r) }); this.save();
  },
  /* ── 搬來的新成員 ── */
  guest(sp, sub, s) { const r = this.make(sp, { sub, s, b: this.yr - KIN[sp].grown * R.range(1.2, 2.4), from: 'far', in: this.yr, g: 1, w: 1, look: sp === 'rabbit' ? R.pick(['rabbit', 'cream', 'rabbitGrey']) : sp === 'koi' ? [R.pick(['leafOrange', 'yellow', 'white', 'red']), R.int(1, 5)] : null }); const c = this.spawn(r, { gone: 1, want: true, born: true }); c.want = true; this.relink(); this.note('guest', r); return r; },
  /* ── 離世：找個地方躺下，化成光點，原地長出一小叢花 ── */
  part(r, c) { if (r.sp === 'koi' || c.hid || !this.near(c)) { this.end(r, c); return; } if (c.duty || (c.kind === 'bird' && c.st === 'fly') || (c.kind === 'squirrel' && c.mode !== 'ground') || (c.kind === 'rabbit' && c.st === 'hop')) return; c.path = null; c.v = 0; c.duty = { k: 'die', t: 0, max: 99 }; },
  fadeAway(c, d, dt) {
    const g = c.g; c.sleep = true; g.mv = 0; if (c.kind === 'deer' || c.kind === 'stag') { g.lie = 1; g.look = -0.8; } else if (c.kind === 'fox') g.curl = 1; else if (c.kind === 'rabbit' || c.kind === 'hedgehog') g.graze = 0.45; else if (c.kind === 'duck') g.sleep = 1; const k = clamp((d.t - 2.6) / 3.4); c.fade = 1 - k;
    if (d.t > 2 && R() < dt * 26 && k < 1) bit(c.x + R.range(-10, 10) * c.size, c.h + R.range(2, 16) * c.size, c.z + R.range(-4, 4), R.range(-3, 3), R.range(9, 22), R.range(-3, 3), { life: R.range(1.6, 3), g: -7, type: 1, s: 2.2, c: [1, 0.93, 0.7], a: 0.75, add: 1, wind: 12 }); if (k >= 1) this.end(this.of(c), c); return true;
  },
  end(r, c) {
    const seen = c && !c.hid && c.kind !== 'koi', near = c && this.near(c); r.d = this.yr; this.note('death', r, { y: Math.floor(r.d - r.b) }); if (seen && c.land === true && Nav.ok(c.x, c.z)) { r.at = [Math.round(c.x), Math.round(c.z)]; this.plantGrave(r); } this.remove(r); const w = this.get(r.mate); if (w && w.mate === r.id && w.d === null) w.widow = 1; this.relink(); if (near) snd('chime', 2); this.prune(); this.save();
  },
  plantGrave(r) { const q = RNG(r.id * 97 + 5), n = 4; for (let i = 0; i < n; i++) { const p = plant(q.pick(A.flower[q.pick(['star', 'bell', 'daisy'])]), r.at[0] + q.range(-9, 9), clamp(r.at[1] + q.range(-6, 6), -230, 208), { f: q.range(1.3, 1.9), zeta: 0.13, flags: F_BASE, kind: 'flower' }); p.gr = 0; p.memory = r.id; World.flowers.push(p); this.graves.push(p); } while (this.graves.length > 48) { const p = this.graves.shift(), i = p.b.plants.indexOf(p), j = World.flowers.indexOf(p); if (i >= 0) p.b.plants.splice(i, 1); if (j >= 0) World.flowers.splice(j, 1); } },
  /* 太久遠、和現存動物沒有關係的紀錄就清掉 */
  prune() { if (this.recs.size < 260) return; const keep = new Set(), up = (id, k) => { const r = this.get(id); if (!r || (keep.has(id) && k < 3)) return; keep.add(id); if (k > 0) { up(r.ma, k - 1); up(r.pa, k - 1); } }; for (const r of this.alive()) { up(r.id, 4); if (r.mate) keep.add(r.mate); for (const q of this.kids(r.id)) keep.add(q.id); for (const q of this.sibs(r)) keep.add(q.id); } for (const id of [...this.recs.keys()]) if (!keep.has(id)) this.recs.delete(id); },

  /* ── 和人的感情 ── */
  love(c, n) { const r = this.of(c); if (!r) return; const a = Math.floor(r.bond / 20); r.bond = clamp(r.bond + n * (r.tr === 'clingy' ? 1.6 : r.tr === 'shy' ? 0.8 : 1), 0, 100); const b = Math.floor(r.bond / 20); this.dirty = true; if (b > a) UI.toast(this.tell(this.note('bond', r, { y: b })), 4); },
  ate(c, f) { const r = this.of(c); if (!r) return; r.fed = clamp(r.fed + 24, 0, 100); if (f && f.me) { this.love(c, f.sweet ? 12 : 6); Emote.pop(c, 'heart'); } },

  /* ── 開局：每隻都有伴、有父母，有些已經懷孕 ── */
  found() {
    this.recs.clear(); this.log = []; this.seq = 1; this.yr = 0; this.quiet = true; const E = (sp, s, born, died, o = {}) => this.make(sp, { s, b: born, d: died, from: 'here', g: 1, w: 1, bond: 0, ...o });
    // 上一代：把孩子養大之後、在你搬來以前老死。t 是孩子出生後又活了多久，a 是當時的年紀
    const elder = (sp, s, y, o) => { const K = KIN[sp], t = R.range(Math.min(K.wean + 0.05, y - 0.2), y - 0.15), lo = Math.max(K.grown * 1.3, K.life[0] - t), a = lerp(lo, Math.max(lo, Math.min(K.old * 1.1, K.life[1] - t)), R() * 0.6), r = E(sp, s, -y - a, t - y, o); r.life = a + t; r.fed = 0; return r; };
    const par = (sp, y, o = {}) => { const a = elder(sp, 'f', y, o), b = elder(sp, 'm', y, o); a.mate = b.id; b.mate = a.id; return { ma: a.id, pa: b.id }; };
    const add = (sp, s, age, o = {}, anc = true) => { const r = this.make(sp, { s, b: -age, g: age > KIN[sp].grown ? 1 : 0, w: age > KIN[sp].wean ? 1 : 0, ...(anc ? par(sp, age, { sub: o.sub || null, look: o.look || null }) : {}), ...o }); r.life = Math.max(r.life, age + 1.5); return r; }, wed = (f, m, due) => { f.mate = m.id; m.mate = f.id; if (due) { f.due = due; f.by = m.id; } else f.cool = R.range(0.3, 1.2); }, kid = (sp, s, age, f, m, o = {}) => add(sp, s, age, { ma: f.id, pa: m.id, ...this.inherit(f, m), ...o }, false);
    const d1 = add('deer', 'f', 4.3), d2 = add('deer', 'm', 9.2), d3 = add('deer', 'f', 2.6); wed(d1, d2); kid('deer', 'f', 0.45, d1, d2); d3.due = 0.42; d3.by = d2.id; d3.cool = 2;
    const f1 = add('fox', 'f', 2.7), f2 = add('fox', 'm', 5.8); wed(f1, f2, 0.75);
    const r1 = add('rabbit', 'f', 2.1, { look: 'cream' }), r2 = add('rabbit', 'm', 5.1, { look: 'rabbit' }), r3 = add('rabbit', 'm', 3.4, { look: 'rabbitGrey' }), r4 = add('rabbit', 'f', 9.6, { look: 'rabbit' }); r4.life = 11; wed(r1, r2, 0.22); r4.mate = r3.id; kid('rabbit', 'f', 0.32, r1, r2);
    const s1 = add('squirrel', 'f', 1.9), s2 = add('squirrel', 'm', 5.6); wed(s1, s2, 0.9); const h1 = add('hedgehog', 'f', 1.7), h2 = add('hedgehog', 'm', 4.4); wed(h1, h2, 0.55);
    const k1 = add('duck', 'f', 3.1), k2 = add('duck', 'm', 6.4); wed(k1, k2); k1.cool = 1.6; for (let i = 0; i < 4; i++) kid('duck', i % 2 ? 'f' : 'm', 0.18 + i * 0.004, k1, k2);
    const g1 = add('frog', 'f', 2.2), g2 = add('frog', 'm', 5.2), g3 = add('frog', 'm', 8.6); g3.life = 10.4; wed(g1, g2, 1.1);
    const B = (sub, s, a) => add('bird', s, a, { sub }); wed(B('robin', 'f', 1.7), B('robin', 'm', 4.8), 0.38); wed(B('sparrow', 'f', 2.4), B('sparrow', 'm', 6.5)); wed(B('blue', 'f', 3.2), B('blue', 'm', 4.1), 1.3); B('tit', 'm', 7.6); B('red', 'm', 2.2); B('finch', 'f', 1.4);
    const o1 = add('owl', 'f', 6.4), o2 = add('owl', 'm', 7.8); wed(o1, o2, 1.8);
    [['f', 'leafOrange', 2, 9], ['m', 'yellow', 1, 12], ['f', 'white', 1, 6], ['m', 'red', 4, 15], ['f', 'leafOrange', 5, 4], ['m', 'white', 1, 21]].forEach(([s, a, b, y]) => add('koi', s, y, { look: [a, b] })); const K2 = this.alive('koi'); wed(K2[0], K2[1], 1.5);
    this.quiet = false;
  },
  /* ── 存檔：只存在這台電腦的瀏覽器裡 ── */
  KEY: 'pixel-forest-life-v1',
  save() { this.saveT = 25; if (!this.ready) return; try { localStorage.setItem(this.KEY, JSON.stringify({ v: 2, yr: this.yr, seq: this.seq, pace: this.pace, recs: [...this.recs.values()], log: this.log.slice(0, 60), bag: Me.bag, vase: Room.vase })); } catch {} },
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(this.KEY) || 'null'); if (!d || ![1, 2].includes(d.v) || !Array.isArray(d.recs) || !d.recs.length || !Number.isFinite(d.yr)) return false; this.recs.clear();
      for (const r of d.recs) if (KIN[r.sp] && Number.isFinite(r.b)) { r.n = d.v > 1 && typeof r.n === 'string' ? r.n.slice(0, 16) : ''; r.d = Number.isFinite(r.d) ? r.d : null; r.due = Number.isFinite(r.due) ? r.due : null; if (!TRAITS[r.tr]) r.tr = 'curious'; if (r.sp === 'bird' && !BIRD_ZH[r.sub]) r.sub = 'sparrow'; if (r.sp === 'rabbit' && !COAT_ZH[r.look]) r.look = 'rabbit'; if (r.sp === 'koi' && !(Array.isArray(r.look) && KOI_ZH[r.look[0]])) r.look = ['white', 1]; this.recs.set(r.id, r); }
      this.yr = d.yr; this.seq = Math.max(d.seq || 1, ...[...this.recs.keys()].map((k) => k + 1)); this.pace = [0, 0.4, 1, 3, 10].includes(d.pace) ? d.pace : 1; this.log = (Array.isArray(d.log) ? d.log : []).map((e) => (d.v > 1 ? e : this.recall(e))).filter((e) => e && Number.isFinite(e.t) && e.w && (e.k !== 'birth' || (KIN[e.sp] && Array.isArray(e.L)))); if (d.bag) for (const k in Me.bag) Me.bag[k] = clamp(d.bag[k] | 0, 0, 99); if (d.vase) Room.vase = clamp(d.vase | 0, 0, 7); this.fresh = false; return this.alive().length > 0;
    } catch { return false; }
  },
  /* 舊版的存檔幫每隻都取了名字，連經歷也寫死在句子裡：名字收回來，經歷依紀錄重寫 */
  recall(e) {
    const r = e && this.get(e.id), at = (q) => ({ o: q.id, ow: this.kind(q, e.t) }); if (!r) return null; const o = { k: e.k, t: e.t, id: r.id, w: this.kind(r, e.t) };
    if (e.k === 'grown') o.w = this.kind(r, r.b); else if (e.k === 'pair') { const m = this.get(r.mate); if (!m) return null; Object.assign(o, at(m)); } else if (e.k === 'birth') { const m = this.get(r.ma); if (!m) return null; Object.assign(o, at(m), { sp: r.sp, L: this.kids(m.id).filter((q) => Math.abs(q.b - r.b) < 1e-6).map((q) => q.id) }); }
    else if (e.k === 'death') o.y = Math.floor(this.age(r)); else if (e.k === 'bond') o.y = /家人/.test(e.s) ? 5 : /信任/.test(e.s) ? 3 : /喜歡/.test(e.s) ? 2 : 1; else if (e.k !== 'guest') return null; return o;
  },
  init() { if (!this.load()) this.found(); for (const r of this.alive()) this.spawn(r); for (const r of this.recs.values()) if (r.at && r.d !== null && this.yr - r.d < 6) this.plantGrave(r); this.relink(); this.ready = true; addEventListener('pagehide', () => this.save()); },
  restart() { for (const r of this.alive()) this.remove(r); for (const p of this.graves) { const i = p.b.plants.indexOf(p), j = World.flowers.indexOf(p); if (i >= 0) p.b.plants.splice(i, 1); if (j >= 0) World.flowers.splice(j, 1); } this.graves = []; this.found(); for (const r of this.alive()) this.spawn(r); this.relink(); this.fresh = true; this.save(); },
};

/* 牠現在在做什麼 */
const DOING = {
  idle: '東張西望', walk: '散步', graze: '吃草', drink: '喝水', alert: '豎起耳朵警戒', flee: '逃跑', lie: '趴著休息', play: '繞著媽媽玩', hop: '蹦蹦跳跳', pause: '停下來聽動靜', peek: '從樹叢探出頭', groom: '洗臉', sleep: '睡覺', run: '小跑步', sit: '坐著看風景', sniff: '東聞西聞', listen: '側耳傾聽', crouch: '壓低身子準備撲', jump: '跳起來', dig: '挖土', ball: '縮成一顆刺球', swim: '在池裡游水', rest: '漂在水面上', dab: '倒栽進水裡找吃的', fly: '飛行', perch: '停在枝頭', ground: '在地上啄食',
};
function doing(c) {
  const d = c.duty; if (d) return { wait: '停下來等候', pet: '享受撫摸', nuzzle: '和伴侶依偎', die: '靜靜地躺下' }[d.k] || '休息'; if (c.kind === 'koi') return c.fear > 0 ? '受驚竄游' : '在池裡悠游';
  if (c.hid) return c.kind === 'rabbit' && c.bush ? '躲在灌木叢裡' : c.kind === 'squirrel' ? '待在樹洞裡' : c.kind === 'frog' ? '潛在水裡' : c.nest ? '在窩裡待產' : '在林子深處'; if (c.nest && c.leave) return '找地方生產';
  if (c.kind === 'squirrel') { const q = c.q && c.q[0]; return { dash: '到處奔跑', climb: '爬樹', along: '走在樹枝上', sit: c.fix.nut ? '啃堅果' : '坐著休息', dig: '埋堅果', take: '撿堅果', hide: '躲進樹洞' }[q ? q[0] : 'sit']; }
  if (c.kind === 'bird' && c.singT > 0) return '唱歌'; if (c.kind === 'owl') return c.st === 'fly' ? '在林間滑翔' : c.sleep ? '打瞌睡' : '盯著四周'; if (c.kind === 'frog') return c.st === 'jump' ? '跳躍' : c.cr > 0 ? '呱呱叫' : c.pc && c.pc.lily ? '蹲在荷葉上' : '蹲在岸邊'; if (c.kind === 'duck' && c.sleep) return '把頭埋進翅膀睡覺'; if (c.kind === 'duck' && !c.fix.swim) return '在冰上走路'; if (c.kind === 'hedgehog' && c.st === 'walk') return '沿路聞東西'; if (c.sleep) return '睡覺'; if (c.leave) return '往林子深處走';
  return DOING[c.st] || '休息';
}
function ageText(y) { const m = Math.floor(y * 12); return m < 1 ? '剛出生' : m < 12 ? `${m} 個月` : m % 12 ? `${Math.floor(m / 12)} 歲 ${m % 12} 個月` : `${m / 12} 歲`; }
