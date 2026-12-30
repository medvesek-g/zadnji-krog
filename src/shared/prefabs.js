// Gradnik stavb: vsak prefab ima trke (škatle/valji), izris, vrata, loot točke in navigacijski graf
import { rng } from './rng.js';

// Materiali: [barva, sloj teksture, zvok/udarec]
export const MATS = {
  plaster:  [0xd9cfbb, 'plaster', 'stone'], brick: [0xa06f5a, 'brick', 'stone'], concrete: [0x9c9c96, 'concrete', 'stone'],
  stone:    [0x8d8a80, 'stoneb', 'stone'],  wood: [0x8a6238, 'planks', 'wood'],   darkwood: [0x54402c, 'planks', 'wood'],
  roof:     [0x8c4f3c, 'tiles', 'stone'],   roofd: [0x59514c, 'tiles', 'stone'],  metal: [0x7d868c, 'metal', 'metal'],
  corr:     [0x8f9a9d, 'corr', 'metal'],    floorw: [0xa1764a, 'parquet', 'wood'], tile: [0xc9c6bd, 'ftile', 'stone'],
  inner:    [0xe6dfd0, 'plaster', 'stone'], ceil: [0xeae6dc, 'plaster', 'stone'],  dark: [0x2e3234, 'metal', 'metal'],
  asphalt:  [0x55575a, 'concrete', 'stone'], fabric: [0x7b8a5a, 'fabric', 'dirt'], sand: [0xb7a477, 'fabric', 'dirt'],
  hay:      [0xcdaa4d, 'hay', 'dirt'],      white: [0xf2f0ea, 'plaster', 'stone'], red: [0xb23a2e, 'metal', 'metal'],
  yellow:   [0xd9a522, 'metal', 'metal'],   rust: [0x8a5236, 'corr', 'metal'],     rubber: [0x2a2a2c, 'plain', 'dirt'],
  glow:     [0xfff0c0, 'plain', 'stone'],   green: [0x55703f, 'corr', 'metal'],    blue: [0x3b6388, 'corr', 'metal'],
  veneer:   [0x8a6238, 'veneer', 'wood'],
  orange:   [0xc4692a, 'corr', 'metal'],    trim: [0xf0ece0, 'plain', 'wood'],
};
export const MAT_IDS = Object.keys(MATS);
const MI = Object.fromEntries(MAT_IDS.map((k, i) => [k, i]));

export const FL = 0.2, SH = 3.1, WH = 2.9, WT = 0.2, STEPS = 12, RUN = 0.3, SW = 1.2, SLEN = STEPS * RUN;

class PB {
  constructor(type, variant) {
    this.type = type; this.variant = variant; this.r = rng(variant * 7919 + type.length * 131 + type.charCodeAt(0) * 17 + type.charCodeAt(type.length - 1));
    this.boxes = []; this.cyls = []; this.vis = []; this.doors = []; this.loot = []; this.nodes = []; this.edges = []; this.furn = [];
    this.big = false; this.roofLoot = false;
  }
  // trdna škatla; o: {mi: notranji material, out:'+x' zunanja stran, lod:1 notranjost, nv: brez izrisa, ns: brez trka, see: prosojno za strele, c: barva}
  box(x0, y0, z0, x1, y1, z1, m, o = {}) {
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return this;
    if (!o.ns) this.boxes.push([x0, y0, z0, x1, y1, z1, MI[m], o.see ? 1 : 0]);
    if (!o.nv) this.vis.push({ k: 'box', b: [x0, y0, z0, x1, y1, z1], m, mi: o.mi, out: o.out, lod: o.lod || 0, c: o.c, ci: o.ci, far: o.far });
    return this;
  }
  cyl(x, z, r0, r1, y0, y1, m, o = {}) {
    if (!o.ns) this.cyls.push([x, z, Math.max(r0, r1) * 0.96, y0, y1, MI[m]]);
    this.vis.push({ k: 'cyl', x, z, r0, r1, y0, y1, m, seg: o.seg || 10, lod: o.lod || 0, c: o.c, open: o.open });
    return this;
  }
  hcyl(x0, x1, y, z, r, m, o = {}) { // ležeč valj vzdolž x
    if (!o.ns) this.boxes.push([x0, y - r * 0.85, z - r * 0.85, x1, y + r * 0.85, z + r * 0.85, MI[m], 0]);
    this.vis.push({ k: 'hcyl', x0, x1, y, z, r, m, seg: o.seg || 12, lod: 0, c: o.c, ax: o.ax || 'x' }); return this;
  }
  gable(x0, z0, x1, z1, y, h, axis, m, o = {}) { // dvokapna streha; trk = stopničaste škatle
    const ov = o.ov ?? 0.5, n = Math.max(3, Math.ceil(h / 0.4)), half = axis === 'x' ? (z1 - z0) / 2 : (x1 - x0) / 2;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < n; i++) {
      const w = half * (1 - (i + 0.5) / n), a = y + (h * i) / n, b = y + (h * (i + 1)) / n;
      if (axis === 'x') this.boxes.push([x0, a, cz - w, x1, b, cz + w, MI[m], 0]); else this.boxes.push([cx - w, a, z0, cx + w, b, z1, MI[m], 0]);
    }
    this.vis.push({ k: 'gable', x0, z0, x1, z1, y, h, axis, m, ov, lod: 0, wall: o.wall || 'plaster', c: o.c, cw: o.cw });
    return this;
  }
  node(x, y, z, o = {}) { this.nodes.push({ x, y, z, ...o }); return this.nodes.length - 1; }
  link(a, b) { if (a >= 0 && b >= 0 && a !== b) this.edges.push([a, b]); }
  lootAt(x, y, z) { this.loot.push([x, y, z]); }

  // zid vzdolž osi z odprtinami [{p: sredina, w, y0, y1}]
  wall(axis, c, a0, a1, y, h, t, m, ops, o = {}) {
    const put = (p0, p1, y0, y1) => {
      if (p1 - p0 < 0.02 || y1 - y0 < 0.02) return;
      if (axis === 'x') this.box(p0, y + y0, c - t / 2, p1, y + y1, c + t / 2, m, o); else this.box(c - t / 2, y + y0, p0, c + t / 2, y + y1, p1, m, o);
    };
    ops = ops.slice().sort((q, w) => q.p - w.p);
    let cur = a0;
    for (const q of ops) {
      const l = q.p - q.w / 2, r = q.p + q.w / 2;
      put(cur, l, 0, h); put(l, r, 0, q.y0); put(l, r, q.y1, h); cur = r;
      if (q.win) { this.windowFrame(axis, c, l, r, y + q.y0, y + q.y1, t); const i = ops.indexOf(q), lg = l - (i ? ops[i - 1].p + ops[i - 1].w / 2 : a0), rg = (i < ops.length - 1 ? ops[i + 1].p - ops[i + 1].w / 2 : a1) - r; if (o.out) this.sill(axis, c, l, r, y + q.y0, y + q.y1, t, o.out[0] === '+' ? 1 : -1, q.w < 1.5 && lg > q.w * (i ? 1.12 : 0.62) && rg > q.w * (i < ops.length - 1 ? 1.12 : 0.62) ? this.pol : 0); }
    }
    put(cur, a1, 0, h);
  }
  sill(axis, c, l, r, y0, y1, t, sg, pol) { // zunanja polica in odprta polkna (samo izris)
    const e = c + (sg * t) / 2, B = (p0, p1, a, b, d0, d1, m, o) => { const q0 = Math.min(e + sg * d0, e + sg * d1), q1 = Math.max(e + sg * d0, e + sg * d1); if (axis === 'x') this.box(p0, a, q0, p1, b, q1, m, { ns: 1, lod: 2, ...o }); else this.box(q0, a, p0, q1, b, p1, m, { ns: 1, lod: 2, ...o }); };
    B(l - 0.1, r + 0.1, y0 - 0.1, y0 - 0.05, 0, 0.12, 'concrete', { c: 0xb9b5aa }); if (!pol) return; const w = (r - l) / 2 - 0.03, h = y1 - y0; for (const s of [0, 1]) { const a = s ? r + 0.09 : l - 0.09 - w, b = a + w; B(a, b, y0 - 0.02, y1 + 0.02, 0.015, 0.05, 'veneer', { c: pol }); for (const f of [0.08, 0.5, 0.86]) B(a + 0.03, b - 0.03, y0 + h * f, y0 + h * f + 0.07, 0.05, 0.066, 'veneer', { c: pol }); }
  }
  windowFrame(axis, c, l, r, y0, y1, t) {
    const f = 0.07, d = t / 2 + 0.03, B = (p0, p1, a, b) => { if (axis === 'x') this.box(p0, a, c - d, p1, b, c + d, 'trim', { ns: 1, lod: 2 }); else this.box(c - d, a, p0, c + d, b, p1, 'trim', { ns: 1, lod: 2 }); };
    if (axis === 'x') this.vis.push({ k: 'win', b: [l, y0, c - t * 0.2, r, y1, c + t * 0.2] }); else this.vis.push({ k: 'win', b: [c - t * 0.2, y0, l, c + t * 0.2, y1, r] });
    B(l - f, r + f, y0 - f, y0); B(l - f, r + f, y1, y1 + f); B(l - f, l, y0, y1); B(r, r + f, y0, y1);
  }
  door(axis, c, p, y, w = 1.1, h = 2.15, o = {}) {
    // os: smer zidu. zapolni odprtino; ob odprtju se zavrti okoli tečaja
    this.doors.push({ axis, c, p, y, w, h, m: o.m || 'wood', ext: !!o.ext });
  }
  stairs(x0, z0, dir, y, o = {}) { // x0,z0 = min kot; dolžina SLEN v smeri dir
    const m = o.m || 'wood', n = o.n || STEPS, H = o.h || SH, rise = H / n, along = dir[1], sg = dir[0] === '+' ? 1 : -1, L = n * RUN;
    for (let i = 0; i < n; i++) {
      const k = sg > 0 ? i : n - 1 - i, a = k * RUN, b = a + RUN, top = y + rise * (i + 1), bot = o.solid ? y : Math.max(y - 0.2, top - rise - 0.18);
      if (along === 'x') this.box(x0 + a, bot, z0, x0 + b, top, z0 + (o.w || SW), m, { lod: o.ext ? 0 : 1, c: o.c }); else this.box(x0, bot, z0 + a, x0 + (o.w || SW), top, z0 + b, m, { lod: o.ext ? 0 : 1, c: o.c });
    }
    return L;
  }
}

const SIDES = { S: ['x', 1], N: ['x', -1], E: ['z', 1], W: ['z', -1] };

// Splošni tloris -> zidovi, vrata, okna, stopnice, pohištvo, navigacija
function plan(pb, S) {
  const { w, d, floors } = S, X0 = -w / 2, X1 = w / 2, Z0 = -d / 2, Z1 = d / 2, ext = S.ext || 'plaster', inn = S.inn || 'inner';
  pb.big = true; if (S.ci === undefined && inn === 'inner') { const home = /^(house|cottage|apartment|cabin)/.test(pb.type), L = home ? [0xeadfc4, 0xd3dcc4, 0xe9d2ae, 0xd2dadc, 0xe6cdba, 0xe8e2d2] : [0xdfe0d2, 0xcfdcd6, 0xe4dcc0]; S.ci = L[((pb.variant || 0) * 5 + pb.type.length + (pb.variant >> 3)) % L.length]; }
  const y0 = S.y || 0;
  // temelj
  pb.box(X0 - 0.05, y0 - 2.2, Z0 - 0.05, X1 + 0.05, y0 + FL - 0.02, Z1 + 0.05, S.base || 'concrete', { nv: 0 });
  const prevTop = { n: -1 };
  let holes = [];
  floors.forEach((F, k) => {
    const y = y0 + FL + k * SH, wh = F.h || WH;
    // plošča
    const mat = F.floor || S.floor || 'floorw';
    if (k === 0) pb.box(X0 + 0.02, y - 0.03, Z0 + 0.02, X1 - 0.02, y, Z1 - 0.02, mat, { ns: 0, lod: 1 });
    else slab(pb, X0, Z0, X1, Z1, y - 0.2, y, holes, mat, S.ceil || 'ceil');
    const rooms = F.rooms.map((q) => ({ n: q[0], x0: q[1], z0: q[2], x1: q[3], z1: q[4], kind: q[5] || 'empty', ax: q[6], az: q[7] }));
    const byN = Object.fromEntries(rooms.map((q) => [q.n, q])), keep = [];
    for (const q of rooms) q.node = pb.node(q.ax ?? (q.x0 + q.x1) / 2, y, q.az ?? (q.z0 + q.z1) / 2, { room: 1 });
    const D = (F.doors || []).slice(), openPairs = new Set((F.open || []).map((p) => p.slice().sort().join('|')));
    const findD = (a, b) => D.find((q) => (q[0] === a && q[1] === b) || (q[0] === b && q[1] === a));
    // notranji zidovi
    for (let i = 0; i < rooms.length; i++) for (let j = 0; j < rooms.length; j++) {
      if (i === j) continue; const A = rooms[i], B = rooms[j];
      for (const ax of ['x', 'z']) {
        const touch = ax === 'z' ? Math.abs(A.x1 - B.x0) < 1e-3 : Math.abs(A.z1 - B.z0) < 1e-3; if (!touch) continue;
        const lo = ax === 'z' ? Math.max(A.z0, B.z0) : Math.max(A.x0, B.x0), hi = ax === 'z' ? Math.min(A.z1, B.z1) : Math.min(A.x1, B.x1);
        if (hi - lo < 0.3) continue;
        const c = ax === 'z' ? A.x1 : A.z1, isOpen = openPairs.has([A.n, B.n].sort().join('|')), dq = findD(A.n, B.n), ops = [];
        const p = lo + (hi - lo) * (dq?.[2] ?? 0.5), dw = dq?.[3] || 1.1;
        if (isOpen || dq) {
          const nd = pb.node(ax === 'z' ? c : p, y, ax === 'z' ? p : c, {});
          pb.link(A.node, nd); pb.link(nd, B.node); keep.push([A, nd], [B, nd]);
          if (dq) { ops.push({ p, w: dw, y0: 0, y1: 2.2 }); if (!dq[4]) { pb.nodes[nd].door = pb.doors.length; pb.door(ax, c, p, y, dw, 2.2, { m: S.doorM }); } }
        }
        if (!isOpen) { const e0 = ax === 'z' ? Z0 : X0, e1 = ax === 'z' ? Z1 : X1; pb.wall(ax, c, Math.abs(lo - e0) < 0.01 ? lo + 0.06 : lo, Math.abs(hi - e1) < 0.01 ? hi - 0.06 : hi, y, wh, 0.14, inn, ops, { lod: 1, c: S.ci }); } // ne do zunanje ploskve, sicer se prekriva z njo
      }
    }
    // zunanji zidovi
    for (const q of rooms) for (const s of 'NSEW') {
      const [ax, sg] = SIDES[s], edge = ax === 'x' ? (sg > 0 ? Z1 : Z0) : (sg > 0 ? X1 : X0), mine = ax === 'x' ? (sg > 0 ? q.z1 : q.z0) : (sg > 0 ? q.x1 : q.x0);
      if (Math.abs(edge - mine) > 1e-3) continue;
      const lo = ax === 'x' ? q.x0 : q.z0, hi = ax === 'x' ? q.x1 : q.z1, c = edge - sg * WT / 2, ops = [];
      const dq = D.find((v) => v[0] === q.n && v[1] === s);
      if (dq) {
        const p = lo + (hi - lo) * (dq[2] ?? 0.5), dw = dq[3] || 1.15, dh = dq[5] || 2.2;
        ops.push({ p, w: dw, y0: 0, y1: dh });
        const nd = pb.node(ax === 'x' ? p : c, y, ax === 'x' ? c : p, {}); keep.push([q, nd]); pb.link(q.node, nd);
        if (!dq[4]) { pb.nodes[nd].door = pb.doors.length; pb.door(ax, c, p, y, dw, dh, { ext: 1, m: S.doorM }); }
        if (k === 0) { const o = pb.node(ax === 'x' ? p : c + sg * 1.7, y0, ax === 'x' ? c + sg * 1.7 : p, { out: 1 }); pb.link(nd, o);
          // prag
          const t = 0.5; if (ax === 'x') pb.box(p - dw / 2 - 0.2, y0 - 0.5, sg > 0 ? edge : edge - t, p + dw / 2 + 0.2, y0 + 0.1, sg > 0 ? edge + t : edge, 'concrete'); else pb.box(sg > 0 ? edge : edge - t, y0 - 0.5, p - dw / 2 - 0.2, sg > 0 ? edge + t : edge, y0 + 0.1, p + dw / 2 + 0.2, 'concrete');
        } else if (dq[6]) pb.nodes[nd].link = 1;
      }
      const W = F.win ?? S.win ?? { w: 1.2, y0: 1.0, y1: 2.2, gap: 2.9 };
      if (W && !(F.nowin || []).includes(q.n + s) && !(F.nowin || []).includes(q.n)) {
        const L = hi - lo, n = Math.floor((L - 0.7) / W.gap) || (L > W.w + 0.9 ? 1 : 0);
        for (let i = 0; i < n; i++) { const p = lo + (L * (i + 0.5)) / n; if (ops.some((v) => Math.abs(v.p - p) < (v.w + W.w) / 2 + 0.35)) continue; if (W.skip && pb.r() < W.skip) continue; ops.push({ p, w: W.w, y0: W.y0, y1: W.y1, win: 1 }); }
      }
      const o = { mi: inn, out: (sg > 0 ? '+' : '-') + (ax === 'x' ? 'z' : 'x'), c: F.c ?? S.c, ci: S.ci };
      const a0 = ax === 'x' ? lo : lo === Z0 ? lo + WT : lo, a1 = ax === 'x' ? hi : hi === Z1 ? hi - WT : hi;
      pb.wall(ax, c, a0, a1, y, wh, WT, F.ext || ext, ops, o);
      // venec med nadstropji
      if (k > 0 || true) { const b = 0.2; if (ax === 'x') pb.box(lo, y - b, c - WT / 2 - 0.03, hi, y, c + WT / 2 + 0.03, S.band || 'trim', { ns: k > 0 ? 1 : 1 }); else pb.box(c - WT / 2 - 0.03, y - b, lo, c + WT / 2 + 0.03, y, hi, S.band || 'trim', { ns: 1 }); }
    }
    // stopnice
    holes = [];
    const blocks = [];
    for (const st of F.stairs || []) {
      const [sx, sz, dir, rn, up, side] = st, L = SLEN, ax = dir[1], sg = dir[0] === '+' ? 1 : -1;
      pb.stairs(sx, sz, dir, y, { solid: k === 0, m: S.stairM || 'wood' });
      const r = ax === 'x' ? [sx, sz, sx + L, sz + SW] : [sx, sz, sx + SW, sz + L]; holes.push(r); blocks.push(r);
      const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, sd = side[0] === '+' ? 1 : -1;
      const b = ax === 'x' ? [cx - sg * (L / 2 + 0.5), cz] : [cx, cz - sg * (L / 2 + 0.5)], t = ax === 'x' ? [cx + sg * (L / 2 + 0.5), cz] : [cx, cz + sg * (L / 2 + 0.5)];
      const sh = SW / 2 + 0.55, off = (p) => (ax === 'x' ? [p[0], p[1] + sd * sh] : [p[0] + sd * sh, p[1]]);
      const nb = pb.node(b[0], y, b[1]), nt = pb.node(t[0], y + SH, t[1]), bs = off(b), ts = off(t), nbs = pb.node(bs[0], y, bs[1]), nts = pb.node(ts[0], y + SH, ts[1]);
      pb.link(byN[rn].node, nbs); pb.link(nbs, nb); pb.link(nb, nt); pb.link(nt, nts);
      keep.push([byN[rn], nbs], [byN[rn], nb], [byN[rn], nbs, nb]);
      prevTop.pend = { room: up, n: nts, nt };
      // ograja nad luknjo
      const ry = y + SH, rl = 0.05, rh = 0.95, sidePos = ax === 'x' ? (sd > 0 ? r[3] : r[1]) : (sd > 0 ? r[2] : r[0]);
      if (ax === 'x') { pb.box(r[0], ry, sidePos - rl, r[2], ry + rh, sidePos + rl, 'darkwood', { lod: 1, see: 1 }); const e = sg > 0 ? r[0] : r[2]; if (!floors[k + 1]?.stairs?.length) pb.box(e - rl, ry, r[1], e + rl, ry + rh, r[3], 'darkwood', { lod: 1, see: 1 }); }
      else { pb.box(sidePos - rl, ry, r[1], sidePos + rl, ry + rh, r[3], 'darkwood', { lod: 1, see: 1 }); const e = sg > 0 ? r[1] : r[3]; if (!floors[k + 1]?.stairs?.length) pb.box(r[0], ry, e - rl, r[2], ry + rh, e + rl, 'darkwood', { lod: 1, see: 1 }); }
    }
    if (F.pend) { const q = byN[F.pend.room] || rooms[0]; pb.link(F.pend.n, q.node); keep.push([q, F.pend.n], [q, F.pend.nt]); for (const h of F.pend.holes) blocks.push(h); }
    if (prevTop.pend) { prevTop.pend.holes = holes; if (floors[k + 1]) floors[k + 1].pend = prevTop.pend; else S.roofPend = prevTop.pend; prevTop.pend = null; }
    // pohištvo + loot
    const doorPts = pb.doors.filter((q) => Math.abs(q.y - y) < 0.1).map((q) => (q.axis === 'x' ? [q.p, q.c] : [q.c, q.p]));
    for (const q of rooms) {
      const segs = keep.filter((v) => v[0] === q).map((v) => { const a = v[2] !== undefined ? pb.nodes[v[2]] : pb.nodes[q.node], b = pb.nodes[v[1]]; return [a.x, a.z, b.x, b.z]; });
      const placed = blocks.map((r) => r.slice());
      furnish(pb, q, y, segs, doorPts, placed, S); (pb.dec ||= []).push([q, y, wh, blocks.map((r) => r.slice()), doorPts]);
      const area = (q.x1 - q.x0) * (q.z1 - q.z0), nl = Math.min(5, Math.max(1, Math.round(area / (S.lootA || 11))));
      for (let i = 0, tries = 0; i < nl && tries < 40; tries++) {
        const x = pb.r.range(q.x0 + 0.6, q.x1 - 0.6), z = pb.r.range(q.z0 + 0.6, q.z1 - 0.6);
        if (placed.some((r) => x > r[0] - 0.35 && x < r[2] + 0.35 && z > r[1] - 0.35 && z < r[3] + 0.35)) continue;
        if (pb.loot.some((l) => Math.abs(l[1] - y) < 0.5 && Math.hypot(l[0] - x, l[2] - z) < 1.1)) continue;
        pb.lootAt(x, y, z); i++;
      }
    }
  });
  // streha
  const n = floors.length, top = y0 + FL + (n - 1) * SH + (floors[n - 1].h || WH);
  for (const d of pb.dec || []) decorate(pb, d, S); pb.dec = null;
  const R = S.roof || { k: 'gable' };
  if (R.k === 'gable') {
    pb.box(X0, top, Z0, X1, top + 0.18, Z1, 'ceil', { lod: 1 });
    pb.gable(X0, Z0, X1, Z1, top + 0.18, R.h || Math.min(w, d) * 0.36, R.axis || (w >= d ? 'x' : 'z'), R.m || 'roof', { ov: 0.5, wall: ext, c: R.c, cw: S.c });
  } else {
    slab(pb, X0, Z0, X1, Z1, top, top + 0.2, holes, R.m || 'concrete', 'ceil', 0);
    const y = top + 0.2, ph = R.ph ?? 0.8, pt = 0.2, pm = R.pm || ext;
    if (ph > 0) {
      for (const [ax, sg] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
        const c = ax === 'x' ? (sg > 0 ? Z1 : Z0) - sg * pt / 2 : (sg > 0 ? X1 : X0) - sg * pt / 2;
        const lo = ax === 'x' ? X0 : Z0 + pt, hi = ax === 'x' ? X1 : Z1 - pt;
        if (R.merlon) { pb.wall(ax, c, lo, hi, y, 0.6, pt * 1.6, pm, [], { c: S.c }); const L = hi - lo, m = Math.floor(L / 1.5); for (let i = 0; i < m; i++) { const p = lo + (L * (i + 0.5)) / m; pb.wall(ax, c, p - 0.4, p + 0.4, y + 0.6, 0.7, pt * 1.6, pm, [], { c: S.c }); } }
        else pb.wall(ax, c, lo, hi, y, ph, pt, pm, [], { c: S.c });
      }
    }
    if (S.roofPend) {
      const a = pb.node(0, y, d * 0.22, { room: 1, roof: 1 }); pb.link(S.roofPend.n, a);
      for (let i = 0; i < 2 + (w * d > 150 ? 2 : 0); i++) { const x = pb.r.range(X0 + 1, X1 - 1), z = pb.r.range(0.3, Z1 - 1); if (!holes.some((r) => x > r[0] - 0.4 && x < r[2] + 0.4 && z > r[1] - 0.4 && z < r[3] + 0.4)) pb.lootAt(x, y, z); }
    }
  }
  pb.size = [w, d]; pb.topY = top;
  return pb;
}
function slab(pb, x0, z0, x1, z1, ya, yb, holes, mTop, mBot, lod = 1) {
  const o = { mi: mBot, out: '+y', lod };
  if (!holes.length) return pb.box(x0, ya, z0, x1, yb, z1, mTop, o);
  const h = holes[0]; // ena luknja
  pb.box(x0, ya, z0, x1, yb, h[1], mTop, o); pb.box(x0, ya, h[3], x1, yb, z1, mTop, o); pb.box(x0, ya, h[1], h[0], yb, h[3], mTop, o); pb.box(h[2], ya, h[1], x1, yb, h[3], mTop, o);
}

// [ime, š, v, g, material] - širina ob steni, globina v prostor
export const FURN = {
  couch: [2.1, 0.85, 0.95, 'fabric'], bed: [1.5, 0.6, 2.1, 'fabric'], bedS: [1.0, 0.6, 2.0, 'fabric'], bunk: [1.0, 1.8, 2.0, 'wood'], shelf: [1.2, 1.9, 0.4, 'wood'],
  drawer: [1.1, 0.95, 0.5, 'wood'], night: [0.5, 0.55, 0.45, 'wood'], fridge: [0.75, 1.8, 0.7, 'white'], oven: [0.75, 0.95, 0.65, 'white'], sink: [1.2, 0.95, 0.65, 'white'],
  kit: [1.2, 0.95, 0.65, 'wood'], bath: [1.7, 0.6, 0.8, 'white'], toilet: [0.5, 0.8, 0.7, 'white'], wash: [0.65, 0.9, 0.65, 'white'], desk: [1.4, 0.78, 0.7, 'wood'],
  table: [1.3, 0.78, 1.3, 'wood'], crate: [1.0, 1.0, 1.0, 'wood'], locker: [0.9, 1.9, 0.5, 'metal'], plant: [0.45, 1.1, 0.45, 'green'], rack: [2.0, 1.9, 0.6, 'metal'], pew: [2.6, 0.9, 0.6, 'wood'], stove: [1.2, 1.3, 0.5, 'brick'],
};
const KINDS = {
  living: ['couch', 'shelf', 'drawer', 'table*', 'plant', 'stove'], bed: ['bed', 'drawer', 'night', 'shelf'], kitchen: ['fridge', 'oven', 'sink', 'kit', 'table*'], hall: ['drawer', 'plant'],
  bath: ['bath', 'toilet', 'wash'], class: ['desk*', 'desk*', 'desk*', 'desk*', 'shelf', 'desk'], office: ['desk', 'locker', 'shelf', 'desk*'], bar: ['bunk', 'bunk', 'locker', 'locker', 'desk*'],
  store: ['crate', 'crate', 'rack', 'rack'], shop: ['rack', 'rack*', 'rack*', 'rack*', 'fridge', 'fridge'], empty: [], mil: ['locker', 'rack', 'crate', 'crate', 'desk*'], bedS: ['bedS', 'bedS', 'night', 'drawer'],
};
function segHit(r, s, pad) { // pravokotnik proti daljici z razmikom
  const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 0.15));
  for (let i = 0; i <= n; i++) { const x = s[0] + ((s[2] - s[0]) * i) / n, z = s[1] + ((s[3] - s[1]) * i) / n; if (x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad) return true; }
  return false;
}
// okras brez trka: preproge, stropne luči, slike na stenah (lasten naključni niz, da se plen in pohištvo ne spremenita)
const RUG = [0x8c3b34, 0x3f5a6b, 0x8a7a4c, 0x4d6146, 0x6b4a63], ART = [[0x7fa3b8, 0x5d7a45], [0xd9b36a, 0x8a4b32], [0x5b6f8c, 0xc9ccd0], [0x9fb48a, 0x4c6a57], [0xc77b56, 0x3a3f52]];
function decorate(pb, [q, y, wh, holes, doors], S) {
  let h = ((q.x0 * 73 + q.z0 * 151 + y * 37 + (pb.variant || 0) * 911) * 100) | 0; const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; rnd(); const o = { ns: 1, lod: 1 }, W = q.x1 - q.x0, D = q.z1 - q.z0, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, home = ['living', 'bed', 'bedS', 'hall'].includes(q.kind), work = ['class', 'office', 'shop', 'store', 'mil', 'bar'].includes(q.kind), free = (a, b, c, d, L) => !L.some((r) => a < r[2] + 0.1 && c > r[0] - 0.1 && b < r[3] + 0.1 && d > r[1] - 0.1);
  if (S.bare || W < 1.6 || D < 1.6) return; const up = holes.concat(pb.stairTop || []);
  if (home && W > 2.4 && D > 2.4 && rnd() < 0.75) { const a = Math.min(1.25, W / 2 - 0.75), b = Math.min(0.85, D / 2 - 0.75), c = RUG[(rnd() * RUG.length) | 0]; if (a > 0.4 && b > 0.35 && free(cx - a, cz - b, cx + a, cz + b, holes)) { pb.box(cx - a, y, cz - b, cx + a, y + 0.012, cz + b, 'fabric', { ...o, c }); pb.box(cx - a + 0.1, y, cz - b + 0.1, cx + a - 0.1, y + 0.016, cz + b - 0.1, 'fabric', { ...o, c: 0xc9b894 }); pb.box(cx - a + 0.14, y, cz - b + 0.14, cx + a - 0.14, y + 0.02, cz + b - 0.14, 'fabric', { ...o, c }); } }
  // okna te sobe: zavese ali rolo, pod oknom radiator, na polici lonček
  const CUR = [0xb9a27a, 0x7d8f9c, 0xa8584a, 0x8a9a6a, 0xd8d0ba], cc = CUR[(rnd() * CUR.length) | 0], F = pb.furn.filter((f) => Math.abs(f.y - y) < 0.1 && f.x > q.x0 && f.x < q.x1 && f.z > q.z0 && f.z < q.z1);
  if (!['empty', 'store'].includes(q.kind)) for (const v of pb.vis.filter((v) => v.k === 'win' && v.b[1] > y && v.b[4] < y + wh)) { const b = v.b, X = b[3] - b[0] > b[5] - b[2], cc0 = X ? (b[2] + b[5]) / 2 : (b[0] + b[3]) / 2, l = X ? b[0] : b[2], r = X ? b[3] : b[5], m = (l + r) / 2; let sg = 0, e = 0; const lo = X ? q.z0 : q.x0, hi = X ? q.z1 : q.x1, ulo = X ? q.x0 : q.z0, uhi = X ? q.x1 : q.z1; if (m < ulo || m > uhi) continue; if (Math.abs(cc0 - lo) < 0.25) { sg = 1; e = lo + 0.2; } else if (Math.abs(cc0 - hi) < 0.25) { sg = -1; e = hi - 0.2; } else continue;
    const B = (u0, u1, a, c, d0, d1, mt, c1) => { const i = e + sg * d0, j = e + sg * d1, p0 = Math.min(i, j), p1 = Math.max(i, j); if (X) pb.box(u0, a, p0, u1, c, p1, mt, { ...o, c: c1 }); else pb.box(p0, a, u0, p1, c, u1, mt, { ...o, c: c1 }); }, tall = F.some((f) => f.h > 1 && Math.abs((X ? f.x : f.z) - m) < (r - l) / 2 + 0.7 && Math.abs((X ? f.z : f.x) - e) < 0.8), low = F.some((f) => Math.abs((X ? f.x : f.z) - m) < (r - l) / 2 + 0.75 && Math.abs((X ? f.z : f.x) - e) < 1);
    if (home || q.kind === 'kitchen') { if (!tall) { const w = Math.min(0.26, (r - l) * 0.2), sh = q.kind === 'kitchen' ? b[4] - 0.42 : y + 0.12; if (q.kind === 'kitchen') B(l - 0.04, r + 0.04, sh, b[4] + 0.1, 0.04, 0.06, 'fabric', cc); else for (const k of [l - 0.1, r + 0.1 - w]) B(k, k + w, b[1] - 0.25, b[4] + 0.12, 0.04, 0.09, 'fabric', cc); B(l - 0.16, r + 0.16, b[4] + 0.12, b[4] + 0.15, 0.05, 0.08, 'veneer', 0x5a4128); } } else if (!tall && rnd() < 0.6) B(l, r, b[4] - 0.1 - rnd() * 0.35, b[4] + 0.06, 0.035, 0.05, 'trim', 0xd9d5c6);
    if (!low && b[1] - y > 0.75 && q.kind !== 'shop') { const w = Math.min(0.55, (r - l) / 2); if (!doors.some((d) => Math.abs(d[X ? 0 : 1] - m) < 1.2 && Math.abs(d[X ? 1 : 0] - e) < 0.6)) { B(m - w, m + w, y + 0.13, y + 0.68, 0.03, 0.12, 'corr', 0xe9e7e0); B(m - w - 0.03, m + w + 0.03, y + 0.66, y + 0.7, 0.02, 0.13, 'trim', 0xe9e7e0); } } }
  // drobnarije na mizah, omarah in posteljah
  const on = (f, u0, u1, d0, d1, y0, y1, mt, c1) => { const W2 = f.w, D2 = f.d, a = [[u0 - W2 / 2, d0 - D2 / 2], [u1 - W2 / 2, d1 - D2 / 2]].map(([u, v]) => (f.rot === 0 ? [u, v] : f.rot === 1 ? [v, -u] : f.rot === 2 ? [-u, -v] : [-v, u])); pb.box(f.x + Math.min(a[0][0], a[1][0]), y + y0, f.z + Math.min(a[0][1], a[1][1]), f.x + Math.max(a[0][0], a[1][0]), y + y1, f.z + Math.max(a[0][1], a[1][1]), mt, { ...o, c: c1 }); };
  let tv = 0; for (const f of F) { const k = rnd(); if (f.n === 'table') { on(f, 0.3, 0.52, 0.2, 0.42, f.h, f.h + 0.02, 'trim', 0xf0ece0); if (k < 0.7) on(f, 0.78, 1, 0.86, 1.08, f.h, f.h + 0.02, 'trim', 0xf0ece0); if (k > 0.3) { on(f, 0.62, 0.7, 0.56, 0.64, f.h, f.h + 0.24, 'trim', [0x3f6b45, 0x7a3a2c, 0x8fb0bf][(k * 30) % 3 | 0]); } }
    else if (f.n === 'drawer' && q.kind === 'living' && !tv) { tv = 1; on(f, 0.08, 1.02, 0.18, 0.23, f.h + 0.05, f.h + 0.6, 'dark'); on(f, 0.11, 0.99, 0.23, 0.236, f.h + 0.08, f.h + 0.57, 'trim', 0x1c2a36); on(f, 0.4, 0.7, 0.12, 0.32, f.h, f.h + 0.05, 'dark'); }
    else if (f.n === 'drawer') { on(f, 0.12, 0.3, 0.14, 0.32, f.h, f.h + 0.05 + k * 0.1, 'fabric', RUG[(k * RUG.length) | 0]); if (k > 0.35) { on(f, 0.78, 0.92, 0.18, 0.32, f.h, f.h + 0.2, 'trim', 0xd9c9a4); on(f, 0.74, 0.96, 0.14, 0.36, f.h + 0.2, f.h + 0.42, 'hay', 0x4f7a37); } }
    else if (f.n === 'desk' && k < 0.7) { on(f, 1.1, 1.18, 0.3, 0.38, f.h, f.h + 0.1, 'trim', RUG[(k * 7) % 5 | 0]); on(f, 0.75, 1.02, 0.3, 0.55, f.h, f.h + 0.015, 'trim', 0xf0ece0); }
    else if (f.n === 'couch') { on(f, 0.26, 0.6, 0.24, 0.36, 0.54, 0.86, 'fabric', cc); if (k < 0.5) on(f, f.w - 0.6, f.w - 0.26, 0.24, 0.36, 0.54, 0.86, 'fabric', RUG[(k * 10) | 0]); }
    else if (f.n === 'oven' && k < 0.6) { on(f, 0.12, 0.32, 0.36, 0.56, f.h, f.h + 0.16, 'metal', 0x9aa1a5); }
    else if (f.n === 'kit' && k < 0.8) { on(f, 0.15, 0.4, 0.2, 0.4, f.h, f.h + 0.03, 'veneer', 0xb98a55); on(f, 0.8, 0.92, 0.16, 0.28, f.h, f.h + 0.22, 'trim', 0xb0483a); }
    else if (f.n === 'locker' && k < 0.5) on(f, 0.15, 0.65, 0.06, 0.4, f.h, f.h + 0.28, 'fabric', 0x6b6a48); }
  // table in zemljevidi na stenah delovnih prostorov
  if (['class', 'office', 'mil', 'bar'].includes(q.kind)) for (const s of rnd() < 0.5 ? ['-x', '+x', '-z', '+z'] : ['+z', '-z', '+x', '-x']) { const X = s[1] === 'z', sg = s[0] === '+' ? 1 : -1, lo = X ? q.x0 : q.z0, hi = X ? q.x1 : q.z1, edge = X ? (sg > 0 ? q.z1 : q.z0) : sg > 0 ? q.x1 : q.x0, cl = q.kind === 'class', w = cl ? 1.3 : 0.62, ht = cl ? 0.55 : 0.42, ym = y + 1.55, al = X ? 0 : 2, ac = X ? 2 : 0, p = (lo + hi) / 2; if (hi - lo < w * 2 + 0.6 || doors.some((d) => Math.abs(d[X ? 0 : 1] - p) < w + 0.75 && Math.abs(d[X ? 1 : 0] - edge) < 0.5) || F.some((f) => f.h > 1 && Math.abs((X ? f.x : f.z) - p) < w + 0.6 && Math.abs((X ? f.z : f.x) - edge) < 0.9)) continue;
    const v = pb.vis.find((v) => v.k === 'box' && (v.m === 'inner' || v.mi) && v.b[al] < p - w - 0.05 && v.b[al + 3] > p + w + 0.05 && v.b[1] < ym - ht - 0.05 && v.b[4] > ym + ht + 0.05 && v.b[ac] < edge + 0.26 && v.b[ac + 3] > edge - 0.26 && v.b[ac + 3] - v.b[ac] < 0.5); if (!v) continue; const f = sg > 0 ? v.b[ac] : v.b[ac + 3], B = (a0, a1, y0, y1, d, mt, c) => { const m0 = Math.min(f, f - sg * d), m1 = Math.max(f, f - sg * d); if (X) pb.box(p + a0, ym + y0, m0, p + a1, ym + y1, m1, mt, { ...o, c }); else pb.box(m0, ym + y0, p + a0, m1, ym + y1, p + a1, mt, { ...o, c }); };
    B(-w, w, -ht, ht, 0.025, 'veneer', 0x7a5636); if (cl) { B(-w + 0.05, w - 0.05, -ht + 0.05, ht - 0.05, 0.03, 'trim', 0x2f4a3c); B(-0.9, -0.2, 0.15, 0.18, 0.033, 'trim', 0xd9dcd4); B(-0.9, 0.1, 0, 0.03, 0.033, 'trim', 0xd9dcd4); B(0.3, 0.8, -0.2, 0.2, 0.033, 'trim', 0x4a6656); B(-w, w, -ht - 0.05, -ht, 0.09, 'veneer', 0x7a5636); } else { B(-w + 0.04, w - 0.04, -ht + 0.04, ht - 0.04, 0.03, 'trim', q.kind === 'office' ? 0xe6e4da : 0xc9bf9a); if (q.kind === 'office') { B(-0.45, -0.1, 0, 0.26, 0.034, 'trim', 0x7fa3b8); B(0.05, 0.4, -0.25, 0.2, 0.034, 'trim', 0xd9c27a); } else { B(-0.4, 0.15, -0.2, 0.25, 0.034, 'trim', 0x8aa06a); B(-0.1, 0.45, -0.28, 0.02, 0.034, 'trim', 0x7fa3b8); B(0.1, 0.16, 0.05, 0.11, 0.037, 'trim', 0xb5352a); } } break; }
  const t = y + wh; if (work) { const n = W > 6 || D > 6 ? 2 : 1, X = W >= D; for (let i = 0; i < n; i++) { const e = n > 1 ? (i ? 0.25 : -0.25) : 0, x = cx + (X ? e * W : 0), z = cz + (X ? 0 : e * D), a = X ? 0.65 : 0.09, b = X ? 0.09 : 0.65; if (free(x - a, z - b, x + a, z + b, up)) { pb.box(x - a, t - 0.07, z - b, x + a, t - 0.001, z + b, 'white', o); pb.box(x - a + 0.03, t - 0.085, z - b + 0.03, x + a - 0.03, t - 0.069, z + b - 0.03, 'glow', o); } } } else if (free(cx - 0.2, cz - 0.2, cx + 0.2, cz + 0.2, up)) { pb.box(cx - 0.17, t - 0.06, cz - 0.17, cx + 0.17, t - 0.001, cz + 0.17, 'white', o); pb.box(cx - 0.14, t - 0.078, cz - 0.14, cx + 0.14, t - 0.059, cz + 0.14, 'glow', o); }
  if (['bath', 'store', 'bar', 'mil'].includes(q.kind)) return; let n = q.kind === 'empty' ? -2 : 0; const hallw = q.kind === 'empty';
  for (const s of ['-x', '+x', '-z', '+z']) { if (n > 1 || rnd() < 0.35) continue; const X = s[1] === 'z', lo = X ? q.x0 : q.z0, hi = X ? q.x1 : q.z1, w = (hallw ? 0.36 : 0.3) + rnd() * 0.22, ht = (hallw ? 0.42 : 0.22) + rnd() * 0.12, sg = s[0] === '+' ? 1 : -1, edge = X ? (sg > 0 ? q.z1 : q.z0) : sg > 0 ? q.x1 : q.x0, art = ART[(rnd() * ART.length) | 0];
    for (let k = 0; k < 5; k++) { const p = lo + 0.6 + rnd() * (hi - lo - 1.2), ym = y + (hallw ? 1.5 : 1.62), al = X ? 0 : 2, ac = X ? 2 : 0; if (hi - lo < 1.6) break; if (doors.some((d) => Math.abs(d[al ? 1 : 0] - p) < 1.1 && Math.abs(d[al ? 0 : 1] - edge) < 0.5)) continue;
      if (pb.furn.some((f) => Math.abs(f.y - y) < 0.1 && f.h > 1.25 && Math.abs((X ? f.x : f.z) - p) < 1.2 && Math.abs((X ? f.z : f.x) - edge) < 0.9)) continue;
      const v = pb.vis.find((v) => v.k === 'box' && (v.m === 'inner' || v.mi) && v.b[al] < p - w - 0.05 && v.b[al + 3] > p + w + 0.05 && v.b[1] < ym - ht - 0.05 && v.b[4] > ym + ht + 0.05 && v.b[ac] < edge + 0.26 && v.b[ac + 3] > edge - 0.26 && v.b[ac + 3] - v.b[ac] < 0.5); if (!v) continue;
      const f = sg > 0 ? v.b[ac] : v.b[ac + 3], B = (a, u, d0, d1, m, c) => { const i = f - sg * d0, j = f - sg * d1, m0 = Math.min(i, j), m1 = Math.max(i, j); if (X) pb.box(p - a, ym - u, m0, p + a, ym + u, m1, m, { ...o, c }); else pb.box(m0, ym - u, p - a, m1, ym + u, p + a, m, { ...o, c }); };
      B(w, ht, 0, 0.022, 'trim', work ? 0x2b2e31 : 0x5a3b22); B(w - 0.03, ht - 0.03, 0, 0.026, 'trim', work ? 0xe9e6da : art[0]); if (work && ht > 0.2) { B(w * 0.6, ht * 0.35, 0, 0.029, 'trim', art[0]); } if (!work) { const k2 = ht - 0.03, yb = ym; void yb; const i = f - sg * 0.0, j = f - sg * 0.029, m0 = Math.min(i, j), m1 = Math.max(i, j), y1 = ym - k2 + k2 * (0.6 + rnd() * 0.5); if (X) pb.box(p - w + 0.03, ym - k2, m0, p + w - 0.03, y1, m1, 'trim', { ...o, c: art[1] }); else pb.box(m0, ym - k2, p - w + 0.03, m1, y1, p + w - 0.03, 'trim', { ...o, c: art[1] }); } n++; break; } }
}
function furnish(pb, q, y, segs, doorPts, placed, S) {
  const list = KINDS[q.kind] || [], R = pb.r, g = 0.13;
  for (let name of list) {
    if (R() < (S.sparse ?? 0.18)) continue;
    const free = name.endsWith('*'); if (free) name = name.slice(0, -1);
    const [fw, fh, fd, m] = FURN[name];
    for (let t = 0; t < 14; t++) {
      let cx, cz, rot, r;
      if (free) { rot = R.int(0, 3); const W = rot & 1 ? fd : fw, D = rot & 1 ? fw : fd; if (q.x1 - q.x0 < W + 1.2 || q.z1 - q.z0 < D + 1.2) break; cx = R.range(q.x0 + W / 2 + 0.5, q.x1 - W / 2 - 0.5); cz = R.range(q.z0 + D / 2 + 0.5, q.z1 - D / 2 - 0.5); r = [cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2]; }
      else {
        rot = R.int(0, 3); // 0: hrbet ob -z steni, gleda +z; 1: hrbet ob -x; 2: ob +z; 3: ob +x
        const W = rot & 1 ? fd : fw, D = rot & 1 ? fw : fd; if (q.x1 - q.x0 < W + 0.4 || q.z1 - q.z0 < D + 0.4) continue;
        cx = rot === 1 ? q.x0 + g + W / 2 : rot === 3 ? q.x1 - g - W / 2 : R.range(q.x0 + g + W / 2, q.x1 - g - W / 2);
        cz = rot === 0 ? q.z0 + g + D / 2 : rot === 2 ? q.z1 - g - D / 2 : R.range(q.z0 + g + D / 2, q.z1 - g - D / 2);
        r = [cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2];
      }
      if (placed.some((p) => r[0] < p[2] + 0.12 && r[2] > p[0] - 0.12 && r[1] < p[3] + 0.12 && r[3] > p[1] - 0.12)) continue;
      if (segs.some((s) => segHit(r, s, 0.55))) continue;
      if (doorPts.some((p) => p[0] > r[0] - 1.0 && p[0] < r[2] + 1.0 && p[1] > r[1] - 1.0 && p[1] < r[3] + 1.0)) continue;
      placed.push(r);
      pb.box(r[0], y, r[1], r[2], y + fh, r[3], m, { nv: 1 });
      pb.furn.push({ n: name, x: cx, y, z: cz, rot, w: fw, h: fh, d: fd, m });
      break;
    }
  }
}

const WALLC = [0xe2d3b0, 0xd8b98a, 0xcfd6cf, 0xe0c0a6, 0xc7d0d8, 0xe8e2d2, 0xd9a98a, 0xbfc9ae];
const ROOFX = [0, 0x96503f, 0x47444c, 0x8d6759, 0x85817c]; // rdeča, temna, rožnata, siva (varianta = 120*barva + oblika)
const ROOFC = [0x8c4f3c, 0x7b4636, 0x674a3e, 0x56565b, 0x955a42], POLK = [0, 0x5a3b26, 0x44573f, 0x6a3a2c, 0, 0x73614a, 0x4d5a63]; // polkna

const P = {
  cottage(pb) {
    const v = pb.variant % 3, r = pb.r, c = r.pick(WALLC), rc = ROOFX[Math.floor(pb.variant / 120)] || r.pick(ROOFC);
    const m = v === 2 ? 'wood' : 'plaster'; pb.pol = POLK[(pb.variant * 5 + 1) % 7];
    if (v === 1) return plan(pb, { w: 11, d: 7.5, c: m === 'wood' ? undefined : c, ext: m, roof: { k: 'gable', c: rc }, floors: [{ rooms: [['l', -5.5, -3.75, 0.4, 3.75, 'living'], ['k', 0.4, -3.75, 5.5, -0.2, 'kitchen'], ['b', 0.4, -0.2, 5.5, 3.75, 'bed']], doors: [['l', 'S', 0.35], ['l', 'k', 0.5], ['l', 'b', 0.4], ['k', 'N', 0.6]] }] });
    plan(pb, { w: 9, d: 7.5, c: m === 'wood' ? undefined : c, ext: m, roof: { k: 'gable', c: rc }, floors: [{ rooms: [['l', -4.5, -3.75, 0.5, 3.75, 'living'], ['b', 0.5, -3.75, 4.5, 0.1, 'bed'], ['k', 0.5, 0.1, 4.5, 3.75, 'kitchen']], doors: [['l', 'S', 0.5], ['l', 'b', 0.5], ['l', 'k', 0.5], ['k', 'E', 0.5]] }] });
    pb.box(-3.9, FL + WH, -1.2, -3.2, FL + WH + 3.4, -0.5, 'brick'); // dimnik
    return pb;
  },
  house2(pb) {
    const v = pb.variant % 4, r = pb.r, c = r.pick(WALLC), rc = ROOFX[Math.floor(pb.variant / 120)] || r.pick(ROOFC), flat = v === 3, ext = v === 2 ? 'brick' : 'plaster'; pb.pol = POLK[(pb.variant * 3 + 2) % 7];
    const st = [-1.9, -4.35, '+x', 'h', 'h', '+z'];
    const fl = [
      { rooms: [['h', -5, -4.5, 5, -0.6, 'hall', 0.4, -1.7], ['l', -5, -0.6, 1.2, 4.5, 'living'], ['k', 1.2, -0.6, 5, 4.5, 'kitchen']], doors: [['h', 'l', 0.4], ['h', 'k', 0.5], ['l', 'S', 0.7], ['h', 'E', 0.75], ['l', 'k', 0.35]], stairs: [st], nowin: ['hN'] },
      { rooms: [['h', -5, -4.5, 5, -0.6, 'hall', 0.4, -1.7], ['b', -5, -0.6, 0, 4.5, 'bed'], ['c', 0, -0.6, 5, 4.5, 'bedS']], doors: [['h', 'b', 0.5], ['h', 'c', 0.5]], stairs: flat ? [st] : [], nowin: ['hN'] }];
    return plan(pb, { w: 10, d: 9, ext, c: ext === 'brick' ? undefined : c, roof: flat ? { k: 'flat', ph: 0.9 } : { k: 'gable', c: rc }, floors: fl });
  },
  house3(pb) { // vrstna trinadstropna
    const r = pb.r, c = r.pick(WALLC), st = [-1.8, -4.85, '+x', 'h', 'h', '+z'], mk = (g) => ({ rooms: [['h', -4.5, -5, 4.5, -1.1, 'hall', 0.3, -2.2], ['a', -4.5, -1.1, 4.5, 5, g ? 'living' : r.pick(['bed', 'office', 'living'])]], doors: [['h', 'a', 0.5]], stairs: [st], nowin: ['hN', 'hE', 'hW', 'aE', 'aW'] });
    const f = [mk(1), mk(0), mk(0)]; f[0].doors.push(['a', 'S', 0.3], ['h', 'N', 0.93]);
    return plan(pb, { w: 9, d: 10, ext: pb.variant % 2 ? 'brick' : 'plaster', c: pb.variant % 2 ? undefined : c, roof: { k: 'flat', ph: 0.9 }, floors: f });
  },
  apartment(pb) {
    const r = pb.r, nf = 3 + (pb.variant % 2), c = r.pick(WALLC), st = [-1.8, -5.85, '+x', 'w', 'w', '+z'], floors = [];
    for (let i = 0; i < nf; i++) floors.push({
      rooms: [['c', -9, -1.4, 9, 1.4, 'empty', 0, 0], ['w', -3, -6, 3, -1.4, 'empty', 0, -2.4], ['nw', -9, -6, -3, -1.4, r.pick(['bed', 'kitchen'])], ['ne', 3, -6, 9, -1.4, r.pick(['bed', 'office'])], ['sw', -9, 1.4, -1.7, 6, 'living'], ['s', -1.7, 1.4, 1.7, 6, i ? 'bath' : 'empty'], ['se', 1.7, 1.4, 9, 6, r.pick(['living', 'bed'])]],
      open: [['c', 'w']].concat(i ? [] : [['c', 's']]), doors: [['c', 'nw', 0.5], ['c', 'ne', 0.5], ['c', 'sw', 0.5], ['c', 'se', 0.5]].concat(i ? [['c', 's', 0.5]] : [['s', 'S', 0.5, 1.4], ['c', 'W', 0.5]]), stairs: [st], nowin: ['wN'],
    });
    return plan(pb, { w: 18, d: 12, c, ext: pb.variant % 3 === 2 ? 'brick' : 'plaster', roof: { k: 'flat', ph: 1.0 }, floors, stairM: 'concrete', floor: 'tile', lootA: 14 });
  },
  school(pb) {
    const r = pb.r, st = [-1.8, -7.35, '+x', 'w', 'w', '+z'], floors = [];
    for (let i = 0; i < 2; i++) floors.push({
      rooms: [['c', -20, -1.6, 20, 1.6, 'empty', 0, 0], ['w', -3, -7.5, 3, -1.6, 'empty', 0, -3], ['n1', -20, -7.5, -11.5, -1.6, 'class'], ['n2', -11.5, -7.5, -3, -1.6, 'class'], ['n3', 3, -7.5, 11.5, -1.6, 'class'], ['n4', 11.5, -7.5, 20, -1.6, 'office'],
        ['s1', -20, 1.6, -11.5, 7.5, 'class'], ['s2', -11.5, 1.6, -3, 7.5, 'class'], ['s', -3, 1.6, 3, 7.5, i ? 'office' : 'empty'], ['s3', 3, 1.6, 11.5, 7.5, 'class'], ['s4', 11.5, 1.6, 20, 7.5, i ? 'class' : 'store']],
      open: [['c', 'w']].concat(i ? [] : [['c', 's']]), doors: ['n1', 'n2', 'n3', 'n4', 's1', 's2', 's3', 's4'].map((n) => ['c', n, 0.5, 1.2]).concat(i ? [['c', 's', 0.5]] : [['s', 'S', 0.5, 2.2, 1], ['c', 'W', 0.5, 1.3], ['c', 'E', 0.5, 1.3]]), stairs: i && [1, 2, 4].includes(pb.variant % 5) ? [] : [st], nowin: ['wN'],
    });
    const V = [[0xd9b27c], [0xe9dfca, 0xb98a7c], [0xe9dfca, 0x675c70], [0xf0efea], [0xeee4cc, 0x94503f]][pb.variant % 5];
    plan(pb, { w: 40, d: 15, c: V[0], roof: V[1] ? { k: 'gable', c: V[1], h: 3.2 } : { k: 'flat', ph: 0.9 }, floors, stairM: 'concrete', floor: 'tile', lootA: 17 });
    if (pb.variant === 3) for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) { const x = -17.6 + i * 5; if (Math.abs(x) > 2.6) pb.box(x - 0.18, FL + k * SH + 0.2, 7.5, x + 0.18, FL + k * SH + 2.7, 7.62, 'red', { ns: 1, c: (i + k) % 3 ? 0xc8402f : 0x2f6fb0 }); }
    return pb;
  },
  hq(pb) {
    const st = [-1.8, -5.35, '+x', 'h', 'h', '+z'], mk = (i) => ({ rooms: [['h', -4, -5.5, 4, 0, 'empty', 0, -2.1], ['w', -10, -5.5, -4, 0, 'mil'], ['e', 4, -5.5, 10, 0, 'office'], ['sw', -10, 0, -2, 5.5, 'bar'], ['s', -2, 0, 2, 5.5, 'empty'], ['se', 2, 0, 10, 5.5, i ? 'mil' : 'office']], open: [['h', 's']], doors: [['h', 'w', 0.7], ['h', 'e', 0.7], ['s', 'sw', 0.6], ['s', 'se', 0.6]].concat(i ? [] : [['s', 'S', 0.5, 1.4], ['h', 'N', 0.9]]), stairs: [st], nowin: ['hN'] });
    return plan(pb, { w: 20, d: 11, ext: 'concrete', c: 0x9aa08a, roof: { k: 'flat', ph: 1.0 }, floors: [mk(0), mk(1)], stairM: 'concrete', floor: 'concrete', lootA: 9, doorM: 'metal' });
  },
  barrack(pb) {
    return plan(pb, { w: 22, d: 8, ext: pb.variant % 2 ? 'concrete' : 'corr', c: 0x8b9474, roof: { k: 'gable', m: 'corr', h: 1.6, c: 0x6f7a66 }, floor: 'concrete', lootA: 10, floors: [{ rooms: [['a', -11, -4, -3.4, 4, 'bar'], ['b', -3.4, -4, 3.4, 4, 'mil'], ['c', 3.4, -4, 11, 4, 'bar']], doors: [['a', 'b', 0.4], ['b', 'c', 0.6], ['b', 'S', 0.5], ['a', 'W', 0.5], ['c', 'E', 0.5]] }] });
  },
  shed(pb) {
    return plan(pb, { w: 5.6, d: 5, ext: 'wood', roof: { k: 'gable', m: 'corr', h: 1.3 }, floor: 'concrete', floors: [{ h: 2.6, rooms: [['a', -2.8, -2.5, 2.8, 2.5, 'store']], doors: [['a', 'S', 0.5, 1.8, 1]], nowin: ['aN'] }] });
  },
  shop(pb) { // 10 = trgovina z rdečim napisom, 11 = ambulanta s križem
    const v = pb.variant, c = v >= 10 ? 0xf0ede4 : pb.r.pick(WALLC); if (v === 10) { pb.box(-6.6, 3.15, 5, 6.6, 3.95, 5.25, 'red', { ns: 1, c: 0xc62f2a }); for (let i = 0; i < 8; i++) pb.box(-3.2 + i * 0.85, 3.35, 5.25, -2.6 + i * 0.85, 3.75, 5.3, 'white', { ns: 1, lod: 1 }); } if (v === 11) { pb.box(-5.3, 2.75, 5.02, -4.9, 3.95, 5.12, 'red', { ns: 1 }); pb.box(-5.7, 3.15, 5.02, -4.5, 3.55, 5.12, 'red', { ns: 1 }); }
    return plan(pb, { w: 13, d: 10, c, roof: { k: 'flat', ph: 0.7 }, floor: 'tile', lootA: 9, win: { w: 2.0, y0: 0.8, y1: 2.4, gap: 3 }, floors: [{ rooms: [['a', -6.5, -1.5, 6.5, 5, 'shop'], ['b', -6.5, -5, 1, -1.5, 'store'], ['c', 1, -5, 6.5, -1.5, 'office']], doors: [['a', 'S', 0.5, 1.6], ['a', 'b', 0.5], ['a', 'c', 0.5], ['b', 'N', 0.5]], nowin: ['bN', 'cN'] }] });
  },
  bunker(pb) {
    return plan(pb, { w: 11, d: 9, ext: 'concrete', inn: 'concrete', ceil: 'concrete', roof: { k: 'flat', ph: 0.5, pm: 'concrete' }, floor: 'concrete', lootA: 7, doorM: 'metal', win: { w: 1.6, y0: 1.35, y1: 1.75, gap: 3.2 }, floors: [{ rooms: [['a', -5.5, -4.5, 0.5, 4.5, 'mil'], ['b', 0.5, -4.5, 5.5, 4.5, 'mil']], doors: [['a', 'S', 0.5], ['a', 'b', 0.5], ['b', 'E', 0.3]] }] });
  },
  tower(pb) { // kontrolni stolp letališča
    const st = [-1.8, -2.85, '+x', 'a', 'a', '+z'], F = []; for (let i = 0; i < 5; i++) F.push({ rooms: [['a', -3, -3, 3, 3, i === 4 ? 'office' : 'empty', 0, 0.7]], doors: i ? [] : [['a', 'S', 0.5, 1.2]], stairs: i < 4 ? [st] : [], win: i === 4 ? { w: 2.3, y0: 0.95, y1: 2.5, gap: 2.6 } : { w: 0.8, y0: 1.2, y1: 2.0, gap: 5 }, nowin: i < 4 ? ['aN'] : [], c: i === 4 ? 0x5b6a70 : undefined });
    plan(pb, { w: 6, d: 6, c: 0xe6e4da, roof: { k: 'flat', ph: 0.4 }, floors: F, stairM: 'concrete', floor: 'concrete', lootA: 12 });
    pb.cyl(0, 0, 0.12, 0.05, pb.topY, pb.topY + 7, 'red', { seg: 6 }); return pb;
  },
  lighthouse(pb) {
    const st = [-1.8, -2.85, '+x', 'a', 'a', '+z'], F = []; for (let i = 0; i < 6; i++) F.push({ rooms: [['a', -3, -3, 3, 3, 'empty', 0, 0.7]], doors: i ? [] : [['a', 'S', 0.5, 1.2]], stairs: [st], c: i & 1 ? 0xb8322a : 0xf4f1ea, win: { w: 0.8, y0: 1.2, y1: 2.0, gap: 5 }, nowin: ['aN'] });
    plan(pb, { w: 6, d: 6, c: 0xf4f1ea, roof: { k: 'flat', ph: 1.0, pm: 'dark' }, floors: F, stairM: 'concrete', floor: 'concrete', lootA: 12 });
    const y = pb.topY + 0.2; pb.cyl(1.4, 1.5, 0.75, 0.75, y, y + 2.2, 'glow', { seg: 8 }); pb.cyl(1.4, 1.5, 1.0, 0.1, y + 2.2, y + 3.1, 'red', { seg: 8 }); return pb;
  },
  ctower(pb) { // grajski stolp, vrata na obzidje v 2. nadstropju
    const st = [-1.8, -2.85, '+x', 'a', 'a', '+z'], F = []; for (let i = 0; i < 3; i++) F.push({ rooms: [['a', -3, -3, 3, 3, i ? 'empty' : 'store', 0, 0.7]], doors: i === 0 ? [['a', 'S', 0.78, 1.2]] : i === 2 ? [['a', 'S', 0.25, 1.2, 1, 2.2, 1], ['a', 'E', 0.25, 1.2, 1, 2.2, 1]] : [], stairs: [st], nowin: i === 2 ? ['aN', 'aE', 'aS'] : ['aN'], win: { w: 0.5, y0: 0.9, y1: 2.1, gap: 5 } });
    return plan(pb, { w: 6, d: 6, ext: 'stone', inn: 'stone', ceil: 'darkwood', band: 'stone', roof: { k: 'flat', merlon: 1, m: 'stone', pt: 0.4 }, floors: F, floor: 'darkwood', lootA: 14 });
  },
  keep(pb) {
    const st = [-1.8, -6.35, '+x', 'h', 'h', '+z'], F = []; for (let i = 0; i < 3; i++) F.push({ rooms: [['h', -7, -6.5, 7, -1, 'hall', 0, -3], ['a', -7, -1, 1, 6.5, i ? 'mil' : 'living'], ['b', 1, -1, 7, 6.5, i ? 'office' : 'store']], doors: [['h', 'a', 0.6], ['h', 'b', 0.5], ['a', 'b', 0.6]].concat(i ? [] : [['a', 'S', 0.6, 1.5], ['h', 'E', 0.8]]), stairs: [st], nowin: ['hN'], win: { w: 0.8, y0: 0.9, y1: 2.2, gap: 3.4 } });
    return plan(pb, { w: 14, d: 13, ext: 'stone', inn: 'stone', ceil: 'wood', band: 'stone', roof: { k: 'flat', merlon: 1, m: 'stone' }, floors: F, floor: 'wood', lootA: 9 });
  },
  cwall(pb) { // obzidje 12 m, pohodno na 6.4 m
    const T = FL + 2 * SH; pb.box(-6, -4, -1.1, 6, T, 1.1, 'stone'); pb.box(-6, T, 0.8, 6, T + 0.7, 1.1, 'stone'); for (let i = 0; i < 6; i++) pb.box(-5.6 + i * 2, T + 0.7, 0.8, -4.7 + i * 2, T + 1.5, 1.1, 'stone'); pb.box(-6, T, -1.1, 6, T + 0.35, -0.95, 'stone'); pb.size = [12, 2.2]; pb.wallLike = 1; return pb;
  },
  cwallS(pb) { // kratek kos obzidja 9 m
    const T = FL + 2 * SH; pb.box(-4.5, -4, -1.1, 4.5, T, 1.1, 'stone'); pb.box(-4.5, T, 0.8, 4.5, T + 0.7, 1.1, 'stone'); for (let i = 0; i < 4; i++) pb.box(-4.1 + i * 2.2, T + 0.7, 0.8, -3.1 + i * 2.2, T + 1.5, 1.1, 'stone'); pb.box(-4.5, T, -1.1, 4.5, T + 0.35, -0.95, 'stone'); pb.size = [9, 2.2]; pb.wallLike = 1; return pb;
  },
  ship(pb) { // tovorna ladja ob pomolu; paluba na 3.6 m
    const D = 3.6, c = 0x7a2f28; pb.big = true; pb.box(-30, -5, -6.5, 24, D, 6.5, 'metal', { c }); pb.box(24, -5, -4.6, 29, D, 4.6, 'metal', { c }); pb.box(29, -4, -2.4, 33, D + 0.6, 2.4, 'metal', { c }); pb.box(-30, D - 0.05, -6.4, 24, D, 6.4, 'concrete', { ns: 1, c: 0x6a7a68 });
    for (const z of [-6.5, 6.3]) { pb.box(-30, D, z, z > 0 ? -4 : 24, D + 1, z + 0.2, 'white'); if (z > 0) pb.box(0, D, z, 24, D + 1, z + 0.2, 'white'); } pb.box(-30, D, -6.3, -29.8, D + 1, 6.3, 'white'); pb.box(24, D, 2.5, 24.2, D + 1, 6.5, 'white'); pb.box(24, D, -6.5, 24.2, D + 1, -2.5, 'white');
    // prehod na pomol (levi bok = +z)
    pb.box(-3.6, D - 0.35, 6.5, -0.4, D - 0.1, 10.5, 'wood');
    // nadgradnja: dve etaži
    const y = D, W2 = 5; for (let k = 0; k < 2; k++) { const yy = y + k * SH; pb.wall('x', W2 - 0.1, -28, -19, yy, WH, 0.2, 'white', k ? [{ p: -25.5, w: 1.6, y0: 1, y1: 2.1, win: 1 }, { p: -21.5, w: 1.6, y0: 1, y1: 2.1, win: 1 }] : [{ p: -23.5, w: 1.2, y0: 0, y1: 2.2 }], {}); pb.wall('x', -W2 + 0.1, -28, -19, yy, WH, 0.2, 'white', [{ p: -25.5, w: 1.6, y0: 1, y1: 2.1, win: 1 }, { p: -21.5, w: 1.6, y0: 1, y1: 2.1, win: 1 }], {}); pb.wall('z', -28 + 0.1, -W2 + 0.2, W2 - 0.2, yy, WH, 0.2, 'white', k ? [{ p: 0, w: 2, y0: 1, y1: 2.1, win: 1 }] : [], {}); pb.wall('z', -19 - 0.1, -W2 + 0.2, W2 - 0.2, yy, WH, 0.2, 'white', k ? [{ p: -2.5, w: 2, y0: 1, y1: 2.1, win: 1 }, { p: 2.5, w: 2, y0: 1, y1: 2.1, win: 1 }] : [{ p: 2, w: 1.2, y0: 0, y1: 2.2 }], {}); }
    slab(pb, -28, -W2, -19, W2, y + WH, y + SH, [[-25.3, -4.7, -25.3 + SLEN, -4.7 + SW]], 'white', 'ceil', 0); pb.stairs(-25.3, -4.7, '+x', y, { solid: 1, m: 'metal' }); pb.box(-28.4, y + 2 * SH - 0.2, -W2 - 0.4, -18.4, y + 2 * SH, W2 + 0.4, 'white'); pb.cyl(-25, 0, 1.1, 1.0, y + 2 * SH, y + 2 * SH + 3, 'red', { seg: 12 });
    // kontejnerji na palubi
    const cs = [0xa34a32, 0x35618a, 0x4f7a4a, 0xc08a2c]; let q = 0; for (const x of [-10.5, 3, 16]) for (const z of [-4, 1.2]) { if (x === 16 && z > 0) continue; pb.box(x - 6, D, z - 1.22, x + 6, D + 2.6, z + 1.22, 'corr', { c: cs[q++ % 4] }); if (q % 2) pb.box(x - 6, D + 2.6, z - 1.22, x + 6, D + 5.2, z + 1.22, 'corr', { c: cs[(q + 1) % 4] }); }
    const N = (x, yy, z, e) => pb.node(x, yy, z, e), o = N(-2, 3.4, 11.5, { out: 1 }), a = N(-2, D, 4.6, { room: 1 }), b = N(-17.3, D, 4.6), d = N(-17.3, D, 2), e = N(-20.5, D, 2, { room: 1 }), f = N(-26.2, D, -2.2), g = N(-26, D, -4.1), h = N(-21.1, D + SH, -4.1), i = N(-21, D + SH, -1, { room: 1 }); [[o, a], [a, b], [b, d], [d, e], [e, f], [f, g], [g, h], [h, i]].forEach((v) => pb.link(...v));
    for (const [x, z] of [[-24, 2], [-21, 3.5], [-26.5, 1]]) pb.lootAt(x, D, z); for (const [x, z] of [[-24, 2.5], [-21.5, 1], [-26, 3], [-20.5, -2]]) pb.lootAt(x, D + SH, z); for (const [x, z] of [[-14, 5.2], [-4, 5], [8, 4.6], [20, 4], [14, 2.5]]) pb.lootAt(x, D, z);
    pb.size = [60, 13]; pb.topY = D + 9; return pb;
  },
  cgate(pb) {
    const T = FL + 2 * SH; pb.box(-6, -4, -1.1, -2.2, T, 1.1, 'stone'); pb.box(2.2, -4, -1.1, 6, T, 1.1, 'stone'); pb.box(-2.2, 4.2, -1.1, 2.2, T, 1.1, 'stone'); pb.box(-6, T, 0.8, 6, T + 0.7, 1.1, 'stone'); for (let i = 0; i < 6; i++) pb.box(-5.6 + i * 2, T + 0.7, 0.8, -4.7 + i * 2, T + 1.5, 1.1, 'stone'); pb.box(-6, T, -1.1, 6, T + 0.35, -0.95, 'stone'); pb.size = [12, 2.2]; pb.wallLike = 1; return pb;
  },
  warehouse(pb) {
    const v = pb.variant % 3, col = [0x7f8f96, 0x9c5a3c, 0x6d7f5c][v], W = 13, D = 9, H = 7; pb.big = true;
    pb.box(-W, -2, -D, W, FL, D, 'concrete');
    const o = (out) => ({ mi: 'corr', out, c: col });
    const hw = [-9, -4.5, 0, 4.5, 9].map((p) => ({ p, w: 2, y0: 4.6, y1: 5.8, win: 1 }));
    pb.wall('x', D - 0.12, -W, W, FL, H, 0.24, 'corr', [{ p: -5, w: 5, y0: 0, y1: 4.4 }, { p: 8, w: 1.4, y0: 0, y1: 2.3 }], o('+z'));
    pb.wall('x', -D + 0.12, -W, W, FL, H, 0.24, 'corr', [{ p: 5, w: 5, y0: 0, y1: 4.4 }, ...hw.filter((q) => q.p < 0)], o('-z'));
    pb.wall('z', W - 0.12, -D + 0.24, D - 0.24, FL, H, 0.24, 'corr', [{ p: 0, w: 1.4, y0: 0, y1: 2.3 }], o('+x'));
    pb.wall('z', -W + 0.12, -D + 0.24, D - 0.24, FL, H, 0.24, 'corr', [{ p: -3, w: 1.8, y0: 4.6, y1: 5.8, win: 1 }, { p: 4, w: 1.8, y0: 4.6, y1: 5.8, win: 1 }], o('-x'));
    pb.gable(-W, -D, W, D, FL + H, 1.8, 'x', 'corr', { ov: 0.4, wall: 'corr', c: 0x6b7276, cw: col });
    // galerija
    const my = FL + 3.4; pb.box(-W + 0.24, my - 0.2, -D + 0.24, -W + 4, my, D - 0.24, 'metal', { lod: 1 }); pb.box(-W + 3.95, my, -D + 0.24, -W + 4.05, my + 0.95, D - 3.4, 'metal', { lod: 1, see: 1 });
    for (const z of [-6, 0, 5.6]) pb.box(-W + 3.8, FL, z, -W + 4, my - 0.2, z + 0.2, 'metal', { lod: 1 });
    pb.stairs(-W + 4.05, D - 1.9, '-x', FL, { h: 3.4, n: 13, solid: 1, m: 'metal', w: 1.4 });
    const n = {}; const N = (k, x, y, z, e) => (n[k] = pb.node(x, y, z, e));
    N('c', -4, FL, 0, { room: 1 }); N('e', 5, FL, 0, { room: 1 }); N('dS', -5, FL, D - 0.1); N('oS', -5, 0, D + 1.8, { out: 1 }); N('dN', 5, FL, -D + 0.1); N('oN', 5, 0, -D - 1.8, { out: 1 }); N('dE', W - 0.1, FL, 0); N('oE', W + 1.8, 0, 0, { out: 1 });
    N('s0', -W + 4.05 + 13 * RUN + 0.6, FL, D - 1.2); N('s1', -W + 3.3, my, D - 1.2); N('g', -W + 2, my, 0, { room: 1 });
    for (const [a, b] of [['c', 'e'], ['c', 'dS'], ['dS', 'oS'], ['e', 'dN'], ['dN', 'oN'], ['e', 'dE'], ['dE', 'oE'], ['c', 's0'], ['s0', 's1'], ['s1', 'g']]) pb.link(n[a], n[b]);
    pb.nodes[n.dS].door = undefined;
    const segs = pb.edges.map(([a, b]) => { const p = pb.nodes[a], q = pb.nodes[b]; return [p.x, p.z, q.x, q.z]; }), placed = [[-W, D - 2, -W + 9, D]];
    for (let i = 0; i < 26; i++) { const s = pb.r() < 0.5 ? 1.4 : 1.1, x = pb.r.range(-W + 5, W - 1.5), z = pb.r.range(-D + 1.5, D - 1.5), q = [x - s / 2, z - s / 2, x + s / 2, z + s / 2]; if (segs.some((g) => segHit(q, g, 0.65)) || placed.some((p) => q[0] < p[2] + 0.02 && q[2] > p[0] - 0.02 && q[1] < p[3] + 0.02 && q[3] > p[1] - 0.02)) continue; placed.push(q); pb.box(q[0], FL, q[1], q[2], FL + s, q[3], 'wood', { lod: 1 }); if (pb.r() < 0.35) pb.box(q[0] + 0.1, FL + s, q[1] + 0.1, q[2] - 0.1, FL + s + 1, q[3] - 0.1, 'wood', { lod: 1, c: 0x9c7a4a }); }
    for (let i = 0, t = 0; i < 9 && t < 90; t++) { const x = pb.r.range(-W + 5, W - 1), z = pb.r.range(-D + 1, D - 1); if (placed.some((p) => x > p[0] - 0.4 && x < p[2] + 0.4 && z > p[1] - 0.4 && z < p[3] + 0.4)) continue; pb.lootAt(x, FL, z); i++; }
    pb.lootAt(-W + 1.5, my, -4); pb.lootAt(-W + 2.2, my, 2); pb.lootAt(-W + 1.5, my, 5);
    pb.size = [26, 18]; pb.topY = FL + H; return pb;
  },
  halls(pb) { // športna dvorana (0) in dolga hala s svetlobniki (1)
    const g = pb.variant % 2, W = g ? 14 : 23, D = g ? 21.5 : 13, H = g ? 5.6 : 7.4, c = g ? 0xc9a398 : 0xe9e7df; pb.big = true; pb.box(-W, -2, -D, W, FL - 0.01, D, 'concrete'); pb.box(-W + 0.2, FL - 0.03, -D + 0.2, W - 0.2, FL, D - 0.2, g ? 'tile' : 'floorw', { ns: 1, lod: 1, c: g ? undefined : 0xc48a4c });
    const o = (out) => ({ mi: 'inner', out, c }), hw = (L) => { const a = []; for (let p = -L + 3; p < L - 2; p += 4.4) a.push({ p, w: 2.6, y0: H - 2.6, y1: H - 1, win: 1 }); return a; }, dS = { p: 0, w: 3, y0: 0, y1: 2.8 }, dN = { p: g ? 6 : -14, w: 1.5, y0: 0, y1: 2.4 }, dE = { p: 6, w: 1.5, y0: 0, y1: 2.4 }, dW = { p: -6, w: 1.5, y0: 0, y1: 2.4 };
    const cl = (l, d) => l.filter((q) => Math.abs(q.p - d.p) > q.w / 2 + d.w / 2 + 0.2);
    pb.wall('x', D - 0.15, -W, W, FL, H, 0.3, 'plaster', [dS, ...cl(hw(W), dS)], o('+z')); pb.wall('x', -D + 0.15, -W, W, FL, H, 0.3, 'plaster', [dN, ...cl(hw(W), dN)], o('-z')); pb.wall('z', W - 0.15, -D + 0.3, D - 0.3, FL, H, 0.3, 'plaster', [dE], o('+x')); pb.wall('z', -W + 0.15, -D + 0.3, D - 0.3, FL, H, 0.3, 'plaster', [dW], o('-x'));
    pb.gable(-W, -D, W, D, FL + H, g ? 1.6 : 1.5, g ? 'z' : 'x', 'metal', { ov: 0.3, wall: 'plaster', cw: c, c: g ? 0xb08a80 : 0xf3f1ea }); if (g) for (let z = -16; z <= 16; z += 4) for (const s of [-1, 1]) pb.box(s * 6 - 1.4, FL + H + 0.7, z - 0.6, s * 6 + 1.4, FL + H + 1.35, z + 0.6, 'white', { ns: 1 });
    const N = (x, y, z, e) => pb.node(x, y, z, e), n = [N(0, FL, 0, { room: 1 }), N(0, FL, D), N(0, 0, D + 1.8, { out: 1 }), N(dN.p, FL, -D + 3), N(dN.p, FL, -D), N(dN.p, 0, -D - 1.8, { out: 1 }), N(W - 3, FL, 6), N(W, FL, 6), N(W + 1.8, 0, 6, { out: 1 }), N(-W + 3, FL, -6), N(-W, FL, -6), N(-W - 1.8, 0, -6, { out: 1 })]; [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5], [0, 6], [6, 7], [7, 8], [0, 9], [9, 10], [10, 11]].forEach(([a, b]) => pb.link(n[a], n[b]));
    const segs = pb.edges.map(([p, q]) => [pb.nodes[p].x, pb.nodes[p].z, pb.nodes[q].x, pb.nodes[q].z]), placed = []; const put = (x, z, w, h, d, m, cc) => { const q = [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; if (q[0] < -W + 0.4 || q[2] > W - 0.4 || q[1] < -D + 0.4 || q[3] > D - 0.4 || segs.some((s) => segHit(q, s, 0.7)) || placed.some((p) => q[0] < p[2] + 0.02 && q[2] > p[0] - 0.02 && q[1] < p[3] + 0.02 && q[3] > p[1] - 0.02)) return 0; placed.push(q); pb.box(q[0], FL, q[1], q[2], FL + h, q[3], m, { lod: 1, c: cc }); return 1; };
    if (!g) { for (const [a, b, e, f] of [[-19, -9.1, 19, -9], [-19, 9, 19, 9.1], [-19, -9, -18.9, 9], [18.9, -9, 19, 9], [-0.05, -9, 0.05, 9]]) pb.box(a, FL, b, e, FL + 0.006, f, 'white', { ns: 1, lod: 1 }); for (const s of [-1, 1]) { pb.box(s * 21.6 - 0.1, FL, -0.1, s * 21.6 + 0.1, FL + 3.6, 0.1, 'dark', { lod: 1 }); pb.box(s * 20.4 - 0.04, FL + 2.8, -0.9, s * 20.4 + 0.04, FL + 3.9, 0.9, 'white', { lod: 1, ns: 1 }); pb.box(Math.min(s * 20.4, s * 21.6), FL + 3.3, -0.05, Math.max(s * 20.4, s * 21.6), FL + 3.4, 0.05, 'dark', { lod: 1, ns: 1 }); } for (const s of [-1, 1]) for (let r = 0; r < 3; r++) pb.box(s < 0 ? 4 : -18, FL, s * 11.2 - 0.9 + r * 0.6 * -s + (s < 0 ? 0 : 0), s < 0 ? 18 : -4, FL + 0.42 * (s < 0 ? 3 - r : 3 - r) , s * 11.2 - 0.3 + r * 0.6 * -s, 'wood', { lod: 1, c: 0xb8743c }); placed.push([4, -12.6, 18, -9.2], [-18, 9.2, -4, 12.6]); for (let i = 0; i < 16; i++) put(pb.r.range(-W + 1, W - 1), pb.r.pick([pb.r.range(-12, -7), pb.r.range(6, 12)]), 1.3, pb.r.pick([0.6, 1, 1.3]), 1.0, pb.r.pick(['wood', 'blue', 'fabric'])); }
    else { for (let z = -17; z <= 17; z += 4.2) for (const x of [-9.5, 9.5, -4.6, 4.6]) if (pb.r() < 0.85) put(x, z, 3, 1.9, 0.7, 'metal', pb.r.pick([0x6a7a8a, 0x8a6a4a, 0x5b7a5a])); for (let i = 0; i < 18; i++) put(pb.r.range(-W + 1, W - 1), pb.r.range(-D + 1, D - 1), 1.2, pb.r.pick([1, 1.3]), 1.2, 'wood'); }
    for (let i = 0, t = 0; i < 16 && t < 200; t++) { const x = pb.r.range(-W + 1, W - 1), z = pb.r.range(-D + 1, D - 1); if (placed.some((p) => x > p[0] - 0.4 && x < p[2] + 0.4 && z > p[1] - 0.4 && z < p[3] + 0.4)) continue; pb.lootAt(x, FL, z); i++; }
    pb.size = [W * 2, D * 2]; pb.topY = FL + H; return pb;
  },
  court(pb) { // zunanje igrišče: 0 rdeče rokometno 24x40, 1 sivo košarkarsko 16x30
    const g = pb.variant % 2, W = g ? 7.5 : 12, D = g ? 14.5 : 20, V = (a, b, e, f, y, c) => pb.vis.push({ k: 'box', b: [a, y - 0.3, b, e, y, f], m: 'white', c, lod: 0 }); V(-W, -D, W, D, 0.05, g ? 0x9a9891 : 0x8e2f45); const L = (a, b, e, f) => V(a, b, e, f, 0.062, 0xe9e4da), w = W - 1.4, d = D - 1.4; L(-w, -d, w, -d + 0.1); L(-w, d - 0.1, w, d); L(-w, -d, -w + 0.1, d); L(w - 0.1, -d, w, d); L(-w, -0.05, w, 0.05); if (!g) for (const s of [-1, 1]) { const z = s * (d - 6); L(-5, z - 0.05, 5, z + 0.05); L(-5.05, Math.min(z, s * d), -4.95, Math.max(z, s * d)); L(4.95, Math.min(z, s * d), 5.05, Math.max(z, s * d)); }
    for (const s of [-1, 1]) if (g) { pb.box(-0.1, -0.5, s * (D - 0.8) - 0.1, 0.1, 3.4, s * (D - 0.8) + 0.1, 'dark'); pb.box(-0.9, 2.7, s * (D - 1.6) - 0.04, 0.9, 3.7, s * (D - 1.6) + 0.04, 'white', { ns: 1 }); pb.box(-0.05, 3.2, Math.min(s * (D - 0.8), s * (D - 1.6)), 0.05, 3.3, Math.max(s * (D - 0.8), s * (D - 1.6)), 'dark', { ns: 1 }); } else { for (const x of [-1.5, 1.5]) pb.box(x - 0.05, 0, s * d - 0.05, x + 0.05, 2.05, s * d + 0.05, 'white', { ns: 1 }); pb.box(-1.55, 2, s * d - 0.05, 1.55, 2.1, s * d + 0.05, 'white', { ns: 1 }); }
    pb.size = [W * 2, D * 2]; pb.deck = 1; return pb;
  },
  monument(pb) { pb.box(-1.6, -0.5, -1.6, 1.6, 0.5, 1.6, 'concrete'); pb.box(-0.5, 0.5, -0.5, 0.5, 4.6, 0.5, 'stone'); pb.box(-0.9, 3.2, -0.2, 0.9, 3.8, 0.2, 'stone'); pb.size = [3.2, 3.2]; pb.thin = 1; return pb; },
  swing(pb) { for (const x of [-1.8, 1.8]) for (const z of [-0.8, 0.8]) pb.vis.push({ k: 'beam', a: [x, 0, z], b: [x, 2.4, 0], w: 0.09, m: 'red', lod: 0 }); pb.box(-1.9, 2.35, -0.05, 1.9, 2.45, 0.05, 'red', { ns: 1 }); for (const x of [-0.8, 0.8]) { pb.box(x - 0.25, 0.5, -0.12, x + 0.25, 0.55, 0.12, 'dark', { ns: 1 }); for (const k of [-0.22, 0.22]) pb.box(x + k - 0.012, 0.55, -0.012, x + k + 0.012, 2.35, 0.012, 'metal', { ns: 1 }); } pb.size = [3.8, 1.8]; pb.thin = 1; return pb; },
  slide(pb) { pb.box(-0.6, -0.3, -0.6, 0.6, 1.5, 0.6, 'wood', { c: 0xc4692a }); pb.vis.push({ k: 'beam', a: [0, 1.5, 0.5], b: [0, 0.1, 3], w: 0.6, m: 'yellow', lod: 0 }); pb.box(-0.6, 1.5, -0.6, -0.5, 2.3, 0.6, 'blue', { ns: 1 }); pb.box(0.5, 1.5, -0.6, 0.6, 2.3, 0.6, 'blue', { ns: 1 }); pb.size = [1.2, 1.2]; pb.thin = 1; return pb; },
  hangar(pb) {
    const W = 17, D = 14, H = 6; pb.big = true; const c = 0x9aa5a8;
    pb.box(-W, -2, -D, W, FL, D, 'concrete');
    pb.wall('x', -D + 0.15, -W, W, FL, H, 0.3, 'corr', [{ p: 10, w: 1.5, y0: 0, y1: 2.3 }], { mi: 'corr', out: '-z', c });
    for (const s of [-1, 1]) pb.wall('z', s * (W - 0.15), -D + 0.3, D, FL, H, 0.3, 'corr', [{ p: 6 * s, w: 1.5, y0: 0, y1: 2.3 }], { mi: 'corr', out: s > 0 ? '+x' : '-x', c });
    pb.box(-W, FL, D - 0.3, -W + 3, FL + H, D, 'corr', { c }); pb.box(W - 3, FL, D - 0.3, W, FL + H, D, 'corr', { c });
    // ločna streha
    const n = 9, R = 5.2; for (let i = 0; i < n; i++) { const a = Math.sin((Math.PI * i) / n) , b = Math.sin((Math.PI * (i + 1)) / n), x0 = -W + (2 * W * i) / n, x1 = -W + (2 * W * (i + 1)) / n, t = FL + H + (Math.max(a, b)) * R; pb.box(x0, t - 0.5, -D, x1, t, D, 'corr', { nv: 1 }); if (i < n / 2 - 0.6) pb.box(x1 - 0.2, FL + H + a * R - 0.3, -D, x1, t, D, 'corr', { nv: 1 }); if (i > n / 2 - 0.4) pb.box(x0, FL + H + b * R - 0.3, -D, x0 + 0.2, t, D, 'corr', { nv: 1 }); }
    pb.vis.push({ k: 'arch', W, D, y: FL + H, R, m: 'corr', lod: 0, c });
    { const o = { ns: 1, lod: 1, c: 0x6d7678 }, ar = (x, k) => FL + H + Math.sqrt(Math.max(0, 1 - (x / W) * (x / W))) * R * k; for (const z of [-10.5, -3.5, 3.5, 10.5]) { pb.box(-W + 0.3, FL + H - 0.12, z - 0.09, W - 0.3, FL + H + 0.1, z + 0.09, 'metal', o); const n2 = 8; for (let i = 0; i <= n2; i++) { const x = -W + 1.6 + ((2 * W - 3.2) * i) / n2, a = ar(x, 0.93); pb.box(x - 0.06, FL + H + 0.1, z - 0.06, x + 0.06, a, z + 0.06, 'metal', o); if (i < n2) { const x2 = -W + 1.6 + ((2 * W - 3.2) * (i + 1)) / n2, b = ar(x2, 0.93); pb.vis.push({ k: 'beam', a: [x, a, z], b: [x2, b, z], w: 0.14, m: 'metal', c: 0x6d7678, lod: 1 }, i & 1 ? { k: 'beam', a: [x, a - 0.1, z], b: [x2, FL + H + 0.05, z], w: 0.08, m: 'metal', c: 0x6d7678, lod: 1 } : { k: 'beam', a: [x, FL + H + 0.05, z], b: [x2, b - 0.1, z], w: 0.08, m: 'metal', c: 0x6d7678, lod: 1 }); } } } for (const x of [-9, 0, 9]) for (const z of [-7, 0, 7]) { pb.box(x - 0.9, FL + H - 0.2, z - 0.1, x + 0.9, FL + H - 0.12, z + 0.1, 'white', { ns: 1, lod: 1 }); pb.box(x - 0.86, FL + H - 0.215, z - 0.07, x + 0.86, FL + H - 0.199, z + 0.07, 'glow', { ns: 1, lod: 1 }); }
      const y = { ns: 1, lod: 1, c: 0xc9a227 }; for (const x of [-13.4, 13.4]) pb.box(x - 0.06, FL - 0.02, -12, x + 0.06, FL + 0.012, 13.6, 'yellow', y); pb.box(-13.34, FL - 0.02, -12.06, 13.34, FL + 0.012, -11.94, 'yellow', y); for (let z = -11; z < 13; z += 3) pb.box(-0.08, FL - 0.02, z, 0.08, FL + 0.012, z + 1.8, 'white', { ns: 1, lod: 1 }); }
    const N = (x, y, z, e) => pb.node(x, y, z, e), a = N(0, FL, 4, { room: 1 }), o = N(0, 0, D + 2, { out: 1 }), b = N(8, FL, -9, { room: 1 }), dn = N(10, FL, -D + 0.1), on = N(10, 0, -D - 1.8, { out: 1 }), l = N(-9, FL, -8, { room: 1 }), de = N(W - 0.1, FL, 6), oe = N(W + 1.8, 0, 6, { out: 1 }), r = N(11, FL, 5, { room: 1 });
    [[a, o], [a, b], [b, dn], [dn, on], [a, l], [a, r], [r, de], [de, oe], [r, b]].forEach((e) => pb.link(...e));
    const segs = pb.edges.map(([p, q]) => [pb.nodes[p].x, pb.nodes[p].z, pb.nodes[q].x, pb.nodes[q].z]), placed = [];
    const put = (x, z, w, h, d, m, cc) => { const q = [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; if (segs.some((g) => segHit(q, g, 0.7)) || placed.some((p) => q[0] < p[2] && q[2] > p[0] && q[1] < p[3] && q[3] > p[1])) return; placed.push(q); pb.box(q[0], FL, q[1], q[2], FL + h, q[3], m, { lod: 1, c: cc }); };
    for (let i = 0; i < 30; i++) { const s = pb.r.pick([1, 1.4, 1.8]); put(pb.r.range(-W + 1.5, W - 1.5), pb.r.range(-D + 1.5, D - 3), s, s, s, pb.r.pick(['wood', 'wood', 'green', 'metal'])); }
    for (let i = 0, t = 0; i < 11 && t < 120; t++) { const x = pb.r.range(-W + 1, W - 1), z = pb.r.range(-D + 1, D - 2); if (placed.some((p) => x > p[0] - 0.4 && x < p[2] + 0.4 && z > p[1] - 0.4 && z < p[3] + 0.4)) continue; pb.lootAt(x, FL, z); i++; }
    pb.size = [34, 28]; pb.topY = FL + H + R; return pb;
  },
  terminal(pb) { // letališki terminal
    const st = [-1.8, -7.35, '+x', 'h', 'h', '+z'], mk = (i) => ({ rooms: [['h', -8, -7.5, 8, 7.5, 'empty', 0, 0], ['w', -20, -7.5, -8, 0, 'office'], ['w2', -20, 0, -8, 7.5, i ? 'office' : 'shop'], ['e', 8, -7.5, 20, 0, 'store'], ['e2', 8, 0, 20, 7.5, i ? 'mil' : 'shop']], doors: [['h', 'w', 0.5], ['h', 'w2', 0.5], ['h', 'e', 0.5], ['h', 'e2', 0.5]].concat(i ? [] : [['h', 'S', 0.5, 3, 1], ['w2', 'W', 0.5], ['e2', 'E', 0.5], ['h', 'N', 0.92, 1.4]]), stairs: [st], nowin: ['hN'] });
    return plan(pb, { w: 40, d: 15, c: 0xdfe3e2, win: { w: 2.2, y0: 0.7, y1: 2.5, gap: 3 }, roof: { k: 'flat', ph: 0.9 }, floors: [mk(0), mk(1)], floor: 'tile', stairM: 'concrete', lootA: 15 });
  },
  barn(pb) {
    const W = 6.5, D = 9, H = 4.6; pb.big = true; pb.box(-W, -2, -D, W, FL, D, 'concrete'); const c = pb.variant & 1 ? 0x8a3a2c : 0x7a5a3a, o = (out) => ({ mi: 'wood', out, c });
    pb.wall('x', D - 0.1, -W, W, FL, H, 0.2, 'wood', [{ p: 0, w: 3.6, y0: 0, y1: 3.4 }], o('+z')); pb.wall('x', -D + 0.1, -W, W, FL, H, 0.2, 'wood', [{ p: 0, w: 3.6, y0: 0, y1: 3.4 }], o('-z'));
    for (const s of [-1, 1]) pb.wall('z', s * (W - 0.1), -D + 0.2, D - 0.2, FL, H, 0.2, 'wood', [{ p: -4, w: 1.2, y0: 1.2, y1: 2.2, win: 1 }, { p: 4, w: 1.2, y0: 1.2, y1: 2.2, win: 1 }], o(s > 0 ? '+x' : '-x'));
    pb.gable(-W, -D, W, D, FL + H, 3.4, 'z', 'roofd', { ov: 0.5, wall: 'wood', cw: c });
    const a = pb.node(0, FL, 0, { room: 1 }), s = pb.node(0, FL, D), so = pb.node(0, 0, D + 1.8, { out: 1 }), n = pb.node(0, FL, -D), no = pb.node(0, 0, -D - 1.8, { out: 1 }); [[a, s], [s, so], [a, n], [n, no]].forEach((e) => pb.link(...e));
    const pl = []; for (const [x, z, h] of [[-4.6, -6, 1.2], [-4.6, -3.4, 1.2], [4.6, 5.6, 1.2], [4.7, -6.2, 2.4], [-4.7, 6.4, 2.4], [4.7, 1, 1.2]]) if (pb.r() < 0.8) { pb.box(x - 1.1, FL, z - 0.7, x + 1.1, FL + h, z + 0.7, 'hay', { lod: 1 }); pl.push([x, z]); }
    for (let i = 0; i < 7; i++) { const x = pb.r.range(-3, 3), z = pb.r.range(-D + 1, D - 1); pb.lootAt(x, FL, z); } pb.size = [13, 18]; pb.topY = FL + H + 3.4; return pb;
  },
  church(pb) {
    const W = 5.5, D = 10, H = 6.5; pb.big = true; pb.box(-W, -2, -D, W, FL, D, 'stone'); pb.box(-W + 0.02, FL - 0.02, -D, W - 0.02, FL, D, 'tile', { ns: 1, lod: 1 }); const c = 0xefe6d2, o = (out) => ({ mi: 'inner', out, c });
    pb.wall('x', D - 0.2, -W, W, FL, H, 0.4, 'plaster', [{ p: 0, w: 2, y0: 0, y1: 3 }], o('+z')); pb.wall('x', -D + 0.2, -W, W, FL, H, 0.4, 'plaster', [{ p: 3.6, w: 1.1, y0: 0, y1: 2.2 }], o('-z')); pb.door('x', -D + 0.2, 3.6, FL, 1.1, 2.2, { ext: 1 });
    for (const s of [-1, 1]) pb.wall('z', s * (W - 0.2), -D + 0.4, D - 0.4, FL, H, 0.4, 'plaster', [-6.5, -2.2, 2.2, 6.5].map((p) => ({ p, w: 1.0, y0: 1.6, y1: 5, win: 1 })), o(s > 0 ? '+x' : '-x'));
    pb.gable(-W, -D, W, D, FL + H, 4.2, 'z', 'roof', { ov: 0.4, wall: 'plaster', cw: c });
    // zvonik (poln) z vhodom skozi
    pb.box(-2.6, FL + 3, D + 0.02, 2.6, 15, D + 5.2, 'plaster', { c }); pb.box(-2.6, -2, D, -1, FL + 3, D + 5.2, 'plaster', { c }); pb.box(1, -2, D, 2.6, FL + 3, D + 5.2, 'plaster', { c }); pb.box(-1, -2, D, 1, FL, D + 5.2, 'stone');
    pb.vis.push({ k: 'pyr', x: 0, z: D + 2.6, r: 3.1, y0: 15, y1: 22, m: 'roof', lod: 0 }); pb.boxes.push([-1.6, 15, D + 1, 1.6, 18, D + 4.2, 0, 0]);
    const a = pb.node(0, FL, 2, { room: 1 }), b = pb.node(0, FL, -7, { room: 1 }), s = pb.node(0, FL, D), so = pb.node(0, 0, D + 7, { out: 1 }), n = pb.node(3.6, FL, -D + 0.2, { door: 0 }), no = pb.node(3.6, 0, -D - 1.6, { out: 1 }); [[a, s], [s, so], [a, b], [b, n], [n, no]].forEach((e) => pb.link(...e));
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const z = -3.5 + i * 2.2; pb.box(sx * 1.2 + (sx < 0 ? -2.6 : 0), FL, z - 0.28, sx * 1.2 + (sx < 0 ? 0 : 2.6), FL + 0.5, z + 0.28, 'darkwood', { lod: 1 }); pb.box(sx * 1.2 + (sx < 0 ? -2.6 : 0), FL + 0.5, z + 0.2, sx * 1.2 + (sx < 0 ? 0 : 2.6), FL + 0.95, z + 0.28, 'darkwood', { lod: 1 }); }
    pb.box(-1.1, FL, -8.9, 1.1, FL + 1, -8.1, 'stone', { lod: 1 }); for (const [x, z] of [[-4, -7], [2, -6], [-2, -5.5], [0, 7.5], [-3.6, 8.3], [3.8, 8.3], [0, 0]]) pb.lootAt(x, FL, z); pb.size = [11, 20]; pb.topY = 22; return pb;
  },
  gas(pb) {
    const c = 0xe8e4da; plan(pb, { w: 9, d: 7, c, roof: { k: 'flat', ph: 0.5 }, floor: 'tile', lootA: 8, win: { w: 1.9, y0: 0.8, y1: 2.4, gap: 2.8 }, floors: [{ rooms: [['a', -4.5, -1.2, 4.5, 3.5, 'shop'], ['b', -4.5, -3.5, 4.5, -1.2, 'store']], doors: [['a', 'S', 0.5, 1.5], ['a', 'b', 0.3], ['b', 'E', 0.5]], nowin: ['bN'] }] });
    pb.box(-6, 4.6, 6, 6, 5.1, 14, 'red', { mi: 'white', c: 0xc23a2c }); for (const x of [-4.5, 4.5]) pb.box(x - 0.2, -1, 9.8, x + 0.2, 4.6, 10.2, 'white'); for (const x of [-2, 2]) { pb.box(x - 1.2, -0.6, 9.5, x + 1.2, 0.15, 10.5, 'concrete'); pb.box(x - 0.35, 0.15, 9.7, x + 0.35, 1.75, 10.3, 'red'); }
    pb.lootAt(0, 0, 10); pb.size = [12, 18]; return pb;
  },
  cabin(pb) { return plan(pb, { w: 6.4, d: 5.6, ext: 'wood', inn: 'wood', roof: { k: 'gable', m: 'roofd', h: 2 }, lootA: 9, floors: [{ rooms: [['a', -3.2, -2.8, 3.2, 2.8, 'bedS']], doors: [['a', 'S', 0.4]] }] }); },
  gtower(pb) { // stražni stolp
    const H = 5.4; for (const x of [-1.9, 1.7]) for (const z of [-1.9, 1.7]) pb.box(x, -1, z, x + 0.2, H + 2.9, z + 0.2, 'wood'); pb.box(-2, H - 0.2, -2, 2, H, 2, 'wood');
    pb.box(-2, H, -2, 2, H + 1, -1.85, 'wood'); pb.box(-2, H, -1.85, -1.85, H + 1, 2, 'wood'); pb.box(1.85, H, -1.85, 2, H + 1, 2, 'wood'); pb.box(-2, H, 1.85, 0.4, H + 1, 2, 'wood');
    pb.gable(-2, -2, 2, 2, H + 2.7, 0.9, 'x', 'corr', { ov: 0.4, wall: 'wood' }); pb.stairs(0.45, 2, '-z', 0, { h: H, n: 21, m: 'wood', w: 1.4, ext: 1 });
    const b = pb.node(1.15, 0, 2 + 21 * RUN + 0.7, { out: 1 }), t = pb.node(1.15, H, 1.3), a = pb.node(-0.3, H, 0, { room: 1 }); pb.link(b, t); pb.link(t, a); pb.lootAt(-1, H, -1); pb.lootAt(0.6, H, -1.1); pb.size = [4, 4]; pb.topY = H + 3.6; pb.big = true; return pb;
  },
  container(pb) { const c = [0xa34a32, 0x35618a, 0x4f7a4a, 0xc08a2c, 0x8f8f8a, 0x7a3560][pb.variant % 6]; pb.box(-6.1, -0.4, -1.22, 6.1, 2.6, 1.22, 'corr', { c }); pb.size = [12.2, 2.44]; pb.topY = 2.6; return pb; },
  containerO(pb) { const c = [0xa34a32, 0x35618a, 0x4f7a4a][pb.variant % 3]; pb.box(-6.1, -0.4, -1.22, 6.1, 0.12, 1.22, 'wood', { c: 0x7a6a50 }); pb.box(-6.1, 0.12, -1.22, 6.1, 2.6, -1.12, 'corr', { c }); pb.box(-6.1, 0.12, 1.12, 6.1, 2.6, 1.22, 'corr', { c }); pb.box(-6.1, 2.5, -1.12, 6.1, 2.6, 1.12, 'corr', { c }); if (pb.variant & 1) pb.box(-6.1, 0.12, -1.12, -6.0, 2.5, 1.12, 'corr', { c }); for (const x of [-4, -1.2, 1.5, 4.2]) pb.lootAt(x, 0.12, pb.r.range(-0.5, 0.5)); const a = pb.node(0, 0.12, 0, { room: 1 }), o = pb.node(7.4, 0, 0, { out: 1 }); pb.link(a, o); pb.size = [12.2, 2.44]; pb.topY = 2.6; return pb; },
  crane(pb) { const H = 22; for (const x of [-7, 7]) for (const z of [-4, 4]) pb.box(x - 0.5, -1, z - 0.5, x + 0.5, H, z + 0.5, 'yellow'); for (const z of [-4, 4]) pb.box(-7, H - 5, z - 0.35, 7, H - 4.2, z + 0.35, 'yellow'); for (const x of [-7, 7]) pb.box(x - 0.35, H - 5, -4, x + 0.35, H - 4.2, 4, 'yellow'); pb.box(-14, H, -1.4, 30, H + 1.6, 1.4, 'yellow'); pb.box(-9, H + 1.6, -2.4, -3, H + 4.6, 2.4, 'metal'); pb.box(14, H - 9, -0.05, 14.1, H, 0.05, 'dark', { ns: 1 }); pb.box(12, H - 9.6, -1, 16, H - 9, 1, 'dark'); pb.size = [15, 9]; pb.topY = H + 4; return pb; },
  silo(pb) { pb.cyl(0, 0, 2.6, 2.6, -1, 11, 'metal', { seg: 14, c: 0xb4b9ba }); pb.cyl(0, 0, 2.7, 0.3, 11, 12.8, 'metal', { seg: 14 }); pb.size = [5.2, 5.2]; pb.topY = 12.8; return pb; },
  tank(pb) { pb.cyl(0, 0, 6, 6, -1, 7, 'white', { seg: 20, c: 0xdad8d0 }); pb.cyl(0, 0, 6.1, 0.5, 7, 8.2, 'metal', { seg: 20 }); pb.size = [12, 12]; pb.topY = 8.2; return pb; },
  cooling(pb) { const prof = [[0, 17], [8, 14.6], [18, 12], [28, 10.8], [36, 11.2], [42, 12]]; for (let i = 0; i < prof.length - 1; i++) pb.vis.push({ k: 'cyl', x: 0, z: 0, r0: prof[i][1], r1: prof[i + 1][1], y0: prof[i][0] - (i ? 0 : 1), y1: prof[i + 1][0], m: 'concrete', seg: 28, lod: 0, open: 1, c: i === 4 ? 0xb8493a : 0xc9c7bf }); pb.cyls.push([0, 0, 15.8, -1, 8, MI.concrete], [0, 0, 13, 8, 18, MI.concrete], [0, 0, 11.4, 18, 42, MI.concrete]); pb.size = [32, 32]; pb.topY = 42; return pb; },
  chimney(pb) { pb.cyl(0, 0, 2.4, 1.6, -1, 46, 'concrete', { seg: 14 }); pb.cyl(0, 0, 1.75, 1.7, 40, 43, 'red', { seg: 14, ns: 1 }); pb.size = [5, 5]; pb.topY = 46; return pb; },
  trafo(pb) { pb.box(-1.6, -0.5, -1.1, 1.6, 2.2, 1.1, 'metal', { c: 0x74806f }); for (const x of [-1, 0, 1]) pb.cyl(x, 0, 0.16, 0.1, 2.2, 3.4, 'rust', { seg: 6, ns: 1 }); pb.size = [3.2, 2.2]; return pb; },
  wire6(pb) { pb.box(-3, 0, -0.03, 3, 2.3, 0.03, 'metal', { see: 1, nv: 1 }); pb.vis.push({ k: 'wire', x0: -3, x1: 3, y0: 0, y1: 2.3, m: 'metal', lod: 0 }); for (const x of [-3, 0]) pb.box(x - 0.05, -0.8, -0.05, x + 0.05, 2.5, 0.05, 'metal', { ns: 1 }); pb.size = [6, 0.2]; pb.thin = 1; return pb; },
  wallc6(pb) { pb.box(-3, -1, -0.15, 3, 2.6, 0.15, 'concrete'); pb.box(-3.05, -1, -0.22, -2.75, 2.75, 0.22, 'concrete'); pb.size = [6, 0.4]; pb.thin = 1; return pb; },
  fence4(pb) { for (const y of [0.45, 0.95]) pb.box(-2, y - 0.07, -0.04, 2, y + 0.07, 0.04, 'wood', { ns: 1 }); for (const x of [-2, 0]) pb.box(x - 0.07, -0.6, -0.07, x + 0.07, 1.15, 0.07, 'wood', { ns: 1 }); pb.box(-2, 0, -0.05, 2, 1.05, 0.05, 'wood', { nv: 1, see: 1 }); pb.size = [4, 0.2]; pb.thin = 1; return pb; },
  hedge4(pb) { const C = [0x7c9a4e, 0x8aa85c, 0x6f8e46, 0x90ad60, 0x7e9c52]; for (let i = 0; i < 5; i++) { const x = -2 + i * 0.8, h = 1.0 + ((i * 7) % 4) * 0.05, e = 0.27 + ((i * 3) % 3) * 0.03; pb.box(x, -0.4, -e, x + 0.8, h, e, 'hay', { ns: 1, c: C[i] }); } pb.box(-2, -0.5, -0.4, 2, 1.25, 0.4, 'green', { nv: 1 }); pb.size = [4, 0.8]; pb.thin = 1; return pb; },
  sandbag(pb) { for (let r = 0; r < 3; r++) pb.box(-1.5 + r * 0.08, r * 0.36 - (r ? 0 : 0.3), -0.38 + r * 0.05, 1.5 - r * 0.08, (r + 1) * 0.36, 0.38 - r * 0.05, 'sand'); pb.size = [3, 0.8]; pb.thin = 1; return pb; },
  barrier(pb) { pb.box(-1.2, -0.3, -0.3, 1.2, 0.35, 0.3, 'concrete'); pb.box(-1.2, 0.35, -0.13, 1.2, 0.95, 0.13, 'concrete'); pb.size = [2.4, 0.6]; pb.thin = 1; return pb; },
  crate(pb) { const s = [1.0, 1.3, 1.7][pb.variant % 3] / 2; pb.box(-s, -0.3, -s, s, s * 2, s, 'wood'); pb.size = [s * 2, s * 2]; pb.thin = 1; return pb; },
  crates(pb) { pb.box(-1.4, -0.3, -0.7, 0, 1.4, 0.7, 'wood'); pb.box(0.05, -0.3, -0.6, 1.25, 1.2, 0.6, 'wood', { c: 0x94713f }); pb.box(-0.9, 1.4, -0.5, 0.1, 2.4, 0.5, 'wood', { c: 0x7d5a30 }); pb.size = [2.8, 1.4]; pb.thin = 1; return pb; },
  pallets(pb) { pb.box(-0.6, -0.2, -0.5, 0.6, 0.9, 0.5, 'wood', { c: 0xa9875a }); pb.size = [1.2, 1]; pb.thin = 1; return pb; },
  barrels(pb) { const c = [0x3b6388, 0xb23a2e, 0x55703f][pb.variant % 3]; pb.cyl(0, 0, 0.3, 0.3, -0.2, 0.95, 'metal', { c }); pb.cyl(0.68, 0.1, 0.3, 0.3, -0.2, 0.95, 'metal', { c }); if (pb.variant & 1) pb.cyl(0.3, 0.62, 0.3, 0.3, -0.2, 0.95, 'metal', { c: 0x8a5236 }); pb.size = [1.3, 1]; pb.thin = 1; return pb; },
  hay(pb) { pb.hcyl(-0.7, 0.7, 0.65, 0, 0.75, 'hay'); pb.size = [1.4, 1.5]; pb.thin = 1; return pb; },
  wreck(pb) { const c = [0x7d4a35, 0x5c6a70, 0x86815a, 0x4d5a48][pb.variant % 4], f = { c, far: 1 }; pb.vis.push({ k: 'veh', v: pb.variant % 4 === 3 ? 'jeep' : 'sedan', c, lod: 0 }); pb.box(-2.1, 0.28, -0.88, 2.1, 0.95, 0.88, 'metal', f); pb.box(-1.3, 0.95, -0.78, 1.0, 1.5, 0.78, 'dark', { c: 0x34393b, far: 1 }); pb.box(-1.25, 1.5, -0.76, 0.95, 1.56, 0.76, 'metal', f); for (const x of [-1.35, 1.35]) for (const z of [-0.8, 0.8]) pb.box(x - 0.33, -0.1, z - 0.12, x + 0.33, 0.55, z + 0.12, 'rubber', { ns: 1, far: 1 }); pb.size = [4.2, 1.8]; pb.thin = 1; return pb; },
  truckw(pb) { pb.box(-3.6, 0.6, -1.2, 1.4, 3.1, 1.2, 'fabric', { c: 0x65704c }); pb.box(1.6, 0.5, -1.15, 3.6, 2.5, 1.15, 'green'); pb.box(-3.6, 0.35, -1, 3.6, 0.6, 1, 'dark'); for (const x of [-2.6, -1.5, 2.5]) for (const z of [-1, 1]) pb.box(x - 0.48, -0.1, z - 0.15, x + 0.48, 0.86, z + 0.15, 'rubber', { ns: 1 }); pb.size = [7.2, 2.4]; pb.thin = 1; return pb; },
  lamp(pb) { pb.cyl(0, 0, 0.09, 0.06, -0.4, 5.6, 'metal', { seg: 6, c: 0x4c5254 }); pb.box(-0.06, 5.5, -0.06, 0.06, 5.62, 1.3, 'metal', { ns: 1, c: 0x4c5254 }); pb.box(-0.14, 5.4, 0.9, 0.14, 5.5, 1.35, 'glow', { ns: 1 }); pb.size = [0.3, 0.3]; pb.thin = 1; return pb; },
  pylon(pb) { for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) pb.vis.push({ k: 'beam', a: [x, -1, z], b: [x * 0.2, 24, z * 0.2], w: 0.22, m: 'metal', lod: 0 }); pb.box(-5, 18, -0.15, 5, 18.35, 0.15, 'metal', { ns: 1 }); pb.box(-3.6, 21.5, -0.15, 3.6, 21.8, 0.15, 'metal', { ns: 1 }); pb.cyls.push([-1.5, -1.5, 0.25, -1, 4, MI.metal], [1.5, -1.5, 0.25, -1, 4, MI.metal], [-1.5, 1.5, 0.25, -1, 4, MI.metal], [1.5, 1.5, 0.25, -1, 4, MI.metal]); pb.size = [3.2, 3.2]; pb.topY = 24; pb.thin = 1; return pb; },
  mast(pb) { for (const [x, z] of [[-1, -1], [1, -1], [0, 1.2]]) pb.vis.push({ k: 'beam', a: [x, -1, z], b: [x * 0.3, 38, z * 0.3], w: 0.2, m: 'red', lod: 0 }); for (let y = 4; y < 38; y += 5) { const s = 1 - (y / 38) * 0.7; pb.box(-s, y, -s, s, y + 0.12, s, 'white', { ns: 1 }); } pb.box(-1.2, 30, -0.3, 1.2, 32.4, 0.3, 'white', { ns: 1 }); pb.cyls.push([0, 0, 1.2, -1, 36, MI.metal]); pb.size = [2.4, 2.4]; pb.topY = 38; pb.thin = 1; return pb; },
  radar(pb) { pb.box(-3, -1, -3, 3, 4, 3, 'concrete'); pb.vis.push({ k: 'dome', x: 0, z: 0, r: 4.2, y: 6.2, m: 'white', lod: 0 }); pb.cyls.push([0, 0, 3.9, 4, 10, MI.white]); pb.size = [6, 6]; pb.topY = 10.4; return pb; },
  tent(pb) { const c = [0x66713f, 0x8a7a4a, 0x4a6272][pb.variant % 3], W = pb.variant >= 3 ? 3.4 : 2.1, D = pb.variant >= 3 ? 5 : 2.4, H = pb.variant >= 3 ? 3.2 : 2.5; pb.vis.push({ k: 'tent', W, D, H, m: 'fabric', c, lod: 0 }); for (let i = 0; i < 4; i++) { const y0 = (H * i) / 6, x = W * (1 - i / 6); pb.boxes.push([x - W / 5, y0, -D, x, y0 + H / 6 + 0.02, D, MI.fabric, 0], [-x, y0, -D, -x + W / 5, y0 + H / 6 + 0.02, D, MI.fabric, 0]); } pb.lootAt(0, 0.02, 0); if (W > 3) { pb.lootAt(0.8, 0.02, 2.4); pb.lootAt(-0.8, 0.02, -2.6); } const a = pb.node(0, 0, 0, { room: 1 }), o = pb.node(0, 0, D + 1.4, { out: 1 }); pb.link(a, o); pb.size = [W * 2, D * 2]; pb.topY = H; return pb; },
  well(pb) { pb.cyl(0, 0, 1.0, 1.0, -0.5, 0.9, 'stone', { seg: 12 }); for (const x of [-0.95, 0.95]) pb.box(x - 0.07, 0, -0.07, x + 0.07, 2.3, 0.07, 'wood', { ns: 1 }); pb.vis.push({ k: 'gable', x0: -1.1, x1: 1.1, z0: -0.7, z1: 0.7, y: 2.2, h: 0.6, axis: 'x', m: 'roofd', ov: 0.2, wall: 'wood', lod: 0 }); pb.size = [2, 2]; pb.thin = 1; return pb; },
  bench(pb) { pb.box(-0.9, 0.38, -0.22, 0.9, 0.46, 0.22, 'wood'); pb.box(-0.9, 0.46, -0.24, 0.9, 0.95, -0.17, 'wood', { ns: 1 }); for (const x of [-0.7, 0.7]) pb.box(x - 0.05, -0.2, -0.2, x + 0.05, 0.38, 0.2, 'metal', { ns: 1 }); pb.size = [1.8, 0.5]; pb.thin = 1; return pb; },
  fountain(pb) { pb.cyl(0, 0, 3.2, 3.2, -0.5, 0.6, 'stone', { seg: 18 }); pb.cyl(0, 0, 0.5, 0.35, 0.6, 2.4, 'stone', { seg: 10 }); pb.cyl(0, 0, 1.2, 1.3, 2.2, 2.5, 'stone', { seg: 12, ns: 1 }); pb.size = [6.4, 6.4]; pb.thin = 1; return pb; },
  pier(pb) { pb.box(-10, -0.4, -2.2, 10, 0, 2.2, 'wood', { c: 0x8b7452 }); for (const x of [-8, -2.6, 2.6, 8]) for (const z of [-1.9, 1.9]) pb.box(x - 0.2, -9, z - 0.2, x + 0.2, 0.7, z + 0.2, 'darkwood'); pb.size = [20, 4.4]; pb.deck = 1; return pb; },
  quay(pb) { pb.box(-15, -9, -3, 15, 0, 3, 'concrete'); for (const x of [-10, 0, 10]) pb.box(x - 0.2, 0, 2.2, x + 0.2, 0.6, 2.6, 'yellow'); pb.size = [30, 6]; pb.deck = 1; return pb; },
  bridge(pb) { pb.box(-38, -1.1, -5, 38, 0, 5, 'asphalt', { c: 0x46484b }); { const o = { ns: 1, c: 0xb9b6aa }; for (let x = -39; x < 38; x += 12) pb.box(Math.max(x, -37.9), -0.02, -0.07, Math.min(x + 6, 37.9), 0.012, 0.07, 'white', o); for (const z of [-3.66, 3.66]) pb.box(-37.9, -0.02, z - 0.055, 37.9, 0.012, z + 0.055, 'white', o); } for (const z of [-4.9, 4.6]) { pb.box(-38, 0, z, 38, 0.9, z + 0.3, 'concrete'); } for (const x of [-20, 0, 20]) pb.box(x - 1.2, -14, -4, x + 1.2, -1.1, 4, 'concrete'); for (let x = -30; x <= 30; x += 12) for (const z of [-4.75, 4.75]) { const g = z > 0 ? 1 : -1; pb.box(x - 0.08, 0.9, z - 0.08, x + 0.08, 5.4, z + 0.08, 'metal', { c: 0x4c5254 }); pb.box(x - 0.05, 5.4, g > 0 ? z - 1.3 : z - 0.05, x + 0.05, 5.5, g > 0 ? z + 0.05 : z + 1.3, 'metal', { ns: 1, c: 0x4c5254 }); pb.box(x - 0.13, 5.31, g > 0 ? z - 1.32 : z + 0.9, x + 0.13, 5.4, g > 0 ? z - 0.9 : z + 1.32, 'glow', { ns: 1 }); } pb.size = [76, 10]; pb.deck = 1; return pb; },
  rwall(pb) { const h = [2.6, 1.4, 3.4][pb.variant % 3]; pb.box(-3, -1, -0.3, -0.6, h, 0.3, 'stone'); pb.box(-0.6, -1, -0.3, 1, h * 0.45, 0.3, 'stone'); pb.box(1, -1, -0.3, 3, h * 0.8, 0.3, 'stone'); pb.lootAt(0, 0.02, 1.1); pb.size = [6, 0.6]; pb.thin = 1; return pb; },
  rubble(pb) { for (let i = 0; i < 5; i++) { const x = pb.r.range(-1.3, 1.3), z = pb.r.range(-1, 1), s = pb.r.range(0.3, 0.7); pb.box(x - s, -0.4, z - s * 0.8, x + s, s * 0.9, z + s * 0.8, 'stone'); } pb.size = [3.4, 2.8]; pb.thin = 1; return pb; },
  logs(pb) { for (let i = 0; i < 3; i++) pb.vis.push({ k: 'hcyl', x0: -2.6, x1: 2.6, y: 0.35, z: (i - 1) * 0.74, r: 0.36, m: 'barkM', c: 0x7a624a, seg: 12, lod: 0, ax: 'x' }); for (let i = 0; i < 2; i++) pb.vis.push({ k: 'hcyl', x0: -2.6, x1: 2.6, y: 0.98, z: (i - 0.5) * 0.74, r: 0.36, m: 'barkM', c: 0x7a624a, seg: 12, lod: 0, ax: 'x' }); pb.boxes.push([-2.6, -0.3, -1.1, 2.6, 0.7, 1.1, MI.darkwood, 0], [-2.6, 0.7, -0.72, 2.6, 1.32, 0.72, MI.darkwood, 0]); pb.size = [5.2, 2.2]; pb.thin = 1; return pb; },
  sawmill(pb) { pb.big = true; const W = 9, D = 5.5, H = 4.4; pb.box(-W, -2, -D, W, FL, D, 'concrete'); for (const x of [-W + 0.2, -3, 3, W - 0.2]) for (const z of [-D + 0.2, D - 0.2]) pb.box(x - 0.15, FL, z - 0.15, x + 0.15, FL + H, z + 0.15, 'wood'); pb.wall('x', -D + 0.1, -W, W, FL, H, 0.2, 'wood', [{ p: 5, w: 1.4, y0: 0, y1: 2.3 }], {}); pb.gable(-W, -D, W, D, FL + H, 2.2, 'x', 'corr', { ov: 0.6, wall: 'wood', c: 0x7a5038 }); pb.box(-4, FL, -1, 2, FL + 0.95, 0.6, 'metal'); pb.box(-7.5, FL, -4, -5.5, FL + 1.4, -2, 'wood'); pb.box(5, FL, 0.5, 7.6, FL + 1.1, 2.6, 'wood'); const a = pb.node(0, FL, 3, { room: 1 }), o = pb.node(0, 0, D + 1.6, { out: 1 }); pb.link(a, o); for (const [x, z] of [[-6, 2], [-2, 3], [3.4, 3], [3.6, -2.5], [-3, -3], [7, -3]]) pb.lootAt(x, FL, z); pb.size = [18, 11]; pb.topY = FL + H + 2.2; return pb; },
  excav(pb) { pb.box(-2, 0, -1.5, 2, 1, -0.9, 'dark'); pb.box(-2, 0, 0.9, 2, 1, 1.5, 'dark'); pb.box(-1.8, 1, -1.3, 1.8, 2.3, 1.3, 'yellow'); pb.box(0.3, 2.3, -1.2, 1.7, 3.4, 0, 'dark'); pb.vis.push({ k: 'beam', a: [1.6, 2, 0.6], b: [5, 5, 0.6], w: 0.5, m: 'yellow', lod: 0 }, { k: 'beam', a: [5, 5, 0.6], b: [6.6, 1.2, 0.6], w: 0.4, m: 'yellow', lod: 0 }); pb.box(6, 0.1, 0, 7.2, 1.2, 1.2, 'metal'); pb.size = [4, 3]; pb.thin = 1; return pb; },
  planew(pb) { // razbito/parkirano letalo
    pb.hcyl(-7, 6, 1.9, 0, 1.1, 'white', { c: 0xe4e6e6, seg: 14 }); pb.box(-1.6, 1.5, -9, 1, 1.75, 9, 'white', { c: 0xd2d6d6 }); pb.box(-6.8, 2.4, -3, -5.6, 2.6, 3, 'white', { c: 0xd2d6d6 }); pb.box(-7, 2.4, -0.12, -5.4, 5, 0.12, 'red', { ns: 1 }); pb.vis.push({ k: 'dome', x: 6, z: 0, r: 1.1, y: 1.9, m: 'dark', lod: 0 }); for (const z of [-3.4, 3.4]) pb.hcyl(-0.6, 2, 1.45, z, 0.45, 'dark'); for (const [x, z] of [[4.4, 0], [-0.6, -1.8], [-0.6, 1.8]]) pb.box(x - 0.3, -0.2, z - 0.12, x + 0.3, 0.9, z + 0.12, 'rubber', { ns: 1 }); pb.size = [14, 3]; pb.thin = 1; return pb; },
  hull(pb) { pb.box(-3, 0.2, -1.1, 2.4, 1.15, 1.1, 'wood', { c: 0x3b6a80 }); pb.box(2.4, 0.4, -0.6, 3.6, 1.2, 0.6, 'wood', { c: 0x3b6a80 }); pb.box(-2.6, 1.15, -0.8, -0.6, 2.4, 0.8, 'white'); pb.box(-2, -0.4, -0.3, 2, 0.2, 0.3, 'darkwood'); pb.size = [6.6, 2.2]; pb.thin = 1; return pb; },
  windmill(pb) { pb.cyl(0, 0, 0.5, 0.25, -1, 14, 'white', { seg: 8 }); pb.size = [1, 1]; pb.topY = 14; pb.thin = 1; return pb; },
  sign(pb) { pb.box(-0.05, -0.4, -0.05, 0.05, 2.4, 0.05, 'metal', { ns: 1 }); pb.box(-0.9, 1.6, 0.05, 0.9, 2.3, 0.09, 'white', { ns: 1, c: 0x2c6b4a }); pb.cyls.push([0, 0, 0.1, 0, 2.4, MI.metal]); pb.size = [0.2, 0.2]; pb.thin = 1; return pb; },
  // ---- drobnarije za polnejši svet: podeželje, vrtovi, ulice, luka, letališče (vse se riše v skupinah)
  kozolec(pb) { const v = pb.variant % 3; for (const x of [-4.4, -1.47, 1.47, 4.4]) pb.box(x - 0.11, -0.7, -0.11, x + 0.11, 3.95, 0.11, 'darkwood'); for (let y = 0.7; y < 3.8; y += 0.5) pb.box(-4.5, y - 0.035, -0.045, 4.5, y + 0.035, 0.045, 'wood', { ns: 1, c: 0x8f7450 }); pb.box(-4.4, 0.55, -0.07, 4.4, 3.8, 0.07, 'wood', { nv: 1, see: 1 });
    if (v !== 1) for (const [a, b, h] of v ? [[-4.25, -1.6, 3.4]] : [[-1.35, 1.35, 3.5], [1.6, 4.25, 2.6]]) pb.box(a, 0.62, -0.24, b, h, 0.24, 'hay', { c: 0xb99c4e }); pb.gable(-4.8, -0.62, 4.8, 0.62, 3.95, 0.7, 'x', 'roofd', { ov: 0.34, wall: 'wood' }); pb.size = [9.6, 1.4]; pb.topY = 4.7; pb.thin = 1; return pb; },
  toplar(pb) { const W = 4.6, D = 2.7; for (const x of [-W, 0, W]) for (const z of [-D, D]) pb.box(x - 0.14, -0.8, z - 0.14, x + 0.14, 3.6, z + 0.14, 'darkwood'); for (const z of [-D, D]) { for (let y = 0.8; y < 3.4; y += 0.52) pb.box(-W, y - 0.04, z - 0.05, W, y + 0.04, z + 0.05, 'wood', { ns: 1, c: 0x8f7450 }); pb.box(-W, 0.6, z - 0.07, W, 3.4, z + 0.07, 'wood', { nv: 1, see: 1 }); } pb.box(-W - 0.1, 3.5, -D - 0.1, W + 0.1, 3.66, D + 0.1, 'wood', { c: 0x7c6140 }); pb.box(-W + 0.4, 3.66, -1.5, W - 0.4, 4.7, 1.5, 'hay', { ns: 1 }); pb.gable(-W - 0.3, -D - 0.2, W + 0.3, D + 0.2, 3.66, 2.3, 'x', 'roofd', { ov: 0.6, wall: 'wood' }); pb.box(-3.9, -0.2, -1.6, -2.5, 0.75, -0.4, 'hay'); pb.box(-3.8, 0.75, -1.5, -2.6, 1.5, -0.5, 'hay', { c: 0xc4a045 }); pb.lootAt(1.2, 0.03, 0.3); pb.lootAt(-1.4, 0.03, 0.9); pb.size = [9.8, 6]; pb.topY = 6; pb.thin = 1; return pb; },
  cebelnjak(pb) { pb.box(-2, -0.6, -0.8, 2, 0.35, 0.8, 'stone'); pb.box(-1.95, 0.35, -0.75, 1.95, 2.25, 0.72, 'wood', { c: 0x7a5a38 }); const C = [0xd9a441, 0x3f78a8, 0xb8483a, 0x5f8f4e, 0xe3d9bd, 0xc9763a, 0x6f5a8c]; for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const x = -1.82 + i * 0.52; pb.box(x, 0.45 + r * 0.57, 0.72, x + 0.47, 0.93 + r * 0.57, 0.78, 'trim', { ns: 1, c: C[(i * 3 + r * 2 + pb.variant) % 7] }); pb.box(x + 0.08, 0.5 + r * 0.57, 0.78, x + 0.39, 0.54 + r * 0.57, 0.84, 'dark', { ns: 1, lod: 1 }); } pb.gable(-2.15, -1, 2.15, 1.05, 2.25, 0.85, 'x', 'roof', { ov: 0.3, wall: 'wood' }); pb.size = [4.4, 2.2]; pb.topY = 3.1; pb.thin = 1; return pb; },
  kapelica(pb) { pb.box(-0.85, -0.7, -0.85, 0.85, 0.3, 0.85, 'stone'); pb.box(-0.7, 0.3, -0.7, 0.7, 1.1, 0.7, 'white'); pb.box(-0.7, 1.1, -0.7, -0.42, 2.5, 0.7, 'white'); pb.box(0.42, 1.1, -0.7, 0.7, 2.5, 0.7, 'white'); pb.box(-0.42, 1.1, -0.7, 0.42, 2.5, -0.1, 'white', { c: 0x7f9fb5 }); pb.box(-0.42, 2.25, -0.1, 0.42, 2.5, 0.7, 'white'); pb.box(-0.16, 1.1, 0, 0.16, 1.75, 0.2, 'trim', { ns: 1, c: 0x8c6a3c }); for (const x of [-0.32, 0.32]) pb.box(x - 0.07, 1.1, 0.35, x + 0.07, 1.36, 0.5, 'hay', { ns: 1, lod: 1, c: [0xc0394a, 0xd9a441][x > 0 ? 1 : 0] }); pb.gable(-0.8, -0.8, 0.8, 0.8, 2.5, 0.85, 'z', 'roof', { ov: 0.22, wall: 'white' }); pb.box(-0.03, 3.35, 0.5, 0.03, 3.95, 0.56, 'dark', { ns: 1 }); pb.box(-0.17, 3.68, 0.5, 0.17, 3.74, 0.56, 'dark', { ns: 1 }); pb.size = [1.8, 1.8]; pb.topY = 3.4; pb.thin = 1; return pb; },
  haystack(pb) { for (const [x, y, z, a, b] of [[-0.8, 0, 0, 0.78, 0.5], [0.8, 0, 0, 0.78, 0.5], [-0.8, 0, 1.05, 0.78, 0.5], [0.8, 0, 1.05, 0.78, 0.5], [0, 0.72, 0.1, 0.8, 0.5], [0, 0.72, 1.12, 0.8, 0.5]]) if (y === 0 || pb.variant & 1) pb.box(x - a, y - (y ? 0 : 0.3), z - b - 0.52, x + a, y + 0.7, z + b - 0.52, 'hay', { c: y ? 0xd2b25a : undefined }); pb.size = [3.2, 2.2]; pb.thin = 1; return pb; },
  tractor(pb) { const c = [0xb5352a, 0x3c7a3f, 0x2f62a0][pb.variant % 3]; pb.box(-0.2, 0.75, -0.42, 1.9, 1.45, 0.42, 'metal', { c }); pb.box(1.9, 0.8, -0.36, 1.96, 1.4, 0.36, 'dark', { ns: 1 }); pb.box(-1.5, 0.65, -0.55, -0.2, 1.2, 0.55, 'metal', { c }); for (const z of [-0.62, 0.62]) { for (const x of [-1.45, -0.15]) pb.box(x - 0.04, 1.2, z - 0.04, x + 0.04, 2.45, z + 0.04, 'dark', { ns: 1 }); pb.box(-1.75, 1.2, z - 0.25, -0.3, 1.32, z + 0.25, 'metal', { ns: 1, c }); } pb.box(-1.6, 2.45, -0.75, -0.02, 2.55, 0.75, 'metal', { c }); pb.box(-1.4, 1.2, -0.6, -0.2, 2.45, 0.6, 'dark', { nv: 1, see: 1 }); pb.box(1, 1.45, -0.05, 1.1, 2.3, 0.05, 'dark', { ns: 1 });
    for (const s of [-1, 1]) { pb.vis.push({ k: 'hcyl', ax: 'z', x0: s * 0.62, x1: s * 1.02, y: 0.74, z: -1.05, r: 0.76, m: 'rubber', seg: 14, lod: 0 }, { k: 'hcyl', ax: 'z', x0: s * 0.6, x1: s * 1.04, y: 0.74, z: -1.05, r: 0.36, m: 'yellow', seg: 10, lod: 1 }, { k: 'hcyl', ax: 'z', x0: s * 0.5, x1: s * 0.78, y: 0.45, z: 1.45, r: 0.46, m: 'rubber', seg: 12, lod: 0 }, { k: 'hcyl', ax: 'z', x0: s * 0.48, x1: s * 0.8, y: 0.45, z: 1.45, r: 0.2, m: 'yellow', seg: 8, lod: 1 }); pb.boxes.push([-1.75, 0, Math.min(s * 0.62, s * 1.02), -0.35, 1.45, Math.max(s * 0.62, s * 1.02), MI.rubber, 0], [1.05, 0, Math.min(s * 0.5, s * 0.78), 1.85, 0.88, Math.max(s * 0.5, s * 0.78), MI.rubber, 0]); } pb.size = [3.9, 2.1]; pb.topY = 2.6; pb.thin = 1; return pb; },
  prikolica(pb) { pb.box(-2.2, 0.75, -1.05, 2.2, 0.95, 1.05, 'wood', { c: 0x76603f }); for (const z of [-1.05, 0.98]) pb.box(-2.2, 0.95, z, 2.2, 1.4, z + 0.07, 'wood', { c: 0x5d7a45 }); pb.box(-2.2, 0.95, -1, -2.13, 1.4, 1, 'wood', { c: 0x5d7a45 }); if (pb.variant & 1) { pb.box(-2, 0.95, -0.95, 1.9, 1.75, 0.95, 'hay'); pb.box(-1.2, 1.75, -0.8, 1, 2.4, 0.8, 'hay', { c: 0xc4a045 }); } pb.box(2.2, 0.6, -0.05, 3.3, 0.7, 0.05, 'dark', { ns: 1 }); for (const x of [-1.3, 1.3]) for (const s of [-1, 1]) pb.vis.push({ k: 'hcyl', ax: 'z', x0: s * 0.72, x1: s * 1.0, y: 0.4, z: x, r: 0.41, m: 'rubber', seg: 12, lod: 0 }); pb.boxes.push([-1.7, 0, -1, 1.7, 0.75, 1, MI.rubber, 0]); pb.size = [5, 2.2]; pb.thin = 1; return pb; },
  hlod(pb) { const L = 1.8 + (pb.variant % 3) * 0.7; pb.hcyl(-L, L, 0.26, 0, 0.3, 'barkM', { c: 0x6e5943, seg: 9 }); pb.box(L * 0.3, 0.4, -0.05, L * 0.3 + 0.1, 0.95, 0.05, 'barkM', { ns: 1, c: 0x6e5943 }); pb.size = [L * 2, 0.7]; pb.thin = 1; return pb; },
  stor(pb) { pb.cyl(0, 0, 0.36, 0.28, -0.3, 0.42, 'barkM', { c: 0x6a5540, seg: 9 }); pb.cyl(0, 0, 0.26, 0.26, 0.42, 0.435, 'wood', { ns: 1, c: 0xc9a573, seg: 9 }); pb.size = [0.7, 0.7]; pb.thin = 1; return pb; },
  piknik(pb) { pb.box(-0.95, 0.7, -0.4, 0.95, 0.77, 0.4, 'wood', { c: 0x8d6d45 }); for (const z of [-0.78, 0.78]) pb.box(-0.95, 0.42, z - 0.15, 0.95, 0.48, z + 0.15, 'wood', { c: 0x8d6d45 }); for (const x of [-0.7, 0.7]) { pb.box(x - 0.05, -0.2, -0.3, x + 0.05, 0.7, 0.3, 'wood', { ns: 1 }); pb.box(x - 0.045, 0.32, -0.85, x + 0.045, 0.42, 0.85, 'wood', { ns: 1 }); pb.box(x - 0.045, -0.2, -0.85, x + 0.045, 0.32, -0.75, 'wood', { ns: 1 }); pb.box(x - 0.045, -0.2, 0.75, x + 0.045, 0.32, 0.85, 'wood', { ns: 1 }); } pb.boxes.push([-0.95, 0, -0.4, 0.95, 0.7, 0.4, MI.wood, 0]); pb.size = [2, 1.9]; pb.thin = 1; return pb; },
  greda(pb) { const o = { ns: 1 }; pb.box(-1.7, -0.3, -0.75, 1.7, 0.14, 0.75, 'wood', { ...o, c: 0x6d5233 }); pb.box(-1.62, 0.1, -0.67, 1.62, 0.17, 0.67, 'sand', { ...o, c: 0x4a3524 }); const G = [0x5d8a3a, 0x86a346, 0x3f6b35]; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = -1.36 + i * 0.54, z = -0.42 + r * 0.42, h = 0.14 + ((i * 7 + r * 5 + pb.variant * 3) % 4) * 0.05 + (r === pb.variant % 3 ? 0.28 : 0), w = 0.12; pb.box(x - w, 0.16, z - w, x + w, 0.17 + h, z + w, 'hay', { ...o, lod: 1, c: G[(r + pb.variant) % 3] }); if (r === pb.variant % 3 && i % 2) pb.box(x - 0.05, 0.1 + h, z + w, x + 0.05, 0.2 + h, z + w + 0.06, 'trim', { ...o, lod: 1, c: 0xc8402f }); } pb.size = [3.4, 1.5]; pb.thin = 1; return pb; },
  roze(pb) { const C = [0xd04a5a, 0xe8c04a, 0xe9e4da, 0x9a62b0]; pb.box(-0.9, -0.3, -0.28, 0.9, 0.42, 0.28, 'concrete', { c: 0xa9a59a }); pb.box(-0.82, 0.42, -0.22, 0.82, 0.62, 0.22, 'hay', { ns: 1, c: 0x4f7a37 }); for (let i = 0; i < 7; i++) pb.box(-0.76 + i * 0.22, 0.58, -0.16 + (i % 3) * 0.11, -0.63 + i * 0.22, 0.72 + (i % 2) * 0.05, -0.05 + (i % 3) * 0.11, 'trim', { ns: 1, lod: 1, c: C[(i + pb.variant) % 4] }); pb.size = [1.8, 0.6]; pb.thin = 1; return pb; },
  perilo(pb) { const C = [0xe8e4d8, 0x9b3f3a, 0x4a6f94, 0xd9c27a, 0x6d8b62]; for (const x of [-2, 2]) { pb.cyl(x, 0, 0.045, 0.045, -0.4, 1.95, 'metal', { seg: 6 }); pb.box(x - 0.02, 1.9, -0.45, x + 0.02, 1.95, 0.45, 'metal', { ns: 1 }); } for (const z of [-0.4, 0.4]) pb.box(-2, 1.9, z - 0.008, 2, 1.915, z + 0.008, 'dark', { ns: 1 }); for (let i = 0; i < 6; i++) { const z = i % 2 ? 0.4 : -0.4, x = -1.6 + i * 0.56, w = 0.2 + ((i * 5 + pb.variant) % 3) * 0.07, h = 0.45 + ((i * 3 + pb.variant) % 3) * 0.18; pb.box(x - w, 1.9 - h, z - 0.012, x + w, 1.9, z + 0.012, 'fabric', { ns: 1, c: C[(i + pb.variant) % 5] }); } pb.size = [4.2, 1]; pb.thin = 1; return pb; },
  drva(pb) { pb.box(-1.3, -0.2, -0.32, 1.3, 1.15, 0.32, 'barkM', { c: 0x7d664a }); for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { const x = -1.12 + i * 0.32 + (r & 1) * 0.08, y = 0.12 + r * 0.29; pb.box(x - 0.12, y - 0.11, 0.32, x + 0.12, y + 0.12, 0.36, 'wood', { ns: 1, lod: 1, c: (i * 3 + r) % 3 ? 0xc6a272 : 0xa98556 }); } pb.box(-1.45, 1.15, -0.45, 1.45, 1.22, 0.5, 'corr', { c: 0x7d5a48 }); pb.size = [2.8, 0.9]; pb.thin = 1; return pb; },
  uta(pb) { pb.box(-0.45, -0.2, -0.55, 0.45, 0.6, 0.4, 'wood', { c: 0x8f5a3a }); pb.box(-0.17, 0, 0.4, 0.17, 0.45, 0.41, 'dark', { ns: 1 }); pb.gable(-0.5, -0.6, 0.5, 0.45, 0.6, 0.34, 'z', 'roofd', { ov: 0.12, wall: 'wood' }); pb.size = [1.1, 1.2]; pb.thin = 1; return pb; },
  trampolin(pb) { pb.cyl(0, 0, 1.65, 1.65, 0.62, 0.7, 'rubber', { seg: 16 }); pb.cyl(0, 0, 1.78, 1.78, 0.6, 0.72, 'blue', { seg: 16, ns: 1, open: 1 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; pb.box(Math.cos(a) * 1.6 - 0.03, -0.3, Math.sin(a) * 1.6 - 0.03, Math.cos(a) * 1.6 + 0.03, 0.62, Math.sin(a) * 1.6 + 0.03, 'metal', { ns: 1 }); } pb.size = [3.6, 3.6]; pb.thin = 1; return pb; },
  otok(pb) { const C = [0xd9b52a, 0x2f5f9e, 0x3d7a3f, 0x7a5638]; C.forEach((c, i) => { const x = -2.1 + i * 1.4; pb.box(x - 0.6, -0.1, -0.5, x + 0.6, 1.15, 0.5, 'metal', { c: 0x565b5a }); pb.box(x - 0.64, 1.15, -0.54, x + 0.64, 1.3, 0.54, 'metal', { c }); pb.box(x - 0.3, 0.55, 0.5, x + 0.3, 0.85, 0.515, 'trim', { ns: 1, lod: 1, c }); }); pb.size = [5.6, 1.2]; pb.thin = 1; return pb; },
  kos(pb) { pb.cyl(0, 0, 0.21, 0.24, -0.1, 0.8, 'metal', { seg: 8, c: 0x3f5f4a }); pb.cyl(0, 0, 0.26, 0.26, 0.8, 0.86, 'dark', { seg: 8, ns: 1 }); pb.size = [0.5, 0.5]; pb.thin = 1; return pb; },
  hidrant(pb) { pb.cyl(0, 0, 0.13, 0.12, -0.1, 0.62, 'red', { seg: 8 }); pb.cyl(0, 0, 0.16, 0.05, 0.62, 0.78, 'red', { seg: 8, ns: 1 }); pb.box(-0.21, 0.4, -0.06, 0.21, 0.52, 0.06, 'red', { ns: 1, c: 0x8f2a22 }); pb.size = [0.4, 0.4]; pb.thin = 1; return pb; },
  postaja(pb) { for (const x of [-1.75, 1.75]) pb.box(x - 0.05, -0.3, -0.72, x + 0.05, 2.4, -0.62, 'dark'); for (const x of [-1.75, 1.75]) pb.box(x - 0.03, 0.2, -0.62, x + 0.03, 2.2, 0.35, 'dark', { c: 0x49666f, see: 1 }); pb.box(-1.75, 0.25, -0.7, 1.75, 2.2, -0.66, 'dark', { c: 0x5a7a84, see: 1 }); pb.box(-1.95, 2.4, -0.85, 1.95, 2.52, 0.85, 'metal', { c: 0x3f7a55 }); pb.box(-1.3, 0.42, -0.55, 1.3, 0.48, -0.15, 'wood'); for (const x of [-1, 1]) pb.box(x - 0.04, 0, -0.45, x + 0.04, 0.42, -0.25, 'metal', { ns: 1 }); pb.cyl(2.5, 0.4, 0.04, 0.04, -0.3, 2.6, 'metal', { seg: 6 }); pb.box(2.22, 2.05, 0.36, 2.78, 2.6, 0.4, 'trim', { ns: 1, c: 0x2c62a5 }); pb.box(2.36, 2.2, 0.4, 2.64, 2.45, 0.415, 'trim', { ns: 1, lod: 1, c: 0xf0ece0 }); pb.size = [5.4, 1.8]; pb.topY = 2.6; pb.thin = 1; return pb; },
  stojalo(pb) { for (let i = 0; i < 5; i++) { const x = -1.2 + i * 0.6; pb.box(x - 0.025, -0.1, -0.3, x + 0.025, 0.75, -0.25, 'metal', { ns: 1 }); pb.box(x - 0.025, -0.1, 0.25, x + 0.025, 0.75, 0.3, 'metal', { ns: 1 }); pb.box(x - 0.025, 0.7, -0.3, x + 0.025, 0.75, 0.3, 'metal', { ns: 1 }); } for (const x of pb.variant & 1 ? [-0.9, 0.3] : [0.9]) { const c = [0xb5352a, 0x2f62a0, 0x3c7a3f][(pb.variant + (x > 0 ? 1 : 0)) % 3]; for (const z of [-0.5, 0.5]) pb.vis.push({ k: 'hcyl', ax: 'x', x0: x - 0.02, x1: x + 0.02, y: 0.33, z, r: 0.33, m: 'rubber', seg: 12, lod: 0 }); pb.box(x - 0.02, 0.55, -0.4, x + 0.02, 0.6, 0.42, 'metal', { ns: 1, c }); pb.box(x - 0.02, 0.33, -0.12, x + 0.02, 0.85, -0.07, 'metal', { ns: 1, c }); pb.box(x - 0.06, 0.85, -0.22, x + 0.06, 0.9, 0.02, 'dark', { ns: 1 }); pb.box(x - 0.24, 0.92, 0.36, x + 0.24, 0.95, 0.4, 'dark', { ns: 1 }); } pb.boxes.push([-1.25, 0, -0.3, 1.25, 0.72, 0.3, MI.metal, 1]); pb.size = [2.8, 1.7]; pb.thin = 1; return pb; },
  pingpong(pb) { pb.box(-1.37, 0.68, -0.76, 1.37, 0.76, 0.76, 'concrete', { c: 0x3f6f58 }); pb.box(-0.02, 0.76, -0.8, 0.02, 0.92, 0.8, 'metal', { ns: 1 }); pb.box(-1.37, 0.756, -0.02, 1.37, 0.766, 0.02, 'white', { ns: 1, lod: 1 }); for (const x of [-0.8, 0.8]) pb.box(x - 0.14, -0.2, -0.5, x + 0.14, 0.68, 0.5, 'concrete'); pb.size = [2.8, 1.6]; pb.thin = 1; return pb; },
  drevored(pb) { pb.box(-0.8, -0.2, -0.8, 0.8, 0.42, -0.62, 'concrete'); pb.box(-0.8, -0.2, 0.62, 0.8, 0.42, 0.8, 'concrete'); pb.box(-0.8, -0.2, -0.62, -0.62, 0.42, 0.62, 'concrete'); pb.box(0.62, -0.2, -0.62, 0.8, 0.42, 0.62, 'concrete'); pb.box(-0.62, -0.2, -0.62, 0.62, 0.32, 0.62, 'sand', { c: 0x57432c }); pb.size = [1.6, 1.6]; pb.thin = 1; return pb; },
  pano(pb) { for (const x of [-2, 2]) pb.box(x - 0.1, -0.6, -0.1, x + 0.1, 2.2, 0.1, 'metal', { c: 0x4c5254 }); const v = pb.variant % 4, S = [0x8fc0dd, 0xe7b45f, 0xb9d6e6, 0xd8e2cf][v], H = [0x4f8a4a, 0x8c3b2f, 0x2f6f95, 0x3f6f58][v]; pb.box(-2.6, 2.1, -0.14, 2.6, 4.6, 0.1, 'metal', { c: 0x5a6164 }); for (const z of [0.1]) { const o = { ns: 1 }; pb.box(-2.5, 2.2, z, 2.5, 4.5, z + 0.02, 'trim', { ...o, c: S }); pb.box(-2.5, 2.2, z, 2.5, 3, z + 0.03, 'trim', { ...o, c: H }); pb.box(-1.9, 3, z, -0.3, 3.5, z + 0.03, 'trim', { ...o, lod: 1, c: H }); pb.box(1, 3.55, z, 1.7, 4.2, z + 0.03, 'trim', { ...o, c: 0xf2d25a }); pb.box(-2.2, 2.35, z + 0.03, 0.8, 2.55, z + 0.045, 'trim', { ...o, lod: 1, c: 0xf0ece0 }); pb.box(-2.2, 2.65, z + 0.03, -0.4, 2.8, z + 0.045, 'trim', { ...o, lod: 1, c: 0xf0ece0 }); } pb.size = [5.2, 0.5]; pb.topY = 4.6; pb.thin = 1; return pb; },
  stozci(pb) { for (const [x, z] of [[-1.3, 0], [0, 0.25], [1.3, -0.1]]) { pb.box(x - 0.2, -0.05, z - 0.2, x + 0.2, 0.05, z + 0.2, 'rubber', { ns: 1 }); pb.vis.push({ k: 'cyl', x, z, r0: 0.15, r1: 0.03, y0: 0.05, y1: 0.7, m: 'orange', seg: 8, lod: 0, c: 0xd8602a }, { k: 'cyl', x, z, r0: 0.115, r1: 0.085, y0: 0.3, y1: 0.45, m: 'white', seg: 8, lod: 1 }); } pb.size = [3, 0.9]; pb.thin = 1; return pb; },
  kolut(pb) { const r = 0.8; pb.hcyl(-0.42, 0.42, r, 0, 0.42, 'rubber', { seg: 12 }); for (const x of [-0.5, 0.42]) pb.vis.push({ k: 'hcyl', x0: x, x1: x + 0.08, y: r, z: 0, r, m: 'wood', c: 0xa5834f, seg: 14, lod: 0, ax: 'x' }); pb.boxes.push([-0.5, 0, -0.68, 0.5, 1.5, 0.68, MI.wood, 0]); pb.size = [1.1, 1.7]; pb.thin = 1; return pb; },
  vilicar(pb) { const c = [0xd9a522, 0xc4602a][pb.variant % 2]; pb.box(-1.2, 0.35, -0.55, 0.7, 1.05, 0.55, 'metal', { c }); pb.box(-1.3, 0.35, -0.5, -0.9, 1.35, 0.5, 'dark'); pb.box(-0.5, 1.05, -0.3, 0, 1.2, 0.3, 'dark', { ns: 1 }); for (const x of [-0.95, 0.45]) for (const z of [-0.5, 0.44]) pb.box(x - 0.03, 1.05, z, x + 0.03, 2.1, z + 0.06, 'dark', { ns: 1 }); pb.box(-1, 2.1, -0.52, 0.52, 2.16, 0.52, 'dark'); for (const z of [-0.32, 0.26]) { pb.box(0.75, 0.05, z, 0.85, 2.3, z + 0.06, 'dark', { ns: 1 }); pb.box(0.85, 0.08, z - 0.03, 1.9, 0.13, z + 0.09, 'metal', { ns: 1 }); } pb.box(0.72, 0.05, -0.4, 0.88, 2.3, 0.4, 'dark', { nv: 1, see: 1 }); for (const x of [-0.8, 0.4]) for (const s of [-1, 1]) pb.vis.push({ k: 'hcyl', ax: 'z', x0: s * 0.38, x1: s * 0.6, y: 0.3, z: x, r: 0.31, m: 'rubber', seg: 10, lod: 0 }); pb.boxes.push([-1, 0, -0.55, 0.65, 0.35, 0.55, MI.rubber, 0]); pb.size = [3.2, 1.3]; pb.topY = 2.3; pb.thin = 1; return pb; },
  vozicki(pb) { const S = [0x7a3f35, 0x35506e, 0x5b5f3c, 0x3a3d40, 0xa08a55]; for (let k = 0; k < 2; k++) { const x0 = -2.9 + k * 3.1; pb.box(x0, 0.42, -0.7, x0 + 2.6, 0.52, 0.7, 'metal', { c: 0x8a9091 }); pb.box(x0 + 2.6, 0.4, -0.03, x0 + 3.1, 0.46, 0.03, 'dark', { ns: 1 }); for (const x of [x0 + 0.02, x0 + 2.54]) pb.box(x, 0.52, -0.7, x + 0.05, 1.35, 0.7, 'metal', { ns: 1, c: 0x8a9091 }); for (let i = 0; i < 5; i++) if ((i + pb.variant + k) % 4) pb.box(x0 + 0.15 + i * 0.47, 0.52, -0.55 + (i % 2) * 0.1, x0 + 0.55 + i * 0.47, 0.95 + ((i * 3 + k) % 3) * 0.12, 0.45, 'fabric', { ns: 1, c: S[(i + pb.variant + k) % 5] }); pb.boxes.push([x0, 0, -0.65, x0 + 2.6, 1, 0.65, MI.metal, 0]); for (const x of [x0 + 0.45, x0 + 2.15]) for (const s of [-1, 1]) pb.vis.push({ k: 'hcyl', ax: 'z', x0: s * 0.5, x1: s * 0.64, y: 0.2, z: x, r: 0.2, m: 'rubber', seg: 8, lod: 0 }); } pb.size = [6, 1.5]; pb.thin = 1; return pb; },
  stopnicke(pb) { for (const z of [-0.8, 0.8]) pb.vis.push({ k: 'beam', a: [-2.95, -0.02, z], b: [0.4, 2.44, z], w: 0.16, m: 'metal', lod: 0, c: 0xb9bfc0 }, { k: 'beam', a: [-2.3, 1.5, z], b: [0.4, 3.45, z], w: 0.05, m: 'yellow', lod: 0 }); const n = 9; for (let i = 0; i < n; i++) pb.box(-2.4 + i * 0.3, 0.6 + i * 0.22 - 0.04, -0.75, -2.1 + i * 0.3, 0.6 + i * 0.22 + 0.05, 0.75, 'metal', { c: 0x9aa1a3 }); pb.box(-3, -0.1, -0.75, -2.7, 0.2, 0.75, 'metal', { c: 0x9aa1a3 }); pb.box(-2.7, 0.1, -0.75, -2.4, 0.4, 0.75, 'metal', { c: 0x9aa1a3 }); pb.box(0.3, 2.45, -0.8, 1.7, 2.6, 0.8, 'metal', { c: 0x9aa1a3 }); pb.box(-2.1, 0.35, -0.7, 1.7, 0.6, 0.7, 'white', { c: 0xdfe2e2 }); for (const x of [0.4, 1.6]) for (const z of [-0.7, 0.62]) pb.box(x - 0.05, 0.6, z, x + 0.05, 2.45, z + 0.08, 'metal', { ns: 1 }); pb.boxes.push([0.45, 0.6, -0.6, 1.65, 2.4, 0.6, MI.metal, 0]); for (const z of [-0.8, 0.75]) { pb.box(0.3, 2.6, z, 1.7, 3.5, z + 0.05, 'metal', { see: 1, nv: 1 }); pb.box(0.3, 3.45, z, 1.7, 3.5, z + 0.05, 'yellow', { ns: 1 }); for (const x of [0.32, 1.62]) pb.box(x, 2.6, z, x + 0.05, 3.5, z + 0.05, 'yellow', { ns: 1 }); } for (const x of [-1.6, 1.1]) for (const s of [-1, 1]) pb.vis.push({ k: 'hcyl', ax: 'z', x0: s * 0.5, x1: s * 0.72, y: 0.3, z: x, r: 0.3, m: 'rubber', seg: 10, lod: 0 }); pb.size = [4.8, 1.7]; pb.topY = 3.5; pb.thin = 1; return pb; },
  vreca(pb) { pb.cyl(0, 0, 0.06, 0.05, -0.5, 6, 'white', { seg: 6 }); pb.vis.push({ k: 'beam', a: [0.1, 5.7, 0], b: [0.9, 5.6, 0.1], w: 0.36, m: 'orange', lod: 0, c: 0xd8602a }, { k: 'beam', a: [0.9, 5.6, 0.1], b: [1.6, 5.45, 0.2], w: 0.3, m: 'white', lod: 0 }, { k: 'beam', a: [1.6, 5.45, 0.2], b: [2.3, 5.25, 0.28], w: 0.24, m: 'orange', lod: 0, c: 0xd8602a }); pb.size = [0.4, 0.4]; pb.topY = 6; pb.thin = 1; return pb; },
  reflektor(pb) { pb.cyl(0, 0, 0.24, 0.13, -0.8, 13, 'metal', { seg: 8, c: 0x6b7274 }); pb.box(-1.3, 12.8, -0.1, 1.3, 13, 0.1, 'metal', { ns: 1 }); for (const x of [-1, -0.33, 0.33, 1]) { pb.box(x - 0.24, 13, 0, x + 0.24, 13.45, 0.16, 'dark', { ns: 1 }); pb.box(x - 0.2, 13.05, 0.16, x + 0.2, 13.4, 0.18, 'glow', { ns: 1 }); } pb.box(-0.5, -0.4, -0.5, 0.5, 0.35, 0.5, 'concrete'); pb.size = [1, 1]; pb.topY = 13.4; pb.thin = 1; return pb; },
  gstand(pb) { pb.box(-0.4, -1.5, -0.4, 0.4, 0, 0.4, 'concrete'); return pb; },
};
export const PREFAB_TYPES = Object.keys(P);

const cache = new Map();
export function getPrefab(type, variant = 0) {
  const key = type + ':' + variant; let p = cache.get(key); if (p) return p;
  const pb = new PB(type, variant); P[type](pb);
  p = { key, type, variant, boxes: pb.boxes, cyls: pb.cyls, vis: pb.vis, doors: pb.doors, loot: pb.loot, nodes: pb.nodes, edges: pb.edges, furn: pb.furn, size: pb.size || [1, 1], topY: pb.topY || 3, big: !!pb.big, thin: !!pb.thin, deck: !!pb.deck, wallLike: !!pb.wallLike };
  // obseg za izločanje
  let R = 0; for (const b of p.boxes) R = Math.max(R, Math.hypot(Math.max(Math.abs(b[0]), Math.abs(b[3])), Math.max(Math.abs(b[2]), Math.abs(b[5])))); for (const c of p.cyls) R = Math.max(R, Math.hypot(c[0], c[1]) + c[2]); p.R = R + 0.6;
  p.adj = p.nodes.map(() => []); for (const [a, b] of p.edges) { const A = p.nodes[a], B = p.nodes[b], d = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z); p.adj[a].push([b, d]); p.adj[b].push([a, d]); }
  cache.set(key, p); return p;
}
