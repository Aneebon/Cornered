// The training rooms: one thing to try at a time, nobody hunting you, and a door that opens once you have done it. Rules only, no drawing.
import { Enemy, turn, yawTo } from './actors.js';
import { MAG } from './tune.js';

// Somebody to practise on. He takes a beating, never hits back, and is as good as new a moment later.
class Partner extends Enemy {
  constructor(game, x, z) { super(game, { kind: 'dummy', route: [{ x, z }], yaw: Math.PI / 2 }, 0); this.home = { x, z }; this.kicked = this.stabbed = false; }
  update(dt) {
    const p = this.game.player; this.flinch = Math.max(0, this.flinch - dt * 3.4); this.seen = 0; this.reel = Math.max(0, this.reel - dt); this.aim += ((this.reel > 0 ? 0.15 : 0) - this.aim) * Math.min(1, dt * 8); this.path = null; this.state = 'patrol';
    if (!this.reel) { this.hp = 100; if (Math.hypot(this.x - this.home.x, this.z - this.home.z) > 0.7) { this.path = [{ ...this.home }]; this.speed = 1.2; this.wantYaw = null; } else if (Math.abs(turn(this.yaw, yawTo(this.x, this.z, p.x, p.z))) > 0.25 && this.watchful) this.wantYaw = yawTo(this.x, this.z, p.x, p.z); else this.wantYaw = null; }
    this.travel(dt);
  }
  hear() {} suspect() {} alert() {} daze() {} notice() {}
  struck(m, fx, fz) { if (m.name === 'kick') this.kicked = true; super.struck(m, fx, fz); }
  damage(n, fx, fz, part = 'body') { const l = Math.hypot(this.x - fx, this.z - fz) || 1; this.hit = { x: (this.x - fx) / l, z: (this.z - fz) / l, part }; this.flinch = 1; if (n > 500) { this.stabbed = true; this.reel = 1.6; this.vx += this.hit.x * 1.5; this.vz += this.hit.z * 1.5; } this.game.sound.at('pain', this.x, 1.5, this.z, 0.6); }
}

export class Coach {
  constructor(game) {
    this.game = game; this.n = -1; this.memo = {}; this.again = 0; const p = game.player; p.packs = 1; p.torch = false; p.reserve = 24;
    // Steel plates on the range: they ring, tip over and stand up again.
    game.targets = [[31.5, 13.7], [32.5, 16], [31.5, 18.3]].map(([x, z]) => ({ x, z, yaw: Math.PI / 2, down: 0, fell: 0, hits: 0, head: false }));
    this.man = new Partner(game, 28.5, 4.6); game.enemies.push(this.man);
    const move = m => { m.d = (m.d || 0) + p.speed * m.dt; m.turn = (m.turn || 0) + Math.abs(turn(m.yaw ?? p.yaw, p.yaw)); m.yaw = p.yaw; }, T = game.targets;
    // text, when it counts as done, and what to do on the way in or out (open: which door)
    this.steps = [
      ['Walk with {fwd} {strafeL} {back} {strafeR}. Turn with the mouse.', m => { move(m); return m.d > 4 && m.turn > 1.5; }],
      ['Hold {right} to lean right, then {left} to lean left. Only your head leaves cover.', m => { if (p.lean > 0.55) m.r = 1; if (p.lean < -0.55) m.l = 1; return m.r && m.l; }],
      ['Hold {crouch} and move a little. Crouched, you are harder to hear and to see.', m => { if (p.crouch > 0.8) m.d = (m.d || 0) + p.speed * m.dt; return m.d > 1; }],
      ['{silent} walks silently. The ring on the map shows how far your last noise went.', m => { if (p.silent) m.d = (m.d || 0) + p.speed * m.dt; return m.d > 1.5; }],
      ['{use} opens a door a crack, so you can look. {use} again opens it. Go through.', () => p.x > 12.6, { open: 0 }],
      ['Face a crate up close and press {jump} to climb it.', () => p.y > 0.85],
      ['Hold {sprint}, run at the low wall and press {jump} to vault over it.', () => p.climb?.vault],
      ['Sprint again, then press {crouch} to slide.', () => p.slide > 0],
      ['Good. On to the range.', () => p.x > 23.4, { open: 1 }],
      ['{fire} fires. Hit all three plates.', () => T.every(t => t.hits), { in: () => T.forEach(t => { t.hits = 0; }) }],
      ['Hold {aim} to use the sights, and hit a plate in the head.', m => { if (p.ads > 0.6) m.a = m.dt ? 0.4 : 0; else m.a = (m.a || 0) - m.dt; return T.some(t => t.head) && m.a > 0; }, { in: () => T.forEach(t => { t.head = false; }) }],
      ['Fire fast. The gun climbs, so pull the mouse down. Then {reload} to reload.', m => { if (p.mag < MAG - 3) m.low = 1; return m.low && p.mag === MAG && !p.reload; }],
      ['Next door.', () => p.z < 7.8, { open: 2 }],
      ['{jab} throws a punch. Keep pressing: fist, gun, boot. The boot sends him flying.', () => this.man.kicked, { in: () => { this.man.watchful = true; this.man.kicked = false; } }],
      ['{blade} draws the knife. Get behind him and use {fire}. From behind it is one blow, and nobody hears.', () => this.man.stabbed, { in: () => { this.man.watchful = false; this.man.stabbed = false; } }],
      ['That is all he needed. Through the next door.', () => p.x < 19.6, { open: 3 }],
      ['{bottle} throws a bottle. They go and look where it breaks, not where you are.', m => { m.b ??= p.bottles; return p.bottles < m.b; }, { in: () => { p.bottles = Math.max(2, p.bottles); if (p.weapon === 'knife') p.take('gun'); } }],
      ['{bang} throws a flashbang. Look away before it goes off.', m => { m.b ??= p.bangs; if (p.bangs < m.b) m.t = (m.t || 0) + m.dt; return m.t > 1.7; }, { in: () => { p.bangs = Math.max(2, p.bangs); } }],
      ['{gun} is the pistol. {can} screws the suppressor on. It wears out, so save it.', () => p.can],
      ['You are hurt. {heal} uses a health pack. Nothing heals on its own.', m => { if (p.heal) m.h = 1; return m.h && !p.heal && p.hp > 55; }, { in: () => { p.hp = 45; p.packs = Math.max(1, p.packs); } }],
      ['{torch} switches your light. In the dark it shows them where you are.', m => { m.t ??= p.torch; return p.torch !== m.t; }],
      ['{view} looks over your shoulder. Aiming brings you back to your own eyes.', m => { m.v ??= p.views || 0; return (p.views || 0) > m.v; }],
      ['{map} changes the map: small, large, or off. That is everything. The way out has a green light over it.', () => false, { open: 4, in: () => { const e = game.world.fix.exits.map(q => ({ q, d: Math.hypot(q.x - 5, q.z - 5) })).sort((a, b) => a.d - b.d)[0].q; game.exit = e; } }],
    ];
    this.next();
  }
  get text() { return this.steps[this.n]?.[0] || ''; }
  get order() { return `Training, ${Math.min(this.n + 1, this.steps.length)} of ${this.steps.length}`; }
  next() { const s = this.steps[++this.n]; if (!s) return; this.memo = {}; this.again = 9; const o = s[2] || {}; if (o.open !== undefined) this.game.world.doors.filter(d => d.gate === o.open).forEach(d => { d.lock = null; }); o.in?.(); this.game.say(s[0], 9500); if (this.n) this.game.sound.own('pickup', 0.4); }
  // Leave one out. Doors that a left-out step would have opened still open.
  skip() { this.next(); }
  step(dt) {
    const g = this.game, p = g.player; p.reserve = Math.max(p.reserve, 12); if (p.hp < 20) p.hp = 20;
    for (const t of g.targets) { if (t.fell > 0) { t.fell -= dt; t.down = Math.min(1, t.down + dt * 5); } else t.down = Math.max(0, t.down - dt * 2); }
    const s = this.steps[this.n]; if (!s) return; this.memo.dt = dt; if ((this.again -= dt) < 0) { this.again = 9; g.say(s[0], 9500); } if (s[1](this.memo)) this.next();
  }
  // A bullet, from o along d, against the plates.
  static hit(t, o, d, max) { if (t.down > 0.4) return null; return Enemy.prototype.hitTest.call({ dead: false, kind: 'dummy', crouch: 0, x: t.x, z: t.z, yaw: t.yaw }, o, d, max); }
}
