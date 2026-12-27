/* ───────── 天氣與時間 ─────────
   每個預設描述「光、空氣、風、降水、調色、生態」。切換時所有數值平滑過渡；
   積雪、濕度、結冰有自己的速度，所以雪會慢慢融、地會慢慢乾 */
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const BASE_ENV = {
  sky0: '#2f84cf', sky1: '#5fb0e2', sky2: '#9fd3ea', sky3: '#c2e6de',
  sunX: 0.64, sunY: 0.12, sunCol: '#ffe9b0', sunSize: 10, halo: 0.5, moon: 0, stars: 0, aurora: 0, rainbow: 0,
  cloud: 0.38, cloudLit: '#ffffff', cloudSh: '#a9c6df', cloudSpd: 0.5,
  sunI: 0.72, sunTint: [1.12, 1.03, 0.8], ambI: 0.43, ambTint: [0.62, 0.8, 0.88], light: nrm(0.35, -0.75, 0.45), rim: 0.35,
  fogCol: '#a3d0c8', fogD: 1, mist: 0.15, glowCol: '#cfe3ae',
  shaft: 0.38, rayI: 0.2, rayCol: '#ffeeb0', dapple: 0.75, shK: [0.35, 0.32], shI: 0.62, cloudShadow: 0.35,
  wind: 0.28, gust: 0.5, rain: 0, snow: 0, storm: 0, meteor: 0, wet: 0, puddle: 0, cover: 0, ice: 0,
  pollen: 0, firefly: 0, leaf: 0.2, seed: 0, bokeh: 0, dew: 0, drip: 0, glowMat: 0,
  deep: '#0f3f52', shallow: '#3f8a86',
  exp: 1.02, con: 0.36, sat: 1.12, vig: 0.34, bloom: 0.3, lift: [0, 0, 0], gain: [1, 1, 1],
  // 聲音與生態
  aBird: 0, aCricket: 0, aFrog: 0, aCicada: 0, aOwl: 0, aRain: 0, aWind: 0.3, aMuffle: 0,
};
const WEATHERS = {
  sunny: { name: '晴天', note: '陽光穿過樹冠', pollen: 1, bokeh: 0.7, seed: 0.25, leaf: 0.22, aBird: 0.9, aCicada: 0.55, aWind: 0.25 },
  dawn: {
    name: '清晨', note: '薄霧與露水',
    sky0: '#46629a', sky1: '#8a86b4', sky2: '#e3aeb0', sky3: '#ffdcae', sunX: 0.36, sunY: 0.43, sunCol: '#ffdca6', sunSize: 12, halo: 1.05,
    cloud: 0.3, cloudLit: '#ffe0c8', cloudSh: '#9a90b8', cloudSpd: 0.3,
    sunI: 0.6, sunTint: [1.24, 0.95, 0.68], ambI: 0.4, ambTint: [0.66, 0.71, 0.92], light: nrm(-0.62, -0.42, 0.3), rim: 0.8,
    fogCol: '#c4b9c8', fogD: 1.55, mist: 0.6, glowCol: '#ffe0b0', shaft: 0.52, rayI: 0.6, rayCol: '#ffd9a0', dapple: 0.5, shK: [0.95, 0.22], shI: 0.55, cloudShadow: 0,
    wind: 0.1, gust: 0.25, pollen: 0.5, bokeh: 0.5, dew: 1, wet: 0.25, leaf: 0.08, exp: 1.03, con: 0.26, sat: 1.04, bloom: 0.62, vig: 0.34,
    deep: '#28405e', shallow: '#7a7f96', aBird: 1.25, aCricket: 0.12, aWind: 0.12,
  },
  sunset: {
    name: '夕陽', note: '長長的影子',
    sky0: '#33285c', sky1: '#8a3f72', sky2: '#ee7648', sky3: '#ffc868', sunX: 0.7, sunY: 0.44, sunCol: '#ffb862', sunSize: 14, halo: 1.3,
    cloud: 0.5, cloudLit: '#ffb27a', cloudSh: '#6a3f78', cloudSpd: 0.4,
    sunI: 0.74, sunTint: [1.38, 0.82, 0.46], ambI: 0.37, ambTint: [0.68, 0.57, 0.86], light: nrm(0.72, -0.36, 0.2), rim: 1.0,
    fogCol: '#cf8370', fogD: 1.2, mist: 0.32, glowCol: '#ffc276', shaft: 0.55, rayI: 0.72, rayCol: '#ff9c4a', dapple: 0.45, shK: [-1.25, 0.22], shI: 0.62, cloudShadow: 0,
    wind: 0.24, gust: 0.4, pollen: 0.8, bokeh: 0.8, firefly: 0.12, leaf: 0.35, seed: 0.2, exp: 1.0, con: 0.4, sat: 1.12, bloom: 0.66, vig: 0.4,
    deep: '#3a2a55', shallow: '#b0645a', aBird: 0.45, aCricket: 0.5, aCicada: 0.35, aWind: 0.22,
  },
  overcast: {
    name: '陰天', note: '雲層低垂',
    sky0: '#7f8f9f', sky1: '#98a7b2', sky2: '#b3bfc4', sky3: '#c6cfce', sunX: 0.6, sunY: 0.1, sunCol: '#dfe6e8', sunSize: 0, halo: 0.22,
    cloud: 0.96, cloudLit: '#ccd5d8', cloudSh: '#808d9a', cloudSpd: 1.1,
    sunI: 0.16, sunTint: [0.96, 0.99, 1], ambI: 0.66, ambTint: [0.86, 0.93, 0.95], light: nrm(0.15, -0.85, 0.45), rim: 0.08,
    fogCol: '#a7b6b8', fogD: 1.2, mist: 0.24, glowCol: '#c2cdcc', shaft: 0, rayI: 0, dapple: 0, shI: 0.06, cloudShadow: 0,
    wind: 0.38, gust: 0.55, leaf: 0.35, exp: 1.02, con: 0.26, sat: 0.96, bloom: 0.25, vig: 0.36, deep: '#24444f', shallow: '#5c7d7c', aBird: 0.4, aWind: 0.45,
  },
  windy: {
    name: '刮風', note: '草浪一陣一陣',
    sky0: '#4e8cc2', sky1: '#85b5d6', sky2: '#bcd8e2', sky3: '#dfe9dd', sunX: 0.58, sunY: 0.12, halo: 0.48, cloud: 0.55, cloudLit: '#ffffff', cloudSh: '#90a8c0', cloudSpd: 4.5,
    sunI: 0.62, sunTint: [1.08, 1.01, 0.84], ambI: 0.46, ambTint: [0.7, 0.82, 0.9], fogCol: '#a6c4c0', fogD: 0.95, glowCol: '#d3dfc4', shaft: 0.3, rayI: 0.18, cloudShadow: 0.95, dapple: 0.65,
    wind: 1, gust: 1, leaf: 1, seed: 1, pollen: 0.25, exp: 1.0, con: 0.36, sat: 1.06, bloom: 0.3, aBird: 0.2, aWind: 1,
  },
  rain: {
    name: '雨天', note: '葉尖滴著水',
    sky0: '#4f5f6e', sky1: '#657582', sky2: '#7d8c94', sky3: '#93a2a1', sunX: 0.6, sunY: 0.1, sunCol: '#c8d2d6', sunSize: 0, halo: 0.12,
    cloud: 1, cloudLit: '#93a0a9', cloudSh: '#54626f', cloudSpd: 1.4,
    sunI: 0.08, sunTint: [0.9, 0.97, 1], ambI: 0.62, ambTint: [0.72, 0.85, 0.91], light: nrm(0.1, -0.88, 0.42), rim: 0.12,
    fogCol: '#849b9f', fogD: 1.6, mist: 0.4, glowCol: '#93a5a6', shaft: 0, rayI: 0, dapple: 0, shI: 0.05, cloudShadow: 0,
    wind: 0.32, gust: 0.45, rain: 0.62, wet: 1, puddle: 0.8, leaf: 0.15, drip: 1, exp: 1.02, con: 0.28, sat: 0.94, bloom: 0.3, vig: 0.4,
    deep: '#1c3a48', shallow: '#4a6d70', aFrog: 1, aRain: 0.62, aWind: 0.3,
  },
  storm: {
    name: '雷雨', note: '遠方有雷聲',
    sky0: '#1d2433', sky1: '#2d3747', sky2: '#435160', sky3: '#5a6a74', sunX: 0.6, sunY: 0.1, sunCol: '#8a98a8', sunSize: 0, halo: 0.08,
    cloud: 1, cloudLit: '#56636f', cloudSh: '#232c3a', cloudSpd: 3.6,
    sunI: 0.08, sunTint: [0.8, 0.9, 1], ambI: 0.8, ambTint: [0.58, 0.71, 0.86], light: nrm(0.1, -0.85, 0.45), rim: 0.15,
    fogCol: '#526874', fogD: 1.55, mist: 0.35, glowCol: '#6a808a', shaft: 0, rayI: 0, dapple: 0, shI: 0.05, cloudShadow: 0,
    wind: 0.82, gust: 1, rain: 1, storm: 1, wet: 1, puddle: 1, leaf: 0.6, drip: 1, exp: 1.02, con: 0.36, sat: 0.92, bloom: 0.4, vig: 0.48,
    deep: '#0f2430', shallow: '#2f4a55', aFrog: 0.25, aRain: 1, aWind: 0.85,
  },
  rainbow: {
    name: '雨後彩虹', note: '樹梢還在滴水',
    sky0: '#3f8cc8', sky1: '#6fb4dc', sky2: '#a9d5e2', sky3: '#c6e4d6', sunX: 0.7, sunY: 0.13, halo: 0.46, cloud: 0.45, cloudLit: '#fffdf4', cloudSh: '#9db6cc', cloudSpd: 0.7,
    sunI: 0.76, sunTint: [1.14, 1.03, 0.78], ambI: 0.44, ambTint: [0.64, 0.82, 0.92], fogCol: '#a9d3cf', fogD: 1.12, mist: 0.3, glowCol: '#d9e8b8', shaft: 0.34, rayI: 0.17, rainbow: 1, cloudShadow: 0.2,
    wind: 0.16, gust: 0.35, wet: 0.85, puddle: 0.72, drip: 1, dew: 0.9, pollen: 0.35, bokeh: 0.8, exp: 1.02, con: 0.36, sat: 1.18, bloom: 0.32, aBird: 1.1, aFrog: 0.35, aWind: 0.15,
  },
  fog: {
    name: '濃霧', note: '只看得見近處的樹',
    sky0: '#a5b1b6', sky1: '#b4bfc1', sky2: '#c1cac9', sky3: '#ccd3cf', sunX: 0.52, sunY: 0.24, sunCol: '#f4f0e0', sunSize: 9, halo: 0.42, cloud: 0.5, cloudLit: '#c9d1d1', cloudSh: '#a6b2b5', cloudSpd: 0.2,
    sunI: 0.12, sunTint: [1.02, 1, 0.95], ambI: 0.56, ambTint: [0.84, 0.91, 0.93], light: nrm(0.05, -0.85, 0.5), rim: 0.22,
    fogCol: '#b7c3c2', fogD: 3.1, mist: 0.8, glowCol: '#dcdfd4', shaft: 0.1, rayI: 0.2, rayCol: '#f4f0e0', dapple: 0, shI: 0.05, cloudShadow: 0,
    wind: 0.06, gust: 0.15, leaf: 0.08, dew: 0.4, wet: 0.35, exp: 1.02, con: 0.2, sat: 0.84, bloom: 0.36, vig: 0.38, deep: '#4d666d', shallow: '#8ba09f', aBird: 0.3, aOwl: 0.3, aWind: 0.08, aMuffle: 0.35,
  },
  snow: {
    name: '下雪', note: '雪慢慢積起來',
    sky0: '#8593ae', sky1: '#a3afc6', sky2: '#c3ccdc', sky3: '#dbe1ea', sunX: 0.6, sunY: 0.14, sunCol: '#eef2fa', sunSize: 0, halo: 0.2,
    cloud: 0.95, cloudLit: '#d5dce8', cloudSh: '#8f9cb5', cloudSpd: 0.6,
    sunI: 0.18, sunTint: [0.98, 1, 1.06], ambI: 0.62, ambTint: [0.8, 0.89, 1.06], light: nrm(0.2, -0.8, 0.5), rim: 0.15,
    fogCol: '#b7c4d8', fogD: 1.45, mist: 0.3, glowCol: '#d8e0ec', shaft: 0, rayI: 0, dapple: 0, shI: 0.08, cloudShadow: 0,
    wind: 0.2, gust: 0.35, snow: 0.85, cover: 1, ice: 0.9, leaf: 0.05, exp: 1.02, con: 0.28, sat: 0.96, bloom: 0.42, vig: 0.32, deep: '#2c4a66', shallow: '#7d9bb0', aBird: 0.12, aWind: 0.3, aMuffle: 0.6,
  },
  night: {
    name: '夜晚', note: '螢火蟲出來了',
    sky0: '#060a1e', sky1: '#0c1636', sky2: '#17294f', sky3: '#2b4a6b', sunX: 0.635, sunY: 0.21, sunCol: '#e8eefc', sunSize: 13, halo: 0.85, moon: 1, stars: 1,
    cloud: 0.22, cloudLit: '#3a4c78', cloudSh: '#141c3a', cloudSpd: 0.4,
    sunI: 0.46, sunTint: [0.6, 0.8, 1.2], ambI: 0.46, ambTint: [0.33, 0.47, 0.86], light: nrm(0.35, -0.7, 0.4), rim: 0.9,
    fogCol: '#1b3150', fogD: 1.1, mist: 0.32, glowCol: '#4a6a94', shaft: 0.16, rayI: 0.24, rayCol: '#9db8ee', dapple: 0.5, shK: [0.35, 0.3], shI: 0.5, cloudShadow: 0.2,
    wind: 0.14, gust: 0.3, firefly: 1, glowMat: 1, leaf: 0.1, exp: 1.1, con: 0.3, sat: 1.06, bloom: 0.85, vig: 0.46, deep: '#081a30', shallow: '#1b3a55', aCricket: 1, aOwl: 1, aFrog: 0.4, aWind: 0.12,
  },
  aurora: {
    name: '極光雪夜', note: '運氣好才看得到',
    sky0: '#050a1c', sky1: '#0a1734', sky2: '#12304c', sky3: '#24536a', sunX: 0.86, sunY: 0.13, sunCol: '#e8eefc', sunSize: 9, halo: 0.45, moon: 1, stars: 1, aurora: 1,
    cloud: 0.05, cloudLit: '#2f4a68', cloudSh: '#101c34', cloudSpd: 0.2,
    sunI: 0.3, sunTint: [0.56, 0.95, 1.0], ambI: 0.45, ambTint: [0.36, 0.58, 0.82], light: nrm(0.2, -0.8, 0.4), rim: 0.55,
    fogCol: '#1d4458', fogD: 1.15, mist: 0.3, glowCol: '#3f7f8c', shaft: 0, rayI: 0.1, rayCol: '#9df0d8', dapple: 0.3, shK: [0.3, 0.3], shI: 0.35, cloudShadow: 0,
    wind: 0.1, gust: 0.2, snow: 0.12, cover: 1, ice: 0.95, glowMat: 0.9, leaf: 0, exp: 1.12, con: 0.3, sat: 1.12, bloom: 0.8, vig: 0.46, deep: '#0a2236', shallow: '#235063', aOwl: 0.6, aWind: 0.22, aMuffle: 0.6,
  },
};
/* 這兩種夜晚的主角在海邊；在樹林裡是月色比較淡、星星比較多的夜 */
WEATHERS.tears = { ...WEATHERS.night, name: '藍眼淚', note: '往右走到海邊，浪會發光', sky0: '#040818', sky1: '#0a1434', sky2: '#12264c', sky3: '#234468', sunX: 0.8, sunY: 0.1, sunSize: 8, halo: 0.4, sunI: 0.38, stars: 1.1, cloud: 0.12, shaft: 0.1, rayI: 0.12, fogCol: '#172b4a' };
WEATHERS.meteor = { ...WEATHERS.night, name: '流星夜', note: '沒有月亮，星星特別多', sky0: '#070a22', sky1: '#0f1a42', sky2: '#20366a', sky3: '#40558a', sunSize: 0, halo: 0, sunI: 0.34, stars: 1.5, meteor: 1, cloud: 0.05, shaft: 0, rayI: 0, fogCol: '#22365c' };
const WEATHER_KEYS = ['sunny', 'dawn', 'sunset', 'overcast', 'windy', 'rain', 'storm', 'rainbow', 'fog', 'snow', 'night', 'aurora', 'tears', 'meteor'];
/* 隨機輪播的權重：保留意外感，但讓某些天氣自然地接在一起 */
const NEXT_BIAS = { rain: { rainbow: 4, storm: 2 }, storm: { rainbow: 5, rain: 2 }, sunset: { night: 5, tears: 2, meteor: 2 }, night: { dawn: 5, tears: 2 }, tears: { dawn: 4 }, meteor: { dawn: 5 }, snow: { aurora: 4 }, aurora: { dawn: 3 }, overcast: { rain: 3, snow: 2, windy: 2 }, fog: { dawn: 2, sunny: 2 }, dawn: { sunny: 3, fog: 2 } };

const envVal = (v) => (typeof v === 'string' ? hex3(v) : Array.isArray(v) ? v.slice() : v);
const ENVS = {}; for (const k of WEATHER_KEYS) { ENVS[k] = {}; const src = { ...BASE_ENV, ...WEATHERS[k] }; for (const q in BASE_ENV) ENVS[k][q] = envVal(src[q]); }

const Weather = {
  key: null, prev: null, env: {}, from: {}, k: 1, dur: 9, auto: true, hold: 48, timer: 0,
  windMul: 1, windDir: 1, windDirT: 1, listeners: [],
  init(key) { this.key = key; for (const q in BASE_ENV) this.env[q] = envVal(ENVS[key][q]); this.k = 1; this.acc = { wet: this.env.wet, puddle: this.env.puddle, cover: this.env.cover, ice: this.env.ice }; for (const f of this.listeners) f(key); },
  go(key, dur = 9) {
    if (key === this.key && this.k >= 1) return;
    this.prev = this.key; this.key = key; this.dur = dur; this.k = 0; this.timer = 0;
    for (const q in BASE_ENV) this.from[q] = Array.isArray(this.env[q]) ? this.env[q].slice() : this.env[q];
    for (const f of this.listeners) f(key);
  },
  pickNext() {
    const bias = NEXT_BIAS[this.key] || {}; let sum = 0; const W = [];
    for (const k of WEATHER_KEYS) { if (k === this.key || k === this.prev) continue; const w = (k === 'aurora' || k === 'tears' || k === 'meteor' ? 0.5 : 1) * (bias[k] || 1); sum += w; W.push([k, w]); }
    let r = R() * sum; for (const [k, w] of W) { r -= w; if (r <= 0) return k; } return W[0][0];
  },
  update(dt) {
    const T = ENVS[this.key], E = this.env;
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.dur); const e = this.k * this.k * (3 - 2 * this.k), F = this.from;
      for (const q in BASE_ENV) { const a = F[q], b = T[q]; if (Array.isArray(b)) for (let i = 0; i < b.length; i++) E[q][i] = lerp(a[i], b[i], e); else E[q] = lerp(a, b, e); }
      // 日月交替：舊的先落下，新的再升起
      if (F.moon !== T.moon) {
        const h = this.k; if (h < 0.5) { const q = h * 2; E.moon = F.moon; E.sunX = F.sunX; E.sunY = lerp(F.sunY, 0.72, q * q); E.halo = F.halo * (1 - q); E.sunCol = F.sunCol.slice(); E.sunSize = F.sunSize; }
        else { const q = h * 2 - 1; E.moon = T.moon; E.sunX = T.sunX; E.sunY = lerp(0.72, T.sunY, 1 - (1 - q) * (1 - q)); E.halo = T.halo * q; E.sunCol = T.sunCol.slice(); E.sunSize = T.sunSize; }
      }
    } else if (this.auto) { this.timer += dt; if (this.timer > this.hold) this.go(this.pickNext(), 11); }
    // 累積量
    const A = this.acc, T2 = ENVS[this.key];
    const step = (n, up, dn) => { const t = T2[n]; A[n] = A[n] < t ? Math.min(t, A[n] + dt / up) : Math.max(t, A[n] - dt / dn); };
    step('wet', 6, 26); step('puddle', 20, 30); step('ice', 24, 14);
    if (T2.cover > 0 ? E.snow > 0.05 || T2.aurora : true) step('cover', T2.aurora ? 12 : 26, 15);
    if (R() < dt / 25) this.windDirT = -this.windDirT; this.windDir = approach(this.windDir, this.windDirT, 0.35, dt);
  },
};
