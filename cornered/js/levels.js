// Stage data. The grid starts fully solid; rooms are carved out of it.
// One cell is one metre. Grid x is world x, grid y is world z.

export const WALL_H = 3.2;

// Difficulty. Every number multiplies the stage's own value, except packs (health packs you start with),
// fewer (enemies removed), finds (boxes of rounds lying about), shells (in a shotgun you pick up), wave (how many come
// when the alarm goes), drift (how far off, in metres, they are told you are) ping (what the mini-map marks: everything you hear, gunshots only, or nothing),
// kick (your recoil), sway (how much a burst throws their aim off) radio (whether they can call each other) twist (how often a job goes differently from the briefing) and wits (how clever they are: see WITS in tune.js).
export const LEVELS = {
  easy:   { id: 'easy', name: 'Easy',   damage: 0.45, spread: 2.0,  reaction: 2.1, sight: 0.7,  hearing: 0.65, health: 0.8, ammo: 1.5,  packs: 2, bottles: 4, bangs: 3, can: 36, finds: 4, shells: 8, wave: 1, drift: 9, fewer: 1, ping: 'all',   kick: 0.6,  sway: 1.6, radio: false, twist: 0.18, wits: 0 },
  normal: { id: 'normal', name: 'Normal', damage: 0.9,  spread: 1.1,  reaction: 1.1, sight: 0.97, hearing: 0.95, health: 1,   ammo: 1.15, packs: 1, bottles: 3, bangs: 2, can: 24, finds: 3, shells: 6, wave: 2, drift: 6, fewer: 0, ping: 'shots', kick: 0.85, sway: 1.2, radio: false, twist: 0.34, wits: 1 },
  hard:   { id: 'hard', name: 'Hard',   damage: 1.1,  spread: 0.92, reaction: 0.85, sight: 1.05, hearing: 1.05, health: 1,   ammo: 1,    packs: 0, bottles: 2, bangs: 1, can: 14, finds: 2, shells: 5, wave: 3, drift: 4, fewer: 0, ping: 'none',  kick: 1,    sway: 1,   radio: true, twist: 0.45, wits: 2 },
};
export const spare = (stage, level) => Math.round(STAGES[stage].reserve * LEVELS[level].ammo / 3) * 3;

// loss: decibels of sound lost per metre of material. cut: how fast high frequencies die.
export const MATERIALS = {
  concrete: { id: 1, loss: 9, cut: 1.25 },
  brick:    { id: 2, loss: 8, cut: 1.1 },
  metal:    { id: 3, loss: 6, cut: 0.7 },
  wood:     { id: 4, loss: 4, cut: 0.55 },
};

// noise: how much louder footsteps are on this surface.
export const FLOORS = {
  concrete: { id: 1, noise: 1.0 },
  metal:    { id: 2, noise: 1.4 },
  gravel:   { id: 3, noise: 1.25 },
  water:    { id: 4, noise: 1.3 },
  wood:     { id: 5, noise: 1.1 },
  carpet:   { id: 6, noise: 0.5 },
};

// Finishes. Each room can name its own wall, floor and ceiling: { w, f, c }.
const OFFICE = { w: 'wood', f: 'fcheck', c: 'ctile' }, HALL = { w: 'blue', f: 'fterrazzo' }, LABS = { w: 'tile', f: 'fcheck', c: 'ctile' }, WET = { w: 'tile', f: 'fterrazzo', c: 'ceiling' }, BARE = { w: 'board' }, VAULT = { w: 'plate', f: 'fmetal' };
const CELLS = { w: 'block' }, MESS = { w: 'block', f: 'fterrazzo' }, KIOSK = { w: 'mtile', f: 'fterrazzo' }, METRO = { w: 'mtile', f: 'fslab' }, CREW = { w: 'mtile', f: 'fcheck', c: 'ctile' }, DESKS = { w: 'office', c: 'ctnew' }, STONE = { w: 'office', f: 'fterrazzo', c: 'ctnew' }, COLD = { w: 'panel', f: 'fice', c: 'panel' }, LINO = { w: 'panel', f: 'fcheck', c: 'ctnew' };
const MOON = [0.52, 0.72, 1], COOL = [0.82, 1, 0.97], WARM = [1, 0.76, 0.48], RED = [1, 0.2, 0.11], DIM = [0.7, 0.86, 1];

// cast: who is in the building. patrol walks between rooms, guard and heavy (armoured) hold one, rusher has the shotgun,
// marksman watches the longest view there is, dog hunts by ear. Where they are is worked out afresh for every run, in plan.js.
// WAVE: who comes when the alarm goes.
export const WAVE = ['patrol', 'rusher', 'patrol'];
export const STAGES = [
  {
    name: 'The Abandoned Facility',
    w: 44, h: 32, base: 'concrete', ambient: [0.045, 0.052, 0.054], fog: [0x0c1414, 0.018],
    spawn: [3.4, 26.5, -Math.PI / 2], reserve: 24, torch: false,
    sight: 18, spread: 0.034, reaction: 0.5, damage: 16,
    rooms: [
      [2, 23, 10, 7, 'concrete'],   // loading dock
      [12, 26, 10, 2, 'concrete'],  // south corridor
      [22, 21, 9, 9, 'metal'],      // boiler room
      [31, 24, 2, 2, 'metal'],
      [33, 20, 9, 10, 'concrete'],  // storage
      [5, 16, 2, 7, 'concrete', LABS],    // west corridor
      [2, 8, 8, 8, 'wood', { w: 'wood', c: 'ctile' }],         // offices
      [10, 12, 3, 2, 'wood', { w: 'wood', c: 'ctile' }],
      [13, 11, 14, 8, 'concrete', HALL],  // main hall
      [24, 19, 2, 2, 'metal'],
      [16, 19, 2, 7, 'gravel', BARE],
      [2, 2, 11, 4, 'concrete', LABS],    // control room
      [5, 6, 2, 2, 'concrete', LABS],
      [13, 3, 17, 2, 'metal'],      // north corridor
      [19, 5, 2, 6, 'concrete', HALL],
      [30, 2, 12, 10, 'metal'],     // generator room
      [30, 12, 2, 4, 'concrete'],
      [27, 14, 5, 2, 'concrete', HALL],
      [37, 12, 2, 8, 'gravel', BARE],     // east corridor
      [39, 15, 2, 2, 'gravel', BARE],
    ],
    walls: [
      [7, 8, 1, 4, 'wood'], [17, 11, 1, 3, 'concrete'], [22, 16, 1, 3, 'concrete'],
      [35, 2, 1, 4, 'metal'], [36, 8, 4, 1, 'metal'], [36, 20, 1, 4, 'wood'], [33, 27, 5, 1, 'wood'],
    ],
    mats: [[1, 7, 10, 1, 'wood'], [10, 8, 1, 8, 'wood'], [29, 1, 14, 12, 'metal'], [31, 19, 2, 12, 'brick'], [21, 20, 1, 11, 'brick']],
    props: [
      ['crate', 8, 24], ['crate', 9, 24], ['stack', 9, 25], ['barrel', 2, 29], ['barrel', 2, 28],
      ['crate', 17, 27], ['barrel', 20, 26],
      ['box', 25, 24, 2, 2, 2.5, 'metal'], ['pillar', 23, 22], ['pillar', 29, 22], ['pillar', 23, 28], ['pillar', 29, 28], ['barrel', 30, 29],
      ['rack', 40, 22, 1, 4, 1.9, 'metal'], ['crate', 34, 21], ['stack', 34, 22], ['crate', 40, 28], ['crate', 39, 29], ['stack', 35, 29],
      ['pillar', 16, 16], ['pillar', 20, 13], ['pillar', 20, 16], ['pillar', 24, 13], ['pillar', 24, 16],
      ['crate', 14, 17], ['crate', 14, 18], ['stack', 26, 18],
      ['box', 3, 9, 2, 1, 0.85, 'wood'], ['crate', 8, 14], ['box', 2, 13, 1, 2, 2, 'metal'],
      ['box', 8, 3, 2, 1, 0.85, 'metal'], ['crate', 2, 5],
      ['stack', 16, 3], ['barrel', 24, 4], ['crate', 27, 3],
      ['box', 32, 4, 2, 3, 1.8, 'metal'], ['box', 38, 4, 2, 2, 1.8, 'metal'], ['pillar', 33, 9], ['pillar', 40, 9], ['barrel', 41, 2], ['barrel', 41, 3],
      ['crate', 40, 16],
      ['barrier', 5, 28, 2, 1, 0.83, 'concrete'], ['barrier', 18, 14, 1, 2, 0.83, 'concrete'], ['barrier', 37, 25, 2, 1, 0.83, 'concrete'], ['barrier', 34, 10, 2, 1, 0.83, 'concrete'],
      ['chest', 22, 26], ['generator', 14, 11], ['compressor', 30, 25, 1, 2, 1.1, 'metal'], ['chest', 41, 11], ['generator', 33, 26],
    ],
    lamps: [
      [5, 26, COOL, 7], [10, 28, COOL, 4], [16, 27, WARM, 5], [26.5, 22.5, WARM, 7], [28, 28, WARM, 5],
      [38, 22, COOL, 6], [36, 26, COOL, 6], [6, 19, COOL, 4.5], [4, 12, WARM, 6], [8.6, 10, WARM, 5],
      [15, 14.5, COOL, 6.5], [22, 14.5, COOL, 7], [17, 22, WARM, 4], [5, 3.6, COOL, 6], [11, 4, COOL, 4],
      [20, 4, WARM, 5.5], [28.5, 4, WARM, 3.5], [33, 7.8, COOL, 6.5], [38.5, 6.9, COOL, 6.5], [30.9, 14.9, WARM, 4], [38, 15.5, RED, 6],
    ],
    flicker: [6, 19], windows: [[2, 27, 'E'], [6, 2, 'S'], [36, 2, 'S'], [41, 6, 'W'], [2, 11, 'E'], [38, 29, 'N']],
    pipes: [[12, 26.25, 22, 26.25, 2.9, 0.09], [12, 26.5, 22, 26.5, 2.95, 0.05], [13, 3.2, 30, 3.2, 2.85, 0.11], [37.2, 12, 37.2, 20, 2.85, 0.1], [22, 21.3, 31, 21.3, 2.7, 0.14], [13, 11.25, 27, 11.25, 2.95, 0.09]],
    signs: [[2, 26, 'E', 'Dock'], [14, 3, 'S', 'Plant'], [22, 25, 'E', 'Boilers'], [26, 13, 'W', 'Hall'], [41, 25, 'W', 'Stores'], [37, 15, 'E', 'Loading'], [4, 2, 'S', 'Control']],
    names: [[2, 8, 'Offices'], [30, 2, 'Generators']], // rooms that have no sign of their own above, by their corner
    packs: [[11, 3], [26, 28], [38, 28], [40, 6]],
    loops: [['hum', 26, 25, 0.5], ['hum', 33, 5.5, 0.55], ['hum', 39, 5, 0.4]],
    cast: ['patrol', 'patrol', 'guard', 'rusher'],
  },
  {
    name: 'The Underground Maze',
    w: 44, h: 38, base: 'brick', ambient: [0.02, 0.024, 0.03], fog: [0x040607, 0.045],
    spawn: [3.5, 34.2, 0], reserve: 36, torch: true,
    sight: 15, spread: 0.028, reaction: 0.4, damage: 17,
    rooms: [
      [2, 32, 6, 4, 'concrete'],
      [4, 24, 2, 8, 'gravel'], [8, 33, 19, 2, 'gravel'],
      [2, 18, 7, 6, 'water'], [9, 20, 6, 2, 'water'], [15, 17, 7, 7, 'concrete', { w: 'tile', f: 'fterrazzo' }],
      [17, 24, 2, 9, 'gravel'], [27, 30, 7, 6, 'wood'], [29, 19, 2, 11, 'metal'], [22, 19, 7, 2, 'metal'],
      [31, 23, 2, 2, 'metal'], [33, 20, 8, 7, 'concrete', BARE], [34, 32, 8, 2, 'gravel'], [39, 27, 2, 5, 'gravel'],
      [4, 10, 2, 8, 'gravel'], [2, 3, 8, 7, 'concrete', BARE], [10, 5, 7, 2, 'water'], [17, 2, 7, 7, 'wood'],
      [19, 9, 2, 8, 'gravel'], [24, 4, 8, 2, 'metal'], [32, 2, 10, 8, 'concrete', VAULT], [36, 10, 2, 10, 'metal'],
      [6, 13, 30, 2, 'gravel'], [12, 15, 2, 2, 'gravel'], [26, 10, 3, 3, 'gravel'], [31, 15, 3, 3, 'wood'],
      [6, 27, 11, 2, 'water'], [11, 29, 2, 2, 'water'], [19, 27, 10, 2, 'gravel'], [23, 29, 2, 2, 'gravel'],
    ],
    walls: [[36, 22, 1, 3, 'brick']],
    mats: [[14, 16, 9, 9, 'concrete'], [31, 1, 12, 10, 'concrete'], [26, 29, 9, 1, 'wood'], [26, 29, 1, 8, 'wood'], [30, 14, 1, 5, 'wood'], [16, 1, 1, 9, 'wood']],
    props: [
      ['box', 3, 20, 2, 2, 2.4, 'metal'], ['pillar', 18, 20], ['crate', 15, 23], ['crate', 21, 17],
      ['pillar', 30, 32], ['crate', 33, 35], ['stack', 27, 30], ['crate', 40, 20], ['stack', 33, 26], ['pillar', 38, 24],
      ['pillar', 4, 5], ['pillar', 7, 7], ['crate', 9, 9], ['box', 19, 4, 3, 2, 1.1, 'wood'], ['stack', 23, 8], ['stack', 17, 2],
      ['pillar', 34, 4], ['pillar', 34, 7], ['pillar', 39, 4], ['pillar', 39, 7], ['box', 36, 5, 2, 2, 1.2, 'metal'], ['barrel', 41, 9],
      ['stack', 12, 33], ['stack', 10, 13], ['barrel', 23, 14], ['crate', 30, 13], ['stack', 30, 26], ['crate', 17, 29], ['barrel', 4, 26],
      ['stack', 27, 4], ['crate', 37, 16], ['stack', 22, 34], ['barrel', 38, 33], ['barrel', 12, 30], ['crate', 33, 17], ['crate', 28, 10],
      ['barrier', 18, 18, 2, 1, 0.83, 'concrete'], ['barrier', 35, 23, 1, 2, 0.83, 'concrete'], ['barrier', 37, 7, 2, 1, 0.83, 'concrete'], ['chest', 2, 32], ['generator', 40, 26], ['compressor', 28, 34, 1, 2, 1.1, 'metal'], ['chest', 9, 6],
    ],
    lamps: [
      [5, 34, DIM, 4.5], [14.5, 34, RED, 3.6], [5, 21.5, DIM, 4.5], [18.2, 22, WARM, 4.5], [32, 32.5, WARM, 4.5], [30, 21, RED, 4],
      [38, 21.5, DIM, 4.8], [6, 5, WARM, 4.2], [21.5, 7, DIM, 4], [36.8, 3.4, WARM, 4.8], [36.8, 8.6, WARM, 3.2], [20, 13.9, RED, 4], [8, 14, DIM, 2.6],
      [33, 14, DIM, 3], [24, 28, WARM, 3], [12, 28, RED, 3], [40, 30, DIM, 3], [37, 14.5, RED, 3.2],
    ],
    flicker: [5, 15], windows: [],
    pipes: [[6, 13.2, 36, 13.2, 2.8, 0.12], [8, 33.2, 27, 33.2, 2.85, 0.1], [4.2, 10, 4.2, 18, 2.85, 0.1], [29.2, 19, 29.2, 30, 2.8, 0.1], [6, 28.8, 29, 28.8, 2.9, 0.08]],
    signs: [[7, 35, 'N', 'Tunnel 4'], [21, 20, 'S', 'Junction'], [2, 22, 'E', 'Pumps'], [41, 5, 'W', 'Vault'], [40, 23, 'W', 'Switches']],
    names: [[27, 30, 'Timber'], [2, 3, 'Old store'], [17, 2, 'Workshop'], [26, 10, 'Shaft'], [31, 15, 'Tool hut']],
    packs: [[8, 4], [33, 31], [11, 30], [41, 3], [33, 15]],
    loops: [['drips', 5.5, 20, 0.9], ['drips', 13.5, 28, 0.6], ['hum', 37, 6, 0.4]],
    cast: ['patrol', 'patrol', 'guard', 'heavy', 'rusher', 'dog', 'marksman'],
  },
  {
    name: 'The Drowned Ward',
    w: 44, h: 36, base: 'brick', ambient: [0.026, 0.034, 0.036], fog: [0x050a0b, 0.032],
    spawn: [4.5, 32.6, 0], reserve: 42, torch: true,
    sight: 16, spread: 0.029, reaction: 0.42, damage: 16,
    rooms: [
      [2, 28, 8, 6, 'concrete', HALL],     // reception
      [4, 20, 2, 8, 'concrete', LABS],
      [10, 30, 9, 2, 'water', WET],        // flooded corridor, south
      [2, 11, 9, 9, 'concrete', LABS],     // west ward
      [11, 14, 6, 2, 'concrete', LABS],
      [19, 25, 9, 9, 'water', WET],        // bath house
      [22, 19, 2, 6, 'water', WET],
      [17, 11, 12, 8, 'concrete', HALL],   // central hall
      [5, 8, 2, 3, 'concrete', LABS],
      [2, 2, 9, 6, 'concrete', OFFICE],    // records
      [11, 4, 9, 2, 'concrete', LABS],
      [20, 2, 8, 6, 'concrete', LABS],     // theatre
      [23, 8, 2, 3, 'concrete', LABS],
      [28, 4, 5, 2, 'concrete', LABS],
      [33, 2, 9, 8, 'concrete', LABS],     // east ward
      [29, 14, 5, 2, 'concrete', HALL],
      [34, 13, 8, 7, 'metal', VAULT],      // plant room
      [37, 10, 2, 3, 'metal', VAULT],
      [28, 29, 6, 2, 'water', WET],
      [34, 25, 8, 8, 'concrete', BARE],    // morgue
      [37, 20, 2, 5, 'gravel', BARE],
      [11, 24, 2, 6, 'gravel', BARE], [6, 22, 5, 2, 'gravel', BARE], [13, 24, 6, 2, 'gravel', BARE],
    ],
    walls: [[6, 11, 1, 5, 'concrete'], [37, 2, 1, 5, 'concrete'], [23, 28, 1, 4, 'concrete'], [23, 13, 1, 3, 'concrete']],
    mats: [[1, 1, 28, 18, 'concrete'], [1, 27, 10, 8, 'concrete'], [18, 19, 11, 16, 'concrete'], [29, 1, 14, 11, 'concrete'], [33, 12, 10, 9, 'metal'], [1, 1, 11, 7, 'wood'], [11, 18, 6, 12, 'brick']],
    props: [
      ['office', 6, 30, 2, 1, 0.78, 'metal'], ['crate', 9, 28], ['stack', 2, 33],
      ['bed', 2, 12, 2, 1, 0.55, 'metal'], ['bed', 2, 15, 2, 1, 0.55, 'metal'], ['bed', 2, 18, 2, 1, 0.55, 'metal'], ['bed', 9, 18, 2, 1, 0.55, 'metal'], ['cart', 7, 13],
      ['pillar', 19, 13], ['pillar', 19, 16], ['pillar', 26, 13], ['pillar', 26, 16], ['barrier', 21, 15, 2, 1, 0.83, 'concrete'], ['stack', 28, 11], ['crate', 17, 18],
      ['office', 4, 4, 2, 1, 0.78, 'metal'], ['office', 8, 6, 2, 1, 0.78, 'metal'], ['box', 10, 2, 1, 2, 2, 'metal'], ['crate', 2, 2],
      ['box', 23, 4, 2, 2, 0.95, 'metal'], ['cart', 21, 6], ['cart', 26, 2],
      ['bed', 33, 3, 2, 1, 0.55, 'metal'], ['bed', 33, 7, 2, 1, 0.55, 'metal'], ['bed', 40, 3, 2, 1, 0.55, 'metal'], ['bed', 40, 6, 2, 1, 0.55, 'metal'], ['cart', 38, 8],
      ['box', 36, 15, 2, 3, 1.8, 'metal'], ['barrel', 41, 13], ['barrel', 41, 14], ['generator', 40, 19], ['chest', 34, 19],
      ['pillar', 21, 27], ['pillar', 25, 27], ['pillar', 21, 31], ['pillar', 25, 31], ['crate', 27, 33], ['stack', 19, 25],
      ['rack', 41, 28, 1, 4, 1.9, 'metal'], ['office', 36, 28, 2, 1, 0.78, 'metal'], ['stack', 34, 32], ['crate', 38, 25], ['barrel', 12, 24], ['crate', 18, 24], ['stack', 15, 31],
    ],
    lamps: [
      [5.5, 31, WARM, 4.8], [5, 23.8, DIM, 2.6], [13.5, 31, DIM, 3.8], [4, 14, COOL, 4.6], [8.6, 16, COOL, 4.2], [14, 15, DIM, 2.8], [20.8, 29.5, COOL, 4.8], [26, 29.5, COOL, 4.4],
      [21, 14.6, WARM, 5], [25.4, 14.6, WARM, 5], [6.5, 4.2, WARM, 4.8], [15, 5, DIM, 3], [24, 5, COOL, 6], [30.5, 5, RED, 3], [35, 5.6, COOL, 4.4], [39.6, 5.4, COOL, 4.4], [31.5, 15, DIM, 2.8],
      [39.2, 16.4, RED, 4.6], [31, 30, RED, 3], [37.6, 30.4, DIM, 4.6], [38, 22.4, RED, 2.8], [12, 26.6, RED, 2.8],
    ],
    flicker: [4, 14, 18], windows: [[2, 13, 'E'], [2, 17, 'E'], [34, 2, 'S'], [40, 2, 'S'], [41, 8, 'W'], [2, 31, 'E'], [22, 33, 'N'], [26, 33, 'N']],
    pipes: [[10, 30.2, 19, 30.2, 2.85, 0.1], [11, 14.2, 17, 14.2, 2.88, 0.08], [28, 29.2, 34, 29.2, 2.85, 0.1], [34, 13.3, 42, 13.3, 2.8, 0.13], [11.2, 24, 11.2, 30, 2.85, 0.09]],
    signs: [[5, 28, 'S', 'Reception'], [2, 19, 'E', 'Ward 6'], [20, 25, 'S', 'Baths'], [18, 18, 'N', 'Hall'], [3, 7, 'N', 'Records'], [21, 7, 'N', 'Theatre'], [41, 5, 'W', 'Ward 9'], [41, 18, 'W', 'Plant'], [35, 25, 'S', 'Mortuary']],
    packs: [[10, 13], [27, 26], [3, 6], [41, 9], [35, 13], [40, 32]],
    loops: [['drips', 23.5, 29, 0.9], ['drips', 14, 31, 0.7], ['hum', 37, 16, 0.55]],
    cast: ['patrol', 'patrol', 'guard', 'heavy', 'heavy', 'rusher', 'dog', 'marksman'],
  },
  {
    name: 'Blackgate Prison',
    w: 44, h: 36, base: 'concrete', ambient: [0.028, 0.032, 0.034], fog: [0x070b0c, 0.026], long: 1,
    spawn: [4.5, 32.6, 0], reserve: 42, torch: true,
    sight: 16, spread: 0.031, reaction: 0.45, damage: 16,
    rooms: [
      [2, 28, 9, 6, 'concrete', MESS],     // intake
      [5, 23, 2, 5, 'concrete', CELLS],
      [2, 8, 17, 15, 'concrete', CELLS],   // cell block
      [11, 30, 6, 2, 'concrete', CELLS],
      [17, 27, 9, 7, 'concrete', MESS],    // visiting room
      [23, 22, 2, 5, 'concrete', CELLS],
      [21, 13, 9, 9, 'concrete', MESS],    // canteen
      [19, 17, 2, 2, 'concrete', CELLS],
      [21, 2, 9, 8, 'wood', { w: 'wood', c: 'ctile' }], // warden
      [24, 10, 2, 3, 'concrete', CELLS],
      [2, 2, 11, 4, 'concrete', LABS],     // infirmary
      [13, 4, 8, 2, 'concrete', CELLS],
      [6, 6, 2, 2, 'concrete', CELLS],
      [33, 2, 9, 12, 'concrete', CELLS],   // solitary
      [30, 5, 3, 2, 'concrete', CELLS],
      [33, 18, 9, 9, 'concrete', WET],     // laundry
      [36, 14, 2, 4, 'concrete', CELLS],
      [30, 19, 3, 2, 'concrete', CELLS],
      [29, 29, 13, 5, 'metal', VAULT],     // plant room
      [36, 27, 2, 2, 'metal', VAULT],
      [26, 30, 3, 2, 'concrete', CELLS],
    ],
    walls: [[2, 11, 3, 1, 'concrete'], [2, 15, 3, 1, 'concrete'], [2, 19, 3, 1, 'concrete'], [16, 11, 3, 1, 'concrete'], [16, 15, 3, 1, 'concrete'], [16, 20, 3, 1, 'concrete'], [39, 5, 3, 1, 'concrete'], [39, 9, 3, 1, 'concrete']],
    mats: [[20, 1, 11, 10, 'wood'], [28, 27, 15, 8, 'metal']],
    props: [
      // cells: bars along the front with one gap each, a bunk and a basin inside
      ['bars', 5, 8, 1, 2], ['bunk', 2, 8, 2, 1], ['lav', 2, 10], ['bars', 5, 13, 1, 2], ['bunk', 2, 14, 2, 1], ['lav', 2, 12], ['bars', 5, 16, 1, 2], ['bunk', 2, 16, 2, 1], ['lav', 2, 18], ['bars', 5, 21, 1, 2], ['bunk', 2, 22, 2, 1], ['lav', 2, 20],
      ['bars', 15, 9, 1, 2], ['bunk', 17, 8, 2, 1], ['lav', 18, 10], ['bars', 15, 12, 1, 2], ['bunk', 17, 14, 2, 1], ['lav', 18, 12], ['bars', 15, 16, 1, 1], ['bars', 15, 19, 1, 1], ['bars', 15, 21, 1, 1], ['bunk', 17, 22, 2, 1], ['lav', 18, 21],
      ['pillar', 10, 10], ['pillar', 10, 20], ['mess', 8, 13, 2, 1], ['mess', 11, 13, 2, 1], ['mess', 8, 17, 2, 1], ['mess', 11, 17, 2, 1], ['barrel', 13, 8], ['crate', 7, 21],
      ['office', 6, 30, 2, 1, 0.78, 'metal'], ['locker', 2, 28, 1, 3], ['stack', 10, 33], ['crate', 9, 28],
      ['bars', 21, 30, 1, 3], ['mess', 19, 28, 1, 2], ['mess', 23, 31, 1, 2], ['barrier', 23, 28, 2, 1, 0.83, 'concrete'], ['crate', 17, 33],
      ['mess', 22, 15, 2, 1], ['mess', 26, 15, 2, 1], ['mess', 22, 18, 2, 1], ['mess', 26, 19, 2, 1], ['pillar', 25, 17], ['stack', 29, 13], ['cart', 21, 21],
      ['office', 24, 4, 2, 1, 0.78, 'metal'], ['sofa', 22, 8, 2, 1], ['locker', 29, 2, 1, 2], ['crate', 28, 9],
      ['bed', 3, 2, 2, 1, 0.55, 'metal'], ['bed', 7, 2, 2, 1, 0.55, 'metal'], ['cart', 10, 5], ['locker', 12, 2, 1, 1],
      ['bars', 38, 2, 1, 2], ['bunk', 40, 2, 2, 1], ['lav', 41, 4], ['bars', 38, 7, 1, 2], ['bunk', 40, 6, 2, 1], ['lav', 41, 8], ['bars', 38, 10, 1, 1], ['bars', 38, 12, 1, 2], ['bunk', 40, 13, 2, 1], ['lav', 41, 10], ['barrier', 34, 8, 2, 1, 0.83, 'concrete'], ['locker', 33, 10, 1, 3],
      ['box', 35, 20, 2, 2, 1.1, 'metal'], ['box', 39, 20, 2, 2, 1.1, 'metal'], ['rack', 41, 23, 1, 3, 1.9, 'metal'], ['cart', 34, 25], ['stack', 38, 25], ['pillar', 37, 23],
      ['box', 31, 30, 3, 2, 1.8, 'metal'], ['box', 37, 31, 2, 2, 1.8, 'metal'], ['generator', 35, 33], ['barrel', 41, 29], ['barrel', 41, 30], ['chest', 29, 33],
    ],
    lamps: [
      [5.5, 31, COOL, 5], [6, 25.4, DIM, 2.6], [10.5, 11.6, COOL, 5.2], [10.5, 18.6, COOL, 5.2], [3.5, 9.5, DIM, 2], [17.5, 18, RED, 2.6], [14, 31, DIM, 3], [19.6, 30.4, WARM, 4.2], [24, 30, WARM, 4.2],
      [24, 24.5, RED, 2.6], [23.6, 16.6, COOL, 4.8], [28, 17.4, COOL, 4.4], [25.5, 6, WARM, 5.4], [7.5, 3.8, COOL, 5], [16.8, 5, DIM, 3.2], [36, 5, DIM, 4.2], [36, 11.4, RED, 3.4], [37.4, 21.6, COOL, 5], [37, 16, DIM, 2.4], [33.6, 32, WARM, 4.6], [39.4, 30.2, RED, 3.4],
    ],
    flicker: [2, 14, 18], windows: [[2, 9, 'E'], [2, 13, 'E'], [2, 17, 'E'], [2, 21, 'E'], [41, 3, 'W'], [41, 7, 'W'], [41, 12, 'W'], [2, 31, 'E'], [25, 2, 'S'], [5, 2, 'S']],
    pipes: [[11, 30.2, 17, 30.2, 2.85, 0.1], [13, 4.2, 21, 4.2, 2.85, 0.09], [33.3, 18, 33.3, 27, 2.8, 0.13], [29, 29.3, 42, 29.3, 2.8, 0.14], [7.2, 8, 7.2, 23, 2.9, 0.08]],
    signs: [[8, 33, 'N', 'Intake'], [10, 8, 'S', 'Block A'], [22, 33, 'N', 'Visiting'], [21, 15, 'E', 'Canteen'], [27, 2, 'S', 'Warden'], [10, 2, 'S', 'Infirmary'], [33, 4, 'E', 'Solitary'], [41, 19, 'W', 'Laundry'], [34, 33, 'N', 'Plant']],
    packs: [[12, 4], [28, 21], [22, 5], [40, 11], [34, 23], [18, 29]],
    loops: [['drips', 37, 22, 0.6], ['hum', 33, 31, 0.55], ['drips', 6, 16, 0.4]],
    cast: ['patrol', 'patrol', 'guard', 'heavy', 'heavy', 'rusher', 'dog', 'marksman'], pairs: 1,
  },
  {
    name: 'Kestrel Street Station',
    w: 44, h: 36, base: 'concrete', ambient: [0.03, 0.032, 0.03], fog: [0x080908, 0.026], long: 1,
    spawn: [4.5, 31.6, 0], reserve: 42, torch: true,
    sight: 17, spread: 0.030, reaction: 0.43, damage: 16,
    rooms: [
      [2, 26, 14, 8, 'concrete', METRO],   // ticket hall
      [6, 19, 2, 7, 'concrete', METRO],
      [2, 8, 40, 3, 'concrete', METRO],    // platform 1
      [2, 11, 40, 5, 'gravel', { w: 'mtile' }], // the line
      [2, 16, 40, 3, 'concrete', METRO],   // platform 2
      [16, 29, 4, 2, 'concrete', METRO],
      [20, 25, 10, 9, 'concrete', KIOSK],  // concourse
      [26, 19, 2, 6, 'concrete', METRO],
      [11, 21, 8, 3, 'wood', { w: 'wood', c: 'ctile' }], // kiosks
      [8, 21, 3, 2, 'concrete', METRO], [19, 21, 7, 2, 'concrete', METRO],
      [33, 23, 9, 11, 'metal', VAULT],     // depot
      [30, 28, 3, 2, 'concrete', METRO], [37, 19, 2, 4, 'metal', VAULT],
      [3, 2, 10, 4, 'concrete', CREW],     // staff room
      [7, 6, 2, 2, 'concrete', METRO],
      [17, 2, 10, 4, 'concrete', CREW],    // control
      [21, 6, 2, 2, 'concrete', METRO],
      [31, 2, 11, 4, 'metal', VAULT],      // substation
      [36, 6, 2, 2, 'metal', VAULT],
      [13, 3, 4, 2, 'concrete', CREW], [27, 3, 4, 2, 'concrete', CREW],
    ],
    walls: [],
    mats: [[10, 20, 10, 5, 'wood'], [32, 22, 11, 13, 'metal'], [30, 1, 13, 6, 'metal']],
    props: [
      ['car', 5, 11, 11, 3], ['car', 17, 11, 11, 3], ['car', 29, 11, 10, 3], ['rails', 2, 14, 40, 2],
      ['pillar', 9, 17], ['pillar', 14, 17], ['pillar', 19, 17], ['pillar', 24, 17], ['pillar', 31, 17], ['pillar', 35, 17], ['bench', 11, 18, 2, 1], ['bench', 21, 18, 2, 1], ['bench', 32, 18, 2, 1], ['bench', 13, 8, 2, 1], ['bench', 29, 8, 2, 1], ['crate', 40, 18], ['barrel', 2, 16], ['stack', 3, 8], ['crate', 26, 8], ['crate', 17, 8],
      ['turnstile', 10, 26], ['turnstile', 10, 28], ['turnstile', 10, 30], ['turnstile', 10, 32], ['box', 3, 27, 2, 2, 2.2, 'metal'], ['bench', 12, 33, 2, 1], ['barrier', 13, 28, 2, 1, 0.83, 'concrete'], ['crate', 2, 33],
      ['pillar', 23, 28], ['pillar', 27, 28], ['pillar', 23, 31], ['pillar', 27, 31], ['bench', 25, 28, 1, 2], ['stack', 20, 25], ['crate', 29, 33], ['barrel', 29, 25],
      ['box', 13, 23, 2, 1, 1.05, 'wood'], ['crate', 17, 23], ['stack', 11, 23],
      ['box', 35, 26, 2, 4, 1.8, 'metal'], ['rack', 41, 24, 1, 4, 1.9, 'metal'], ['chest', 33, 33], ['compressor', 39, 31, 2, 1, 1.1, 'metal'], ['generator', 33, 23], ['crate', 38, 33], ['cart', 40, 29],
      ['locker', 3, 2, 4, 1], ['mess', 9, 4, 2, 1], ['sofa', 3, 5, 2, 1],
      ['desk', 19, 3, 2, 1], ['desk', 23, 3, 2, 1], ['server', 26, 2, 1, 2], ['locker', 17, 5, 1, 1],
      ['box', 33, 3, 2, 2, 1.8, 'metal'], ['box', 38, 3, 2, 2, 1.8, 'metal'], ['barrel', 41, 5],
    ],
    lamps: [
      [6.5, 30, COOL, 5.4], [13, 30, COOL, 4.6], [7, 22.6, DIM, 2.6], [5, 17, COOL, 4.4], [12, 17, COOL, 4.4], [22, 17, COOL, 4.4], [29, 17, WARM, 4.2], [37.6, 17, COOL, 4], [5, 9.5, DIM, 3.4], [16, 9.5, COOL, 4], [24, 9.5, DIM, 3.4], [33.5, 9.5, RED, 3.4], [40.4, 12.5, RED, 3],
      [22.4, 26.6, WARM, 4.4], [27.6, 31.6, WARM, 4.4], [27, 21.8, DIM, 2.6], [15, 22, WARM, 4.2], [37.6, 25, WARM, 4.8], [37.8, 31, WARM, 4.2], [31.5, 29, DIM, 2.6], [8, 4, WARM, 4.8], [22, 4, COOL, 5], [36.4, 4, RED, 4.4],
    ],
    flicker: [2, 10, 15], windows: [],
    pipes: [[2, 8.3, 42, 8.3, 2.85, 0.1], [2, 18.7, 42, 18.7, 2.88, 0.08], [16, 29.2, 20, 29.2, 2.85, 0.09], [33.3, 23, 33.3, 34, 2.8, 0.12], [31, 2.3, 42, 2.3, 2.8, 0.14]],
    signs: [[7, 33, 'N', 'Tickets'], [16, 18, 'N', 'Platform 2'], [28, 8, 'S', 'Platform 1'], [24, 33, 'N', 'Concourse'], [15, 21, 'S', 'Kiosks'], [41, 30, 'W', 'Depot'], [11, 5, 'N', 'Staff'], [19, 5, 'N', 'Control'], [40, 2, 'S', 'Substation']],
    packs: [[11, 2], [18, 22], [21, 33], [40, 26], [3, 10], [31, 5]],
    loops: [['hum', 36, 4, 0.55], ['hum', 22, 12.5, 0.4], ['drips', 40, 13, 0.6]],
    cast: ['patrol', 'patrol', 'guard', 'heavy', 'rusher', 'rusher', 'dog', 'marksman'], pairs: 1,
  },
  {
    name: 'Halden Tower, Floor 14',
    w: 44, h: 36, base: 'concrete', ambient: [0.03, 0.034, 0.042], fog: [0x080a0e, 0.02], long: 1, tidy: 1, clean: 1,
    spawn: [4.5, 32.4, 0], reserve: 48, torch: true,
    sight: 16, spread: 0.031, reaction: 0.44, damage: 16,
    rooms: [
      [2, 27, 10, 7, 'concrete', STONE],   // lobby
      [5, 23, 2, 4, 'carpet', DESKS],
      [2, 14, 9, 9, 'carpet', DESKS],      // reception
      [12, 30, 4, 2, 'concrete', STONE],
      [16, 27, 10, 7, 'concrete', STONE],  // canteen
      [20, 24, 2, 3, 'carpet', DESKS],
      [14, 11, 17, 13, 'carpet', DESKS],   // open plan, with glass rooms along one side
      [11, 17, 3, 2, 'carpet', DESKS],
      [6, 10, 2, 4, 'carpet', DESKS],
      [2, 2, 11, 8, 'carpet', DESKS],      // archive
      [13, 4, 4, 2, 'carpet', DESKS],
      [17, 2, 11, 6, 'carpet', DESKS],     // boardroom
      [22, 8, 2, 3, 'carpet', DESKS],
      [28, 4, 4, 2, 'carpet', DESKS],
      [32, 2, 10, 8, 'wood', { w: 'wood', c: 'ctnew' }], // director
      [36, 10, 2, 4, 'concrete', STONE],
      [34, 14, 8, 8, 'metal', { w: 'office', f: 'fcheck', c: 'ctnew' }], // servers
      [31, 17, 3, 2, 'carpet', DESKS],
      [37, 22, 2, 4, 'concrete', STONE],
      [30, 26, 12, 8, 'carpet', DESKS],    // legal
      [26, 30, 4, 2, 'concrete', STONE],
    ],
    walls: [[14, 15, 4, 1, 'concrete'], [14, 20, 4, 1, 'concrete'], [37, 29, 5, 1, 'concrete']],
    mats: [],
    props: [
      ['glass', 18, 11, 1, 2], ['glass', 18, 14, 1, 1], ['glass', 18, 16, 1, 1], ['glass', 18, 19, 1, 1], ['glass', 18, 22, 1, 2], ['mess', 15, 12, 2, 1], ['sofa', 14, 22, 2, 1], ['locker', 14, 19, 1, 1],
      ['partition', 22, 14, 1, 4], ['partition', 27, 14, 1, 4], ['desk', 20, 13, 2, 1], ['desk', 20, 16, 2, 1], ['desk', 23, 14, 2, 1], ['desk', 25, 16, 2, 1], ['desk', 28, 13, 2, 1], ['desk', 28, 16, 2, 1], ['partition', 22, 20, 1, 3], ['partition', 27, 20, 1, 3], ['desk', 23, 21, 2, 1], ['desk', 25, 22, 2, 1], ['desk', 28, 21, 2, 1], ['copier', 30, 23], ['pillar', 20, 19], ['pillar', 25, 19],
      ['desk', 5, 29, 2, 1], ['sofa', 9, 33, 2, 1], ['sofa', 2, 27, 1, 2], ['pillar', 9, 29],
      ['desk', 5, 17, 2, 1], ['copier', 2, 22], ['locker', 10, 14, 1, 2], ['partition', 3, 19, 3, 1], ['sofa', 9, 21, 2, 1],
      ['locker', 4, 4, 1, 4], ['locker', 7, 2, 1, 4], ['locker', 10, 5, 1, 4], ['crate', 2, 9], ['copier', 12, 2],
      ['mess', 20, 4, 2, 1], ['mess', 22, 4, 2, 1], ['glass', 25, 2, 1, 2], ['glass', 25, 5, 1, 3], ['server', 27, 7, 1, 1],
      ['office', 37, 5, 2, 1, 0.78, 'metal'], ['sofa', 33, 8, 2, 1], ['locker', 41, 2, 1, 3], ['glass', 35, 2, 1, 3], ['glass', 35, 7, 1, 3],
      ['server', 36, 15, 1, 3], ['server', 39, 15, 1, 3], ['server', 36, 19, 1, 2], ['server', 39, 19, 1, 2], ['compressor', 34, 21, 2, 1, 1.1, 'metal'],
      ['mess', 18, 29, 2, 1], ['mess', 22, 29, 2, 1], ['mess', 19, 32, 2, 1], ['box', 24, 27, 2, 1, 1.05, 'wood'], ['copier', 16, 27], ['pillar', 24, 32],
      ['glass', 36, 26, 1, 2], ['glass', 36, 30, 1, 1], ['glass', 36, 33, 1, 1], ['desk', 32, 28, 2, 1], ['desk', 32, 32, 2, 1], ['partition', 34, 30, 1, 2], ['mess', 39, 27, 2, 1], ['desk', 39, 32, 2, 1], ['locker', 30, 33, 1, 1],
    ],
    lamps: [
      [6.5, 30.6, WARM, 5], [6, 25, DIM, 2.6], [6.4, 19, COOL, 5.2], [14, 31, DIM, 2.8], [20.6, 30.4, WARM, 5], [16, 13, COOL, 3.6], [16, 17.5, WARM, 3.4], [16, 22, DIM, 3.2], [21, 14.6, COOL, 4.4], [26, 14.6, COOL, 4.4], [24, 20.5, DIM, 4], [29.4, 19, COOL, 3.8],
      [5.6, 6, DIM, 4.2], [10, 3.6, COOL, 3.2], [15, 5, DIM, 2.6], [21.6, 5, WARM, 4.8], [26.6, 5, DIM, 3], [30, 5, RED, 2.6], [38, 6, WARM, 5], [33.6, 5.6, WARM, 3.4], [37.9, 17.6, DIM, 5], [38, 24, RED, 2.6], [33, 30, COOL, 4.6], [39.4, 27.8, WARM, 3.4], [39.4, 31.6, COOL, 3.4],
    ],
    flicker: [6, 10, 14], windows: [[2, 30, 'E'], [2, 16, 'E'], [2, 20, 'E'], [2, 5, 'E'], [20, 2, 'S'], [23, 2, 'S'], [38, 2, 'S'], [41, 7, 'W'], [41, 28, 'W'], [41, 31, 'W'], [33, 33, 'N'], [19, 33, 'N']],
    pipes: [],
    signs: [[7, 33, 'N', 'Lobby'], [3, 14, 'S', 'Reception'], [22, 33, 'N', 'Canteen'], [24, 11, 'S', 'Open plan'], [4, 9, 'N', 'Archive'], [18, 7, 'N', 'Boardroom'], [40, 9, 'N', 'Director'], [34, 15, 'E', 'Servers'], [31, 26, 'S', 'Legal']],
    packs: [[12, 8], [24, 7], [30, 12], [41, 21], [25, 33], [10, 19]],
    loops: [['hum', 38, 17, 0.6], ['hum', 24, 17, 0.25]],
    cast: ['patrol', 'patrol', 'guard', 'guard', 'heavy', 'rusher', 'patrol', 'marksman'], pairs: 1,
  },
  {
    name: 'Cold Store 9',
    w: 44, h: 36, base: 'concrete', ambient: [0.034, 0.042, 0.05], fog: [0x5a6b78, 0.062], long: 1, frost: 1,
    spawn: [4.5, 32.4, 0], reserve: 45, torch: true,
    sight: 13, spread: 0.031, reaction: 0.43, damage: 16,
    rooms: [
      [2, 27, 10, 7, 'concrete', COLD],    // dock
      [5, 23, 2, 4, 'concrete', COLD],
      [2, 9, 13, 14, 'concrete', COLD],    // freezer A
      [12, 30, 4, 2, 'concrete', COLD],
      [16, 27, 11, 7, 'concrete', LINO],   // packing
      [20, 23, 2, 4, 'concrete', COLD],
      [17, 9, 13, 14, 'concrete', COLD],   // freezer B
      [15, 15, 2, 2, 'concrete', COLD],
      [6, 6, 2, 3, 'concrete', COLD],
      [2, 2, 11, 4, 'concrete', LINO],     // office
      [13, 3, 4, 2, 'concrete', LINO],
      [17, 2, 11, 4, 'metal', VAULT],      // compressors
      [22, 6, 2, 3, 'metal', VAULT],
      [28, 3, 4, 2, 'concrete', COLD],
      [32, 2, 10, 9, 'concrete', COLD],    // blast freezer
      [36, 11, 2, 4, 'concrete', COLD],
      [33, 15, 9, 8, 'concrete', LINO],    // cutting room
      [30, 17, 3, 2, 'concrete', COLD],
      [37, 23, 2, 4, 'concrete', COLD],
      [30, 27, 12, 7, 'concrete', COLD],   // loading
      [27, 30, 3, 2, 'concrete', COLD],
    ],
    walls: [],
    mats: [[16, 1, 13, 7, 'metal']],
    props: [
      ['tall', 4, 10, 1, 5], ['tall', 4, 17, 1, 5], ['tall', 7, 10, 1, 5], ['tall', 7, 17, 1, 5], ['tall', 10, 10, 1, 5], ['tall', 10, 17, 1, 5], ['tall', 13, 9, 1, 5], ['pallet', 12, 21], ['pallet', 2, 9], ['cart', 2, 22],
      ['tall', 18, 11, 5, 1], ['tall', 25, 11, 4, 1], ['tall', 18, 14, 5, 1], ['tall', 25, 14, 4, 1], ['tall', 18, 17, 5, 1], ['tall', 25, 17, 4, 1], ['tall', 18, 20, 5, 1], ['tall', 25, 20, 4, 1], ['pallet', 17, 22], ['pallet', 29, 9],
      ['pallet', 8, 28], ['pallet', 9, 28], ['stack', 2, 33], ['barrier', 5, 29, 2, 1, 0.83, 'concrete'], ['crate', 11, 33], ['pallet', 2, 28],
      ['mess', 18, 29, 2, 1], ['mess', 22, 29, 2, 1], ['mess', 18, 32, 2, 1], ['mess', 23, 32, 2, 1], ['pallet', 26, 27], ['locker', 16, 33, 1, 1], ['stack', 16, 27],
      ['office', 4, 4, 2, 1, 0.78, 'metal'], ['desk', 8, 2, 2, 1], ['locker', 12, 2, 1, 1], ['copier', 2, 5],
      ['box', 18, 3, 3, 2, 1.8, 'metal'], ['box', 24, 3, 2, 2, 1.8, 'metal'], ['barrel', 27, 2], ['compressor', 21, 2, 2, 1, 1.1, 'metal'],
      ['tall', 34, 3, 1, 3], ['tall', 34, 8, 1, 3], ['tall', 37, 3, 1, 3], ['tall', 37, 7, 1, 3], ['tall', 40, 3, 1, 3], ['tall', 40, 8, 1, 3], ['pallet', 41, 2],
      ['mess', 35, 17, 2, 1], ['mess', 38, 17, 2, 1], ['mess', 35, 20, 2, 1], ['mess', 38, 20, 2, 1], ['locker', 41, 15, 1, 2], ['cart', 33, 22], ['pillar', 40, 22],
      ['pallet', 32, 29], ['pallet', 33, 29], ['pallet', 32, 30], ['stack', 36, 32], ['pallet', 39, 29], ['pallet', 40, 29], ['barrier', 35, 28, 2, 1, 0.83, 'concrete'], ['generator', 41, 33], ['crate', 30, 33], ['stack', 41, 27],
    ],
    lamps: [
      [6.8, 30.6, COOL, 5.2], [6, 25, MOON, 2.8], [3, 15.8, MOON, 3.4], [8.6, 12, COOL, 4], [8.6, 19.4, COOL, 4], [12, 15.8, MOON, 3.4], [14, 31, MOON, 2.8], [21.4, 30.4, COOL, 5], [21, 25, RED, 2.6], [20.4, 12.8, COOL, 4], [27, 12.8, MOON, 3.4], [20.4, 19, MOON, 3.4], [27, 19, COOL, 4], [23.8, 16, COOL, 3.4],
      [7, 4, WARM, 4.8], [15, 4, MOON, 2.8], [22.4, 4, RED, 4.2], [30, 4, MOON, 2.8], [35.9, 6.4, COOL, 4.4], [39, 6.4, MOON, 3.4], [37, 13, RED, 2.6], [37.4, 18.8, COOL, 5.2], [38, 25, MOON, 2.6], [34.6, 30.8, COOL, 4.6], [39, 31, WARM, 3.6],
    ],
    flicker: [2, 11, 19], windows: [[2, 30, 'E'], [34, 33, 'N']],
    pipes: [[2, 9.3, 15, 9.3, 2.85, 0.11], [17, 9.3, 30, 9.3, 2.85, 0.11], [17, 2.3, 28, 2.3, 2.8, 0.14], [32, 10.7, 42, 10.7, 2.85, 0.11], [12, 30.2, 16, 30.2, 2.88, 0.08]],
    signs: [[7, 33, 'N', 'Dock'], [2, 16, 'E', 'Freezer A'], [21, 33, 'N', 'Packing'], [17, 10, 'E', 'Freezer B'], [6, 2, 'S', 'Office'], [25, 5, 'N', 'Compressors'], [38, 10, 'N', 'Blast freezer'], [41, 19, 'W', 'Cutting'], [38, 33, 'N', 'Loading']],
    packs: [[12, 5], [14, 21], [24, 5], [33, 8], [40, 16], [25, 31]],
    loops: [['hum', 22, 4, 0.6], ['hum', 37, 6, 0.5], ['hum', 8, 16, 0.35], ['hum', 23, 16, 0.35]],
    cast: ['patrol', 'patrol', 'guard', 'heavy', 'rusher', 'heavy', 'dog', 'marksman'], pairs: 1,
  },
  {
    name: 'Training',
    w: 36, h: 22, base: 'concrete', ambient: [0.05, 0.056, 0.056], fog: [0x0c1414, 0.014], tidy: 1, drill: 1,
    spawn: [3.6, 18.4, -Math.PI / 2], reserve: 36, torch: false,
    sight: 14, spread: 0.034, reaction: 0.5, damage: 0,
    rooms: [
      [2, 14, 7, 6, 'concrete', LABS],     // 0 moving and leaning
      [9, 16, 3, 2, 'concrete', LABS],
      [12, 13, 9, 7, 'concrete', HALL],    // 2 climbing, vaulting, sliding
      [21, 16, 2, 2, 'concrete', HALL],
      [23, 12, 11, 8, 'concrete', BARE],   // 4 range
      [28, 8, 2, 4, 'concrete', HALL],
      [23, 2, 11, 6, 'wood', { w: 'wood', c: 'ctile' }], // 6 sparring
      [20, 4, 3, 2, 'concrete', LABS],
      [11, 2, 9, 6, 'concrete', LABS],     // 8 kit
      [9, 4, 2, 2, 'concrete', LABS],
      [2, 2, 7, 6, 'concrete', HALL],      // 10 way out
    ],
    walls: [], mats: [[22, 1, 13, 8, 'wood']],
    props: [['pillar', 6, 15], ['pillar', 6, 18], ['crate', 2, 19], ['crate', 15, 14], ['stack', 16, 14], ['crate', 13, 19], ['barrier', 18, 16, 1, 2, 0.83, 'concrete'], ['barrier', 25, 14, 1, 2, 0.83, 'concrete'], ['barrier', 25, 17, 1, 2, 0.83, 'concrete'], ['office', 17, 6, 2, 1, 0.78, 'metal'], ['crate', 12, 7], ['locker', 13, 2, 3, 1], ['chest', 30, 2], ['pillar', 7, 7]],
    lamps: [[4.4, 17, COOL, 5.6], [10.5, 17, DIM, 2.6], [16.4, 17, COOL, 6], [26, 16, WARM, 5], [31.4, 16, COOL, 5.4], [29, 10, DIM, 2.6], [28.4, 5, WARM, 6], [15.4, 5.2, COOL, 5.6], [5.4, 5, COOL, 5.4]],
    flicker: [], windows: [[2, 16, 'E'], [26, 2, 'S'], [5, 2, 'S']],
    pipes: [[12, 13.3, 21, 13.3, 2.85, 0.1]],
    signs: [[5, 14, 'S', 'Start'], [14, 13, 'S', 'Obstacles'], [28, 19, 'N', 'Range'], [31, 7, 'N', 'Sparring'], [17, 2, 'S', 'Kit'], [2, 4, 'E', 'Way out']],
    packs: [], loops: [['hum', 28, 16, 0.25]], cast: ['patrol', 'guard'],
  },
];
