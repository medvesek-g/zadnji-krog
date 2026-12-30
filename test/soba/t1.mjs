// B najprej igra sam, nato se pridruzi sobi: ali posnetki pridejo?
import * as L from './lib.mjs'; const E = await L.env();
try {
  const B = await L.page(E, 'Bine'); await L.solo(B, { bots: 10 }); await L.wait(20000); const sn = await B.p.evaluate(() => window.__app.game.sn); console.log('B po 20 s solo: sn', sn);
  await B.p.evaluate(() => window.__app.leave()); const A = await L.page(E, 'Ana'); const code = await L.make(A); await L.join(B, code); await A.p.click('#st'); await L.view(A, 'game'); await L.view(B, 'game'); await L.wait(4000);
  const S = (q) => q.p.evaluate(() => { const g = window.__app.game; return { sn: g.sn, snapsMate: g.C.filter((c) => c.sn.length).length, mateBuf: g.C[1 - g.me].sn.length, t: g.now().toFixed(1) }; });
  console.log('A (nov gostitelj)', await S(A)); console.log('B (po solo igri)', await S(B)); await L.wait(3000); console.log('B +3 s', await S(B));
  // ista stran A: konec sobe in nova soba
  console.log('logs', L.logs(A), L.logs(B));
} catch (e) { console.log('NAPAKA', e.message.slice(0, 500)); } await E.end();
