// Predmeti, orožja in inventar
import { PACKS as LOOK_P, HELMS as LOOK_H } from './obleka.js';
const I = []; export const ITEMS = I; export const ID = {};
const add = (key, o) => { const it = { id: I.length, key, stack: 1, wt: 5, ...o }; I.push(it); ID[key] = it.id; return it; };
add('none', { n: '', cat: 'none' });
// --- strelivo
const ammo = (k, n, wt, box, c) => add(k, { n, cat: 'ammo', wt, box, stack: 999, c });
ammo('a556', '5.56 mm', 0.5, 30, 0x5a9e4b); ammo('a762', '7.62 mm', 0.7, 30, 0xc9a13b); ammo('a9', '9 mm', 0.375, 30, 0xc96a3b); ammo('a45', '.45 ACP', 0.4, 30, 0x4b7fc0); ammo('a12', 'kal. 12', 1.25, 10, 0xc03b3b); ammo('a300', '.300 Magnum', 1, 10, 0x8a5ac0);
// --- orožja: d škoda, v hitrost m/s, r interval s, mag, rl polnjenje, rv/rh odsun (stopinje), sp raztros od boka, sa raztros z merjenjem, hs množitelj glave
const wpn = (k, n, o) => add(k, { n, cat: 'weapon', slot: 'p', wt: 0, hs: 2.3, bs: 1, ls: 0.55, sp: 3.2, sa: 0.12, rv: 0.55, rh: 0.28, zoomIron: 1.25, falloff: 0.35, len: 0.8, snd: 'ar', ...o });
const A = { sight: ['red', 'x2', 'x4', 'x6'], muzzle: ['comp', 'supp'], grip: ['grip'], mag: ['xmag'] };
const S = { sight: ['red', 'x2', 'x4', 'x6', 'x8'], muzzle: ['comp', 'supp'], mag: ['xmag'] };
wpn('m416', 'M416', { cls: 'AR', d: 40, v: 880, r: 0.086, mag: 30, xmag: 40, rl: 2.1, ammo: 'a556', auto: 1, att: A, rv: 0.52, rh: 0.26, rar: 9 });
wpn('scar', 'SCAR-L', { cls: 'AR', d: 41, v: 870, r: 0.096, mag: 30, xmag: 40, rl: 2.2, ammo: 'a556', auto: 1, att: A, rv: 0.5, rh: 0.24, rar: 11 });
wpn('m16', 'M16A4', { cls: 'AR', d: 43, v: 900, r: 0.075, mag: 30, xmag: 40, rl: 2.2, ammo: 'a556', auto: 0, burst: 3, bgap: 0.22, att: { ...A, grip: [] }, rv: 0.5, rh: 0.22, rar: 11 });
wpn('akm', 'AKM', { cls: 'AR', d: 47, v: 715, r: 0.1, mag: 30, xmag: 40, rl: 2.6, ammo: 'a762', auto: 1, att: { ...A, grip: [] }, rv: 0.72, rh: 0.36, snd: 'ak', rar: 14 });
wpn('groza', 'Groza', { cls: 'AR', d: 47, v: 715, r: 0.08, mag: 30, xmag: 40, rl: 2.6, ammo: 'a762', auto: 1, att: { ...A, grip: [] }, rv: 0.6, rh: 0.3, snd: 'ak', len: 0.62, rar: 0, air: 1 });
wpn('ump', 'UMP45', { cls: 'SMG', d: 39, v: 400, r: 0.092, mag: 25, xmag: 35, rl: 2.2, ammo: 'a45', auto: 1, att: { ...A, sight: ['red', 'x2'] }, rv: 0.42, rh: 0.22, sp: 2.4, sa: 0.18, falloff: 0.55, snd: 'smg', len: 0.65, rar: 13, hs: 1.9 });
wpn('vector', 'Vector', { cls: 'SMG', d: 31, v: 380, r: 0.055, mag: 19, xmag: 33, rl: 2.1, ammo: 'a45', auto: 1, att: { ...A, sight: ['red', 'x2'] }, rv: 0.38, rh: 0.24, sp: 2.3, sa: 0.2, falloff: 0.6, snd: 'smg', len: 0.55, rar: 7, hs: 1.9 });
wpn('uzi', 'Micro UZI', { cls: 'SMG', d: 26, v: 350, r: 0.048, mag: 25, xmag: 35, rl: 2.1, ammo: 'a9', auto: 1, att: { muzzle: ['supp'], mag: ['xmag'] }, rv: 0.4, rh: 0.3, sp: 2.6, sa: 0.3, falloff: 0.65, snd: 'smg', len: 0.45, rar: 13, hs: 1.9 });
wpn('kar98', 'Kar98k', { one: 0.85, clip: 1, cls: 'SR', d: 79, v: 760, r: 1.75, mag: 5, rl: 3.4, ammo: 'a762', bolt: 1, att: { ...S, mag: [] }, rv: 3.2, rh: 0.5, sp: 5, sa: 0.03, hs: 2.5, falloff: 0.2, snd: 'sr', len: 1.05, rar: 7 });
wpn('m24', 'M24', { cls: 'SR', d: 76, v: 790, r: 1.7, mag: 5, xmag: 7, rl: 3.2, ammo: 'a762', bolt: 1, att: S, rv: 3, rh: 0.5, sp: 5, sa: 0.03, hs: 2.5, falloff: 0.2, snd: 'sr', len: 1.05, rar: 4 });
wpn('awm', 'AWM', { cls: 'SR', d: 108, v: 945, r: 1.8, mag: 5, xmag: 7, rl: 3.6, ammo: 'a300', bolt: 1, att: S, rv: 3.6, rh: 0.6, sp: 5, sa: 0.02, hs: 2.6, falloff: 0.1, snd: 'sr', len: 1.12, rar: 0, air: 1 });
wpn('sks', 'SKS', { cls: 'DMR', d: 53, v: 800, r: 0.13, mag: 10, xmag: 20, rl: 2.7, ammo: 'a762', att: { ...S, grip: ['grip'] }, rv: 1.15, rh: 0.45, sp: 4, sa: 0.05, hs: 2.3, falloff: 0.22, snd: 'dmr', len: 0.95, rar: 8 });
wpn('mini', 'Mini14', { cls: 'DMR', d: 47, v: 990, r: 0.12, mag: 20, xmag: 30, rl: 2.8, ammo: 'a556', att: S, rv: 0.95, rh: 0.35, sp: 4, sa: 0.05, hs: 2.3, falloff: 0.22, snd: 'dmr', len: 0.9, rar: 8 });
wpn('m249', 'M249', { cls: 'LMG', d: 40, v: 915, r: 0.075, mag: 100, rl: 5.6, ammo: 'a556', auto: 1, att: { sight: ['red', 'x2', 'x4'] }, rv: 0.55, rh: 0.35, sp: 4, sa: 0.16, snd: 'ar', len: 0.95, rar: 2 });
wpn('s12k', 'S12K', { cls: 'SG', d: 20, pel: 9, v: 350, r: 0.25, mag: 5, xmag: 8, rl: 2.4, ammo: 'a12', att: { sight: ['red'], muzzle: ['supp'], mag: ['xmag'] }, rv: 1.8, rh: 0.7, sp: 3.4, sa: 2.4, hs: 1.5, falloff: 0.9, snd: 'sg', len: 0.8, rar: 6 });
wpn('s1897', 'S1897', { one: 0.7, cls: 'SG', d: 25, pel: 9, v: 360, r: 0.8, mag: 5, rl: 3.4, ammo: 'a12', bolt: 1, att: {}, rv: 2.4, rh: 0.7, sp: 3.2, sa: 2.2, hs: 1.5, falloff: 0.9, snd: 'sg', len: 0.95, rar: 9 });
wpn('s686', 'S686', { cls: 'SG', d: 25, pel: 9, v: 370, r: 0.22, mag: 2, rl: 2.4, ammo: 'a12', att: {}, rv: 2.6, rh: 0.8, sp: 3.0, sa: 2.0, hs: 1.5, falloff: 0.9, snd: 'sg', len: 0.95, rar: 7 });
const P = { slot: 's', cls: 'P', len: 0.22, sp: 2.4, sa: 0.35, falloff: 0.6, hs: 2.0, snd: 'pistol', rv: 0.9, rh: 0.4 };
wpn('p1911', 'P1911', { ...P, d: 42, v: 250, r: 0.12, mag: 7, xmag: 12, rl: 1.7, ammo: 'a45', att: { sight: ['red'], muzzle: ['supp'], mag: ['xmag'] }, rar: 9 });
wpn('p92', 'P92', { ...P, d: 35, v: 380, r: 0.13, mag: 15, xmag: 20, rl: 1.7, ammo: 'a9', att: { sight: ['red'], muzzle: ['supp'], mag: ['xmag'] }, rar: 10 });
wpn('p18', 'P18C', { ...P, d: 23, v: 375, r: 0.06, mag: 17, xmag: 25, rl: 1.8, ammo: 'a9', auto: 1, att: { sight: ['red'], muzzle: ['supp'], mag: ['xmag'] }, rar: 6 });
wpn('deagle', 'Deagle', { ...P, d: 62, v: 450, r: 0.26, mag: 7, xmag: 10, rl: 2.1, ammo: 'a45', att: { sight: ['red'], mag: ['xmag'] }, rv: 2, rar: 4 });
const mel = (k, n, d, r, rar) => add(k, { n, cat: 'weapon', slot: 'm', cls: 'M', d, r, reach: 1.7, hs: 1.5, ls: 0.8, bs: 1, wt: 0, rar, len: 0.6, att: {} });
mel('fist', 'Pesti', 20, 0.55, 0); mel('pan', 'Ponev', 80, 0.9, 5); mel('machete', 'Mačeta', 60, 0.7, 4); mel('crowbar', 'Lomilka', 60, 0.75, 4);
// --- zdravljenje
add('bandage', { n: 'Povoj', cat: 'heal', wt: 2, stack: 5, t: 3.6, hp: 10, cap: 75, rar: 20 }); add('firstaid', { n: 'Prva pomoč', cat: 'heal', wt: 10, stack: 1, t: 6, to: 75, cap: 75, rar: 9 }); add('medkit', { n: 'Zdravniški komplet', cat: 'heal', wt: 20, stack: 1, t: 8, to: 100, cap: 100, rar: 2 });
add('drink', { n: 'Energijska pijača', cat: 'boost', wt: 4, stack: 1, t: 3.6, b: 40, rar: 14 }); add('pills', { n: 'Protibolečinske', cat: 'boost', wt: 10, stack: 1, t: 5.6, b: 60, rar: 7 }); add('adren', { n: 'Adrenalin', cat: 'boost', wt: 20, stack: 1, t: 7, b: 100, rar: 0, air: 1 });
// --- metanje
add('frag', { n: 'Ročna bomba', cat: 'throw', wt: 18, stack: 1, fuse: 4.2, rar: 10 }); add('smoke', { n: 'Dimna bomba', cat: 'throw', wt: 16, stack: 1, fuse: 3, rar: 7 }); add('molo', { n: 'Molotovka', cat: 'throw', wt: 16, stack: 1, fuse: 9, rar: 5 });
// --- oprema
const arm = (k, n, cat, lvl, dur, red, rar) => add(k, { n, cat, lvl, dur, red, rar, wt: 0 });
arm('helm1', 'Čelada (st. 1)', 'helmet', 1, 80, 0.3, 14); arm('helm2', 'Čelada (st. 2)', 'helmet', 2, 150, 0.4, 4.5); arm('helm3', 'Čelada (st. 3)', 'helmet', 3, 230, 0.55, 0.5);
arm('vest1', 'Jopič (st. 1)', 'vest', 1, 200, 0.3, 14); arm('vest2', 'Jopič (st. 2)', 'vest', 2, 220, 0.4, 7); arm('vest3', 'Jopič (st. 3)', 'vest', 3, 250, 0.55, 0.5);
add('pack1', { n: 'Nahrbtnik (st. 1)', cat: 'pack', lvl: 1, cap: 150, rar: 13, wt: 0 }); add('pack2', { n: 'Nahrbtnik (st. 2)', cat: 'pack', lvl: 2, cap: 200, rar: 4.5, wt: 0 }); add('pack3', { n: 'Nahrbtnik (st. 3)', cat: 'pack', lvl: 3, cap: 250, rar: 1.5, wt: 0 });
// posebna oprema v svetu: videz iz obleka.js, učinek kot stopnja 2
LOOK_P.forEach((n, i) => i && add('lp' + i, { n: `Nahrbtnik ${n.toLowerCase()} (st. 2)`, cat: 'pack', lvl: 2, cap: 200, rar: 0.4, wt: 0, look: i })); LOOK_H.forEach((n, i) => i && add('lh' + i, { n: `Čelada ${n.toLowerCase()} (st. 2)`, cat: 'helmet', lvl: 2, dur: 150, red: 0.4, rar: 0.4, wt: 0, look: i }));
// --- dodatki
const att = (k, n, slot, o, rar) => add(k, { n, cat: 'att', slot, wt: 6, rar, ...o });
att('red', 'Rdeča pika', 'sight', { z: 1.4 }, 30); att('x2', '2x daljnogled', 'sight', { z: 2 }, 14); att('x4', '4x daljnogled', 'sight', { z: 4 }, 9); att('x6', '6x daljnogled', 'sight', { z: 6 }, 2.5); att('x8', '8x daljnogled', 'sight', { z: 8 }, 1.5);
att('comp', 'Kompenzator', 'muzzle', { rec: 0.78 }, 8); att('supp', 'Dušilec', 'muzzle', { quiet: 1 }, 4); att('grip', 'Prednji ročaj', 'grip', { rec: 0.82 }, 9); att('xmag', 'Podaljšan nabojnik', 'mag', { rl: 0.88 }, 9);
add('ghillie', { n: 'Kamuflaža', cat: 'none', rar: 0 });

export const W_FIST = ID.fist;
export const it = (id) => I[id] || I[0];
export const isGun = (id) => I[id]?.cat === 'weapon' && I[id].slot !== 'm';
export const AMMO_ID = (id) => ID[I[id].ammo];

export function newInv() { return { w: [null, null, null, null], bag: {}, helm: null, vest: null, pack: 0 }; }
export const newGun = (id, mag = 0, att = {}) => ({ id, mag, att: { ...att }, mode: 0 });
export const capacity = (v) => 100 + (v.vest ? 50 : 0) + (v.pack ? I[v.pack].cap : 0);
export function weight(v) { let w = 0; for (const k in v.bag) w += I[k].wt * v.bag[k]; return w; }
export const freeWt = (v) => capacity(v) - weight(v);
export const count = (v, id) => v.bag[id] || 0;
export function fits(v, id, n) { const w = I[id].wt; return w <= 0 ? n : Math.max(0, Math.min(n, Math.floor((freeWt(v) + 1e-6) / w))); }
export function take(v, id, n) { const c = Math.min(n, v.bag[id] || 0); if (c <= 0) return 0; v.bag[id] -= c; if (v.bag[id] <= 0) delete v.bag[id]; return c; }
export const magSize = (g) => { const w = I[g.id]; return g.att.mag && w.xmag ? w.xmag : w.mag; };
export const canAttach = (gid, aid) => { const a = I[aid], s = I[gid]?.att?.[a.slot]; return !!s && s.includes(a.key); };
export const reloadTime = (g) => I[g.id].rl * (g.att.mag ? I[ID.xmag].rl : 1);
export const recoilMul = (g) => (g.att.muzzle ? I[g.att.muzzle].rec || 1 : 1) * (g.att.grip ? I[g.att.grip].rec || 1 : 1);
export const zoomOf = (g) => (g?.att?.sight ? I[g.att.sight].z : I[g?.id]?.zoomIron || 1.2);

// Loot: utežene tabele
const pool = (cat) => I.filter((q) => q.cat === cat && q.rar > 0);
const POOLS = { weapon: I.filter((q) => q.cat === 'weapon' && q.rar > 0), heal: I.filter((q) => (q.cat === 'heal' || q.cat === 'boost') && q.rar > 0), throw: pool('throw'), armor: I.filter((q) => ['helmet', 'vest', 'pack'].includes(q.cat) && q.rar > 0), att: pool('att'), ammo: pool('ammo') };
for (const q of POOLS.ammo) q.rar = { a556: 10, a762: 9, a9: 5, a45: 6, a12: 4, a300: 0 }[q.key] || 0; I.filter((q) => q.cat === 'ammo').forEach((q) => { q.rar = { a556: 10, a762: 9, a9: 5, a45: 6, a12: 4, a300: 0 }[q.key]; }); POOLS.ammo = I.filter((q) => q.cat === 'ammo' && q.rar > 0);
const pickW = (r, list, tier) => { let s = 0; const w = list.map((q) => { let k = q.rar; if (tier >= 2 && (q.lvl >= 2 || ['SR', 'DMR', 'AR', 'LMG'].includes(q.cls) || ['x4', 'x6', 'x8', 'comp', 'supp', 'grip', 'xmag', 'medkit'].includes(q.key))) k *= tier === 3 ? 2.2 : 1.45; if (tier === 3 && (q.lvl === 1 || q.cls === 'P' || q.slot === 'm')) k *= 0.4; s += k; return k; }); let t = r() * s; for (let i = 0; i < w.length; i++) { t -= w[i]; if (t <= 0) return list[i]; } return list[list.length - 1]; };

// Deterministično: enako pri vseh glede na seme tekme. Vrne [{i, id, n, x, y, z}]
export function genLoot(spots, r, col) {
  // strelivo poleg orožja: zasuči odmik, če bi predmet obtičal v zidu ali omari ali visel čez rob
  const free = (s, x, z) => { const l = Math.hypot(x, z); return !col.ray(s[0], s[1] + 0.18, s[2], x / l, 0, z / l, l + 0.16, false, false) && Math.abs(col.support(s[0] + x, s[2] + z, 0.05, s[1] + 0.3) - s[1]) < 0.12; };
  const out = []; const put = (s, id, n, ox = 0, oz = 0) => { if ((ox || oz) && col) { let q = 0; for (; q < 4 && !free(s, ox, oz); q++) [ox, oz] = [oz, -ox]; if (q === 4) { ox *= 0.35; oz *= 0.35; } } out.push({ i: out.length, id, n, x: s[0] + ox, y: s[1], z: s[2] + oz }); };
  for (const s of spots) {
    const tier = s[3]; if (r() > (tier === 3 ? 0.62 : tier === 2 ? 0.47 : 0.52)) continue; const k = r();
    if (k < 0.33) { const w = pickW(r, POOLS.weapon, tier); put(s, w.id, 1); if (w.ammo) { const a = I[ID[w.ammo]]; put(s, a.id, a.box, 0.42, 0.1); if (r() < 0.7) put(s, a.id, a.box, 0.3, 0.42); } const q = w.att?.sight; if (q && r() < 0.24) put(s, ID[q.includes('x2') && r() < 0.3 ? 'x2' : 'red'], 1, -0.36, 0.16); } // merek ob orožju
    else if (k < 0.45) { const a = pickW(r, POOLS.ammo, tier); put(s, a.id, a.box); }
    else if (k < 0.64) { const a = pickW(r, POOLS.heal, tier); put(s, a.id, a.stack); if (r() < 0.25) { const b = pickW(r, POOLS.heal, tier); put(s, b.id, b.stack, 0.4, 0.1); } }
    else if (k < 0.82) put(s, pickW(r, POOLS.armor, tier).id, 1);
    else if (k < 0.935) put(s, pickW(r, POOLS.att, tier).id, 1);
    else put(s, pickW(r, POOLS.throw, tier).id, 1);
  }
  return out;
}
export function airdropLoot(r) { const l = [[r() < 0.45 ? ID.awm : r() < 0.6 ? ID.groza : ID.m249, 1]]; l.push(l[0][0] === ID.awm ? [ID.a300, 20] : l[0][0] === ID.groza ? [ID.a762, 90] : [ID.a556, 200]); l.push([r() < 0.5 ? ID.helm3 : ID.vest3, 1], [r() < 0.5 ? ID.medkit : ID.adren, 1], [r() < 0.5 ? ID.x8 : ID.x6, 1], [r() < 0.5 ? ID.supp : ID.xmag, 1]); if (r() < 0.5) l.push([ID.pack3, 1]); return l; }
