// The player and the enemies. No drawing here, only rules, so all of it can be tested without a screen.
import { segDist, sideOf } from './world.js';
import { spare, WALL_H } from './levels.js';

export const NOISE = { crouch: 1.3, walk: 4.5, sprint: 12, land: 6, climb: 3, reload: 5, strike: 2, impact: 4.5, bottle: 15, hiss: 9, lamp: 9, bang: 28, gunshot: 40, shotgun: 46, creak: 2.5, door: 6, kick: 24, bark: 30 }; // metres in open air
export const MAG = 12, RELOAD = 1.9, LEAN = 0.56, HEAL = 1.5, PACK = 50, DRAW = 0.55, FIT = 0.9, FUSE = 1.35, REACH_UP = 2.15, TUBE = 5, SHELL = 0.62, PUMP = 0.92;
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
// Shotgun: pellets, damage of each up close, and how it falls off.
export const PELLETS = 9, pellet = t => 17 * cl(1.25 - t / 15, 0.28, 1);
// Knife moves: how long, when the blade lands, damage, reach.
export const CUTS = { slash: { dur: 0.5, at: 0.15, dmg: 50, reach: 1.7 }, stab: { dur: 0.8, at: 0.27, dmg: 100, reach: 1.75 }, quick: { dur: 0.72, at: 0.24, dmg: 60, reach: 1.7 } };
const R = Math.random, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const turn = (a, b) => { let d = (b - a) % 6.283185; if (d > 3.141593) d -= 6.283185; if (d < -3.141593) d += 6.283185; return d; };
export const yawTo = (ax, az, bx, bz) => Math.atan2(ax - bx, az - bz);
const gauss = () => (R() + R() + R() - 1.5) * 0.82;

export class Player {
  constructor(game, [x, z, yaw]) {
    Object.assign(this, { shotgun: false, tube: 0, shells: 0, use: null, useT: 0, used: false, game, x, y: 0, z, yaw, pitch: 0, vy: 0, vx: 0, vz: 0, hp: 100, mag: MAG, reserve: spare(game.stage, game.level), packs: game.diff.packs, bottles: game.diff.bottles, bangs: game.diff.bangs, can: false, canLife: game.diff.can, fit: 0, blind: 0, heal: 0, silent: false, throwT: 0, noiseR: 0, lean: 0, crouch: 0, ads: 0, reload: 0, cool: 0, kick: 0, kickYaw: 0, stride: 0, bob: 0, speed: 0, air: false, sprint: false, cut: null, cuts: 0, weapon: 'gun', draw: 0, climb: null, ledge: null, ledgeT: 0, bloom: 0, torch: true, shots: 0, hits: 0, heads: 0, hurtT: 0 });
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
    if (this.cut) { const c = this.cut, m = CUTS[c.kind], b = c.t; c.t += dt; if (b < m.at && c.t >= m.at) this.land(c, m); if (c.t >= m.dur) this.cut = null; }
    this.kick = ease(this.kick, 0, 9, dt); this.kickYaw = ease(this.kickYaw, 0, 9, dt); this.bloom = ease(this.bloom, 0, 5, dt);
    this.reachFor(dt, k); if (this.climb) { this.climbing(dt, k); return; }
    // Lean, limited by whatever is beside the head.
    let want = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (want) { const r = this.right, o = { x: this.x, y: this.eyeY, z: this.z }, h = w.ray(o, { x: r.x * want, y: 0, z: r.z * want }, LEAN + 0.2); want *= cl((h.t - 0.2) / LEAN, 0, 1); }
    this.lean = ease(this.lean, want, 11, dt); if (Math.abs(this.lean) < 0.002) this.lean = 0;
    const up = this.crouch > 0.3 && !k.crouch && !w.clear(this.x, this.y + 1, this.z, this.x, this.y + 1.7, this.z);
    this.low = this.y + 1.76 > WALL_H; this.crouch = ease(this.crouch, k.crouch || up || this.low ? 1 : 0, 10, dt); this.ads = ease(this.ads, k.aim && this.weapon !== 'knife' && !this.draw && !this.cut && !this.reload && !this.sprint ? 1 : 0, 14, dt);
    // Move.
    let f = (k.fwd ? 1 : 0) - (k.back ? 1 : 0), s = (k.strafeR ? 1 : 0) - (k.strafeL ? 1 : 0); const l = Math.hypot(f, s); if (l) { f /= l; s /= l; }
    this.sprint = !!(k.sprint && f > 0 && !k.crouch && !k.aim && !this.heal && Math.abs(this.lean) < 0.15); if (this.sprint) this.silent = false;
    const v = (this.sprint ? 4.7 : this.silent ? 1.3 : k.crouch || this.low ? 1.45 : 2.7) * (k.aim && this.weapon !== 'knife' ? 0.6 : 1) * (this.weapon === 'knife' ? 1.08 : this.weapon === 'shot' ? 0.95 : 1) * (Math.abs(this.lean) > 0.2 ? 0.5 : 1), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    const tx = (-sn * f + cs * s) * v, tz = (-cs * f - sn * s) * v, a = this.air ? 2 : 12; this.vx = ease(this.vx, tx, a, dt); this.vz = ease(this.vz, tz, a, dt);
    const ox = this.x, oz = this.z; this.bump = null; w.move(this, this.vx * dt, this.vz * dt, 0.3, 1.7 - this.crouch * 0.6); const d = Math.hypot(this.x - ox, this.z - oz); this.speed = ease(this.speed, d / dt, 12, dt);
    // Lean on a door that is ajar and it opens. Hit one at a run and it flies open. Shove an open one from behind and it swings shut.
    if (this.bump && l) { const b = this.bump, push = this.sprint && this.speed > 2.6, behind = Math.abs((this.x - b.d.x) * b.d.ux + (this.z - b.d.z) * b.d.uz) > 0.95; if (b.l.a > 1.2 && behind && b.l.to > 1 && f > 0 && (this.shove = (this.shove || 0) + dt) > 0.3) { this.shove = 0; g.close(b.d, this, NOISE.creak); } if (push && b.d.leaf.every(q => q.to < 1.4)) g.burst(b.d, this.x, this.z); else if (b.l.a > 0.1 && b.l.to > 0 && b.l.to < 1.4 && f > 0) g.open(b.d, this, this.quiet ? NOISE.creak * 0.5 : NOISE.creak); }
    // Space climbs whatever is in front of you if it can be climbed, and jumps otherwise.
    if ((this.ledgeT -= dt) < 0 || (k.jump && !this.jumped)) { this.ledgeT = 0.1; this.ledge = this.findLedge(); } if (k.jump && this.ledge && this.vy < 3.4 && !this.cut) { this.startClimb(this.ledge); return; } this.jumped = k.jump;
    const gy = w.ground(this, 0.3); if (k.jump && !this.air && this.crouch < 0.4) { this.vy = 4.7; this.air = true; }
    this.vy -= 13 * dt; this.y += this.vy * dt;
    if (this.y <= gy) { if (this.air && this.vy < -2) { this.step(0.9, NOISE.land); } this.y = gy; this.vy = 0; this.air = false; } else if (this.y > gy + 0.05) this.air = true;
    // Footsteps make noise that depends on pace and floor.
    if (!this.air) { this.stride += d; this.bob += d; const len = this.sprint ? 1.25 : k.crouch ? 0.75 : 0.9; if (this.stride > len) { this.stride = 0; if (this.silent) g.sound.own(this.underfoot().name, 0.03); else this.step(this.sprint ? 0.62 : k.crouch ? 0.09 : 0.26, this.sprint ? NOISE.sprint : k.crouch ? NOISE.crouch : NOISE.walk); } }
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
  startClimb(l) { const h = l.y - this.y; this.climb = { t: 0, dur: 0.42 + h * 0.36, x0: this.x, y0: this.y, z0: this.z, ...l }; this.reload = 0; this.heal = 0; this.sprint = false; this.air = false; this.vx = this.vz = this.vy = 0; this.game.sound.own('climb', 0.55); this.make(NOISE.climb, 'step'); }
  climbing(dt, k) {
    const c = this.climb; c.t += dt; const q = Math.min(1, c.t / c.dur); this.y = c.y0 + (c.y - c.y0) * sm(0, 0.72, q); const f = sm(0.42, 1, q); this.x = c.x0 + (c.x - c.x0) * f; this.z = c.z0 + (c.z - c.z0) * f; this.lean = ease(this.lean, 0, 11, dt); this.ads = ease(this.ads, 0, 14, dt); this.speed = ease(this.speed, 0, 8, dt); this.low = c.y + 1.76 > WALL_H; this.crouch = ease(this.crouch, q < 0.85 || this.low || k.crouch ? 1 : 0, 7, dt);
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
  take(w) { if ((w === 'shot' && !this.shotgun) || w === this.weapon || this.climb || this.heal || this.hp <= 0) return false; this.weapon = w; this.draw = DRAW; this.reload = this.fit = 0; this.cut = null; this.game.sound.own(w === 'knife' ? 'unsheathe' : w === 'shot' ? 'pump' : 'holster', 0.5); return true; }
  next(step) { const a = ['gun', 'knife', ...(this.shotgun ? ['shot'] : [])]; return this.take(a[(a.indexOf(this.weapon) + step + a.length) % a.length]); }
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
    if (big ? !this.tube : !this.mag) { this.cool = 0.3; g.sound.own('click', 0.5); if (big ? this.shells : this.reserve) this.startReload(); else g.say(big ? 'The shotgun is empty. Press 1 for the pistol.' : this.shotgun && this.tube + this.shells ? 'The pistol is empty. Press 3 for the shotgun.' : 'Out of ammunition. Press 2 for the knife.'); return false; }
    this.shots++; const quiet = !big && this.can; if (big) { this.tube--; this.cool = PUMP; this.racked = false; } else { this.mag--; this.cool = 0.17; }
    g.sound.own(big ? 'shotgun' : quiet ? 'gunQuiet' : 'gun', quiet ? 0.6 : big ? 0.95 : 0.8); if (big) g.sound.own('pump', 0.55, 1, 0.34); this.make(big ? NOISE.shotgun : quiet ? NOISE.hiss : NOISE.gunshot, 'gun'); if (quiet && !--this.canLife) { this.can = false; g.say('The suppressor is worn out. Everyone hears the next one.'); }
    const sp = big ? 0.042 * (1 - this.ads * 0.25) + (this.air ? 0.03 : 0) : (0.024 * (1 - this.ads) + 0.0022) + this.speed * 0.007 * (1 - this.ads * 0.6) + this.bloom * 0.02 + (this.air ? 0.05 : 0), o = this.eye, aim = this.dir; let hit = false, head = false, blown = null;
    for (let i = 0; i < (big ? PELLETS : 1); i++) {
      const d = { x: aim.x + gauss() * sp, y: aim.y + gauss() * sp, z: aim.z + gauss() * sp }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
      const r = g.bullet(o, d, this, big ? { head: 1.7, body: 1, legs: 0.7, at: pellet, i } : { head: 120, body: 42, legs: 28, k: quiet ? 0.88 : 1, quiet, i }); if (r.e) { hit = true; if (r.part === 'head') head = true; } if (big && r.door && r.t < 3.2) blown = r.door;
      if (!big || i < 4) g.fx('shot', o, d, r.t, null, big && i ? 'extra' : big ? 'shotgun' : null);
    }
    if (hit) this.hits++; if (head) this.heads++; if (blown) g.burst(blown, this.x, this.z);
    this.kick += (big ? 0.11 : 0.034) * (1 - this.ads * 0.35); this.kickYaw += (R() - 0.5) * (big ? 0.05 : 0.022); this.pitch += big ? 0.02 : 0.006; this.bloom = Math.min(1.6, this.bloom + (big ? 1.2 : 0.55)); return true;
  }
  // The blade. With the pistol out this is a quick jab from the other hand.
  strike(kind = 'stab') {
    if (this.cut || this.heal || this.climb || this.hp <= 0) return false; if (this.weapon !== 'knife') { kind = 'quick'; this.reload = 0; } else if (this.draw > 0.12) return false;
    this.cut = { kind, t: 0, side: this.cuts++ % 2 }; this.game.sound.own('swing', kind === 'slash' ? 0.5 : 0.62); this.make(NOISE.strike, 'step'); return true;
  }
  land(c, m) {
    const g = this.game, o = this.eye, dir = this.dir; let best = null, bd = m.reach;
    for (const e of g.enemies) { const d = Math.hypot(e.x - o.x, e.z - o.z); if (e.dead || d > bd || Math.abs(turn(this.yaw, yawTo(o.x, o.z, e.x, e.z))) > (d < 0.8 ? 1.2 : 0.75) || !g.world.clear(o.x, Math.min(o.y, 1.7), o.z, e.x, 1.3, e.z)) continue; best = e; bd = d; }
    if (best) { const behind = Math.abs(turn(best.yaw, yawTo(best.x, best.z, this.x, this.z))) > 1.75, silent = behind || (best.state !== 'combat' && best.state !== 'ambush'); this.hits++; this.shots++; const d = { x: (best.x - o.x) / bd, y: 0, z: (best.z - o.z) / bd }; g.fx('blood', { x: o.x, y: 1.35 - best.crouch * 0.4, z: o.z }, d, bd - 0.15); g.sound.at('stab', best.x, 1.3, best.z, 0.9); best.damage(silent || best.kind === 'dog' ? 999 : m.dmg, this.x, this.z, 'body', silent); if (best.dead) { g.stats.blade++; if (silent) g.stats.quiet++; } g.hooks.mark?.(best.dead ? 'kill' : 'body'); return; }
    const w = g.world.ray(o, dir, 1.05); if (w.door && w.door.leaf.every(q => q.a < 0.8)) { g.burst(w.door, this.x, this.z); return; } if (w.hit) { g.fx('scrape', o, dir, w.t, w.n); g.sound.at('scrape', o.x + dir.x * w.t, o.y + dir.y * w.t, o.z + dir.z * w.t, 0.5); this.make(3.5, 'impact'); this.kick += 0.02; }
  }
  hitTest(o, d, max) {
    const e = this.eye, h = segDist(o, d, max, { x: e.x, y: e.y - 0.02, z: e.z }, { x: e.x, y: e.y + 0.03, z: e.z }); if (h.dist < 0.15) return { part: 'head', t: h.t };
    const c = this.chest, b = segDist(o, d, max, { x: this.x, y: this.y + 0.25, z: this.z }, { x: c.x, y: c.y + 0.1, z: c.z }); return b.dist < 0.24 ? { part: 'body', t: b.t } : null;
  }
  damage(n, fx, fz, more) { if (this.hp <= 0) return; if (more) { this.game.stats.hurt += Math.min(n, this.hp); this.hp = Math.max(0, this.hp - n); if (!this.hp) this.game.lose(); return; } this.game.stats.hurt += Math.min(n, this.hp); this.hp = Math.max(0, this.hp - n); this.hurtT = 1; this.heal = 0; this.kick += 0.03; this.kickYaw += (R() - 0.5) * 0.05; this.game.sound.own('hurt', 0.8); if (R() < 0.6) this.game.sound.own('ouch', 0.45, 0.92); this.game.hurt(yawTo(this.x, this.z, fx, fz)); if (!this.hp) this.game.lose(); }
}
const SOUND = { metal: 'impactMetal', wood: 'impactWood' };
const w0 = (g, o, d) => g.world.ray(o, d, 60);

// What each kind is like. sight and hear multiply the stage's own values.
export const KIND = {
  patrol: { hp: 100, pace: 1, sight: 1, hear: 1, burst: 3 }, guard: { hp: 100, pace: 1, sight: 1, hear: 1, burst: 3 },
  heavy: { hp: 190, pace: 0.8, sight: 1, hear: 1, burst: 7 }, // armour: body shots do half
  rusher: { hp: 115, pace: 1.2, sight: 1, hear: 1, burst: 99 }, // shotgun: comes straight at you
  marksman: { hp: 85, pace: 0.95, sight: 1.55, hear: 1, burst: 99 }, // rifle and laser: slow, but it hurts
  dog: { hp: 42, pace: 1, sight: 0.62, hear: 1.9, burst: 99 }, // no gun, cannot open doors
};
export class Enemy {
  constructor(game, def, i) {
    const [a] = def.route, kind = def.kind || 'patrol', K = KIND[kind]; Object.assign(this, { game, i, kind, K, role: kind === 'guard' || kind === 'heavy' ? 'guard' : 'patrol', route: def.route, post: def.yaw === undefined ? null : { ...a, yaw: def.yaw }, leg: 0, x: a.x, y: 0, z: a.z, yaw: def.yaw ?? R() * 6, heavy: kind === 'heavy', stun: 0, hp: K.hp * game.diff.health, dead: false, state: def.yaw === undefined ? 'patrol' : 'watch', sub: '', path: null, speed: 0, wait: 0.5 + R() * 2, aware: 0, seen: 0, sinceSeen: 99, known: null, goal: null, crouch: 0, wantCrouch: 0, aim: 0, phase: R() * 6, moving: 0, stride: 0, tick: R() * 0.1, fidget: 3 + R() * 6, burst: 0, cool: 0, react: 0, timer: 0, flinch: 0, look: 0, pace: 0, pitch: 0, kick: 0, seed: i * 1.7, saw: new Set(), hit: null, deadT: 0, fall: 1, wantYaw: null, shotsFired: 0, peeks: 0, charge: 0, bite: 0, atDoor: null, loot: null });
  }
  get eyeY() { return this.kind === 'dog' ? 0.66 : 1.6 - this.crouch * 0.5; }
  canSee() { // how much of the player is in view, 0 to 1
    const g = this.game, p = g.player, d = Math.hypot(p.x - this.x, p.z - this.z), off = Math.abs(turn(this.yaw, yawTo(this.x, this.z, p.x, p.z))), dark = g.playerLight() + (off < 0.35 && d < 13 && this.kind !== 'dog' ? 0.3 : 0) < 0.2, range = g.def.sight * g.diff.sight * this.K.sight * (this.state === 'combat' ? 1.35 : 1) * (dark ? this.state === 'combat' ? 0.8 : 0.5 : 1); if (d > range || p.hp <= 0) return 0;
    if (off > (this.state === 'combat' ? 1.5 : this.state === 'watch' ? 0.6 : this.kind === 'dog' ? 1.3 : 1.0) && d > 1.1) return 0;
    const h = p.eye, c = p.chest, w = g.world, y = this.eyeY; return (w.clear(this.x, y, this.z, h.x, h.y, h.z) ? 0.45 : 0) + (w.clear(this.x, y, this.z, c.x, c.y, c.z) ? 0.55 : 0);
  }
  go(x, z, speed) { const p = this.game.world.path(this.x, this.z, x, z); if (!p) this.game.free(this); this.path = p && p.length ? p : null; this.speed = speed; return !!this.path; }
  stop() { this.path = null; }

  update(dt) {
    if (this.dead) { this.deadT = Math.min(1, this.deadT + dt * 1.7); return; }
    const g = this.game, p = g.player, S = g.sound; this.flinch = Math.max(0, this.flinch - dt * 4); this.kick = Math.max(0, this.kick - dt * 7); this.sinceSeen += dt; this.cool -= dt; this.timer -= dt;
    if (this.stun > 0) { this.stun -= dt; this.seen = 0; this.path = null; this.wantCrouch = 0.55; this.crouch = ease(this.crouch, 0.55, 6, dt); this.aim = ease(this.aim, 0, 8, dt); this.flinch = Math.max(this.flinch, 0.5 + 0.3 * Math.sin(this.stun * 9)); this.yaw += Math.sin(this.stun * 2.3 + this.seed) * dt * 0.9; this.travel(dt); if (this.stun <= 0) { this.wantCrouch = 0; this.react = 0.5; if (this.state !== 'combat') this.search0(); } return; }
    if ((this.tick -= dt) <= 0) { this.tick += 0.1; this.seen = this.canSee(); this.sense(0.1); if (this.state !== 'combat') this.notice(); }
    { const h = this.state === 'combat' ? p.eyeY - 0.25 - this.eyeY : 0, d = Math.max(0.8, Math.hypot(p.x - this.x, p.z - this.z)); this.pitch = ease(this.pitch, cl(Math.atan2(h, d), -0.9, 0.9), 8, dt); }
    this[this.state](dt);
    this.travel(dt);
    // Small sounds while still, so a hidden enemy can still be found by ear.
    if ((this.fidget -= dt) <= 0) { this.fidget = 4 + R() * 6; if (this.kind === 'dog') S.at('pant', this.x, 0.6, this.z, 0.5); else if (!this.path) S.at(R() < 0.55 ? 'gear' : 'breath', this.x, 1.2, this.z, 0.32); }
    this.crouch = ease(this.crouch, this.wantCrouch, 8, dt); this.aim = ease(this.aim, this.state === 'combat' || this.state === 'suspicious' || this.state === 'ambush' || this.state === 'watch' ? 1 : 0, 8, dt);
  }

  // Coming across a fallen comrade puts them on alert.
  notice() { if (this.kind === 'dog') return; const g = this.game; for (const b of g.enemies) if (b.dead && b !== this && !this.saw.has(b)) { const d = Math.hypot(b.x - this.x, b.z - this.z); if (d > 9 || Math.abs(turn(this.yaw, yawTo(this.x, this.z, b.x, b.z))) > 1 || b.kind === 'dog' || !g.world.clear(this.x, this.eyeY, this.z, b.x, 0.4, b.z)) continue; this.saw.add(b); this.aware = Math.max(this.aware, 0.45); g.sound.at('radio', this.x, 1.5, this.z, 0.7); this.suspect(b.x, b.z, false); return; } }

  sense(dt) {
    const g = this.game, p = g.player;
    if (!this.seen) { this.aware = Math.max(0, this.aware - dt * 0.22); return; }
    const d = Math.hypot(p.x - this.x, p.z - this.z), lit = Math.abs(turn(this.yaw, yawTo(this.x, this.z, p.x, p.z))) < 0.35 ? 0.3 : 0, light = g.playerLight() + lit, rate = (d < 3.5 ? 6 : Math.max(0.5, 0.7 + 2.6 * (1 - d / g.def.sight))) / g.diff.reaction * (0.35 + 0.65 * this.seen) * cl(0.45 + light, 0.45, 1.15);
    this.aware = Math.min(1, this.aware + rate * dt);
    if (this.state === 'combat' || this.aware >= 1) { this.known = { x: p.x, z: p.z }; if (this.state !== 'combat') this.alert(); this.sinceSeen = 0; }
    else if (this.aware > 0.4 && (this.state === 'patrol' || this.state === 'search')) this.suspect(p.x, p.z, false);
  }
  hear(x, z, kind, d) {
    if (this.dead || this.stun > 0) return; const err = d * 0.12, tx = x + (R() - 0.5) * err * 2, tz = z + (R() - 0.5) * err * 2;
    if (this.state === 'combat') { if (!this.seen && this.sinceSeen > 0.6) this.known = { x: tx, z: tz }; return; }
    this.aware = Math.max(this.aware, kind === 'gun' ? 0.5 : 0.3);
    if (this.state === 'watch' && (kind !== 'gun' || R() < 0.7)) { this.goal = { x: tx, z: tz }; this.timer = 4 + R() * 3; return; } // a marksman looks your way but keeps the post
    this.suspect(tx, tz, kind === 'gun' || this.kind === 'dog');
  }
  // A flashbang: blind and deaf for a while, and in no state to shoot.
  daze(t) { if (this.dead) return; this.stun = Math.max(this.stun, t); this.path = null; this.burst = 0; this.charge = 0; this.game.sound.at(this.kind === 'dog' ? 'whine' : 'pain', this.x, 1.5, this.z, 0.9); }
  suspect(x, z, loud) { if (this.state === 'suspicious') { this.goal = { x, z }; this.loud ||= loud; return; } this.state = 'suspicious'; this.stop(); this.goal = { x, z }; this.loud = loud; this.timer = this.kind === 'dog' ? 0.25 : 0.5 + R() * 0.6; this.wantCrouch = 0; this.game.sound.at(this.kind === 'dog' ? 'growl' : 'gear', this.x, 1.2, this.z, this.kind === 'dog' ? 0.8 : 0.5); }
  alert() { const fresh = this.state !== 'combat'; this.state = 'combat'; this.sub = 'engage'; this.stop(); this.wantCrouch = 0; this.react = this.game.def.reaction * this.game.diff.reaction * (0.8 + R() * 0.5); this.burst = 0; this.aware = 1; this.peeks = 0; this.charge = 0; if (fresh) { if (!this.game.alarm) this.game.stats.alerts++; if (this.kind === 'dog') { this.bark(); return; } this.game.sound.at(R() < 0.4 ? 'hey' : R() < 0.5 ? 'yell' : 'radio', this.x, 1.5, this.z, 0.95, { ref: 3.2 }); this.game.callout(this); } }

  bark() { const g = this.game; g.sound.at('bark', this.x, 0.7, this.z, 1.5, { ref: 5 }); g.noise(this.x, this.z, NOISE.bark, 'bark', this); this.barkT = 1.6 + R() * 1.6; }
  // Marksman at the post: sweeping the laser along the view, or turned to a noise.
  watch(dt) { this.wantCrouch = 0; if (this.goal && (this.timer -= 0) > 0) { this.wantYaw = yawTo(this.x, this.z, this.goal.x, this.goal.z); return; } this.goal = null; this.wait -= dt; this.wantYaw = this.post.yaw + Math.sin(this.wait * 0.55) * 0.16; }
  patrol(dt) {
    if (this.post) { if (Math.hypot(this.x - this.post.x, this.z - this.post.z) < 0.5) { this.state = 'watch'; this.path = null; return; } if (!this.path && !this.go(this.post.x, this.post.z, 1.4)) this.state = 'watch'; return; }
    this.wantCrouch = 0; if (this.path) return; this.wait -= dt; this.look = Math.sin(this.wait * 1.7) * 0.7;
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
  search0() { this.state = 'search'; this.left = 3; this.timer = 1.6; this.wantYaw = this.yaw + 1.3; this.stop(); }
  search() {
    if (this.path) return; if (this.timer > 0) { this.look = Math.sin(this.timer * 3) * 0.8; return; }
    if (this.left-- <= 0) { this.state = 'patrol'; this.wait = 0.5; this.aware = 0; this.wantYaw = null; return; }
    const f = [...this.game.world.flood(this.x, this.z, 8)].filter(([, d]) => d > 3), c = f[(R() * f.length) | 0]; if (c) this.go(c[0] % this.game.world.w + 0.5, Math.floor(c[0] / this.game.world.w) + 0.5, 1.7); this.wantYaw = null; this.timer = 1 + R() * 1.4;
  }

  // The dog runs you down and bites. It follows your noise when it cannot see you.
  chase(dt, p, k) {
    const d = Math.hypot(p.x - this.x, p.z - this.z), g = this.game; this.bite = Math.max(0, this.bite - dt * 2.4); if ((this.barkT -= dt) < 0) { this.barkT = 1.3 + R() * 1.8; g.sound.at('bark', this.x, 0.7, this.z, 1.2, { ref: 4 }); g.noise(this.x, this.z, NOISE.bark * 0.6, 'bark', this); }
    if (d < 1.15 && Math.abs(p.y - this.y) < 0.7 && this.seen) { this.stop(); this.wantYaw = yawTo(this.x, this.z, p.x, p.z); if (this.cool <= 0 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.6) { this.cool = 0.95 + R() * 0.3; this.bite = 1; g.sound.at('snarl', this.x, 0.7, this.z, 1); p.damage(20 * g.diff.damage * (0.85 + R() * 0.3), this.x, this.z); p.vx *= 0.3; p.vz *= 0.3; } return; }
    if ((this.repath = (this.repath || 0) - dt) <= 0 || !this.path) { this.repath = 0.3; const t = this.seen ? p : k; if (!this.go(t.x, t.z, 5.3) && !this.seen) { this.state = 'search'; this.search0(); } }
  }
  // The rusher closes in and keeps closing.
  rush(dt, p, k) {
    const d = Math.hypot(p.x - this.x, p.z - this.z); if (this.seen && this.react <= 0 && this.cool <= 0 && d < 8.5 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.35) this.fire();
    if (this.seen && d < 2.6) { this.stop(); return; } if ((this.repath = (this.repath || 0) - dt) <= 0 || (!this.path && !this.seen)) { this.repath = 0.45; const t = this.seen ? p : k; if (!this.go(t.x, t.z, d > 6 ? 3.9 : 3)) { if (!this.seen) this.search0(); } }
  }
  // The marksman stands still while the laser settles, then fires once. Get close and the rifle is no use to him.
  snipe(dt, p) {
    const g = this.game, d = Math.hypot(p.x - this.x, p.z - this.z), need = 1.15 * Math.max(0.8, Math.sqrt(g.diff.reaction)); this.stop(); this.wantCrouch = 0;
    if (this.seen && this.cool <= 0 && Math.abs(turn(this.yaw, this.wantYaw)) < 0.12) { this.charge += dt / need; if (this.charge >= 1) { this.charge = 0; this.fire(); } } else this.charge = Math.max(0, this.charge - dt * 0.8);
    if (d < 4.5 && this.seen) { if (this.sub !== 'back') { this.sub = 'back'; const c = this.cover(p, 8); if (c) this.go(c.x, c.z, 3.4); } } if (this.sinceSeen > 7) { this.state = 'patrol'; this.known = null; this.aware = 0; }
  }

  combat(dt) {
    const g = this.game, p = g.player, k = this.known || (this.known = { x: p.x, z: p.z });
    if (this.seen) { this.wantYaw = yawTo(this.x, this.z, p.x, p.z); this.react -= dt; } else if (!this.path) this.wantYaw = yawTo(this.x, this.z, k.x, k.z); else this.wantYaw = null;
    if (this.sinceSeen > 11) { this.goal = k; this.wantYaw = null; this.wantCrouch = 0; this.state = 'investigate'; this.timer = 14; this.go(k.x, k.z, 1.8); return; }
    if (this.kind === 'dog') return this.chase(dt, p, k); if (this.kind === 'rusher') return this.rush(dt, p, k); if (this.kind === 'marksman' && this.sub !== 'back') return this.snipe(dt, p); if (this.kind === 'marksman' && !this.path) this.sub = 'engage';
    if (this.seen && this.react <= 0 && this.cool <= 0 && this.sub !== 'hide' && Math.abs(turn(this.yaw, this.wantYaw)) < 0.3) this.fire();
    switch (this.sub) {
      case 'engage':
        if (this.kind === 'marksman') { this.stop(); return; } if (this.burst >= (this.heavy ? 7 : 3 + (this.i % 2))) this.takeCover(); else if (!this.seen && this.sinceSeen > 0.9) { if (R() < 0.45) this.takeCover(); else { this.sub = 'push'; this.go(k.x, k.z, this.role === 'guard' ? 1.7 : 2.6); } } break;
      case 'hide': // moving to cover, then waiting there
        if (this.path) { this.timer = 0.9 + R() * 1.3; return; } this.wantCrouch = this.spot?.low ? 1 : 0;
        if (this.seen === 1 && this.timer < 0.4) { this.sub = 'engage'; this.wantCrouch = 0; this.burst = 0; this.react = 0.2; }
        else if (this.timer <= 0) { this.wantCrouch = 0; this.burst = 0; this.react = 0.32; this.sub = 'peek'; this.timer = 2.4; if (this.spot) this.go(this.spot.px, this.spot.pz, 1.7); } break;
      case 'peek':
        if (this.seen) { this.sub = 'engage'; this.stop(); } else if (!this.path && this.timer <= 0) { this.peeks++; if (this.peeks > 1 + (this.role === 'guard' ? 2 : 0)) { this.sub = 'push'; this.go(k.x, k.z, 2.2); } else this.takeCover(); } break;
      case 'push': if (this.seen) { this.stop(); this.sub = 'engage'; this.burst = 0; this.react = Math.max(this.react, 0.28); } else if (!this.path) { this.state = 'search'; this.search0(); } break;
    }
  }
  takeCover() { this.burst = 0; const c = this.cover(this.known, 9); this.spot = c; this.sub = 'hide'; this.timer = 1.2 + R(); if (c) this.go(c.x, c.z, 3.7); }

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

  fire() {
    const g = this.game, p = g.player, k = this.kind, rush = k === 'rusher', rifle = k === 'marksman'; this.cool = rush ? 1.35 + R() * 0.35 : rifle ? 1.3 + R() * 0.5 : this.burst % (this.heavy ? 4 : 3) === 2 ? 0.75 + R() * 0.4 : 0.24 + R() * 0.08; this.burst++; this.shotsFired++; this.kick = 1;
    const y = 1.42 - this.crouch * 0.5, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), o = { x: this.x + fx * 0.25, y, z: this.z + fz * 0.25 };
    // Aims at whatever part is showing: only the head if the player is leaning out.
    const c = p.chest, h = p.eye, t = g.world.clear(o.x, y, o.z, c.x, c.y, c.z) ? c : h, dist = Math.hypot(t.x - o.x, t.y - y, t.z - o.z), sp = (rush ? 0.055 + g.def.spread * g.diff.spread * 0.6 : rifle ? 0.007 * g.diff.spread * (1 + p.speed * 0.35) : g.def.spread * g.diff.spread * (1 + p.speed * 0.13) * (this.burst === 1 ? 1.35 : 1)), base = g.def.damage * g.diff.damage * (rush ? 0.3 : rifle ? 2.4 : 1);
    g.sound.at(rush ? 'shotgunFar' : 'rifle', this.x + fx * 0.6, y, this.z + fz * 0.6, rush || rifle ? 1.8 : 1.5, { ref: 5, rate: rifle ? 0.8 : 1 }); if (rush) g.sound.at('pump', this.x, 1.3, this.z, 0.9, { ref: 2.5, delay: 0.45 }); g.noise(this.x, this.z, NOISE.gunshot, 'gun', this);
    for (let i = 0; i < (rush ? 7 : 1); i++) {
      const d = { x: (t.x - o.x) / dist + gauss() * sp, y: (t.y - y) / dist + gauss() * sp * 0.8, z: (t.z - o.z) / dist + gauss() * sp }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
      const wall = w0(g, o, d), hit = p.hitTest(o, d, wall.t), lamp = hit ? null : g.world.lampHit(o, d, wall.t), him = !hit && g.captive?.hitTest(o, d, wall.t); if (lamp) g.breakLamp(lamp.i, o, d, lamp.t, true);
      if (i < 3) g.fx('enemyShot', o, d, hit ? hit.t : wall.t, null, this); if (hit) { p.damage(base * (hit.part === 'head' ? 1.7 : 1) * (0.85 + R() * 0.3), this.x, this.z, i > 0); continue; } if (him) { g.captive.damage(12 * g.diff.damage); continue; }
      if (wall.hit) { g.fx(wall.door ? 'door' : 'hole', o, d, wall.t, wall.n, wall.door ? wall : undefined); if (i < 2) g.sound.at(SOUND[wall.mat] || 'impact', o.x + d.x * wall.t, y + d.y * wall.t, o.z + d.z * wall.t, 0.4); } if (i) continue; const e = p.eye, n = segDist(o, d, wall.t, e, { x: e.x, y: e.y + 0.01, z: e.z }); if (n.dist < 0.9) g.sound.at('whizz', e.x + d.x * 0.4, e.y, e.z + d.z * 0.4, 0.55);
    }
  }

  travel(dt) {
    const g = this.game, w = g.world, dog = this.kind === 'dog'; let v = 0;
    // A shut door on the way: open it, or kick it in when it is urgent. Dogs can only bark at it.
    if (this.path && (this.doorT = (this.doorT || 0) - dt) <= 0) { this.doorT = 0.08; const t = this.path[0], d = w.doorAhead(this, t.x, t.z, 1.05); this.atDoor = d; if (d && dog) { this.stop(); g.sound.at('scratch', this.x, 0.5, this.z, 0.8); if (R() < 0.6) this.bark(); this.state = 'search'; this.left = 2; this.timer = 1.6 + R(); this.known = null; } else if (d) { if (d.leaf.every(l => l.to < 1.2)) { const hot = this.state === 'combat' || this.loud && this.speed > 3; if (hot && (this.kind === 'rusher' || R() < 0.35)) g.burst(d, this.x, this.z, this); else g.open(d, this, 0); } this.behind = d; } }
    if (this.behind && !this.atDoor && Math.hypot(this.x - this.behind.x, this.z - this.behind.z) > 1.7) { if (this.state === 'patrol' && R() < 0.6) g.close(this.behind, this); this.behind = null; }
    if (this.path && this.atDoor) { this.spin(yawTo(this.x, this.z, this.atDoor.x, this.atDoor.z), dt, 7); v = this.giveWay(this.atDoor, dt); } else if (this.path) {
      const t = this.path[0], dx = t.x - this.x, dz = t.z - this.z, d = Math.hypot(dx, dz);
      if (d < 0.12) { this.path.shift(); if (!this.path.length) this.path = null; }
      else { const face = this.seen && this.state === 'combat' && this.sub !== 'hide' && !dog ? this.wantYaw : yawTo(0, 0, dx, dz), off = Math.abs(turn(this.yaw, yawTo(0, 0, dx, dz))); this.spin(face, dt, dog ? 10 : 7); const sp = this.speed * this.K.pace * (off > 1.2 && face !== this.wantYaw ? 0.25 : 1), m = Math.min(d, sp * dt), ox = this.x, oz = this.z; w.move(this, dx / d * m, dz / d * m, 0.27); v = Math.hypot(this.x - ox, this.z - oz) / dt; this.stuck = v < sp * 0.15 ? (this.stuck || 0) + dt : 0; if (this.stuck > 1.2) { this.stuck = 0; this.path = null; } }
    } else if (this.wantYaw !== null) this.spin(this.wantYaw, dt, this.state === 'patrol' ? 1.8 : 6);
    for (const e of g.enemies) if (e !== this && !e.dead) { const dx = this.x - e.x, dz = this.z - e.z, d = Math.hypot(dx, dz); if (d < 0.7 && d > 0.01) w.move(this, dx / d * dt * 0.8, dz / d * dt * 0.8, 0.27); }
    this.pace = ease(this.pace, v, 9, dt); this.moving = ease(this.moving, cl(v / 1.2, 0, 1), 9, dt);
    // One step is half a walk cycle, and the sound comes as the heel lands.
    const len = dog ? 0.34 + 0.5 * sm(1.5, 5, this.pace) : 0.62 + 0.56 * sm(1.4, 3.1, this.pace), was = Math.floor(this.phase / Math.PI); this.phase += v * dt / len * Math.PI;
    if (v > 0.2 && Math.floor(this.phase / Math.PI) !== was) if (dog) g.sound.at('paws', this.x, 0.1, this.z, v > 3 ? 1.1 : 0.55); else g.sound.at(w.surface(this.x, this.z).name, this.x, 0.1, this.z, (v > 2.5 ? 1.5 : 0.72) * (this.heavy ? 1.35 : this.kind === 'rusher' ? 1.2 : 1)), this.heavy && g.sound.at('plates', this.x, 1, this.z, v > 2.5 ? 0.9 : 0.5);
  }
  // A door that swings this way needs room: step back from it. Returns the speed.
  giveWay(d, dt) { const s = sideOf(d, this.x, this.z), off = Math.abs((this.x - d.x) * d.nx + (this.z - d.z) * d.nz), want = d.side === s ? 1.3 : 0.55; if (off > want) return 0; const ox = this.x, oz = this.z; this.game.world.move(this, d.nx * s * 1.6 * dt, d.nz * s * 1.6 * dt, 0.27); return Math.hypot(this.x - ox, this.z - oz) / dt; }
  spin(to, dt, k) { const d = turn(this.yaw, to); this.yaw += cl(d, -k * dt, k * dt); }

  hitTest(o, d, max) {
    if (this.dead) return null; if (this.kind === 'dog') { const sx = -Math.sin(this.yaw), sz = -Math.cos(this.yaw), h = segDist(o, d, max, { x: this.x + sx * 0.5, y: 0.68, z: this.z + sz * 0.5 }, { x: this.x + sx * 0.66, y: 0.64, z: this.z + sz * 0.66 }); if (h.dist < 0.13) return { part: 'head', t: Math.max(0, h.t - 0.08) }; const b = segDist(o, d, max, { x: this.x - sx * 0.3, y: 0.5, z: this.z - sz * 0.3 }, { x: this.x + sx * 0.32, y: 0.5, z: this.z + sz * 0.32 }); if (b.dist < 0.19) return { part: 'body', t: Math.max(0, b.t - 0.15) }; const l = segDist(o, d, max, { x: this.x, y: 0.1, z: this.z }, { x: this.x, y: 0.35, z: this.z }); return l.dist < 0.13 ? { part: 'legs', t: l.t } : null; }
    const hy = 1.63 - this.crouch * 0.46, h = segDist(o, d, max, { x: this.x, y: hy - 0.05, z: this.z }, { x: this.x, y: hy + 0.05, z: this.z }); if (h.dist < 0.145) return { part: 'head', t: Math.max(0, h.t - 0.1) };
    const b = segDist(o, d, max, { x: this.x, y: 0.95 - this.crouch * 0.4, z: this.z }, { x: this.x, y: 1.36 - this.crouch * 0.44, z: this.z }); if (b.dist < 0.25) return { part: 'body', t: Math.max(0, b.t - 0.2) };
    const l = segDist(o, d, max, { x: this.x, y: 0.12, z: this.z }, { x: this.x, y: 0.8 - this.crouch * 0.3, z: this.z }); return l.dist < 0.17 ? { part: 'legs', t: Math.max(0, l.t - 0.15) } : null;
  }
  damage(n, fx, fz, part = 'body', silent = false) {
    if (this.dead) return; if (this.heavy && !silent) n *= part === 'head' ? 0.85 : part === 'body' ? 0.5 : 1; this.hp -= n; { const l = Math.hypot(this.x - fx, this.z - fz) || 1; this.hit = { x: (this.x - fx) / l, z: (this.z - fz) / l, part }; } this.flinch = 1; const g = this.game;
    if (this.hp <= 0) { this.dead = true; this.path = null; this.fall = Math.abs(turn(this.yaw, yawTo(this.x, this.z, fx, fz))) < 1.57 ? 1 : -1; this.loot = this.kind === 'dog' ? null : this.kind === 'rusher' ? { shells: g.diff.shells } : { rounds: 2 + ((R() * 3) | 0) + (this.heavy ? 3 : 0) }; g.sound.at(this.kind === 'dog' ? 'whine' : silent ? 'gasp' : 'death', this.x, 1.3, this.z, silent ? 0.4 : 0.9); g.killed(this); return; }
    g.sound.at(this.kind === 'dog' ? 'whine' : 'pain', this.x, 1.5, this.z, 0.9); this.charge *= 0.4;
    this.known = { x: fx, z: fz }; this.sinceSeen = 0; if (this.state !== 'combat') this.alert(); this.wantYaw = yawTo(this.x, this.z, fx, fz); this.react = Math.max(this.react, this.heavy ? 0.12 : 0.3); if (!/dog|rusher|marksman/.test(this.kind) && R() < (this.heavy ? 0.25 : 0.55)) this.takeCover();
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
