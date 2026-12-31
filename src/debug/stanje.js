// Kaj gre zraven prijave: stanje igre ob odprtju klepeta, zadnji dogodki in tipke, napake, slika zaslona.
// Vse se bere od zunaj prek window.__app, zato datotek igre zaradi klepeta ni treba spreminjati.
import { PLACES } from '../shared/mapdef.js';
import { ITEMS } from '../shared/items.js';
import { VTYPES } from '../shared/vehicle.js';

const NACIN = ['na tleh', 'v letalu', 'prosti pad', 'pod padalom', 'plava', 'v vozilu', 'mrtev']; // vrstni red M iz chars.js
const DRZA = ['stoji', 'čepi', 'leži'];
const DOGODKI = new Set(['door', 'zone', 'resp', 'knock', 'kill', 'rev', 'boom', 'vbust', 'vboom', 'drop', 'red', 'end', 'pos', 'enter', 'out', 'act', 'hurt', 'msg', 'up', 'wait']);
const app = () => window.__app, hyp = Math.hypot, r1 = (v) => Math.round(v * 10) / 10, sek = () => r1(performance.now() / 1000), kot = (v) => Math.round((v * 180) / Math.PI);
const kljuc = (id) => ITEMS[id]?.key || id, del = (f) => { try { return f(); } catch (e) { return 'ni podatka: ' + e.message; } };
const zadnjih = (n) => { const l = []; l.dodaj = (v) => { l.push(v); if (l.length > n) l.shift(); }; return l; };
const dogodki = zadnjih(40), tipke = zadnjih(30), pot = zadnjih(30), napake = zadnjih(12); // čas v vseh je v sekundah od odprtja strani

const opis = (e) => String(e?.stack || e?.message || e).slice(0, 600);
const konzola = console.error; console.error = (...q) => { napake.dodaj([sek(), q.map(opis).join(' ')]); konzola.apply(console, q); };
addEventListener('error', (e) => napake.dodaj([sek(), opis(e.error || e.message)])); addEventListener('unhandledrejection', (e) => napake.dodaj([sek(), 'obljuba: ' + opis(e.reason)]));
const vnos = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
addEventListener('keydown', (e) => { if (!e.repeat && !vnos(e)) tipke.dodaj([sek(), e.code]); }, true); addEventListener('mousedown', (e) => { if (!vnos(e)) tipke.dodaj([sek(), 'Mouse' + e.button]); }, true);

export function belezi(a) { // dogodki tekme in pot igralca v zadnjih 30 sekundah
  const msg = a.msg; a.msg = function (m) {
    if (m.t === 'start') { dogodki.length = pot.length = 0; dogodki.dodaj([sek(), 'start']); } else if (m.t === 'ev') for (const e of [...(m.e || []), ...(m.p || [])]) if (DOGODKI.has(e[0])) dogodki.dodaj([sek(), JSON.stringify(e).slice(0, 120)]);
    return msg.call(this, m);
  };
  setInterval(() => { const G = a.game; if (G?.on && !a.paused && !G.dead) pot.dodaj([sek(), r1(G.c.x), r1(G.c.y), r1(G.c.z), G.c.mode]); }, 1000);
}

function kraj(x, z) { const l = PLACES.map((p) => [Math.round(hyp(p.x - x, p.z - z) - p.r), p.name]).sort((a, b) => a[0] - b[0])[0]; return l[0] <= 0 ? l[1] : `${l[0]} m od kraja ${l[1]}`; }
function zaslon(a) { // odprta okna in vidno besedilo; koda sobe in naslovi IP ne gredo zraven
  const H = a.hud, okna = Object.entries({ pavza: a.esc, garderoba: a.gd, nahrbtnik: H && !H.invE.hidden, karta: H && !H.mapE.hidden, rezultati: H && !H.resE.hidden, cakalnica: a.game?.on && a.game.wait }).filter((q) => q[1]).map((q) => q[0]); const n = a.dl?.querySelector('h2')?.textContent; if (n) okna.push(n);
  let s = [...document.querySelectorAll('.load,.ui,.dlg,.gard,.hud,.clk,.fatal')].filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' ').replace(/\s+/g, ' ').replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '•'); if (a.net?.code) s = s.replaceAll(a.net.code, '•'); return { del: a.view0, okna, besedilo: s.slice(0, 700) };
}
function tekma(a, G) {
  const z = G.zone, t = G.now(), c = G.zc || z.c, k = (q) => q && q.map(Math.round);
  return { cas: r1(t), seme: G.info.seed, ziva: G.alive, izlocitve: G.kills, mesto: G.place, koncana: !!G.ended, krog: { stopnja: z.i, faza: z.st, se: r1(z.t1 - t), zdaj: k(c), naslednji: k(z.n), zunaj: hyp(G.c.x - c[0], G.c.z - c[1]) > c[2] }, soba: { ...a.lob?.set, igralcev: a.lob?.pl.length, gostitelj: a.isHost(), sam: !!a.solo, povezava: a.net.kind, ping: Math.round(a.ping) } };
}
function igralec(G) {
  const c = G.c, V = G.veh >= 0 ? G.V[G.veh] : null;
  return {
    x: r1(c.x), y: r1(c.y), z: r1(c.z), kraj: kraj(c.x, c.z), smer: kot(c.yaw), naklon: kot(c.pitch), nacin: NACIN[c.mode], drza: DRZA[c.stance], hitrost: r1(hyp(c.vx, c.vz)), navpicno: r1(c.vy), na_podlagi: !!c.ground,
    zdravje: Math.round(G.hp), energija: Math.round(G.boost), podrt: !!G.knocked, mrtev: !!G.dead, opazuje: G.dead ? G.C[G.spec]?.name : undefined, merek: !!G.adsOn, tretja_oseba: !G.fpp, ponuja: G.use?.n,
    vozilo: V ? { vrsta: VTYPES[V.k]?.n, sedez: G.seat, x: r1(V.x), y: r1(V.y), z: r1(V.z), kmh: Math.round(hyp(V.vx, V.vz) * 3.6), stanje: Math.round(V.hp ?? VTYPES[V.k].hp) } : undefined,
  };
}
function oprema(G) {
  const v = G.inv, d = (o) => (o ? `${kljuc(o.id)} ${Math.round(o.dur)}` : 0);
  return { v_roki: G.slot, orozja: v.w.map((q) => q && { k: kljuc(q.id), nabojev: q.mag, dodatki: Object.values(q.att || {}).filter(Boolean).map(kljuc) }), torba: Object.fromEntries(Object.entries(v.bag).map(([k, n]) => [kljuc(+k), n])), celada: d(v.helm), jopic: d(v.vest), nahrbtnik: v.pack ? kljuc(v.pack) : 0 };
}
export function stanje() {
  const a = app() || {}, G = a.game, on = !!G?.on, S = { ...a.settings }; for (const k of ['name', 'fit', 'skin']) delete S[k];
  return {
    razlicica: __BUILD__, ura: new Date().toISOString(), stran: sek(), zaslon: del(() => zaslon(a)), ...(on && { tekma: del(() => tekma(a, G)), igralec: del(() => igralec(G)), oprema: del(() => oprema(G)), pot: pot.slice() }), dogodki: dogodki.slice(), tipke: tipke.slice(), napake: { zadnje: napake.slice(), dogodki: a.nerr || 0, izris: a.ferr || 0 }, nastavitve: S,
    naprava: { okno: [innerWidth, innerHeight, devicePixelRatio], sps: Math.round(a.fps), locljivost: r1(a.scale), gpu: del(() => { const g = a.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); }), brskalnik: navigator.userAgent, cel_zaslon: !!a.isFull?.(), miska_ujeta: !!a.locked, program: !!globalThis.zkApp },
  };
}
export function slika(sirina = 1280) { // vsa vidna platna (svet, merek, karte); besedila na zaslonu so v stanju
  try {
    const a = app(), k = Math.min(1, sirina / innerWidth), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(innerWidth * k); c.height = Math.round(innerHeight * k); a.post.render(a.scene, a.camera); // platno WebGL se po prikazu izprazni, zato ga narišemo tik pred kopiranjem
    for (const q of document.querySelectorAll('canvas')) { const r = q.getBoundingClientRect(); if (r.width && r.height) x.drawImage(q, r.x * k, r.y * k, r.width * k, r.height * k); }
    return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
  } catch { return Promise.resolve(null); } // igra se še nalaga ali se je ustavila
}
