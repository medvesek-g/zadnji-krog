import * as L from './lib.mjs'; import { srv } from './srv.mjs'; const E = await L.env(); const S = srv(41040);
try {
  const owner = await S.fake('Lastnik'); await L.wait(300); const A = await L.page(E, 'Ana', { w: 1280, h: 720, url: 'http://127.0.0.1:41040/' }); await A.p.click('#lan'); await L.view(A, 'lobby');
  const fk = []; for (const n of ['Bine', 'Cene', 'Dana', 'Eva', 'Franci', 'Gal']) fk.push(await S.fake(n)); await L.wait(800); const ninth = await S.fake('Hana'); let bad; ninth.on('message', (d) => (bad = String(d))); await L.wait(400); console.log('deveti:', bad?.slice(0, 80));
  await L.shot(A, 'lobby8.png');
  owner.send('{"t":"set","bots":4}'); owner.send('{"t":"start"}'); await L.view(A, 'game'); await L.wait(3000);
  await A.p.evaluate(() => { window.__app.hud.chat('Bine', 'Gremo proti mestu, imam dva kompleta prve pomoči'); window.__app.hud.chat('Cene', 'OK'); window.__app.hud.chat('', 'Gal je zapustil/a igro'); }); await L.shot(A, 'hud8.png');
  // oznaka odsotnega in lastnik odide po rezultatih
  owner.send('{"t":"mark","x":10,"z":10}'); await L.wait(300);
  const sim = S.host.sim; for (const b of sim.bots) sim.kill(b.c, sim.humans[0], 1); await L.wait(3500); owner.close(); await L.wait(1500);
  console.log('po odhodu lastnika: jaz gostitelj?', await A.p.evaluate(() => [window.__app.isHost(), document.querySelector('.res').innerText.split('\n').slice(-3), window.__app.game.marks.size]));
  await A.p.keyboard.press('Escape'); await L.wait(500); console.log('Esc na rezultatih ->', await A.p.evaluate(() => !!document.querySelector('.ui.pause')));
  await L.shot(A, 'resstuck.png');
  console.log('logs', L.logs(A), await A.errs());
} catch (e) { console.log('NAPAKA', e.message.slice(0, 500)); } S.close(); await E.end();
