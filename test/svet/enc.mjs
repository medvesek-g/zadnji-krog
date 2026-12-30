import { W, over, T, col } from './lib.mjs';
const C = 0.4, H = 1200, N = Math.round(2 * H / C), g = new Uint8Array(N * N); // 1 zid, 2 obiskano
const R = 0.3;
for (let id = 0; id < col.n; id++) { if (col.door[id] >= 0) continue; const p = col.pl[id], o = id * 6, b = col.b; let cx, cz, c = 1, s = 0, hx, hz, circ = col.type[id] === 1;
  if (p < 0) { cx = b[o]; cz = b[o + 1]; hx = hz = b[o + 2]; } else { c = col.pc[p]; s = col.ps[p]; const lx = circ ? b[o] : (b[o] + b[o + 3]) / 2, lz = circ ? b[o + 1] : (b[o + 2] + b[o + 5]) / 2; cx = col.px[p] + lx * c + lz * s; cz = col.pz[p] - lx * s + lz * c; hx = circ ? b[o + 2] : (b[o + 3] - b[o]) / 2; hz = circ ? b[o + 2] : (b[o + 5] - b[o + 2]) / 2; }
  const h = T.h(cx, cz); if (col.wy1[id] < h + 0.5 || col.wy0[id] > h + 1.6) continue; const e = Math.hypot(hx, hz) + R;
  for (let j = Math.floor((cz - e + H) / C); j <= (cz + e + H) / C; j++) for (let i = Math.floor((cx - e + H) / C); i <= (cx + e + H) / C; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const dx = (i + 0.5) * C - H - cx, dz = (j + 0.5) * C - H - cz; if (circ ? Math.hypot(dx, dz) < hx + R : Math.abs(dx * c - dz * s) < hx + R && Math.abs(dx * s + dz * c) < hz + R) g[j * N + i] = 1; } }
const st = new Int32Array(N * N); const fill = (s0, mark) => { let h = 0, t = 0; st[t++] = s0; g[s0] = mark; while (h < t) { const k = st[h++], i = k % N, j = (k / N) | 0; for (const q of [i > 0 ? k - 1 : -1, i < N - 1 ? k + 1 : -1, j > 0 ? k - N : -1, j < N - 1 ? k + N : -1]) if (q >= 0 && g[q] === 0) { g[q] = mark; st[t++] = q; } } return t; };
console.log('dosegljivo', fill(0, 2));
const big = W.placements.filter((p) => p.prefab.big); const res = [];
for (let k = 0; k < N * N; k++) if (g[k] === 0) { const n = fill(k, 3); if (n * C * C < 4) continue; let sx = 0, sz = 0; for (let i = 0; i < n; i++) { sx += st[i] % N; sz += (st[i] / N) | 0; } const x = (sx / n + 0.5) * C - H, z = (sz / n + 0.5) * C - H;
  const q = st[0], qx = (q % N + 0.5) * C - H, qz = (((q / N) | 0) + 0.5) * C - H; let inB = null; for (const p of big) { const dx = qx - p.x, dz = qz - p.z; if (Math.abs(dx * p.c - dz * p.s) < p.prefab.size[0] / 2 && Math.abs(dx * p.s + dz * p.c) < p.prefab.size[1] / 2) { inB = p.type; break; } }
  res.push({ x: +x.toFixed(1), z: +z.toFixed(1), m2: Math.round(n * C * C), inB, p: [+qx.toFixed(1), +qz.toFixed(1)] }); }
const out = res.filter((r) => !r.inB); console.log('zaprtih območij zunaj stavb', out.length, JSON.stringify(out.sort((a, b) => b.m2 - a.m2).slice(0, 15)));
const by = {}; for (const r of res.filter((r) => r.inB)) by[r.inB] = (by[r.inB] || 0) + 1; console.log('v tlorisu stavb', JSON.stringify(by));
