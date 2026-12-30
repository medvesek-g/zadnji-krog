import * as L from './lib.mjs'; const E = await L.env();
try {
  const { ps: [A, B, C] } = await L.match(E, 3); await L.wait(1500);
  const st = () => A.p.evaluate(() => [...window.__app.net.remote.entries()].map(([id, r]) => [id, r.conn.open, r.conn.peerConnection?.iceConnectionState, r.conn.peerConnection?.connectionState, r.conn.dataChannel?.readyState, r.u?.readyState]));
  await B.p.close(); for (const s of [3, 12, 30]) { await L.wait(s === 3 ? 3000 : s === 12 ? 9000 : 18000); console.log('po', s, 's', JSON.stringify(await st()), 'cl', await L.host(A.p, 'return host.cl.size')); }
  await A.p.close(); const cs = () => C.p.evaluate(() => { const c = window.__app.net.c; return [window.__app.view0, c?.open, c?.peerConnection?.iceConnectionState, c?.dataChannel?.readyState, ((performance.now() - window.__app.game.snT) / 1000).toFixed(1)]; }); for (const s of [3, 15, 35]) { await L.wait(s === 3 ? 3000 : s === 15 ? 12000 : 20000); console.log('C po', s, JSON.stringify(await cs())); }
  console.log(L.logs(C));
} catch (e) { console.log('NAPAKA', e.message.slice(0, 500)); } await E.end();
