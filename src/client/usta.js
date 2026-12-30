// Zvoki, kot bi jih nekdo delal z usti: glasilke (impulz) skozi tri formante samoglasnikov, soglasniki so šum
const VOW = { a: [760, 1220, 2550], e: [480, 1850, 2550], i: [290, 2250, 3000], o: [470, 860, 2450], u: [310, 720, 2300], m: [240, 950, 2150] }, LV = [1, 0.62, 0.28];
// odsek: d trajanje (s), v → w samoglasnik, f → g višina (Hz), a glasnost, n delež šuma, c soglasnik na začetku (p t f š), h tišina po odseku
export function sing(R, S) {
  let N = 0; for (const s of S) N += Math.ceil((s.d + (s.h || 0)) * R); const a = new Float32Array(N + Math.ceil(0.05 * R)); let o = 0, ph = 0, seed = 7, vib = 0; const nz = () => ((seed = (seed * 16807) % 2147483647) / 1073741824 - 1); const y1 = [0, 0, 0], y2 = [0, 0, 0], F = VOW[S[0].v].slice(); let hp = 0, lp = 0;
  for (const s of S) {
    const n = Math.ceil(s.d * R), A = VOW[s.v], B = VOW[s.w || s.v], f0 = s.f, f1 = s.g || s.f, am = s.a ?? 1, nn = s.n ?? 0.03, co = { p: 0.012, t: 0.02, f: 0.09, š: 0.12 }[s.c] || 0; let c1 = [0, 0, 0], c2 = [0, 0, 0], gg = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const t = i / R, u = i / n; if (!(i & 31)) for (let k = 0; k < 3; k++) { const T = A[k] + (B[k] - A[k]) * u; F[k] += (T - F[k]) * 0.12; const bw = 55 + k * 45, r = Math.exp((-Math.PI * bw) / R), w = (2 * Math.PI * F[k]) / R; c1[k] = 2 * r * Math.cos(w); c2[k] = -r * r; gg[k] = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r); }
      vib += (6.2831 * 5.6) / R; const f = f0 * (f1 / f0) ** u * (1 + 0.012 * Math.sin(vib) * Math.min(1, t * 4) + 0.006 * nz()); ph += f / R; ph -= ph | 0; const gl = ph < 0.62 ? Math.sin((Math.PI * ph) / 0.62) ** 2 * (ph < 0.42 ? 1 : 1.25) - 0.31 : -0.31; hp += (gl - hp) * 0.55; const e = Math.min(1, t / 0.018, (s.d - t) / Math.min(0.06, s.d * 0.4)); const src = (hp * (1 - nn) + nz() * nn * 0.9) * e; let y = 0; for (let k = 0; k < 3; k++) { const v = gg[k] * src + c1[k] * y1[k] + c2[k] * y2[k]; y2[k] = y1[k]; y1[k] = v; y += v * LV[k]; }
      if (co && t < co * 1.6) { const x = nz(), q = s.c === 'f' || s.c === 'p' ? 0.35 : 0.8; lp += (x - lp) * q; y += (s.c === 'f' || s.c === 'p' ? lp : x - lp) * 0.16 * Math.exp((-t / co) * (s.c === 'p' || s.c === 't' ? 3 : 0.6)); } a[o + i] += y * am;
    } o += n + Math.ceil((s.h || 0) * R);
  }
  let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); for (let i = 0; i < a.length; i++) a[i] *= 0.8 / (m || 1); return a;
}
const n = (f, d, h = 0.03, o = {}) => ({ v: 'u', w: 'a', c: 't', f, d, h, ...o });
export const USTA = {
  hbuggy: [n(262, 0.11), n(262, 0.11), n(262, 0.11), n(349, 0.34), n(440, 0.3)].map((s) => ({ ...s, c: 'p' })), // pa-pa-pa-paaa-pa
  hmoto: [{ v: 'm', w: 'i', f: 560, g: 700, d: 0.13, h: 0.07 }, { v: 'm', w: 'i', f: 560, g: 720, d: 0.15 }], // mip-mip
  hboat: [{ v: 'o', w: 'u', f: 92, g: 98, d: 0.35, n: 0.05 }, { v: 'u', f: 98, g: 90, d: 1.1, n: 0.05 }], // buuuu
  m_skok: [{ v: 'u', w: 'i', f: 300, g: 760, d: 0.28 }, { v: 'i', w: 'u', f: 760, g: 190, d: 1.05 }], // uiiiiuuuu
  m_padalo: [{ v: 'u', f: 170, g: 260, d: 0.2, n: 0.6, c: 'f', a: 0.6 }, { v: 'u', w: 'o', f: 260, g: 520, d: 0.14 }, { v: 'o', f: 300, g: 150, d: 0.08, c: 'p' }], // fuuup
  m_uf: [{ v: 'u', f: 190, g: 115, d: 0.17 }, { v: 'u', f: 110, d: 0.16, n: 0.95, c: 'f', a: 0.35 }],
  m_au: [{ v: 'a', f: 300, g: 380, d: 0.12 }, { v: 'a', w: 'u', f: 380, g: 170, d: 0.42 }],
  m_glug: [{ v: 'u', w: 'o', f: 150, g: 290, d: 0.11, h: 0.12, c: 'p' }, { v: 'u', w: 'o', f: 155, g: 310, d: 0.11, h: 0.13, c: 'p' }, { v: 'u', w: 'o', f: 150, g: 330, d: 0.12, h: 0.28, c: 'p' }, { v: 'a', f: 210, g: 135, d: 0.75, n: 0.35, a: 0.8 }], // gluk gluk gluk aaah
  m_paket: [n(392, 0.13), n(392, 0.13), n(523, 0.13), n(659, 0.5, 0, { w: 'u', v: 'u' })], // tu-tu-ru-tuuu
  m_tada: [n(330, 0.13, 0.05, { v: 'a' }), n(440, 0.7, 0, { v: 'a' })],
  m_vau: [{ v: 'u', w: 'a', f: 190, g: 430, d: 0.3 }, { v: 'a', w: 'u', f: 430, g: 200, d: 0.45 }],
  m_pok: [{ v: 'o', f: 520, g: 230, d: 0.09, c: 'p' }],
  m_ne: [{ v: 'm', f: 210, d: 0.13, h: 0.05 }, { v: 'm', f: 160, g: 145, d: 0.2 }], // mm-mm
  m_poraz: [{ v: 'u', w: 'a', f: 311, d: 0.32, h: 0.05 }, { v: 'u', w: 'a', f: 294, d: 0.32, h: 0.05 }, { v: 'u', w: 'a', f: 277, d: 0.32, h: 0.05 }, { v: 'u', w: 'a', f: 262, g: 225, d: 1.15 }], // ua ua ua uaaa
  m_zmaga: [n(392, 0.12), n(392, 0.12), n(392, 0.12), n(523, 0.4, 0.04), n(440, 0.16), n(523, 0.16), n(659, 0.95, 0, { v: 'a' })],
};
