/* ───────── 骨架 ─────────
   站直時每個關節的位置。左右對稱的骨頭只寫左邊（+x），名字後面自動加 L、R */
/* 臉型：0 是最早的圓臉，1 是照照片量出來的瘦臉；LINER 是眼睛周圍深色眼線的濃度 */
const FACE = 0.35, LINER = 0.25, mf = (a, b) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * FACE) : a + (b - a) * FACE);
/* 腿長的調整：身體整個往下降一點，腳掌不動 */
const LOW = (p) => [p[0], p[1] - 1.9 * clamp((p[1] - 4) / 20), p[2]];
const J = {
  pel: [0, 34, -16], sp1: [0, 35.2, -8.5], sp2: [0, 35.5, -0.5], che: [0, 35, 7.5], nk1: [0, 37, 12], nk2: [0, 42.5, 16], hd: [0, 48.5, 19.5],
  sct: [3.8, 37.5, 8.2], sh: [5.4, 28.8, 13.6], el: [5.8, 21.4, 8.9], wr: [5.6, 8.4, 9.3], mc: [5.6, 2.8, 10.2], tf: [5.6, 1.5, 14.0],
  /* 後腿照側面照片：腳踩在屁股正下方，膝蓋和腳踝只有一點點彎 */
  hip: [4.3, 31.6, -16], kn: [5.5, 20.4, -12.4], hk: [5.0, 10.4, -16.0], mt: [5.0, 2.7, -14.5], th: [5.0, 1.5, -10.5],
  jaw: [0, 47.1, 23.9], ear: mf([4.0, 52.3, 22.1], [4.35, 52.1, 21.3]), eye: [2.55, 49.6, 26.6],
}; for (const k in J) J[k] = LOW(J[k]);
/* 嘴巴整組（鼻子、上下顎、舌頭、牙齒、鬍鬚）比眼睛低多少，照側面照片 */
const JS = new Set(Object.values(J)), HD = J.hd, MDN = mf(0, 0.8), MY = HD[1] - MDN, BN = {}, BONES = [];
const bone = (n, a, b, sided) => { for (const [s, t] of sided ? [[1, 'L'], [-1, 'R']] : [[1, '']]) { const m = (p) => [p[0] * s, p[1], p[2]]; BN[n + t] = BONES.length; BONES.push({ n: n + t, a: m(a), b: m(b) }); } };
bone('pel', J.pel, J.sp1); bone('sp1', J.sp1, J.sp2); bone('sp2', J.sp2, J.che); bone('che', J.che, J.nk1); bone('nk1', J.nk1, J.nk2); bone('nk2', J.nk2, J.hd); bone('hd', J.hd, [0, HD[1], 32]); bone('jaw', J.jaw, [0, MY - 2.7, 32]);
/* 尾巴七節，站直時往後上方 45 度 */
const TAIL = 7, TSEG = 3.35, tailAt = (i) => [0, 34.0 + i * TSEG * Math.SQRT1_2, -20.2 - i * TSEG * Math.SQRT1_2]; for (let i = 0; i < TAIL; i++) bone('t' + i, tailAt(i), tailAt(i + 1));
bone('sc', J.sct, J.sh, 1); bone('hu', J.sh, J.el, 1); bone('fo', J.el, J.wr, 1); bone('mc', J.wr, J.mc, 1); bone('tf', J.mc, J.tf, 1);
bone('fe', J.hip, J.kn, 1); bone('ti', J.kn, J.hk, 1); bone('mt', J.hk, J.mt, 1); bone('th', J.mt, J.th, 1);
/* 耳朵三節：耳根、耳中、耳尖。耳軸往外斜，開口朝前略往外 */
const EAR = { len: 6.0, half: 2.45, q: qmul(qz(-17), qx(-3), qy(16)) }; EAR.ax = qrot(EAR.q, Y1); EAR.op = qrot(EAR.q, Z1); EAR.la = qrot(EAR.q, X1);
const earAt = (v) => vmad(J.ear, EAR.ax, v * EAR.len); bone('e0', earAt(0), earAt(0.4), 1); bone('e1', earAt(0.4), earAt(0.72), 1); bone('e2', earAt(0.72), earAt(1), 1);
/* 舌頭三節，平放在嘴裡時沿著下巴 */
const TG = [[0, MY - 2.0, 24.5], [0, MY - 2.35, 29.6], [0, MY - 2.35, 31.2], [0, MY - 2.35, 32.6]]; for (let i = 0; i < 3; i++) bone('tg' + i, TG[i], TG[i + 1]);
const NB = BONES.length;
