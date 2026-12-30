import { fbm, noise2, smooth, clamp, lerp } from './rng.js';
import { WORLD, HALF, FLATS, HILLS, RIVER, RIVER_HW, BRIDGES, ROADS, MAP_SEED, DREDGE } from './mapdef.js';

export const TN = 601, CELL = WORLD / (TN - 1);   // 4 m mreža
export const SN = 2048, SCELL = WORLD / SN;       // mreža za barvni sloj

export function catmull(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      // centripetalno umirjen Catmull-Rom (napetost 0.5)
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1].slice(0, 2));
  return out;
}

export function flatDist(f, x, z) { // razdalja izven pravokotnika
  const c = Math.cos(f.a), s = Math.sin(f.a), dx = x - f.x, dz = z - f.z;
  const lx = Math.abs(dx * c - dz * s) - f.hw, lz = Math.abs(dx * s + dz * c) - f.hd;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0));
}

const riverPts = catmull(RIVER, 8);
export { riverPts };
export function riverDist(x, z) {
  let m = 1e9;
  for (let i = 0; i < riverPts.length - 1; i++) {
    const a = riverPts[i], b = riverPts[i + 1];
    if (Math.abs(a[1] - z) > 260) continue;
    const vx = b[0] - a[0], vz = b[1] - a[1];
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    const d = (a[0] + vx * t - x) ** 2 + (a[1] + vz * t - z) ** 2;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
export const onBridge = (x, z, pad = 0) => BRIDGES.find((b) => Math.abs(x - b.x) <= b.hl + pad && Math.abs(z - b.z) <= b.hw + pad);

function baseHeight(x, z) {
  const S = MAP_SEED;
  const wob = (fbm(x / 260 + 5, z / 260 + 9, 3, S) - 0.5) * 0.34;
  // zaobljen kvadrat, da je otok izkoriščen
  const d = Math.pow(Math.pow(Math.abs(x) / 1035, 2.7) + Math.pow(Math.abs(z) / 1060, 2.7), 1 / 2.7) + wob;
  const land = smooth(1.02, 0.84, d);
  let h = 4 + fbm(x / 420, z / 420, 4, S + 50) * 34 - 6 + (fbm(x / 90, z / 90, 3, S + 90) - 0.5) * 9;
  for (const q of HILLS) {
    const r = Math.hypot(x - q.x, z - q.z) / q.r;
    if (r < 1) { const k = (1 - r * r) * (1 - r * r); h += q.h * k * (0.82 + 0.36 * fbm(x / 70, z / 70, 3, S + 130)); }
  }
  h = h * land - (1 - land) * 16;
  if (land > 0.02 && land < 0.98 && h > -2 && h < 3) h = lerp(h, 0.6, 0.25); // plaže
  return h;
}

export function buildTerrain(extraFlats = []) {
  const N = TN, H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = baseHeight(i * CELL - HALF, j * CELL - HALF);
  const applyFlat = (f) => {
    const R = Math.hypot(f.hw, f.hd) + f.b;
    const i0 = Math.max(0, Math.floor((f.x - R + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((f.x + R + HALF) / CELL));
    const j0 = Math.max(0, Math.floor((f.z - R + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((f.z + R + HALF) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = flatDist(f, i * CELL - HALF, j * CELL - HALF);
      if (d < f.b) { const k = j * N + i, t = smooth(f.b, 0, d); H[k] = lerp(H[k], f.h, d <= CELL ? 1 : t); }
    }
  };
  for (const f of FLATS) applyFlat(f);
  for (const f of DREDGE) applyFlat(f);
  // reka
  for (let j = 0; j < N; j++) {
    const z = j * CELL - HALF;
    for (let i = Math.floor((250 + HALF) / CELL); i < Math.ceil((600 + HALF) / CELL); i++) {
      const x = i * CELL - HALF, d = riverDist(x, z), k = j * N + i;
      if (d < 75) { const t = smooth(RIVER_HW - 4, RIVER_HW + 56, d); const bed = d < RIVER_HW ? -3.6 : -3.6 + (d - RIVER_HW) * 0.55; H[k] = Math.min(H[k], lerp(Math.min(bed, H[k]), H[k], t)); }
    }
  }
  const hAt = (x, z) => sample(H, x, z);
  for (const f of extraFlats) { f.h = Math.max(1.6, (hAt(f.x, f.z) * 2 + hAt(f.x + f.hw, f.z) + hAt(f.x - f.hw, f.z) + hAt(f.x, f.z + f.hd) + hAt(f.x, f.z - f.hd)) / 6); applyFlat(f); }

  // ceste: gladek višinski profil in vrez v teren
  const roadD = new Float32Array(N * N).fill(1e9), roadH = new Float32Array(N * N), roadW = new Float32Array(N * N);
  const roads = [];
  const fixedH = (x, z) => { const b = onBridge(x, z, 0.5); if (b) return b.y; return null; };
  for (const r of ROADS) {
    const pts = catmull(r.p, 4), n = pts.length, h = new Float32Array(n);
    for (let i = 0; i < n; i++) h[i] = Math.max(1.8, hAt(pts[i][0], pts[i][1]));
    const fix = pts.map((p) => fixedH(p[0], p[1]));
    // konci ostanejo na višini izravnave
    const h0 = h[0], h1 = h[n - 1];
    for (let it = 0; it < 60; it++) {
      let prev = h[0];
      for (let i = 0; i < n; i++) if (fix[i] !== null) h[i] = fix[i];
      for (let i = 1; i < n - 1; i++) { const cur = h[i]; h[i] = fix[i] !== null ? fix[i] : (prev + cur * 1.2 + h[i + 1]) / 3.2; prev = cur; }
      h[0] = h0; h[n - 1] = h1;
    }
    // omeji naklon, da cesta nikjer ne pade čez skalo
    { const S = r.t === 'a' ? 0.26 : 0.34, dl = pts.map((p, i) => (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) * S : 0)); for (let it = 0; it < 300; it++) { let ch = 0; const f = (i) => { if (fix[i] !== null) return; const hi = Math.min(h[i - 1] + dl[i], h[i + 1] + dl[i + 1]), lo = Math.max(h[i - 1] - dl[i], h[i + 1] - dl[i + 1]), v = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, h[i])); if (Math.abs(v - h[i]) > 0.002) { h[i] = v; ch = 1; } }; for (let i = 1; i < n - 1; i++) f(i); for (let i = n - 2; i > 0; i--) f(i); if (!ch) break; } }
    roads.push({ w: r.w, t: r.t, pts, h });
    for (let i = 0; i < n; i++) {
      const [px, pz] = pts[i], br = onBridge(px, pz, -5);
      if (br) continue;
      const R = r.w / 2 + 20, i0 = Math.max(0, Math.floor((px - R + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((px + R + HALF) / CELL));
      const j0 = Math.max(0, Math.floor((pz - R + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((pz + R + HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
        const x = ii * CELL - HALF, z = j * CELL - HALF, d = Math.hypot(x - px, z - pz), k = j * N + ii;
        if (d < roadD[k]) { roadD[k] = d; roadH[k] = h[i]; roadW[k] = r.w; }
      }
    }
  }
  for (let k = 0; k < N * N; k++) if (roadD[k] < 40) {
    const i = k % N, j = (k / N) | 0, x = i * CELL - HALF, z = j * CELL - HALF;
    if (x > 250 && x < 600 && riverDist(x, z) < RIVER_HW + 9) continue; // struge ne zasuj
    const hw = roadW[k] / 2, t = smooth(hw + 18, hw + 3, roadD[k]);
    H[k] = lerp(H[k], roadH[k], t);
  }
  const T = makeTerrain(H, roads); T.level = applyFlat;
  // ulica s prevelikim naklonom: omeji profil in ga vreži v teren
  T.grade = (pts, w, S) => {
    const n = pts.length, h = pts.map((p) => T.h(p[0], p[1])); let ch = 0; for (let it = 0; it < 200; it++) { let c = 0; for (let i = 1; i < n - 1; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * S, hi = Math.min(h[i - 1], h[i + 1]) + d, lo = Math.max(h[i - 1], h[i + 1]) - d, v = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, h[i])); if (Math.abs(v - h[i]) > 0.01) { h[i] = v; c = 1; if (Math.abs(v - T.h(pts[i][0], pts[i][1])) > 0.15) ch = 1; } } if (!c) break; } if (!ch) return 0;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const R = w / 2 + 11;
    for (let j = Math.max(0, Math.floor((z0 - R + HALF) / CELL)); j <= Math.min(N - 1, Math.ceil((z1 + R + HALF) / CELL)); j++) for (let i = Math.max(0, Math.floor((x0 - R + HALF) / CELL)); i <= Math.min(N - 1, Math.ceil((x1 + R + HALF) / CELL)); i++) { const x = i * CELL - HALF, z = j * CELL - HALF; let b = 1e9, bh = 0; for (let k = 0; k < n - 1; k++) { const [ax, az] = pts[k], vx = pts[k + 1][0] - ax, vz = pts[k + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))), d = Math.hypot(ax + vx * t - x, az + vz * t - z); if (d < b) { b = d; bh = lerp(h[k], h[k + 1], t); } } if (b < R) { const k = j * N + i; H[k] = lerp(H[k], bh, smooth(R, w / 2 + 2, b)); } }
    return 1;
  }; return T;
}

function sample(H, x, z) {
  let u = (x + HALF) / CELL, v = (z + HALF) / CELL;
  if (u < 0) u = 0; else if (u > TN - 1.0001) u = TN - 1.0001;
  if (v < 0) v = 0; else if (v > TN - 1.0001) v = TN - 1.0001;
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * TN + i;
  // enaka trikotna delitev kot mreža za izris: diagonala (1,0)-(0,1)
  const a = H[k], b = H[k + 1], c = H[k + TN], d = H[k + TN + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

function makeTerrain(H, roads) {
  const t = {
    H, roads, N: TN, cell: CELL,
    h: (x, z) => sample(H, x, z),
    normal(x, z, out = { x: 0, y: 1, z: 0 }) {
      const e = 2, hx = sample(H, x - e, z) - sample(H, x + e, z), hz = sample(H, x, z - e) - sample(H, x, z + e);
      const l = Math.hypot(hx, 2 * e, hz); out.x = hx / l; out.y = (2 * e) / l; out.z = hz / l; return out;
    },
    // žarek proti terenu; vrne t ali Infinity
    ray(ox, oy, oz, dx, dy, dz, max) {
      let tPrev = 0, dPrev = oy - sample(H, ox, oz);
      if (dPrev < 0) return 0;
      let t0 = 0;
      while (t0 < max) {
        // korak glede na višino nad terenom (nagib < ~2)
        const st = Math.max(0.6, Math.min(6, dPrev * 0.45));
        t0 = Math.min(max, t0 + st);
        const y = oy + dy * t0, d = y - sample(H, ox + dx * t0, oz + dz * t0);
        if (d < 0) {
          let lo = tPrev, hi = t0;
          for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (oy + dy * m - sample(H, ox + dx * m, oz + dz * m) < 0) hi = m; else lo = m; }
          return hi;
        }
        tPrev = t0; dPrev = d;
        if (dy >= 0 && y > 190) return Infinity;
      }
      return Infinity;
    },
  };
  return t;
}

// Maska tal za barvanje (SDF cest, tlak, polja) - uporablja odjemalec in minimapa
export function buildSplat(terrain, pads) {
  const n = SN, data = new Uint8Array(n * n * 4); // R asfalt sdf, G makadam sdf, B tlak, A polje
  const put = (ch, k, v) => { if (v > data[k + ch]) data[k + ch] = v; };
  const R = 10;
  const seg = (ch, ax, az, bx, bz, hw) => {
    const m = hw + R;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - m + HALF) / SCELL)), i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + m + HALF) / SCELL));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - m + HALF) / SCELL)), j1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + m + HALF) / SCELL));
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * SCELL - HALF, z = (j + 0.5) * SCELL - HALF;
      let t = ((x - ax) * vx + (z - az) * vz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(ax + vx * t - x, az + vz * t - z) - hw; // <0 na cesti
      // 128 = rob; 12.7 enote na meter
      put(ch, (j * n + i) * 4, clamp(Math.round(128 - d * 12.7), 0, 255));
    }
  };
  for (const r of terrain.roads) for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1];
    seg(r.t === 'a' ? 0 : 1, a[0], a[1], b[0], b[1], r.w / 2);
  }
  for (const p of pads) { // {x,z,hw,hd,a,ch,soft}
    const c = Math.cos(p.a), s = Math.sin(p.a), M = Math.hypot(p.hw, p.hd) + 6;
    const i0 = Math.max(0, Math.floor((p.x - M + HALF) / SCELL)), i1 = Math.min(n - 1, Math.ceil((p.x + M + HALF) / SCELL));
    const j0 = Math.max(0, Math.floor((p.z - M + HALF) / SCELL)), j1 = Math.min(n - 1, Math.ceil((p.z + M + HALF) / SCELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * SCELL - HALF - p.x, dz = (j + 0.5) * SCELL - HALF - p.z;
      const lx = Math.abs(dx * c - dz * s) - p.hw, lz = Math.abs(dx * s + dz * c) - p.hd;
      const d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
      put(p.ch, (j * n + i) * 4, clamp(Math.round(128 - d * 25), 0, 255) * (p.v ?? 1) | 0);
    }
  }
  return data;
}
