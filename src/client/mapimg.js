// Slika karte: relief + ceste + stavbe, narisana v platno
import { PLACES } from '../shared/mapdef.js';
import { SN } from '../shared/terrain.js';
export const MS = 1536;
export function* mapCanvas(W, sp) {
  const S = MS, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), D = im.data, T = W.terrain, k = 2400 / S;
  for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) {
    const X = i * k - 1200, Z = j * k - 1200, h = T.h(X, Z); let r, g, b; if (h < 0) { const q = Math.max(0, 1 + h / 14); r = 62 + 40 * q; g = 98 + 46 * q; b = 118 + 34 * q; if (h > -0.9) { r += 26; g += 26; b += 18; } }
    else { const hx = T.h(X + 3, Z), hz = T.h(X, Z + 3), l = Math.max(0.55, Math.min(1.35, 1 + (h - hx) * 0.11 + (h - hz) * 0.09)), u = (Math.floor((j / S) * SN) * SN + Math.floor((i / S) * SN)) * 4; if (h < 1.7) { r = 214; g = 200; b = 160; } else { const m = Math.min(1, h / 90); r = 150 + 40 * m; g = 164 + 12 * m; b = 112 + 34 * m; } const st = Math.hypot(h - hx, h - hz) / 3; if (st > 0.75) { r = 158; g = 150; b = 136; } const a = [[sp[u + 3], 214, 196, 124], [sp[u + 2], 178, 176, 168], [sp[u + 1], 188, 160, 118], [sp[u], 238, 232, 214]]; for (const [w, R, G, B] of a) if (w > 60) { const e = Math.min(1, w / 160); r += (R - r) * e; g += (G - g) * e; b += (B - b) * e; } r *= l; g *= l; b *= l; const cn = h / 10, f = Math.abs(cn - Math.round(cn)); if (h > 4 && f < 0.035 * Math.max(1, st * 6)) { r *= 0.93; g *= 0.93; b *= 0.92; } }
    const o = (j * S + i) * 4; D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255; } if (j % 200 === 199) yield; }
  x.putImageData(im, 0, 0); const P = (v) => (v + 1200) / k; x.fillStyle = 'rgba(62,92,52,.55)'; for (const t of W.trees) { x.beginPath(); x.arc(P(t.x), P(t.z), 1.5, 0, 7); x.fill(); } x.fillStyle = 'rgba(120,116,108,.7)'; for (const t of W.rocks) { x.beginPath(); x.arc(P(t.x), P(t.z), 1.1, 0, 7); x.fill(); } yield;
  for (const p of W.placements) { const [w, d] = p.prefab.size; if (Math.min(w, d) < 2.4 && Math.max(w, d) < 8) continue; const big = p.prefab.big; x.save(); x.translate(P(p.x), P(p.z)); x.rotate(-Math.atan2(p.s, p.c)); if (p.type === 'court') { x.fillStyle = p.v === 1 || p.variant === 1 ? '#8d8f90' : '#c2563f'; x.fillRect(-w / 2 / k, -d / 2 / k, w / k, d / k); } else if (big) { x.fillStyle = 'rgba(40,30,20,.35)'; x.fillRect(-w / 2 / k + 1, -d / 2 / k + 1, w / k, d / k); x.fillStyle = '#8a4f3b'; x.fillRect(-w / 2 / k, -d / 2 / k, w / k, d / k); x.strokeStyle = 'rgba(50,28,20,.7)'; x.lineWidth = 0.7; x.strokeRect(-w / 2 / k, -d / 2 / k, w / k, d / k); } else { x.fillStyle = 'rgba(90,84,74,.75)'; x.fillRect(-w / 2 / k, -d / 2 / k, w / k, d / k); } x.restore(); }
  return c;
}
export { PLACES };
