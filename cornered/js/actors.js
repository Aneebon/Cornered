// The player and the enemies. No drawing here, only rules, so all of it can be tested without a screen.
import { segDist, sideOf } from './world.js';
import { spare, WALL_H } from './levels.js';
import { leafLine } from './plan.js';

import { NOISE, MAG, RELOAD, LEAN, HEAL, PACK, DRAW, FIT, FUSE, REACH_UP, TUBE, SHELL, PUMP, PELLETS, CUTS, PACE, RECOIL, KIND, GAIT, CALL, BUTT, FISTS, COMBO, CLOSE, TASK, WITS } from './tune.js';
export { NOISE, MAG, RELOAD, LEAN, HEAL, PACK, DRAW, FIT, FUSE, REACH_UP, TUBE, SHELL, PUMP, PELLETS, CUTS, KIND, FISTS } from './tune.js';

const cl = (x, a, b) => Math.max(a, Math.min(b, x));
// Damage of one shotgun pellet, by distance.
export const pellet = t => 17 * cl(1.25 - t / 15, 0.28, 1);
const R = Math.random, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const turn = (a, b) => { let d = (b - a) % 6.283185; if (d > 3.141593) d -= 6.283185; if (d < -3.141593) d += 6.283185; return d; };
export const yawTo = (ax, az, bx, bz) => Math.atan2(ax - bx, az - bz);
const gauss = () => (R() + R() + R() - 1.5) * 0.82;

export class Player {
  constructor(game, [x, z, yaw]) {
    Object.assign(this, { shotgun: false, tube: 0, shells: 0, use: null, useT: 0, used: false, game, x, y: 0, z, yaw, pitch: 0, vy: 0, vx: 0, vz: 0, hp: 100, mag: MAG, reserve: spare(game.stage, game.level), packs: game.diff.packs, bottles: game.diff.bottles, bangs: game.diff.bangs, can: false, canLife: game.diff.can, fit: 0, blind: 0, heal: 0, silent: false, throwT: 0, noiseR: 0, lean: 0, crouch: 0, ads: 0, reload: 0, cool: 0, kick: 0, kickYaw: 0, stride: 0, bob: 0, speed: 0, air: false, sprint: false, cut: null, cuts: 0, weapon: 'gun', draw: 0, climb: null, ledge: null, ledgeT: 0, bloom: 0, calm: 9, run: 0, slide: 0, slideT: 0, crouchKey: false, fist: 2, fistT: 9, torch: true, shots: 0, hits: 0, heads: 0, hurtT: 0 });
  }
  get right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }
  get eyeY() { return Math.min(this.y + 1.62 - this.crouch * 0.58 - Math.abs(this.lean) * 0.07, WALL_H - 0.17); }
  // The head really moves when leaning: this is the point used to see, to shoot from, and to be shot at.
  get eye() { const r = this.right; return { x: this.x + r.x * this.lean * LEAN, y: this.eyeY, z: this.z + r.z * this.lean * LEAN }; }
  get chest() { const r = this.right; return { x: this.x + r.x * this.lean * LEAN * 0.4, y: this.eyeY - 0.45, z: this.z + r.z * this.lean * LEAN * 0.4 }; }
  get dir() { const p = this.pitch + this.kick, y = this.yaw + this.kickYaw, c = Math.cos(p); return { x: -Math.sin(y) * c, y: Math.sin(p), z: -Math.cos(y) * c }; }

  update(dt, k) {
    const g = this.game, w = g.world;
    this.cool -= dt; this.throwT = Math.max(0, this.throwT - dt * 3); this.noiseR = Math.max(0, this.noiseR - dt * 14); this.hurtT = Math.max(0, this.hurtT - dt); this.draw = Math.max(0, this.draw - dt); this.blind = Math.max(0, this.blind - dt * (this.blind > 0.6 ? 0.55 : 0.32));
    if (this.fit > 0) { const b = this.fit; this.fit = Math.max(0, b - dt); if (b > 0.45 && this.fit <= 0.45) { this.can = !this.can; g.sound.own('canOn', 0.5); } }
    this.fistT += dt; if (this.cut) { const c = this.cut, m = c.kind === 'fist' ? FISTS[c.n] : CUTS[c.kind], b = c.t; c.t += dt; if (b < m.at && c.t >= m.at) c.kind === 'fist' ? this.hitWith(m) : this.land(c, m); if (c.t >= m.dur) this.cut = null; }
    this.calm += dt; { const r = RECOIL[this.weapon === 'shot' ? 'shot' : 'gun'], back = this.calm > r.hold ? r.settle : 0.9; this.kick = ease(this.kick, 0, back, dt); this.kickYaw = ease(this.kickYaw, 0, back, dt); if (this.calm > r.hold + 0.16) this.run = Math.max(0, this.run - dt * 9); } this.bloom = ease(this.bloom, 0, 5, dt);
    this.reachFor(dt, k); if (this.climb) { this.climbing(dt, k); return; }
    // Lean, limited by whatever is beside the head.
    let want = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (want) { const r = this.right, o = { x: this.x, y: this.eyeY, z: this.z }, h = w.ray(o, { x: r.x * want, y: 0, z: r.z * want }, LEAN + 0.2); want *= cl((h.t - 0.2) / LEAN, 0, 1); }
    this.lean = ease(this.lean, want, 11, dt); if (Math.abs(this.lean) < 0.002) this.lean = 0;
    const up = this.crouch > 0.3 && !k.crouch && !w.clear(this.x, this.y + 1, this.z, this.x, this.y + 1.7, this.z);
    this.low = this.y + 1.76 > WALL_H; if (k.crouch && !this.crouchKey) this.startSlide(k); this.crouchKey = !!k.crouch; this.slideT = Math.max(0, this.slideT - dt); this.crouch = ease(this.crouch, k.crouch || up || this.low || this.slide ? 1 : 0, this.slide ? 13 : 10, dt); this.ads = ease(this.ads, k.aim && this.weapon !== 'knife' && !this.draw && !this.cut && !this.reload && !this.sprint ? 1 : 0, 14, dt);
    // Move.
    let f = (k.fwd ? 1 : 0) - (k.back ? 1 : 0), s = (k.strafeR ? 1 : 0) - (k.strafeL ? 1 : 0); const l = Math.hypot(f, s); if (l) { f /= l; s /= l; }
    this.sprint = !!(k.sprint && f > 0 && !k.crouch && !k.aim && !this.heal && Math.abs(this.lean) < 0.15); if (this.sprint) this.silent = false;
    const top = this.sprint ? PACE.sprint : this.silent ? PACE.silent : k.crouch || this.low ? PACE.crouch : PACE.walk, v = top * (k.aim && this.weapon !== 'knife' ? 0.6 : 1) * (this.weapon === 'knife' ? 1.08 : this.weapon === 'shot' ? 0.95 : 1) * (Math.abs(this.lean) > 0.2 ? 0.5 : 1), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    if (this.slide) this.sliding(dt, k); else { // Weight: quick to set off, a touch quicker to plant a foot and turn, and a run takes a few steps to build.
      const tx = (-sn * f + cs * s) * v, tz = (-cs * f - sn * s) * v, now = Math.hypot(this.vx, this.vz), turnBack = l && now > 0.6 && (this.vx * tx + this.vz * tz) / (now * v) < 0.3, a = this.air ? 2 : !l ? PACE.stop : turnBack ? PACE.turn : this.sprint && now > PACE.walk * 0.9 ? 5.5 : PACE.start; this.vx = ease(this.vx, tx, a, dt); this.vz = ease(this.vz, tz, a, dt); if (!l && now < 0.04) this.vx = this.vz = 0; }
    const ox = this.x, oz = this.z; this.bump = null; w.move(this, this.vx * dt, this.vz * dt, 0.3, 1.7 - this.crouch * 0.6); const d = Math.hypot(this.x - ox, this.z - oz); this.speed = ease(this.speed, d / dt, 12, dt);
    // Lean on a door that is ajar and it opens. Hit one at a run and it flies open. Shove an open one from behind and it swings shut.
    if (this.bump && l) { const b = this.bump, push = this.sprint && this.speed > 2.6, behind = Math.abs((this.x - b.d.x) * b.d.ux + (this.z - b.d.z) * b.d.uz) > 0.95; if (b.l.a > 1.2 && behind && b.l.to > 1 && f > 0 && (this.shove = (this.shove || 0) + dt) > 0.3) { this.shove = 0; g.close(b.d, this, NOISE.creak); } if (push && b.d.leaf.every(q => q.to < 1.4)) g.burst(b.d, this.x, this.z); else if (b.l.a > 0.1 && b.l.to > 0 && b.l.to < 1.4 && f > 0) g.open(b.d, this, this.quiet ? NOISE.creak * 0.5 : NOISE.creak); }
    // Space climbs whatever is in front of you if it can be climbed, and jumps otherwise.
    if ((this.ledgeT -= dt) < 0 || (k.jump && !this.jumped)) { this.ledgeT = 0.1; this.ledge = this.findLedge(); } if (k.jump && !this.jumped && f > 0 && this.speed > 1.9 && !this.cut) { const o = this.findVault(); if (o) { this.startClimb(o); return; } } if (k.jump && this.ledge && this.vy < 3.4 && !this.cut) { this.startClimb(this.ledge); return; } this.jumped = k.jump;
    const gy = w.ground(this, 0.3); if (k.jump && !this.air && this.crouch < 0.4) { this.vy = 4.7; this.air = true; }
    this.vy -= 13 * dt; this.y += this.vy * dt;
    if (this.y <= gy) { if (this.air && this.vy < -2) { this.step(0.9, NOISE.land); } this.y = gy; this.vy = 0; this.air = false; } else if (this.y > gy + 0.05) this.air = true;
    // Footsteps make noise that depends on pace and floor.
    if (!this.air && !this.slide) { this.stride += d; this.bob += d; const len = this.sprint ? 1.25 : k.crouch ? 0.75 : 0.9; if (this.stride > len) { this.stride = 0; if (this.silent) g.sound.own(this.underfoot().name, 0.03); else this.step(this.sprint ? 0.62 : k.crouch ? 0.09 : 0.26, this.sprint ? NOISE.sprint : k.crouch ? NOISE.crouch : NOISE.walk); } }
    if (this.heal > 0) { this.heal = Math.max(0, this.heal - dt); if (!this.heal) { this.hp = Math.min(100, this.hp + PACK); g.say(this.packs ? `Patched up. ${this.packs} left.` : 'Patched up. That was the last pack.'); } }
    // The shotgun takes one shell at a time, until it is full, you run out, or you fire.
    if (this.reload > 0 && this.weapon === 'shot') { this.reload = Math.max(0, this.reload - dt); if (!this.reload) { this.tube++; this.shells--; g.sound.own('shellIn', 0.55); this.make(NOISE.reload * 0.7, 'reload'); if (this.tube < TUBE && this.shells) this.reload = SHELL; else { this.cool = Math.max(this.cool, 0.4); g.sound.own('pump', 0.5); } } }
    // Reload in stages; the last stage is what fills the magazine.
    else if (this.reload > 0) {
      const b = this.reload; this.reload = Math.max(0, b - dt); const p = t => b > RELOAD - t && this.reload <= RELOAD - t;
      if (p(0.3)) { g.sound.own('magOut', 0.5); this.make(NOISE.reload, 'reload'); } if (p(0.62)) g.sound.own('magDrop', 0.3); if (p(1.1)) g.sound.own('magIn', 0.6); if (p(1.5)) g.sound.own('slide', 0.6);
      if (!this.reload) { const n = Math.min(MAG - this.mag, this.reserve); this.mag += n; this.reserve -= n; }
    }
  }
  // The top of the nearest obstacle ahead, if arms can reach it and there is room to get on.
  findLedge() {
    const w = this.game.world, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); let best = null, bs = 0.55;
    for (const b of w.props) {
      const top = b.y1 - this.y; if (top < 0.4 || top > REACH_UP || b.y1 > WALL_H - 1.05) continue; const cx = cl(this.x, b.x0, b.x1), cz = cl(this.z, b.z0, b.z1), dx = cx - this.x, dz = cz - this.z, d = Math.hypot(dx, dz); if (d > 0.72 || d < 0.01) continue;
      const a = (dx * fx + dz * fz) / d; if (a < bs) continue; const inx = Math.min(0.3, (b.x1 - b.x0) / 2), inz = Math.min(0.3, (b.z1 - b.z0) / 2), x = cl(cx + fx * 0.32, b.x0 + inx, b.x1 - inx), z = cl(cz + fz * 0.32, b.z0 + inz, b.z1 - inz);
      if (w.at(x, z) || w.props.some(o => o !== b && o.y1 > b.y1 + 0.1 && o.y0 < b.y1 + 1 && x > o.x0 - 0.2 && x < o.x1 + 0.2 && z > o.z0 - 0.2 && z < o.z1 + 0.2)) continue; bs = a; best = { x, z, y: b.y1, mat: b.mat };
    }
    return best;
  }
  // Something low and narrow right in front, with clear floor on the far side: go over it without stopping.
  findVault() {
    const w = this.game.world, V = PACE.vault, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); let best = null, bd = 1.35;
    for (const b of w.props) {
      const top = b.y1 - this.y; if (top < V.low || top > V.high) continue; let t0 = 0, t1 = 9; for (const [o, d, lo, hi] of [[this.x, fx, b.x0, b.x1], [this.z, fz, b.z0, b.z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t0 = 99; continue; } const a = (lo - o) / d, c = (hi - o) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); } if (t0 >= t1 || t0 > bd || t1 - t0 > V.deep) continue;
      const e = t1 + 0.42, x = this.x + fx * e, z = this.z + fz * e, room = (px, pz, y) => !w.at(px, pz) && [[0.28, 0], [-0.28, 0], [0, 0.28], [0, -0.28]].every(([a, c]) => !w.at(px + a, pz + c)) && !w.props.some(q => q !== b && q.y1 > y + 0.1 && q.y0 < y + 1.2 && px > q.x0 - 0.28 && px < q.x1 + 0.28 && pz > q.z0 - 0.28 && pz < q.z1 + 0.28);
      if (!room(x, z, 0) || !room(this.x + fx * (t0 + t1) / 2, this.z + fz * (t0 + t1) / 2, b.y1) || w.doors.some(d => d.leaf.some(l => { const s = l.line || leafLine(d, l); return w.near(s, { x, z }, 0.35) || w.near(s, { x: this.x + fx * t1, z: this.z + fz * t1 }, 0.35); }))) continue; bd = t0; best = { x, z, y: w.ground({ x, y: 0.05, z }, 0.3), over: b.y1, mat: b.mat, vault: true, len: e };
    }
    return best;
  }
  // Crouch out of a sprint and you go down on one hip and keep going.
  startSlide(k) { if (this.slide || this.slideT || this.air || this.climb || this.heal || this.speed < 3.5 || !k.fwd || k.back) return false; const S = PACE.slide, v = Math.hypot(this.vx, this.vz) || 1; this.slide = S.dur; this.slideT = S.dur + S.rest; this.slideX = this.vx / v; this.slideZ = this.vz / v; this.sprint = false; this.game.sound.own('cloth', 0.9, 1.5); this.game.sound.own(this.underfoot().name, 0.6, 0.72); this.game.sound.own('gravel', 0.35, 0.8, 0.08); this.make(NOISE.slide * this.underfoot().noise, 'step'); return true; }
  sliding(dt, k) { const S = PACE.slide; this.slide = Math.max(0, this.slide - dt); const v = 1.4 + (S.v - 1.4) * Math.sqrt(this.slide / S.dur), steer = (k.strafeR ? 1 : 0) - (k.strafeL ? 1 : 0), cs = Math.cos(this.yaw), sn = Math.sin(this.yaw); this.slideX += cs * steer * dt * 0.8; this.slideZ -= sn * steer * dt * 0.8; const l = Math.hypot(this.slideX, this.slideZ) || 1; this.vx = this.slideX / l * v; this.vz = this.slideZ / l * v; if (this.speed < 0.9 && this.slide < S.dur - 0.25 || k.jump) this.slide = 0; }
  startClimb(l) { const h = l.y - this.y, V = PACE.vault; this.climb = { t: 0, dur: l.vault ? V.dur * cl(l.len / 1.9, 0.8, 1.25) : 0.42 + h * 0.36, x0: this.x, y0: this.y, z0: this.z, v0: Math.max(2.2, this.speed), ...l }; this.reload = 0; this.heal = 0; this.slide = 0; if (!l.vault) { this.sprint = false; this.vx = this.vz = 0; } this.air = false; this.vy = 0; this.game.sound.own('climb', 0.55); this.make(l.vault ? NOISE.vault : NOISE.climb, 'step'); }
  climbing(dt, k) {
    const c = this.climb; c.t += dt; const q = Math.min(1, c.t / c.dur); this.lean = ease(this.lean, 0, 11, dt); this.ads = ease(this.ads, 0, 14, dt);
    if (c.vault) { // one hand down, legs through, and off the other side at the speed you came in with
      this.x = c.x0 + (c.x - c.x0) * q; this.z = c.z0 + (c.z - c.z0) * q; const lift = c.over + 0.06; this.y = q < 0.45 ? c.y0 + (lift - c.y0) * sm(0, 0.45, q) : lift + (c.y - lift) * sm(0.55, 1, q); this.crouch = ease(this.crouch, q < 0.8 ? 0.75 : 0, 12, dt); this.speed = ease(this.speed, 3, 6, dt);
      if (q >= 1) { const v = Math.min(c.v0, PACE.sprint), l = Math.hypot(c.x - c.x0, c.z - c.z0) || 1; this.vx = (c.x - c.x0) / l * v; this.vz = (c.z - c.z0) / l * v; this.climb = null; this.ledge = null; this.y = c.y; this.jumped = true; this.step(0.7, NOISE.vault * 0.8); } return; }
    this.y = c.y0 + (c.y - c.y0) * sm(0, 0.72, q); const f = sm(0.42, 1, q); this.x = c.x0 + (c.x - c.x0) * f; this.z = c.z0 + (c.z - c.z0) * f; this.speed = ease(this.speed, 0, 8, dt); this.low = c.y + 1.76 > WALL_H; this.crouch = ease(this.crouch, q < 0.85 || this.low || k.crouch ? 1 : 0, 7, dt);
    if (q >= 1) { this.climb = null; this.ledge = null; this.y = c.y; this.vy = 0; this.jumped = true; this.game.sound.own(c.mat === 'metal' ? 'metal' : c.mat === 'wood' ? 'wood' : 'concrete', 0.4); this.make(NOISE.climb, 'step'); }
  }
  get quiet() { return this.silent || this.crouch > 0.5; }
  // T works on whatever you are looking at: a door, a body, or the thing you came for. Some of it takes a moment.
  reachFor(dt, k) {
    const g = this.game, was = this.use; this.use = this.hp > 0 && !this.climb && !this.heal && !g.over ? g.reachable(this) : null; const u = this.use, same = u && was && u.ref === was.ref && u.kind === was.kind;
    if (!same) this.useT = 0; if (!k.use) { this.useT = 0; this.used = false; return; } if (!u || this.used) return;
    if (!u.hold) { this.used = true; g.act(u, this); return; } if (!this.useT) { g.sound.own(u.kind === 'captive' ? 'cloth' : u.kind === 'breaker' ? 'gearOwn' : 'rummage', 0.5); this.make(u.kind === 'breaker' ? 4 : 2, 'step'); } this.useT += dt; if (this.useT >= u.hold) { this.useT = 0; this.used = true; g.act(u, this); }
  }
  // Swap between pistol, knife and, once you have one, the shotgun.
  take(w) { if (w === 'gun' && this.bare) { this.game.say('They have your gun. Find your gear.'); return false; } if ((w === 'shot' && !this.shotgun) || w === this.weapon || this.climb || this.heal || this.hp <= 0) return false; this.weapon = w; this.draw = DRAW; this.reload = this.fit = 0; this.cut = null; this.game.sound.own(w === 'knife' ? 'unsheathe' : w === 'shot' ? 'pump' : 'holster', 0.5); return true; }
  next(step) { const a = [...(this.bare ? [] : ['gun']), 'knife', ...(this.shotgun ? ['shot'] : [])]; return this.take(a[(a.indexOf(this.weapon) + step + a.length) % a.length]); }
  // On top of something you are heard on that, not on the floor below.
  underfoot() { const w = this.game.world, b = this.y > 0.3 && w.props.find(o => Math.abs(o.y1 - this.y) < 0.12 && this.x > o.x0 - 0.25 && this.x < o.x1 + 0.25 && this.z > o.z0 - 0.25 && this.z < o.z1 + 0.25); return b ? { name: b.mat === 'metal' ? 'metal' : b.mat === 'wood' ? 'wood' : 'concrete', noise: b.mat === 'metal' ? 1.4 : 1.1 } : w.surface(this.x, this.z); }
  step(gain, radius) { const g = this.game, s = this.underfoot(); g.sound.own(s.name, gain); this.make(radius * s.noise, 'step'); }
  // Any noise the player makes. The mini-map draws this radius as a ring.
  make(radius, kind) { this.noiseR = Math.max(this.noiseR, radius); this.game.noise(this.x, this.z, radius, kind); }
  useKit() { if (this.heal || this.climb || !this.packs || this.hp >= 100 || this.hp <= 0) { if (!this.packs && this.hp > 0) this.game.say('No health packs. Look for the green crosses on the map.'); return false; } this.packs--; this.heal = HEAL; this.reload = 0; this.game.sound.own('heal', 0.7); return true; }
  throwBottle() {
    const g = this.game; if (!this.bottles || this.throwT > 0 || this.heal || this.climb || this.hp <= 0) return false; this.bottles--; this.throwT = 1; const o = this.eye, d = this.dir;
    g.sound.own('throw', 0.4); g.bottles.push({ x: o.x + d.x * 0.3, y: o.y - 0.05, z: o.z + d.z * 0.3, vx: d.x * 12 + this.vx * 0.5, vy: d.y * 12 + 2.4, vz: d.z * 12 + this.vz * 0.5, spin: 0 }); return true;
  }
  // The suppressor screws on and off, and wears out.
  toggleCan() {
    const g = this.game; if (this.fit || this.reload || this.heal || this.climb || this.cut || this.weapon !== 'gun' || this.draw > 0.1 || this.hp <= 0) return false; if (!this.can && this.canLife <= 0) { g.say('The suppressor is worn out.'); return false; }
    this.fit = FIT; g.say(this.can ? 'Suppressor off.' : `Suppressor on. Good for ${this.canLife} quiet shots.`); return true;
  }
  throwBang() {
    const g = this.game; if (this.throwT > 0 || this.heal || this.climb || this.hp <= 0) return false; if (!this.bangs) { g.say('No flashbangs left.'); return false; } this.bangs--; this.throwT = 1; const o = this.eye, d = this.dir;
    g.sound.own('throw', 0.4); g.sound.own('pin', 0.4); g.bottles.push({ kind: 'bang', t: FUSE, x: o.x + d.x * 0.3, y: o.y - 0.05, z: o.z + d.z * 0.3, vx: d.x * 11 + this.vx * 0.5, vy: d.y * 11 + 2.2, vz: d.z * 11 + this.vz * 0.5, spin: 0 }); return true;
  }
  startReload() { if (this.weapon === 'shot') { if (this.reload || this.heal || this.climb || this.cut || this.draw > 0.1 || this.tube >= TUBE || !this.shells) return false; this.reload = SHELL + 0.25; return true; } if (this.fit || this.reload || this.heal || this.climb || this.cut || this.weapon !== 'gun' || this.draw > 0.1 || this.mag >= MAG || !this.reserve) return false; this.reload = RELOAD; return true; }

  shoot() {
    const g = this.game, big = this.weapon === 'shot'; if (this.weapon === 'knife') return this.strike('slash'); if (big && this.reload && this.tube) this.reload = 0;
    if (this.cool > 0 || this.fit || this.reload || this.heal || this.climb || this.cut || this.draw > 0.12) return false;
    if (big ? !this.tube : !this.mag) { this.cool = 0.3; g.sound.own('click', 0.5); if (big ? this.shells : this.reserve) this.startReload(); else g.say(big ? 'The shotgun is empty. {gun} draws the pistol.' : this.shotgun && this.tube + this.shells ? 'The pistol is empty. {shot} draws the shotgun.' : 'Out of ammunition. {blade} draws the knife.'); return false; }
    this.shots++; const quiet = !big && this.can; if (big) { this.tube--; this.cool = PUMP; this.racked = false; } else { this.mag--; this.cool = 0.17; }
    g.sound.own(big ? 'shotgun' : quiet ? 'gunQuiet' : 'gun', quiet ? 0.6 : big ? 0.95 : 0.8); if (big) g.sound.own('pump', 0.55, 1, 0.34); this.make(big ? NOISE.shotgun : quiet ? NOISE.hiss : NOISE.gunshot, 'gun'); if (quiet && !this.lasting && !--this.canLife) { this.can = false; g.say('The suppressor is worn out. Everyone hears the next one.'); }
    const sp = big ? 0.042 * (1 - this.ads * 0.25) + (this.air ? 0.03 : 0) : (0.024 * (1 - this.ads) + 0.0022) + this.speed * 0.007 * (1 - this.ads * 0.6) + this.bloom * 0.011 + (this.air ? 0.05 : 0) + (this.slide ? 0.012 : 0), o = this.eye, aim = this.sight || this.dir; let hit = false, head = false, blown = null;
    for (let i = 0; i < (big ? PELLETS : 1); i++) {
      const d = { x: aim.x + gauss() * sp, y: aim.y + gauss() * sp, z: aim.z + gauss() * sp }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
      const r = g.bullet(o, d, this, big ? { head: 1.7, body: 1, legs: 0.7, at: pellet, i } : { head: 120, body: 42, legs: 28, k: quiet ? 0.88 : 1, quiet, i }); if (r.e) { hit = true; if (r.part === 'head') head = true; } if (big && r.door && r.t < 3.2) blown = r.door;
      if (!big || i < 4) g.fx('shot', o, d, r.t, null, big && i ? 'extra' : big ? 'shotgun' : null);
    }
    if (hit) this.hits++; if (head) this.heads++; if (blown) g.burst(blown, this.x, this.z);
    this.jolt(big ? 'shot' : 'gun', quiet); this.bloom = Math.min(1.6, this.bloom + (big ? 1.2 : 0.55)); return true;
  }
  // Recoil. A single calm shot barely moves you; a string of them climbs, always along the same path, until you pull it down or stop.
  jolt(kind, quiet) {
    const r = RECOIL[kind], n = Math.min(r.most, this.run), steady = (1 - this.ads * 0.28) * (1 - this.crouch * 0.22) * (this.air ? 1.6 : 1 + this.speed * 0.06) * (quiet ? 0.8 : 1) * this.game.diff.kick, up = r.up * (1 + n * r.grow) * steady;
    this.kick = Math.min(0.42, this.kick + up * (1 - r.keep)); this.pitch = Math.min(1.45, this.pitch + up * r.keep); this.kickYaw += r.wide * (r.side[Math.floor(this.run) % r.side.length] * (0.5 + n * 0.16) + (R() - 0.5) * 0.35) * steady; this.run = Math.min(40, this.run + 1); this.calm = 0;
    if (r.back && !this.air) { const k = r.back * (1 - this.crouch * 0.6); this.vx += Math.sin(this.yaw) * k; this.vz += Math.cos(this.yaw) * k; }
  }
  // Moving the mouse. Pulling down while the muzzle is up brings the muzzle down first, so fighting the climb does not leave you staring at the floor.
  look(yaw, pitch) { this.yaw += yaw; if (pitch < 0 && this.kick > 0.002) { const k = Math.min(this.kick, -pitch); this.kick -= k; pitch += k; } this.pitch = cl(this.pitch + pitch, -1.45, 1.45); }
  // Hands. Keep pressing and it goes punch, gun, boot. The boot sends him flying. From behind, one blow to the neck is the end of it.
  punch() {
    if (this.cut || this.heal || this.climb || this.slide || this.hp <= 0) return false; let n = this.fistT < COMBO ? (this.fist + 1) % 3 : 0; if (n === 1 && this.weapon === 'knife') n = 0; this.reload = 0; this.fit = 0;
    this.fist = n; this.fistT = -FISTS[n].dur; this.cut = { kind: 'fist', n, t: 0 }; this.game.sound.own('swing', 0.5, n === 2 ? 0.8 : 1.1); this.make(NOISE.strike, 'step'); return true;
  }
  hitWith(m) {
    const g = this.game, o = this.eye, dir = this.dir, e = this.inReach(o, m.reach);
    if (e) {
      const d = Math.hypot(e.x - o.x, e.z - o.z) || 1, behind = Math.abs(turn(e.yaw, yawTo(e.x, e.z, this.x, this.z))) > 1.75 && e.state !== 'combat', big = m.name === 'kick'; this.hits++; this.shots++; this.kick += big ? 0.03 : 0.012;
      if (behind && e.kind !== 'dummy') { g.sound.at('whack', e.x, 1.4, e.z, 0.8); e.damage(999, this.x, this.z, 'body', true); g.stats.blade++; g.stats.quiet++; } else { g.sound.at(big ? 'thud' : 'whack', e.x, 1.3, e.z, 1.1); if (big) g.sound.at('gear', e.x, 1.2, e.z, 0.9); g.fx('punch', { x: o.x, y: big ? 1.05 : 1.45, z: o.z }, { x: (e.x - o.x) / d, y: 0, z: (e.z - o.z) / d }, d - 0.2, null, m.name); e.struck(m, this.x, this.z); this.make(4, 'impact'); }
      if (e.dead) g.stats.fists = (g.stats.fists || 0) + 1; g.hooks.mark?.(e.dead ? 'kill' : 'body'); return;
    }
    if (this.smash(o, dir)) return; const w = g.world.ray(o, dir, 1.05); if (w.door && w.door.leaf.every(q => q.a < 0.8) && !w.door.lock) { g.burst(w.door, this.x, this.z); return; } if (w.hit) { g.sound.at('thud', o.x + dir.x * w.t, o.y + dir.y * w.t, o.z + dir.z * w.t, 0.4); this.make(3.5, 'impact'); this.kick += 0.02; }
  }
  smash(o, dir) { const g = this.game, q = g.world.glassOn(o, dir, 1.2)[0]; if (!q) return false; g.shatter(q.p, [o.x + dir.x * q.t, o.y + dir.y * q.t, o.z + dir.z * q.t], q.n, dir); return true; }
  // Whoever is nearest in front, within arm's length and not behind something.
  inReach(o, reach) { const g = this.game; let best = null, bd = reach; for (const e of g.enemies) { const d = Math.hypot(e.x - o.x, e.z - o.z); if (e.dead || d > bd || Math.abs(turn(this.yaw, yawTo(o.x, o.z, e.x, e.z))) > (d < 0.8 ? 1.2 : 0.75) || !g.world.clear(o.x, Math.min(o.y, 1.7), o.z, e.x, 1.3, e.z)) continue; best = e; bd = d; } return best; }
  // Knocked about by somebody else's hands: your feet, your aim and whatever you were doing.
  shoved(fromYaw, push, jolt) { this.vx -= Math.sin(fromYaw) * push; this.vz -= Math.cos(fromYaw) * push; this.kick += jolt; this.kickYaw += (R() - 0.5) * jolt * 1.4; this.calm = 0; this.reload = this.weapon === 'shot' ? 0 : this.reload; this.slide = 0; if (jolt > 0.08) this.reload = this.heal = this.fit = 0; this.game.sound.own('thud', 0.8); }
  // The blade.
  strike(kind = 'stab') {
    if (this.cut || this.heal || this.climb || this.hp <= 0) return false; if (this.weapon !== 'knife' || this.draw > 0.12) return false;
    this.cut = { kind, t: 0, side: this.cuts++ % 2 }; this.game.sound.own('swing', kind === 'slash' ? 0.5 : 0.62); this.make(NOISE.strike, 'step'); return true;
  }
  land(c, m) {
    const g = this.game, o = this.eye, dir = this.dir, best = this.inReach(o, m.reach), bd = best ? Math.max(0.1, Math.hypot(best.x - o.x, best.z - o.z)) : m.reach;
    if (best) { const behind = Math.abs(turn(best.yaw, yawTo(best.x, best.z, this.x, this.z))) > 1.75, silent = behind || (best.state !== 'combat' && best.state !== 'ambush'); this.hits++; this.shots++; const d = { x: (best.x - o.x) / bd, y: 0, z: (best.z - o.z) / bd }; g.sound.at('stab', best.x, 1.3, best.z, 0.9); best.damage(silent || best.kind === 'dog' ? 999 : m.dmg, this.x, this.z, 'body', silent); g.fx('blood', { x: o.x, y: best.kind === 'dog' ? 0.55 : 1.35 - best.crouch * 0.4, z: o.z }, d, bd - 0.15, null, { e: best, part: 'body', blade: true }); if (best.dead) { g.stats.blade++; if (silent) g.stats.quiet++; } g.hooks.mark?.(best.dead ? 'kill' : 'body'); return; }
    if (this.smash(o, dir)) return; const w = g.world.ray(o, dir, 1.05); if (w.door && w.door.leaf.every(q => q.a < 0.8) && !w.door.lock) { g.burst(w.door, this.x, this.z); return; } if (w.hit) { g.fx('scrape', o, dir, w.t, w.n); g.sound.at('scrape', o.x + dir.x * w.t, o.y + dir.y * w.t, o.z + dir.z * w.t, 0.5); this.make(3.5, 'impact'); this.kick += 0.02; }
  }
  hitTest(o, d, max) {
    const e = this.eye, h = segDist(o, d, max, { x: e.x, y: e.y - 0.02, z: e.z }, { x: e.x, y: e.y + 0.03, z: e.z }); if (h.dist < 0.15) return { part: 'head', t: h.t };
    const c = this.chest, b = segDist(o, d, max, { x: this.x, y: this.y + 0.25, z: this.z }, { x: c.x, y: c.y + 0.1, z: c.z }); return b.dist < 0.24 ? { part: 'body', t: b.t } : null;
  }
  damage(n, fx, fz, more) { if (this.hp <= 0) return; if (this.frail) n *= 2; if (more) { this.game.stats.hurt += Math.min(n, this.hp); this.hp = Math.max(0, this.hp - n); if (!this.hp) this.game.lose(); return; } this.game.stats.hurt += Math.min(n, this.hp); this.hp = Math.max(0, this.hp - n); this.hurtT = 1; this.heal = 0; this.kick += 0.03; this.kickYaw += (R() - 0.5) * 0.05; this.game.sound.own('hurt', 0.8); if (R() < 0.6) this.game.sound.own('ouch', 0.45, 0.92); this.game.hurt(yawTo(this.x, this.z, fx, fz)); if (!this.hp) this.game.lose(); }
}
const SOUND = { metal: 'impactMetal', wood: 'impactWood' };
const w0 = (g, o, d) => g.world.ray(o, d, 60);

export class Enemy {
  constructor(game, def, i) {
    const [a] = def.route, kind = def.kind || 'patrol', K = KIND[kind]; Object.assign(this, { game, i, kind, K, role: kind === 'guard' || kind === 'heavy' ? 'guard' : 'patrol', route: def.route, post: def.yaw === undefined ? null : { ...a, yaw: def.yaw }, leg: 0, x: a.x, y: 0, z: a.z, yaw: def.yaw ?? R() * 6, heavy: kind === 'heavy', stun: 0, hp: K.hp * game.diff.health, dead: false, state: def.yaw === undefined ? 'patrol' : 'watch', sub: '', path: null, speed: 0, wait: 0.5 + R() * 2, aware: 0, seen: 0, sinceSeen: 99, known: null, goal: null, crouch: 0, wantCrouch: 0, aim: 0, phase: R() * 6, moving: 0, stride: 0, tick: R() * 0.1, fidget: 3 + R() * 6, burst: 0, cool: 0, react: 0, timer: 0, flinch: 0, look: 0, pace: 0, pitch: 0, kick: 0, seed: i * 1.7, saw: new Set(), hit: null, deadT: 0, fall: 1, wantYaw: null, shotsFired: 0, peeks: 0, charge: 0, bite: 0, atDoor: null, loot: null, mag: K.mag, spare: K.spare, load: 0, vx: 0, vz: 0, wv: 0, gait: 0, backward: false, limp: 0, limpSide: 1, rise: 0, riseX: 0, run: K.burst, shift: 0, think: 0, task: 'push', broke: false, call: 0, bash: 0, shove: 0, wind: 0, hush: 0, reel: 0, near: 0, moveKind: 'bash', habit: R(), dark: false, lampT: R() * 0.3, marked: 0, dash: 0, rested: 0, stage: '', lurked: false });
  }
  get eyeY() { return this.kind === 'dog' ? 0.66 : 1.6 - this.crouch * 0.5; }
  canSee() { // how much of the player is in view, 0 to 1
    const g = this.game, p = g.player, d = Math.hypot(p.x - this.x, p.z - this.z), off = Math.abs(turn(this.yaw, yawTo(this.x, this.z, p.x, p.z))), dark = g.playerLight() + (off < 0.35 && d < 13 && this.kind !== 'dog' && !this.dark ? 0.3 : 0) < 0.2, range = g.def.sight * g.diff.sight * this.K.sight * (this.chatty ? 0.6 : 1) * (this.state === 'combat' ? 1.35 : 1) * (dark ? this.state === 'combat' ? 0.8 : 0.5 : 1); if (d > range || p.hp <= 0) return 0;
    if (off > (this.state === 'combat' ? 1.5 : this.state === 'watch' ? 0.6 : this.kind === 'dog' ? 1.3 : 1.0) && d > 1.1) return 0;
    const h = p.eye, c = p.chest, w = g.world, y = this.eyeY; return (w.clear(this.x, y, this.z, h.x, h.y, h.z) ? 0.45 : 0) + (w.clear(this.x, y, this.z, c.x, c.y, c.z) ? 0.55 : 0);
  }
  go(x, z, speed) { const p = this.game.world.path(this.x, this.z, x, z); if (!p) this.game.free(this); this.path = p && p.length ? p : null; this.speed = speed; return !!this.path; }
  stop() { this.path = null; }
  get chatty() { return this.talk !== undefined && this.state === 'patrol' && !!this.game.job?.talking; } // deep in talk: he sees and hears less
  // Going round you, or looking for you, he sets his feet down with care.
  get softly() { return this.wits.eye < 1 && !this.heavy && (this.state === 'combat' ? this.sub === 'flank' || !this.seen && this.sub === 'push' : this.state === 'search' || this.state === 'investigate' && !this.loud); }
  get wits() { return WITS[this.game.diff.wits ?? 1]; }
  get gunman() { return this.kind !== 'dog' && this.kind !== 'rusher' && this.kind !== 'marksman'; }
  get dry() { return !this.mag && !this.spare && this.kind !== 'dog'; }

  update(dt) {
    if (this.dead) { this.deadT = Math.min(1, this.deadT + dt * 1.7); return; }
    const g = this.game, p = g.player, S = g.sound; this.flinch = Math.max(0, this.flinch - dt * 3.4); this.kick = Math.max(0, this.kick - dt * 7); this.bash = Math.max(0, this.bash - dt * 2.6); this.shove = Math.max(0, this.shove - dt * 2.4); this.near -= dt; this.limp = Math.max(this.limp >= 0.35 ? 0.35 : 0, this.limp - dt * 0.05); this.rise = ease(this.rise, 0, this.cool > 0.35 ? 5 : 1.6, dt); this.riseX = ease(this.riseX, 0, this.cool > 0.35 ? 5 : 1.6, dt); this.sinceSeen += dt; this.cool -= dt; this.timer -= dt;
    if (this.stun > 0) { this.stun -= dt; this.seen = 0; this.path = null; this.call = 0; this.wantCrouch = 0.55; this.crouch = ease(this.crouch, 0.55, 6, dt); this.aim = ease(this.aim, 0, 8, dt); this.flinch = Math.max(this.flinch, 0.5 + 0.3 * Math.sin(this.stun * 9)); this.yaw += Math.sin(this.stun * 2.3 + this.seed) * dt * 0.9; this.travel(dt); if (this.stun <= 0) { this.wantCrouch = 0; this.react = 0.5; if (this.state !== 'combat') this.search0(); } return; }
    if (this.reel > 0) { // staggering: on his feet, and nothing else
      this.reel -= dt; this.path = null; this.aim = ease(this.aim, 0.25, 9, dt); this.flinch = Math.max(this.flinch, Math.min(0.75, this.reel * 1.4)); this.crouch = ease(this.crouch, 0.25, 6, dt); const v = Math.hypot(this.vx, this.vz); this.travel(dt); if (v > 2.2 && Math.hypot(this.vx, this.vz) < v * 0.35) { g.sound.at('thud', this.x, 1.2, this.z, 1.1); this.reel += 0.35; this.damage(9, this.x + this.vx, this.z + this.vz, 'body'); } if (this.reel <= 0 && !this.dead) { this.react = Math.max(this.react, 0.12); if (this.state !== 'combat') this.alert(); this.known = { x: p.x, z: p.z }; } return; }
    if ((this.tick -= dt) <= 0) { this.tick += 0.1; this.seen = this.canSee(); this.sense(0.1); if (this.state !== 'combat') this.notice(); this.wary(0.1); }
    { const h = this.state === 'combat' ? p.eyeY - 0.25 - this.eyeY : 0, d = Math.max(0.8, Math.hypot(p.x - this.x, p.z - this.z)); this.pitch = ease(this.pitch, cl(Math.atan2(h, d), -0.9, 0.9), 8, dt); }
    if (this.call > 0) this.calling(dt); if (this.load > 0) this.reloading(dt);
    this[this.state](dt);
    this.travel(dt);
    // Small sounds while still, so a hidden enemy can still be found by ear.
    if ((this.fidget -= dt) <= 0) { this.fidget = 4 + R() * 6; if (this.kind === 'dog') S.at('pant', this.x, 0.6, this.z, 0.5); else if (!this.path) S.at(R() < 0.55 ? 'gear' : 'breath', this.x, 1.2, this.z, 0.32); }
    this.crouch = ease(this.crouch, this.wantCrouch, 8, dt); { const up = this.state === 'combat' ? this.sub === 'flank' && !this.seen ? 0.2 : this.call > 0 ? 0.35 : this.load > 0 ? 0.6 : 1 : /suspicious|ambush|watch/.test(this.state) || this.state === 'flee' && this.facing ? 1 : 0; this.aim = ease(this.aim, up, 8, dt); }
  }

  // Ten times a second: his light, and whether you have him in your sights.
  wary(dt) {
    if (this.kind === 'dog' || this.kind === 'dummy') return; const g = this.game, W = this.wits, p = g.player;
    // On a round the light is for dark places. Once he thinks somebody is there most of them switch it off, and the few who do not mean to blind you.
    if ((this.lampT -= dt) <= 0) { this.lampT = 0.4 + R() * 0.5; const calm = this.state === 'patrol' || this.state === 'watch', off = calm ? !g.def.drill && g.world.brightness(this.x, this.z) > 0.5 && this.habit > 0.25 : this.habit < W.night; if (off !== this.dark && !g.coach) { this.dark = off; g.sound.at('torch', this.x, 1.35, this.z, 0.5); } }
    const o = p.eye, d = Math.hypot(this.x - o.x, this.z - o.z); if (this.state === 'combat' && this.seen && this.gunman && p.weapon !== 'knife' && d > 2.5 && d < 22) { const at = Math.abs(turn(p.yaw + p.kickYaw, yawTo(o.x, o.z, this.x, this.z))); this.marked = at < 0.35 / d + 0.012 ? this.marked + dt * (p.ads > 0.5 ? 1.25 : 1) : Math.max(0, this.marked - dt * 2); } else this.marked = 0;
    if (this.marked > W.eye * (this.heavy ? 2 : 1) && g.time > this.rested && this.sub !== 'cover') this.jink(p);
  }
  // Out of your sights: two quick steps sideways, and sometimes down as well.
  jink(p) {
    const g = this.game, w = g.world, W = this.wits, dx = this.x - p.x, dz = this.z - p.z, l = Math.hypot(dx, dz) || 1, s = R() < 0.5 ? 1 : -1; this.marked = 0; this.rested = g.time + W.rest[0] + R() * W.rest[1];
    for (const k of [s, -s]) for (const far of [1.9, 1.2]) { const x = this.x - dz / l * far * k - dx / l * 0.2, z = this.z + dx / l * far * k - dz / l * 0.2; if (!w.open(Math.floor(x), Math.floor(z)) || !w.clear(this.x, 0.5, this.z, x, 0.5, z) || g.enemies.some(q => q !== this && !q.dead && Math.hypot(q.x - x, q.z - z) < 0.9)) continue; this.path = [{ x, z }]; this.speed = this.heavy ? 2.6 : GAIT.dash; this.dash = 0.55; this.shift = 0.45 + R() * 0.3; this.wantCrouch = R() < 0.35 ? 0.8 : 0; return true; } return false;
  }

  // Coming across a fallen comrade puts them on alert.
  notice() { if (this.kind === 'dog') return; const g = this.game; for (const b of g.enemies) if (b.dead && b !== this && !this.saw.has(b)) { const d = Math.hypot(b.x - this.x, b.z - this.z); if (d > 9 || Math.abs(turn(this.yaw, yawTo(this.x, this.z, b.x, b.z))) > 1 || b.kind === 'dog' || !g.world.clear(this.x, this.eyeY, this.z, b.x, 0.4, b.z)) continue; this.saw.add(b); this.aware = Math.max(this.aware, 0.45); g.sound.at('gear', this.x, 1.5, this.z, 0.8); this.suspect(b.x, b.z, false); if (g.diff.radio) this.radio(b.x, b.z); return; } }

  sense(dt) {
    const g = this.game, p = g.player;
    if (!this.seen) { this.aware = Math.max(0, this.aware - dt * 0.22); return; }
    const d = Math.hypot(p.x - this.x, p.z - this.z), lit = !this.dark && Math.abs(turn(this.yaw, yawTo(this.x, this.z, p.x, p.z))) < 0.35 ? 0.3 : 0, light = g.playerLight() + lit, rate = (d < 3.5 ? 6 : Math.max(0.5, 0.7 + 2.6 * (1 - d / g.def.sight))) / g.diff.reaction * (0.35 + 0.65 * this.seen) * cl(0.45 + light, 0.45, 1.15) * (this.chatty ? 0.6 : 1);
    this.aware = Math.min(1, this.aware + rate * dt);
    if (this.state === 'combat' || this.aware >= 1) { this.known = { x: p.x, z: p.z }; if (this.state !== 'combat') this.alert(); this.sinceSeen = 0; }
    else if (this.aware > 0.4 && (this.state === 'patrol' || this.state === 'search')) this.suspect(p.x, p.z, false);
  }
  hear(x, z, kind, d) {
    if (this.dead || this.stun > 0 || this.state === 'flee') return; const err = d * 0.12, tx = x + (R() - 0.5) * err * 2, tz = z + (R() - 0.5) * err * 2;
    if (this.state === 'combat') { if (!this.seen && this.sinceSeen > 0.6) this.known = { x: tx, z: tz }; return; }
    this.aware = Math.max(this.aware, kind === 'gun' ? 0.5 : 0.3);
    if (this.state === 'watch' && (kind !== 'gun' || R() < 0.7)) { this.goal = { x: tx, z: tz }; this.timer = 4 + R() * 3; return; } // a marksman looks your way but keeps the post
    this.suspect(tx, tz, kind === 'gun' || this.kind === 'dog');
  }
  // A flashbang: blind and deaf for a while, and in no state to shoot.
  daze(t) { if (this.dead) return; this.stun = Math.max(this.stun, t); this.path = null; this.burst = 0; this.charge = 0; this.game.sound.at(this.kind === 'dog' ? 'whine' : 'pain', this.x, 1.5, this.z, 0.9); }
  suspect(x, z, loud) { if (this.state === 'flee') return; if (this.boss && loud) { this.bolt(); return; } if (this.state === 'suspicious') { this.goal = { x, z }; this.loud ||= loud; return; } this.state = 'suspicious'; this.stop(); this.goal = { x, z }; this.loud = loud; this.timer = this.kind === 'dog' ? 0.25 : 0.5 + R() * 0.6; this.wantCrouch = 0; this.game.sound.at(this.kind === 'dog' ? 'growl' : 'gear', this.x, 1.2, this.z, this.kind === 'dog' ? 0.8 : 0.5); }
  // The captain does not fight if he can help it. He runs for a way out, and needs a moment at the door to get it open.
  bolt() { if (this.state === 'flee' || this.dead) return; const g = this.game; this.state = 'flee'; this.stop(); this.wantCrouch = 0; this.wantYaw = null; this.loud = true; this.timer = 0.8; this.repath = 0; this.lockT = TASK.door[g.level]; this.react = 0.7; if (!g.alarm) g.stats.alerts++; g.bolt = g.wayOut(this); }
  flee(dt) {
    const g = this.game, p = g.player, x = g.bolt; if (this.timer > 0 || !x) return; const ex = x.x + x.nx * 0.75, ez = x.z + x.nz * 0.75, d = Math.hypot(ex - this.x, ez - this.z), hot = this.seen && Math.hypot(p.x - this.x, p.z - this.z) < 12; this.facing = false;
    if (d > 0.8) { if ((this.repath -= dt) <= 0 || !this.path) { this.repath = 1.2; this.wantYaw = null; this.go(ex, ez, 3.4); } return; } this.stop();
    if (hot || this.load > 0) { this.facing = true; this.wantYaw = yawTo(this.x, this.z, p.x, p.z); this.react -= dt; if (!this.mag) this.startLoad(); if (hot && this.react <= 0 && this.cool <= 0 && !this.load && Math.abs(turn(this.yaw, this.wantYaw)) < 0.3) this.fire(); return; }
    this.react = 0.35; this.wantYaw = yawTo(ex, ez, x.x, x.z); this.lockT -= dt; if ((this.rattle = (this.rattle || 0) - dt) <= 0) { this.rattle = 1 + R() * 0.8; g.sound.at('doorCrack', x.x, 1.1, x.z, 1.1, { ref: 3.5 }); } if (this.lockT <= 0) g.gone(this);
  }
  alert() {
    if (this.boss) { this.bolt(); return; } const fresh = this.state !== 'combat', g = this.game; this.state = 'combat'; this.sub = 'engage'; this.stop(); this.wantCrouch = 0; this.react = g.def.reaction * g.diff.reaction * (0.8 + R() * 0.5); this.burst = 0; this.run = this.K.burst + (R() * 2 | 0); this.aware = 1; this.peeks = 0; this.charge = 0; this.shift = 0.25 + R() * 0.5; this.think = 0; if (!fresh) return;
    if (!g.alarm && !g.job?.on) g.stats.alerts++; if (this.kind === 'dog') { this.bark(); return; } if (R() < this.wits.shout) { if (R() < 0.4) g.bark('bkSee', this); else g.sound.at(R() < 0.5 ? 'hey' : 'yell', this.x, 1.5, this.z, 0.95, { ref: 3.2 }); } this.lurked = false; this.stage = ''; if (g.diff.radio && !g.alarm) this.owes = true;
  }
  // Hard only. A call takes two seconds, out loud, with one hand off the gun. Hurt, blind or drop him before it ends and nobody hears it.
  radio(x, z) { const g = this.game; if (!g.diff.radio || g.alarm || this.dead || this.call > 0 || this.stun > 0 || g.time < (g.quietUntil || 0) || g.enemies.some(e => e.call > 0) || !g.enemies.some(e => e !== this && !e.dead && e.kind !== 'dog' && e.state !== 'combat')) return false; this.call = CALL; this.told = { x, z }; g.sound.at('radio', this.x, 1.5, this.z, 1.35, { ref: 3.4 }); g.sound.at('hey', this.x, 1.5, this.z, 0.7, { ref: 3, rate: 0.86, delay: 0.42 }); g.calling?.(this); return true; }
  calling(dt) { const g = this.game, was = this.call; this.call -= dt; if (this.call <= CALL * 0.5 && was > CALL * 0.5) g.sound.at('yell', this.x, 1.5, this.z, 0.6, { ref: 3, rate: 0.88 }); if (this.call <= 0) { this.call = 0; g.sound.at('radio', this.x, 1.5, this.z, 1.1, { ref: 3.4, rate: 0.94 }); if (this.state === 'combat' && this.known) this.told = this.known; g.told(this, this.told.x, this.told.z); } }
  // Out with the empty, in with the full one. You can hear it.
  startLoad() { if (this.load > 0 || !this.spare || this.mag >= this.K.mag) return false; this.load = this.K.load; this.burst = 0; this.game.sound.at('magOut', this.x, 1.3, this.z, 1.1, { ref: 2.6 }); return true; }
  reloading(dt) { const was = this.load, half = this.K.load * 0.45; this.load -= dt; if (was > half && this.load <= half) this.game.sound.at(this.kind === 'rusher' ? 'shellIn' : 'magIn', this.x, 1.3, this.z, 1.1, { ref: 2.6 }); if (this.load <= 0) { this.load = 0; const n = Math.min(this.K.mag - this.mag, this.spare); this.mag += n; this.spare -= n; this.burst = 0; this.cool = Math.max(this.cool, 0.2); this.game.sound.at(this.kind === 'rusher' ? 'pump' : 'slide', this.x, 1.3, this.z, 1, { ref: 2.6 }); } }

  bark() { const g = this.game; g.sound.at('bark', this.x, 0.7, this.z, 1.5, { ref: 5 }); g.noise(this.x, this.z, NOISE.bark, 'bark', this); this.barkT = 1.6 + R() * 1.6; }
  // Marksman at the post: sweeping the laser along the view, or turned to a noise.
  watch(dt) { this.wantCrouch = 0; if (this.goal && (this.timer -= 0) > 0) { this.wantYaw = yawTo(this.x, this.z, this.goal.x, this.goal.z); return; } this.goal = null; this.wait -= dt; this.wantYaw = this.post.yaw + Math.sin(this.wait * 0.55) * 0.16; }
  patrol(dt) {
    if (this.post) { if (Math.hypot(this.x - this.post.x, this.z - this.post.z) < 0.5) { this.state = 'watch'; this.path = null; return; } if (!this.path && !this.go(this.post.x, this.post.z, 1.4)) this.state = 'watch'; return; }
    this.wantCrouch = 0; if (this.lead && !this.lead.dead && this.lead.state === 'patrol') { const L = this.lead, d = Math.hypot(L.x - this.x, L.z - this.z); if ((this.shift -= dt) <= 0) { this.shift = 0.5; if (d > 1.9) this.go(L.x, L.z, d > 5 ? 2 : 1.32); else if (d < 1.2) this.path = null; } if (this.path) return; this.look = Math.sin(this.wait * 1.3 + 2) * 0.8; this.wait -= dt; if (L.path) this.wantYaw = L.yaw; return; }
    if (this.path) return; this.wait -= dt; this.look = Math.sin(this.wait * 1.7) * 0.7;
    if (this.wait > 0) { if (this.wantYaw === null) this.wantYaw = this.yaw + (R() - 0.5) * 2.4; return; }
    this.leg = (this.leg + 1) % this.route.length; const t = this.route[this.leg]; this.go(t.x, t.z, this.kind === 'dog' ? 1.7 : 1.25); this.wait = this.role === 'guard' ? 6 + R() * 7 : 1.5 + R() * 2.5; this.wantYaw = null; this.look = 0;
  }
  suspicious() {
    this.wantYaw = yawTo(this.x, this.z, this.goal.x, this.goal.z); if (this.timer > 0) return;
    if (this.kind === 'dog') { this.state = 'investigate'; this.timer = 9; this.wantYaw = null; if (!this.go(this.goal.x, this.goal.z, 4.2)) this.state = 'patrol'; return; }
    if (this.kind !== 'rusher' && (this.role === 'guard' ? R() < 0.75 : R() < 0.3)) { const c = this.cover(this.goal, 6); if (c) { this.state = 'ambush'; this.spot = c; this.go(c.x, c.z, 2.2); this.timer = 7 + R() * 5; return; } }
    this.state = 'investigate'; this.timer = 14; this.wantYaw = null; if (!this.go(this.goal.x, this.goal.z, this.loud ? 3.4 : 1.9)) this.state = 'patrol';
  }
  ambush() { // wait behind cover, facing the noise, then go and look
    if (this.path) return; this.wantCrouch = this.spot.low ? 1 : 0; this.wantYaw = yawTo(this.x, this.z, this.spot.px, this.spot.pz);
    if (this.timer <= 0) { this.state = 'investigate'; this.wantCrouch = 0; this.timer = 14; this.go(this.goal.x, this.goal.z, 1.6); this.wantYaw = null; }
  }
  investigate() { if (this.path && this.timer > 0) return; this.search0(); }
  search0() { if (this.state === 'flee') return; if (this.state === 'combat' && this.kind !== 'dog' && R() < 0.5) this.game.bark('bkLost', this); this.state = 'search'; this.left = this.wits.looks; this.timer = 1.6; this.wantYaw = this.yaw + 1.3; this.stop(); }
  search() {
    if (this.path) return; if (this.timer > 0) { this.look = Math.sin(this.timer * 3) * 0.8; return; }
    if (this.left-- <= 0) { this.state = 'patrol'; this.wait = 0.5; this.aware = 0; this.wantYaw = null; return; }
    const w = this.game.world, f = [...w.flood(this.x, this.z, this.wits.eye < 1 ? 11 : 8)].filter(([, d]) => d > 3); let c = null, bs = 1e9; for (let i = 0; i < (this.wits.eye < 1 ? 9 : 1) && f.length; i++) { const q = f[(R() * f.length) | 0], x = q[0] % w.w + 0.5, z = Math.floor(q[0] / w.w) + 0.5, k = this.known || this.goal || this, s = Math.hypot(x - k.x, z - k.z) + (w.clear(this.x, 1.5, this.z, x, 0.8, z) ? 7 : 0) + R() * 3; if (s < bs) { bs = s; c = q; } } if (c) this.go(c[0] % w.w + 0.5, Math.floor(c[0] / w.w) + 0.5, 1.9); this.wantYaw = null; this.timer = 1 + R() * 1.4;
  }

  // The dog runs you down and bites. It follows your noise when it cannot see you.
  chase(dt, p, k) {
    const d = Math.hypot(p.x - this.x, p.z - this.z), g = this.game; this.bite = Math.max(0, this.bite - dt * 2.4); if ((this.barkT -= dt) < 0) { this.barkT = 1.3 + R() * 1.8; g.sound.at('bark', this.x, 0.7, this.z, 1.2, { ref: 4 }); g.noise(this.x, this.z, NOISE.bark * 0.6, 'bark', this); }
    if (d < 1.15 && Math.abs(p.y - this.y) < 0.7 && this.seen) { this.stop(); this.wantYaw = yawTo(this.x, this.z, p.x, p.z); if (this.cool <= 0 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.6) { this.cool = 0.95 + R() * 0.3; this.bite = 1; g.sound.at('snarl', this.x, 0.7, this.z, 1); p.damage(20 * g.diff.damage * (0.85 + R() * 0.3), this.x, this.z); p.vx *= 0.3; p.vz *= 0.3; } return; }
    if ((this.repath = (this.repath || 0) - dt) <= 0 || !this.path) { this.repath = 0.3; const t = this.seen ? p : k; if (!this.go(t.x, t.z, 5.3) && !this.seen) { this.state = 'search'; this.search0(); } }
  }
  // The rusher closes in and keeps closing. Up close he circles, so you have to keep turning.
  rush(dt, p, k) {
    const d = Math.hypot(p.x - this.x, p.z - this.z); if (!this.mag) this.startLoad(); if (this.seen && this.react <= 0 && this.cool <= 0 && d < 8.5 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.35) this.fire();
    if (this.load > 0 && this.seen) { if (!this.path && (this.shift -= dt) <= 0) this.sidestep(p, 5.5, 2.3); return; }
    if (this.seen && d < 3.4) { if ((this.shift -= dt) <= 0) this.sidestep(p, 2.6, 2.2); return; } if ((this.repath = (this.repath || 0) - dt) <= 0 || (!this.path && !this.seen)) { this.repath = 0.45; let t = this.seen ? p : k; if (this.seen && d > 5 && this.wits.eye < 1) { this.weave = -(this.weave || 1); const q = { x: p.x + (this.x - p.x) * 0.55 + (this.z - p.z) / d * 1.7 * this.weave, z: p.z + (this.z - p.z) * 0.55 - (this.x - p.x) / d * 1.7 * this.weave }; const w = this.game.world; if (w.open(Math.floor(q.x), Math.floor(q.z)) && w.clear(this.x, 0.5, this.z, q.x, 0.5, q.z)) t = q; } if (!this.go(t.x, t.z, d > 6 ? 3.9 : 3)) { if (!this.seen) this.search0(); } }
  }
  // The marksman stands still while the laser settles, then fires once. Get close and the rifle is no use to him: he backs away from you, still facing you.
  snipe(dt, p) {
    const g = this.game, d = Math.hypot(p.x - this.x, p.z - this.z), need = 1.15 * Math.max(0.8, Math.sqrt(g.diff.reaction)); this.wantCrouch = 0; if (!this.mag) this.startLoad();
    if (d < 5.5 && this.seen) { if ((this.shift -= dt) <= 0 || !this.path) this.sidestep(p, 10, 2.6); } else if (!this.load || !this.seen) this.stop();
    if (this.seen && !this.load && this.cool <= 0 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.12) { this.charge += dt / need * (Math.hypot(this.vx, this.vz) > 0.5 ? 0.45 : 1); if (this.charge >= 1) { this.charge = 0; this.fire(); } } else this.charge = Math.max(0, this.charge - dt * 0.8);
    if (this.sinceSeen > 7) { this.state = 'patrol'; this.known = null; this.aware = 0; }
  }
  // Fists, elbows, gun: a blow lands on him. It stops whatever he was doing.
  struck(m, fx, fz) {
    const g = this.game, k = this.heavy ? 0.45 : this.kind === 'dog' ? 1.3 : 1; this.damage(m.dmg * (this.heavy ? 1.6 : 1), fx, fz, m.name === 'kick' ? 'body' : 'head'); if (this.dead) return; this.vx += this.hit.x * m.push * k; this.vz += this.hit.z * m.push * k; this.reel = Math.max(this.reel, m.reel * (this.heavy ? 0.5 : 1)); this.wind = this.call = this.load = this.charge = 0; this.near = Math.max(this.near, 0.5 + R() * 0.5); if (this.kind !== 'dog') this.known = { x: g.player.x, z: g.player.z };
  }
  // Within arm's length he stops shooting and uses his hands. True while that is what he is busy with.
  brawls(dt, p, d) {
    const g = this.game; if (this.wind > 0) { this.wind -= dt; if (this.wind <= 0) { const m = CLOSE[this.moveKind]; if (d < CLOSE.near + 0.25 && Math.abs(p.y - this.y) < 0.9 && this.seen && Math.abs(turn(this.yaw, yawTo(this.x, this.z, p.x, p.z))) < 0.8) { p.damage(m.dmg * g.diff.damage * (0.85 + R() * 0.3), this.x, this.z); p.shoved(this.yaw, m.push, this.moveKind === 'shove' ? 0.13 : 0.07); } } return true; }
    if (d > CLOSE.near || !this.seen || Math.abs(p.y - this.y) > 0.9) return false; this.stop(); if (this.near <= 0 && this.react < 0.25 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.5) { this.near = CLOSE.rest[0] + R() * CLOSE.rest[1]; this.wind = CLOSE.wind * (this.heavy ? 1.3 : 1); this.moveKind = R() < CLOSE.shove.odds ? 'shove' : 'bash'; this[this.moveKind] = 1; this.call = 0; g.sound.at('swing', this.x, 1.4, this.z, 1); if (R() < 0.35) g.sound.at('yell', this.x, 1.5, this.z, 0.7); } return d < 1.15 || this.wind > 0;
  }
  // Nothing left to shoot: he comes at you and swings the gun.
  brawl(dt, p, k) {
    const g = this.game, d = Math.hypot(p.x - this.x, p.z - this.z), near = d < BUTT.reach && Math.abs(p.y - this.y) < 0.9; this.wantCrouch = 0;
    if (this.brawls(dt, p, d)) return; if (near && this.seen) { this.stop(); return; }
    if ((this.repath = (this.repath || 0) - dt) <= 0 || !this.path) { this.repath = 0.3; const t = this.seen ? p : k; if (!this.go(t.x, t.z, 3.8) && !this.seen) this.search0(); }
  }

  combat(dt) {
    const g = this.game, p = g.player, k = this.known || (this.known = { x: p.x, z: p.z });
    if (this.seen) { this.wantYaw = yawTo(this.x, this.z, p.x, p.z); this.react -= dt; } else if (this.sub !== 'flank' || !this.path) this.wantYaw = yawTo(this.x, this.z, k.x, k.z);
    if (this.sinceSeen > 11) { this.goal = k; this.wantYaw = null; this.wantCrouch = 0; this.state = 'investigate'; this.timer = 14; this.go(k.x, k.z, 1.8); return; }
    if (this.kind === 'dog') return this.chase(dt, p, k); if (this.kind !== 'marksman' && !(this.dry && this.load <= 0) && this.brawls(dt, p, Math.hypot(p.x - this.x, p.z - this.z))) return; if (this.dry && this.load <= 0) return this.brawl(dt, p, k); if (this.kind === 'rusher') return this.rush(dt, p, k); if (this.kind === 'marksman') return this.snipe(dt, p);
    this.fight(dt, p, k);
  }

  // Everyone else. They stay in the fight: gun up, facing you, never standing still for long. They only break for cover to reload, or once when badly hurt,
  // and even then they back away facing you. Going round behind you is for those you are not looking at.
  fight(dt, p, k) {
    const g = this.game, d = Math.hypot(p.x - this.x, p.z - this.z), hot = this.seen > 0;
    if (!this.mag && !this.load) { this.startLoad(); if (this.sub !== 'cover') this.takeCover(5); }
    if (this.owes && this.call <= 0 && (hot ? d > 4.5 && this.burst >= 2 : this.sinceSeen > 0.5) && !this.load) { this.owes = false; this.radio(k.x, k.z); }
    if (hot && this.react <= 0 && this.cool <= 0 && !this.load && this.call <= 0 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.3) this.fire();
    if (this.dash > 0) { this.dash -= dt; if (this.path) return; this.dash = 0; }
    if (this.sub === 'peek') return this.peeking(dt, p, hot);
    if (this.sub === 'cover') { // getting there, then down behind it until the gun is ready
      if (this.path) { this.timer = 0.5 + R() * 0.9; return; } this.wantCrouch = this.spot?.low ? 1 : 0; this.timer -= dt; if (this.load > 0 || this.timer > 0) return;
      this.wantCrouch = 0; this.react = Math.max(this.react, 0.22); this.sub = 'engage'; this.shift = 1.2; if (!hot && this.spot && !this.spot.low) this.go(this.spot.px, this.spot.pz, 1.8); this.spot = null; return;
    }
    if (hot) {
      if (this.sub !== 'engage') { this.sub = 'engage'; this.stop(); this.shift = 0.2 + R() * 0.4; this.react = Math.max(this.react, 0.16); }
      if (!this.path && this.shift > 0.12 && this.wits.eye < 1) this.shift = 0.12; // no standing about: the next step follows the last
      if ((this.shift -= dt) <= 0) {
        const W = this.wits, busy = p.reload > 0.5 || p.heal > 0 || p.blind > 0.3, stay = !this.path && this.task === 'pin' && d > 6 && R() < 0.08;
        if (busy && this.hp > 35 && d > 3 && W.eye < 1) { if (p.reload > 0.5 && d < 14 && !this.told2) { this.told2 = true; g.bark('bkReload', this); } this.wantCrouch = 0; this.sidestep(p, Math.max(2.4, d * 0.5), 3); return; } if (!busy) this.told2 = false; // your hands are full: closer
        if (this.task !== 'push' && d > 5 && this.mag > 2 && R() < W.peek && this.peekFrom(p)) return;
        this.wantCrouch = stay && R() < 0.6 ? 1 : 0; if (stay) this.shift = 0.7 + R() * 0.6; else this.sidestep(p, this.K.keep * (this.hp < 40 ? 1.25 : 1) * (this.task === 'push' ? 0.75 : 1), 2 + R() * 0.9);
      }
      return;
    }
    // You are out of sight. One keeps your corner busy, one goes round, the rest come in.
    if (!(this.sub === 'hold' && this.lurked)) this.wantCrouch = 0; if (this.sub === 'engage') { if (this.sinceSeen < 0.7) return; this.sub = 'hold'; this.lurked = false; this.think = this.role === 'guard' ? 0.7 + R() * 0.8 : 0.25 + R() * 0.5; if (this.mag < this.K.mag * 0.4 && this.spare) { this.startLoad(); } }
    if (this.sub === 'hold') {
      if (this.task === 'pin' && this.sinceSeen > 0.8 && this.sinceSeen < 5 && this.hush < 5 && this.mag > 3 && !this.load && this.call <= 0 && this.cool <= 0 && g.mates(this).length && Math.abs(turn(this.yaw, this.wantYaw)) < 0.2 && this.lineTo(k)) { this.hush++; this.fire({ x: k.x + (R() - 0.5) * 0.7, y: 1.1 + R() * 0.5, z: k.z + (R() - 0.5) * 0.7 }); this.cool += 0.25 + R() * 0.3; }
      if ((this.think -= dt) > 0 || this.path || this.load > 0 && this.task !== 'flank') return;
      if (this.task === 'flank' && this.flank(k)) return; if (this.task === 'pin' && g.mates(this).some(e => e.sub === 'flank') && this.sinceSeen < 6) { this.think = 0.6; return; }
      if (!this.lurked && !g.blinded() && this.sinceSeen < 7 && R() < this.wits.lurk * (this.hp < 55 ? 1.5 : 1)) { this.lurked = true; this.think = 2.5 + R() * 4; this.wantCrouch = R() < 0.5 ? 1 : 0; this.react = 0.18; return; } // let you come to him
      this.sub = 'push'; if (!this.go(k.x, k.z, this.role === 'guard' ? 1.9 : 2.6)) { this.state = 'search'; this.search0(); } return;
    }
    if (!this.path) { if (this.sub === 'flank') { this.sub = 'push'; this.go(k.x, k.z, 2.6); } else { this.state = 'search'; this.search0(); } }
  }
  // From behind a corner or a crate: out for a burst, back in, and never quite when you expect it.
  peekFrom(p) { const c = this.cover(p, 4.5); if (!c || Math.hypot(c.px - p.x, c.pz - p.z) < 3.5) return false; this.spot = c; this.sub = 'peek'; this.stage = 'in'; this.peeks = 0; this.peekT = 0.35 + R() * 0.7; this.go(c.x, c.z, 3.2); return true; }
  peeking(dt, p, hot) {
    const s = this.spot, stop = () => { this.sub = 'engage'; this.stage = ''; this.spot = null; this.shift = 0; this.wantCrouch = 0; }; if (!s || this.peeks > 3 || Math.hypot(p.x - this.x, p.z - this.z) < 3.2 || this.sinceSeen > 6) return stop(); this.peekT -= dt;
    if (this.stage === 'in') { if (this.path) return; this.wantCrouch = s.low ? 1 : 0; if (this.load > 0 || this.peekT > 0) return; this.stage = 'out'; this.shots0 = this.shotsFired; this.peekT = 0.9 + R() * 0.9; this.wantCrouch = 0; this.react = Math.min(this.react, 0.14); if (!s.low) this.go(s.px, s.pz, 2.8); return; }
    if (this.peekT > 0 && this.shotsFired - this.shots0 < 2 + (this.i + this.peeks) % 3) { if (!hot && !this.path) this.wantYaw = yawTo(this.x, this.z, (this.known || p).x, (this.known || p).z); return; }
    this.peeks++; this.stage = 'in'; this.peekT = 0.5 + R() * 1.2; if (s.low) this.wantCrouch = 1; else this.go(s.x, s.z, 3.4);
  }
  // Can a round get from here to near that spot?
  lineTo(k) { return this.game.world.clear(this.x, 1.42, this.z, k.x, 1.3, k.z) || [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => this.game.world.clear(this.x, 1.42, this.z, k.x + a, 1.3, k.z + b)); }
  // A few steps to somewhere that still has you in view, about as far off as he likes to be, and not where he already is.
  sidestep(p, want, speed) {
    const g = this.game, w = g.world, e = p.eye; let best = null, bs = 1e9; this.shift = 0.8 + R() * 1.1; const ax = this.x - p.x, az = this.z - p.z, D = Math.hypot(ax, az) || 1;
    for (const [c, far] of w.flood(this.x, this.z, 5)) { if (far < 1) continue; const x = c % w.w + 0.5, z = ((c / w.w) | 0) + 0.5, d = Math.hypot(x - p.x, z - p.z); if (d < 1.7 || g.enemies.some(q => q !== this && !q.dead && Math.hypot((q.aimAt?.x ?? q.x) - x, (q.aimAt?.z ?? q.z) - z) < 1.3)) continue; const side = Math.abs((x - this.x) * az - (z - this.z) * ax) / D, s = Math.abs(d - want) * 0.8 + far * 0.18 - side * 0.55 + R() * 1.7; if (s < bs && w.clear(x, 1.45, z, e.x, e.y, e.z)) { bs = s; best = { x, z }; } }
    this.aimAt = best; return !!best && this.go(best.x, best.z, speed * (this.load > 0 ? 1.1 : 1));
  }
  // Round the side: somewhere near you with a clear view, well off the line the others are shooting along, by a way you cannot see.
  flank(k) {
    const g = this.game, w = g.world, pin = g.mates(this).find(e => e.task === 'pin') || this, from = yawTo(k.x, k.z, pin.x, pin.z), mine = w.flood(this.x, this.z, 34), list = [];
    for (const [c] of w.flood(k.x, k.z, 11)) { const x = c % w.w + 0.5, z = ((c / w.w) | 0) + 0.5, d = Math.hypot(x - k.x, z - k.z), off = Math.abs(turn(from, yawTo(k.x, k.z, x, z))), way = mine.get(c); if (d < 2.5 || d > 9 || off < 1.15 || way === undefined || way < 3 || !w.clear(x, 1.5, z, k.x, 1.4, k.z)) continue; list.push({ x, z, s: way - off * 3 + R() * 5 }); }
    list.sort((a, b) => a.s - b.s); for (const q of list.slice(0, 5)) { const path = w.path(this.x, this.z, q.x, q.z); if (!path?.length) continue; const seen = path.slice(0, -1).filter(s => w.clear(s.x, 1.5, s.z, k.x, 1.5, k.z)).length; if (seen > 1) continue; this.path = path; this.speed = 3.6; this.sub = 'flank'; this.wantYaw = null; if (R() < 0.5) g.bark('bkFlank', pin === this ? this : pin); return true; } return false;
  }
  takeCover(reach = 7) { this.burst = 0; const c = this.cover(this.known || this.game.player, reach); this.spot = c; this.sub = 'cover'; this.timer = 0.4 + R() * 0.6; if (c) this.go(c.x, c.z, 3.4); else { this.sub = 'engage'; this.shift = 0; } }

  // A cell the threat cannot see, next to one from which it can be seen.
  cover(from, reach) {
    const g = this.game, w = g.world; let best = null, bs = 1e9;
    for (const [c, d] of w.flood(this.x, this.z, reach)) {
      const i = c % w.w, j = (c / w.w) | 0, x = i + 0.5, z = j + 0.5; if (Math.hypot(x - from.x, z - from.z) < 3) continue;
      if (g.enemies.some(e => e !== this && !e.dead && e.spot && Math.hypot(e.spot.x - x, e.spot.z - z) < 1.6)) continue;
      const high = w.clear(from.x, 1.6, from.z, x, 1.5, z), low = w.clear(from.x, 1.6, from.z, x, 0.85, z); if (high && low) continue;
      if (high) { const s = d + 0.5 + R() * 2; if (s < bs) { bs = s; best = { x, z, px: x, pz: z, low: true }; } continue; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.open(i + di, j + dj) && w.clear(from.x, 1.6, from.z, x + di, 1.5, z + dj)) { const s = d + Math.abs(Math.hypot(x - from.x, z - from.z) - 7) * 0.35 + R() * 2.5; if (s < bs) { bs = s; best = { x, z, px: x + di, pz: z + dj, low: false }; } break; }
    }
    return best;
  }

  // at: a point to shoot at when you are not in view.
  fire(at) {
    const g = this.game, p = g.player, k = this.kind, rush = k === 'rusher', rifle = k === 'marksman'; if (this.load > 0 || !this.mag) return; this.mag--; const first = !this.burst; this.burst++; this.shotsFired++; this.kick = 1; if (this.owes && k !== 'dog' && !this.gunman && this.burst > 1) { this.owes = false; this.radio(p.x, p.z); }
    this.cool = rush ? 1.35 + R() * 0.35 : rifle ? 1.3 + R() * 0.5 : this.burst >= this.run ? (this.heavy ? 0.95 : 0.6) + R() * 0.45 : (this.heavy ? 0.3 : 0.24) + R() * 0.08; if (!rush && !rifle && this.burst >= this.run) { this.burst = 0; this.run = this.K.burst + (R() * 2.5 | 0); }
    const y = 1.42 - this.crouch * 0.5, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), o = { x: this.x + fx * 0.25, y, z: this.z + fz * 0.25 };
    // Aims at whatever part is showing: only the head if the player is leaning out.
    const c = p.chest, h = p.eye, t = at || (g.world.clear(o.x, y, o.z, c.x, c.y, c.z) ? c : h), dist = Math.hypot(t.x - o.x, t.y - y, t.z - o.z), sp = (rush ? 0.055 + g.def.spread * g.diff.spread * 0.6 : rifle ? 0.007 * g.diff.spread * (1 + p.speed * 0.35) : g.def.spread * g.diff.spread * (1 + p.speed * 0.13) * (first ? 1.35 : 1) * (at ? 1.8 : 1) * (1 + Math.hypot(this.vx, this.vz) * (this.wits.eye < 1 ? 0.07 : 0.14)) * (this.crouch > 0.5 ? 0.88 : 1)), base = g.def.damage * g.diff.damage * (rush ? 0.3 : rifle ? 2.4 : 1);
    g.sound.at(rush ? 'shotgunFar' : 'rifle', this.x + fx * 0.6, y, this.z + fz * 0.6, rush || rifle ? 1.8 : 1.5, { ref: 5, rate: rifle ? 0.8 : 1 }); if (rush) g.sound.at('pump', this.x, 1.3, this.z, 0.9, { ref: 2.5, delay: 0.45 }); g.noise(this.x, this.z, NOISE.gunshot, 'gun', this);
    // Their guns climb too: each round of a burst lands higher and further off than the last.
    const up = this.rise, off = this.riseX, rx = -fz, rz = fx; if (!rush) { const s = g.diff.sway * (rifle ? 0.5 : 1); this.rise = Math.min(0.09, this.rise + 0.0095 * s); this.riseX = cl(this.riseX + (R() - 0.42) * 0.011 * s, -0.05, 0.05); }
    for (let i = 0; i < (rush ? 7 : 1); i++) {
      const d = { x: (t.x - o.x) / dist + gauss() * sp + rx * off, y: (t.y - y) / dist + gauss() * sp * 0.8 + up, z: (t.z - o.z) / dist + gauss() * sp + rz * off }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
      const wall = w0(g, o, d); for (const q of g.world.glassOn(o, d, wall.t)) g.shatter(q.p, [o.x + d.x * q.t, y + d.y * q.t, o.z + d.z * q.t], q.n, d); const hit = p.hitTest(o, d, wall.t), lamp = hit ? null : g.world.lampHit(o, d, wall.t), him = !hit && g.captive?.hitTest(o, d, wall.t); if (lamp) g.breakLamp(lamp.i, o, d, lamp.t, true);
      if (i < 3) g.fx('enemyShot', o, d, hit ? hit.t : wall.t, null, this); if (hit) { if (!i) g.fx('mine', o, d, hit.t); p.damage(base * (hit.part === 'head' ? 1.7 : 1) * (0.85 + R() * 0.3), this.x, this.z, i > 0); continue; } if (him) { g.captive.damage(12 * g.diff.damage); g.fx('blood', o, d, him.t, null, { m: 'captive', kill: g.captive.dead, i }); continue; }
      if (wall.hit) { g.fx(wall.door ? 'door' : 'hole', o, d, wall.t, wall.n, wall.door ? wall : undefined); if (i < 2) g.sound.at(SOUND[wall.mat] || 'impact', o.x + d.x * wall.t, y + d.y * wall.t, o.z + d.z * wall.t, 0.4); } if (i) continue; const e = p.eye, n = segDist(o, d, wall.t, e, { x: e.x, y: e.y + 0.01, z: e.z }); if (n.dist < 0.9) g.sound.at('whizz', e.x + d.x * 0.4, e.y, e.z + d.z * 0.4, 0.55);
    }
  }

  travel(dt) {
    const g = this.game, w = g.world, dog = this.kind === 'dog'; let v = 0;
    // A shut door on the way: open it, or kick it in when it is urgent. Dogs can only bark at it.
    if (this.path && (this.doorT = (this.doorT || 0) - dt) <= 0) { this.doorT = 0.08; const t = this.path[0], d = w.doorAhead(this, t.x, t.z, 1.05); this.atDoor = d; if (d && dog) { this.stop(); g.sound.at('scratch', this.x, 0.5, this.z, 0.8); if (R() < 0.6) this.bark(); this.state = 'search'; this.left = 2; this.timer = 1.6 + R(); this.known = null; } else if (d) { if (d.leaf.every(l => l.to < 1.2)) { const hot = this.state === 'combat' || this.loud && this.speed > 3; if (hot && (this.kind === 'rusher' || R() < 0.35)) g.burst(d, this.x, this.z, this); else g.open(d, this, 0); } this.behind = d; } }
    if (this.behind && !this.atDoor && Math.hypot(this.x - this.behind.x, this.z - this.behind.z) > 1.7) { if (this.state === 'patrol' && R() < 0.6) g.close(this.behind, this); this.behind = null; }
    let wx = 0, wz = 0, want = 0, spun = 0; const yaw0 = this.yaw, hot = this.state === 'combat' && !dog, K = this.K;
    if (this.path && this.atDoor) { this.vx = this.vz = 0; this.spin(yawTo(this.x, this.z, this.atDoor.x, this.atDoor.z), dt, dog ? 9 : K.turn); v = this.giveWay(this.atDoor, dt); }
    else {
      if (this.path) { let t = this.path[0], d = Math.hypot(t.x - this.x, t.z - this.z); while (d < (this.path.length > 1 ? 0.24 : 0.1)) { this.path.shift(); if (!this.path.length) { this.path = null; break; } t = this.path[0]; d = Math.hypot(t.x - this.x, t.z - this.z); }
        if (this.path) {
          const dx = (t.x - this.x) / d, dz = (t.z - this.z) / d, way = yawTo(0, 0, dx, dz), face = hot && this.wantYaw !== null && (this.seen || this.sub !== 'flank' && this.sinceSeen < 4) ? this.wantYaw : way, off = Math.abs(turn(this.yaw, way)); this.spin(face, dt, dog ? 9 : hot || this.loud ? K.turn : 2.8);
          want = this.speed * K.pace * (1 - this.limp * 0.42); if (face === way) want *= off > 1.2 ? 0.18 : 1 - off * 0.3; else if (off > 0.8) want = Math.min(want, this.dash > 0 ? GAIT.dash : off > 2 ? GAIT.back : GAIT.side);
          // Slow for the corner ahead, and for the last step.
          const n = this.path[1]; let end = 0.2; if (n) { const b = Math.abs(turn(way, yawTo(t.x, t.z, n.x, n.z))); end = 4.2 - Math.min(1, b / 1.5) * 2.7; } want = Math.min(want, Math.sqrt(end * end + 2 * GAIT.brake * 0.7 * d) * (dog ? 1.5 : 1)); wx = dx * want; wz = dz * want;
        } }
      if (!this.path && this.wantYaw !== null) this.spin(this.wantYaw, dt, this.state === 'patrol' ? 1.8 : dog ? 9 : hot ? K.turn : 3.4); else if (!this.path) this.wv = ease(this.wv, 0, 12, dt);
      // Weight: speed is built up and shed, never switched.
      const ex = wx - this.vx, ez = wz - this.vz, l = Math.hypot(ex, ez), most = (want > Math.hypot(this.vx, this.vz) ? GAIT.go : GAIT.brake) * (dog ? GAIT.dog : this.heavy ? 0.75 : 1) * dt, q = l > most ? most / l : 1; this.vx += ex * q; this.vz += ez * q;
      const sp = Math.hypot(this.vx, this.vz); if (sp > 0.03) { const ox = this.x, oz = this.z; w.move(this, this.vx * dt, this.vz * dt, 0.27); v = Math.hypot(this.x - ox, this.z - oz) / dt; if (v < sp * 0.6) { const c = Math.max(0.2, v / sp); this.vx *= c; this.vz *= c; } } else this.vx = this.vz = 0;
      this.stuck = this.path && want > 0.35 && v < want * 0.12 ? (this.stuck || 0) + dt : 0; if (this.stuck > 1.2) { this.stuck = 0; this.path = null; }
    }
    spun = Math.abs(turn(yaw0, this.yaw)) / dt;
    for (const e of g.enemies) if (e !== this && !e.dead) { const dx = this.x - e.x, dz = this.z - e.z, d = Math.hypot(dx, dz); if (d < 0.7 && d > 0.01) w.move(this, dx / d * dt * 0.8, dz / d * dt * 0.8, 0.27); }
    // Which way the feet are going, against which way he faces: forward, a side-step, or backwards.
    if (v > 0.25 && !dog) { const g2 = turn(this.yaw, yawTo(0, 0, this.vx, this.vz)); this.backward = Math.abs(g2) > (this.backward ? 1.7 : 2.0); const legs = this.backward ? turn(Math.PI, g2) : g2; this.gait += turn(this.gait, legs) * (1 - Math.exp(-9 * dt)); } else this.gait = ease(this.gait, 0, 6, dt);
    const shuffle = !dog && v < 0.3 ? Math.min(0.5, spun * 0.2) : 0; this.pace = ease(this.pace, v, 9, dt); this.moving = ease(this.moving, Math.max(shuffle, cl(v / 1.2, 0, 1)), 9, dt);
    // One step is half a walk cycle, and the sound comes as the heel lands. A bad leg is hurried through its step; feet shuffle when turning on the spot.
    const len = dog ? 0.34 + 0.5 * sm(1.5, 5, this.pace) : (0.62 + 0.56 * sm(1.4, 3.1, this.pace)) * (1 - 0.22 * Math.min(1, Math.abs(this.gait))), was = Math.floor(this.phase / Math.PI), limp = 1 + this.limp * 0.55 * Math.sin(this.phase) * this.limpSide; this.phase += ((this.backward ? -1 : 1) * v * limp / len * Math.PI + (shuffle ? spun * 1.1 : 0)) * dt;
    if ((v > 0.2 || shuffle > 0.25) && Math.floor(this.phase / Math.PI) !== was) if (dog) g.sound.at('paws', this.x, 0.1, this.z, v > 3 ? 1.1 : 0.55); else g.sound.at(w.surface(this.x, this.z).name, this.x, 0.1, this.z, (v > 2.5 ? 1.5 : v > 0.2 ? 0.72 : 0.4) * (this.heavy ? 1.35 : this.kind === 'rusher' ? 1.2 : 1) * (this.softly ? 0.5 : 1)), this.heavy && g.sound.at('plates', this.x, 1, this.z, v > 2.5 ? 0.9 : 0.5);
  }
  // A door that swings this way needs room: step back from it. Returns the speed.
  giveWay(d, dt) { const s = sideOf(d, this.x, this.z), off = Math.abs((this.x - d.x) * d.nx + (this.z - d.z) * d.nz), want = d.side === s ? 1.3 : 0.55; if (off > want) return 0; const ox = this.x, oz = this.z; this.game.world.move(this, d.nx * s * 1.6 * dt, d.nz * s * 1.6 * dt, 0.27); return Math.hypot(this.x - ox, this.z - oz) / dt; }
  // Turning has weight as well: it winds up, and eases off as he comes round.
  spin(to, dt, k) { const d = turn(this.yaw, to), w = cl(d * 10, -k, k); this.wv += cl(w - this.wv, -34 * dt, 34 * dt); const s = this.wv * dt; this.yaw += Math.abs(s) > Math.abs(d) && s * d > 0 ? d : s; }

  hitTest(o, d, max) {
    if (this.dead) return null; if (this.kind === 'dog') { const sx = -Math.sin(this.yaw), sz = -Math.cos(this.yaw), h = segDist(o, d, max, { x: this.x + sx * 0.5, y: 0.68, z: this.z + sz * 0.5 }, { x: this.x + sx * 0.66, y: 0.64, z: this.z + sz * 0.66 }); if (h.dist < 0.13) return { part: 'head', t: Math.max(0, h.t - 0.08) }; const b = segDist(o, d, max, { x: this.x - sx * 0.3, y: 0.5, z: this.z - sz * 0.3 }, { x: this.x + sx * 0.32, y: 0.5, z: this.z + sz * 0.32 }); if (b.dist < 0.19) return { part: 'body', t: Math.max(0, b.t - 0.15) }; const l = segDist(o, d, max, { x: this.x, y: 0.1, z: this.z }, { x: this.x, y: 0.35, z: this.z }); return l.dist < 0.13 ? { part: 'legs', t: l.t } : null; }
    const hy = 1.63 - this.crouch * 0.46, h = segDist(o, d, max, { x: this.x, y: hy - 0.05, z: this.z }, { x: this.x, y: hy + 0.05, z: this.z }); if (h.dist < 0.145) return { part: 'head', t: Math.max(0, h.t - 0.1) };
    const b = segDist(o, d, max, { x: this.x, y: 0.95 - this.crouch * 0.4, z: this.z }, { x: this.x, y: 1.36 - this.crouch * 0.44, z: this.z }); if (b.dist < 0.25) return { part: 'body', t: Math.max(0, b.t - 0.2) };
    const l = segDist(o, d, max, { x: this.x, y: 0.12, z: this.z }, { x: this.x, y: 0.8 - this.crouch * 0.3, z: this.z }); return l.dist < 0.17 ? { part: 'legs', t: Math.max(0, l.t - 0.15) } : null;
  }
  damage(n, fx, fz, part = 'body', silent = false) {
    if (this.dead) return; if (this.heavy && !silent) n *= part === 'head' ? 0.85 : part === 'body' ? 0.5 : 1; this.hp -= n; { const l = Math.hypot(this.x - fx, this.z - fz) || 1; this.hit = { x: (this.x - fx) / l, z: (this.z - fz) / l, part }; const push = (this.heavy ? 0.5 : this.kind === 'dog' ? 1.6 : 1.3) * Math.min(1.6, n / 45); this.vx += this.hit.x * push; this.vz += this.hit.z * push; } this.flinch = 1; if (part === 'legs' && this.kind !== 'dog') { this.limp = 1; this.limpSide = R() < 0.5 ? 1 : -1; } if (this.call > 0) { this.call = 0; this.game.quietUntil = this.game.time + 5; this.owes = !this.dead && this.state === 'combat'; } const g = this.game;
    if (this.hp <= 0) { this.dead = true; this.path = null; this.fall = Math.abs(turn(this.yaw, yawTo(this.x, this.z, fx, fz))) < 1.57 ? 1 : -1; this.call = 0; this.loot = this.kind === 'dog' ? null : this.kind === 'rusher' ? { shells: g.diff.shells } : { rounds: 2 + ((R() * 3) | 0) + (this.heavy ? 3 : 0) }; g.sound.at(this.kind === 'dog' ? 'whine' : silent ? 'gasp' : 'death', this.x, 1.3, this.z, silent ? 0.4 : 0.9); g.killed(this); return; }
    g.sound.at(this.kind === 'dog' ? 'whine' : 'pain', this.x, 1.5, this.z, 0.9); this.charge *= 0.4;
    this.known = { x: fx, z: fz }; this.sinceSeen = 0; if (this.state !== 'combat') this.alert(); this.wantYaw = yawTo(this.x, this.z, fx, fz); this.react = Math.max(this.react, this.heavy ? 0.12 : 0.3); this.wind = 0; if (this.gunman && this.state !== 'flee' && !this.broke && !this.dry && this.hp < this.K.hp * g.diff.health * 0.4) { this.broke = true; if (R() < 0.4) g.bark('bkHurt', this); if (R() < 0.7) this.takeCover(); }
  }
}

// The hostage. Sits tied up until you cut the rope, then keeps behind you, and ducks when it gets loud.
export class Captive {
  constructor(game, s) { Object.assign(this, { game, i: 99, kind: 'captive', x: s.x, y: 0, z: s.z, yaw: Math.atan2(-s.nx, -s.nz), state: 'tied', hp: 60, dead: false, path: null, crouch: 0, phase: 0, pace: 0, moving: 0, aim: 0, look: 0, pitch: 0, flinch: 0, kick: 0, seed: 2.2, repath: 0, sigh: 6, hit: null, tie: 1 }); }
  get eyeY() { return 1.6 - this.crouch * 0.5; }
  update(dt) {
    const g = this.game, p = g.player, w = g.world; this.flinch = Math.max(0, this.flinch - dt * 3); if (this.dead) return; const far = Math.hypot(p.x - this.x, p.z - this.z);
    if (this.state === 'tied') { if ((this.sigh -= dt) < 0) { this.sigh = 7 + R() * 9; g.sound.at(R() < 0.5 ? 'whimper' : 'breath', this.x, 0.8, this.z, 0.55); } this.look = Math.sin(g.time * 0.7) * 0.4; return; } this.tie = Math.max(0, this.tie - dt * 1.1); if (this.tie > 0) return;
    const danger = g.enemies.some(e => !e.dead && e.state === 'combat' && Math.hypot(e.x - this.x, e.z - this.z) < 15); this.crouch = ease(this.crouch, danger || p.crouch > 0.5 ? 1 : 0, 6, dt); let v = 0;
    if (this.state === 'follow') { if ((this.repath -= dt) <= 0) { this.repath = 0.35; this.path = far > 1.9 ? w.path(this.x, this.z, p.x, p.z) : null; if (far > 1.9 && !this.path) g.free(this); } if (this.path?.length && far > 1.7) { const t = this.path[0], dx = t.x - this.x, dz = t.z - this.z, d = Math.hypot(dx, dz), door = w.doorAhead(this, t.x, t.z, 0.9); if (door && door.leaf.every(l => l.to < 1.2)) g.open(door, this, NOISE.creak); if (door) { v = Enemy.prototype.giveWay.call(this, door, dt); this.repath = 0.1; } else if (d < 0.15) this.path.shift(); else { const sp = (far > 6 ? 4.4 : far > 3.2 ? 3 : Math.max(1.3, Math.min(2.7, p.speed))) * (this.crouch > 0.5 ? 0.75 : 1), m = Math.min(d, sp * dt), ox = this.x, oz = this.z; w.move(this, dx / d * m, dz / d * m, 0.26); v = Math.hypot(this.x - ox, this.z - oz) / dt; this.turnTo(yawTo(0, 0, dx, dz), dt); } } else this.turnTo(yawTo(this.x, this.z, p.x, p.z), dt); }
    this.pace = ease(this.pace, v, 9, dt); this.moving = ease(this.moving, cl(v / 1.2, 0, 1), 9, dt); const len = 0.62 + 0.56 * sm(1.4, 3.1, this.pace), was = Math.floor(this.phase / Math.PI); this.phase += v * dt / len * Math.PI;
    if (v > 0.2 && Math.floor(this.phase / Math.PI) !== was) { g.sound.at(w.surface(this.x, this.z).name, this.x, 0.1, this.z, v > 2.9 ? 0.6 : p.quiet ? 0.1 : 0.25); if (!p.quiet) g.noise(this.x, this.z, v > 3.4 ? 7 : 2.5, 'step'); }
  }
  get quiet() { return this.game.player.quiet; }
  turnTo(y, dt) { this.yaw += cl(turn(this.yaw, y), -6 * dt, 6 * dt); }
  hitTest(o, d, max) { if (this.dead) return null; const low = this.state === 'tied' ? 0.8 : this.crouch * 0.46, h = segDist(o, d, max, { x: this.x, y: 0.35, z: this.z }, { x: this.x, y: 1.6 - low, z: this.z }); return h.dist < 0.22 ? { part: 'body', t: Math.max(0, h.t - 0.15) } : null; }
  damage(n) { if (this.dead) return; this.hp -= n; this.flinch = 1; const g = this.game; g.sound.at('pain', this.x, 1.4, this.z, 0.9); if (this.hp <= 0) { this.dead = true; this.hit = { x: 0, z: 1, part: 'body' }; g.lose('The hostage was hit. Watch your line of fire.'); } }
}
