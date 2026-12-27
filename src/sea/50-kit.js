/* ───────── 造型工具：花紋、鰭與游泳的共同動作 ───────── */
const Models = {};
const h2 = (i, j, s = 0) => hash2(i, j, s);
/* 帶鰭條的薄鰭：a 是主色，b 是鰭條的顏色；邊緣可以換色，也可以做成破碎的 */
const finSkin = (w, h, a, b = a, o = {}) => Skin.make(w, h, (u, v, i, j) => {
  if (o.cut && v > 1 - o.cut * (0.35 + 0.65 * h2(i, 3, 7)) * (o.cutU ? sstep(0, 1, u) : 1)) return 0; if (o.tip && u > 1 - o.tip) return [o.tipM ?? b, 0.05]; if (o.edge && (v > 1 - o.edge || (o.lead && v < o.edge * 0.6))) return [o.edgeM ?? b, o.edgeS ?? 0];
  const ray = o.ray ? (o.along ? j % o.ray === 0 : i % o.ray === 0) : false; return [ray ? b : a, (ray ? o.rs ?? -0.16 : 0) + (o.grad ?? -0.10) * v + (h2(i, j, 3) - 0.5) * 0.06, 0, o.alpha && !ray ? o.alpha : 1];
});
/* 背腹分色：背 back、腹 belly，交界線在 at，帶一點鋸齒 */
const counter = (back, belly, at, rough = 0.06) => (u, v, i, j) => v + (vnoise(u * 14, j * 0.2, 5) - 0.5) * rough * 2 < (typeof at === 'function' ? at(u) : at) ? [back, (0.5 - v) * 0.10 + (h2(i, j, 1) - 0.5) * 0.07] : [belly, (h2(i, j, 2) - 0.5) * 0.05 - 0.03];
/* 像波浪一樣往後傳的擺動。amp 是幅度、turn 是轉彎時的彎曲、k 決定從哪裡開始擺 */
function swim(mo, ph, amp, turn = 0, o = {}) { const S = mo.sp, n = S.length, R3 = mo.rot, d = o.lag ?? 0.62; R3[mo.ix.head * 3] = -amp * (o.head ?? 0.22) * Math.sin(ph + 0.6) + turn * 0.28; for (let i = 0; i < n; i++) { const u = (i + 1) / n; R3[S[i] * 3] = amp * (o.base ?? 0.25) * Math.sin(ph - i * d) * lerp(0.7, 2.2, Math.pow(u, o.pow ?? 1.4)) - turn / n * 0.9; } }
/* 哺乳類上下擺動 */
function swimV(mo, ph, amp, turn = 0, bend = 0, o = {}) { const S = mo.sp, n = S.length, R3 = mo.rot, d = o.lag ?? 0.55; R3[mo.ix.head * 3] = turn * 0.3; R3[mo.ix.head * 3 + 1] = amp * 0.16 * Math.sin(ph + 0.7) - bend * 0.25; for (let i = 0; i < n; i++) { const u = (i + 1) / n; R3[S[i] * 3 + 1] = amp * 0.28 * Math.sin(ph - i * d) * lerp(0.5, 2, u) + bend / n; R3[S[i] * 3] = -turn / n * 0.8; } }
const setR = (mo, n, y = 0, p = 0, r = 0) => { const k = mo.ix[n] * 3, R3 = mo.rot; R3[k] = y; R3[k + 1] = p; R3[k + 2] = r; };
const setS = (mo, n, x = 1, y = x, z = x) => { const k = mo.ix[n] * 3, S = mo.scl; S[k] = x; S[k + 1] = y; S[k + 2] = z; };
const setO = (mo, n, x = 0, y = 0, z = 0) => { const k = mo.ix[n] * 3, O = mo.off; O[k] = x; O[k + 1] = y; O[k + 2] = z; };
/* 登記一種生物：cap 是同時最多幾隻 */
const reg = (key, mo, cap, pose) => { Models[key] = mo; mo.key = key; mo.capN = cap; mo.pose = pose; return mo; };
