// Sestavi celoten svet (enak pri gostitelju in vseh igralcih)
import { rng, fbm, clamp, dist2, hash2 } from './rng.js';
import { FLATS, PLACES, LONE, BRIDGES, MAP_SEED, HALF, WORLD } from './mapdef.js';
import { buildTerrain, riverDist, onBridge, flatDist } from './terrain.js';
import { getPrefab } from './prefabs.js';
import { Collision } from './collision.js';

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

  let place = null;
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
    W.placements.push(pl);
    return pl;
  }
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

  // ---- mesto
  town('city', [-115, -44, 42, 112], [-108, -32, 42, 112], [
    ['houses', 'row', 'yard', 'row', 'houses'],
    ['row', 'apt', 'police', 'shops', 'apt'],
    ['shops', 'row', 'square', 'apt', 'row'],
    ['apt', 'park', 'row', 'apt', 'shops'],
    ['houses', 'shops', 'apt', 'houses', 'yard'],
  ], 8);
  // ---- Lipnica
  town('lip', [-42, 38], [-38, 32], [['houses', 'shops', 'houses'], ['row', 'apt', 'police'], ['houses', 'row', 'yard']]);
  // ---- Brezje
  town('bre', [0], [-28, 30], [['houses', 'houses'], ['shops', 'houses'], ['houses', 'row']], 6);
  // ---- šola
  enter('school'); put('school', 0, 0, -18, 0); put('shed', 0, 44, 22, -PI / 2); pad(0, 20, 24, 14, 2, 0.95); for (const s of [-1, 1]) put('lamp', 0, s * 24, 6, 0); lineProps(-18, 36, 18, 36, ['bench', 'barrier', 'wreck'], 7); put('cottage', 2, -48, 26, PI / 2); put('gtower', 0, 50, -34, 0); fence(-60, 48, 60, 48, 'fence4', 4, [[60, 12]]);
  // ---- letališče
  enter('air'); { const f = L.f;
    W.runway = { ...f, u: 0, v: 74, hw: 240, hd: 17 }; pad(0, 74, 240, 17, 2, 1); pad(20, -8, 200, 32, 2, 0.95); pad(-150, 40, 9, 22, 2, 1); pad(150, 40, 9, 22, 2, 1); pad(60, -76, 110, 16, 2, 0.9);
    put('hangar', 0, -150, -62, 0); put('hangar', 1, -95, -62, 0); put('hangar', 2, -40, -62, 0); put('terminal', 0, 50, -58, 0); put('tower', 0, 92, -52, 0); put('hq', 1, 130, -62, 0); put('barrack', 0, 180, -66, PI / 2); put('warehouse', 1, 215, -46, PI / 2);
    for (const [u, v, a] of [[-130, -8, 0.4], [-60, -4, -0.3], [40, -6, 0.2], [110, 0, 2.9]]) put('planew', 0, u, v, a);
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
  enter('pow'); { street(-104, -10, 90, -10, 7); street(-40, -98, -40, 98, 7); connect([-40], [-10]); pad(20, 0, 80, 90, 2, 0.8); put('cooling', 0, 36, -58, 0); put('cooling', 0, 76, -58 + 38, 0, { road: 1 }); put('chimney', 0, 4, 30, 0); put('warehouse', 1, 40, 24, 0); put('warehouse', 2, 40, 58, PI); put('hq', 3, -72, -40, PI / 2); put('hq', 4, -70, 24, PI / 2); put('barrack', 1, -76, 66, PI / 2); for (let i = 0; i < 6; i++) put('trafo', 0, -22 + (i % 3) * 7, 66 + Math.floor(i / 3) * 8, 0); put('silo', 0, -10, -70, 0); put('silo', 0, -18, -70, 0); put('tank', 0, -12, -48, 0); for (let i = 0; i < 12; i++) put(R.pick(['crates', 'barrels', 'pallets', 'container', 'truckw']), R.int(0, 5), R.range(-95, 95), R.range(-90, 90), R.pick([0, PI / 2])); fence(-102, 96, 102, 96, 'wire6', 6, [[62, 14]]); fence(102, -96, 102, 96, 'wire6', 6, [[100, 6]]); fence(-102, -96, 102, -96, 'wire6', 6, [[62, 14], [120, 14]]); fence(-102, -96, -102, 96, 'wire6', 6, [[88, 16], [96, 16], [150, 6]]); }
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
  for (const p of W.placements) if (p.prefab.big && !p.prefab.deck && p.type !== 'ship') { const z = p.type === 'gas' ? 9 : p.prefab.size[1] / 2, w = p.prefab.size[0] / 2; T.level({ x: p.x, z: p.z, hw: w + 2.6, hd: (p.type === 'gas' ? 14 : z) + 2.6, a: p.yaw, h: p.y, b: 7 }); }
  for (const p of W.placements) if (p.prefab.thin && p.type !== 'container') p.y = T.h(p.x, p.z) - (p.type === 'wreck' ? 0.05 : 0);
  // ---- ruševine, skale in gozd
  { const q = rng(MAP_SEED + 21), n = { x: 0, y: 1, z: 0 }; const inFlat = (x, z, m) => FLATS.some((f) => flatDist(f, x, z) < m);
    const S = 9.5, C = Math.floor(WORLD / S);
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
      const x = -HALF + (i + 0.15 + q() * 0.7) * S, z = -HALF + (j + 0.15 + q() * 0.7) * S, r1 = q(), r2 = q(), r3 = q(); if (Math.abs(x) > 1150 || Math.abs(z) > 1150) continue;
      const h = T.h(x, z); if (h < 1.7) continue; T.normal(x, z, n);
      const forest = fbm(x / 170 + 40, z / 170 + 12, 3, 991), fl = inFlat(x, z, 3);
      const rd = roadDist(x, z); if (rd < 2.6 || riverDist(x, z) < 26 && h < 3) continue;
      if (occHit({ x, z, a: 0, hw: 1.1, hd: 1.1 })) continue;
      const pine = fbm(x / 240 + 3, z / 240 + 70, 2, 77) + h / 220;
      let dens = forest > 0.56 ? 0.62 : forest > 0.48 ? 0.2 : 0.045; if (fl) dens *= 0.16; if (n.y < 0.72) dens *= 0.25; if (h > 95) dens *= 0.4;
      if (W.pads.some((p) => p.ch >= 2 && Math.abs(x - p.x) < p.hw + 12 && Math.abs(z - p.z) < p.hd + 12 && flatDist({ ...p }, x, z) < 1.5)) { if (r1 < 0.0) W.trees.push(0); continue; }
      if (r1 < dens) W.trees.push({ x, y: h - 0.12, z, s: 0.8 + r2 * 0.55, t: pine > 0.62 ? (r3 < 0.93 ? 0 : 3) : r3 < 0.55 ? 1 : r3 < 0.8 ? 2 : r3 < 0.93 ? 0 : 3, r: r3 * 40 });
      else if (r1 < dens + (n.y < 0.8 ? 0.14 : 0.022) && !fl) W.rocks.push({ x, y: h, z, s: 0.7 + r2 * r2 * 2.6, t: Math.floor(r3 * 3), r: r3 * 50 });
      else if (r1 < dens + 0.14) W.bushes.push({ x, y: h - 0.05, z, s: 0.7 + r2 * 0.7, r: r3 * 40 });
    }
    for (const [px, pz, pr] of W.parks || []) for (let i = 0; i < 26; i++) { const a = q() * 6.28, d = pr * (0.5 + q() * 0.6), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d; if (roadDist(x, z) < 2 || occHit({ x, z, a: 0, hw: 0.9, hd: 0.9 }) || W.trees.some((t) => dist2(t.x, t.z, x, z) < 3.2)) continue; W.trees.push({ x, y: T.h(x, z) - 0.1, z, s: 0.8 + q() * 0.4, t: 1 + (i & 1), r: q() * 40 }); }
  }

  // ---- vrata in loot v svetovnih koordinatah
  const tierOf = Object.fromEntries(PLACES.map((p) => [p.id, p.tier]));
  W.placements.forEach((p, i) => { p.id = i; });
  for (const w of W.wires) { w[0] = w[2].id; w[1] = w[3].id; w.length = 2; }
  for (const p of W.placements) {
    p.door0 = W.doors.length;
    for (const d of p.prefab.doors) { const lx = d.axis === 'x' ? d.p : d.c, lz = d.axis === 'x' ? d.c : d.p; W.doors.push({ id: W.doors.length, pl: p, d, x: p.x + lx * p.c + lz * p.s, y: p.y + d.y, z: p.z - lx * p.s + lz * p.c, yaw: p.yaw + (d.axis === 'x' ? 0 : -PI / 2), w: d.w, h: d.h, m: d.m }); }
    for (const l of p.prefab.loot) W.loot.push([p.x + l[0] * p.c + l[2] * p.s, p.y + l[1], p.z - l[0] * p.s + l[2] * p.c, tierOf[p.place] || 1, p.id]);
  }
  // ---- vozila: mesta ob cestah in v naseljih
  { const q = rng(MAP_SEED + 33); const all = [...T.roads, ...W.streets]; const vs = W.vehicles;
    for (const r of all) for (let i = 6; i < r.pts.length - 6; i += 12) { const [x, z] = r.pts[i], n = r.pts[i + 1], dx = n[0] - x, dz = n[1] - z, l = Math.hypot(dx, dz) || 1, o = r.w / 2 - 1.3; if (onBridge(x, z, 14)) continue; const px = x - (dz / l) * o, pz = z + (dx / l) * o; if (T.h(px, pz) < 1.5 || vs.some((v) => dist2(v.x, v.z, px, pz) < 55)) continue; if (occHit({ x: px, z: pz, a: 0, hw: 2.2, hd: 2.2 })) continue; vs.push({ x: px, z: pz, y: T.h(px, pz), yaw: Math.atan2(-dx, -dz), k: 'car' }); }
    for (const [x, z, a] of [[980, 452, 0], [985, 700, 0.4], [-905, -640, 2], [-60, 1062, 1.4], [350, 930, 0.2], [440, -300, 0.2], [450, 330, 0.1], [-1010, 330, 1], [330, -960, 0], [-700, 760, 2.4]]) { let bx = x, bz = z; const l = Math.hypot(x, z); for (let k = 0; k < 60 && !(T.h(bx, bz) < -1.6 && T.h(bx + 3, bz) < -1.2 && T.h(bx - 3, bz) < -1.2 && T.h(bx, bz + 3) < -1.2 && T.h(bx, bz - 3) < -1.2); k++) { if (Math.abs(x) < 460 && Math.abs(z) < 1000 && x > 250) bx += (446 - bx) * 0.1; else { bx += (x / l) * 4; bz += (z / l) * 4; } } vs.push({ x: bx, y: 0, z: bz, yaw: a, k: 'boat' }); }
    void q; }
  W.col = new Collision(W);
  return W;
}
