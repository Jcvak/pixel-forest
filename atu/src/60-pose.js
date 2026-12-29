/* ───────── 姿勢 ─────────
   一個姿勢是一組數字：脊椎每一節的仰角、脖子、頭、四隻腳要踩在哪裡、尾巴、耳朵。
   由這組數字算出每根骨頭的位置；腳先決定踩哪裡，再反推膝蓋和手肘 */
const BM = new Float32Array(NB * 24), POSM = Array.from({ length: NB }, () => ({ R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] })); let lagInit = false;
const setB = (i, R, p) => { const a = BONES[i].a, r = mrot(R, a), o = i * 12; POSM[i].R = R; POSM[i].p = p; for (let k = 0; k < 3; k++) { BM[o + k * 4] = R[k]; BM[o + k * 4 + 1] = R[3 + k]; BM[o + k * 4 + 2] = R[6 + k]; BM[o + k * 4 + 3] = p[k] - r[k]; } };
const at = (i, x) => vadd(mrot(POSM[i].R, vsub(x, BONES[i].a)), POSM[i].p), jointW = (n, end) => at(BN[n], end ? BONES[BN[n]].b : BONES[BN[n]].a);
const HS = 1.26; // 頭放大一點，和照片的頭身比例一致
const NS = 0.8; // 脖子短一點
const big = (q) => qmat(q).map((v) => v * HS), mir = (p, s) => [p[0] * s, p[1], p[2]], mq = (q, s) => (s > 0 ? q : [q[0], -q[1], -q[2], q[3]]);
const swing = (i, dir, lat) => mmulT(frame(dir, lat), frame(vsub(BONES[i].b, BONES[i].a), X1));
/* 一隻腳：掌心位置 x y z、掌的俯仰、腳趾的俯仰、往外轉、側滾 */
const FEET = { fL: [...J.mc, 0, 0, 0, 0], fR: [-J.mc[0], J.mc[1], J.mc[2], 0, 0, 0, 0], hL: [...J.mt, 0, 0, 0, 0], hR: [-J.mt[0], J.mt[1], J.mt[2], 0, 0, 0, 0] };
/* 沒寫到的數字就用站著的樣子 */
const BASE = { bx: 0, by: 0, bz: 0, p: [0, 0, 0, 0], y: [0, 0, 0, 0], r: [0, 0, 0, 0], n1: 0, n2: 0, ns: 1, hp: 0, hy: 0, hr: 0, sc: 0, out: 0, tb: 0, tc: 0, tr: 0, ty: 0, kup: 0.25, look: 1, mo: 0, eyes: 1, ear: 1, hyo: 0, ...FEET };
const NUM = Object.keys(BASE);
function mixPose(L) { // L: [[權重, 姿勢], …]
  let W = 0; const o = {}; for (const [w] of L) W += w; for (const k of NUM) { const arr = Array.isArray(BASE[k]); let v = arr ? BASE[k].map(() => 0) : 0; for (const [w, P] of L) { const q = P[k] ?? BASE[k]; if (arr) for (let i = 0; i < v.length; i++) v[i] += (q[i] ?? 0) * w / W; else v += q * w / W; } o[k] = v; } return o;
}
/* F：臉和尾巴的狀態（來自心情）。算出全部骨頭 */
function solvePose(P, F) {
  const q = [0, 1, 2, 3].map((i) => qdir(P.y[i], P.p[i], P.r[i])), br = 1 + F.breath * 0.013; let p = [J.pel[0] + P.bx, J.pel[1] + P.by, J.pel[2] + P.bz];
  ['pel', 'sp1', 'sp2', 'che'].forEach((n, i) => { const R = qmat(q[i]), s = [1, br, 1 + F.breath * 0.02, 1 + F.breath * 0.012][i], k = R.map((v, c) => (c < 6 ? v * s : v)); setB(BN[n], k, p); p = vadd(p, qrot(q[i], vsub(BONES[BN[n]].b, BONES[BN[n]].a))); });
  /* 脖子跟頭 */
  const Y3 = P.y[3], hy = P.hy, r3 = P.r[3], q1 = qdir(Y3 + hy * 0.3, P.n1, lerp(r3, P.hr, 0.35)), q2 = qdir(Y3 + hy * 0.66, P.n2, lerp(r3, P.hr, 0.7)), qh = qmul(qy(Y3 + hy), qx(-P.hp), qz(P.hr));
  setB(BN.nk1, qmat(q1), p); p = vadd(p, vmul(qrot(q1, vsub(J.nk2, J.nk1)), P.ns * NS)); setB(BN.nk2, qmat(q2), p); p = vadd(p, vmul(qrot(q2, vsub(J.hd, J.nk2)), P.ns * NS)); setB(BN.hd, big(qh), p);
  const hd = BN.hd, qj = qmul(qh, qx(F.jaw * 25)); setB(BN.jaw, big(qj), at(hd, J.jaw));
  /* 舌頭：往前伸、過了下唇就垂下來 */
  const jw = BN.jaw, out = F.tongue; let tp = at(jw, [TG[0][0], TG[0][1] + 0.3 + 0.35 * out, TG[0][2] - 1.7 + 3.1 * out]); [2, -48 * out - 4, -78 * out].forEach((e, i) => { const qq = qmul(qj, qy(F.tside * i * 5 * out), qx(-e + (i ? F.pant * 5 * out : 0))); setB(BN['tg' + i], big(qq), tp); tp = vmad(tp, qrot(qq, vsub(TG[i + 1], TG[i])), HS); });
  /* 耳朵：朝向（往外轉）、往後倒、往外攤、折 */
  for (const [s, S, e] of [[1, 'L', F.earL], [-1, 'R', F.earR]]) { const bk = clamp(e[1] / 80, 0, 1.1), ot = clamp((e[2] - 20) / 48, 0, 1.2); let pe = at(hd, mir(vadd(J.ear, [-0.5 * bk - 0.7 * ot, -1.3 * bk - 0.7 * ot, -0.5 * bk]), s)); /* 倒下去時耳根往頭裡沉 */ [0, 0.55, 1].forEach((f, i) => { const loc = qmul(qz(-e[2]), qx(-e[1]), qy(e[0]), qx(-e[3] * f * 1.6)), qq = qmul(qh, mq(qmul(loc, qinv(EAR.q)), s)), id = BN['e' + i + S]; setB(id, big(qq), pe); pe = vmad(pe, qrot(qq, vsub(BONES[id].b, BONES[id].a)), HS); }); }
  /* 尾巴：搖的時候從根部甩到尾尖，碰到地板就貼著地 */
  let tp2 = at(BN.pel, tailAt(0)), wag = 0; for (let i = 0; i < TAIL; i++) { const id = BN['t' + i], th = P.tb + F.tail[0] + (P.tc + F.tail[1]) * i; wag = P.ty * (i + 1) / 4 + F.wagA * Math.sin(F.wagP - i * 0.42) * (0.75 + i * 0.12); const qq = qmul(q[0], qz(P.tr * Math.sin(F.shP - 3.1 - i * 0.35)), qy(wag), qx(th)); let d = qrot(qq, [0, Math.SQRT1_2, -Math.SQRT1_2]), lat = qrot(qq, X1); const mn = 1.5 + 0.9 * Math.sin((i + 1) / TAIL * Math.PI), e = tp2[1] + d[1] * TSEG; if (e < mn) { const y = clamp((mn - tp2[1]) / TSEG, -0.95, 0.95), h = Math.hypot(d[0], d[2]) || 1, k = Math.sqrt(1 - y * y) / h; d = [d[0] * k, y, d[2] * k]; } setB(id, swing(id, d, lat), tp2); tp2 = vmad(tp2, d, TSEG); }
  /* 四條腿 */
  const che = BN.che, pel = BN.pel; for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    const f = P['f' + S], Rs = qmat(qmul(q[3], qx(P.sc + clamp((f[2] - J.mc[2] - P.bz) * -1.1, -22, 22)))), ps = at(che, mir(J.sct, s)), sc = BN['sc' + S]; setB(sc, Rs, ps); const sh = at(sc, mir(J.sh, s)), fq = qmul(qy(f[5] * s), qz(f[6])), qf = qmul(fq, qx(f[3])), wt = vadd([f[0], f[1], f[2]], qrot(qf, mir(vsub(J.wr, J.mc), s))), l1 = vlen(vsub(J.el, J.sh)), l2 = vlen(vsub(J.wr, J.el)), [el, wr] = solve2(sh, wt, l1, l2, qrot(qz(P.r[3]), [0.1 * s, -0.12, -1])), lat = qrot(q[3], X1), lat2 = qrot(fq, X1), hu = BN['hu' + S], fo = BN['fo' + S], mc = BN['mc' + S], tf = BN['tf' + S];
    setB(hu, swing(hu, vsub(el, sh), lat), sh); setB(fo, swing(fo, vsub(wr, el), vlerp(lat, lat2, 0.6)), el); setB(mc, qmat(qf), wr); setB(tf, qmat(qmul(fq, qx(f[4]))), at(mc, mir(J.mc, s)));
    const h = P['h' + S], hp = at(pel, mir(J.hip, s)), hq = qmul(qy(h[5] * s), qz(h[6])), qg = qmul(hq, qx(h[3])), ht = vadd([h[0], h[1], h[2]], qrot(qg, mir(vsub(J.hk, J.mt), s))), m1 = vlen(vsub(J.kn, J.hip)), m2 = vlen(vsub(J.hk, J.kn)), [kn, hk] = solve2(hp, ht, m1, m2, qrot(qz(P.r[0]), vnorm([(0.12 + P.out) * s, P.kup, 1]))), latH = qrot(q[0], X1), la2 = qrot(hq, X1), fe = BN['fe' + S], ti = BN['ti' + S], mt = BN['mt' + S], th = BN['th' + S];
    setB(fe, swing(fe, vsub(kn, hp), latH), hp); setB(ti, swing(ti, vsub(hk, kn), vlerp(latH, la2, 0.6)), kn); setB(mt, qmat(qg), hk); setB(th, qmat(qmul(hq, qx(h[4]))), at(mt, mir(J.mt, s)));
  }
}
/* 毛尖慢半拍：記住稍早之前的骨頭位置 */
function lagBones(dt) { const n = NB * 12; if (!lagInit) { BM.copyWithin(n, 0, n); lagInit = true; return; } const k = 1 - Math.exp(-dt * 26); for (let i = 0; i < n; i++) BM[n + i] += (BM[i] - BM[n + i]) * k; }
