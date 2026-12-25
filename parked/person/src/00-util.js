/* ───────── 基礎工具：數學、亂數、雜訊 ───────── */
const PI = Math.PI, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const approach = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);

function hash1(n) {
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
const hash2 = (x, y, s = 0) =>
  hash1((Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s | 0) + 11, 1274126177)) | 0);

/* 二維平滑雜訊 0..1 */
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, o = 4, s = 0) {
  let v = 0, a = 0.5, t = 0;
  for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i * 17); t += a; x = x * 2.03 + 13.7; y = y * 2.03 + 7.1; a *= 0.5; }
  return v / t;
}
/* 一維平滑雜訊 -1..1，用在風與動作 */
function n1(x, s = 0) {
  const i = Math.floor(x); let f = x - i; f = f * f * (3 - 2 * f);
  return lerp(hash2(i, s, 91), hash2(i + 1, s, 91), f) * 2 - 1;
}

/* 可重現的亂數產生器 */
function RNG(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.chance = (p) => r() < p;
  r.gauss = () => (r() + r() + r() + r() - 2) / 1.0;
  r.fork = () => RNG(a); // 從目前的狀態分出一份，兩邊會得到同樣的序列
  return r;
}
const R = RNG((Math.random() * 1e9) | 0); // 執行期用的亂數

const hex3 = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
