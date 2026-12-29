/* ───────── 海底地形 ─────────
   一道海灘的剖面：左邊整片都是沙灘，岸線由遠到近斜斜地切過畫面；海床從水邊往右一路斜下去，最後攤平成沉船躺著的沙地。
   整片都是沙，路上只露出幾顆半埋的大石頭。先算每個位置的沙面高度，再和石頭揉在一起，用 surface nets 轉成網格；
   魚也用同一份地形避開地面 */
const Sea = {
  X0: MAP.x, Z0: MAP.z, HW: MAP.w / 4, HH: MAP.h / 4, hgt: null,
  /* 離岸多遠、沙面多高：內陸的沙丘、沙灘、水邊（0）、沙坡、坡底 */
  PROF: [[-600, 44], [-420, 41], [-300, 35], [-200, 26], [-130, 19], [-80, 14], [-45, 9], [-18, 4], [0, 0.6], [20, -4.6], [44, -12], [70, -25], [100, -45], [140, -73], [190, -108], [260, -156], [350, -217], [460, -291], [580, -371], [700, -450], [800, -513], [890, -560], [970, -588], [1050, -600], [1130, -602], [1900, -604]],
  PT: null,
  /* 點與點之間用不會過頭的平滑曲線接起來，先算好一張表 */
  table() {
    const P = this.PROF, n = P.length, h = [], d = [], m = [0], T = new Float32Array(626), o = P[0][0]; for (let i = 0; i < n - 1; i++) { h[i] = P[i + 1][0] - P[i][0]; d[i] = (P[i + 1][1] - P[i][1]) / h[i]; }
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]); m[n - 1] = 0;
    for (let k = 0, i = 0; k < T.length; k++) { const u = Math.min(o + k * 4, P[n - 1][0]); while (i < n - 2 && u > P[i + 1][0]) i++; const s = (u - P[i][0]) / h[i], a = s * s, b = a * s; T[k] = P[i][1] * (2 * b - 3 * a + 1) + h[i] * m[i] * (b - 2 * a + s) + P[i + 1][1] * (3 * a - 2 * b) + h[i] * m[i + 1] * (b - a); } return T;
  },
  prof(u) { const T = this.PT ??= this.table(), q = clamp((u - this.PROF[0][0]) / 4, 0, T.length - 1.001), i = q | 0; return T[i] + (T[i + 1] - T[i]) * (q - i); },
  /* 岸線：在這個 z，水邊的 x 在哪裡。越靠近觀者越往左收，椰子樹前面才有海面可以映出倒影；往遠處則慢慢往右伸出去 */
  coast(z) { const t = clamp(z, -900, 420) + 40; return 62 - 0.50 * smax(t, 0, 90) + 0.20 * smax(-t, 0, 90) - 0.16 * smax(-t - 330, 0, 120) + 9 * Math.sin(z / 83 + 0.6) + 4 * Math.sin(z / 31 + 2); },
  /* 離岸多遠：負的在陸地上，正的在海裡。越往外海，岸線的彎曲影響越小 */
  reach(x, z) { return x - lerp(this.coast(z), 44, sstep(120, 560, x)); },
  /* 沙面的高度：剖面加上緩緩的沙丘，沉船那一塊比較平 */
  ground(x, z) {
    const u = this.reach(x, z); let h = this.prof(u);
    if (u > 24) { const k = sstep(44, 380, u), w = sstep(24, 74, u) * (1 - 0.75 * Math.exp(-(((x - 1190) / 190) ** 2) - ((z - 14) / 110) ** 2)); h += ((vnoise(x / 132, z / 96, 41) - 0.5) * 26 * k + (vnoise(x / 44, z / 36, 42) - 0.5) * (2.6 + 4.4 * k)) * w; }
    else if (u < -30) h += sstep(-30, -190, u) * (1 - sstep(-330, -500, u)) * ((vnoise(x / 86 + 3, z / 60, 44) - 0.5) * 21 + (vnoise(x / 31, z / 24, 45) - 0.5) * 6) + (vnoise(x / 40, z / 30, 46) - 0.5) * 2.4 * sstep(-30, -60, u) * (1 - sstep(-420, -520, u)); // 沙丘到森林邊漸漸變平，和林地接在同一個高度
    if (z > 70 && u > 60) h -= 0.34 * smax(z - 120, 0, 60) * sstep(60, 200, u) * (1 - sstep(700, 900, u)); // 靠近觀者的沙坡再低一點，海才看得開
    if (z < -860) h -= 0.24 * smax(-z - 1080 - 300 * (vnoise(x / 210 + 7, 3.5, 47) - 0.5) + 0.35 * Math.max(0, u + 160), 0, 60); // 最遠的那一頭彎進海裡
    return h;
  },
  /* 鏡頭在這個 x 最低能到多低：越深的地方離沙面越高，前後才看得開 */
  low(x) { const u = this.reach(x, 0); return this.prof(u) + lerp(24, 80, sstep(20, 420, u)) - 20 * sstep(700, 1040, u); },
  /* 半埋在沙裡的大石頭：[x, z, 半徑, 中心比沙面高多少（半徑的倍數）, 中心 y] */
  BOULD: [[352, -124, 27, 0.15, 0], [390, -92, 13, 0.1, 0], [324, -82, 8, 0.1, 0], [574, -30, 29, 0.15, 0], [618, 8, 14, 0.1, 0], [778, -186, 40, 0.1, 0], [930, 58, 14, 0.1, 0], [912, 78, 7, 0, 0], [950, -150, 27, 0.1, 0], [1420, -84, 31, 0.1, 0], [1466, -44, 12, 0.1, 0]],
  /* 淺水的幾片海草：[x, z, 寬, 深, 幾叢] */
  MEADOW: [[196, -96, 34, 26, 34], [236, 46, 40, 28, 40]],
  rock(x, y, z) {
    let m = 999, r = 24; for (const b of this.BOULD) { const dx = x - b[0]; if (dx > 90 || dx < -90) continue; const e = Math.hypot(dx, (y - b[4]) * 1.22, (z - b[1]) * 1.06) - b[2]; if (e < m) r = b[2]; m = m > 900 ? e : smin(m, e, 9); }
    if (m < 30 && m > -30) { const k = Math.min(1, r / 24); m += (vnoise3(x / 21, y / 16, z / 21, 57) - 0.5) * 15 * k + (Math.abs(vnoise3(x / 12, y / 10, z / 12, 58) - 0.5) - 0.22) * 9 * k; } return m;
  },
  sdf(x, y, z) { const s = (y - this.ground(x, z)) * 0.88, r = this.rock(x, y, z); return r > 90 ? s : smin(s, r, 7); },
  /* 給生物用的快速距離：20 單位一格、需要時才計算，之後都是查表 */
  D0: null, DX: 152, DY: 38, DZ: 44, GX: -760,
  cell(i, j, k) { const n = (j * this.DZ + k) * this.DX + i; let v = this.D0[n]; if (v !== v) v = this.D0[n] = this.sdf(i * 20 + this.GX, 60 - j * 20, k * 20 - 460); return v; },
  dist(x, y, z) { if (!this.D0) this.D0 = new Float32Array(this.DX * this.DY * this.DZ).fill(NaN); const a = clamp((x - this.GX) / 20, 0, this.DX - 1.01), b = clamp((60 - y) / 20, 0, this.DY - 1.01), c = clamp((z + 460) / 20, 0, this.DZ - 1.01), i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k, q = (J, K) => { const p = this.cell(i, J, K); return p + (this.cell(i + 1, J, K) - p) * u; }; const e = q(j, k), f = q(j + 1, k), g = q(j, k + 1), h = q(j + 1, k + 1); return (e + (f - e) * v) * (1 - w) + (g + (h - g) * v) * w; },
  away(x, y, z, o) { const e = 9, d = this.dist(x, y, z); o[0] = this.dist(x + e, y, z) - this.dist(x - e, y, z); o[1] = this.dist(x, y + e, z) - this.dist(x, y - e, z); o[2] = this.dist(x, y, z + e) - this.dist(x, y, z - e); const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return d; },
  /* 往外的方向 */
  grad(x, y, z, out, e = 5) { const d = this.sdf(x, y, z); out[0] = this.sdf(x + e, y, z) - d; out[1] = this.sdf(x, y + e, z) - d; out[2] = this.sdf(x, y, z + e) - d; const l = Math.hypot(out[0], out[1], out[2]) || 1; out[0] /= l; out[1] /= l; out[2] /= l; return d; },
  /* 地面的高度。淺水一帶查高度圖（浪、泡沫、岸邊的動物都用它），其餘直接算 */
  top(x, z) { const fx = (x - this.X0) / 4 - 0.5; if (fx >= this.HW - 1.001) return this.ground(x, z); const a = Math.max(0, fx), b = clamp((z - this.Z0) / 4 - 0.5, 0, this.HH - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, H = this.hgt, k = j * this.HW + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + this.HW] * (1 - u) + H[k + this.HW + 1] * u) * v; },
  /* 某個 (x, z) 往下看，在 y0 以下第一個碰到的表面 */
  drop(x, z, y0, y1 = -660) { let y = y0; for (let i = 0; i < 90 && y > y1; i++) { const d = this.sdf(x, y, z); if (d < 0.6) return y; y -= Math.max(1, d * 0.8); } return y; },
};

function* buildTerrain() {
  const S = Sea; // 高度圖
  S.hgt = new Float32Array(S.HW * S.HH); const half = new Uint16Array(S.HW * S.HH * 2), f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), toHalf = (v) => { f32[0] = v; const x = u32[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | m; };
  for (let j = 0; j < S.HH; j++) for (let i = 0; i < S.HW; i++) { const x = S.X0 + (i + 0.5) * 4, z = S.Z0 + (j + 0.5) * 4, h = S.ground(x, z); S.hgt[j * S.HW + i] = h; half[(j * S.HW + i) * 2] = toHalf(h); half[(j * S.HW + i) * 2 + 1] = toHalf(S.reach(x, z) / 1.08); }
  GLX.hgt = makeTex(S.HW, S.HH, { ifmt: gl.RG16F, fmt: gl.RG, type: gl.HALF_FLOAT, data: half, linear: true }); yield 0.03;

  for (const b of S.BOULD) b[4] = S.ground(b[0], b[1]) + b[2] * b[3]; // 大石頭放到沙面上，下半截埋進去
  // 格線：靠近海面密、深處疏
  const X = [], Y = [], Z = []; for (let v = -1180, d = 34; v <= 1890; v += d) { X.push(v); d = v < -430 ? Math.max(9, d - 1.1) : 9; } for (let v = 76, d = 4.6; v > -652; v -= d) { Y.push(v); if (v < -120) d = Math.min(8, d + 0.14); if (v < -480) d = Math.max(4.8, d - 0.6); } for (let v = 420, d = 8.4; v > -1560; v -= d) { Z.unshift(v); if (v < -420) d = Math.min(46, d * 1.09); } // 岸線一路畫到遠方，越遠格子越大
  const nx = X.length, ny = Y.length, nz = Z.length, N = nx * ny * nz, V = new Float32Array(N), id = (i, j, k) => (j * nz + k) * nx + i, B = 4, act = [];
  for (let j = 0; j < ny - 1; j += B) { for (let k = 0; k < nz - 1; k += B) for (let i = 0; i < nx - 1; i += B) {
    const i1 = Math.min(nx - 1, i + B), j1 = Math.min(ny - 1, j + B), k1 = Math.min(nz - 1, k + B), cx = (X[i] + X[i1]) / 2, cy = (Y[j] + Y[j1]) / 2, cz = (Z[k] + Z[k1]) / 2, d = cz < -900 && (cy < -70 || cx > 420) ? 999 : S.sdf(cx, cy, cz), rad = Math.hypot(X[i1] - X[i], Y[j1] - Y[j], Z[k1] - Z[k]) / 2;
    const on = Math.abs(d) < rad * 1.75 + 14; if (on) act.push(i, j, k); const v = d < 0 ? -50 : 50; if (!on) for (let c = k; c < k1 + (k1 === nz - 1 ? 1 : 0); c++) for (let b = j; b < j1 + (j1 === ny - 1 ? 1 : 0); b++) for (let a = i; a < i1 + (i1 === nx - 1 ? 1 : 0); a++) { const q = id(a, b, c); if (!V[q]) V[q] = v; }
  } if (j % 16 === 0) yield 0.03 + 0.17 * j / ny; }
  const done = new Uint8Array(N); let cnt = 0; for (let n = 0; n < act.length; n += 3) { const i = act[n], j = act[n + 1], k = act[n + 2]; for (let b = j; b <= Math.min(ny - 1, j + B); b++) for (let c = k; c <= Math.min(nz - 1, k + B); c++) for (let a = i; a <= Math.min(nx - 1, i + B); a++) { const q = id(a, b, c); if (done[q]) continue; done[q] = 1; V[q] = S.sdf(X[a], Y[b], Z[c]) || 1e-4; } if (++cnt % 220 === 0) yield 0.2 + 0.5 * n / act.length; }
  // surface nets：每個有交界的格子放一個頂點
  const vid = new Int32Array(N).fill(-1), P = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let n = 0; n < act.length; n += 3) { const i0 = act[n], j0 = act[n + 1], k0 = act[n + 2]; for (let j = j0; j < Math.min(ny - 1, j0 + B); j++) for (let k = k0; k < Math.min(nz - 1, k0 + B); k++) for (let i = i0; i < Math.min(nx - 1, i0 + B); i++) {
    const c = [V[id(i, j, k)], V[id(i + 1, j, k)], V[id(i, j + 1, k)], V[id(i + 1, j + 1, k)], V[id(i, j, k + 1)], V[id(i + 1, j, k + 1)], V[id(i, j + 1, k + 1)], V[id(i + 1, j + 1, k + 1)]]; let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, s = 0; for (const [a, b] of E) { if ((c[a] < 0) === (c[b] < 0)) continue; const t = c[a] / (c[a] - c[b]), f = (bit) => lerp(a >> bit & 1, b >> bit & 1, t); sx += f(0); sy += f(1); sz += f(2); s++; }
    vid[id(i, j, k)] = P.length / 3; P.push(lerp(X[i], X[i + 1], sx / s), lerp(Y[j], Y[j + 1], sy / s), lerp(Z[k], Z[k + 1], sz / s));
  } } yield 0.76;
  const T = [], quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); };
  for (let n = 0; n < act.length; n += 3) { const i0 = act[n], j0 = act[n + 1], k0 = act[n + 2]; for (let j = j0; j < Math.min(ny - 1, j0 + B); j++) for (let k = k0; k < Math.min(nz - 1, k0 + B); k++) for (let i = i0; i < Math.min(nx - 1, i0 + B); i++) {
    const o = V[id(i, j, k)] < 0; if (j && k && o !== V[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !o);
    if (i && k && o !== V[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i - 1, j, k)], o); if (i && j && o !== V[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !o);
  } } yield 0.84;
  const nv = P.length / 3, G = new Float32Array(nv * 3); for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const q of [a, b, c]) { G[q] += x; G[q + 1] += y; G[q + 2] += z; } }
  const D = new Float32Array(nv * 7), K = new Float32Array(nv); let flip = 0; for (let v = 0; v < nv; v++) { const o = v * 3, l = Math.hypot(G[o], G[o + 1], G[o + 2]) || 1, n = [G[o] / l, G[o + 1] / l, G[o + 2] / l], x = P[o], y = P[o + 1], z = P[o + 2]; if (v < 400) flip += S.sdf(x + n[0] * 6, y + n[1] * 6, z + n[2] * 6) > S.sdf(x - n[0] * 6, y - n[1] * 6, z - n[2] * 6) ? 1 : -1; let ao = 0; for (const h of [7, 17, 34]) ao += clamp(S.sdf(x + n[0] * h, y + n[1] * h, z + n[2] * h) / h, 0, 1); D.set([x, y, z, n[0], n[1], n[2], clamp(lerp(1, ao / 2.6, lerp(0.3, 0.72, sstep(-90, -300, y))))], v * 7); K[v] = clamp(0.5 + ((y - S.ground(x, z)) * 0.88 - S.rock(x, y, z)) / 9); if (v % 9000 === 8999) yield 0.84 + 0.12 * v / nv; }
  if (flip < 0) throw new Error('地形法線方向相反');
  // 三角形依高度排序，之後只畫鏡頭看得到的那一段
  const nt = T.length / 3, cyv = new Float32Array(nt), ord = new Uint32Array(nt); for (let t = 0; t < nt; t++) { cyv[t] = (P[T[t * 3] * 3 + 1] + P[T[t * 3 + 1] * 3 + 1] + P[T[t * 3 + 2] * 3 + 1]) / 3; ord[t] = t; } ord.sort((a, b) => cyv[b] - cyv[a]);
  const I = new Uint32Array(nt * 3); S.bins = new Int32Array(80); let bin = 0; for (let n = 0; n < nt; n++) { const t = ord[n] * 3; I[n * 3] = T[t]; I[n * 3 + 1] = T[t + 1]; I[n * 3 + 2] = T[t + 2]; while (bin < 80 && cyv[ord[n]] < 40 - bin * 10) S.bins[bin++] = n; } while (bin < 80) S.bins[bin++] = nt;
  S.P = P; S.G = D; S.K = K; S.T = I; S.nt = nt; const vao = gl.createVertexArray(); gl.bindVertexArray(vao); attr(vbo(D), 7, [[0, 3, 0], [1, 3, 3], [2, 1, 6]]); attr(vbo(K), 1, [[3, 1, 0]]); ibo(I); gl.bindVertexArray(null); S.vao = vao; yield 1;
}
/* 只畫 y1..y0 之間的地形 */
function drawTerrain(y0, y1) { const f = (y) => Sea.bins[clamp(Math.floor((40 - y) / 10), 0, 79)], a = y0 >= 40 ? 0 : f(y0 + 20), b = y1 <= -720 ? Sea.nt : f(y1 - 20); if (b <= a) return; useP('terrain', { uPet: Pet.at }); gl.bindVertexArray(Sea.vao); gl.drawElements(gl.TRIANGLES, (b - a) * 3, gl.UNSIGNED_INT, a * 12); }

const VS_TERRAIN = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in float aA;layout(location=3) in float aK;out vec3 vP,vN;out float vA,vK;void main(){vP=aP;vN=aN;vA=aA;vK=aK;gl_Position=uVP*vec4(aP,1.);}`;
const FS_TERRAIN = `in vec3 vP,vN;in float vA,vK;uniform vec4 uPet;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;${GLSL}${GLSL_LIT}
/* 石塊：x 是離裂縫多遠，y 是這塊石頭的亂數，z 是在石塊裡的上下位置 */
vec3 blocks(vec2 p){vec2 i=floor(p),f=p-i,id=i;float a=9.,b=9.,ry=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),d=g+hash2(i+g)*.8+.1-f;float l=dot(d,d);if(l<a){b=a;a=l;ry=d.y;id=i+g;}else b=min(b,l);}return vec3(sqrt(b)-sqrt(a),hash(id+3.),ry);}
void main(){
  vec3 P=vP,N=normalize(vN);if(cutSea(P))discard;float y=P.y;
  vec3 q=floor(P/1.35)*1.35,an=abs(N);vec2 tp=an.y>.66?q.xz:an.z>=an.x?q.xy:q.zy;
  float big=nz(tp*.42+11.).b,mid=nz(tp*1.15+70.).b,fine=nz(tp*2.9).r,sm=nz(q.xz*.6+31.).b,bright=smoothstep(-430.,-110.,y);
  float k=1.;int m;bool soft=vK+(mid-.5)*.5<.52; // 沙還是石頭由地形決定，再讓交界稍微參差
  if(soft){ // 沙：淺色、乾淨。水上是暖的，一進水就轉成偏冷的淺沙，只留淡淡的沙紋
    float sh=y+(mid-.5)*2.,wet=clamp(smoothstep(5.2,1.2,sh-uWet.w)+uWet.x*.6,0.,1.);gSm=3.;k=1.02+(sm-.5)*.10+(big-.5)*.10;
    if(y<-1.6+(mid-.5)*1.6){m=M_SEABED;float rp=sin(q.x*.13+q.z*.40+(nz(q.xz*.24).b-.5)*10.),D=length(P-uCam.xyz);k+=smoothstep(.2,.9,rp)*.05*smoothstep(-4.,-24.,y)*smoothstep(640.,300.,D)*(1.-.8*uGl.w);k*=mix(.94,1.,smoothstep(-1.,-9.,y))*mix(1.,1.09,smoothstep(-230.,-40.,y));}
    else{m=M_SAND;k*=mix(.94,.74,wet);if(fine>.975&&wet<.4)k+=.07;}
  }else{ // 石頭：一塊塊的，朝上的地方長著一片片海草
    vec3 A=blocks(tp/vec2(40.,26.)+(mid-.5)*.5);
    m=M_ROCK;k=.93+(A.y-.5)*.18-A.z*.18+(big-.5)*.34+(mid-.5)*.12;k-=smoothstep(.12,.02,A.x)*.20;
    if(y>-26.)m=M_ROCKWARM;
    if(N.y>.30+.4*(1.-bright)&&big*.6+mid*.4>.47&&y>-560.){m=M_TURF;k=k*.55+.30;}
    if(y>-14.&&y<8.){m=y<3.?M_TURF:M_ROCKWARM;k*=.88;}
    float ledge=smoothstep(.40,.72,N.y);if(y<-14.&&ledge>.1&&mid<ledge*.62&&m!=M_TURF){m=M_SEABED;k=.80+(sm-.5)*.10;} // 石頭頂上積著一點沙
  }
  if(uSnw.x>.01&&y>1.5&&uSnw.x*1.3*smoothstep(1.5,8.,y+(mid-.5)*6.)*smoothstep(.3,.6,N.y)>.16+big*.8+(fine-.5)*.22){m=M_WHITE;k=.70+(big-.5)*.34+(mid-.5)*.22+(sm-.5)*.10+(fine>.97?.12:0.);} // 積雪：浪打得到的地方留不住
  float g1=nz(tp*.42+11.+vec2(1.6,1.6)).b-big,g2=nz(tp*1.15+70.+vec2(1.5,1.5)).b-mid;N=normalize(N+(an.y>.66?vec3(g1+g2,0.,g1+g2):vec3(g1+g2,g1+g2,0.))*(soft?.35:1.7));
  if(y<-8.&&!soft)k=mix(k,.78,.30); // 水下的石頭壓低反差，讓魚跳出來
  gDit=soft?.35:y<-6.?mix(.42,.22,uGl.w):.8;
  k*=1.-uPet.w*smoothstep(1.,.25,length((P.xz-uPet.xy)*vec2(1.,1.5))/uPet.z); // 狗狗腳下的接觸陰影
  vec3 c=lit(N,P,m,max(k,.1),0.,vA,gl_FragCoord.xy);
  // 藍眼淚：浪舔過的沙灘留下一點一點的藍光
  float e=0.;if(uWatQ.z>.05&&y>-3.&&y<3.5&&fine>.80){float g=uWatQ.z*smoothstep(3.5,.5,y-uWet.w)*step(.5,fract(fine*37.+uT.x*.13));c+=vec3(.05,.55,.95)*g;e=g*.8;}
  o0=vec4(c,1.);o1=vec4(0.,0.,e,0.);
}`;
