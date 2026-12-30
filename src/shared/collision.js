// Trki: zasukane škatle in valji v mreži 8 m; žarki, krogi, podpora
import { HALF, WORLD } from './mapdef.js';
import { MATS, MAT_IDS } from './prefabs.js';
export const GC = 8, GN = WORLD / GC;
const SURF = MAT_IDS.map((k) => MATS[k][2]);
export const surfaceOf = (m) => SURF[m] || 'stone';

export class Collision {
  constructor(W) {
    this.W = W; this.T = W.terrain; this.doorOpen = new Uint8Array(W.doors.length);
    let n = 0; for (const p of W.placements) n += p.prefab.boxes.length + p.prefab.cyls.length + p.prefab.doors.length; n += W.trees.length + W.rocks.length;
    this.n = 0; this.type = new Uint8Array(n); // 0 škatla, 1 valj, 2 vrata
    this.b = new Float32Array(n * 6); this.wy0 = new Float32Array(n); this.wy1 = new Float32Array(n); this.pl = new Int32Array(n); this.mat = new Uint8Array(n); this.see = new Uint8Array(n); this.door = new Int32Array(n).fill(-1);
    const P = W.placements, m = P.length; this.px = new Float64Array(m); this.pz = new Float64Array(m); this.pc = new Float64Array(m); this.ps = new Float64Array(m);
    P.forEach((p, i) => { this.px[i] = p.x; this.pz[i] = p.z; this.pc[i] = p.c; this.ps[i] = p.s; });
    const cells = Array.from({ length: GN * GN }, () => null);
    const reg = (id, x0, z0, x1, z1) => {
      const i0 = Math.max(0, Math.floor((x0 + HALF) / GC)), i1 = Math.min(GN - 1, Math.floor((x1 + HALF) / GC)), j0 = Math.max(0, Math.floor((z0 + HALF) / GC)), j1 = Math.min(GN - 1, Math.floor((z1 + HALF) / GC));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * GN + i; (cells[k] || (cells[k] = [])).push(id); }
    };
    const regBox = (id, p, b) => { // tesnejša registracija: celica mora sekati zasukan pravokotnik
      const cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, hx = (b[3] - b[0]) / 2, hz = (b[5] - b[2]) / 2, wx = p.x + cx * p.c + cz * p.s, wz = p.z - cx * p.s + cz * p.c, ac = Math.abs(p.c), as = Math.abs(p.s), ex = hx * ac + hz * as, ez = hx * as + hz * ac;
      const i0 = Math.max(0, Math.floor((wx - ex + HALF) / GC)), i1 = Math.min(GN - 1, Math.floor((wx + ex + HALF) / GC)), j0 = Math.max(0, Math.floor((wz - ez + HALF) / GC)), j1 = Math.min(GN - 1, Math.floor((wz + ez + HALF) / GC)), hr = GC / 2 * (ac + as) + 0.01;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5) * GC - HALF - wx, dz = (j + 0.5) * GC - HALF - wz, lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
        if (Math.abs(lx) > hx + hr || Math.abs(lz) > hz + hr) continue; const k = j * GN + i; (cells[k] || (cells[k] = [])).push(id);
      }
    };
    const add = (type, b, y, pl, mat, see) => { const i = this.n++; this.type[i] = type; for (let k = 0; k < 6; k++) this.b[i * 6 + k] = b[k]; this.wy0[i] = y + (type === 1 ? b[3] : b[1]); this.wy1[i] = y + b[4]; this.pl[i] = pl; this.mat[i] = mat; this.see[i] = see || 0; return i; };
    P.forEach((p, pi) => {
      for (const b of p.prefab.boxes) regBox(add(0, b, p.y, pi, b[6], b[7]), p, b);
      for (const c of p.prefab.cyls) { const i = add(1, [c[0], c[1], c[2], c[3], c[4], 0], p.y, pi, c[5], 0), x = p.x + c[0] * p.c + c[1] * p.s, z = p.z - c[0] * p.s + c[1] * p.c; reg(i, x - c[2], z - c[2], x + c[2], z + c[2]); }
      p.prefab.doors.forEach((d, di) => { const t = 0.05, b = d.axis === 'x' ? [d.p - d.w / 2, d.y, d.c - t, d.p + d.w / 2, d.y + d.h, d.c + t] : [d.c - t, d.y, d.p - d.w / 2, d.c + t, d.y + d.h, d.p + d.w / 2]; const i = add(0, b, p.y, pi, MAT_IDS.indexOf('wood'), 0); this.door[i] = p.door0 + di; regBox(i, p, b); });
    });
    // drevesa in skale: valji v svetovnih koordinatah (pl = -1)
    this.treeBase = this.n;
    W.trees.forEach((t) => { const r = (t.t === 0 ? 0.26 : t.t === 1 ? 0.32 : 0.2) * t.s; const i = add(1, [t.x, t.z, r, 0, (t.t === 3 ? 4 : 6) * t.s, 0], t.y, -1, MAT_IDS.indexOf('darkwood'), 0); reg(i, t.x - r, t.z - r, t.x + r, t.z + r); });
    this.rockBase = this.n;
    W.rocks.forEach((t) => { const r = 0.82 * t.s; const i = add(1, [t.x, t.z, r, -0.5, 0.92 * t.s, 0], t.y, -1, MAT_IDS.indexOf('stone'), 0); reg(i, t.x - r, t.z - r, t.x + r, t.z + r); });
    // stisnjena mreža
    this.start = new Int32Array(GN * GN + 1); let tot = 0; for (let k = 0; k < GN * GN; k++) { this.start[k] = tot; if (cells[k]) tot += cells[k].length; } this.start[GN * GN] = tot;
    this.items = new Int32Array(tot); let o = 0; for (let k = 0; k < GN * GN; k++) if (cells[k]) for (const v of cells[k]) this.items[o++] = v;
    this.stamp = new Int32Array(n); this.tick = 1; this.hit = { t: 0, nx: 0, ny: 0, nz: 0, id: -1, kind: 0, mat: 0 };
    this._push = { x: 0, z: 0, hit: false };
  }
  setDoor(id, open) { this.doorOpen[id] = open ? 1 : 0; }

  // Izrini valj (x,z,r) višine [y0,y1] iz trdnih teles. Vrne true ob dotiku; rezultat v this._push
  pushOut(x, z, r, y0, y1) {
    const o = this._push; o.hit = false; const { b, wy0, wy1, pl, type, door, doorOpen, items, start } = this;
    const i0 = Math.max(0, Math.floor((x - r + HALF) / GC)), i1 = Math.min(GN - 1, Math.floor((x + r + HALF) / GC)), j0 = Math.max(0, Math.floor((z - r + HALF) / GC)), j1 = Math.min(GN - 1, Math.floor((z + r + HALF) / GC));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * GN + i;
      for (let q = start[k]; q < start[k + 1]; q++) {
        const id = items[q]; if (wy1[id] <= y0 || wy0[id] >= y1) continue; const di = door[id]; if (di >= 0 && doorOpen[di]) continue;
        const p = pl[id], o6 = id * 6;
        if (p < 0) { const dx = x - b[o6], dz = z - b[o6 + 1], R = r + b[o6 + 2], d2 = dx * dx + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4; x = b[o6] + (dx / d) * R; z = b[o6 + 1] + (dz / d) * R; o.hit = true; } continue; }
        const c = this.pc[p], s = this.ps[p], dx = x - this.px[p], dz = z - this.pz[p]; let lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (type[id] === 1) { const ex = lx - b[o6], ez = lz - b[o6 + 1], R = r + b[o6 + 2], d2 = ex * ex + ez * ez; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 1e-4; lx = b[o6] + (ex / d) * R; lz = b[o6 + 1] + (ez / d) * R; }
        else {
          const ax = b[o6], az = b[o6 + 2], bx = b[o6 + 3], bz = b[o6 + 5]; if (lx <= ax - r || lx >= bx + r || lz <= az - r || lz >= bz + r) continue;
          const qx = lx < ax ? ax : lx > bx ? bx : lx, qz = lz < az ? az : lz > bz ? bz : lz, ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez;
          if (d2 > 1e-9) { if (d2 >= r * r) continue; const d = Math.sqrt(d2); lx = qx + (ex / d) * r; lz = qz + (ez / d) * r; }
          else { const a = lx - ax, e = bx - lx, f = lz - az, g = bz - lz, m = Math.min(a, e, f, g); if (m === a) lx = ax - r; else if (m === e) lx = bx + r; else if (m === f) lz = az - r; else lz = bz + r; }
        }
        x = this.px[p] + lx * c + lz * s; z = this.pz[p] - lx * s + lz * c; o.hit = true;
      }
    }
    o.x = x; o.z = z; return o.hit;
  }
  // Najvišji vrh pod krogom, ki ne presega yMax. -Infinity če ni
  support(x, z, r, yMax) {
    let best = -Infinity; const { b, wy1, pl, type, door, items, start } = this;
    const i0 = Math.max(0, Math.floor((x - r + HALF) / GC)), i1 = Math.min(GN - 1, Math.floor((x + r + HALF) / GC)), j0 = Math.max(0, Math.floor((z - r + HALF) / GC)), j1 = Math.min(GN - 1, Math.floor((z + r + HALF) / GC));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * GN + i; for (let q = start[k]; q < start[k + 1]; q++) { const id = items[q], t = wy1[id]; if (t > yMax || t <= best || door[id] >= 0) continue; if (this._over(id, x, z, r)) { best = t; this.supId = id; } } }
    return best;
  }
  _over(id, x, z, r) {
    const { b, pl, type } = this, p = pl[id], o6 = id * 6;
    if (p < 0) { const dx = x - b[o6], dz = z - b[o6 + 1], R = r + b[o6 + 2]; return dx * dx + dz * dz < R * R; }
    const c = this.pc[p], s = this.ps[p], dx = x - this.px[p], dz = z - this.pz[p], lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (type[id] === 1) { const ex = lx - b[o6], ez = lz - b[o6 + 1], R = r + b[o6 + 2]; return ex * ex + ez * ez < R * R; }
    const ex = lx < b[o6] ? b[o6] - lx : lx > b[o6 + 3] ? lx - b[o6 + 3] : 0, ez = lz < b[o6 + 2] ? b[o6 + 2] - lz : lz > b[o6 + 5] ? lz - b[o6 + 5] : 0; return ex * ex + ez * ez < r * r || (ex === 0 && ez === 0);
  }
  // Najnižja spodnja stran nad yMin
  ceiling(x, z, r, yMin, yMax) {
    let best = yMax; const { wy0, wy1, door, items, start } = this;
    const i0 = Math.max(0, Math.floor((x - r + HALF) / GC)), i1 = Math.min(GN - 1, Math.floor((x + r + HALF) / GC)), j0 = Math.max(0, Math.floor((z - r + HALF) / GC)), j1 = Math.min(GN - 1, Math.floor((z + r + HALF) / GC));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * GN + i; for (let q = start[k]; q < start[k + 1]; q++) { const id = items[q]; if (wy1[id] <= yMin || wy0[id] >= best || door[id] >= 0) continue; if (this._over(id, x, z, r)) best = Math.max(yMin, wy0[id]); } }
    return best;
  }
  free(x, z, r, y0, y1) { return !this.pushOut(x, z, r, y0, y1); }
  groundAt(x, z, r, yMax) { return Math.max(this.T.h(x, z), this.support(x, z, r, yMax)); }

  // Žarek proti svetu. smer normirana. Vrne this.hit ali null. bullets: ignoriraj prosojne (ograje)
  ray(ox, oy, oz, dx, dy, dz, max, bullets = true, terrain = true) {
    const h = this.hit; let best = max, id = -1, bn = 0; const st = ++this.tick, { b, wy0, wy1, pl, type, door, doorOpen, items, start, stamp, see } = this;
    let kind = 0;
    if (terrain) { const t = this.T.ray(ox, oy, oz, dx, dy, dz, max); if (t < best) { best = t; kind = 1; } }
    // DDA po mreži
    let i = Math.floor((ox + HALF) / GC), j = Math.floor((oz + HALF) / GC); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? GC / Math.abs(dx) : Infinity, tdz = dz !== 0 ? GC / Math.abs(dz) : Infinity;
    let tx = dx !== 0 ? ((dx > 0 ? (i + 1) * GC : i * GC) - HALF - ox) / dx : Infinity, tz = dz !== 0 ? ((dz > 0 ? (j + 1) * GC : j * GC) - HALF - oz) / dz : Infinity, tc = 0;
    let lnx = 0, lny = 0, lnz = 0;
    while (tc <= best) {
      if (i >= 0 && j >= 0 && i < GN && j < GN) {
        const k = j * GN + i, tEnd = Math.min(tx, tz, best), ya = oy + dy * tc, yb = oy + dy * tEnd, ylo = Math.min(ya, yb) - 0.01, yhi = Math.max(ya, yb) + 0.01;
        for (let q = start[k]; q < start[k + 1]; q++) {
          const e = items[q]; if (stamp[e] === st) continue; if (wy1[e] < ylo || wy0[e] > yhi) continue; stamp[e] = st; if (bullets && see[e]) continue; const dd = door[e]; if (dd >= 0 && doorOpen[dd]) continue;
          const p = pl[e], o6 = e * 6; let lx, lz, lvx, lvz, c = 1, s = 0;
          if (p < 0) { lx = ox; lz = oz; lvx = dx; lvz = dz; } else { c = this.pc[p]; s = this.ps[p]; const ax = ox - this.px[p], az = oz - this.pz[p]; lx = ax * c - az * s; lz = ax * s + az * c; lvx = dx * c - dz * s; lvz = dx * s + dz * c; }
          if (type[e] === 1) {
            const ex = lx - b[o6], ez = lz - b[o6 + 1], R = b[o6 + 2], A = lvx * lvx + lvz * lvz, B = ex * lvx + ez * lvz, C = ex * ex + ez * ez - R * R, y0 = wy0[e], y1 = wy1[e];
            if (A > 1e-9) { const D = B * B - A * C; if (D > 0) { const t = (-B - Math.sqrt(D)) / A, y = oy + dy * t; if (t > 1e-4 && t < best && y > y0 && y < y1) { best = t; id = e; kind = 2; const nx = (ex + lvx * t) / R, nz = (ez + lvz * t) / R; lnx = nx * c + nz * s; lnz = -nx * s + nz * c; lny = 0; } } }
            if (dy < 0) { const t = (y1 - oy) / dy; if (t > 1e-4 && t < best) { const qx = ex + lvx * t, qz = ez + lvz * t; if (qx * qx + qz * qz < R * R) { best = t; id = e; kind = 2; lnx = 0; lny = 1; lnz = 0; } } }
            continue;
          }
          let t0 = -Infinity, t1 = Infinity, ax = -1, sg = 0, a, d;
          if (lvx !== 0) { a = (b[o6] - lx) / lvx; d = (b[o6 + 3] - lx) / lvx; if (a > d) { const m = a; a = d; d = m; } if (a > t0) { t0 = a; ax = 0; sg = lvx > 0 ? -1 : 1; } if (d < t1) t1 = d; } else if (lx < b[o6] || lx > b[o6 + 3]) continue;
          if (lvz !== 0) { a = (b[o6 + 2] - lz) / lvz; d = (b[o6 + 5] - lz) / lvz; if (a > d) { const m = a; a = d; d = m; } if (a > t0) { t0 = a; ax = 2; sg = lvz > 0 ? -1 : 1; } if (d < t1) t1 = d; } else if (lz < b[o6 + 2] || lz > b[o6 + 5]) continue;
          if (dy !== 0) { a = (wy0[e] - oy) / dy; d = (wy1[e] - oy) / dy; if (a > d) { const m = a; a = d; d = m; } if (a > t0) { t0 = a; ax = 1; sg = dy > 0 ? -1 : 1; } if (d < t1) t1 = d; } else if (oy < wy0[e] || oy > wy1[e]) continue;
          if (t0 <= t1 && t0 > 1e-4 && t0 < best) { best = t0; id = e; kind = 2; if (ax === 0) { lnx = sg * c; lnz = -sg * s; lny = 0; } else if (ax === 2) { lnx = sg * s; lnz = sg * c; lny = 0; } else { lnx = 0; lnz = 0; lny = sg; } }
        }
      } else if ((i < 0 && si < 0) || (j < 0 && sj < 0) || (i >= GN && si > 0) || (j >= GN && sj > 0)) break;
      if (tx < tz) { tc = tx; tx += tdx; i += si; } else { tc = tz; tz += tdz; j += sj; }
      if (tc === Infinity) break;
    }
    void bn; if (kind === 0) return null;
    h.t = best; h.kind = kind; h.id = id;
    if (kind === 1) { const n = this.T.normal(ox + dx * best, oz + dz * best); h.nx = n.x; h.ny = n.y; h.nz = n.z; h.mat = -1; h.door = -1; } else { h.nx = lnx; h.ny = lny; h.nz = lnz; h.mat = this.mat[id]; h.door = door[id]; }
    return h;
  }
  // Prosta vidna črta med točkama
  los(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 0.01) return true; return !this.ray(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05); }
}
