/* ───────── 把動作和心情接在一起 ───────── */
/* 目前狀態都放這裡，畫面和按鈕都讀它 */
const ATU = { act: 'sit', now: 'sit', via: 0, mood: 'happy', w: { sit: 1 }, t0: {}, t: 0, ph: 0, roll: 0, wet: 0, face: null, ear: { L: null, R: null }, tw: { L: [0, 0, 0], R: [0, 0, 0] }, blink: 2, bl: 0, pet: 0, petA: 0, wagP: 0, look: [0, 0], lookT: [0, 0], cam: [0, 40, 120], mouse: [0, 0], drops: [] };
const faceOf = (m) => { const M = MOOD[m], L = M.earL || M.ear, R = M.earR || M.ear; return { L, R, jaw: M.jaw, tongue: M.tongue, lid: M.lid, tb: M.tail[0], tc: M.tail[1], wa: M.wag[0], wf: M.wag[1], hp: M.hp, hr: M.hr, neck: M.neck || 0, low: M.low || 0, pant: M.pant || 0, away: M.away || 0, nod: M.nod || 0 }; };
/* 要躺下或從躺著起來，都會先趴著再換下一個動作 */
const FLAT = { side: 1, sleep: 1 }, begin = (a) => { ATU.now = a; ATU.t0[a] = ATU.t; if (!ATU.w[a]) ATU.w[a] = 0.0001; };
function setAct(a) { if (!ACT[a] || a === ATU.act) return; const was = ATU.now; ATU.act = a; if (was !== 'lie' && was !== a && (FLAT[a] || FLAT[was])) { begin('lie'); ATU.via = 0.85; } else if (a === was) ATU.via = 0; else if (was !== 'lie' || ATU.via <= 0) begin(a); }
function setMood(m) { if (MOOD[m]) ATU.mood = m; }
/* 有彈性的追趕：耳朵會稍微晃過頭再停住 */
function spring(o, target, dt, k, c) { for (let i = 0; i < target.length; i++) { o.v[i] += ((target[i] - o.x[i]) * k - o.v[i] * c) * dt; o.x[i] += o.v[i] * dt; } }
/* 眨眼：眼皮很快蓋下來、停一下、再慢慢張開。偶爾連眨兩下，放鬆時會慢慢眨，頭轉動時也常順便眨一下 */
const BL = { u: 9, close: 0.08, hold: 0.03, open: 0.2, deep: 1, again: 0 };
function blinkStep(dt, f, awake) {
  const A = ATU, B = BL, start = (slow, deep = 1) => { B.u = 0; B.close = slow ? 0.24 : range(0.07, 0.095); B.hold = slow ? range(0.12, 0.35) : range(0.02, 0.05); B.open = slow ? 0.5 : range(0.17, 0.24); B.deep = deep; };
  B.u += dt; A.blink -= dt; const len = B.close + B.hold + B.open, turn = Math.abs(A.look[0] - (A.lk0 ?? A.look[0])); A.lk0 = lerp(A.lk0 ?? A.look[0], A.look[0], 1 - Math.exp(-dt * 5)); if (turn > 9 && A.blink < 2.2) A.blink = Math.min(A.blink, 0);
  if (A.blink < 0 && B.u > len) { const calm = A.mood === 'calm' || A.mood === 'sweet' || A.mood === 'sleepy' || A.pet > 0; start(calm && Math.random() < (A.mood === 'sleepy' ? 0.7 : 0.28), Math.random() < 0.15 ? 0.7 : 1); A.blink = B.again ? range(2.5, 6) : A.mood === 'alert' ? range(4, 9) : range(2.2, 6.5); B.again = B.again ? 0 : Math.random() < 0.16 ? 1 : 0; if (B.again) A.blink = len + range(0.05, 0.14); }
  if (B.u < B.close) return 1 - B.deep * sstep(0, 1, B.u / B.close); const o = (B.u - B.close - B.hold) / B.open; return o < 0 ? 1 - B.deep : 1 - B.deep * (1 - clamp(o)) ** 2 * (1 + 2 * clamp(o)) ;
}
function mindStep(dt) {
  const A = ATU; A.t += dt; const t = A.t, rate = FLAT[A.now] || A.via > 0 ? 1 / 0.95 : 1 / 0.75; if (A.now !== A.act && (A.via -= dt) <= 0) begin(A.act);
  for (const k in A.w) { const go = k === A.now ? 1 : -1; A.w[k] = clamp(A.w[k] + go * dt * rate); if (A.w[k] <= 0 && k !== A.now) delete A.w[k]; }
  /* 走路和跑步共用同一個步伐時鐘，地板跟著往後退 */
  let gf = 0, gv = 0, gw = 0; for (const k in A.w) { const g = ACT[k].go, w = sstep(0, 1, A.w[k]); if (g) { gf += g.f * w; gv += g.S * g.f / g.duty * w; gw += w; } } if (gw) { A.ph += gf / gw * dt; A.roll += gv * dt; }
  const L = []; for (const k in A.w) { const w = sstep(0, 1, A.w[k]); if (w > 0.0005) L.push([w, ACT[k].pose(t - (A.t0[k] || 0), A.ph)]); } const P = mixPose(L);
  if (L.length > 1) for (const f of ['fL', 'fR', 'hL', 'hR']) { let d = 0; for (const [, Q] of L) { const a = Q[f] || BASE[f]; d = Math.max(d, Math.hypot(a[0] - P[f][0], a[2] - P[f][2])); } const w = clamp(L.reduce((s, e) => Math.max(s, Math.min(e[0], 1 - e[0])), 0) * 2), o = f === 'fL' || f === 'hR' ? 1 : 0.6; P[f][1] += Math.min(2.2, d * 0.35) * w * o; }
  /* 心情：表情慢慢變，睡著時臉放鬆 */
  A.petA += ((A.pet > 0 ? 1 : 0) - A.petA) * (1 - Math.exp(-dt * 6)); A.pet -= dt; const T = faceOf(A.pet > 0 ? 'sweet' : A.mood); if (!A.face) { A.face = { ...T }; A.ear.L = { x: [...T.L], v: [0, 0, 0, 0] }; A.ear.R = { x: [...T.R], v: [0, 0, 0, 0] }; }
  const f = A.face, k = 1 - Math.exp(-dt * 5.5); for (const n in T) if (!Array.isArray(T[n])) f[n] += (T[n] - f[n]) * k; const awake = P.eyes, sleep = 1 - clamp(awake);
  /* 耳朵偶爾自己動一下；甩水時跟著頭甩 */
  for (const s of ['L', 'R']) { const w = A.tw[s]; w[0] -= dt; if (w[0] < 0) { w[0] = range(1.6, 6); w[1] = 0.22; w[2] = range(-1, 1) > 0 ? range(14, 34) : range(-22, -10); } w[1] -= dt; const kick = w[1] > 0 ? w[2] * (A.mood === 'shy' ? 0.3 : 1) : 0, tg = T[s].map((v, i) => lerp(v, [58, 30, 36, 10][i], sleep * 0.75)); tg[0] += kick; const flap = A.hrv ? clamp(A.hrv * (s === 'L' ? 1 : -1) * 0.045, -45, 60) : 0; tg[2] += flap; tg[1] += Math.abs(flap) * 0.3; if (A.act === 'run') { tg[1] += 26; tg[0] += 22; } if (A.act === 'bark') tg[1] += 6; spring(A.ear[s], tg, Math.min(dt, 0.02), 210, 19); if (dt > 0.02) spring(A.ear[s], tg, Math.min(dt - 0.02, 0.02), 210, 19); }
  /* 看著你：鏡頭在前方時頭轉過去，太偏就不看 */
  const hd = POSM[BN.hd].p, d = vsub(A.cam, hd), yaw = Math.atan2(d[0], d[2]) / D2R, el = Math.atan2(d[1], Math.hypot(d[0], d[2])) / D2R, see = sstep(105, 75, Math.abs(yaw)); let ty = clamp(yaw + A.mouse[0] * 16, -58, 58) * see, tp = clamp(el * 0.8 + A.mouse[1] * 9, -18, 34) * see; const aw = f.away; ty = lerp(ty, (yaw > 0 ? -1 : 1) * 24 + Math.sin(t * 0.7) * 8, aw * 0.8); tp = lerp(tp, -10, aw);
  const ka = 1 - Math.exp(-dt * 4); A.look[0] += (ty - A.look[0]) * ka; A.look[1] += (tp - A.look[1]) * ka; const lk = P.look; P.hy += A.look[0] * 0.82 * lk; P.y[3] += A.look[0] * 0.08 * lk; const nod = f.nod * (sstep(0, 1, Math.sin(t * 0.9)) * 7);
  const nw = lk * 0.6 + 0.4 * (A.act === 'sleep' || A.act === 'sniff' ? 0 : 1); P.hp += (A.look[1] * 0.5 + f.hp - nod) * nw; P.hr += (f.hr + Math.sin(t * 0.43) * 1.5) * nw; P.n1 += (f.neck + A.look[1] * 0.25) * nw; P.n2 += (f.neck + A.look[1] * 0.35 - nod * 0.4) * nw; P.by -= f.low * nw * (A.w.stand || A.w.walk ? 1 : 0.15); if (A.petA > 0.01) { P.hr += Math.sin(t * 5) * 4 * A.petA; P.hp += 5 * A.petA; }
  /* 眨眼、眼神 */
  const bl = blinkStep(dt, f, awake), heavy = f.nod ? 1 - f.nod * 0.55 * sstep(0, 1, Math.sin(t * 0.9)) : 1;
  A.wagP += f.wf * TAU * dt * (1 - sleep); const pant = Math.sin(t * TAU * 2.9) * f.pant, slow = Math.sin(t * TAU * (sleep > 0.5 ? 0.28 : 0.42)); A.hrv = ((P.hr - (A.hr0 ?? P.hr)) / Math.max(dt, 1e-3)); A.hr0 = P.hr; if (Math.abs(A.hrv) < 120) A.hrv = 0;
  const jaw = clamp(Math.max(f.jaw * (1 - sleep) * (A.act === 'sniff' ? 0 : 1) + pant * 0.05, P.mo), 0, 1), F = { breath: (slow * 0.8 + pant * 0.5) * (1 + sleep), jaw, tongue: clamp(f.tongue * (1 - sleep) * (A.act === 'sniff' ? 0 : 1) * (1 - clamp(P.mo * 1.6))), pant, tside: Math.sin(t * 0.3) * 1.2, earL: A.ear.L.x, earR: A.ear.R.x, tail: [f.tb * (1 - sleep), f.tc * (1 - sleep)], wagA: f.wa * (1 - sleep) * (A.w.sit ? 1.1 : 1), wagP: A.wagP, shP: t * TAU * 4.4 };
  solvePose(P, F); lagBones(dt); A.lid = clamp(f.lid * heavy + clamp(A.look[1] * 0.004, -0.12, 0.05), 0, 1.15) * bl * clamp(awake); A.gaze = [clamp((A.look[0] / 58) * 0.22 * lk + A.mouse[0] * 0.12, -0.35, 0.35), clamp(A.look[1] * 0.004 + A.mouse[1] * 0.1, -0.22, 0.22)]; A.P = P; dropStep(dt);
}
/* 甩出來的水珠 */
function dropStep(dt) {
  const A = ATU, on = A.act === 'shake', c = on ? (A.t - (A.t0.shake || 0)) % 4.2 : 9, wt = on ? 1 : 0; A.wet += (wt * (c < 3 ? 1 : 0.8) - A.wet) * (1 - Math.exp(-dt * (on ? 3 : 0.5))); if (on && c > 0.35 && c < 2.6) { const n = Math.floor(dt * 520 + Math.random()); for (let i = 0; i < n; i++) { const w = clamp((c - 0.3) / 1.1), b = pick(['hd', 'nk2', 'nk1', 'che', 'sp2', 'sp1', 'pel'].slice(0, 2 + Math.ceil(w * 5))), a = Math.random() * TAU, m = POSM[BN[b]], r = range(5, 8), q = vadd(vlerp(m.p, at(BN[b], BONES[BN[b]].b), Math.random()), [Math.cos(a) * r, Math.sin(a) * r - 1, range(-1, 1)]), sg = Math.random() < 0.5 ? 1 : -1, v = range(60, 190); A.drops.push({ p: q, v: [Math.cos(a) * 50 - Math.sin(a) * sg * v, Math.sin(a) * 50 + Math.cos(a) * sg * v + 20, range(-35, 35)], s: range(0.05, 0.19) }); } }
  A.drops = A.drops.filter((q) => { q.v[1] -= 620 * dt; q.p = vmad(q.p, q.v, dt); return q.p[1] > 0; }); if (A.drops.length > 1500) A.drops.length = 1500;
}
