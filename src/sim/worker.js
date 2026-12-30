// Gostitelj v spletnem delavcu
import { buildWorld } from '../shared/world.js'; import { Nav } from './nav.js'; import { Host } from './host.js';
let out = []; const q = []; let host = null;
const flush = () => { if (!out.length) return; const tr = out.filter((m) => m[1] instanceof ArrayBuffer).map((m) => m[1]); postMessage(out, [...new Set(tr)]); out = []; };
const on = (m) => { if (m.c === 'conn') host.connect(m.id); else if (m.c === 'disc') host.disconnect(m.id); else if (m.c === 'msg') host.message(m.id, m.d); else if (__DEV__ && m.c === 'eval') { let r; try { r = new Function('host', 'sim', m.s)(host, host.sim); } catch (e) { r = 'NAPAKA ' + e.message; } postMessage([[-1, JSON.stringify(r ?? null), true]]); } };
onmessage = (e) => { if (!host) q.push(e.data); else { on(e.data); flush(); } };
const W = buildWorld(), nav = new Nav(W); host = new Host(W, nav, (id, d, r) => out.push([id, d, r])); host.drop = (id) => postMessage({ drop: id }); for (const m of q) on(m); q.length = 0; flush(); postMessage('ready');
let last = performance.now(); setInterval(() => { const n = performance.now(); host.tick((n - last) / 1000); last = n; flush(); }, 12);
