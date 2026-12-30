// Let in odboj bomb - enak izračun pri gostitelju in odjemalcih
export function stepGrenade(W, g, dt) {
  let hit = false; g.acc = (g.acc || 0) + dt; const h = 1 / 60;
  while (g.acc >= h) {
    g.acc -= h; if (g.rest) continue; g.vy -= 12 * h; const sp = Math.hypot(g.vx, g.vy, g.vz); if (sp < 0.01) { g.rest = true; continue; } const L = sp * h, r = W.col.ray(g.x, g.y, g.z, g.vx / sp, g.vy / sp, g.vz / sp, L + 0.06, false);
    if (r) { hit = true; const d = Math.max(0, r.t - 0.06); g.x += (g.vx / sp) * d; g.y += (g.vy / sp) * d; g.z += (g.vz / sp) * d; const vn = g.vx * r.nx + g.vy * r.ny + g.vz * r.nz, e = 1.38; g.vx = (g.vx - r.nx * vn * e) * 0.66; g.vy = (g.vy - r.ny * vn * e) * 0.66; g.vz = (g.vz - r.nz * vn * e) * 0.66; if (r.ny > 0.6 && Math.hypot(g.vx, g.vy, g.vz) < 0.9) g.rest = true; }
    else { g.x += g.vx * h; g.y += g.vy * h; g.z += g.vz * h; } if (g.y < -1.2) { g.y = -1.2; g.rest = true; }
  }
  return hit;
}
