// Balistika: težnost, zračni upor, merjenje na razdaljo in vzorec odsuna (isto pri igralcih, botih in v preizkusih)
export const G = 9.8;
// upor na meter poti: hitrost pada kot v = v0 * e^(-k d)
const K = { a556: 0.001, a762: 0.0011, a300: 0.0007, a9: 0.0019, a45: 0.0011, a12: 0.01 };
export const dragOf = (w) => (K[w.ammo] ?? 0.001) * (w.cls === 'SR' || w.cls === 'DMR' ? 0.75 : 1);
export const flightTime = (w, d) => { const k = dragOf(w); return (Math.exp(k * d) - 1) / (k * w.v); };
// kot dviga (rad), da krogla na razdalji d seka ciljno črto
export const zeroPitch = (w, d) => { const k = dragOf(w), q = 2 * k * Math.max(d, 1); return (G / (2 * k * w.v * w.v)) * ((Math.exp(q) - 1) / q - 1); };
export const dropAt = (w, d, zero = 0) => d * (zeroPitch(w, d) - (zero ? zeroPitch(w, zero) : 0)); // m pod ciljno črto
export const speedAt = (w, d) => w.v * Math.exp(-dragOf(w) * d);
// korak krogle v dveh polovicah: preBullet pred žarkom, postBullet po premiku
export const preBullet = (b, dt) => { b.vy -= G * dt * 0.5; };
export const postBullet = (b, dt, L, w) => { const k = Math.exp(-dragOf(w) * L); b.vx *= k; b.vy = b.vy * k - G * dt * 0.5; b.vz *= k; };
// merjenje
export const zeroBase = (w) => (w.pel ? 20 : w.cls === 'P' ? 50 : 100);
export const zeroMax = (w, zoom) => (w.pel || w.cls === 'P' ? zeroBase(w) : zoom >= 8 ? 800 : zoom >= 6 ? 700 : zoom >= 4 ? 600 : zoom >= 2 ? 400 : 300);
// škoda po razdalji: do prve številke polna, do druge pade na najmanjšo
const FO = { AR: [60, 400], LMG: [70, 420], SMG: [30, 200], P: [20, 120], DMR: [100, 500], SR: [150, 600], SG: [10, 55] };
export const falloff = (w, d) => { const [a, b] = FO[w.cls] || FO.AR; return 1 - w.falloff * Math.min(1, Math.max(0, d - a) / (b - a)); };
// vzorec rafala: vodoravni zanos za vsak 3. strel (enota rh, + desno), med točkami gladko; navpično naraste in se umiri
const PAT = {
  m416: [0, 0.5, 0.9, 0.5, -0.5, -1, -0.6, 0.5, 1, 0.7, -0.4], scar: [0, 0.3, 0.7, 0.9, 0.5, -0.3, -0.8, -0.6, 0.2, 0.7, 0.8], m16: [0, 0.4, -0.3, 0.5, -0.4, 0.4, -0.3, 0.5, -0.4, 0.4, 0],
  akm: [0.2, 1, 1.5, 1.1, 0.1, -1, -1.3, -0.5, 0.7, 1.4, 0.9], groza: [0.1, 0.7, 1.1, 0.5, -0.6, -1, -0.3, 0.7, 1, 0.3, -0.5], ump: [0, 0.4, 0.6, 0.2, -0.4, -0.7, -0.3, 0.3, 0.6, 0.4, 0],
  vector: [0, -0.6, -1, -0.6, 0.4, 1, 0.8, -0.2, -0.9, -0.7, 0.2], uzi: [0, 0.9, -0.8, 1.1, -1, 1, -0.9, 1.1, -0.9, 0.9, -0.6], p18: [0, 0.9, 1.2, -0.4, -1.2, 0.8, 1, -0.6, -1, 0.5, 0.6],
  m249: [0, 0.8, 1.2, 0.8, 0, -0.9, -1.2, -0.6, 0.4, 1.1, 0.8], def: [0, 0.4, -0.4, 0.5, -0.5, 0.4, -0.4, 0.5, -0.5, 0.4, 0],
};
export function recoilAt(w, i, r = Math.random) { // [navzgor, desno] v stopinjah za i-ti strel rafala
  const P = PAT[w.key] || PAT.def, n = P.length - 1, q = i / 3, j = Math.floor(q), f = q - j, at = (m) => P[m <= n ? m : 1 + ((m - 1) % n)]; // po koncu se ponovi
  const up = i === 0 ? 0.75 : i < 4 ? 0.95 : i < 12 ? 1.14 : i < 22 ? 1 : 0.88; return [w.rv * up * (0.88 + r() * 0.24), w.rh * ((at(j) * (1 - f) + at(j + 1) * f) * 0.85 + (r() + r() - 1) * 0.55)];
}
