// The jobs: what you are sent in for, in what words, and the rules of the five that take more than walking up and using something.
import { named } from './plan.js';
import { TASK } from './tune.js';

const R = Math.random, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cl = (x, a, b) => Math.max(a, Math.min(b, x));
export const clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const N = ['no', 'one', 'two', 'three', 'four', 'five'];

// label: on the front page. what: one line there. load: while the map loads. first: said as you walk in. title, text: at the end. lost: the title when it goes wrong.
export const JOBS = {
  files:  { label: 'Steal the files', what: 'Find the cases, take what is in them, and leave.', load: () => 'Steal the files, then get out.', first: () => '{use} opens doors, searches bodies and takes the files. Hold it for the slow ones.', title: 'Files secured', text: 'You walked out with the case, and they are still looking for you.' },
  power:  { label: 'Cut the power', what: 'One switch in each of several rooms. The lamps go with them.', load: long => `Cut the power at ${long ? 'four' : 'three'} switches, then get out.`, first: J => `${N[J.need][0].toUpperCase() + N[J.need].slice(1)} switches, one room each. Every one you pull puts lamps out. Hold {use}.`, title: 'Lights out', text: 'Every switch down, and you left by the only door with a light over it.' },
  rescue: { label: 'Free the hostage', what: 'Find them, cut them loose, and bring them out alive.', load: () => 'Free the hostage, then get both of you out.', first: J => J.lock ? 'The hostage is cuffed. One of the guards has the key.' : 'Find the hostage and hold {use} to cut the rope. {use} again tells them to wait.', title: 'Hostage out', text: 'Both of you are outside.', lost: 'The hostage is dead' },
  bombs:  { label: 'Stop the bombs', what: 'They are ticking, and nobody can tell you where. Find them by ear, before the clock runs out.', load: long => `${long ? 'Four' : 'Three'} bombs, one clock. Find them by the sound.`, first: () => 'You can hear them beep. Turn until it is dead ahead, walk, and hold {use} to cut the wire.', title: 'All quiet', text: 'The clock stopped, and so did the beeping.', lost: 'Too late' },
  listen: { label: 'Listen in', what: 'Two of them walk and talk. Stay close enough to hear, and never let them know.', load: () => 'Two of them are talking. Follow them, hear it all, and do not be seen.', first: () => 'Find the two who are talking and stay in earshot. A thin wall is fine. If it goes wrong, one of them carries a notebook.', title: 'Every word', text: 'You know what they know.' },
  target: { label: 'Take out the captain', what: 'One man in a red beret. If he hears trouble he runs for the door.', load: () => 'Find the captain. Take his phone. Do not let him reach a door.', first: () => 'The captain wears a red beret. Get close before you make a noise, or he will run for it.', title: 'Captain down', text: 'His phone is in your pocket, and it has not stopped ringing.', lost: 'The captain got away' },
  send:   { label: 'Hold the radio', what: 'Switch it on and stay with it. Everybody in the building will come to turn it off.', load: () => 'Find the radio, switch it on, and hold the room until it is done.', first: () => 'Look at the room before you switch the radio on. Once it is on, they all come.', title: 'Message sent', text: 'Every word of it got through.' },
  break:  { label: 'Break out', what: 'They caught you. You have a knife. Your gun is somewhere in the building.', load: () => 'You wake up in the back room. Find your gear and get out.', first: () => 'They took your gun and missed the knife in your boot. {jab} punches. Find your gear first.', title: 'Broken out', text: 'They will be moving an empty chair at dawn.' },
};
export const CLEAR = { label: 'Clear the building', what: 'No job and no alarm. Find every one of them.', load: () => 'Clear the building. Leave nobody standing.', first: () => 'Nobody leaves until all of them are down.', title: 'All clear', text: 'Nobody left standing.' };

// What the two of them say, one line each in turn, and how long each line takes.
export const TALK = [['You hear about the night shift?', 1.46], ['Yeah. Two of them never came back.', 2.0], ['They said it was a gas leak.', 1.65], ['A gas leak doesn\u2019t take your boots.', 2.23], ['So when does the truck leave?', 1.7], ['Four o\u2019clock. Same gate as always.', 2.34], ['And the papers?', 0.97], ['On the truck. Nobody opens the box. Nobody.', 2.94], ['Who\u2019s driving?', 1.07], ['The captain. He doesn\u2019t trust us with it.', 2.25]];

const big = n => n.startsWith('near ') ? 'near ' + n.slice(5).toUpperCase() : n.toUpperCase();
export const where = n => { const w = big(n); return w.startsWith('near') ? w : 'in ' + w; };
export const whereSaid = n => /^near /.test(n) ? n : 'in ' + n;

// Goes on all the time until the job is done.
export const WORK = {
  bombs(g, J, dt) {
    const was = J.left; J.left -= dt; const k = cl(J.left / J.time, 0, 1); J.spots.forEach((s, i) => { if (s.done) return; s.lit = Math.max(0, (s.lit || 0) - dt * 6); if ((s.tick = (s.tick ?? 0.4 + i * 0.43) - dt) <= 0) { s.tick = J.left < 20 ? 0.32 : 0.6 + 0.9 * k; s.lit = 1; g.sound.at('beep', s.x, s.y + 0.15, s.z, 1.5, { ref: 4 }); } });
    for (const m of [60, 30, 10]) if (was > m && J.left <= m) g.say(`${m} seconds.`, 2200);
    if (J.left <= 0) { const p = g.player; g.sound.own('boom', 1); p.blind = 1.35; p.kick += 0.2; g.stats.boom = true; for (const s of J.spots) if (!s.done) g.fx('bang', { x: s.x, y: s.y + 0.2, z: s.z }, { x: 0, y: 1, z: 0 }, 0, [0, 1, 0]); g.lose(`${J.need - J.done === 1 ? 'One bomb was' : `${N[J.need - J.done]?.replace(/^./, c => c.toUpperCase())} bombs were`} still ticking.`); }
  },
  listen(g, J, dt) {
    const [a, b] = J.men.map(i => g.enemies.find(e => e.i === i)), s = J.spots[0], p = g.player; if (a.dead || b.dead) { const w = g.enemies.find(e => e.i === J.book); if (!J.loud) { J.loud = true; J.hushed = J.near = J.talking = false; w.phone = 'book'; g.say('No more talking. One of the two wrote it all down. Take his notebook.', 5200); } s.x = w.x; s.z = w.z; return; }
    s.x = (a.x + b.x) / 2; s.z = (a.z + b.z) / 2; const m = g.world.muffle(p.x, p.eyeY, p.z, s.x, 1.5, s.z), d = near(p, s); J.near = d < TASK.ear * Math.pow(10, -m.loss / 45); if (J.near) J.found = true;
    const calm = e => e.state === 'patrol' && e.stun <= 0; J.talking = calm(a) && calm(b) && near(a, b) < 5;
    if (!J.talking) { if (!J.hushed && (a.state === 'combat' || b.state === 'combat')) { J.hushed = true; g.say('They have stopped talking. Lose them and let them calm down.', 4600); } J.line = null; J.rest = 1.4; return; } J.hushed = false;
    if (J.line) { const L = J.line; L.t -= dt; if (J.near) L.got += dt; if (L.t > 0) return; J.line = null; J.rest = 0.3 + R() * 0.5; if (!L.real || L.got < L.len * 0.5) return; if (++J.done >= J.need) { s.done = true; if (J.twist === 'heard') { g.sound.at('heard', b.x, 1.55, b.z, 1.5, { ref: 3.2 }); g.leave(); } else g.leave(true); } return; }
    if ((J.rest = (J.rest ?? 0.8) - dt) > 0) return; const real = J.near, [text, len] = TALK[J.done % TALK.length], who = J.done % 2 && real ? b : a, t = real ? len : 4.1; J.line = { t, len: t, got: 0, real };
    g.sound.at(real ? 'talk' + J.done % TALK.length : 'murmur', who.x, 1.55, who.z, real ? 1.6 : 1.3, { ref: real ? 3.2 : 4 }); if (real) g.say(`\u201C${text}\u201D`, len * 1000 + 700);
  },
  target(g, J) {
    const e = g.enemies.find(q => q.boss), s = J.spots[0]; if (!e) return; s.x = e.x; s.z = e.z; if (e.dead && !J.down) { J.down = true; g.bolt = null; g.say('The captain is down. Take his phone.', 4600); }
    if (e.state === 'flee' && !e.dead && !J.ran) { J.ran = true; g.sound.at('cover', e.x, 1.55, e.z, 1.7, { ref: 4 }); g.say(`The captain is running for the door ${whereSaid(named(g.world, g.bolt))}. Cut him off.`, 5200); }
  },
  send(g, J, dt) {
    if (!J.on) return; const s = J.spots.find(q => !q.done), p = g.player, was = J.sent, lv = g.level; J.close = near(p, s) < TASK.hold; if (J.close) J.sent = Math.min(1, J.sent + dt / J.time); else J.stray = (J.stray || 0) + dt;
    s.lit = Math.max(0, (s.lit || 0) - dt * 3); if ((s.tick = (s.tick ?? 1.5) - dt) <= 0) { s.tick = 2.1 + R() * 1.6; s.lit = 1; g.sound.at('radio', s.x, s.y + 0.2, s.z, 0.55, { ref: 2.4 }); }
    // Two more of them at a time, nearest first.
    if ((J.tell -= dt) <= 0) { J.tell = TASK.gap[lv]; const list = g.enemies.filter(e => !e.dead && e.stun <= 0 && e.kind !== 'marksman' && e.state !== 'combat').sort((a, b) => near(a, s) - near(b, s)).slice(0, 2); list.forEach(e => e.suspect(s.x + (R() - 0.5) * 2, s.z + (R() - 0.5) * 2, true)); if (!J.called && list[0]) { J.called = true; g.sound.at('stopit', list[0].x, 1.55, list[0].z, 1.6, { ref: 4 }); } }
    const e = g.enemies.find(q => !q.dead && q.stun <= 0 && q.reel <= 0 && q.kind !== 'dog' && near(q, s) < 1.7 && !(q.state === 'combat' && q.seen)); J.hand = e ? (J.hand || 0) + dt : 0;
    if (J.hand > 1.5) { J.on = false; J.hand = 0; J.offs = (J.offs || 0) + 1; g.sound.at('click', s.x, s.y + 0.1, s.z, 1.4); g.say('They switched the radio off. Get back to it.', 4600); return; }
    if (was < 0.5 && J.sent >= 0.5) { if (J.spare) { s.done = true; J.on = false; J.spots.push(J.spare); J.spare = null; g.sound.at('ctl3', s.x, s.y + 0.2, s.z, 1.7, { ref: 4 }); g.say(`The battery is flat, halfway through. There is another set ${whereSaid(J.spots[1].name)}.`, 5600); return; } g.sound.at('ctl1', s.x, s.y + 0.2, s.z, 1.7, { ref: 4 }); }
    if (J.sent >= 1) { g.sound.at('ctl2', s.x, s.y + 0.2, s.z, 1.7, { ref: 4 }); s.done = true; J.done = J.need; J.on = false; g.leave(); }
  },
  break(g, J, dt) { if (J.woke) return; if ((J.wake = (J.wake ?? 1.4) - dt) > 0) return; J.woke = true; const p = g.player, e = g.enemies.filter(q => !q.dead && q.kind !== 'dog').sort((a, b) => near(a, p) - near(b, p))[0]; if (e && near(e, p) < 22) g.sound.at('dawn', e.x, 1.55, e.z, 1.9, { ref: 5 }); },
};

// What {use} would do to the thing a job is about: what it is called, what the button says, and how long to hold it.
export function offerOf(g, J, s) {
  const shut = s.lock && !g.hasKey; switch (J.kind) {
    case 'power': return ['breaker', 'Pull the switch', 1.1]; case 'files': return ['case', s.lock ? g.hasKey ? 'Unlock the case' : 'Try the case' : 'Take the files', shut ? 0 : 1.3];
    case 'bombs': return ['bomb', 'Cut the wire', TASK.cut]; case 'send': return J.on ? null : ['radio', J.sent && s === J.used ? 'Switch it back on' : 'Switch the radio on', 1.2]; case 'break': return ['bag', s.lock ? g.hasKey ? 'Unlock your gear' : 'Try the lock' : 'Take your gear', shut ? 0 : 1]; default: return null; }
}
export function use(g, J, kind, s) {
  if (kind === 'bomb') { g.sound.at('beepOff', s.x, s.y + 0.15, s.z, 1.5, { ref: 3 }); g.sound.own('click', 0.6); if (J.twist === 'wired' && !J.done && J.need > 1) { J.left = Math.max(35, J.left * 0.72); setMsg(g, 'That wire fed the others. The clock just jumped.'); } g.advance(s); }
  if (kind === 'radio') { J.on = true; J.used = s; J.tell = J.sent ? 2 : 3.5; J.hand = 0; g.sound.at('canOn', s.x, s.y + 0.1, s.z, 0.8); g.sound.at('ctl0', s.x, s.y + 0.2, s.z, 1.7, { ref: 4, delay: 0.3 }); g.say(J.sent ? 'It is sending again. Stay with it.' : 'It is sending. Stay with it, and watch the doors.', 4600); }
  if (kind === 'bag') { if (s.lock && !g.hasKey) return g.needKey('They locked it away.'); g.geared(); g.advance(s); }
}
const setMsg = (g, t) => { g.note = t; };

// Said when part of the job is done, and when all of it is.
export const part = J => ({ files: `${J.done} of ${J.need} files.`, power: `${J.done} of ${J.need} switches down.`, bombs: `${J.done} of ${J.need} cut. ${clock(J.left)} left.` }[J.kind]);
export const done = (J, quiet) => ({ files: 'You have the files. The alarm is going. Get out.', power: 'The power is out, and they know why. Get out.', rescue: 'The hostage is free. Get them out alive.', bombs: 'That was the last one. They know it was you. Get out.', listen: J.loud ? 'You have it in writing, and they know you have it. Get out.' : quiet ? 'You have heard enough. Nobody knows you were here. Walk out.' : '\u201CQuiet. Did you hear that?\u201D They heard you. Go.', target: 'You have the phone, and it is ringing. Get out.', send: 'It got through. Now get yourself out.', break: 'You have your gear back, and they have seen the empty chair. Get out.' }[J.kind]);

// The line at the top of the screen, before there is a way out.
export function order(g, J) {
  if (J.lock && g.asked && !g.hasKey) return `Get the key from the guard ${where(J.keyAt)}`;
  const s = J.spots.find(q => !q.done) || J.spots[0]; if (J.kind === 'bombs') { const n = J.need - J.done; return `${n === 1 ? 'Find the last bomb' : `Find the bombs: ${n} left`}${g.level === 'easy' ? ', ' + where(near1(g, J).name) : ''}, ${clock(J.left)}`; }
  if (J.kind === 'listen') return J.loud ? `Take the notebook off the guard ${where(g.named(s))}` : J.hushed ? 'They have gone quiet. Keep out of sight' : J.near && J.talking ? `Stay in earshot: ${J.done} of ${J.need} heard` : J.found ? `Get closer and listen: ${J.done} of ${J.need} heard` : `Find the two who are talking, last seen ${where(s.name)}`;
  if (J.kind === 'target') return J.down ? 'Take the phone off the captain' : g.bolt ? `Stop the captain at the door ${where(named(g.world, g.bolt))}` : `Take out the captain, last seen ${where(s.name)}`;
  if (J.kind === 'send') return J.on ? `${J.close ? 'Stay with the radio' : 'Get back to the radio'}: ${Math.floor(J.sent * 100)}% sent` : `${!J.sent ? 'Switch on the radio' : s === J.used ? 'Switch the radio back on' : 'Switch on the other radio'} ${where(s.name)}`;
  if (J.kind === 'break') return `Find your gear ${where(s.name)}`;
  const left = J.spots.filter(q => !q.done), names = (J.decoy && !J.decoy.done ? [J.decoy] : left).map(q => big(q.name)), at = [...new Set(names)].map(n => { const k = names.filter(m => m === n).length; return k > 1 ? `${n} (${k})` : n; }), room = at[0]?.startsWith('near') ? 'a room ' + at[0] : at[0];
  return { files: at.length > 1 ? `Steal the files: ${at.join(', ')}` : `Steal the files from ${room}`, power: `Cut the power: ${at.join(', ')}`, rescue: `Free the hostage in ${room}` }[J.kind];
}
const near1 = (g, J) => J.spots.filter(q => !q.done).sort((a, b) => near(a, g.player) - near(b, g.player))[0] || J.spots[0];

// Anything about how the job itself went that is worth a mention.
export function praise(g, J) {
  const s = g.stats, out = []; if (J.kind === 'bombs' && J.left > 45) out.push(`Cool hands: ${clock(J.left)} left on the clock`); if (J.kind === 'listen' && !J.loud && !s.alerts) out.push('Fly on the wall: they never looked round'); if (J.kind === 'target' && !J.ran) out.push('Never saw it coming: he had no time to run');
  if (J.kind === 'send' && !J.offs && (J.stray || 0) < 1) out.push('Good company: you never left the radio'); if (J.kind === 'break' && !g.early) out.push('Empty hands: not a shot before you had your gun back'); return out;
}
