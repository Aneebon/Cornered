// What is where in one run. Rooms, walls and lamps never move. People, doors, supplies and the job do.
import { WALL_H } from './levels.js';

export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mix = (a, R) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

// ---------- things that depend only on the walls, so the light baker sees the same ones ----------

// Every framed opening at the end of a corridor. u runs across it, n points into the room.
export function doorways(world) {
  const O = (i, j) => i >= 0 && j >= 0 && i < world.w && j < world.h && !world.solid[j * world.w + i], out = [];
  const put = (x, z, ux, uz, nx, nz) => { if (!out.some(d => Math.hypot(d.x - x, d.z - z) < 0.5)) out.push({ x, z, ux, uz, nx, nz }); };
  for (const [x, y, w, h] of world.def.rooms) {
    if (w === 2) for (const [z, o] of [[y, -1], [y + h, 0]]) { const c = o ? y : z - 1; if (O(x, z + o) && O(x + 1, z + o) && O(x, c) && !O(x - 1, c) && !O(x + 2, c) && (O(x - 1, z + o) || O(x + 2, z + o))) put(x + 1, z, 1, 0, 0, o ? -1 : 1); }
    if (h === 2) for (const [q, o] of [[x, -1], [x + w, 0]]) { const c = o ? x : q - 1; if (O(q + o, y) && O(q + o, y + 1) && O(c, y) && !O(c, y - 1) && !O(c, y + 2) && (O(q + o, y - 1) || O(q + o, y + 2))) put(q, y + 1, 0, 1, o ? -1 : 1, 0); }
  }
  return out;
}

export function rooms(world) {
  const reach = world.reach ||= world.flood(world.def.spawn[0], world.def.spawn[1], 999);
  return world.def.rooms.map(([x, y, w, h], i) => { const cells = []; for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) { const c = b * world.w + a; if (world.nav[c] && reach.has(c)) cells.push(c); } return { i, x, y, w, h, big: w > 2 && h > 2, cells }; }).filter(r => r.cells.length);
}
export const roomAt = (world, x, z) => rooms(world).find(r => r.big && x >= r.x && x < r.x + r.w && z >= r.y && z < r.y + r.h);

// Free stretches of wall for a way out, a power switch, or somebody sitting on the floor. The clutter keeps clear of them.
export function fixtures(world) {
  if (world.fix) return world.fix;
  const { def } = world, R = rng(def.w * 31 + def.h * 977 + def.rooms.length), W = world.w, reach = (rooms(world), world.reach), gates = doorways(world);
  const marks = def.signs.map(s => [s[0] + 0.5, s[1] + 0.5]).concat((def.windows || []).map(s => [s[0] + 0.5, s[1] + 0.5]));
  const spots = [];
  for (const r of rooms(world)) if (r.big) for (const c of r.cells) { const i = c % W, j = (c / W) | 0; for (const k in DIRS) { const [nx, nz] = DIRS[k], bi = i - nx, bj = j - nz; if (!world.at(bi + 0.5, bj + 0.5)) continue;
    const x = i + 0.5 - nx * 0.5, z = j + 0.5 - nz * 0.5, tx = Math.abs(nz), tz = Math.abs(nx); let wide = 0; for (const s of [-1, 1]) if (world.at(x + tx * s - nx * 0.3, z + tz * s - nz * 0.3) && !world.at(x + tx * s + nx * 0.3, z + tz * s + nz * 0.3)) wide++;
    const gap = Math.min(9, ...world.props.map(p => Math.hypot(Math.max(p.x0 - x - nx * 0.5, 0, x + nx * 0.5 - p.x1), Math.max(p.z0 - z - nz * 0.5, 0, z + nz * 0.5 - p.z1)))), clash = Math.min(9, ...marks.map(m => Math.hypot(m[0] - x, m[1] - z))), gate = Math.min(9, ...gates.map(g => Math.hypot(g.x - x, g.z - z)));
    let out = true; for (let t = 1; t < 60 && out; t++) { const a = bi - nx * t, b = bj - nz * t; if (a < 0 || b < 0 || a >= W || b >= world.h) break; if (!world.solid[b * W + a]) out = false; }
    spots.push({ x, z, nx, nz, room: r.i, wide: wide === 2, gap, clash, gate, out, dist: reach.get(c) }); } }
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = (list, n, min, taken) => { const got = []; for (const s of mix(list, R)) { if (got.length >= n) break; if (got.every(g => far(g, s) > min) && taken.every(g => far(g, s) > 2.4)) got.push(s); } return got; };
  const start = rooms(world).find(r => r.big && def.spawn[0] >= r.x && def.spawn[0] < r.x + r.w && def.spawn[1] >= r.y && def.spawn[1] < r.y + r.h)?.i;
  const doors = spots.filter(s => s.wide && s.out && s.gap > 0.75 && s.clash > 1.9 && s.gate > 1.9), exits = pick(doors.filter(s => s.room === start), 1, 0, []); exits.push(...pick(doors.filter(s => s.room !== start && s.dist > 16), 3, 13, exits));
  const breakers = pick(spots.filter(s => s.gap > 0.5 && s.clash > 1.6 && s.gate > 1.6 && s.dist > 9 && s.room !== start), 7, 5.5, exits);
  const captives = pick(spots.filter(s => s.gap > 0.65 && s.clash > 0.9 && s.gate > 1.8 && s.dist > 17 && s.room !== start), 5, 6, exits.concat(breakers));
  return world.fix = { exits, breakers, captives };
}

// Corners that an open door would shut somebody into. Nobody starts there and nothing is left there.
const sealed = new WeakMap();
export function pockets(world) {
  if (sealed.has(world.def)) return sealed.get(world.def); const out = new Set(), keep = world.doors, W = world.w, start = world.nearest(world.def.spawn[0], world.def.spawn[1]), all = (rooms(world), world.reach);
  for (const d of doorways(world)) for (const side of [1, -1]) { if (!swings(world, d, side)) continue; world.doors = [{ ...d, side, leaf: [-1, 1].map(s => ({ s, a: 1.5, to: 1.5, v: 0 })) }]; world.leafV = -1; const shut = world.leaves(), seen = new Set([start]), q = [start]; while (q.length) { const c = q.pop(), x = c % W, z = (c / W) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = c + b * W + a; if ((!a && !b) || seen.has(n) || !world.open(x + a, z + b) || (a && b && (!world.open(x + a, z) || !world.open(x, z + b))) || shut.has(c * 9 + (b + 1) * 3 + a + 1)) continue; seen.add(n); q.push(n); } } for (const c of all.keys()) if (!seen.has(c)) out.add(c); }
  world.doors = keep; world.leafV = -1; sealed.set(world.def, out); return out;
}

// ---------- one run ----------
export const MISSIONS = ['files', 'power', 'rescue'];

export function arrange(world, { seed, mode, mission, diff, stage }) {
  const { def } = world, R = rng(seed), W = world.w, shutIn = pockets(world), all = rooms(world).map(r => ({ ...r, cells: r.cells.filter(c => !shutIn.has(c)) })), reach = new Map([...world.reach].filter(([c]) => !shutIn.has(c))), big = all.filter(r => r.big), fix = fixtures(world), [sx, sz] = def.spawn, at = c => ({ x: c % W + 0.5, z: ((c / W) | 0) + 0.5 }), some = a => a[(R() * a.length) | 0], keep = world.doors; world.doors = [];
  const hidden = c => { const p = at(c); return reach.get(c) >= 11 && !world.clear(sx, 1.6, sz, p.x, 1.6, p.z) && !world.clear(sx, 1.6, sz, p.x, 0.5, p.z); }, homes = [], open = [];
  const home = (min = 8) => { for (let need = min; need > 1; need -= 1.5) for (const r of mix(big, R)) { const f = r.cells.filter(c => hidden(c) && homes.every(h => Math.hypot(h.x - at(c).x, h.z - at(c).z) > need)); if (f.length) { const p = at(some(f)); homes.push(p); return { p, r }; } } const c = some([...reach.keys()].filter(hidden)), p = at(c); homes.push(p); return { p, r: big[0] }; };
  // A post at the end of the longest view: along a corridor, or right through a doorway.
  const post = () => { let best = null, bs = 0; for (const c of reach.keys()) { if (!hidden(c)) continue; const p = at(c); if (homes.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 5)) continue; for (const [dx, dz] of Object.values(DIRS)) { if (world.nav[c - dx - dz * W]) continue; const L = world.ray({ x: p.x, y: 1.5, z: p.z }, { x: dx, y: 0, z: dz }, 40).t; if (L < 9) continue; const s = Math.min(L, 20) + R() * 7; if (s > bs) { bs = s; best = { p, dx, dz, L }; } } } return best; };
  const cast = def.cast.slice(0), men = [];
  cast.forEach((kind, i) => {
    if (i < diff.fewer) return;
    if (kind === 'marksman') { const q = post(); if (q) { homes.push(q.p); open.push([q.p.x, q.p.z, q.p.x + q.dx * q.L, q.p.z + q.dz * q.L]); men.push({ i, kind, route: [q.p], yaw: Math.atan2(-q.dx, -q.dz) }); return; } kind = 'guard'; }
    const { p, r } = home(); let route = [p];
    if (kind === 'guard' || kind === 'heavy') for (const c of mix(r.cells, R)) { const q = at(c); if (route.length < 3 && route.every(a => Math.hypot(a.x - q.x, a.z - q.z) > 2.5)) route.push(q); }
    else { const near = world.flood(p.x, p.z, 26), next = mix(big.filter(b => b !== r && b.cells.some(c => near.has(c) && reach.get(c) > 7)), R).slice(0, 2 + (R() * 2 | 0)); for (const b of next) route.push(at(some(b.cells.filter(c => near.has(c) && reach.get(c) > 7)))); if (route.length < 2) route.push(at(some(r.cells))); }
    men.push({ i, kind, route }); if (kind === 'dog') { let a = route[route.length - 1]; for (const b of route) { let q = a; for (const s of world.path(a.x, a.z, b.x, b.z) || []) { open.push([q.x, q.z, s.x, s.z]); q = s; } a = b; } } // a dog cannot work a handle: its round stays open
  });

  // Doors. Some frames stay empty, so no two runs offer the same quiet way round.
  const cross = (d, s) => { const ax = s[0] - d.x, az = s[1] - d.z, bx = s[2] - d.x, bz = s[3] - d.z, a = ax * d.nx + az * d.nz, b = bx * d.nx + bz * d.nz; if (a * b > 0.01) return false; const t = a / ((a - b) || 1e-9), u = (ax + (bx - ax) * t) * d.ux + (az + (bz - az) * t) * d.uz; return Math.abs(u) < 1.05; };
  const doors = []; for (const d of doorways(world)) { const roll = R(), roll2 = R(), leafy = R() < 0.5 ? 0 : 1, sides = [1, -1].filter(s => swings(world, d, s)); if (!sides.length || roll > 0.68) continue; const wedged = open.some(s => cross(d, s)), look = world.look[Math.floor(d.z + d.nz * 0.5) * W + Math.floor(d.x + d.nx * 0.5)]?.w, wood = look === 'wood' || ((look === 'tile' || look === 'blue') && R() < 0.65);
    doors.push({ ...d, id: doors.length, mat: wood ? 'wood' : 'metal', sides, side: some(sides), leaf: [-1, 1].map((s, k) => ({ s, a: wedged || roll2 > 0.76 ? 1.5 : roll2 > 0.62 && k === leafy ? AJAR : 0, to: 0, v: 0 })) }); doors[doors.length - 1].leaf.forEach(l => { l.to = l.a; }); }

  // Supplies.
  const apart = [], place = (n, pool, min) => { const got = []; for (const p of mix(pool, R)) { if (got.length >= n) break; if (apart.every(a => Math.hypot(a.x - p.x, a.z - p.z) > min)) { got.push(p); apart.push(p); } } return got; };
  const walls = c => (world.solid[c - W] || world.solid[c + W]) && (world.solid[c - 1] || world.solid[c + 1]), used = [...fix.exits, ...fix.breakers, ...fix.captives], corners = big.flatMap(r => r.cells).filter(c => { const o = [1, -1, W, -W].filter(k => !world.nav[c + k]).length, p = at(c); return o >= 1 && !walls(c) && reach.get(c) > 6 && used.every(f => Math.hypot(f.x + f.nx * 0.5 - p.x, f.z + f.nz * 0.5 - p.z) > 0.8); }).map(at); // corners hold clutter
  const packs = place(Math.max(1, def.packs.length - 1 - (diff.packs ? 0 : 1)), def.packs.map(([x, z]) => ({ x: x + 0.5, z: z + 0.5 })).concat(mix(corners, R).slice(0, 5)), 6), rounds = place(diff.finds, corners, 5);

  // The job.
  let job = null; if (mode === 'mission') { const kind = mission || some(MISSIONS), taken = [];
    if (kind === 'power') { const got = []; for (let need = 14; need > 3 && got.length < 3; need -= 2.5) for (const s of mix(fix.breakers, R)) if (got.length < 3 && !got.includes(s) && got.every(g => Math.hypot(g.x - s.x, g.z - s.z) > need)) got.push(s); job = { kind, need: got.length, done: 0, spots: got.map(s => ({ ...s, y: 1.32, done: false, name: named(world, s) })) }; }
    if (kind === 'rescue') { const s = some(fix.captives); job = { kind, need: 1, done: 0, spots: [{ x: s.x + s.nx * 0.42, z: s.z + s.nz * 0.42, nx: s.nx, nz: s.nz, y: 0, done: false, name: named(world, s) }] }; taken.push(s); }
    if (kind === 'files') { const list = def.signs.map(s => ({ s, r: roomAt(world, s[0] + 0.5, s[1] + 0.5) })).filter(q => q.r && Math.min(...q.r.cells.map(c => reach.get(c))) > 11), q = some(list), tops = world.props.filter(p => p.x0 >= q.r.x && p.x1 <= q.r.x + q.r.w && p.z0 >= q.r.y && p.z1 <= q.r.y + q.r.h && p.y1 > 0.4 && p.y1 < 1.15 && /office|box|crate|chest/.test(p.type)); let spot = null;
      for (const p of mix(tops, R)) { const mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2; for (const [nx, nz] of mix(Object.values(DIRS), R)) { const x = nx ? (nx > 0 ? p.x1 : p.x0) : mx, z = nz ? (nz > 0 ? p.z1 : p.z0) : mz, c = Math.floor(z + nz * 0.5) * W + Math.floor(x + nx * 0.5); if (reach.has(c)) { spot = { x: x - nx * 0.24, z: z - nz * 0.24, y: p.y1, nx, nz }; break; } } if (spot) break; }
      if (!spot) { const c = at(some(q.r.cells.filter(c => [1, -1, W, -W].some(k => !world.nav[c + k])))); spot = { ...c, y: 0, nx: 0, nz: 1 }; } job = { kind, need: 1, done: 0, spots: [{ ...spot, done: false, name: q.s[3] }] }; }
    job.exits = fix.exits; }
  world.doors = keep; return { men, doors, packs, rounds, job };
}
// The painted name of the room a spot is in, or of the nearest named one.
export function named(world, s) { const r = roomAt(world, s.x + s.nx * 0.5, s.z + s.nz * 0.5), L = world.def.signs, own = r && L.find(q => q[0] >= r.x && q[0] < r.x + r.w && q[1] >= r.y && q[1] < r.y + r.h); if (own) return own[3]; const n = [...L].sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z))[0]; return 'near ' + n[3]; }

// ---------- doors ----------
export const LEAF = 0.89, TALL = 2.44, AJAR = 0.95;
// One leaf of a door as a line on the floor: hinge first.
export const leafLine = (d, l, a = l.a, side = d.side) => { const hx = d.x + d.ux * l.s * 0.9, hz = d.z + d.uz * l.s * 0.9, c = Math.cos(a), q = Math.sin(a) * side; return [hx, hz, hx + (-d.ux * l.s * c + d.nx * q) * LEAF, hz + (-d.uz * l.s * c + d.nz * q) * LEAF]; };
function swings(world, d, side) { for (const s of [-1, 1]) for (const a of [0.5, 1, 1.5]) { const [x0, z0, x1, z1] = leafLine(d, { s }, a, side); for (const t of [0.55, 1]) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (world.at(x, z) || world.props.some(p => p.y1 > 0.05 && x > p.x0 - 0.04 && x < p.x1 + 0.04 && z > p.z0 - 0.04 && z < p.z1 + 0.04)) return false; } } return true; }
