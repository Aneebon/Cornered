// One run of one stage. Pure rules; the view plugs into the hooks.
import { STAGES, LEVELS, WAVE } from './levels.js';
import { World, sideOf } from './world.js';
import { Player, Enemy, Captive, NOISE, turn, yawTo } from './actors.js';
import { arrange, named, leafLine, MISSIONS, AJAR } from './plan.js';
import { KITS, WITS } from './tune.js';
import { Coach } from './training.js';
import { WORK, offerOf, use, part, done, order, praise, whereSaid } from './jobs.js';

export { MISSIONS };
const R = Math.random;
export class Game {
  // opts: seed (the same seed gives the same layout), mode ('mission' or 'clear'), mission (one of MISSIONS, or left to chance).
  constructor(stage, sound, hooks = {}, level = 'normal', opts = {}) {
    this.stage = stage; this.setLevel(level); this.def = STAGES[stage]; this.world = new World(this.def); this.sound = sound; this.hooks = hooks; this.seed = opts.seed ?? (R() * 1e9 | 0); this.mode = opts.mode || 'clear';
    this.stats = { hurt: 0, alerts: 0, quiet: 0, blade: 0, lamps: 0 }; this.enemies = []; this.bottles = [];
    const a = arrange(this.world, { seed: this.seed, mode: this.mode, mission: opts.mission, diff: this.diff, stage, twist: opts.twist }); this.rules = new Set(opts.rules || []); this.kit = opts.kit || 'standard'; this.world.doors = a.doors; this.job = a.job; this.packs = a.packs; this.rounds = a.rounds; this.player = new Player(this, this.def.spawn);
    this.enemies = a.men.map(m => new Enemy(this, m, m.i)); this.enemies.forEach((e, k) => { const m = a.men[k]; e.key = !!m.key; e.lead = m.with === undefined ? null : this.enemies.find(q => q.i === m.with); e.boss = !!m.boss; e.beret = !!m.beret; e.phone = m.beret ? m.boss ? 'his' : 'none' : null; e.talk = m.talk; }); this.equip(); this.start = this.enemies.length; this.captive = a.job?.kind === 'rescue' ? new Captive(this, a.job.spots[0]) : null;
    this.time = 0; this.over = null; this.light = 0.5; this.alarm = null; this.exit = null; this.heat = 0; this.bolt = null; if (a.start) this.strip(a.start); if (this.def.drill) this.coach = new Coach(this, opts.free);
  }
  // What you walk in with.
  equip() {
    const p = this.player, k = KITS[this.kit] || KITS.standard, r = this.rules; if (k.mul !== undefined) p.reserve = Math.round(p.reserve * k.mul / 3) * 3; if (k.spare !== undefined) p.reserve = k.spare; if (k.can) { p.can = true; p.canLife += k.can; } if (k.packs) p.packs += k.packs; if (k.bottles !== undefined) p.bottles = k.bottles; if (k.bangs !== undefined) p.bangs = k.bangs; if (k.mag !== undefined) p.mag = k.mag; if (k.shells) { p.shotgun = true; p.tube = Math.min(5, k.shells); p.shells = k.shells - p.tube; p.weapon = 'shot'; }
    if (r.has('onemag')) { p.reserve = p.shells = 0; this.rounds = []; } if (r.has('nopacks')) { p.packs = 0; this.packs = []; } p.frail = r.has('frail');
  }
  // Caught: you wake up somewhere else with a knife, and everything you came with is in a bag.
  strip(s) { const p = this.player, K = ['mag', 'reserve', 'packs', 'bottles', 'bangs', 'tube', 'shells']; Object.assign(p, { x: s.x, z: s.z, yaw: s.yaw, bare: true, weapon: 'knife' }); this.bag = { shotgun: p.shotgun, can: p.can, canLife: p.canLife }; for (const k of K) { this.bag[k] = p[k]; p[k] = 0; } p.shotgun = p.can = false; p.canLife = 0; }
  geared() { const p = this.player, b = this.bag; if (!b) return; this.early = p.shotgun || !p.bare; this.bag = null; p.bare = false; p.shotgun ||= b.shotgun; p.can = b.can; p.canLife = b.canLife; for (const k of ['reserve', 'packs', 'bottles', 'bangs', 'shells']) p[k] += b[k]; p.reserve += p.mag; p.mag = b.mag; p.tube = Math.max(p.tube, b.tube); this.sound.own('gearOwn', 0.8); this.sound.own('ammo', 0.6); p.take(b.shotgun ? 'shot' : 'gun'); }
  setLevel(level) { this.level = level; this.diff = LEVELS[level]; }
  get left() { return this.enemies.filter(e => !e.dead).length; }
  step(dt, keys) {
    this.time += dt; if (!this.over) this.player.update(dt, keys);
    const p = this.player, e = p.eye; if (!this.hooks.fx && (this.glim = (this.glim || 0) - dt) <= 0) { this.glim = 0.25; this.light = this.world.brightness(p.x, p.z); } this.sound.listen(e, p.yaw, p.pitch, dt);
    this.squad(dt); for (const q of this.enemies) q.update(dt); this.captive?.update(dt); if (this.alarm && !this.over) this.hunt(dt);
    if (this.world.doors.some(d => d.leaf.some(l => l.a !== l.to))) this.world.swing(dt, [p, ...this.enemies.filter(q => !q.dead), ...(this.captive ? [this.captive] : [])], (d, l, shut) => { if (shut) this.sound.at('doorShut', d.x, 1.2, d.z, 0.7); else if (d.hard) { d.hard = false; this.sound.at('doorBang', d.x, 1.2, d.z, 0.9); } });
    if (p.hp > 0 && !this.over) this.pickUp(p); this.coach?.step(dt, keys); if (this.job && !this.exit && !this.over) WORK[this.job.kind]?.(this, this.job, dt);
    { const D = this.job?.decoy; if (D && !D.done && !this.captive?.dead && this.captive.state === 'tied' && Math.hypot(D.x - p.x, D.z - p.z) < 2.8 && this.world.clear(e.x, e.y, e.z, D.x, 0.6, D.z)) { D.done = true; this.sound.own('cloth', 0.5); this.say(`Cut rope, and nobody here. They moved the hostage to ${this.job.spots[0].name.replace(/^near /, 'somewhere near ')}.`, 5200); } }
    if (this.exit && !this.over && Math.hypot(p.x - this.exit.x - this.exit.nx * 0.6, p.z - this.exit.z - this.exit.nz * 0.6) < 1.05) { if (this.captive && Math.hypot(this.captive.x - p.x, this.captive.z - p.z) > 4.5) { if (!this.waited) { this.waited = 1; this.say('Not without the hostage.'); } } else this.win(); }
    this.fly(dt); this.feel(dt);
  }
  // How tense it is, 0 to 1: how near they are, and how much they know. The music follows it.
  feel(dt) {
    const p = this.player; let h = this.alarm ? 0.55 : 0; for (const q of this.enemies) if (!q.dead) { const d = Math.hypot(q.x - p.x, q.z - p.z), hot = q.state === 'combat', k = hot ? 1 : /suspicious|investigate|ambush|search/.test(q.state) ? 0.62 : 0.4; h = Math.max(h, k * Math.max(hot ? 0.75 : 0, Math.min(1, 1.25 - d / 15))); }
    if (this.over) h = 0; if (this.coach) h = Math.min(h, 0.35); this.heat += (h - this.heat) * Math.min(1, dt * (h > this.heat ? 1.6 : 0.28));
  }
  pickUp(p) {
    const near = k => p.y < 0.9 && Math.hypot(p.x - k.x, p.z - k.z) < 0.95; this.packs = this.packs.filter(k => { if (!near(k)) return true; p.packs++; this.sound.own('pickup', 0.6); this.say('Health pack picked up. {heal} uses it.'); return false; });
    this.rounds = this.rounds.filter(k => { if (!near(k)) return true; p.reserve += 6; this.sound.own('ammo', 0.6); this.say('Six rounds.'); return false; });
  }

  // ---------- doors ----------
  // Doors swing away from whoever opens them, unless something stands in the way on that side.
  face(d, x, z) { if (d.leaf.every(l => l.a < 0.05)) { const away = -sideOf(d, x, z); d.side = d.sides.includes(away) ? away : d.sides[0]; } }
  open(d, who, noise) { this.face(d, who.x, who.z); for (const l of d.leaf) { l.to = 1.5; l.v = who.quiet || !noise ? 1.9 : 3; } this.sound.at('doorOpen', d.x, 1.2, d.z, who.quiet ? 0.18 : who === this.player ? 0.5 : 0.75); if (noise) this.noise(d.x, d.z, noise, 'door', who); }
  close(d, who, noise = 0) { for (const l of d.leaf) { l.to = 0; l.v = 1.7; } this.sound.at('doorOpen', d.x, 1.2, d.z, 0.4); if (noise) this.noise(d.x, d.z, noise, 'door', who); }
  // Somebody is shut into a corner by an open door: they push it to.
  free(who) { const W = this.world, d = W.doors.filter(q => q.leaf.some(l => l.to > 1.15) && Math.hypot(q.x - who.x, q.z - who.z) < 3.2 && this.time > (q.freed || 0)).sort((a, b) => Math.hypot(a.x - who.x, a.z - who.z) - Math.hypot(b.x - who.x, b.z - who.z))[0]; if (d) { d.freed = this.time + 5; this.close(d, who); } }
  crack(d, l, who) { this.face(d, who.x, who.z); l.to = AJAR; l.v = 1.2; this.sound.at('doorCrack', d.x, 1.2, d.z, who.quiet ? 0.2 : 0.5); this.noise(d.x, d.z, who.quiet ? NOISE.creak * 0.5 : NOISE.creak, 'door', who); }
  // Kicked, rammed or shot open. Whoever stands right behind it is knocked silly.
  burst(d, x, z, by = this.player) {
    this.face(d, x, z); const p = this.player, away = -sideOf(d, x, z); for (const l of d.leaf) { l.to = 1.5; l.v = 13; } d.hard = true; this.sound.at('kick', d.x, 1, d.z, 1.3, { ref: 4 }); this.noise(d.x, d.z, NOISE.kick, 'gun', by); this.fx('kick', { x: d.x, y: 1.1, z: d.z }, { x: d.nx * away, y: 0, z: d.nz * away }, 0, [d.nx * away, 0, d.nz * away]);
    const caught = q => { const t = ((q.x - d.x) * d.nx + (q.z - d.z) * d.nz) * d.side, u = (q.x - d.x) * d.ux + (q.z - d.z) * d.uz; return t > -0.1 && t < 1.25 && Math.abs(u) < 1.15; }; for (const e of this.enemies) if (e !== by && !e.dead && caught(e)) { e.damage(12, x, z, 'body'); e.daze(1.7); }
    if (by === p) { p.kick += 0.03; this.sound.own('thud', 0.5); } else if (caught(p)) { p.damage(6 * this.diff.damage, x, z); p.kick += 0.12; }
  }

  // ---------- what T would do right now ----------
  reachable(p) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), J = this.job, c = this.captive; let best = null, bs = 0;
    const offer = (kind, ref, x, z, reach, label, hold = 0, wide = 0.55, first = 0) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > reach) return; const a = d < 0.35 ? 1 : (dx * fx + dz * fz) / d; if (a < wide) return; const s = a + (1 - d / reach) * 0.5 + (hold ? 0.35 : 0) + first; if (s > bs) { bs = s; best = { kind, ref, label, hold, x, z }; } };
    if (J && !this.exit) for (const s of J.spots) { const o = s.done ? null : offerOf(this, J, s); if (o) offer(o[0], s, s.x, s.z, 1.5, o[1], o[2]); }
    if (c && !c.dead) offer('captive', c, c.x, c.z, 1.7, { tied: J.lock ? this.hasKey ? 'Unlock the cuffs' : 'Try the cuffs' : 'Cut the rope', follow: 'Tell them to wait', wait: 'Tell them to follow' }[c.state], c.state === 'tied' && (!J.lock || this.hasKey) ? 1.8 : 0, 0.7);
    if (J?.lock && !this.hasKey) for (const q of this.enemies) if (q.key && !q.dead && q.kind !== 'dog' && !/combat|ambush/.test(q.state) && Math.abs(turn(q.yaw, yawTo(q.x, q.z, p.x, p.z))) > 1.75) offer('lift', q, q.x, q.z, 1.35, 'Lift the key', 0.9, 0.5);
    for (const q of this.enemies) if (q.dead && (q.loot || q.phone)) offer('body', q, q.x, q.z, 1.45, q.phone ? q.phone === 'book' ? 'Take the notebook' : 'Take his phone' : p.bare && q.loot && !q.loot.shells && !q.key ? 'Take his gun' : q.key ? 'Take the key' : q.loot.shells ? 'Take the shotgun' : 'Search the body', q.loot?.shells || q.key ? 0.5 : 0.9, 0.4, q.phone || q.key ? 0.3 : 0);
    for (const d of this.world.doors) { if (d.leaf.some(l => l.a !== l.to)) continue; const u = Math.max(-0.6, Math.min(0.6, (p.x - d.x) * d.ux + (p.z - d.z) * d.uz + (fx * d.ux + fz * d.uz) * 0.6)), shut = d.leaf.every(l => l.a < 0.05), ajar = d.leaf.some(l => l.a < 1.2); let hx = d.x + d.ux * u, hz = d.z + d.uz * u; if (!shut && !ajar) for (const l of d.leaf) { const s = l.line || leafLine(d, l), ex = s[2] - s[0], ez = s[3] - s[1], t = Math.max(0.3, Math.min(0.9, ((p.x - s[0]) * ex + (p.z - s[1]) * ez) / (ex * ex + ez * ez))), x = s[0] + ex * t, z = s[1] + ez * t; if (Math.hypot(x - p.x, z - p.z) < Math.hypot(hx - p.x, hz - p.z)) { hx = x; hz = z; } } offer('door', d, hx, hz, 1.55, shut ? 'Open a crack' : ajar ? 'Open the door' : 'Close the door', 0, 0.62); if (best?.ref === d) best.leaf = d.leaf[u < 0 ? 0 : 1]; }
    return best;
  }
  act(u, p) {
    const q = u.ref, J = this.job;
    if (u.kind === 'door' && q.lock) { this.sound.at('doorShut', q.x, 1.2, q.z, 0.35); this.say(q.lock); return; }
    if (u.kind === 'lift') { this.gotKey(q); return; }
    if (u.kind === 'door') { if (q.leaf.every(l => l.a < 0.05)) this.crack(q, u.leaf || q.leaf[0], p); else if (q.leaf.some(l => l.a < 1.2)) this.open(q, p, p.quiet ? NOISE.creak : NOISE.door); else this.close(q, p, p.quiet ? NOISE.creak * 0.6 : NOISE.creak); }
    if (u.kind === 'body' && q.key) this.gotKey(q);
    if (u.kind === 'body' && q.phone) { const his = q.phone !== 'none', b = this.enemies.find(e => e.boss); q.phone = null; if (his) this.advance(J.spots[0]); else { this.sound.own('cloth', 0.6); this.say(`No phone. This was his double.${b.dead ? '' : ` The captain is still out there, ${whereSaid(this.named(b))}.`}`, 5200); } }
    else if (u.kind === 'body' && q.loot) { const L = q.loot; q.loot = null; this.sound.own('ammo', 0.6); if (!L.shells && p.bare) { p.bare = false; p.mag = L.rounds + 3; p.take('gun'); this.say(`His pistol, with ${p.mag} rounds in it. Your own gear is still in here somewhere.`, 4600); } else if (!L.shells) { p.reserve += L.rounds; this.say(`${L.rounds} rounds.`); } else if (p.shotgun) { p.shells += L.shells; this.say(`${L.shells} shells.`); } else { p.shotgun = true; p.tube = Math.min(5, L.shells); p.shells = L.shells - p.tube; this.say(`Shotgun, ${L.shells} shells. Everyone will hear it. {shot} draws it.`); p.take('shot'); } }
    if (/^(bomb|radio|bag)$/.test(u.kind)) use(this, J, u.kind, q);
    if (u.kind === 'captive') { if (q.state === 'tied' && J.lock && !this.hasKey) return this.needKey('Cuffed to the pipe.'); if (q.state === 'tied') { q.state = 'follow'; this.sound.own('stab', 0.4); this.advance(J.spots[0]); } else { q.state = q.state === 'follow' ? 'wait' : 'follow'; q.path = null; this.say(q.state === 'wait' ? 'Waiting here.' : 'Right behind you.'); } }
    if (u.kind === 'breaker') { // each switch feeds the lamps nearest to it; the red ones run on batteries
      const W = this.world, last = J.done + 1 >= J.need; this.sound.at('breaker', q.x, 1.3, q.z, 1.2, { ref: 3 }); this.noise(q.x, q.z, 9, 'impact');
      W.lamps.forEach((l, i) => { const own = J.spots.reduce((a, s) => Math.hypot(l.x - s.x, l.z - s.z) < Math.hypot(l.x - a.x, l.z - a.z) ? s : a); if (!(l.c[0] > 0.9 && l.c[1] < 0.3) && (own === q || last) && !W.lampOut[i]) W.lampOut[i] = 2; }); this.advance(q); }
    if (u.kind === 'case') { if (q.lock && !this.hasKey) return this.needKey('The case is locked.'); this.advance(q); }
  }
  // Somebody in here has the key. Take it off his belt from behind, or off his body.
  needKey(why) { this.asked = true; this.sound.own('click', 0.5); this.say(`${why} One of the guards has the key. He was posted ${/^near /.test(this.job.keyAt) ? this.job.keyAt : 'in ' + this.job.keyAt}.`, 5200); }
  gotKey(e) { e.key = false; this.hasKey = true; if (!e.dead) this.lifted = true; this.asked = false; this.sound.own('ammo', 0.6); this.say(e.dead ? 'You have the key.' : 'You have the key, and he has not noticed.'); }
  advance(s) {
    const J = this.job; s.done = true; J.done++; if (J.loud) J.done = J.need; const note = this.note; this.note = null; if (J.done < J.need) { this.say([note, part(J)].filter(Boolean).join(' '), note ? 4800 : undefined); return; } this.leave();
  }
  // The job is done. One way out lights up, never the nearest one. quiet: nobody has noticed, so there is no alarm.
  leave(quiet) {
    const J = this.job, p = this.player, f = this.world.flood(p.x, p.z, 999), far = e => f.get(this.world.nearest(e.x + e.nx * 0.5, e.z + e.nz * 0.5)) ?? 0, list = [...J.exits].sort((a, b) => far(b) - far(a)), pick = list.filter(e => far(e) > 14); this.exit = (pick.length ? pick : list)[(R() * Math.max(1, pick.length)) | 0]; const back = J.twist === 'backup'; this.bolt = null;
    if (!quiet) { this.raise(back ? [this.exit] : list.filter(e => e !== this.exit)); if (back) this.alarm.wave = 3; } this.say(back ? 'The power is out, and backup is coming in through your way out.' : done(J, quiet), 5200);
  }
  // The captain runs for the door that is furthest from you, as long as it is a fair way off for him too.
  wayOut(e) { const W = this.world, p = this.player, a = W.flood(e.x, e.z, 999), b = W.flood(p.x, p.z, 999), d = (f, x) => f.get(W.nearest(x.x + x.nx * 0.5, x.z + x.nz * 0.5)) ?? 99; return [...this.job.exits].sort((x, y) => (d(b, y) - d(a, y) - (d(a, y) < 14 ? 60 : 0)) - (d(b, x) - d(a, x) - (d(a, x) < 14 ? 60 : 0)))[0]; }
  gone() { this.sound.at('doorBang', this.bolt.x, 1.2, this.bolt.z, 1.2, { ref: 4 }); this.lose('He got the door open, and he will not come back here.'); }
  named(e) { return named(this.world, { x: e.x, z: e.z, nx: 0, nz: 0 }); }
  // The alarm: everyone hears roughly where you are, again and again, and more of them come in from outside.
  raise(ways) { if (this.alarm) return; this.alarm = { t: 0, tell: 0.8, wave: 7 + R() * 5, ways, sent: 0 }; this.sound.own('alarm', 0.5); }
  hunt(dt) {
    const A = this.alarm, p = this.player, W = this.world; A.t += dt; if ((A.tell -= dt) <= 0) { A.tell = 11 + R() * 4; const k = this.diff.drift * 2; for (const e of this.enemies) if (!e.dead && e.stun <= 0 && e.state !== 'combat' && e.kind !== 'marksman') e.suspect(p.x + (R() - 0.5) * k, p.z + (R() - 0.5) * k, true); }
    if (A.sent >= this.diff.wave || (A.wave -= dt) > 0) return; const e = [...A.ways].sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z)).find(q => !W.clear(p.x, p.eyeY, p.z, q.x + q.nx * 0.6, 1.5, q.z + q.nz * 0.6)); if (!e) { A.wave = 1; return; }
    const x = e.x + e.nx * 0.7, z = e.z + e.nz * 0.7, q = new Enemy(this, { kind: WAVE[A.sent % WAVE.length], route: [{ x, z }, { x: p.x, z: p.z }] }, this.def.cast.length + A.sent); q.yaw = Math.atan2(-e.nx, -e.nz); this.enemies.push(q); this.sound.at('doorBang', x, 1.2, z, 1.2, { ref: 4 }); q.suspect(p.x, p.z, true); A.sent++; A.wave = 3 + R() * 3;
  }

  // ---------- bullets ----------
  // One bullet or pellet, from o along d. m: damage by part; at: how a pellet weakens with distance; k: scale; i: which pellet.
  bullet(o, d, p, m) {
    const W = this.world, first = W.ray(o, d, 60); let wall = first, k = m.k || 1; const door = first.door || null, on = t => [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t];
    if (door) { this.fx('door', o, d, first.t, first.n, first); if (m.i < 2) this.sound.at(first.mat === 'wood' ? 'impactWood' : 'impactMetal', ...on(first.t), 0.6); if (first.mat === 'wood') { wall = W.ray(o, d, 60, true); k *= 0.6; } } // wood lets a bullet through, slower
    for (const q of W.glassOn(o, d, first.t)) this.shatter(q.p, on(q.t), q.n, d);
    for (const q of this.targets || []) { const h = Coach.hit(q, o, d, first.t); if (!h) continue; q.fell = 1.6; q.hits++; if (h.part === 'head') q.head = true; this.sound.at('impactMetal', q.x, 1.4, q.z, 1.2); this.fx('hole', o, d, h.t, [1, 0, 0]); this.hooks.mark?.(h.part); return { t: h.t, e: null, part: h.part, plate: q }; }
    const best = this.enemies.reduce((b, e) => { const h = e.hitTest(o, d, wall.t); return h && (!b || h.t < b.t) ? { ...h, e } : b; }, null), end = best ? best.t : wall.t, him = this.captive?.hitTest(o, d, end), lamp = door ? null : W.lampHit(o, d, end);
    if (lamp) { this.breakLamp(lamp.i, o, d, lamp.t); return { t: lamp.t }; }
    if (him) { this.captive.damage(m.at ? 14 : 45); this.fx('blood', o, d, him.t, null, { m: 'captive', kill: this.captive.dead, i: m.i }); return { t: him.t, door }; }
    if (best) {
      const e = best.e, un = e.state !== 'combat' && e.state !== 'ambush', plate = e.heavy && best.part !== 'legs'; e.damage(m[best.part] * (m.at ? m.at(best.t) : 1) * k, p.x, p.z, best.part); if (e.dead && m.quiet && un) this.stats.quiet++;
      this.fx(plate ? 'plate' : 'blood', o, d, best.t, null, { e, part: best.part, i: m.i, hard: m.at ? 1.5 : 1 }); if (m.i < 3) this.sound.at(plate ? 'impactMetal' : best.part === 'head' ? 'head' : 'flesh', e.x, 1.2, e.z, 1); this.hooks.mark?.(e.dead ? 'kill' : best.part); return { t: best.t, e, part: best.part, door };
    }
    if (wall.hit && !(door && wall === first)) { const [x, y, z] = on(wall.t); if (m.i < 7) this.fx('hole', o, d, wall.t, wall.n); if (m.i < 2) this.sound.at({ metal: 'impactMetal', wood: 'impactWood' }[wall.mat] || 'impact', x, y, z, 0.55); if (!m.i) this.noise(x, z, NOISE.impact, 'impact'); }
    return { t: first.t, door };
  }
  // A pane goes: loud, and there is a hole you can walk through.
  shatter(p, at, n, d) { if (p.broken) return; this.world.breakPane(p); const [x, y, z] = at; this.sound.at('glass', x, y, z, 1.5, { ref: 4 }); this.sound.at('glass', x, 0.3, z, 0.8, { ref: 3, rate: 0.72, delay: 0.09 }); this.fx('pane', { x, y, z }, d || { x: 0, y: 0, z: 0 }, 0, n, p); this.noise(x, z, NOISE.bottle * 1.2, 'bottle'); }
  // Thrown bottles: they arc, break on the first solid thing, and the smash draws enemies.
  fly(dt) {
    this.bottles = this.bottles.filter(b => {
      const v = Math.hypot(b.vx, b.vy, b.vz) || 1e-6, d = { x: b.vx / v, y: b.vy / v, z: b.vz / v }, pane = this.world.glassOn(b, d, v * dt + 0.06)[0], h = this.world.ray(b, d, v * dt + 0.06), lamp = this.world.lampHit(b, d, v * dt + 0.06, 0.16); b.spin += dt * (b.kind ? Math.min(14, v * 2) : 14); if (lamp) this.breakLamp(lamp.i, b, d, lamp.t); if (pane) { this.shatter(pane.p, [b.x, b.y, b.z], pane.n, d); b.vx *= 0.55; b.vy *= 0.55; b.vz *= 0.55; }
      if (b.kind === 'bang') { if ((b.t -= dt) <= 0) { this.bang(b); return false; } if (h.hit && v > 0.05) { const k = 0.42; if (v > 1.2) { this.sound.at('clink', b.x, b.y, b.z, Math.min(0.9, v * 0.09)); this.noise(b.x, b.z, 4, 'impact'); } const dot = b.vx * h.n[0] + b.vy * h.n[1] + b.vz * h.n[2]; b.vx = (b.vx - 2 * dot * h.n[0]) * (h.n[0] ? k : 0.8); b.vy = (b.vy - 2 * dot * h.n[1]) * (h.n[1] ? k : 0.8); b.vz = (b.vz - 2 * dot * h.n[2]) * (h.n[2] ? k : 0.8); if (h.n[1] > 0 && Math.abs(b.vy) < 0.8) b.vy = 0; if (v < 0.4) b.vx = b.vz = b.vy = 0; } else if (v > 0.05 || b.y > 0.1) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 11 * dt; } return true; }
      if (!h.hit) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 11 * dt; return true; }
      const t = Math.max(0, h.t - 0.05), x = b.x + d.x * t, y = b.y + d.y * t, z = b.z + d.z * t; this.sound.at('glass', x, y, z, 1.1, { ref: 3 }); this.fx('glass', { x, y, z }, d, 0, h.n); this.noise(x, z, NOISE.bottle, 'bottle'); return false;
    });
  }
  // Everyone who can see the burst and is not facing well away from it is blinded, you included.
  bang(b) {
    const W = this.world, y = Math.max(0.25, b.y); this.sound.at('bang', b.x, y, b.z, 1.6, { ref: 6 }); this.fx('bang', { x: b.x, y, z: b.z }, { x: 0, y: 1, z: 0 }, 0, [0, 1, 0]); this.noise(b.x, b.z, NOISE.bang, 'gun');
    const hit = (o, yaw, reach) => { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d > reach || !W.clear(o.x, o.y, o.z, b.x, y + 0.1, b.z)) return 0; const away = Math.abs(turn(yaw, yawTo(o.x, o.z, b.x, b.z))); return (1 - d / reach * 0.6) * (d < 1.5 ? 1 : away < 1.1 ? 1 : away < 2 ? 0.7 : 0.3); };
    for (const e of this.enemies) { if (b.theirs) { if (e.state === 'combat' && !e.dead) { e.think = 0; e.lurked = true; e.marked = 0; } continue; } const k = hit({ x: e.x, y: e.eyeY, z: e.z }, e.yaw, 12); if (k > 0) e.daze(5.2 * k + 0.4); }
    const p = this.player, k = hit(p.eye, p.yaw, 15); if (k > 0) { p.blind = Math.min(1.35, k * 1.45); this.sound.own('ring', 0.5 * k); }
  }
  breakLamp(i, o, d, t, theirs) { const W = this.world; if (W.lampOut[i]) return; W.lampOut[i] = 1; const l = W.lamps[i], x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (!theirs) this.stats.lamps++; this.sound.at('lamp', x, y, z, 1); this.fx('lamp', { x, y, z }, d, 0, [0, -1, 0], l); this.noise(l.x, l.z, NOISE.lamp, 'impact'); }
  playerLight() { return this.light + (this.player.torch ? 0.22 : 0) - this.player.crouch * 0.15; }
  // Tells every enemy in earshot. Walls shorten how far a noise carries.
  noise(x, z, radius, kind, source) {
    for (const e of this.enemies) {
      if (e === source || e.dead) continue; const d = Math.hypot(e.x - x, e.z - z), reach = radius * this.diff.hearing * e.K.hear * (e.chatty && radius < 20 ? 0.6 : 1); if (d > reach) continue;
      if (d < reach * Math.pow(10, -this.world.muffle(x, 1, z, e.x, 1.5, e.z).loss / 30)) e.hear(x, z, kind, d);
    }
  }
// Who does what in a fight. Whoever has you in view, or is nearest to you, keeps you busy; the next one goes round; the others come in.
  squad(dt) {
    if ((this.plan = (this.plan || 0) - dt) > 0) return; this.plan = 0.35; const p = this.player, on = this.enemies.filter(e => !e.dead && e.state === 'combat' && e.gunman && e.stun <= 0 && !e.dry); if (!on.length) return;
    this.flashOut(on); const far = e => Math.hypot(e.x - p.x, e.z - p.z), pin = on.reduce((a, b) => (b.seen > 0) - (a.seen > 0) || (b.task === 'pin') * 1.5 - (a.task === 'pin') * 1.5 + far(a) - far(b) > 0 ? b : a); if (pin.task !== 'pin') pin.hush = 0; let round = on.some(e => e !== pin && e.sub === 'flank');
    for (const e of on) { if (e === pin) { e.task = 'pin'; continue; } if (e.sub === 'flank') { e.task = 'flank'; continue; } e.task = !round && !e.seen && !e.heavy ? 'flank' : 'push'; if (e.task === 'flank') round = true; }
  }
  // One voice at a time, and not all the time.
  bark(name, e) { if (this.coach || this.time < (this.hushT || 0) || e.stun > 0) return; this.hushT = this.time + 3.5 + R() * 3; this.sound.at(name, e.x, 1.55, e.z, 1.35, { ref: 3.4 }); }
  blinded() { return this.player.blind > 0.25; }
  // You have kept your head down in one place for too long: one of them rolls something in after you. You can hear the pin.
  flashOut(on) {
    const W = WITS[this.diff.wits ?? 1], p = this.player; this.camp ||= { x: p.x, z: p.z, t: 0 }; if (Math.hypot(p.x - this.camp.x, p.z - this.camp.z) > 2.6) this.camp = { x: p.x, z: p.z, t: 0 }; else this.camp.t += 0.35;
    this.flashes ??= W.bangs; if (!this.flashes || this.coach || this.time < (this.flashT || 0) || this.camp.t < W.still || on.some(e => e.seen)) return; const w = this.world;
    for (const e of on) { const k = e.known, d = k ? Math.hypot(k.x - e.x, k.z - e.z) : 99; if (e.load > 0 || d < 4 || d > 13) continue; const at = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].map(([a, b]) => ({ x: k.x + a, z: k.z + b })).find(q => w.open(Math.floor(q.x), Math.floor(q.z)) && w.clear(e.x, 1.6, e.z, q.x, 0.9, q.z)); if (!at) continue;
      const T = 0.35 + d / 13, vx = (at.x - e.x) / T, vz = (at.z - e.z) / T; this.flashes--; this.flashT = this.time + 14; this.camp.t = 0; this.sound.at('pin', e.x, 1.4, e.z, 1.4, { ref: 3.4 }); this.hushT = 0; this.bark('bkFlash', e); if (Math.hypot(at.x - p.x, at.z - p.z) < 9) this.say('Flashbang. Look away.', 1700); e.kick = 0.6; this.bottles.push({ kind: 'bang', theirs: true, t: 1.75, x: e.x, y: 1.55, z: e.z, vx: vx * 0.96, vy: (0.25 - 1.55 + 5.5 * T * T) / T, vz: vz * 0.96, spin: 0 }); return; }
  }
  mates(me) { return this.enemies.filter(e => e !== me && !e.dead && e.state === 'combat' && e.gunman && e.stun <= 0); }
  // A radio call that went through: everyone who can walk heads for where you were last seen, not for where you are now.
  told(from, x, z) { this.quietUntil = this.time + 14; this.stats.calls = (this.stats.calls || 0) + 1; for (const e of this.enemies) if (e !== from && !e.dead && e.stun <= 0 && e.kind !== 'dog' && e.kind !== 'marksman' && e.state !== 'combat') { this.sound.at('radio', e.x, 1.4, e.z, 0.7, { ref: 2.4, delay: R() * 0.3 }); e.suspect(x + (R() - 0.5) * 3, z + (R() - 0.5) * 3, true); } this.say('They all know where you were seen. Move.', 2600); }
  calling(e) { const p = this.player; if (Math.hypot(e.x - p.x, e.z - p.z) < 22) this.say('He is calling it in. Two seconds to stop him.', 2000); }
  fx(...a) { this.hooks.fx?.(...a); }
  hurt(angle) { this.hooks.hurt?.(angle); }
  say(t, ms) { this.hooks.say?.(t, ms); }
  killed(e) { this.hooks.killed?.(e); { const m = this.enemies.filter(q => q !== e && !q.dead && q.gunman && q.state === 'combat').sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0]; if (m && Math.hypot(m.x - e.x, m.z - e.z) < 12 && R() < 0.6) this.bark('bkDown', m); } if (!this.left && !this.job && !this.coach) this.win(); }
  win() { if (!this.over) { this.over = 'won'; this.hooks.end?.('won'); } }
  lose(why) { if (!this.over) { this.over = 'lost'; this.why = why || ''; this.hooks.end?.('lost'); } }
  // The line at the top of the screen.
  get order() {
    if (this.coach) return this.coach.order; const J = this.job, say = n => n.startsWith('near ') ? 'near ' + n.slice(5).toUpperCase() : n.toUpperCase(); if (!J) return this.left === 1 ? '1 target left' : `${this.left} targets left`;
    if (this.exit) { const where = say(named(this.world, this.exit)); return `${J.kind === 'rescue' ? 'Bring the hostage' : 'Get'} to the exit ${where.startsWith('near') ? where : 'in ' + where}`; }
    return order(this, J);
  }
}

// How well it went: a score out of 100, a letter, and anything worth a mention.
export const PAR = [260, 350, 430, 520, 520, 520, 520, 999];
export function rate(g) {
  const p = g.player, s = g.stats, n = g.start, acc = p.shots ? p.hits / p.shots : 1, cl = x => Math.max(0, Math.min(1, x)), par = PAR[g.stage] || 300;
  const rows = [['Speed', 25 * (g.job?.kind === 'bombs' ? cl(0.35 + g.job.left / g.job.time * 1.6) : cl(1.5 - g.time / par * 0.75))], ['Aim', 20 * cl(acc / 0.65)], ['Unhurt', 25 * cl(1 - s.hurt / 140)], g.job?.kind === 'send' ? ['Held', 30 * cl(1 - (g.job.offs || 0) / 4 - (g.job.stray || 0) / 60)] : ['Unseen', 30 * cl(1 - s.alerts / n)]].map(([k, v]) => [k, Math.round(v)]), extra = g.rules.size * 5; if (extra) rows.push(['Tougher rules', extra]); const score = Math.min(100, rows.reduce((a, r) => a + r[1], 0));
  const medals = []; if (!s.alerts) medals.push('Ghost: nobody ever saw you'); if (!s.hurt) medals.push('Untouched: not a scratch'); if (p.shots >= 5 && acc >= 0.75) medals.push('Marksman: three shots in four landed'); if (p.heads >= n / 2) medals.push('Headhunter: half of them never felt it'); if (s.blade >= 3) medals.push('Cold steel: three or more with the knife'); if (s.lamps >= 4) medals.push('Lights out: four lamps shot down'); if (g.job && g.job.kind !== 'target' && !g.enemies.some(e => e.dead)) medals.push('Merciful: in and out, and nobody died'); if (g.lifted) medals.push('Light fingers: he never missed the key'); if (g.captive && g.captive.hp >= 60) medals.push('Safe hands: the hostage was never hit'); if (g.job) medals.push(...praise(g, g.job));
  return { score, grade: score >= 86 ? 'S' : score >= 72 ? 'A' : score >= 56 ? 'B' : score >= 40 ? 'C' : 'D', rows, medals };
}
