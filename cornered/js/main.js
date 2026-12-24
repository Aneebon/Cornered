// Screen, input and menus. Ties the rules to the drawing.
import { THREE, loadPeople, loadExtra, buildSoldier, poseSoldier, buildDog, poseDog, buildCaptive, poseCaptive, hullGeometry, startFall, fall, standUp, buildHands, flashTex, softDot, sm, PEOPLE_FILES } from './people.js';
import { buildStage, planStage, loadStageArt, loadLight, sheetUV, STAGE_FILES } from './stage.js';
import { DYN, Shadows, lit, setTaps } from './light.js';
import { Things } from './things.js';
import { moonDir } from './geom.js';
import { roomAt, leafLine } from './plan.js';
import { Post } from './post.js';
import { STAGES, LEVELS, MATERIALS, WAVE, spare } from './levels.js';
import { Game, MISSIONS, rate } from './game.js';
import { World, MAX_LOSS } from './world.js';
import { Sound } from './audio.js';
import { MAG, RELOAD, HEAL, DRAW, FIT, CUTS, NOISE, TUBE, SHELL, PUMP, turn } from './actors.js';

const $ = id => document.getElementById(id), cl = (x, a, b) => Math.max(a, Math.min(b, x)), wait = ms => new Promise(r => setTimeout(r, ms)), R = Math.random;
const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

// ---------- settings ----------
const S = { sens: 1, volume: 80, fov: 74, quality: '', lean: 'hold', flash: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'soft' : 'full', bright: 100, level: 'normal', map: 0, mode: 'mission', music: 60, runs: [0, 0, 0] };
try { Object.assign(S, JSON.parse(localStorage.getItem('cornered') || '{}')); } catch { /* storage may be off */ }
if (!LEVELS[S.level]) S.level = 'normal'; if (S.mode !== 'clear') S.mode = 'mission'; if (!Array.isArray(S.runs)) S.runs = [0, 0, 0];
const save = () => { try { localStorage.setItem('cornered', JSON.stringify(S)); } catch { /* fine */ } };

// ---------- renderer ----------
const canvas = $('view'), sound = new Sound(); sound.volume = S.volume / 100; sound.score = S.music / 100;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { $('status').textContent = 'This browser has 3D graphics turned off. Turn on hardware acceleration, then reload.'; throw new Error('No WebGL'); }
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false; renderer.info.autoReset = false;
const post = new Post(renderer), cam = new THREE.PerspectiveCamera(74, 1, 0.05, 70), shadows = new Shadows(renderer, 512), pmrem = new THREE.PMREMGenerator(renderer); cam.rotation.order = 'YXZ';
const vScene = new THREE.Scene(), vCam = new THREE.PerspectiveCamera(46, 1, 0.01, 5), vBounce = new THREE.HemisphereLight(0xffffff, 0x8a9090, 0), vFlash = new THREE.PointLight(0xffb060, 0, 2); vFlash.position.set(0.12, 0.05, -0.62); vScene.add(vBounce, vFlash);
// No choice made yet: look at the graphics chip and pick a sensible one.
if (!['low', 'medium', 'high'].includes(S.quality)) { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), n = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); S.quality = /RTX|GTX 1[06]|RX [5-9]\d{2,}|Apple M\d|Radeon Pro|Arc\W/i.test(n) ? 'high' : /SwiftShader|llvmpipe|HD Graphics [2-5]\d{3}|Mali|Adreno/i.test(n) ? 'low' : 'medium'; }
const TAPS = { low: 6, medium: 10, high: 16 }, FINE = { low: 0, medium: 1, high: 2 }; setTaps(TAPS[S.quality], FINE[S.quality]);
let hand = null, auto = 1, slowT = 0, frames = 0;
function size() {
  const b = canvas.getBoundingClientRect(), w = Math.max(2, Math.round(b.width)), h = Math.max(2, Math.round(b.height)), px = { low: 0.75, medium: 1, high: Math.min(devicePixelRatio, 2) }[S.quality] * auto;
  renderer.setPixelRatio(px); renderer.setSize(w, h, false); post.resize(Math.floor(w * px), Math.floor(h * px), S.quality); cam.aspect = vCam.aspect = w / h; cam.updateProjectionMatrix(); vCam.updateProjectionMatrix();
}
function requality() { setTaps(TAPS[S.quality], FINE[S.quality]); const f = o => { if (o.material?.customProgramCacheKey) o.material.needsUpdate = true; }; cur?.scene.traverse(f); vScene.traverse(f); }
const viewSize = new ResizeObserver(size); viewSize.observe(canvas);

// The torch pattern: a hot centre, faint rings, a soft edge.
const cookie = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [a, v] of [[0, 255], [0.2, 250], [0.3, 200], [0.36, 188], [0.42, 200], [0.5, 138], [0.72, 108], [0.8, 122], [0.88, 86], [1, 0]]) r.addColorStop(a, `rgb(${v},${v},${v})`); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = r; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

// ---------- a loaded stage ----------
let cur = null, game = null, mode = 'menu', art = null;
const HALF = 1.5708;
async function load(i, progress, hostage) {
  progress?.(0.03); const an = renderer.capabilities.getMaxAnisotropy() > 8 ? 8 : 4; if (!art) { let n = 0; const all = STAGE_FILES + PEOPLE_FILES, step = () => progress?.(0.03 + 0.37 * Math.min(1, ++n / all)); art = Promise.all([loadStageArt(an, step, S.quality), loadPeople(an, step)]); art.catch(() => { art = null; }); } await art; if (!hand) { hand = buildHands(); vScene.add(hand.group); } const light = await loadLight(i); await Promise.all([STAGES[i].cast.includes('dog') ? loadExtra('dog', an) : 0, hostage ? loadExtra('hostage', an) : 0]); progress?.(0.42); await wait(15);
  if (cur?.i !== i) {
    if (cur) { cur.things.dispose(); cur.built.dispose(); cur.lights.forEach(l => { l.shadow?.map?.dispose(); l.dispose(); }); cur.scene.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) if (m) { if (o.isSprite) m.map?.dispose(); m.dispose(); } }); Object.values(cur.envs).forEach(e => e.dispose()); cur = null; } const def = STAGES[i], world = new World(def), shape = await planStage(world, an, S.quality, q => progress?.(0.42 + q * 0.32)); await wait(15);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(def.fog[0]); scene.fog = new THREE.FogExp2(...def.fog); const built = buildStage(world, light, shape); scene.add(built.group); progress?.(0.86); await wait(15);
    const spot = (color, ang, soft, res, map) => { const l = new THREE.SpotLight(color, 0, 26, ang, soft, map ? 0.6 : 1.05); l.castShadow = true; l.shadow.mapSize.set(res, res); l.shadow.camera.near = 0.15; l.shadow.bias = -0.0015; l.shadow.normalBias = 0.02; l.shadow.radius = 2.2; l.shadow.autoUpdate = false; if (map) l.map = map; scene.add(l, l.target); return l; }, point = (c, d, k = 1.8) => { const l = new THREE.PointLight(c, 0, d, k); scene.add(l); return l; };
    const torch = spot(0xeef7ff, 0.52, 0.35, S.quality === 'low' ? 1024 : 2048, cookie), theirs = [spot(0xffe9c8, 0.3, 0.7, 1024), spot(0xffe9c8, 0.3, 0.7, 1024)], bounce = point(0xe8f2f5, 6), flash = point(0xffa950, 13, 1.5), flash2 = point(0xff9440, 12, 1.5);
    // Everyone who moves lives in their own little scene, so their shadows can be drawn without the building.
    const folk = new THREE.Scene(); scene.add(folk); const men = [...def.cast, ...WAVE].map((kind, k) => { const m = kind === 'dog' ? buildDog() : buildSoldier(k, { heavy: kind === 'heavy', ...({ rusher: { arm: 'shotgun', tone: [1.02, 0.80, 0.70] }, marksman: { arm: 'rifle', tone: [0.62, 0.70, 0.60] } }[kind]) }); m.id = k; m.kind = kind; m.root.visible = false; folk.add(m.root); return m; }), own = buildSoldier(0, { cut: true, tone: [0.62, 0.7, 0.62] }); own.id = 'me'; folk.add(own.root);
    const add = (tex, color, s) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(...color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); q.scale.setScalar(s); q.visible = false; scene.add(q); return q; };
    const glareT = softDot([[0, 'rgba(255,255,255,1)'], [0.05, 'rgba(255,252,240,.8)'], [0.14, 'rgba(255,244,220,.16)'], [0.45, 'rgba(255,236,205,.03)'], [1, 'rgba(255,230,190,0)']]), smokeT = softDot([[0, 'rgba(255,255,255,.5)'], [0.5, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]);
    const glare = men.map(() => add(glareT, [3, 2.8, 2.3], 1)), puff = add(flashTex(), [8, 6.4, 4.6], 0.9);
    const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; }, bits = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 110);
    // Loose things that need light of their own: it is worked out once, where they come to rest.
    const lamped = (g, m, n) => { const o = inst(g, lit(m, 'vertex'), n); g.setAttribute('aLight', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.1), 3)); for (const a of ['aDir', 'aFr']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); o.n = 0; o.receiveShadow = true; return o; };
    const caseG = new THREE.LatheGeometry([[0, -0.0095], [0.0046, -0.0095], [0.0046, -0.0085], [0.0038, -0.008], [0.0044, -0.007], [0.0045, 0.009], [0.0039, 0.0095], [0.0036, 0.0095], [0.0036, -0.006]].map(p => new THREE.Vector2(...p)), 12), shells = lamped(caseG, new THREE.MeshStandardMaterial({ color: 0xd9a646, roughness: 0.24, metalness: 0.75, emissive: 0x120b02, side: THREE.DoubleSide }), 24);
    const hulls = lamped(hullGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2, side: THREE.DoubleSide }), 12);
    const card = (t, s) => { const g = new THREE.PlaneGeometry(s, s), [u, v] = sheetUV(t), a = g.attributes.uv; for (let k = 0; k < 4; k++) a.setXY(k, u + 0.004 + a.getX(k) * 0.242, v + 0.004 + a.getY(k) * 0.242); return g; };
    const holes = lamped(card(14, 0.2), built.decalMat(), 90), splats = lamped(card(12, 1), built.decalMat({ roughness: 0.7 }), 30), pools = lamped(card(13, 1), built.decalMat({ polygonOffsetFactor: -4 }), 8); splats.renderOrder = pools.renderOrder = 3; holes.renderOrder = 4;
    const streaks = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 1), new THREE.MeshBasicMaterial({ color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 0 }; });
    const smoke = Array.from({ length: 20 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, t: 0 }; }), glass = new THREE.MeshStandardMaterial({ color: 0x1f6b3f, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.8, emissive: 0x0a2412 }), flying = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.13], [0.03, 0.16], [0.014, 0.19], [0.013, 0.24], [0.016, 0.245]].map(p => new THREE.Vector2(...p)), 18), glass); m.visible = false; scene.add(m); return m; });
    const tin = new THREE.MeshStandardMaterial({ color: 0x30342f, roughness: 0.5, metalness: 0.5 }), bangs = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.055], [0.017, -0.055], [0.019, -0.052], [0.019, -0.03], [0.0172, -0.028], [0.0172, 0.028], [0.019, 0.03], [0.019, 0.05], [0.012, 0.055], [0.011, 0.066], [0.004, 0.068], [0.004, 0.078], [0, 0.078]].map(p => new THREE.Vector2(...p)), 18), tin); m.visible = false; scene.add(m); return m; });
    const dust = new THREE.BufferGeometry(); dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(def.torch ? 2400 : 1800).map((_, k) => R() * [def.w, 3, def.h][k % 3]), 3)); const motes = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0xcfd8d4, size: 0.009, transparent: true, opacity: 0.35, depthWrite: false })); scene.add(motes);
    const shafts = built.wins.map(w => { const d = moonDir(w), m = new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.abs(w.nz), 0, Math.abs(w.nx)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-d[0], -d[1], -d[2])); m.setPosition(w.x, (w.y0 + w.y1) / 2, w.z); return { x: w.x, z: w.z, nx: w.nx, nz: w.nz, m: m.invert(), c: [0.42, 0.6, 0.88], k: 0.05 }; }), box = new THREE.Vector3(built.wins[0]?.w || 1, 0.44, 5);
    cur = { shafts, box, i, def, world, hulls, scene, folk, built, light: built.light, own, torch, theirs, bounce, flash, flash2, lights: [torch, ...theirs], men, glare, puff, bits, shells, holes, splats, pools, streaks, smoke, flying, bangs, sparks: [], motes, envs: {}, live: [], cases: [], flashT: 0, flash2T: 0, plan: plan(world), tick: 0 }; cur.things = new Things(cur, lightAt); scene.add(cur.things.group); cur.things.end();
    const [sx, sz] = def.spawn; useEnv(sx, sz, true);
  }
  if (hostage && !cur.captive) { const m = cur.captive = buildCaptive(); m.id = 'captive'; m.root.visible = false; cur.folk.add(m.root); }
  const c = cur, z = new THREE.Matrix4().makeScale(0, 0, 0); for (const o of [c.bits, c.shells, c.hulls, c.holes, c.splats, c.pools]) { for (let k = 0; k < o.count; k++) o.setMatrixAt(k, z); o.instanceMatrix.needsUpdate = true; o.n = 0; } c.live = []; c.cases = []; c.bleed = []; c.sparks = []; for (let k = 0; k < c.light.dim.length; k++) c.light.setLamp(k, 1); c.smoke.forEach(s => { s.t = 0; s.s.visible = false; }); c.streaks.forEach(s => { s.t = 0; s.m.visible = false; }); c.men.concat(c.captive || []).forEach(m => { standUp(m); m.fresh = true; m.vis = undefined; m.gun.visible = true; }); c.own.fresh = hand.fresh = true; hand.u.st = hand.u.best = null; shadows.slots.fill(null);
  progress?.(0.94); await wait(0); await renderer.compileAsync(c.scene, cam); await renderer.compileAsync(vScene, vCam); progress?.(1);
}

// What metal reflects: a picture of the room around each lamp, taken the first time you walk in.
const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eyeCube = new THREE.CubeCamera(0.1, 40, cubeRT);
function useEnv(x, z, first) {
  const c = cur, L = c.light.lamps; let b = -1; if (first) L.reduce((m, l, i) => { const d = Math.hypot(l.x - x, l.z - z); if (d < m) { b = i; return d; } return m; }, 1e9); else b = hand.u.best?.[0]?.i ?? -1; if (b < 0 || b === c.envId) return;
  if (!c.envs[b]) { const hide = [c.folk, c.things.group, c.motes, c.bits, ...c.glare, c.puff], was = hide.map(o => o.visible), rt = renderer.getRenderTarget(), t = c.torch.intensity, bo = c.bounce.intensity; hide.forEach(o => { o.visible = false; }); c.torch.intensity = c.bounce.intensity = 0; const l = L[b]; eyeCube.position.set(l.x, 1.5, l.z); eyeCube.update(renderer, c.scene); c.envs[b] = pmrem.fromCubemap(cubeRT.texture); hide.forEach((o, i) => { o.visible = was[i]; }); c.torch.intensity = t; c.bounce.intensity = bo; renderer.setRenderTarget(rt); }
  c.envId = b; const e = c.envs[b].texture; for (const m of hand.all) { m.envMap = e; m.envMapIntensity = m === hand.parker ? 0.8 : hand.metals.includes(m) ? 1.5 : 0.35; } if (first) for (const m of [...c.men, c.own]) m.gun.traverse(o => { if (o.material?.isMeshStandardMaterial) { o.material.envMap = e; o.material.envMapIntensity = 0.8; } });
}

// ---------- effects ----------
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), C3 = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1), ambT = Array.from({ length: 6 }, () => new THREE.Vector3());
// Light at a point on a surface, for things the baker never saw.
function lightAt(x, y, z, n) {
  const W = cur.world, L = cur.light, cell = Math.floor(z + n[2] * 0.3) * W.w + Math.floor(x + n[0] * 0.3), fr = [0, 0, 0], a = L.ambient(x, y, z, ambT), N = [Math.max(n[0], 0) ** 2, Math.max(-n[0], 0) ** 2, Math.max(n[1], 0) ** 2, Math.max(-n[1], 0) ** 2, Math.max(n[2], 0) ** 2, Math.max(-n[2], 0) ** 2], c = [0, 0, 0], d = [0, 0, 0]; a.forEach((v, i) => { c[0] += v.x * N[i]; c[1] += v.y * N[i]; c[2] += v.z * N[i]; });
  L.lamps.forEach((l, li) => { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, f = 1 - d2 / 121; if (f <= 0) return; const q = Math.sqrt(d2), nd = (dx * n[0] + dy * n[1] + dz * n[2]) / q; if (nd <= 0.01) return; let v = 0; for (const t of [-0.4, 0, 0.4]) if (W.clear(x + n[0] * 0.03, y + n[1] * 0.03, z + n[2] * 0.03, l.x + l.dx * t, l.y, l.z + l.dz * t)) v += 1 / 3; const e = l.i * nd / (d2 + 0.7) * f * f * v; for (let i = 0; i < 3; i++) c[i] += l.c[i] * e; d[0] += dx / q * e; d[1] += dy / q * e; d[2] += dz / q * e; const ch = L.plan.chan[li]; if (L.plan.who[ch][cell] === li) fr[ch] += e * (l.c[0] * 0.3 + l.c[1] * 0.5 + l.c[2] * 0.2); });
  const s = Math.max(1e-3, c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2); return { c, d: d.map(v => v / s), fr: fr.map(v => v / s) };
}
function shine(o, k, x, y, z, n) { const L = lightAt(x, y, z, n), g = o.geometry.attributes; g.aLight.setXYZ(k, ...L.c); g.aDir.setXYZ(k, ...L.d); g.aFr.setXYZ(k, ...L.fr); g.aLight.needsUpdate = g.aDir.needsUpdate = g.aFr.needsUpdate = true; }
// A bullet hole in a door goes where the door goes.
function pin(q, h) { const r = q.g.rotation.y, e = [Math.cos(r), -Math.sin(r)], n = [Math.sin(r) * h.s, 0, Math.cos(r) * h.s], x = q.g.position.x + e[0] * h.u + n[0] * 0.026, z = q.g.position.z + e[1] * h.u + n[2] * 0.026; Q.setFromUnitVectors(Z, V3.set(...n)).multiply(Q2.setFromAxisAngle(Z, h.spin)); cur.holes.setMatrixAt(h.k, M4.compose(V2.set(x, h.y, z), Q, V4.set(h.size, h.size, h.size))); cur.holes.instanceMatrix.needsUpdate = true; shine(cur.holes, h.k, x, h.y, z, n); }
function stick(o, x, y, z, n, s, spin = R() * 6.3) { const k = o.n++ % o.count; Q.setFromUnitVectors(Z, V3.set(...n)).multiply(Q2.setFromAxisAngle(Z, spin)); o.setMatrixAt(k, M4.compose(V2.set(x + n[0] * 0.006, y + n[1] * 0.006, z + n[2] * 0.006), Q, V4.set(s, s, s))); o.instanceMatrix.needsUpdate = true; shine(o, k, x, y, z, n); return k; }
function streak(x, y, z, tx, ty, tz, c) { const s = cur.streaks.reduce((a, b) => b.t < a.t ? b : a); V2.set(x, y, z); V3.set(tx, ty, tz); s.L = V2.distanceTo(V3); if (s.L < 0.6) return; s.m.position.copy(V2).lerp(V3, 0.5); s.m.lookAt(V3); s.m.scale.set(1, 1, s.L); s.c = c; s.t = 0.075; s.m.visible = true; }
function puffs(x, y, z, n, size, life, up = 0.25, k = 1) { for (let i = 0; i < n; i++) { const s = cur.smoke.reduce((a, b) => b.t < a.t ? b : a); s.t = s.life = life * (0.7 + R() * 0.6); s.size = size; s.k = k; s.v = [(R() - 0.5) * 0.35, up * (0.5 + R()), (R() - 0.5) * 0.35]; s.s.position.set(x + (R() - 0.5) * 0.06, y, z + (R() - 0.5) * 0.06); s.s.material.rotation = R() * 6; s.s.visible = true; } }
function spray(count, color, n, v, s0 = 0.007, glow = 0) { for (let k = 0; k < count; k++) cur.live.push({ x: V.x + n[0] * 0.03, y: V.y + n[1] * 0.03, z: V.z + n[2] * 0.03, vx: (n[0] + (R() - 0.5) * 1.3) * v * R(), vy: (n[1] + (R() - 0.2) * 1.3) * v * R(), vz: (n[2] + (R() - 0.5) * 1.3) * v * R(), s: s0 * (0.6 + R() * 2.2), t: glow ? 0.12 + R() * 0.25 : 0.5 + R() * 0.6, color, glow }); while (cur.live.length > 110) cur.live.shift(); }
function fx(kind, o, d, t, n, who) {
  const c = cur; V.set(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
  if (kind === 'shot') {
    if (who === 'extra') { streak(o.x + d.x * 1.1, o.y + d.y * 1.1 - 0.03, o.z + d.z * 1.1, V.x, V.y, V.z, [1.5, 0.9, 0.35]); return; } const big = who === 'shotgun', hush = !big && game.player.can; c.flashK = hush ? 0.06 : 1; c.flashT = 0.075; kickBack = big ? 1.25 : hush ? 0.8 : 1; if (big) c.flashK = 1.5; hand.flash.visible = !hush; hand.flash.rotation.z = R() * 6; hand.flash.scale.setScalar((big ? 1.5 : 0.8) + R() * 0.5); const p = game.player, r = p.right, a = p.ads, x = o.x + d.x * 0.7 + r.x * 0.12 * (1 - a), y = o.y - 0.12 * (1 - a) - 0.03 * a, z = o.z + d.z * 0.7 + r.z * 0.12 * (1 - a); streak(x + d.x * 0.5, y + d.y * 0.5, z + d.z * 0.5, V.x, V.y, V.z, [2.6, 1.7, 0.7]); puffs(x, y, z, 2, 0.2, 0.7);
    if (big) puffs(x, y, z, 3, 0.34, 1.1); else c.cases.push({ x: o.x + d.x * 0.35 + r.x * 0.13, y: o.y - 0.1, z: o.z + d.z * 0.35 + r.z * 0.13, vx: r.x * (1.5 + R()) + p.vx, vy: 1.7 + R() * 0.8, vz: r.z * (1.5 + R()) + p.vz, a: R() * 6, b: R() * 6, spin: 18, rest: false, o: c.shells, k: c.shells.n++ % 24 }); if (c.cases.length > 30) c.cases.shift();
  }
  if (/enemyShot|lamp|bang|plate/.test(kind)) c.flash2.color.setHex(kind === 'bang' ? 0xf4f6ff : kind === 'lamp' ? 0xdfeaff : 0xff9440);
  if (kind === 'enemyShot') { const m = c.men[who.i]; m.root.updateMatrixWorld(true); V3.copy(m.muzzle).applyMatrix4(m.gun.matrixWorld); const x = V3.x, y = V3.y, z = V3.z, p = game.player.eye; if (game.world.clear(p.x, p.y, p.z, x, y, z)) { c.flash2.position.set(x, y, z); c.flash2T = 0.08; c.puff.position.set(x, y, z); c.puff.visible = true; c.puff.material.rotation = R() * 6; puffs(x, y, z, 2, 0.3, 0.9); }
    // A round coming past your head would fill the screen, so its streak stops short of you.
    const s = Math.max(0, (p.x - x) * d.x + (p.y - y) * d.y + (p.z - z) * d.z), gap = Math.hypot(x + d.x * s - p.x, y + d.y * s - p.y, z + d.z * s - p.z), end = gap < 1.6 ? Math.min(t, s - 2.2) : t; if (end > 0.5) streak(x, y, z, x + d.x * end, y + d.y * end, z + d.z * end, [3, 1.5, 0.5]); }
  if (kind === 'hole' && n) { stick(c.holes, V.x, V.y, V.z, n, 0.7 + R() * 0.6); spray(9, 0x8f8a7e, n, 2.4); spray(6, 0xffb050, n, 5, 0.004, 1); puffs(V.x + n[0] * 0.08, V.y + n[1] * 0.08, V.z + n[2] * 0.08, 2, 0.32, 0.9, 0.15, 1.5); }
  if (kind === 'door' && n) { const wood = who?.door?.mat === 'wood', q = who?.leaf?.view; spray(wood ? 14 : 6, wood ? 0x7a5a38 : 0x8f8a7e, n, wood ? 2.6 : 2); if (!wood) spray(9, 0xffb050, n, 5, 0.004, 1); puffs(V.x + n[0] * 0.08, V.y, V.z + n[2] * 0.08, 1, 0.26, 0.7, 0.12, 1.3); if (q) { const r = q.g.rotation.y, h = { u: (V.x - q.g.position.x) * Math.cos(r) - (V.z - q.g.position.z) * Math.sin(r), y: V.y, s: n[0] * Math.sin(r) + n[2] * Math.cos(r) > 0 ? 1 : -1, k: c.holes.n++ % c.holes.count, size: 0.7 + R() * 0.5, spin: R() * 6.3 }; for (const o of c.things.leaves) o.pins = o.pins.filter(a => a.k !== h.k); q.pins.push(h); pin(q, h); } }
  if (kind === 'kick') { for (let i = 0; i < 5; i++) { V.set(o.x + (R() - 0.5) * 1.4 * Math.abs(n[2]), 0.4 + R() * 1.6, o.z + (R() - 0.5) * 1.4 * Math.abs(n[0])); spray(5, 0x8f8268, n, 3, 0.006); puffs(V.x + n[0] * 0.2, V.y, V.z + n[2] * 0.2, 2, 0.5, 1.3, 0.1, 1.2); } }
  if (kind === 'scrape' && n) { spray(10, 0xffc070, n, 4, 0.0035, 1); spray(5, 0x8f8a7e, n, 1.6, 0.004); }
  if (kind === 'blood') { spray(14, 0x4a0806, [-d.x, 0.3, -d.z], 2, 0.005); const s = cur.smoke.reduce((a, b) => b.t < a.t ? b : a); s.t = s.life = 0.3; s.size = 0.26; s.k = 0; s.v = [d.x * 0.6, 0, d.z * 0.6]; s.s.position.copy(V); s.s.visible = true;
    const w = c.world.ray({ x: V.x, y: V.y, z: V.z }, d, 2.6); if (w.hit) stick(c.splats, V.x + d.x * w.t, V.y + d.y * w.t, V.z + d.z * w.t, w.n, 0.3 + R() * 0.35); const f = { x: V.x + d.x * (0.4 + R() * 0.5), z: V.z + d.z * (0.4 + R() * 0.5) }; if (!c.world.at(f.x, f.z) && c.world.ground({ x: f.x, y: 3, z: f.z }, 0) === 0) stick(c.splats, f.x, 0.001, f.z, [0, 1, 0], 0.3 + R() * 0.4); }
  if (kind === 'plate') { spray(12, 0xffc27a, [-d.x, 0.25, -d.z], 5, 0.0035, 1); spray(4, 0x4a0806, [-d.x, 0.2, -d.z], 1.2, 0.004); c.flash2.position.set(V.x - d.x * 0.2, V.y, V.z - d.z * 0.2); c.flash2T = 0.03; }
  if (kind === 'lamp') { V.set(o.x, o.y, o.z); spray(30, 0xdfe8e4, [0, -0.6, 0], 2.6, 0.006); spray(26, 0xffd9a0, [0, -0.5, 0], 4.5, 0.004, 1); puffs(o.x, o.y - 0.05, o.z, 4, 0.4, 1.4, -0.05, 1.2); c.flash2.position.set(o.x, o.y - 0.15, o.z); c.flash2T = 0.1; if (who) c.sparks.push({ l: who, t: 3.5, n: 0.15 }); }
  if (kind === 'bang') { V.set(o.x, o.y, o.z); spray(40, 0xfff2d0, [0, 1, 0], 9, 0.004, 1); puffs(o.x, o.y + 0.1, o.z, 10, 1.1, 2.6, 0.35, 1.6); c.flash2.position.set(o.x, o.y + 0.35, o.z); c.flash2T = 0.32; c.flash2K = 9; c.puff.position.copy(c.flash2.position); if (game.player.blind > 0.2) sound.deafen(game.player.blind); }
  if (kind === 'glass') { V.set(o.x, o.y, o.z); spray(26, 0x4fae74, n || [0, 1, 0], 3, 0.008); }
}
// The slide throws the spent shell out to the right.
function eject(p) { const c = cur, o = p.eye, d = p.dir, r = p.right; c.cases.push({ x: o.x + d.x * 0.33 + r.x * 0.13, y: o.y - 0.08, z: o.z + d.z * 0.33 + r.z * 0.13, vx: r.x * (1.7 + R()) + p.vx, vy: 1.5 + R() * 0.7, vz: r.z * (1.7 + R()) + p.vz, a: R() * 6, b: R() * 6, spin: 11, rest: false, o: c.hulls, k: c.hulls.n++ % 12 }); }
function mark(kind) { const n = $('hit'); n.className = ''; void n.offsetWidth; n.className = 'on ' + kind; if (kind === 'kill') sound.own('kill', 0.35); }

// ---------- drawing a frame ----------
let kickBack = 0, gunY = 0, swayX = 0, swayY = 0, clock = 0, deadT = 0, eyes = 1, ownPhase = 0, landY = 0, wasAir = false;
const AX = new THREE.Vector3(), CR = new THREE.Vector3(), TG = new THREE.Vector3(), LP = new THREE.Vector3();
// Picks which people and lamps get a live shadow this frame, and draws them.
function castShadows(folk, eye, look, dt, withHand) {
  const c = cur, want = [], N = S.quality === 'low' ? 2 : 4;
  for (const q of folk) { const s = q.m.u.st; if (!s) continue; const dx = q.x - eye.x, dz = q.z - eye.z, dist = Math.hypot(dx, dz); if (dist > 20) continue; const face = dist < 2.5 ? 1 : cl((dx * look.x + dz * look.z) / dist + 0.55, 0.12, 1);
    s.forEach((l, i) => { if (!l || l.out) return; const L = q.m.u.uLamp.value[i], v = q.m.u.uVis.value[i], open = (v.x + v.y + v.z) / 3; if (open < 0.12) return; const d2 = (L.x - q.x) ** 2 + (L.y - q.y - 1) ** 2 + (L.z - q.z) ** 2, k = L.w / (d2 + 0.7) * open * face / (1 + dist / 7) * (q.m.id === 'me' ? 1.3 : 1); want.push({ key: q.m.id + '/' + l.i, who: q.m.id, lampId: l.i, k0: k, x: q.x, y: q.y, z: q.z, low: q.low, m: q.m }); }); }
  want.sort((a, b) => b.k0 - a.k0); shadows.assign(want.filter(w => w.k0 > 0.02), dt, N);
  for (let i = 0; i < 4; i++) { const s = shadows.slots[i]; if (!s) continue; const l = c.light.lamps[s.lampId]; DYN.uShL.value[i].set(l.x, l.y, l.z, l.i * c.light.dim[s.lampId]); DYN.uShC.value[i].set(...l.c); shadows.aim(i, LP.set(l.x, l.y, l.z), TG.set(s.x, s.y + (s.low ? 0.35 : 0.9), s.z), s.low ? 1.25 : 1.08, AX.set(l.dx * 0.5, 0, l.dz * 0.5), CR.set(l.dz * 0.065, 0, l.dx * 0.065)); const was = folk.map(q => q.m.root.visible); folk.forEach(q => { q.m.root.visible = q.m.root.visible && Math.hypot(q.x - s.x, q.z - s.z) < 2.6; }); shadows.draw(i, c.folk); folk.forEach((q, k) => { q.m.root.visible = was[k]; }); }
  for (const q of folk) { const s = q.m.u.st; for (let i = 0; i < 4; i++) q.m.u.uSlot.value[i] = s?.[i] && q.d < 14 ? shadows.slotOf(q.m.id, s[i].i) : -1; }
  // The hands and weapon shade themselves too, from the two strongest lamps, in the camera's own space.
  const hs = hand.u.st; hand.u.uSlot.value.fill(-1); DYN.uShK.value[4] = DYN.uShK.value[5] = 0; if (withHand && hs && S.quality !== 'low') { const order = [0, 1, 2, 3].filter(i => hs[i]).map(i => { const L = hand.u.uLamp.value[i], v = hand.u.uVis.value[i]; return [i, L.w * v.z / ((L.x - eye.x) ** 2 + (L.y - eye.y) ** 2 + (L.z - eye.z) ** 2 + 0.7)]; }).sort((a, b) => b[1] - a[1]).slice(0, 2);
    order.forEach(([i, k], n) => { if (k < 0.01) return; const l = c.light.lamps[hs[i].i], t = 4 + n; LP.set(l.x, l.y, l.z).applyMatrix4(cam.matrixWorldInverse); AX.set(l.dx * 0.5, 0, l.dz * 0.5).transformDirection(cam.matrixWorldInverse).multiplyScalar(0.5); CR.set(l.dz, 0, l.dx).transformDirection(cam.matrixWorldInverse).multiplyScalar(0.065); shadows.aim(t, LP, TG.set(0.09, -0.12, -0.36), 0.36, AX, CR); DYN.uShK.value[t] = 1; hand.u.uSlot.value[i] = t; shadows.draw(t, vScene); }); }
  // Contact darkening under feet, hips and fallen bodies.
  const F = DYN.uFeet.value; let n = 0; for (const q of [...folk].sort((a, b) => a.d - b.d).slice(0, 4)) { const b = q.m.bones, put = (o, r, dy = 0) => { V.setFromMatrixPosition(o.matrixWorld); F[n++].set(V.x, V.y + dy, V.z, r); }; if (q.low) { put(b.Bip01_Pelvis, 0.15); put(b.Bip01_Spine2, 0.16); put(b.Bip01_Head, 0.11); } else { put(b.Bip01_L_Foot, 0.085, -0.03); put(b.Bip01_R_Foot, 0.085, -0.03); put(b.Bip01_Pelvis, 0.17); } } while (n < 12) F[n++].w = 0;
}
function drawWorld(dt, withHand, folk, eye, look) {
  const c = cur; clock += dt; c.tick++;
  c.flashT = Math.max(0, c.flashT - dt); c.flash2T = Math.max(0, c.flash2T - dt); c.flash.intensity = c.flashT > 0 ? 30 * (c.flashK ?? 1) * (c.room ?? 1) * Math.min(1, c.flashT / 0.05) : 0; c.flash2.intensity = c.flash2T > 0 ? 30 * (S.flash === 'soft' ? Math.min(2, c.flash2K || 1) : c.flash2K || 1) * Math.min(1, c.flash2T / 0.05) : 0; if (!c.flash2T) c.flash2K = 1;
  c.sparks = c.sparks.filter(q => { q.t -= dt; if ((q.n -= dt) < 0) { q.n = 0.12 + R() * 0.7; const a = R() - 0.5; V.set(q.l.x + q.l.dx * a, q.l.y - 0.05, q.l.z + q.l.dz * a); spray(4 + (R() * 7 | 0), 0xffc890, [0, -0.4, 0], 2.2, 0.0035, 1); } return q.t > 0; }); c.puff.visible = c.flash2T > 0.025;
  for (const s of c.streaks) if (s.m.visible) { s.t -= dt; const k = Math.max(0, s.t / 0.075); s.m.material.color.setRGB(s.c[0] * k, s.c[1] * k, s.c[2] * k); s.m.visible = k > 0; }
  const sh = cl(c.shade ?? 0.3, 0.02, 1.2) * 0.75 + 0.03; for (const s of c.smoke) if (s.s.visible) { s.t -= dt; const k = Math.max(0, s.t / s.life), a = 1 - k; s.s.position.x += s.v[0] * dt; s.s.position.y += s.v[1] * dt; s.s.position.z += s.v[2] * dt; s.s.scale.setScalar(s.size * (0.5 + a * 1.9)); if (s.k) s.s.material.color.setRGB(sh * s.k * 0.8, sh * s.k * 0.8, sh * s.k * 0.76); else s.s.material.color.setRGB(0.16 * sh + 0.02, 0.008, 0.006); s.s.material.opacity = k * k * (s.k ? 0.26 : 0.7); s.s.visible = k > 0; }
  for (let k = 0; k < 110; k++) { const b = c.live[k]; if (!b) M4.makeScale(0, 0, 0); else { b.t -= dt; b.vy -= 7 * dt; b.x += b.vx * dt; b.y = Math.max(0.01, b.y + b.vy * dt); b.z += b.vz * dt; if (b.y <= 0.011) b.vx = b.vz = 0; M4.makeScale(b.s, b.s, b.s).setPosition(b.x, b.y, b.z); c.bits.setColorAt(k, C3.set(b.color).multiplyScalar(b.glow ? 9 : sh)); } c.bits.setMatrixAt(k, M4); }
  c.live = c.live.filter(b => b.t > 0); c.bits.instanceMatrix.needsUpdate = true; if (c.bits.instanceColor) c.bits.instanceColor.needsUpdate = true;
  c.cases.forEach(b => { if (b.rest) return; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.spin * dt; const fl = c.world.ground({ x: b.x, y: b.y + 0.1, z: b.z }, 0) + 0.005; if (b.y < fl) { b.y = fl; if (b.vy < -1.2 && game) { sound.at('casing', b.x, 0.02, b.z, b.hit ? 0.12 : 0.3, { ref: 1.2 }); b.hit = true; } b.vy = -b.vy * 0.35; b.vx *= 0.5; b.vz *= 0.5; b.spin *= 0.4; if (b.vy < 0.3) { b.rest = true; b.a = HALF; } } if (c.world.at(b.x, b.z)) { b.x -= b.vx * dt * 1.5; b.z -= b.vz * dt * 1.5; b.vx *= -0.4; b.vz *= -0.4; } shine(b.o, b.k, b.x, b.y + 0.02, b.z, [0, 1, 0]); b.o.setMatrixAt(b.k, M4.compose(V2.set(b.x, b.y, b.z), Q.setFromEuler(new THREE.Euler(b.a, b.b, 0)), ONE)); b.o.instanceMatrix.needsUpdate = true; });
  for (const b of c.bleed || []) if (b.t < 1) { b.t = Math.min(1, b.t + dt * 0.12); const s = 0.25 + 0.95 * Math.sqrt(b.t); Q.setFromUnitVectors(Z, V3.set(0, 1, 0)).multiply(Q2.setFromAxisAngle(Z, b.r)); c.pools.setMatrixAt(b.k, M4.compose(V2.set(b.x, 0.005, b.z), Q, V4.set(s, s, s))); c.pools.instanceMatrix.needsUpdate = true; }
  c.motes.position.set(Math.sin(clock * 0.09) * 0.5, Math.sin(clock * 0.13) * 0.12, Math.cos(clock * 0.07) * 0.5); DYN.uTime.value = clock;
  renderer.info.reset(); cam.updateMatrixWorld(true); castShadows(folk, eye, look, dt, withHand); hand.u.uWorld.value.copy(cam.matrixWorld);
  // Eyes adjust: a little brighter in the dark, slowly.
  const e = cl(0.62 / (0.32 + (c.shade ?? 0.3) + c.torch.intensity * 0.006), 0.82, 1.5); eyes += (e - eyes) * Math.min(1, dt * (e < eyes ? 1.8 : 0.7));
  lampLife(dt); const fine = S.quality !== 'low'; c.men.forEach((m, k) => { if (fine && c.theirs.some(l => l.who === k && l.intensity > 0 && l.shadow.map)) m.ray.visible = false; }); c.motes.visible = false; post.mirror(c.scene, cam, DYN); c.motes.visible = true;
  post.begin(); renderer.render(c.scene, cam); if (withHand) { const gl = renderer.getContext(); gl.depthRange(0, 0.02); renderer.render(vScene, vCam); gl.depthRange(0, 1); }
  if (fine) post.haze(cam, [c.torch, ...c.theirs], c.shafts.map(w => ({ w, d: Math.hypot(w.x - eye.x, w.z - eye.z) })).filter(q => q.d < 16).sort((a, b) => a.d - b.d).slice(0, 3).map(q => q.w), c.box, c.def.haze || 0.012, clock);
  const bl = withHand ? game.player.blind : 0, soft = S.flash === 'soft'; post.end(2.0 * eyes * S.bright / 100 * (soft ? 1 - 0.96 * Math.min(1, bl * 1.3) : 1), withHand ? Math.min(1, game.player.hurtT) : 0, clock, soft ? 0 : Math.pow(Math.min(1, bl), 1.6));
}
// Some lamps are on their way out, and any of them can be shot. The light they gave goes with them.
function lampLife(dt) {
  const c = cur, L = c.light, F = S.flash === 'soft' ? [] : c.def.flicker || [], G = c.built.glows; for (const i of F) if (!game?.world.lampOut?.[i] || c.demo) { const t = clock * 1.3 + i * 17.3, n = Math.sin(t * 2.1) + Math.sin(t * 5.3 + 1.1) + Math.sin(t * 0.7 + i), v = n > 1.35 ? (Math.sin(t * 61) > 0 ? 0.15 : 0.85) : 1 - 0.06 * Math.max(0, Math.sin(t * 37)); L.setLamp(i, v); }
  const out = game?.world.lampOut; if (out && !c.demo) for (let i = 0; i < out.length; i++) if (out[i]) L.setLamp(i, 0);
  G.forEach((g, i) => { const v = L.dim[i]; if (g.v === v) return; g.v = v; g.lens.color.copy(g.c0).multiplyScalar(Math.max(v, 0.004)); g.haze.value.copy(g.h0).multiplyScalar(v); }); L.flush();
}
const lampOf = e => !e.dead && !e.dark && !/dog|marksman|captive/.test(e.kind);
function placeMan(k, e, t, dt, eye) {
  const c = cur, m = k === 'captive' ? c.captive : c.men[k], pose = m.dog ? poseDog : k === 'captive' ? poseCaptive : poseSoldier; m.root.position.set(e.x, e.y || 0, e.z); m.root.rotation.y = e.yaw + Math.PI;
  if (e.dead && m.dog) { poseDog(m, e, t); if (!m.rag && e.deadT > 0.6) { m.rag = true; sound.at('fall', e.x, 0.2, e.z, 0.5, { rate: 1.3 }); if (c.pools.n < 8) { const b = { x: e.x, z: e.z, t: 0, r: R() * 6 }; b.k = stick(c.pools, e.x, 0, e.z, [0, 1, 0], 0.01); c.bleed.push(b); } } }
  else if (e.dead) { if (!m.rag) { pose(m, e, t); const h = e.hit || { x: 0, z: 1, part: 'body' }; startFall(m, h.x, h.z, h.part, c.world); } fall(m, dt, p => { sound.at('fall', p.x, 0.2, p.z, 0.9); if (c.pools.n < 8) { const b = { x: p.x, z: p.z, t: 0, r: R() * 6 }; b.k = stick(c.pools, p.x, 0, p.z, [0, 1, 0], 0.01); c.bleed.push(b); } }); } else pose(m, e, t);
  m.root.updateMatrixWorld(true); const b = e.dead ? V.setFromMatrixPosition(m.bones.Bip01_Pelvis.matrixWorld) : V.set(e.x, 0, e.z), bx = b.x, bz = b.z; c.light.person(m.u, bx, e.dead || e.state === 'tied' ? -0.55 : 0, bz, m.fresh ? 1 : Math.min(1, dt * 7)); m.fresh = false;
  // Where their gun light points, how far it gets, and how much of it is in your eyes.
  m.at ||= new THREE.Vector3(); m.to ||= new THREE.Vector3(); m.lamp.getWorldPosition(m.at); m.to.set(1, 0, 0).transformDirection(m.gun.matrixWorld); const on = lampOf(e); m.ray.visible = on; m.lamp.visible = on; const h = c.world.ray(m.at, m.to, 14); m.reach = h.t; m.ray.scale.set(1, 1, Math.min(1, (h.t + 0.1) / 9)); const g = c.glare[k]; if (g) g.visible = false;
  // A body wholly behind walls is not drawn, but its shadow and its light still reach round the corner.
  if (eye) { const dx = bx - eye.x, dz = bz - eye.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l * 0.9, sz = dx / l * 0.9, vis = l < 2.5 || [0, 1, -1].some(q => [1.6, 0.7, 0.2].some(y => c.world.clear(eye.x, eye.y, eye.z, bx + sx * q, y, bz + sz * q)) || c.world.clear(eye.x, eye.y, eye.z, bx + sx * q, 1.6, bz + sz * q, [])); if (m.vis !== vis) { m.vis = vis; for (const s of m.skins) vis ? s.layers.enable(0) : s.layers.disable(0); } }
  if (on && eye) { V2.set(eye.x, eye.y, eye.z).sub(m.at); const d = V2.length(), a = V2.dot(m.to) / d; m.ray.material.uniforms.uC.value.setRGB(0.1, 0.095, 0.08).multiplyScalar(1 - 0.85 * cl(a * a * Math.sign(a), 0, 1)); if (a > 0.35 && d > 0.3 && c.world.clear(m.at.x, m.at.y, m.at.z, eye.x, eye.y, eye.z)) { g.visible = true; g.position.copy(m.at).addScaledVector(V2, Math.min(0.12, 0.3 * d) / d); g.scale.setScalar(0.12 + 0.35 * a * a + 1.9 * Math.pow(a, 60)); const f = 0.12 + 0.88 * Math.pow(a, 14); g.material.color.setRGB(3 * f, 2.75 * f, 2.2 * f); } }
  return { m, x: bx, y: 0, z: bz, low: e.dead || m.dog || e.state === 'tied', d: eye ? Math.hypot(bx - eye.x, bz - eye.z) : 0 };
}
// Two real shadow-casting lights go to the two nearest gun lights.
function gunLights(list, eye) {
  const c = cur, near = list.map(e => ({ e, k: e.i, d: Math.hypot(e.x - eye.x, e.z - eye.z) })).filter(q => lampOf(q.e) && q.d < 24).sort((a, b) => a.d - b.d).slice(0, 2);
  c.theirs.forEach((l, i) => { const q = near.find(n => n.k === l.who) && near.findIndex(n => n.k === l.who) !== -1 && !c.theirs.some((o, j) => j < i && o.who === l.who) ? near.find(n => n.k === l.who) : near.find(n => !c.theirs.some(o => o.who === n.k)); if (!q) { l.intensity = 0; l.who = -1; return; } const fresh = l.who !== q.k; l.who = q.k; const m = c.men[q.k]; l.position.copy(m.at).addScaledVector(m.to, 0.05); l.target.position.copy(m.at).addScaledVector(m.to, 5); l.intensity = 30; l.distance = S.quality === 'low' ? m.reach + 1.2 : 22; if (fresh || c.tick % 2 === i) l.shadow.needsUpdate = true; });
}
// Your own body: legs, boots and vest when you look down, and a whole person's shadow.
function placeMe(p, dt) {
  const m = cur.own, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), v = p.vx * fx + p.vz * fz, len = 0.62 + 0.56 * sm(1.4, 3.1, p.speed); ownPhase += p.speed * dt / len * Math.PI * (v < -0.3 ? -1 : 1); m.root.visible = p.hp > 0; const back = 0.27 + p.crouch * 0.05, r = p.right;
  m.root.position.set(p.x - fx * back + r.x * p.lean * 0.12, p.y, p.z - fz * back + r.z * p.lean * 0.12); m.root.rotation.set(0, p.yaw + Math.PI, 0); m.root.rotateZ(p.lean * 0.2); m.root.scale.setScalar(0.96); m.gun.visible = p.weapon === 'gun'; 
  poseSoldier(m, { phase: ownPhase, moving: Math.min(1, p.speed / 1.2) * (p.air ? 0.3 : 1), pace: p.speed, crouch: Math.max(p.crouch, p.climb ? 0.6 : p.air ? 0.25 : 0), aim: p.sprint || p.climb || p.reload ? 0.15 : 0.72 + p.ads * 0.28, look: 0, pitch: p.pitch * 0.6, flinch: p.hurtT > 0.7 ? 0.5 : 0, kick: kickBack, seed: 0 }, clock); m.root.updateMatrixWorld(true);
  cur.light.person(m.u, p.x, p.y, p.z, m.fresh ? 1 : Math.min(1, dt * 9)); m.fresh = false; return { m, x: p.x - fx * back, y: p.y, z: p.z - fz * back, low: false, d: 0 };
}
const key = (t, k) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const [a, b] = [k[i], k[i + 1]], u = sm(a[0], b[0], t); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); }; // eased steps between poses: time, x, y, z, turn x, turn y, turn z
const REST = [0.115, -0.115, -0.34, 0.62, 0.55, -0.35], SLASH = [[0, ...REST], [0.13, 0.24, -0.04, -0.30, 0.95, -0.55, -0.9], [0.27, -0.16, -0.12, -0.43, 0.10, 1.25, -1.25], [0.34, -0.20, -0.17, -0.38, 0.05, 1.35, -1.2], [0.5, ...REST]], BACK = [[0, ...REST], [0.13, -0.10, -0.07, -0.30, 0.5, 1.5, 0.9], [0.27, 0.22, -0.10, -0.42, 0.15, -0.25, 1.25], [0.34, 0.25, -0.13, -0.36, 0.2, -0.4, 1.1], [0.5, ...REST]], STAB = [[0, ...REST], [0.2, 0.17, -0.12, -0.17, 0.18, 0.12, -0.5], [0.3, 0.07, -0.125, -0.50, 0.34, 0.34, -0.7], [0.44, 0.075, -0.13, -0.48, 0.38, 0.34, -0.75], [0.8, ...REST]], JAB = [[0, 0.30, -0.42, -0.18, 0.7, 0.3, 0], [0.16, 0.22, -0.16, -0.22, 0.25, 0.20, -0.5], [0.27, 0.08, -0.125, -0.49, 0.34, 0.36, -0.65], [0.4, 0.085, -0.13, -0.47, 0.36, 0.36, -0.65], [0.72, 0.30, -0.45, -0.2, 0.7, 0.3, 0]];
const ELBOW = new THREE.Vector3(-0.70, -0.50, -0.46).normalize(), DOWN = new THREE.Vector3(-0.42, -0.86, 0.30).normalize(); // the left forearm: how it is modelled, and where it points while loading
function poseHands(p, dt, bp, bobA) {
  const h = hand, g = h.group, a = p.ads, f = 1 - a, u = p.reload ? RELOAD - p.reload : 0, tilt = p.reload ? sm(0, 0.25, u) * (1 - sm(1.5, 1.88, u)) : 0, hq = p.heal ? HEAL - p.heal : 0, away = Math.max(p.heal ? sm(0, 0.2, hq) * (1 - sm(1.2, 1.5, hq)) : 0, p.climb ? 1 : 0, p.hp <= 0 ? 1 : 0), out = p.draw / DRAW, knife = p.weapon === 'knife';
  h.away = (h.away ?? 0) + (away - (h.away ?? 0)) * Math.min(1, dt * 14); gunY += ((p.sprint ? 1 : 0) - gunY) * Math.min(1, dt * 9); if (wasAir && !p.air) landY = 1; wasAir = p.air; landY = Math.max(0, landY - dt * 4);
  const bx = Math.sin(bp) * 0.010 * bobA, by = -Math.abs(Math.cos(bp)) * 0.010 * bobA, br = Math.sin(clock * 1.6) * 0.0016 * f, th = Math.sin(p.throwT * 3.14) * 0.7, dip = Math.sin(landY * 3.14) * 0.022 + h.away * 0.34 + sm(0, 1, out) * 0.3;
  // Shotgun: rock back with the shot, work the slide, and thumb shells in from below one at a time.
  const big = p.weapon === 'shot', B = h.big; B.visible = big; if (big) {
    const u2 = PUMP - Math.max(0, p.cool), rack = p.racked === false || p.racked === true ? sm(0.30, 0.45, u2) * (1 - sm(0.52, 0.68, u2)) * (p.cool > 0 && !p.reload ? 1 : 0) : 0, ld = h.load = (h.load ?? 0) + ((p.reload ? 1 : 0) - (h.load ?? 0)) * Math.min(1, dt * 9), q = p.reload ? cl(1 - p.reload / SHELL, 0, 1) : 1, out2 = p.throwT > 0 || p.cut || p.heal || p.climb ? 1 : 0; h.supOut = (h.supOut ?? 0) + (out2 - (h.supOut ?? 0)) * Math.min(1, dt * 14); const so = h.supOut;
    if (p.racked === false && u2 > 0.40) { p.racked = true; eject(p); }
    B.position.set(0.098 * f - ld * 0.03 + bx - swayX * f - th * 0.09, -0.142 * f - 0.1035 * a + by + br + swayY * f - dip - gunY * 0.05 + th * 0.04 + ld * 0.005, -0.235 - a * 0.02 + kickBack * 0.075 + rack * 0.012 - ld * 0.10); Q.setFromEuler(new THREE.Euler(kickBack * 0.30 * (1 - a * 0.5) + ld * 0.20 + 0.03 * f + rack * 0.045 - gunY * 0.5 + swayY * 1.0 - h.away * 0.5 - out * 0.7, 0.075 * f + swayX * 1.4 + ld * 0.30 + gunY * 0.55 + th * 0.8, -ld * 0.78 - rack * 0.07 - swayX * 2 * f - p.lean * 0.05 + th * 0.5 - 0.04 * f, 'YXZ')); B.quaternion.copy(Q).multiply(Q2.setFromAxisAngle(V.set(0, 1, 0), HALF));
    h.pump.position.x = -rack * 0.072; const pull = kickBack > 0.3 ? 1 : 0; h.pullB = (h.pullB ?? 0) + (pull - (h.pullB ?? 0)) * Math.min(1, dt * 30); if (h.handB.morphTargetInfluences) h.handB.morphTargetInfluences[0] = h.pullB; h.sleeveB.rotation.set(0, 0.16 + a * 0.12, 0.34 + a * 0.4);
    const go = ld * (p.reload || ld > 0.5 ? 1 : ld * 2), dn = sm(0, 0.22, q) * (1 - sm(0.28, 0.62, q)), push = sm(0.66, 0.84, q) * (1 - sm(0.9, 1, q)); // The whole hand turns so that the forearm comes up from below, about the shell between the fingers.
    B.updateWorldMatrix(false, true); h.pump.getWorldQuaternion(Q).invert(); Q2.setFromUnitVectors(ELBOW, V.copy(DOWN).applyQuaternion(Q)); h.hold.quaternion.identity().slerp(Q2, sm(0, 1, go) * 0.85); h.shell.quaternion.copy(h.hold.quaternion).invert(); V.copy(h.shell.position).applyQuaternion(h.hold.quaternion); h.hold.position.set(-go * (0.205 - push * 0.045) - so * 0.10, -go * (0.030 + dn * 0.20) - so * 0.3, -so * 0.1).add(h.shell.position).sub(V); if (so) h.hold.rotateZ(-so * 0.3); h.hold.visible = so < 0.97; h.shell.visible = !!p.reload && q > 0.26 && q < 0.86;
  } if (h.flash.parent !== (big ? B : h.gun)) (big ? B : h.gun).add(h.flash); if (big) h.flash.position.set(0.5, 0.0785, 0); else h.flash.position.y = 0.0672;
  // Pistol
  h.gun.visible = !knife && !big; h.gun.parent.position.set(0, 0, 0); if (!knife && !big) {
    h.gun.position.set(0.092 * f - tilt * 0.05 + bx - swayX * f - th * 0.09, -0.121 * f - h.sight * a + by + br + swayY * f - dip - gunY * 0.05 + th * 0.04 + tilt * 0.085, -0.31 - a * 0.22 + kickBack * 0.034 + tilt * 0.03 - th * 0.1);
    h.gun.rotation.set(0, 0, 0); Q.setFromEuler(new THREE.Euler(kickBack * 0.2 * (1 - a * 0.55) + tilt * 0.42 + 0.025 * f - gunY * 0.55 + swayY * 1.2 - h.away * 0.5 - out * 0.7, 0.085 * f + swayX * 1.6 + tilt * 0.42 + gunY * 0.5 + th * 0.8, -tilt * 0.62 - swayX * 2 * f - p.lean * 0.05 + th * 0.5 - 0.05 * f, 'YXZ')); h.gun.quaternion.copy(Q).multiply(Q2.setFromAxisAngle(V.set(0, 1, 0), HALF));
    const lock = p.mag === 0 && (!p.reload || u < 1.5), back = lock ? 0.032 : Math.max(0, kickBack - 0.35) * 0.052; h.slide.position.copy(h.slide0); h.slide.position.x -= back; h.hammer.rotation.z = lock || kickBack > 0.2 ? 0.5 : 0; const pull = Math.max(kickBack > 0.3 ? 1 : 0, 0); h.pull = (h.pull ?? 0) + (pull - (h.pull ?? 0)) * Math.min(1, dt * 30); if (h.hand.morphTargetInfluences) h.hand.morphTargetInfluences[0] = h.pull; h.trigger.rotation.z = -h.pull * 0.22;
    // The empty magazine falls free; the other hand brings a full one up, seats it with a push and leaves.
    let d = 0, lx = 0, ly = 0, lz = 0, left = false, show = true; if (p.reload) { if (u < 0.6) { d = u < 0.28 ? 0 : 0.03 + (u - 0.28) ** 2 * 7; show = d < 0.6; } else { d = 0.30 * (1 - sm(0.66, 1.02, u)) ** 1.4; left = u < 1.6; if (u > 1.02) d = 0.006 * (1 - sm(1.06, 1.12, u)); const q = sm(1.2, 1.55, u); lx = -q * 0.08; ly = -q * 0.34; lz = -q * 0.14; } }
    // The supporting hand lets go to reload, throw, jab or climb, and it is the one that turns the suppressor on.
    const fit = p.fit ? 1 - p.fit / FIT : 0, on = p.can === (fit > 0.5), off = p.reload ? u < 1.38 : p.throwT > 0 || p.cut || p.heal || p.climb || p.torchHand ? true : false; h.supOut = (h.supOut ?? 0) + ((off ? 1 : 0) - (h.supOut ?? 0)) * Math.min(1, dt * (off ? 16 : 11)); const so = h.supOut, reachOut = p.fit ? sm(0, 0.2, fit) * (1 - sm(0.8, 1, fit)) : 0, twist = p.fit ? Math.sin(fit * 26) * 0.5 * reachOut : 0; h.sup.visible = so < 0.97; h.sup.position.set(-0.10 * so + 0.155 * reachOut, -0.30 * so + 0.045 * reachOut, -0.12 * so - 0.012 * reachOut); h.sup.rotation.set(twist * 0.5, 0, -0.35 * so + 0.12 * reachOut);
    const cs = p.fit ? (on ? 1 - sm(0.2, 0.52, fit) : sm(0.5, 0.8, fit)) : 0; h.can.visible = p.fit ? (on ? fit > 0.14 : fit < 0.82) : p.can; h.can.position.x = h.canX + cs * 0.06; h.can.position.y = 0.0672 - cs * 0.05; h.can.rotation.x = twist * 3; h.flash.position.x = 0.176;
    h.sleeve.rotation.set(0, 0.22 + a * 0.16, 0.42 + a * 0.5); h.sleeveS.rotation.set(0, -a * 0.08, a * 0.26);  h.mag.visible = show; h.mag.position.set(-0.30 * d, -0.954 * d, 0); h.left.visible = left; h.left.position.set(lx, ly, lz); }
  // Knife, in the right hand; or a quick jab with the left while the pistol stays out.
  const c = p.cut, jab = !knife && c; h.knife.visible = knife || !!jab; if (h.knife.visible) { const s = jab ? -1 : 1, k = c ? key(c.t, c.kind === 'slash' ? (c.side ? BACK : SLASH) : c.kind === 'quick' ? JAB : STAB) : REST, sg = gunY * (c ? 0 : 1); h.knife.scale.set(1, 1, 1); h.knifeHold ||= (() => { const o = new THREE.Group(); g.add(o); o.add(h.knife); return o; })(); h.knifeHold.scale.x = s;
    h.knife.position.set(k[0] + (bx - swayX) * s, k[1] + by * 1.4 + br * 2 + swayY - (jab ? 0 : dip) - sg * 0.04, k[2] + sg * 0.06); Q.setFromEuler(new THREE.Euler(k[3] + swayY * 1.4 + sg * 0.5 - (jab ? 0 : h.away * 0.6 + out * 1.0), k[4] + swayX * 1.8 * s, k[5] - p.lean * 0.05 * s + Math.sin(bp) * 0.03 * bobA, 'YXZ')); h.knife.quaternion.copy(Q).multiply(Q2.setFromAxisAngle(V.set(0, 1, 0), HALF)); if (jab) { h.gun.position.x += 0.03; h.gun.position.y -= 0.02; } }
}
function drawGame(dt) {
  const c = cur, p = game.player, e = p.eye, bobA = Math.min(1, p.speed / 2.7) * (1 - p.ads * 0.8) * (p.air ? 0.2 : 1), bp = ownPhase, d = p.dir, cq = p.climb ? Math.sin(cl(p.climb.t / p.climb.dur, 0, 1) * 3.14) : 0;
  cam.fov = S.fov - p.ads * 24 + (p.sprint ? 3 : 0); cam.updateProjectionMatrix();
  cam.position.set(e.x, e.y + Math.abs(Math.sin(bp)) * 0.03 * bobA - 0.013 * bobA - Math.sin(landY * 3.14) * 0.06, e.z); cam.rotation.set(p.pitch + p.kick - cq * 0.10, p.yaw + p.kickYaw, -p.lean * 0.2 + cq * 0.05 + Math.sin(bp) * 0.0035 * bobA);
  if (p.hp <= 0) { deadT = Math.min(1, deadT + dt * 1.6); cam.position.y -= deadT * 1.1; cam.rotation.z += deadT * 0.7; } else deadT = 0;
  const here = new Set(game.enemies.map(q => q.i)); c.men.forEach((m, k) => { m.root.visible = here.has(k); if (!here.has(k)) c.glare[k].visible = false; }); const folk = game.enemies.map(q => placeMan(q.i, q, clock, dt, e)); if (c.captive) { c.captive.root.visible = !!game.captive; if (game.captive) folk.push(placeMan('captive', game.captive, clock, dt, e)); } c.things.update(dt, clock, e, q => c.men[q.i], q => q.pins.forEach(h => pin(q, h))); gunLights(game.enemies, e); if (p.hp > 0) folk.push(placeMe(p, dt)); else c.own.root.visible = false;
  const loose = game.bottles.filter(b => !b.kind), tins = game.bottles.filter(b => b.kind); c.bangs.forEach((m, i) => { const b = tins[i]; m.visible = !!b; if (b) { m.position.set(b.x, Math.max(0.02, b.y), b.z); m.rotation.set(b.spin, 0.4, b.y < 0.08 ? HALF : b.spin * 0.6); } }); c.flying.forEach((m, i) => { const b = loose[i]; m.visible = !!b; if (b) { m.position.set(b.x, b.y, b.z); m.rotation.set(b.spin, 0.4, b.spin * 0.6); } });
  const lum = c.light.person(hand.u, e.x, p.y, e.z, hand.fresh ? 1 : Math.min(1, dt * 9)); hand.fresh = false; game.light = lum; c.shade = (c.shade ?? lum) + (lum - (c.shade ?? lum)) * Math.min(1, dt * 6); if (c.tick % 20 === 0) useEnv(e.x, e.z);
  // Your gun light sits under the barrel, off the eye, so it throws shadows you can see. With the knife out it is clipped to your shoulder. A weak second light stands in for its bounce.
  const r = p.right, kn = p.weapon === 'knife', on = p.torch && p.hp > 0 && !p.reload && !p.heal && !p.climb, off = kn ? -0.2 : 0.13 * (1 - p.ads); c.torch.position.set(e.x + r.x * off, e.y - 0.13 + p.ads * 0.05, e.z + r.z * off); c.torch.target.position.set(e.x + d.x * 9, e.y + d.y * 9 - 0.05, e.z + d.z * 9); const h = game.world.ray(e, d, 14); let near = h.t; for (const q of game.captive ? [...game.enemies, game.captive] : game.enemies) { const w = Math.hypot(q.x - e.x, q.z - e.z); if (w < near && Math.abs(turn(p.yaw, Math.atan2(e.x - q.x, e.z - q.z))) < 0.3) near = w; }
  // Up close the beam is dimmed the way an eye would adjust, so nothing burns out.
  const lamp = (kn ? 26 : 36) * cl(near / 7, 0.1, 1); c.torch.intensity += ((p.torch && p.hp > 0 ? on ? lamp : lamp * 0.25 : 0) - c.torch.intensity) * Math.min(1, dt * 18); c.torch.shadow.needsUpdate = c.torch.intensity > 0.3 && S.quality !== 'low';
  c.bounce.position.set(e.x + d.x * (h.t - 0.35), e.y + d.y * (h.t - 0.35), e.z + d.z * (h.t - 0.35)); c.bounce.intensity = c.torch.intensity * 0.055 / (1 + h.t * 0.12) * (h.hit ? 1 : 0); vBounce.intensity = c.torch.intensity * 0.012 / (0.5 + h.t * 0.5) + 0.02;
  { const o = Math.min(0.75, Math.max(0.15, h.t - 0.5)); let gap = h.t - o; for (const s of [-1, 1]) gap = Math.min(gap, game.world.ray(e, { x: d.x * 0.6 + r.x * s * 0.8, y: 0, z: d.z * 0.6 + r.z * s * 0.8 }, 4).t); c.room = cl(gap * gap / 5, 0.07, 1); c.flash.position.set(e.x + d.x * o, e.y + d.y * o - 0.06, e.z + d.z * o); }
  kickBack = Math.max(0, kickBack - dt * 7); if (c.flashT <= 0.02) hand.flash.visible = false; vFlash.intensity = c.flashT > 0 ? 1.6 * (c.flashK ?? 1) : 0; swayX += (cl(look.dx * 0.0009, -0.03, 0.03) - swayX) * Math.min(1, dt * 9); swayY += (cl(look.dy * 0.0009, -0.03, 0.03) - swayY) * Math.min(1, dt * 9); look.dx = look.dy = 0;
  poseHands(p, dt, bp, bobA); hand.lens.color.setRGB(...(on && !kn ? [7, 7.6, 8] : [0.02, 0.035, 0.04])); for (const m of hand.all) m.envMapRotation.set(-cam.rotation.x, -cam.rotation.y, -cam.rotation.z, 'YXZ');
  drawWorld(dt, p.hp > 0, folk, e, d); hud(p); drawMap();
}

// ---------- heads-up display ----------
const last = {}, set = (id, v, f) => { if (last[id] !== v) { last[id] = v; f($(id), v); } }, text = (n, v) => { n.textContent = v; };
function hud(p) {
  const sg = p.weapon === 'shot'; set('ammo', sg ? p.tube : p.mag, text); set('spare', sg ? p.shells : p.reserve, text); set('ammoBox', (sg ? p.tube <= 1 : p.mag <= 3) ? 'low' : '', (n, v) => { n.className = v; });
  set('hp', Math.ceil(p.hp), text); set('hpBar', Math.ceil(p.hp), (n, v) => { n.style.transform = `scaleX(${v / 100})`; n.className = v <= 30 ? 'low' : ''; }); set('left', game.order, text);
  set('arms', p.weapon + (p.shotgun ? ' three' : ''), (n, v) => { n.className = v; }); { const u = p.use, busy = p.reload || p.fit || p.climb || game.over; set('useTip', u && !busy ? u.label : '', (n, v) => { n.hidden = !v; if (v) n.lastElementChild.textContent = v; }); } set('climbTip', p.ledge && !p.climb && !p.air && !game.over ? 1 : 0, (n, v) => { n.style.opacity = v; }); set('packs', p.packs, text); set('bottles', p.bottles, text); set('packBox', !p.packs ? 'none' : p.hp < 45 ? 'want' : '', (n, v) => { n.className = v; }); set('bottleBox', p.bottles ? '' : 'none', (n, v) => { n.className = v; }); set('bangs', p.bangs, text); set('bangBox', p.bangs ? '' : 'none', (n, v) => { n.className = v; }); set('canBox', p.can ? 'on' : p.canLife ? '' : 'out', (n, v) => { n.className = v; }); set('canText', p.can ? `Suppressor, ${p.canLife} left` : p.canLife ? 'Suppressor off' : 'Suppressor worn out', text);
  set('pace', p.sprint ? 'Sprinting' : p.climb ? 'Climbing' : p.silent ? 'Silent walk' : p.crouch > 0.5 ? 'Crouched' : 'Walking', (n, v) => { n.textContent = v; n.className = v === 'Silent walk' ? 'on' : ''; });
  const sp = Math.round((sg ? 20 : 6) + (p.speed * (sg ? 1 : 3.2) + p.bloom * 9 + (p.air ? 14 : 0))); set('cross', sp, (n, v) => n.style.setProperty('--gap', v + 'px')); set('crossOn', p.weapon !== 'knife' && p.ads < 0.5 && !p.reload && !p.heal && !p.climb && !game.over ? 1 : 0, (n, v) => { $('cross').style.opacity = v; });
  const busyP = p.useT > 0 && p.use ? p.useT / p.use.hold : p.fit ? 1 - p.fit / FIT : p.reload ? sg ? cl(1 - p.reload / SHELL, 0, 1) : 1 - p.reload / RELOAD : p.heal ? 1 - p.heal / HEAL : -1; set('ring', Math.round(busyP * 100), (n, v) => { n.hidden = v < 0; n.style.setProperty('--p', v + '%'); }); set('ringText', p.useT > 0 && p.use ? '' : p.heal ? 'Using health pack' : p.fit ? 'Suppressor' : sg ? `Loading, ${p.tube} of ${TUBE}` : 'Reloading', text);
  set('hurtFx', Math.round(Math.max(p.hurtT * 0.9, p.hp <= 30 && p.hp > 0 ? 0.35 + Math.sin(clock * 5) * 0.08 : 0) * 50) / 50, (n, v) => { n.style.opacity = v; });
}
let sayT = 0; const say = (t, ms = 4200) => { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), ms); };
function hurtArc(angle) { const n = document.createElement('i'); n.className = 'arc'; n.style.transform = `rotate(${(game.player.yaw - angle) * 57.3}deg)`; $('arcs').append(n); setTimeout(() => n.remove(), 900); }

// ---------- mini-map ----------
const K0 = 10; // pixels per metre in the stored plan
function plan(w) {
  const c = document.createElement('canvas'); c.width = w.w * K0; c.height = w.h * K0; const g = c.getContext('2d'), shade = [0, '#56716f', '#6d8480', '#5f6b62', '#3f6f7d', '#75695a'];
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (!w.solid[j * w.w + i]) { g.fillStyle = shade[w.floor[j * w.w + i]]; g.fillRect(i * K0, j * K0, K0, K0); }
  g.fillStyle = '#e7e6dc'; for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (!w.solid[j * w.w + i]) { const s = (a, b) => w.solid[(j + b) * w.w + i + a], x = i * K0, y = j * K0; if (s(0, -1)) g.fillRect(x - 1, y - 2, K0 + 2, 2.5); if (s(0, 1)) g.fillRect(x - 1, y + K0 - 0.5, K0 + 2, 2.5); if (s(-1, 0)) g.fillRect(x - 2, y - 1, 2.5, K0 + 2); if (s(1, 0)) g.fillRect(x + K0 - 0.5, y - 1, 2.5, K0 + 2); }
  g.fillStyle = '#1d3132'; for (const p of w.props) g.fillRect(p.x0 * K0, p.z0 * K0, (p.x1 - p.x0) * K0, (p.z1 - p.z0) * K0); return c;
}
const LOUD = new Set(['rifle', 'shotgunFar', 'doorBang', 'kick']); let pings = []; const FEET = new Set(['concrete', 'metal', 'gravel', 'water', 'wood', 'gear', 'breath', 'radio', 'hey', 'yell', 'paws', 'pant', 'bark', 'growl', 'doorOpen', 'doorShut']);
sound.onHear = (name, x, z, loud) => { if (!game || mode !== 'play') return; const how = game.diff.ping; if (how === 'none' || (LOUD.has(name) ? loud < 0.02 : how !== 'all' || !FEET.has(name) || loud < 0.05)) return; pings.push({ x, z, t: 1, big: LOUD.has(name) }); if (pings.length > 24) pings.shift(); };
function drawMap() {
  const box = $('map'), n = S.map; if (box.dataset.n !== String(n)) box.dataset.n = n; if (n === 2) return; const c = $('mapView'), css = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio); if (c.width !== Math.round(css * dpr) || c.height !== Math.round(h * dpr)) { c.width = css * dpr; c.height = h * dpr; } if (!css) return;
  const g = c.getContext('2d'), p = game.player, w = game.world, big = n === 1, k = big ? Math.min(css / w.w, h / w.h) : css / 21; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, css, h); g.save();
  if (big) g.translate((css - w.w * k) / 2, (h - w.h * k) / 2); else { g.translate(css / 2, h * 0.58); g.rotate(p.yaw); g.translate(-p.x * k, -p.z * k); } g.scale(k, k); g.drawImage(cur.plan, 0, 0, w.w, w.h);
  // What the map gives away depends on the difficulty: the exact spot, the right room, or nothing.
  const tell = game.diff.ping, J = game.job, dot = (x, z, col, big2 = 1) => { const s = Math.max(0.5, 5.5 / k) * big2; g.fillStyle = col; g.beginPath(); g.moveTo(x, z - s); g.lineTo(x + s, z); g.lineTo(x, z + s); g.lineTo(x - s, z); g.closePath(); g.fill(); };
  if (J && !game.exit) for (const q of J.spots) if (!q.done) { const x = q.x + (q.nx || 0) * 0.4, z = q.z + (q.nz || 0) * 0.4, r = roomAt(cur.world, x, z); if (tell === 'shots' && r) { g.fillStyle = 'rgba(255,190,90,.26)'; g.fillRect(r.x, r.y, r.w, r.h); } if (tell === 'all') dot(x, z, '#ffbe5a', 1 + 0.15 * Math.sin(clock * 4)); }
  for (const d of w.doors) for (const l of d.leaf) { const a = l.line || leafLine(d, l); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.lineWidth = Math.max(0.16, 2 / k); g.strokeStyle = d.mat === 'wood' ? '#c79a5e' : '#b9c7c8'; g.stroke(); }
  if (tell === 'all') for (const q of game.rounds) { const s = Math.max(0.3, 3 / k); g.fillStyle = '#e0a64a'; g.fillRect(q.x - s, q.z - s * 0.7, s * 2, s * 1.4); }
  if (game.exit && tell !== 'none') { const e = game.exit; dot(e.x + e.nx * 0.5, e.z + e.nz * 0.5, '#3dff9a', 1.25 + 0.25 * Math.sin(clock * 5)); } if (game.captive && game.captive.state !== 'tied' && !game.captive.dead) dot(game.captive.x, game.captive.z, '#bfe4ff', 0.75);
  if (p.noiseR > 0.4) { g.beginPath(); g.arc(p.x, p.z, p.noiseR * game.diff.hearing, 0, 7); g.lineWidth = 1.6 / k; g.strokeStyle = 'rgba(255,196,120,.85)'; g.stroke(); g.fillStyle = 'rgba(255,196,120,.09)'; g.fill(); }
  g.fillStyle = '#3dff9a'; for (const q of game.packs) { const s = Math.max(0.42, 4.5 / k); g.fillRect(q.x - s, q.z - s * 0.34, s * 2, s * 0.68); g.fillRect(q.x - s * 0.34, q.z - s, s * 0.68, s * 2); }
  for (const q of pings) { q.t -= mapDt / 1.4; if (q.t <= 0) continue; g.beginPath(); g.arc(q.x, q.z, (q.big ? 1.6 : 1) * (0.35 + (1 - q.t) * 1.1), 0, 7); g.lineWidth = 2.4 / k; g.strokeStyle = `rgba(255,92,62,${q.t})`; g.stroke(); } pings = pings.filter(q => q.t > 0);
  g.translate(p.x, p.z); g.rotate(-p.yaw); const s = Math.max(0.55, 6.5 / k); g.fillStyle = 'rgba(255,250,235,.13)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, big ? 5 : 7, -HALF - 0.62, -HALF + 0.62); g.fill(); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath(); g.fillStyle = '#ff5a3c'; g.strokeStyle = '#1b0903'; g.lineWidth = 1 / k; g.fill(); g.stroke(); g.restore();
}
let mapDt = 0.016;

// ---------- input ----------
const K = {}, look = { dx: 0, dy: 0, px: 0 }; let locked = false, free = false, aimHeld = false, leanT = 0, heartT = 0;
const keys = () => ({ fwd: K.KeyW || K.ArrowUp, back: K.KeyS || K.ArrowDown, strafeL: K.KeyA || K.ArrowLeft, strafeR: K.KeyD || K.ArrowRight, sprint: K.ShiftLeft || K.ShiftRight, crouch: K.KeyC, jump: K.Space, aim: aimHeld, use: K.KeyT, left: S.lean === 'hold' ? K.KeyQ : leanT < 0, right: S.lean === 'hold' ? K.KeyE : leanT > 0 });
addEventListener('keydown', e => {
  if (mode === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'KeyQ', 'KeyE', 'Tab', 'Slash', 'Quote'].includes(e.code)) e.preventDefault(); if (e.repeat) return; K[e.code] = true; const p = game.player; if (game.over) return;
    if (e.code === 'KeyR') p.startReload(); if (e.code === 'KeyV') p.strike(); if (e.code === 'Digit1') p.take('gun'); if (e.code === 'Digit2') p.take('knife'); if (e.code === 'Digit3' && !p.take('shot') && !p.shotgun) say('No shotgun yet. One of them carries it.', 2200); if (e.code === 'KeyF') { p.torch = !p.torch; sound.own('torch', 0.4); } if (e.code === 'KeyH') p.useKit(); if (e.code === 'KeyG') p.throwBottle(); if (e.code === 'KeyZ') p.throwBang(); if (e.code === 'KeyB') p.toggleCan(); if (e.code === 'KeyX') { p.silent = !p.silent; say(p.silent ? 'Silent walk on. Slow, but nobody hears you.' : 'Silent walk off.', 1800); } if (e.code === 'KeyM') { S.map = (S.map + 1) % 3; save(); }
    if (S.lean === 'toggle') { if (e.code === 'KeyQ') leanT = leanT < 0 ? 0 : -1; if (e.code === 'KeyE') leanT = leanT > 0 ? 0 : 1; }
  } else if (e.code === 'Escape' && mode === 'pause') resume();
});
addEventListener('keyup', e => { K[e.code] = false; });
addEventListener('blur', () => { if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
const aimBy = (dx, dy) => { const p = game.player, k = 0.0021 * S.sens * (1 - p.ads * 0.42); p.yaw -= dx * k; p.pitch = cl(p.pitch - dy * k, -1.45, 1.45); look.dx += dx; look.dy += dy; };
addEventListener('mousemove', e => { if (mode !== 'play' || game.over) return; if (locked || free) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) aimBy(e.movementX, e.movementY); if (free) look.px = e.clientX / innerWidth; } });
canvas.addEventListener('mousedown', e => { if (mode !== 'play') return; e.preventDefault(); if (e.button === 0 && !game.over) game.player.shoot(); if (e.button === 2) { if (game.player.weapon === 'knife' && !game.over) game.player.strike('stab'); else aimHeld = true; } });
let wheelT = 0;
addEventListener('wheel', e => { if (mode !== 'play' || game.over) return; e.preventDefault(); const n = performance.now(); if (n - wheelT > 350 && Math.abs(e.deltaY) > 3) { wheelT = n; game.player.next(Math.sign(e.deltaY)); } }, { passive: false });
addEventListener('mouseup', e => { if (e.button === 2) aimHeld = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// Pointer lock can be refused (some frames, or too soon after Esc). Then the mouse steers unlocked, with edge turning.
async function grab() {
  free = false; if (!canvas.requestPointerLock) { free = true; return; }
  for (const ms of [0, 1300]) { if (ms) { $('status2').textContent = 'Taking the mouse…'; await wait(ms); } try { await canvas.requestPointerLock(); await wait(60); if (document.pointerLockElement === canvas) { $('status2').textContent = ''; return; } } catch { /* try once more */ } }
  $('status2').textContent = ''; free = true; look.px = 0.5; say('The browser kept the mouse. Move to the screen edges to keep turning.');
}
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && mode === 'play') pause(); });

// ---------- flow ----------
const show = id => { for (const n of document.querySelectorAll('.sheet')) n.hidden = n.id !== id; };
function setMode(m) { mode = m; document.body.dataset.mode = m; if (m !== 'play') { for (const k in K) K[k] = false; aimHeld = false; leanT = 0; } if (m === 'play' || m === 'pause') sound.hush(m === 'pause'); }
let busy = false, tips = 0;
// The first time in each place has a set job; after that it is left to chance.
const nextJob = i => S.mode === 'clear' ? null : !S.runs[i] ? MISSIONS[i % 3] : MISSIONS[(R() * 3) | 0];
async function play(i, job = nextJob(i)) {
  if (busy) return; busy = true; const snd = sound.start().catch(() => { $('status').textContent = 'Sound could not be loaded. The game still runs, but you will be playing deaf.'; }); setMode('load'); show('loadSheet'); $('loadName').textContent = STAGES[i].name; $('loadJob').textContent = { files: 'Steal the files, then get out.', power: 'Cut the power at three switches, then get out.', rescue: 'Free the hostage, then get both of you out.' }[job] || 'Clear the building. Leave nobody standing.'; size();
  const lock = grab(); await load(i, p => { $('loadBar').style.transform = `scaleX(${p})`; }, job === 'rescue'); await Promise.race([snd, wait(9000)]);
  game = new Game(i, sound, { fx, say, mark, hurt: hurtArc, end: finish }, S.level, { mode: job ? 'mission' : 'clear', mission: job, seed: window.CORNERED?.seed }); cur.world.doors = game.world.doors; cur.things.begin(game); S.runs[i] = (S.runs[i] || 0) + 1; save(); pings = []; sound.enter(game.world, STAGES[i].torch); await lock; for (const k in last) delete last[k];
  $('stageName').textContent = STAGES[i].name; $('levelName').textContent = LEVELS[S.level].name; show(''); kickBack = 0; clockLast = performance.now(); slowT = frames = 0; setMode('play'); document.body.classList.toggle('free', free); busy = false;
  ownPhase = 0; eyes = 1; landY = 0; wasAir = false; hand.away = 1;
  const g = game, first = { files: ['T opens doors, searches bodies and takes the files. Hold it for the slow ones.'], power: ['Three switches, one room each. Every one you pull puts lamps out. Hold T.'], rescue: ['Find the hostage and hold T to cut the rope. T again tells them to wait.'] }[g.job?.kind] || ['Nobody leaves until all of them are down.'], lines = [...first, ...(i === 2 ? ['Two of them wear armour. Go for the head, the legs, or the back.', 'Water gives every step away. X walks silently, even here.', 'A red beam means a rifle. When it goes bright and steady, move.', 'Z throws a flashbang. Look away from it.'] : i ? ['It is dark down here. F turns your gun light off when you would rather not be seen.', 'Claws on stone? A dog. It hears twice as well as they do, but it cannot open doors.', 'A thin red beam belongs to a rifle at the far end. Do not stand in it.', 'Lamps can be shot out. In the dark they see half as far.'] : ['Lean around corners with Q and E.', 'T opens a door a crack. Look through before you go in, or sprint at it and it flies open.', '2 draws the knife. From behind it kills without a sound.', 'X walks silently. The ring on the map shows how far your noise carries.', 'One of them has a shotgun. Take it off him with T, and draw it with 3.', 'Hurt? H uses a health pack. Green crosses on the map are more.'])];
  if (!(tips & 1 << i)) { tips |= 1 << i; lines.forEach((t, k) => setTimeout(() => { if (game === g && mode === 'play' && (!g.exit || k < 1)) say(t, 4600); }, 600 + k * 6200)); } else say(first[0], 4600);
}
function pause() { if (mode !== 'play' || game.over) return; setMode('pause'); if (document.pointerLockElement) document.exitPointerLock(); $('pauseSettings').append($('settingsForm')); show('pauseSheet'); $('resume').focus(); }
async function resume() { if (busy) return; busy = true; await grab(); show(''); clockLast = performance.now(); setMode('play'); document.body.classList.toggle('free', free); busy = false; }
function finish(how) {
  const g = game, p = g.player; setTimeout(() => {
    if (game !== g) return; setMode('end'); if (document.pointerLockElement) document.exitPointerLock(); const won = how === 'won', t = Math.round(g.time), nextStage = won && g.stage + 1 < STAGES.length;
    const J = g.job, harder = g.level === 'hard' ? 'On Hard. There is nothing left to prove.' : `Try it on ${g.level === 'easy' ? 'Normal' : 'Hard'} next.`;
    $('endTitle').textContent = won ? J ? { files: 'Files secured', power: 'Lights out', rescue: 'Hostage out' }[J.kind] : ['Building clear', 'Maze clear', 'Ward clear'][g.stage] : g.captive?.dead ? 'The hostage is dead' : 'You were cornered';
    $('endText').textContent = won ? (J ? { files: 'You walked out with the case, and they are still looking for you.', power: 'Three switches down, and you left by the only door with a light over it.', rescue: 'Both of you are outside.' }[J.kind] : 'Nobody left standing.') + ' ' + (nextStage ? ['There is a way down.', 'The tunnel ends at a hospital, and it is flooding.'][g.stage] : harder) : (g.why ? g.why : J ? g.exit ? 'So close. The exit was lit.' : `Job unfinished: ${g.order[0].toLowerCase() + g.order.slice(1)}.` : g.left === 1 ? 'One target was left.' : `${g.left} targets were left.`) + (g.level !== 'easy' ? ' You can lower the difficulty below.' : '');
    $('stTime').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); $('stAcc').textContent = p.shots ? Math.round(p.hits / p.shots * 100) + '%' : 'No shots'; $('stHead').textContent = p.heads; $('stAmmo').textContent = p.mag + p.reserve;
    const q = won ? rate(g) : null; $('grade').textContent = q ? q.grade : ''; $('scores').innerHTML = q ? q.rows.map(([n, v], k) => { const m = [25, 20, 25, 30][k]; return `<div><span>${n}</span><i><b style="width:${v / m * 100}%"></b></i><em>${v} / ${m}</em></div>`; }).join('') : ''; $('medals').innerHTML = q ? q.medals.map(t => `<li>${t}</li>`).join('') : '';
    let best = ''; if (won) try { const k = `cornered-best-${g.stage}-${g.level}${g.job ? '-' + g.job.kind : ''}`, b = +localStorage.getItem(k) || 1e9; if (g.time < b) { localStorage.setItem(k, g.time.toFixed(1)); best = b < 1e9 ? 'New best time.' : ''; } else best = `Your best is ${Math.floor(b / 60)}:${String(Math.round(b % 60)).padStart(2, '0')}.`; } catch { /* storage may be off */ } $('best').textContent = best;
    $('next').hidden = !nextStage; $('next').textContent = `Go on to stage ${g.stage + 2}`; $('again').className = nextStage ? 'quiet' : 'main'; $('endLevel').append($('levelPick'), $('goalPick')); show('endSheet'); (nextStage ? $('next') : $('again')).focus({ preventScroll: true }); $('endSheet').scrollTop = 0;
  }, how === 'won' ? 1500 : 1500);
}
async function toMenu() { if (busy) return; busy = true; game = null; if (cur) cur.world.doors = []; sound.quiet(); sound.hush(false); setMode('menu'); show(''); $('settingsHome').append($('settingsForm')); $('homeLevel').append($('levelPick'), $('goalPick')); if (cur?.i !== 0) await load(0); poseMenu(); size(); busy = false; }

for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', () => play(+b.dataset.play));
$('resume').addEventListener('click', resume); $('restart').addEventListener('click', () => play(game.stage, game.job?.kind || null)); $('again').addEventListener('click', () => play(game.stage)); $('next').addEventListener('click', () => play(game.stage + 1)); for (const id of ['quit', 'quit2']) $(id).addEventListener('click', toMenu);
$('full').addEventListener('click', async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { $('full').textContent = 'Full screen is blocked here'; } });

// Difficulty: one choice, shown in several places.
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
function setLevel(v) {
  S.level = v; save(); const d = LEVELS[v]; for (const r of document.querySelectorAll('input[name=level]')) r.checked = r.value === v; $('sLevel').value = v; game?.setLevel(v); if (game) $('levelName').textContent = d.name;
  $('levelNote').textContent = { easy: 'They see less, react slowly and miss a lot. The map marks what you hear. You start with two health packs.', normal: 'A fair fight. The map marks gunshots. You start with one health pack.', hard: 'They are quick and accurate, bullets are scarce, and the map marks nothing.' }[v];
  for (const n of document.querySelectorAll('[data-foes]')) n.textContent = WORDS[STAGES[+n.dataset.foes].cast.length - d.fewer]; for (const n of document.querySelectorAll('[data-bullets]')) n.textContent = MAG + spare(+n.dataset.bullets, v);
}
const setGoal = v => { S.mode = v; save(); for (const r of document.querySelectorAll('input[name=goal]')) r.checked = r.value === v; $('goalNote').textContent = v === 'clear' ? 'No job, no alarm. Find every one of them.' : 'Steal the files, cut the power or free a hostage. Then the alarm goes, and you still have to get out.'; };
for (const r of document.querySelectorAll('input[name=goal]')) r.addEventListener('change', () => setGoal(r.value)); setGoal(S.mode);
for (const r of document.querySelectorAll('input[name=level]')) r.addEventListener('change', () => setLevel(r.value)); $('sLevel').addEventListener('input', e => setLevel(e.target.value)); setLevel(S.level);

for (const [id, key, num] of [['sSens', 'sens', 1], ['sVol', 'volume', 1], ['sMus', 'music', 1], ['sFov', 'fov', 1], ['sBright', 'bright', 1], ['sQual', 'quality'], ['sLean', 'lean'], ['sFlash', 'flash']]) {
  const n = $(id), o = $(id + 'O'), put = () => { if (o) o.textContent = key === 'sens' ? S.sens.toFixed(1) : key === 'fov' ? S.fov + '°' : S[key] + '%'; }; n.value = S[key]; put();
  n.addEventListener('input', () => { S[key] = num ? +n.value : n.value; put(); save(); if (key === 'volume') sound.setVolume(S.volume / 100); if (key === 'music') sound.setMusic(S.music / 100); if (key === 'quality') { S.picked = true; save(); auto = 1; size(); requality(); } leanT = 0; });
}

// ---------- main loop ----------
let clockLast = performance.now(), menuT = 0, heroSeen = true; const heroSight = new IntersectionObserver(e => { heroSeen = e[0].isIntersecting; }); heroSight.observe(canvas);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let calmDrawn = 0;
function tick(dt) {
  if (!(dt > 0)) return; // the first frame can arrive with no time passed
  if (free && mode === 'play' && !game.over) { const e = look.px < 0.08 ? -1 : look.px > 0.92 ? 1 : 0; if (e) aimBy(e * 900 * dt, 0); }
  const n = Math.max(1, Math.ceil(dt / 0.02)); for (let i = 0; i < n; i++) game.step(dt / n, keys()); mapDt = dt; sound.tension(game.heat, !!game.alarm);
  if (game.player.hp > 0 && game.player.hp <= 30 && (heartT -= dt) < 0) { heartT = 0.95; sound.own('heart', 0.6); }
}
// If the machine is struggling, draw fewer pixels rather than fewer frames.
function pace(raw) { if (raw > 0.25) return; slowT += raw; frames++; if (slowT < 2.5) return; const fps = frames / slowT; slowT = frames = 0; if (fps < 38 && auto > 0.55) { auto = Math.max(0.55, auto - 0.12); size(); } else if (fps < 30 && auto <= 0.56 && !S.picked && S.quality !== 'low') { S.quality = S.quality === 'high' ? 'medium' : 'low'; $('sQual').value = S.quality; auto = 0.85; size(); requality(); say('Graphics turned down to keep the game smooth. You can change this in the settings.'); } else if (fps > 57 && auto < 1) { auto = Math.min(1, auto + 0.06); size(); } }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - clockLast) / 1000, dt = cl(raw, 0, 0.05); if (!cur) { clockLast = now; return; } if (window.CORNERED?.hold) return;
  if (mode === 'play') { clockLast = now; tick(dt); drawGame(dt); pace(raw); }
  else if (mode === 'menu' && guard && heroSeen && !document.hidden) { if (now - clockLast < 30) return; clockLast = now; if (calm && calmDrawn++ > 5) return; menuT += dt; drawMenu(dt); }
}

// The title picture is the real first stage: the camera leans around a corner while a guard's light sweeps past.
let guard = null;
function poseMenu() { cur.world.doors = []; cur.things.end(); if (cur.captive) cur.captive.root.visible = false; guard = { i: 0, kind: 'patrol', x: 18.72, z: 14.3, yaw: -0.25, phase: 0.6, moving: 0, pace: 0, crouch: 0, aim: 0.75, flinch: 0, look: 0, pitch: 0, seed: 1 }; const c = cur; c.men.forEach((m, k) => { m.root.visible = k === 0; }); c.own.root.visible = false; c.glare.forEach(g => { g.visible = false; }); c.torch.intensity = c.bounce.intensity = 0; c.puff.visible = false; c.built.kits.forEach(k => { k.visible = false; }); c.glare.forEach(g => { g.visible = false; }); c.flying.concat(c.bangs).forEach(m => { m.visible = false; }); standUp(c.men[0]); c.men[0].fresh = true; c.shade = 0.35; calmDrawn = 0; }
function drawMenu(dt) {
  const l = calm ? 1 : sm(-0.35, 0.55, Math.sin(menuT * 0.5 + 0.6)), wide = cam.aspect > 1.05; cam.fov = wide ? 50 : 64; cam.updateProjectionMatrix();
  cam.position.set(19.4 + l * 0.35, 1.52 - 0.03 * l, 9.2); cam.rotation.set(-0.02, Math.PI + 0.12 - l * 0.02, -l * 0.07 + 0.035);
  guard.yaw = -0.3 + Math.sin(menuT * 0.45) * 0.62; guard.look = Math.sin(menuT * 0.6) * 0.4; const q = placeMan(0, guard, menuT, dt, cam.position); gunLights([guard], cam.position); drawWorld(dt, false, [q], cam.position, { x: 0, z: 1 });
}

// Floor plans on the stage cards, and the two sound charts, come from the game's own numbers.
document.querySelectorAll('canvas[data-plan]').forEach(c => {
  const w = new World(STAGES[+c.dataset.plan]), k = 12; c.width = w.w * k; c.height = w.h * k; const g = c.getContext('2d'), ink = c.dataset.ink; g.fillStyle = ink;
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (!w.solid[j * w.w + i]) { g.globalAlpha = [0, 0.16, 0.3, 0.22, 0.42, 0.1][w.floor[j * w.w + i]]; g.fillRect(i * k, j * k, k, k); }
  g.globalAlpha = 1; for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (!w.solid[j * w.w + i]) { const s = (a, b) => w.solid[(j + b) * w.w + i + a]; if (s(0, -1)) g.fillRect(i * k - 2, j * k - 2, k + 4, 3); if (s(0, 1)) g.fillRect(i * k - 2, j * k + k - 1, k + 4, 3); if (s(-1, 0)) g.fillRect(i * k - 2, j * k - 2, 3, k + 4); if (s(1, 0)) g.fillRect(i * k + k - 1, j * k - 2, 3, k + 4); }
  for (const p of w.props) g.fillRect(p.x0 * k, p.z0 * k, (p.x1 - p.x0) * k, (p.z1 - p.z0) * k);
});
const bars = (id, rows, max, unit) => { $(id).innerHTML = rows.map(([n, v]) => `<div><span>${n}</span><i><b style="width:${v ? Math.max(2, v / max * 100) : 0}%"></b></i><em>${v} ${unit}</em></div>`).join(''); };
bars('carry', [['Silent walk', 0], ['Crouch', NOISE.crouch], ['Door, a crack', NOISE.creak], ['Walk', NOISE.walk], ['Suppressed shot', NOISE.hiss], ['Sprint', NOISE.sprint], ['Bottle', NOISE.bottle], ['Door, kicked', NOISE.kick], ['Pistol', NOISE.gunshot], ['Shotgun', NOISE.shotgun]], NOISE.shotgun, 'm');
bars('mats', Object.entries(MATERIALS).map(([n, m]) => [n[0].toUpperCase() + n.slice(1), +(MAX_LOSS * (1 - Math.exp(-m.loss / MAX_LOSS))).toFixed(1)]).sort((a, b) => a[1] - b[1]), 8, 'dB');
if (touchOnly) $('touch').hidden = false;

window.CORNERED = { get game() { return game; }, get cur() { return cur; }, get mode() { return mode; }, get auto() { return auto; }, S, sound, play, tick, drawGame, drawMenu, setLevel, size, cam, renderer, get hand() { return hand; }, keysDown: K, setAim: v => { aimHeld = v; }, fxTest: fx, hold: false, THREE, scene: () => cur?.scene, shadows };
setMode('menu'); requestAnimationFrame(frame); sound.fetch().catch(() => { sound.bytes = null; });
document.fonts?.load('84px "Saira Stencil One"').catch(() => {});
await wait(60); try { await load(0, p => { $('status').textContent = `Building the first stage, ${Math.round(p * 100)}%`; }); poseMenu(); size(); $('status').textContent = ''; document.body.classList.add('ready'); } catch (e) { $('status').textContent = 'The stage could not be built. Reload the page to try again.'; throw e; }
