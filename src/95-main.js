/* ───────── 啟動、鏡頭導演、輸入、主迴圈 ───────── */

/* ── 鏡頭導演 ──
   鏡頭能左右平移，也能從平視一路升到樹冠上方俯視。沒人操作時在幾個景點之間緩慢移動，
   看到動物會跟著牠走一段，有時升到半空，偶爾把焦點拉到遠方再拉回來。使用者一操作就讓出控制權 */
const LANDR = SHORE.HAND + 60; // 森林這邊的鏡頭最右到哪裡：再過去就換海邊的鏡頭帶
const Cam = {
  x: 0, v: 0, tx: 0, e: 0, ev: 0, te: 0, goal: null, holdE: 0, low: 0, intro: 0, px: 0, py: 0, over: 0, roll: 0, /* 橫向滾輪還沒走完的距離，和海那邊一樣分幾格補上 */ look: false, userT: 0, focusT: 0, shotT: 0, dur: 14, who: null, rack: 0, rackAt: 0, walk: false, legs: 0, keys: 0, ekeys: 0, fkeys: 0,
  SPOTS: [0, 330, 480, -300, -480, -120, 170], PATH: [560, 700, 860, 1000, 1160, 1300], to: null, toT: 0,
  VIEWS: { aurora: [170, 60, 110], rainbow: [40, 170, 100], sunset: [60, 200, 330], dawn: [-60, 60, 330], night: [40, 170, 0] },
  shot() {
    this.shotT = 0; this.dur = R.range(13, 22); this.who = null; this.rackAt = 0; this.walk = false; const out = this.x > 560;
    // 每隔一陣子就沿著小徑一路走到海邊；已經在半路上時，繼續往海邊、折返，或在附近看看
    if (++this.legs > 7 && R() < 0.4 || out && R() < 0.45) { this.legs = 0; this.walk = true; this.te = this.low = 0; this.dur = 90; this.tx = out && R() < 0.4 ? 330 : LANDR; return; }
    // 高度：看天色的天氣多半平視，其餘時候每隔一兩個鏡頭就升上去看看
    const sky = this.VIEWS[Weather.key], up = R() < (sky ? 0.18 : 0.4) || (!sky && this.low >= 2); this.low = up ? 0 : this.low + 1; this.te = up ? (R() < 0.5 ? R.range(0.88, 1) : R.range(0.3, 0.6)) : R.range(0, 0.06);
    if (!up && R() < 0.35 && Weather.env.fogD < 2) this.rackAt = R.range(5, 9);
    if (Dog && !Dog.sea && !out && Dog.p >= 0.7 && Math.abs(Dog.x - this.x) < 420 && R() < 0.55) { this.who = Dog; return; } // 主角是狗狗：自動運鏡有一半時間跟著牠
    const near = Zoo.list.filter((c) => c !== Dog).filter((c) => !c.hid && (c.land === true || c.land === 'pond') && c.p >= 0.75 && c.p <= 1.45 && Math.abs(c.x - this.x) < 330 && Math.abs(c.x) < CAMR + 60); if (near.length && R() < 0.5) { this.who = R.pick(near); return; }
    const list = out ? this.PATH.filter((q) => Math.abs(q - this.x) < 420) : R() < 0.7 && sky || this.SPOTS, far = list.filter((q) => Math.abs(q - this.x) > 50); this.tx = R.pick(far.length ? far : list);
  },
  /* 帶鏡頭去看某隻動物或某個地方，一直跟到使用者自己移動鏡頭 */
  go(c) { if (Shore.sea) return Room.swap(() => { Shore.home(c.x); this.go(c); }); this.to = c; this.toT = 0; this.who = null; this.intro = 0; this.roll = 0; this.goal = null; this.userT = Math.max(this.userT, 22); },
  /* 使用者改變鏡頭高度：朝目標平滑移動 */
  lift(e) { if (Room.on) { Room.cam.goal = clamp(e); return; } this.goal = clamp(e); this.touch(); },
  /* 目前（或正要前往）的高度；在屋裡指的是屋裡的鏡頭 */
  get at() { const K = Room.on ? Room.cam : this; return K.goal ?? K.e; },
  touch() { this.userT = Math.max(this.userT, 22); this.holdE = 90; this.intro = 0; UI.usedLift(); },
  tick(dt) {
    if (Room.on) { this.roll = 0; return Room.eye(dt); } this.shotT += dt; this.userT -= dt; this.focusT -= dt; this.holdE -= dt; const still = REDUCED.matches, auto = Prefs.v.cam && this.userT <= 0 && !still && !this.intro;
    if (this.keys) { this.v = approach(this.v, this.keys * pace(130, 200), 5, dt); this.userT = 20; this.intro = 0; this.to = null; }
    else if (this.to && !this.drag) {
      const c = this.to, p = Math.max(0.5, c.p || 1), d = clamp(c.x - Folk.shift() / p, -CAMR, LANDR) - this.x; this.toT += dt; this.userT = Math.max(this.userT, 12); this.v = approach(this.v, Math.abs(d) < 2 ? 0 : clamp(d * 1.7, -320, 320), 4, dt); if (c.dead || (c.hid && c.kind !== 'koi')) this.to = null;
    } else if (auto) {
      if (this.shotT > this.dur) this.shot(); if (this.who) { const c = this.who; if (c.hid) { this.who = null; this.dur = this.shotT + 2; this.tx = this.x; } else this.tx = c.x + Math.cos(c.a) * 26; }
      const d = clamp(this.tx, -CAMR, LANDR) - this.x; this.v = approach(this.v, clamp(d * 0.35, ...(this.walk ? [-44, 44] : [-17, 17])) * (Math.abs(d) < 3 ? 0.4 : 1), 0.7, dt); if (this.walk && Math.abs(d) < 6) this.shotT = this.dur;
    } else if (!this.drag) this.v = approach(this.v, 0, 2.6, dt);
    if (!this.drag) this.x += this.v * dt; if (this.roll) { const m = Math.abs(this.roll) < 0.05 ? this.roll : this.roll * (1 - Math.exp(-dt * 20)); this.roll -= m; this.x += m; }
    this.over = Math.max(0, this.x - LANDR); if (this.x < -CAMR || this.x > LANDR) { if (this.x < -CAMR) this.v = this.roll = 0; this.x = clamp(this.x, -CAMR, LANDR); } // 超過右端的部分，換到海那邊時補上
    // 升降：按鍵與慣性用速度，滾輪與滑桿用目標值，自動運鏡走得很慢
    if (this.intro) { this.intro = Math.max(0, this.intro - dt / 7.5); const u = this.intro; this.e = u * u * u * (u * (u * 6 - 15) + 10); this.te = 0; this.ev = 0; }
    else if (this.ekeys) { this.goal = null; this.ev = approach(this.ev, this.ekeys * 0.6, 6, dt); this.touch(); }
    else if (this.drag) this.goal = null;
    else if (this.goal !== null) { this.e = approach(this.e, this.goal, still ? 60 : 6.5, dt); this.ev = 0; if (Math.abs(this.goal - this.e) < 0.0008) { this.e = this.goal; this.goal = null; } }
    else if (auto && this.holdE <= 0) this.ev = approach(this.ev, clamp((this.te - this.e) * 0.5, -0.075, 0.075), 0.8, dt);
    else this.ev = still ? 0 : approach(this.ev, 0, 3.2, dt);
    if (!this.drag && !this.intro) this.e += this.ev * dt; if (this.e <= 0 || this.e >= 1) { this.e = clamp(this.e); this.ev = 0; }
    // 跟著的動物往前後走到畫面外時，鏡頭升高一點把牠留在畫面裡
    if (this.to && !this.drag && !this.intro && this.goal === null && !this.ekeys) { const c = this.to; if (c.z > CAM.zN - 26 && this.e < 0.9) this.e = Math.min(0.9, this.e + dt * 0.16); else if (c.p > 0 && c.p < 0.62 && this.e < 0.5) this.e = Math.min(0.5, this.e + dt * 0.12); }
    // 滑鼠位置帶來些微視差
    const mx = this.drag && this.look ? this.px / 16 : Mouse.on && !still && !this.drag ? Mouse.x / innerWidth - 0.5 : 0, my = Mouse.on && !still && (!this.drag || this.look) ? Mouse.y / innerHeight - 0.5 : 0;
    this.px = approach(this.px, mx * 16, 2.2, dt); this.py = approach(this.py, my * 5, 2.2, dt); CAM.x = clamp(this.x + this.px, -CAMR, LANDR); CAM.sway = this.py + (still ? 0 : Math.sin(World.time * 0.21) * 0.8); CAM.e = this.e;
    // 對焦
    if (this.fkeys) this.focusBy(this.fkeys * dt * 1.3);
    if (this.focusT <= 0) { let f = 1; if (this.to) f = clamp(this.to.p || 1, 0.55, 1.45); if (auto && this.who) f = clamp(this.who.p, 0.7, 1.45); if (auto && this.rackAt && this.shotT > this.rackAt && this.shotT < this.rackAt + 5.5 && this.e < 0.2) f = 0.36; DOF.target = f; }
    DOF.focus = approach(DOF.focus, DOF.target, 1.7, dt);
  },
  focusBy(k) { DOF.target = clamp(DOF.target * Math.exp(k), 0.05, 2.6); this.focusT = 25; const p = DOF.target; UI.toast('對焦在' + (this.e > 0.4 ? (p < 0.82 ? '遠處林地' : p < 1.22 ? '地面' : p < 1.6 ? '樹枝的高度' : '樹冠') : p < 0.09 ? '遠山' : p < 0.32 ? '遠方樹林' : p < 0.7 ? '林間' : p < 1.14 ? '池畔' : p < 1.5 ? '近處草叢' : '眼前的葉子'), 1.4); },
};

/* ── 滑鼠、觸控、鍵盤 ──
   森林這一側的手。左右拖曳：畫面跟著手走；往下拖是升高到俯視，往上拖回到平視。海那一側的在 src/sea/94-input.js，方向完全相同 */
const Hand = {
  id: null, sx: 0, sy: 0, lx: 0, ly: 0, lt: 0, axis: '',
  at(e) { if (!Mouse.on) Mouse.fresh = true; Mouse.on = true; Mouse.x = e.clientX; Mouse.y = e.clientY; },
  down(e) { if (e.pointerType === 'touch') Mouse.on = false; this.at(e); this.id = e.pointerId; Cam.look = e.pointerType === 'mouse'; this.sx = this.lx = e.clientX; this.sy = this.ly = e.clientY; this.lt = performance.now(); Mouse.down = true; Cam.v = 0; Cam.ev = 0; Cam.goal = null; },
  move(e) {
    this.at(e); if (this.id !== e.pointerId) return; const dx = e.clientX - this.sx, dy = e.clientY - this.sy, ax = Math.abs(dx), ay = Math.abs(dy);
    // 先看手往哪個方向拖：明顯橫向只平移、明顯縱向只升降，斜著拖就兩者一起
    if (!Cam.drag && Math.max(ax, ay) > 8) { Cam.drag = true; this.axis = ax > ay * 2.2 ? 'x' : ay > ax * 2.2 ? 'y' : 'xy'; this.lx = e.clientX; this.ly = e.clientY; Cam.ev = 0; Cam.goal = null; Cam.intro = 0; if (this.axis !== 'y') Cam.to = null; }
    if (!Cam.drag) return; if (this.axis === 'x' && ay > 70 || this.axis === 'y' && ax > 70) this.axis = 'xy'; const n = performance.now(), d = Math.max(1, n - this.lt), X = this.axis !== 'y' ? (e.clientX - this.lx) * VIEW.k / VIEW.S : 0, Y = this.axis !== 'x' ? (e.clientY - this.ly) / innerHeight * 1.65 : 0; Cam.userT = 25; this.lx = e.clientX; this.ly = e.clientY; this.lt = n;
    if (Room.on) return Room.drag(X, Y, d);
    if (this.axis !== 'y') { const m = X * CAM.unit; Cam.x = clamp(Cam.x - m, -CAMR, LANDR); Cam.v = clamp(lerp(Cam.v, -m / d * 1000, 0.4), -420, 420); }
    if (this.axis !== 'x') { const e0 = Cam.e; Cam.e = clamp(Cam.e + Y); Cam.ev = clamp(lerp(Cam.ev, (Cam.e - e0) / d * 1000, 0.4), -1.6, 1.6); Cam.touch(); }
  },
  up(e) {
    if (this.id !== e.pointerId) return; this.id = null; Mouse.down = false;
    if (Cam.drag) { Cam.drag = false; if (performance.now() - this.lt > 90) Cam.v = Cam.ev = Room.cam.v = Room.cam.ev = 0; } else if (e.type === 'pointerup') { Cam.userT = Math.max(Cam.userT, 6); stepMouse(1 / 60); Mouse.touch = e.pointerType === 'touch'; Mouse.shift = e.shiftKey; Play.byKey = false; Play.click(); }
    if (e.pointerType === 'touch') setTimeout(() => { if (this.id === null) Mouse.on = false; }, 60);
  },
  leave(e) { if (this.id === null && e.pointerType !== 'touch') Mouse.on = false; },
  // 往上捲是升高到俯視，往下捲是回到平視；按住 Shift 則是對焦
  wheel(dx, dy, shift, sw) { if (shift) { if (!Room.on) Cam.focusBy(clamp(dy || dx, -120, 120) * -0.0022); } else if (sw.axis === 'x') { if (Room.on) Room.drag(-dx * 0.25, 0, 16); else { Cam.roll += dx * pace(0.25, 0.5); Cam.to = null; Cam.userT = 20; Cam.v = 0; Cam.intro = 0; } } else Cam.lift(Cam.at - clamp(dy, -240, 240) * 0.00115); },
  pan(k) { Cam.keys = k; }, lift(k, repeat, shift) { if (!k) Cam.ekeys = Cam.fkeys = 0; else if (shift) Cam.fkeys = -k; else Cam.ekeys = k; }, key() {},
  blur() { Cam.keys = Cam.ekeys = Cam.fkeys = 0; Mouse.on = false; },
  drop() { const s = { id: this.id, sx: this.sx, sy: this.sy, lx: this.lx, ly: this.ly, lt: this.lt, axis: this.axis, drag: Cam.drag, keys: Cam.keys, lift: Cam.ekeys, on: Mouse.on, x: Mouse.x, y: Mouse.y }; this.id = null; Cam.drag = false; Mouse.down = false; this.blur(); return s; },
  take(s) { for (const k of ['id', 'sx', 'sy', 'lx', 'ly', 'lt', 'axis']) this[k] = s[k]; Cam.drag = s.drag; Cam.keys = s.keys; Cam.ekeys = s.lift; Mouse.on = s.on; Mouse.fresh = true; Mouse.down = s.id !== null; Mouse.x = s.x; Mouse.y = s.y; },
};
/* 觸控板的一次滑動：手放開後的慣性也算同一次。先看清楚是橫的還是直的，整次都照那個方向，斜斜地滑才不會忽左忽右又忽高忽低。
   慣性只會越來越慢，突然又變快就表示手指滑了新的一下 */
const Swipe = {
  t: 0, x: 0, y: 0, top: 0, low: 0, axis: '', fresh: true,
  read(dx, dy) { const n = performance.now(), a = Math.hypot(dx, dy); this.fresh = n - this.t > 170 || this.low < this.top * 0.5 && a > this.low * 2 + 10; this.t = n; if (this.fresh) { this.x = this.y = this.top = 0; this.axis = ''; }
    if (a >= this.top) this.top = this.low = a; else this.low = Math.min(this.low, a); if (Math.abs(this.x) + Math.abs(this.y) < 24) { this.x += dx; this.y += dy; this.axis = Math.abs(this.x) > Math.abs(this.y) ? 'x' : 'y'; } return this; },
};
/* 走在樹林裡慢一點，越靠近海邊越快：兩側的速度在交接的地方一樣 */
const pace = (a, b) => lerp(a, b, sstep(SHORE.A, SHORE.HAND, Cam.x));
/* 把動作交給目前帶鏡頭的那一側；走到一半換邊時，還按著的手和按鍵一起交過去 */
const Pointer = {
  pk: 0, lk: 0, get on() { return Shore.sea && !Room.on ? Ocean.Input : Hand; },
  pass() { const a = Shore.sea ? Hand : Ocean.Input, b = Shore.sea ? Ocean.Input : Hand; b.take(a.drop()); },
};
function bindInput(cv) {
  const busy = () => Hand.id !== null || Ocean.Input.id !== null, mark = () => cv.classList.toggle('drag', !!(Cam.drag || Ocean.Cam.drag));
  cv.addEventListener('pointermove', (e) => { Pointer.on.move(e); mark(); });
  cv.addEventListener('pointerdown', (e) => { if (e.button || busy()) return; try { cv.setPointerCapture(e.pointerId); } catch {} Pointer.on.down(e); });
  const up = (e) => { Pointer.on.up(e); mark(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', (e) => Pointer.on.leave(e));
  cv.addEventListener('wheel', (e) => { if (e.ctrlKey) return; e.preventDefault(); const u = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1; UI.wake(); Pointer.on.wheel(e.deltaX * u, e.deltaY * u, e.shiftKey, Swipe.read(e.deltaX * u, e.deltaY * u)); }, { passive: false });
  // 瀏覽器規定聲音要由使用者的動作啟動
  for (const n of ['pointerup', 'keydown']) addEventListener(n, (e) => { if (e.target.closest?.('#b-sound')) return; UI.unlock(); }, { once: true });
  const PAN = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }, LIFT = { ArrowUp: 1, ArrowDown: -1, w: 1, s: -1 }, key = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; const inForm = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName), k = key(e);
    if (k === 'Escape') { if (Play.who) Play.close(); else if (!$('folk').hidden) Folk.panel(false); else if (!$('panel').hidden) UI.panel(false); else if (UI.hidden) UI.hide(false); else if (Room.on) Room.exit(); else if (Ocean.Villa.on) Ocean.Villa.leave(); return; } if (inForm) return;
    if (PAN[k]) { Pointer.pk = PAN[k]; Pointer.on.pan(PAN[k]); e.preventDefault(); } else if (LIFT[k]) { Pointer.lk = LIFT[k]; Pointer.on.lift(LIFT[k], e.repeat, e.shiftKey); UI.wake(); e.preventDefault(); }
    else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) UI.shuffle(); } else if (e.repeat) return;
    else if (k === 'm') UI.toggleSound(); else if (k === 'c') Folk.panel(); else if (k === 'e') { if (Room.on) Room.exit(); else Play.goHome(); } else if (k === 'f') UI.full(); else if (k === 'h') UI.hide(); else Pointer.on.key(k);
  });
  addEventListener('keyup', (e) => { const k = key(e); if (PAN[k] && PAN[k] === Pointer.pk) { Pointer.pk = 0; Pointer.on.pan(0); } if (LIFT[k] && LIFT[k] === Pointer.lk) { Pointer.lk = 0; Pointer.on.lift(0); } if (k === 'Shift') Cam.fkeys = 0; }); addEventListener('blur', () => { Pointer.pk = Pointer.lk = 0; Hand.blur(); Ocean.Input.blur(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) Sound.suspend(); else Sound.resume(); });
}

/* ── 畫質守門員：連續幾秒跑不順就降低輸出解析度，像素畫本身的解析度不變 ──
   降之前先量幾格實際要畫多久：如果早就畫完、只是瀏覽器自己放慢（用電池時常常限制成 30 格），降了也不會變順，只會變模糊，就不動 */
const Quality = {
  sum: 0, n: 0, bad: 0, rest: 4, fps: 0, probe: null, avg: 0, px: new Uint8Array(4),
  tick(ms, t0) {
    if (ms > 250) return; if (this.probe) { this.measure(t0); return; } if (this.rest > 0) { this.rest -= ms / 1000; return; } this.sum += ms; if (++this.n < 100) return; this.avg = this.sum / this.n; this.fps = 1000 / this.avg; this.sum = this.n = 0; this.bad = this.avg > 23 ? this.bad + 1 : 0; if (this.bad >= 2) { this.bad = 0; this.probe = []; }
  },
  measure(t0) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.px); this.probe.push(performance.now() - t0); if (this.probe.length < 9) return; const w = this.probe.sort((a, b) => a - b)[4]; this.probe = null; this.judge(w);
  },
  judge(w) { if (w < this.avg * 0.6) { this.rest = 30; return; } this.rest = 3; this.lower(); },
  lower() { if (Fur.on && Fur.kind === 2 && FurDog.Q.k > 0.7) { FurDog.Q.k = 0.6; FurDog.BX.k = 1; } /* 先少畫一點狗毛 */ else if (VIEW.ch > 640) VIEW.cap = Math.max(0.5, VIEW.k * 0.72); else if (FX.particles > 0.5) FX.particles = 0.5; },
};

/* ── 載入畫面：一棵樹苗隨進度長大 ── */
function sapling(k) {
  const g = $('sapling').getContext('2d'), h = Math.round(clamp(k / 0.5) * 21); g.clearRect(0, 0, 48, 48); const p = (x, y, c, w = 1, q = 1) => { g.fillStyle = c; g.fillRect(x, y, w, q); };
  p(10, 43, '#24443c', 28, 1); p(14, 44, '#1a322d', 20, 1); for (const x of [12, 17, 30, 35]) p(x, 42, '#3c6b4a');
  p(23, 43 - h, '#8a6242', 1, h); p(24, 43 - h, '#5f4230', 1, h); if (h > 14) { p(21, 32, '#5f4230', 2, 1); p(20, 31, '#5f4230'); p(25, 29, '#5f4230', 2, 1); p(27, 28, '#5f4230'); }
  const D = [[24, 18, 9], [17, 23, 6.5], [31, 22, 6.8], [24, 12, 6]]; for (let y = 4; y < 34; y++) for (let x = 6; x < 42; x++) { let a = -1; for (const [cx, cy, r] of D) a = Math.max(a, 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r); if (a <= 0) continue; const q = hash2(x, y, 3); if (0.22 + (1 - a) * 0.5 + q * 0.28 > k) continue; const L = (24 - x) * 0.02 + (20 - y) * 0.035 + (q - 0.5) * 0.7; p(x, y, L > 0.35 ? '#a8cf6a' : L > 0 ? '#6ba355' : L > -0.35 ? '#3f7a4c' : '#285a45'); }
}
const nextFrame = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });

async function boot() {
  const say = (s) => { $('bootmsg').textContent = s; }, fail = (s) => { say(s); $('boot').classList.add('err'); };
  Prefs.load(); sapling(0.05); await nextFrame();
  try { initGL($('scene')); if (!gl) throw new Error('WebGL2 unavailable'); } catch (e) { console.error(e); fail('這個場景需要 WebGL 2 才能顯示。請改用新版的 Chrome、Edge、Firefox 或 Safari，並確認瀏覽器已開啟硬體加速。'); return; }
  sapling(0.12); await nextFrame(); buildSharedTextures(); let t = performance.now();
  for (const k of buildAssets()) if (performance.now() - t > 28) { sapling(0.12 + k * 0.78); say(k < 0.55 ? '種樹中' : '引水入池'); await nextFrame(); t = performance.now(); }
  say('等小動物回家'); sapling(0.93); await nextFrame();
  layoutWorld(); buildHomeMesh(); buildRoomMesh(); t = performance.now(); say('鋪沙灘'); for (const k of Ocean.build(gl, GLX.half)) if (performance.now() - t > 28) { sapling(0.93 + k * 0.02); await nextFrame(); t = performance.now(); } const from = location.hash.slice(1), first = WEATHERS[from] ? from : R.pick(['sunny', 'sunny', 'dawn', 'sunset', 'windy', 'rain', 'rainbow', 'fog', 'snow', 'night', 'overcast']);
  Weather.init(first); if (WEATHERS[from]) Weather.auto = false; Prefs.apply(); VIEW.S = 1; resizeView(true); initParticles(); World.fogT = 0; Cam.x = CAM.x = -236; Cam.tx = Cam.x; Cam.intro = Cam.e = CAM.e = REDUCED.matches ? 0 : 1; aimCam(); buildZoo(); Ocean.CAM.x = Cam.x - SHORE.OFF; Ocean.open(first); Weather.listeners.push(() => Shore.weather());
  t = performance.now(); say('幫狗狗梳毛'); for (const k of Fur.build()) if (performance.now() - t > 28) { sapling(0.95 + k * 0.01); await nextFrame(); t = performance.now(); } buildDog(); UI.init(); Folk.init(); Lift.init(); for (let i = 0; i < 90; i++) { stepWorld(1 / 60); Ocean.stepWorld(1 / 60); if (i % 30 === 29) { sapling(0.95 + i / 1800); await nextFrame(); } }
  bindInput($('scene')); addEventListener('resize', () => { resizeView(); Sign.fit(); }); new ResizeObserver(() => { resizeView(); Sign.fit(); }).observe($('scene'));
  $('scene').addEventListener('webglcontextlost', (e) => { e.preventDefault(); Main.dead = true; fail('顯示卡暫時中斷了畫面，請重新整理頁面。'); });
  FX.fade = 0; Shore.render(); Sign.fit(); document.body.classList.remove('loading'); UI.pend = null; Main.start = 0; requestAnimationFrame(Main.loop);
  setTimeout(() => Sign.show(first, 7), 1500); setTimeout(() => { if (!Prefs.v.muted && !Sound.ready) UI.hint('點一下畫面，開啟聲音', 14); }, 3200);
}
const Main = {
  last: 0, dead: false, fr: 0,
  loop(t) {
    if (Main.dead) return; requestAnimationFrame(Main.loop); const ms = t - Main.last; if (ms < 10.5) return; // 高更新率螢幕隔格繪製，省電
    Main.last = t; const dt = clamp(ms / 1000, 0.001, 0.05); FX.fade = Math.min(1, FX.fade + dt / 1.8);
    // 看不到的那一邊照樣過日子，只是每三格才算一次
    const t0 = performance.now(), third = ++Main.fr % 3 === 0, slow = Math.min(0.05, dt * 3), sea = Shore.mode === 'sea', far = Shore.mode === 'land' && CAM.x < SHORE.A - 60;
    Shore.tick(dt); if (!sea) stepWorld(dt); else if (third) stepWorld(slow); if (!far) Ocean.stepWorld(dt); else if (third) Ocean.stepWorld(slow); if (Dog) Dog.tick(dt); Sound.update(dt); Shore.after(dt); Play.tick(dt); Room.tick(dt); Folk.tick(dt); if (Sign.k !== VIEW.S / VIEW.k) { Sign.k = VIEW.S / VIEW.k; Sign.fit(); } Shore.render(); UI.tick(dt); Lift.tick(dt); Quality.tick(ms, t0);
  },
};
boot();
