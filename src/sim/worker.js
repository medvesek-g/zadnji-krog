// Gostitelj v spletnem delavcu
import { buildWorld } from '../shared/world.js'; import { Nav } from './nav.js'; import { Host } from './host.js';
let out = []; const q = []; let host = null;
const flush = () => { if (!out.length) return; const tr = out.filter((m) => m[1] instanceof ArrayBuffer).map((m) => m[1]); postMessage(out, [...new Set(tr)]); out = []; };
const on = (m) => { if (m.c === 'conn') host.connect(m.id); else if (m.c === 'disc') host.disconnect(m.id); else if (m.c === 'msg') host.message(m.id, m.d); };
onmessage = (e) => { if (!host) q.push(e.data); else { on(e.data); flush(); } };
const W = buildWorld(), nav = new Nav(W); host = new Host(W, nav, (id, d, r) => out.push([id, d, r])); for (const m of q) on(m); q.length = 0; flush(); postMessage('ready');
let last = performance.now(); setInterval(() => { const n = performance.now(); host.tick((n - last) / 1000); last = n; flush(); }, 12);
