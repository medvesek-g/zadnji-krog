// Gostitelj: soba, igralci, potek tekem. Brez odvisnosti od okolja (Worker ali Node)
import { Sim, M } from './sim.js';
import { encodeSnap } from '../shared/proto.js';
import { cleanFit } from '../shared/obleka.js'; export const PROTO = 7;
const clean = (s, n) => (typeof s === 'string' ? s : typeof s === 'number' ? String(s) : '').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff<>]/g, '').trim().slice(0, n);
const DEF = { mode: 'team', view: 'fpp', bots: 50, squad: 'mix', diff: 1, speed: 1, ff: false, resp: 'human' };
export class Host {
  constructor(W, nav, send) { this.W = W; this.nav = nav; this.send = send; this.cl = new Map(); this.set = { ...DEF }; this.st = 'lobby'; this.sim = null; this.acc = 0; this.n = 0; this.owner = null; this.shots = []; this.paused = false; this.ended = 0; this.clk = 0; this.ck = 0; this.gs = new Map(); }
  connect(cid) { this.cl.set(cid, { cid, name: '', fit: null, char: null, ok: false, spec: -1, g: -1, ping: 0, last: this.clk }); }
  disconnect(cid, back) { // back: isti igralec se pravkar vrača z novo povezavo
    const p = this.cl.get(cid); if (!p) return; this.cl.delete(cid); if (p.tok && p.g >= 0) { if (this.gs.size > 40) this.gs.clear(); this.gs.set(p.tok, p.g); } const c = p.char; if (c) c.mark = null; if (c && this.sim) { const w = p.tok && [...this.cl.values()].find((q) => q.ok && !q.char && q.tok === p.tok); this.sim.disc(c); this.all({ t: 'mark', id: c.id, d: 1 }); if (w) { this.take(w, c); this.sendStart(w, true); } }
    if (this.owner === cid) { this.owner = null; for (const q of this.cl.values()) if (q.ok) { this.owner = q.cid; break; } } if (p.ok && !back) this.chat('', p.name + ' je zapustil/a igro'); this.paused = false; this.lobby(); if (!back && this.st !== 'lobby' && ![...this.cl.values()].some((q) => q.ok)) { this.st = 'lobby'; this.sim = null; }
  }
  alive(cid) { const p = this.cl.get(cid); if (p) p.last = this.clk; }
  take(p, c) { p.char = c; p.rdy = false; p.pc = 0; c.connected = true; c.lastU = -1; c.epoch++; if (this.sim.humansOut && this.sim.inGame(c)) { this.sim.humansOut = false; this.sim.emit('allin'); } }
  watch() { // tihi igralci: povezava je padla brez obvestila
    for (const p of [...this.cl.values()]) if (p.cid !== 0 && this.clk - p.last > (p.ok ? 16 : 30)) { this.disconnect(p.cid); this.drop?.(p.cid); }
  }
  // pari: vsak igralec ima številko para (0 do 3), v paru sta največ dva
  pairs() { const ps = [...this.cl.values()].filter((p) => p.ok), n = (g) => ps.filter((q) => q.g === g).length; for (const p of ps) if (p.g < 0 || p.g > 3 || ps.filter((q) => q.g === p.g).indexOf(p) > 1) { p.g = -1; for (const g of [0, 1, 2, 3]) if (n(g) < 2) { p.g = g; break; } } }
  nextPair(p) { // najprej k nekomu, ki je sam; če tega ni, v prazen par (razen če je igralec že sam)
    const n = (g) => [...this.cl.values()].filter((q) => q.ok && q !== p && q.g === g).length, L = [1, 2, 3].map((k) => (p.g + k) % 4), t = L.find((g) => n(g) === 1) ?? (n(p.g) ? L.find((g) => !n(g)) : undefined); if (t !== undefined) p.g = t; }
  tx(p, o) { this.send(p.cid, JSON.stringify(o), true); }
  all(o) { const s = JSON.stringify(o); for (const p of this.cl.values()) if (p.ok) this.send(p.cid, s, true); }
  mates(p, o) { for (const q of this.cl.values()) if (q.ok && (q === p || (q.char?.team ?? -1) === (p.char?.team ?? -2))) this.tx(q, o); }
  chat(n, s) { this.all({ t: 'chat', n, s }); }
  lobby() { this.pairs(); const pl = [...this.cl.values()].filter((p) => p.ok).map((p) => ({ c: p.cid, n: p.name, s: p.fit, h: p.cid === this.owner ? 1 : 0, g: p.g, in: p.char && !p.char.dead ? 1 : 0, ping: p.ping })); for (const p of this.cl.values()) if (p.ok) this.tx(p, { t: 'lobby', me: p.cid, pl, set: this.set, st: this.st }); }
  message(cid, data) { try { this.msg(cid, data); } catch (e) { this.err = e; console.error('sporočilo', e?.message); } }
  msg(cid, data) {
    const p = this.cl.get(cid); if (!p) return; p.last = this.clk; let m; try { m = typeof data === 'string' ? JSON.parse(data) : data; } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      if (m.v !== PROTO) { this.tx(p, { t: 'bad', s: 'Različici igre se ne ujemata. Uporabite isto datoteko.' }); return; }
      const tk = clean(m.tok, 40); let was = false; if (tk) for (const q of [...this.cl.values()]) if (q !== p && q.tok === tk && q.cid !== 0 && this.clk - q.last > 4) { was ||= q.cid === this.owner; this.disconnect(q.cid, true); this.drop?.(q.cid); } if (was) this.owner = cid; // stara povezava istega igralca
      if (!p.ok && [...this.cl.values()].filter((q) => q.ok).length >= 8) { this.tx(p, { t: 'bad', s: 'Soba je polna (največ 8 igralcev).' }); return; }
      p.ok = true; p.w = !!m.w; p.name = clean(m.name, 16) || 'Igralec'; p.fit = cleanFit(m.fit, m.skin | 0); p.tok = tk; if (p.g < 0 && p.tok && this.gs.has(p.tok)) { const g = this.gs.get(p.tok); if ([...this.cl.values()].filter((q) => q !== p && q.ok && q.g === g).length < 2) p.g = g; } let base = p.name, k = 2; while ([...this.cl.values()].some((q) => q !== p && q.ok && q.name === p.name)) p.name = base.slice(0, 13) + ' ' + k++; if (this.owner === null) this.owner = cid; if (this.cl.size > 1) this.paused = false; this.lobby(); this.chat('', p.name + ' se je pridružil/a');
      if (this.st === 'play' && this.sim && !p.char) { const c = this.sim.humans.find((q) => q.tok && q.tok === p.tok && !q.connected); if (c) this.take(p, c); this.sendStart(p, true); } return;
    }
    if (!p.ok) return; const own = cid === this.owner;
    switch (m.t) {
      case 'fit': p.fit = cleanFit(m.fit); this.lobby(); break;
      case 'pair': { const q = this.cl.get(m.c ?? cid); if (q?.ok && (own || q === p)) { this.nextPair(q); this.lobby(); } break; }
      case 'set': if (own) { const s = this.set; if (['team', 'duo', 'solo'].includes(m.mode)) s.mode = m.mode; if (['fpp', 'tpp'].includes(m.view)) s.view = m.view; if (m.bots !== undefined) s.bots = Math.max(1, Math.min(90, m.bots | 0)); if (['solo', 'duo', 'squad', 'mix'].includes(m.squad)) s.squad = m.squad; if (m.diff !== undefined) s.diff = Math.max(0, Math.min(3, m.diff | 0)); if (Number.isFinite(m.speed)) s.speed = Math.max(0.3, Math.min(2, m.speed)); if (m.ff !== undefined) s.ff = !!m.ff; if (['off', 'human', 'all'].includes(m.resp)) s.resp = m.resp; this.lobby(); } break;
      case 'start': if (own && (this.st === 'lobby' || this.ended || this.sim?.humansOut)) this.start(Number.isFinite(m.seed) ? m.seed | 0 : undefined); break;
      case 'lobby': if (own && this.st !== 'lobby') { this.st = 'lobby'; this.sim = null; this.hold = null; for (const q of this.cl.values()) q.char = null; this.all({ t: 'back' }); this.lobby(); } break;
      case 'chat': { const s = clean(m.s, 160); if (s) this.chat(p.name, s); break; }
      case 'mark': if (p.char) p.char.mark = Number.isFinite(m.x) && Number.isFinite(m.z) && !m.d ? { t: 'mark', id: p.char.id, x: m.x, z: m.z, d: 0, k: m.k | 0 } : null; if (Number.isFinite(m.x) && Number.isFinite(m.z)) this.mates(p, { t: 'mark', id: p.char ? p.char.id : -1, x: m.x, z: m.z, d: m.d ? 1 : 0, k: m.k | 0 }); else this.mates(p, { t: 'mark', id: p.char ? p.char.id : -1, d: 1 }); break;
      case 'ping': this.send(cid, JSON.stringify({ t: 'pong', n: m.n }), false); if (Number.isFinite(m.p)) { p.ping = Math.max(0, Math.min(9999, Math.round(m.p))); if (this.st === 'lobby' && Math.abs(p.ping - (p.lp || 0)) > 12) { p.lp = p.ping; this.lobby(); } } break;
      case 'pause': if (own) { const solo = [...this.cl.values()].filter((q) => q.ok).length === 1; this.paused = solo && !!m.v; } break;
      case 'spec': p.spec = m.id | 0; break;
      case 'pc': p.pc = Math.max(0, Math.min(99, m.k | 0)); break; case 'rdy': p.rdy = true; break;
      case 'u': if (p.char && this.sim && !this.hold) this.sim.update(p.char, m); break;
      case 'g': if (p.char && this.sim && !this.hold && Array.isArray(m.g)) for (const q of m.g.slice(0, 80)) if (q && typeof q === 'object') { try { this.sim.msg(p.char, q); } catch (e) { this.err = e; console.error('msg', q?.t, e); } } break;
    }
  }
  start(seed) {
    const hs = [...this.cl.values()].filter((p) => p.ok); if (!hs.length) return; this.sim = new Sim(this.W, this.nav, { ...this.set, seed: seed ?? ((Math.random() * 1e9) | 0) }); this.pairs(); this.sim.setup(hs.map((p) => ({ name: p.name, fit: p.fit, g: p.g })));
    hs.forEach((p, i) => { p.char = this.sim.chars[i]; p.char.tok = p.tok; p.spec = -1; }); this.st = 'play'; this.ended = 0; this.paused = false; this.acc = 0; this.shots.length = 0; for (const p of hs) { p.rdy = false; p.pc = 0; } this.hold = hs.some((p) => p.w) ? { t: this.clk, at: 0, s: 0 } : null; for (const p of hs) this.sendStart(p, false); this.lobby();
  }
  // čakalnica v letalu: tekma se začne, ko so svet naložili vsi (najdlje po 50 s)
  wait() {
    const H = this.hold; if (H.at) { if (this.clk < H.at) return true; this.hold = null; return false; } const ps = [...this.cl.values()].filter((p) => p.ok && p.w && p.char);
    if (ps.every((p) => p.rdy) || this.clk - H.t > 50) { H.at = this.clk + 3; this.all({ t: 'go', in: 3 }); } else if (this.clk - H.s > 0.4) { H.s = this.clk; this.all({ t: 'wait', p: ps.map((p) => [p.char.id, p.rdy ? 100 : p.pc]) }); } return true;
  }
  sendStart(p, late) {
    const s = this.sim, c = p.char; this.tx(p, { t: 'start', info: s.startInfo(), view: this.set.view, you: c ? c.id : -1, time: s.t, phase: s.phase, full: s.fullState(), red: s.red ? [s.red.x, s.red.z, s.red.r, s.red.t0, s.red.t1] : 0, late: late ? 1 : 0, ended: this.ended, out: s.humansOut ? 1 : 0, hold: this.hold && p.w ? 1 : 0 }); if (this.hold?.at) this.tx(p, { t: 'go', in: Math.max(0, this.hold.at - this.clk) });
    if (c) { this.sendInv(p); if (late) for (const q of s.humans) if (q !== c && q.team === c.team && q.mark) this.tx(p, q.mark); if (late && !c.dead) { if (c.mode !== M.PLANE) this.tx(p, { t: 'ev', p: [['pos', c.epoch, c.x, c.y, c.z, c.mode, 0, 0, 0]] }); if (c.kills) this.tx(p, { t: 'ev', p: [['kills', c.kills]] }); } if (late && c.dead && c.respAt) this.tx(p, { t: 'ev', p: [['wait', c.respAt]] }); }
  }
  sendInv(p) { const c = p.char; c.invDirty = false; this.tx(p, { t: 'inv', v: c.inv, slot: c.slot, ack: c.shotAck || 0 }); }
  tick(dt) {
    this.clk += Math.min(dt, 1); if ((this.ck += dt) > 1) { this.ck = 0; this.watch(); }
    if (this.st !== 'play' || !this.sim || this.paused || (this.hold && this.wait())) return; this.acc = Math.min(this.acc + dt, 0.25); const h = 1 / 30, s = this.sim; while (this.acc >= h) {
      this.acc -= h; try { s.tick(h); } catch (e) { this.err = e; console.error('tick', e); } this.n++;
      const ev = s.out.length ? s.out.splice(0) : null; if (s.shots.length) this.shots.push(...s.shots.splice(0)); if (ev && !this.ended && ev.some((e) => e[0] === 'end')) this.ended = 1;
      const es = ev && JSON.stringify(ev); for (const p of this.cl.values()) { if (!p.ok) continue; const c = p.char, pr = c && s.priv.get(c.id); if (es || pr) this.send(p.cid, '{"t":"ev"' + (es ? ',"e":' + es : '') + (pr ? ',"p":' + JSON.stringify(pr) : '') + '}', true); if (c?.invDirty) this.sendInv(p); } s.priv.clear();
      if (this.n % 3 !== 1) { this.sn = (this.sn || 0) + 1; for (const p of this.cl.values()) { if (!p.ok) continue; const c = p.char; let v = c && !c.dead ? c : s.chars[p.spec]; if (!v || (v.dead && v !== c)) v = s.chars[p.spec] || c || s.chars.find((q) => !q.dead) || s.chars[0]; this.send(p.cid, encodeSnap(s, this.sn, v.x, v.z, c ? c.id : -1, c ? c.team : -9, this.shots), false); } this.shots.length = 0; }
    }
  }
}
