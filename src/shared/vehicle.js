// Arkadna fizika vozil (voznikov odjemalec, boti in prosta vozila pri gostitelju)
import { SEA } from './mapdef.js';
import { clamp } from './rng.js';
export const VTYPES = {
  jeep:  { n: 'Terenec', hw: 0.95, hl: 2.0, h: 1.9, max: 25, acc: 9, steer: 0.55, grip: 11, hp: 1500, seats: [[-0.42, 0.42, 0.05], [0.42, 0.42, 0.05], [-0.42, 0.42, 1.0], [0.42, 0.42, 1.0]], wb: 2.5, wr: 0.4, off: 0.9 },
  sedan: { n: 'Avto', hw: 0.88, hl: 2.1, h: 1.45, max: 31, acc: 10.5, steer: 0.5, grip: 12, hp: 1200, seats: [[-0.4, 0.08, 0.14], [0.4, 0.08, 0.14], [-0.4, 0.08, 0.98], [0.4, 0.08, 0.98]], wb: 2.6, wr: 0.34, off: 0.68 },
  buggy: { n: 'Bugi', hw: 0.9, hl: 1.7, h: 1.6, max: 28, acc: 12, steer: 0.6, grip: 12, hp: 1100, seats: [[-0.36, 0.28, 0.1], [0.36, 0.28, 0.1]], wb: 2.2, wr: 0.42, off: 0.92 },
  moto:  { n: 'Motor', hw: 0.42, hl: 1.05, h: 1.2, max: 34, acc: 14, steer: 0.6, grip: 13, hp: 800, seats: [[0, 0.27, 0.18], [0, 0.35, 0.72]], wb: 1.45, wr: 0.34, off: 0.8, bike: 1 },
  boat:  { n: 'Čoln', hw: 1.15, hl: 2.7, h: 1.3, max: 19, acc: 6, steer: 0.5, grip: 5, hp: 1400, seats: [[0.35, 0.35, 0.3], [-0.45, 0.35, 0.3], [-0.45, 0.35, 1.3], [0.45, 0.35, 1.3]], boat: 1 },
  kolo:  { n: 'Kolo', hw: 0.3, hl: 0.85, h: 1.1, max: 10.5, acc: 5.2, steer: 0.62, grip: 9, hp: 320, seats: [[0, 0.38, 0.2]], wb: 1.06, wr: 0.34, off: 0.82, bike: 1, quiet: 1 },
};
export const VEYE = { jeep: [1.12, -0.06], sedan: [1.13, -0.08], buggy: [1.16, -0.08], moto: [1.1, -0.26], kolo: [1.18, -0.24], boat: [1.3, -0.08] }, WHEEL = [0.8, 0.42, 0.17]; // volan: višina in razdalja od sedeža, polmer
export const VKEYS = Object.keys(VTYPES);
export function newVehicle(id, k, x, y, z, yaw) { return { id, k, x, y, z, yaw, pitch: 0, roll: 0, vx: 0, vy: 0, vz: 0, sp: 0, st: 0, air: false, hp: VTYPES[k].hp, seats: VTYPES[k].seats.map(() => -1), dead: 0, sunk: false, on: false }; }

// inp: {thr:-1..1, steer:-1..1 (levo +), brake:bool}. Vrne silo trka (m/s) ali 0
export function stepVehicle(W, v, inp, dt) {
  const t = VTYPES[v.k], T = W.terrain, col = W.col; let impact = 0;
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = -fz, rz = fx; let fs = v.vx * fx + v.vz * fz, ls = v.vx * rx + v.vz * rz;
  const thr = v.sunk ? 0 : clamp(inp.thr || 0, -1, 1), brake = !!inp.brake;
  v.st += (clamp(inp.steer || 0, -1, 1) - v.st) * Math.min(1, dt * 7);
  if (t.boat) {
    const depth = -T.h(v.x, v.z), ahead = -T.h(v.x + fx * 3 * Math.sign(fs || 1), v.z + fz * 3 * Math.sign(fs || 1)), wet = depth > 0.45;
    const sg = Math.sign(thr) || 1, to = -T.h(v.x + fx * 3 * sg, v.z + fz * 3 * sg), go = to > 0.3 ? 1 : to > depth + 0.05 ? 0.7 : 0; fs += thr * t.acc * (thr > 0 ? 1 - fs / t.max : 0.5) * dt * go * (wet ? 1 : 1.6); fs *= Math.exp(-dt * (wet ? 0.35 : 3)); ls *= Math.exp(-dt * 1.8);
    v.yaw += v.st * t.steer * clamp(fs / 8, -1, 1) * 1.6 * dt; if (ahead < 0.3 && Math.abs(fs) > 1) fs *= Math.exp(-dt * 6);
    const gx = -Math.sin(v.yaw), gz = -Math.cos(v.yaw); v.vx = gx * fs + -gz * ls; v.vz = gz * fs + gx * ls;
    impact = moveBody(W, v, t, dt); const g = T.h(v.x, v.z); v.y += (Math.max(-0.35, g - 0.05) - v.y) * Math.min(1, dt * 5); v.pitch += (clamp(fs * 0.012, -0.1, 0.18) - v.pitch) * dt * 3; v.roll += (-v.st * clamp(fs / 20, -1, 1) * 0.25 - v.roll) * dt * 3; v.sp = v.vx * -Math.sin(v.yaw) + v.vz * -Math.cos(v.yaw);
    v.sunk = false; return impact;
  }
  const road = W.roadDist(v.x, v.z) < 0.6 || W.surfaceHard?.(v.x, v.z), max = t.max * (road ? 1 : t.off);
  if (!v.air) {
    if (thr > 0) fs += fs < 0 ? 22 * dt : thr * t.acc * Math.max(0, 1 - (fs / max) ** 2) * dt; else if (thr < 0) { if (fs > 0.5) fs -= 20 * dt; else fs = Math.max(t.quiet ? -1.6 : -8, fs - (t.quiet ? 3 : 6) * dt); }
    if (!thr) fs *= Math.exp(-dt * 0.35); if (fs > max) fs -= (fs - max) * dt * 1.5; if (brake) { const d = 16 * dt; fs = Math.abs(fs) < d ? 0 : fs - Math.sign(fs) * d; }
    if (!thr && Math.abs(fs) < 0.35) fs = 0;
    fs -= Math.sin(v.pitch) * (t.quiet ? 5 : 9) * dt * (Math.abs(fs) > 0.4 || thr ? 1 : 0); // klanec
    ls *= Math.exp(-dt * (brake ? 2.2 : road ? 9 : 6.5));
    const ang = v.st * t.steer / (1 + Math.abs(fs) * 0.045); let yr = (fs / t.wb) * Math.tan(ang); const lim = t.grip / Math.max(2, Math.abs(fs)) * (brake ? 1.5 : 1); yr = clamp(yr, -lim, lim); v.yaw += yr * dt;
    // zadrži del hitrosti v stari smeri (drsenje)
    const gx = -Math.sin(v.yaw), gz = -Math.cos(v.yaw), ox = fx * fs + rx * ls, oz = fz * fs + rz * ls, nf = ox * gx + oz * gz, nl = ox * -gz + oz * gx; v.vx = gx * nf + -gz * nl; v.vz = gz * nf + gx * nl;
  }
  const y0 = v.y; impact = moveBody(W, v, t, dt);
  // kolesa
  const cx = -Math.sin(v.yaw), cz = -Math.cos(v.yaw), hw = t.bike ? 0.05 : t.hw * 0.8, hl = t.wb / 2, g = (a, b) => { const x = v.x + cx * a + -cz * b, z = v.z + cz * a + cx * b; return Math.max(T.h(x, z), col.support(x, z, 0.15, v.y + 0.75)); };
  const a = g(hl, -hw), b = g(hl, hw), c = g(-hl, -hw), d = g(-hl, hw), gy = Math.max((a + b + c + d) / 4, Math.max(a, b, c, d) - 0.75);
  const tp = Math.atan2((a + b) / 2 - (c + d) / 2, t.wb), tr = t.bike ? clamp(v.st * Math.abs(fs) * 0.03, -0.6, 0.6) : Math.atan2((a + c) / 2 - (b + d) / 2, hw * 2 || 1);
  if (v.air) { v.vy -= 16 * dt; v.y += v.vy * dt; if (v.y <= gy) { if (v.vy < -11) impact = Math.max(impact, -v.vy - 4); v.y = gy; v.air = false; v.vy = 0; } }
  else {
    const climb = (gy - y0) / dt; if (gy < y0 - 0.12 && v.vy - climb > 3.5 && Math.abs(fs) > 6) { v.air = true; v.y = y0 + v.vy * dt; }
    else if (gy < y0 - 0.9) { v.air = true; v.vy = 0; } else { v.vy += (clamp(climb, -9, 9) - v.vy) * Math.min(1, dt * 12); v.y += (gy - v.y) * Math.min(1, dt * 18); if (v.y < gy - 0.3) v.y = gy - 0.3; }
  }
  const k = Math.min(1, dt * (v.air ? 1 : 9)); v.pitch += (clamp(tp, -0.8, 0.8) - v.pitch) * k; v.roll += (clamp(tr, -0.7, 0.7) - v.roll) * k;
  v.sunk = T.h(v.x, v.z) < SEA - 0.9 && v.y < SEA - 0.55; if (v.sunk) { v.vx *= 1 - dt * 3; v.vz *= 1 - dt * 3; }
  v.sp = v.vx * -Math.sin(v.yaw) + v.vz * -Math.cos(v.yaw);
  if (!(v.x === v.x && v.y === v.y && v.yaw === v.yaw)) { v.x = v.x || 0; v.z = v.z || 0; v.y = T.h(v.x, v.z); v.vx = v.vy = v.vz = 0; v.yaw = v.yaw || 0; v.pitch = v.roll = 0; }
  return impact;
}
function moveBody(W, v, t, dt) {
  const col = W.col, dist = Math.hypot(v.vx, v.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.35)); let imp = 0; const r = t.hw * 0.92, off = t.hl - r;
  for (let i = 0; i < n; i++) {
    let x = v.x + (v.vx * dt) / n, z = v.z + (v.vz * dt) / n; const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    for (const o of t.bike ? [0.45, -0.45] : [off, 0, -off]) {
      const px = x + fx * o, pz = z + fz * o; if (!col.pushOut(px, pz, r, v.y + (t.boat ? 0.3 : 0.62), v.y + t.h)) continue;
      const ex = col._push.x - px, ez = col._push.z - pz, l = Math.hypot(ex, ez); if (l < 1e-5) continue; x += ex; z += ez; const nx = ex / l, nz = ez / l, vn = v.vx * nx + v.vz * nz;
      if (vn < 0) { imp = Math.max(imp, -vn); v.vx -= nx * vn * 1.25; v.vz -= nz * vn * 1.25; if (o) v.yaw += clamp((fx * nz - fz * nx) * Math.sign(o) * -vn * 0.012, -0.05, 0.05); }
    }
    if (W.vehs) for (const w of W.vehs) { if (w === v || w.id === v.id || Math.abs(w.x - x) > 5.5 || Math.abs(w.z - z) > 5.5) continue; for (const o of t.bike ? [0.45, -0.45] : [off, 0, -off]) { const p = pushVehicle(w, x + fx * o, z + fz * o, r, v.y + 0.3, v.y + t.h); if (!p) continue; const d = Math.min(p.d, 0.4); x += p.nx * d; z += p.nz * d; const vn = v.vx * p.nx + v.vz * p.nz; if (vn < 0) { imp = Math.max(imp, -vn); v.vx -= p.nx * vn * 1.2; v.vz -= p.nz * vn * 1.2; } } }
    v.x = clamp(x, -1190, 1190); v.z = clamp(z, -1190, 1190);
  }
  return imp;
}
export function seatPos(v, i, out = {}) { const s = VTYPES[v.k].seats[i] || VTYPES[v.k].seats[0], c = Math.cos(v.yaw), n = Math.sin(v.yaw); out.x = v.x + s[0] * c + s[2] * n; out.z = v.z - s[0] * n + s[2] * c; out.y = v.y + s[1] + Math.sin(v.pitch) * -s[2]; return out; }
// izriv kroga iz tlorisa vozila; vrne {x,z,nx,nz,tx,tz} ali null
const _pv = { x: 0, z: 0, nx: 0, nz: 0, tx: 0, tz: 0 };
export function pushVehicle(v, x, z, r, y0, y1) {
  const t = VTYPES[v.k]; if (Math.abs(x - v.x) > 4.2 || Math.abs(z - v.z) > 4.2 || y0 > v.y + t.h * 0.72 || y1 < v.y + 0.15) return null;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), dx = x - v.x, dz = z - v.z, lx = dx * c - dz * s, lz = dx * s + dz * c, ox = t.hw + r - Math.abs(lx), oz = t.hl + r - Math.abs(lz); if (ox <= 0 || oz <= 0) return null;
  let nx = 0, nz = 0, d; if (ox < oz) { nx = Math.sign(lx) || 1; d = ox; } else { nz = Math.sign(lz) || 1; d = oz; } const tx = nz ? Math.sign(lx) || 1 : 0, tz = nx ? Math.sign(lz) || 1 : 0;
  _pv.nx = nx * c + nz * s; _pv.nz = -nx * s + nz * c; _pv.tx = tx * c + tz * s; _pv.tz = -tx * s + tz * c; _pv.x = x + _pv.nx * d; _pv.z = z + _pv.nz * d; _pv.d = d; return _pv;
}
export function rayVehicle(v, ox, oy, oz, dx, dy, dz, max) { // OBB (samo yaw)
  const t = VTYPES[v.k], c = Math.cos(v.yaw), s = Math.sin(v.yaw), ax = ox - v.x, az = oz - v.z, lx = ax * c - az * s, lz = ax * s + az * c, vx = dx * c - dz * s, vz = dx * s + dz * c, ly = oy - v.y; let t0 = 0, t1 = max;
  for (const [o, d, lo, hi] of [[lx, vx, -t.hw, t.hw], [ly, dy, 0.25, t.h * 0.62], [lz, vz, -t.hl, t.hl]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return -1; continue; } let a = (lo - o) / d, b = (hi - o) / d; if (a > b) { const m = a; a = b; b = m; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  return t0;
}
