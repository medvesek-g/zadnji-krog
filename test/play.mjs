// Pomočnik za Playwright: zažene igro in ponudi ukaze
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
export const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
export async function boot({ w = 960, h = 540, url = process.env.PAGE || 'file:///home/user/game/dist/index.html', init, browser, q = 'low' } = {}) {
  const b = browser || (await chromium.launch({ args: ARGS })), ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); const log = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(m.type() + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => log.push('PAGEERROR ' + (e.stack || e.message).slice(0, 700)));
  await p.addInitScript((q) => { if (!localStorage.getItem('zk.set')) localStorage.setItem('zk.set', JSON.stringify({ name: 'Tester', q, auto: false, stats: true })); }, q); if (init) await p.addInitScript(init); const t = Date.now(); await p.goto(url); await p.waitForFunction(() => window.__app?.view0 === 'menu' || window.__errs?.length, null, { timeout: 120000 }); return { b, ctx, p, log, ms: Date.now() - t, errs: () => p.evaluate(() => window.__errs || []) };
}
// ukaz v delavcu gostitelja (samo razvojna različica)
export const host = (p, s) => p.evaluate((s) => new Promise((r) => { const n = window.__app.net; n.dbg = r; n.w.postMessage({ c: 'eval', s }); setTimeout(() => r('timeout'), 8000); }), s);
export const solo = async (g, set) => { if (set) await g.p.evaluate((s) => localStorage.setItem('zk.host', JSON.stringify(s)), { bots: 50, squad: 'mix', diff: 1, speed: 1, ff: false, resp: 'off', ...set }); await g.p.evaluate((v) => { window.__app.settings.tpp = v; }, set?.view === 'tpp'); await g.p.click('#solo'); await g.p.waitForFunction(() => window.__app.view0 === 'game', null, { timeout: 60000 }); await g.p.waitForTimeout(500); };
// prestavi igralca na tla
export const put = (p, x, z, items = '') => host(p, `const c=sim.humans[0]; c.mode=0; c.x=${x}; c.z=${z}; c.y=host.W.col.groundAt(${x},${z},.3,host.W.terrain.h(${x},${z})+1.2); c.epoch++; ${items}; c.invDirty=true; sim.tell(c.id,'pos',c.epoch,c.x,c.y,c.z,0,0,0,0); return [c.x,c.y,c.z,c.mode];`);
