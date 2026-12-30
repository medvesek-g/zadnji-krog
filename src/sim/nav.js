// Navigacija botov: mreža 2 m, uteženi A*, iskanje po notranjosti stavb
import { HALF, WORLD, BRIDGES } from '../shared/mapdef.js';
const C = 2.0, N = Math.round(WORLD / C);
export class Nav {
  constructor(W) {
    this.W = W; const cost = (this.cost = new Uint8Array(N * N)), T = W.terrain, col = W.col, n = { x: 0, y: 1, z: 0 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) * C - HALF, z = (j + 0.5) * C - HALF, h = T.h(x, z); let c = 10; if (h < -1.2) c = 62; else if (h < 0.1) c = 22; else { T.normal(x, z, n); if (n.y < 0.62) c = 160; else if (n.y < 0.74) c = 40; else if (n.y < 0.84) c = 16; } if (Math.abs(x) > 1130 || Math.abs(z) > 1130) c = 200; cost[j * N + i] = c; }
    for (const r of [...T.roads, ...W.streets]) for (const p of r.pts) { const k = this.key(p[0], p[1]); if (cost[k] === 10) cost[k] = 8; }
    // ovire
    const pad = 0.45, { b, wy0, wy1, pl, type, door } = col;
    for (let id = 0; id < col.n; id++) {
      if (door[id] >= 0) continue; const p = pl[id], o = id * 6; if (p < 0 && b[o + 2] < 0.6 && id < col.rockBase) { this.soft(b[o], b[o + 1]); continue; }
      let cx, cz, hx, hz, c = 1, s = 0; if (type[id] === 1 || type[id] === 3) { const R = b[o + 2]; hx = hz = R; if (p < 0) { cx = b[o]; cz = b[o + 1]; } else { cx = col.px[p] + b[o] * col.pc[p] + b[o + 1] * col.ps[p]; cz = col.pz[p] - b[o] * col.ps[p] + b[o + 1] * col.pc[p]; } }
      else { c = col.pc[p]; s = col.ps[p]; const mx = (b[o] + b[o + 3]) / 2, mz = (b[o + 2] + b[o + 5]) / 2; hx = (b[o + 3] - b[o]) / 2; hz = (b[o + 5] - b[o + 2]) / 2; cx = col.px[p] + mx * c + mz * s; cz = col.pz[p] - mx * s + mz * c; }
      const ex = Math.abs(c) * hx + Math.abs(s) * hz + pad, ez = Math.abs(s) * hx + Math.abs(c) * hz + pad;
      const i0 = Math.max(0, Math.floor((cx - ex + HALF) / C)), i1 = Math.min(N - 1, Math.floor((cx + ex + HALF) / C)), j0 = Math.max(0, Math.floor((cz - ez + HALF) / C)), j1 = Math.min(N - 1, Math.floor((cz + ez + HALF) / C));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * C - HALF, z = (j + 0.5) * C - HALF, dx = x - cx, dz = z - cz, lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c); const q = 0.57; if (lx > hx + pad + q || lz > hz + pad + q) continue;
        const h = T.h(x, z); if (wy1[id] < h + 0.5 || wy0[id] > h + 1.75) continue; const k = j * N + i; if (lx <= hx + pad && lz <= hz + pad) cost[k] = 255; else if (cost[k] < 200) cost[k] = Math.max(cost[k], hx < 0.4 && hz < 0.4 ? 14 : 255 * (Math.min(hx, hz) < 0.35 && Math.max(hx, hz) > 1.2) || 18);
      }
    }
    for (const br of BRIDGES) for (let x = br.x - br.hl - 2; x <= br.x + br.hl + 2; x += 1) for (let z = br.z - br.hw + 1.4; z <= br.z + br.hw - 1.4; z += 1) cost[this.key(x, z)] = 8;
    this.g = new Float32Array(N * N); this.par = new Int32Array(N * N); this.st = new Int32Array(N * N); this.run = 0; this.heap = new Int32Array(400000); this.hf = new Float32Array(400000);
  }
  soft(x, z) { const k = this.key(x, z); if (this.cost[k] < 13) this.cost[k] = 13; }
  key(x, z) { const i = Math.min(N - 1, Math.max(0, Math.floor((x + HALF) / C))), j = Math.min(N - 1, Math.max(0, Math.floor((z + HALF) / C))); return j * N + i; }
  xy(k) { return [((k % N) + 0.5) * C - HALF, (Math.floor(k / N) + 0.5) * C - HALF]; }
  blocked(x, z) { return this.cost[this.key(x, z)] === 255; }
  water(x, z) { const c = this.cost[this.key(x, z)]; return c === 62; }
  nearFree(x, z, R = 8) { const k = this.key(x, z); if (this.cost[k] < 200) return k; const ci = k % N, cj = Math.floor(k / N); let best = -1, bd = 1e9; for (let r = 1; r <= R; r++) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = b * N + a; if (this.cost[q] < 200) { const d = i * i + j * j; if (d < bd) { bd = d; best = q; } } } if (best >= 0) return best; } return -1; }
  // vrne seznam točk [[x,z],...] ali null
  path(x0, z0, x1, z1, wide = false) {
    const s = this.nearFree(x0, z0), e = this.nearFree(x1, z1); if (s < 0 || e < 0) return null; if (s === e) return [[x1, z1]];
    const { cost, g, par, st, heap, hf } = this, run = ++this.run, ei = e % N, ej = Math.floor(e / N); let hn = 0, pops = 0;
    const push = (k, f) => { if (hn >= heap.length - 1) return; let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; heap[i] = heap[p]; hf[i] = hf[p]; i = p; } heap[i] = k; hf[i] = f; };
    const pop = () => { const r = heap[0], k = heap[--hn], f = hf[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; heap[i] = heap[c]; hf[i] = hf[c]; i = c; } heap[i] = k; hf[i] = f; return r; };
    const H = (k) => { const dx = Math.abs((k % N) - ei), dy = Math.abs(Math.floor(k / N) - ej); return (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * 12.5; };
    g[s] = 0; par[s] = -1; st[s] = run * 2; push(s, H(s)); let found = false, bestK = s, bestH = H(s);
    while (hn) {
      const k = pop(); if (st[k] === run * 2 + 1) continue; st[k] = run * 2 + 1; if (k === e) { found = true; break; } if (++pops > 140000) break; const h = H(k); if (h < bestH) { bestH = h; bestK = k; }
      const i = k % N, j = (k / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = b * N + a, c = cost[q]; if (c === 255 || st[q] === run * 2 + 1) continue;
        if (di && dj && (cost[j * N + a] === 255 || cost[b * N + i] === 255)) continue; let cc = c; if (wide) { if (c > 13 && c < 60) cc = c * 2.2; else if (c >= 60) cc = 900; if (cost[q - 1] === 255 || cost[q + 1] === 255 || cost[q - N] === 255 || cost[q + N] === 255) cc += 60; }
        const ng = g[k] + cc * (di && dj ? 1.414 : 1); if (st[q] !== run * 2 || ng < g[q]) { g[q] = ng; par[q] = k; st[q] = run * 2; push(q, ng + H(q)); }
      }
    }
    this.lastPops = pops; let k = found ? e : bestK; if (!found && bestK === s) return null; const raw = []; while (k >= 0) { raw.push(k); k = par[k]; } raw.reverse();
    // poenostavi z vidno črto
    const out = []; let a = 0; while (a < raw.length - 1) { let b = Math.min(raw.length - 1, a + (wide ? 5 : 26)); while (b > a + 1 && !this.clear(raw[a], raw[b])) b = b - a > 6 ? a + ((b - a) >> 1) + 1 : b - 1; out.push(this.xy(raw[b])); a = b; }
    if (found) out[out.length - 1] = this.blocked(x1, z1) ? out[out.length - 1] : [x1, z1]; out.partial = !found; return out;
  }
  clear(a, b) { const ai = a % N, aj = (a / N) | 0, bi = b % N, bj = (b / N) | 0, n = Math.max(Math.abs(bi - ai), Math.abs(bj - aj)) * 2, base = Math.max(this.cost[a], this.cost[b], 12); for (let i = 1; i < n; i++) { const c = this.cost[Math.round(aj + ((bj - aj) * i) / n) * N + Math.round(ai + ((bi - ai) * i) / n)]; if (c > base + 4) return false; } return true; }
  // najkrajša pot po grafu stavbe: vrne indekse vozlišč
  static inside(pf, from, to) {
    const n = pf.nodes.length, d = new Float32Array(n).fill(1e9), p = new Int16Array(n).fill(-1), done = new Uint8Array(n); d[from] = 0;
    for (;;) { let b = -1; for (let i = 0; i < n; i++) if (!done[i] && d[i] < 1e8 && (b < 0 || d[i] < d[b])) b = i; if (b < 0 || b === to) break; done[b] = 1; for (const [q, w] of pf.adj[b]) if (d[b] + w < d[q]) { d[q] = d[b] + w; p[q] = b; } }
    if (d[to] > 1e8) return null; const r = [to]; let k = to; while (k !== from) { k = p[k]; if (k < 0) return null; r.push(k); } return r.reverse();
  }
}
export const nodePos = (pl, n) => { const q = pl.prefab.nodes[n]; return [pl.x + q.x * pl.c + q.z * pl.s, pl.y + q.y, pl.z - q.x * pl.s + q.z * pl.c]; };
