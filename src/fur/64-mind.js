/* ───────── 阿土的動作：森林裡的狀態 → 骨架 ─────────
   src/67-dog.js 決定牠要做什麼（po 是慢慢變過去的姿勢、fix 是立刻生效的），這裡把那些數字換成骨架的姿勢、表情和毛的狀態 */
const SCL = 0.5; // 一公分佔幾個世界單位：站著大約和像素版一樣高
const MD = { t: 0, gal: 0, curl: 0, lid: 1, lidT: 1, ear: null, tw: { L: [2, 0, 0], R: [3, 0, 0] }, w: {}, mood: null, wet: 0, breath: 0, gaze: [0, 0], bl: 3, B: { u: 9, close: 0.08, hold: 0.03, open: 0.2, deep: 1 }, om: 0, wind: [0, 0, 0], hy: 0, hp: 0, floor: 0, q: qy(0), o: [0, 0, 0], ready: false };
const go = (o, k, to, r, dt) => (o[k] = (o[k] ?? to) + (to - (o[k] ?? to)) * (1 - Math.exp(-dt * r)));
/* 狗爬式：腳掌相對於肩膀、髖部的路線 [往前, 往下, 腕踝彎多少]。前四點用力划，後四點收起來帶回前面 */
const PAD_F = [[15, -13, -28], [12.5, -18, -20], [5, -22, 0], [-3, -20.5, 26], [-6, -15.5, 72], [0, -11, 104], [7.5, -9.5, 88], [13, -10.5, 28]], PAD_H = [[9, -17, -10], [7, -21, 2], [0.5, -23.5, 20], [-9, -22, 44], [-13.5, -18.5, 62], [-9.5, -16.5, 55], [-1.5, -16, 34], [5, -15.5, 6]];
const loopAt = (K, u) => { const n = K.length, q = (u - Math.floor(u)) * n, i = Math.floor(q), t = q - i, [a, b, c, d] = [n - 1, 0, 1, 2].map((j) => K[(i + j) % n]); return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t * t * t)); };
const FT = ['fL', 'fR', 'hL', 'hR'], BODYK = NUM.filter((k) => !FT.includes(k)), lerpA = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i] ?? v, t)) : lerp(a, b, t));
/* 往另一個姿勢靠過去 t；keys 可以只動身體、不動腳 */
const lean = (P, Q, t, keys = NUM) => { if (t <= 0.001) return; for (const k of keys) if (Q[k] !== undefined) P[k] = lerpA(P[k], Q[k], clamp(t)); };
const POSE = {
  /* 走路 → 小跑步：前腳慢慢換到和對角的後腳一起 */
  walk(ph, run) {
    const tr = sstep(0.03, 0.34, run), duty = lerp(0.62, 0.47, tr), S = lerp(14.1, 45, run) * DOG_SIZE / SCL * duty, H = lerp(3.4, 5.4, tr), fo = lerp(0.26, 0, tr), F = (k, o) => stepFoot(k, ph + o, duty, S, H, lerp(34, 46, tr), k[0] === 'h' ? 1 : -1, -0.9), w = Math.sin(ph * TAU), w2 = Math.sin(ph * 2 * TAU + 0.6);
    return { by: -0.7 + w2 * lerp(0.35, 0.8, tr), bx: w * 0.4 * (1 - tr), y: [w * 3, w * 1.5, -w, -w * 2].map((v) => v * (1 - tr * 0.6)), r: [w * 3.2, w * 2, -w, -w * 2.5].map((v) => v * (1 - tr * 0.6)), p: [w2, w2 * 0.5, 0, -w2], n1: -5 + w2 * 1.2 - tr * 3, n2: -3 - tr * 2, hp: w2 * 1.2, look: 0.7, hL: F('hL', 0), fL: F('fL', fo + 0.5), hR: F('hR', 0.5), fR: F('fR', fo), tb: 18, tc: 13, ty: w * 7 * (1 - tr) };
  },
  /* 奔跑：前後腳各自併在一起，背一弓一伸 */
  run(ph, run) {
    const duty = 0.33, S = lerp(14.1, 45, run) * DOG_SIZE / SCL * duty, F = (k, o) => stepFoot(k, ph + o, duty, S, 6.8, 52, k[0] === 'h' ? 3 : 0, -1.4), a = Math.sin(ph * TAU + 0.5), c = Math.cos(ph * TAU + 0.5);
    return { by: -1.4 + c * 1.2, p: [-a * 11, -a * 6, a * 3, a * 8], n1: -16 - a * 5, n2: -12 - a * 3, hp: -2 + a * 2, look: 0.4, hL: F('hL', 0), hR: F('hR', 0.88), fL: F('fL', 0.52), fR: F('fR', 0.4), tb: -14 + a * 9, tc: 6 - c * 3 };
  },
  /* 下巴貼著地板 */
  chin(t) { const P = ACT.lie.pose(t); return { ...P, p: [12, 10, -2, -10], n1: -66, n2: -86, ns: 1.12, hp: 0, look: 0.3, sc: 6 }; },
  swim(ph) {
    const w = Math.sin(ph * TAU), P = { by: -3.2 + Math.sin(ph * TAU * 2) * 0.5, p: [13, 10, 6, 4], y: [-w * 5, -w * 2, w * 1.5, w * 2.5], r: [w * 4, w * 2, 0, -w * 2], n1: 2, n2: 6, ns: 1.12, hp: 5, look: 0.6, kup: 0.35, out: 0.15, tb: 8, tc: 5, ty: -w * 16 }, sh = J.sh, hp = J.hip;
    for (const [k, u] of [['fL', 0], ['fR', 0.5]]) { const [z, y, b] = loopAt(PAD_F, ph + u), s = k === 'fL' ? 1 : -1; P[k] = [s * 5.4, sh[1] - 1 + y, sh[2] - 1 + z, b, b * 0.8 + 8, 0, 0]; }
    for (const [k, u] of [['hL', 0.6], ['hR', 0.1]]) { const [z, y, b] = loopAt(PAD_H, ph + u), s = k === 'hL' ? 1 : -1; P[k] = [s * 5.4, hp[1] - 6 + y, hp[2] + 1 + z, b, b * 0.7 + 14, 4, 0]; } return P;
  },
  /* 跳起來：k 大的時候整隻伸長，往下掉時前腳準備著地 */
  air(k) { return { by: 1, p: [lerp(-6, 6, k), 2, 4, lerp(4, 8, k)], n1: -8, n2: -4, hp: 4, look: 0.7, fL: foot('fL', -0.8, lerp(3, 7, k), lerp(8, 12, k), lerp(-20, 30, k), 26), fR: foot('fR', -0.8, lerp(2, 5.5, k), lerp(5, 9.5, k), lerp(-14, 38, k), 30), hL: foot('hL', -0.6, 3.4, lerp(-3, -12, k), lerp(20, 58, k), 40), hR: foot('hR', -0.6, 4.4, lerp(0, -9, k), lerp(26, 62, k), 44), tb: 2, tc: 8 }; },
  dig(t) { const q = (o) => { const a = t * 17 + o, y = Math.max(0, Math.sin(a)); return [9 + Math.cos(a) * 7.5, 0.4 + y * 7, lerp(8, 62, y)]; }, w = Math.sin(t * 17), a = q(0), b = q(Math.PI); return { by: -3, bz: -3, p: [-7, -13, -19, -22], y: [0, w, w * 2, w * 3], r: [w * 2, w, 0, -w * 2], n1: -52, n2: -62, ns: 1.1, hp: -34, sc: 12, look: 0, fL: foot('fL', -0.8, a[1], a[0], a[2], a[2] * 0.7), fR: foot('fR', -0.8, b[1], b[0], b[2], b[2] * 0.7), hL: foot('hL', 1.2, 0, -1), hR: foot('hR', 1.2, 0, -0.4), tb: 26, tc: 10 }; },
  /* 四腳朝天：身體的高度由 roll 決定，腳縮在胸前晃 */
  belly(t) { const w = (o, f = 7) => Math.sin(t * f + o); return { by: -22.4, p: [8, 7, 3, 1], n1: -42, n2: -52, hp: 6, look: 0.3, out: 0.7, kup: 0.4, fL: [5.2, -5 + w(0), 15 + w(1) * 1.4, 62, 66, 0, 0], fR: [-5.2, -5.6 + w(2.2), 14 + w(3) * 1.4, 66, 70, 0, 0], hL: [8.5, -7 + w(1.7), -7 + w(0.4), 34, 40, 10, 0], hR: [-8.5, -6.4 + w(3.4), -8 + w(2.1), 30, 36, 10, 0], tb: -20, tc: 2 }; },
};
/* 坐著抓癢：後腳舉到耳朵下面 */
const scratchPose = (P, t, k, s) => { const q = Math.sin(t * 34), h = s > 0 ? 'hL' : 'hR', to = (n, v) => (P[n] = lerpA(P[n], v, k)); to(h, [s * 10.6, 25 + q * 1.5, 6.4 + q * 1.5, -112, -84, -34, -16]); to('p', [54, 47, 30, 6]); to('r', [-10, -13, -13, -10].map((v) => v * s)); to('y', [0, 3, 6, 9].map((v) => v * s)); to('n1', -20); to('n2', -26); to('hr', s * (-44 + q * 3)); to('hp', 10); to('hy', s * 22); P.bx -= s * 2.4 * k; };
/* 整隻繞著身體的中線轉 a 度（打滾用），轉的時候中線降到 y1 的高度 */
function rollBody(a, y0, y1) { const q = qz(a); for (let i = 0; i < NB; i++) { const { R, p } = POSM[i], d = qrot(q, [p[0], p[1] - y0, p[2]]), M = [...qrot(q, R.slice(0, 3)), ...qrot(q, R.slice(3, 6)), ...qrot(q, R.slice(6, 9))]; setB(i, M, [d[0], d[1] + y1, d[2]]); } }

/* 心情：好幾種混在一起 */
const EYEBACK = [70, 52, 32, 2], AWAKE = ['pet', 'tilt', 'beg', 'greet', 'sit', 'idle'];
function moodOf(d, a, dt) {
  const st = d.st, W = MD.w, T = { shy: clamp((d.fear - 0.25) / 0.4), sleepy: d.sleep ? 0.9 : st === 'sleep' ? 0.6 : 0, sweet: st === 'pet' ? 1 : st === 'beg' ? 0.5 : 0, curious: clamp(Math.abs(a.tilt || 0) * 1.1), alert: d.mouthT > 0 || st === 'bark' || st === 'bug' || st === 'leaf' ? 0.9 : 0, happy: clamp(Math.max(a.happy || 0, (a.pant || 0) * (a.mouth || 0) * 1.6, (d.wag - 0.62) * 1.8)) };
  let s = 0; for (const k of ['shy', 'sleepy', 'sweet', 'curious', 'alert', 'happy']) { T[k] = Math.min(T[k], 1 - s); s += T[k]; } T.calm = 1 - s; const F = { L: [0, 0, 0, 0], R: [0, 0, 0, 0], lid: 0, tb: 0, tc: 0, hp: 0, hr: 0, neck: 0, low: 0 };
  for (const k in T) { const w = go(W, k, T[k], 6, dt); if (w < 0.002) continue; const M = MOOD[k], L = M.earL || M.ear, E = M.earR || M.ear, flip = (a.tilt || 0) < 0; for (let i = 0; i < 4; i++) { F.L[i] += w * (flip ? E : L)[i]; F.R[i] += w * (flip ? L : E)[i]; } F.lid += w * M.lid; F.hp += w * M.hp; F.neck += w * (M.neck || 0); F.low += w * (M.low || 0); } return F;
}
function spring(o, target, dt, k, c) { for (let i = 0; i < target.length; i++) { o.v[i] += ((target[i] - o.x[i]) * k - o.v[i] * c) * dt; o.x[i] += o.v[i] * dt; } }
/* 眨眼：很快蓋下來、停一下、慢慢張開；轉頭時常順便眨一下 */
function blinkF(dt, slow, turn) {
  const B = MD.B; B.u += dt; MD.bl -= dt; const len = B.close + B.hold + B.open; if (turn > 1.6 && MD.bl < 2) MD.bl = Math.min(MD.bl, 0); if (MD.bl < 0 && B.u > len) { const z = slow && Math.random() < 0.3; Object.assign(B, { u: 0, close: z ? 0.24 : range(0.07, 0.095), hold: z ? range(0.12, 0.3) : range(0.02, 0.05), open: z ? 0.5 : range(0.17, 0.24) }); MD.bl = Math.random() < 0.16 ? len + 0.1 : range(2.4, 6.5); }
  if (B.u < B.close) return 1 - sstep(0, 1, B.u / B.close); const o = clamp((B.u - B.close - B.hold) / B.open); return 1 - (1 - o) ** 2 * (1 + 2 * o);
}
/* d：狗狗，dt：這一格過了多久 */
function poseFur(d, dt) {
  const a = d.po, f = d.fix, near = (MD.side = Math.cos(d.a) > (MD.side > 0 ? 0.2 : -0.2) ? -1 : 1), t = (MD.t += dt), g = (k) => a[k] || 0, first = !MD.ready; MD.ready = true; if (first) MD.ear = { L: { x: [...MOOD.calm.ear], v: [0, 0, 0, 0] }, R: { x: [...MOOD.calm.ear], v: [0, 0, 0, 0] } };
  const sit = g('sit'), lie = g('lie'), bow = g('bow'), run = g('run'), mv = clamp(g('mv')), gz = clamp(g('graze'), 0, 1.15), rest = Math.max(0, 1 - sit - lie - bow), chin = clamp(g('chin')), swim = go(MD, 'sw', f.swim ? 1 : 0, 9, dt), air = go(MD, 'air', f.air ? 1 : 0, 13, dt), dig = go(MD, 'dig', f.dig ? 1 : 0, 9, dt), curl = go(MD, 'curl', g('curl') > 0.5 ? 1 : 0, 2.6, dt), tum = go(MD, 'tum', f.belly ? 1 : 0, 7, dt), gal = go(MD, 'gal', run > 0.52 ? 1 : run < 0.44 ? 0 : MD.gal > 0.5 ? 1 : 0, 9, dt), F = moodOf(d, a, dt);
  if (f.air) MD.ak = f.air; const cw = sstep(0, 1, curl), L = [[rest * (1 - mv) + 1e-4, ACT.stand.pose(t)]]; if (mv > 0.002) { if (gal < 0.995) L.push([rest * mv * (1 - gal), POSE.walk(d.ph, Math.min(run, 0.5))]); if (gal > 0.005) L.push([rest * mv * gal, POSE.run(d.ph, run)]); }
  if (sit > 0.002) L.push([sit, ACT.sit.pose(t)]); if (bow > 0.002) L.push([bow, ACT.stretch.pose(1.4)]); if (lie > 0.002) { L.push([lie * (1 - chin) * (1 - cw), ACT.lie.pose(t)]); if (chin > 0.002) L.push([lie * chin * (1 - cw), POSE.chin(t)]); if (cw > 0.002) L.push([lie * cw, { ...ACT.sleep.pose(1), eyes: 1 }]); }
  const P = mixPose(L);
  /* 換姿勢時腳要抬起來重新踩，不是在地上拖 */
  if (L.length > 1) for (const k of FT) { let m = 0, s = 0, W = 0; for (const [w] of L) W += w; for (const [w, Q] of L) { const p = Q[k] || BASE[k]; m = Math.max(m, Math.hypot(p[0] - P[k][0], p[2] - P[k][2]) * (Q.look === 0.7 || Q.look === 0.4 ? 0 : 1)); s = Math.max(s, Math.min(w / W, 1 - w / W)); } P[k][1] += Math.min(2.2, m * 0.35) * clamp(s * 2) * (k === 'fL' || k === 'hR' ? 1 : 0.6) * (1 - mv); }
  const TB = P.tb;
  /* 低頭聞、喝水、吃東西 */
  if (gz > 0.002) { const S = ACT.sniff.pose(t), st = clamp(rest + bow * 0.3); lean(P, { ...S, tb: P.tb, tc: P.tc, hy: P.hy, hr: P.hr }, gz * st, BODYK); lean(P, { n1: -62, n2: -88, hp: -40, ns: 1.2, p: [P.p[0], P.p[1] - 4, P.p[2] - 10, P.p[3] - 16] }, gz * sit, ['n1', 'n2', 'hp', 'ns', 'p']); lean(P, { n1: -56, n2: -76, hp: -26, ns: 1.1 }, gz * lie * (1 - cw), ['n1', 'n2', 'hp', 'ns']); }
  if (dig > 0.002) lean(P, POSE.dig(t), dig); if (swim > 0.002) lean(P, POSE.swim(d.ph), swim); if (air > 0.002) lean(P, POSE.air(MD.ak ?? 0.6), air * (1 - swim)); if (tum > 0.002) lean(P, POSE.belly(t), tum); const scr = clamp(g('scratch')); if (scr > 0.002) scratchPose(P, t, scr, near);
  const pw = clamp(g('paw')); if (pw > 0.002) { const u = Math.sin(d.t * 9), k = near > 0 ? 'fL' : 'fR'; P[k] = lerpA(P[k], foot(k, -1.2, 17 + u * 1.4, 13.5, 14 + u * 8, 26 + u * 10), pw); P.bx -= near * 1.4 * pw; P.r = P.r.map((v, i) => v - near * [0, 1, 2, 3][i] * pw); }
  const how = clamp(g('howl')); if (how > 0.002) { P.n1 += 18 * how; P.n2 += 26 * how; P.hp += 44 * how; P.look *= 1 - how; }
  /* 頭：轉、抬、歪。被叫到、在你面前坐著的時候看著鏡頭 */
  const lk = lerp(1, P.look, clamp(cw + gz * 0.7 + how)), cam = MD.eye || [0, 40, 120], hd = POSM[BN.hd].p, cy = Math.atan2(cam[0] - hd[0], cam[2] - hd[2]) / D2R, ce = Math.atan2(cam[1] - hd[1], Math.hypot(cam[0] - hd[0], cam[2] - hd[2])) / D2R, see = go(MD, 'see', AWAKE.includes(d.st) && Math.abs(cy) < 78 && !d.sleep && !cw ? (d.st === 'idle' || d.st === 'sit' ? 0.55 : 1) : 0, 3, dt) * lk; let ty = -g('yaw') / D2R * 0.86, tp = g('look') * 15; ty = lerp(ty, clamp(cy, -58, 58) * 0.92, see); tp = lerp(tp, clamp(ce * 0.8, -14, 30), see);
  const ph0 = MD.hy; go(MD, 'hy', ty, 9, dt); go(MD, 'hp', tp, 9, dt); const turn = Math.abs(ty - ph0) / 20; P.hy += MD.hy * 0.88 * lk; P.y[3] += MD.hy * 0.08 * lk; P.hp += (MD.hp * 0.8 + F.hp) * lk; P.n1 += (MD.hp * 0.25 + F.neck) * lk; P.n2 += (MD.hp * 0.4 + F.neck) * lk; P.hr += (clamp(g('tilt'), -1, 1) * 19 + Math.sin(t * 0.43) * 1.4) * (1 - cw) * (1 - scr); P.by -= F.low * rest;
  if (d.st === 'pet') { P.hr += Math.sin(t * 5) * 4; P.hp += 4; }
  /* 甩水：從頭一路擰到尾巴 */
  const sk = f.shk, env = sk === undefined ? 0 : dogTwist(sk, 0.35, 1), tw = (u) => dogTwist(sk, u) / D2R; if (sk !== undefined) { P.hr += tw(0) * 0.8; P.r = P.r.map((v, i) => v + tw([0.86, 0.7, 0.5, 0.34][i]) * 0.52); P.tr = 34 * dogTwist(sk, 1, 1); P.by -= 1.8 * env; P.n1 -= 9 * env; P.n2 -= 10 * env; P.hp -= 9 * env; for (const k of FT) P[k][0] += Math.sign(P[k][0]) * 1.8 * env; }
  /* 尾巴：tu 是翹多高（害怕時夾起來），擺動用森林裡的節拍 */
  const tu = f.tailUp ?? 1, calm = clamp(sit + lie), slp = d.sleep ? 1 : 0, tail = [lerp(calm > 0.5 ? -60 : -142, lerp(6, 0, calm), tu), lerp(-6, 0, tu)]; if (tum > 0.4) tail[0] = 0; void TB;
  /* 嘴巴、舌頭、呼吸 */
  const pant = clamp(g('pant')), grin = clamp(g('happy')) * 0.42, jaw = clamp(Math.max(g('mouth'), grin, d.held ? 0.5 : 0)), puff = Math.sin(t * TAU * 2.9) * pant, slow = Math.sin(t * TAU * (slp ? 0.28 : 0.42)); go(MD, 'jaw', jaw * (g('howl') > 0.3 ? 1 : 0.92) + puff * 0.05, 26, dt); go(MD, 'tongue', d.held ? 0 : pant > 0.3 && jaw > 0.2 ? 0.85 : jaw > 0.3 && !(d.mouthT > 0) && how < 0.2 ? 0.22 : 0, 7, dt);
  /* 耳朵：心情決定朝哪裡，跑步、游泳、低頭往後收；風和身體的動作讓它晃 */
  const back = clamp(Math.max(g('earBack'), swim * 0.45, how * 0.5)), hrv = (P.hr - (MD.hr0 ?? P.hr)) / Math.max(dt, 1e-3); MD.hr0 = P.hr; for (const s of ['L', 'R']) { const w = MD.tw[s], tg = F[s].map((v, i) => lerp(lerp(v, EYEBACK[i], back), [58, 30, 36, 10][i], slp * 0.75)), sg = s === 'L' ? 1 : -1; if ((w[0] -= dt) < 0) { w[0] = range(1.8, 6.5); w[1] = 0.22; w[2] = Math.random() < 0.5 ? range(14, 32) : range(-20, -10); } if ((w[1] -= dt) > 0) tg[0] += w[2]; const fl = Math.abs(hrv) > 160 ? clamp(hrv * sg * 0.045, -42, 56) : 0; tg[2] += fl + d.ear * 10 * (s === 'L' ? 1 : 0.7); tg[1] += Math.abs(fl) * 0.3 + Math.abs(d.ear) * 9; if (first) MD.ear[s].x = [...tg]; for (let q = dt; q > 0; q -= 0.017) spring(MD.ear[s], tg, Math.min(q, 0.017), 210, 19); }
  /* 眼睛 */
  const shut = d.sleep && !(g('peek') > 0.5) ? 0 : how > 0.4 ? 0.62 : Math.max(0.95, F.lid); /* 醒著的時候眼睛一直是圓的，不瞇眼 */ 
  go(MD, 'lidT', shut, d.sleep ? 5 : 9, dt); MD.lid = clamp(MD.lidT, 0, 1.12) * blinkF(dt, d.wag < 0.4, turn); MD.gaze = [clamp(MD.hy / 58 * 0.2, -0.3, 0.3), clamp(MD.hp * 0.006, -0.18, 0.18)];
  go(MD, 'wet', sstep(0.3, 0.8, d.wetK), 2.5, dt); MD.fr = { breath: (slow * 0.8 + puff * 0.5) * (1 + slp), jaw: clamp(MD.jaw), tongue: MD.tongue, pant: puff, tside: Math.sin(t * 0.3) * 1.2, earL: MD.ear.L.x, earR: MD.ear.R.x, tail, wagA: clamp(d.wag, 0, 1.05) * 33 * (1 - slp) * (1 - env), wagP: d.wagP || 0, shP: (sk || 0) * TAU * 4.4 };
  solvePose(P, MD.fr); const bank = (f.bank || 0) / D2R; if (tum > 0.01 || Math.abs(bank) > 20) rollBody(bank, 12.4, lerp(12.4, 9.4, clamp(Math.abs(bank) / 150))); else if (Math.abs(bank) > 0.1) rollBody(bank, 22, 22); lagBones(dt); MD.P = P;
}
