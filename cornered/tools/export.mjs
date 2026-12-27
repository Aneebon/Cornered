// Writes the game's numbers as plain JSON and its models as ordinary .glb files, for use in another engine.
// node tools/export.mjs   ->  tools/data/maps.json, difficulty.json, weapons.json, enemies.json, and tools/data/models/*.glb
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import * as L from '../js/levels.js'; import * as T from '../js/tune.js';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'data'), mdl = path.join(here, '../mdl'); fs.mkdirSync(path.join(out, 'models'), { recursive: true });
const put = (f, o) => fs.writeFileSync(path.join(out, f), JSON.stringify(o, null, 1));
put('maps.json', { units: 'One cell is one metre. x runs east, y runs south, walls are WALL_H high.', WALL_H: L.WALL_H, maps: L.STAGES, materials: L.MATERIALS, floors: L.FLOORS }); put('difficulty.json', { levels: L.LEVELS, reinforcements: L.WAVE });
const { KIND, GAIT, CALL, BUTT, ...kit } = T; put('weapons.json', kit); put('enemies.json', { KIND, GAIT, CALL, BUTT });
if (process.argv.includes('models')) for (const f of fs.readdirSync(mdl)) if (f.endsWith('.glb.json')) fs.writeFileSync(path.join(out, 'models', f.slice(0, -5)), Buffer.from(JSON.parse(fs.readFileSync(path.join(mdl, f))).base64, 'base64')); else continue; else fs.rmdirSync(path.join(out, 'models'));
console.log(fs.readdirSync(out).join(', '));
