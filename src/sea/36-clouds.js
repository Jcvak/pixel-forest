/* ───────── 雲朵素材：一團團水氣捏成的立體雲，存法線、厚度與輪廓，打光留給著色器 ───────── */
const Clouds = { W: 512, H: 384, refs: { cumulus: [], wisp: [], tower: [], puff: [] }, list: [], n: 0 };
function buildClouds() {
  const { W, H } = Clouds, D = new Uint8Array(W * H * 4); let sx = 0, sy = 0, sh = 0;
  const add = (kind, w, h, seed) => {
    if (sx + w > W) { sx = 0; sy += sh + 1; sh = 0; } const ox = sx, oy = sy; sx += w + 1; sh = Math.max(sh, h); const r = RNG(seed), P = [], n = { cumulus: 15, wisp: 16, tower: 26, puff: 7 }[kind], F = new Float32Array(w * h);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1 + r.range(-0.1, 0.1), env = Math.sqrt(Math.max(0.05, 1 - u * u));
      if (kind === 'wisp') P.push([w * (0.5 + u * 0.42), h * (0.42 + r.range(-0.16, 0.16)), w * r.range(0.07, 0.15) * env, h * r.range(0.13, 0.26) * env]);
      else { const k = kind === 'tower' ? r() * env : r() * env * 0.85, rr = h * (kind === 'tower' ? r.range(0.13, 0.24) : r.range(0.2, 0.36)) * (0.5 + 0.5 * env) * (1 - k * 0.25); P.push([w * (0.5 + u * (kind === 'tower' ? 0.4 : 0.42)) * 1, h * 0.17 + k * h * 0.56, rr * r.range(1.15, 1.6), rr]); }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = (fbm(x / 17, y / 11, 3, seed) - 0.5) * (kind === 'wisp' ? 26 : 15), wy = (fbm(x / 15 + 40, y / 11, 3, seed + 3) - 0.5) * (kind === 'wisp' ? 8 : 11); let f = 0;
      for (const [cx, cy, a, b] of P) { const dx = (x + wx - cx) / a, dy = (y + wy - cy) / b, q = 1 - dx * dx - dy * dy; if (q > 0) f = f + q * (1 - f * 0.55); }
      if (kind !== 'wisp') { const base = h * 0.13 + (vnoise(x / 13, 0, seed + 8) - 0.5) * 4; f *= sstep(base - 1.5, base + 3.5, y); } F[y * w + x] = Math.min(f, 1.7);
    }
    const g = (x, y) => F[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const f = g(x, y), k = ((oy + y) * W + ox + x) * 4; if (f <= 0.02) continue; let gx = 0, gy = 0; for (const s of [1, 2, 4]) { gx += (g(x - s, y) - g(x + s, y)) / s; gy += (g(x, y - s) - g(x, y + s)) / s; } const l = Math.hypot(gx, gy), m = Math.min(1, l * 1.7) / (l || 1);
      D[k] = (gx * m * 0.5 + 0.5) * 255; D[k + 1] = (gy * m * 0.5 + 0.5) * 255; D[k + 2] = clamp(f / 1.5) * 255; D[k + 3] = clamp(0.30 + f * 1.15 + (vnoise(x / 3, y / 2.4, seed + 5) - 0.5) * 0.34) * 255;
    }
    Clouds.refs[kind].push([ox, oy, w, h]);
  };
  for (let i = 0; i < 5; i++) add('cumulus', 122, 46, 100 + i * 7); for (let i = 0; i < 4; i++) add('wisp', 120, 26, 200 + i * 9); for (let i = 0; i < 2; i++) add('tower', 150, 92, 300 + i * 5); for (let i = 0; i < 4; i++) add('puff', 48, 20, 400 + i * 3);
  GLX.cloudT = makeTex(W, H, { data: D }); const r = RNG(77), L = Clouds.list, C = Clouds.refs, put = (kind, i, x, y, s, th) => L.push({ r: C[kind][i % C[kind].length], x, y, s: r() < 0.5 ? s : -s, th, sp: 0.35 + y / 150 });
  // 構圖：高處兩三朵大的，越靠近海平線越小越扁
  put('cumulus', 0, -20, 116, 1.05, 0); put('cumulus', 1, 214, 138, 1.15, 0.05); put('wisp', 0, 150, 92, 0.95, 0.1); put('puff', 0, -86, 100, 0.9, 0.15); put('cumulus', 2, -262, 128, 0.95, 0.1); put('wisp', 1, -232, 78, 0.85, 0.2); put('puff', 1, -158, 52, 0.95, 0.15); put('puff', 2, 96, 47, 1.05, 0.2); put('wisp', 2, 236, 60, 0.7, 0.25);
  put('cumulus', 3, 330, 88, 0.8, 0.1); put('puff', 3, 20, 28, 0.8, 0.2); put('wisp', 3, -70, 34, 0.6, 0.25); put('puff', 0, 186, 30, 0.7, 0.3); put('puff', 2, -214, 26, 0.7, 0.3); put('tower', 0, -330, 26, 0.72, 0.42); put('tower', 1, 292, 20, 0.62, 0.45); put('cumulus', 4, 70, 172, 1.1, 0.35); put('cumulus', 1, -160, 182, 1.2, 0.4); put('wisp', 3, 20, 62, 0.8, 0.45);
  const inst = new Float32Array(L.length * 8); Clouds.inst = inst; const vao = gl.createVertexArray(); gl.bindVertexArray(vao); attr(vbo(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), 2, [[0, 2, 0]]); Clouds.buf = vbo(inst, gl.DYNAMIC_DRAW); attr(Clouds.buf, 8, [[1, 4, 0], [2, 4, 4]], 1); gl.bindVertexArray(null); Clouds.vao = vao;
}
function stepClouds(dt) { const E = Weather.env; for (const c of Clouds.list) { c.x += dt * E.cloudSpd * 2.4 * c.sp * Weather.dir; const m = 340 + c.r[2] * 0.6; if (c.x > m) c.x -= m * 2; else if (c.x < -m) c.x += m * 2; } }
function drawClouds() {
  const E = Weather.env, I = Clouds.inst; let n = 0; for (const c of Clouds.list) { const a = clamp(E.cloud * 1.55 - c.th * 1.15); if (a < 0.05) continue; I.set([c.x, c.y, c.s, a, ...c.r], n++ * 8); }
  if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, Clouds.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.subarray(0, n * 8)); useP('cloud'); bindT(7, GLX.cloudT); gl.bindVertexArray(Clouds.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
}
