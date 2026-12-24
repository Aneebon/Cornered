# CORNERED

A first-person tactical shooter that runs in the browser. Three stages, three kinds of job, limited bullets, and enemies you find by ear. No two runs are laid out the same.

## Run it locally

It is a plain static site with no build step, but browsers block script modules on `file://`, so serve the folder:

    python3 -m http.server 8000

Then open http://localhost:8000 in Chrome, Edge or Firefox.

## Put it online for free

- **GitHub Pages:** push this folder to a repository, then Settings > Pages > Deploy from a branch > main, root folder.
- **Cloudflare Pages:** create a Pages project, choose direct upload, and drop this folder in.
- **Vercel:** import the repository with the framework preset "Other" and no build command.

## Where things are

| File | What it holds |
|---|---|
| `js/levels.js` | Difficulty levels, the three maps, room finishes, who is in each building, lamps, windows, materials |
| `js/plan.js` | One run's layout: who starts where, which doors are shut, what is lying about, and the job. A seed always gives the same one |
| `js/world.js` | Collision, rays, doors, lamps, sound loss through walls, path finding |
| `js/actors.js` | Player movement, leaning, climbing, shooting, the suppressor, the knife, the shotgun, every kind of enemy, and the hostage |
| `js/game.js` | One run of a stage: doors, the job, the alarm, noise, bottles, flashbangs, broken lamps, the rating |
| `js/audio.js` | 3D sound placement, echo, sound that bends round corners, and the music |
| `js/geom.js` | The shape of a stage as plain numbers: walls, ways out, windows, ducts, furniture, machines, clutter, signs |
| `js/stage.js` | Turns those numbers into what you see, and loads the surfaces that a stage needs |
| `js/light.js` | Reads the baked light and dims broken lamps, gives surfaces depth, mirrors wet floors, lights people live and casts their soft shadows |
| `js/things.js` | What changes from run to run: door leaves, switches, the files, supplies, exit signs, laser sights |
| `js/people.js` | Soldiers, armour, the dog, the hostage, your own body, falling, hands and weapons |
| `js/load.js` | Reads models and light data |
| `js/post.js` | Floor reflections, corner shading, light in the air, glow, film tone, grain |
| `js/main.js` | Input, HUD, mini-map, menus, drawing |
| `surf/` | Surfaces, 3.2 m square: `_c` colour, `_n` bumps, `_m` shade, roughness and height |
| `mdl/`, `tex/`, `snd/` | Models, signs and stains, the sound bank, and the four layers of music (`m1` to `m4`) |
| `lm/` | Ray-traced light for each stage |
| `tools/` | The light baker |

To change difficulty, edit `LEVELS` at the top of `js/levels.js`. Each number multiplies the stage's own value: `damage`, `spread` (their aim error), `reaction`, `sight`, `hearing`, `health`, `ammo`. `packs`, `bottles`, `bangs` and `can` (quiet shots) are what you start with. `finds` is how many boxes of bullets are lying about, `shells` how many the shotgun comes with, `wave` how many more come when the alarm goes.

To change who is in a building, edit its `cast`. The kinds are `patrol`, `guard`, `heavy`, `rusher`, `marksman` and `dog`, and their numbers are in `KIND` in `js/actors.js`.

To change how a room looks, give it `{ w, f, c }` (wall, floor, ceiling) as its sixth entry in `rooms`. The names are the files in `surf/`.

## If you change a map

Moving a wall, prop or lamp makes the baked light in `lm/` out of date, and the browser console will say so. To bake it again you need Node, Python 3 with numpy and OpenCV, and a C compiler. From the `tools` folder:

    npm install @gltf-transform/core @gltf-transform/extensions
    gcc -O3 -march=native -ffast-math -o bake bake.c -lm -lpthread
    sh all.sh 64

The number is rays per point: 12 for a quick look, 64 for the real thing. Three stages at 64 take about three quarters of an hour on two cores.

See `CREDITS.md` for where everything came from.
