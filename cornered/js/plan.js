// What is where in one run. Rooms, walls and lamps never move. People, doors, supplies and the job do.
import { WALL_H } from './levels.js';
import { TASK } from './tune.js';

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

// The fixtures nobody can be shut away from by an open door.
const free = (world, f, shut) => { const ok = s => !shut.has(world.nearest(s.x + s.nx * 0.5, s.z + s.nz * 0.5)), keep = (l, n) => { const a = l.filter(ok); return a.length >= n ? a : l; }; return { exits: keep(f.exits, 2), breakers: keep(f.breakers, 4), captives: keep(f.captives, 2) }; };

// ---------- one run ----------
export const MISSIONS = ['files', 'power', 'rescue', 'bombs', 'listen', 'target', 'send', 'break'];

export function arrange(world, { seed, mode, mission, diff, stage, twist }) {
  if (world.def.drill) return drill(world);
  const { def } = world, R = rng(seed), W = world.w, shutIn = pockets(world), all = rooms(world).map(r => ({ ...r, cells: r.cells.filter(c => !shutIn.has(c)) })), fix = free(world, fixtures(world), shutIn), cell = mode === 'mission' && mission === 'break' ? mix(fix.captives, rng(seed ^ 0x5bd1))[0] : null, [sx, sz] = cell ? [cell.x + cell.nx * 0.6, cell.z + cell.nz * 0.6] : def.spawn, reach = new Map([...(cell ? world.flood(sx, sz, 999) : world.reach)].filter(([c]) => !shutIn.has(c))), big = all.filter(r => r.big), at = c => ({ x: c % W + 0.5, z: ((c / W) | 0) + 0.5 }), some = a => a[(R() * a.length) | 0], keep = world.doors; world.doors = [];
  const hidden = c => { const p = at(c); return reach.get(c) >= 11 && !world.clear(sx, 1.6, sz, p.x, 1.6, p.z) && !world.clear(sx, 1.6, sz, p.x, 0.5, p.z); }, homes = [], open = [];
  const home = (min = 8) => { for (let need = min; need > 1; need -= 1.5) for (const r of mix(big, R)) { const f = r.cells.filter(c => hidden(c) && homes.every(h => Math.hypot(h.x - at(c).x, h.z - at(c).z) > need)); if (f.length) { const p = at(some(f)); homes.push(p); return { p, r }; } } const c = some([...reach.keys()].filter(hidden)), p = at(c); homes.push(p); return { p, r: big[0] }; };
  // A post at the end of the longest view: along a corridor, or right through a doorway.
  const post = () => { let best = null, bs = 0; for (const c of reach.keys()) { if (!hidden(c)) continue; const p = at(c); if (homes.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 5)) continue; for (const [dx, dz] of Object.values(DIRS)) { if (world.nav[c - dx - dz * W]) continue; const L = world.ray({ x: p.x, y: 1.5, z: p.z }, { x: dx, y: 0, z: dz }, 40).t; if (L < 9) continue; const s = Math.min(L, 20) + R() * 7; if (s > bs) { bs = s; best = { p, dx, dz, L }; } } } return best; };
  const cast = def.cast.slice(0), men = [];
  cast.forEach((kind, i) => {
    if (i < diff.fewer || cell && (kind === 'marksman' || kind === 'rusher' && i > 3) || mode === 'mission' && mission === 'listen' && /dog|marksman/.test(kind)) return; // some jobs are lonelier than others
    if (kind === 'marksman') { const q = post(); if (q) { homes.push(q.p); open.push([q.p.x, q.p.z, q.p.x + q.dx * q.L, q.p.z + q.dz * q.L]); men.push({ i, kind, route: [q.p], yaw: Math.atan2(-q.dx, -q.dz) }); return; } kind = 'guard'; }
    const { p, r } = home(); let route = [p];
    if (kind === 'guard' || kind === 'heavy') for (const c of mix(r.cells, R)) { const q = at(c); if (route.length < 3 && route.every(a => Math.hypot(a.x - q.x, a.z - q.z) > 2.5)) route.push(q); }
    else { const near = world.flood(p.x, p.z, 26), next = mix(big.filter(b => b !== r && b.cells.some(c => near.has(c) && reach.get(c) > 7)), R).slice(0, 2 + (R() * 2 | 0)); for (const b of next) route.push(at(some(b.cells.filter(c => near.has(c) && reach.get(c) > 7)))); if (route.length < 2) route.push(at(some(r.cells))); }
    men.push({ i, kind, route }); if (kind === 'dog') { let a = route[route.length - 1]; for (const b of route) { let q = a; for (const s of world.path(a.x, a.z, b.x, b.z) || []) { open.push([q.x, q.z, s.x, s.z]); q = s; } a = b; } } // a dog cannot work a handle: its round stays open
  });

  // Doors. Some frames stay empty, so no two runs offer the same quiet way round.
  const cross = (d, s) => { const ax = s[0] - d.x, az = s[1] - d.z, bx = s[2] - d.x, bz = s[3] - d.z, a = ax * d.nx + az * d.nz, b = bx * d.nx + bz * d.nz; if (a * b > 0.01) return false; const t = a / ((a - b) || 1e-9), u = (ax + (bx - ax) * t) * d.ux + (az + (bz - az) * t) * d.uz; return Math.abs(u) < 1.05; };
  const doors = []; for (const d of doorways(world)) { const roll = R(), roll2 = R(), leafy = R() < 0.5 ? 0 : 1, sides = [1, -1].filter(s => swings(world, d, s)); if (!sides.length || roll > 0.68) continue; const wedged = open.some(s => cross(d, s)), look = world.look[Math.floor(d.z + d.nz * 0.5) * W + Math.floor(d.x + d.nx * 0.5)]?.w, wood = look === 'wood' || look === 'office' || ((look === 'tile' || look === 'blue') && R() < 0.65);
    doors.push({ ...d, id: doors.length, mat: wood ? 'wood' : 'metal', sides, side: some(sides), leaf: [-1, 1].map((s, k) => ({ s, a: wedged || roll2 > 0.76 ? 1.5 : roll2 > 0.62 && k === leafy ? AJAR : 0, to: 0, v: 0 })) }); doors[doors.length - 1].leaf.forEach(l => { l.to = l.a; }); }

  // Supplies.
  const apart = [], place = (n, pool, min) => { const got = []; for (const p of mix(pool, R)) { if (got.length >= n) break; if (apart.every(a => Math.hypot(a.x - p.x, a.z - p.z) > min)) { got.push(p); apart.push(p); } } return got; };
  const walls = c => (world.solid[c - W] || world.solid[c + W]) && (world.solid[c - 1] || world.solid[c + 1]), used = [...fix.exits, ...fix.breakers, ...fix.captives], corners = big.flatMap(r => r.cells).filter(c => { const o = [1, -1, W, -W].filter(k => !world.nav[c + k]).length, p = at(c); return o >= 1 && !walls(c) && reach.get(c) > 6 && used.every(f => Math.hypot(f.x + f.nx * 0.5 - p.x, f.z + f.nz * 0.5 - p.z) > 0.8); }).map(at); // corners hold clutter
  const packs = place(Math.max(1, def.packs.length - 1 - (diff.packs ? 0 : 1)), def.packs.map(([x, z]) => ({ x: x + 0.5, z: z + 0.5 })).concat(mix(corners, R).slice(0, 5)), 6), rounds = place(diff.finds, corners, 5);

  // Two who go round together.
  if (def.pairs) { const two = men.filter(m => m.kind === 'patrol').slice(0, 2); if (two.length === 2) { const [a, b] = two, q = a.route[0], side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => ({ x: q.x + x, z: q.z + z })).find(s => world.open(Math.floor(s.x), Math.floor(s.z))); if (side) { b.route = [side, ...a.route.slice(1)]; b.with = a.i; } } }

  // The job. The later maps ask for more, and now and then it does not go the way you were told.
  let job = null; if (mode === 'mission') { const kind = mission || some(MISSIONS.filter(k => k !== 'break')), long = def.long ? 1 : 0, odd = twist ?? R() < (diff.twist ?? 0), near2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    // Somewhere in a room to leave a thing: on a desk or a crate if there is one, or on the floor by the wall.
    const perch = r => { const tops = world.props.filter(p => p.x0 >= r.x && p.x1 <= r.x + r.w && p.z0 >= r.y && p.z1 <= r.y + r.h && p.y1 > 0.4 && p.y1 < 1.15 && /office|box|crate|chest|desk|mess|copier|pallet/.test(p.type));
      for (const p of mix(tops, R)) { const mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2; for (const [nx, nz] of mix(Object.values(DIRS), R)) { const x = nx ? (nx > 0 ? p.x1 : p.x0) : mx, z = nz ? (nz > 0 ? p.z1 : p.z0) : mz, c = Math.floor(z + nz * 0.5) * W + Math.floor(x + nx * 0.5); if (reach.has(c)) return { x: x - nx * 0.24, z: z - nz * 0.24, y: p.y1, nx, nz }; } }
      const c = at(some(r.cells.filter(c => [1, -1, W, -W].some(k => !world.nav[c + k])))); return { ...c, y: 0, nx: 0, nz: 1 }; };
    if (kind === 'power') { const got = [], n = 3 + long; for (let need = 14; need > 3 && got.length < n; need -= 2.5) for (const s of mix(fix.breakers, R)) if (got.length < n && !got.includes(s) && got.every(g => near2(g, s) > need)) got.push(s); job = { kind, need: got.length, done: 0, spots: got.map(s => ({ ...s, y: 1.32, done: false, name: named(world, s) })), twist: odd ? 'backup' : null }; }
    if (kind === 'rescue') { const s = some(fix.captives); job = { kind, need: 1, done: 0, spots: [{ x: s.x + s.nx * 0.42, z: s.z + s.nz * 0.42, nx: s.nx, nz: s.nz, y: 0, done: false, name: named(world, s) }] }; if (long) job.lock = true; if (odd) { const other = mix(fix.captives, R).filter(q => near2(q, s) > 9 && named(world, q) !== job.spots[0].name)[0]; if (other) { job.twist = 'moved'; job.decoy = { x: other.x + other.nx * 0.42, z: other.z + other.nz * 0.42, name: named(world, other) }; } } }
    if (kind === 'files') { const list = mix(def.signs.map(s => ({ s, r: roomAt(world, s[0] + 0.5, s[1] + 0.5) })).filter(q => q.r && Math.min(...q.r.cells.map(c => reach.get(c))) > 9), R), spots = [], n = 2 + long;
      for (const q of list) { if (spots.length >= n) break; spots.push({ ...perch(q.r), done: false, name: q.s[3] }); }
      job = { kind, need: spots.length, done: 0, spots }; if (odd) { job.twist = 'locked'; job.lock = true; spots[spots.length - 1].lock = true; } }
    // Rooms to choose from, far enough in, and a pick of them that are well apart.
    const deep = min => mix(big.filter(r => r.cells.length > 5 && Math.min(...r.cells.map(c => reach.get(c) ?? 999)) > min && r.cells.some(c => reach.has(c))), R), mid = r => ({ x: r.x + r.w / 2, z: r.y + r.h / 2 }), spread = (list, n) => { const got = []; for (let need = 15; need > -3 && got.length < n; need -= 3) for (const r of list) if (got.length < n && !got.includes(r) && got.every(g => near2(mid(g), mid(r)) > need)) got.push(r); return got; }, leave = r => { const s = perch(r); return { ...s, done: false, name: named(world, { x: s.x, z: s.z, nx: 0, nz: 0 }) }; };
    if (kind === 'bombs') { const spots = spread(deep(9), 3 + long).map(leave); let walk = 0, from = { x: sx, z: sz }; const left = [...spots]; while (left.length) { const f = world.flood(from.x, from.z, 999), far = s => f.get(world.nearest(s.x + s.nx * 0.6, s.z + s.nz * 0.6)) ?? 30; left.sort((a, b) => far(a) - far(b)); const s = left.shift(); walk += far(s); from = { x: s.x + s.nx * 0.6, z: s.z + s.nz * 0.6 }; }
      const time = Math.round((35 + walk * 1.05 + spots.length * 16) * TASK.clock[diff.id]); job = { kind, need: spots.length, done: 0, spots, time, left: time, twist: odd ? 'wired' : null }; }
    if (kind === 'listen') { const can = men.filter(m => m.kind === 'patrol' || m.kind === 'guard'), a = can.find(m => m.kind === 'patrol' && m.with === undefined) || can[0], b = can.find(m => m !== a && m.with === a.i) || can.find(m => m !== a && m.kind === 'patrol') || can.find(m => m !== a), q = a.route[0], side = Object.values(DIRS).map(([x, z]) => ({ x: q.x + x, z: q.z + z })).find(s => world.open(Math.floor(s.x), Math.floor(s.z))) || q;
      for (const r of mix(big, R)) { if (a.route.length >= 5) break; const f = r.cells.filter(c => (reach.get(c) ?? 0) > 8); if (f.length && a.route.every(p => near2(p, mid(r)) > 5)) a.route.push(at(some(f))); } b.route = [side, ...a.route.slice(1)]; b.with = a.i; a.with = undefined; a.talk = 0; b.talk = 1;
      job = { kind, need: TASK.lines[long], done: 0, men: [a.i, b.i], book: R() < 0.5 ? a.i : b.i, spots: [{ x: q.x, z: q.z, nx: 0, nz: 0, y: 1.2, done: false, name: named(world, { ...q, nx: 0, nz: 0 }) }], twist: odd ? 'heard' : null }; }
    if (kind === 'target') { const deepest = m => reach.get(world.nearest(m.route[0].x, m.route[0].z)) ?? 0, can = men.filter(m => /guard|patrol/.test(m.kind)).sort((a, b) => deepest(b) - deepest(a)), h = can[0], q = h.route[0], other = can.find(m => m !== h && m.with !== h.i && h.with !== m.i); h.with = undefined; h.boss = h.beret = true; for (const m of men) if (m.with === h.i && !long) m.with = undefined;
      for (const r of mix(big, R)) { if (h.route.length >= 4) break; const f = r.cells.filter(c => (reach.get(c) ?? 0) > 12); if (f.length && h.route.every(p => near2(p, mid(r)) > 5)) h.route.push(at(some(f))); }
      if (long && !men.some(m => m.with === h.i)) { const g = men.find(m => m !== h && m !== other && /patrol|guard|heavy/.test(m.kind) && m.with === undefined && !men.some(k => k.with === m.i)), side = Object.values(DIRS).map(([x, z]) => ({ x: q.x + x, z: q.z + z })).find(s => world.open(Math.floor(s.x), Math.floor(s.z))); if (g && side) { g.route = [side, ...h.route.slice(1)]; g.with = h.i; } }
      job = { kind, need: 1, done: 0, spots: [{ x: q.x, z: q.z, nx: 0, nz: 0, y: 1, done: false, name: named(world, { ...q, nx: 0, nz: 0 }) }] }; if (odd && other) { other.beret = other.double = true; job.twist = 'double'; } }
    if (kind === 'send') { const roomy = deep(12), pick = spread(roomy.filter(r => r.cells.length > 11).concat(roomy), 2).map(leave); job = { kind, need: 1, done: 0, spots: [pick[0]], sent: 0, time: TASK.time[diff.id] + long * 6 }; if (odd && pick[1]) { job.twist = 'flat'; job.spare = pick[1]; } }
    if (kind === 'break') { job = { kind, need: 1, done: 0, spots: [leave(spread(deep(14), 1)[0] || deep(5)[0])] }; if (odd) { job.twist = 'locked'; job.lock = job.spots[0].lock = true; } }
    if (job.lock) { const holders = men.filter(m => /patrol|guard|heavy|rusher/.test(m.kind)), h = some(holders.filter(m => m.with === undefined && /guard|heavy/.test(m.kind)).length ? holders.filter(m => m.with === undefined && /guard|heavy/.test(m.kind)) : holders); if (h) { h.key = true; job.keyAt = named(world, h.route[0]); } else { job.lock = false; for (const s of job.spots) s.lock = false; } }
    job.exits = fix.exits; }
  world.doors = keep; return { men, doors, packs, rounds, job, start: cell ? { x: sx, z: sz, yaw: Math.atan2(-cell.nx, -cell.nz) } : null };
}
// The training rooms: always the same, with a locked door between each two.
const GATES = [[9, 17], [21, 17], [29, 12], [23, 5], [11, 5]];
function drill(world) {
  fixtures(world); pockets(world); const doors = []; for (const d of doorways(world)) { const gate = GATES.findIndex(g => Math.hypot(g[0] - d.x, g[1] - d.z) < 0.6); if (gate < 0) continue; const sides = [1, -1].filter(s => swings(world, d, s)); doors.push({ ...d, gate, id: doors.length, lock: 'That door opens when you are done in here.', mat: gate === 2 ? 'wood' : 'metal', sides, side: sides[0], leaf: [-1, 1].map(s => ({ s, a: 0, to: 0, v: 0 })) }); }
  return { men: [], doors, packs: [], rounds: [], job: null };
}
// What a room is called: the sign on its wall, or the name listed for it.
export function roomName(world, r) { if (!r) return null; const s = world.def.signs.find(q => q[0] >= r.x && q[0] < r.x + r.w && q[1] >= r.y && q[1] < r.y + r.h); return s ? s[3] : (world.def.names || []).find(q => q[0] === r.x && q[1] === r.y)?.[2] || null; }
// Where the names go. Each room has its own painted on a clear stretch of its walls; if it has none yet, the best stretch is found for it.
export function nameplates(world) {
  const { def } = world, W = world.w, fix = fixtures(world), shut = [...fix.exits, ...fix.breakers, ...fix.captives], gates = doorways(world), out = def.signs.map(s => [...s]);
  for (const r of rooms(world)) { const text = r.big && (def.names || []).find(q => q[0] === r.x && q[1] === r.y)?.[2]; if (!text) continue; let best = null, bs = -1e9;
    for (const c of r.cells.concat([...Array(r.w * r.h).keys()].map(k => (r.y + (k / r.w | 0)) * W + r.x + k % r.w))) { const i = c % W, j = (c / W) | 0; for (const [k, [dx, dz]] of Object.entries({ N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] })) {
      // a sign facing k hangs on the wall behind it
      const bi = i - dx, bj = j - dz, tx = Math.abs(dz), tz = Math.abs(dx); if (world.solid[j * W + i] || ![-1, 0, 1].every(s => world.at(bi + tx * s + 0.5, bj + tz * s + 0.5) && (!s || !world.at(i + tx * s + 0.5, j + tz * s + 0.5)))) continue;
      const x = i + 0.5 - dx * 0.5, z = j + 0.5 - dz * 0.5, near = Math.min(9, ...shut.map(f => Math.hypot(f.x - x, f.z - z))), win = Math.min(9, ...(def.windows || []).map(q => Math.hypot(q[0] + 0.5 - x, q[1] + 0.5 - z))), tall = world.props.some(p => p.y1 > 1.55 && Math.abs((p.x0 + p.x1) / 2 - x - dx * 0.5) < (p.x1 - p.x0) / 2 + 0.5 + tx * 0.7 && Math.abs((p.z0 + p.z1) / 2 - z - dz * 0.5) < (p.z1 - p.z0) / 2 + 0.5 + tz * 0.7); if (near < 2.1 || win < 2 || tall) continue;
      const see = Math.max(0, ...gates.filter(g => g.x > r.x - 1 && g.x < r.x + r.w + 1 && g.z > r.y - 1 && g.z < r.y + r.h + 1).map(g => ((g.x - x) * dx + (g.z - z) * dz > 1 && world.clear(x + dx * 0.2, 1.9, z + dz * 0.2, g.x, 1.6, g.z) ? 6 : 0))), s = see + world.ray({ x: x + dx * 0.1, y: 1.9, z: z + dz * 0.1 }, { x: dx, y: 0, z: dz }, 12).t * 0.4 - Math.hypot(x - r.x - r.w / 2, z - r.y - r.h / 2) * 0.1; if (s > bs) { bs = s; best = [i, j, k, text]; } } }
    if (best) out.push(best); }
  return out;
}
// Over every door: what is on the other side. From the corridor that is the room; from the room, the next one along.
export function doorSigns(world) {
  const out = [], W = world.w; for (const d of doorways(world)) { const inside = roomAt(world, d.x + d.nx * 0.7, d.z + d.nz * 0.7), name = roomName(world, inside); if (name) out.push({ x: d.x, z: d.z, nx: -d.nx, nz: -d.nz, text: name });
    const s = world.nearest(d.x - d.nx * 0.7, d.z - d.nz * 0.7), seen = new Set([s]), q = [s]; let next = null; for (let k = 0; k < q.length && !next && k < 900; k++) { const c = q[k], r = roomAt(world, c % W + 0.5, ((c / W) | 0) + 0.5); if (r && r.i !== inside?.i) { next = roomName(world, r); if (next) break; } if (r && r.i === inside?.i) continue; for (const o of [1, -1, W, -W]) if (world.nav[c + o] && !seen.has(c + o)) { seen.add(c + o); q.push(c + o); } } if (next && inside && next !== name) out.push({ x: d.x, z: d.z, nx: d.nx, nz: d.nz, text: next, on: true }); }
  return out;
}
// The painted name of the room a spot is in, or of the nearest named one.
export function named(world, s) { const r = roomAt(world, s.x + s.nx * 0.5, s.z + s.nz * 0.5), L = world.def.signs, own = roomName(world, r); if (own) return own; const n = [...L].sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z))[0]; return 'near ' + n[3]; }

// ---------- doors ----------
export const LEAF = 0.89, TALL = 2.44, AJAR = 0.95;
// One leaf of a door as a line on the floor: hinge first.
export const leafLine = (d, l, a = l.a, side = d.side) => { const hx = d.x + d.ux * l.s * 0.9, hz = d.z + d.uz * l.s * 0.9, c = Math.cos(a), q = Math.sin(a) * side; return [hx, hz, hx + (-d.ux * l.s * c + d.nx * q) * LEAF, hz + (-d.uz * l.s * c + d.nz * q) * LEAF]; };
function swings(world, d, side) { for (const s of [-1, 1]) for (const a of [0.5, 1, 1.5]) { const [x0, z0, x1, z1] = leafLine(d, { s }, a, side); for (const t of [0.55, 1]) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (world.at(x, z) || world.props.some(p => p.y1 > 0.05 && x > p.x0 - 0.04 && x < p.x1 + 0.04 && z > p.z0 - 0.04 && z < p.z1 + 0.04)) return false; } } return true; }
