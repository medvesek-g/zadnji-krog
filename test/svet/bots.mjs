import { buildWorld } from '../../src/shared/world.js'; import { Nav } from '../../src/sim/nav.js'; import { Sim } from '../../src/sim/sim.js'; import { ITEMS } from '../../src/shared/items.js'; import { dist2 } from '../../src/shared/rng.js';
const W = buildWorld(), nav = new Nav(W);
const combos = process.argv[2].split(';').map((s) => s.split(','));
for (const [squad, diff, seed] of combos) {
  const s = new Sim(W, nav, { seed: +seed, bots: 50, squad, diff: +diff, speed: 1 }); s.setup([]); const dt = 1 / 30;
  const dist = [], causes = {}; let zoneK = 0, fallK = [], vehK = 0; const tr = new Map(), idle = []; let next = 0; const stuckZ = [];
  while (!s.ended && s.t < 2400) {
    s.tick(dt); for (const e of s.out) if (e[0] === 'kill') { const w = typeof e[3] === 'number' ? ITEMS[e[3]].key : e[3]; causes[w] = (causes[w] || 0) + 1; if (w === 'zone') zoneK++; if (w === 'fall') { const c = s.chars[e[1]]; fallK.push([c.x | 0, c.z | 0, +c.y.toFixed(1)]); } else if (w !== 'zone') dist.push(e[5]); } s.out.length = 0; s.shots.length = 0;
    if (s.t > next) { next += 5; for (const c of s.chars) { if (c.dead || c.knocked || c.mode === 1 || c.mode === 2 || c.mode === 3) { tr.delete(c.id); continue; } let q = tr.get(c.id); if (!q || dist2(q.x, q.z, c.x, c.z) > 3) { tr.set(c.id, { x: c.x, z: c.z, t: s.t, done: false }); continue; } const z = s.zoneNow(), out = dist2(c.x, c.z, z[0], z[1]) > z[2]; if (s.t - q.t > 60 && !q.done) { q.done = true; const b = c.bot; idle.push({ pos: [c.x | 0, +c.y.toFixed(1), c.z | 0], t: s.t | 0, goal: b.goal?.k || (s.t < b.campT ? 'camp' : 'none'), wp: b.wp.length, tgt: !!b.target, vis: b.vis, mode: c.mode, veh: c.veh, out, gun: !!s.gun(c), zi: s.zone.i }); } if (out && s.t - q.t > 25 && !q.z) { q.z = 1; stuckZ.push({ pos: [c.x | 0, +c.y.toFixed(1), c.z | 0], goal: c.bot.goal?.k, wp: c.bot.wp.length, mode: c.mode }); } } }
  }
  dist.sort((a, b) => a - b); const q = (p) => dist[Math.floor((dist.length - 1) * p)];
  const by = {}; for (const i of idle) { const k = i.goal + (i.wp ? '+wp' : '') + (i.veh >= 0 ? ' veh' : '') + (i.mode === 4 ? ' swim' : ''); by[k] = (by[k] || 0) + 1; }
  console.log(`${squad} d${diff} s${seed}: t=${s.t | 0} živi=${s.aliveN} ubojev=${s.chars.filter((c) => c.dead).length} krog=${zoneK} padec=${fallK.length} dist p25/50/75/95=${q(0.25)}/${q(0.5)}/${q(0.75)}/${q(0.95)} zataknjeni=${s.stuckN || 0} mir60s=${idle.length} izvenKroga25s=${stuckZ.length}`);
  console.log('   vzroki', JSON.stringify(causes)); console.log('   mir', JSON.stringify(by)); for (const i of idle.filter((i) => i.goal !== 'camp').slice(0, 6)) console.log('     ', JSON.stringify(i)); for (const i of stuckZ.slice(0, 5)) console.log('     Z', JSON.stringify(i)); if (fallK.length) console.log('   padci', JSON.stringify(fallK.slice(0, 6)));
}
