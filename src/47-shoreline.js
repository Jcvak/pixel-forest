/* ───────── 樹林到沙灘之間 ─────────
   大樹先變成稀疏的樺樹，再剩下幾棵站在風裡的松樹，然後是灌木、野花、曬乾的長草，最後只有沙。
   每一種植物各有自己的盡頭，所以找不到一條「森林到此為止」的線。離得太遠的草木也在這裡收掉 */
const Shoreline = {
  /* 地上還有多少草：1 是整片草地、0 是整片沙。和地面著色器的邊界一致 */
  turf(x, z) { const a = 940 - Math.min(z, 0) * 0.34, b = 1400 + Math.min(z, 0) * 0.2; return 1 - clamp((x - a) / (b - a)); },
  /* 樹林的盡頭右邊什麼都不留 */
  trim() {
    const far = (p) => p.x > shoreEdge(p.z) - 30, dead = new Set(), W = World;
    for (const t of W.trees) if (t.z > -600 && far(t)) { dead.add(t.trunk); for (const p of t.parts) dead.add(p); for (const l of W.limbs) if (l.tr === t) dead.add(l.p); }
    for (const b of BANDS) if (b.i > 2) b.plants = b.plants.filter((p) => { if (dead.has(p) || dead.has(p.par) || (!p.par && far(p))) { dead.add(p); return false; } return true; });
    W.trees = W.trees.filter((t) => !dead.has(t.trunk)); W.limbs = W.limbs.filter((l) => !dead.has(l.p)); W.clusters = W.clusters.filter((p) => !dead.has(p)); W.block = W.block.filter(([x, z]) => z < -600 || x < shoreEdge(z) - 30);
    for (const k of ['flowers', 'glows']) W[k] = W[k].filter((p) => !dead.has(p)); W.hides = W.hides.filter((h) => !dead.has(h.p)); const L = Conifer.list.filter((p) => !dead.has(p)); Conifer.list.length = 0; Conifer.list.push(...L);
  },
  layout() {
    this.trim(); const r = RNG(41207), P = (a) => r.pick(a), ph = () => r() * 50, W = World, turf = this.turf, free = (x, z) => Gmap.trail(x, z) < 0.42 && x < 1440 - Math.max(0, -z) * 0.24, tl = (keep) => (r() < keep ? 0 : r.range(0.04, 0.62));
    const from = (z) => CAMR + 345 / Math.min(1, pEye(z)); // 原本的草木種到這裡為止
    // 樺樹：越往右站得越開
    for (const [x, z, i, fl] of [[842, -150, 1, 0], [905, -38, 0, 1], [972, -205, 2, 0], [1034, -92, 1, 1], [1142, -246, 0, 0], [1196, -128, 2, 1]]) {
      const c = [], q = 1 - sstep(900, 1300, x) * 0.4; for (let k = 0; k < 7; k++) c.push([P(A.birchLeaf), r.range(-46, 46) * q, r.range(160, 285), k % 2]);
      const t = addTree(A.birch[i], x, z, { amp: 7, f: r.range(0.34, 0.46), crown: c, flip: fl, camp: 4.2, fl: 1.2, dome: { n: 7, refs: A.birchLeaf, up: 236, ry: 56, rx: 50 * q, rf: 42 * q, rb: 44 * q, a: i * 1.9 + 0.4 } }); addLimb(t, A.limb[2], r.range(120, 160), fl ? -1 : 1, { in: 5, amp: 6, leaves: [[P(A.birchLeaf), 0.9, 0, 0, 1]] });
    }
    // 松樹：立體的，迎著海風，一棵比一棵矮
    for (const [x, z, a, i] of [[884, -262, 'bigPine', 1], [1088, -168, 'bigPine', 0], [1240, -300, 'bigPine', 1], [1012, 18, 'midPine', 0], [1290, -78, 'midPine', 2], [1368, -214, 'midPine', 1], [1180, 44, 'midPine', 2], [1425, -96, 'midPine', 0]]) { plant(A[a][i], x, z, { mode: 1, f: a === 'bigPine' ? 0.3 : 0.42, zeta: 0.09, amp: 8, fl: 1, flip: r() < 0.5, cast: 1, push: 0.05, kind: 'pine', sq: 1, ph: ph() }); W.block.push([x, z, a === 'bigPine' ? 16 : 11]); }
    // 灌木與石頭
    const bush = (ref, x, z, o = {}) => { const p = plant(ref, x, z, { up: ref.h * 0.39, mode: 0, f: 1.03, zeta: 0.13, amp: 2.7, fl: 1.05, ca: 0.9, sa: 0.35, cast: 1, kind: 'bush', sag: 1.5, sq: 2, ph: ph(), ...o }); W.block.push([x, z, ref.w * 0.3 / p.p0]); W.hides.push({ x, z, p }); return p; };
    for (let i = 0, n = 0; i < 400 && n < 46; i++) { const z = r.range(-560, 74), x = r.range(780, 1440), t = turf(x, z); if (!free(x, z) || x < from(z) - 60 || r() > 0.25 + t * 0.75 || W.block.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + 30)) continue; n++; bush(P(r() < 0.2 ? A.berryBush : z < -240 ? A.backBush : A.bush), x, z); }
    for (const [x, z, k, i] of [[872, 34, 'rock', 1], [956, -70, 'rockS', 2], [1064, 60, 'rock', 3], [1118, -30, 'rockS', 0], [1226, 22, 'rock', 0], [1330, -20, 'rockS', 4], [1262, -190, 'rockL', 1], [1390, 52, 'rockS', 1], [1010, -330, 'rock', 2]]) { const p = plant(A[k][i], x, z, { mode: 0, amp: 0, push: 0, cast: 1, kind: 'static', sq: 2, ph: 0 }); W.block.push([x, z - 2, p.W * 0.42 / p.p0]); }
    // 草：草地還在的地方照樣長；到了沙上換成一叢叢曬乾的長草
    for (let z = -590; z < 215; z += 9) {
      const pe = pEye(z), all = Math.pow(pe, 1.5) / 165, eye = Math.min(all, 0.137 * pe * pe * pe / 44), x0 = from(z) - 40, n = all * (1440 - x0) * 9;
      for (let i = 0; i < n; i++) { const x = r.range(x0, 1440), zz = z + r.range(0, 9), t = turf(x, zz); if (!free(x, zz) || r() > t * 1.25 || (fbm(x * 0.014, zz * 0.02, 2, 5) < 0.4 && r() < 0.75)) continue; plant(P(r() < 0.6 ? A.tuftS : r() < 0.86 ? A.tuft : z < -240 ? A.fernS : A.tuft), x, zz, { f: r.range(1.5, 2.4), flags: F_BASE, tl: tl(Math.max(0.3, eye / all)), ph: ph() }); }
    }
    for (let i = 0; i < 520; i++) { const z = r.range(-480, 200), x = r.range(from(z) - 40, 1440), t = turf(x, z), g = sstep(0.46, 0.7, fbm(x * 0.016 + 9, z * 0.022, 2, 8)); if (!free(x, z) || r() > g * lerp(0.95, 0.5, t)) continue; plant(P(r() < 0.8 || t < 0.4 ? A.tall : A.wide), x, z, { f: r.range(1.05, 1.5), amp: 13, flags: F_BASE, tl: tl(0.75), ph: ph() }); }
    for (let i = 0; i < 70; i++) { const z = r.range(-420, 190), x = r.range(from(z) - 40, 1260); if (free(x, z) && r() < turf(x, z)) plant(P(A.fern), x, z, { f: 1.13, amp: 7.5, fl: 0.4, flags: F_BASE, cast: 1, tl: tl(0.6), ph: ph() }); }
    // 花：往海邊走，顏色從白黃換成粉紫
    const flower = (type, x, z, o = {}) => W.flowers.push(plant(P(A.flower[type]), x, z, { f: r.range(1.3, 1.9), zeta: 0.13, flip: r() < 0.5, flags: F_BASE, kind: type === 'dandelion' ? 'dandelion' : 'flower', ph: ph(), ...o }));
    for (const [t, cx, cz, n, sx, sz] of [['daisy', 820, 40, 16, 34, 26], ['butter', 866, 168, 14, 32, 18], ['cosmos', 928, 10, 16, 32, 24], ['star', 900, -210, 14, 34, 26], ['poppy', 990, 82, 14, 34, 20], ['daisy', 1050, -20, 16, 36, 26], ['dandelion', 960, 176, 8, 40, 18], ['lavender', 1100, 90, 16, 34, 22], ['cosmos', 1150, -100, 14, 36, 26], ['star', 1190, 70, 12, 34, 24], ['butter', 1060, -300, 14, 40, 30], ['lavender', 1240, -40, 14, 36, 26], ['bell', 1300, 40, 10, 32, 24], ['cosmos', 1330, -130, 10, 34, 26], ['star', 1396, -10, 8, 26, 24]]) for (let i = 0; i < n; i++) { const x = cx + r.gauss() * sx, z = clamp(cz + r.gauss() * sz, -590, 205); if (free(x, z) && x > from(z) - 60 && r() < 0.35 + turf(x, z)) flower(t, x, z); }
    for (const [k, x, z] of [['mushG', 838, -60], ['mush', 890, 60], ['mushT', 946, -120], ['mushG', 1000, -40], ['mushT', 1080, 20]]) { const p = plant(P(A[k]), x, z, { f: 3.2, zeta: 0.12, amp: 1.4, cast: 1, flags: F_BASE, kind: 'mush', fl: 0, sq: 2, ph: ph() }); if (k === 'mushG') W.glows.push(p); }
  },
};
