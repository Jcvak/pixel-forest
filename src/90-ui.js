/* ───────── 介面 ─────────
   天氣名稱以直書像素字題在右上角，末尾蓋一枚小印，像山水畫的落款。
   其餘控制項集中在底部一排像素圖示，閒置幾秒後自動隱去 */
const $ = (id) => document.getElementById(id);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

/* ── 使用者設定（只存在這台瀏覽器） ── */
const Prefs = {
  key: 'pixel-forest-v1',
  def: { vol: 80, muted: false, wind_: 100, water: 100, animal: 100, lens: 288, dof: 100, shafts: 100, dust: 100, wind: 100, hold: 48, cam: true, lifted: false, met: false, under: 100, tag: true, dived: false, fed: false, beach: false, dog: 1 },
  v: null,
  load() { let s = {}; try { s = JSON.parse(localStorage.getItem(this.key)) || {}; } catch {} this.v = { ...this.def }; for (const k in this.def) if (typeof s[k] === typeof this.def[k]) this.v[k] = s[k]; },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.v)); } catch {} },
  apply() {
    const v = this.v; Sound.setVolume(Math.pow(v.vol / 100, 1.6)); Sound.setMuted(v.muted); Sound.setMix('wind', v.wind_ / 100); Sound.setMix('water', v.water / 100); Sound.setMix('animal', v.animal / 100);
    DOF.amt = v.dof / 100; FX.shafts = v.shafts / 100; FX.particles = v.dust / 100; Weather.windMul = v.wind / 100; Weather.hold = v.hold; VIEW.pixel = v.lens; FX.flashK = REDUCED.matches ? 0.25 : 1; Ocean.Prefs.apply(); // 減少動態時，閃電也不大片閃爍
  },
};

/* ── 像素圖示：16×16，用幾個基本圖形拼出來 ── */
const Icons = (() => {
  const C = { y: '#ffd76a', o: '#f59a4c', r: '#e2604f', p: '#f4b3a4', w: '#f2f8ee', g: '#b4c8cb', d: '#7c959d', k: '#4d6570', b: '#7cc4ea', t: '#7fe6c0', v: '#a99af0', l: '#9fd06c', i: '#14262a' };
  function make(fn, n = 16) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = C[col] || col; g.fillRect(x, y, w, h); };
    const disc = (cx, cy, r, col, ok) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r && (!ok || ok(x, y))) px(x, y, typeof col === 'function' ? col(x, y) : col); };
    const map = (rows, ox = 0, oy = 0) => rows.forEach((s, y) => [...s].forEach((ch, x) => { if (ch !== '.') px(ox + x, oy + y, ch); }));
    const cloud = (ox, oy, a, b) => { const col = (x, y) => (y >= oy + 6 ? b : a); disc(ox + 3.6, oy + 5, 2.7, col, (x, y) => y < oy + 8); disc(ox + 7, oy + 3.6, 3.5, col, (x, y) => y < oy + 8); disc(ox + 10.4, oy + 5.2, 2.5, col, (x, y) => y < oy + 8); px(ox + 3, oy + 6, b, 8, 2); };
    fn({ px, disc, map, cloud, g }); return c;
  }
  const speaker = ({ px }) => { px(1, 6, 'w', 3, 4); px(4, 5, 'w', 1, 6); px(5, 4, 'w', 1, 8); px(6, 3, 'w', 1, 10); px(7, 2, 'w', 1, 12); };
  return {
    make,
    sunny: make(({ px, disc }) => { disc(8, 8, 3.7, (x, y) => (x + y < 14 ? '#fff0b8' : 'y')); for (const [x, y] of [[7, 0], [7, 14], [0, 7], [14, 7]]) px(x, y, 'y', 2, 2); for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13], [3, 3], [12, 3], [3, 12], [12, 12]]) px(x, y, 'o'); }),
    dawn: make(({ px, disc }) => { disc(8, 10, 4.2, (x, y) => (y < 8 ? '#fff0b8' : 'y'), (x, y) => y < 10); px(7, 2, 'p', 2, 2); for (const [x, y] of [[2, 4], [3, 5], [13, 4], [12, 5], [0, 8], [1, 8], [14, 8], [15, 8]]) px(x, y, 'p'); px(1, 10, 'w', 14, 1); px(3, 12, 'g', 10, 1); px(6, 14, 'd', 7, 1); }),
    sunset: make(({ px, disc }) => { disc(8, 9, 5.4, (x, y) => (y < 6 ? 'y' : y < 8 ? 'o' : 'r'), (x, y) => y < 9); px(0, 9, 'v', 16, 1); px(3, 11, 'o', 10, 1); px(5, 13, 'r', 7, 1); px(7, 15, 'r', 3, 1); }),
    overcast: make(({ cloud }) => { cloud(3, 1, 'd', 'k'); cloud(0, 5, 'w', 'g'); }),
    windy: make(({ map }) => map(['.......www......', '......w...w.....', '..........w.....', '.wwwwwwwww......', '................', '.gggggggggggg...', '.............g..', '.............g..', '..........g.g...', '...........g....', '.wwwwwwww.......', '.........w......', '......w..w......', '.......ww.......'], 0, 1)),
    rain: make(({ px, cloud }) => { cloud(1, 0, 'g', 'd'); for (const [x, y] of [[4, 9], [8, 9], [12, 9], [2, 12], [6, 12], [10, 12]]) { px(x, y, 'b'); px(x - 1, y + 1, 'b', 1, 2); } }),
    storm: make(({ cloud, map }) => { cloud(1, 0, 'd', 'k'); map(['...yy', '..yy.', '.yyyy', '..yy.', '.yy..', '.y...', 'y....'], 5, 8); }),
    rainbow: make(({ px, disc }) => { [['r', 8], ['y', 6.9], ['t', 5.8], ['v', 4.7]].forEach(([c, r]) => disc(8, 12, r, c, (x, y) => y < 12)); disc(8, 12, 3.6, '#000', (x, y) => y < 12); const g2 = [[0, 11], [11, 11]]; for (const [x, y] of g2) { px(x + 1, y, 'w', 3, 1); px(x, y + 1, 'w', 5, 2); px(x, y + 3, 'g', 5, 1); } }),
    fog: make(({ px }) => { px(3, 2, 'g', 9, 1); px(1, 5, 'w', 8, 1); px(11, 5, 'w', 4, 1); px(2, 8, 'g', 12, 1); px(0, 11, 'w', 5, 1); px(7, 11, 'w', 7, 1); px(4, 14, 'd', 8, 1); }),
    snow: make(({ px }) => { px(7, 1, 'w', 1, 13); px(1, 7, 'w', 13, 1); for (let i = 3; i < 12; i++) { px(i, i, 'b'); px(14 - i, i, 'b'); } for (const [x, y] of [[6, 2], [8, 2], [6, 12], [8, 12], [2, 6], [2, 8], [12, 6], [12, 8]]) px(x, y, 'w'); px(6, 6, 'w', 3, 3); }),
    night: make(({ px, disc }) => { disc(7.5, 8.5, 6, (x, y) => (x < 5 ? '#fff3c4' : 'y'), (x, y) => Math.hypot(x + 0.5 - 10.4, y + 0.5 - 6.2) > 5.2); px(12, 3, 'w'); px(11, 8, 'w'); px(14, 6, 'b'); px(9, 4, 'b'); }),
    aurora: make(({ px }) => { const h = [6, 7, 8, 7, 6, 5, 5, 6, 7, 8, 8, 7, 6, 5]; for (let x = 0; x < 14; x++) { const y0 = 3 + Math.round(Math.sin(x * 0.62) * 1.8), n = h[x]; for (let i = 0; i < n; i++) px(x + 1, y0 + i, i < 2 ? 'v' : i < 4 ? '#8fc2e0' : 't'); } px(2, 0, 'w'); px(12, 0, 'w'); for (const [x, y] of [[2, 14], [3, 13], [4, 14], [9, 14], [10, 13], [11, 12], [12, 13], [13, 14]]) px(x, y, 'g'); px(0, 15, 'g', 16, 1); }),
    tears: make(({ px, map }) => { map(['.......w........', '......www.......', '......www.......', '.....wwwww......', '.....wwwww......', '....wwwwwww.....', '....wbwwwww.....', '....wbbwwww.....', '.....wbbww......', '......www.......'].map((s) => s.replace(/w/g, 't'))); for (const [x, y, w] of [[1, 12, 3], [6, 12, 4], [12, 12, 3], [0, 13, 1], [4, 13, 2], [10, 13, 2], [15, 13, 1], [3, 15, 4], [9, 15, 4]]) px(x, y, 'b', w, 1); }),
    meteor: make(({ px }) => { for (let i = 0; i < 9; i++) { px(13 - i, 2 + i, i > 5 ? 'w' : 'b'); if (i > 2) px(12 - i, 2 + i, i > 5 ? 'w' : 'b'); if (i > 5) px(13 - i, 3 + i, 'w'); } px(3, 10, 'w', 3, 3); px(4, 9, 'y'); px(4, 13, 'y'); px(2, 11, 'y'); px(6, 11, 'y'); px(4, 11, '#ffffff'); for (const [x, y] of [[2, 3], [10, 11], [13, 13], [6, 1]]) px(x, y, 'g'); }),
    dice: make(({ px }) => { px(3, 1, 'w', 10, 14); px(2, 2, 'w', 12, 12); px(1, 3, 'w', 14, 10); px(3, 14, 'g', 10, 1); for (const [x, y] of [[4, 4], [10, 4], [7, 7], [4, 10], [10, 10]]) px(x, y, 'i', 2, 2); }),
    sound: make((d) => { speaker(d); const { px } = d; px(9, 6, 'w', 1, 4); px(11, 4, 'w', 1, 2); px(12, 6, 'w', 1, 4); px(11, 10, 'w', 1, 2); px(13, 2, 'g', 1, 2); px(14, 4, 'g', 1, 8); px(13, 12, 'g', 1, 2); }),
    mute: make((d) => { speaker(d); for (let i = 0; i < 5; i++) { d.px(10 + i, 6 + i - 1, 'r'); d.px(14 - i, 6 + i - 1, 'r'); } }),
    tune: make(({ px }) => { for (const [y, x] of [[3, 9], [8, 4], [13, 10]]) { px(1, y, 'g', 14, 1); px(x, y - 1, 'w', 2, 3); px(x - 1, y, 'w', 4, 1); } }),
    full: make(({ px }) => { for (const [x, y, w, h] of [[1, 2, 5, 2], [1, 2, 2, 5], [10, 2, 5, 2], [13, 2, 2, 5], [1, 12, 5, 2], [1, 9, 2, 5], [10, 12, 5, 2], [13, 9, 2, 5]]) px(x, y, 'w', w, h); }),
    paw: make(({ map }) => map(['....ww..ww......', '...wwwwwwww.....', '...wwwwwwww.....', '...wwwwwwww.....', '.ww.ww..ww.ww...', 'wwww......wwww..', 'wwww..ww..wwww..', '.ww..wwww..ww...', '....wwwwww......', '...wwwwwwww.....', '...wwwwwwwww....', '...gwwwwwwwg....', '....gwwggwg.....', '.....gg..g......'], 1, 1)),
    hand: make(({ map }) => map(['..ii............', '.iwwi...........', '.iwwi...........', '.iwwi...........', '.iwwiii.........', '.iwwiwwii.......', '.iwwiwwiwwi.....', 'iiwwiwwiwwiii...', 'iwiwwwwwwwiwwi..', 'iwwwwwwwwwwwwi..', 'iwwwwwwwwwwwwi..', '.iwwwwwwwwwwwi..', '..iwwwwwwwwwgi..', '..iwwwwwwwwgi...', '...iwwwwwwggi...', '...iiiiiiiii....'])),
  };
})();
/* 彩虹圖示中央要鏤空 */
{ const g = Icons.rainbow.getContext('2d'); for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x + 0.5 - 8, y + 0.5 - 12) <= 3.6) g.clearRect(x, y, 1, 1); }

/* ── 題款：把系統中文字縮到像素格上，再逐點顯現 ── */
const Sign = {
  st: 0, t: 0, W: 0, H: 0, buf: null, thr: null, img: null, hold: 6.5, place: null, next: null,
  size() { return VIEW.W < 230 ? 26 : 30; },
  draw(text) {
    const s = this.size(), ch = [...text], gap = 2, W = s + 6, H = ch.length * (s + gap) + 4, Q = 4, c = document.createElement('canvas'); c.width = W * Q; c.height = H * Q;
    const g = c.getContext('2d', { willReadFrequently: true }); g.font = `500 ${s * Q}px "PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei","Heiti TC",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    ch.forEach((q, i) => g.fillText(q, W / 2 * Q, (1 + i * (s + gap) + Math.round(s * 0.88)) * Q));
    // 每格取 4×4 個樣本，覆蓋過半才點亮，複雜的字也不會糊成一團
    const a = g.getImageData(0, 0, W * Q, H * Q).data, ink = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0; for (let v = 0; v < Q; v++) for (let u = 0; u < Q; u++) n += a[((y * Q + v) * W * Q + x * Q + u) * 4 + 3]; ink[y * W + x] = n > 0.48 * 255 * Q * Q ? 1 : 0; }
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x] === 1;
    this.img = new ImageData(W, H); this.thr = new Float32Array(W * H); const d = this.img.data; this.buf = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4, f = on(x, y), sh = !f && (on(x - 1, y - 1) || on(x - 1, y) || on(x, y - 1)), hal = !f && !sh && (on(x + 1, y) || on(x, y + 1) || on(x + 1, y + 1));
      const col = f ? [250, 255, 240, 255] : sh ? [10, 26, 28, 205] : hal ? [10, 26, 28, 95] : [0, 0, 0, 0]; for (let i = 0; i < 4; i++) this.buf[k + i] = col[i];
      this.thr[y * W + x] = 0.62 * (y / H) + 0.38 * hash2(x, y, 7); d[k + 3] = 0;
    }
    this.W = W; this.H = H; const cv = $('glyphs'); cv.width = W; cv.height = H; this.fit();
  },
  fit() { const k = Math.min(VIEW.S, Math.max(1, Math.round(innerHeight * VIEW.k / 290))) / VIEW.k, cv = $('glyphs'); document.documentElement.style.setProperty('--px', k + 'px'); if (this.W) { cv.style.width = this.W * k + 'px'; cv.style.height = this.H * k + 'px'; } },
  paint(p) { const { W, H, buf, thr, img } = this, d = img.data; for (let i = 0; i < W * H; i++) { const v = thr[i] < p ? 1 : 0, k = i * 4; d[k] = buf[k]; d[k + 1] = buf[k + 1]; d[k + 2] = buf[k + 2]; d[k + 3] = v ? buf[k + 3] : 0; } $('glyphs').getContext('2d').putImageData(img, 0, 0); },
  seal(ic) { // 朱印：圖示的剪影
    const c = $('seal'), g = c.getContext('2d'), m = ic.getContext('2d').getImageData(0, 0, 16, 16).data; c.width = c.height = 20; g.fillStyle = '#c8402f'; g.fillRect(1, 0, 18, 20); g.fillRect(0, 1, 20, 18); g.clearRect(19, 6, 1, 2); g.clearRect(4, 19, 3, 1); g.clearRect(0, 13, 1, 1);
    g.fillStyle = '#fff1df'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (m[(y * 16 + x) * 4 + 3] > 100) g.fillRect(x + 2, y + 2, 1, 1);
  },
  /* 天氣的題款：在森林和在海邊各有各的說法 */
  show(key, hold = 6.5) { const w = (Shore.sea ? Ocean.WEATHERS : WEATHERS)[key]; this.say(w.name, w.note, Icons[key], hold); },
  /* 牌子還掛著時先收起來，再換下一塊 */
  say(name, note, icon, hold = 6, place = null) {
    if (this.st && this.st < 3) { this.next = [name, note, icon, hold, place]; this.st = 3; this.t = 0; $('sign').classList.remove('on'); return; } if (this.st) { this.next = [name, note, icon, hold, place]; return; }
    this.draw(name); this.seal(icon); $('note').textContent = note; $('say').textContent = `${name}，${note}`; this.st = 1; this.t = 0; this.hold = hold; this.place = place; this.next = null; $('sign').classList.add('on'); if (REDUCED.matches) this.paint(2);
  },
  /* 已經離開那個地方了，牌子就提早收起來 */
  away() { this.next = null; this.place = null; if (this.st && this.st < 3) { this.st = 3; this.t = 0; $('sign').classList.remove('on'); } },
  tick(dt) {
    if (!this.st) return; this.t += dt; const IN = 1.1, OUT = this.next ? 0.45 : 0.9;
    if (this.st === 1) { if (!REDUCED.matches) this.paint(this.t / IN * 1.05); if (this.t > IN) { this.paint(2); this.st = 2; this.t = 0; } }
    else if (this.st === 2) { if (this.t > this.hold) { this.st = 3; this.t = 0; $('sign').classList.remove('on'); } }
    else { if (!REDUCED.matches) this.paint(1.05 - this.t / OUT * 1.05); if (this.t > OUT) { this.paint(-1); this.st = 0; if (this.next) this.say(...this.next); } }
  },
};

/* ── 底部工具列與設定面板 ── */
const UI = {
  idle: 0, hidden: false, btn: {}, toastT: 0, pend: null, hintT: 0,
  init() {
    const put = (el, ic) => { const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(Icons[ic], 0, 0); el.prepend(c); return c; };
    WEATHER_KEYS.forEach((k, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.tip = WEATHERS[k].name; b.setAttribute('aria-label', WEATHERS[k].name); put(b, k); b.append(document.createElement('i'));
      b.addEventListener('click', () => this.pick(k)); $('weathers').append(b); this.btn[k] = b;
    });
    for (const [id, ic] of [['b-folk', 'paw'], ['b-dice', 'dice'], ['b-sound', 'sound'], ['b-tune', 'tune'], ['b-full', 'full']]) put($(id), ic);
    $('b-folk').addEventListener('click', () => Folk.panel()); $('b-dice').addEventListener('click', () => this.shuffle()); $('b-sound').addEventListener('click', () => this.toggleSound()); $('b-tune').addEventListener('click', () => this.panel()); $('b-full').addEventListener('click', () => this.full()); $('p-close').addEventListener('click', () => this.panel(false)); $('p-reset').addEventListener('click', () => { Prefs.v = { ...Prefs.def, muted: Prefs.v.muted, lifted: Prefs.v.lifted, met: Prefs.v.met, beach: Prefs.v.beach, dived: Prefs.v.dived, fed: Prefs.v.fed }; this.sync(); this.changed(); });
    if (!document.fullscreenEnabled) $('b-full').hidden = true;
    new ResizeObserver(() => document.documentElement.style.setProperty('--hud', $('hud').offsetHeight + 'px')).observe($('hud'));
    // 設定欄位：data-k 對應偏好名稱
    for (const e of document.querySelectorAll('#panel [data-k]')) e.addEventListener('input', () => { const k = e.dataset.k; Prefs.v[k] = e.type === 'checkbox' ? e.checked : +e.value; this.label(e); this.changed(); });
    this.sync(); this.mark();
    Weather.listeners.push((k) => { this.mark(); this.pend = k; });
    const wake = () => this.wake(); addEventListener('pointermove', wake, { passive: true }); addEventListener('pointerdown', wake, { passive: true }); addEventListener('focusin', wake);
    // 游標：像素小手
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(Icons.hand, 0, 0, 32, 32); try { $('scene').style.cursor = `url(${c.toDataURL()}) 5 2, pointer`; } catch {}
    { const h = $('hint'), k = put(h, 'hand'); k.className = 'hand'; }
  },
  changed() { Prefs.apply(); Prefs.save(); },
  label(e) { const o = e.closest('label')?.querySelector('output'); if (o) o.textContent = e.value + (e.dataset.u || ''); if (e.type === 'range') e.style.setProperty('--v', ((e.value - e.min) / (e.max - e.min) * 100) + '%'); },
  sync() { for (const e of document.querySelectorAll('#panel [data-k]')) { const v = Prefs.v[e.dataset.k]; if (e.type === 'checkbox') e.checked = v; else if (e.type === 'radio') e.checked = +e.value === v; else e.value = v; this.label(e); } this.soundIcon(); },
  mark() { for (const k in this.btn) { const on = k === Weather.key; this.btn[k].setAttribute('aria-pressed', on); if (!on) this.btn[k].lastChild.style.width = ''; } $('b-dice').setAttribute('aria-pressed', Weather.auto); },
  pick(k) { const same = k === Weather.key; Weather.auto = false; Weather.go(k, 7); this.mark(); if (same) this.toast(`停在${WEATHERS[k].name}`); },
  shuffle() { Weather.auto = true; Weather.go(Weather.pickNext(), 7); this.mark(); },
  async unlock() { if (Prefs.v.muted || Sound.ready) { $('hint').classList.remove('on'); return; } $('hint').classList.remove('on'); try { await Sound.start(); Shore.after(0); if (Sound.ready && !Ocean.Sound.ready) await Ocean.Sound.start(Sound.ctx); } catch (e) { console.warn(e); } this.soundIcon(); },
  async toggleSound() { if (!Sound.ready) { Prefs.v.muted = false; Sound.setMuted(false); await this.unlock(); } else { Prefs.v.muted = !Prefs.v.muted; Sound.setMuted(Prefs.v.muted); } Ocean.Sound.setMuted(Prefs.v.muted); this.soundIcon(); Prefs.save(); },
  soundIcon() { const on = Sound.ready && !Prefs.v.muted, b = $('b-sound'), g = b.querySelector('canvas')?.getContext('2d'); if (!g) return; g.clearRect(0, 0, 16, 16); g.drawImage(on ? Icons.sound : Icons.mute, 0, 0); b.dataset.tip = on ? '關閉聲音' : '開啟聲音'; b.setAttribute('aria-label', b.dataset.tip); b.setAttribute('aria-pressed', on); },
  panel(open = $('panel').hidden) { if (open && innerWidth < 860 && !$('folk').hidden) Folk.panel(false); $('panel').hidden = !open; $('b-tune').setAttribute('aria-expanded', open); if (open) $('p-close').focus({ preventScroll: true }); else if ($('panel').contains(document.activeElement) || document.activeElement === document.body) $('b-tune').focus({ preventScroll: true }); },
  async full() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { this.toast('這個視窗不支援全螢幕'); } },
  /* 畫面下方的提示：一次只講一件事，做過就不再出現 */
  hint(s, sec) { $('hint-t').textContent = s; $('hint').classList.add('on'); this.hintT = sec; this.hintAt = 0; },
  usedTap() { if (this.tapping) { this.tapping = false; $('hint').classList.remove('on'); this.hintT = 0; } Prefs.v.met = true; Prefs.save(); },
  usedLift() { if (this.lifting) { this.lifting = false; $('hint').classList.remove('on'); this.hintT = 0; } if (!Prefs.v.lifted) { Prefs.v.lifted = true; Prefs.save(); } },
  toast(s, sec = 1.8) { const t = $('toast'); t.textContent = s.replace(/(\d) /g, '$1\u00a0'); t.classList.add('on'); this.toastT = sec; },
  hide(h = !this.hidden) { this.hidden = h; document.body.classList.toggle('bare', h); if (h) { this.panel(false); Folk.panel(false); Play.close(); document.activeElement?.blur?.(); } },
  wake() { this.idle = 0; document.body.classList.remove('idle'); },
  tick(dt) {
    Sign.tick(dt); if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').classList.remove('on'); if (this.hintT > 0 && (this.hintT -= dt) <= 0) { $('hint').classList.remove('on'); this.lifting = this.tapping = false; }
    const quiet = !Shore.sea && !Cam.intro && !Room.on && !$('hint').classList.contains('on');
    if (!Prefs.v.met && !this.toldTap && quiet && (this.hintAt = (this.hintAt || 0) + dt) > 2.5) { this.toldTap = this.tapping = true; this.hint('點地面，狗狗就會跑過去；點狗狗可以摸摸牠', 10); }
    else if ((Prefs.v.met || this.toldTap) && !Prefs.v.lifted && !this.lifting && !this.lifted && quiet && (this.hintAt = (this.hintAt || 0) + dt) > 6) { this.lifted = this.lifting = true; this.hint('往下拖曳，就能從高處俯視森林', 9); }
    else if (Prefs.v.lifted && !Prefs.v.beach && !this.toldBeach && quiet && (this.hintAt = (this.hintAt || 0) + dt) > 16) { this.toldBeach = true; this.hint('往右一直走，會走到海邊', 9); }
    if (this.pend && (Weather.k > 0.3 || Weather.k >= 1)) { Sign.show(this.pend); (Shore.sea ? Ocean.Sound : Sound).chime({ sunset: 1, night: 1, storm: 1, fog: 2, overcast: 2, snow: 2, aurora: 1, tears: 1, meteor: 1 }[this.pend] || 0); this.pend = null; }
    // 目前天氣圖示下方的進度：距離下一次隨機變化還有多久
    const b = this.btn[Weather.key]; if (b) { const k = Weather.auto ? clamp(Weather.timer / Weather.hold) : 1, w = Math.round(k * 15) * 2 + 'px'; if (b.lastChild.style.width !== w) b.lastChild.style.width = w; }
    this.idle += dt; if (this.idle > 4.5 && $('panel').hidden && $('folk').hidden && !Play.who && !Lift.on && !$('hud').matches(':hover') && !$('lift').matches(':hover, :focus-visible') && !Ocean.Gauge.drag && !$('sea-gauge').matches(':hover, :focus-visible') && !$('hud').querySelector(':focus-visible')) document.body.classList.add('idle');
  },
};

/* ── 鏡頭高度：一棵松樹當刻度，小鳥停在目前的高度 ──
   樹腳是平視，樹梢是俯視；拖曳小鳥、點樹上任何一處、或用方向鍵都可以 */
const Lift = {
  on: false, id: null, sig: '', t: 0, last: 0, flap: 0, W: 22, H: 92, top: 9, bot: 82,
  init() {
    const el = $('lift'), set = (e) => { const r = $('lift-c').getBoundingClientRect(), y = (e.clientY - r.top) / r.height * this.H; Cam.lift((this.bot - y) / (this.bot - this.top)); };
    el.addEventListener('pointerdown', (e) => { if (e.button) return; this.on = true; this.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch {} set(e); });
    el.addEventListener('pointermove', (e) => { if (this.on && e.pointerId === this.id) set(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => { if (e.pointerId === this.id) { this.on = false; this.id = null; } });
    el.addEventListener('wheel', (e) => { if (e.ctrlKey) return; e.preventDefault(); Cam.lift(Cam.at - clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * 0.00115); }, { passive: false });
    el.addEventListener('keydown', (e) => { const g = Cam.at, v = { ArrowUp: g + 0.06, ArrowRight: g + 0.06, ArrowDown: g - 0.06, ArrowLeft: g - 0.06, PageUp: g + 0.25, PageDown: g - 0.25, Home: 0, End: 1 }[e.key]; if (v === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); Cam.lift(v); });
    // 松樹的輪廓：每層枝葉往下漸寬，邊緣有鋸齒
    this.tree = []; for (let y = 8; y < 80; y++) { const k = (y - 8) / 72, q = ((y - 8) % 12) / 12, w = 1 + k * 5.2 + q * (1.4 + k * 2.6) + (hash2(y, 3, 5) - 0.5) * 1.2; this.tree.push([y, Math.max(0, Math.round(w)), q]); }
    this.tick(0);
  },
  tick(dt) {
    const e = Room.on ? Room.cam.e : Cam.e, moving = Math.abs(e - this.last) > 0.0006; this.last = e; if (moving) this.t += dt; const pct = Math.round(e * 100), f = moving ? Math.floor(this.t * 9) % 2 + 1 : 0, y = Math.round(lerp(this.bot, this.top, e)), sig = y + '|' + f; if (pct !== this.pct) { this.pct = pct; const el = $('lift'); el.setAttribute('aria-valuenow', pct); el.setAttribute('aria-valuetext', pct < 12 ? '平視' : pct < 45 ? '微微俯視' : pct < 80 ? '半空俯視' : '俯視'); }
    if (sig === this.sig) return; this.sig = sig; const g = $('lift-c').getContext('2d'), px = (x, Y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, Y, w, h); }; g.clearRect(0, 0, this.W, this.H);
    // 走過的高度是亮的，還沒到的是夜色的松影
    for (const [Y, w, q] of this.tree) { const lit = Y >= y, c = lit ? (q > 0.7 ? '#4f8a4a' : q > 0.35 ? '#6fae55' : '#8fc860') : q > 0.6 ? '#1c3a34' : '#2a4f45'; px(10 - w, Y, c, w * 2 + 1); if (lit && w > 2) px(10 - w, Y, '#3f7544', 1); if (hash2(Y, 9, 2) > 0.72) px(10, Y, lit ? '#8a6242' : '#33453a'); }
    px(9, 80, '#7a5236', 3, 5); px(9, 80, '#5b3c28', 1, 5); px(3, 85, '#5d9a4c', 16, 1); px(1, 86, '#3f7544', 20, 2); for (const x of [2, 5, 14, 17, 19]) px(x, 84, '#6fae55');
    this.bird(px, 11, y, f);
  },
  /* 小鳥 9×7：停著、舉翅、壓翅 */
  bird(px, cx, cy, f) {
    const K = { i: '#0d1b1a', w: '#fff6dc', y: '#ffcf5c', o: '#e98f3a', d: '#c98a2c' }, M0 = [['...iii....', '..iyyyi...', '..iyiyoo..', 'iiyyyyi...', 'idddyyi...', '.iddyyi...', '..iiii....'], ['.ii.iii...', '.idiyyyi..', '.iddyiyoo.', 'iiddyyyi..', '.iyyyyi...', '..iiii....', '..........'], ['...iii....', '..iyyyi...', '..iyiyoo..', 'iiyyyyi...', '.iddyyi...', '.iddii....', '..ii......']][f];
    M0.forEach((r, y) => [...r].forEach((c, x) => { if (K[c]) px(cx - 5 + x, cy - 4 + y, K[c]); }));
  },
};
