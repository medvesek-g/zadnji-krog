// Zakrivanje z rastlinjem: koliko metrov listja je med dvema točkama. Boti skozi grme in krošnje ne vidijo.
const C = 8, KEY = (i, j) => (i + 512) * 1024 + j + 512, el = (y, c, h, r) => { const q = (y - c) / h; return q * q < 1 ? r * Math.sqrt(1 - q * q) : 0; };
// polmer listja na višini y (enota = merilo 1); iste mere kot modeli v worldview.js: smreka, hrast, breza, suho drevo, grm
const SHAPE = [(y) => { if (y < 0.7 || y > 11.4) return 0; const f = Math.min(1, Math.max(0, (y - 1.3) / 9.75)); return (Math.pow(1 - f, 0.85) * 2.75 + 0.34) * 0.86; }, (y) => el(y, 5.7, 2.4, 2.9), (y) => el(y, 6.8, 2.9, 1.75), () => 0, (y) => el(y, 0.55, 0.88, 1.02)], RMAX = [2.7, 2.9, 1.75, 0, 1.02], W = [0.8, 0.75, 0.7, 0, 1];
export class Foliage {
  constructor(w) { this.g = new Map(); this.n = 0; const add = (o, k) => { const r = RMAX[k] * o.s; if (!r) return; const q = { x: o.x, y: o.y, z: o.z, s: o.s, k, r, n: 0 }; for (let i = Math.floor((o.x - r) / C); i <= Math.floor((o.x + r) / C); i++) for (let j = Math.floor((o.z - r) / C); j <= Math.floor((o.z + r) / C); j++) { const c = KEY(i, j); let l = this.g.get(c); if (!l) this.g.set(c, (l = [])); l.push(q); } }; for (const t of w.trees) add(t, t.t); for (const b of w.bushes) add(b, 4); }
  // dolžina poti skozi listje (m), utežena z gostoto; ustavi se pri max. Grm, v katerem stoji opazovalec, ne šteje.
  veil(ax, ay, az, bx, by, bz, max = 1.2) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.5) return 0; const ux = dx / L, uz = dz / L, k3 = Math.hypot(L, dy) / L, st = ++this.n; let sum = 0, i = Math.floor(ax / C), j = Math.floor(az / C); const i1 = Math.floor(bx / C), j1 = Math.floor(bz / C), si = ux > 0 ? 1 : -1, sj = uz > 0 ? 1 : -1; let tx = ux ? ((i + (ux > 0 ? 1 : 0)) * C - ax) / ux : 1e9, tz = uz ? ((j + (uz > 0 ? 1 : 0)) * C - az) / uz : 1e9; const ex = ux ? C / Math.abs(ux) : 1e9, ez = uz ? C / Math.abs(uz) : 1e9;
    for (let n = 0; n < 200; n++) {
      const l = this.g.get(KEY(i, j)); if (l) for (const q of l) { if (q.n === st) continue; q.n = st; const px = q.x - ax, pz = q.z - az, t = px * ux + pz * uz; if (px * px + pz * pz < 1 && q.k === 4) continue; const e = Math.abs(px * uz - pz * ux); if (e >= q.r || t < -q.r || t > L + q.r) continue; const tc = Math.min(L, Math.max(0, t)), r = SHAPE[q.k]((ay + (dy * tc) / L - q.y) / q.s) * q.s; if (r <= e) continue; const h = Math.sqrt(r * r - e * e), a = Math.max(0, t - h), b = Math.min(L, t + h); if (b > a) { sum += (b - a) * k3 * W[q.k]; if (sum >= max) return max; } }
      if (i === i1 && j === j1) break; if (tx < tz) { if (tx > L) break; i += si; tx += ex; } else { if (tz > L) break; j += sj; tz += ez; }
    }
    return sum;
  }
}
