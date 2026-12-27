/* ───────── 海這一側的介面 ─────────
   工具列、設定、題款和提示都與森林共用，這裡只有海才有的：測深標尺、生物名牌、水層與地標的名字 */
const $ = (id) => document.getElementById('sea-' + id);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)'), COARSE = matchMedia('(pointer: coarse)');
const QMIN = -563; // 鏡頭最低到沉船甲板的高度，沙地在畫面下緣

/* ── 設定：與森林同一份，換成海這邊的用法 ── */
const Prefs = {
  get v() { return Land.prefs.v; }, save() { Land.prefs.save(); },
  apply() {
    const v = this.v; Sound.setVolume(Math.pow(v.vol / 100, 1.6)); Sound.setMuted(v.muted); Sound.setMix('surf', v.water / 100); Sound.setMix('under', v.under / 100); Sound.setMix('animal', v.animal / 100);
    FX.dof = v.dof / 100; FX.shafts = v.shafts / 100; FX.dust = v.dust / 100; World.windMul = World.waveMul = v.wind / 100; FX.flash = REDUCED.matches ? 0.25 : 1; // 減少動態時，閃電也不大片閃爍
  },
};

/* ── 水層與地標 ── */
const ZONES = [
  { k: 'shoal', y: 0, name: '淺海', note: '陽光照得到的沙坡' },
  { k: 'open', y: -150, name: '大洋', note: '沙坡越來越深，四面都是藍' },
  { k: 'floor', y: -440, name: '深處', note: '光慢慢變淡，偶爾有影子路過' },
];
const PLACES = [
  { k: 'wreck', x: Marks.wreck[0], y: -560, r: 150, name: '沉船', note: '躺在沙地上的老木船' },
];
const zoneAt = (y) => { if (y > -30) return null; let z = ZONES[0]; for (const q of ZONES) if (y < q.y) z = q; return z; };

/* ── 水層與地標的小印章：16×16 的剪影 ── */
const Icons = (() => {
  const shape = (...rows) => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.fillStyle = '#f2fbf6'; rows.forEach((s, y) => [...s].forEach((ch, x) => { if (ch !== '.') g.fillRect(x, y, 1, 1); })); return c; };
  return {
    shoal: shape('................', '......wwww......', '....ww.ww.ww....', '...w.w.ww.w.w...', '..ww.w.ww.w.ww..', '..w..w.ww.w..w..', '.ww..w.ww.w..ww.', '.w.w.w.ww.w.w.w.', '.w.w.w.ww.w.w.w.', '.ww..w.ww.w..ww.', '..ww.w.ww.w.ww..', '...ww.wwww.ww...', '....wwwwwwww....', '.....wwwwww.....', '....wwwwwwww....'),
    open: shape('................', '................', '................', '......ww........', '.....wwww.......', '...wwwwwwwww..w.', '..wwwwwwwwwwwww.', '.ww.wwwwwwwwww..', '.wwwwwwwwwwwww..', '..wwwwwwwwwwwww.', '....wwwwwwww..w.', '.....ww.........', '......w.........'),
    floor: shape('................', '................', '.......w........', '......www.......', '......www.......', '..wwwwwwwwwww...', '...wwwwwwwww....', '....wwwwwww.....', '.....wwwww......', '....wwwwwww.....', '....www.www.....', '...ww.....ww....', '...w.......w....'),
    villa: shape('................', '.......ww.......', '......wwww......', '.....wwwwww.....', '....wwwwwwww....', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '....w..ww..w....', '....w..ww..w....', '....w..ww..w....', '.wwwwwwwwwwwwww.', '...w..w..w..w...', '...w..w..w..w...', '................', '.ww..ww..ww..ww.', '...ww..ww..ww...'),
    wreck: shape('......www.......', '.....w...w......', '.....w...w......', '......www.......', '...wwwwwwwww....', '.......w........', '.......w........', '.......w........', '.w.....w.....w..', 'www....w....www.', '.ww....w....ww..', '..www..w..www...', '....wwwwwww.....', '......www.......'),
  };
})();

/* ── 題款：借用森林那一塊 ── */
const Sign = { show(name, note, icon, hold, place) { Land.sign.say(name, note, Icons[icon], hold, place); }, away() { Land.sign.away(); }, get place() { return Land.sign.place; } };

/* 進入新的水層或到了某個地方，待得夠久才報上名字，同一個地方短時間內不重複 */
const Where = {
  cur: null, t: 0, told: {}, zone: undefined,
  tick(dt) {
    const y = CAM.y, p = CAM.e > 0 || y > -30 ? null : PLACES.find((p) => hyp(CAM.px - p.x, CAM.y - p.y) < p.r) || zoneAt(y); if (p !== this.cur) { this.cur = p; this.t = 0; if (Sign.place && Sign.place !== (p && p.k)) Sign.away(); } if (!p || Cam.drag && Math.abs(Cam.qv) > 260) return; const now = World.time;
    if ((this.t += dt) > (p.r ? 1.5 : 0.9) && !(now - this.told[p.k] < 70)) { this.told[p.k] = now; if (p.r) { const z = zoneAt(y); if (z) this.told[z.k] ??= now - 40; } Sign.show(p.name, p.note, p.k, 4.6, p.k); }
  },
};


/* ── 測深標尺 ──
   一張小小的剖面圖：左上是沙灘，右下是沉船。點哪裡，鏡頭就去哪裡 */
const Gauge = {
  W: 30, H: 0, sea: 27, k: 2, bg: null, g: null, t: 0, showT: 0, drag: false, lq: 0, face: 1, on: false,
  row(q) { return q > 0 ? lerp(this.sea, 7, q / TILT) : lerp(this.sea, this.H - 20, q / QMIN); },
  at(r) { return r < this.sea ? clamp((this.sea - r) / (this.sea - 7)) * TILT : clamp((r - this.sea) / (this.H - 20 - this.sea)) * QMIN; },
  yRow(y) { return this.row(y - EYE); }, colX(c) { return lerp(XG - 90, XR + 60, c / (this.W - 1)); }, col(x) { return Math.round((x - XG + 90) / (XR - XG + 150) * (this.W - 1)); },
  init() {
    const el = $('gauge'); this.g = $('gauge-c').getContext('2d'); this.fit();
    const go = (e) => { const r = $('gauge-c').getBoundingClientRect(); let q = this.at((e.clientY - r.top) / r.height * this.H); if (Math.abs(q) < 26) q = 0; Cam.release(); Cam.to(q, clamp(this.colX((e.clientX - r.left) / r.width * this.W - 0.5), XG, XR)); this.showT = 2.4; };
    el.addEventListener('pointerdown', (e) => { if (e.button) return; try { el.setPointerCapture(e.pointerId); } catch {} this.drag = true; go(e); }); el.addEventListener('pointermove', (e) => { if (this.drag) go(e); }); const end = () => { this.drag = false; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('focus', () => { this.showT = 3; });
  },
  fit() { const room = innerHeight - document.getElementById('hud').offsetHeight - 70; this.k = room < 230 ? 1 : 2; const h = Math.floor(clamp(room * 0.74 / this.k, 100, 176)); if (h !== this.H) { this.H = h; const c = $('gauge-c'); c.width = this.W; c.height = h; this.paint(); } const c = $('gauge-c'); c.style.width = this.W * this.k + 'px'; c.style.height = this.H * this.k + 'px'; },
  /* 剖面圖：海水一層層變深，沙坡從左上一路降到右下 */
  paint() {
    const { W, H, sea } = this, c = (this.bg = document.createElement('canvas')); c.width = W; c.height = H; const g = c.getContext('2d'), px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const L = [[0, '#58d0cb'], [0.08, '#38b0d4'], [0.3, '#2488c4'], [0.62, '#1a66a8'], [1, '#134c8a']]; for (let y = sea; y < H; y++) { const u = (y - sea) / (H - sea); let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const f = (u - L[i][0]) / (L[i + 1][0] - L[i][0]); for (let x = 0; x < W; x++) px(x, y, f > (B[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? L[i + 1][1] : L[i][1]); }
    // 沙：上面是曬得到太陽的暖色，越深越偏藍灰；每一段三個顏色依序是沙面、沙粒、沙底
    const D = [['#ffeab8', '#ecc98c', '#dcb27a'], ['#f4dcaa', '#d8b482', '#c39a72'], ['#cfc3a8', '#ae9c88', '#948176'], ['#a9b3b6', '#8b8a92', '#706f80']];
    for (let x = 0; x < W; x++) { const t = Math.max(sea, Math.round(this.yRow(Sea.prof(this.colX(x) - 44)))); for (let y = t; y < H; y++) { const u = (y - sea) / (H - sea) * 3, i = Math.min(2, Math.floor(u)), c = D[u - i > (B[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? i + 1 : i], d = y - t; px(x, y, d < 1 ? c[0] : d < 2 || hash2(x, y, 3) < 0.07 ? c[1] : c[2]); } }
    { const x = this.col(Marks.wreck[0]), y = Math.round(this.yRow(-590)); px(x - 3, y, '#8a5f43', 8, 2); px(x - 2, y + 2, '#5e3f33', 6, 1); px(x + 1, y - 4, '#8a5f43', 1, 4); px(x - 2, y - 2, '#8a5f43', 1, 2); }
  },
  draw() {
    const { W, H, sea, g } = this, E = Weather.env, px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, css = (a, k = 1) => `rgb(${a.map((v) => (clamp(v * k) * 255) | 0).join(' ')})`, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], S = [E.sky0, E.sky1, E.sky2, E.sky3].map((c) => css(c));
    for (let y = 0; y < sea; y++) { const u = y / sea * 3, i = Math.min(2, Math.floor(u)), f = u - i; for (let x = 0; x < W; x++) px(x, y, f > (B[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? S[i + 1] : S[i]); } if (E.stars > 0.4) for (let i = 0; i < 9; i++) px((hash2(i, 3) * W) | 0, (hash2(i, 9) * (sea - 9)) | 0, '#dfe9ff');
    g.drawImage(this.bg, 0, 0); const n = E.stars > 0.5, sand = n ? '#7d7a86' : '#f2cf90', leaf = n ? '#2c5a58' : '#4aa552', m = 2; px(0, sea - 1, sand, 6, 1); px(0, sea - 2, sand, 4, 1); px(m, sea - 7, n ? '#4a4048' : '#8a5f3c', 1, 5); px(m - 2, sea - 8, leaf, 5, 1); px(m + 3, sea - 7, leaf, 1, 1); px(m - 1, sea - 9, leaf, 3, 1);
    const T = World.time; for (let x = 0; x < W; x++) if (Math.sin(x * 0.9 + T * 2) > 0.5) px(x, sea, '#e8fbf4');
    const q = Cam.q, y = Math.round(this.row(q)), dx = CAM.px - (this.lx ?? CAM.px); this.lx = CAM.px; if (Math.abs(dx) > 0.4) this.face = Math.sign(dx); const x = clamp(this.col(CAM.px), 7, W - 8), s = this.face;
    if (q > 24) { const up = Math.sin(T * 7) > 0; px(x - 1, y, '#ffffff', 3, 1); px(x + 2 * s, y, '#ffb24a'); if (up) { px(x - 3, y - 2, '#fff', 2, 1); px(x + 2, y - 2, '#fff', 2, 1); px(x - 2, y - 1, '#fff'); px(x + 2, y - 1, '#fff'); } else { px(x - 4, y + 1, '#fff', 2, 1); px(x + 3, y + 1, '#fff', 2, 1); px(x - 2, y, '#fff'); px(x + 2, y, '#fff'); } }
    else { px(x - 4, y - 2, '#e8a92c', 9, 5); px(x - 3, y - 2, '#ffd35a', 7, 3); px(x - 5, y - 1, '#e8a92c', 11, 3); px(x - 1, y - 4, '#e8a92c', 3, 2); px(x + 2 * s, y - 1, '#0d2c46', 2, 2); px(x + 2 * s, y - 1, '#9fe6f0', 1, 1); px(x - 2 * s, y - 1, '#0d2c46'); px(x - 6 * s, y + (Math.sin(T * 14) > 0 ? -1 : 0), '#ff8f6b', 1, 2); if (Math.sin(T * 1.7) > 0.3) px(x - 5 * s, y - 4 - ((T * 5) % 4 | 0), '#dff7f4'); }
  },
  tick(dt) {
    if (Math.abs(Cam.q - this.lq) > 0.6) { this.lq = Cam.q; this.showT = Math.max(this.showT, 1.8); } this.showT -= dt; this.t -= dt; if (this.t > 0) return; this.t = 1 / 15; if (UI.hidden || document.body.classList.contains('idle')) return; this.draw();
    const on = this.showT > 0 || this.drag, d = $('depth'); if (on !== this.on) { this.on = on; d.classList.toggle('on', on); } if (!on) return; const y = CAM.y, m = Math.round(metres(y)), z = zoneAt(y), [b, s, t] = [d.children[0], d.children[1], d.children[2]]; if (Cam.q > 24) { b.textContent = '俯視'; s.textContent = ''; t.textContent = '從空中往下看'; } else if (y > -8) { b.textContent = '海平面'; s.textContent = ''; t.textContent = CAM.px < diveFrom() ? '沙灘' : '外海'; } else { b.textContent = Math.max(1, m); s.textContent = '公尺深'; t.textContent = (z || ZONES[0]).name; }
    d.style.transform = `translateY(${Math.round((this.row(Cam.q) * this.k + 6) - d.offsetHeight / 2)}px)`; const el = $('gauge'); el.setAttribute('aria-valuenow', Cam.q > 24 ? Math.round(Cam.e * 100) : -m); el.setAttribute('aria-valuetext', Cam.q > 24 ? '俯視' : y > -8 ? '海平面' : `水深 ${m} 公尺，${(z || ZONES[0]).name}`);
  },
};

/* ── 生物名牌：滑鼠停在牠身上，或鏡頭正跟著牠 ── */
const Tag = {
  f: null, thing: null, t: 0, on: false, txt: '', x: 0, y: 0, note: '', noteT: 0, lead: 0, el: null,
  tick(dt) {
    this.el ??= $('tag'); this.noteT -= dt; this.lead -= dt; const el = this.el, fol = Cam.follow || Cam.who, h = Mouse.on && !Cam.drag && !UI.hidden && !(Cam.follow && Mouse.still > 0.5) ? Mouse.hover : null; /* 跟著游的時候手沒動，名牌就留給主角 */ let f = null, name = '', say = '', lead = false, p, up = 0;
    if (h && h.thing) { name = h.thing; say = h.say; p = proj(h.x, h.y, h.z); up = h.up; } else { f = h && h.f && !h.f.dead ? h.f : fol && !fol.dead && (Cam.follow ? this.lead > 0 || this.noteT > 0 : this.lead > 0) ? fol : null; if (f) { name = f.S.name; say = this.noteT > 0 && f === fol ? this.note : f.say || ''; lead = f === Cam.follow; p = proj(f.x, f.y, f.z); up = Math.min(46, f.mo.y1 * f.sc); } }
    const on = !!name && p.p > 0 && Prefs.v.tag && !UI.hidden; if (on !== this.on) { this.on = on; el.classList.toggle('on', on); } if (!on) return; const s = name + '|' + say + lead; if (s !== this.txt) { this.txt = s; el.children[0].textContent = name; el.children[1].textContent = say; el.classList.toggle('lead', lead); this.w = el.offsetWidth; this.h = el.offsetHeight; }
    const k = VIEW.S / VIEW.k, x = clamp(p.x * k - this.w / 2, 8, innerWidth - this.w - 8), y = clamp((p.y - up * p.p) * k - this.h - 10, 8, innerHeight - this.h - 8); el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  },
};

/* ── 提示：一次只講一件事，做過就不再出現 ── */
const UI = {
  hintK: '', quiet: 0, told: {}, shoreT: 0,
  get hidden() { return Land.ui.hidden; },
  hint(k, s, sec) { this.told[k] = true; this.hintK = k; Land.ui.hint(s, sec); this.quiet = 0; }, unhint(k) { if (k && this.hintK === k) { Land.ui.unhint(); this.hintK = ''; this.quiet = 0; } },
  /* 在沙灘前面想往下潛：提醒要先往右到海上 */
  shore() { const n = World.time; if (this.hidden || this.shoreT > n) return; this.shoreT = n + 25; this.unhint(this.hintK); this.hint('shore', COARSE.matches ? '手指往左滑到海上，就能往下潛' : '再往右一點到海上，就能往下潛', 5); },
  did(k, pref) { this.unhint(k); this.told[k] = true; if (pref && !Prefs.v[pref]) { Prefs.v[pref] = true; Prefs.save(); } },
  toast(s, sec) { Land.ui.toast(s, sec); },
  tick(dt) {
    Where.tick(dt); if (this.hintK && !Land.ui.hinting) { this.hintK = ''; this.quiet = 0; } const q = !Land.ui.hinting && !this.hidden && !Villa.on && CAM.hx > XG - 1; if (q) this.quiet += dt; const touch = COARSE.matches, go = (k, s, wait, sec) => { if (!q || this.told[k] || this.quiet < wait) return false; this.hint(k, s, sec); return true; };
    if (!Prefs.v.dived && go('dive', CAM.px <= diveFrom() ? (touch ? '手指往左滑到海上，再往上滑就能潛水' : '往右移到海上，再往下捲就能潛水') : touch ? '手指往上滑，就能潛進海裡' : '往下捲，或按住往上拖，就能潛進海裡', 3, 12)); else if (!Prefs.v.fed && CAM.y < -40 && go('feed', '點水裡撒飼料，點魚就跟著牠游', 5, 10)); if (this.hintK === 'dive' && CAM.y < -60) this.did('dive', 'dived');
  },
};
