// Oblika skal: enotna krogla, prirezana z devetimi ravninami in raztegnjena. Isto obliko uporabljajo slika, trki in streli.
import { rng } from './rng.js';
export const RX = 1.12, RY = 0.82;
export const ROCKS = [0, 1, 2].map((k) => { const n = rng(40 + k); return Array.from({ length: 9 }, () => { const x = n() - 0.5, y = n() - 0.5, z = n() - 0.5, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l, 0.62 + n() * 0.3]; }); });
// polmer v smeri enotnega vektorja (za mrežo)
export const rockR = (k, x, y, z) => { let r = 1; for (const [a, b, c, d] of ROCKS[k]) { const q = x * a + y * b + z * c; if (q > d) r = Math.min(r, d / q); } return r; };
// Vse spodaj je v koordinatah skale (pred raztegom na velikost s): x, z vodoravno, y navzgor.
// Višina vrha nad točko ali -Infinity zunaj skale
export function rockTop(k, x, z) {
  x /= RX; const q = 1 - x * x - z * z; if (q <= 0) return -Infinity; let hi = Math.sqrt(q), lo = -hi;
  for (const [a, b, c, d] of ROCKS[k]) { const v = d - a * x - c * z; if (b > 1e-6) hi = Math.min(hi, v / b); else if (b < -1e-6) lo = Math.max(lo, v / b); else if (v < 0) return -Infinity; }
  return hi < lo ? -Infinity : hi * RY;
}
// Vodoraven doseg od osi v smeri (ux, uz) na višini y (0, če je tam ni)
export function rockReach(k, ux, uz, y) {
  ux /= RX; y /= RY; const C = 1 - y * y; if (C <= 0) return 0; let t1 = Math.sqrt(C / (ux * ux + uz * uz)), t0 = 0;
  for (const [a, b, c, d] of ROCKS[k]) { const e = a * ux + c * uz, v = d - b * y; if (e > 1e-9) t1 = Math.min(t1, v / e); else if (e < -1e-9) t0 = Math.max(t0, v / e); else if (v < 0) return 0; }
  return t1 > t0 ? t1 : 0;
}
// največji vodoravni polmer in najvišji vrh vsake oblike
export const ROCK_MAX = ROCKS.map((_, k) => { let r = 0, h = 0; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a); for (let y = -0.4; y < 0.82; y += 0.05) r = Math.max(r, rockReach(k, u, v, y)); for (let q = 0; q < 1.1; q += 0.05) h = Math.max(h, rockTop(k, u * q, v * q)); } return [r, h + 0.01]; });
