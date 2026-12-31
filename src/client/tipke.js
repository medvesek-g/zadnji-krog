// Tipke: privzeta razporeditev, igralčeve spremembe (settings.keys, samo razlike) in okno za spreminjanje.
// Koda je KeyboardEvent.code (mesto na tipkovnici), Mouse0 do Mouse4 ali WheelUp/WheelDown. Novo dejanje dodaj v ACTS in v TXT.acts.
const ACTS = [ // skupine v istem vrstnem redu kot TXT.groups; dejanje: [prva, druga privzeta tipka]
  { fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], sprint: ['ShiftLeft', 'ShiftRight'], walk: ['CapsLock'], jump: ['Space'], crouch: ['KeyC'], prone: ['KeyZ'], ll: ['KeyQ'], lr: ['KeyE'] },
  { fire: ['Mouse0'], ads: ['Mouse2'], reload: ['KeyR'], mode: ['KeyB'], zup: ['PageUp'], zdn: ['PageDown'], s1: ['Digit1'], s2: ['Digit2'], s3: ['Digit3'], s4: ['Digit4'], s5: ['KeyG'], next: ['WheelDown'], prev: ['WheelUp'], hol: ['KeyX'] },
  { use: ['KeyF'], inv: ['Tab'], heal: ['KeyH'], q0: ['Digit5'], q1: ['Digit6'], q2: ['Digit7'], q3: ['Digit8'], q4: ['Digit9'], q5: ['Digit0'] },
  { map: ['KeyM'], mini: ['KeyN'], mark: ['KeyT'], view: ['KeyV'], free: ['AltLeft', 'Mouse1'], horn: ['KeyK'], chat: ['Enter'] },
];
// Vsa besedila te datoteke. Berejo se šele ob izrisu; {…} zamenja fill().
const TXT = {
  title: 'Tipke in gumbi', groups: ['Gibanje', 'Boj', 'Predmeti', 'Drugo'],
  hint: 'Klikni polje in pritisni tipko, gumb miške ali zavrti kolešček. Esc prekliče, Delete ali vračalka izprazni polje.',
  press: 'Pritisni …', reset: 'Privzete tipke', sure: 'Res ponastavim vse?', wasReset: 'Vse tipke so spet privzete.',
  saved: 'Shranjeno: {key} je »{act}«.', cleared: 'Polje za »{act}« je prazno.', moved: '{key} je zdaj »{act}«, prej »{old}«.', lost: '»{old}« je zdaj brez tipke.',
  taken: 'To tipko potrebuje igra, brskalnik ali sistem. Izberi drugo.', noWheel: 'Za »{act}« kolešček ni primeren. Izberi tipko ali gumb.',
  ctrl: 'Pozor: v brskalniku Ctrl + W zapre zavihek. V programu za Windows te težave ni.',
  aria1: '{act}, prva tipka: {key}', aria2: '{act}, druga tipka: {key}', none: 'prazno',
  acts: {
    fwd: 'Naprej', back: 'Nazaj', left: 'Levo', right: 'Desno', sprint: 'Tek, v merku zadrži dih', walk: 'Počasna hoja', jump: 'Skok, ročna zavora', crouch: 'Počep', prone: 'Leži', ll: 'Nagib levo', lr: 'Nagib desno',
    fire: 'Streljanje, met bombe', ads: 'Merjenje', reload: 'Polnjenje', mode: 'Način streljanja', zup: 'Merjenje dlje', zdn: 'Merjenje bližje', s1: 'Prvo orožje', s2: 'Drugo orožje', s3: 'Pištola', s4: 'Hladno orožje', s5: 'Bombe', next: 'Naslednje orožje', prev: 'Prejšnje orožje', hol: 'Pospravi orožje',
    use: 'Poberi, vrata, vozilo, padalo', inv: 'Nahrbtnik', heal: 'Najboljše zdravilo', q0: '1. hitra reža', q1: '2. hitra reža', q2: '3. hitra reža', q3: '4. hitra reža', q4: '5. hitra reža', q5: '6. hitra reža',
    map: 'Karta', mini: 'Povečava male karte', mark: 'Označi točko', view: 'Menjava pogleda', free: 'Prost pogled', horn: 'Hupa', chat: 'Klepet',
  },
  keys: { Mouse0: 'Levi gumb', Mouse1: 'Srednji gumb', Mouse2: 'Desni gumb', Mouse3: 'Stranski gumb 1', Mouse4: 'Stranski gumb 2', WheelUp: 'Kolešček gor', WheelDown: 'Kolešček dol', Space: 'Preslednica', ShiftRight: 'Desni Shift', ControlRight: 'Desni Ctrl' },
  short: { WheelUp: 'K↑', WheelDown: 'K↓', Space: 'Pre' }, // za majhna polja hitrih rež
};
const KEYS = { ShiftLeft: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt Gr', CapsLock: 'Caps Lock', PageUp: 'PgUp', PageDown: 'PgDn', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,', NumpadEnter: 'Num Enter' };
const SHORT = { Mouse0: 'M1', Mouse1: 'M3', Mouse2: 'M2', Mouse3: 'M4', Mouse4: 'M5', ShiftRight: 'Shift', ControlRight: 'Ctrl', CapsLock: 'Caps', AltRight: 'AltGr' };
const US = { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<' };

const DEFS = new Map(ACTS.flatMap((g) => Object.entries(g)));
const NO = new Set(['Escape', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'PrintScreen', 'Unidentified']); // te ostanejo igri, brskalniku ali sistemu
const HOLD = new Set(['fwd', 'back', 'left', 'right', 'sprint', 'walk', 'll', 'lr', 'fire', 'ads', 'free', 'inv', 'map']); // kolešček se ne da držati
const okCode = (c) => typeof c === 'string' && /^[A-Za-z][A-Za-z0-9]{1,24}$/.test(c) && !NO.has(c);
let S = {}; const BIND = new Map(), CODE = new Map(), LAY = new Map(); // dejanje -> [koda, koda], koda -> dejanje, koda -> napis na tipkovnici

function build() { // najprej igralčeve izbire, nato privzete tipke, ki so še proste
  BIND.clear(); CODE.clear(); const own = S.keys && typeof S.keys === 'object' ? S.keys : {};
  const put = (a, l) => BIND.set(a, [0, 1].map((i) => { const c = l[i]; if (!okCode(c) || CODE.has(c) || (HOLD.has(a) && c.startsWith('Wheel'))) return null; CODE.set(c, a); return c; }));
  for (const a of DEFS.keys()) if (Array.isArray(own[a])) put(a, own[a]); for (const [a, d] of DEFS) if (!BIND.has(a)) put(a, d);
}
function store(a, l) { // privzete razporeditve ne shranjujemo
  const d = DEFS.get(a), own = (S.keys = { ...S.keys }); if (l[0] === (d[0] ?? null) && l[1] === (d[1] ?? null)) delete own[a]; else own[a] = l; if (!Object.keys(own).length) delete S.keys;
}
function assign(a, i, code) { // vrne dejanje, ki je tipko izgubilo
  const old = code ? CODE.get(code) : null, l = BIND.get(a).slice(); if (old === a) l[l.indexOf(code)] = null; l[i] = code || null;
  if (old && old !== a) store(old, BIND.get(old).map((c) => (c === code ? null : c))); store(a, l); build(); return old === a ? null : old;
}
export function init(settings) { S = settings; build(); navigator.keyboard?.getLayoutMap?.().then((m) => m.forEach((v, k) => LAY.set(k, v))).catch(() => {}); }
export const act = (code) => CODE.get(code);
export const changed = () => !!S.keys;

// --- napisi: name, short in fill vrnejo golo besedilo, html in tip pa HTML z okvirčki tipk
const cap = (c) => { const q = LAY.get(c) || S.keyN?.[c]; return typeof q === 'string' && q.trim() ? q.slice(0, 8).toUpperCase() : US[c] || c.replace(/^Key/, '').replace(/^Numpad/, 'Num '); }; // kar piše na tipki: na slovenski tipkovnici je KeyZ tipka Y
const label = (c) => (!c ? '–' : TXT.keys[c] || KEYS[c] || (/^Digit/.test(c) ? c.slice(5) : cap(c)));
const main = (a) => { const b = BIND.get(a) || []; return b[0] || b[1]; };
export const name = (a) => label(main(a));
export const short = (a) => { const c = main(a); return TXT.short[c] || SHORT[c] || label(c).replace('Num ', 'N'); };
// {dejanje} v besedilu postane igralčeva tipka, ostale {vrednosti} so v v: fill('Pritisni {use}'), fill('{item}: tipka {key}', { item, key })
export const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, a) => v[a] ?? (DEFS.has(a) ? name(a) : m));
const box = (t) => `<kbd>${t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`)}</kbd>`;
export const html = (s) => s.replace(/\{(\w+)\}/g, (m, a) => (DEFS.has(a) ? box(name(a)) : m));
// Namigi med igro smejo namesto {dejanj} pisati kar privzete tipke (»F: poberi, 1–4 sedež, klik: hupa«); tudi te zamenja.
const OLD = { W: 'fwd', A: 'left', S: 'back', D: 'right', F: 'use', M: 'map', R: 'reload', G: 's5', Tab: 'inv', Space: 'jump', Shift: 'sprint' };
export const tip = (s) => {
  if (/\{\w+\}/.test(s)) return html(s); const slots = fill('{s1} {s2} {s3} {s4}'), old = (w) => (OLD[w] ? name(OLD[w]) : w === '1–4' && slots !== '1 2 3 4' ? slots : w);
  return s.replace(/(^|[ ,(/])([WASDFMRG]|Tab|Space|Shift|[0-9]–[0-9])(?=[ :,)/]|$)/g, (_, a, w) => a + box(old(w))).replace(/\bklik(?=:)/g, (w) => (main('fire') === 'Mouse0' ? w : box(name('fire'))));
};

// --- okno za spreminjanje
function listen(btn, done) { // ujame naslednjo tipko, gumb ali premik koleščka; done vrne false, če izbira ni mogoča
  const EV = ['keydown', 'keyup', 'mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu', 'wheel'], O = { capture: true, passive: false }, t0 = performance.now(); let fin = false, dn = -1, late = 0;
  const off = () => { clearTimeout(late); EV.forEach((n) => removeEventListener(n, on, O)); removeEventListener('blur', stop); };
  const end = (c, k) => { if (fin || done(c, k) === false) return; fin = true; setTimeout(off, 80); }, stop = () => end(null); // 80 ms: klik, ki sledi izbiri, ne sme ničesar sprožiti
  const on = (e) => {
    if (!btn.isConnected) return off(); e.preventDefault(); e.stopImmediatePropagation(); if (fin) return;
    if (e.type === 'keydown') {
      if (e.repeat) return; clearTimeout(late); if (e.code === 'ControlLeft') late = setTimeout(() => end(e.code), 40); // Alt Gr v Windows najprej javi levi Ctrl
      else end(e.code === 'Escape' ? null : e.code === 'Delete' || e.code === 'Backspace' ? '' : e.code || 'Unidentified', e.key);
    } else if (e.type === 'mousedown') { if (performance.now() - t0 > 300) dn = e.button; } // drugi pritisk dvojnega klika ni izbira
    else if (e.type === 'mouseup') { if (dn === e.button) end('Mouse' + dn); } else if (e.type === 'wheel' && e.deltaY) end(e.deltaY > 0 ? 'WheelDown' : 'WheelUp');
  };
  EV.forEach((n) => addEventListener(n, on, O)); addEventListener('blur', stop);
}
export function open(app) {
  const row = (a) => `<div><span>${TXT.acts[a]}</span><button data-a="${a}" data-i="0"></button><button data-a="${a}" data-i="1"></button></div>`;
  const E = app.dlg(`<h2>${TXT.title}</h2><p class="tkm" aria-live="polite"></p>${ACTS.map((g, i) => `<h3>${TXT.groups[i]}</h3><div class="tk">${Object.keys(g).map(row).join('')}</div>`).join('')}`, 'big');
  const P = E.querySelector('.tkm'), B = [...E.querySelectorAll('.tk button')], say = (k, v, bad) => { P.textContent = fill(TXT[k], v); P.classList.toggle('er', !!bad); };
  const show = () => { for (const b of B) { const a = b.dataset.a, i = +b.dataset.i, c = BIND.get(a)[i], key = label(c); b.textContent = key; b.classList.toggle('no', !main(a)); b.classList.remove('on'); b.setAttribute('aria-label', fill(i ? TXT.aria2 : TXT.aria1, { act: TXT.acts[a], key: c ? key : TXT.none })); } };
  const save = () => { app.save(); show(); if (app.hud) { app.hud.qkk = ''; if (app.game?.on) app.hud.quick(app.game); } }; // napisi ob hitrih režah
  E.addEventListener('keydown', (e) => { if (e.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(e.code)) e.preventDefault(); }); // držana tipka po izbiri ne odpre polja znova
  for (const b of B) b.onclick = () => {
    const a = b.dataset.a, act = TXT.acts[a]; b.textContent = TXT.press; b.classList.add('on'); say('hint');
    listen(b, (c, k) => {
      if (c === null) return show(); if (c && !okCode(c)) { say('taken', {}, 1); return false; } if (c.startsWith('Wheel') && HOLD.has(a)) { say('noWheel', { act }, 1); return false; }
      if (k?.length === 1 && k.trim() && !LAY.has(c) && !/^(Numpad|Digit)/.test(c)) S.keyN = { ...S.keyN, [c]: k.toUpperCase() }; // brskalnik brez getLayoutMap: zapomni si napis
      const key = label(c), from = assign(a, +b.dataset.i, c), old = TXT.acts[from]; save();
      if (from) say(main(from) ? 'moved' : 'lost', { key, act, old }, !main(from)); else say(!c ? 'cleared' : /^Control/.test(c) && !globalThis.zkApp ? 'ctrl' : 'saved', { key, act });
    });
  };
  const r = document.createElement('button'); r.className = 'tkr'; r.textContent = TXT.reset; E.querySelector('.db').append(r); let sure = 0;
  const calm = () => { clearTimeout(sure); sure = 0; r.textContent = TXT.reset; };
  r.onclick = () => { if (!sure) { r.textContent = TXT.sure; sure = setTimeout(calm, 4000); return; } calm(); delete S.keys; build(); save(); say('wasReset'); };
  show(); say('hint'); return E;
}
