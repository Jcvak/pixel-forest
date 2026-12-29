/* ───────── 場景：決定每一次要畫哪些東西 ───────── */
const World = { time: 0, cloudT: 0, windMul: 1, waveMul: 1 };
const Later = []; const later = (s, fn) => Later.push({ t: World.time + s, fn });
const Palms = [...PALM_AT.map(([x, z], i) => [x, z, i]), ...GROVE].map(([x, z, i], n) => ({ x, z, i, n, shake: 0, wind: 0, t: n * 3.7, M: null }));
/* 潛得夠深或離得夠遠就看不到椰子樹，不用算 */
function stepPalms(dt) { for (const p of Palms) { p.on = CAM.dep < 130 && Math.abs(p.x - CAM.px) < 760; if (!p.on) continue; const mo = Models['palm' + p.i]; p.wind = approach(p.wind, Weather.now * (0.9 + 0.2 * n1(World.time * 0.7 + p.n * 9, 6)), 2.2, dt); p.shake = Math.max(0, p.shake - dt * 0.9); p.t += dt; p.y = Sea.top(p.x, p.z); p.M ??= new Float32Array(mo.nb * 12); mo.pose(mo, p); solve(mo, 0, 0, 0, 1, p.M, 0); } }
const Scene = {
  prepare() { Glow.begin(); Herd.begin(); for (const p of Palms) if (p.on) { const mo = Models['palm' + p.i], b = Herd.push(mo, p.x, p.y, p.z, 200 + p.n); if (b >= 0) Herd.M.set(p.M, b * 12); } Life.push(); Extras.push(); Pet.prepare(); shine(); Herd.upload(); Fx.upload(); FRAME.d[FRAME.o.uWatQ + 3] = Glow.fill(); },
  shadow() { drawTerrain(60, -340); drawProps(80, -300); Herd.draw(2); Pet.shadow(); },
  span() { const C = CAM; return [C.e > 0 ? 40 : C.y + 330, C.e > 0.02 ? -760 : C.y - 420]; },
  sea() { const [a, b] = this.span(); drawTerrain(a, b); drawProps(Math.min(a, 2), b); Herd.draw(0); Pet.draw(0); drawSnow(); Fx.draw(); },
  air(mirror) { drawTerrain(60, -14); drawProps(80, -3); Herd.draw(mirror ? 2 : 0); Pet.draw(mirror ? 2 : 0); Fx.draw(); },
  overlay(airOn) { Fx.puffs(airOn); if (airOn) { drawRain(); drawFlakes(); } Glow.draw(); },
};
/* 櫛水母身體周圍淡淡的光暈 */
function shine() { if (CAM.dep > 200) for (const f of Life.by.comb) if (f.ok && !f.dead) Glow.add(f.x, f.y, f.z, 24, [0.4 + 0.3 * Math.sin(f.t), 0.6, 0.9], 0.26); }
/* 大魚游過時把附近的海草推開 */
function shove() { Props.np = 0; Props.push.fill(0); for (const f of Life.list) if (f.ok && !f.dead && f.S.r > 12 && f.y < 0 && Sea.dist(f.x, f.y, f.z) < f.S.r * f.sc + 16) { pushAway(f.x, f.y, f.z, f.S.r * f.sc * 0.8 + 12); if (Props.np > 6) break; } if (Poke.t > 0) pushAway(Poke.x, Poke.y, Poke.z, 34); }
function stepWorld(dt) { World.time += dt; aimFish(dt); Weather.update(dt); World.cloudT += dt * Weather.env.cloudSpd * 0.02; Waves.tick(dt); stepClouds(dt); stepPalms(dt); for (let i = 0; i < Later.length; i++) if (Later[i].t <= World.time) { const [q] = Later.splice(i--, 1); q.fn(); } Director.step(dt); Gate.step(dt); Shoals.step(dt); Life.step(dt); Extras.step(dt); Fx.step(dt); Shake.step(dt); shove(); }
