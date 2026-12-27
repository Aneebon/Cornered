// Plain numbers: weapons, noises, enemies and recoil. No logic, so they can be tuned here or carried to another engine.

// How far each noise carries, in metres of open air.
export const NOISE = { crouch: 1.3, walk: 4.5, sprint: 12, land: 6, climb: 3, vault: 6, slide: 8, reload: 5, strike: 2, impact: 4.5, bottle: 15, hiss: 9, lamp: 9, bang: 28, gunshot: 40, shotgun: 46, creak: 2.5, door: 6, kick: 24, bark: 30 };

// Your own kit. Times are in seconds, lengths in metres.
export const MAG = 12, RELOAD = 1.9, LEAN = 0.56, HEAL = 1.5, PACK = 50, DRAW = 0.55, FIT = 0.9, FUSE = 1.35, REACH_UP = 2.15, TUBE = 5, SHELL = 0.62, PUMP = 0.92, PELLETS = 9;

// Knife moves: how long, when the blade lands, damage, reach.
export const CUTS = { slash: { dur: 0.5, at: 0.15, dmg: 50, reach: 1.7 }, stab: { dur: 0.8, at: 0.27, dmg: 100, reach: 1.75 } };

// How you move. slide: how long, how fast at the start, and how soon you can do it again.
export const PACE = { walk: 2.7, sprint: 4.7, crouch: 1.45, silent: 1.3, start: 10, stop: 13, turn: 16, slide: { dur: 0.78, v: 5.7, rest: 0.9 }, vault: { dur: 0.52, low: 0.35, high: 1.15, deep: 1.5 } };

// Recoil. up: radians a first shot throws the muzzle. grow: how much more each shot of a run adds. side: where each shot of a run pulls.
// keep: the share you have to pull back down yourself. settle: how fast the rest comes back, once hold seconds have passed.
export const RECOIL = {
  gun:  { up: 0.024, grow: 0.17, most: 7, keep: 0.24, settle: 7, hold: 0.2, wide: 0.011, side: [0.1, -0.2, 0.45, 0.7, 0.35, -0.5, -0.8, -0.35, 0.5, 0.75, 0.2, -0.6], back: 0 },
  shot: { up: 0.115, grow: 0.12, most: 4, keep: 0.2, settle: 5.2, hold: 0.24, wide: 0.022, side: [0.5, -0.35, 0.6, -0.5, 0.3], back: 1.5 },
};

// What each kind of enemy is like. sight and hear multiply the stage's own values. mag and spare: rounds in the gun and on them.
// keep: the distance they like to fight at. turn: how fast they can come round, in radians a second.
export const KIND = {
  patrol:   { hp: 100, pace: 1,    sight: 1,    hear: 1,   mag: 12, spare: 24, load: 2.1, keep: 7.5, turn: 4.6, burst: 3 },
  guard:    { hp: 100, pace: 1,    sight: 1,    hear: 1,   mag: 12, spare: 36, load: 2.1, keep: 8.5, turn: 4.4, burst: 4 },
  heavy:    { hp: 190, pace: 0.8,  sight: 1,    hear: 1,   mag: 16, spare: 48, load: 2.9, keep: 6,   turn: 3.0, burst: 4 }, // armour: body shots do half
  rusher:   { hp: 115, pace: 1.2,  sight: 1,    hear: 1,   mag: 5,  spare: 10, load: 2.6, keep: 3,   turn: 4.8, burst: 99 }, // shotgun: comes straight at you
  marksman: { hp: 85,  pace: 0.95, sight: 1.55, hear: 1,   mag: 5,  spare: 15, load: 2.8, keep: 16,  turn: 3.6, burst: 99 }, // rifle and laser: slow, but it hurts
  dummy:    { hp: 100, pace: 1,    sight: 0,    hear: 0,   mag: 12, spare: 0,  load: 2,   keep: 0,   turn: 1.6, burst: 99 }, // the man in the training room
  dog:      { hp: 42,  pace: 1,    sight: 0.62, hear: 1.9, mag: 0,  spare: 0,  load: 0,   keep: 0,   turn: 9,   burst: 99 }, // no gun, cannot open doors
};

// How enemies carry their weight. side and back cap the speed of a side-step and a backward walk. CALL: seconds a radio call takes.
export const GAIT = { go: 10, brake: 11, side: 3.0, back: 2.4, dash: 4.1, dog: 1.7 }, CALL = 2, BUTT = { reach: 1.35 };

// How clever they are, by the wits of the difficulty: 0, 1 or 2. night: the share who switch their gun light off for a fight. shout: how often one gives himself away when he sees you.
// eye: seconds you can hold your sights on him before he jumps aside. rest: seconds before he can do it again. peek: how often he fights from behind a corner. lurk: how often he waits for you, silent, instead of coming in.
// bangs: flashbangs each side of a fight carries, and how long you have to sit still to earn one. looks: places he checks when he has lost you.
export const WITS = [
  { night: 0.35, shout: 0.9,  eye: 9,    rest: [3, 2],     peek: 0.12, lurk: 0.1,  bangs: 0, still: 9,   looks: 3 },
  { night: 0.8,  shout: 0.4,  eye: 0.34, rest: [1.5, 1.4], peek: 0.4,  lurk: 0.4,  bangs: 1, still: 4.5, looks: 5 },
  { night: 0.92, shout: 0.25, eye: 0.22, rest: [1.0, 1.0], peek: 0.5,  lurk: 0.5,  bangs: 2, still: 3.2, looks: 6 },
];

// Bare hands, one after the other if you keep pressing. push: metres a second it sends him back. reel: seconds before he can do anything about it.
export const FISTS = [
  { name: 'jab',  dur: 0.36, at: 0.11, dmg: 17, push: 1.5, reel: 0.45, reach: 1.5 },
  { name: 'whip', dur: 0.50, at: 0.18, dmg: 27, push: 2.0, reel: 0.65, reach: 1.45 },
  { name: 'kick', dur: 0.72, at: 0.27, dmg: 15, push: 5.2, reel: 1.35, reach: 1.7 },
], COMBO = 0.75;
// What they do to you when you are within arm's length: a swing of the gun, or a shove that spoils your aim.
export const CLOSE = { near: 1.45, wind: 0.30, rest: [0.75, 0.7], shove: { dmg: 5, push: 5, odds: 0.45 }, bash: { dmg: 15, push: 2.4 } };

// Starting kits, opened by the stars your grades are worth. Each gives something and takes something. mul: spare rounds are multiplied by this.
export const KITS = {
  standard: { stars: 0,  name: 'Standard',    note: 'Pistol, knife and a bit of everything.' },
  quiet:    { stars: 3,  name: 'Quiet',       note: 'Suppressor already on, with 12 more quiet shots in it. No flashbangs, fewer rounds.', can: 12, bangs: 0, mul: 0.7 },
  medic:    { stars: 7,  name: 'Medic',       note: 'Two more health packs. Half the rounds and no bottles.', packs: 2, bottles: 0, mul: 0.5 },
  breacher: { stars: 12, name: 'Breacher',    note: 'Shotgun and six shells. Six pistol rounds, nothing spare.', shells: 6, mag: 6, mul: 0 },
  thrower:  { stars: 17, name: 'Distraction', note: 'Six bottles and four flashbangs. One spare magazine.', bottles: 6, bangs: 4, spare: 12 },
};
// Tougher rules, also opened by stars. They change nothing about the enemies, only what you get.
export const RULES = {
  nomap:   { stars: 5,  name: 'No map',         note: 'The round map stays dark.' },
  onemag:  { stars: 9,  name: 'One magazine',   note: 'What is in the gun is all you start with. Bodies still have some.' },
  nopacks: { stars: 14, name: 'No health packs', note: 'None on you, none lying about.' },
  frail:   { stars: 20, name: 'Half health',    note: 'Everything hurts twice as much.' },
};
export const WORTH = { S: 4, A: 3, B: 2, C: 1, D: 1 };

// The jobs. clock: how tight the bomb timer is. cut: seconds to cut a wire. ear: metres you can hear two people talk over, in the open. lines: how much of it you need.
// door: seconds the captain needs to get a way out open. time: seconds the radio has to run. gap: seconds between calls to go and stop it. hold: metres you may stray from it.
export const TASK = { clock: { easy: 1.7, normal: 1.1, hard: 0.85 }, cut: 2.2, ear: 12, lines: [8, 10], door: { easy: 15, normal: 11, hard: 7 }, time: { easy: 26, normal: 34, hard: 42 }, gap: { easy: 15, normal: 11, hard: 8 }, hold: 8.5 };
// No map gives more than this many stars, however often you go back.
export const CAP = 6;
