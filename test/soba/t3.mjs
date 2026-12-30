import * as L from './lib.mjs'; const E = await L.env();
try {
  const { ps: [A, B, C] } = await L.match(E, 3); await L.ground(A, 0, 0, 2); await L.wait(1500);
  console.log('A', await L.me(A), 'B', await L.me(B)); console.log('A vidi B', await L.sees(A, 1), 'B vidi A', await L.sees(B, 0), 'C vidi B', await L.sees(C, 1));
  // gibanje
  await B.p.bringToFront(); await B.p.evaluate(() => window.__app.game.key('fwd', true));
  const tr = await A.p.evaluate(async () => { const o = []; for (let i = 0; i < 30; i++) { const s = window.__app.game.C[1].s; o.push([performance.now(), s.x, s.z]); await new Promise((r) => setTimeout(r, 100)); } return o; });
  await B.p.evaluate(() => window.__app.game.keyUp('fwd')); console.log('hitrosti B pri A (m/s):', tr.slice(1).map((p, i) => (Math.hypot(p[1] - tr[i][1], p[2] - tr[i][2]) / ((p[0] - tr[i][0]) / 1000)).toFixed(1)).join(' '));
  await L.wait(800); console.log('po gibanju B', await L.me(B), 'A vidi', await L.sees(A, 1));
  // podrt soigralec
  await L.ground(A, 0, 0, 1.5); await L.wait(600); await L.host(A.p, 'sim.damage(sim.humans[1], 500, null, "fall", 3); return 1'); await L.wait(1200);
  console.log('B podrt', await L.me(B)); console.log('A hud', await L.hudText(A)); console.log('B hud', await L.hudText(B));
  await A.p.evaluate(() => window.__app.game.key('use', true)); await L.wait(2500); console.log('med oziv A', (await L.hudText(A)).act, '| B', (await L.hudText(B)).act);
  await A.p.evaluate(() => window.__app.game.key('use', true)); await L.wait(800); console.log('po preklicu A', (await L.hudText(A)).act || '-', '| B', (await L.hudText(B)).act || '-');
  // prekinitev z odmikom
  await A.p.evaluate(() => window.__app.game.key('use', true)); await L.wait(1500); await L.host(A.p, 'const c=sim.humans[0]; c.z+=4; c.epoch++; sim.tell(0,"pos",c.epoch,c.x,c.y,c.z,0,0,0,0); return 1'); await L.wait(1000); console.log('po odmiku A', (await L.hudText(A)).act || '-', '| B', (await L.hudText(B)).act || '-');
  await L.ground(A, 0, 0, 1.5); await L.wait(600); await A.p.evaluate(() => window.__app.game.key('use', true)); await L.wait(1000); await L.shot(A, 'revA.png'); await L.wait(5000); console.log('po oziv', await L.me(B), (await L.hudText(A)).toast, '|', (await L.hudText(C)).toast);
  // oznake in klepet
  await B.p.evaluate(() => window.__app.net.send({ t: 'mark', x: 50, z: 60 })); await C.p.evaluate(() => window.__app.net.send({ t: 'chat', s: '<b>x</b> & "y"' })); await L.wait(800);
  console.log('oznake A', await A.p.evaluate(() => JSON.stringify([...window.__app.game.marks])), 'klepet A', await A.p.evaluate(() => document.querySelector('.chat .ms').innerText));
  // vrata
  const d = await A.p.evaluate(() => { const D = window.__app.W.doors.find((d) => d.y > 2); return { id: D.id, x: D.x, z: D.z }; });
  await L.host(A.p, `return sim.humans.forEach((c,i)=>{ c.x=${d.x}+1.2; c.z=${d.z}+i*.3; c.y=host.W.doors[${d.id}].y; c.epoch++; sim.tell(c.id,'pos',c.epoch,c.x,c.y,c.z,0,0,0,0) })`); await L.wait(500); await B.p.evaluate((i) => window.__app.game.g({ t: 'door', i }), d.id); await L.wait(600);
  console.log('vrata odprta pri', await Promise.all([A, B, C].map((g) => g.p.evaluate((i) => window.__app.W.col.doorOpen[i], d.id))));
  console.log('logs', L.logs(A), L.logs(B), L.logs(C), await A.errs(), await B.errs());
} catch (e) { console.log('NAPAKA', e.message.slice(0, 500)); } await E.end();
