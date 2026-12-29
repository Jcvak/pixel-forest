/* ───────── 動作 ─────────
   每個動作依時間給出一組姿勢；切換時兩邊慢慢混合，腳會抬起來重新踩好 */
const foot = (k, dx, dy, dz, pas = 0, toe = 0, out = 0, roll = 0) => { const b = FEET[k], s = b[0] > 0 ? 1 : -1; return [b[0] + dx * s, b[1] + dy, b[2] + dz, pas, toe, out, roll]; };
/* 走路和跑步時一隻腳的路線：踩地往後推、離地往前收 */
function stepFoot(k, ph, duty, S, H, fold, nz = 0, nx = 0) {
  ph -= Math.floor(ph); const f = k[0] === 'f'; if (ph < duty) { const u = ph / duty, l = sstep(0.72, 1, u); return foot(k, nx, l * 0.9, S * (0.5 - u) + nz, lerp(f ? -6 : -10, f ? 16 : 14, u) + l * 14, l * 34); }
  const u = (ph - duty) / (1 - duty), e = u * u * (3 - 2 * u), a = Math.sin(Math.PI * Math.min(1, u * 1.12)); return foot(k, nx, 0.9 * (1 - u) ** 2 + H * Math.sin(Math.PI * u), S * (e - 0.5) + nz, lerp(f ? 30 : 28, f ? -6 : -10, e) + fold * Math.max(0, a), lerp(34, -8, sstep(0, 0.7, u)) + fold * 0.55 * Math.max(0, a));
}
const LIE_F = (dx, dz, out = 0) => ['fL', 'fR'].map((k) => foot(k, dx, -1.05, dz, -76, 0, out)), LIE_H = (dx, dz, out) => ['hL', 'hR'].map((k) => foot(k, dx, -0.9, dz, -75, 0, out));
const SITH = LIE_H(3.3, 13.2, 16), LIEH = LIE_H(4, 11, 18);
const WALK = { f: 1.55, duty: 0.62, S: 15 }, RUN = { f: 2.4, duty: 0.33, S: 25 };
const ACT = {
  stand: { name: '站著', cam: 'body', pose: (t) => { const s = Math.sin(t * 0.55) * 0.35; return { bx: s, y: [0, 0, 0, 0], r: [s * 1.2, s, 0, -s], tb: 18, tc: 13 }; } },
  sit: { name: '坐著', cam: 'body', pose: (t) => { const s = Math.sin(t * 0.5) * 0.25; return { by: -23.4, bz: 1.5, bx: s, p: [60, 58, 51, 33], n1: 26, n2: 18, sc: 0, kup: 0.6, out: 0.34, fL: foot('fL', -0.5, 0, -5.4, 0, 0, 5), fR: foot('fR', -0.5, 0, -5.8, 0, 0, 5), hL: SITH[0], hR: SITH[1], tb: 44, tc: 4 }; } },
  lie: { name: '趴著', cam: 'body', pose: (t) => { const [a, b] = LIE_F(0, 9.6, 2), s = Math.sin(t * 0.45) * 0.4; return { by: -22.4, p: [13, 12, 5, 4], r: [s, s, 0, 0], n1: 12, n2: 10, sc: 2, out: 0.5, kup: 0.7, fL: a, fR: b, hL: LIEH[0], hR: LIEH[1], tb: -40, tc: 2 }; } },
  side: { name: '側躺', cam: 'body', pose: (t) => { const s = Math.sin(t * 0.4); return { by: -24.6, bx: -8, bz: 2, p: [0, 0, 0, 0], y: [-12, -5, 3, 10], r: [80, 80, 78, 74], n1: -10, n2: -20, hp: 2, hy: 22, hr: 72 + s, sc: -10, look: 0.12, eyes: 0.72, out: 0, kup: 0,
    fL: [11.5, 4.2, 25, -58, 34, 14, 78], fR: [10.5, 1.9, 21.5, -58, 34, 14, 82], hL: [11, 4.0, -17.5, -8, 20, 14, 80], hR: [9, 1.8, -14, -8, 20, 14, 82], tb: -34, tc: 6, ty: -16 }; } },
  sleep: { name: '趴睡', cam: 'body', pose: (t) => ({ by: -22.6, bx: -9, bz: 2, p: [10, 8, 0, -8], y: [42, 28, 10, 4], r: [-12, -7, -2, 0], n1: -80, n2: -100, hp: -3, hy: -2, hr: -5, sc: 4, out: 0.5, kup: 0.7, look: 0, eyes: 0.82 * sstep(8, 8.9, t % 13) * sstep(11.6, 10.6, t % 13), ear: 0.4, fL: [6, 1.7, 15, -76, 0, -34, 0], fR: [-6.5, 1.7, 23, -76, 0, 4, 0], hL: [3.5, 1.8, -3.5, -75, 0, 24, 0], hR: [-11.5, 1.8, 2.5, -75, 0, 0, 0], tb: -44, tc: 3, ty: 34 }) },
  walk: { name: '走路', cam: 'body', go: WALK, pose: (t, ph) => { const F = (k, o) => stepFoot(k, ph + o, WALK.duty, WALK.S, 3.4, 34, k[0] === 'h' ? 1 : -1, -0.9), w = Math.sin(ph * TAU), w2 = Math.sin(ph * 2 * TAU + 0.6); return { by: -0.7 + w2 * 0.35, bx: w * 0.4, y: [w * 3, w * 1.5, -w, -w * 2], r: [w * 3.2, w * 2, -w, -w * 2.5], p: [w2, w2 * 0.5, 0, -w2], n1: -5 + w2 * 1.2, n2: -3, hp: w2 * 1.2, look: 0.55, hL: F('hL', 0), fL: F('fL', 0.76), hR: F('hR', 0.5), fR: F('fR', 0.26), tb: 18, tc: 13, ty: w * 7 }; } },
  run: { name: '跑步', cam: 'body', go: RUN, pose: (t, ph) => { const F = (k, o) => stepFoot(k, ph + o, RUN.duty, RUN.S, 6.5, 52, k[0] === 'h' ? 3 : 0, -1.4), a = Math.sin(ph * TAU + 0.5), c = Math.cos(ph * TAU + 0.5); return { by: -1.4 + c * 1.1, p: [-a * 11, -a * 6, a * 3, a * 8], n1: -16 - a * 5, n2: -12 - a * 3, hp: -2 + a * 2, look: 0.3, mo: 0.12, hL: F('hL', 0), hR: F('hR', 0.88), fL: F('fL', 0.52), fR: F('fR', 0.4), tb: -14 + a * 9, tc: 6 - c * 3 }; } },
  sniff: { name: '聞聞', cam: 'body', pose: (t) => { const s = Math.sin(t * 0.8), q = Math.max(0, Math.sin(t * 27)) * Math.max(0, Math.sin(t * 2.1)); return { by: -1.2, bz: -1.5, p: [-3, -7, -10, -14], n1: -100, n2: -126, ns: 1.6, hp: -50 + q * 2, hy: s * 15, hr: s * 5, y: [0, 0, s * 2, s * 5], sc: 10, look: 0, fL: foot('fL', 0.6, 0, 2.6, -4), fR: foot('fR', 0.6, 0, -1.6, 4), tb: 6, tc: 11 }; } },
  bark: { name: '吠叫', cam: 'body', pose: (t) => { const c = t % 2.1, b = [0, 0.42, 0.84].reduce((m, o) => Math.max(m, c > o ? Math.exp(-(c - o) * 11) * sstep(0, 0.05, c - o) : 0), 0), k = Math.min(1, b * 1.7); return { bz: k * 1.3, by: -k * 0.8, p: [0, 1, 3 + k * 3, 4 + k * 4], n1: 4 - k * 6, n2: 2 + k * 3, hp: 4 + k * 9, mo: k * 0.95, look: 0.8, fL: foot('fL', 0.4, 0, 0.8), fR: foot('fR', 0.4, 0, 0.2), hL: foot('hL', 0.5, 0, -1.5), hR: foot('hR', 0.5, 0, -0.6), tb: 30, tc: 10 }; } },
  shake: { name: '甩水', cam: 'body', pose: (t) => { const c = t % 4.2, A = sstep(0.1, 0.5, c) * sstep(2.7, 2.1, c), g = (d) => sstep(0.1 + d, 0.45 + d, c) * sstep(2.6 + d, 2.0 + d, c) * Math.sin((c - d * 0.55) * TAU * 4.4); return { by: -1.8 * A, hr: g(0) * 46, r: [g(0.62) * 21, g(0.46) * 25, g(0.32) * 28, g(0.2) * 30], tr: 30 * sstep(0.7, 1, c) * sstep(3.2, 2.6, c), n1: -9 * A, n2: -10 * A, hp: -9 * A, look: 1 - A, fL: foot('fL', 1.8 * A, 0, 0.6 * A), fR: foot('fR', 1.8 * A, 0, 0.6 * A), hL: foot('hL', 1.8 * A, 0, 0), hR: foot('hR', 1.8 * A, 0, 0), tb: 8, tc: 12, ear: 1 }; } },
  stretch: { name: '伸懶腰', cam: 'body', pose: (t) => { const c = t % 5.2, A = sstep(0.1, 1.1, c) * sstep(4.4, 3.4, c), [a, b] = LIE_F(0.5, 15, 2), L = (x, y) => x.map((v, i) => lerp(v, y[i], A)); return { by: -1.4 * A, bz: -4 * A, p: [-20 * A, -36 * A, -44 * A, -34 * A], n1: 10 * A, n2: 24 * A, hp: 14 * A, sc: 6 * A, mo: 0.75 * sstep(2, 2.5, c) * sstep(3.6, 3.1, c), look: 1 - A, eyes: 1 - 0.75 * sstep(2, 2.5, c) * sstep(3.6, 3.1, c), fL: L(FEET.fL, a), fR: L(FEET.fR, b), hL: foot('hL', 0.4, 0, -1.5 * A), hR: foot('hR', 0.4, 0, -1.5 * A), tb: 18 + 26 * A, tc: 13 }; } },
};
/* ───────── 心情 ─────────
   ear = [朝向：0 正前方、90 正旁邊、超過 90 往後；往後倒；往外攤；折]，可以左右不同 */
const MOOD = {
  calm: { name: '平靜', ear: [34, 9, 21, 0], jaw: 0, tongue: 0, lid: 0.96, tail: [0, 0], wag: [5, 0.5], hp: 0, hr: 0, say: '耳朵立著，微微朝兩側。' },
  happy: { name: '開心', ear: [18, 2, 19, 0], jaw: 0.55, tongue: 0.8, lid: 1.02, tail: [14, 2], wag: [30, 2.7], hp: 4, hr: 0, pant: 1, say: '耳朵朝前、稍微往外張開，張嘴吐舌頭，尾巴搖起來。' },
  curious: { name: '好奇', earL: [2, -6, 9, 0], earR: [48, 10, 27, 0], jaw: 0, tongue: 0, lid: 1.06, tail: [10, 0], wag: [7, 0.9], hp: 3, hr: 17, say: '一隻耳朵朝前、一隻轉向旁邊，歪著頭聽。' },
  alert: { name: '警覺', ear: [2, -7, 9, 0], jaw: 0, tongue: 0, lid: 1.1, tail: [26, 2], wag: [1.5, 0.6], hp: 5, hr: 0, neck: 7, say: '兩隻耳朵豎直對準正前方，尾巴豎高不動。' },
  sweet: { name: '撒嬌', ear: [66, 18, 68, 14], jaw: 0.12, tongue: 0, lid: 0.84, tail: [-60, -5], wag: [34, 3.3], hp: -5, hr: -7, neck: -10, low: 1.6, say: '耳朵往兩側攤平，變成飛機耳，尾巴放低快速地搖。' },
  shy: { name: '緊張', ear: [78, 64, 32, 2], jaw: 0, tongue: 0, lid: 1.04, tail: [-138, -5], wag: [2, 0.8], hp: -9, hr: 0, neck: -20, low: 2.4, away: 1, say: '耳朵整片往後撇，尾巴放低，眼神飄開。' },
  sleepy: { name: '想睡', ear: [50, 14, 54, 12], jaw: 0, tongue: 0, lid: 0.42, tail: [-36, -3], wag: [2, 0.3], hp: -12, hr: 4, neck: -14, nod: 1, say: '耳朵鬆鬆地往外垂，眼皮快閉上，頭一點一點。' },
};
