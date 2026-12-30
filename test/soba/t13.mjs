import * as L from './lib.mjs'; const E = await L.env();
try {
  const { ps: [A, B, C] } = await L.match(E, 3); await L.wait(500);
  await L.host(A.p, 'sim.nextDrop=0; return 1'); await L.wait(300); await L.host(A.p, 'const d=sim.drops[0]; d.t1=sim.t+1; return 1'); await L.wait(2500); console.log('posiljka', await L.host(A.p, 'return [sim.drops.map(d=>d.open), [...sim.items.values()].filter(q=>q.b<0).length]'), await Promise.all([A, B].map((g) => g.p.evaluate(() => [...window.__app.game.items.values()].filter((q) => q.b < 0).length))));
  let t = Date.now(); await B.p.close(); let n; while (Date.now() - t < 45000) { n = await L.host(A.p, 'return host.cl.size'); if (n === 2) break; await L.wait(1000); } console.log('gostitelj zazna zaprt zavihek B po', (Date.now() - t) / 1000, 's, cl', n);
  t = Date.now(); await A.p.close({ runBeforeUnload: false }); let v; while (Date.now() - t < 45000) { v = await C.p.evaluate(() => window.__app.view0); if (v === 'menu') break; await L.wait(1000); } console.log('C zazna zaprtega gostitelja po', (Date.now() - t) / 1000, 's', v, await C.p.evaluate(() => document.querySelector('.er')?.textContent));
} catch (e) { console.log('NAPAKA', e.message.slice(0, 500)); } await E.end();
