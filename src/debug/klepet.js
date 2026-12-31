// Skrito okno za pogovor s Claudom, samo v razvojni različici (node build.mjs --debug). Odpre ga F8 ali /claude v klepetu igre.
import CSS from './klepet.css';
import { stanje, slika } from './stanje.js';
import { C, id, trenutni, shrani, nalozi, poslusaj, naprej, odgovor, osvezi, pocakaj } from './claude.js';

const T = {
  sl: {
    sub: 'Napake in želje za igro', close: 'Zapri klepet', ph: 'Opiši napako ali željo …', send: 'Pošlji', stop: 'Ustavi', copy: 'Kopiraj prijavo',
    hello: 'Napiši, kaj ne deluje ali česa si želiš v igri. Slika zaslona in podatki o igri gredo zraven, zato kraja in orožja ni treba opisovati.',
    local: 'Ta različica igre ni povezana s Claudom. Napiši prijavo, jo kopiraj in prilepi v pogovor z njim. Podatki o igri gredo zraven.',
    pic: 'Zraven gresta slika in podatki o igri.', data: 'Zraven gredo podatki o igri.', noPic: 'Brez slike', show: 'Pokaži podatke', hide: 'Skrij podatke', savePic: 'Shrani sliko',
    saving: 'Pošiljam …', sent: 'Poslano Claudu, ki dela na igri.', saved: 'Shranjeno med prijave.', failed: 'Sporočilo se ni shranilo.', copied: 'Kopirano. Prilepi v pogovor s Claudom.', notCopied: 'Kopiranje ni uspelo.',
    think: 'Claude razmišlja …', live: 'Claude', proj: 'Claude, ki dela na igri', noLive: 'Claude tukaj nima dovoljenja za odgovor.', limit: 'Omejitev uporabe Clauda je dosežena, zato ni odgovora.', fail: 'Odgovor se ni naložil.', news: 'Claude je odgovoril na prijavo. Klepet odpre F8.',
  },
  en: {
    sub: 'Bugs and wishes for the game', close: 'Close the chat', ph: 'Describe a bug or a wish …', send: 'Send', stop: 'Stop', copy: 'Copy the report',
    hello: 'Write what is broken or what you would like in the game. A screenshot and game details go along, so there is no need to describe the place or the weapon.',
    local: 'This build of the game is not connected to Claude. Write your report, copy it and paste it into a chat with Claude. The game details go along.',
    pic: 'The screenshot and game details go along.', data: 'The game details go along.', noPic: 'No screenshot', show: 'Show the details', hide: 'Hide the details', savePic: 'Save the screenshot',
    saving: 'Sending …', sent: 'Sent to the Claude working on the game.', saved: 'Saved with the reports.', failed: 'The message was not saved.', copied: 'Copied. Paste it into a chat with Claude.', notCopied: 'Copying failed.',
    think: 'Claude is thinking …', live: 'Claude', proj: 'The Claude working on the game', noLive: 'Claude is not allowed to answer here.', limit: 'You have reached your Claude usage limit, so there is no answer.', fail: 'The answer did not load.', news: 'Claude answered your report. Press F8 to open the chat.',
  },
};
const t = (k) => T[document.documentElement.lang === 'en' ? 'en' : 'sl'][k];
const el = (tag, cls, s = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = s; return e; };
document.head.append(el('style', '', CSS));
const D = el('dialog', 'ck'); D.translate = false; // besedil v oknu igra ne prevaja
D.innerHTML = `<section>
<header><b>Claude</b><span></span><button type="button" class="ckx">×</button></header>
<div class="ckl" role="log"></div>
<div class="ckp"><img alt=""><div><span></span><div><button type="button" class="ln"></button><button type="button" class="ln"></button></div></div><pre tabindex="0"></pre></div>
<form><textarea rows="3" maxlength="4000" spellcheck="false"></textarea><button class="pri"></button></form>
</section>`; document.body.append(D);
const $ = (s) => D.querySelector(s), L = $('.ckl'), V = $('textarea'), B = $('.pri'), A = $('.ckp'), [bSlika, bPodatki] = A.querySelectorAll('button'), IMG = $('img'), PRE = $('pre');
const S = new Map(); let priloga = null, ustavil = false, ziv = null, javljeno = 0; // S: ključ -> { m, e, n: vrstica stanja }
const LS = 'zk.klepet'; let videno = 0; try { videno = +localStorage.getItem(LS) || 0; } catch { /* zasebni način */ }

// --- odpiranje: najprej posnamemo stanje, nato igro ustavimo; ob zaprtju teče naprej
function odpri() {
  if (D.open) return; const a = window.__app, igra = stanje(), p = (priloga = { igra, blob: null, brez: false }); slika().then((b) => { p.blob = b; if (priloga === p) prilogaUp(); });
  if (a?.view0 === 'game' && a.game?.on) { a.unlock(); if (a.hud.open) a.hud.close(); if (!a.esc) { a.pause(); ustavil = a.esc; if (ustavil) { a.root.style.visibility = 'hidden'; a.ch?.remove(); a.ch = null; } } } // brez menija pavze se vidi, kaj opisuješ
  PRE.hidden = true; PRE.textContent = JSON.stringify(igra, null, 1); napisi(); D.showModal(); V.focus(); L.scrollTop = 1e6; osvezi(); vidno();
}
D.addEventListener('close', () => { const a = window.__app; if (ustavil && a.esc && a.view0 === 'game') a.resume(); ustavil = false; });
D.addEventListener('cancel', (e) => { e.preventDefault(); D.close(); }); D.addEventListener('mousedown', (e) => { if (e.target === D) D.close(); });
function napisi() { $('header span').textContent = t('sub'); $('.ckx').setAttribute('aria-label', t('close')); V.placeholder = t('ph'); V.setAttribute('aria-label', t('ph')); D.setAttribute('aria-label', 'Claude'); prilogaUp(); gumb(); prazno(); }
function gumb() { B.textContent = t(ziv ? 'stop' : C.je ? 'send' : 'copy'); B.type = ziv ? 'button' : 'submit'; }
function prilogaUp() {
  const p = priloga, je = p?.blob && !p.brez; A.hidden = !p; if (!p) return; if (IMG.src) URL.revokeObjectURL(IMG.src); IMG.hidden = !je; if (je) IMG.src = URL.createObjectURL(p.blob); else IMG.removeAttribute('src');
  A.querySelector('span').textContent = t(je ? 'pic' : 'data'); bSlika.hidden = !je; bSlika.textContent = t(C.je ? 'noPic' : 'savePic'); bPodatki.textContent = t(PRE.hidden ? 'show' : 'hide');
}
bSlika.onclick = () => { if (C.je) { priloga.brez = true; prilogaUp(); V.focus(); } else { const a = el('a', ''); a.href = IMG.src; a.download = `zadnji-krog-${Date.now()}.jpg`; a.click(); } };
bPodatki.onclick = () => { PRE.hidden = !PRE.hidden; prilogaUp(); }; $('.ckx').onclick = () => D.close();

// --- tipke in miška: dokler je klepet odprt, igra ne dobi ničesar
const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
function tipka(e) {
  if (!D.open) {
    if (e.type !== 'keydown' || e.repeat) return; if (e.code === 'F8' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) { stop(e); odpri(); }
    else if (e.key === 'Enter' && e.target.matches?.('.chat input,.lch input') && /^\/claude$/i.test(e.target.value.trim())) { stop(e); e.target.value = ''; odpri(); }
    return;
  }
  e.stopImmediatePropagation(); if (e.type !== 'keydown') return;
  if (e.code === 'F8' || e.key === 'Escape') { e.preventDefault(); if (!e.repeat) D.close(); } else if (e.key === 'Enter' && e.target === V && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) poslji(); }
}
for (const n of ['keydown', 'keyup', 'keypress']) addEventListener(n, tipka, true);
for (const n of ['mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'contextmenu', 'wheel', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) D.addEventListener(n, (e) => e.stopPropagation(), { passive: true });

// --- sporočila
function izrisi(k, m) { // novo sporočilo po času, znano samo osveži
  let q = S.get(k); if (q) { if (q.m.s !== m.s && !q.pise) q.e.lastChild.textContent = m.s; q.m = { ...q.m, ...m }; return q; }
  const e = el('div', 'ckm ' + (m.k === 'igralec' ? 'cki' : m.k === 'projekt' ? 'ckc ckj' : 'ckc')); e.append(el('small', '', m.k === 'igralec' ? m.ime || '' : t(m.k === 'projekt' ? 'proj' : 'live')), el('p', '', m.s));
  q = { m, e }; const za = [...S.values()].filter((o) => o.m.t > m.t).sort((a, b) => a.m.t - b.m.t)[0]; const dno = L.scrollHeight - L.scrollTop - L.clientHeight < 60; L.insertBefore(e, za?.e || null); S.set(k, q); prazno(); if (dno) L.scrollTop = 1e6; return q;
}
function prazno() { let e = L.querySelector('.ckh'); if (S.size) e?.remove(); else { if (!e) L.append((e = el('p', 'ckh'))); e.textContent = t(C.je ? 'hello' : 'local'); } }
function pripis(q, s, gumbi) { // vrstica pod sporočilom: ali je poslano, shranjeno ali kopirano
  if (!q.n) q.e.after((q.n = el('div', 'cks'))); q.n.textContent = s; if (gumbi) { const b = el('button', 'ln', t('copy')); b.type = 'button'; b.onclick = () => kopiraj(q); q.n.append(' ', b); } if (q.n === L.lastChild || q.e === L.lastChild) L.scrollTop = 1e6;
}
function poslji() {
  const s = V.value.trim().replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ''); if (!s) return; const p = priloga, z = trenutni(), k = id(), m = { k: 'igralec', t: Date.now(), ime: window.__app?.settings?.name, s, igra: p?.igra }; V.value = '';
  const q = izrisi(k, m); L.scrollTop = 1e6; if (!C.je) return void kopiraj(q); priloga = null; prilogaUp(); if (document.fullscreenElement && !C.smo) document.exitFullscreen().catch(() => {}); // vprašanje za dovoljenje je zunaj celega zaslona
  // Claude v projektu izve za vsako novo prijavo in za odgovor na svoje sporočilo; vmesna dopolnila prebere v istem zapisu
  const treba = p || [...S.values()].some((o) => o.m.k === 'projekt' && o.m.t > z.t), nap = treba ? naprej(z, s, D) : Promise.resolve(!!z.nit), blob = p && !p.brez ? p.blob : null; pripis(q, t('saving'));
  shrani(z, k, m).then(async () => { const [a, i] = await Promise.all([nap, nalozi(blob).catch(() => null)]); if (i) await shrani(z, k, { slika: i }).catch(() => {}); pripis(q, t(a ? 'sent' : 'saved')); }).catch(() => pripis(q, t('failed'), 1)); zivo(q, z, blob);
}
async function zivo(vpr, z, blob) { // odgovor se izpisuje sproti in se na koncu shrani
  ziv?.abort(); const ctl = (ziv = new AbortController()), k = id(), m = { k: 'claude', t: Date.now() + 1, s: '' }; gumb(); if (!(await pocakaj('sample'))) { if (ziv === ctl) { ziv = null; gumb(); } return; } if (ctl.signal.aborted) return;
  const q = izrisi(k, m), p = q.e.lastChild, prej = [...S.values()].map((o) => o.m).filter((o) => o.s && o !== vpr.m && o.t <= vpr.m.t).sort((a, b) => a.t - b.t); let igra = null; for (const o of [...prej, vpr.m]) if (o.igra) igra = o.igra;
  q.pise = 1; p.textContent = t('think'); q.e.classList.add('ckw'); const pisi = (s) => { m.s = s; const dno = L.scrollHeight - L.scrollTop - L.clientHeight < 60; q.e.classList.remove('ckw'); p.textContent = s; if (dno) L.scrollTop = 1e6; };
  try { pisi(await odgovor([...prej, vpr.m], igra, blob, pisi, ctl.signal)); C.smo = 1; } catch (e) {
    if (e?.code === 'refused') m.s = ''; if (e?.code !== 'cancelled') { const n = el('div', 'cks', t(e?.code === 'rate_limited' ? 'limit' : /^(not_|sampling_|capability_)/.test(e?.code) ? 'noLive' : 'fail')); q.e.after(n); }
    if (!m.s) { q.e.remove(); S.delete(k); }
  }
  q.pise = 0; if (m.s) shrani(z, k, m).catch(() => {}); if (ziv === ctl) { ziv = null; gumb(); }
}
$('form').onsubmit = (e) => { e.preventDefault(); poslji(); V.focus(); }; B.addEventListener('click', () => { if (B.type === 'button') ziv?.abort(); });

// --- brez povezave: prijava gre na odložišče
async function kopiraj(q) {
  const b = __BUILD__, s = `Prijava iz igre Zadnji krog, razvojna različica ${b.v} (${b.commit}, ${b.veja})\n\n${q.m.s}\n\nPodatki igre: ${JSON.stringify(q.m.igra)}`; let ok = true;
  try { await navigator.clipboard.writeText(s); } catch { const v = V.value; V.value = s; V.select(); ok = document.execCommand('copy'); V.value = v; } pripis(q, t(ok ? 'copied' : 'notCopied'), !ok);
}

// --- odgovori iz projekta pridejo tudi med igro
function vidno() { videno = Math.max(videno, ...[...S.values()].map((q) => q.m.t)); try { localStorage.setItem(LS, videno); } catch { /* zasebni način */ } }
poslusaj(izrisi, () => {
  if (D.open) return vidno(); const l = [...S.values()].map((q) => q.m), z = l.filter((m) => m.k === 'projekt').sort((a, b) => b.t - a.t)[0]; if (!z || z.t <= videno || z.t <= javljeno || l.some((m) => m.k === 'igralec' && m.t > z.t)) return;
  javljeno = z.t; const n = el('div', 'ckn', t('news')); n.setAttribute('role', 'status'); n.translate = false; document.body.append(n); setTimeout(() => n.remove(), 9000);
});
