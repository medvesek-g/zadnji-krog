// Z obale v morje: lik mora zaplavati in priti nazaj na kopno. node test/plavanje.mjs
import { buildWorld } from '../src/shared/world.js';
import { stepChar } from '../src/shared/motion.js';
import { Collision } from '../src/shared/collision.js';
const W = buildWorld(); W.col ||= new Collision(W); W.vehs = null;
let n = 0, walk = 0, back = 0, flip = 0; const ex = [];
for (let z = -1000; z <= 1000; z += 50) for (const dir of [-1, 1]) {
  let x = dir < 0 ? -900 : 900; while (Math.abs(x) < 1180 && W.terrain.h(x, z) > 1) x += dir * 2; if (Math.abs(x) >= 1180 || W.terrain.h(x, z) < 0) continue;
  const c = { human: true, x, z, y: W.terrain.h(x, z), vx: 0, vy: 0, vz: 0, stance: 0, ground: true, water: false, vault: null };
  let min = 0; for (let i = 0; i < 1500 && !c.water; i++) { stepChar(W, c, dir * 4.6, 0, false, 1 / 60); min = Math.min(min, c.y); if (min < -2) break; }
  if (W.terrain.h(c.x, c.z) < -1.5 || c.water) { n++; if (!c.water && c.y < -2) { walk++; ex.push([Math.round(c.x), z, +c.y.toFixed(1)]); } if (c.water) { let f = 0, w = true; for (let i = 0; i < 240; i++) { stepChar(W, c, dir * 2, 0, false, 1 / 60); if (c.water !== w) { f++; w = c.water; } } if (f > 4) flip++; for (let i = 0; i < 1500 && !(c.ground && c.y > 0.3); i++) stepChar(W, c, -dir * 2.5, 0, false, 1 / 60); if (c.ground && c.y > 0) back++; else ex.push(['ni nazaj', Math.round(c.x), z, +c.y.toFixed(1), c.water]); } }
}
console.log({ coasts: n, hodi_po_dnu: walk, nazaj_na_kopno: back, utripa: flip, ex: ex.slice(0, 5) });
process.exit(walk || flip || back < n ? 1 : 0);
