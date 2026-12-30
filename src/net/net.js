// Prenosi: lokalni gostitelj (Worker) + PeerJS P2P + WebSocket strežnik. Enoten vmesnik:
//   net.send(obj|string, zanesljivo) ; net.on = {msg(obj), snap(ArrayBuffer), state(kind, text)} ; net.close()
import { Peer } from 'peerjs';
const PRE = 'zadnjikrog3-';
const ABC = 'ABCDEFGHJKLMNPRSTUVZ23456789'; export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ABC[b % ABC.length]).join('');
const peerOpts = () => { const o = globalThis.__PEER || {}; return { debug: 0, ...o }; };
const deliver = (on, d) => { if (typeof d === 'string') { let m; try { m = JSON.parse(d); } catch { return; } on.msg?.(m); } else if (d instanceof ArrayBuffer) on.snap?.(d); else if (ArrayBuffer.isView(d)) on.snap?.(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); else if (d instanceof Blob) d.arrayBuffer().then((b) => on.snap?.(b)); };
const str = (o) => (typeof o === 'string' ? o : JSON.stringify(o));
const dead = (c) => { const p = c?.peerConnection; return !!p && (p.connectionState === 'failed' || p.connectionState === 'closed' || p.iceConnectionState === 'failed'); };
const uChan = (conn) => { try { const u = conn.peerConnection.createDataChannel('u', { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); u.binaryType = 'arraybuffer'; return u; } catch { return null; } };

// Soba s kodo: sprejema igralce prek WebRTC in jih preda gostitelju (delavcu ali krajevnemu strežniku)
class Room {
  constructor() { this.on = {}; this.remote = new Map(); this.nid = 1; this.peer = null; this.code = ''; this.iv = setInterval(() => { for (const r of [...this.remote.values()]) if (dead(r.conn)) r.drop(); }, 2000); }
  toPeer(id, d, r) { const c = this.remote.get(id); if (!c) return; if (!r && c.u && c.u.readyState === 'open') { if (c.u.bufferedAmount < 60000) try { c.u.send(d); } catch { /* zaprto */ } } else if (c.conn.open) { if (!r && (c.conn.dataChannel?.bufferedAmount || 0) > 30000) return; try { c.conn.send(d); } catch { /* zaprto */ } } }
  open(tries = 0) { // odpri sobo za prijatelje
    return new Promise((res, rej) => {
      if (this.peer && !this.peer.destroyed && this.code) return res(this.code); const code = newCode(), p = new Peer(PRE + code, peerOpts()); this.peer = p; let done = false; const to = setTimeout(() => { if (!done) { done = true; p.destroy(); this.peer = null; rej(new Error('Strežnik za povezovanje se ne odziva. Preveri internet.')); } }, 15000);
      p.on('open', () => { if (done) return; done = true; clearTimeout(to); this.code = code; res(code); }); p.on('error', (e) => { if (!done) { done = true; clearTimeout(to); p.destroy(); this.peer = null; if (e.type === 'unavailable-id' && tries < 4) this.open(tries + 1).then(res, rej); else rej(new Error(e.type === 'browser-incompatible' ? 'Brskalnik ne podpira WebRTC.' : 'ni povezave s strežnikom za sobe. Preveri internet in poskusi znova.')); } else console.warn('peer', e.type); }); p.on('disconnected', () => { if (!p.destroyed && this.peer === p) setTimeout(() => { try { p.reconnect(); } catch { /* */ } }, 1500); });
      p.on('connection', (conn) => { const id = this.nid++; const rec = { conn, u: null, n: 0 }; const drop = () => { if (!this.remote.has(id)) return; this.remote.delete(id); this.up('disc', id); setTimeout(() => { try { conn.close(); } catch { /* */ } }, 0); }; rec.drop = drop;
        conn.on('open', () => { rec.u = uChan(conn); if (rec.u) rec.u.onmessage = (e) => this.fw(id, e.data); this.remote.set(id, rec); this.up('conn', id); try { conn.send('{"t":"hi"}'); } catch { /* */ } }); conn.on('data', (d) => this.fw(id, d)); conn.on('close', drop); conn.on('error', drop); conn.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') drop(); }); });
    });
  }
  fw(id, d) { if (typeof d !== 'string') d = new TextDecoder().decode(d); if (d.length < 20000) this.up('msg', id, d); }
  shut() { clearInterval(this.iv); try { this.peer?.destroy(); } catch { /* */ } }
}
export class HostNet extends Room { // ta stran je gostitelj
  constructor(workerSrc) {
    super(); const url = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' })); this.w = new Worker(url); this.kind = 'host';
    this.w.onmessage = (e) => { if (e.data === 'ready') { this.on.state?.('ready'); return; } if (e.data?.drop) { this.remote.get(e.data.drop)?.drop(); return; } for (const [id, d, r] of e.data) { if (__DEV__ && id === -1) { this.dbg?.(JSON.parse(d)); continue; } if (id === 0) deliver(this.on, d); else this.toPeer(id, d, r); } };
    this.w.onerror = (e) => { console.error('worker', e.message, e.lineno); this.on.state?.('error', 'Napaka gostitelja: ' + e.message); }; this.w.postMessage({ c: 'conn', id: 0 });
  }
  up(c, id, d) { this.w.postMessage({ c, id, d }); }
  send(o) { this.w.postMessage({ c: 'msg', id: 0, d: str(o) }); }
  close() { this.shut(); this.w.terminate(); }
}
export class Bridge extends Room { // soba s kodo pred krajevnim strežnikom (aplikacija)
  constructor(url) { super(); this.url = url; this.ws = new Map(); }
  up(c, id, d) {
    if (c === 'conn') { const w = new WebSocket(this.url), q = []; w.binaryType = 'arraybuffer'; w.q = q; w.onopen = () => { for (const m of q) w.send(m); q.length = 0; }; w.onmessage = (e) => this.toPeer(id, e.data, typeof e.data === 'string'); w.onclose = () => { this.ws.delete(id); this.remote.get(id)?.drop(); }; this.ws.set(id, w); }
    else { const w = this.ws.get(id); if (!w) return; if (c === 'disc') { this.ws.delete(id); w.onclose = null; w.close(); } else if (w.readyState === 1) w.send(d); else if (w.q.length < 50) w.q.push(d); }
  }
  close() { this.shut(); for (const w of this.ws.values()) { w.onclose = null; w.close(); } this.ws.clear(); }
}
export class PeerNet { // pridruži se sobi s kodo
  constructor(code) {
    this.on = {}; this.kind = 'peer'; this.code = code.toUpperCase().replace(/[^A-Z0-9]/g, ''); this.ready = false; const p = (this.peer = new Peer(peerOpts())); const fail = (s) => { if (this.closed) return; this.on.state?.(this.ready ? 'lost' : 'error', s); }; this.to = setTimeout(() => { if (!this.ready) fail('Povezava ni uspela. Preveri kodo in ali ima gostitelj igro odprto.'); }, 25000);
    p.on('open', () => { const c = (this.c = p.connect(PRE + this.code, { reliable: true, serialization: 'raw' })); c.on('open', () => { this.u = uChan(c); if (this.u) this.u.onmessage = (e) => { this.q = 0; deliver(this.on, e.data); }; }); this.q = 0; this.iv = setInterval(() => { if (!this.ready || this.closed) return; if (dead(c) || ++this.q > 7) { clearInterval(this.iv); fail('Povezava z gostiteljem je prekinjena.'); } }, 1500); c.on('data', (d) => { this.q = 0; if (!this.ready) { this.ready = true; clearTimeout(this.to); this.on.state?.('ready'); } deliver(this.on, d); }); c.on('close', () => fail('Povezava z gostiteljem je prekinjena.')); c.on('error', () => fail('Napaka povezave.')); c.on('iceStateChanged', (s) => { if (s === 'failed') fail('Neposredna povezava ni mogoča (požarni zid ali omrežje).'); }); });
    p.on('error', (e) => { if (this.ready) return; fail(e.type === 'peer-unavailable' ? 'Soba s to kodo ne obstaja.' : e.type === 'browser-incompatible' ? 'Brskalnik ne podpira WebRTC.' : 'Ni povezave s strežnikom za sobe (' + e.type + ').'); });
  }
  send(o, r = true) { const s = str(o); if (!r && this.u && this.u.readyState === 'open') { try { this.u.send(s); } catch { /* */ } } else if (this.c?.open) { if (!r && (this.c.dataChannel?.bufferedAmount || 0) > 20000) return; try { this.c.send(s); } catch { /* */ } } }
  close() { this.closed = true; clearTimeout(this.to); clearInterval(this.iv); try { this.peer.destroy(); } catch { /* */ } }
}
export class WsNet { // strežnik v lokalnem omrežju (server.js)
  constructor(url) { this.on = {}; this.kind = 'ws'; const w = (this.w = new WebSocket(url)); w.binaryType = 'arraybuffer'; this.to = setTimeout(() => { if (!this.ready && !this.closed) { this.on.state?.('error', 'Strežnik se ne odziva. Preveri naslov in požarni zid.'); } }, 10000); w.onopen = () => { clearTimeout(this.to); this.ready = true; this.on.state?.('ready'); }; this.q = 0; this.iv = setInterval(() => { if (this.ready && !this.closed && ++this.q > 7) { clearInterval(this.iv); this.on.state?.('lost', 'Povezava s strežnikom je prekinjena.'); } }, 1500); w.onmessage = (e) => { this.q = 0; deliver(this.on, e.data); }; w.onclose = () => { clearInterval(this.iv); if (!this.closed) this.on.state?.(this.ready ? 'lost' : 'error', this.ready ? 'Povezava s strežnikom je prekinjena.' : 'Strežnik ni dosegljiv.'); }; }
  send(o, r = true) { if (this.w.readyState === 1 && (r || this.w.bufferedAmount < 20000)) this.w.send(str(o)); }
  close() { this.closed = true; clearTimeout(this.to); clearInterval(this.iv); this.w.close(); this.also?.(); }
}
