// Soldiers, the player's own body, and the hands and weapons held in front of the camera.
import * as THREE from '../lib/three.module.min.js';
import { restOf, heal } from './blood.js';
import { groom, coatMat, face } from './dog.js';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { clone as cloneRig } from '../lib/SkeletonUtils.js';
import { lit } from './light.js';
import { bytes } from './load.js';
import { loadArms, Arm } from './arms.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), QT = () => new THREE.Quaternion(), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const A = {}; // everything loaded from mdl/

export function softDot(stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, b] of stops) r.addColorStop(a, b); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function flashTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); const r = g.createRadialGradient(0, 0, 0, 0, 0, 124); r.addColorStop(0, 'rgba(255,250,225,1)'); r.addColorStop(0.16, 'rgba(255,214,130,.95)'); r.addColorStop(0.42, 'rgba(255,130,44,.4)'); r.addColorStop(1, 'rgba(200,50,0,0)'); g.fillStyle = r;
  for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283 + (i % 2) * 0.2, d = 70 + (i * 53 % 50), w = 0.13 + (i % 3) * 0.05; g.beginPath(); g.moveTo(Math.cos(q - w) * 16, Math.sin(q - w) * 16); g.quadraticCurveTo(Math.cos(q) * d * 0.4, Math.sin(q) * d * 0.4, Math.cos(q) * d, Math.sin(q) * d); g.quadraticCurveTo(Math.cos(q) * d * 0.4, Math.sin(q) * d * 0.4, Math.cos(q + w) * 16, Math.sin(q + w) * 16); g.fill(); } const core = g.createRadialGradient(0, 0, 0, 0, 0, 78); core.addColorStop(0, 'rgba(255,246,215,1)'); core.addColorStop(0.3, 'rgba(255,196,110,.6)'); core.addColorStop(0.65, 'rgba(255,120,40,.14)'); core.addColorStop(1, 'rgba(200,60,0,0)'); g.fillStyle = core; g.fillRect(-128, -128, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- loading ----------
export const PEOPLE_FILES = 50;
export async function loadPeople(aniso, step = () => {}, quality = 'medium') {
  if (A.ready) return A; const L = new THREE.TextureLoader(), G = new GLTFLoader();
  const tex = async (n, srgb) => { const t = await L.loadAsync('mdl/' + n + '.webp'); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; step(); return t; }, set3 = async n => { const [map, normalMap, roughnessMap] = await Promise.all([tex(n + '_c', true), tex(n + '_n'), tex(n + '_r')]); return { map, normalMap, roughnessMap }; };
  const glb = async n => { const g = await G.parseAsync(await bytes('mdl/' + n + '.glb'), ''); step(); return g.scene; };
  const arm = async n => { const [map, normalMap, m] = await Promise.all([tex(n + '_c', true), tex(n + '_n'), tex(n + '_m')]); return { map, normalMap, roughnessMap: m, metalnessMap: m }; };
  await Promise.all([
    ...['a', 'b'].map(async k => { const [g, body, head, equipment, helmet] = await Promise.all([glb('man_' + k), set3(k + '_body'), set3(k + '_head'), set3(k + '_gear'), set3(k + '_helm')]); A['man_' + k] = g; A['tex_' + k] = { body, head, equipment, helmet }; }),
    fetch('mdl/motion.json').then(r => r.json()).then(j => { A.motion = j; step(); }), glb('fp').then(g => { A.fp = {}; g.traverse(o => { if (o.isMesh) A.fp[o.name] = o; }); }), set3('glove').then(t => { A.skin = t; }), loadArms().then(step), arm('gun').then(t => { A.gun = t; }), arm('blade').then(t => { A.blade = t; }),
    Promise.all([L.loadAsync('surf/metal_c.webp'), L.loadAsync('surf/metal_n.webp')]).then(([map, normalMap]) => { for (const t of [map, normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; } map.colorSpace = THREE.SRGBColorSpace; A.plate = { map, normalMap }; step(); }), ...[['camo_c', 'camo', true, 1], ['camo_n', 'weave', false, 4]].map(([f, k, srgb, n]) => L.loadAsync(`tex/${f}.webp`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; A[k] = t; step(); })), L.loadAsync('tex/cloth_n.webp').then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; A.cloth = t; step(); }),
  ]);
  for (const k in A.motion.clips) for (const f of A.motion.clips[k].frames) { f.q = f.q.map(q => new THREE.Quaternion(...q)); f.r = new THREE.Quaternion(...f.r); }
  if (quality !== 'low') for (const k of ['a', 'b']) A['man_' + k].traverse(o => { if (o.isSkinnedMesh && (o.material.name === 'body' || quality === 'high' && o.material.name === 'head')) o.geometry = rounded(o.geometry); });
  A.ready = true; return A;
}
// The dog and the hostage are fetched only when a run needs them.
const extra = {};
export function loadExtra(kind, aniso, quality = 'medium') {
  return extra[kind] ||= (async () => {
    const L = new THREE.TextureLoader(), tex = async (n, srgb) => { const t = await L.loadAsync('mdl/' + n + '.webp'); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }, set = async (n, r = true) => { const [map, normalMap, roughnessMap] = await Promise.all([tex(n + '_c', true), tex(n + '_n'), r ? tex(n + '_r') : null]); return { map, normalMap, ...(roughnessMap ? { roughnessMap } : {}) }; };
    const file = kind === 'dog' ? 'dog' : 'man_c', [g, ...t] = await Promise.all([bytes(`mdl/${file}.glb`).then(b => new GLTFLoader().parseAsync(b, '')), ...(kind === 'dog' ? [set('d')] : [set('c_body'), set('c_head'), set('c_kit', false)])]);
    if (kind === 'dog') { g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isSkinnedMesh) { const q = groom(o, rounded(o.geometry), { low: 5, medium: 11, high: 22 }[quality] || 11); o.geometry = q.skin; A.coat = q.coat; } }); }
    A[file] = g.scene; A['tex_' + (kind === 'dog' ? 'dog' : 'c')] = kind === 'dog' ? { dog: t[0] } : { body: t[0], head: t[1], kit: t[2] };
  })().catch(e => { delete extra[kind]; throw e; });
}

// Light that reaches a person: six directions of bounce light, the four strongest lamps, and how much of each lamp gets through at three heights.
export const bodyLight = () => ({ uAmb: { value: Array.from({ length: 6 }, () => V3(0.1, 0.1, 0.1)) }, uLamp: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: 4 }, () => V3()) }, uVis: { value: Array.from({ length: 4 }, () => V3()) }, uSlot: { value: [-1, -1, -1, -1] }, uBase: { value: 0 }, uWn: { value: 0 }, uW: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uGore: { value: 0 }, uBind: { value: new THREE.Matrix4() }, uWorld: { value: new THREE.Matrix4() } });

const BEAM = { vertexShader: 'varying vec3 vP, vN, vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'varying vec3 vP, vN, vW; uniform vec3 uC; uniform float uL; void main(){ vec3 v = normalize(cameraPosition - vW); float e = abs(dot(normalize(vN), v)), t = -vP.z / uL; float a = pow(e, 2.6) * pow(1.0 - clamp(t, 0.0, 1.0), 1.7) * smoothstep(0.0, 0.02, t); gl_FragColor = vec4(uC * a, 1.0); }' };
export function beam(color, angle, L = 9) { const r = Math.tan(angle) * L, g = new THREE.CylinderGeometry(0.02, r, L, 28, 1, true); g.translate(0, -L / 2, 0); g.rotateX(Math.PI / 2); g.scale(1, 1, -1); const m = new THREE.ShaderMaterial({ ...BEAM, uniforms: { uC: { value: new THREE.Color(...color) }, uL: { value: L } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; }

// ---------- the pistol, shared by everyone ----------
const PART = { gun_pistol: 0, gun_slide: 0, gun_hammer: 0, gun_trigger: 0, lamp_body: 1 };
function pistol(mats, cast) { const g = new THREE.Group(), o = {}; for (const k in PART) { const m = new THREE.Mesh(A.fp[k].geometry, mats[PART[k]]); m.position.copy(A.fp[k].position); m.quaternion.copy(A.fp[k].quaternion); m.scale.copy(A.fp[k].scale); if (cast) { m.castShadow = m.receiveShadow = true; m.layers.enable(1); } g.add(m); o[k] = m; } g.parts = o; return g; }
const LAMP = [0.1129, 0.0235, 0], MUZZLE = [0.176, 0.0672, 0];
// The long guns share its grip and trigger. Parts by what they are made of, then where the light and the muzzle sit.
export const LONG = {
  shotgun: { gun: ['gun_grip', 'gun_trigger'], steel: ['sg_body', 'sg_barrel', 'sg_bolt', 'sg_bars', 'sg_bead', 'sg_lift'], dark: ['sg_port', 'sg_pump', 'lamp_body'], lamp: [0.4809, 0.027, 0], muzzle: [0.5, 0.0785, 0] },
  rifle: { gun: ['gun_grip', 'gun_trigger'], steel: ['rf_body'], dark: ['rf_mag'], glass: ['rf_glass'], lamp: [0.373, 0.097, 0], muzzle: [0.692, 0.062, 0] },
};
function firearm(kind, mats) { const D = LONG[kind], g = new THREE.Group(), o = {}; for (const c of ['gun', 'steel', 'dark', 'glass']) for (const k of D[c] || []) { const f = A.fp[k], m = new THREE.Mesh(f.geometry, mats[c]); m.position.copy(f.position); m.quaternion.copy(f.quaternion); m.scale.copy(f.scale); if (k === 'lamp_body') { m.position.x += D.lamp[0] - LAMP[0]; m.position.y += D.lamp[1] - LAMP[1]; } m.castShadow = m.receiveShadow = true; m.layers.enable(1); g.add(m); o[k] = m; } g.parts = o; return g; }
export const gunSteel = (o = {}) => new THREE.MeshStandardMaterial({ normalMap: A.plate.normalMap, color: new THREE.Color(0.052, 0.055, 0.060), roughness: 0.40, metalness: 0.70, normalScale: new THREE.Vector2(0.10, 0.10), ...o });

// The suppressor: a ribbed tube that screws onto the muzzle. Its axis is the barrel's.
export function suppressor(mat) { const P = [[0, 0], [0.0155, 0], [0.0165, 0.001], [0.0165, 0.012]]; for (let i = 0; i < 5; i++) P.push([0.0152, 0.0135 + i * 0.005], [0.0152, 0.0155 + i * 0.005], [0.0165, 0.0165 + i * 0.005], [0.0165, 0.018 + i * 0.005]); P.push([0.0165, 0.148], [0.0155, 0.150], [0.0066, 0.150], [0.0058, 0.140], [0, 0.140]); const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), 28); g.rotateZ(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(MUZZLE[0] - 0.012, MUZZLE[1], 0); m.frustumCulled = false; m.layers.enable(1); m.castShadow = m.receiveShadow = true; return m; }
// A flat plate bent round the body: w x h x t metres on radius r, narrower at the top by k, facing +z.
function bent(w, h, t, r, k = 0, bow = 0) { const g = new THREE.BoxGeometry(w, h, t, 18, 8, 1), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i), v = y / h + 0.5, a = p.getX(i) * (1 - k * v * v) / r, q = r + p.getZ(i) - bow * (y * y) / (h * h) * 4; u.setXY(i, p.getX(i) * 0.9 + 0.3, y * 0.9 + 0.1 + (r % 0.1)); p.setXYZ(i, Math.sin(a) * q, y, Math.cos(a) * q - r); } g.computeVertexNormals(); return g; }
// Steel worn over the uniform. Built round the body as it stands at rest, then hung on the bones.
function armour(m, mat, dark) {
  const { root, bones: b } = m; root.updateMatrixWorld(true); const at = n => V3().setFromMatrixPosition(b['Bip01_' + n].matrixWorld), add = (bone, geo, x, y, z, rx = 0, ry = 0, rz = 0, q = mat) => { const o = new THREE.Mesh(geo, q); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); root.add(o); o.updateMatrixWorld(true); b['Bip01_' + bone].attach(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.layers.enable(1); m.skins.push(o); return o; };
  const c = at('Spine2'), p = at('Pelvis'), h = at('Head'), cy = c.y - 0.02;
  add('Spine2', bent(0.36, 0.36, 0.016, 0.19, 0.22, 0.012), c.x, cy, c.z + 0.216); add('Spine2', bent(0.36, 0.40, 0.016, 0.2, 0.18, 0.01), c.x, cy, c.z - 0.205, 0, Math.PI); add('Spine2', bent(0.21, 0.13, 0.014, 0.17, 0), c.x, cy + 0.055, c.z + 0.230, 0, 0, 0, dark); add('Spine2', bent(0.25, 0.09, 0.03, 0.12, 0), c.x, cy + 0.225, c.z + 0.105, -0.35);
  for (let i = 0; i < 3; i++) add('Spine', bent(0.33 - i * 0.012, 0.085, 0.013, 0.18, 0), c.x, cy - 0.235 - i * 0.075, c.z + 0.216 - i * 0.002, 0.05);
  for (const s of ['L', 'R']) { const u = at(s + '_UpperArm'), f = at(s + '_Forearm'), k = Math.sign(u.x - c.x) || 1, d = f.clone().sub(u), a = Math.atan2(d.x, -d.y); for (let i = 0; i < 3; i++) { const q = u.clone().addScaledVector(d, 0.10 + i * 0.24); add(s + '_UpperArm', bent(0.19 - i * 0.02, 0.10, 0.012, 0.082 - i * 0.005, 0), q.x + k * (0.082 - i * 0.006) * Math.cos(a), q.y + Math.abs(Math.sin(a)) * 0.06, q.z, 0, k * Math.PI / 2, 0); }
    const t = at(s + '_Thigh'), kn = at(s + '_Calf'), ft = at(s + '_Foot'), mid = t.clone().lerp(kn, 0.5), sh = kn.clone().lerp(ft, 0.5); add(s + '_Thigh', bent(0.19, 0.27, 0.013, 0.11, -0.12), mid.x + k * 0.028, mid.y, mid.z + 0.132, 0, k * 0.4); add(s + '_Calf', bent(0.13, 0.10, 0.022, 0.07, 0), kn.x, kn.y, kn.z + 0.1, 0, 0, 0, dark); add(s + '_Calf', bent(0.13, 0.27, 0.013, 0.08, 0.1), sh.x, sh.y, sh.z + 0.098, 0.05); }
  // Face plate with a narrow slit to see through, and a collar.
  const fy = h.y + 0.105, fz = h.z + 0.075; add('Head', bent(0.215, 0.085, 0.012, 0.11, -0.05, 0.006), h.x, fy + 0.068, fz + 0.055, -0.10); add('Head', bent(0.215, 0.135, 0.012, 0.108, 0, 0.012), h.x, fy - 0.062, fz + 0.055, 0.06); add('Head', bent(0.20, 0.05, 0.006, 0.105, 0), h.x, fy + 0.010, fz + 0.046, 0, 0, 0, dark); for (const k of [-1, 1]) add('Head', bent(0.10, 0.2, 0.012, 0.2, 0), h.x + k * 0.112, fy - 0.012, fz - 0.03, 0, k * Math.PI / 2);
}

// Rounds a model off: every triangle becomes four, with the new corners lifted onto the curve that the old ones imply.
export function rounded(g) {
  const at = g.attributes, I = g.index.array, n = at.position.count, get = (a, k) => { const r = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) r[i * k + c] = a.getComponent(i, c); return r; }, P = [...get(at.position, 3)], N = [...get(at.normal, 3)], U = [...get(at.uv, 2)], J = [...get(at.skinIndex, 4)], W = [...get(at.skinWeight, 4)], out = [], seen = new Map();
  const mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let m = seen.get(k); if (m !== undefined) return m; m = P.length / 3; seen.set(k, m); let wa = 0, wb = 0; for (let c = 0; c < 3; c++) { const d = P[b * 3 + c] - P[a * 3 + c]; wa += d * N[a * 3 + c]; wb -= d * N[b * 3 + c]; }
    const q = [0, 1, 2].map(c => N[a * 3 + c] + N[b * 3 + c]), l = Math.hypot(...q) || 1; for (let c = 0; c < 3; c++) { P.push((P[a * 3 + c] + P[b * 3 + c]) / 2 - (wa * N[a * 3 + c] + wb * N[b * 3 + c]) / 8); } for (let c = 0; c < 3; c++) N.push(q[c] / l); for (let c = 0; c < 2; c++) U.push((U[a * 2 + c] + U[b * 2 + c]) / 2);
    const w = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (W[v * 4 + c]) w.set(J[v * 4 + c], (w.get(J[v * 4 + c]) || 0) + W[v * 4 + c]); const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), t = top.reduce((x, y) => x + y[1], 0) || 1; for (let c = 0; c < 4; c++) { J.push(top[c]?.[0] || 0); W.push((top[c]?.[1] || 0) / t); } return m; };
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); }
  const r = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); r.setAttribute('position', f(P, 3)); r.setAttribute('normal', f(N, 3)); r.setAttribute('uv', f(U, 2)); r.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); r.setAttribute('skinWeight', f(W, 4)); r.setIndex(new THREE.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); return r;
}

// ---------- soldiers ----------
const CHAIN = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], bn = s => 'Bip01_' + s.replace(' ', '_');
export function buildSoldier(i, opt = {}) {
  const kind = i % 2 ? 'b' : 'a', T = A['tex_' + kind], root = new THREE.Group(), rig = cloneRig(A['man_' + kind]), long = opt.arm && opt.arm !== 'pistol' ? LONG[opt.arm] : null, u = opt.light || bodyLight(), tone = opt.tone || [[0.58, 0.58, 0.56], [0.60, 0.60, 0.58], [0.46, 0.54, 0.60], [0.66, 0.57, 0.48], [0.48, 0.52, 0.48], [0.55, 0.49, 0.44], [0.42, 0.46, 0.54]][i % 7]; root.add(rig);
  const mats = {}, skins = [], bones = {}, mk = (n, o) => mats[n] ||= lit(new THREE.MeshStandardMaterial({ ...T[n], color: new THREE.Color(...(n === 'head' ? [1, 1, 1] : tone)), ...o }), opt.cut ? 'cut' : 'body', u, { fab: n === 'head' ? 22 : 34, skin: n === 'body' || n === 'head', weave: A.cloth });
  mk('body', { roughness: 1, normalScale: new THREE.Vector2(1.25, 1.25) }); mk('head', { roughness: 1 }); mk('equipment', { roughness: 1 }); mk('helmet', { roughness: 1 });
  rig.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) bones[o.name] = o; if (o.isSkinnedMesh) { o.material = mats[o.material.name] || mats.body; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.layers.enable(1); skins.push(o); } });
  if (opt.cut) for (const s of skins) { // the player's own body: mark what the camera sits inside of
    const g = s.geometry = s.geometry.clone(), J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = J.count, a = new Float32Array(n), bad = s.skeleton.bones.map(b => /Neck|Head|Eye|Jaw|Lip|Mouth|Cheek|Mass|Canin|Tongue|Nose|Clavicle|Arm|Forearm|Hand|Finger/.test(b.name)); for (let v = 0; v < n; v++) { let t = 0; for (let c = 0; c < 4; c++) if (bad[J.getComponent(v, c)]) t += W.getComponent(v, c); a[v] = t; } g.setAttribute('aCut', new THREE.BufferAttribute(a, 1)); }
  const gunM = [lit(new THREE.MeshStandardMaterial({ ...A.gun, metalness: 1, roughness: 1, color: new THREE.Color(0.4, 0.42, 0.45) }), 'body', u), lit(new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.5, metalness: 0.4 }), 'body', u)], gun = long ? firearm(opt.arm, { gun: gunM[0], steel: lit(gunSteel(), 'body', u), dark: gunM[1], glass: lit(new THREE.MeshStandardMaterial({ color: 0x1b2a3a, roughness: 0.08, metalness: 0.9 }), 'body', u) }) : pistol(gunM, true), lampAt = long ? long.lamp : LAMP; root.add(gun);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7) })); lamp.position.set(...lampAt); lamp.rotation.y = Math.PI / 2; gun.add(lamp); const ray = beam([0.1, 0.095, 0.08], 0.25), rayH = new THREE.Group(); rayH.position.set(...lampAt); rayH.rotation.y = -Math.PI / 2; rayH.add(ray); gun.add(rayH);
  if (opt.cut) { ray.visible = lamp.visible = false; gun.traverse(o => o.layers.disable(0)); }
  for (const p of Object.values(gun.parts)) skins.push(p); const m = { root, rig, bones, gun, lamp, ray, u, skins, mats, muzzle: V3(...(long ? long.muzzle : MUZZLE)), arm: opt.arm || 'pistol', kindB: kind === 'b', lampAt: V3(...lampAt), rag: null, rest: {}, B: A.motion.bones.map(b => bones[bn(b)]), hip: bones.Bip01, own: !!opt.cut };
  for (const k in bones) m.rest[k] = bones[k].quaternion.clone(); m.hipRest = m.hip.position.clone();
  if (opt.heavy) { armour(m, lit(new THREE.MeshStandardMaterial({ ...A.plate, color: new THREE.Color(0.62, 0.62, 0.58), roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide }), 'body', u), lit(new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.22, metalness: 0.5, side: THREE.DoubleSide }), 'body', u)); m.scale = 1.06; } restOf(m); if (m.scale) root.scale.setScalar(m.scale); return m;
}

// The captain's red beret, in place of a helmet. Built the first time somebody needs one.
export function dress(m, on) {
  if (m.dog || m.bare) return; if (on && !m.beret) {
    const { root, bones: b } = m, wool = lit(new THREE.MeshStandardMaterial({ color: 0x5a0b0e, roughness: 0.96, side: THREE.DoubleSide }), 'body', m.u), hide = lit(new THREE.MeshStandardMaterial({ color: 0x15100d, roughness: 0.55 }), 'body', m.u), brass = lit(new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.8 }), 'body', m.u); const keep = { p: root.position.clone(), r: root.rotation.clone() }, q = {}; for (const k in b) if (m.rest[k]) { q[k] = b[k].quaternion.clone(); b[k].quaternion.copy(m.rest[k]); } root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
    const h = V3().setFromMatrixPosition(b.Bip01_Head.matrixWorld), g = new THREE.PlaneGeometry(1, 1, 48, 20), p = g.attributes.position;
    // v: 0 at the band, 1 in the middle of the crown. The wool stands up at the front left, behind the badge, and hangs down on the right.
    for (let i = 0; i < p.count; i++) { const a = (p.getX(i) + 0.5) * Math.PI * 2, v = p.getY(i) + 0.5, cx = Math.cos(a), sz = Math.sin(a), out = v < 0.4 ? 1 + 0.2 * Math.sin(v / 0.4 * Math.PI / 2) : 1.2 * Math.cos((v - 0.4) / 0.6 * Math.PI / 2), up = v < 0.4 ? 0.030 * v / 0.4 : 0.030 + 0.024 * Math.sin((v - 0.4) / 0.6 * Math.PI / 2), full = Math.min(1, v / 0.4), right = Math.max(0, cx) * full * Math.min(1, out), stand = Math.max(0, -cx * 0.7 + sz * 0.6) * full * Math.min(1, out), fold = 0.0035 * Math.sin(a * 5 + v * 4) * full * Math.min(1, out);
      p.setXYZ(i, cx * 0.100 * out + right * 0.026, up - right * 0.056 + stand * 0.016 + fold, sz * 0.120 * out - 0.004 * full); } { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } g.computeVertexNormals();
    const low = m.kindB ? -0.014 : 0, put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(h.x + x, h.y + y + low, h.z + z); o.rotation.set(rx, ry, rz); root.add(o); o.updateMatrixWorld(true); b.Bip01_Head.attach(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.layers.enable(1); m.skins.push(o); return o; }, band = new THREE.CylinderGeometry(1, 1, 0.017, 44, 1, true); band.scale(0.1012, 1, 0.1212);
    m.beret = [put(g, wool, 0, BERET[0], BERET[1], -0.12, 0, 0), put(band, hide, 0, BERET[0] + 0.002, BERET[1], -0.12, 0, 0), put(new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 20), brass, -0.058, BERET[0] + 0.042, BERET[1] + 0.103, 1.25, 0, 0.5)]; for (const k in q) b[k].quaternion.copy(q[k]); root.position.copy(keep.p); root.rotation.copy(keep.r); root.updateMatrixWorld(true);
  }
  for (const o of m.beret || []) o.visible = on; for (const s of m.skins) if (s.material === m.mats.helmet) s.visible = !on; const T = m.tone0 ||= m.mats.body.color.clone(); for (const k of ['body', 'equipment']) on ? m.mats[k].color.setRGB(0.27, 0.30, 0.38) : m.mats[k].color.copy(T);
}
const BERET = [0.175, 0.045];

const q1 = QT(), q2 = QT(), q3 = QT(), v1 = V3(), v2 = V3(), v3 = V3(), v4 = V3(), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), M1 = new THREE.Matrix4(), qA = QT(), qB = QT(), tq = QT();
const basis = (x, y, out) => { v3.crossVectors(x, y).normalize(); v4.crossVectors(v3, x).normalize(); return out.setFromRotationMatrix(M1.makeBasis(x, v4, v3)); };
const wq = (b, out) => out.setFromRotationMatrix(M1.extractRotation(b.matrixWorld)), wp = (b, out) => out.setFromMatrixPosition(b.matrixWorld);
function setWorldQ(b, q) { b.quaternion.copy(wq(b.parent, tq).invert()).multiply(q); b.updateWorldMatrix(false, false); }
// Two-bone reach: shoulder, elbow, wrist. The elbow swings toward the pole.
function reach(S, E, H, target, pole, hq, roll) {
  const a = E.position.length(), b = H.position.length(); wp(S, v1); const d = v2.copy(target).sub(v1), L = cl(d.length(), 0.12, (a + b) * 0.998); d.normalize(); const c = (a * a + L * L - b * b) / (2 * L), h = Math.sqrt(Math.max(0, a * a - c * c)); v3.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); const el = V3().copy(v1).addScaledVector(d, c).addScaledVector(v3, h), wr = V3().copy(v1).addScaledVector(d, L);
  wq(S, q1); v3.copy(X).applyQuaternion(q1); v4.copy(el).sub(v1).normalize(); q2.setFromUnitVectors(v3, v4).multiply(q1); setWorldQ(S, q2); E.updateWorldMatrix(false, false);
  wq(E, q1); v3.copy(X).applyQuaternion(q1); v4.copy(wr).sub(el).normalize(); q2.setFromUnitVectors(v3, v4).multiply(q1);
  // Share the wrist's turn with the forearm, the way real arm bones do.
  if (roll) { v3.copy(Y).applyQuaternion(q2); const f = V3().copy(Y).applyQuaternion(hq); f.addScaledVector(v4, -f.dot(v4)).normalize(); const g = v3.addScaledVector(v4, -v3.dot(v4)).normalize(); let an = Math.acos(cl(g.dot(f), -1, 1)); if (V3().crossVectors(g, f).dot(v4) < 0) an = -an; q3.setFromAxisAngle(v4, an * roll); q2.premultiply(q3); }
  setWorldQ(E, q2); H.updateWorldMatrix(false, false); setWorldQ(H, hq);
}
const CURL = { R: [[0.25, 0.1, 0.35], [0.35, 0.75, 0.45], [0.95, 1.25, 0.7], [1.0, 1.25, 0.7], [1.0, 1.2, 0.7]], L: [[0.2, 0.1, 0.2], [0.9, 1.0, 0.6], [0.95, 1.0, 0.6], [0.95, 1.0, 0.6], [0.95, 1.0, 0.6]] };
// Wrist and palm, in the pistol's own frame.
const GRIP_R = V3(-0.103, -0.012, 0.012), GRIP_L = V3(-0.075, -0.048, -0.045), HX_R = V3(0.955, -0.27, -0.05).normalize(), HY_R = V3(0.05, 0.02, -1), HX_L = V3(0.86, -0.2, 0.42).normalize(), HY_L = V3(-0.4, 0.05, 0.9);

// The left hand on a fore-end: cupped from below, thumb along the near side.
const FORE_S = V3(0.225, 0.028, -0.07), FORE_R = V3(0.26, 0.038, -0.07), HX_F = V3(0.80, -0.22, 0.54).normalize(), HY_F = V3(0.05, 0.86, 0.5);

function frameAt(clip, phase) { const F = clip.frames, n = F.length, x = ((phase / 6.283185) % 1 + 1) % 1 * n, i = Math.floor(x) % n; return [F[i], F[(i + 1) % n], x - Math.floor(x)]; }
// e: phase, moving, pace (m/s), crouch, aim, look, pitch, flinch, dead
export function poseSoldier(m, e, t) {
  if (m.rag) return; const C = A.motion.clips, B = m.B, mv = cl(e.moving * 1.25), run = sm(1.6, 3.1, e.pace || 0), cr = e.crouch, [w0, w1, wk] = frameAt(C.walk, e.phase), [r0, r1, rk] = frameAt(C.run, e.phase), I = C.idle.frames[0], K = C.crouch.frames[0], legs = mv * (1 - cr * 0.55);
  const mix = (get, out, up) => { out.copy(get(I)); q1.copy(get(w0)).slerp(get(w1), wk); q2.copy(get(r0)).slerp(get(r1), rk); q1.slerp(q2, run); out.slerp(q1, up ? legs * 0.55 : legs); if (cr > 0.001) out.slerp(get(K), cr * (up ? 0.45 : 1 - legs * 0.35)); return out; };
  mix(f => f.r, m.hip.quaternion); const y = f => f.t[1]; let h = y(I) + ((y(w0) + (y(w1) - y(w0)) * wk) * (1 - run) + (y(r0) + (y(r1) - y(r0)) * rk) * run - y(I)) * legs; h += (y(K) - h) * cr * (1 - legs * 0.35); m.hip.position.set(m.hipRest.x, h, m.hipRest.z);
  for (let i = 0; i < B.length; i++) mix(f => f.q[i], B[i].quaternion, i > 0 && i < 14);
  const b = m.bones, br = Math.sin(t * 1.5 + e.seed), aim = e.aim, low = 1 - aim, lk = e.look || 0;
  // Spine: lean into a run, blade the body when aiming, breathe, rock back when hit.
  const lean = run * mv * 0.10 * Math.cos(e.gait || 0) * (e.backward ? -0.6 : 1) + aim * 0.07 + cr * 0.05 - (e.hit ? 0 : e.flinch * 0.22), tw = -aim * (m.arm && m.arm !== 'pistol' ? 0.55 : 0.30) + lk * 0.15 * low; for (const s of ['Spine', 'Spine1', 'Spine2']) { q1.setFromAxisAngle(Z, lean / 3 + (s === 'Spine2' ? br * 0.008 : 0)); q2.setFromAxisAngle(X, tw / 3); b['Bip01_' + s].quaternion.multiply(q2).multiply(q1); }
  // A bad leg: the hip drops as it takes the weight. A hit in the legs folds the knees for a moment.
  if (e.limp) { const s = Math.sin(e.phase) * e.limpSide; m.hip.position.y -= e.limp * mv * 0.045 * Math.max(0, s); } if (e.flinch && e.hit?.part === 'legs') m.hip.position.y -= 0.09 * Math.sin(cl(e.flinch) * Math.PI);
  m.root.updateMatrixWorld(true); wq(m.root, qA); const F = v1.set(0, 0, 1).applyQuaternion(qA).clone(), Rt = V3(-1, 0, 0).applyQuaternion(qA), up = V3(0, 1, 0);
  // Side-steps and backward steps: the hips turn to where the feet are going and the spine brings the chest back round to the gun.
  const hipTurn = cl(e.gait || 0, -1.2, 1.2) * mv; if (Math.abs(hipTurn) > 0.01) { setWorldQ(m.hip, q3.setFromAxisAngle(up, hipTurn).multiply(wq(m.hip, QT()))); for (const s of ['Spine', 'Spine1', 'Spine2']) { const o = b['Bip01_' + s]; o.updateWorldMatrix(true, false); setWorldQ(o, q3.setFromAxisAngle(up, -hipTurn / 3).multiply(wq(o, QT()))); } m.root.updateMatrixWorld(true); }
  // Struck: the chest goes the way the round was going.
  if (e.flinch > 0.02 && e.hit && !m.own) { const k = Math.min(1, e.flinch) ** 1.5 * (e.hit.part === 'head' ? 0.5 : e.hit.part === 'legs' ? 0.16 : 0.34), ax = V3(e.hit.z, 0, -e.hit.x); if (ax.lengthSq() > 0.1) { ax.normalize(); for (const s of ['Spine', 'Spine1', 'Spine2']) { const o = b['Bip01_' + s]; o.updateWorldMatrix(true, false); setWorldQ(o, q3.setFromAxisAngle(ax, k / 3).multiply(wq(o, QT()))); } m.root.updateMatrixWorld(true); } }
  const hd = wp(b.Bip01_Head, V3()), ch = wp(b.Bip01_Spine2, V3());
  // Head keeps level and looks along the gun, or about.
  { const hy = lk * 0.8 * low, d = V3().copy(F).multiplyScalar(Math.cos(hy)).addScaledVector(Rt, -Math.sin(hy)); d.y = Math.sin(e.pitch || 0) * aim - 0.05; d.normalize(); const x = V3().copy(up).addScaledVector(d, -d.y).normalize(); basis(x, d, qB); q1.setFromAxisAngle(d, 0.10 * aim); qB.premultiply(q1); wq(b.Bip01_Head, q2); q2.slerp(qB, 0.85); setWorldQ(b.Bip01_Neck, wq(b.Bip01_Neck, q3).slerp(qB, 0.4)); b.Bip01_Head.updateWorldMatrix(false, false); setWorldQ(b.Bip01_Head, q2); wp(b.Bip01_Head, hd); }
  // A boot to the chest, and going down on one hip.
  if (e.boot > 0.01) { const k = e.boot, h = wp(b.Bip01_R_Thigh, V3()); reach(b.Bip01_R_Thigh, b.Bip01_R_Calf, b.Bip01_R_Foot, V3().copy(wp(b.Bip01_R_Foot, V3())).lerp(V3().copy(h).addScaledVector(F, m.own ? 0.92 : 0.80).addScaledVector(up, m.own ? 0.36 : 0.30), k), V3().copy(up).addScaledVector(F, 0.6), QT().setFromAxisAngle(Rt, k * 1.15).multiply(wq(b.Bip01_R_Foot, QT()))); }
  if (e.skid > 0.01) { const k = e.skid, h = wp(b.Bip01_Pelvis, V3()); for (const [s, f, y, sd] of [['L', 0.86, -0.20, -0.10], ['R', 0.40, -0.22, 0.16]]) reach(b[`Bip01_${s}_Thigh`], b[`Bip01_${s}_Calf`], b[`Bip01_${s}_Foot`], V3().copy(wp(b[`Bip01_${s}_Foot`], V3())).lerp(V3().copy(h).addScaledVector(F, f).addScaledVector(up, y).addScaledVector(Rt, sd), k), V3().copy(up).addScaledVector(Rt, s === 'L' ? -0.2 : 0.7), wq(b[`Bip01_${s}_Foot`], QT())); }
  if (m.bare) return;
  // The pistol: up at the eye line when aiming, tucked at the chest and pointing down otherwise.
  const p = (e.pitch || 0) * aim - low * (0.62 - run * mv * 0.25) + br * 0.008, yw = low * 0.28 + Math.sin(t * 0.7 + e.seed) * 0.05 * low - e.flinch * 0.25, dir = V3().copy(F).multiplyScalar(Math.cos(p) * Math.cos(yw)).addScaledVector(Rt, -Math.cos(p) * Math.sin(yw)); dir.y = Math.sin(p); dir.normalize();
  const ld = e.load > 0 && e.K?.load ? 1 - e.load / e.K.load : -1, tilt = ld >= 0 ? sm(0, 0.12, ld) * (1 - sm(0.86, 1, ld)) : 0, call = e.call > 0 ? Math.min(1, e.call * 5, (2 - e.call) * 4) : 0, sw = e.bash > 0 ? Math.sin(Math.PI * Math.pow(1 - e.bash, 0.7)) : 0; if (tilt) { dir.y += tilt * 0.42; dir.addScaledVector(Rt, -tilt * 0.25).normalize(); } const sh = e.shove > 0 ? Math.sin(Math.PI * Math.pow(1 - e.shove, 0.65)) : 0, jb = e.fistL || 0; if (sh) { dir.y += sh * 0.7; dir.addScaledVector(Rt, sh * 0.5).normalize(); } if (sw) { dir.y += sw * 1.1; dir.addScaledVector(Rt, -sw * 0.5).normalize(); }
  const L = m.arm !== 'pistol', rifle = m.arm === 'rifle', g = V3().copy(hd), g2 = V3().copy(ch); if (!L) { g.addScaledVector(F, 0.47).addScaledVector(Rt, 0.045); g.y += 0.028 + Math.sin(e.pitch || 0) * 0.42; g2.addScaledVector(F, 0.36).addScaledVector(Rt, 0.07); g2.y += -0.03; }
  else { g.addScaledVector(F, rifle ? 0.245 : 0.25).addScaledVector(Rt, rifle ? 0.085 : 0.12); g.y += (rifle ? -0.028 : -0.115) + Math.sin(e.pitch || 0) * 0.24; g2.addScaledVector(F, 0.27).addScaledVector(Rt, 0.12); g2.y += -0.10; } g.lerp(g2, low); g.y += Math.sin(e.phase * 2) * 0.012 * mv; g.addScaledVector(F, -(e.kick || 0) * (m.arm === 'shotgun' ? 0.07 : 0.045)); if (e.kick) dir.y += e.kick * (m.arm === 'shotgun' ? 0.2 : 0.12), dir.normalize(); if (e.rise) dir.y += e.rise * 1.2, dir.normalize(); if (tilt) { g.addScaledVector(F, -0.10 * tilt); g.y -= 0.12 * tilt; } if (sw) { g.addScaledVector(F, 0.20 * sw); g.y += 0.10 * sw; } if (sh) { g.addScaledVector(F, 0.16 * sh); g.y -= 0.12 * sh; } if (m.arm === 'knife') { g.copy(ch).addScaledVector(F, 0.34).addScaledVector(Rt, 0.17); g.y += -0.06; const c = e.blade || 0; g.addScaledVector(F, 0.22 * c).addScaledVector(Rt, -0.2 * c); g.y += 0.16 * c; dir.copy(F).addScaledVector(up, 0.35 - 0.3 * c).addScaledVector(Rt, -0.25).normalize(); }
  basis(dir, up, qB); m.gun.position.copy(g); m.root.worldToLocal(m.gun.position); m.gun.quaternion.copy(q1.copy(qA).invert()).multiply(qB); m.gun.updateMatrixWorld(true);
  for (const [s, G, hx, hyy, pole] of [['R', GRIP_R, HX_R, HY_R, V3().copy(Rt).multiplyScalar(0.55).addScaledVector(up, -1)], ['L', ...(L ? [rifle ? FORE_R : FORE_S, HX_F, HY_F] : [GRIP_L, HX_L, HY_L]), V3().copy(Rt).multiplyScalar(-0.6).addScaledVector(up, -1)]]) { const w = V3().copy(G).applyQuaternion(qB).add(g); if (s === 'L') { if (tilt) { const k = sm(0.1, 0.28, ld) * (1 - sm(0.42, 0.56, ld)); w.lerp(wp(b.Bip01_Pelvis, V3()).addScaledVector(Rt, -0.2).addScaledVector(F, 0.12).addScaledVector(up, 0.06), k); } if (sh) w.lerp(V3().copy(ch).addScaledVector(F, 0.56).addScaledVector(Rt, -0.12).addScaledVector(up, 0.06), sh); if (m.arm === 'knife') w.copy(ch).addScaledVector(F, 0.30).addScaledVector(Rt, -0.16).addScaledVector(up, 0.08); if (jb) w.lerp(V3().copy(hd).addScaledVector(F, 0.62).addScaledVector(Rt, -0.02).addScaledVector(up, -0.10), jb); if (call) w.lerp(V3().copy(hd).addScaledVector(Rt, -0.17).addScaledVector(F, 0.13).addScaledVector(up, -0.17), call); } const hq = basis(V3().copy(hx).applyQuaternion(qB), V3().copy(hyy).applyQuaternion(qB), QT()); reach(b[`Bip01_${s}_UpperArm`], b[`Bip01_${s}_Forearm`], b[`Bip01_${s}_Hand`], w, pole, hq, 0.55);
    CURL[s].forEach((c, f) => c.forEach((an, k) => { const o = b[`Bip01_${s}_Finger${f}${k || ''}`]; if (o) o.quaternion.copy(m.rest[o.name]).multiply(q1.setFromAxisAngle(Z, an * (f ? 1 : s === 'R' ? 1 : 1))); })); }
}

// Your own body seen from outside carries all three weapons; only the one in hand shows.
export function armMe(m) {
  const u = m.u, P = m.gun.parts, mg = P.gun_pistol.material, md = P.lamp_body.material, S = o => lit(new THREE.MeshStandardMaterial(o), 'body', u), wrap = g => { g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; m.skins.push(o); } }); m.root.add(g); return g; };
  const shot = wrap(firearm('shotgun', { gun: mg, steel: lit(gunSteel(), 'body', u), dark: md, glass: md })), knife = new THREE.Group(), bm = S({ ...A.blade, metalness: 1, roughness: 1 }), rm = S({ color: 0x100f0e, roughness: 0.8 }); for (const [n, q] of [['knife_blade', bm], ['knife_guard', md], ['knife_handle', rm], ['knife_pommel', md]]) { const f = A.fp[n], o = new THREE.Mesh(f.geometry, q); o.position.copy(f.position); o.quaternion.copy(f.quaternion); o.scale.copy(f.scale); o.castShadow = o.receiveShadow = true; o.layers.enable(1); knife.add(o); } wrap(knife);
  const tube = suppressor(md); m.gun.add(tube); m.skins.push(tube); tube.visible = false;
  const kit = { gun: [m.gun, 'pistol', V3(...MUZZLE), m.lampAt], shot: [shot, 'shotgun', V3(...LONG.shotgun.muzzle), V3(...LONG.shotgun.lamp)], knife: [knife, 'knife', V3(0.16, 0, 0), m.lampAt] };
  m.wield = (w, can) => { for (const k in kit) kit[k][0].visible = k === w; [m.gun, m.arm, m.muzzle, m.lampAt] = kit[w]; tube.visible = can; }; m.ray.visible = m.lamp.visible = false; return m;
}

// ---------- the hostage ----------
export function buildCaptive() {
  const T = A.tex_c, root = new THREE.Group(), rig = cloneRig(A.man_c), u = bodyLight(), skins = [], bones = {}, mats = {}; root.add(rig); for (const n of ['body', 'head', 'kit']) mats[n] = lit(new THREE.MeshStandardMaterial({ ...T[n], roughness: n === 'kit' ? 0.5 : 1 }), 'body', u);
  rig.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) bones[o.name] = o; if (o.isSkinnedMesh) { o.material = mats[o.material.name] || mats.body; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.layers.enable(1); skins.push(o); } });
  const m = { root, rig, bones, gun: new THREE.Group(), lamp: new THREE.Object3D(), ray: new THREE.Object3D(), u, skins, mats, muzzle: V3(), arm: 'none', bare: true, rag: null, rest: {}, restW: {}, B: A.motion.bones.map(b => bones[bn(b)]), hip: bones.Bip01, own: false }; root.add(m.gun); root.updateMatrixWorld(true); for (const k in bones) { m.rest[k] = bones[k].quaternion.clone(); m.restW[k] = bones[k].getWorldQuaternion(QT()); } m.hipRest = m.hip.position.clone();
  // The rope: three turns round the chest and the pipe behind it.
  const hemp = lit(new THREE.MeshStandardMaterial({ color: 0x9c8458, roughness: 0.95, normalMap: A.cloth }), 'body', u); m.rope = new THREE.Group(); for (let i = 0; i < 4; i++) { const pts = []; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832; pts.push(V3(Math.sin(a) * (0.215 - (Math.cos(a) < 0 ? 0.13 * Math.cos(a) ** 2 : 0)), 0.36 + i * 0.022 + Math.cos(a) * (i % 2 ? 0.02 : -0.012), Math.cos(a) * 0.165 - 0.205)); } const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 0.0085, 7, true), hemp); o.castShadow = o.receiveShadow = true; o.layers.enable(1); skins.push(o); m.rope.add(o); } root.add(m.rope); restOf(m); return m;
}
// Sitting against the wall, knees up, hands behind the back.
function sit(m, e, t) {
  const b = m.bones; for (const k in m.rest) b[k].quaternion.copy(m.rest[k]); wq(m.root, qA); const back = 0.20 + Math.sin(t * 1.4) * 0.008; q1.setFromAxisAngle(X, -back); m.hip.quaternion.copy(q1).multiply(m.rest.Bip01); m.hip.position.set(0, 0.135, -0.235); m.root.updateMatrixWorld(true);
  const W = (x, y, z) => V3(x, y, z).applyQuaternion(qA).add(m.root.position), D = (x, y, z) => V3(x, y, z).applyQuaternion(qA), Q = (n, ax, a) => QT().copy(qA).multiply(q2.setFromAxisAngle(ax, a)).multiply(m.restW['Bip01_' + n]), droop = 0.38 + Math.sin(t * 0.5) * 0.07 - Math.abs(e.look || 0) * 0.5;
  for (const [n, a] of [['Spine', 0.10], ['Spine1', 0.12], ['Spine2', 0.10]]) setWorldQ(b['Bip01_' + n], q3.copy(qA).multiply(q1.setFromAxisAngle(X, a)).multiply(q2.copy(qA).invert()).multiply(wq(b['Bip01_' + n], QT())));
  const hq = QT().copy(qA).multiply(q1.setFromAxisAngle(Y, (e.look || 0) * 1.2)).multiply(q2.setFromAxisAngle(X, droop)).multiply(m.restW.Bip01_Head); setWorldQ(b.Bip01_Neck, wq(b.Bip01_Neck, QT()).slerp(hq, 0.4)); setWorldQ(b.Bip01_Head, hq);
  for (const [s, k] of [['L', 1], ['R', -1]]) { reach(b[`Bip01_${s}_Thigh`], b[`Bip01_${s}_Calf`], b[`Bip01_${s}_Foot`], W(k * 0.13, 0.085, 0.27 + (k > 0 ? 0.06 : 0)), D(k * 0.18, 1, 0.35), Q(s + '_Foot', Y, k * 0.15)); reach(b[`Bip01_${s}_UpperArm`], b[`Bip01_${s}_Forearm`], b[`Bip01_${s}_Hand`], W(k * 0.06, 0.20, -0.335), D(k, 0.1, -0.5), Q(s + '_Hand', Z, -k * 1.3)); }
}
export function poseCaptive(m, e, t) {
  if (m.rag) return; const down = e.state === 'tied' ? 1 : sm(0, 1, e.tie); m.rope.visible = e.state === 'tied' && !e.dead; if (down >= 1) { sit(m, e, t); return; } poseSoldier(m, e, t); if (down <= 0) return;
  const up = {}, h = m.hip.position.clone(); for (const k in m.bones) up[k] = m.bones[k].quaternion.clone(); sit(m, e, t); for (const k in m.bones) m.bones[k].quaternion.slerp(up[k], 1 - down); m.hip.position.lerp(h, 1 - down); m.root.updateMatrixWorld(true);
}

// ---------- the dog ----------
const DOG = { Pelvis: 'dog_Pelvis', Spine2: 'dog_Spine2', Head: 'dog_Head', L_Foot: 'dog_L_Finger0', R_Foot: 'dog_R_Toe0' };
export function buildDog() {
  const root = new THREE.Group(), rig = cloneRig(A.dog), u = bodyLight(), wind = { value: V3() }, mat = coatMat(A.tex_dog.dog, u, false, wind), fur = coatMat(A.tex_dog.dog, u, true, wind), skins = [], bones = {}; root.add(rig); let hide = null;
  rig.traverse(o => { if (/^(dog|Bip01)/.test(o.name)) bones[o.name] = o; if (o.isSkinnedMesh) { o.material = mat; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.layers.enable(1); skins.push(o); hide = o; } });
  const coat = new THREE.SkinnedMesh(A.coat, fur); coat.bind(hide.skeleton, hide.bindMatrix); coat.frustumCulled = false; coat.receiveShadow = true; coat.renderOrder = -1; hide.parent.add(coat); skins.push(coat);
  const m = { dog: true, root, rig, bones, wind, gun: new THREE.Group(), lamp: new THREE.Object3D(), ray: new THREE.Object3D(), u, skins, mats: { mat, fur }, muzzle: V3(), arm: 'none', bare: true, rag: null, rest: {}, restW: {}, hip: bones.Bip01 }; root.add(m.gun); root.updateMatrixWorld(true); for (const k in bones) { m.rest[k] = bones[k].quaternion.clone(); m.restW[k] = bones[k].getWorldQuaternion(QT()); } m.hipRest = m.hip.position.clone(); Object.assign(m, face(root, bones, u, skins)); for (const k in DOG) bones['Bip01_' + k] = bones[DOG[k]];
  restOf(m); return m;
}
const G1 = V3(), G2 = V3();
// Trot, or gallop when it is after you. Paws are planted while they carry weight; the legs reach for them.
export function poseDog(m, e, t) {
  const b = m.bones; for (const k in m.rest) b[k].quaternion.copy(m.rest[k]); const dead = e.dead ? sm(0, 1, e.deadT) : 0, pace = e.pace || 0, run = sm(2.6, 4.6, pace) * (1 - dead), mv = e.moving * (1 - dead), ph = e.phase, L = 2 * (0.34 + 0.5 * sm(1.5, 5, pace)), duty = 0.56 - 0.24 * run, amp = duty * L / 2 * mv, low = (e.crouch || 0) * 0.16 + dead * 0.05, hunt = e.state === 'combat' || e.state === 'investigate' ? 1 : 0, bt = Math.sin(cl(e.bite || 0) * Math.PI);
  m.root.updateMatrixWorld(true); wq(m.root, qA); const br = Math.sin(t * (hunt ? 7 : 3.2) + e.seed) * 0.004, bob = Math.sin(ph * 2) * 0.012 * mv * (1 - run) + Math.sin(ph) * 0.045 * run, pit = Math.cos(ph) * 0.13 * run - bt * 0.62; // it goes for your arm, front feet off the ground
  m.hip.position.set(m.hipRest.x, m.hipRest.y - low + bob + br - bt * 0.05, m.hipRest.z + bt * 0.16); const turnBone = (n, ax, a) => setWorldQ(b[n], QT().copy(qA).multiply(q1.setFromAxisAngle(ax, a)).multiply(q2.copy(qA).invert()).multiply(wq(b[n], q3)));
  m.root.updateMatrixWorld(true); turnBone('Bip01', X, pit); turnBone('dog_Spine1', X, Math.sin(ph + 0.6) * 0.16 * run); turnBone('dog_Spine2', X, Math.sin(ph + 0.6) * 0.10 * run); const sway = Math.sin(ph) * mv * (1 - run); turnBone('dog_Spine', Y, sway * 0.055); turnBone('dog_Spine2', Y, -sway * 0.07); turnBone('dog_Spine1', Z, sway * 0.045);
  // Head low and forward on the hunt, up and turning when it listens.
  const drop = hunt * 0.30 + run * 0.16 - bt * 0.10 + (e.state === 'suspicious' ? -0.12 : 0.05); const shake = bt * Math.sin(t * 34); turnBone('dog_Neck1', Y, shake * 0.16); turnBone('dog_Head', Z, shake * 0.22); const nod = Math.sin(ph * 2 + 0.8) * 0.035 * mv * (1 - run); turnBone('dog_Neck', X, nod); turnBone('dog_Neck', X, drop * 0.7); turnBone('dog_Neck1', X, drop * 0.5); turnBone('dog_Neck2', Y, (e.look || 0) * 0.5 * (1 - hunt)); turnBone('dog_Head', X, -drop * 0.95 - pit * 0.6 + br * 3); if (e.look && !hunt) turnBone('dog_Head', Y, e.look * 0.4); if (b.dog_Xtra_Mouth) turnBone('dog_Xtra_Mouth', X, 0.10 + hunt * 0.12 + bt * 0.5 + (hunt ? Math.max(0, Math.sin(t * 7 + e.seed)) * 0.08 : 0));
  // Ears flat when it means it, up and twitching when it does not. The tongue hangs out unless it is showing its teeth.
  const pin = Math.max(hunt * 0.55, run * 0.8, bt), tw = Math.max(0, Math.sin(t * 0.9 + e.seed * 3) - 0.93) * 6 * Math.sin(t * 31); for (const [n, k] of [['dog_Ear_L', 1], ['dog_Ear_R', -1]]) { turnBone(n, X, -1.25 * pin); turnBone(n, Z, -k * 0.45 * pin + (k > 0 ? tw * 0.25 : 0)); turnBone(n, Y, k * 0.25 * pin); }
  { const pant = Math.max(0, Math.sin(t * (hunt ? 15 : 9) + e.seed)); m.tongue.scale.set(1, 1, (hunt ? 0.80 : 1.0) + pant * 0.10 - bt * 0.2); m.wind.value.set(t * 9 + ph * 2, 0.05 + 0.22 * run + 0.10 * mv, 0); }
  for (const [i, n] of ['dog_Tail', 'dog_Tail1', 'dog_Tail2', 'dog_Tail3'].entries()) { turnBone(n, X, hunt * 0.22 + run * 0.12); turnBone(n, Y, Math.sin(t * 3.1 - i * 0.7 + e.seed) * 0.07 * (1 - hunt * 0.6)); }
  const W = (x, y, z) => G1.set(x, y, z).applyQuaternion(qA).add(m.root.position), F = G2.set(0, 0, 1).applyQuaternion(qA).clone(), Bk = F.clone().negate();
  // Trot: diagonal legs together. Gallop: hind pair, then front pair.
  for (const [s, k, front, trot, gal] of [['L', 1, 1, 0, 0.55], ['R', -1, 1, 0.5, 0.65], ['L', 1, 0, 0.5, 0], ['R', -1, 0, 0, 0.1]]) {
    const c = ((ph / 6.28319 + trot * (1 - run) + gal * run) % 1 + 1) % 1, st = c < duty, q = st ? c / duty : (c - duty) / (1 - duty), z = st ? 1 - 2 * q : -1 + 2 * sm(0, 1, q), lift = st ? 0 : Math.sin(q * Math.PI) * (0.05 + 0.09 * run) * mv, curl = st ? 0 : Math.sin(q * Math.PI) * mv, stretch = dead * (front ? 0.08 : -0.10);
    if (front) { const H = `dog_${s}_Hand`; reach(b[`dog_${s}_UpperArm`], b[`dog_${s}_Forearm`], b[H], W(k * 0.098, 0.12 + lift - low * dead + bt * 0.34, 0.264 + z * amp + stretch + bt * 0.30), Bk, QT().copy(qA).multiply(q1.setFromAxisAngle(X, curl * 1.1 + z * amp * 0.8)).multiply(m.restW[H])); }
    else { const H = `dog_${s}_Foot`; reach(b[`dog_${s}_Thigh`], b[`dog_${s}_Calf`], b[H], W(k * 0.09, 0.184 + lift * 0.9, -0.342 + z * amp + stretch), F, QT().copy(qA).multiply(q1.setFromAxisAngle(X, curl * 0.7 - z * amp * 0.5)).multiply(m.restW[H])); }
  }
  m.root.updateMatrixWorld(true);
}

// ---------- falling: a body of eighteen points held together by its bones ----------
const PT = ['Pelvis', 'Spine2', 'Neck', '*head', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot', 'L_Toe0', 'R_Toe0'], RAD = [0.11, 0.13, 0.08, 0.10, 0.075, 0.05, 0.04, 0.075, 0.05, 0.04, 0.10, 0.065, 0.05, 0.10, 0.065, 0.05, 0.03, 0.03], MASS = [3, 3, 1, 1.2, 1, 0.7, 0.5, 1, 0.7, 0.5, 2, 1.1, 0.8, 2, 1.1, 0.8, 0.4, 0.4];
// The dog falls by the same rules: its front legs are the arms. v: how fast it was still going.
const RAD4 = [0.095, 0.12, 0.08, 0.05, 0.07, 0.035, 0.025, 0.07, 0.035, 0.025, 0.075, 0.042, 0.03, 0.075, 0.042, 0.03, 0.02, 0.02], bone4 = (m, n) => m.bones[m.dog ? 'dog_' + (n === 'Neck' ? 'Neck1' : n) : 'Bip01_' + n];
export function startFall(m, dx, dz, part, world, v = { x: 0, z: 0 }) {
  m.root.updateMatrixWorld(true); const b = m.bones, P = PT.map(n => n === '*head' ? m.dog ? wp(b.dog_Head, V3()).add(V3(0, -0.055, 0.115).applyQuaternion(wq(b.dog_Head, q1).multiply(q2.copy(m.restW.dog_Head).invert()))) : wp(b.Bip01_Head, V3()).add(V3(0.13, 0.03, 0).applyQuaternion(wq(b.Bip01_Head, q1))) : wp(bone4(m, n), V3())), R = { P, O: P.map(p => p.clone()), t: 0, acc: 0, still: 0, world, q0: {}, links: [], part };
  for (const k in b) R.q0[k] = wq(b[k], QT()).clone(); R.P0 = P.map(p => p.clone()); const ln = (a, c, k = 1, min = 0) => R.links.push([a, c, P[a].distanceTo(P[c]), k, min]);
  for (const [a, c] of [[0, 10], [0, 13], [10, 13], [1, 2], [1, 4], [1, 7], [2, 4], [2, 7], [4, 7], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [13, 14], [14, 15], [12, 16], [15, 17]]) ln(a, c); for (const [a, c] of [[0, 1], [10, 4], [13, 7], [10, 7], [13, 4], [0, 2]]) ln(a, c, 0.45); for (const [a, c] of [[11, 16], [14, 17]]) ln(a, c, 0.5);
  for (const [a, c, f] of [[10, 12, 0.5], [13, 15, 0.5], [4, 6, 0.42], [7, 9, 0.42], [3, 1, 0.82], [3, 4, 0.75], [3, 7, 0.75], [11, 14, 0.55], [12, 15, 0.4], [6, 0, 0.35], [9, 0, 0.35], [11, 1, 0.45], [14, 1, 0.45], [5, 1, 0.8], [8, 1, 0.8]]) R.links.push([a, c, P[a].distanceTo(P[c]) * f, 1, 1]);
  R.tone = [[10, 12], [13, 15], [4, 6], [7, 9], [2, 11], [2, 14], [3, 0], [6, 9]].map(([a, c]) => [a, c, P[a].distanceTo(P[c])]);
  const l = Math.hypot(dx, dz) || 1, k = part === 'legs' ? 0.012 : 0.02; P.forEach((p, i) => { const w = part === 'head' ? (i === 3 ? 2.6 : i === 2 ? 1.4 : i < 10 ? 0.5 : 0.1) : part === 'legs' ? (i > 9 ? 1.4 : 0.3) : (i < 10 ? 1.1 : 0.15); R.O[i].x -= dx / l * k * w * 0.9; R.O[i].z -= dz / l * k * w * 0.9; R.O[i].y -= (Math.random() - 0.3) * 0.002; });
  const side = (Math.random() - 0.5) * 0.012; for (const i of [1, 2, 3, 4, 7]) { R.O[i].x -= dz / l * side; R.O[i].z += dx / l * side; } R.buckle = m.dog ? Math.random() < 0.5 ? 5 : 8 : Math.random() < 0.5 ? 11 : 14; m.rag = R; for (const o of R.O) { o.x -= v.x * 0.85 / 120; o.z -= v.z * 0.85 / 120; }
  if (m.dog) { v1.copy(P[10]).sub(P[13]).normalize(); const w = (Math.random() < 0.5 ? -1 : 1) * 0.011; for (const i of [0, 1, 2, 3]) R.O[i].addScaledVector(v1, -w); for (const i of [6, 9, 12, 15]) R.O[i].addScaledVector(v1, w * 0.5); }
  // No two men lie the same way: how far each knee and elbow stays bent, and how the feet end up, is drawn for every fall.
  const r = (a, c) => a + Math.random() * (c - a), D = (a, c) => P[a].distanceTo(P[c]), leg = D(10, 11) + D(11, 12), arm = D(4, 5) + D(5, 6), bent = Math.random() < 0.6; R.lie = [[10, 12, leg * (bent ? r(0.62, 0.86) : r(0.9, 0.99))], [13, 15, leg * (bent ? r(0.88, 0.99) : r(0.70, 0.98))], [4, 6, arm * r(0.55, 0.97)], [7, 9, arm * r(0.55, 0.97)], ...(m.dog ? [[12, 15, r(0.07, 0.26)], [6, 9, r(0.06, 0.24)], [11, 14, r(0.08, 0.18)]] : [[12, 15, r(0.22, 0.62)], [6, 9, r(0.45, 1.15)], [11, 14, r(0.2, 0.42)]])];
  const twist = r(-1, 1) * (part === 'head' ? 0.004 : 0.011); for (const [i, s] of [[4, 1], [5, 1], [7, -1], [8, -1]]) { R.O[i].x -= dx / l * twist * s; R.O[i].z -= dz / l * twist * s; } if (part === 'head') for (const i of [11, 14]) { R.O[i].x += dx / l * 0.004; R.O[i].z += dz / l * 0.004; }
  R.hand = {}; for (const k in b) if (/Finger/.test(k)) R.hand[k] = b[k].quaternion.clone();
  // The pistol leaves the hand and falls on its own.
  R.gun = { p: m.gun.getWorldPosition(V3()), q: m.gun.getWorldQuaternion(QT()), v: V3(dx / l * 0.7 + (Math.random() - 0.5), 0.9, dz / l * 0.7 + (Math.random() - 0.5)), w: V3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9), rest: false };
}
const tri = (P, a, b, c, out) => { v1.copy(P[b]).sub(P[a]).normalize(); v2.copy(P[c]).sub(P[a]); return basis(v1, v2.normalize(), out); };
export function fall(m, dt, onLand) {
  const R = m.rag, P = R.P, O = R.O, W = R.world, RD = m.dog ? RAD4 : RAD; if (R.still > 0.6 || R.t > 7) return; R.acc = Math.min(0.06, R.acc + dt); const h = 1 / 120; let steps = 0;
  while (R.acc >= h) {
    R.acc -= h; R.t += h; steps++; const tone = Math.max(0, 1 - R.t / (R.part === 'head' ? 0.12 : 0.42)), limp = R.t > 0.25 && R.t < 1.9 ? 0.030 : 0;
    for (let i = 0; i < 18; i++) { const p = P[i], o = O[i], d = 0.994, vx = (p.x - o.x) * d, vy = (p.y - o.y) * d, vz = (p.z - o.z) * d; o.copy(p); p.x += vx; p.y += vy - 9.8 * h * h; p.z += vz; }
    if (R.t < 0.3) { const k = P[R.buckle], hh = P[R.buckle - 1], f = P[R.buckle + 1]; v1.copy(k).sub(hh).add(k).sub(f); v1.y = 0; if (v1.lengthSq() > 1e-6) k.addScaledVector(v1.normalize(), 0.0007); }
    for (let it = 0; it < 9; it++) {
      for (const [a, c, L, k, min] of R.links) { v1.copy(P[c]).sub(P[a]); const d = v1.length() || 1e-6; if (min && d >= L) continue; const s = (d - L) / d * k, wa = 1 / MASS[a], wc = 1 / MASS[c], q = s / (wa + wc); P[a].addScaledVector(v1, q * wa); P[c].addScaledVector(v1, -q * wc); }
      if (tone) for (const [a, c, L] of R.tone) { v1.copy(P[c]).sub(P[a]); const d = v1.length() || 1e-6, q = (d - L) / d * 0.05 * tone; P[a].addScaledVector(v1, q * 0.5); P[c].addScaledVector(v1, -q * 0.5); }
      if (limp) for (const [a, c, L] of R.lie) { v1.copy(P[c]).sub(P[a]); const d = v1.length() || 1e-6, q = (d - L) / d * limp; P[a].addScaledVector(v1, q * 0.5); P[c].addScaledVector(v1, -q * 0.5); }
      // Knees and elbows only fold one way.
      if (!m.dog) tri(P, 13, 10, 1, q1); v3.set(0, 0, 1).applyQuaternion(q1); const fwd = v2.copy(v3).clone(); if (!m.dog) for (const [a, k, c, s] of [[10, 11, 12, 1], [13, 14, 15, 1], [4, 5, 6, -1], [7, 8, 9, -1]]) { v1.copy(P[a]).add(P[c]).multiplyScalar(0.5).sub(P[k]).negate(); const d = v1.dot(fwd) * s; if (d < 0) { P[k].addScaledVector(fwd, -d * s * 0.5); P[a].addScaledVector(fwd, d * s * 0.25); P[c].addScaledVector(fwd, d * s * 0.25); } }
      for (let i = 0; i < 18; i++) { const p = P[i], r = RD[i]; if (p.y < r) { p.y = r; const f = it ? 0.05 : 0.38; O[i].x += (p.x - O[i].x) * f; O[i].z += (p.z - O[i].z) * f; } if (it % 4 === 0) W.push3(p, r); }
    }
    if (!R.hit && P[0].y < (m.dog ? 0.2 : 0.28)) { R.hit = true; onLand?.(P[1]); }
    const g = R.gun; if (!g.rest) { g.v.y -= 9.8 * h; g.p.addScaledVector(g.v, h); W.push3(g.p, 0.06); q1.setFromAxisAngle(v1.copy(g.w).normalize(), g.w.length() * h); g.q.premultiply(q1); if (g.p.y < 0.03) { g.p.y = 0.03; g.v.y = -g.v.y * 0.25; g.v.x *= 0.45; g.v.z *= 0.45; g.w.multiplyScalar(0.4); if (Math.abs(g.v.y) < 0.35) { g.rest = true; } } }
  }
  if (!steps) return; let mv = 0; for (let i = 0; i < 18; i++) mv = Math.max(mv, P[i].distanceToSquared(O[i])); R.still = mv < 2.2e-7 ? R.still + dt : 0;
  // Bones follow the points.
  const b = m.bones, P0 = R.P0, delta = (a, c, e) => tri(P, a, c, e, QT()).multiply(tri(P0, a, c, e, q3).invert()), dP = delta(13, 10, 1), dC = delta(7, 4, 2), pre = m.dog ? 'dog_' : 'Bip01_', setQ = (n, d) => setWorldQ(b[pre + n], qB.copy(d).multiply(R.q0[pre + n]));
  const swing = (d, a, c) => { v1.copy(P0[c]).sub(P0[a]).normalize().applyQuaternion(d); v2.copy(P[c]).sub(P[a]).normalize(); return q3.setFromUnitVectors(v1, v2).clone().multiply(d); };
  m.hip.position.copy(m.hip.parent.worldToLocal(v1.copy(P[0]))); m.hip.quaternion.copy(wq(m.hip.parent, q1).invert()).multiply(qB.copy(dP).multiply(R.q0.Bip01)); m.hip.updateWorldMatrix(false, false); setQ('Pelvis', dP);
  setQ('Spine', dP.clone().slerp(dC, 0.33)); setQ('Spine1', dP.clone().slerp(dC, 0.66)); setQ('Spine2', dC); const dH = swing(dC, 2, 3); setQ('Neck', dC.clone().slerp(dH, m.dog ? 0.1 : 0.5)); if (m.dog) { setQ('Neck1', dC.clone().slerp(dH, 0.45)); setQ('Neck2', dC.clone().slerp(dH, 0.75)); } setQ('Head', dH);
  for (const [s, a] of [['L', 4], ['R', 7]]) { b[`${pre}${s}_Clavicle`].updateWorldMatrix(false, false); const d1 = swing(dC, a, a + 1), d2 = swing(d1, a + 1, a + 2); setQ(s + '_UpperArm', d1); setQ(s + '_Forearm', d2); setQ(s + '_Hand', d2); }
  for (const [s, a, t] of [['L', 10, 16], ['R', 13, 17]]) { const d1 = swing(dP, a, a + 1), d2 = swing(d1, a + 1, a + 2); setQ(s + '_Thigh', d1); setQ(s + '_Calf', d2); setQ(s + '_Foot', swing(d2, a + 2, t)); }
  if (m.dog) for (const [n, to] of [['Tail', 'Tail1'], ['Tail1', 'Tail2'], ['Tail2', 'Tail3'], ['Tail3', null]]) { // the tail drops to the floor
    const a = b['dog_' + n], c = b['dog_' + to]; a.updateWorldMatrix(true, false); wp(a, v1); if (c) { c.updateWorldMatrix(false, false); wp(c, v2); } else v2.copy(v1).addScaledVector(v4.set(0, -0.876, -0.482).applyQuaternion(wq(a, q3).multiply(q1.copy(m.restW.dog_Tail3).invert())), 0.12); const L = v2.distanceTo(v1), k = Math.min(1, R.t * 1.6); v3.copy(v2).sub(v1).normalize(); const y = v3.y + (cl((0.035 - v1.y) / L, -0.95, 0.95) - v3.y) * k, h = Math.sqrt(Math.max(0.02, 1 - y * y)) / (Math.hypot(v3.x, v3.z) || 1); v1.copy(v3); v3.set(v3.x * h, y, v3.z * h).normalize(); setWorldQ(a, qB.setFromUnitVectors(v1, v3).multiply(wq(a, q3))); }
  { const k = sm(0.1, 0.9, R.t) * 0.62; for (const n in R.hand) b[n].quaternion.copy(R.hand[n]).slerp(m.rest[n], k); } // the hands let go
  const g = R.gun; m.gun.position.copy(m.root.worldToLocal(v1.copy(g.p))); if (g.rest) { q1.setFromAxisAngle(X, Math.PI / 2); v1.set(1, 0, 0).applyQuaternion(g.q); q2.setFromAxisAngle(Y, Math.atan2(-v1.z, v1.x)).multiply(q1); g.q.slerp(q2, 0.35); g.p.y += (0.016 - g.p.y) * 0.3; } m.gun.quaternion.copy(wq(m.root, q1).invert()).multiply(g.q);
}
export function standUp(m) { m.rag = null; m.rise = 0; heal(m); m.main = null; m.pooled = false; m.out = m.gush = m.run = 0; if (m.dog) return; for (const k in m.bones) m.bones[k].quaternion.copy(m.rest[k]); m.hip.position.copy(m.hipRest); }

// ---------- the player's hands ----------
export function buildHands() {
  const g = new THREE.Group(), u = bodyLight(), F = A.fp, S = (o, k) => lit(new THREE.MeshStandardMaterial(o), 'view', u, k ? { kind: k } : undefined);
  const bladeGore = { value: 0 }; const skin = S({ ...A.skin, roughness: 1, vertexColors: true, color: new THREE.Color(0.62, 0.6, 0.6), normalScale: new THREE.Vector2(1, 1) }, 'skin'), steel = S({ ...A.gun, metalness: 1, roughness: 1, color: new THREE.Color(0.62, 0.63, 0.65), normalScale: new THREE.Vector2(1.2, 1.2) }), blade = lit(new THREE.MeshStandardMaterial({ ...A.blade, metalness: 1, roughness: 1 }), 'view', { ...u, uGore: bladeGore }, { smear: true }), cloth = S({ map: A.camo, vertexColors: true, roughness: 0.95, normalMap: A.weave, normalScale: new THREE.Vector2(0.8, 0.8) }, 'cloth'), black = S({ color: 0x141617, roughness: 0.48, metalness: 0.55 }), rubber = S({ color: 0x100f0e, roughness: 0.78, normalMap: A.cloth, normalScale: new THREE.Vector2(0.35, 0.35) }), brassy = S({ color: 0x4d4a42, roughness: 0.42, metalness: 0.9 });
  const lens = new THREE.MeshBasicMaterial({ color: 0x223033 }), parker = lit(gunSteel({ color: new THREE.Color(0.050, 0.053, 0.058), roughness: 0.42 }), 'view', u), poly = S({ color: 0x1a1b1b, roughness: 0.62, metalness: 0.05, normalMap: A.cloth, normalScale: new THREE.Vector2(0.18, 0.18) }), red = S({ color: 0x7d1410, roughness: 0.42 }), brass = S({ color: 0xc89a48, roughness: 0.26, metalness: 0.95 }),
    mat = n => /^sg_(pump|port)/.test(n) ? poly : /^sg/.test(n) ? parker : n === 'shell_hull' ? red : n === 'shell_brass' ? brass : /^gun/.test(n) ? steel : n === 'lamp_glass' ? lens : n === 'lamp_body' ? black : n === 'knife_blade' ? blade : n === 'knife_handle' ? rubber : brassy;
  const add = (p, n) => { const s = F[n], o = new THREE.Mesh(s.geometry, mat(n)); o.position.copy(s.position); o.quaternion.copy(s.quaternion); o.scale.copy(s.scale); o.frustumCulled = false; if (o.material !== lens) { o.layers.enable(1); o.castShadow = o.receiveShadow = true; } p.add(o); return o; };
  const turnG = () => { const o = new THREE.Group(); o.rotation.y = Math.PI / 2; g.add(o); return o; };
  const gun = turnG(), body = add(gun, 'gun_pistol'), slide = add(gun, 'gun_slide'), hammer = add(gun, 'gun_hammer'), trigger = add(gun, 'gun_trigger'); add(gun, 'lamp_body'); add(gun, 'lamp_glass');
  const mag = new THREE.Group(); gun.add(mag); const m0 = add(mag, 'gun_magazine_loaded'); m0.position.x += 0.10; const can = suppressor(black); can.visible = false; gun.add(can);
  const knife = turnG(); for (const n of ['knife_blade', 'knife_guard', 'knife_handle', 'knife_pommel']) add(knife, n);
  const flash = new THREE.Group(); flash.position.set(...MUZZLE); flash.rotation.y = -Math.PI / 2; gun.add(flash); const fm = new THREE.MeshBasicMaterial({ map: flashTex(), color: new THREE.Color(7, 6, 4.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), pl = (w, h, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fm); o.position.z = z; o.rotation.set(rx, ry, 0); flash.add(o); }; pl(0.17, 0.17, -0.02); pl(0.2, 0.07, -0.07, 0, 1.57); pl(0.07, 0.2, -0.07, 1.57); flash.visible = false;
  // The shotgun: the same right hand on the same grip, the left one round the fore-end.
  const big = turnG(), pump = new THREE.Group(), hold = new THREE.Group(), shell = new THREE.Group(); big.add(pump); pump.add(hold); hold.add(shell);
  for (const n of ['gun_grip', 'sg_body', 'sg_barrel', 'sg_bead', 'sg_port', 'sg_lift']) add(big, n); add(big, 'gun_trigger'); for (const n of ['lamp_body', 'lamp_glass']) { const o = add(big, n); o.position.x += LONG.shotgun.lamp[0] - LAMP[0]; o.position.y += LONG.shotgun.lamp[1] - LAMP[1]; } for (const n of ['sg_pump', 'sg_bars', 'sg_bolt']) add(pump, n); for (const n of ['shell_hull', 'shell_brass']) add(shell, n); shell.position.set(0.322, 0.046, 0.002); shell.visible = false; big.visible = false;
  const R = new Arm(skin, cloth, 1), L = new Arm(skin, cloth, -1); gun.add(R.root, L.root);
  const metals = [steel, blade, black, brassy, parker, brass]; return { R, L, group: g, u, bladeGore, gun, body, slide, hammer, trigger, mag, can, canX: can.position.x, knife, flash, lens, metals, all: [skin, steel, blade, cloth, black, rubber, brassy, parker, poly, red, brass], big, pump, hold, shell, parker, slide0: slide.position.clone(), sight: 0.0835 };
}
// An empty shotgun shell, for the ones that end up on the floor.
export const hullGeometry = () => { const P = [[0, -0.0325], [0.0112, -0.0325], [0.0112, -0.0308], [0.0104, -0.0303], [0.0104, -0.02], [0.01, -0.0198], [0.01, 0.028], [0.0088, 0.029], [0.0084, 0.02], [0.0084, -0.01]], g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), 14), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(p.getY(i) < -0.0199 ? [0.8, 0.58, 0.24] : [0.42, 0.05, 0.04], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
export { THREE };
