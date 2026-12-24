// Stage data. The grid starts fully solid; rooms are carved out of it.
// One cell is one metre. Grid x is world x, grid y is world z.

export const WALL_H = 3.2;

// Difficulty. Every number multiplies the stage's own value, except packs (health packs you start with),
// fewer (enemies removed), finds (boxes of rounds lying about), shells (in a shotgun you pick up), wave (how many come
// when the alarm goes), drift (how far off, in metres, they are told you are) and ping (what the mini-map marks: everything you hear, gunshots only, or nothing).
export const LEVELS = {
  easy:   { name: 'Easy',   damage: 0.45, spread: 2.0,  reaction: 2.1, sight: 0.7,  hearing: 0.65, health: 0.8, ammo: 1.5,  packs: 2, bottles: 4, bangs: 3, can: 36, finds: 4, shells: 8, wave: 1, drift: 9, fewer: 1, ping: 'all' },
  normal: { name: 'Normal', damage: 0.7,  spread: 1.4,  reaction: 1.5, sight: 0.86, hearing: 0.85, health: 1,   ammo: 1.25, packs: 1, bottles: 3, bangs: 2, can: 24, finds: 3, shells: 6, wave: 2, drift: 6, fewer: 0, ping: 'shots' },
  hard:   { name: 'Hard',   damage: 1,    spread: 1,    reaction: 1,   sight: 1,    hearing: 1,    health: 1,   ammo: 1,    packs: 0, bottles: 2, bangs: 1, can: 14, finds: 2, shells: 5, wave: 3, drift: 4, fewer: 0, ping: 'none' },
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
};

// Finishes. Each room can name its own wall, floor and ceiling: { w, f, c }.
const OFFICE = { w: 'wood', f: 'fcheck', c: 'ctile' }, HALL = { w: 'blue', f: 'fterrazzo' }, LABS = { w: 'tile', f: 'fcheck', c: 'ctile' }, WET = { w: 'tile', f: 'fterrazzo', c: 'ceiling' }, BARE = { w: 'board' }, VAULT = { w: 'plate', f: 'fmetal' };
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
    packs: [[11, 3], [26, 28], [38, 28], [40, 6]],
    loops: [['hum', 26, 25, 0.5], ['hum', 33, 5.5, 0.55], ['hum', 39, 5, 0.4]],
    cast: ['patrol', 'patrol', 'guard', 'rusher'],
  },
  {
    name: 'The Underground Maze',
    w: 44, h: 38, base: 'brick', ambient: [0.02, 0.024, 0.03], fog: [0x040607, 0.045],
    spawn: [3.5, 34.2, 0], reserve: 36, torch: true,
    sight: 15, spread: 0.027, reaction: 0.4, damage: 18,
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
    packs: [[8, 4], [33, 31], [11, 30], [41, 3], [33, 15]],
    loops: [['drips', 5.5, 20, 0.9], ['drips', 13.5, 28, 0.6], ['hum', 37, 6, 0.4]],
    cast: ['patrol', 'patrol', 'guard', 'heavy', 'rusher', 'dog', 'marksman'],
  },
  {
    name: 'The Drowned Ward',
    w: 44, h: 36, base: 'brick', ambient: [0.026, 0.034, 0.036], fog: [0x050a0b, 0.032],
    spawn: [4.5, 32.6, 0], reserve: 42, torch: true,
    sight: 16, spread: 0.026, reaction: 0.38, damage: 18,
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
];
