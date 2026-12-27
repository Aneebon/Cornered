

https://github.com/user-attachments/assets/5af47b20-1a5c-4b6d-88db-50b76ad2e8a9


<img width="1920" height="1080" alt="banner-1920x1080" src="https://github.com/user-attachments/assets/736ce886-62bf-4d27-835b-297b845cda9e" />

A first-person tactical shooter that runs in the browser. Seven maps and a set of training rooms, eight kinds of job that sometimes go wrong, limited bullets, and enemies you find by ear. No two runs are laid out the same.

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
| `js/levels.js` | Difficulty levels, the seven maps and the training rooms, room finishes, who is in each building, lamps, windows, materials |
| `js/plan.js` | One run's layout: who starts where, which doors are shut, what is lying about, the job, whether it goes differently from the briefing, and who has the key. A seed always gives the same one |
| `js/world.js` | Collision, rays, doors, lamps, sound loss through walls, path finding |
| `js/tune.js` | Every plain number: weapons, recoil, noises, how you move, what each enemy is like |
| `js/training.js` | The training rooms: what to try, when it counts as done, and which door it opens |
| `js/actors.js` | What those numbers drive: moving, sliding, vaulting, leaning, recoil, fists and the knife, how enemies fight, reload, radio and walk, and the hostage |
| `js/game.js` | One run of a stage: doors, the job, keys, breaking glass, the alarm, noise, bottles, flashbangs, broken lamps, starting gear, the rating |
| `js/jobs.js` | What each job says on screen, and the rules of the five bigger ones: bombs, listening in, the captain, the radio, breaking out |
| `js/audio.js` | 3D sound placement, echo, sound that bends round corners, and the music |
| `js/geom.js` | The shape of a stage as plain numbers: walls, ways out, windows, ducts, furniture, machines, clutter, signs |
| `js/stage.js` | Turns those numbers into what you see, and loads the surfaces that a stage needs |
| `js/light.js` | Reads the baked light and dims broken lamps, gives surfaces depth, mirrors wet floors, lights people live and casts their soft shadows |
| `js/things.js` | What changes from run to run: door leaves, switches, the files, the key, glass, supplies, exit signs, laser sights, target plates |
| `js/people.js` | Soldiers, armour, the dog, the hostage, your own body, falling, and weapons |
| `js/arms.js` | The player's arms: one jointed hand and sleeve for both sides, the poses for every weapon, and the elbow that follows from shoulder and wrist |
| `js/blood.js` | Blood: flying drops, splashes and runs on walls, pools, soaked clothes, boot prints. The setting turns it down or off |
| `js/dog.js` | The dog's coat, eyes, teeth and tongue |
| `js/keys.js` | What each key does, and the player's own choices |
| `js/load.js` | Reads models and light data |
| `js/sizes.js` | How big each map's download is, for the loading bar. Made by `tools/sizes.py` |
| `js/post.js` | Floor reflections, corner shading, light in the air, glow, film tone, grain |
| `js/main.js` | Input, HUD, round map, menus, saved grades, frame counter, drawing |
| `img/` | The front page picture and one card per map |
| `surf/` | Surfaces, 3.2 m square: `_c` colour, `_n` bumps, `_m` shade, roughness and height |
| `mdl/`, `tex/`, `snd/` | Models, signs and stains, the sound bank, the spoken lines (`talk.mp3`), and the four layers of music (`m1` to `m4`) |
| `lm/` | Ray-traced light for each stage |
| `tools/` | The light baker, the rule tests, and an exporter for other engines |

To change difficulty, edit `LEVELS` at the top of `js/levels.js`. Each number multiplies the stage's own value: `damage`, `spread` (their aim error), `reaction`, `sight`, `hearing`, `health`, `ammo`. `packs`, `bottles`, `bangs` and `can` (quiet shots) are what you start with. `finds` is how many boxes of bullets are lying about, `shells` how many the shotgun comes with, `wave` how many more come when the alarm goes. `kick` is your recoil, `sway` how much a burst throws their aim off, and `radio` whether they can call each other.

To change who is in a building, edit its `cast`. The kinds are `patrol`, `guard`, `heavy`, `rusher`, `marksman` and `dog`, and their numbers are in `KIND` in `js/tune.js`.

How clever the enemies are at each difficulty is `WITS` in `js/tune.js`: who switches his light off, how fast they dodge, how often they peek, wait for you or throw a flashbang. The jobs' own numbers are `TASK`, next to it.

Starting gear and the tougher rules are `KITS` and `RULES` in `js/tune.js`. `stars` is what opens them. On a map, `long` asks for longer jobs, `pairs` makes two of them walk together, `frost` adds mist and breath, and `clean` and `tidy` swap rust and rubbish for a building that is still in use.

To change how a room looks, give it `{ w, f, c }` (wall, floor, ceiling) as its sixth entry in `rooms`. The names are the files in `surf/`.

## Tests

The rules run without a screen, so they can be tested with Node alone:

    cd tools/tests
    for f in basics climbing lamps-and-kit enemies fighting doors missions jobs-and-glass new-jobs smart-enemies training practice; do node $f.mjs; done
    node balance.mjs 60 h      # 60 simulated runs of everything on Hard

`balance.mjs` plays with a simple bot, so its win rates compare one version with the next. They do not predict a person's.

## Moving it to another engine

`js/levels.js` and `js/tune.js` are only data. `node tools/export.mjs models` writes them to `tools/data/` as JSON, with every model as an ordinary `.glb`. The rules in `js/plan.js`, `world.js`, `actors.js` and `game.js` never touch the screen or the browser, so they can be rewritten in C++ one file at a time, and the tests above say what each has to do. One unit is one metre; Unreal counts in centimetres with z up.

## If you change a map

New rooms can be named in the map's `names`. The name is painted on the wall and hung over the doors by itself. The blood shapes in `tex/blood.webp` are drawn by `tools/blood.py`. If a file's size changes, run `python3 tools/sizes.py` (needs Playwright) so the loading bar stays right.


Moving a wall, prop or lamp makes the baked light in `lm/` out of date, and the browser console will say so. To bake it again you need Node, Python 3 with numpy and OpenCV, and a C compiler. From the `tools` folder:

    npm install @gltf-transform/core @gltf-transform/extensions
    gcc -O3 -march=native -ffast-math -o bake bake.c -lm -lpthread
    sh all.sh 64

The number is rays per point: 12 for a quick look, 64 for the real thing. Each map at 64 takes about a quarter of an hour on two cores. Give the numbers of the maps to bake only those: `sh all.sh 64 "3 4"`.

See `CREDITS.md` for where everything came from.
<img width="1920" height="1080" alt="02-captain-and-bodyguards" src="https://github.com/user-attachments/assets/7fb2850a-30ce-4ecd-87e7-11d5953f0c83" />
<img width="1920" height="1080" alt="03-facility-shootout" src="https://github.com/user-attachments/assets/c03f0e9a-413e-4f1f-b459-f4e22ce78bbe" />
<img width="1920" height="1080" alt="15-station" src="https://github.com/user-attachments/assets/96281ba5-fc38-462a-8e2f-73a062abbc24" />
<img width="1920" height="1080" alt="16-cold-store" src="https://github.com/user-attachments/assets/9aba51bc-6da6-4a5d-a088-bb3e354f0801" />
<img width="1920" height="1080" alt="08-station-third-person" src="https://github.com/user-attachments/assets/961b2054-70e9-4bce-9305-36ee5859156c" />
<img width="1920" height="1080" alt="10-tower-power-cut" src="https://github.com/user-attachments/assets/55c0a500-f155-4234-8250-cf926e08d24e" />
<img width="1920" height="1080" alt="11-marksman-laser" src="https://github.com/user-attachments/assets/21b7467a-baae-442d-bb80-729651530695" />
<img width="1920" height="1080" alt="06-bomb-two-seconds-left" src="https://github.com/user-attachments/assets/85fac85c-a8b1-4417-b18d-139bd01d9483" />

