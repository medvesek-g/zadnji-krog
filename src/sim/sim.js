// Avtoritativna simulacija tekme (teče pri gostitelju: Web Worker ali Node)
import { rng, clamp, dist2, wrapPi } from '../shared/rng.js';
import { PLACES, SEA } from '../shared/mapdef.js';
import * as IT from '../shared/items.js';
import * as BAL from '../shared/ballistics.js';
import { ITEMS, ID } from '../shared/items.js';
import { BOOST, EYE, HEIGHT, PR, hitChar, stepChar, fallDamage } from '../shared/motion.js';
import { VTYPES, newVehicle, stepVehicle, seatPos, rayVehicle, pushVehicle } from '../shared/vehicle.js';
import { stepGrenade } from '../shared/grenade.js'; import { Foliage } from './foliage.js';
import { Bot } from './bot.js'; import { cleanFit, botFit } from '../shared/obleka.js';
import { nodePos } from './nav.js';

export const M = { GROUND: 0, PLANE: 1, FREE: 2, CHUTE: 3, SWIM: 4, VEH: 5, DEAD: 6 };
export const PLANE_Y = 430, PLANE_V = 82;
export const ZONES = [ // čakanje, krčenje, polmer, škoda/s
  [150, 110, 620, 0.5], [110, 80, 340, 0.8], [85, 62, 180, 1.4], [66, 50, 92, 2.6], [50, 42, 44, 4.5], [36, 34, 17, 7], [20, 45, 0, 11],
];
// koliko igralcev naj bi bilo še živih (delež) ob začetku posamezne stopnje kroga - boti se med seboj zadržujejo, če jih je premalo
const PACE = [1, 0.68, 0.52, 0.4, 0.3, 0.21, 0.13, 0.05];
const NAMES = 'Jaka Luka Matic Žan Nejc Rok Tilen Gašper Anže Blaž Miha Urban Klemen Domen Jure Matej Primož Gregor Sašo Boštjan Vid Lovro Tjaš Aljaž Maja Nika Eva Sara Tina Petra Katja Manca Neža Lara Ajda Špela Urška Tjaša Zala Pia Zoki Fuzbal Kekec Bedanec Brincelj Kosobrin Pehta Mojca Martin Krpan Erazem Brdavs Medo Volk Ris Gams Sokol Orel Jazbec Kuna'.split(' ');

const V3 = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
// vrnitev v igro po smrti: odprta do zadnjih treh zožanj, čaka se dlje, čim manjši je krog
export const RESP_END = ZONES.length - 3; const RESP_WAIT = [10, 14, 18, 22, 25];
export class Sim {
  constructor(W, nav, opts) {
    this.W = W; this.nav = nav; this.fol = W.fol ||= new Foliage(W); this.o = { bots: 50, squad: 'mix', diff: 1, speed: 1, resp: 'off', respEnd: RESP_END, ...opts }; this.seed = opts.seed >>> 0; this.r = rng(this.seed ^ 0x5bd1e995);
    this.t = 0; this.tickN = 0; this.phase = 'plane'; this.chars = []; this.bots = []; this.shots = []; this.bullets = []; this.grens = []; this.smokes = []; this.fires = []; this.out = []; this.priv = new Map(); this.ended = false;
    W.col.doorOpen.fill(0); this.doorLog = {};
    // loot
    this.items = new Map(); this.cells = new Map(); for (const q of IT.genLoot(W.loot, rng(this.seed), W.col)) this._addItem(q); this.nextItem = 20000; this.removed = []; this.added = new Map(); this.boxes = [];
    // vozila
    this.veh = []; const vr = rng(this.seed + 77); const spots = W.vehicles.slice(); for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(vr() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; } W.vehs = this.veh;
    let cars = 0; for (const s of spots) { if (this.veh.length >= 60) break; if (s.k === 'car') { if (cars >= 48) continue; cars++; } const k = s.k === 'boat' ? 'boat' : vr.pick(['jeep', 'jeep', 'sedan', 'sedan', 'buggy', 'buggy', 'moto']); this.veh.push(newVehicle(this.veh.length, k, s.x, s.k === 'boat' ? 0 : W.terrain.h(s.x, s.z), s.z, s.yaw)); }
    // kolesa: ob stojalih in pred nekaterimi hišami
    { const add = (x, z, yaw) => { const y = W.terrain.h(x, z); if (this.veh.length >= 118 || y < 0.6 || !W.col.free(x, z, 0.5, y + 0.4, y + 1.3) || W.roadDist(x, z) < 0.3 || this.veh.some((v) => dist2(v.x, v.z, x, z) < 1.1)) return false; const open = (a) => [0.8, 1.4, 2, 2.8, 3.6].every((d) => { const X = x - Math.sin(a) * d, Z = z - Math.cos(a) * d, Y = W.terrain.h(X, Z); return Math.abs(Y - y) < 1.5 && W.col.free(X, Z, 0.4, Y + 0.4, Y + 1.3); }), a = [0, Math.PI, 1.57, -1.57].map((q) => yaw + q).find(open); if (a === undefined) return false; this.veh.push(newVehicle(this.veh.length, 'kolo', x, y, z, a)); return true; }; for (const p of W.placements) if (p.type === 'stojalo') { let n = 1 + (vr() < 0.45 ? 1 : 0); for (const [u, q] of [[0.3, 1.3], [-0.9, 1.3], [-0.3, -1.3], [0.9, -1.3]]) if (n && add(p.x + u * p.c + q * p.s, p.z - u * p.s + q * p.c, p.yaw + (q > 0 ? 0 : Math.PI))) n--; }
      const H = W.placements.filter((p) => ['house2', 'cottage', 'cabin', 'school', 'shop'].includes(p.type)); for (let k = 0, n = 0; k < 160 && n < 30 && H.length; k++) { const p = H.splice(Math.floor(vr() * H.length), 1)[0], o = p.prefab.nodes.find((q) => q.out); if (!o) continue; const l = Math.hypot(o.x, o.z) || 1, a = vr() < 0.5 ? 2.2 : -2.2, x = o.x - (o.z / l) * a, z = o.z + (o.x / l) * a; if (add(p.x + x * p.c + z * p.s, p.z - x * p.s + z * p.c, p.yaw + Math.atan2(o.z, -o.x) + (vr() - 0.5) * 0.5)) n++; } }
    // letalo
    const a = this.r() * Math.PI * 2, off = (this.r() - 0.5) * 620; const dx = Math.sin(a), dz = Math.cos(a), L = 1500; this.plane = { x0: -dx * L + dz * off, z0: -dz * L - dx * off, dx, dz, L: L * 2, y: PLANE_Y, v: PLANE_V };
    // krog
    this.zone = { i: 0, st: 'wait', t0: 0, t1: 0, c: [0, 0, 1700], n: null, d: ZONES[0][3] }; this._nextCircle(); this.zone.t1 = this.plane.L / PLANE_V + ZONES[0][0] * this.o.speed;
    this.drops = []; this.nextDrop = this.zone.t1 + 30; this.red = null; this.nextRed = this.zone.t1 + 90; this.booms = []; this.killN = 0;
  }
  respOpen() { return (this.o.resp === 'human' || this.o.resp === 'all') && this.zone.i < this.o.respEnd && !this.ended; }
  inGame(c) { return !c.dead || c.respAt > 0; } // živ ali čaka na vrnitev
  // skok nazaj v igro: s padalom v naslednji krog, blizu soigralca in stran od nasprotnikov
  respawn(c) {
    const T = this.W.terrain, z = this.zone, [nx, nz, nr] = z.n || z.c, foes = this.chars.filter((q) => !q.dead && q.team !== c.team && q.mode !== M.PLANE), mates = this.chars.filter((q) => q !== c && q.team === c.team && !q.dead && !q.knocked && (!q.human || q.connected) && q.mode !== M.PLANE && this.inZone(q.x, q.z)), mate = mates.find((q) => q.human) || mates[0]; let bx = nx, bz = nz, bs = -1e9;
    for (let k = 0; k < 28; k++) { const a = this.r() * 6.283; let x, zz; if (mate && k < 20) { const d = 45 + this.r() * 75; x = mate.x + Math.sin(a) * d; zz = mate.z + Math.cos(a) * d; } else { const d = Math.sqrt(this.r()) * nr * 0.8; x = nx + Math.sin(a) * d; zz = nz + Math.cos(a) * d; } if (Math.abs(x) > 1100 || Math.abs(zz) > 1100 || T.h(x, zz) < 1.5) continue; let d = 170; for (const q of foes) d = Math.min(d, dist2(q.x, q.z, x, zz)); const s = d + this.r() * 30 + (mate && k < 20 ? 60 : 0); if (s > bs) { bs = s; bx = x; bz = zz; } }
    Object.assign(c, { dead: false, respAt: 0, x: bx, y: Math.max(T.h(bx, bz), 0) + 300, z: bz, vx: 0, vy: -8, vz: 0, hp: 100, boost: 0, knocked: false, knockN: 0, reviver: 0, by: -1, byW: undefined, act: null, rel: null, veh: -1, seat: -1, mode: M.FREE, stance: 0, lean: 0, ads: false, sprint: false, ground: false, water: false, vault: null, place: 0, diedT: 0, zAcc: 0, bAcc: 0, fireFlag: 0, slot: 3, lastHit: null, resps: (c.resps || 0) + 1 }); c.epoch++;
    c.inv = IT.newInv(); c.inv.w[2] = { id: ID.p18, mag: IT.magSize({ id: ID.p18, att: {} }), att: {} }; c.inv.bag[IT.AMMO_ID(ID.p18)] = 34; c.inv.bag[ID.bandage] = 3; c.invDirty = true; this.aliveN++;
    if (c.bot) { const b = c.bot, l = b.lootPlaces(bx, bz, 170).filter((p) => this.inZone(p.x, p.z)).slice(0, 6), p = l.length ? this.r.pick(l) : null; Object.assign(b, { wp: [], goal: null, target: null, vis: false, alert: null, landed: false, drive: null, idle: 0, firstPl: p, dropAt: { x: bx, z: bz } }); if (p) { const q = nodePos(p, p.prefab.nodes.findIndex((n) => n.out)); b.dropAt = { x: q[0], z: q[2] }; } }
    this.emit('resp', c.id, this.aliveN); this.tell(c.id, 'pos', c.epoch, c.x, c.y, c.z, M.FREE, 0, c.vy, 0);
  }
  calm() { const z = this.zone, f = z.st === 'done' ? 1 : clamp((this.t - z.t0) / Math.max(1, z.t1 - z.t0), 0, 1), i = z.i, a = PACE[i] ?? 0, b = PACE[i + 1] ?? 0, u = z.st === 'wait' ? f * 0.55 : 0.55 + f * 0.45; return this.aliveN < (a + (b - a) * u) * this.chars.length; }
  emit(...e) { this.out.push(e); }
  tell(id, ...e) { if (!this.chars[id]?.human) return; let l = this.priv.get(id); if (!l) this.priv.set(id, (l = [])); l.push(e); }

  // --- predmeti
  _cell(x, z) { return Math.floor((x + 1200) / 16) * 256 + Math.floor((z + 1200) / 16); }
  _addItem(q) { this.items.set(q.i, q); const k = this._cell(q.x, q.z); let l = this.cells.get(k); if (!l) this.cells.set(k, (l = new Set())); l.add(q); return q; }
  spawnItem(id, n, x, y, z, extra) { const q = { i: this.nextItem++, id, n, x, y, z, ...extra }; this._addItem(q); this.added.set(q.i, q); this.emit('+', this.itemPack(q)); return q; }
  itemPack(q) { return [q.i, q.id, q.n, +q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2), q.b || 0, q.g ? [q.g.mag, q.g.att] : 0, q.dur || 0]; }
  removeItem(q) { if (!this.items.delete(q.i)) return false; this.cells.get(this._cell(q.x, q.z))?.delete(q); if (!this.added.delete(q.i)) this.removed.push(q.i); this.emit('-', q.i); return true; }
  itemsNear(x, z, r, fn) { const i0 = Math.floor((x - r + 1200) / 16), i1 = Math.floor((x + r + 1200) / 16), j0 = Math.floor((z - r + 1200) / 16), j1 = Math.floor((z + r + 1200) / 16); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = this.cells.get(i * 256 + j); if (l) for (const q of l) { const d = dist2(q.x, q.z, x, z); if (d <= r) fn(q, d); } } }

  // --- igralci
  addChar(o) {
    const c = { id: this.chars.length, name: o.name, team: o.team, human: !!o.human, fit: cleanFit(o.fit, o.skin | 0), x: 0, y: PLANE_Y, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, stance: 0, lean: 0, mode: M.PLANE, ground: false, water: false, vault: null, hp: 100, boost: 0, knocked: false, knockN: 0, bleed: 0, dead: false, inv: IT.newInv(), slot: 3, ads: false, sprint: false, act: null, rel: null, veh: -1, seat: -1, kills: 0, dmg: 0, revs: 0, shotsT: -9, fireT: 0, fireFlag: 0, epoch: 1, lastU: -1, by: -1, place: 0, diedT: 0, connected: true, hurtT: -99, dist: 0 };
    c.inv.w[3] = null; this.chars.push(c); return c;
  }
  setup(humans) {
    const r = this.r; // način: 'team' vsi skupaj, 'duo' pari (h.g = številka para), 'solo' vsak zase
    const gs = []; humans.forEach((h, i) => { const k = this.o.mode === 'solo' ? 's' + i : this.o.mode === 'duo' ? 'd' + h.g : 't'; let t = gs.indexOf(k); if (t < 0) t = gs.push(k) - 1; this.addChar({ name: h.name, team: t, human: true, fit: h.fit, skin: h.skin }); }); this.hteams = gs.length; this.gone = new Set(); this.humans = this.chars.slice();
    const names = NAMES.slice(); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    let left = this.o.bots, team = Math.max(1, this.hteams), k = 0; while (left > 0) { const sz = Math.min(left, this.o.squad === 'solo' ? 1 : this.o.squad === 'duo' ? 2 : this.o.squad === 'squad' ? 4 : r.pick([1, 1, 2, 2, 3, 4])); const members = []; for (let i = 0; i < sz; i++) { const c = this.addChar({ name: names[k % names.length] + (k >= names.length ? k : ''), team, fit: botFit(r) }); k++; const b = new Bot(this, c); this.bots.push(b); c.bot = b; members.push(b); } for (const b of members) b.mates = members.filter((q) => q !== b); members[0].planDrop(members); left -= sz; team++; }
    this.teams = team; this.aliveN = this.chars.length;
  }
  startInfo() { return { seed: this.seed, plane: this.plane, roster: this.chars.map((c) => [c.id, c.name, c.team, c.human ? 1 : 0, c.fit]), zone: this.zonePack(), opts: this.o, veh: this.veh.map((v) => [v.id, v.k, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2), +v.yaw.toFixed(3), v.dead ? 1 : 0]) }; }
  fullState() { return { removed: this.removed, added: [...this.added.values()].map((q) => this.itemPack(q)), doors: this.doorLog, boxes: this.boxes, dead: this.chars.filter((c) => c.dead).map((c) => c.id), alive: this.aliveN, drops: this.drops.map((d) => [d.id, d.x, d.z, d.y, d.t0, d.t1, d.open ? 1 : 0]) }; }

  planePos(t = this.t) { const p = this.plane, d = p.v * t; return { x: p.x0 + p.dx * d, z: p.z0 + p.dz * d, y: p.y, done: d > p.L - 200, d }; }

  // --- krog
  _nextCircle() {
    const z = this.zone, R = ZONES[z.i][2], [cx, cz, cr] = z.i === 0 && !z.n ? [0, 0, 1000] : z.n || z.c; let x = cx, y = cz; const T = this.W.terrain;
    for (let k = 0; k < 60; k++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * Math.max(0, cr - R) * (z.i === 0 ? 1.15 : 0.95); x = cx + Math.sin(a) * d; y = cz + Math.cos(a) * d; if (T.h(x, y) > 1.5 && (x < 350 || x > 560 || R > 100) && Math.hypot(x, y) < 900) break; }
    z.n = [x, y, R];
  }
  zonePack() { const z = this.zone; return { i: z.i, st: z.st, t0: z.t0, t1: z.t1, c: z.c, n: z.n }; }
  zoneNow() { const z = this.zone; if (z.st !== 'shrink') return z.c; const k = clamp((this.t - z.t0) / (z.t1 - z.t0), 0, 1); return [z.c[0] + (z.n[0] - z.c[0]) * k, z.c[1] + (z.n[1] - z.c[1]) * k, z.c[2] + (z.n[2] - z.c[2]) * k]; }
  tickZone() {
    const z = this.zone; if (this.t < z.t1) return; const sp = this.o.speed;
    if (z.st === 'wait') { z.st = 'shrink'; z.t0 = this.t; z.t1 = this.t + ZONES[z.i][1] * Math.sqrt(sp); z.d = ZONES[z.i][3]; if (z.i === 0) z.c = [z.n[0] * 0.3, z.n[1] * 0.3, 1290]; }
    else if (z.st === 'shrink') { z.c = z.n.slice(); if (z.i + 1 >= ZONES.length) { z.st = 'done'; z.t1 = Infinity; } else { z.i++; z.st = 'wait'; z.t0 = this.t; z.t1 = this.t + ZONES[z.i][0] * sp; this._nextCircle(); } }
    this.emit('zone', this.zonePack());
  }
  inZone(x, z, k = 1) { const q = this.zoneNow(); return dist2(x, z, q[0], q[1]) < q[2] * k; }

  // --- glavni korak
  tick(dt) {
    this.t += dt; this.tickN++; const W = this.W;
    if (this.phase === 'plane') { const p = this.planePos(); if (p.done) { for (const c of this.chars) if (c.mode === M.PLANE) this.jump(c); this.phase = 'play'; } }
    this.tickZone(); for (const c of this.chars) if (c.respAt && this.t >= c.respAt && !this.ended) { if (!c.human || c.connected) this.respawn(c); else if (this.t - c.discT > 60) c.respAt = 0; }
    for (const b of this.bots) { const c = b.c; if (c.dead) continue; if (c.mode === M.PLANE) { const p = this.planePos(); c.x = p.x; c.y = p.y; c.z = p.z; } b.update(dt); }
    for (const c of this.humans) if (!c.dead) { if (c.mode === M.PLANE) { const p = this.planePos(); c.x = p.x; c.y = p.y; c.z = p.z; } if (!c.connected) { if (c.mode === M.FREE || c.mode === M.CHUTE) { c.mode = M.CHUTE; c.y -= 7 * dt; const g = Math.max(this.W.col.groundAt(c.x, c.z, 0.3, c.y + 1.5), SEA - 1.1); if (c.y <= g) { c.y = g; c.mode = g < SEA - 0.8 ? M.SWIM : M.GROUND; } } if (this.t - c.discT > 120) this.kill(c, null, 'disc'); } }
    this.tickVehicles(dt);
    for (const c of this.chars) if (!c.dead) this.tickChar(c, dt);
    this.tickBullets(dt); this.tickGrens(dt); this.tickSpecial(dt);
    if (this.tickN % 15 === 0) this.checkEnd();
    void W;
  }
  tickChar(c, dt) {
    if (c.veh >= 0) { const v = this.veh[c.veh]; if (!v || v.dead) { this.exitVeh(c); } else { seatPos(v, c.seat, c); if (!c.human) c.yaw = c.seat ? c.yaw : v.yaw; } }
    // krog
    if (c.mode !== M.PLANE && this.zone.st !== 'x') { const z = this.zoneNow(); if (dist2(c.x, c.z, z[0], z[1]) > z[2]) { c.zAcc = (c.zAcc || 0) + dt; if (c.zAcc >= 1) { c.zAcc -= 1; this.damage(c, ZONES[Math.min(this.zone.i, ZONES.length - 1)][3] * (this.zone.st === 'wait' && this.zone.i > 0 ? 0.8 : 1), null, 'zone', 3); } } }
    if (c.dead) return;
    if (c.boost > 0) { if (!c.knocked && c.hp < 100) c.hp = Math.min(100, c.hp + BOOST.heal(c.boost) * dt); c.boost = Math.max(0, c.boost - dt * BOOST.dec); }
    if (c.knocked && !c.reviver) { c.hp -= dt * (0.9 + c.knockN * 0.7); if (c.hp <= 0) this.kill(c, this.chars[c.by] || null, c.byW || 'bleed'); }
    // dejanja
    const a = c.act; if (a) {
      if (a.k === 'rev') { const q = this.chars[a.id]; if (!q || q.dead || !q.knocked || dist2(q.x, q.z, c.x, c.z) > 2.8) this.cancelAct(c); }
      if (c.act && this.t >= a.t1) this.finishAct(c);
    }
    if (c.rel && this.t >= c.rel.t1) this.finishReload(c);
  }
  disc(c) { c.connected = false; c.discT = this.t; c.rel = null; c.fireFlag = 0; if (c.act) this.cancelAct(c); if (c.veh >= 0) this.exitVeh(c); }
  cancelAct(c) { if (!c.act) return; if (c.act.k === 'rev') { const q = this.chars[c.act.id]; if (q) { q.reviver = 0; if (q.human) this.tell(q.id, 'berev', 0); } } c.act = null; this.tell(c.id, 'act', null); }
  finishAct(c) {
    const a = c.act; c.act = null; this.tell(c.id, 'act', null, 1);
    if (a.k === 'rev') { const q = this.chars[a.id]; if (q && q.knocked && !q.dead) { q.knocked = false; q.hp = 12; q.reviver = 0; q.stance = 1; c.revs++; this.emit('rev', q.id, c.id); if (q.human) this.tell(q.id, 'up'); } return; }
    const i = ITEMS[a.id]; if (!IT.take(c.inv, a.id, 1)) return; c.invDirty = true;
    if (i.cat === 'heal') c.hp = i.to ? Math.max(c.hp, Math.min(100, i.to)) : Math.max(c.hp, Math.min(i.cap, c.hp + i.hp)); else c.boost = Math.min(100, c.boost + i.b);
  }
  startUse(c, id) {
    const i = ITEMS[id]; if (!i || (i.cat !== 'heal' && i.cat !== 'boost') || c.knocked || c.dead || c.act || !IT.count(c.inv, id) || c.mode === M.PLANE || c.mode === M.FREE || c.mode === M.CHUTE || c.mode === M.SWIM) return false;
    if (i.cat === 'heal' && c.hp >= i.cap) { this.tell(c.id, 'msg', 'Zdravje je že dovolj visoko za ta predmet'); return false; } if (i.cat === 'boost' && c.boost >= 100) return false;
    c.rel = null; c.act = { k: 'use', id, t0: this.t, t1: this.t + i.t }; this.tell(c.id, 'act', 'use', i.t, id); return true;
  }
  startRevive(c, id) { const q = this.chars[id]; if (!q || !q.knocked || q.dead || q.team !== c.team || c.knocked || c.dead || c.act || q.reviver || dist2(q.x, q.z, c.x, c.z) > 2.6) return false; q.reviver = 1; c.act = { k: 'rev', id, t0: this.t, t1: this.t + 7 }; this.tell(c.id, 'act', 'rev', 7, id); this.tell(q.id, 'berev', 7, c.id); return true; }
  gun(c) { return c.slot < 3 ? c.inv.w[c.slot] : null; }
  startReload(c) { const g = this.gun(c); if (!g || c.rel || c.knocked || c.dead) return false; const cap = IT.magSize(g), a = IT.AMMO_ID(g.id); if (g.mag >= cap || !IT.count(c.inv, a)) return false; if (c.act) this.cancelAct(c); const w = ITEMS[g.id], one = w.one && !(w.clip && g.mag === 0), t = one ? w.one + 0.35 : IT.reloadTime(g) * (w.bolt && g.mag > 0 ? 0.75 : 1); c.rel = { t1: this.t + t, slot: c.slot, g, one }; this.tell(c.id, 'rel', t); return true; }
  cancelRel(c) { if (!c.rel) return; c.rel = null; this.tell(c.id, 'reld'); }
  finishReload(c) { const r = c.rel; c.rel = null; if (c.inv.w[r.slot] !== r.g || c.slot !== r.slot) return; const n = IT.take(c.inv, IT.AMMO_ID(r.g.id), r.one ? 1 : IT.magSize(r.g) - r.g.mag); r.g.mag += n; c.invDirty = true; if (r.one && n && r.g.mag < IT.magSize(r.g) && IT.count(c.inv, IT.AMMO_ID(r.g.id))) { const t = ITEMS[r.g.id].one; c.rel = { ...r, t1: this.t + t }; this.tell(c.id, 'rel', t, 1); return; } this.tell(c.id, 'reld'); }
  setSlot(c, s) { if (c.knocked || s < 0 || s > 4 || (s < 3 && !c.inv.w[s])) return; if (c.slot !== s) { c.slot = s; c.rel = null; c.eqT = this.t; } }

  // --- pobiranje; vrne true ob uspehu
  pick(c, q, slot = -1) {
    if (!this.items.has(q.i) || c.dead || c.knocked) return false; const i = ITEMS[q.id], v = c.inv; const y = c.y + 0.1;
    if (i.cat === 'weapon') {
      let s; if (i.slot === 'm') s = 3; else if (i.slot === 's') s = 2; else { s = (slot === 0 || slot === 1) && !v.w[slot] ? slot : !v.w[0] ? 0 : !v.w[1] ? 1 : slot === 0 || slot === 1 ? slot : c.slot < 2 ? c.slot : 0; }
      const old = v.w[s]; if (!this.removeItem(q)) return false; if (old && old.id !== ID.fist) { this.dropGun(c, old); } v.w[s] = i.slot === 'm' ? { id: q.id, mag: 0, att: {}, mode: 0 } : IT.newGun(q.id, q.g?.mag || 0, q.g?.att || {});
      if (c.slot === 3 && i.slot !== 'm') this.setSlot(c, s); if (c.rel && v.w[c.rel.slot] !== c.rel.g) this.cancelRel(c); c.invDirty = true;
      if (i.slot !== 'm') for (const k in v.bag) if (ITEMS[k].cat === 'att') { const a = +k, sl = ITEMS[a].slot; if (!v.w[s].att[sl] && IT.canAttach(q.id, a)) { IT.take(v, a, 1); v.w[s].att[sl] = a; } }
      return true;
    }
    if (i.cat === 'helmet' || i.cat === 'vest') { const k = i.cat === 'helmet' ? 'helm' : 'vest', old = v[k]; if (old && i.lvl < ITEMS[old.id].lvl && !c.human) return false; if (!this.removeItem(q)) return false; if (old) this.spawnItem(old.id, 1, c.x + 0.3, y, c.z, { dur: old.dur }); v[k] = { id: q.id, dur: q.dur || i.dur }; c.invDirty = true; return true; }
    if (i.cat === 'pack') { const old = v.pack; if (old && (i.lvl < ITEMS[old].lvl || (i.lvl === ITEMS[old].lvl && (!c.human || (i.look || 0) === (ITEMS[old].look || 0))))) { if (c.human) this.tell(c.id, 'msg', 'Že imaš enak ali boljši nahrbtnik'); return false; } if (!this.removeItem(q)) return false; v.pack = q.id; if (old) this.spawnItem(old, 1, c.x + 0.3, y, c.z); c.invDirty = true; return true; }
    if (i.cat === 'att') { // na izbrano orožje, sicer samodejno
      if (slot >= 0 && slot < 3 && v.w[slot] && IT.canAttach(v.w[slot].id, q.id)) { const g = v.w[slot], old = g.att[i.slot]; if (old !== q.id) { if (!this.removeItem(q)) return false; g.att[i.slot] = q.id; if (old) this.spawnItem(old, 1, c.x + 0.3, y, c.z); if (i.slot === 'mag') g.mag = Math.min(g.mag, IT.magSize(g)); c.invDirty = true; return true; } }
      for (const s of [c.slot, 0, 1, 2]) { const g = v.w[s]; if (s < 3 && g && !g.att[i.slot] && IT.canAttach(g.id, q.id)) { if (!this.removeItem(q)) return false; g.att[i.slot] = q.id; c.invDirty = true; return true; } } }
    const n = IT.fits(v, q.id, q.n); if (n <= 0) { this.tell(c.id, 'msg', 'Nahrbtnik je poln'); return false; }
    if (n >= q.n) { if (!this.removeItem(q)) return false; } else { const rest = q.n - n; if (!this.removeItem(q)) return false; this.spawnItem(q.id, rest, q.x, q.y, q.z, { b: q.b }); }
    v.bag[q.id] = (v.bag[q.id] || 0) + n; c.invDirty = true; return true;
  }
  dropPos(c) { const a = this.r() * 6.28, d = 0.35 + this.r() * 0.45; let x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (!this.W.col.free(x, z, 0.1, c.y + 0.3, c.y + 0.8)) { x = c.x; z = c.z; } const g = this.W.col.groundAt(x, z, 0.1, c.y + 0.5); return [x, Math.max(g, c.water ? SEA - 0.1 : g), z]; }
  dropGun(c, g) { const p = this.dropPos(c); this.spawnItem(g.id, 1, p[0], p[1], p[2], { g: { mag: g.mag, att: { ...g.att } } }); }
  drop(c, m) {
    const v = c.inv, p = this.dropPos(c); if (c.dead) return;
    if (m.k === 'w') { const g = [0, 1, 2, 3].includes(m.s) && v.w[m.s]; if (!g) return; v.w[m.s] = null; this.dropGun(c, g); if (c.slot === m.s) { this.cancelRel(c); const n = [0, 1, 2, 3].find((s) => v.w[s]); c.slot = n ?? 3; } }
    else if (m.k === 'helm' || m.k === 'vest') { const a = v[m.k]; if (!a) return; v[m.k] = null; this.spawnItem(a.id, 1, p[0], p[1], p[2], { dur: a.dur }); this.trim(c); }
    else if (m.k === 'pack') { if (!v.pack) return; const o = v.pack; v.pack = 0; this.spawnItem(o, 1, p[0], p[1], p[2]); this.trim(c); }
    else if (m.k === 'bag') { const n = IT.take(v, m.id | 0, Math.max(1, Math.min(999, m.n | 0))); if (n) this.spawnItem(m.id | 0, n, p[0], p[1], p[2]); }
    c.invDirty = true;
  }
  trim(c) { const v = c.inv; let g = 200; while (IT.freeWt(v) < 0 && g-- > 0) { const k = Object.keys(v.bag).sort((a, b) => ITEMS[b].wt * v.bag[b] - ITEMS[a].wt * v.bag[a])[0]; if (!k) break; const i = ITEMS[k], over = -IT.freeWt(v), n = IT.take(v, k, Math.max(1, Math.ceil(over / i.wt))), p = this.dropPos(c); this.spawnItem(+k, n, p[0], p[1], p[2]); } }
  attach(c, id, s) { const v = c.inv, g = v.w[s]; if (!g || !IT.count(v, id) || !IT.canAttach(g.id, id)) return; const k = ITEMS[id].slot, old = g.att[k]; IT.take(v, id, 1); g.att[k] = id; if (old) v.bag[old] = (v.bag[old] || 0) + 1; if (k === 'mag') g.mag = Math.min(g.mag, IT.magSize(g)); c.invDirty = true; }
  moveAtt(c, s, k, to) { // dodatek neposredno z orožja na orožje (tudi pri polni torbi)
    const a = c.inv.w[s], b = c.inv.w[to]; if (!a || !b || a === b || !Object.hasOwn(a.att, k) || !a.att[k]) return; const id = a.att[k]; if (!IT.canAttach(b.id, id)) { this.tell(c.id, 'msg', 'Ta dodatek ne gre na to orožje'); return; }
    const o = b.att[k]; if (o && IT.canAttach(a.id, o)) { a.att[k] = o; b.att[k] = id; } else { b.att[k] = id; delete a.att[k]; if (o) { if (IT.fits(c.inv, o, 1)) c.inv.bag[o] = (c.inv.bag[o] || 0) + 1; else { const p = this.dropPos(c); this.spawnItem(o, 1, p[0], p[1], p[2]); } } }
    for (const g of [a, b]) { const m = IT.magSize(g); if (g.mag > m) { const am = IT.AMMO_ID(g.id); c.inv.bag[am] = (c.inv.bag[am] || 0) + g.mag - m; g.mag = m; } } this.trim(c); c.invDirty = true;
  }
  detach(c, s, k) { const v = c.inv, g = v.w[s]; if (!g || !Object.hasOwn(g.att, k) || !g.att[k]) return; const a = g.att[k]; delete g.att[k]; const m = IT.magSize(g); if (g.mag > m) { const am = IT.AMMO_ID(g.id); v.bag[am] = (v.bag[am] || 0) + g.mag - m; g.mag = m; } if (IT.fits(v, a, 1)) v.bag[a] = (v.bag[a] || 0) + 1; else { const p = this.dropPos(c); this.spawnItem(a, 1, p[0], p[1], p[2]); } this.trim(c); c.invDirty = true; }

  // --- vrata
  toggleDoor(i, open) { const d = this.W.doors[i]; if (!d) return; const o = open === undefined ? !this.W.col.doorOpen[i] : open; if (!!this.W.col.doorOpen[i] === !!o) return; this.W.col.setDoor(i, o); this.doorLog[i] = o ? 1 : 0; this.emit('door', i, o ? 1 : 0); }

  // --- skok iz letala
  jump(c) { if (c.mode !== M.PLANE) return; const p = this.planePos(); const bx = clamp(p.x, -1180, 1180), bz = clamp(p.z, -1180, 1180); c.mode = M.FREE; c.x = bx; c.z = bz; c.y = p.y; c.vx = this.plane.dx * 25; c.vz = this.plane.dz * 25; c.vy = -8; c.epoch++; this.tell(c.id, 'pos', c.epoch, c.x, c.y, c.z, M.FREE, c.vx, c.vy, c.vz); }

  // --- škoda. part: 0 glava,1 trup,2 okončine,3 brez oklepa
  damage(t, amt, by, wid, part) {
    if (t.dead || amt <= 0 || t.mode === M.PLANE) return 0; if (by && by !== t && by.team === t.team) { if (!(by.human && this.o.ff)) return 0; }
    let d = amt; const v = t.inv; const ar = part === 0 ? v.helm : part === 1 ? v.vest : null;
    if (ar) { const i = ITEMS[ar.id]; d *= 1 - i.red; ar.dur -= amt; if (ar.dur <= 0) { if (part === 0) v.helm = null; else v.vest = null; this.trim(t); } t.invDirty = true; }
    if (t.human && by && !by.human) d *= [0.55, 0.8, 1, 1.15][this.o.diff] ?? 1;
    if (t.knocked) d *= 0.8; t.hp -= d; if (by) { by.dmg += Math.min(d, 100); t.lastHit = { id: by.id, t: this.t }; }
    if (t.act && by) { /* zadetek prekine zdravljenje le botom */ if (!t.human && t.act.k === 'use') this.cancelAct(t); }
    t.hurtT = this.t; const w = typeof wid === 'number' ? wid : wid;
    if (t.human) this.tell(t.id, 'hurt', Math.round(d * 10) / 10, by ? by.x : t.x, by ? by.z : t.z, typeof w === 'string' ? w : 0);
    if (t.bot) t.bot.onHurt(by, d);
    if (t.hp <= 0) {
      const alive = this.chars.some((q) => q !== t && q.team === t.team && !q.dead && !q.knocked && (!q.human || q.connected));
      if (!t.knocked && alive && w !== 'disc') { t.knocked = true; t.knockN++; t.hp = 100; t.by = by && by !== t ? by.id : -1; t.byW = w; t.act && this.cancelAct(t); t.rel = null; t.stance = 1; if (t.veh >= 0) this.exitVeh(t); if (by && by !== t) by.knocks = (by.knocks || 0) + 1; this.emit('knock', t.id, by ? by.id : -1, w, part === 0 ? 1 : 0, by ? Math.round(dist2(by.x, by.z, t.x, t.z)) : 0); if (by?.human && by !== t) this.tell(by.id, 'hitm', Math.round(d), part, 2); }
      else { if (by?.human && by !== t) this.tell(by.id, 'hitm', Math.round(d), part, 3); const credit = t.knocked && t.by >= 0 ? this.chars[t.by] : by; this.kill(t, credit && credit !== t ? credit : by, w, part); }
    } else if (by?.human && by !== t) this.tell(by.id, 'hitm', Math.round(d), part, 1);
    return d;
  }
  kill(t, by, wid, part = 1) {
    if (t.dead) return; if (t.veh >= 0) this.exitVeh(t); if (t.act) this.cancelAct(t); t.dead = true; t.hp = 0; t.mode = M.DEAD; t.knocked = false; t.diedT = this.t; this.aliveN--; if (by && by !== t) { by.kills++; if (by.human) this.tell(by.id, 'kills', by.kills); }
    t.respAt = 0; if (wid !== 'disc' && this.respOpen() && (t.human ? t.connected : this.o.resp === 'all')) { t.respAt = this.t + (t.human ? RESP_WAIT[this.zone.i] ?? 25 : 18 + this.r() * 25); this.tell(t.id, 'wait', t.respAt); }
    const teamAlive = this.chars.some((q) => q.team === t.team && !q.dead); const teams = new Set(); for (const q of this.chars) if (this.inGame(q)) teams.add(q.team); const stays = teams.has(t.team); t.place = teams.size + (stays ? 0 : 1);
    this.emit('kill', t.id, by && by !== t ? by.id : -1, wid, part === 0 ? 1 : 0, by ? Math.round(dist2(by.x, by.z, t.x, t.z)) : 0, this.aliveN);
    this.dropBox(t); if (teamAlive && !this.chars.some((q) => q.team === t.team && !q.dead && !q.knocked)) for (const q of this.chars) if (q.team === t.team && !q.dead) this.kill(q, this.chars[q.by] || by, wid);
    if (!stays) for (const q of this.chars) if (q.team === t.team) q.place = teams.size + 1;
  }
  dropBox(t) {
    const v = t.inv, l = []; for (let s = 0; s < 4; s++) { const g = v.w[s]; if (g && g.id !== ID.fist) l.push([g.id, 1, { g: { mag: g.mag, att: g.att } }]); } if (v.helm) l.push([v.helm.id, 1, { dur: v.helm.dur }]); if (v.vest) l.push([v.vest.id, 1, { dur: v.vest.dur }]); if (v.pack) l.push([v.pack, 1, {}]); for (const k in v.bag) l.push([+k, v.bag[k], {}]);
    t.inv = IT.newInv(); t.slot = 3; if (!l.length) return; let g = this.W.col.groundAt(t.x, t.z, 0.3, t.y + 0.6); if (g < SEA) g = SEA - 0.15; const y = Math.min(t.y + 0.2, g) < g - 3 ? g : Math.max(g, Math.min(t.y, g + 0.3)); const b = { id: this.boxes.length + 1, x: +t.x.toFixed(2), y: +y.toFixed(2), z: +t.z.toFixed(2), n: t.name }; this.boxes.push(b); this.emit('box', b);
    for (const [id, n, ex] of l) { const a = this.r() * 6.28, d = this.r() * 0.5; this.spawnItem(id, n, t.x + Math.sin(a) * d, y, t.z + Math.cos(a) * d, { ...ex, b: b.id }); }
  }

  // --- streljanje
  partMul(w, part) { return part === 0 ? w.hs : part === 1 ? w.bs : w.ls; }
  bulletDmg(w, part, dist) { return w.d * this.partMul(w, part) * BAL.falloff(w, dist); }
  noise(c, x, z, loud, dirYaw, dirPitch, hitline) { for (const b of this.bots) if (!b.c.dead && b.c.team !== c.team && b.c.mode !== M.PLANE) b.onNoise(c, x, z, loud, hitline ? { yaw: dirYaw, pitch: dirPitch } : null); }
  shotNoise(c, g, yaw, pitch) { const w = ITEMS[g.id], q = g.att.muzzle && ITEMS[g.att.muzzle].quiet; this.noise(c, c.x, c.z, q ? 70 : w.cls === 'SR' || w.cls === 'LMG' ? 380 : w.cls === 'SMG' || w.cls === 'P' ? 230 : 320, yaw, pitch, true); this.shots.push([c.id, g.id, yaw, pitch, q ? 1 : 0]); c.shotsT = this.t; }
  botShot(c, g, yaw, pitch) {
    const w = ITEMS[g.id]; g.mag--; this.shotNoise(c, g, yaw, pitch); const n = w.pel || 1; const ox = c.x, oy = c.y + EYE[c.stance] - (c.veh >= 0 ? 0.5 : 0), oz = c.z;
    for (let i = 0; i < n; i++) { let y = yaw, p = pitch; if (w.pel) { const s = (w.sa * Math.PI) / 180; y += (this.r() + this.r() - 1) * s; p += (this.r() + this.r() - 1) * s; } const cp = Math.cos(p); this.bullets.push({ x: ox, y: oy, z: oz, vx: -Math.sin(y) * cp * w.v, vy: Math.sin(p) * w.v, vz: -Math.cos(y) * cp * w.v, o: c.id, w: g.id, d: 0 }); }
  }
  tickBullets(dt) {
    const B = this.bullets, W = this.W; for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; BAL.preBullet(b, dt); const sp = Math.hypot(b.vx, b.vy, b.vz), L = sp * dt, dx = b.vx / sp, dy = b.vy / sp, dz = b.vz / sp; let max = L, hit = null, part = 0, vh = null; const h = W.col.ray(b.x, b.y, b.z, dx, dy, dz, L); if (h) max = h.t;
      for (const v of this.veh) { if (v.dead || Math.abs(v.x - b.x) > L + 4 || Math.abs(v.z - b.z) > L + 4 || this.chars[b.o]?.veh === v.id) continue; const t = rayVehicle(v, b.x, b.y, b.z, dx, dy, dz, max); if (t >= 0 && t < max) { max = t; vh = v; } }
      const me = this.chars[b.o]; for (const c of this.chars) { if (c.dead || c === me || c.team === me.team || c.mode === M.PLANE) continue; if (Math.abs(c.x - b.x) > L + 3 || Math.abs(c.z - b.z) > L + 3) continue; c.sit = c.veh >= 0; const q = hitChar(c, b.x, b.y, b.z, dx, dy, dz, max); if (q && q.t < max + 0.001) { max = q.t; hit = c; part = q.part; vh = null; } }
      if (hit) { this.damage(hit, this.bulletDmg(ITEMS[b.w], part, b.d + max), me, b.w, part); B.splice(i, 1); continue; }
      if (vh) { this.hurtVeh(vh, ITEMS[b.w].d * 0.9, me); B.splice(i, 1); continue; }
      if (h || b.d > 700) { B.splice(i, 1); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; BAL.postBullet(b, dt, L, ITEMS[b.w]); b.d += L; if (b.y < -3) B.splice(i, 1);
    }
  }
  humanHit(c, m) { // odjemalec poroča zadetek svoje krogle
    const t = this.chars[m.id | 0], w = ITEMS[m.w | 0]; if (!t || !w || w.cat !== 'weapon' || c.dead) return; if (!c.inv.w.some((g) => g && g.id === m.w) && m.w !== ID.fist) return; const n = clamp(m.n | 0 || 1, 1, w.pel || 1), d = clamp(+m.d || 0, 0, 1000); if (w.slot === 'm') { if (dist2(t.x, t.z, c.x, c.z) > 4.5) return; this.damage(t, w.d * this.partMul(w, m.p), c, m.w, m.p); return; } if (this.t - c.shotsT > 4) return; for (let i = 0; i < n && !t.dead; i++) { if (t.knocked && i > 0 && !m.k) break; this.damage(t, this.bulletDmg(w, m.p, d), c, m.w, m.p); }
  }
  humanShot(c, m) { const g = this.gun(c); if (!g || g.mag <= 0 || c.dead || c.knocked) { c.invDirty = true; return; } if (c.act) this.cancelAct(c); c.rel = null; g.mag--; c.shotAck = m.n; this.shotNoise(c, g, +m.y || 0, +m.p || 0); }

  // --- vozila
  hurtVeh(v, d, by) { if (v.dead) return; v.hp -= d; v.touch = this.t; if (v.hp <= 0 && VTYPES[v.k].quiet) { v.dead = this.t; v.hp = 0; this.emit('vbust', v.id); for (const s of v.seats) if (s >= 0) this.exitVeh(this.chars[s]); return; } if (v.hp <= 0) { v.dead = this.t; v.hp = 0; this.emit('vboom', v.id, v.x, v.y, v.z); this.explode(v.x, v.y + 0.8, v.z, 7, 130, by, 'vehicle'); for (const s of v.seats) if (s >= 0) this.exitVeh(this.chars[s]); } }
  enterVeh(c, id, seat = -1) { const v = this.veh[id]; if (!v || v.dead || c.dead || c.knocked || c.veh >= 0) return false; if (dist2(v.x, v.z, c.x, c.z) > 5.5) return false; const s = seat >= 0 && v.seats[seat] < 0 ? seat : v.seats.indexOf(-1); if (s < 0) return false; if (v.seats.some((q) => q >= 0 && this.chars[q].team !== c.team)) return false; if (c.act) this.cancelAct(c); v.seats[s] = c.id; c.veh = id; c.seat = s; c.mode = M.VEH; c.stance = 0; c.lean = 0; v.touch = this.t; c.epoch++; this.tell(c.id, 'enter', c.epoch, id, s); return true; }
  reach(x, y, z, X, Y, Z) { const col = this.W.col, dx = X - x, dz = Z - z, dy = Y - y, d = Math.hypot(dx, dy, dz) || 1, f = (h, t) => !col.ray(x, y + h, z, dx / d, dy / d, dz / d, d, false, t); return f(1, true) && f(0.6, false); } // brez izstopa skozi zid ali čez ograjo
  exitVeh(c) {
    const v = this.veh[c.veh]; if (!v) { c.veh = -1; return; } v.seats[c.seat] = -1; const t = VTYPES[v.k], seat = c.seat; c.veh = -1; c.seat = -1; c.mode = M.GROUND; const col = this.W.col; let ok = false;
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), sd = t.seats[seat][0] <= 0 ? -1 : 1; for (const [a, b] of [[sd * (t.hw + 0.65), 0], [-sd * (t.hw + 0.65), 0], [0, -(t.hl + 0.7)], [0, t.hl + 0.7], [sd * (t.hw + 1.5), 0], [-sd * (t.hw + 1.5), 0]]) { const x = v.x + rx * a - Math.sin(v.yaw) * b, z = v.z + rz * a - Math.cos(v.yaw) * b, g = Math.max(col.groundAt(x, z, 0.2, v.y + 1.2), t.boat ? SEA - 1.2 : -99); if (g < v.y - 3 && !t.boat) continue; if (!col.free(x, z, PR, g + 0.5, g + 1.7) || !this.reach(v.x, v.y, v.z, x, g, z) || this.veh.some((w) => w !== v && pushVehicle(w, x, z, PR, g, g + 1.8))) continue; c.x = x; c.z = z; c.y = g; ok = true; break; }
    if (!ok) { c.x = v.x; c.z = v.z; c.y = v.y + t.h + 0.1; } c.ground = false; c.water = false; c.vx = v.vx * 0.4; c.vz = v.vz * 0.4; c.vy = 0; const sp = Math.hypot(v.vx, v.vz); c.epoch++; this.tell(c.id, 'pos', c.epoch, c.x, c.y, c.z, M.GROUND, c.vx, 0, c.vz); if (sp > 9 && !c.dead) this.damage(c, (sp - 8) * 3.2, null, 'fall', 3); v.touch = this.t;
  }
  seatVeh(c, s) { const v = this.veh[c.veh]; if (!v || s < 0 || s >= v.seats.length || v.seats[s] >= 0) return; v.seats[c.seat] = -1; v.seats[s] = c.id; c.seat = s; c.epoch++; this.tell(c.id, 'enter', c.epoch, c.veh, s); }
  tickVehicles(dt) {
    for (const v of this.veh) {
      const dr = v.seats[0] >= 0 ? this.chars[v.seats[0]] : null; const moving = Math.abs(v.sp) > 0.05 || v.air || Math.hypot(v.vx, v.vz) > 0.1;
      if (dr && dr.human) { v.touch = this.t; } else if (dr) { const imp = stepVehicle(this.W, v, dr.bot.drive || {}, dt); v.touch = this.t; if (imp > 7) this.crash(v, imp); } else if (moving || v.wake > 0) { v.wake = Math.max(0, (v.wake || 0) - dt); const imp = stepVehicle(this.W, v, { thr: 0, steer: 0, brake: !v.dead && Math.abs(v.sp) < 4 }, dt); v.touch = this.t; if (imp > 9) this.crash(v, imp); }
      if (!v.sunk) v.wet = 0; else if (!v.dead && (v.wet = (v.wet || 0) + dt) > 3.5) { v.dead = this.t; v.hp = 0; v.touch = this.t; for (const s of v.seats) if (s >= 0) { const c = this.chars[s]; this.exitVeh(c); this.tell(c.id, 'msg', VTYPES[v.k].quiet ? 'Kolo je potonilo' : 'Motor je zalila voda'); } } // potopljeno vozilo odpove brez eksplozije
      const sp = Math.hypot(v.vx, v.vz); if (sp > 6 && !v.dead) { const t = VTYPES[v.k]; for (const c of this.chars) { if (c.dead || c.veh >= 0 || c.mode === M.PLANE || Math.abs(c.x - v.x) > 4 || Math.abs(c.z - v.z) > 4 || Math.abs(c.y - v.y) > 1.6) continue; const co = Math.cos(v.yaw), si = Math.sin(v.yaw), dx = c.x - v.x, dz = c.z - v.z, lx = dx * co - dz * si, lz = dx * si + dz * co; if (Math.abs(lx) > t.hw + 0.3 || Math.abs(lz) > t.hl + 0.4) continue; if (this.t - (c.runT || -9) < 0.7) continue; c.runT = this.t; if (dr && dr.team === c.team) continue; this.damage(c, (sp - 4) * (t.quiet ? 2.5 : 7.5), dr, 'car', 3); if (!c.human) { c.vx = v.vx * 0.7; c.vz = v.vz * 0.7; c.vy = 3; c.ground = false; } } }
    }
  }
  crash(v, imp) { this.hurtVeh(v, (imp - 6) * 22, null); if (imp > 13) for (const s of v.seats) if (s >= 0) this.damage(this.chars[s], (imp - 12) * 3.2, null, 'crash', 3); }

  // --- bombe
  throwGren(c, id, p, vel, fuse) { const i = ITEMS[id]; if (!i || i.cat !== 'throw' || !IT.take(c.inv, id, 1)) return false; c.invDirty = true; const g = { id: (this.gid = (this.gid || 0) + 1), k: id, x: p[0], y: p[1], z: p[2], vx: vel[0], vy: vel[1], vz: vel[2], f: clamp(fuse, 0.05, 9), o: c.id, acc: 0 }; this.grens.push(g); this.emit('gr', g.id, id, g.x, g.y, g.z, g.vx, g.vy, g.vz, g.f, c.id); if (c.act) this.cancelAct(c); return true; }
  tickGrens(dt) {
    for (let i = this.grens.length - 1; i >= 0; i--) { const g = this.grens[i]; g.f -= dt; const hit = stepGrenade(this.W, g, dt); if (g.f <= 0 || (g.k === ID.molo && hit)) { this.grens.splice(i, 1); const by = this.chars[g.o]; this.emit('boom', g.id, g.k, +g.x.toFixed(2), +g.y.toFixed(2), +g.z.toFixed(2)); if (g.k === ID.frag) this.explode(g.x, g.y + 0.3, g.z, 9, 145, by, ID.frag); else if (g.k === ID.smoke) this.smokes.push({ x: g.x, y: g.y + 1, z: g.z, r: 5, t: this.t + 26, t0: this.t }); else this.fires.push({ x: g.x, y: g.y, z: g.z, r: 3.6, t: this.t + 9, o: g.o, a: 0 }); if (by) this.noise(by, g.x, g.z, 220); } }
    this.smokes = this.smokes.filter((s) => s.t > this.t); for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; if (f.t < this.t) { this.fires.splice(i, 1); continue; } f.a += dt; if (f.a >= 0.5) { f.a = 0; for (const c of this.chars) if (!c.dead && c.veh < 0 && dist2(c.x, c.z, f.x, f.z) < f.r && Math.abs(c.y - f.y) < 1.8) this.damage(c, 8.5, this.chars[f.o], ID.molo, 3); } }
  }
  explode(x, y, z, r, dmg, by, wid) {
    for (const c of this.chars) { if (c.dead || c.mode === M.PLANE) continue; const d = Math.hypot(c.x - x, c.y + 0.9 - y, c.z - z); if (d > r) continue; const cov = this.W.col.los(x, y + 0.2, z, c.x, c.y + (c.stance === 2 ? 0.3 : 1.1), c.z) ? 1 : 0.12; const k = 1 - d / r; this.damage(c, dmg * Math.min(1, k * 1.55) * cov, by, wid, 1); }
    for (const v of this.veh) if (!v.dead) { const d = Math.hypot(v.x - x, v.y + 0.7 - y, v.z - z); if (d < r && d > 0.01) this.hurtVeh(v, 900 * (1 - d / r), by); }
  }
  tickSpecial() {
    // zračna pošiljka
    if (this.t > this.nextDrop && this.zone.i < 5) { this.nextDrop = this.t + (95 + this.r() * 60) * this.o.speed; const n = this.zone.n; for (let k = 0; k < 40; k++) { const a = this.r() * 6.28, d = Math.sqrt(this.r()) * n[2] * 0.85, x = n[0] + Math.sin(a) * d, z = n[1] + Math.cos(a) * d, h = this.W.terrain.h(x, z); if (h < 1.5 || !this.W.col.free(x, z, 1.8, h + 0.3, h + 3) || this.W.col.support(x, z, 1.5, 999) > h + 1) continue; const D = { id: this.drops.length + 1, x: +x.toFixed(1), z: +z.toFixed(1), y: +h.toFixed(2), t0: this.t, t1: this.t + 34, open: false }; this.drops.push(D); this.emit('drop', D.id, D.x, D.z, D.y, D.t0, D.t1); break; } }
    for (const d of this.drops) if (!d.open && this.t >= d.t1) { d.open = true; for (const [id, n] of IT.airdropLoot(this.r)) { const a = this.r() * 6.28, q = 0.9 + this.r() * 0.3; this.spawnItem(id, n, d.x + Math.sin(a) * q, d.y, d.z + Math.cos(a) * q, { b: -d.id, g: IT.isGun(id) ? { mag: 0, att: {} } : undefined }); } this.emit('dropl', d.id); }
    // rdeče območje
    if (!this.red && this.t > this.nextRed && this.zone.i < 4) { const z = this.zoneNow(), a = this.r() * 6.28, d = Math.sqrt(this.r()) * z[2] * 0.7; this.red = { x: z[0] + Math.sin(a) * d, z: z[1] + Math.cos(a) * d, r: Math.min(130, z[2] * 0.35), t0: this.t, t1: this.t + 30, n: this.t + 6 }; this.emit('red', this.red.x, this.red.z, this.red.r, this.red.t0, this.red.t1); }
    if (this.red) { const q = this.red; if (this.t > q.t1) { this.red = null; this.nextRed = this.t + (110 + this.r() * 80) * this.o.speed; this.emit('red', 0); } else if (this.t > q.n) { q.n = this.t + 0.35 + this.r() * 0.8; const a = this.r() * 6.28, d = Math.sqrt(this.r()) * q.r, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, y = Math.max(0, this.W.col.groundAt(x, z, 0.3, 999)); this.emit('boom', 0, 'red', +x.toFixed(1), +y.toFixed(1), +z.toFixed(1)); this.explode(x, y + 0.5, z, 8, 110, null, 'red'); } }
  }
  checkEnd() {
    if (this.ended) return; const teams = new Map(); for (const c of this.chars) if (this.inGame(c)) teams.set(c.team, (teams.get(c.team) || 0) + 1);
    if (teams.size <= 1) { this.ended = true; const w = teams.size ? [...teams.keys()][0] : -1; for (const c of this.chars) if (c.team === w) c.place = 1; this.emit('end', w, this.stats(), this.chars.filter((c) => c.team === w).map((c) => c.id)); return; }
    for (let t = 0; t < this.hteams; t++) if (!teams.has(t) && !this.gone.has(t)) { this.gone.add(t); const st = this.stats(); for (const c of this.humans) if (c.team === t) this.tell(c.id, 'out', c.place, st); }
    const ho = this.humans.length > 0 && this.humans.every((c) => !this.inGame(c) || (!c.connected && this.t - c.discT > 15)); if (ho !== !!this.humansOut) { this.humansOut = ho; if (ho) this.emit('allout', this.stats()); else this.emit('allin'); }
  }
  stats() { return this.humans.map((c) => [c.id, c.name, c.kills, Math.round(c.dmg), c.revs, Math.round((c.dead ? c.diedT : this.t)), c.dead || this.ended ? c.place : 0, c.team]); }

  // --- sporočila igralcev
  update(c, m) { // {s,e,p:[x,y,z],r:[yaw,pitch],f,sl,v}
    if (c.dead || m.e !== c.epoch || !(m.s > c.lastU)) return; const p = m.p; if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite) || !Array.isArray(m.r) || m.r.length !== 2 || !m.r.every(Number.isFinite)) return; c.lastU = m.s; const f = m.f | 0; c.yaw = m.r[0]; c.pitch = clamp(m.r[1], -1.55, 1.55); c.stance = f & 3; c.ads = !!(f & 4); c.sprint = !!(f & 8); c.lean = ((f >> 4) & 3) - 1; c.inAir = !!(f & 64); c.fireFlag = f & 128; c.quiet = !!(f & 2048);
    if (c.mode === M.VEH) { const v = this.veh[c.veh]; if (v && c.seat === 0 && Array.isArray(m.v) && m.v.length === 9 && m.v.every(Number.isFinite) && !v.dead) { [v.x, v.y, v.z, v.yaw, v.pitch, v.roll, v.vx, v.vz, v.st] = m.v; v.sp = v.vx * -Math.sin(v.yaw) + v.vz * -Math.cos(v.yaw); v.sunk = !VTYPES[v.k].boat && this.W.terrain.h(v.x, v.z) < SEA - 0.9 && v.y < SEA - 0.5; } return; }
    if (c.mode === M.PLANE) return; const md = (f >> 8) & 7; if (md === M.GROUND || md === M.SWIM || md === M.FREE || md === M.CHUTE) c.mode = md; c.vx = (p[0] - c.x) * 12; c.vz = (p[2] - c.z) * 12; const sp = Math.hypot(c.vx, c.vz); if (sp > 12 && md === 0) { c.vx *= 12 / sp; c.vz *= 12 / sp; } c.dist += Math.min(5, dist2(p[0], p[2], c.x, c.z)); c.x = clamp(p[0], -1200, 1200); c.y = p[1]; c.z = clamp(p[2], -1200, 1200); c.water = c.mode === M.SWIM;
  }
  msg(c, m) {
    if (c.dead && m.t !== 'mark') return; const near = (x, z, r) => dist2(c.x, c.z, x, z) <= r;
    switch (m.t) {
      case 'jump': this.jump(c); break; case 'sh': this.humanShot(c, m); break; case 'hit': this.humanHit(c, m); break; case 'rl': this.startReload(c); break; case 'slot': this.setSlot(c, m.i | 0); if (c.act?.k === 'use') this.cancelAct(c); break;
      case 'pick': { const q = this.items.get(m.i); if (q && near(q.x, q.z, 4.2) && Math.abs(q.y - c.y) < 3 && c.mode !== M.VEH) this.pick(c, q, (m.s ?? -1) | 0); break; }
      case 'drop': this.drop(c, m); break; case 'use': this.startUse(c, m.id | 0); break; case 'cancel': this.cancelAct(c); break; case 'rev': this.startRevive(c, m.id | 0); break;
      case 'att': this.attach(c, m.id | 0, m.s | 0); break; case 'det': this.detach(c, m.s | 0, m.k); break; case 'swp': { const w = c.inv.w; [w[0], w[1]] = [w[1], w[0]]; if (c.slot < 2 && !w[c.slot]) c.slot = 1 - c.slot; this.cancelRel(c); c.invDirty = true; break; } case 'mva': this.moveAtt(c, m.s | 0, m.k, m.to | 0); break;
      case 'door': { const d = this.W.doors[m.i | 0]; if (d && near(d.x, d.z, 4) && !c.knocked) this.toggleDoor(m.i | 0); break; } case 'enter': this.enterVeh(c, m.v | 0, (m.s ?? -1) | 0); break; case 'exit': if (c.veh >= 0) this.exitVeh(c); break; case 'seat': if (c.veh >= 0) this.seatVeh(c, m.s | 0); break;
      case 'horn': { const v = this.veh[c.veh]; if (!v || c.seat !== 0 || v.dead || this.t < (v.hornT || 0)) break; v.hornT = this.t + 0.35; this.emit('horn', v.id); this.noise(c, v.x, v.z, VTYPES[v.k].quiet ? 60 : 170); break; }
      case 'crash': if (c.veh >= 0 && c.seat === 0) this.crash(this.veh[c.veh], clamp(+m.i || 0, 0, 60)); break; case 'vh': { const v = this.veh[m.id | 0], w = ITEMS[m.w | 0]; if (v && w && this.t - c.shotsT < 4) this.hurtVeh(v, (w.d || 10) * 0.9 * clamp(m.n | 0 || 1, 1, 9), c); break; }
      case 'thr': if (V3(m.p) && V3(m.v) && near(m.p[0], m.p[2], 6)) this.throwGren(c, m.k | 0, m.p, m.v, +m.f || 3); break; case 'mel': this.emit('mel', c.id); break; case 'fall': if (m.d > 0) this.damage(c, clamp(+m.d, 0, 400), null, 'fall', 3); break;
    }
  }
}
export { stepChar, fallDamage, HEIGHT, wrapPi, PLACES };
