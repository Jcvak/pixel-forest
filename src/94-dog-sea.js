/* ───────── 狗狗給海那一側用的介面 ───────── */
Land.pet = {
  sheet: () => [PUP.tA, PUP.tB], upload: () => PUP.upload(), sprites() {
    const L = []; if (!Dog || Room.on) return L; const O = SHORE.OFF, H = SHORE.LIFT, d = Dog; if (d.sea) {
      const T = Terra.at(d.x, d.z), up = Math.max(0, d.base - T.f); L.push({ ref: d.cell.ref, k: d.fk, zd: d.cell.P.zd, face: d.cell.P.smooth ? d.cell.P : null, x: d.px - O, y: d.base + H, z: d.pz, sh: true, foot: d.mode !== 'swim' && T.k !== 2 ? [d.x - O, d.z, 13 + up * 0.1, 0.34 * clamp(1 - up / 40)] : null });
      const q = d.cell.P.head; for (const e of Emote.list) if (e.c === d && q) { const u = e.t / e.life; L.push({ ref: Emote.ref[e.k], x: d.x - O + q[0] * 0.6 + e.dx, y: d.base + H + q[1] + 13 + u * 13, z: d.z + q[2] + 1, flat: true, al: clamp(e.t * 6) * clamp((1 - u) * 3) }); }
    }
    for (const q of d.toys) if (Shore.mode === 'sea' || q.x > shoreEdge(q.z) + 40) L.push({ ref: q.ref, x: q.x - O, y: q.h + H, z: q.z, flat: q.k === 'mark', al: q.al, sh: q.k === 'ball' }); return L;
  },
  /* 游標是不是在狗狗身上 */
  hit(sx, sy) { const d = Dog; if (!d || !d.sea || d.p < 0.3) return false; const P = d.cell.P, r = d.cell.ref, q = petProj(d.px, d.base, d.pz), i = Math.floor((sx - q.x) * d.fk + r.ax), j = Math.floor((sy - q.y) * d.fk + r.ay); for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < P.w && y < P.h && P.A[(y * P.w + x) * 4 + 3]) return true; } return false; },
  tag() { const d = Dog; return { pet: true, thing: d.call, say: d.saying(), x: d.x - SHORE.OFF, y: d.base + SHORE.LIFT + 30, z: d.z, up: 8 }; },
  click() { Play.byKey = false; if (Play.who) Play.close(); else Play.open(Dog); }, busy: () => !!Play.who, close: () => Play.close(),
  /* 點沙灘、海面、棧橋：叫牠過去。回傳有沒有接手 */
  send(sx, sy) { const q = Dog && Range.aim(sx, sy); if (!q) return false; Dog.order(...q); return true; },
};
