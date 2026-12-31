// Binarni posnetki stanja (nezanesljiv kanal)
import { ITEMS, ID, count, AMMO_ID } from './items.js';
void count; void AMMO_ID;
const buf = new ArrayBuffer(16384), D = new DataView(buf), PI2 = Math.PI * 2;
const yawU = (y) => { y %= PI2; if (y < 0) y += PI2; return Math.min(65535, Math.floor((y / PI2) * 65536)); }, ang = (a) => Math.max(-32767, Math.min(32767, Math.round(a * 10000)));
const SI = [0, ID.red, ID.x2, ID.x4, ID.x6, ID.x8];
export const attBits = (g) => (g ? Math.max(0, SI.indexOf(g.att.sight || 0)) | (g.att.muzzle === ID.comp ? 8 : g.att.muzzle === ID.supp ? 16 : 0) | (g.att.grip ? 32 : 0) | (g.att.mag ? 64 : 0) : 0);
export const attFrom = (b) => { const a = {}; if (b & 7) a.sight = SI[b & 7]; if (b & 8) a.muzzle = ID.comp; if (b & 16) a.muzzle = ID.supp; if (b & 32) a.grip = ID.grip; if (b & 64) a.mag = ID.xmag; return a; };
const look = (o) => (o ? ITEMS[o.id ?? o]?.look || 0 : 0), lvl = (o) => (o ? ITEMS[o.id ?? o]?.lvl || 0 : 0);
export function encodeSnap(s, n, vx, vz, me, team, shots) {
  let o = 0; const u8 = (v) => D.setUint8(o++, v), f = (v) => { D.setFloat32(o, v); o += 4; }, i16 = (v) => { D.setInt16(o, v); o += 2; }, u16 = (v) => { D.setUint16(o, v); o += 2; };
  u8(1); D.setUint32(o, n); o += 4; f(s.t); u8(s.aliveN); const cp = o++; let nc = 0;
  for (const c of s.chars) {
    if (c.dead) continue; const d = Math.hypot(c.x - vx, c.z - vz); if (c.mode === 1 && c.id !== me) continue; if (c.id !== me && c.team !== team && d > 520 && (n + c.id) % 5) continue;
    const g = c.slot < 3 ? c.inv.w[c.slot] : c.inv.w[3]; nc++;
    u8(c.id); u8((c.stance & 3) | (c.mode << 2) | (c.knocked ? 32 : 0) | (c.ads ? 64 : 0) | (s.t - c.shotsT < 0.2 ? 128 : 0));
    u8((c.rel ? 1 : 0) | (c.act?.k === 'use' ? 2 : 0) | (c.sprint ? 4 : 0) | ((c.lean + 1) << 3) | (c.act?.k === 'rev' ? 32 : 0) | (c.inAir ? 64 : 0) | (c.reviver ? 128 : 0));
    u8(c.slot === 4 ? 0 : g ? g.id : ID.fist); u8(attBits(c.slot < 3 ? g : null)); f(c.x); f(c.y); f(c.z); u16(yawU(c.yaw)); i16(ang(c.pitch)); u8(Math.max(0, Math.min(200, Math.ceil(c.hp * 2)))); u8(Math.round(c.boost * 2)); u8(lvl(c.inv.helm) | (lvl(c.inv.vest) << 2) | (lvl(c.inv.pack) << 4) | (c.quiet ? 64 : 0)); u8(look(c.inv.helm) | (look(c.inv.pack) << 4)); u8(c.veh < 0 ? 255 : c.veh); u8(c.seat < 0 ? 0 : c.seat);
  }
  D.setUint8(cp, nc); const vp = o++; let nv = 0; const L = s.veh.length;
  for (let i = 0; i < L; i++) { const v = s.veh[i]; const act = s.t - (v.touch ?? -99) < 2.5 && Math.hypot(v.x - vx, v.z - vz) < 700; if (!act && (i - n) % 24) continue; nv++; u8(v.id); f(v.x); f(v.y); f(v.z); u16(yawU(v.yaw)); i16(ang(v.pitch)); i16(ang(v.roll)); i16(v.vx * 100); i16(v.vz * 100); D.setInt8(o++, v.st * 100); u8(v.dead ? 0 : Math.max(1, Math.ceil((v.hp / 1500) * 250))); let b = 0; v.seats.forEach((q, k) => { if (q >= 0) b |= 1 << k; }); u8(b | (v.dead ? 128 : 0)); }
  D.setUint8(vp, nv); const sp = o++; let ns = 0;
  for (const q of shots) { if (q[0] === me || ns >= 60) continue; const c = s.chars[q[0]]; if (Math.hypot(c.x - vx, c.z - vz) > 750) continue; ns++; u8(q[0]); u8(q[1]); u16(yawU(q[2])); i16(ang(q[3])); u8(q[4]); }
  D.setUint8(sp, ns); return buf.slice(0, o);
}
export function decodeSnap(ab) {
  const D = ab instanceof ArrayBuffer ? new DataView(ab) : new DataView(ab.buffer, ab.byteOffset, ab.byteLength); let o = 0; const u8 = () => D.getUint8(o++), f = () => { const v = D.getFloat32(o); o += 4; return v; }, i16 = () => { const v = D.getInt16(o); o += 2; return v; }, u16 = () => { const v = D.getUint16(o); o += 2; return v; };
  if (u8() !== 1) return null; const n = D.getUint32(o); o += 4; const s = { n, t: f(), alive: u8(), chars: [], veh: [], shots: [] }; let k = u8();
  while (k--) { const c = { id: u8() }, a = u8(), b = u8(); c.stance = a & 3; c.mode = (a >> 2) & 7; c.knocked = !!(a & 32); c.ads = !!(a & 64); c.firing = !!(a & 128); c.rel = !!(b & 1); c.heal = !!(b & 2); c.sprint = !!(b & 4); c.lean = ((b >> 3) & 3) - 1; c.revv = !!(b & 32); c.air = !!(b & 64); c.berev = !!(b & 128); c.w = u8(); c.att = u8(); c.x = f(); c.y = f(); c.z = f(); c.yaw = (u16() / 65536) * PI2; c.pitch = i16() / 10000; c.hp = u8() / 2; c.boost = u8() / 2; const g = u8(); c.helm = g & 3; c.vest = (g >> 2) & 3; c.pack = (g >> 4) & 3; c.quiet = !!(g & 64); const L = u8(); c.hl = L & 15; c.pl = L >> 4; const v = u8(); c.veh = v === 255 ? -1 : v; c.seat = u8(); s.chars.push(c); }
  k = u8(); while (k--) { const v = { id: u8(), x: f(), y: f(), z: f(), yaw: (u16() / 65536) * PI2, pitch: i16() / 10000, roll: i16() / 10000, vx: i16() / 100, vz: i16() / 100, st: D.getInt8(o++) / 100, hp: (u8() / 250) * 1500 }; const b = u8(); v.occ = b & 15; v.dead = !!(b & 128); s.veh.push(v); }
  k = u8(); while (k--) s.shots.push([u8(), u8(), (u16() / 65536) * PI2, i16() / 10000, u8()]); return s;
}
