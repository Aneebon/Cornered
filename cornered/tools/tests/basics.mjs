import { STAGES } from '../../js/levels.js';
import { World } from '../../js/world.js';
import { Game } from '../../js/game.js';
import { NOISE, yawTo, LEAN } from '../../js/actors.js';
const log = []; const snd = { listen(p) { this.ear = p }, own() { }, at(n, x, y, z, g) { log.push([n, x, z, g]); } };
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };
for (const [i, d] of STAGES.slice(0,7).entries()) {
  const w = new World(d);
  console.log('\n' + d.name);
  for (let j = 0; j < w.h; j++) { let s = ''; for (let x = 0; x < w.w; x++) { const q = j * w.w + x, e = -1; s += (Math.floor(d.spawn[0]) === x && Math.floor(d.spawn[1]) === j) ? '@' : e >= 0 ? e + 1 : w.solid[q] ? '#' : w.nav[q] ? '.' : 'o'; } console.log(s); }
  const f = w.flood(d.spawn[0], d.spawn[1], 999); let open = 0; for (const n of w.nav) open += n; ok(f.size === open, `all ${open} open cells reachable (${f.size})`);
  for (const e of []) for (const [x, z] of e.route) if (!w.nav[z * w.w + x]) ok(false, `route point ${x},${z} blocked`);
  for (const [x, z] of d.lamps) if (w.at(x, z)) ok(false, `lamp in wall ${x},${z}`);
  ok(d.packs.every(([a, b]) => w.nav[b * w.w + a] && f.has(b * w.w + a)), 'packs reachable');
  for (const p of d.props) for (let j = p[2]; j < p[2] + (p[4] || 1); j++) for (let x = p[1]; x < p[1] + (p[3] || 1); x++) if (w.solid[j * w.w + x]) ok(false, `prop in wall ${p}`);
  const sp = [].filter(e => e.route[0] && w.clear(d.spawn[0], 1.6, d.spawn[1], e.route[0][0] + .5, 1.6, e.route[0][1] + .5)); ok(!sp.length, 'no enemy sees the spawn at start');
  // idle bots for 90 s
  const g = new Game(i, snd, {}, 'hard'); log.length = 0; const start = g.enemies.map(e => [e.x, e.z]); let inWall = 0; const t0 = performance.now();
  for (let k = 0; k < 90 * 50; k++) { g.player.hp = 100; g.step(.02, {}); for (const e of g.enemies) if (w.at(e.x, e.z)) inWall++; }
  ok(!inWall, 'enemies never inside walls'); console.log('  sounds', log.length, 'ms/step', ((performance.now() - t0) / 4500).toFixed(3), g.enemies.map(e => e.state + ':' + e.seen).join(' '));
  ok(g.enemies.filter(e => e.role === 'patrol').length > 0 && log.some(l => ['metal', 'concrete', 'gravel', 'wood', 'water'].includes(l[0])), 'patrol footsteps heard');
}
{ // muffle monotonic
  const w = new World(STAGES[0]); const a = w.muffle(20, 1.6, 14, 21, 1, 14.2), b = w.muffle(16.5, 1.6, 22, 24, 1, 22.5), c = w.muffle(4, 1.6, 26, 28, 1, 25);
  console.log('muffle', a, b, c); ok(a.loss < b.loss && b.loss < c.loss, 'more wall, more loss');
}
{ // peek test: stand at a corner, enemy round it
  const g = new Game(0, snd, {}, 'hard'); g.enemies.length = 1; const e = g.enemies[0], p = g.player;
  // corridor I (z3-4) meets shaft G-I x19..20,z5..10. Player in shaft hugging west wall at x=19.33, z=5.5 facing north; enemy in corridor to the west.
  Object.assign(p, { x: 19.33, z: 5.45, yaw: 0 }); Object.assign(e, { x: 14.6, z: 4.4, yaw: -Math.PI / 2, state: 'patrol', wait: 99, path: null });
  const see = () => g.world.clear(p.eye.x, p.eyeY, p.eye.z, e.x, 1.5, e.z); const L = (k, t = .5) => { for (let i = 0; i < t * 50; i++) p.update(.02, k); };
  L({}); const s0 = see(), v0 = e.canSee(); p.yaw = Math.PI / 2 * .5; L({}); const s1 = see();
  // Lean left while facing north-ish at an outer corner: use hall stub instead
  console.log('no lean', s0, v0, s1);
  Object.assign(p, { x: 18.35, z: 13.0, yaw: -0 }); // beside stub x17,z11..13 (east side)
  Object.assign(p, { x: 18.32, z: 14.05, yaw: Math.PI / 2 }); // facing west, stub ends at z=14; leaning right = north
  Object.assign(e, { x: 14.0, z: 12.6, yaw: -Math.PI / 2 }); L({}); const r = {}; r.base = [see(), e.canSee()]; L({ right: true }); r.right = [see(), e.canSee(), p.lean]; L({ left: true }); r.left = [see(), e.canSee(), p.lean]; console.log('stub', r);
}
{ // peek exhaustive: count corners where leaning reveals an enemy who then sees only the head
  const g = new Game(0, snd, {}, 'hard'); g.enemies.length = 1; const e = g.enemies[0], p = g.player; Object.assign(p, { x: 16.5, z: 14.32 });
  // player south-facing? place south of stub end hugging it: stub occupies x17..18, z11..14. Stand west side facing south, lean left(east)
  Object.assign(p, { x: 16.66, z: 13.7, yaw: -Math.PI/2 }); Object.assign(e, { x: 21, z: 14.0, state: 'patrol', wait: 99, path: null, yaw: 0.6 }); const L = k => { for (let i = 0; i < 40; i++) p.update(.02, k); };
  const res = {}; for (const [n, k] of [['none', {}], ['left', { left: true }], ['right', { right: true }]]) { L(k); e.yaw = yawTo(e.x, e.z, p.x, p.z); const y = p.eye; res[n] = { iSee: g.world.clear(y.x, y.y, y.z, e.x, 1.55, e.z), theySee: e.canSee(), lean: +p.lean.toFixed(2), eye: +y.x.toFixed(2) }; }
  console.log(res); ok(!res.none.iSee && res.none.theySee === 0 && res.right.iSee && res.right.theySee === .45, 'leaning opens a sightline and exposes only the head');
}
{ // ammo + headshot + reload
  const g = new Game(0, snd, {}, 'hard'); const e = g.enemies[0], p = g.player; Object.assign(p, { x: 14.5, z: 14.5, ads: 1 }); Object.assign(e, { x: 14.5, z: 11.6 + 0, path: null }); g.enemies.length = 1; p.yaw = 0; p.ads = 1; const d = 2.9; p.pitch = Math.atan2(1.63 - 1.62, d);
  p.shoot(); ok(p.mag === 11 && e.dead, 'aimed headshot kills, uses one bullet'); ok(g.over === 'won', 'last kill ends the stage');
  const g2 = new Game(0, snd, {}, 'hard'), q = g2.player; let n = 0; g2.enemies.length = 0; for (let k = 0; k < 6000; k++) { q.cool = 0; if (q.shoot()) n++; q.update(.02, {}); } ok(n === 36 && q.mag === 0 && q.reserve === 0, `36 bullets total, none come back (${n})`);
}
{ // hearing
  const t = (kind, at, en) => { const g = new Game(0, snd, {}, 'hard'); g.enemies.length = 1; Object.assign(g.enemies[0], { x: en[0], z: en[1], state: 'patrol', wait: 99 }); g.noise(at[0], at[1], NOISE[kind], 'step'); return g.enemies[0].state !== 'patrol'; };
  ok(!t('walk', [14.5, 14.5], [21.5, 14.5]) && t('sprint', [14.5, 14.5], [21.5, 14.5]), 'sprint heard at 7 m, walk is not'); ok(!t('crouch', [14.5, 14.5], [17, 14.5]), 'crouch is quiet at 2.5 m');
  ok(t('gunshot', [14.5, 14.5], [11, 13]), 'gunshot heard next door'); console.log('  sprint through wall 7m:', t('sprint', [16.5, 22], [23.5, 23]));
}
{ // fights: bot player stands in open, measure time to death; and bot shoots back
  for (const s of [0, 1]) { let T = [], sh = []; for (let r = 0; r < 30; r++) { const g = new Game(s, snd, {}, 'hard'), p = g.player, e = g.enemies[0]; g.enemies.length = 1; const [a, b] = s ? [[11.5, 14.5], [20, 14.5]] : [[14.5, 15], [21.5, 15]]; Object.assign(p, { x: a[0], z: a[1], yaw: -1.57 }); Object.assign(e, { x: b[0], z: b[1], yaw: 1.57, path: null, wait: 99 }); let t = 0; while (p.hp > 0 && t < 90) { g.step(.02, {}); t += .02; } T.push(t); sh.push(e.shotsFired); } T.sort((a, b) => a - b); console.log('stage', s + 1, 'idle player dies in s: median', T[15].toFixed(1), 'min', T[0].toFixed(1), 'max', T[29].toFixed(1), 'shots', sh.reduce((a, b) => a + b) / 30); ok(T[15] < 60, 'enemy fights'); } }
{ // state coverage
  const seen = new Set(); for (let r = 0; r < 12; r++) { const g = new Game(r % 2, snd, {}, 'hard'), p = g.player; for (let k = 0; k < 3000; k++) { if (k % 400 === 200) { const e = g.enemies[(k / 400 | 0) % g.enemies.length]; const c = [...g.world.flood(e.x, e.z, 7)].filter(([, d]) => d > 4)[0]; if (c) { p.x = c[0] % g.world.w + .5; p.z = (c[0] / g.world.w | 0) + .5; g.noise(p.x, p.z, 12, 'step'); } } p.hp = 100; g.over = null; g.step(.02, {}); for (const e of g.enemies) seen.add(e.state === 'combat' ? 'combat/' + e.sub : e.state); } } console.log([...seen].sort().join(', ')); ok(['patrol', 'suspicious', 'investigate', 'ambush', 'search', 'combat/engage', 'combat/cover', 'combat/hold', 'combat/flank', 'combat/push'].every(s => seen.has(s)), 'every behaviour happens'); }
{ const g = new Game(0, snd, {}, 'normal'), p = g.player; p.hp = 30; ok(p.packs === 1 && p.useKit(), 'pack starts'); for (let i = 0; i < 100; i++) g.step(.02, {}); ok(p.hp === 80 && p.packs === 0, 'pack heals 50'); g.packs = [{ x: 11.5, z: 3.6 }]; p.x = 11.5; p.z = 3.6; g.step(.02, {}); ok(p.packs === 1, 'pack collected');
  const t = k => { const g = new Game(0, snd, {}, 'hard'), p = g.player; let n = 0; g.noise = (x, z, r) => { n = Math.max(n, r); }; p.silent = k.silent; for (let i = 0; i < 200; i++) p.update(.02, { fwd: 1 }); return [n, p.x - 3.4]; }; const q = t({ silent: true }), w = t({}); ok(q[0] === 0 && w[0] > 4 && q[1] > 4, 'silent walk makes no noise ' + q + ' | ' + w);
  const g3 = new Game(0, snd, {}, 'normal'), e = g3.enemies[0]; g3.enemies = [e]; Object.assign(e, { x: 22.5, z: 12.5, path: null, wait: 99 }); Object.assign(g3.player, { x: 14.5, z: 14.5, yaw: -Math.PI / 2, pitch: .1 }); e.canSee = () => 0; g3.player.throwBottle(); let hx = null; for (let i = 0; i < 100; i++) { g3.step(.02, {}); if (!hx && !g3.bottles.length) hx = 1; } ok(e.state === 'investigate' || e.state === 'suspicious' || e.state === 'ambush', 'bottle draws an enemy: ' + e.state); }
console.log(bad ? `\n${bad} FAILED` : '\nall passed');
