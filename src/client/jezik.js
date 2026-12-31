// Jezik igre. Besedila v kodi (tudi gostiteljeva sporočila) ostanejo slovenska, angleška so v en.js. V angleščini opazovalec prevede vsako
// besedilo, ko pride na stran, še pred izrisom; v slovenščini ne teče. Besedilo brez prevoda ostane slovensko.
// Novo besedilo: napiši ga kot doslej in v en.js dodaj vrstico. t() pokliči sam le pri risanju na platno in pri stavkih s {tipkami} (tipke.js).
import { EN, NEBO } from './en.js';
export const JEZIKI = { sl: 'Slovenščina', en: 'English' };

let on = false; const MAP = new Map(), VZ = [], memo = new Map(); // celotna besedila, vzorci s {1}, že prevedeno
for (const [k, v] of Object.entries(EN)) if (/\{\d\}/.test(k)) VZ.push([new RegExp('^' + k.replace(/[.*+?^$()|[\]\\/]/g, '\\$&').replace(/\{\d\}/g, '(.+?)') + '$'), v, k.replace(/\{\d\}/g, '').length]); else MAP.set(k, v);
VZ.sort((a, b) => b[2] - a[2]); // najprej vzorec z največ stalnega besedila
const th = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function find(s) {
  const q = MAP.get(s); if (q !== undefined) return q; if (s.includes('·')) return s.split(/(\s*·\s*)/).map((p, i) => (i % 2 ? p : t(p))).join('');
  for (const [re, v] of VZ) { const m = re.exec(s); if (m) return v.replace(/\{(\d)(?::(t|th))?\}/g, (_, n, f) => (f === 't' ? t(m[n]) : f ? th(m[n]) : m[n])); } return /^\d+\.$/.test(s) ? th(s.slice(0, -1)) : s;
}
export function t(s) {
  if (!on || typeof s !== 'string') return s; let q = memo.get(s);
  if (q === undefined) { const a = s.trim(), i = s.indexOf(a); q = s.slice(0, i) + find(a) + s.slice(i + a.length); if (memo.size > 3000) memo.clear(); memo.set(s, q); } return q;
}
export const nebo = (s) => (on ? NEBO[s] : s); // S, V, J, Z na kompasu

// --- besedila na strani; kar je v elementu s translate="no", ostane tako, kot je
const IME = '.f span,.k b,.dead span,.team span,.spec b,.res td:first-child,.p>span,.srv b,.lk b,.code b:not(.ip),.c,.c b'; // imena igralcev, kode in klepet se ne prevajajo
const ATR = ['placeholder', 'title', 'aria-label', 'alt'], prej = new WeakMap(); // vozlišče -> { atribut ali '': [slovensko, prikazano] }
const swap = (n, k, v, put) => { if (!v || !/[\p{L}%]|^\d+\.$/u.test(v)) return; const o = prej.get(n) || {}, s = o[k]?.[1] === v ? o[k][0] : v, q = t(s); if (q === v) return; o[k] = [s, q]; prej.set(n, o); put(q); };
const text = (n) => { const p = n.parentElement; if (p?.translate && !p.matches(IME)) swap(n, '', n.data, (q) => { n.data = q; }); }, attr = (e, a) => swap(e, a, e.getAttribute(a), (q) => e.setAttribute(a, q));
function walk(r) {
  if (r.nodeType === 3) return text(r); if (r.nodeType !== 1 || r.nodeName === 'SCRIPT' || !r.translate) return;
  const w = document.createTreeWalker(r, 5, (n) => (n.nodeName === 'SCRIPT' || n.translate === false ? 2 : 1)); for (let n = r; n; n = w.nextNode()) if (n.nodeType === 3) text(n); else for (const a of ATR) if (n.hasAttribute(a)) attr(n, a); // 5: elementi in besedilo; 2: preskoči (v skripti je cela igra)
}
const mo = new MutationObserver((L) => { for (const m of L) if (m.type === 'attributes') { if (m.target.translate) attr(m.target, m.attributeName); } else m.addedNodes.forEach(walk); mo.takeRecords(); }); // lastnih sprememb ne gleda
export function setLang(l) { // zamenja tudi, kar je že na strani; vrne veljavno oznako jezika
  if (!Object.hasOwn(JEZIKI, l)) l = 'sl'; on = l === 'en'; document.documentElement.lang = l; memo.clear(); mo.disconnect(); walk(document.body);
  if (on) mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ATR }); return l;
}
