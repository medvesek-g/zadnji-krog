// Gibanje lika: valj proti svetu. Uporabljata ga igralčev odjemalec in boti pri gostitelju.
import { SEA } from './mapdef.js';
import { clamp } from './rng.js';
import { pushVehicle } from './vehicle.js';
export const PR = 0.32, STEP = 0.48, GRAV = 18, JUMP = 5.7;
export const HEIGHT = [1.8, 1.25, 0.62];     // stoje, čepe, leže
export const EYE = [1.64, 1.08, 0.36];
// energija (pijača 40, tablete 60, adrenalin 100): počasi celi in pospeši tek, ves čas dokler traja
export const BOOST = { dec: 0.55, heal: (b) => (b > 80 ? 1.1 : b > 50 ? 0.8 : b > 0 ? 0.5 : 0), run: (b) => (b > 50 ? 1.15 : b > 0 ? 1.1 : 1) };
export const SPEED = { walk: 2.2, run: 4.6, sprint: 6.3, crouch: 3.1, csprint: 4.3, prone: 1.15, swim: 3.0, ads: 2.4, heal: 2.0, knocked: 1.1 };
const SWIM_Y = SEA - 1.25;

export function inWater(W, x, z, y) { return W.terrain.h(x, z) < SEA - 1.25 && y < SEA - 1.0; }

// wx, wz: želena hitrost v svetu. Vrne hitrost pristanka (če je pristal), sicer 0
export function stepChar(W, c, wx, wz, jump, dt) {
  const col = W.col, T = W.terrain, h = HEIGHT[c.stance]; let land = 0;
  if (c.vault) { stepVault(W, c, dt); return 0; }
  const swim = c.water;
  const acc = c.ground || swim ? 1 - Math.exp(-dt * (swim ? 4 : 12)) : 1 - Math.exp(-dt * 1.2);
  c.vx += (wx - c.vx) * acc; c.vz += (wz - c.vz) * acc;
  if (jump && c.ground && !swim) { c.vy = JUMP; c.ground = false; c.y += 0.02; }
  const dist = Math.hypot(c.vx, c.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.24)), sx = (c.vx * dt) / n, sz = (c.vz * dt) / n;
  const stepUp = c.ground || swim ? STEP : 0.22;
  for (let i = 0; i < n; i++) {
    const ox = c.x, oz = c.z; let x = ox + sx, z = oz + sz;
    if (W.vehs) for (const v of W.vehs) { const p = pushVehicle(v, x, z, PR, c.y, c.y + h); if (!p) continue; const d = Math.min(p.d, 0.16); x += p.nx * d; z += p.nz * d; if (!c.human) { const lost = Math.max(0, -(sx * p.nx + sz * p.nz)); x += p.tx * lost; z += p.tz * lost; } } // boti obidejo vozilo
    for (let k = 0; k < 3; k++) { if (!col.pushOut(x, z, PR, c.y + stepUp, c.y + h)) break; x = col._push.x; z = col._push.z; if (k === 2 && col.pushOut(x, z, PR - 0.03, c.y + stepUp, c.y + h)) { const px = x, pz = z; if (!col.pushOut(ox, oz, PR - 0.03, c.y + stepUp, c.y + h)) { x = ox; z = oz; } else { x = px; z = pz; } } } // v ozki reži se da premakniti
    x = clamp(x, -1190, 1190); z = clamp(z, -1190, 1190);
    if (c.ground) {
      const th = T.h(x, z), sup = col.support(x, z, 0.2, c.y + STEP), g = Math.max(th, sup);
      if (th >= sup) { const d = Math.hypot(x - ox, z - oz), dh = th - c.y; if (d > 1e-4 && dh / d > 1.35 && dh > 0.02) { // prestrmo
        const n = T.normal(x, z), l = Math.hypot(n.x, n.z) || 1, ux = -n.x / l, uz = -n.z / l, up = (x - ox) * ux + (z - oz) * uz; x = ox + (x - ox) - ux * up * 1.05; z = oz + (z - oz) - uz * up * 1.05; const t2 = T.h(x, z); if (t2 - c.y > 0.4) { x = ox; z = oz; } } }
      const g2 = Math.max(T.h(x, z), col.support(x, z, 0.2, c.y + STEP));
      if (g2 > c.y + 0.05) { const ce = col.ceiling(x, z, 0.2, g2 + 0.3, g2 + h); if (ce < g2 + h - 0.02) { x = ox; z = oz; c.x = x; c.z = z; continue; } }
      void g; if (g2 < SWIM_Y - 0.03 && c.y < SWIM_Y + 0.6) { c.water = true; c.ground = false; } else if (g2 >= c.y - 0.55) c.y = g2; else if (T.h(x, z) < SEA - 1.25 && c.y < SEA + 0.3) { c.water = true; c.ground = false; } else { c.ground = false; if (c.vy > 0) c.vy = 0; c.vy = Math.min(c.vy, 0); }
    }
    c.x = x; c.z = z;
  }
  const th = T.h(c.x, c.z);
  if (c.water) {
    const g = Math.max(th, col.support(c.x, c.z, 0.2, c.y + 0.9));
    if (g > SWIM_Y + 0.05) { c.water = false; c.ground = true; c.y = Math.max(g, c.y); c.vy = 0; }
    else { c.y += (SWIM_Y - c.y) * Math.min(1, dt * 4); c.vy = 0; c.ground = false; }
    return 0;
  }
  if (!c.ground) {
    c.vy = Math.max(-55, c.vy - GRAV * dt); let y = c.y + c.vy * dt;
    if (c.vy > 0) { const ce = col.ceiling(c.x, c.z, 0.2, c.y + h - 0.1, y + h + 0.05); if (ce < y + h) { y = Math.max(c.y, ce - h - 0.01); c.vy = 0; } }
    const g = Math.max(th, col.support(c.x, c.z, 0.22, c.y + 0.25));
    if (th < SEA - 1.25 && y <= SWIM_Y && g < SWIM_Y) { c.water = true; c.y = Math.min(c.y, SWIM_Y + 0.2); land = 0; c.vy = 0; return 0; }
    if (y <= g) { y = g; land = -c.vy; c.vy = 0; c.ground = true; duck(W, c, y); }
    c.y = y;
  } else if (T.h(c.x, c.z) >= c.y - 0.02) { // drsenje po prestrmem pobočju
    const n = T.normal(c.x, c.z); if (n.y < 0.6) { const k = (0.6 - n.y) * 30 * dt; c.vx += n.x * k * 4; c.vz += n.z * k * 4; }
  }
  if (!(c.x === c.x) || !(c.y === c.y) || !(c.z === c.z)) { c.x = 0; c.z = 0; c.y = T.h(0, 0) + 1; c.vx = c.vy = c.vz = 0; }
  return land;
}

// Preskok ovire / okna v smeri (dx,dz). Nastavi c.vault, če je možen
export function tryVault(W, c, dx, dz) {
  const col = W.col, l = Math.hypot(dx, dz); if (l < 0.01 || c.vault || c.water) return false; dx /= l; dz /= l;
  const probe = [0.45, 0.65, 0.9]; let top = -Infinity, dHit = 0;
  for (const d of probe) { const t = col.support(c.x + dx * d, c.z + dz * d, 0.12, c.y + (c.ground ? 1.75 : 1.3)); if (t > c.y + 0.5 && t > top) { top = t; dHit = d; break; } }
  if (top === -Infinity) return false;
  const qx = c.x + dx * (dHit + 0.12), qz = c.z + dz * (dHit + 0.12);
  const rk = col.type[col.supId] === 3 && top > W.terrain.h(qx, qz) + 0.3 ? 0.4 : 0; // skala se proti sredini še dviga
  if (!col.free(qx, qz, 0.2, top + 0.06 + rk, top + 1.05)) return false; // ni prostora nad oviro
  // kako globoka je ovira?
  let ex = 0, ez = 0, ey = 0, ok = false;
  for (let d = dHit + 0.55; d <= dHit + 1.35; d += 0.2) {
    const x = c.x + dx * d, z = c.z + dz * d, g = Math.max(W.terrain.h(x, z), col.support(x, z, 0.2, top + 0.1 + rk));
    if (g > top - 0.25) { if (d > dHit + 0.7 || g > top + 0.05) { // stopi na vrh
      const y = Math.max(g, top); if (col.free(x, z, PR, y + 0.1 + rk, y + 1.2)) { ex = x; ez = z; ey = y; ok = true; } break; } continue; }
    if (col.free(x, z, PR + 0.02, Math.max(g, top - 1.4) + STEP, top + 1.05)) { ex = x; ez = z; ey = Math.max(g, top - 1.2); ok = true; break; }
  }
  if (!ok) return false;
  c.vault = { t: 0, d: 0.34 + (top - c.y) * 0.24, x0: c.x, y0: c.y, z0: c.z, x1: qx, y1: top + 0.05, z1: qz, x2: ex, y2: ey, z2: ez };
  c.vx = c.vz = c.vy = 0; c.ground = false; if (c.stance === 2) c.stance = 1; return true;
}
// pod nizkim stropom se lik sam skloni
function duck(W, c, y) { if (c.stance === 0 && W.col.ceiling(c.x, c.z, 0.2, y + 1.0, y + HEIGHT[0]) < y + HEIGHT[0] - 0.02) c.stance = 1; }
function stepVault(W, c, dt) {
  const v = c.vault; v.t += dt; const t = Math.min(1, v.t / v.d);
  if (t < 0.55) { const k = t / 0.55, ks = k * k * (3 - 2 * k); c.y = v.y0 + (v.y1 - v.y0) * Math.min(1, ks * 1.15); const kh = k * k; c.x = v.x0 + (v.x1 - v.x0) * kh; c.z = v.z0 + (v.z1 - v.z0) * kh; }
  else { const k = (t - 0.55) / 0.45; c.x = v.x1 + (v.x2 - v.x1) * k; c.z = v.z1 + (v.z2 - v.z1) * k; c.y = v.y1 + (v.y2 - v.y1) * k * k; }
  if (t >= 1) { c.vault = null; c.ground = false; c.vy = -1; duck(W, c, c.y); }
}
export const fallDamage = (v) => (v > 13 ? (v - 13) * 9.5 : 0);

// Hitboxi: vrne {t, part} ali null. part: 0 glava, 1 trup, 2 okončine
// c: {x,y,z,yaw,stance,lean,knocked,veh}
const seg = (ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r, max) => { // žarek proti kapsuli (približek z najbližjima točkama)
  const ux = bx - ax, uy = by - ay, uz = bz - az, wx = ox - ax, wy = oy - ay, wz = oz - az;
  const b = ux * dx + uy * dy + uz * dz, c = ux * ux + uy * uy + uz * uz, d = dx * wx + dy * wy + dz * wz, e = ux * wx + uy * wy + uz * wz, D = c - b * b;
  let s = D > 1e-7 ? clamp((e - b * d) / D, 0, 1) : 0, t = b * s - d; if (t < 0) { t = 0; s = clamp(e / (c || 1), 0, 1); }
  s = clamp((e + b * t) / (c || 1), 0, 1); t = Math.max(0, b * s - d);
  const px = ox + dx * t - ax - ux * s, py = oy + dy * t - ay - uy * s, pz = oz + dz * t - az - uz * s, q = px * px + py * py + pz * pz;
  if (q > r * r) return -1; const tt = Math.max(0, t - Math.sqrt(r * r - q)); return tt <= max ? tt : -1;
};
export function hitChar(c, ox, oy, oz, dx, dy, dz, max) {
  // grob test
  const cx = c.x - ox, cy = c.y + 0.9 - oy, cz = c.z - oz, tm = cx * dx + cy * dy + cz * dz; if (tm < -1.5 || tm > max + 1.5) return null;
  const mx = cx - dx * tm, my = cy - dy * tm, mz = cz - dz * tm; if (mx * mx + my * my + mz * mz > 2.4) return null;
  const f = -Math.sin(c.yaw), g = -Math.cos(c.yaw), rx = -g, rz = f, ln = (c.lean || 0) * 0.32; let best = Infinity, part = -1;
  const test = (p, r, ax, ay, az, bx, by, bz) => { // koordinate: desno, gor, naprej
    const X = (a, b) => c.x + rx * a + f * b, Z = (a, b) => c.z + rz * a + g * b, t = seg(ox, oy, oz, dx, dy, dz, X(ax, az), c.y + ay, Z(ax, az), X(bx, bz), c.y + by, Z(bx, bz), r, max); if (t >= 0 && t < best) { best = t; part = p; } };
  if (c.sit) { test(0, 0.15, 0, 1.18, 0.02, 0, 1.24, 0.02); test(1, 0.24, 0, 0.45, 0, 0, 0.9, 0); test(2, 0.14, 0.12, 0.35, 0.05, 0.12, 0.3, 0.5); test(2, 0.14, -0.12, 0.35, 0.05, -0.12, 0.3, 0.5); }
  else if (c.stance === 2 || c.knocked) { const h = c.knocked ? 0.42 : 0.22; test(0, 0.15, 0, h + 0.18, 0.62, 0, h + 0.2, 0.66); test(1, 0.22, 0, h, 0.35, 0, h, -0.2); test(2, 0.14, 0.12, 0.14, -0.3, 0.16, 0.1, -1.0); test(2, 0.14, -0.12, 0.14, -0.3, -0.16, 0.1, -1.0); }
  else if (c.stance === 1) { test(0, 0.145, ln, 1.12, 0.14, ln, 1.2, 0.15); test(1, 0.23, 0, 0.5, 0, ln * 0.7, 0.92, 0.08); test(2, 0.14, 0.14, 0.42, 0.05, 0.14, 0.1, 0.2); test(2, 0.14, -0.14, 0.42, 0.05, -0.14, 0.1, -0.15); }
  else { test(0, 0.145, ln, 1.62, 0.04, ln, 1.7, 0.05); test(1, 0.235, 0, 0.95, 0, ln * 0.75, 1.36, 0.02); test(2, 0.13, 0.12, 0.85, 0, 0.13, 0.1, 0); test(2, 0.13, -0.12, 0.85, 0, -0.13, 0.1, 0); }
  return part < 0 ? null : { t: best, part };
}

// Let: hitrosti naprej (vf), navzdol (vd) in vstran (vs) v m/s glede na tipke in pogled, podobno kot v PUBG.
// Prosti pad: raven pogled z W nese najdlje, pogled navzdol pomeni strm in hiter padec. Padalo: W z ravnim pogledom najdlje jadra, S zavira, pogled navzdol hitro spušča.
export function flight(chute, pitch, iz) {
  const c = (v, a, b) => Math.max(a, Math.min(b, v));
  if (!chute) { const d = c((-pitch - 0.12) / 1.23, 0, 1), w = iz > 0 ? 1 : iz < 0 ? 0.2 : 0.42; return { vf: w * 33 * (1 + 0.22 * Math.sin(Math.PI * Math.min(1, d * 1.7))) * (1 - 0.93 * d ** 2.2), vd: iz > 0 ? 36 + 30 * d ** 1.25 : iz < 0 ? 33 : 37 + 9 * d, vs: 12 }; }
  const d = c((-pitch - 0.2) / 1.05, 0, 1); return iz > 0 ? { vf: 15.5 + 4.5 * Math.sin(Math.PI * Math.min(1, d * 1.35)) - 7 * d ** 2, vd: 6.4 + 11 * d, vs: 2.5 } : iz < 0 ? { vf: 3 - 1.5 * d, vd: 4.6 + 5.5 * d, vs: 2.5 } : { vf: 10 - 4 * d, vd: 6 + 6 * d, vs: 2.5 };
}
