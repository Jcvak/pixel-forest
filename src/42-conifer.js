/* ───────── 針葉樹：一根根立體的枝條 ─────────
   樹幹是一根圓錐柱，枝條是帶針葉紋理的曲面，一層層繞著樹幹往外伸、往下垂。
   每一層的高度和寬度沿用 genConifer 的輪廓，所以平視時和原本一樣是層層疊疊的裙襬；
   鏡頭升高，就看得到枝條往四面八方張開，樹梢離鏡頭最近 */
const Conifer = { list: [], tex: null };

/* 一根枝條的紋理：左端接樹幹、右端是枝梢，中線是枝骨，小枝像羽毛一樣往兩側斜斜長出去。
   每一根小枝是一塊完整的色塊：根部暗、梢部亮，邊緣才有鋸齒，縮小、斜看時都不會碎成雜點 */
function genBough(r, { L, V, lobe, mats }) {
  const S = new Spr(L + 2, V * 2 + 3), cy = V + 1, seed = r.int(1, 999), Q = [], prof = (t) => (t < 0.3 ? lerp(0.66, 1, t / 0.3) : Math.pow(Math.max(0, 1 - (t - 0.3) / 0.74), 0.72));
  for (let x = 0; x < L - 3; x += lobe * r.range(0.72, 0.95)) for (const sd of r() < 0.5 ? [-1, 1] : [1, -1]) Q.push([x + r.range(-1, 1), sd, r.range(0.84, 1.1)]);
  Q.push([L - lobe * 1.6, 0, 1]);
  for (const [x0, sd, k] of Q) {
    const t = clamp(x0 / L), f = sd ? lerp(1.02, 0.72, t) + r.range(-0.09, 0.09) : 0, len = sd ? Math.max(lobe, V * prof(t) / Math.sin(f) * k) : lobe * 1.7, c = Math.cos(f), d = Math.sin(f) * (sd || 1), w = lobe * lerp(0.66, 0.5, t), tone = r.range(0.94, 1.05), id = r();
    const at = (x, y) => { const dx = x + 0.5 - x0, dy = y - cy; return [(dx * c + dy * d) / len, (dy * c - dx * d) / w]; }, wid = (q) => (q < 0.3 ? lerp(0.72, 1, q / 0.3) : Math.pow(Math.max(0, 1 - (q - 0.3) / 0.7), 0.55));
    const X0 = Math.floor(x0 - w - 2), X1 = Math.ceil(x0 + len * c + w + 2), Y0 = Math.floor(cy + Math.min(0, d * len) - w - 2), Y1 = Math.ceil(cy + Math.max(0, d * len) + w + 2);
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const [q, b] = at(x, y); if (q > -0.05 && q < 1.06 && Math.abs(b) < wid(clamp(q)) + 1.2 / w) S.mul(x, y, 0.58); } // 壓在下面的小枝變暗，一根根才分得開
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const [q, b] = at(x, y); if (q < 0 || q > 1 || Math.abs(b) > wid(q) * ((q * len / 1.6 | 0) & 1 ? 1.06 : 0.74)) continue;
      const n = hash2(x >> 1, y >> 1, seed), lit = q + n * 0.16 - b * (sd || 1) * 0.1; S.put(x, y, lit > 1.02 ? mats[2] : lit < 0.3 ? mats[0] : mats[1], -d * b * 0.4, c * b * 0.4, (lit < 0.3 ? 0.6 : lit < 0.58 ? 0.78 : lit < 0.86 ? 0.94 : 1.08) * tone, 0.45, id);
    }
  }
  for (let x = 0; x < L * 0.55; x++) S.put(x, cy, M.barkDark, 0, 0, 0.55, 0.2, 0.5);
  for (let i = 0; i < S.sn.length; i++) if (S.m[i]) S.sn[i] = 0.7 + 0.3 * S.id[i];
  return { S, ax: 0, ay: cy, L, V };
}
function buildConiferTextures(at) {
  const r = RNG(31415), mats = [M.leafC, M.pine, M.leafA], tile = (w, h, f) => { const S = new Spr(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) S.put(x, y, ...f(x, y)); return at.add({ S, ax: 0, ay: 0 }); };
  Conifer.tex = {
    // 紋理的邊緣不能裁掉，否則枝骨就不在正中央
    bough: [[10, 5, 3.4], [15, 7, 4], [22, 10, 4.8], [30, 13, 5.4], [40, 17, 6], [52, 21, 6.6], [66, 26, 7.2]].map(([L, V, lobe]) => Array.from({ length: 3 }, () => at.add({ ...genBough(r, { L, V, lobe, mats }), full: true }))),
    bark: tile(30, 48, (x, y) => { const [dn, ao] = barkAt(x, y, 77, 5, 13); return [M.barkDark, dn * 0.8, 0, ao, 0, hash2(x, y, 3)]; }),
    core: tile(16, 16, (x, y) => { const n = hash2(x, y >> 1, 9); return [n < 0.5 ? M.leafC : M.pine, (n - 0.5) * 0.6, 0, 0.7 + n * 0.3, 0.2, n]; }),
  };
}
/* g 是 genConifer 的結果，單位是平視時的像素；貼圖的位置要等圖集排好才知道 */
function buildConifer(g, seed) {
  const m = new MeshB(), r = RNG(seed), T = Conifer.tex, H = g.ay, n0 = g.tiers.length - 1, N = Math.round(n0 * 0.74), Wm = Math.max(...g.tiers.map((t) => t[2])), R0 = Math.max(1.3, Wm * 0.09);
  // 層數比平面圖少一些，每層之間留得出暗處；相鄰兩層一寬一窄，由上往下看才分得開
  const tiers = Array.from({ length: N + 1 }, (_, i) => { const q = i / N * n0, a = Math.min(n0 - 1, Math.floor(q)), t = g.tiers[a].map((v, j) => lerp(v, g.tiers[a + 1][j], q - a)); t[2] *= i % 2 ? 0.93 : 1.06; return t; }), low = tiers[N];
  m.lathe(0, 0, [[0.5, H * 0.96], [R0 * 0.42, H * 0.62], [R0 * 0.8, H * 0.28], [R0, H * 0.07], [R0 * 1.35, 3], [R0 * 2, -3]], 9, T.bark, { tw: 60, th: H, sn: 0, ao: (u, v) => 1 - 0.3 * sstep(0.72, 0.9, v) * sstep(1, 0.9, v) });
  // 樹心：枝條之間的縫隙看進去是一片暗綠，不會直接看穿到地面
  const C = tiers.filter((_, i) => i % 2 === 0 || i === N).map(([ty, k, W]) => [W * 0.13 + 0.4, H - ty - W * 0.1]); m.lathe(0, 0, [[0.1, H + 3], ...C, [R0, H - low[0] - low[3] * 0.7]], 9, T.core, { tw: 48, th: H, sn: 0.25, ao: 0.34 });
  /* 一輪枝條：n 根，長度約 W，從 up 的高度往外伸；dark 是夾在兩層中間的短枝，比較暗 */
  let a0 = r() * TAU; const whorl = (up, W, th, k, n, dark) => {
    a0 += PI / n + r.range(-0.12, 0.12);
    for (let j = 0; j < n; j++) {
      const a = a0 + (j + r.range(-0.24, 0.24)) / n * TAU, L = W * r.range(0.86, 1.13) + 1, ref = r.pick(T.bough.find((q) => q[0].L >= L * 0.98) || T.bough[T.bough.length - 1]), Lt = Math.min(L, ref.L), V = ref.V, c = Math.cos(a), s = Math.sin(a), y0 = up - r.range(0, 0.13) * th, roll = r.range(-0.16, 0.16), tip = r.range(0.2, 0.34), dr = r.range(0.36, 0.47) * (dark ? 1.25 : 1), u0 = dark ? 0.1 : lerp(0.3, 0.56, k);
      m.grid((u, v) => {
        const q = v * 2 - 1, f = lerp(0.95, 0.6, u) + roll * Math.sign(q), lat = q * V * Math.cos(f), rad = L * (0.03 + 0.97 * u), y = y0 - (Math.pow(u, 1.25) * dr - Math.max(0, u - 0.7) * tip) * W - Math.pow(Math.abs(q), 1.12) * V * Math.sin(f);
        return [c * rad - s * lat, y, s * rad + c * lat];
      }, 5, 2, ref, { tw: Lt, th: V * 2, u0: ref.L - Lt + 0.01, v0: ref.ay + 0.5 - V, part: r(), br: r.range(-0.75, 0.15), sn: dark ? 0.6 : 1, ao: (u, v) => lerp(0.3, dark ? 0.74 : 1.16, Math.pow(sstep(u0, 1.02, u), 1.3)) * (1 - 0.36 * Math.pow(Math.abs(v * 2 - 1), 1.5)) }); // 被上一層遮住的地方暗、枝梢亮，每一層才分得開
    }
  };
  tiers.forEach(([ty, k, W, th], i) => { const up = H - ty, z = tiers[i + 1]; whorl(up, W, th, k, clamp(Math.round(5 + W * 0.09), 5, 11), false); if (z && W > 7) whorl(lerp(up, H - z[0], 0.42), W * 0.68, th, k, clamp(Math.round(5 + W * 0.05), 5, 8), true); });
  return m.build();
}

/* ── 繪製 ── */
function drawConifers(b, LU) {
  let P = null;
  for (const p of Conifer.list) {
    if (p.sy < -9000) continue; const R1 = p.W * 0.62 / p.p0, own = p.b.i < 4; if (own ? p.b !== b : p.z + R1 < b.z0 || p.z - R1 > b.z1) continue; // 近處的樹橫跨好幾個深度帶，每一帶各畫落在裡面的那一段，前後的草木、動物才擋得對
    if (!P) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); BLEND.off(); P = useP('tree', { ...LU, uA: bindT(0, MAIN_ATLAS.tA), uB: bindT(1, MAIN_ATLAS.tB) }); }
    setU(P, { ...coniferPose(p), uBandZ: [b.z0, b.z1 - b.z0, p.my + b.fy + PAD, 0], uTz: own ? [-1e9, 1e9] : [b.z0, b.z1], uKf: [0, 0, p.fog, p.mist] }); gl.bindVertexArray(p.ref.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, p.ref.mesh.n);
  }
  if (P) { gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); }
}
const coniferPose = (p) => { const w = Wind.local(p.x, p.z); const k = p.b.i < 3 ? p.far ?? 1 : 1; return { uTr: [p.x, p.z, k / p.p0, 0], uTs: [p.A * k, p.E, p.ref.ay, 0], uTa: [Math.cos(p.ro), Math.sin(p.ro)], uTw: [w, p.th, p.fl * (0.12 + Math.min(1.35, Math.abs(w)) * 0.8 + p.puff * 0.9), Weather.acc.cover] }; };
/* 投在地面上的影子：枝條的縫隙也會透光 */
function coniferShadows(rts, cam0, cam2) {
  let P = null; const K = Math.abs(sunK[0]);
  for (const p of Conifer.list) { if (!p.b.vis || Math.abs(p.x - CAM.x) > p.b.hw + (p.W * 0.6 + p.ref.ay * K) / p.p0) continue; if (!P) { BLEND.off(); gl.colorMask(true, false, true, false); P = useP('tshadow', { uRTs: rts, uK: sunK, uCam: cam0, uCam2: cam2, uCam3: cam3(), uTime: World.time % 1000, uA: bindT(0, MAIN_ATLAS.tA) }); } setU(P, coniferPose(p)); gl.bindVertexArray(p.ref.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, p.ref.mesh.n); }
  if (P) { gl.bindVertexArray(null); gl.colorMask(true, true, true, true); }
}
