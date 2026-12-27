/* ───────── 小屋的繪製 ───────── */
/* 小屋在不在畫面裡（連同影子的餘裕） */
const homeSeen = (m = 60) => { const H = Home; proj(H.cx, 30, H.cz); return PR.p > 0 && Math.abs(PR.x - CAM.xc) < VIEW.half + (70 + m) * PR.p; };
function drawMesh(mesh, prog, U) { useP(prog, U); const P = GLX.progs[prog]; if (P.U.uPart) gl.uniform4fv(P.U.uPart.l, U.parts); gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, mesh.n); gl.bindVertexArray(null); }
const homeTurn = () => ({ uTurn: [Home.cx, Home.cz, Home.C, -Home.S], uPivot: [Home.px, Home.pz] });
/* 斜放的小屋從前到後跨過三個深度帶：每一帶只畫落在裡面的那一段，屋前屋後的草木和動物才擋得對 */
function drawHome(b, LU) {
  if (!Home.mesh || b.z1 < Home.cz - 68 || b.z0 > Home.cz + 68 || !homeSeen()) return; proj(Home.cx, 0, Home.cz); const p = PR.p, my = PR.y + b.fy + PAD; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); BLEND.off();
  drawMesh(Home.mesh, 'mesh', { ...LU, ...homeTurn(), uTz: [b.z0, b.z1], uA: bindT(0, MAIN_ATLAS.tA), uB: bindT(1, MAIN_ATLAS.tB), uBandZ: [b.z0, b.z1 - b.z0, my, 0], uKf: [sunK[0], sunK[1], fogOf(p), mistOf(p)], parts: homeParts() }); gl.disable(gl.DEPTH_TEST);
}
/* 投在草地上的影子 */
function homeShadow(rts, cam0, cam2) { if (!Home.mesh || !homeSeen(260)) return; gl.colorMask(true, false, false, false); BLEND.off(); drawMesh(Home.mesh, 'mshadow', { ...homeTurn(), uRTs: rts, uK: sunK, uCam: cam0, uCam2: cam2, uCam3: cam3(), parts: homeParts() }); gl.colorMask(true, true, true, true); }

/* ── 炊煙與燈光 ── */
const GLOOM = { sunny: 0, dawn: 0.35, sunset: 0.45, overcast: 0.25, windy: 0.1, rain: 0.45, storm: 0.8, rainbow: 0.1, fog: 0.5, snow: 0.45, night: 1, aurora: 1 };
const Smoke = { list: [], t: 0 };
function tickSmoke(dt) {
  const L = Smoke.list, cold = Home.gloom; Smoke.t -= dt * lerp(2.4, 3.6, clamp(cold * 1.4)); if (Smoke.t < 0) { Smoke.t = R.range(0.8, 1.2); const [x, z] = Home.wc(-254 + R.range(-2, 2), -47 + R.range(-1, 1)); L.push({ x, h: 140, z, vx: 0, vz: 0, vh: R.range(12, 16), t: 0, life: R.range(6.5, 9.5), ph: R() * 50, s: R.range(3.8, 5.4) }); }
  for (let i = L.length - 1; i >= 0; i--) { const p = L[i], w = Wind.local(p.x, p.z); p.t += dt; if (p.t > p.life) { L.splice(i, 1); continue; } p.vx = approach(p.vx, w * 46 + n1(World.time * 0.5 + p.ph, 3) * 5, 0.9, dt); p.vz = approach(p.vz, w * 8 + n1(World.time * 0.4 + p.ph, 5) * 4, 0.9, dt); p.vh = approach(p.vh, 8.5 - Math.abs(w) * 3, 0.35, dt); p.x += p.vx * dt; p.h += p.vh * dt; p.z += p.vz * dt; }
}
function homeParticles() {
  if (!Home.mesh || !homeSeen(140)) return; const t = World.time, H = Home, c = Px.wcol, D = H.dx; let g;
  for (const p of Smoke.list) { if ((g = spot3(p.x, p.h, p.z, 40, true)) < 0) continue; const u = p.t / p.life, r = (Math.min(p.s, 1.8 + p.t * 5) + u * 12) * Q.p, a = Math.min(1, p.t * 3.5) * Math.pow(1 - u, 1.1), puff = (x, y, q, b, k) => pp(g, Q.x + x * r, Q.y + y * r, r * q, 7, 0, 0, 0, Math.min(1, c[0] * b + 0.02), Math.min(1, c[1] * b + 0.01), Math.min(1, c[2] * b), a * k); puff(0, 0, 1, 0.62, 0.62); puff(-0.12, -0.14, 0.82, 0.88, 0.8); puff(-0.26, -0.3, 0.5, 1.14, 0.9); } // 一團煙：背光面、本體、受光面
  const k = H.gloom * H.lampI * (0.94 + 0.06 * n1(t * 5, 21)), at = (x, h, z) => { const q = H.wc(x, z); return [q[0], h, q[1]]; }, lamp = (x, h, z, r, a, sq = 0) => { proj(...at(x, h, z)); if (PR.p > 0) pp(G_LIGHT, PR.x + PAD, PR.y + PAD, r * PR.p, sq ? 5 : 1, sq || 0, 0, 1, 1, 0.6, 0.24, a); };
  if (k > 0.03) { // 窗戶照亮窗前的草地，門邊的燈有一圈光暈
    lamp(-262, 0, 16, 62, 0.16 * k, CAM.sq); lamp(-262, 28, -8, 46, 0.07 * k); lamp(D + 22, 32, 6, 46, 0.17 * k); lamp(D + 8, 0, 18, 50, 0.15 * k, CAM.sq);
    if ((g = spot3(...at(-262, 33, -10), 40)) >= 0) pp(g, Q.x, Q.y, 27 * Q.p, 1, 0, 0, 1, 1, 0.62, 0.26, 0.1 * k); if ((g = spot3(...at(D + 22 + H.swing * 6, 37.5, 6), 40)) >= 0) { pp(g, Q.x, Q.y, 12 * Q.p, 1, 0, 0, 1, 1, 0.68, 0.3, 0.26 * k); pp(g, Q.x, Q.y, 4.5 * Q.p, 1, 0, 0, 1, 1, 0.85, 0.5, 0.35 * k); }
  }
  if (H.door > 0.04) { const q = H.door * (0.35 + 0.65 * H.gloom); lamp(D, 0, 18, 46, 0.34 * q, CAM.sq); lamp(D, 26, -6, 34, 0.2 * q); if ((g = spot3(...at(D, 30, -10), 40)) >= 0) pp(g, Q.x, Q.y, 24 * Q.p, 1, 0, 0, 1, 1, 0.7, 0.34, 0.18 * q); }
}
