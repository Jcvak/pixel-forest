/* ───────── 啟動、鏡頭導演、輸入、主迴圈 ───────── */

/* ── 鏡頭導演 ──
   鏡頭能左右平移，也能從平視一路升到樹冠上方俯視。沒人操作時在幾個景點之間緩慢移動，
   看到動物會跟著牠走一段，有時升到半空，偶爾把焦點拉到遠方再拉回來。使用者一操作就讓出控制權 */
const Cam = {
  x: 0, v: 0, tx: 0, e: 0, ev: 0, te: 0, goal: null, holdE: 0, low: 0, intro: 0, px: 0, py: 0, look: false, userT: 0, focusT: 0, shotT: 0, dur: 14, who: null, rack: 0, rackAt: 0, keys: 0, ekeys: 0, fkeys: 0,
  SPOTS: [0, 330, 480, -300, -480, -120, 170], follow: false, to: null, toHold: false, toT: 0,
  VIEWS: { aurora: [170, 60, 110], rainbow: [40, 170, 100], sunset: [60, 200, 330], dawn: [-60, 60, 330], night: [40, 170, 0] },
  shot() {
    this.shotT = 0; this.dur = R.range(13, 22); this.who = null; this.rackAt = 0;
    // 高度：看天色的天氣多半平視，其餘時候每隔一兩個鏡頭就升上去看看
    const sky = this.VIEWS[Weather.key], up = R() < (sky ? 0.18 : 0.4) || (!sky && this.low >= 2); this.low = up ? 0 : this.low + 1; this.te = up ? (R() < 0.5 ? R.range(0.88, 1) : R.range(0.3, 0.6)) : R.range(0, 0.06);
    if (!up && R() < 0.35 && Weather.env.fogD < 2) this.rackAt = R.range(5, 9);
    if (Me.c && !Me.inside && R() < 0.3) { this.who = Me.c; return; } const near = Zoo.list.filter((c) => c.kind !== 'human' && !c.hid && (c.land === true || c.land === 'pond') && c.p >= 0.75 && c.p <= 1.45 && Math.abs(c.x - this.x) < 330 && Math.abs(c.x) < CAMR + 60); if (near.length && R() < 0.5) { this.who = R.pick(near); return; }
    const list = R() < 0.7 && sky || this.SPOTS, far = list.filter((q) => Math.abs(q - this.x) > 50); this.tx = R.pick(far.length ? far : this.SPOTS);
  },
  /* 帶鏡頭去看某隻動物或某個地方；hold 是一直跟著，直到使用者自己移動鏡頭 */
  go(c, hold) { this.to = c; this.toHold = hold; this.toT = 0; this.follow = !hold; this.who = null; this.intro = 0; this.goal = null; this.userT = Math.max(this.userT, 22); },
  /* 使用者改變鏡頭高度：朝目標平滑移動 */
  lift(e) { if (Me.inside) { Room.cam.goal = clamp(e); return; } this.goal = clamp(e); this.touch(); },
  /* 目前（或正要前往）的高度；在屋裡指的是屋裡的鏡頭 */
  get at() { const K = Me.inside ? Room.cam : this; return K.goal ?? K.e; },
  touch() { this.userT = Math.max(this.userT, 22); this.holdE = 90; this.intro = 0; UI.usedLift(); },
  tick(dt) {
    if (Me.inside) return Room.eye(dt); this.shotT += dt; this.userT -= dt; this.focusT -= dt; this.holdE -= dt; const still = REDUCED.matches, auto = Prefs.v.cam && this.userT <= 0 && !still && !this.intro;
    if (this.keys) { this.v = approach(this.v, this.keys * 130, 5, dt); this.userT = 20; this.intro = 0; this.follow = false; this.to = null; }
    else if (this.to && !this.drag) {
      const c = this.to, p = Math.max(0.5, c.p || 1), d = clamp(c.x - Folk.shift() / p, -CAMR, CAMR) - this.x; this.toT += dt; this.userT = Math.max(this.userT, 12); this.v = approach(this.v, Math.abs(d) < 2 ? 0 : clamp(d * 1.7, -320, 320), 4, dt); if (c.dead || (c.hid && c.kind !== 'koi') || (!this.toHold && (Math.abs(d) < 8 || this.toT > 5))) this.to = null;
    } else if (auto) {
      if (this.shotT > this.dur) this.shot(); if (this.who) { const c = this.who; if (c.hid) { this.who = null; this.dur = this.shotT + 2; this.tx = this.x; } else this.tx = c.x + Math.cos(c.a) * 26; }
      const d = clamp(this.tx, -CAMR, CAMR) - this.x; this.v = approach(this.v, clamp(d * 0.35, -17, 17) * (Math.abs(d) < 3 ? 0.4 : 1), 0.7, dt);
    } else if (this.follow && !this.drag && !Me.inside && (Me.busy || Math.abs(this.v) > 1)) { // 人走動時鏡頭跟著：留一塊不動的範圍，走到邊緣才開始移
      const c = Me.c, w = VIEW.half / Math.max(0.6, c.p || 1), lead = c.x - Folk.shift() / Math.max(0.6, c.p || 1) + Math.cos(c.a) * clamp(c.v * 0.7, 0, 60) - this.x, free = w * 0.3, d = Math.abs(lead) > free ? lead - Math.sign(lead) * free * 0.8 : 0; this.v = approach(this.v, clamp(d * 1.5, -170, 170), 3.2, dt);
    } else if (!this.drag) this.v = approach(this.v, 0, 2.6, dt);
    if (!this.drag) this.x += this.v * dt; if (Math.abs(this.x) > CAMR) { this.x = clamp(this.x, -CAMR, CAMR); this.v = 0; }
    // 升降：按鍵與慣性用速度，滾輪與滑桿用目標值，自動運鏡走得很慢
    if (this.intro) { this.intro = Math.max(0, this.intro - dt / 7.5); const u = this.intro; this.e = u * u * u * (u * (u * 6 - 15) + 10); this.te = 0; this.ev = 0; }
    else if (this.ekeys) { this.goal = null; this.ev = approach(this.ev, this.ekeys * 0.6, 6, dt); this.touch(); }
    else if (this.drag) this.goal = null;
    else if (this.goal !== null) { this.e = approach(this.e, this.goal, still ? 60 : 6.5, dt); this.ev = 0; if (Math.abs(this.goal - this.e) < 0.0008) { this.e = this.goal; this.goal = null; } }
    else if (auto && this.holdE <= 0) this.ev = approach(this.ev, clamp((this.te - this.e) * 0.5, -0.075, 0.075), 0.8, dt);
    else this.ev = still ? 0 : approach(this.ev, 0, 3.2, dt);
    if (!this.drag && !this.intro) this.e += this.ev * dt; if (this.e <= 0 || this.e >= 1) { this.e = clamp(this.e); this.ev = 0; }
    // 人往前後走到畫面外時，鏡頭升高一點把人留在畫面裡
    if ((this.follow && Me.busy || this.to) && !this.drag && !this.intro && this.goal === null && !this.ekeys) { const c = this.to || Me.c; if (c.z > CAM.zN - 26 && this.e < 0.9) this.e = Math.min(0.9, this.e + dt * 0.16); else if (c.p > 0 && c.p < 0.62 && this.e < 0.5) this.e = Math.min(0.5, this.e + dt * 0.12); }
    // 滑鼠位置帶來些微視差
    const mx = this.drag && this.look ? this.px / 16 : Mouse.on && !still && !this.drag ? Mouse.x / innerWidth - 0.5 : 0, my = Mouse.on && !still && (!this.drag || this.look) ? Mouse.y / innerHeight - 0.5 : 0;
    this.px = approach(this.px, mx * 16, 2.2, dt); this.py = approach(this.py, my * 5, 2.2, dt); CAM.x = clamp(this.x + this.px, -CAMR, CAMR); CAM.y = this.py + (still ? 0 : Math.sin(World.time * 0.21) * 0.8); CAM.e = this.e;
    // 對焦
    if (this.fkeys) this.focusBy(this.fkeys * dt * 1.3);
    if (this.focusT <= 0) { let f = 1; const m = Me.c; if (m && !m.hid && m.p > 0 && Math.abs(m.x - CAM.x) * m.p < VIEW.half) f = clamp(1, m.p - 0.2, m.p + 0.12); /* 人在畫面裡時，剛好把人留在清楚的範圍 */ if (this.to) f = clamp(this.to.p || 1, 0.55, 1.45); if (auto && this.who) f = clamp(this.who.p, 0.7, 1.45); if (auto && this.rackAt && this.shotT > this.rackAt && this.shotT < this.rackAt + 5.5 && this.e < 0.2) f = 0.36; DOF.target = f; }
    DOF.focus = approach(DOF.focus, DOF.target, 1.7, dt);
  },
  focusBy(k) { DOF.target = clamp(DOF.target * Math.exp(k), 0.05, 2.6); this.focusT = 25; const p = DOF.target; UI.toast('對焦在' + (this.e > 0.4 ? (p < 0.82 ? '遠處林地' : p < 1.22 ? '地面' : p < 1.6 ? '樹枝的高度' : '樹冠') : p < 0.09 ? '遠山' : p < 0.32 ? '遠方樹林' : p < 0.7 ? '林間' : p < 1.14 ? '池畔' : p < 1.5 ? '近處草叢' : '眼前的葉子'), 1.4); },
};

/* ── 滑鼠、觸控、鍵盤 ── */
function bindInput(cv) {
  let sx = 0, sy = 0, lx = 0, ly = 0, lt = 0, id = null, axis = '', dir = 1; // 左右拖曳：畫面跟著手走。上下拖曳 (dir)：滑鼠往下拖是俯視 (1)；觸控時畫面跟著手指走 (-1)
  const at = (e) => { if (!Mouse.on) Mouse.fresh = true; Mouse.on = true; Mouse.x = e.clientX; Mouse.y = e.clientY; };
  cv.addEventListener('pointermove', (e) => {
    at(e); if (id !== e.pointerId) return; const dx = e.clientX - sx, dy = e.clientY - sy, ax = Math.abs(dx), ay = Math.abs(dy);
    // 先看手往哪個方向拖：明顯橫向只平移、明顯縱向只升降，斜著拖就兩者一起
    if (!Cam.drag && Math.max(ax, ay) > 8) { Cam.drag = true; axis = ax > ay * 2.2 ? 'x' : ay > ax * 2.2 ? 'y' : 'xy'; lx = e.clientX; ly = e.clientY; Cam.ev = 0; Cam.goal = null; Cam.intro = 0; cv.classList.add('drag'); if (axis !== 'y') { Cam.follow = false; Cam.to = null; } }
    if (!Cam.drag) return; if (axis === 'x' && ay > 70 || axis === 'y' && ax > 70) axis = 'xy'; const n = performance.now(), d = Math.max(1, n - lt); Cam.userT = 25;
    if (Me.inside) { Room.drag(axis !== 'y' ? (e.clientX - lx) * VIEW.k / VIEW.S : 0, axis !== 'x' ? dir * (e.clientY - ly) / innerHeight * 1.65 : 0, d); lx = e.clientX; ly = e.clientY; lt = n; return; }
    if (axis !== 'y') { const m = (e.clientX - lx) * VIEW.k / VIEW.S; Cam.x = clamp(Cam.x - m, -CAMR, CAMR); Cam.v = clamp(lerp(Cam.v, -m / d * 1000, 0.4), -420, 420); }
    if (axis !== 'x') { const m = dir * (e.clientY - ly) / innerHeight * 1.65, e0 = Cam.e; Cam.e = clamp(Cam.e + m); Cam.ev = clamp(lerp(Cam.ev, (Cam.e - e0) / d * 1000, 0.4), -1.6, 1.6); Cam.touch(); } lx = e.clientX; ly = e.clientY; lt = n;
  });
  cv.addEventListener('pointerdown', (e) => { if (e.button || id !== null) return; if (e.pointerType === 'touch') Mouse.on = false; at(e); id = e.pointerId; dir = e.pointerType === 'mouse' ? 1 : -1; Cam.look = dir > 0; try { cv.setPointerCapture(id); } catch {} sx = lx = e.clientX; sy = ly = e.clientY; lt = performance.now(); Mouse.down = true; Cam.v = 0; Cam.ev = 0; Cam.goal = null; });
  const up = (e) => {
    if (id !== e.pointerId) return; id = null; Mouse.down = false; cv.classList.remove('drag');
    if (Cam.drag) { Cam.drag = false; if (performance.now() - lt > 90) Cam.v = Cam.ev = Room.cam.v = Room.cam.ev = 0; } else if (e.type === 'pointerup') { Cam.userT = Math.max(Cam.userT, 6); stepMouse(1 / 60); Mouse.touch = e.pointerType === 'touch'; Play.byKey = false; Play.click(); }
    if (e.pointerType === 'touch') setTimeout(() => { if (id === null) Mouse.on = false; }, 60);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', (e) => { if (id === null && e.pointerType !== 'touch') Mouse.on = false; });
  // 往上捲是升高到俯視，往下捲是回到平視；按住 Shift 則是對焦
  cv.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return; e.preventDefault(); const u = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1, dx = e.deltaX * u, dy = e.deltaY * u; UI.wake();
    if (e.shiftKey) { if (!Me.inside) Cam.focusBy(clamp(dy || dx, -120, 120) * -0.0022); } else if (Me.inside && Math.abs(dx) > Math.abs(dy)) Room.drag(-dx * 0.25, 0, 16); else if (Math.abs(dx) > Math.abs(dy)) { Cam.x = clamp(Cam.x + dx * 0.25, -CAMR, CAMR); Cam.follow = false; Cam.to = null; Cam.userT = 20; Cam.v = 0; Cam.intro = 0; } else Cam.lift(Cam.at - clamp(dy, -240, 240) * 0.00115);
  }, { passive: false });
  // 瀏覽器規定聲音要由使用者的動作啟動
  for (const n of ['pointerup', 'keydown']) addEventListener(n, (e) => { if (e.target.closest?.('#b-sound')) return; UI.unlock(); }, { once: true });
  const PAN = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }, LIFT = { ArrowUp: 1, ArrowDown: -1, w: 1, s: -1 }, key = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; const inForm = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName), k = key(e);
    if (k === 'Escape') { if (Play.who) Play.close(); else if (!$('folk').hidden) Folk.panel(false); else if (!$('panel').hidden) UI.panel(false); else if (UI.hidden) UI.hide(false); else if (Me.inside) Room.exit(); return; } if (inForm) return;
    if (PAN[k]) { Cam.keys = PAN[k]; e.preventDefault(); } else if (LIFT[k]) { if (e.shiftKey) Cam.fkeys = -LIFT[k]; else Cam.ekeys = LIFT[k]; UI.wake(); e.preventDefault(); }
    else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) UI.shuffle(); } else if (e.repeat) return;
    else if (k === 'm') UI.toggleSound(); else if (k === 'c') Folk.panel(); else if (k === 'r') Folk.find(); else if (k === 'e') { if (Me.inside) Room.exit(); else Play.goHome(); } else if (k === 'f') UI.full(); else if (k === 'h') UI.hide();
  });
  addEventListener('keyup', (e) => { const k = key(e); if (PAN[k] === Cam.keys) Cam.keys = 0; if (LIFT[k]) { if (LIFT[k] === Cam.ekeys) Cam.ekeys = 0; Cam.fkeys = 0; } if (k === 'Shift') Cam.fkeys = 0; }); addEventListener('blur', () => { Cam.keys = Cam.ekeys = Cam.fkeys = 0; Mouse.on = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) Sound.suspend(); else Sound.resume(); });
}

/* ── 畫質守門員：連續幾秒跑不順就降低輸出解析度，像素畫本身的解析度不變 ── */
const Quality = { sum: 0, n: 0, bad: 0, rest: 4, fps: 0, tick(ms) { if (ms > 250) return; if (this.rest > 0) { this.rest -= ms / 1000; return; } this.sum += ms; if (++this.n < 100) return; const avg = this.sum / this.n; this.fps = 1000 / avg; this.sum = this.n = 0; this.bad = avg > 23 ? this.bad + 1 : 0; if (this.bad >= 2) { this.bad = 0; this.rest = 3; if (VIEW.ch > 640) VIEW.cap = Math.max(0.5, VIEW.k * 0.72); else if (FX.particles > 0.5) FX.particles = 0.5; } } };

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
  layoutWorld(); buildHomeMesh(); buildRoomMesh(); const from = location.hash.slice(1), first = WEATHERS[from] ? from : R.pick(['sunny', 'sunny', 'dawn', 'sunset', 'windy', 'rain', 'rainbow', 'fog', 'snow', 'night', 'overcast']);
  Weather.init(first); if (WEATHERS[from]) Weather.auto = false; Prefs.apply(); VIEW.S = 1; resizeView(true); initParticles(); World.fogT = 0; Cam.x = CAM.x = -236; Cam.tx = Cam.x; Cam.intro = Cam.e = CAM.e = REDUCED.matches ? 0 : 1; aimCam(); buildZoo();
  UI.init(); Folk.init(); Lift.init(); for (let i = 0; i < 90; i++) { stepWorld(1 / 60); if (i % 30 === 29) { sapling(0.95 + i / 1800); await nextFrame(); } }
  bindInput($('scene')); addEventListener('resize', () => { resizeView(); Sign.fit(); }); new ResizeObserver(() => { resizeView(); Sign.fit(); }).observe($('scene'));
  $('scene').addEventListener('webglcontextlost', (e) => { e.preventDefault(); Main.dead = true; fail('顯示卡暫時中斷了畫面，請重新整理頁面。'); });
  FX.fade = 0; renderFrame(); Sign.fit(); document.body.classList.remove('loading'); UI.pend = null; Main.start = 0; requestAnimationFrame(Main.loop);
  setTimeout(() => Sign.show(first, 7), 1500); setTimeout(() => { if (!Prefs.v.muted && !Sound.ready) UI.hint('點一下畫面，開啟聲音', 14); }, 3200);
}
const Main = {
  last: 0, dead: false,
  loop(t) {
    if (Main.dead) return; requestAnimationFrame(Main.loop); const ms = t - Main.last; if (ms < 10.5) return; // 高更新率螢幕隔格繪製，省電
    Main.last = t; const dt = clamp(ms / 1000, 0.001, 0.05); FX.fade = Math.min(1, FX.fade + dt / 1.8);
    Cam.tick(dt); aimCam(); stepWorld(dt); Sound.update(dt); Play.tick(dt); Room.tick(dt); Folk.tick(dt); if (Sign.k !== VIEW.S / VIEW.k) { Sign.k = VIEW.S / VIEW.k; Sign.fit(); } renderFrame(); UI.tick(dt); Lift.tick(dt); Quality.tick(ms);
  },
};
boot();
