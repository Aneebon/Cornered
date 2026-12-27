// The stage as the rules see it: collision, rays, sound loss and path finding.
import { MATERIALS, FLOORS, WALL_H } from './levels.js';
import { leafLine, LEAF, TALL } from './plan.js';

const MAT = [null]; for (const k in MATERIALS) MAT[MATERIALS[k].id] = { ...MATERIALS[k], name: k };
const FLOOR = [null]; for (const k in FLOORS) FLOOR[FLOORS[k].id] = { ...FLOORS[k], name: k };
export const MAX_LOSS = 26, DOOR_LOSS = { wood: 6, metal: 9 };

// Furniture that came with the later maps. h: height, t: thickness if it is only a screen, in: gap to the edge of its cell, thin: you can see and shoot through it.
const KIT = { bars: { h: WALL_H, t: 0.1, in: 0, mat: 'metal', thin: true }, bunk: { h: 1.62, mat: 'metal' }, lav: { h: 0.85, mat: 'metal', in: 0.22 }, mess: { h: 0.76, mat: 'metal', in: 0.08 }, bench: { h: 0.47, mat: 'wood', in: 0.14 }, turnstile: { h: 1.02, mat: 'metal', in: 0.12 }, car: { h: 3.02, mat: 'metal', in: 0.06 }, partition: { h: 1.38, t: 0.08, in: 0, mat: 'wood' }, desk: { h: 0.75, mat: 'wood', in: 0.08 }, server: { h: 2.05, mat: 'metal' }, sofa: { h: 0.78, mat: 'wood', in: 0.08 }, copier: { h: 1.08, mat: 'metal', in: 0.14 }, locker: { h: 1.92, mat: 'metal', in: 0.1 }, tall: { h: 2.86, mat: 'metal', in: 0.04 }, pallet: { h: 1.12, mat: 'wood', in: 0.03 } };
const LONG = { barrier: [0.77, 0.3], compressor: [0.77, 0.3], bed: [0.97, 0.42], office: [0.86, 0.36] };
export class World {
  constructor(def) {
    this.def = def; this.w = def.w; this.h = def.h;
    const n = def.w * def.h;
    this.solid = new Uint8Array(n).fill(MATERIALS[def.base].id);
    this.floor = new Uint8Array(n);
    this.nav = new Uint8Array(n);
    this.props = []; this.doors = [];
    const rect = ([x, y, w, h], f) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) f(j * this.w + i); };
    for (const m of def.mats) rect(m, i => { this.solid[i] = MATERIALS[m[4]].id; });
    this.look = new Array(n).fill(null); // how each room is finished: wall, floor and ceiling pictures
    for (const r of def.rooms) rect(r, i => { this.solid[i] = 0; this.floor[i] = FLOORS[r[4]].id; this.look[i] = r[5] || null; });
    for (const r of def.walls) rect(r, i => { this.solid[i] = MATERIALS[r[4]].id; this.floor[i] = 0; });
    for (let i = 0; i < n; i++) this.nav[i] = this.solid[i] ? 0 : 1;
    for (const p of def.props) this.addProp(p);
    // Ceiling lamps: where the tube is and which way it runs. They can be shot out.
    this.lamps = def.lamps.map(([x, z, c, i]) => { const t = this.at(x + 1.6, z) || this.at(x - 1.6, z); return { x, y: 2.72, z, c, i: i * 1.25, dx: t ? 0 : 1, dz: t ? 1 : 0 }; }); this.lampOut = new Uint8Array(this.lamps.length);
  }
  // The first working lamp along a line, within max.
  lampHit(o, d, max, r = 0.11) { let b = null; this.lamps.forEach((l, i) => { if (this.lampOut[i]) return; const h = segDist(o, d, max, { x: l.x - l.dx * 0.5, y: l.y, z: l.z - l.dz * 0.5 }, { x: l.x + l.dx * 0.5, y: l.y, z: l.z + l.dz * 0.5 }); if (h.dist < r && (!b || h.t < b.t)) b = { i, t: h.t }; }); return b; }
  // How bright it is at a point, from the lamps that still work.
  brightness(x, z) { let s = 0.04; this.lamps.forEach((l, i) => { if (this.lampOut[i]) return; const d2 = (l.x - x) ** 2 + (l.z - z) ** 2 + 2.3, f = 1 - d2 / 121; if (f > 0) s += l.i / (d2 + 0.7) * f * f * (this.clear(x, 1.2, z, l.x, l.y, l.z) ? 0.6 : 0.03); }); return s; }

  addProp([type, x, y, w = 1, d = 1, h, tex]) {
    const T = {
      crate: { r: 0.46, h: 1.02, mat: 'wood', tex: 'crate' }, stack: { r: 0.47, h: 2.05, mat: 'wood', tex: 'crate' },
      barrel: { r: 0.29, h: 0.92, mat: 'metal', tex: 'barrel' }, chest: { r: 0.33, h: 0.62, mat: 'metal', tex: 'metal' }, generator: { r: 0.37, h: 0.56, mat: 'metal', tex: 'metal' }, cart: { r: 0.31, x: 0.5, h: 0.77, mat: 'metal', tex: 'metal' }, pillar: { r: 0.4, h: WALL_H, mat: 'concrete', tex: 'concrete' },
    }[type];
    if (type === 'rails') { this.rails = [...(this.rails || []), [x, y, w, d]]; return; } // only to look at
    if (type === 'glass') { // one pane to a cell, so that each can be broken on its own
      for (let k = 0; k < Math.max(w, d); k++) { const i = x + (w > d ? k : 0), j = y + (w > d ? 0 : k), run = w > 1 || (w === d && (this.solid[y * this.w + x - 1] || this.solid[y * this.w + x + 1])); const p = { type, x0: run ? i : i + 0.47, x1: run ? i + 1 : i + 0.53, z0: run ? j + 0.47 : j, z1: run ? j + 0.53 : j + 1, y0: 0, y1: WALL_H, mat: 'glass', tex: 'glass', thin: true, run, cell: j * this.w + i }; this.props.push(p); (this.panes ||= []).push(p); this.nav[p.cell] = 0; } return; }
    const N = KIT[type]; if (N) { const run = w >= d, half = N.t ? N.t / 2 : null, cx = x + w / 2, cz = y + d / 2, hx = half && !run ? half : w / 2 - (N.in ?? 0.05), hz = half && run ? half : d / 2 - (N.in ?? 0.05); this.props.push({ type, x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0: 0, y1: N.h, mat: N.mat, tex: N.mat, thin: N.thin, run }); for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) this.nav[j * this.w + i] = 0; return; }
    const long = type === 'barrier' || type === 'compressor' || type === 'bed' || type === 'office', hx = T ? T.x || T.r : long ? (w > d ? LONG[type][0] : LONG[type][1]) : w / 2 - 0.05, hz = T ? T.r : long ? (d > w ? LONG[type][0] : LONG[type][1]) : d / 2 - 0.05, cx = x + w / 2, cz = y + d / 2;
    this.props.push({ type, x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0: 0, y1: T ? T.h : h, mat: T ? T.mat : tex, tex: T ? T.tex : tex });
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) this.nav[j * this.w + i] = 0;
  }

  at(x, z) { const i = Math.floor(x), j = Math.floor(z); return i < 0 || j < 0 || i >= this.w || j >= this.h ? 1 : this.solid[j * this.w + i]; }
  open(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h && this.nav[j * this.w + i] === 1; }
  surface(x, z) { return FLOOR[this.floor[Math.floor(z) * this.w + Math.floor(x)]] || FLOOR[1]; }

  // Walks the grid from a to b and calls visit(material, tEnter, tLeave) for each cell. Return true to stop.
  walk(ax, az, bx, bz, visit) {
    const dx = bx - ax, dz = bz - az;
    let i = Math.floor(ax), j = Math.floor(az);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const di = dx ? Math.abs(1 / dx) : Infinity, dj = dz ? Math.abs(1 / dz) : Infinity;
    let ti = dx ? (dx > 0 ? i + 1 - ax : ax - i) * di : Infinity, tj = dz ? (dz > 0 ? j + 1 - az : az - j) * dj : Infinity;
    let t = 0, side = 0;
    for (let k = 0; k < 200; k++) {
      const m = i < 0 || j < 0 || i >= this.w || j >= this.h ? 1 : this.solid[j * this.w + i];
      const next = Math.min(ti, tj, 1);
      if (visit(m, t, next, side, si, sj)) return true;
      if (next >= 1) return false;
      t = next;
      if (ti < tj) { i += si; ti += di; side = 0; } else { j += sj; tj += dj; side = 1; }
    }
    return false;
  }

  static slab(p, ax, ay, az, dx, dy, dz) {
    let t0 = 0, t1 = 1, ax0 = 0;
    const go = (a, d, lo, hi, k) => {
      if (Math.abs(d) < 1e-9) return a > lo && a < hi;
      let u = (lo - a) / d, v = (hi - a) / d; if (u > v) { const s = u; u = v; v = s; }
      if (u > t0) { t0 = u; ax0 = k; } if (v < t1) t1 = v; return t0 <= t1;
    };
    return go(ax, dx, p.x0, p.x1, 0) && go(ay, dy, p.y0, p.y1, 1) && go(az, dz, p.z0, p.z1, 2) ? { t: t0, axis: ax0 } : null;
  }

  // True when nothing solid lies between two points.
  clear(ax, ay, az, bx, by, bz, props = this.props) {
    if (this.walk(ax, az, bx, bz, m => m > 0) || (this.doors.length && this.doorHit(ax, ay, az, bx, by, bz))) return false;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const p of props) if (!p.thin && World.slab(p, ax, ay, az, dx, dy, dz)) return false;
    return true;
  }

  // The first door leaf that a line crosses.
  doorHit(ax, ay, az, bx, by, bz) {
    let best = null; const dx = bx - ax, dz = bz - az;
    for (const d of this.doors) for (const l of d.leaf) {
      const s = l.line ||= leafLine(d, l), ex = s[2] - s[0], ez = s[3] - s[1], q = dx * ez - dz * ex; if (Math.abs(q) < 1e-9) continue;
      const t = ((s[0] - ax) * ez - (s[1] - az) * ex) / q, u = ((s[0] - ax) * dz - (s[1] - az) * dx) / q; if (t < 0 || t > 1 || u < 0 || u > 1.014 || ay + (by - ay) * t > TALL || (best && t > best.t)) continue;
      const k = q > 0 ? 1 : -1; best = { t, door: d, leaf: l, n: [-ez / LEAF * k, 0, ex / LEAF * k] };
    }
    return best;
  }

  // First solid hit along a unit direction. through: ignore doors.
  ray(o, d, max, through) {
    const bx = o.x + d.x * max, by = o.y + d.y * max, bz = o.z + d.z * max;
    let best = 1, n = null, mat = null;
    this.walk(o.x, o.z, bx, bz, (m, t, _, side, si, sj) => {
      if (!m) return false;
      if (t < best) { best = t; n = side ? [0, 0, -sj] : [-si, 0, 0]; mat = MAT[m].name; } return true;
    });
    const fy = d.y < 0 ? -o.y / (by - o.y) : d.y > 0 ? (WALL_H - o.y) / (by - o.y) : 2;
    if (fy < best) { best = fy; n = [0, d.y < 0 ? 1 : -1, 0]; mat = 'floor'; }
    for (const p of this.props) {
      if (p.thin) continue; const h = World.slab(p, o.x, o.y, o.z, bx - o.x, by - o.y, bz - o.z);
      if (h && h.t < best) { best = h.t; mat = p.mat; n = [0, 0, 0]; n[h.axis] = -Math.sign([d.x, d.y, d.z][h.axis]); }
    }
    if (this.doors.length && !through) { const h = this.doorHit(o.x, o.y, o.z, bx, by, bz); if (h && h.t < best) return { t: h.t * max, hit: true, n: h.n, mat: h.door.mat, door: h.door, leaf: h.leaf }; }
    return { t: best * max, hit: best < 1, n, mat };
  }

  // Panes of glass that a line goes through before max, nearest first.
  glassOn(o, d, max) { if (!this.panes?.length) return []; return this.panes.filter(p => !p.broken).map(p => ({ p, h: World.slab(p, o.x, o.y, o.z, d.x * max, d.y * max, d.z * max) })).filter(q => q.h).map(q => ({ p: q.p, t: q.h.t * max, n: q.p.run ? [0, 0, -Math.sign(d.z)] : [-Math.sign(d.x), 0, 0] })).sort((a, b) => a.t - b.t); }
  breakPane(p) { p.broken = true; this.props = this.props.filter(q => q !== p); this.nav[p.cell] = 1; this.opened = (this.opened || 0) + 1; }

  // Sound lost on the straight line between two points: the more material, the more loss.
  muffle(ax, ay, az, bx, by, bz) {
    const len = Math.hypot(bx - ax, bz - az);
    let loss = 0, cut = 0, walls = 0, was = 0;
    this.walk(ax, az, bx, bz, (m, t0, t1) => {
      if (m) { const d = (t1 - t0) * len; loss += MAT[m].loss * d; cut += MAT[m].cut * d; if (!was) walls++; }
      was = m; return false;
    });
    for (const p of this.props) if (World.slab(p, ax, ay, az, bx - ax, by - ay, bz - az)) { loss += 2; cut += 0.25; }
    for (const d of this.doors) for (const l of d.leaf) { const s = l.line ||= leafLine(d, l), ex = s[2] - s[0], ez = s[3] - s[1], dx = bx - ax, dz = bz - az, q = dx * ez - dz * ex; if (Math.abs(q) < 1e-9) continue; const t = ((s[0] - ax) * ez - (s[1] - az) * ex) / q, u = ((s[0] - ax) * dz - (s[1] - az) * dx) / q; if (t > 0 && t < 1 && u > 0 && u < 1.014) { loss += DOOR_LOSS[d.mat]; cut += 0.75; } }
    loss = MAX_LOSS * (1 - Math.exp(-loss / MAX_LOSS)); // always rises with more material, never fully silent
    return { loss, walls, gain: Math.pow(10, -loss / 20), cutoff: Math.max(380, 17000 * Math.exp(-cut * 1.25)) };
  }

  // Slides a circle through the stage.
  move(p, dx, dz, r, height = 1.7) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let s = 0; s < steps; s++) {
      p.x += dx / steps; p.z += dz / steps;
      for (let k = 0; k < 3; k++) {
        const ci = Math.floor(p.x), cj = Math.floor(p.z);
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++)
          if (i < 0 || j < 0 || i >= this.w || j >= this.h || this.solid[j * this.w + i]) push(p, i, j, i + 1, j + 1, r);
        for (const b of this.props) if (p.y < b.y1 - 0.12 && p.y + height > b.y0) push(p, b.x0, b.z0, b.x1, b.z1, r);
        for (const d of this.doors) if (Math.abs(d.x - p.x) < 2.3 && Math.abs(d.z - p.z) < 2.3 && p.y < 2) for (const l of d.leaf) if (nudge(p, l.line ||= leafLine(d, l), r)) p.bump = { d, l };
      }
    }
  }
  ground(p, r) {
    let y = 0;
    for (const b of this.props) if (p.y >= b.y1 - 0.13 && p.x > b.x0 - r * 0.7 && p.x < b.x1 + r * 0.7 && p.z > b.z0 - r * 0.7 && p.z < b.z1 + r * 0.7) y = Math.max(y, b.y1);
    return y;
  }

  // Steps between two cells that an open door leaf stands across. Shut doors do not count: people open those.
  leaves() {
    let v = 0; for (const d of this.doors) v += (d.moved || 0) + 1; if (this.leafV === v) return this.leafSet; const set = new Set(), W = this.w; this.leafLines = [];
    for (const d of this.doors) for (const l of d.leaf) if (l.a > 1.15) { const s = l.line ||= leafLine(d, l); this.leafLines.push(s); const ex = s[2] - s[0], ez = s[3] - s[1], ci = Math.floor((s[0] + s[2]) / 2), cj = Math.floor((s[1] + s[3]) / 2); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const q = a * ez - b * ex; if (Math.abs(q) < 1e-9) continue; const ox = s[0] - i - 0.5, oz = s[1] - j - 0.5, t = (ox * ez - oz * ex) / q, u = (ox * b - oz * a) / q; if (t > 0 && t < 1 && u > -0.05 && u < 1.1) set.add((j * W + i) * 9 + (b + 1) * 3 + a + 1); } }
    this.leafV = v; return this.leafSet = set;
  }
  // A* over open cells, then straightened.
  path(ax, az, bx, bz) {
    const W = this.w, s = this.nearest(ax, az), g = this.nearest(bx, bz);
    if (s < 0 || g < 0) return null;
    const cost = new Float32Array(W * this.h).fill(Infinity), from = new Int32Array(W * this.h).fill(-1), heap = [];
    const gx = g % W, gz = (g / W) | 0;
    const put = (i, f) => { heap.push([f, i]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let p = 0; for (;;) { let c = p * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; p = c; } } return top[1]; };
    const shut = this.doors.length ? this.leaves() : null; cost[s] = 0; put(s, 0);
    while (heap.length) {
      const c = pop(); if (c === g) break;
      const x = c % W, z = (c / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || !this.open(x + dx, z + dz)) continue;
        if (dx && dz && (!this.open(x + dx, z) || !this.open(x, z + dz))) continue; if (shut && shut.has(c * 9 + (dz + 1) * 3 + dx + 1)) continue;
        const n = (z + dz) * W + x + dx, k = cost[c] + (dx && dz ? 1.414 : 1);
        if (k < cost[n] - 1e-4) { cost[n] = k; from[n] = c; put(n, k + Math.hypot(x + dx - gx, z + dz - gz)); }
      }
    }
    if (g !== s && from[g] < 0) return null;
    const pts = []; for (let c = g; c >= 0; c = from[c]) { pts.unshift({ x: (c % W) + 0.5, z: ((c / W) | 0) + 0.5 }); if (c === s) break; }
    const out = []; let i = 0, cur = { x: ax, z: az };
    while (i < pts.length) { let j = i; while (j + 1 < pts.length && this.strut(cur, pts[j + 1])) j++; out.push(pts[j]); cur = pts[j]; i = j + 1; }
    return out;
  }
  strut(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.2), px = -(b.z - a.z) / (d || 1) * 0.34, pz = (b.x - a.x) / (d || 1) * 0.34;
    for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; for (const s of [-1, 1]) if (!this.open(Math.floor(x + px * s), Math.floor(z + pz * s))) return false; if (this.doors.length && this.leafLines) for (const l of this.leafLines) if (Math.abs(l[0] - x) < 1.4 && Math.abs(l[1] - z) < 1.4 && this.near(l, { x, z }, 0.3)) return false; }
    return true;
  }
  nearest(x, z) {
    const i = Math.floor(x), j = Math.floor(z); if (this.open(i, j)) return j * this.w + i;
    let best = -1, bd = 1e9;
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) if (this.open(i + di, j + dj)) { const d = Math.hypot(i + di + 0.5 - x, j + dj + 0.5 - z); if (d < bd) { bd = d; best = (j + dj) * this.w + i + di; } }
    return best;
  }
  // Walking distance from a point to every cell within reach.
  flood(x, z, max) {
    const d = new Map(), s = this.nearest(x, z); if (s < 0) return d; d.set(s, 0);
    const q = [s];
    for (let k = 0; k < q.length; k++) { const c = q[k], v = d.get(c); if (v >= max) continue; for (const o of [1, -1, this.w, -this.w]) if (this.nav[c + o] && !d.has(c + o)) { d.set(c + o, v + 1); q.push(c + o); } }
    return d;
  }
}

// Keeps a circle off a thin line. True when they touched.
function nudge(p, [x0, z0, x1, z1], r) {
  const ex = x1 - x0, ez = z1 - z0, t = Math.max(0, Math.min(1, ((p.x - x0) * ex + (p.z - z0) * ez) / (ex * ex + ez * ez))), cx = x0 + ex * t, cz = z0 + ez * t; let dx = p.x - cx, dz = p.z - cz, l = Math.hypot(dx, dz); if (l >= r + 0.02) return false;
  if (l < 1e-6) { dx = -ez; dz = ex; l = Math.hypot(dx, dz); } p.x = cx + dx / l * (r + 0.02); p.z = cz + dz / l * (r + 0.02); return true;
}
World.prototype.gap = function (l, p) { const [x0, z0, x1, z1] = l, ex = x1 - x0, ez = z1 - z0, t = Math.max(0, Math.min(1, ((p.x - x0) * ex + (p.z - z0) * ez) / (ex * ex + ez * ez))); return Math.hypot(p.x - x0 - ex * t, p.z - z0 - ez * t); };
World.prototype.near = function (l, p, r) { return this.gap(l, p) < r; };
// Which side of a door a point is on: +1 the room it opens onto, -1 the corridor.
export const sideOf = (d, x, z) => (x - d.x) * d.nx + (z - d.z) * d.nz >= 0 ? 1 : -1;
// Moves every leaf. people are pushed along, and a closing door waits for them.
World.prototype.swing = function (dt, people, said) {
  for (const d of this.doors) for (const l of d.leaf) { if (l.a === l.to) continue; const shut = l.to < l.a, a = shut ? Math.max(l.to, l.a - l.v * dt) : Math.min(l.to, l.a + l.v * dt), line = leafLine(d, l, a); if (shut) { const now = l.line ||= leafLine(d, l); if (people.some(p => { const g = this.gap(line, p); return g < 0.36 && g < this.gap(now, p); })) continue; } // it waits for anyone in its way
    l.a = a; l.line = line; d.moved = (d.moved || 0) + 1; if (!shut) for (const p of people) if (this.near(line, p, 0.3)) { nudge(p, line, 0.3); this.move(p, 0, 0, 0.3); } if (l.a === l.to) said(d, l, shut); }
};
// The shut or half-shut door between a point and where it is heading, within reach.
World.prototype.doorAhead = function (p, tx, tz, reach) {
  const dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz) || 1; for (const d of this.doors) { if (d.leaf.every(l => l.a > 1.15)) continue; const a = (p.x - d.x) * d.nx + (p.z - d.z) * d.nz, v = (dx * d.nx + dz * d.nz) / L; if (a * v >= 0 || Math.abs(a) > reach) continue; const t = -a / v, u = (p.x + dx / L * t - d.x) * d.ux + (p.z + dz / L * t - d.z) * d.uz; if (Math.abs(u) < 1.05 && t < L + 0.6) return d; } return null;
};

function push(p, x0, z0, x1, z1, r) {
  const cx = Math.max(x0, Math.min(p.x, x1)), cz = Math.max(z0, Math.min(p.z, z1));
  let dx = p.x - cx, dz = p.z - cz; const d = dx * dx + dz * dz;
  if (d >= r * r) return;
  if (d > 1e-9) { const l = Math.sqrt(d); p.x = cx + dx / l * r; p.z = cz + dz / l * r; return; }
  const a = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = a.indexOf(Math.min(...a));
  if (m === 0) p.x = x0 - r; else if (m === 1) p.x = x1 + r; else if (m === 2) p.z = z0 - r; else p.z = z1 + r;
}

// Closest approach of a ray segment to a body segment: used for hits on people.
export function segDist(o, d, len, a, b) {
  const ux = d.x * len, uy = d.y * len, uz = d.z * len, vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z, wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z;
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, det = A * C - B * B;
  const cl = v => Math.max(0, Math.min(1, v));
  let s = det > 1e-9 ? cl((B * E - C * D) / det) : 0, t = C > 1e-9 ? cl((B * s + E) / C) : 0;
  s = cl((B * t - D) / A);
  return { dist: Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t), t: s * len };
}
World.prototype.push3 = function (p, r) { // keeps a loose point out of walls and obstacles
  const ci = Math.floor(p.x), cj = Math.floor(p.z); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) if (i < 0 || j < 0 || i >= this.w || j >= this.h || this.solid[j * this.w + i]) push(p, i, j, i + 1, j + 1, r);
  for (const b of this.props) if (p.x > b.x0 - r && p.x < b.x1 + r && p.z > b.z0 - r && p.z < b.z1 + r && p.y < b.y1 + r) { if (p.y > b.y1 - 0.12) p.y = b.y1 + r; else push(p, b.x0, b.z0, b.x1, b.z1, r); }
};
