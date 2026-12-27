/* ───────── 天氣、海況與時間 ─────────
   每種天氣描述「天空、光、海水顏色、浪、降水、調色、聲音」，切換時所有數值平滑過渡。
   天氣對海面影響最大，往下幾十公尺就淡掉，到了沉船那裡幾乎不受影響 */
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const BASE_ENV = {
  sky0: '#3a45a6', sky1: '#2f72cb', sky2: '#56a8e6', sky3: '#a9dcf1',
  sunX: 60, sunY: 420, sunCol: '#fff2c4', sunSize: 11, halo: 0.5, moon: 0, stars: 0, meteor: 0, rainbow: 0,
  cloud: 0.62, stratus: 0, cloudLit: '#ffffff', cloudSh: '#a3c6ea', cloudSpd: 0.6,
  sunI: 0.50, sunTint: [1.10, 1.03, 0.86], ambI: 0.42, ambTint: [0.86, 0.97, 1.04], light: nrm(-0.42, 0.84, 0.36),
  hazeCol: '#aedcf0', hazeD: 0.3,
  w0: '#55cfc4', w1: '#2fb0c4', w2: '#1784b4', w3: '#1467ac', w4: '#0f5596', w5: '#0a3c70',
  turb: 1, caus: 0.42, shaft: 0.55, bio: 0,
  wave: 1.5, chop: 0.55, foam: 0.1, wind: 0.3, gust: 0.45, rain: 0, snow: 0, aurora: 0, storm: 0, wet: 0,
  exp: 1.02, con: 0.30, sat: 1.10, vig: 0.26, bloom: 0.34, lift: [0, 0, 0], gain: [1, 1, 1],
  aGull: 0.8, aSurf: 0.55, aWind: 0.3, aRain: 0, aMuffle: 0,
};
const WEATHERS = {
  sunny: { name: '晴天', note: '海面亮得刺眼' },
  dawn: {
    name: '清晨', note: '退潮，海還沒醒', sky0: '#3d4a92', sky1: '#8a78b6', sky2: '#eba9ac', sky3: '#ffdfae', sunX: -128, sunY: 20, sunCol: '#ffd08c', sunSize: 13, halo: 0.78,
    cloud: 0.5, cloudLit: '#ffdcc4', cloudSh: '#a58cb8', cloudSpd: 0.3, sunI: 0.42, sunTint: [1.26, 0.96, 0.72], ambI: 0.42, ambTint: [0.90, 0.88, 1.02], light: nrm(-0.72, 0.52, -0.1), hazeCol: '#ffd6b4', hazeD: 0.9,
    w0: '#74b2c2', w1: '#3f92b0', w2: '#1f6c9c', w3: '#0c477f', caus: 0.22, shaft: 0.5, wave: 0.8, chop: 0.25, foam: 0, wind: 0.12, gust: 0.2, exp: 1.0, con: 0.26, sat: 1.10, bloom: 0.42, aGull: 1, aSurf: 0.35, aWind: 0.1,
  },
  sunset: {
    name: '夕陽', note: '海鳥一隻隻回到岸上', sky0: '#33306e', sky1: '#8c437c', sky2: '#f07a4c', sky3: '#ffca6a', sunX: 116, sunY: 24, sunCol: '#ffb25c', sunSize: 17, halo: 1.05,
    cloud: 0.7, cloudLit: '#ffb684', cloudSh: '#74427e', cloudSpd: 0.4, sunI: 0.46, sunTint: [1.40, 0.84, 0.50], ambI: 0.40, ambTint: [0.94, 0.78, 0.96], light: nrm(0.72, 0.50, -0.14), hazeCol: '#ff9d68', hazeD: 0.9,
    w0: '#6a8fb0', w1: '#3f7a9c', w2: '#1f5e90', w3: '#0d437c', caus: 0.2, shaft: 0.6, wave: 1.3, chop: 0.45, wind: 0.24, gust: 0.4, exp: 1.0, con: 0.34, sat: 1.12, bloom: 0.5, vig: 0.34, aGull: 0.6, aSurf: 0.5, aWind: 0.22,
  },
  overcast: {
    name: '陰天', note: '天和海同一個顏色', sky0: '#7a8a9b', sky1: '#94a3af', sky2: '#b0bdc4', sky3: '#c9d3d4', sunSize: 0, halo: 0.12, cloud: 0.35, stratus: 0.85, cloudLit: '#d3dbde', cloudSh: '#8d9ba8', cloudSpd: 1,
    sunI: 0.14, sunTint: [0.98, 1, 1], ambI: 0.66, ambTint: [0.90, 0.96, 1], light: nrm(-0.1, 0.95, 0.3), hazeCol: '#bcc8cc', hazeD: 1.2,
    w0: '#62a4a6', w1: '#3d8a9c', w2: '#22688c', w3: '#0d4678', caus: 0.04, shaft: 0.12, wave: 2.2, chop: 0.9, foam: 0.22, wind: 0.42, gust: 0.5, con: 0.24, sat: 0.96, bloom: 0.24, aGull: 0.5, aSurf: 0.65, aWind: 0.45,
  },
  windy: {
    name: '大風', note: '白浪一道接一道', sky0: '#4467b4', sky1: '#5b97d4', sky2: '#93c6e6', sky3: '#d2e8ec', cloud: 0.85, cloudLit: '#ffffff', cloudSh: '#8eaccd', cloudSpd: 5,
    sunI: 0.46, sunTint: [1.06, 1.02, 0.9], hazeCol: '#cfe4ea', hazeD: 0.9, w0: '#57bcb8', w1: '#319dba', w2: '#1a74a8', caus: 0.3, shaft: 0.36,
    wave: 4.6, chop: 2.0, foam: 0.62, wind: 1, gust: 1, con: 0.32, sat: 1.06, bloom: 0.3, aGull: 0.35, aSurf: 1, aWind: 1,
  },
  rain: {
    name: '下雨', note: '雨點把海面敲成銀色', sky0: '#4b5a6c', sky1: '#617183', sky2: '#7c8b98', sky3: '#98a6ac', sunSize: 0, halo: 0.06, cloud: 0.2, stratus: 1, cloudLit: '#8f9ca8', cloudSh: '#56657a', cloudSpd: 1.6,
    sunI: 0.07, sunTint: [0.92, 0.97, 1], ambI: 0.62, ambTint: [0.80, 0.90, 0.98], light: nrm(-0.1, 0.95, 0.3), hazeCol: '#8c9ba4', hazeD: 2.2,
    w0: '#4e8c96', w1: '#33758e', w2: '#1f5a80', w3: '#0d4170', caus: 0, shaft: 0.05, wave: 2.6, chop: 1.1, foam: 0.25, wind: 0.42, gust: 0.5, rain: 0.65, wet: 1, con: 0.26, sat: 0.95, bloom: 0.28, vig: 0.34, aGull: 0.12, aSurf: 0.7, aRain: 0.65, aWind: 0.35,
  },
  storm: {
    name: '暴風雨', note: '浪頭撲上沙灘', sky0: '#1a2134', sky1: '#28334a', sky2: '#3e4d62', sky3: '#5b6b7a', sunSize: 0, halo: 0.04, cloud: 0.6, stratus: 1, cloudLit: '#566679', cloudSh: '#1f293c', cloudSpd: 5,
    sunI: 0.06, sunTint: [0.82, 0.92, 1], ambI: 0.60, ambTint: [0.66, 0.78, 0.94], light: nrm(-0.1, 0.95, 0.3), hazeCol: '#526375', hazeD: 2.6,
    w0: '#3b6c78', w1: '#2a5d76', w2: '#1a4c70', w3: '#0c3a66', turb: 1.35, caus: 0, shaft: 0, wave: 9.5, chop: 3.2, foam: 1, wind: 1.25, gust: 1, rain: 1, storm: 1, wet: 1, exp: 1.04, con: 0.34, sat: 0.94, bloom: 0.42, vig: 0.42, aGull: 0, aSurf: 1.4, aRain: 1, aWind: 1.1,
  },
  rainbow: {
    name: '雨後彩虹', note: '海面還是濕亮的', sky0: '#3f5cb2', sky1: '#4a8fd2', sky2: '#86c3e6', sky3: '#cdeaec', rainbow: 1, cloud: 0.8, cloudLit: '#fffdf4', cloudSh: '#96b8da', cloudSpd: 0.8,
    sunI: 0.52, hazeCol: '#cde9ee', hazeD: 0.8, w0: '#58ccc0', w1: '#31adbf', wave: 1.6, chop: 0.6, foam: 0.12, wet: 0.7, sat: 1.16, aGull: 1, aSurf: 0.55, aWind: 0.2,
  },
  fog: {
    name: '海霧', note: '只聽得見浪', sky0: '#a4b2bb', sky1: '#b2bfc5', sky2: '#c0cccf', sky3: '#ced7d6', sunX: -60, sunY: 96, sunCol: '#fbf6e4', sunSize: 10, halo: 0.42, cloud: 0, stratus: 0.5, cloudLit: '#ced7d8', cloudSh: '#aab7bc', cloudSpd: 0.2,
    sunI: 0.13, sunTint: [1.02, 1, 0.95], ambI: 0.62, ambTint: [0.94, 0.99, 1], light: nrm(-0.2, 0.9, 0.3), hazeCol: '#c9d3d3', hazeD: 9,
    w0: '#74aeb0', w1: '#4d95a6', w2: '#296f92', w3: '#0d4678', caus: 0.05, shaft: 0.12, wave: 0.9, chop: 0.3, foam: 0, wind: 0.06, gust: 0.12, con: 0.18, sat: 0.86, bloom: 0.36, vig: 0.3, aGull: 0.25, aSurf: 0.4, aWind: 0.05, aMuffle: 0.4,
  },
  snow: {
    name: '下雪', note: '雪一碰到海就不見了', sky0: '#8593ae', sky1: '#a3afc6', sky2: '#c3ccdc', sky3: '#dbe1ea', sunSize: 0, halo: 0.1, cloud: 0.3, stratus: 0.9, cloudLit: '#d8dfea', cloudSh: '#97a4bc', cloudSpd: 0.6,
    sunI: 0.15, sunTint: [0.98, 1, 1.06], ambI: 0.66, ambTint: [0.86, 0.94, 1.06], light: nrm(-0.1, 0.95, 0.3), hazeCol: '#cbd4e2', hazeD: 2, snow: 0.85,
    w0: '#69a3b6', w1: '#3f88a6', w2: '#246a94', w3: '#0d467c', caus: 0.03, shaft: 0.1, wave: 1.2, chop: 0.4, foam: 0.05, wind: 0.2, gust: 0.35, con: 0.24, sat: 0.96, bloom: 0.36, vig: 0.3, aGull: 0.2, aSurf: 0.45, aWind: 0.3, aMuffle: 0.3,
  },
  aurora: {
    name: '極光雪夜', note: '光映在海面上', sky0: '#050a1c', sky1: '#0a1734', sky2: '#12304c', sky3: '#24536a', sunX: 160, sunY: 146, sunCol: '#e8eefc', sunSize: 9, halo: 0.4, moon: 1, stars: 1, aurora: 1, cloud: 0.05, cloudLit: '#2f4a68', cloudSh: '#101c34', cloudSpd: 0.2, snow: 0.12,
    sunI: 0.18, sunTint: [0.56, 0.95, 1.05], ambI: 0.32, ambTint: [0.46, 0.76, 1.02], light: nrm(-0.3, 0.88, 0.25), hazeCol: '#1f4c62', hazeD: 0.6,
    w0: '#1c5c74', w1: '#164a6c', w2: '#0f3862', w3: '#0a2a56', w4: '#051a42', caus: 0.05, shaft: 0.1, wave: 1, chop: 0.3, foam: 0, wind: 0.1, gust: 0.2, exp: 1.1, con: 0.26, sat: 1.12, bloom: 0.85, vig: 0.4, aGull: 0, aSurf: 0.4, aWind: 0.2, aMuffle: 0.3,
  },
  night: {
    name: '月夜', note: '月光鋪成一條路', sky0: '#060a22', sky1: '#0d1a42', sky2: '#1a3364', sky3: '#33588a', sunX: -118, sunY: 116, sunCol: '#eef3ff', sunSize: 14, halo: 0.8, moon: 1, stars: 1, cloud: 0.5, cloudLit: '#54709f', cloudSh: '#141f44', cloudSpd: 0.4,
    sunI: 0.26, sunTint: [0.66, 0.84, 1.2], ambI: 0.30, ambTint: [0.54, 0.70, 1.08], light: nrm(-0.45, 0.8, 0.25), hazeCol: '#2f5282', hazeD: 0.7,
    w0: '#1f567c', w1: '#174876', w2: '#0f3866', w3: '#0a2a58', w4: '#051a42', caus: 0.12, shaft: 0.24, wave: 1.4, chop: 0.45, wind: 0.18, gust: 0.3, exp: 1.08, con: 0.26, sat: 1.06, bloom: 0.8, vig: 0.4, aGull: 0, aSurf: 0.5, aWind: 0.14,
  },
  tears: {
    name: '藍眼淚', note: '浪一碰就發光', sky0: '#040718', sky1: '#081230', sky2: '#10244a', sky3: '#1f3f66', sunX: 210, sunY: 250, sunCol: '#dfe8ff', sunSize: 7, halo: 0.25, moon: 1, stars: 1, cloud: 0.12, cloudLit: '#2d4570', cloudSh: '#0b1330', cloudSpd: 0.2,
    sunI: 0.12, sunTint: [0.6, 0.82, 1.2], ambI: 0.27, ambTint: [0.42, 0.66, 1.1], light: nrm(0.3, 0.9, 0.25), hazeCol: '#173456', hazeD: 0.6,
    w0: '#14608c', w1: '#0f4374', w2: '#0b2f60', w3: '#082450', w4: '#05173c', caus: 0, shaft: 0, bio: 1, wave: 2.1, chop: 0.75, foam: 0.2, wind: 0.2, gust: 0.35, exp: 1.12, con: 0.26, sat: 1.14, bloom: 1.05, vig: 0.42, aGull: 0, aSurf: 0.65, aWind: 0.12,
  },
  meteor: {
    name: '流星夜', note: '沒有月亮，星星特別多', sky0: '#070a24', sky1: '#0e1a46', sky2: '#223a72', sky3: '#4a5c94', sunX: 900, sunY: 300, sunCol: '#dfe8ff', sunSize: 0, halo: 0, moon: 1, stars: 1.7, meteor: 1, cloud: 0.05, cloudLit: '#3b4f82', cloudSh: '#0d1536', cloudSpd: 0.2,
    sunI: 0.14, sunTint: [0.7, 0.84, 1.2], ambI: 0.30, ambTint: [0.56, 0.68, 1.1], light: nrm(-0.1, 0.94, 0.3), hazeCol: '#43578e', hazeD: 0.6,
    w0: '#1c4c78', w1: '#154070', w2: '#0e3262', w3: '#0a2654', w4: '#05183e', caus: 0, shaft: 0.05, bio: 0.12, wave: 0.7, chop: 0.2, foam: 0, wind: 0.08, gust: 0.15, exp: 1.1, con: 0.26, sat: 1.1, bloom: 0.85, vig: 0.42, aGull: 0, aSurf: 0.35, aWind: 0.08,
  },
};
const WEATHER_KEYS = ['sunny', 'dawn', 'sunset', 'overcast', 'windy', 'rain', 'storm', 'rainbow', 'fog', 'snow', 'night', 'aurora', 'tears', 'meteor'];
/* 隨機輪播的權重：讓某些天氣自然地接在一起 */
const NEXT_BIAS = { rain: { rainbow: 4, storm: 3 }, storm: { rainbow: 6, rain: 2 }, sunset: { night: 4, tears: 3, meteor: 2 }, night: { dawn: 4, tears: 2, fog: 2 }, tears: { dawn: 4, night: 2 }, meteor: { dawn: 5 }, overcast: { rain: 4, windy: 2 }, windy: { storm: 3, sunny: 2 }, fog: { sunny: 3, dawn: 2 }, dawn: { sunny: 4, fog: 2 }, sunny: { sunset: 2 } };

const envVal = (v) => (typeof v === 'string' ? hex3(v) : Array.isArray(v) ? v.slice() : v);
const ENVS = {}; for (const k of WEATHER_KEYS) { ENVS[k] = {}; const src = { ...BASE_ENV, ...WEATHERS[k] }; for (const q in BASE_ENV) ENVS[k][q] = envVal(src[q]); }

const Weather = {
  key: null, prev: null, env: {}, from: {}, k: 1, dur: 9, auto: true, hold: 60, timer: 0, listeners: [], dir: 1, dirT: 1, now: 0.3, flash: 0, nextBolt: 5, bolt: null,
  init(key) { this.key = key; for (const q in BASE_ENV) this.env[q] = envVal(ENVS[key][q]); this.k = 1; this.wet = this.env.wet; for (const f of this.listeners) f(key); },
  go(key, dur = 9) { if (key === this.key && this.k >= 1) return; this.prev = this.key; this.key = key; this.dur = dur; this.k = 0; this.timer = 0; for (const q in BASE_ENV) this.from[q] = Array.isArray(this.env[q]) ? this.env[q].slice() : this.env[q]; for (const f of this.listeners) f(key); },
  pickNext() { const bias = NEXT_BIAS[this.key] || {}; let sum = 0; const W = []; for (const k of WEATHER_KEYS) { if (k === this.key || k === this.prev) continue; const w = (k === 'meteor' || k === 'tears' ? 0.6 : 1) * (bias[k] || 1); sum += w; W.push([k, w]); } let r = R() * sum; for (const [k, w] of W) { r -= w; if (r <= 0) return k; } return W[0][0]; },
  get night() { return this.env.stars; },
  strike(near, x) { this.flash = 0.7 + near * 0.5; this.bolt = { x, s: R() * 1000, t: 0, k: near }; if (near > 0.7) later(0.13, () => { this.flash = 0.9; }); },
  update(dt) {
    const T = ENVS[this.key], E = this.env;
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.dur); const e = this.k * this.k * (3 - 2 * this.k), F = this.from;
      for (const q in BASE_ENV) { const a = F[q], b = T[q]; if (Array.isArray(b)) for (let i = 0; i < b.length; i++) E[q][i] = lerp(a[i], b[i], e); else E[q] = lerp(a, b, e); }
      // 日月交替，或太陽換位置：舊的先沉到海平面下，新的再升起
      if (F.moon !== T.moon || Math.abs(F.sunX - T.sunX) > 90) { const h = this.k; if (h < 0.5) { const q = h * 2; E.moon = F.moon; E.sunX = F.sunX; E.sunY = lerp(F.sunY, F.sunY > 250 ? 460 : -46, q * q); E.halo = F.halo * (1 - q); E.sunCol = F.sunCol.slice(); E.sunSize = F.sunSize; } else { const q = h * 2 - 1; E.moon = T.moon; E.sunX = T.sunX; E.sunY = lerp(T.sunY > 250 ? 460 : -46, T.sunY, 1 - (1 - q) * (1 - q)); E.halo = T.halo * q; E.sunCol = T.sunCol.slice(); E.sunSize = T.sunSize; } }
    } else if (this.auto) { this.timer += dt; if (this.timer > this.hold) this.go(this.pickNext(), 12); }
    this.wet += clamp(T.wet - this.wet, -dt / 30, dt / 5);
    // 風：慢慢換方向，陣風一陣一陣
    this.dir = Land.windDir(); // 風向和森林同一個
    const t = World.time, g = 0.62 + 0.38 * n1(t * 0.23, 3) + E.gust * (0.34 * n1(t * 0.61, 4) + 0.16 * n1(t * 1.7, 5)); this.now = E.wind * Math.max(0.1, g) * this.dir * World.windMul;
    // 閃電：什麼時候打、雷聲多響由森林決定
    this.flash = Math.max(0, this.flash - dt * 3.4);
    if (this.bolt && (this.bolt.t += dt) > 0.5) this.bolt = null;
  },
};

/* ───────── 海浪 ─────────
   著色器與這裡用同一條公式，所以漂在水上的東西會跟著同一道浪起伏 */
const Waves = {
  L: [[0.42, 236, 1, 1], [-0.5, 152, 0.62, 1.03], [1.05, 97, 0.40, 0.98], [-0.16, 58, 1, 1.05], [0.86, 37, 0.62, 1.1], [-1.2, 24, 0.40, 1.15]],
  w: new Float32Array(24), ph: new Float32Array(6),
  tick(dt) {
    const E = Weather.env;
    for (let i = 0; i < 6; i++) { const [a, len, am, sp] = this.L[i], k = TAU / len; this.ph[i] = (this.ph[i] + dt * Math.sqrt(k) * 5.4 * sp) % TAU; const o = i * 4; this.w[o] = Math.sin(a) * k; this.w[o + 1] = Math.cos(a) * k; this.w[o + 2] = this.ph[i]; this.w[o + 3] = am * (i < 3 ? E.wave : E.chop) * World.waveMul; }
  },
  raw(x, z) { let h = 0; const w = this.w; for (let i = 0; i < 24; i += 4) { const s = Math.sin(x * w[i] + z * w[i + 1] - w[i + 2]); h += w[i + 3] * (s + 0.3 * (s * s - 0.5)); } return h; },
  h(x, z) { const d = -Sea.top(x, z), t = World.time; return this.raw(x, z) * clamp(d / 46, 0.08, 1) + Math.exp(-Math.max(d, 0) / 9) * (1.5 * Math.sin(t * 0.85 + x * 0.031 + z * 0.017) + 0.7 * Math.sin(t * 1.37 - x * 0.052)); },
};
