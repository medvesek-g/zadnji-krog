// Sestavi celoten svet (enak pri gostitelju in vseh igralcih)
import { rng, fbm, clamp, dist2, hash2 } from './rng.js';
import { FLATS, PLACES, LONE, BRIDGES, MAP_SEED, HALF, WORLD } from './mapdef.js';
import { buildTerrain, riverDist, onBridge, flatDist } from './terrain.js';
import { getPrefab } from './prefabs.js';
import { Collision } from './collision.js';
import { fillWorld } from './fill.js';

const PI = Math.PI;
function rectAxes(q) { const c = Math.cos(q.a), s = Math.sin(q.a); return [[c, -s], [s, c]]; }
function obbOverlap(A, B) {
  const dx = B.x - A.x, dz = B.z - A.z;
  if (Math.hypot(dx, dz) > Math.hypot(A.hw, A.hd) + Math.hypot(B.hw, B.hd)) return false;
  const a = rectAxes(A), b = rectAxes(B);
  for (const ax of [...a, ...b]) {
    const d = Math.abs(dx * ax[0] + dz * ax[1]);
    const ra = A.hw * Math.abs(a[0][0] * ax[0] + a[0][1] * ax[1]) + A.hd * Math.abs(a[1][0] * ax[0] + a[1][1] * ax[1]);
    const rb = B.hw * Math.abs(b[0][0] * ax[0] + b[0][1] * ax[1]) + B.hd * Math.abs(b[1][0] * ax[0] + b[1][1] * ax[1]);
    if (d > ra + rb) return false;
  }
  return true;
}

export function buildWorld() {
  const R = rng(MAP_SEED), W = { placements: [], trees: [], rocks: [], bushes: [], doors: [], loot: [], vehicles: [], streets: [], pads: [], wires: [], places: PLACES };
  const FL = Object.fromEntries(FLATS.map((f) => [f.id, f]));

  // samostojne hiše dobijo svojo izravnavo
  const lone = LONE.map(([x, z, a, t], i) => {
    const s = getPrefab(t === 'gas' ? 'gas' : t, t === 'house2' ? i % 4 : t === 'cottage' ? i % 6 : 0).size;
    const f = { x, z, hw: s[0] / 2 + 2, hd: s[1] / 2 + 2, a, h: 0, b: 13 }; return { x, z, a, t, i, f };
  });
  const T = (W.terrain = buildTerrain(lone.map((l) => l.f)));

  // --- mreža cest za hitro preverjanje
  const roadCells = new Map(), rk = (i, j) => i * 4096 + j;
  const addRoadPts = (pts, w) => { for (const p of pts) { const k = rk(Math.floor((p[0] + HALF) / 16), Math.floor((p[1] + HALF) / 16)); let l = roadCells.get(k); if (!l) roadCells.set(k, (l = [])); l.push([p[0], p[1], w / 2]); } };
  for (const r of T.roads) addRoadPts(r.pts, r.w);
  const roadDist = (x, z) => { let m = 99; const ci = Math.floor((x + HALF) / 16), cj = Math.floor((z + HALF) / 16); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const l = roadCells.get(rk(i, j)); if (l) for (const p of l) { const d = Math.hypot(p[0] - x, p[1] - z) - p[2]; if (d < m) m = d; } } return m; };
  W.roadDist = roadDist;

  const occ = [], occCells = new Map();
  const occAdd = (q) => { occ.push(q); const r = Math.hypot(q.hw, q.hd); for (let i = Math.floor((q.x - r) / 32); i <= Math.floor((q.x + r) / 32); i++) for (let j = Math.floor((q.z - r) / 32); j <= Math.floor((q.z + r) / 32); j++) { const k = i * 1000 + j; let l = occCells.get(k); if (!l) occCells.set(k, (l = [])); l.push(q); } };
  const occHit = (q) => { const r = Math.hypot(q.hw, q.hd), seen = new Set(); for (let i = Math.floor((q.x - r) / 32); i <= Math.floor((q.x + r) / 32); i++) for (let j = Math.floor((q.z - r) / 32); j <= Math.floor((q.z + r) / 32); j++) { const l = occCells.get(i * 1000 + j); if (l) for (const o of l) if (!seen.has(o)) { seen.add(o); if (obbOverlap(q, o)) return o; } } return null; };
  W.occHit = occHit;

  let place = null; const outs = [], outCells = new Map(), outAdd = (o) => { outs.push(o); const k = Math.floor(o[0] / 8) * 1000 + Math.floor(o[1] / 8); let l = outCells.get(k); if (!l) outCells.set(k, (l = [])); l.push(o); }, doorFree = (x, z, r) => { for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const l = outCells.get(i * 1000 + j); if (l) for (const o of l) if (Math.hypot(o[0] - x, o[1] - z) < r) return false; } return true; };
  const rejected = (W.rejected = []);
  function add(type, variant, x, z, yaw, o = {}) {
    const p = getPrefab(type, variant), pad = o.pad ?? (p.big ? 1.6 : 0.15);
    const q = { x, z, a: yaw, hw: p.size[0] / 2 + pad, hd: p.size[1] / 2 + pad, type };
    if (!o.force) {
      if (occHit(q)) { rejected.push([type, x | 0, z | 0, 'occ', occHit(q).type]); return null; }
      if (!o.road) { const c = Math.cos(yaw), s = Math.sin(yaw), nx = Math.ceil(q.hw / 3), nz = Math.ceil(q.hd / 3); for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) { const u = (q.hw * i) / nx, v = (q.hd * j) / nz; if (roadDist(x + u * c + v * s, z - u * s + v * c) < (p.big ? 1.2 : 0.3)) { rejected.push([type, x | 0, z | 0, 'road']); return null; } } }
    }
    { const e = o.pad !== undefined && o.pad < 0 ? -0.04 : p.big ? 0.8 : 0.05; if (!o.noocc) occAdd({ ...q, hw: q.hw - pad + e, hd: q.hd - pad + e }); }
    const pl = { id: W.placements.length, prefab: p, type, variant, x, y: o.y ?? T.h(x, z) + (o.dy || 0), z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), place: o.place || place };
    W.placements.push(pl); if (p.big) for (const n of p.nodes) if (n.out) outAdd([x + n.x * pl.c + n.z * pl.s, z - n.x * pl.s + n.z * pl.c]);
    return pl;
  }
  add.size = (t, v) => getPrefab(t, v).size;
  // lokalni koordinatni sistem lokacije
  const local = (f) => ({ f, at: (u, v) => { const c = Math.cos(f.a), s = Math.sin(f.a); return [f.x + u * c + v * s, f.z - u * s + v * c]; }, inv: (x, z) => { const c = Math.cos(f.a), s = Math.sin(f.a), dx = x - f.x, dz = z - f.z; return [dx * c - dz * s, dx * s + dz * c]; } });
  let L;
  const put = (t, v, u, w, yaw = 0, o = {}) => { const [x, z] = L.at(u, w); if (o.y === undefined && Math.abs(u) <= L.f.hw + 2 && Math.abs(w) <= L.f.hd + 2 && getPrefab(t, v).big) o = { ...o, y: L.f.h }; return add(t, v, x, z, L.f.a + yaw, o); };
  const street = (u0, v0, u1, v1, w = 7, t = 'a') => { const a = L.at(u0, v0), b = L.at(u1, v1), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)), pts = []; for (let i = 0; i <= n; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); addRoadPts(pts, w); W.streets.push({ w, t, pts }); };
  const pad = (u, v, hw, hd, ch = 2, val = 1) => { const [x, z] = L.at(u, v); W.pads.push({ x, z, hw, hd, a: L.f.a, ch, v: val }); };
  const enter = (id) => { place = id; L = local(FL[id]); };
  const connect = (us, vs) => { // poveži konce glavnih cest z najbližjo ulico
    for (const r of T.roads) for (const e of [r.pts[0], r.pts[r.pts.length - 1]]) {
      const [u, v] = L.inv(e[0], e[1]); if (Math.abs(u) > L.f.hw + 12 || Math.abs(v) > L.f.hd + 12) continue;
      const nu = us.reduce((a, b) => (Math.abs(b - u) < Math.abs(a - u) ? b : a)), nv = vs.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
      const side = Math.abs(Math.abs(v) - L.f.hd) < Math.abs(Math.abs(u) - L.f.hw);
      if (side) { if (Math.abs(nu - u) > 3) street(u, v, nu, v, r.w, r.t); street(nu, v, nu, nv, r.w, r.t); } else { if (Math.abs(nv - v) > 3) street(u, v, u, nv, r.w, r.t); street(u, nv, nu, nv, r.w, r.t); }
    }
  };
  // polnilo kareja [u0,v0,u1,v1]
  const facing = [0, PI, PI / 2, -PI / 2];
  function lineProps(u0, v0, u1, v1, types, step) { const n = Math.floor(Math.hypot(u1 - u0, v1 - v0) / step); for (let i = 0; i <= n; i++) put(R.pick(types), R.int(0, 5), u0 + ((u1 - u0) * i) / Math.max(1, n), v0 + ((v1 - v0) * i) / Math.max(1, n), R.range(-0.2, 0.2)); }
  function fence(u0, v0, u1, v1, type, seg, gaps = [], o) { // ograja z vrzelmi [parameter 0..L]
    const len = Math.hypot(u1 - u0, v1 - v0), n = Math.round(len / seg), ang = Math.atan2(-(v1 - v0), u1 - u0);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) * (len / n); if (gaps.some((g) => Math.abs(g[0] - t) < g[1] / 2 + seg / 2)) continue; put(type, 0, u0 + ((u1 - u0) * t) / len, v0 + ((v1 - v0) * t) / len, ang, { noocc: 0, pad: -0.1, ...o }); }
  }
  function block(kind, u0, v0, u1, v1) {
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, w = u1 - u0, d = v1 - v0;
    if (kind === 'apt') { put('apartment', R.int(0, 5), cu + R.range(-3, 3), v1 - 8, 0); put('apartment', R.int(0, 5), cu + R.range(-3, 3), v0 + 8, PI); if (w > 44) for (const s of [-1, 1]) put('shed', 0, cu + s * (w / 2 - 4), cv, (s * PI) / 2); lineProps(cu - 10, cv, cu + 10, cv, ['bench', 'crate', 'barrels', 'wreck', 'pallets'], 6); }
    else if (kind === 'apt1') { put('apartment', R.int(0, 5), cu, cv + 2, R.pick([0, PI])); put('wreck', R.int(0, 3), cu + w / 2 - 5, cv, 1.4); put('crates', 0, cu - w / 2 + 5, cv, 0.2); }
    else if (kind === 'row') { const n = Math.floor((w - 1) / 9.05); for (let i = 0; i < n; i++) { const u = cu + (i - (n - 1) / 2) * 9.05; put('house3', R.int(0, 7), u, v1 - 6.5, 0, { pad: -0.05 }); if (d > 36) put('house3', R.int(0, 7), u, v0 + 6.5, PI, { pad: -0.05 }); } lineProps(u0 + 6, cv, u1 - 6, cv, ['crate', 'barrels', 'pallets', 'bench', 'well'], 9); }
    else if (kind === 'houses') { const hu = w / 2 - 9, hv = d / 2 - 8; for (const [su, sv] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { if (Math.abs(hu) < 8 && su > 0) continue; put(R.pick(['house2', 'house2', 'cottage']), R.int(0, 7), hu < 8 ? cu : cu + su * hu, cv + sv * hv, sv > 0 ? 0 : PI); } if (w > 30) fence(u0 + 1, cv, u1 - 1, cv, R.pick(['fence4', 'hedge4']), 4, [[w / 2, 5]]); put('shed', 0, cu, cv + 5, PI / 2); }
    else if (kind === 'shops') { put('shop', R.int(0, 5), cu - w / 4, v1 - 7, 0); put('shop', R.int(0, 5), cu + w / 4, v1 - 7, 0); put('house2', R.int(0, 7), cu - w / 4, v0 + 7, PI); put('shop', R.int(0, 5), cu + w / 4, v0 + 7, PI); lineProps(u0 + 8, cv, u1 - 8, cv, ['crates', 'pallets', 'wreck'], 11); }
    else if (kind === 'park') { put('fountain', 0, cu, cv, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; put('bench', 0, cu + Math.sin(a) * 7, cv + Math.cos(a) * 7, a + PI); } W.parks = W.parks || []; W.parks.push([...L.at(cu, cv), Math.min(w, d) / 2 - 3]); }
    else if (kind === 'square') { pad(cu, cv, w / 2, d / 2, 2, 0.95); put('church', 0, cu - w * 0.12, cv - 4, PI / 2); put('fountain', 0, cu + w * 0.28, cv + d * 0.2, 0); for (const [a, b] of [[-0.4, 0.4], [0.42, -0.4], [-0.4, -0.42], [0.42, 0.42]]) put('lamp', 0, cu + a * w, cv + b * d, 0); lineProps(cu - 20, cv + d / 2 - 5, cu + 24, cv + d / 2 - 5, ['bench', 'crates', 'barrier'], 8); }
    else if (kind === 'yard') { pad(cu, cv, w / 2, d / 2, 2, 0.95); put('warehouse', R.int(0, 2), cu, cv - 6, R.pick([0, PI])); for (let i = 0; i < 4; i++) put(R.pick(['container', 'containerO', 'truckw', 'wreck']), R.int(0, 5), R.range(u0 + 7, u1 - 7), v1 - 6 - (i & 1) * 5, 0); }
    else if (kind === 'police') { put('hq', 0, cu, cv, 0); for (const s of [-1, 1]) put('wreck', R.int(0, 3), cu + s * 9, cv + 12, 0.1); lineProps(cu - 12, cv + 16, cu + 12, cv + 16, ['barrier'], 5); }
  }
  function town(id, us, vs, kinds, sw = 7) {
    enter(id); const f = L.f, U = [-f.hw + 3, ...us, f.hw - 3], V = [-f.hd + 3, ...vs, f.hd - 3];
    for (const u of us) street(u, -f.hd + 6, u, f.hd - 6, sw); for (const v of vs) street(-f.hw + 6, v, f.hw - 6, v, sw); connect(us, vs);
    let k = 0; const h = sw / 2 + 3.2;
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < U.length - 1; i++) { const kd = kinds[j] && kinds[j][i]; if (!kd || kd === '-') { k++; continue; } block(kd, U[i] + (i ? h : 0), V[j] + (j ? h : 0), U[i + 1] - (i < U.length - 2 ? h : 0), V[j + 1] - (j < V.length - 2 ? h : 0)); k++; }
    for (const u of us) for (let v = -f.hd + 20; v < f.hd - 10; v += 34) put('lamp', 0, u + sw / 2 + 1.4, v, -PI / 2);
    for (const v of vs) for (let u = -f.hw + 30; u < f.hw - 10; u += 38) put('lamp', 0, u, v + sw / 2 + 1.4, PI);
  }

  // ---- mostovi
  place = null;
  for (const b of BRIDGES) add('bridge', 0, b.x, b.z, b.a, { y: b.y, road: 1, force: 1 });

  // ---- naselji po satelitskih posnetkih: točke v slikovnih pikah, K = metrov na piko
  const RED = 120, DRK = 240, PNK = 360, GRY = 480, COL = { r: RED, d: DRK, p: PNK, g: GRY };
  const near = (x, z) => { let m = 99, q = null; const ci = Math.floor((x + HALF) / 16), cj = Math.floor((z + HALF) / 16); for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) { const l = roadCells.get(rk(i, j)); if (l) for (const p of l) { const d = Math.hypot(p[0] - x, p[1] - z) - p[2]; if (d < m) { m = d; q = p; } } } return q; };
  function photo(id, cx, cy, K) {
    enter(id); const U = (x) => (x - cx) * K, V = (y) => (y - cy) * K, W2 = (x, y) => L.at(U(x), V(y));
    const path = (w, pts, t = 'a', lamps = 1) => { const q = []; for (let i = 0; i < pts.length - 1; i++) { const a = W2(...pts[i]), b = W2(...pts[i + 1]), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = i ? 1 : 0; k <= n; k++) q.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } addRoadPts(q, w); W.streets.push({ w, t, pts: q, lamps }); };
    const lampsAll = () => { for (const s of W.streets) if (s.lamps) for (let i = 6; i < s.pts.length - 4; i += 13) { const [x, z] = s.pts[i], n = s.pts[i + 1], dx = n[0] - x, dz = n[1] - z, l = Math.hypot(dx, dz) || 1, o = s.w / 2 + 1.1; add('lamp', 0, x - (dz / l) * o, z + (dx / l) * o, Math.atan2(dz, -dx)); } };
    // stavba s popravkom: če ne gre točno na mesto, jo premakni za nekaj metrov
    const bld = (t, v, x, y, yaw, o = {}) => { const m = rejected.length; let [wx, wz] = W2(x, y); for (let k = 0; k < 41; k++) { const a = k * 2.4, d = k * 0.17, px = wx + Math.sin(a) * d, pz = wz + Math.cos(a) * d; let w = yaw; if (w === undefined) { const q = near(px, pz); w = q ? Math.atan2(q[0] - px, q[1] - pz) : 0; if (o.snap) w = Math.round(w / (PI / 2)) * (PI / 2); } const p = add(t, v, px, pz, w, { y: L.f.h, ...o }); if (p) { rejected.length = m; return p; } } rejected.length = m + 1; return null; };
    const garden = (p) => { const s = Math.max(...p.prefab.size) / 2; for (let k = 0; k < 5; k++) { const a = R.range(0, 6.28), d = s + R.range(2.5, 7), t = R.pick(['tree', 'tree', 'tree', 'hedge4', 'fence4', 'wreck', 'pallets', 'bench', 'crates']); const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (t === 'tree') (W.garden ||= []).push([x, z]); else if (doorFree(x, z, 3.4)) add(t, R.int(0, 5), x, z, t === 'wreck' ? p.yaw + PI / 2 : p.yaw + R.pick([0, PI / 2])); } };
    const homes = (list, snap) => { for (const [x, y, c, t] of list) { const ty = t || (R() < 0.68 ? 'house2' : 'cottage'), p = bld(ty, ty === 'house2' ? COL[c] + (c === 'g' && R() < 0.5 ? 3 : R.pick([0, 1])) : ty === 'cottage' ? COL[c] + R.int(0, 1) : R.int(0, 1), x, y, undefined, { snap, pad: 0.9 }); if (p) garden(p); } };
    const trees = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const [x, z] = W2(R.range(x0, x1), R.range(y0, y1)); (W.garden ||= []).push([x, z]); } };
    const spad = (x0, y0, x1, y1, ch = 2, v = 0.95) => pad(U((x0 + x1) / 2), V((y0 + y1) / 2), ((x1 - x0) / 2) * K, ((y1 - y0) / 2) * K, ch, v);
    return { U, V, W2, path, bld, homes, trees, spad, lampsAll, item: (t, v, x, y, yaw = 0, o) => { const [a, b] = W2(x, y); return add(t, v, a, b, yaw, o); } };
  }
  // ---- Bežigrad: soseska med Ulico prvoborcev, Rodičevo in Gogalovo ulico (merilo 1:1)
  { const B = photo('city', 540, 690, 0.287), H = PI / 2;
    B.path(7, [[0, 160], [70, 141], [240, 143], [420, 150], [800, 163], [854, 163]]); B.path(6, [[930, 164], [1079, 165]]); B.path(6, [[232, 4], [231, 143]]); B.path(7, [[855, 10], [852, 160], [842, 340], [832, 400], [836, 600], [834, 945], [830, 1060], [827, 1150], [818, 1396]]);
    B.path(7, [[0, 333], [410, 344], [560, 344], [840, 357], [1079, 365]]); B.path(7, [[409, 344], [402, 570], [400, 700], [395, 1044]]); B.path(5.5, [[0, 685], [145, 688], [400, 700]]); B.path(5, [[137, 458], [145, 688], [140, 785], [156, 803], [195, 805]]); B.path(5, [[278, 558], [402, 570]], 'a', 0); B.path(5, [[308, 815], [398, 817]], 'a', 0);
    B.path(5, [[765, 354], [765, 410], [771, 468], [790, 490], [834, 495]]); B.path(6, [[645, 940], [833, 943], [1079, 948]]); B.path(7, [[0, 1020], [228, 1036], [400, 1045], [830, 1063], [1079, 1067]]); B.path(6, [[228, 1036], [230, 1118], [246, 1135], [600, 1146], [826, 1153]]); B.path(6, [[823, 1295], [1079, 1303]]); B.path(6, [[0, 1356], [410, 1366], [818, 1380]]);
    B.path(5, [[1079, 480], [1046, 485], [1033, 520], [1035, 610], [1050, 630], [1079, 633]], 'a', 0); B.path(5, [[836, 1066], [834, 1063]], 'a', 0);
    // šolski sklop: zahodno krilo, osrednji del, južno krilo, vzhodna stavba, dvorana, igrišča
    const o = { force: 0, pad: 0.05 }; B.spad(432, 600, 832, 800, 2, 0.75); B.bld('school', 1, 462, 682, -H, o); B.bld('school', 2, 566, 672, PI, o); B.bld('school', 1, 540, 800, 0, o); B.bld('halls', 0, 745, 568, 0, o); B.bld('school', 2, 735, 752, 0, o); B.bld('hq', 0, 725, 692, PI, o);
    B.item('court', 0, 559, 573, 0, { road: 1, pad: 0 }); B.item('court', 1, 632.5, 590, 0, { road: 1, pad: 0 }); for (const x of [470, 500, 580, 610]) B.item('bench', 0, x, 738, 0); B.item('monument', 0, 540, 736, 0); for (const [x, y] of [[640, 820], [700, 822], [770, 822], [640, 700], [820, 650]]) B.item('lamp', 0, x, y, 0);
    for (let i = 0; i < 9; i++) { const [x, z] = B.W2(436 + i * 14, 838); add('hedge4', 0, x, z, 0); } B.trees(655, 828, 822, 850, 14); B.trees(425, 850, 455, 890, 5); B.trees(555, 895, 822, 925, 18); for (let i = 0; i < 5; i++) B.item('bench', 0, 480 + i * 60, 868, R.range(-0.5, 0.5)); B.item('swing', 0, 520, 885, 0.2); B.item('slide', 0, 600, 878, 0.6);
    // vzhod: dolga hala in bela šola
    B.spad(862, 640, 1000, 935, 2, 0.8); B.bld('halls', 1, 941, 617, PI, o); B.bld('halls', 1, 941, 783, 0, o); for (let i = 0; i < 6; i++) B.item(R.pick(['wreck', 'truckw', 'wreck', 'crates']), R.int(0, 5), 872 + i * 22, 890, H); B.bld('school', 3, 917, 256, -H, o); B.bld('school', 3, 1023, 212, 0, o); B.spad(945, 240, 1079, 330, 2, 0.6); B.item('swing', 0, 985, 290, 0.3); B.item('slide', 0, 1015, 300, 1); B.item('swing', 0, 1050, 280, 1.4);
    // bloki na severu
    for (const [x, y, w] of [[345, 28, 0], [417, 29, 0], [489, 30, 0], [561, 31, 0], [636, 32, 0], [708, 33, 0], [108, 24, 0], [180, 25, 0], [34, 24, 0], [276, 92, H], [772, 92, -H], [935, 92, -H], [1000, 32, 0], [1045, 108, 0]]) B.bld('apartment', R.int(0, 5), x, y, w, { pad: 1.1 }); B.trees(310, 55, 735, 112, 34); B.trees(10, 55, 215, 125, 18); B.trees(815, 60, 900, 330, 22); for (let i = 0; i < 9; i++) B.item('wreck', R.int(0, 3), 330 + i * 48 + R.range(-6, 6), 129, R.pick([0, PI]) + H);
    // park
    B.spad(85, 183, 155, 230, 2, 0.9); B.item('monument', 0, 120, 206, 0); B.spad(370, 195, 405, 275, 2, 0.9); B.spad(438, 220, 610, 285, 2, 0.7); B.spad(640, 200, 680, 275, 2, 0.8); B.spad(708, 205, 740, 270, 2, 0.8); B.item('swing', 0, 658, 220, 0.1); B.item('slide', 0, 660, 250, 1.6); B.item('swing', 0, 724, 235, 1.5); B.item('fountain', 0, 525, 252, 0); for (const [x, y, a] of [[460, 235, 0], [495, 275, PI], [560, 275, PI], [590, 235, -1.5], [385, 210, 1.5], [385, 255, 1.5], [100, 190, 0], [140, 222, PI]]) B.item('bench', 0, x, y, a); B.item('shed', 0, 453, 262, H, { y: L.f.h });
    B.trees(5, 235, 420, 322, 62); B.trees(420, 292, 830, 326, 40); B.trees(160, 168, 840, 196, 40); B.trees(255, 170, 320, 230, 10); B.trees(612, 200, 640, 280, 7); B.trees(684, 200, 706, 280, 6); B.trees(742, 200, 775, 300, 8); B.trees(0, 180, 60, 235, 9);
    // trgovine in hiše
    B.bld('shop', 10, 365, 655, H, { pad: 0.6 }); B.bld('shop', 2, 545, 385, PI, { pad: 0.6 }); B.bld('shop', 11, 870, 1180, -H, { pad: 0.6 }); B.bld('shop', 4, 797, 1098, PI, { pad: 0.6 });
    B.homes([[22, 378, 'd'], [80, 378, 'p'], [122, 378, 'r'], [220, 392, 'r'], [285, 378, 'p'], [362, 380, 'p'], [473, 383, 'p'], [637, 385, 'p'], [598, 440, 'd', 'shed'], [655, 432, 'p', 'shed'], [727, 388, 'r'], [803, 390, 'r'], [885, 395, 'r'], [938, 405, 'd'], [1005, 400, 'g'], [1055, 402, 'd'],
      [22, 468, 'r'], [100, 455, 'r'], [90, 502, 'g'], [205, 468, 'r'], [272, 478, 'g'], [366, 508, 'p'], [472, 478, 'p'], [468, 538, 'd'], [680, 478, 'r'], [735, 478, 'r'], [810, 440, 'd'], [990, 488, 'd'], [18, 595, 'r'], [88, 590, 'r'], [200, 590, 'g'], [285, 602, 'd'], [370, 598, 'p'], [60, 650, 'p'], [230, 652, 'g', 'shed'],
      [22, 722, 'r'], [95, 750, 'g'], [203, 728, 'r'], [272, 752, 'd'], [350, 735, 'g'], [18, 820, 'r'], [88, 820, 'p'], [180, 838, 'g'], [262, 848, 'r'], [362, 850, 'r'], [18, 945, 'r'], [72, 940, 'g'], [118, 982, 'r'], [185, 948, 'r'], [262, 975, 'd'], [350, 962, 'd'], [455, 975, 'r', 'shed'], [495, 980, 'p'], [540, 958, 'd'], [592, 982, 'p'], [673, 978, 'g'], [765, 980, 'g'], [890, 980, 'r'], [935, 980, 'r'], [1030, 982, 'r'],
      [18, 1082, 'r'], [75, 1078, 'r'], [158, 1082, 'g'], [282, 1085, 'p'], [352, 1088, 'g'], [437, 1094, 'r'], [508, 1096, 'g'], [565, 1098, 'p'], [640, 1100, 'd'], [725, 1106, 'r'], [905, 1105, 'g'], [965, 1100, 'r'], [1040, 1105, 'd'], [1050, 1025, 'r'], [905, 1025, 'g'], [30, 1165, 'd'], [90, 1200, 'p'], [190, 1172, 'r'], [310, 1180, 'p'], [365, 1178, 'd'], [470, 1185, 'p'], [525, 1180, 'p'], [640, 1188, 'd'], [700, 1190, 'r'], [775, 1194, 'r'], [960, 1190, 'g'], [1030, 1185, 'd'],
      [65, 1300, 'p'], [148, 1290, 'r'], [220, 1310, 'd'], [310, 1290, 'r'], [380, 1320, 'g'], [455, 1300, 'g'], [525, 1322, 'g'], [555, 1268, 'd'], [620, 1322, 'r'], [690, 1290, 'g'], [765, 1250, 'g'], [765, 1330, 'g'], [880, 1345, 'r'], [905, 1248, 'r'], [980, 1250, 'p'], [1050, 1248, 'p'], [960, 1350, 'd'], [1040, 1350, 'd']], 1);
    B.lampsAll(); for (let i = 0; i < 20; i++) { const s = R.pick(W.streets.filter((q) => q.w > 5)), p = s.pts[R.int(3, s.pts.length - 4)], n = s.pts[s.pts.indexOf(p) + 1], a = Math.atan2(n[0] - p[0], n[1] - p[1]); const ty = R.pick(['barrier', 'sandbag', 'wreck']), va = R.int(0, 5), of = s.w / 2 + 0.75 + getPrefab(ty, va).size[1] / 2; add(ty, va, p[0] - Math.cos(a) * of, p[1] + Math.sin(a) * of, a + PI / 2); }
  }
  // ---- Dobrova pri Ljubljani: oblika cest po posnetku, hiše v pravi velikosti (merilo 0.38 m na piko)
  { const D = photo('lip', 540, 420, 0.38);
    D.path(7, [[450, 66], [520, 132], [600, 215], [700, 310], [790, 390], [880, 470], [960, 545], [1003, 598], [1012, 612]]); D.path(7, [[992, 648], [960, 652], [850, 640], [700, 618], [600, 616], [520, 616], [450, 625], [350, 650], [270, 685], [200, 730], [130, 784]]); { const q = [], [cx, cz] = D.W2(1022, 642); for (let i = 0; i <= 26; i++) q.push([cx + Math.sin((i / 26) * 2 * PI) * 11.5, cz + Math.cos((i / 26) * 2 * PI) * 11.5]); addRoadPts(q, 7); W.streets.push({ w: 7, t: 'a', pts: q }); add('fountain', 0, cx, cz, 0, { road: 1 }); }
    D.path(5.5, [[42, 20 + 40], [160, 118], [250, 190], [340, 275], [375, 335], [330, 430]]); D.path(5.5, [[36, 105], [80, 125], [130, 170], [200, 260], [265, 345], [330, 430]]); D.path(6, [[330, 430], [270, 480], [180, 540], [90, 568], [30, 548]]); D.path(5.5, [[90, 568], [85, 605], [110, 660], [98, 745], [112, 790]]); D.path(6, [[330, 430], [352, 490], [390, 525], [440, 530], [490, 520], [560, 475], [600, 465], [650, 480], [700, 505], [800, 545], [900, 590], [992, 630]]);
    D.path(6, [[655, 80], [600, 200], [570, 270], [545, 330], [510, 360], [480, 420], [430, 460], [400, 500], [370, 550], [290, 612], [215, 670]]); D.path(5, [[345, 575], [388, 640]], 'a', 0); D.path(5, [[370, 550], [420, 575], [460, 622]], 'a', 0); D.path(5, [[440, 532], [480, 575], [515, 616]], 'a', 0); D.path(6, [[742, 350], [700, 420], [690, 500], [640, 555], [580, 616]]); D.path(5, [[575, 285], [620, 370], [697, 425]], 'a', 0);
    D.path(5, [[205, 268], [215, 390], [182, 448], [150, 462], [70, 430], [90, 370], [130, 335], [155, 345], [168, 400], [185, 440]], 'a', 0); D.path(5, [[360, 150], [400, 185], [470, 225], [495, 290], [500, 365]], 'a', 0); D.path(5, [[388, 208], [420, 255], [436, 300], [425, 345], [340, 415]], 'a', 0); D.path(5, [[888, 585], [915, 508]], 'a', 0);
    D.bld('church', 0, 112, 512, PI / 2, { pad: 0.8 }); D.item('well', 0, 60, 520, 0); D.bld('school', 4, 520, 432, 0.52, { pad: 0.6 }); D.spad(560, 415, 600, 450, 2, 0.8); D.bld('shop', 10, 665, 372, 2.3 - 1.57 * 1.0, { pad: 0.6 }); D.spad(690, 330, 725, 385, 2, 0.8); D.bld('shop', 11, 735, 480, undefined, { pad: 0.6 }); D.bld('warehouse', 1, 800, 300, -0.85, { pad: 0.6 }); D.bld('hq', 1, 610, 520, 0.4, { pad: 0.6 }); D.bld('barn', 0, 318, 345, 0.65, { pad: 0.6 }); D.bld('barn', 1, 395, 700, 2.8, { pad: 0.6 }); D.bld('barn', 0, 560, 110, 2.2, { pad: 0.6 }); D.bld('barn', 1, 130, 225, 0.65, { pad: 0.6 });
    D.homes([[235, 130, 'r'], [282, 180, 'g'], [320, 145, 'd'], [250, 232, 'd'], [335, 225, 'g'], [400, 262, 'd'], [385, 140, 'd'], [425, 165, 'r'], [440, 250, 'g'], [470, 190, 'd'], [525, 245, 'r'], [530, 195, 'g'], [470, 320, 'p'], [535, 295, 'g'], [610, 265, 'd'], [630, 310, 'r'], [655, 290, 'd'], [95, 310, 'd'], [125, 290, 'd'], [165, 290, 'r'], [52, 365, 'd'], [48, 412, 'g'], [118, 375, 'd'], [140, 420, 'g'], [185, 370, 'r'], [240, 395, 'd'], [285, 405, 'g'], [395, 395, 'g'], [440, 390, 'd'], [420, 430, 'd'], [590, 395, 'g'], [560, 360, 'p'], [640, 435, 'r'],
      [125, 595, 'p'], [172, 575, 'p'], [230, 540, 'r'], [300, 525, 'g'], [300, 570, 'g'], [250, 595, 'r'], [205, 610, 'r'], [160, 630, 'r'], [200, 660, 'p'], [255, 655, 'g'], [135, 690, 'r'], [150, 740, 'd'], [185, 705, 'd'], [330, 620, 'g'], [400, 600, 'g'], [345, 535, 'g'], [430, 600, 'g'], [525, 555, 'r'], [560, 520, 'd'], [590, 585, 'g'], [555, 575, 'd'], [660, 515, 'd'], [625, 600 - 8, 'd'], [660, 580, 'd'], [700, 560, 'g'], [790, 580, 'r'], [835, 600, 'p'], [840, 540, 'd'], [870, 550, 'p'], [935, 580, 'g'], [945, 610, 'g'], [1035, 580, 'r'], [990, 555, 'g'], [770, 425, 'd'], [775, 500, 'd'], [820, 480, 'r'], [750, 390, 'd'], [850, 420, 'r'], [900, 460, 'd'], [660, 215, 'r'], [700, 270, 'g']]);
    D.spad(860, 60, 1030, 300, 3, 1); D.spad(700, 60, 830, 230, 3, 1); D.spad(230, 720, 420, 810, 3, 1); D.spad(480, 660, 800, 720, 3, 1); D.spad(900, 340, 1040, 480, 3, 1); D.spad(30, 180, 110, 280, 3, 1); for (let i = 0; i < 18; i++) D.item('hay', 0, R.pick([R.range(870, 1020), R.range(490, 790)]), R.pick([R.range(80, 280), R.range(665, 715)]), R.range(0, 3)); D.trees(600, 725, 1040, 800, 46); D.trees(40, 130, 230, 260, 16); D.trees(420, 40, 640, 120, 14); D.trees(430, 735, 600, 800, 20);
    for (let i = 0; i < 9; i++) D.item(R.pick(['truckw', 'wreck', 'pallets', 'hay', 'crates']), R.int(0, 5), R.range(60, 960), R.range(120, 700), R.range(0, 3));
    { const s0 = W.streets; const keep = s0.map((q) => q.lamps); s0.forEach((q) => { if (q.lamps && q.pts[0][0] < 400) q.lamps = 0; }); D.lampsAll(); s0.forEach((q, i) => { q.lamps = keep[i]; }); }
  }
  // ---- Brezje
  town('bre', [0], [-28, 30], [['houses', 'houses'], ['shops', 'houses'], ['houses', 'row']], 6);
  // ---- šola
  enter('school'); put('school', 0, 0, -18, 0); put('shed', 0, 44, 22, -PI / 2); pad(0, 20, 24, 14, 2, 0.95); for (const s of [-1, 1]) put('lamp', 0, s * 24, 6, 0); lineProps(-18, 36, 18, 36, ['bench', 'barrier', 'wreck'], 7); put('cottage', 2, -48, 26, PI / 2); put('gtower', 0, 50, -34, 0); fence(-60, 48, 60, 48, 'fence4', 4, [[60, 12]]);
  // ---- letališče
  enter('air'); { const f = L.f;
    W.runway = { ...f, u: 0, v: 74, hw: 240, hd: 17 }; pad(0, 74, 240, 17, 2, 1); pad(20, -8, 200, 32, 2, 0.95); pad(-150, 40, 9, 22, 2, 1); pad(150, 40, 9, 22, 2, 1); pad(60, -76, 110, 16, 2, 0.9);
    put('hangar', 0, -150, -62, 0); put('hangar', 1, -95, -62, 0); put('hangar', 2, -40, -62, 0); put('terminal', 0, 50, -58, 0); put('tower', 0, 92, -52, 0); put('hq', 1, 130, -62, 0); put('barrack', 0, 180, -66, PI / 2); put('warehouse', 1, 215, -46, PI / 2);
    for (const [u, v, a] of [[-122, -8, 0.4], [-60, -4, -0.3], [40, -6, 0.2], [110, 0, 2.9]]) put('planew', 0, u, v, a);
    for (let i = 0; i < 3; i++) put('tank', 0, -215 + (i % 2) * 15, -92 + i * 14, 0); for (let i = 0; i < 10; i++) put(R.pick(['container', 'containerO', 'crates', 'truckw']), R.int(0, 5), R.range(-190, 190), R.range(6, 20) * (R() < 0.5 ? 1 : -1) - 4, R.pick([0, PI / 2]));
    for (let i = 0; i < 12; i++) put(R.pick(['barrier', 'crate', 'sandbag', 'barrels']), R.int(0, 5), R.range(-220, 220), R.range(-20, 50), R.range(0, 3)); for (const u of [-120, 0, 120]) put('lamp', 0, u, 30, PI); put('gtower', 0, -240, 30, PI / 2); put('gtower', 0, 240, 112, -PI / 2);
    fence(-262, -122, -262, 122, 'wire6', 6, [[120, 10]]); fence(262, -122, 262, 122, 'wire6', 6, [[136, 14]]); fence(-262, 122, 262, 122, 'wire6', 6, [[100, 8], [330, 8]]); fence(-262, -122, 262, -122, 'wire6', 6, [[145, 14], [340, 10]]);
    street(229, 13, 200, 13, 8); street(-117, -132, -117, -112, 7); street(-117, -100, 200, -100, 7); street(-117, -116, -117, -100, 7); street(200, -100, 236, -100, 7); street(236, -100, 236, 13, 7); }
  // ---- luka
  enter('port'); { pad(20, 0, 138, 128, 2, 0.92); street(-154, -20, 100, -20, 8); street(-30, -128, -30, 118, 8); street(100, -100, 100, 100, 8);
    put('warehouse', 0, -90, -52, 0); put('warehouse', 1, -90, 14, PI); put('warehouse', 2, -88, 60, PI); put('warehouse', 0, -90, -92, 0); put('hq', 2, -92, 98, PI);
    put('crane', 0, 136, -70, 0, { road: 1 }); put('crane', 0, 136, 40, 0, { road: 1 });
    // kontejnerski labirint
    for (const [cu, cv] of [[34, -80], [34, 32], [34, 84]]) for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { if (R() < 0.2) continue; const u = cu - 42 + c * 14.4 + (r & 1) * 2, v = cv - 18 + r * 8.6, op = R() < 0.3, b = put(op ? 'containerO' : 'container', R.int(0, 5), u, v, 0, { pad: 0.05 }); if (b && R() < 0.5) add('container', R.int(0, 5), b.x + R.range(-0.4, 0.4), b.z, b.yaw, { y: b.y + 2.6, force: 1, noocc: 1 }); if (b && R() < 0.15) add('container', R.int(0, 5), b.x, b.z, b.yaw, { y: b.y + 5.2, force: 1, noocc: 1 }); }
    for (let i = 0; i < 16; i++) put(R.pick(['crates', 'barrels', 'pallets', 'truckw', 'barrier']), R.int(0, 5), R.range(-60, 120), R.range(-120, 120), R.pick([0, PI / 2])); for (let i = 0; i < 2; i++) put('tank', 0, -140, 70 + i * 15, 0); put('gtower', 0, -140, -100, 0); for (const v of [-90, -10, 70]) put('lamp', 0, 94, v, -PI / 2);
    for (let i = 0; i < 9; i++) put('quay', 0, 160, -120 + i * 30, PI / 2, { force: 1, road: 1, y: 3.4 }); put('ship', 0, 172, 6, -PI / 2, { force: 1, y: 0 }); put('pier', 0, 173, -108, 0, { force: 1, y: 2.2 }); fence(-156, -126, 90, -126, 'wire6', 6, [[126, 14]]); fence(-156, -126, -156, 126, 'wire6', 6, [[106, 14], [190, 8]]); fence(-156, 126, 90, 126, 'wire6', 6, [[80, 8]]); }
  // ---- vojašnica
  enter('mil'); { street(-150, 17, 150, 17, 7); street(-20, 17, -20, 115, 7); street(60, -90, 60, 17, 7); street(-80, -90, -80, 17, 7); street(-80, -90, 60, -90, 7); pad(-10, -36, 60, 44, 2, 0.8);
    put('hq', 0, 0, -8, 0); put('barrack', 0, -112, -30, PI / 2); put('barrack', 1, -112, -66, PI / 2); put('barrack', 0, -98, -66, PI / 2, {}); put('barrack', 1, 92, -34, -PI / 2); put('barrack', 0, 92, -70, -PI / 2); put('barrack', 1, 112, -34, PI / 2);
    put('bunker', 0, -60, 60, 0); put('bunker', 1, 40, 64, 0); put('bunker', 2, 118, 70, -PI / 2); put('hangar', 3, -112, 76, PI / 2); put('warehouse', 2, 84, 52, 0); put('radar', 0, 20, -66, 0); put('mast', 0, 40, -70, 0);
    for (const [u, v, a] of [[-138, -100, 0], [138, -100, 0], [-138, 102, PI], [138, 102, PI], [-8, 104, PI]]) put('gtower', 0, u, v, a); for (let i = 0; i < 5; i++) put('tent', 3 + (i % 3), -50 + i * 15, -50, 0); for (const u of [-55, -40, 30, 44]) put('truckw', 0, u, -20, PI / 2); for (let i = 0; i < 26; i++) put(R.pick(['sandbag', 'barrier', 'crates', 'crate', 'barrels', 'sandbag']), R.int(0, 5), R.range(-130, 130), R.range(-95, 100), R.pick([0, PI / 2, 0.5]));
    fence(-147, -112, 147, -112, 'wire6', 6, [[70, 6]]); fence(-147, 112, 147, 112, 'wire6', 6, [[127, 14], [250, 6]]); fence(-147, -112, -147, 112, 'wire6', 6, [[129, 14]]); fence(147, -112, 147, 112, 'wire6', 6, [[132, 14]]); }
  // ---- elektrarna
  enter('pow'); { street(-104, -10, 90, -10, 7); street(-40, -98, -40, 98, 7); connect([-40], [-10]); pad(20, 0, 80, 90, 2, 0.8); put('cooling', 0, 36, -58, 0); put('cooling', 0, 75, -58, 0); put('chimney', 0, 4, 30, 0); put('warehouse', 1, 40, 24, 0); put('warehouse', 2, 40, 58, PI); put('hq', 3, -72, -40, PI / 2); put('hq', 4, -70, 24, PI / 2); put('barrack', 1, -76, 66, PI / 2); for (let i = 0; i < 6; i++) put('trafo', 0, -22 + (i % 3) * 7, 66 + Math.floor(i / 3) * 8, 0); put('silo', 0, -10, -70, 0); put('silo', 0, -18, -70, 0); put('tank', 0, -12, -48, 0); for (let i = 0; i < 12; i++) put(R.pick(['crates', 'barrels', 'pallets', 'container', 'truckw']), R.int(0, 5), R.range(-95, 95), R.range(-90, 90), R.pick([0, PI / 2])); fence(-102, 96, 102, 96, 'wire6', 6, [[62, 14]]); fence(102, -96, 102, 96, 'wire6', 6, [[100, 6]]); fence(-102, -96, 102, -96, 'wire6', 6, [[62, 14], [120, 14]]); fence(-102, -96, -102, 96, 'wire6', 6, [[88, 16], [96, 16], [150, 6]]); }
  // ---- grad
  enter('castle'); { const e = 18, q = 19.5, o = { force: 1 }; for (const [u, v, a] of [[-e, -e, 0], [e, -e, -PI / 2], [e, e, PI], [-e, e, PI / 2]]) put('ctower', 0, u, v, a, o);
    for (const [su, sv, a] of [[0, -1, PI], [0, 1, 0], [1, 0, PI / 2], [-1, 0, -PI / 2]]) { put(sv < 0 ? 'cgate' : 'cwall', 0, su * q, sv * q, a, o); for (const k of [-10.5, 10.5]) put('cwallS', 0, su ? su * q : k, sv ? sv * q : k, a, o); }
    put('keep', 0, 0, 3, 0); put('well', 0, 11, 11, 0); put('crates', 0, -11, 11, 0.4); put('barrels', 1, 12, -6, 0); put('hay', 0, -12, -6, 0.8); put('crates', 1, 12, 2, 1.2); }
  // ---- kmetije
  enter('farm'); { street(-126, 0, 126, 0, 6, 'd'); street(0, -100, 0, 98, 6, 'd'); connect([0], [0]); put('barn', 0, -30, -26, PI / 2); put('barn', 1, 34, 34, -PI / 2); put('barn', 0, -84, 34, 0); put('silo', 0, -48, -36, 0); put('silo', 0, -54, -30, 0); put('silo', 0, 52, 26, 0); put('house2', 0, 26, -22, 0); put('cottage', 1, -28, 24, PI / 2); put('house2', 2, 84, -20, 0); put('cottage', 3, 90, 28, PI); put('cottage', 4, -84, -24, 0); put('shed', 0, 46, -22, 0); put('shed', 0, -100, 34, 0); put('windmill', 0, 66, -70, 0); W.mill = W.placements[W.placements.length - 1].type === 'windmill' ? W.placements[W.placements.length - 1] : null;
    pad(66, -66, 46, 26, 3, 1); pad(-66, -70, 48, 24, 3, 1); pad(66, 72, 46, 24, 3, 1); pad(-60, 78, 44, 18, 3, 1); for (let i = 0; i < 26; i++) put('hay', 0, R.range(-115, 115), R.pick([R.range(-95, -48), R.range(56, 95)]), R.range(0, 3)); fence(-118, -44, -12, -44, 'fence4', 4, [[50, 6]]); fence(14, -44, 118, -44, 'fence4', 4, [[50, 6]]); fence(14, 52, 118, 52, 'fence4', 4, [[50, 6]]); for (let i = 0; i < 6; i++) put(R.pick(['truckw', 'wreck', 'crates', 'pallets']), R.int(0, 5), R.range(-110, 110), R.range(-40, 44), R.range(0, 3)); }
  // ---- kamnolom
  enter('quarry'); { connect([0], [0]); street(-10, -40, 0, 45, 6, 'd'); put('warehouse', 1, -44, -6, PI / 2); put('barrack', 1, 34, -40, 0); put('excav', 0, 26, 12, 0.6); put('excav', 0, -20, 44, 2.4); put('shed', 0, 44, 30, -PI / 2); put('gtower', 0, 62, -50, 0); for (let i = 0; i < 26; i++) put(R.pick(['rubble', 'container', 'truckw', 'crates', 'barrels', 'rubble', 'containerO']), R.int(0, 5), R.range(-72, 72), R.range(-62, 62), R.range(0, 3)); }
  // ---- žaga
  enter('saw'); { street(-55, 6, 58, 6, 6, 'd'); connect([0], [6]); put('sawmill', 0, -10, -16, 0); put('barn', 1, 30, -20, 0); put('cabin', 0, -40, 28, PI); put('cabin', 1, -20, 30, PI); put('cottage', 5, 24, 30, PI); for (let i = 0; i < 16; i++) put(R.pick(['logs', 'logs', 'pallets', 'crates', 'truckw']), R.int(0, 5), R.range(-54, 54), R.range(-46, 46), R.pick([0, PI / 2, 0.3])); }
  // ---- svetilnik
  enter('light'); put('lighthouse', 0, 6, 6, 0); put('cottage', 0, -12, -8, 0); put('shed', 0, -14, 12, PI / 2); fence(-22, 20, 22, 20, 'fence4', 4); put('barrels', 0, 0, -14, 0);
  // ---- ribiška vas
  enter('fish'); { street(-60, -10, 66, -10, 5, 'd'); connect([0], [-10]); put('cottage', 0, -46, -30, 0); put('cabin', 0, -22, -28, 0); put('house2', 1, 6, -32, 0); put('cabin', 1, 30, -28, 0); put('cottage', 2, 54, -32, 0); put('cabin', 2, -40, 12, PI); put('shop', 1, -8, 14, PI); put('cabin', 3, 22, 12, PI); put('barn', 0, 52, 18, 0); for (let i = 0; i < 16; i++) put(R.pick(['hull', 'crates', 'barrels', 'pallets', 'bench']), R.int(0, 5), R.range(-68, 68), R.range(-48, 48), R.range(0, 3)); }
  // ---- radar na hribu
  enter('radar'); put('radar', 0, -18, -14, 0); put('mast', 0, 20, -18, 0); put('bunker', 0, 17, 12, 0); put('bunker', 1, -17, 14, PI / 2); put('barrack', 1, 2, -14, 0); for (let i = 0; i < 12; i++) put(R.pick(['sandbag', 'crates', 'barrels', 'barrier']), R.int(0, 5), R.range(-26, 26), R.range(-24, 24), R.pick([0, PI / 2])); fence(-29, 27, 29, 27, 'wire6', 6, [[30, 8]]); fence(-29, -27, 29, -27, 'wire6', 6, [[40, 8]]);
  // ---- ruševine
  enter('ruins'); for (let i = 0; i < 26; i++) put(R.pick(['rwall', 'rwall', 'rubble']), R.int(0, 5), R.range(-36, 36), R.range(-32, 32), R.pick([0, PI / 2])); put('ctower', 0, -20, -12, 0);
  // ---- kamp
  enter('camp'); put('cabin', 0, 0, 0, 0); put('cabin', 1, 22, -20, 0.4); for (let i = 0; i < 9; i++) put('tent', R.int(0, 2), R.range(-30, 30), R.range(-28, 28), R.range(0, 6)); for (let i = 0; i < 9; i++) put(R.pick(['bench', 'logs', 'crates', 'pallets']), R.int(0, 5), R.range(-32, 32), R.range(-30, 30), R.range(0, 3));

  // ---- samostojne hiše
  place = null; const rl = rng(MAP_SEED + 5);
  for (const l of lone) { const v = l.t === 'house2' ? l.i % 4 : l.t === 'cottage' ? l.i % 6 : l.t === 'barn' ? l.i % 2 : 0, p = add(l.t, v, l.x, l.z, l.a, { y: l.f.h }); if (!p) continue; for (let k = 0; k < 4; k++) { const a = rl.range(0, 6.28), d = Math.max(p.prefab.size[0], p.prefab.size[1]) / 2 + rl.range(2.5, 7); add(rl.pick(['crates', 'pallets', 'barrels', 'hay', 'wreck', 'fence4', 'hedge4', 'logs', 'well']), rl.int(0, 5), l.x + Math.sin(a) * d, l.z + Math.cos(a) * d, rl.range(0, 3)); } }
  // ---- daljnovod elektrarna -> mesto -> vojašnica
  { const path = [[740, 0], [600, -120], [380, -170], [140, -190], [40, -420], [60, -600]]; let prev = null; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 85); for (let k = 0; k < n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); if (T.h(x, z) < 1) continue; const p = add('pylon', 0, x, z, yaw); if (p) { if (prev && Math.hypot(prev.x - p.x, prev.z - p.z) < 220) W.wires.push([prev.id, p.id, prev, p]); prev = p; } } } }
  // ---- zavetja ob cestah
  { const q = rng(MAP_SEED + 9); for (const r of T.roads) for (let i = 14; i < r.pts.length - 14; i += q.int(16, 34)) { const [x, z] = r.pts[i], n = r.pts[i + 1], dx = n[0] - x, dz = n[1] - z, l = Math.hypot(dx, dz) || 1, s = q.chance(0.5) ? 1 : -1, o = r.w / 2 + q.range(1.6, 5), px = x - (dz / l) * o * s, pz = z + (dx / l) * o * s; if (T.h(px, pz) < 1.5 || riverDist(px, pz) < 34) continue; add(q.pick(['wreck', 'barrier', 'sandbag', 'crates', 'logs', 'rubble', 'sign', 'hay', 'wreck', 'truckw']), q.int(0, 5), px, pz, Math.atan2(dx, dz) + q.range(-0.4, 0.4) + PI / 2); } }

  // ---- poravnaj teren pod stavbami in ponovno postavi drobnarije na tla
  W.placements = W.placements.filter((p) => { if (!/^(fence|wire|barrier|hedge)/.test(p.type)) return true; const hw = p.prefab.size[0] / 2; for (let i = -4; i <= 4; i++) if (roadDist(p.x + (p.c * hw * i) / 4, p.z - (p.s * hw * i) / 4) < 0.4) return false; return true; });
  for (const s of W.streets) T.grade(s.pts, s.w, 0.3);
  for (const p of W.placements) if (p.prefab.big && !p.prefab.deck && p.type !== 'ship') { const z = p.type === 'gas' ? 9 : p.prefab.size[1] / 2, w = p.prefab.size[0] / 2; T.level({ x: p.x, z: p.z, hw: w + 2.6, hd: (p.type === 'gas' ? 14 : z) + 2.6, a: p.yaw, h: p.y, b: 7 }); }
  for (const p of W.placements) if (p.prefab.thin && p.type !== 'container') p.y = T.h(p.x, p.z) - (p.type === 'wreck' ? 0.05 : 0);
  W.placements = W.placements.filter((p) => { if (!p.prefab.big && !p.prefab.deck && !/^(fence|wire|hedge|court|bridge)/.test(p.type) && outs.some((o) => { const dx = o[0] - p.x, dz = o[1] - p.z, lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c; return Math.abs(lx) < p.prefab.size[0] / 2 + 0.7 && Math.abs(lz) < p.prefab.size[1] / 2 + 0.7; })) return false; if (p.prefab.big || p.prefab.deck || p.place === 'castle' || /^(bridge|ship|pier|quay|pylon|crane|court)/.test(p.type)) return true; const fen = /^(fence|wire|hedge|rwall)/.test(p.type), [a, b] = p.prefab.size; let lo = 1e9, hi = -1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const u = (a / 2) * i * 0.92, v = (b / 2) * j * 0.92, h = T.h(p.x + u * p.c + v * p.s, p.z - u * p.s + v * p.c); if (h < lo) lo = h; if (h > hi) hi = h; } return Math.max(hi - p.y, p.y - lo) < (fen ? 0.75 : 0.36); });
  // ---- ruševine, skale in gozd
  { const q = rng(MAP_SEED + 21), n = { x: 0, y: 1, z: 0 }; const sink = (x, z, h, s) => { let m = h; for (let a = 0; a < 6.2; a += 0.785) m = Math.min(m, T.h(x + Math.cos(a) * 0.68 * s, z + Math.sin(a) * 0.68 * s) + 0.3 * s); return Math.max(m, h - 0.55 * s); }; const CROWN = [2.6, 3.4, 3.4, 1.2]; const RW = W.runway, onRun = (x, z) => { const c = Math.cos(RW.a), s = Math.sin(RW.a), dx = x - RW.x, dz = z - RW.z; return Math.abs(dx * s + dz * c - RW.v) < RW.hd + 5 && Math.abs(dx * c - dz * s) < RW.hw + 12; }; const onPad = (x, z, m) => W.pads.some((p) => Math.hypot(x - p.x, z - p.z) < Math.hypot(p.hw, p.hd) + m && flatDist(p, x, z) < m); const inFlat = (x, z, m) => FLATS.some((f) => flatDist(f, x, z) < m);
    const S = 9.5, C = Math.floor(WORLD / S);
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
      const x = -HALF + (i + 0.15 + q() * 0.7) * S, z = -HALF + (j + 0.15 + q() * 0.7) * S, r1 = q(), r2 = q(), r3 = q(); if (Math.abs(x) > 1150 || Math.abs(z) > 1150) continue;
      const h = T.h(x, z); if (h < 1.7) continue; T.normal(x, z, n);
      const forest = fbm(x / 170 + 40, z / 170 + 12, 3, 991), fl = inFlat(x, z, 3);
      const rd = roadDist(x, z); if (rd < 2.6 || riverDist(x, z) < 26 && h < 3) continue;
      if (occHit({ x, z, a: 0, hw: 1.1, hd: 1.1 })) continue;
      const pine = fbm(x / 240 + 3, z / 240 + 70, 2, 77) + h / 220;
      let dens = forest > 0.56 ? 0.62 : forest > 0.48 ? 0.2 : 0.045; if (fl) dens *= 0.16; if (n.y < 0.72) dens *= 0.25; if (h > 95) dens *= 0.4;
      if (onPad(x, z, 1.5) || onRun(x, z)) continue;
      const tt = pine > 0.62 ? (r3 < 0.93 ? 0 : 3) : r3 < 0.55 ? 1 : r3 < 0.8 ? 2 : r3 < 0.93 ? 0 : 3, ts = 0.8 + r2 * 0.55;
      if (r1 < dens) { if (rd < CROWN[tt] * ts * 0.95) continue; W.trees.push({ x, y: h - 0.12, z, s: ts, t: tt, r: r3 * 40 }); }
      else if (r1 < dens + (n.y < 0.8 ? 0.14 : 0.022) && !fl) W.rocks.push({ x, y: sink(x, z, h, 0.7 + r2 * r2 * 2.6), z, s: 0.7 + r2 * r2 * 2.6, t: Math.floor(r3 * 3), r: r3 * 50 });
      else if (r1 < dens + 0.14) W.bushes.push({ x, y: h - 0.05, z, s: 0.7 + r2 * 0.7, r: r3 * 40 });
    }
    for (const [x, z] of W.garden || []) { if (roadDist(x, z) < 2.3 || onPad(x, z, 1) || !doorFree(x, z, 2.4) || occHit({ x, z, a: 0, hw: 1.2, hd: 1.2 }) || W.trees.some((t) => dist2(t.x, t.z, x, z) < 2.6)) continue; const k = q(); W.trees.push({ x, y: T.h(x, z) - 0.1, z, s: 0.62 + q() * 0.42, t: k < 0.12 ? 0 : 1 + (k * 50 & 1), r: q() * 40 }); }
    for (const [px, pz, pr] of W.parks || []) for (let i = 0; i < 26; i++) { const a = q() * 6.28, d = pr * (0.5 + q() * 0.6), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d; if (roadDist(x, z) < 2 || onPad(x, z, 1) || occHit({ x, z, a: 0, hw: 0.9, hd: 0.9 }) || W.trees.some((t) => dist2(t.x, t.z, x, z) < 3.2)) continue; W.trees.push({ x, y: T.h(x, z) - 0.1, z, s: 0.8 + q() * 0.4, t: 1 + (i & 1), r: q() * 40 }); }
  }
  // drevesa in skale, ki bi stale pod nadstreški in v delih stavb zunaj njihove osnovne ploskve (bencinska črpalka, zvonik)
  { const ov = []; for (const p of W.placements) { if (!p.prefab.big && p.type !== 'gas') continue; let x0 = 0, x1 = 0, z0 = 0, z1 = 0; for (const b of p.prefab.boxes) { if (b[4] < 0.3) continue; x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[3]); z0 = Math.min(z0, b[2]); z1 = Math.max(z1, b[5]); } ov.push([p, x0 - 1.2, x1 + 1.2, z0 - 1.2, z1 + 1.2, Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)) + 2]); }
    const free = (t) => !ov.some(([p, x0, x1, z0, z1, R]) => { const dx = t.x - p.x, dz = t.z - p.z; if (dx * dx + dz * dz > R * R) return false; const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c; return lx > x0 && lx < x1 && lz > z0 && lz < z1; }); for (const k of ['trees', 'rocks', 'bushes']) W[k] = W[k].filter(free); }

  // ---- mesta za vozila (pred drobnarijami, da ostanejo prosta)
  { const q = rng(MAP_SEED + 33); const all = [...T.roads, ...W.streets]; const vs = W.vehicles;
    for (const r of all) for (let i = 6; i < r.pts.length - 6; i += 12) { const [x, z] = r.pts[i], n = r.pts[i + 1], dx = n[0] - x, dz = n[1] - z, l = Math.hypot(dx, dz) || 1, o = r.w / 2 + 1.15; if (onBridge(x, z, 14)) continue; const px = x - (dz / l) * o, pz = z + (dx / l) * o; if (T.h(px, pz) < 1.5 || vs.some((v) => dist2(v.x, v.z, px, pz) < 55)) continue; const va = Math.atan2(-dx, -dz), vc = Math.cos(va), vs1 = Math.sin(va); if (occHit({ x: px, z: pz, a: va, hw: 1.5, hd: 2.9 }) || !doorFree(px, pz, 3.2)) continue; let vb = 0; for (const [u, v] of [[-1, -2.2], [1, -2.2], [-1, 2.2], [1, 2.2], [0, 0]]) { const X = px + u * vc + v * vs1, Z = pz - u * vs1 + v * vc; if (roadDist(X, Z) < -0.35 || Math.abs(T.h(X, Z) - T.h(px, pz)) > 0.6) vb = 1; } if (vb || W.trees.some((t) => dist2(t.x, t.z, px, pz) < 2.8) || W.rocks.some((t) => dist2(t.x, t.z, px, pz) < 2 + t.s)) continue; vs.push({ x: px, z: pz, y: T.h(px, pz), yaw: va, k: 'car' }); }
    for (const [x, z, a] of [[980, 452, 0], [985, 700, 0.4], [-905, -640, 2], [-60, 1062, 1.4], [350, 930, 0.2], [440, -300, 0.2], [450, 330, 0.1], [-1010, 330, 1], [330, -960, 0], [-700, 760, 2.4]]) { let bx = 0, bz = 0, f = 0; for (let r = 0; r < 200 && !f; r += 4) for (let k = 0; k < 16 && !f; k++) { bx = x + Math.sin(k * 0.3927) * r; bz = z + Math.cos(k * 0.3927) * r; f = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([u, v]) => T.h(bx + u, bz + v) < -1.3) && !occHit({ x: bx, z: bz, a: 0, hw: 3, hd: 3 }); } if (!f) continue; vs.push({ x: bx, y: 0, z: bz, yaw: a, k: 'boat' }); }
    void q; }
  fillWorld(W, { add, roadDist, occHit, doorFree });

  // ---- vrata in loot v svetovnih koordinatah
  const tierOf = Object.fromEntries(PLACES.map((p) => [p.id, p.tier]));
  W.placements.forEach((p, i) => { p.id = i; });
  for (const w of W.wires) { w[0] = w[2].id; w[1] = w[3].id; w.length = 2; }
  for (const p of W.placements) {
    p.door0 = W.doors.length;
    for (const d of p.prefab.doors) { const lx = d.axis === 'x' ? d.p : d.c, lz = d.axis === 'x' ? d.c : d.p; W.doors.push({ id: W.doors.length, pl: p, d, x: p.x + lx * p.c + lz * p.s, y: p.y + d.y, z: p.z - lx * p.s + lz * p.c, yaw: p.yaw + (d.axis === 'x' ? 0 : -PI / 2), w: d.w, h: d.h, m: d.m }); }
    for (const l of p.prefab.loot) W.loot.push([p.x + l[0] * p.c + l[2] * p.s, p.y + l[1], p.z - l[0] * p.s + l[2] * p.c, tierOf[p.place] || 1, p.id]);
  }
  W.col = new Collision(W);
  return W;
}
