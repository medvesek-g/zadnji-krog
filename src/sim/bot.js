// Umetna inteligenca bota: skok, loot, premikanje v krog, boj, zdravljenje, vožnja
import { clamp, dist2, wrapPi } from '../shared/rng.js';
import { PLACES, SEA } from '../shared/mapdef.js';
import * as IT from '../shared/items.js';
import * as BAL from '../shared/ballistics.js';
import { ITEMS, ID } from '../shared/items.js';
import { BOOST, EYE, SPEED, stepChar, tryVault, fallDamage } from '../shared/motion.js';
import { VTYPES } from '../shared/vehicle.js';
import { Nav, nodePos } from './nav.js';

const DIFF = [ // reakcija, napaka(rad), vid, agresivnost, hitrost obračanja
  { react: [0.9, 1.6], err: 0.03, note: 2.1, fov: 0.85, ear: 0.7, mem: 4, view: 140, aggr: 0.35, turn: 4.5, burst: 0.7 }, { react: [0.5, 1.0], err: 0.0185, note: 1.35, fov: 1, ear: 0.85, mem: 6, view: 200, aggr: 0.5, turn: 6.5, burst: 0.85 },
  { react: [0.32, 0.65], err: 0.0125, note: 0.85, fov: 1.1, ear: 1, mem: 8, view: 280, aggr: 0.6, turn: 9, burst: 1 }, { react: [0.2, 0.4], err: 0.0085, note: 0.5, fov: 1.2, ear: 1.15, mem: 9, view: 360, aggr: 0.7, turn: 12, burst: 1 },
];
const clear = (v) => (v < 0.25 ? 1 : v > 1.1 ? 0 : (1.1 - v) / 0.85); // delež vidnega skozi listje
const GUNV = { AR: 9, DMR: 8, SR: 7.5, LMG: 8.5, SMG: 7, SG: 5.5, P: 3 };
const IDEAL = { AR: 55, DMR: 110, SR: 150, LMG: 60, SMG: 22, SG: 9, P: 16, M: 1 };
const M = { GROUND: 0, PLANE: 1, FREE: 2, CHUTE: 3, SWIM: 4, VEH: 5, DEAD: 6 };

export class Bot {
  constructor(sim, c) {
    this.s = sim; this.c = c; this.r = sim.r; const d = DIFF[sim.o.diff] || DIFF[1], k = 0.75 + sim.r() * 0.6; this.d = { ...d, err: d.err * k, react: d.react, aggr: clamp(d.aggr + (sim.r() - 0.5) * 0.4, 0.05, 0.95) };
    this.think = sim.r() * 0.3; this.wp = []; this.goal = null; this.target = null; this.seen = 0; this.vis = false; this.aim = { y: 0, p: 0, e: 1 }; this.fireAt = 0; this.burst = 0; this.strafe = 0; this.strafeT = 0; this.stuck = { t: 0, d: 1e9, n: 0 }; this.visited = new Set(); this.badItem = new Set(); this.lootT = 0; this.look = sim.r() * 6; this.lookT = 0; this.mates = []; this.lastPlan = -9; this.alert = null; this.coverT = -9; this.landed = false; this.idle = 0; this.healT = 0; this.wantVeh = -9; this.drive = null; this.crouchT = 0; this.campT = 0;
  }
  // --- izbira pristanka (skupaj za ekipo)
  planDrop(team) {
    const s = this.s, P = s.plane, r = this.r; let best = null, bs = -1e9;
    for (let k = 0; k < 14; k++) {
      let x, z, name; if (r() < 0.8) { const p = r.pick(PLACES); const a = r() * 6.28, d = Math.sqrt(r()) * p.r * 0.8; x = p.x + Math.sin(a) * d; z = p.z + Math.cos(a) * d; name = p.id; } else { const p = r.pick(s.W.placements.filter((q) => q.prefab.big && !q.place && q.prefab.loot.length > 3)); x = p.x + 8; z = p.z + 8; }
      const al = (x - P.x0) * P.dx + (z - P.z0) * P.dz, side = Math.abs((x - P.x0) * -P.dz + (z - P.z0) * P.dx); if (side > 560 || al < 150 || al > P.L - 350) continue; const cnt = (s.dropCount = s.dropCount || {})[name] || 0; const sc = r() * 60 - cnt * (name === 'city' ? 7 : name === 'port' || name === 'air' ? 9 : 16) - side * 0.05 + (name === 'city' ? 18 : name === 'port' || name === 'air' ? 10 : 0); if (sc > bs) { bs = sc; best = { x, z, al, side, name }; }
    }
    if (!best) { const al = 500 + r() * (P.L - 1200); best = { x: clamp(P.x0 + P.dx * al, -800, 800), z: clamp(P.z0 + P.dz * al, -800, 800), al, side: 0 }; } if (best.name) s.dropCount[best.name] = (s.dropCount[best.name] || 0) + team.length;
    const spots = this.lootPlaces(best.x, best.z, 170).slice(0, 10); team.forEach((b, i) => { const q = spots.length ? spots[(i + Math.floor(r() * 2)) % spots.length] : null; let x = best.x + r.range(-15, 15), z = best.z + r.range(-15, 15); if (q) { const o = q.prefab.nodes.findIndex((n) => n.out), p = nodePos(q, o); x = p[0]; z = p[2]; b.firstPl = q; } b.dropAt = { x, z }; b.jumpT = Math.max(2.5, (best.al - 240 - r() * 60) / P.v) + i * 0.5; });
  }
  lootPlaces(x, z, R) { const l = this.s.lootPl || (this.s.lootPl = this.s.W.placements.filter((p) => p.prefab.loot.length && p.prefab.nodes.some((n) => n.out))); return l.filter((p) => dist2(p.x, p.z, x, z) < R).sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z)); }

  update(dt) {
    const c = this.c, s = this.s;
    if (c.mode === M.PLANE) { if (s.t > this.jumpT) s.jump(c); return; }
    if (c.mode === M.FREE || c.mode === M.CHUTE) return this.fall(dt);
    this.think -= dt; if (this.think <= 0) { const far = s.humans.every((h) => h.dead || dist2(h.x, h.z, c.x, c.z) > 420); this.think = (far && !this.target ? 0.5 : 0.22) + this.r() * 0.12; this.perceive(); this.decide(); }
    this.act(dt);
  }
  fall(dt) {
    const c = this.c, W = this.s.W, T = this.dropAt || { x: c.x, z: c.z }, dx = T.x - c.x, dz = T.z - c.z, d = Math.hypot(dx, dz) || 1, g = Math.max(W.terrain.h(c.x, c.z), W.col.support(c.x, c.z, 0.3, c.y + 1), 0), alt = c.y - g;
    c.yaw = Math.atan2(-dx, -dz);
    if (c.mode === M.FREE) { const v = Math.min(34, d * 0.6), k = 1 - Math.exp(-dt * 1.5); c.vx += ((dx / d) * v - c.vx) * k; c.vz += ((dz / d) * v - c.vz) * k; c.vy += (-(d > 200 ? 38 : 52) - c.vy) * k; if (alt < 95) { c.mode = M.CHUTE; } }
    else { const v = Math.min(11.5, d * 0.7), k = 1 - Math.exp(-dt * 2); c.vx += ((dx / d) * v - c.vx) * k; c.vz += ((dz / d) * v - c.vz) * k; c.vy += (-(d > alt * 1.4 ? 4.6 : 7.5) - c.vy) * k; }
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const g2 = Math.max(W.terrain.h(c.x, c.z), W.col.support(c.x, c.z, 0.3, c.y + 1.5)); if (W.terrain.h(c.x, c.z) < -1.25 && c.y < -1) { c.mode = M.SWIM; c.water = true; c.ground = false; c.y = -1.2; } else if (c.y <= g2) { if (!W.col.free(c.x, c.z, 0.3, g2 + 0.5, g2 + 1.7)) { W.col.pushOut(c.x, c.z, 0.35, g2 + 0.5, g2 + 1.7); c.x = W.col._push.x; c.z = W.col._push.z; } c.y = g2; c.mode = M.GROUND; c.ground = true; c.vx *= 0.3; c.vz *= 0.3; c.vy = 0; this.landed = true; if (this.firstPl) this.goLoot(this.firstPl); }
  }

  // --- zaznavanje: bot nasprotnika opazi postopoma. Hitrost je odvisna od razdalje, drže, gibanja, kota in listja vmes.
  perceive() {
    const c = this.c, s = this.s; const dt = Math.min(0.8, s.t - (this.pT ?? s.t - 0.25)); this.pT = s.t; if (c.knocked) return; const n = s.chars.length, aw = this.aw?.length === n ? this.aw : (this.aw = new Float32Array(n)); const g = s.gun(c), zoom = g && c.ads ? IT.zoomOf(g) : 1, view = this.d.view * (zoom >= 4 ? 1.35 : 1) * (this.goal?.k === 'loot' || this.goal?.k === 'item' ? 0.7 : 1), calm = s.calm(); let best = null, bs = 1e9, sus = null, sa = 0.4;
    for (let i = 0; i < n; i++) {
      const e = s.chars[i]; if (e === c || e.team === c.team) continue; const cur = this.target === e, d = dist2(e.x, e.z, c.x, c.z), hit = c.lastHit?.id === e.id && s.t - c.lastHit.t < 6; if (e.dead || e.mode === M.PLANE || d > view || (calm && !e.human && !cur && d > (g ? 9 : 2.5) && !hit)) { if (aw[i]) aw[i] = Math.max(0, aw[i] - dt * 0.2); continue; }
      const ang = Math.abs(wrapPi(Math.atan2(-(e.x - c.x), -(e.z - c.z)) - c.yaw)), sp = Math.hypot(e.vx, e.vz), air = e.mode === M.FREE || e.mode === M.CHUTE; if (!air && !cur && !this.vis) this.hear(e, d, sp);
      const k = (air && d > 120) || (e.knocked && d > 60) ? 0 : this.look3(e, d, ang, sp, cur, hit, calm); aw[i] = k ? Math.min(1.25, aw[i] + dt * k) : Math.max(0, aw[i] - dt * 0.2); if (!k) continue; if (aw[i] < 1 && !cur) { if (aw[i] > sa) { sa = aw[i]; sus = e; } continue; }
      let sc = d + ang * 12; if (cur) sc -= 25; if (e.knocked) sc += 60; if (hit) sc -= 40; if (air) sc += 40; if (sc < bs) { bs = sc; best = e; }
    }
    if (best) { if (this.target !== best) { if (!this.target || s.t - this.seen > 1.5 || dist2(this.target.x, this.target.z, c.x, c.z) > dist2(best.x, best.z, c.x, c.z) + 12) { this.target = best; this.acq = s.t; this.fireAt = s.t + this.r.range(...this.d.react) * (1 + dist2(best.x, best.z, c.x, c.z) / 300); this.aim.e = 3.2; } } if (this.target === best) { this.vis = true; this.seen = s.t; this.lx = best.x; this.ly = best.y; this.lz = best.z; for (const m of this.mates) if (!m.c.dead && !m.target && dist2(m.c.x, m.c.z, c.x, c.z) < 90) m.alert = this.guess(best, 0.08, 3); } else this.vis = false; }
    else { this.vis = false; if (this.target && (this.target.dead || s.t - this.seen > this.d.mem)) this.target = null; if (sus && !this.target && !(this.alert && s.t - this.alert.t < 1.5)) this.alert = this.guess(sus, 0.06, 1); }
  }
  // kako hitro (na sekundo) narašča pozornost; 0 = ga ne vidi
  look3(e, d, ang, sp, cur, hit, calm) {
    const c = this.c, s = this.s, col = s.W.col, D = this.d, fov = cur ? 1.9 : D.fov; if (ang > fov) return 0; const ey = c.y + EYE[c.stance], hy = e.y + (e.knocked ? 0.4 : EYE[e.stance]), by = e.y + (e.stance === 2 || e.knocked ? 0.2 : 0.8); if (this.smoked(c.x, ey, c.z, e.x, hy, e.z)) return 0;
    let f = 0; if (col.los(c.x, ey, c.z, e.x, hy, e.z)) f = 0.65 * clear(s.fol.veil(c.x, ey, c.z, e.x, hy, e.z)); if (d < 150 && col.los(c.x, ey, c.z, e.x, by, e.z)) f = Math.max(f * 1.5, clear(s.fol.veil(c.x, ey, c.z, e.x, by, e.z))); if (f < 0.12) return 0;
    let t = (0.16 + (d / 72) ** 1.6) * D.note * (e.stance === 2 ? (d > 25 ? 4 : 2) : e.stance === 1 ? 1.5 : 1) * (sp < 0.5 ? 1.5 : sp > 4 ? 0.7 : 1) * (1 + 0.9 * (ang / 0.6) ** 2); if (s.t - e.shotsT < 1.5) t *= 0.25; if (hit) t *= 0.35; if (e.veh >= 0) t *= 0.4; if (calm && e.human) t *= 1.4; return f / t;
  }
  // koraki in motorji: ve le približno, od kod
  hear(e, d, sp) { if (e.quiet) return; const s = this.s, R = (e.veh >= 0 ? (sp > 2 && !VTYPES[s.veh[e.veh]?.k]?.quiet ? 85 : 0) : e.sprint || sp > 5.2 ? 20 : sp > 2 && !e.stance ? 11 : sp > 1.2 ? 4 : 0) * this.d.ear; if (d > R || s.t < (this.hearT || 0) || (this.alert && s.t - this.alert.t < 1.2)) return; this.hearT = s.t + 1.6; if (this.r() < 0.75) this.alert = this.guess(e, 0.22, 1.5); }
  guess(e, k, m) { const c = this.c, w = dist2(e.x, e.z, c.x, c.z) * k + m; return { x: e.x + (this.r() - 0.5) * 2 * w, z: e.z + (this.r() - 0.5) * 2 * w, t: this.s.t }; }
  smoked(ax, ay, az, bx, by, bz) { for (const q of this.s.smokes) { if (this.s.t - q.t0 < 1.5) continue; const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1, t = clamp(((q.x - ax) * dx + (q.y - ay) * dy + (q.z - az) * dz) / l2, 0, 1); if (Math.hypot(ax + dx * t - q.x, ay + dy * t - q.y, az + dz * t - q.z) < q.r * 0.85) return true; } return false; }
  onNoise(src, x, z, loud, line) {
    const c = this.c, d = dist2(x, z, c.x, c.z); if (d > loud || c.knocked) return; let near = false;
    if (line && d < 300) { const fx = -Math.sin(line.yaw), fz = -Math.cos(line.yaw), t = (c.x - x) * fx + (c.z - z) * fz; if (t > 0) { const lat = Math.abs((c.x - x) * -fz + (c.z - z) * fx); near = lat < 3.5; } }
    if (near || (d < loud * 0.45 && this.r() < 0.4)) { const e = near ? 0.16 : 0.3; if (near && this.aw) this.aw[src.id] = Math.min(0.9, this.aw[src.id] + 0.2); this.alert = { x: x + (this.r() - 0.5) * d * e, z: z + (this.r() - 0.5) * d * e, t: this.s.t, near }; if (near && this.c.act?.k === 'use' && this.r() < 0.5) this.s.cancelAct(c); }
  }
  onHurt(by, d) { const s = this.s, c = this.c; if (!by || by === c) return; const dd = dist2(by.x, by.z, c.x, c.z); this.alert = { ...this.guess(by, 0.12, 1), near: true }; if (this.aw) this.aw[by.id] = Math.min(1, this.aw[by.id] + 0.75 / this.d.note); if (dd < 30 && (!this.target || (this.target !== by && !this.vis))) { this.target = by; this.seen = s.t - 0.5; this.lx = by.x; this.ly = by.y; this.lz = by.z; this.acq = s.t; this.fireAt = s.t + this.r.range(...this.d.react) * 0.8; this.aim.e = 3; } this.aim.e = Math.min(4, this.aim.e + 0.5); this.think = Math.min(this.think, 0.1); void d; }

  // --- odločanje
  power() { const v = this.c.inv; let g = 0; for (let i = 0; i < 3; i++) if (v.w[i]) g = Math.max(g, (GUNV[ITEMS[v.w[i].id].cls] || 0) + (v.w[i].mag + IT.count(v, IT.AMMO_ID(v.w[i].id)) > 20 ? 1 : -3)); return g + (v.vest ? ITEMS[v.vest.id].lvl : 0) + (v.helm ? ITEMS[v.helm.id].lvl : 0); }
  heals() { const v = this.c.inv, c = this.c; if (c.hp < 75) for (const k of [ID.medkit, ID.firstaid, ID.bandage]) if (IT.count(v, k) && !(k === ID.medkit && c.hp > 55 && IT.count(v, ID.firstaid))) return k; if (c.boost < 40) for (const k of [ID.drink, ID.pills, ID.adren]) if (IT.count(v, k)) return k; return 0; }
  decide() {
    const s = this.s, c = this.c, now = s.t; if (c.knocked) return this.downed(); if (c.veh >= 0) return this.driving();
    const Z = s.zone, z = s.zoneNow(), n = Z.n || z, dN = dist2(c.x, c.z, n[0], n[1]), out = dist2(c.x, c.z, z[0], z[1]) > z[2] - 4, outN = dN > n[2] * 0.93, tgtD = this.target ? dist2(this.target.x, this.target.z, c.x, c.z) : 1e9;
    const engaged = this.target && (this.vis || now - this.seen < Math.min(5, this.d.mem));
    if (!engaged) this.bestSlot(40);
    if (c.act) { if (engaged && this.vis && tgtD < 70 && c.act.k === 'use' && c.act.t1 - now > 1.2) s.cancelAct(c); else if (!(out && Z.i > 1)) return; }
    // boj
    if (engaged && !(out && (Z.i >= 2 || dist2(c.x, c.z, z[0], z[1]) > z[2] + 60) && !(this.vis && tgtD < 45))) { return this.combat(tgtD); }
    if (this.goal?.k === 'fight') this.goal = null;
    // zdravljenje
    if (!out && now - (this.seen || -99) > 3.5 && now - c.hurtT > 2.5 && c.mode === M.GROUND) { const h = this.heals(); if (h && (c.hp < 70 || (ITEMS[h].cat === 'boost' && (c.hp < 90 || Z.i > 3)))) { if (this.exposed() && !this.hidT) { this.hidT = now + 6; this.toCover(this.lx ?? c.x + 30, this.lz ?? c.z); } if (!this.wp.length || now > (this.hidT || 0)) { this.hidT = 0; this.stop(); if (s.startUse(c, h)) return; } else return; } }
    // oživi soborca
    for (const m of this.mates) if (m.c.knocked && !m.c.dead && !m.c.reviver && dist2(m.c.x, m.c.z, c.x, c.z) < 80 && !out) { const d = dist2(m.c.x, m.c.z, c.x, c.z); if (d < 1.9) { this.stop(); c.stance = 1; s.startRevive(c, m.c.id); return; } if (this.goal?.k !== 'rev' || !this.wp.length) this.plan({ k: 'rev', x: m.c.x, z: m.c.z, y: m.c.y }); return; }
    // alarm: obrni se proti zvoku, morda razišči
    if (this.alert && now - this.alert.t < 5) { const a = this.alert, d = dist2(a.x, a.z, c.x, c.z); this.lookAt(a.x, a.z, 1.8); if (a.near && !this.vis && now - this.coverT > 6 && this.r() < 0.7) { this.coverT = now; this.toCover(a.x, a.z); return; } if (!a.near && d < 160 && !s.calm() && this.power() > 9 && this.r() < this.d.aggr * 0.12 && this.goal?.k !== 'hunt') { this.alert = null; this.plan({ k: 'hunt', x: a.x + this.r.range(-12, 12), z: a.z + this.r.range(-12, 12) }); return; } }
    // krog
    const tl = Z.st === 'wait' ? Z.t1 - now : 0, need = Math.max(0, dN - n[2] * 0.8) / 5.2 + 14 + (this.zoneLag ??= this.r() * 25);
    if (out || (outN && (Z.st === 'shrink' || tl < need) && Z.st !== 'done')) { if (this.goal?.k !== 'zone' || !this.wp.length || dist2(this.goal.x, this.goal.z, n[0], n[1]) > n[2]) { const a = Math.atan2(c.x - n[0], c.z - n[1]) + this.r.range(-0.9, 0.9), d = n[2] * this.r.range(0.25, 0.75), x = n[0] + Math.sin(a) * d, y = n[1] + Math.cos(a) * d; if (dN - n[2] > 230 && this.tryCar()) return; this.plan({ k: 'zone', x, z: y }); } return; }
    // loot
    if (this.goal?.k === 'item') { const q = s.items.get(this.goal.i); if (!q) { this.goal = null; this.comeBack(); } else { const d = dist2(q.x, q.z, c.x, c.z); if (d < 1.5 && Math.abs(q.y - c.y) < 1.4) { if (!s.pick(c, q, this.slotFor(q)) || (q.bt = (q.bt || 0) + 1) > 2) this.badItem.add(q.i); this.goal = null; this.comeBack(); this.pauseT = now + 0.35; } else if (now > this.goal.t) { this.badItem.add(q.i); this.goal = null; this.comeBack(); } else return; } }
    const it = this.nearItem(); if (it) { if (this.goal?.k !== 'item') { this.wpAfter = this.wp.length ? this.wp.slice() : null; this.prevGoal = this.goal; this.crumb = []; } if ((this.crumb ||= []).length < 6) this.crumb.push({ x: c.x, z: c.z, y: c.y }); this.goal = { k: 'item', i: it.i, t: now + 4 }; this.wp = [{ x: it.x, z: it.z, y: it.y, r: 1.2 }]; this.resetStuck(); return; }
    if (this.goal?.k === 'item' || (!this.goal && this.prevGoal && this.wp.length)) { this.goal = this.prevGoal; this.prevGoal = null; }
    if (this.wp.length && this.goal) return;
    this.next(outN);
  }
  next(outN) { // nov cilj, ko ni nujnega dela
    const s = this.s, c = this.c, now = s.t, Z = s.zone, n = Z.n || Z.c; this.goal = null; const lead = this.mates.find((m) => !m.c.dead && !m.c.knocked && m.c.id < c.id);
    if (lead && dist2(lead.c.x, lead.c.z, c.x, c.z) > 45 && lead.c.mode === M.GROUND) { this.plan({ k: 'follow', x: lead.c.x + this.r.range(-8, 8), z: lead.c.z + this.r.range(-8, 8) }); if (this.wp.length) return; }
    const pw = this.power(), needy = pw < 11 + (Z.i > 2 ? -3 : 0);
    if (needy || (this.r() < 0.55 && Z.i < 3)) { const pls = this.lootPlaces(c.x, c.z, needy ? 260 : 130).filter((p) => !this.visited.has(p.id) && (Z.i < 1 || dist2(p.x, p.z, n[0], n[1]) < n[2])); let best = null, bs = 1e9; for (const p of pls.slice(0, 24)) { const sc = dist2(p.x, p.z, c.x, c.z) * (0.8 + this.r() * 0.5) - p.prefab.loot.length * 0.8 + (s.claimed?.get(p.id) > now ? 60 : 0); if (sc < bs) { bs = sc; best = p; } } if (best) return this.goLoot(best); }
    if (now < this.campT) { if (now > this.lookT) { this.look = this.r() * 6.28; this.lookT = now + this.r.range(1.5, 4); } if (!c.stance && this.r() < 0.3) c.stance = 1; return; }
    if (this.r() < 0.45) { this.campT = now + this.r.range(8, 28); return; }
    const R = Math.min(130, n[2] * 0.8); for (let k = 0; k < 8; k++) { const a = this.r() * 6.28, d = this.r.range(20, R + 20), x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (dist2(x, z, n[0], n[1]) > n[2] * 0.85 || s.W.terrain.h(x, z) < 0.5) continue; this.plan({ k: 'roam', x, z }); if (this.wp.length) return; } this.campT = now + 6;
  }
  goLoot(p) { const s = this.s; (s.claimed ||= new Map()).set(p.id, s.t + 60); this.visited.add(p.id); this.plan({ k: 'loot', pl: p }); }
  slotFor(q) { const v = this.c.inv; if (ITEMS[q.id].cat !== 'weapon' || !v.w[0] || !v.w[1]) return -1; return GUNV[ITEMS[v.w[0].id].cls] <= GUNV[ITEMS[v.w[1].id].cls] ? 0 : 1; }
  want(q) {
    const v = this.c.inv, i = ITEMS[q.id]; switch (i.cat) {
      case 'weapon': { if (i.slot === 'm') return !v.w[3]; if (i.slot === 's') return !v.w[2] && !(v.w[0] && v.w[1]); if (!v.w[0] || !v.w[1]) return true; const a = Math.min(GUNV[ITEMS[v.w[0].id].cls], GUNV[ITEMS[v.w[1].id].cls]); return GUNV[i.cls] > a + 0.4 || (!!i.air && !ITEMS[v.w[0].id].air); }
      case 'ammo': { let u = false; for (let s = 0; s < 3; s++) if (v.w[s] && ITEMS[v.w[s].id].ammo === i.key) u = true; if (!u) return !v.w[0] && !v.w[1] && IT.count(v, q.id) < 30 && IT.fits(v, q.id, 5) > 0; return IT.count(v, q.id) < (i.key === 'a12' ? 30 : 140) && IT.fits(v, q.id, q.n) >= Math.min(q.n, 10); }
      case 'heal': return IT.count(v, q.id) < (q.id === ID.bandage ? 10 : 3) && IT.fits(v, q.id, 1) > 0; case 'boost': return IT.count(v, q.id) < 4 && IT.fits(v, q.id, 1) > 0; case 'throw': return IT.count(v, q.id) < 2 && IT.fits(v, q.id, 1) > 0;
      case 'helmet': return !v.helm || ITEMS[v.helm.id].lvl < i.lvl || (ITEMS[v.helm.id].lvl === i.lvl && v.helm.dur < (q.dur || i.dur) - 30); case 'vest': return !v.vest || ITEMS[v.vest.id].lvl < i.lvl || (ITEMS[v.vest.id].lvl === i.lvl && v.vest.dur < (q.dur || i.dur) - 40); case 'pack': return !v.pack || ITEMS[v.pack].lvl < i.lvl;
      case 'att': for (let s = 0; s < 3; s++) if (v.w[s] && !v.w[s].att[i.slot] && IT.canAttach(v.w[s].id, q.id)) return true; return false;
    } return false;
  }
  nearItem() { const c = this.c; let b = null, bd = 1e9; if (c.mode !== M.GROUND || this.s.t < (this.pauseT || 0)) return this.s.t < (this.pauseT || 0) ? null : null; const col = this.s.W.col; const cand = []; this.s.itemsNear(c.x, c.z, 11, (q, d) => { if (Math.abs(q.y - c.y) > 1.3 || this.badItem.has(q.i) || !this.want(q)) return; const p = d - (ITEMS[q.id].cat === 'weapon' ? 4 : 0); cand.push([p, q]); }); cand.sort((x, y) => x[0] - y[0]); for (const [p, q] of cand.slice(0, 5)) { if (p < bd && col.los(c.x, c.y + 0.75, c.z, q.x, q.y + 0.55, q.z)) { const L = dist2(q.x, q.z, c.x, c.z) - 1.05, l = L + 1.05 || 1; let ok = 1; for (let t = 0.3; t < L && ok; t += 0.35) ok = col.free(c.x + ((q.x - c.x) * t) / l, c.z + ((q.z - c.z) * t) / l, 0.29, c.y + 0.5, c.y + 1.5); if (!ok) { this.badItem.add(q.i); continue; } bd = p; b = q; break; } } return b; }
  bestSlot(d) { const c = this.c, v = c.inv; let b = 3, bs = -1; for (let i = 0; i < 3; i++) { const g = v.w[i]; if (!g) continue; const w = ITEMS[g.id], am = g.mag + IT.count(v, IT.AMMO_ID(g.id)); if (!am) continue; let sc = GUNV[w.cls] - Math.abs(Math.log((IDEAL[w.cls] || 20) / Math.max(4, d))) * 2; if (!g.mag) sc -= 3; if (sc > bs) { bs = sc; b = i; } } if (c.slot !== b && !c.rel) this.s.setSlot(c, b); if (b < 3 && v.w[b].mag < IT.magSize(v.w[b]) * (this.target ? 0.05 : 0.7)) this.s.startReload(c); return b; }

  // --- boj
  combat(d) {
    const s = this.s, c = this.c, now = s.t, e = this.target; if (this.goal?.k !== 'fight') { this.goal = { k: 'fight' }; this.wp = []; } const slot = this.bestSlot(d), g = s.gun(c), w = g ? ITEMS[g.id] : null;
    if (!g) { // brez orožja: beži ali udari
      if (d < 4 || (d < 14 && !s.gun(e) && this.d.aggr > 0.6)) { this.plan({ k: 'fight', x: e.x, z: e.z }, true); return; } const it = this.nearItem(); if (it) { if (dist2(it.x, it.z, c.x, c.z) < 1.5) s.pick(c, it); else this.wp = [{ x: it.x, z: it.z, y: it.y, r: 1 }]; return; } if (!this.wp.length) { const a = Math.atan2(c.x - e.x, c.z - e.z) + this.r.range(-0.7, 0.7); this.plan({ k: 'fight', x: c.x + Math.sin(a) * 45, z: c.z + Math.cos(a) * 45 }); } return; }
    void slot; if (c.act && this.vis) s.cancelAct(c);
    // ranjen: v zavetje in zdravi
    if (c.hp < 42 && d > 14 && now - this.coverT > 7 && this.heals()) { this.coverT = now; this.toCover(this.vis ? e.x : this.lx, this.vis ? e.z : this.lz); this.healT = now + 8; return; }
    if (now < this.healT && !this.vis && !this.wp.length && !c.act) { const h = this.heals(); if (h && c.hp < 72) { this.stop(); s.startUse(c, h); return; } this.healT = 0; }
    // bomba
    if (!this.vis && now - this.seen > 1.2 && now - this.seen < 7 && d > 10 && d < 38 && now > (this.nadeT || 0)) { this.nadeT = now + 9; const k = [ID.frag, ID.molo].find((q) => IT.count(c.inv, q)); if (k && this.r() < 0.55) { this.throwAt(k, this.lx, this.ly, this.lz); return; } }
    if (this.wp.length && now < (this.coverUntil || 0)) return; // na poti v zavetje
    const ideal = IDEAL[w.cls] || 30;
    if (this.vis) { if (this.wp.length) this.wp = []; if (now > this.strafeT) { this.strafeT = now + this.r.range(0.5, 1.5); const q = this.r(); this.strafe = d > 90 ? (q < 0.55 ? 0 : q < 0.78 ? 1 : -1) : q < 0.25 ? 0 : q < 0.62 ? 1 : -1; this.adv = d > ideal * 1.6 ? (this.r() < this.d.aggr ? 1 : 0) : d < ideal * 0.3 && w.cls !== 'SG' && w.cls !== 'SMG' ? -1 : 0; c.stance = d > 35 && this.r() < 0.45 ? 1 : d > 130 && this.r() < 0.25 ? 2 : 0; if (d < 12) c.stance = 0; }
      if (now - this.coverT > 9 && d > 25 && this.r() < 0.05) { this.coverT = now; this.toCover(e.x, e.z); } }
    else if (!this.wp.length) { // izgubil iz vida: čakaj ali potisni
      this.strafe = 0; this.adv = 0; if (now - this.seen > 1.6 && this.r() < this.d.aggr * 0.35 && c.hp > 45) this.plan({ k: 'fight', x: this.lx + this.r.range(-3, 3), z: this.lz + this.r.range(-3, 3), y: this.ly }, true); }
  }
  exposed() { return !!(this.target || (this.alert && this.s.t - this.alert.t < 12)); }
  toCover(ex, ez) {
    const s = this.s, c = this.c, col = s.W.col, nav = s.nav; let best = null, bs = 1e9; const ey = s.W.terrain.h(ex, ez) + 1.6;
    for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.283 + this.r() * 0.3, d = 3 + this.r() * 15, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (nav.blocked(x, z) || nav.water(x, z)) continue; const h = s.W.terrain.h(x, z); if (Math.abs(h - c.y) > 4) continue; if (col.los(ex, ey, ez, x, h + 1.0, z)) continue; if (!col.los(c.x, c.y + 0.8, c.z, x, h + 0.8, z)) continue; const sc = d + (dist2(x, z, ex, ez) < 10 ? 20 : 0); if (sc < bs) { bs = sc; best = [x, z]; } }
    if (best) { this.wp = [{ x: best[0], z: best[1], r: 0.8 }]; this.goal = this.goal?.k === 'fight' ? this.goal : { k: 'cover' }; this.coverUntil = s.t + 4; this.resetStuck(); c.stance = 0; return true; } this.coverUntil = 0; return false;
  }
  throwAt(k, x, y, z) { const c = this.c, d = dist2(x, z, c.x, c.z), dx = (x - c.x) / (d || 1), dz = (z - c.z) / (d || 1), v = Math.min(21, Math.sqrt(12 * Math.max(6, d)) * 1.02), a = 0.72; const ox = c.x + dx * 0.4, oy = c.y + 1.7, oz = c.z + dz * 0.4; if (!this.s.W.col.los(c.x, c.y + 1.6, c.z, c.x + dx * 4, c.y + 4.2, c.z + dz * 4)) return; c.yaw = Math.atan2(-dx, -dz); this.s.throwGren(c, k, [ox, oy, oz], [dx * v * Math.cos(a), v * Math.sin(a) + (y - c.y) * 0.3, dz * v * Math.cos(a)], k === ID.frag ? Math.min(4, 1.3 + d / 13) : ITEMS[k].fuse); }
  downed() { const c = this.c; const m = this.mates.find((q) => !q.c.dead && !q.c.knocked); c.stance = 1; if (c.reviver) { this.wp = []; return; } if (m && !this.wp.length && dist2(m.c.x, m.c.z, c.x, c.z) > 3) this.wp = [{ x: m.c.x, z: m.c.z, r: 2 }]; }

  // --- vozila
  tryCar() {
    const s = this.s, c = this.c; if (s.t < this.wantVeh || c.mode !== M.GROUND) return false; this.wantVeh = s.t + 15; let b = null, bd = 75; for (const v of s.veh) { if (v.dead || v.sunk || v.hp < 300 || v.k === 'boat' || v.seats.some((q) => q >= 0)) continue; const d = dist2(v.x, v.z, c.x, c.z); if (d < bd) { bd = d; b = v; } } if (!b) return false; this.plan({ k: 'car', v: b.id, x: b.x, z: b.z }); return this.wp.length > 0;
  }
  driving() {
    const s = this.s, c = this.c, v = s.veh[c.veh]; if (!v) return; if (c.seat > 0) { const dr = s.chars[v.seats[0]]; if (!dr) s.exitVeh(c); return; } const n = s.zone.n || s.zone.c, d = dist2(v.x, v.z, n[0], n[1]);
    if (!this.dPath) { const a = Math.atan2(v.x - n[0], v.z - n[1]) + this.r.range(-0.6, 0.6), q = n[2] * this.r.range(0.2, 0.7), p = s.nav.path(v.x, v.z, n[0] + Math.sin(a) * q, n[1] + Math.cos(a) * q, true); this.dPath = p || []; this.dT = s.t; this.dStuck = 0; }
    if (!this.dPath.length || (d < n[2] * 0.6 && this.vis) || s.t - this.dT > 120 || this.dStuck > 2 || v.sunk || v.hp < 200) { this.drive = { thr: 0, brake: 1 }; if (Math.abs(v.sp) < 2.5 || v.sunk) { this.dPath = null; this.drive = null; s.exitVeh(c); this.goal = null; this.wp = []; this.wantVeh = s.t + 60; } }
  }
  steer(dt) {
    const s = this.s, v = s.veh[this.c.veh]; if (!v || this.c.seat !== 0) return; const P = this.dPath; if (!P || !P.length || this.drive?.brake) return; while (P.length && dist2(P[0][0], P[0][1], v.x, v.z) < 5 + Math.abs(v.sp) * 0.28) P.shift(); if (!P.length) return;
    const t = P[0], des = Math.atan2(-(t[0] - v.x), -(t[1] - v.z)), e = wrapPi(des - v.yaw), far = dist2(t[0], t[1], v.x, v.z); if (s.t < (this.revT || 0)) { this.drive = { thr: -1, steer: -Math.sign(e) }; return; }
    let vmax = far > 40 ? 20 : 13; vmax *= clamp(1.25 - Math.abs(e) * 1.1, 0.3, 1); this.drive = { thr: v.sp < vmax ? 1 : v.sp > vmax + 3 ? -0.6 : 0, steer: clamp(e * 2.4, -1, 1) }; if (Math.abs(v.sp) < 1.2) { this.slowT = (this.slowT || 0) + dt; if (this.slowT > 1.6) { this.slowT = 0; this.revT = s.t + 1.5; this.dStuck++; } } else this.slowT = 0;
  }

  // --- načrtovanje poti
  // skozi vrata naravnost: šele za podbojem sme zaviti proti naslednji točki
  thruDoors(wp) { const o = []; for (let i = 0; i < wp.length; i++) { const w = wp[i]; o.push(w); if (!(w.door >= 0) || w.wait || !wp[i + 1]) continue; const D = this.s.W.doors[w.door]; if (!D) continue; w.r = 0.28; const nx = Math.sin(D.yaw), nz = Math.cos(D.yaw); let q = null; for (let k = i + 1; k < wp.length && k < i + 4; k++) if (Math.abs((wp[k].x - w.x) * nx + (wp[k].z - w.z) * nz) > 0.4) { q = wp[k]; break; } if (!q) continue; const s = Math.sign((q.x - w.x) * nx + (q.z - w.z) * nz); o.push({ x: w.x + nx * s * 0.62, z: w.z + nz * s * 0.62, y: w.y, r: 0.25, door: -1 }); } return o; }
  // po pobiranju nazaj po isti poti (med klopmi in pohištvom ni bližnjic)
  comeBack() { const c = this.c, cr = this.crumb || []; const w = this.wpAfter || []; if (w.length && w[0].y !== undefined) { const b = cr.slice().reverse().filter((q) => Math.abs(q.y - c.y) < 1 && dist2(q.x, q.z, c.x, c.z) > 0.5).map((q) => ({ x: q.x, z: q.z, y: q.y, r: 0.45 })); this.wp = [...b, ...w]; } else this.wp = w; this.wpAfter = null; this.crumb = null; this.resetStuck(); }
  locate() { // v kateri stavbi je?
    const c = this.c, s = this.s, g = s.plGrid || (s.plGrid = buildGrid(s.W)); const l = g.get(Math.floor((c.x + 1200) / 32) * 100 + Math.floor((c.z + 1200) / 32)); if (!l) return null; for (const p of l) { const dx = c.x - p.x, dz = c.z - p.z, lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c; if (Math.abs(lx) > p.prefab.size[0] / 2 + 0.2 || Math.abs(lz) > p.prefab.size[1] / 2 + 0.2) continue; if (c.y > p.y + p.prefab.topY + 1.2) return { p, roof: true }; let b = -1, bd = 1e9, b2 = -1, bd2 = 6; p.prefab.nodes.forEach((n, i) => { if (Math.abs(p.y + n.y - c.y) > 1.1) return; const d = Math.hypot(n.x - lx, n.z - lz); if (d < bd2) { bd2 = d; b2 = i; } if (d < bd && s.W.col.los(c.x, c.y + 0.7, c.z, p.x + n.x * p.c + n.z * p.s, p.y + n.y + 0.7, p.z - n.x * p.s + n.z * p.c)) { bd = d; b = i; } }); return b >= 0 ? { p, n: b } : b2 >= 0 && c.y < p.y + p.prefab.topY - 0.8 ? { p, n: b2 } : { p, roof: c.y > p.y + 2.5 }; } return null;
  }
  plan(goal, direct = false) {
    const s = this.s, c = this.c; this.goal = goal; this.wp = []; this.lastPlan = s.t; this.resetStuck(); if (goal.k !== 'fight') c.stance = 0; const wp = []; let x = c.x, z = c.z; const loc = this.locate(), add = (pl, i, r = 0.4) => { const q = nodePos(pl, i), n = pl.prefab.nodes[i]; wp.push({ x: q[0], y: q[1], z: q[2], r, door: n.door !== undefined ? pl.door0 + n.door : -1 }); };
    if (direct && s.W.col.los(c.x, c.y + 0.6, c.z, goal.x, (goal.y ?? c.y) + 0.6, goal.z)) { this.wp = [{ x: goal.x, z: goal.z, r: 1 }]; return; }
    if (loc && loc.n !== undefined && !(goal.pl === loc.p)) { const pf = loc.p.prefab; let best = null, bl = 1e9; pf.nodes.forEach((n, i) => { if (!n.out) return; const q = Nav.inside(pf, loc.n, i); if (!q) return; const p = nodePos(loc.p, i), tx = goal.pl ? goal.pl.x : goal.x, tz = goal.pl ? goal.pl.z : goal.z, l = q.length * 3 + dist2(p[0], p[2], tx, tz) * 0.6; if (l < bl) { bl = l; best = q; } }); if (best) { for (const i of best) add(loc.p, i); const e = nodePos(loc.p, best[best.length - 1]); x = e[0]; z = e[2]; } }
    if (goal.pl) { const pf = goal.pl.prefab; let entry = -1; if (loc && loc.p === goal.pl && loc.n !== undefined) entry = loc.n; else { let bd = 1e9; pf.nodes.forEach((n, i) => { if (!n.out) return; const p = nodePos(goal.pl, i), d = dist2(p[0], p[2], x, z); if (d < bd) { bd = d; entry = i; } }); if (entry < 0) return; const p = nodePos(goal.pl, entry), path = s.nav.path(x, z, p[0], p[2]); if (path) for (const q of path) wp.push({ x: q[0], z: q[1], r: 1.1 }); add(goal.pl, entry, 0.6); }
      // obhod sob
      const rooms = pf.nodes.map((n, i) => (n.room ? i : -1)).filter((i) => i >= 0); let cur = entry; const left = new Set(rooms); let cap = 9; while (left.size && cap-- > 0) { let b = null, bl = 1e9; for (const q of left) { if (pf.nodes[q].roof && this.r() < 0.7) { left.delete(q); continue; } const p = Nav.inside(pf, cur, q); if (!p) { left.delete(q); continue; } let l = 0; for (let k = 1; k < p.length; k++) l += Math.hypot(pf.nodes[p[k]].x - pf.nodes[p[k - 1]].x, (pf.nodes[p[k]].y - pf.nodes[p[k - 1]].y) * 2, pf.nodes[p[k]].z - pf.nodes[p[k - 1]].z); if (l < bl) { bl = l; b = p; } } if (!b) break; for (const i of b.slice(1)) add(goal.pl, i); if (!wp.length) add(goal.pl, b[b.length - 1]); wp.push({ ...wp[wp.length - 1], wait: 0.5 }); cur = b[b.length - 1]; left.delete(cur); } this.wp = this.thruDoors(wp); return; }
    const path = s.nav.path(x, z, goal.x, goal.z); if (path) for (const q of path) wp.push({ x: q[0], z: q[1], r: 1.2 }); this.wp = this.thruDoors(wp);
  }
  stop() { this.wp = []; }
  resetStuck() { this.stuck.d = 1e9; this.stuck.t = 0; this.stuck.n = 0; this.stuck.w = null; }
  lookAt(x, z, dur = 1) { this.lookP = { x, z, t: this.s.t + dur }; }

  // --- izvedba vsak korak
  act(dt) {
    const s = this.s, c = this.c, W = s.W, now = s.t; if (c.veh >= 0) { this.steer(dt); if (c.veh >= 0) { if (c.seat > 0 && this.target && this.vis) this.aimFire(dt, true); return; } }
    let wx = 0, wz = 0, jump = false, sp = 0; const w = this.wp[0]; const fight = this.goal?.k === 'fight' && this.target;
    if (c.act && !c.knocked) { /* miruj */ }
    else if (w) {
      const dx = w.x - c.x, dz = w.z - c.z, d = Math.hypot(dx, dz); const okY = w.y === undefined || Math.abs(w.y - c.y) < 1.0; if (d < w.r && okY) { if (w.wait > 0) { w.wait -= dt; } else { this.wp.shift(); this.resetStuck(); if (!this.wp.length && this.goal?.k === 'car') { if (!s.enterVeh(c, this.goal.v, 0)) this.goal = null; else { this.dPath = null; } } else if (!this.wp.length && ['zone', 'roam', 'hunt', 'follow', 'loot', 'cover'].includes(this.goal?.k)) { this.goal = null; } } }
      if (this.wp.length && !(w.wait > 0 && d < w.r)) { sp = c.knocked ? SPEED.knocked : c.stance === 2 ? SPEED.prone : c.stance === 1 ? SPEED.crouch : fight && this.vis ? SPEED.run * 0.8 : w.y !== undefined ? 4.1 : this.goal?.k === 'zone' || this.goal?.k === 'hunt' ? SPEED.sprint : SPEED.run * 1.12; if (c.water) sp = SPEED.swim; sp *= BOOST.run(c.boost); if (d < 1.2) sp *= Math.max(0.35, d / 1.2); const l = d || 1; wx = (dx / l) * sp; wz = (dz / l) * sp; if (now < (this.sideT || 0)) { const k = this.side; const ax = wx * 0.35 - wz * k, az = wz * 0.35 + wx * k; wx = ax; wz = az; } this.watchStuck(dt, w, d); if (this.doJump) { jump = true; this.doJump = false; } }
      if (w.door >= 0 && d < 2.4 && !W.col.doorOpen[w.door]) { s.toggleDoor(w.door, true); }
    } else if (fight && this.vis && now >= (this.coverUntil || 0) - 3) { const dx = this.target.x - c.x, dz = this.target.z - c.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d; sp = c.stance ? 1.6 : 2.7; wx = (-fz * this.strafe + fx * (this.adv || 0)) * sp; wz = (fx * this.strafe + fz * (this.adv || 0)) * sp; if (this.strafe || this.adv) { const nx = c.x + wx * 0.7, nz = c.z + wz * 0.7; if (W.terrain.h(nx, nz) < 0 || (c.y > W.terrain.h(c.x, c.z) + 1.5 && W.col.groundAt(nx, nz, 0.2, c.y + 0.5) < c.y - 1.2)) { wx = wz = 0; this.strafe *= -1; } } }
    c.sprint = sp > 5.2; const wasGround = c.ground, y0 = c.y; const land = stepChar(W, c, wx, wz, jump, dt); if (land > 13) { s.damage(c, fallDamage(land), null, 'fall', 3); if (c.dead) return; } void wasGround; void y0; c.mode = c.water ? M.SWIM : M.GROUND; c.inAir = !c.ground && !c.water;
    // pogled
    if (c.knocked) { if (w) c.yaw = turn(c.yaw, Math.atan2(-(w.x - c.x), -(w.z - c.z)), 3 * dt); return; }
    if (this.target && !this.target.dead && (this.vis || now - this.seen < 4)) this.aimFire(dt, false);
    else { c.ads = false; let des; if (this.lookP && now < this.lookP.t) des = Math.atan2(-(this.lookP.x - c.x), -(this.lookP.z - c.z)); else if (Math.hypot(wx, wz) > 0.3) des = Math.atan2(-wx, -wz); else des = this.look; c.yaw = turn(c.yaw, des, 5 * dt); c.pitch += (0 - c.pitch) * Math.min(1, dt * 4); }
  }
  watchStuck(dt, w, d) {
    const q = this.stuck, c = this.c, s = this.s; if (q.w !== w) { q.w = w; q.d = d; q.t = 0; return; } if (d < q.d - 0.25) { q.d = d; q.t = 0; return; } q.t += dt; if (q.t < 0.7) return; q.t = 0; q.d = d; q.n++; if (c.water && q.n >= 2 && this.shore()) return; const dx = w.x - c.x, dz = w.z - c.z;
    if (q.n === 1) { this.side = this.r() < 0.5 ? 1 : -1; this.sideT = s.t + 0.45; }
    else if (q.n === 2) { if (!tryVault(s.W, c, dx, dz)) this.doJump = true; } else if (q.n === 3) { this.side = -(this.side || 1); this.sideT = s.t + 0.9; } else if (q.n === 4 && w.y !== undefined && Math.abs(w.y - c.y) > 1.1 || q.n === 5) { const g = this.goal; if (g && g.k !== 'item' && (g.x !== undefined || g.pl)) { const n = q.n; this.plan(g); this.stuck.n = n; this.stuck.w = this.wp[0]; } else { this.wp = []; } }
    else if (q.n >= 6) { // tiho popravi, če nihče od ljudi ne vidi
      const seen = s.humans.some((h) => !h.dead && dist2(h.x, h.z, c.x, c.z) < 140); s.stuckN = (s.stuckN || 0) + 1; if (process_debug) (s.stuckLog ||= []).push([c.x | 0, c.z | 0, +c.y.toFixed(1), this.goal?.k, this.goal?.pl?.type, w.y !== undefined ? 'in' : 'out', +d.toFixed(1), c.id]); if (!seen) { const gy = w.y ?? s.W.col.groundAt(w.x, w.z, 0.2, Math.max(c.y, s.W.terrain.h(w.x, w.z)) + 1.5); if (s.W.col.free(w.x, w.z, 0.3, gy + 0.5, gy + 1.7)) { c.x = w.x; c.z = w.z; c.y = gy; c.vx = c.vz = c.vy = 0; } this.wp.shift(); } else { this.wp = []; this.goal = null; this.campT = 0; } this.resetStuck(); }
  }
  shore() { // iz vode na najbližji dosegljiv breg
    const c = this.c, W = this.s.W; let b = null, bd = 1e9; const off = this.r() * 0.26; for (let k = 0; k < 24; k++) { const a = off + (k / 24) * 6.283, dx = Math.sin(a), dz = Math.cos(a); for (let d = 4; d < 90; d += 3) { const x = c.x + dx * d, z = c.z + dz * d, h = W.terrain.h(x, z); if (h > 0.5) { const e = d + (Math.abs(W.terrain.h(x + dx * 3, z + dz * 3) - h) > 3.5 ? 40 : 0); if (e < bd && W.col.free(x, z, 0.35, h + 0.5, h + 1.7) && W.col.los(c.x, 0.3, c.z, x - dx * 2, 0.6, z - dz * 2)) { bd = e; b = [x + dx * 2, z + dz * 2]; } break; } } }
    if (!b) return false; this.wp = [{ x: b[0], z: b[1], r: 1.5 }]; this.goal = { k: 'roam', x: b[0], z: b[1] }; this.resetStuck(); return true;
  }
  aimFire(dt, inCar) {
    const s = this.s, c = this.c, e = this.target, g = s.gun(c), now = s.t, d = Math.max(0.5, dist2(e.x, e.z, c.x, c.z)); const w = g ? ITEMS[g.id] : null, eye = c.y + EYE[c.stance] - (inCar ? 0.5 : 0);
    let tx, ty, tz; if (this.vis) { const t = w && w.v ? BAL.flightTime(w, d) : 0, lead = 0.85; tx = e.x + (e.vx || 0) * t * lead; tz = e.z + (e.vz || 0) * t * lead; const hy = e.knocked ? 0.35 : e.veh >= 0 ? 0.8 : e.stance === 2 ? 0.25 : e.stance === 1 ? 0.75 : 1.18; ty = e.y + hy + (t ? BAL.dropAt(w, d) : 0) + (e.mode >= 2 && e.mode <= 3 ? (e.vy || -6) * t : 0); } else { tx = this.lx; ty = this.ly + 1.2; tz = this.lz; }
    const dy = Math.atan2(-(tx - c.x), -(tz - c.z)), dp = Math.atan2(ty - eye, Math.hypot(tx - c.x, tz - c.z)), T = this.d.turn * dt; const ey = wrapPi(dy - c.yaw); c.yaw += clamp(ey, -T * Math.max(0.25, Math.min(1, Math.abs(ey) * 2)), T * Math.max(0.25, Math.min(1, Math.abs(ey) * 2))); c.pitch += clamp(dp - c.pitch, -T, T);
    this.aim.e = Math.max(1, this.aim.e - dt * (this.vis ? 1.9 : 0)); c.ads = d > 18 && !!g; if (!this.vis || !g || c.rel || now < this.fireAt || c.act) { if (!g && d < 1.9 && Math.abs(e.y - c.y) < 1.5 && now > (this.meleeT || 0)) { const m = c.inv.w[3] ? ITEMS[c.inv.w[3].id] : ITEMS[ID.fist]; this.meleeT = now + m.r * 1.5; s.emit('mel', c.id); if (this.r() < 0.75) s.damage(e, m.d, c, m.id, this.r() < 0.2 ? 0 : 1); } return; }
    if (g.mag <= 0) { if (!s.startReload(c)) this.bestSlot(d); return; } if (now < (c.eqT || 0) + 0.45) return; if (Math.abs(wrapPi(dy - c.yaw)) > 0.09 + 0.5 / d) return; if (d > (w.cls === 'SG' ? 38 : w.cls === 'P' || w.cls === 'SMG' ? 110 : 400)) return;
    if (now < c.fireT) return; if (this.burst <= 0) { const auto = w.auto; this.burst = auto ? (d < 15 ? 12 : d < 40 ? this.r.int(4, 8) : d < 90 ? this.r.int(2, 5) : this.r.int(1, 3)) : w.bolt ? 1 : this.r.int(2, 4); this.kick = 0; }
    // ne streljaj skozi zid ali soborca
    if (now > (this.losT || 0)) { this.losT = now + 0.15; this.losOk = s.W.col.los(c.x, eye, c.z, e.x, e.y + (e.stance === 2 || e.knocked ? 0.3 : 1.2), e.z) || s.W.col.los(c.x, eye, c.z, e.x, e.y + (e.stance ? 0.9 : 1.6), e.z); if (this.losOk && s.fol.veil(c.x, eye, c.z, e.x, e.y + (e.stance === 2 || e.knocked ? 0.3 : e.stance ? 0.9 : 1.4), e.z) > 1.1) this.losOk = false; } if (!this.losOk) return;
    const mv = Math.hypot(c.vx, c.vz) / 5, tm = Math.min(1.2, (Math.hypot(e.vx || 0, e.vz || 0) / 6)); let er = this.d.err * this.aim.e * (1 + mv * 0.8 + tm * 0.7) * (c.stance === 1 ? 0.85 : c.stance === 2 ? 0.7 : 1) * (inCar ? 2 : 1) * (1 + Math.max(0, 25 - d) * 0.035); er += (this.kick || 0) * 0.0016 * w.rv; const z = g.att.sight ? 0.88 : 1; er *= z; const G = () => (this.r() + this.r() + this.r() - 1.5) * 1.15; this.kick = (this.kick || 0) + 1; s.botShot(c, g, dy + G() * er, dp + G() * er * 0.8); c.fireT = now + (w.burst ? w.r : w.r * (w.auto ? 1 : w.bolt ? 1.1 : 2.2)) / this.d.burst; if (--this.burst <= 0 || (g.mag <= 0)) { c.fireT = now + (w.bolt ? w.r * 1.15 : this.r.range(0.25, 0.75)) + (d > 60 ? 0.2 : 0); if (g.mag <= 0) s.startReload(c); }
  }
}
const process_debug = typeof process !== 'undefined' && !!process.env?.BOTDEBUG;
const turn = (a, b, m) => a + clamp(wrapPi(b - a), -m, m);
function buildGrid(W) { const g = new Map(); for (const p of W.placements) { if (!p.prefab.nodes.length || !p.prefab.big && p.type !== 'containerO' && p.type !== 'tent') continue; const R = Math.hypot(...p.prefab.size) / 2 + 1; for (let i = Math.floor((p.x - R + 1200) / 32); i <= Math.floor((p.x + R + 1200) / 32); i++) for (let j = Math.floor((p.z - R + 1200) / 32); j <= Math.floor((p.z + R + 1200) / 32); j++) { const k = i * 100 + j; if (!g.has(k)) g.set(k, []); g.get(k).push(p); } } return g; }
