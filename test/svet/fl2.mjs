import { W, over, T, col } from './lib.mjs';
const P = W.placements, res = {};
for (const p of P) { if (p.prefab.big || p.prefab.deck) continue; const pts = []; let low = 9;
  for (const v of p.prefab.vis) { if (v.k === 'box') low = Math.min(low, v.b[1]); else if (v.k === 'cyl') low = Math.min(low, v.y0); else if (v.k === 'beam') low = Math.min(low, v.a[1], v.b[1]); else if (v.k === 'hcyl') low = Math.min(low, v.y - v.r); }
  if (low > 8) continue;
  for (const v of p.prefab.vis) { if (v.k === 'box' && v.b[1] <= low + 0.05) pts.push([v.b[0], v.b[2]], [v.b[3], v.b[2]], [v.b[0], v.b[5]], [v.b[3], v.b[5]]); else if (v.k === 'cyl' && v.y0 <= low + 0.05) pts.push([v.x, v.z]); else if (v.k === 'hcyl') pts.push([v.x0, v.z], [v.x1, v.z]); }
  let gap = -9, bur = -9; for (const [lx, lz] of pts) { const x = p.x + lx * p.c + lz * p.s, z = p.z - lx * p.s + lz * p.c, h = T.h(x, z); if (over(x, z, p.y + low - 0.5, p.y + low - 0.02, 0.05).filter(o=>!(o.pl.startsWith(p.type+'#') && Math.abs(+o.pl.split('@')[1].split(',')[0]-p.x)<1)).length) continue; gap = Math.max(gap, p.y + low - h); }
  if (gap > 0.15) (res[p.type] ||= []).push([+p.x.toFixed(1), +p.z.toFixed(1), +gap.toFixed(2), +low.toFixed(2)]); }
for (const [k, l] of Object.entries(res)) console.log(k, l.length, JSON.stringify(l.sort((a, b) => b[2] - a[2]).slice(0, 4)));
// skale: dejanska geometrija (polmer ~0.62-1 * s), spodnji rob na strmini
const big = []; for (const q of W.rocks) { let g = -9; for (let a = 0; a < 6.28; a += 0.4) g = Math.max(g, q.y - 0.35 * q.s - T.h(q.x + Math.cos(a) * 0.65 * q.s, q.z + Math.sin(a) * 0.65 * q.s)); if (g > 0.3) big.push([+q.x.toFixed(1), +q.z.toFixed(1), +g.toFixed(2), +q.s.toFixed(1)]); }
console.log('skale z vidno vrzeljo (ocena)', big.length, JSON.stringify(big.sort((a, b) => b[2] - a[2]).slice(0, 5)));
