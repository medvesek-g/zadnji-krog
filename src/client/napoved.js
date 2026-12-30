// Napovedovalec: šaljivi komentarji ob dogodkih. Besedila so v tools/glas.json, posnetki v assets/glas.bin (glas Artur, CC BY 4.0).
import PK from '../../assets/glas.bin';
import T from '../../tools/glas.json';
const PR = { zmaga: 9, poraz: 9, dvoboj: 8, ubo5: 8, niz20: 8, niz15: 8, niz10: 8, ubo4: 8, ubo3: 7, ekipa: 7, niz5: 7, smrt: 7, smrtkrog: 7, smrtpad: 7, smrtsam: 7, smrtrdece: 7, smrtcesta: 7, podrt: 7, nazaj: 7, zaprto: 6, trije: 6, ubo2: 6, dalec: 5, ponev: 5, pest: 5, kolesar: 5, sotla: 6, povozi: 4, bomba: 4, glava: 4, deset: 5, prva: 5, sokonec: 5, rdece: 4, krog: 3, paket: 3, zunaj: 4 };
const GAP = { glava: 14, krog: 60, zunaj: 45, paket: 90, kolo: 150, avto: 240, energija: 180, hupa: 60, cakas: 240, bomba: 12, povozi: 12, rdece: 60, skok: 60, sotla: 20 }; // najmanjši razmik (s)
export class Napoved {
  constructor(au, say) { this.au = au; this.say = say; this.vol = 0.9; this.used = {}; this.last = {}; this.b = {}; this.reset(); const dv = new DataView(PK.buffer, PK.byteOffset, PK.byteLength), n = dv.getUint32(0, true); this.H = JSON.parse(new TextDecoder().decode(PK.subarray(4, 4 + n)).trim()); this.o = 4 + n; }
  reset() { this.ep = (this.ep || 0) + 1; this.id = (this.id || 0) + 1; this.kt = []; this.str = 0; this.first = 0; this.q = null; this.stop(); this.last = {}; this.hn = []; this.once = new Set(); }
  stop() { try { this.cur?.s.stop(); } catch { /* */ } this.cur = null; this.until = 0; }
  // javi dogodek; pomembnejši prekine manj pomembnega, manj pomembni počaka največ dve sekundi
  go(k, wait = 0) { const L = T[k], t = performance.now() / 1000; if (!L || this.vol <= 0 || !this.au.ctx || t - (this.last[k] ?? -1e9) < (GAP[k] ?? 4)) return false; const p = PR[k] ?? 2; if (t < this.until && p <= this.pr) { if (!this.q || p > this.q.p) this.q = { k, p, t: t + 2.2 }; return false; } this.last[k] = t; const u = (this.used[k] ||= []); if (u.length >= L.length) u.splice(0, u.length - (L.length > 1 ? 1 : 0)); const f = L.map((_, i) => i).filter((i) => !u.includes(i)), i = f[(Math.random() * f.length) | 0] ?? 0; u.push(i); this.pr = p; this.until = t + wait + 3; this.play(k + i, L[i], wait, p); return true; }
  once1(k, w) { if (this.once.has(k)) return; this.once.add(k); this.go(k, w); }
  async play(n, text, wait, p) {
    const C = this.au.ctx, ep = this.ep, id = (this.id = (this.id || 0) + 1); let b = this.b[n]; if (!b) { const h = this.H[n]; if (!h) return; try { b = this.b[n] = await C.decodeAudioData(PK.slice(this.o + h[0], this.o + h[0] + h[1]).buffer); } catch { return; } } if (id !== this.id) return; const now = performance.now() / 1000; if (this.cur) { this.cur.cut = now + wait; try { this.cur.s.stop(C.currentTime + wait); } catch { /* */ } } // prejšnji stavek teče do začetka novega
    const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; g.gain.value = this.vol * 0.85; s.connect(g); g.connect(this.au.master); s.start(C.currentTime + wait); const me = (this.cur = { s, g, cut: Infinity }); this.pr = p; this.until = performance.now() / 1000 + wait + b.duration; setTimeout(() => { if (performance.now() / 1000 < me.cut - 0.05 && this.ep === ep) this.say(text, b.duration); }, wait * 1000);
  }
  tick() { const t = performance.now() / 1000; if (this.q && t >= this.until) { const q = this.q; this.q = null; if (t < q.t) this.go(q.k); } }
  // uboj igralca: niz v 12 sekundah, skupno število, način
  kill({ w, head, dist, wiped, key, bike }) { const t = performance.now() / 1000; this.kt = this.kt.filter((q) => t - q < 12); this.kt.push(t); const m = this.kt.length, n = ++this.str; if (n === 20 || n === 15 || n === 10) return this.go('niz' + n, 0.35); if (m >= 2) return this.go('ubo' + Math.min(5, m), 0.35); if (wiped) return this.go('ekipa', 0.35); if (n === 5) return this.go('niz5', 0.35); if (key === 'fist') return this.go('pest', 0.3); if (key === 'pan') return this.go('ponev', 0.3); if (w === 'car') return this.go(bike ? 'kolesar' : 'povozi', 0.3); if (key === 'frag' || key === 'molo') return this.go('bomba', 0.4); if (dist > 150) return this.go('dalec', 0.35); if (head && Math.random() < 0.55) return this.go('glava', 0.3); return false; }
  died() { this.str = 0; this.kt = []; }
  horn() { const t = performance.now() / 1000; this.hn = this.hn.filter((q) => t - q < 6); this.hn.push(t); if (this.hn.length >= 6) this.go('hupa', 0.3); }
}
