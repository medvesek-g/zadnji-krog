// Ali lahko lik prehodi vse povezave v vseh stavbah?
import { buildWorld } from '../src/shared/world.js';
import { stepChar, SPEED } from '../src/shared/motion.js';
const W = buildWorld(); W.col.doorOpen.fill(1);
const seen = new Set(); let bad = 0, tot = 0; const fails = {}; const all = process.argv[2] === 'all';
for (const p of W.placements) {
  const pf = p.prefab; if (!pf.nodes.length) continue; const first = !seen.has(pf.key); seen.add(pf.key);
  const w = (n) => [p.x + n.x * p.c + n.z * p.s, p.y + n.y, p.z - n.x * p.s + n.z * p.c];
  for (const [a, b] of pf.edges) for (const [s, e] of [[a, b], [b, a]]) {
    const A = pf.nodes[s], B = pf.nodes[e]; const outE = A.out || B.out; if (!first && !outE && !all) continue; tot++;
    const P = w(A), Q = w(B); if (A.out) P[1] = Math.max(P[1], W.terrain.h(P[0], P[2])); const c = { x: P[0], y: P[1] + 0.05, z: P[2], vx: 0, vy: 0, vz: 0, stance: 0, ground: false, yaw: 0 };
    const d = Math.hypot(Q[0] - P[0], Q[2] - P[2]); let ok = false; const lim = d / 3 + 2.5;
    for (let t = 0; t < lim; t += 1 / 20) { const dx = Q[0] - c.x, dz = Q[2] - c.z, l = Math.hypot(dx, dz); if (l < 0.35 && Math.abs(c.y - Q[1]) < 0.75) { ok = true; break; } const v = Math.min(4.2, l * 6); stepChar(W, c, (dx / (l || 1)) * v, (dz / (l || 1)) * v, false, 1 / 20); }
    if (!ok) { bad++; const k = pf.key + (outE ? ' OUT@' + (p.place || '') + '(' + (p.x | 0) + ',' + (p.z | 0) + ')' : ''); (fails[k] = fails[k] || []).push(`${s}->${e} [${A.x.toFixed(1)},${A.y.toFixed(1)},${A.z.toFixed(1)}]->[${B.x.toFixed(1)},${B.y.toFixed(1)},${B.z.toFixed(1)}] ustavljen dx=${(Q[0] - c.x).toFixed(2)} dy=${(Q[1] - c.y).toFixed(2)} dz=${(Q[2] - c.z).toFixed(2)}`); }
  }
}
console.log('povezav', tot, 'neuspelih', bad, 'prefabov', seen.size); for (const k in fails) console.log(k, fails[k].slice(0, 3).join(' ; '));
