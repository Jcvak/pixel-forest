/* ── 拖曳、滾輪、方向鍵 ──
   左右拖曳：畫面跟著手走。往下拖是升高到俯視，往上拖是往下潛；滾輪往上升高、往下潛。
   從森林一路拖過來時，手還沒放開就換到這一側，take 與 drop 負責把拖到一半的動作交接過去 */
const Input = {
  id: null, sx: 0, sy: 0, lx: 0, ly: 0, lt: 0, axis: '',
  at(e) { if (!Mouse.on) { Mouse.lx = e.clientX; Mouse.ly = e.clientY; } Mouse.on = true; Mouse.touch = e.pointerType === 'touch'; Mouse.x = e.clientX; Mouse.y = e.clientY; },
  down(e) { if (e.pointerType === 'touch') Mouse.on = false; this.at(e); this.id = e.pointerId; this.sx = this.lx = e.clientX; this.sy = this.ly = e.clientY; this.lt = performance.now(); Cam.v = Cam.qv = Cam.slide = Cam.roll = 0; Cam.goal = Cam.goalX = null; },
  move(e) {
    this.at(e); if (this.id !== e.pointerId) return; const dx = e.clientX - this.sx, dy = e.clientY - this.sy, ax = Math.abs(dx), ay = Math.abs(dy);
    // 先看手往哪個方向拖：明顯橫向只平移、明顯縱向只升降，斜著拖就兩者一起
    if (!Cam.drag && Math.max(ax, ay) > 7) { Cam.drag = true; this.axis = ax > ay * 2.4 ? 'x' : ay > ax * 2.4 ? 'y' : 'xy'; this.lx = e.clientX; this.ly = e.clientY; Cam.qv = Cam.slide = 0; Cam.goal = null; Cam.begin(); Cam.touch(); Cam.release(); }
    if (!Cam.drag) return; if (this.axis === 'x' && ay > 60 || this.axis === 'y' && ax > 60) this.axis = 'xy'; const n = performance.now(), d = Math.max(1, n - this.lt), k = VIEW.k / VIEW.S; Cam.userT = 38;
    if (Villa.on) { Villa.drag(this.axis !== 'y' ? (e.clientX - this.lx) * k : 0, this.axis !== 'x' ? (e.clientY - this.ly) / innerHeight * 1.7 : 0); this.lx = e.clientX; this.ly = e.clientY; this.lt = n; return; }
    if (this.axis !== 'y') { const m = (e.clientX - this.lx) * k * CAM.unit; Cam.mx -= m; Cam.v = clamp(lerp(Cam.v, -m / d * 1000, 0.4), -900, 900); }
    if (this.axis !== 'x') { const up = Cam.q > 0 || Cam.from >= 0 && e.clientY > this.ly, m = (e.clientY - this.ly) * (up ? 1.65 * TILT / innerHeight : k); Cam.mq += m; Cam.qv = clamp(lerp(Cam.qv, m / d * 1000, 0.4), -1100, 1100); } this.lx = e.clientX; this.ly = e.clientY; this.lt = n;
  },
  /* only：這一下只是把淡出的介面叫回來 */
  up(e, only) { if (this.id !== e.pointerId) return; this.id = null; if (Cam.drag) { Cam.drag = false; if (performance.now() - this.lt > 90) Cam.v = Cam.qv = 0; } else if (e.type === 'pointerup') { Cam.userT = Math.max(Cam.userT, 14); Mouse.shift = e.shiftKey; if (!only) Mouse.click(); } if (e.pointerType === 'touch') setTimeout(() => { if (this.id === null) Mouse.on = false; }, 60); },
  leave(e) { if (this.id === null && e.pointerType !== 'touch') Mouse.on = false; },
  wheel(dx, dy, shift, sw) { if (Villa.on) return sw.axis === 'x' ? Villa.drag(-dx * 0.4, 0) : Villa.drag(0, -clamp(dy, -260, 260) * 0.0011); if (sw.axis === 'x') { Cam.v = 0; Cam.touch(); Cam.release(); Cam.roll += dx * 0.5; } else { if (sw.fresh) Cam.begin(); Cam.release(); Cam.to((Cam.goal ?? Cam.q) - clamp(dy, -260, 260) * ((Cam.goal ?? Cam.q) > 0 ? 0.00115 * TILT : 0.8)); } },
  pan(k) { Cam.keys = k; }, lift(k, repeat) { if (!k) { Cam.qkeys = 0; return; } if (!repeat) Cam.halt = false; if (!Cam.halt) Cam.qkeys = k; },
  key(k) { if (k === 'Home') { Cam.release(); Cam.to(0, homeX()); } else if (k === 'End') { Cam.release(); Cam.to(QMIN, Marks.wreck[0]); } },
  blur() { Cam.keys = Cam.qkeys = 0; Mouse.on = false; },
  drop() { const s = { id: this.id, sx: this.sx, sy: this.sy, lx: this.lx, ly: this.ly, lt: this.lt, axis: this.axis, drag: Cam.drag, keys: Cam.keys, lift: Cam.qkeys, on: Mouse.on, x: Mouse.x, y: Mouse.y }; this.id = null; Cam.drag = false; Cam.roll = 0; Cam.keys = Cam.qkeys = 0; Mouse.on = false; Mouse.hover = null; return s; },
  take(s) { for (const k of ['id', 'sx', 'sy', 'lx', 'ly', 'lt', 'axis']) this[k] = s[k]; Cam.drag = s.drag; Cam.keys = s.keys; Cam.qkeys = s.lift; Cam.halt = false; Cam.mx = Cam.mq = 0; if (s.drag) Cam.begin(); Mouse.on = s.on; Mouse.x = Mouse.lx = s.x; Mouse.y = Mouse.ly = s.y; },
};

/* ── 蓋好整片海：在森林的載入畫面裡做完，之後走過去就不用再等 ── */
function* build(ctx, half) {
  initGL(ctx, half); buildSharedTextures(); yield 0.02; buildPrograms(); yield 0.12; buildClouds(); yield 0.16; for (let i = 0; i < ASSETS.length; i++) { ASSETS[i](); yield lerp(0.16, 0.42, i / ASSETS.length); }
  for (const k of buildTerrain()) yield lerp(0.42, 0.7, k); for (const k of buildProps()) yield lerp(0.7, 0.84, k); for (const k of buildLandmarks()) yield lerp(0.84, 0.88, k); Herd.init(); for (const k in Models) { Herd.add(Models[k], Models[k].capN); yield 0.92; } initTargets(); Fx.init(); Pet.init(); gl.bindVertexArray(null); yield 1;
}
function open(key) { Weather.auto = false; Weather.init(key); Prefs.apply(); aimCam(); aimFish(0); populate(); Gauge.init(); }
return { CAM, Cam, World, Weather, WEATHERS, Sea, Mouse, Input, Render, RT, FX, PAD, Life, Director, Sound, Gauge, Tag, UI, Prefs, Villa, TILT, XL, XR, XG, homeX, diveFrom, aimCam, stepWorld, proj, build, open, Pet, Waves };
