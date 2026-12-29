/* ───────── 動物的臨時安排與心情符號 ─────────
   使用者摸牠、叫牠、打開牠的選單時，牠先放下手邊的事；事情結束再回到原本的作息 */

/* 過一會兒再做的事（跟著場景時間走，畫面停住就一起停） */
const Later = [];
const later = (s, fn) => Later.push({ t: World.time + s, fn });

/* 站在 (x, z) 的東西有幾成被前面的石頭、樹幹、樹叢或小屋擋住；f、g 是高度與寬度的比例 */
const COVER = { static: 1, trunk: 1, log: 1, bush: 1, stump: 1 }, BODY = [[0, 6], [0, 18], [-4, 29], [4, 29], [0, 39], [0, 48]];
function covered(x, z, h = 0, f = 1, g = 1) {
  proj(x, h, z); const p = PR.p, X = PR.x, Y = PR.y, k = p * lerp(1, 0.55, CAM.top), L = []; if (p <= 0 || X < -20 || X > VIEW.W + 20) return 0;
  for (const b of BANDS) if (b.vis && b.i > 3 && b.i < 11 && b.z1 > z) for (const q of b.plants) if (COVER[q.kind] && q.z > z + 2 && q.sy > -900 && q.gr > 0.5 && Math.abs(q.sx - X) < q.ref.w * q.sk + 8 * p) L.push(q);
  let n = 0; for (const [a, u] of BODY) { const sx = X + a * g * p, sy = Y - u * f * k, H = z < Home.cz + 60 && Math.abs(x - Home.cx) < 170 ? Home.hit(sx, sy) : null; if ((H && H.z > z) || L.some((q) => onSprite(q, sx, sy, 0))) n++; } return n / BODY.length;
}
const flowerOf = (p) => { for (const k in A.flower) if (A.flower[k].includes(p.ref)) return k; return 'daisy'; };

/* ── 暫時放下作息的事：停下來等候、讓人摸、求偶、道別 ──
   回傳 true 表示這一刻由這裡接手；正在跳躍、飛行的動物先把動作做完 */
function Duty(c, dt) {
  const d = c.duty, g = c.g; d.t += dt; if (c.hid && d.k !== 'die') { c.duty = null; return false; }
  if (c.kind === 'rabbit' && c.st === 'hop' || c.kind === 'fox' && c.st === 'jump' || c.kind === 'frog' && c.st === 'jump' || c.kind === 'bird' && c.st === 'fly' || c.kind === 'owl' && c.st === 'fly') return false;
  if (c.kind === 'squirrel' && c.mode !== 'ground') return false; if (d.t > (d.max ?? 16)) { relax(c); return false; }
  c.fast = false; c.sleep = false; const o = d.o, face = o && Math.atan2(o.z - c.z, o.x - c.x); if (c.kind !== 'frog' && c.kind !== 'owl' && c.kind !== 'duck') rest(c, dt, 8); else { c.v = 0; if (c.ta !== null && Math.abs(steer(c, c.ta, 4, dt)) < 0.06) c.ta = null; }
  c.h = c.kind === 'duck' ? Pond.H + Pond.h(c.x, c.z) * 1.6 : c.kind === 'frog' || c.kind === 'owl' || c.pc ? c.h : approach(c.h, 0, 12, dt); if (o && c.v < 4 && Math.abs(angd(face, c.a)) > 0.2) c.ta = face; if (c.kind !== 'rabbit') g.mv = clamp((c.v + Math.abs(c.om) * 6) / 20); if (c.kind !== 'rabbit' && c.kind !== 'bird') c.ph = mod(c.ph + (c.v + Math.abs(c.om) * 5) * dt / 16, 1);
  if (d.k === 'wait') { g.look = 0.5; if (c.kind === 'rabbit') g.up = 1; if (c.kind === 'fox') g.sit = 1; if (c.kind === 'deer' || c.kind === 'stag') g.alert = 0.6; }
  else if (d.k === 'pet') {
    const w = Math.sin(d.t * 5.2); c.sleep = d.t > 0.5; if (c.kind === 'deer' || c.kind === 'stag') { g.graze = 0.22 + w * 0.03; g.look = -0.4; c.tailV += Math.sin(d.t * 15) * 40 * dt; } else if (c.kind === 'fox') { g.sit = 1; g.look = 0.7; c.tailV += Math.sin(d.t * 11) * 90 * dt; } else if (c.kind === 'rabbit') g.graze = 0.4 + w * 0.04; else if (c.kind === 'squirrel') { g.look = 0.6; c.tailV += Math.sin(d.t * 9) * 60 * dt; } else if (c.kind === 'hedgehog') g.graze = 0.35; else if (c.kind === 'bird') g.puff = 0.8;
  } else if (d.k === 'nuzzle') { const w = Math.sin(d.t * 3); c.sleep = w > 0.2; if (c.kind === 'deer' || c.kind === 'stag') { g.graze = 0.1; g.yaw = w * 0.5; } else if (c.kind === 'rabbit') g.up = d.t % 2.4 < 1 ? 0.8 : 0; else if (c.kind === 'fox') g.sit = 1; else g.look = w; }
  else if (d.k === 'die') return Life.fadeAway(c, d, dt);
  else if (d.k === 'dog' && d.pose) d.pose(g, d.t);
  if (d.tick) d.tick(dt); return true;
}
/* 事情結束，回到原本的作息 */
function relax(c) { c.duty = null; c.sleep = false; c.path = null; c.food = null; c.ta = null; c.v = 0; if (c.kind === 'rabbit') { c.hurry = 0; c.to = null; c.set('idle', 1.4); } else if (c.kind === 'deer' || c.kind === 'stag') { c.fear = 0; c.leave = 0; c.drinkAt = undefined; c.set('idle', 1.6); } else if (c.kind === 'fox') { c.leave = 0; c.rest = 0; c.fix.pitch = 0; c.set('sit', 2.4); } else if (c.kind === 'hedgehog') { c.leave = 0; c.fear = 0; c.set('sniff', 1.4); } else if (c.kind === 'squirrel') { c.q = [['sit', 1.4, 0]]; c.dashed = 0; c.wait = 0; } else if (c.kind === 'bird') { if (!c.pc) { c.h = 0; c.set('ground', 4); } } else if (c.kind === 'duck') c.set('rest', 1.5); }

/* 請某隻動物過來（或到某個地方去）；用牠自己的方式移動 */
function comeTo(c, o, r) {
  if (c.duty) return; const near = r ?? 22 + CELL[c.kind][0] * c.size * 0.5; c.want = true;
  if (c.hid) { if (c.kind === 'rabbit') c.bush = null; c.gone = Math.min(c.gone, R.range(0, 0.6)); c.call = { o, near }; return; } const a = Math.atan2(c.z - o.z, c.x - o.x) + R.range(-0.5, 0.5), [x, z] = clear(o.x + Math.cos(a) * near, o.z + Math.sin(a) * near);
  c.sleep = false; c.leave = 0; c.food = null; c.call = null; if (R() < 0.8) Emote.pop(c, 'ask'); if (c.kind === 'fox') c.stay = Math.max(c.stay || 0, 30);
  if (['rabbit', 'deer', 'stag', 'hedgehog', 'fox'].includes(c.kind) || (c.kind === 'squirrel' && c.mode === 'ground')) sendTo(c, x, z, true);
  else if (c.kind === 'squirrel') { c.path = null; c.dashed = 0; c.wait = 0; c.fix.nut = 0; c.q = c.mode === 'limb' ? [['along', 0.06], ['climb', 0], ['dash', x, z], ['sit', 4, 0]] : [['climb', 0], ['dash', x, z], ['sit', 4, 0]]; }
  else if (c.kind === 'bird') { if (c.pc && c.pc.lim) c.pc.lim.p.om -= 9; c.pc = null; c.tx = x; c.tz = z; c.th = 0; c.leave = 0; c.set('fly'); c.glideT = 0.8; c.gl = false; c.vh = 40; c.ta = null; }
  else if (c.kind === 'duck') { const [ox, oz] = Pond.out(o.x, o.z); let k = 0; while (Pond.e(o.x - ox * k, o.z - oz * k) < 0.18 && k < 200) k += 6; c.tx = o.x - ox * k; c.tz = o.z - oz * k; c.set('swim', 9); }
}

/* ── 心情符號：愛心、音符、問號、睡著的 Z，浮在頭上慢慢飄起 ── */
const Emote = {
  list: [], ref: {},
  init() { const k = { r: [M.love, 0.72], R: [M.love, 0.95], w: [M.mark, 1.05], g: [M.mark, 0.62], d: [M.dark, 0.6], y: [M.fire, 0.62] }; const S = (rows) => PUP.still(rows, k, 3, 6);
    this.ref = { heart: S(['.rr.rr.', 'rRRrrrr', 'rRrrrrr', '.rrrrr.', '..rrr..', '...r...']), note: S(['..www', '..w.w', '..w.w', 'www.w', 'wwwww', '.w.ww']), ask: S(['.www.', 'w..ww', '...ww', '..ww.', '.....', '..ww.']), bang: S(['.yy.', '.yy.', '.yy.', '.yy.', '....', '.yy.']), zzz: S(['www..', '..w..', '.w.ww', 'www.w', '...w.', '...ww']), food: S(['..gg.', '.g...', 'rrrr.', 'rRrrr', 'rrrrr', '.rrr.']) }; },
  pop(c, k) { if (!this.ref[k] || c.hid || c.dead) return; if (this.list.length > 26) this.list.shift(); this.list.push({ c, k, t: 0, life: k === 'heart' ? 1.7 : 1.5, dx: k === 'heart' ? R.range(-7, 7) : R.range(-1, 3), ph: R() * TAU }); },
  tick(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; e.t += dt; if (e.t > e.life || e.c.hid || e.c.dead) this.list.splice(i, 1); } },
  build(b, I) {
    for (const e of this.list) { const c = e.c; if (c.bd !== b || !c.cell) continue; const q = c.cell.P.head, s = c.size || 1; if (!q) continue; proj(c.x + q[0] * s * 0.6, c.h + q[1] * s + 9 + 5 * s, c.z + q[2] * s); if (PR.p <= 0) continue; const u = e.t / e.life; pushInst(I, Math.floor(PR.x + b.fx + PAD + e.dx + Math.sin(e.ph + e.t * 4) * 1.6), Math.floor(PR.y + b.fy + PAD - 2 - u * 13), 0.985, F_NOSNOW | F_NODAP, this.ref[e.k], 0, 0, 0, 0, 1.2, 0, 0, 0, 0, clamp(e.t * 6) * clamp((1 - u) * 3)); }
  },
};
/* 指著某隻動物的小箭頭 */
const ARROW = ['..OOO..', '..OYO..', '..OYO..', 'OOOYOOO', 'OYYYYYO', '.OYYYO.', '..OYO..', '...O...'].flatMap((r, y) => [...r].map((c, x) => [x - 3, y - 7, c])).filter((q) => q[2] !== '.');
/* 向下的小箭頭，(x, y) 是尖端；深色描邊讓它在草地、屋頂和雪地上都看得見 */
function drawArrow(g, x, y, a) { const X = Math.floor(x) + 0.5, Y = Math.floor(y) + 0.5; for (const [i, j, c] of ARROW) if (c === 'O') pp(g, X + i, Y + j, 0.5, 0, 0, 0, 0, 0.16, 0.1, 0.05, a * 0.85); else pp(g, X + i, Y + j, 0.5, 0, 0, 0, 0, 1, 0.97 + j * 0.025, 0.7 + j * 0.06, a); }
/* 被樹幹、石頭或小屋擋住時，浮出一圈淡淡的輪廓，隨時找得到在哪裡 */
function outline(c) {
  const q = c.vl || (c.vl = { n: 0, to: 0, v: 0 }), P = c.cell && c.cell.P; if (--q.n < 0) { q.n = 6; q.to = P && !c.hid && !c.dead && covered(c.x, c.z, c.h, clamp(P.head[1] * c.size / 42, 0.16, 1.3), clamp(c.size * CELL[c.kind][0] / 12, 0.6, 2)) > 0.6 ? 1 : 0; } q.v += (q.to - q.v) * 0.12; if (q.v < 0.04 || !P || c.hid) return;
  const [x0, y0, x1, y1] = P.bb, w = P.w, m0 = P.m; proj(c.px, c.h, c.pz); const X = Math.floor(PR.x + PAD + 0.5) - P.ox, Y = Math.floor(PR.y + PAD + 0.5) - P.oy, a = q.v * (0.62 + 0.14 * Math.sin(World.time * 2.6)); for (let y = Math.max(1, y0); y <= y1 && y < P.h - 1; y++) for (let x = Math.max(1, x0); x <= x1 && x < w - 1; x++) { const i = y * w + x; if (!m0[i]) continue; const edge = !m0[i - 1] || !m0[i + 1] || !m0[i - w] || !m0[i + w]; if (edge) pp(G_TOP, X + x + 0.5, Y + y + 0.5, 0.5, 0, 0, 0, 0, 1, 0.9, 0.66, a); else if ((x + y) % 2) pp(G_TOP, X + x + 0.5, Y + y + 0.5, 0.5, 0, 0, 0, 0, 1, 0.62, 0.4, a * 0.3); }
}
window.animalParticles = () => {
  const t = World.time, w = Room.on ? null : Cam.to, o = Play.who || w;
  // 從動物狀態視窗帶鏡頭過去時，在對方頭上標一個箭頭
  if (w && Cam.toT < 7) { const s = w.size || 1, r = Life.of(w), hd = w.kind !== 'koi' && w.cell && w.cell.P.head, g = hd ? spot3(w.x + hd[0] * s * 0.8, w.h + hd[1] * s + 7 + 5 * s + (r && r.sp === 'deer' && r.s === 'm' ? 10 * s : 0), w.z + hd[2] * s, 40) : spot3(w.x, w.kind === 'koi' ? Pond.H + 5 : 12, w.z, 40); if (g >= 0) drawArrow(g, Q.x, Q.y - Math.abs(Math.sin(t * 5)) * 4, clamp((7 - Cam.toT) * 2)); }
  // 選單正對著的動物、鏡頭正跟著的動物
  if (o && o.kind !== 'koi') outline(o); homeParticles();
};
