/* ───────── 狗狗圓圓的眼睛和鼻子 ─────────
   身體是像素畫，眼睛和鼻子卻是平滑的正圓：不經過像素格，等身體畫好之後，才用螢幕的完整解析度補上去。
   位置由 src/61-dog-look.js 記在 P.rd（小圖裡的座標，可以落在像素之間）；有沒有被草葉擋住，看那一格的深度 */
const Round = {
  none: new Float32Array(12),
  d: new Float32Array(12), e: new Float32Array(12), h: [1, 1, 1], f: [0, 0, 0, 0], n: 0, box: [0, 0, 0, 0],
  /* 小圖的第 (0,0) 格在畫面的 (x, y)，每一格佔 s 個大格子。deep 回傳「離鏡頭多遠才算看得見」的範圍；flip 是畫面座標往上算的海那一側 */
  fill(P, x, y, soft, deep, s = 1) {
    this.d.fill(0); this.e.fill(0); this.n = 0; if (!P || !P.rd) return; const B = this.box = [1e9, 1e9, -1e9, -1e9];
    for (const q of P.rd) { if (this.n > 2) break; const i = this.n++ * 4, X = x + q.x * s, Y = y + q.y * s, m = q.r * s * 1.6 + soft + 1, [a, b] = deep(q); this.d.set([X, Y, q.r * s, q.k], i); this.e.set([q.w, soft, a, b], i); B[0] = Math.min(B[0], X - m); B[1] = Math.min(B[1], Y - m); B[2] = Math.max(B[2], X + m); B[3] = Math.max(B[3], Y + m); }
  },
  /* 海那一側的畫面是由下往上算的 */
  up(H) { for (let i = 0; i < this.n; i++) this.d[i * 4 + 1] = H - this.d[i * 4 + 1]; },
  /* 眼裡的亮光有多亮，跟著太陽和天色走；遠的時候套一點霧 */
  light(E, fog, col) { this.h = [0, 1, 2].map((i) => clamp(E.ambTint[i] * E.ambI * 0.62 + E.sunTint[i] * E.sunI * 0.5, 0.5, 1)); this.f = [...col, fog]; },
  get u() { return { uRd: this.d, uRe: this.e, uRh: this.h, uRf: this.f }; },
  /* 森林：狗狗所在的那一層剛疊上去，馬上補眼睛和鼻子；更前面的樹叢之後才蓋上來 */
  land(b) {
    const c = Dog; if (!c || c.sea || c.bd !== b || Room.on || !c.cell.P.rd?.length) return; proj(c.px, c.h, c.pz); const p = PR.p, r = c.cell.ref, S = VIEW.S; if (p <= 0) return;
    const z = 1 - clamp(c.depth || depthOf(b, c.pz) + 0.002), k = VIEW.dk, s = 1 / c.fk, X = Math.floor((PR.x + b.fx + PAD) * k + 0.5) / k - r.ax * s, Y = Math.floor((PR.y + b.fy + PAD) * k + 0.5) / k - r.ay * s; this.fill(c.cell.P, X, Y, 0.75 / S + coc(b.p) * 0.5, () => [z - 8e-4, 2], s); this.light(Weather.env, fogOf(p) * 0.35, Weather.env.fogCol);
    const ox = Math.round(b.fx * S), oy = Math.round(b.fy * S), B = this.box.map((v, i) => Math.round((v - PAD) * S) - (i & 1 ? oy : ox)); if (B[2] < 0 || B[3] < 0 || B[0] > RT.hi.w || B[1] > RT.hi.h) return;
    bindRT(RT.hi); BLEND.over(); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, B[0]), Math.max(0, B[1]), Math.max(1, B[2] - Math.max(0, B[0])), Math.max(1, B[3] - Math.max(0, B[1]))); useP('round', { ...this.u, uZ: bindT(7, RT.L.z), uScale: S, uPadd: PAD, uOff: [ox, oy] }); drawFull(); gl.disable(gl.SCISSOR_TEST); BLEND.off();
  },
};
