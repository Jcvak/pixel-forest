/* ───────── 每一步的模擬 ───────── */
function stepMouse(dt) {
  const k = VIEW.k / VIEW.S, dx = (Mouse.x - Mouse.px) * k, dy = (Mouse.y - Mouse.py) * k; Mouse.px = Mouse.x; Mouse.py = Mouse.y; Mouse.sx = Mouse.x * k; Mouse.sy = Mouse.y * k; Mouse.ground = groundAt(Mouse.sx, Mouse.sy);
  if (!Mouse.on) { Mouse.speed = 0; Mouse.vx = Mouse.vy = 0; Mouse.idle = 99; return; }
  if (Mouse.fresh) { Mouse.fresh = false; return; } const mv = Math.hypot(dx, dy); Mouse.idle = mv > 0.4 ? 0 : Mouse.idle + dt; Mouse.vx = approach(Mouse.vx, dx / dt, 14, dt); Mouse.vy = approach(Mouse.vy, dy / dt, 14, dt); Mouse.speed = Math.hypot(Mouse.vx, Mouse.vy);
  const g = Mouse.speed > 40 && Weather.acc.ice < 0.5 && groundAt(Mouse.sx, Mouse.sy, Pond.H); if (g && Pond.e(g[0], g[1]) > 0.03) Pond.drop(g[0], g[1], clamp(Mouse.speed / 900, 0.08, 0.5), 2.6);
}
function stepWorld(dt) {
  World.time += dt; World.fogT += dt * (4 + Math.abs(Wind.now) * 40) * Weather.windDir; World.cloudT = (World.cloudT || 0) + dt * Weather.env.cloudSpd;
  Weather.update(dt); Wind.update(dt); updateHome(dt); World.pushers.length = 0; for (const k of World.kicks) World.pushers.push(k); World.kicks.length = 0;
  stepMouse(dt); updateAnimals(dt); updatePlants(dt); updateParticles(dt); Pond.update(dt, Weather.acc.ice);
}
