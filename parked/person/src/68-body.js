/* ───────── 人物怎麼動 ─────────
   屋外和屋裡共用同一套：b 是那個地方的身體（位置、朝向、速度），K 是畫出來的倍率。
   兩隻腳各自踩在地上的某一點，踩著的時候完全不動，抬起來才往下一個落腳點去；起步、停步、轉身都看「腳離該站的位置有多遠」
   決定要不要跨一步，所以腳不會在地上滑。頭先轉、身體才跟上；手要碰東西時，先轉身、蹲好，才伸出去 */
const OCT = PI / 4, SIT = 10.3; // 坐下時身體往後退多遠：腳留在原地，膝蓋剛好彎成直角
const Body = {
  V: 45, R: 104, // 走路與跑步的速度（再乘上 K）

  /* 身體座標（往前 X、往側 L）與地面座標互換 */
  at(b, K, X, L, a = b.a) { const C = Math.cos(a), S = Math.sin(a); return [b.x + (X * C - L * S) * K, b.z + (X * S + L * C) * K]; },
  to(b, K, x, z) { const dx = (x - b.x) / K, dz = (z - b.z) / K, C = Math.cos(b.a), S = Math.sin(b.a); return [dx * C + dz * S, dz * C - dx * S]; },
  /* 某個東西靠近身體這一側、離它中心 d 遠的地方 */
  rim(b, x, z, d) { const q = Math.hypot(b.x - x, b.z - z) || 1; return [x + (b.x - x) / q * d, z + (b.z - z) / q * d]; },

  /* ── 腳 ── */
  /* 兩腳並攏站好；瞬間換了位置之後用 */
  plant(b, K) { b.ft = PAIR.map((sd) => { const [x, z] = this.at(b, K, -0.8 * sd, 2.75 * sd); return { sd, x, z, a: b.a + 0.2 * sd, h: 0, tilt: 0, up: false, from: null, to: null }; }); Object.assign(b, { lx: b.x, lz: b.z, wx: 0, wz: 0, step: false, last: 1 }); },
  feet(b, K, dt, land) {
    if (!b.ft || Math.hypot(b.x - b.lx, b.z - b.lz) > 30 * K) this.plant(b, K); const F = b.ft, g = Me.c.g, C = Math.cos(b.a), S = Math.sin(b.a);
    if (dt > 0) {
      // 用實際移動的距離來算，被推開、繞路的時候腳步也跟得上
      const q0 = 1 - Math.exp(-16 * dt); b.wx += ((b.x - b.lx) / dt - b.wx) * q0; b.wz += ((b.z - b.lz) / dt - b.wz) * q0; b.lx = b.x; b.lz = b.z;
      const sp = Math.hypot(b.wx, b.wz), V = this.V * K, run = K > 1 ? 0 : sstep(V * 1.5, this.R * 0.78, sp), mv = clamp(sp / V), D = lerp(STEP.walk, STEP.run, run), om = Math.abs(b.om), moving = !b.pin && (sp > 5 * K || om > 0.4);
      const off = (f) => { const [x, z] = this.at(b, K, -0.8 * f.sd, 2.75 * f.sd); return Math.hypot(f.x - x, f.z - z) / K + Math.abs(angd(f.a, b.a + 0.2 * f.sd)) * 4; }, lift = (sd) => { b.step = true; b.ph = mod(D - (sd > 0 ? 0 : 0.5) + 1e-6, 1); };
      if (b.pin) { b.step = false; for (const f of F) { f.up = false; f.h = approach(f.h, 0, 14, dt); f.tilt = approach(f.tilt, 0, 14, dt); } }
      else {
        if (!b.step) { // 往前走時先抬落在後面的腳，轉身時先抬轉過去那一側的腳
          if (sp > 5 * K) { const d = (f) => ((f.x - b.x) * b.wx + (f.z - b.z) * b.wz) / sp / K, v = d(F[1]) - d(F[0]); lift(Math.abs(v) < 1.7 ? -b.last : v < 0 ? 1 : -1); } else if (om > 0.4) lift(Math.sign(b.om)); else { const u = off(F[0]), v = off(F[1]); if (Math.max(u, v) > 3) lift(v > u ? 1 : -1); }
        }
        const rate = Math.max(sp / (stepLen(run) * Math.max(0.35, mv) * K), om / 2.2, moving ? 0.9 : 1.7);
        if (b.step) { if (!moving && !F.some((f) => f.up) && mod(b.ph - D, 1) > 1e-3 && mod(b.ph + 0.5 - D, 1) > 1e-3) { const u = off(F[0]), v = off(F[1]); if (Math.max(u, v) < 1.4) b.step = false; else lift(v > u ? 1 : -1); } else b.ph = mod(b.ph + Math.min(rate * dt, 0.2), 1); }
        if (b.step) {
          const fw = sp > 1 ? (b.wx * C + b.wz * S) / sp : 1, tk = mv * (fw > 0 ? fw : fw * 0.4), left = b.ta === null || b.ta === undefined ? 0.9 : Math.abs(angd(b.ta, b.a));
          for (const f of F) {
            const p = mod(b.ph + (f.sd > 0 ? 0 : 0.5), 1); if (f.up && p < D) { [f.x, f.z, f.a] = f.to; f.up = false; f.h = 0; b.last = f.sd; land && land(f, run, mv); } else if (!f.up && p >= D) { f.up = true; f.from = [f.x, f.z, f.a]; }
            f.tilt = footTilt(p, run, D) * tk; if (!f.up) continue;
            // 落腳點：等腳著地時身體會在哪裡、朝哪裡，就踩在那個身體的前方
            const q = clamp((p - D) / (1 - D)), tr = Math.min((1 - p) / rate, 0.6), a = b.a + clamp(b.om * tr, -left, left), n = STEP.S * lerp(0.5, 0.34, run) * mv * K / (sp || 1), W = lerp(2.75, 2.2, mv) * f.sd, X = -0.8 * f.sd * (1 - mv), c1 = Math.cos(a), s1 = Math.sin(a);
            f.to = [b.x + b.wx * (tr + n) + (X * c1 - W * s1) * K, b.z + b.wz * (tr + n) + (X * s1 + W * c1) * K, a + 0.2 * f.sd * (1 - mv)]; const e = q * q * (3 - 2 * q); f.x = lerp(f.from[0], f.to[0], e); f.z = lerp(f.from[1], f.to[1], e); f.a = f.from[2] + angd(f.to[2], f.from[2]) * e; f.h = lerp(2.2, 9.5, run) * Math.sin(PI * q ** 0.8) * Math.max(mv, 0.75);
          }
        }
      }
      g.mv = Math.max(mv, clamp(om / 5) * 0.25); g.run = run; b.sp = sp;
    }
    Me.c.fix.ft = F.map((f) => { let [X, L] = this.to(b, K, f.x, f.z); const r = Math.hypot(X, L); if (r > 20) { X *= 20 / r; L *= 20 / r; } return [X, f.h, L, f.tilt, clamp(angd(f.a, b.a), -1, 1)]; });
  },

  /* ── 走路 ──
     沿著 b.path 前進，轉彎走弧線；最後幾步直接踏到定點上，不會在原地繞圈。avoid 可以改走別的方向，繞過擋路的動物。回傳是否到達 */
  advance(b, K, dt, V, turn, acc, avoid) {
    const P = b.path; b.walkT = (b.walkT || 0) + dt; if (!P || !P.length) { b.path = null; return true; } let [wx, wz] = P[0], d = Math.hypot(wx - b.x, wz - b.z); while (P.length > 1 && d < Math.max(5, b.v * 0.12)) { P.shift(); [wx, wz] = P[0]; d = Math.hypot(wx - b.x, wz - b.z); }
    const last = P.length === 1; if (last && d < 1.1 * K) { b.path = null; return true; } let a = Math.atan2(wz - b.z, wx - b.x); if (avoid && d > 8) a = avoid(wx, wz);
    b.ta = null; const nr = last ? sstep(15 * K, 5 * K, d) : 0; let da = 0; if (d > 4 * K || !last) da = steer(b, a, turn, dt); else b.om = approach(b.om, 0, 12, dt); const al = Math.max(nr, clamp(1.4 - Math.abs(da) / 0.8));
    b.v = approach(b.v, V * al * (last ? clamp(d / (V * 0.34), 0.2, 1) : 1), acc, dt); const s = Math.min(b.v * dt, d); b.x += lerp(Math.cos(b.a), (wx - b.x) / d, nr) * s; b.z += lerp(Math.sin(b.a), (wz - b.z) / d, nr) * s; return false;
  },

  /* 走到椅子前面：在 at 停下，轉過身背對椅子，再退一兩步到 st（腿後側剛好碰到椅面）。at 太遠時先走近一點 */
  seatSteps(go, at, st, a, K, o = {}) { const d = Math.hypot(at[0] - st[0], at[1] - st[1]), L = [go(...at)]; if (d > 18 * K) L.push(go(st[0] + Math.cos(a) * 11 * K, st[1] + Math.sin(a) * 11 * K, { raw: 1, keep: 1, ...o })); L.push(go(...st, { raw: 1, keep: 1, back: a, ...o })); return L; },
  /* 面朝 p.back 倒退走到定點；回傳是否到達 */
  retreat(b, K, p, dt) {
    const da = angd(p.back, b.a), g = Me.c.g; p.w = (p.w || 0) + dt; b.path = null; if (!p.set) { b.v = approach(b.v, 0, 11, dt); b.ta = null; steer(b, p.back, 5, dt); g.yaw = clamp(da, -1, 1) * 0.7; if (Math.abs(da) < 0.3 || p.w > 2) p.set = true; return false; }
    steer(b, p.back, 5, dt); const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < 0.8 * K || p.w > 5) { b.v = 0; return true; } p.v = approach(p.v || 0, this.V * K * 0.42 * clamp(d / (5 * K), 0.3, 1), 9, dt); const s = Math.min(p.v * dt, d); b.x += dx / d * s; b.z += dz / d * s; g.look = -0.1; return false;
  },

  /* ── 停下、轉身、看 ── */
  halt(b, dt, turn = 4.4) { b.v = approach(b.v, 0, 11, dt); b.x += Math.cos(b.a) * b.v * dt; b.z += Math.sin(b.a) * b.v * dt; if (b.ta !== null) { if (Math.abs(steer(b, b.ta, turn, dt)) < 0.03 && Math.abs(b.om) < 0.3) b.ta = null; } else b.om = approach(b.om, 0, 12, dt); },
  look(b, K, x, h, z, k = 1) { const g = Me.c.g, d = Math.hypot(x - b.x, z - b.z); g.yaw = clamp(angd(Math.atan2(z - b.z, x - b.x), b.a), -1.15, 1.15) * k; g.look = clamp((h - (b.h || 0) - 46 * K) / Math.max(d, 24) * 1.5, -1, 1) * k; },
  lookAt(b, K, o, k) { this.look(b, K, o.x, o.cell ? o.h + o.cell.P.head[1] * o.size : o.h ?? 30 * K, o.z, k); },
  /* 走路時看著要去的地方：轉彎前頭會先轉過去；快到了就看著等一下要碰的東西 */
  ahead(b, K, to) {
    if (to) return this.lookAt(b, K, to, 0.9); let x = b.x, z = b.z, d = 44 * K, q = null; for (const [u, v] of b.path || []) { const s = Math.hypot(u - x, v - z); if (s >= d) { q = [lerp(x, u, d / s), lerp(z, v, d / s)]; break; } d -= s; x = u; z = v; q = [u, v]; } const g = Me.c.g;
    if (q && Math.hypot(q[0] - b.x, q[1] - b.z) > 14 * K) g.yaw = clamp(angd(Math.atan2(q[1] - b.z, q[0] - b.x), b.a), -1.1, 1.1) * 0.85; g.look = -0.12;
  },
  /* 沒事做的時候：換腳站、看看附近的東西，偶爾撥一下瀏海、伸個懶腰。still 表示坐著，身體不轉 */
  idle(b, K, dt, near, cursor, still) {
    const c = Me.c, g = c.g, I = b.idl || (b.idl = { wt: 0, tw: 3, o: null, y: 0, l: 0, tl: 0.5, f: null, tf: R.range(7, 12), t: 0 });
    if (!still) { if ((I.tw -= dt) < 0) { I.tw = R.range(4.5, 9); I.wt = I.wt && R() < 0.35 ? 0 : (I.wt > 0 ? -1 : 1) * R.range(0.7, 1); } g.wt = I.wt; }
    if (cursor) { [g.yaw, g.look] = cursor; I.tl = Math.max(I.tl, 0.8); }
    else {
      if ((I.tl -= dt) < 0) { I.tl = R.range(2.4, 5.6); I.o = R() < 0.75 ? near() : null; I.y = R() < 0.35 ? 0 : R.range(-0.7, 0.7); I.l = R.range(-0.25, 0.4); }
      const o = I.o; if (o && !o.hid && !o.dead) { this.lookAt(b, K, o); const d = angd(Math.atan2(o.z - b.z, o.x - b.x), b.a); if (!still && b.ta === null && Math.abs(d) > 1.05) b.ta = b.a + d - Math.sign(d) * 0.35; } else { g.yaw = I.y; g.look = I.l; }
    }
    if (I.f) { I.t += dt; const u = I.t; if (I.f === 'brush') { g.brush = u < 1.3 ? 1 : 0; g.yaw *= 0.35; } else { g.cheer = u < 1.5 ? 0.9 : 0; g.look = 0.7; g.yaw *= 0.2; } if (u > 2) { I.f = null; I.tf = R.range(13, 26); } } else if ((I.tf -= dt) < 0 && !cursor) { I.t = 0; I.f = c.po.hood > 0.3 ? null : still || R() < 0.7 ? 'brush' : 'stretch'; if (I.f === 'brush' && (c.po.lamp || 0) > 0.3 && Math.cos(b.a) > 0.1) I.f = null; /* 那隻手正提著燈 */ if (!I.f) I.tf = 12; }
  },

  /* ── 做一件事 ──
     先轉過去、需要的話先蹲好，時間才開始算；快結束時把手收回來。
     face 是要面對的東西，hand 是手要碰到的地方 [x, h, z]，both 表示兩隻手一起 */
  act(A, p, b, K, dt) {
    const c = Me.c, g = c.g, q = p.face, f = q === undefined ? null : typeof q === 'number' ? q : Array.isArray(q) ? Math.atan2(q[1] - b.z, q[0] - b.x) : Math.atan2(q.z - b.z, q.x - b.x), kn = p.g.kneel || 0;
    if (!p.on) { p.on = true; p.t = p.t || 0; p.w = 0; p.start && p.start(); if (p.hold) c.fix.hold = p.hold; } this.halt(b, dt);
    if (f !== null) { const d = angd(f, b.a); if (Math.abs(d) > 0.06) b.ta = f; if (Math.abs(d) < 0.35) p.set = true; g.yaw = clamp(d, -1.1, 1.1); g.look = q.cell ? 0 : kn ? -0.5 : -0.15; if (q.cell) this.lookAt(b, K, q); } else p.set = true;
    if (p.set) g.kneel = kn; if (!(p.set && (!kn || (c.po.kneel || 0) > 0.8)) && (p.w += dt) < 2) return;
    p.t += dt; const u = p.t / p.dur; for (const k in p.g) if (k !== 'kneel') g[k] = k === 'reach' && u > 0.84 ? 0 : p.g[k];
    if (p.hand) { const h = typeof p.hand === 'function' ? p.hand() : p.hand, [X, L] = this.to(b, K, h[0], h[2]); const to = [X, (h[1] - (b.h || 0)) / K, L], o = c.fix.at; c.fix.at = o ? to.map((v, i) => approach(o[i], v, 14, dt)) : to; } c.fix.both = p.both ? 1 : 0;
    p.tick && p.tick(dt, u); if (p.do && u >= (p.at ?? 0)) { const fn = p.do; p.do = null; fn(); } if (p.t >= p.dur) { p.end && p.end(); if (A.plan[0] === p) A.next(); }
  },

  /* ── 坐下與站起來 ──
     轉過身背對椅子，腳留在原地，身體往後往下坐；站起來是同一段動作倒過來。
     p：x、z 是坐好時身體的位置，a 是面向，h 是座面高度（骨架的單位） */
  sit(A, p, b, K, dt) {
    const c = Me.c, g = c.g; if (!p.on) { p.on = true; p.t = p.u = p.w = 0; }
    if (!p.down) { this.halt(b, dt); const d = angd(p.a, b.a); if (Math.abs(d) > 0.05) b.ta = p.a; g.yaw = clamp(d, -1, 1) * 0.7; p.w += dt; if (Math.abs(d) > 0.12 && p.w < 2.4) return false; if (b.step && (p.s = (p.s || 0) + dt) < 0.2) return false; p.down = true; p.x0 = b.x; p.z0 = b.z; if (p.x === undefined) { p.x = b.x; p.z = b.z; } b.ta = null; c.fix.seat = p.h; A.seat = p; p.start && p.start(); }
    p.u = Math.min(1, p.u + dt / 0.8); this.fold(p, b); if (p.u < 1) return false; p.t += dt; return true;
  },
  fold(p, b) { const c = Me.c, u = p.u, w = u * u * (3 - 2 * u); b.pin = true; b.v = b.om = 0; b.x = lerp(p.x0, p.x, w); b.z = lerp(p.z0, p.z, w); b.a += angd(p.a, b.a) * 0.2; c.po.sit = c.g.sit = w; c.pv.sit = 0; },
  rise(A, b, K, dt) { const p = A.seat; if (!p) return A.next(); p.u = Math.max(0, p.u - dt / 0.65); this.fold(p, b); if (p.u > 0) return; A.seat = null; b.pin = false; p.done && p.done(); A.next(); },
  /* 還蹲著或手還伸著的時候先不走 */
  ready: (c) => (c.po.kneel || 0) < 0.2 && (c.po.reach || 0) < 0.45,
  /* ── 畫成像素圖 ──
     只有八個朝向：轉過半格多一點才換下一張，頭最多比身體多轉一格。腳和手要去的地方都換算到畫出來的那個朝向，
     所以腳仍然踩在原來的地上、手仍然碰得到東西。仰角也分成十六階 */
  octant(c, k, a) { if (c[k] === undefined || Math.abs(angd(a, c[k])) > OCT * 0.62) c[k] = mod(Math.round(a / OCT), 8) * OCT; return c[k]; },
  level: (e) => Math.round(e * 16) / 16,
  /* 走路每秒十三四張、跑步快一點，站著只要跟得上呼吸 */
  rate(c, b) { return this.lively(c, b) ? 1 / lerp(13.5, 17, c.po.run || 0) : 1 / 7; },
  draw(c, b, K, P, sc, th, t) {
    const q = this.octant(c, 'qa', b.a), d = angd(b.a, q), C = Math.cos(d), S = Math.sin(d), f = { ...c.fix }, T = b.pin || !b.step ? 0 : this.rate(c, b) * 0.5 / K, X0 = ((b.wx || 0) * Math.cos(q) + (b.wz || 0) * Math.sin(q)) * T, L0 = ((b.wz || 0) * Math.cos(q) - (b.wx || 0) * Math.sin(q)) * T, h = this.octant(c, 'qh', b.a + (c.po.yaw || 0)), s0 = CAM.s, c0 = CAM.c, t0 = CAM.th;
    if (f.ft) f.ft = f.ft.map(([X, y, L, tl, fy]) => [X * C - L * S - X0, y, X * S + L * C - L0, tl, fy + d]); if (f.at) f.at = [f.at[0] * C - f.at[2] * S, f.at[1], f.at[0] * S + f.at[2] * C]; // 一張圖要撐過 T 秒，腳取中間那一刻的位置
    CAM.th = th; CAM.s = Math.sin(th); CAM.c = Math.cos(th); P.view(q, 0); DRAW.human(P, { ...c.po, yaw: clamp(angd(h, q), -OCT, OCT), look: Math.round((c.po.look || 0) * 1.4) / 1.4, sc: Math.round(sc * 24) / 24, t, ph: b.ph, tail: c.tail || 0, blink: c.sleep || c.bk > 0 ? 1 : 0, ...f }); CAM.th = t0; CAM.s = s0; CAM.c = c0; this.drawn(c, b);
  },
  /* 姿勢有沒有在變：變的時候多畫幾張，靜止時只要跟得上呼吸就好 */
  lively(c, b) { let s = b.step ? 1 : 0; for (const k in c.po) s += Math.abs(c.po[k] - (c.pl[k] || 0)); s += Math.abs(angd(b.a, c.pa || 0)) * 2; return s > 0.03; },
  drawn(c, b) { c.pa = b.a; for (const k in c.po) c.pl[k] = c.po[k]; },
};
