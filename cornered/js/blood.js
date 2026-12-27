// Blood: drops that fly and leave a mark where they land, splashes that run down walls, pools that creep outward,
// clothes that soak through, and the prints of anyone who walks through it.
import * as THREE from '../lib/three.module.min.js';
import { lit } from './light.js';

const R = Math.random, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = (...a) => a[(R() * a.length) | 0];
const POOL = [0, 1, 2], SMEAR = 3, SPLASH = [4, 5, 6, 7], CAST = [8, 9], RUNS = [10, 11], DROP = 12, DROPS = 13, BOOT = 14, SLAP = 15, UP = [0, 1, 0], POOLS = 26;
let sheet = null; const load = () => sheet ||= new THREE.TextureLoader().loadAsync('tex/blood.webp').then(t => { t.format = THREE.RedFormat; t.anisotropy = 4; return t; }).catch(e => { sheet = null; throw e; });
export const loadBlood = load;
// How much of it there is, by the setting.
const HOW = { full: 1, less: 0.35, off: 0 };

// One picture value says how early blood reaches a spot, so moving a single cut makes a mark spread, run or shrink with a clean edge.
function markMat(map, now) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); lit(m, 'vertex'); const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base(s, r); s.uniforms.uBl = { value: map }; s.uniforms.uNow = now;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; attribute vec4 aK; varying vec4 vB; varying vec4 vK; varying vec2 vQ; varying vec2 vC; varying vec4 vRot; varying vec3 vU; varying vec3 vV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vK = aK; vC = position.xy; { float c = cos(aB.z), n = sin(aB.z); vQ = vec2(c * vC.x + n * vC.y, c * vC.y - n * vC.x); vec3 su = (modelViewMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz, sv = (modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; vRot = vec4(c, n, length(su), length(sv)); vU = normalize(su); vV = normalize(sv); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBl; uniform float uNow; varying vec4 vB; varying vec4 vK; varying vec2 vQ; varying vec2 vC; varying vec4 vRot; varying vec3 vU; varying vec3 vV; float bT, bDry; vec2 bG;')
      .replace('#include <map_fragment>', `
      { float t = floor(vB.x + 0.5), col = mod(t, 4.0), row = floor(t / 4.0); vec2 q = clamp(vQ, -0.494, 0.494), uv = vec2((col + 0.5 + q.x) * 0.25, 1.0 - (row + 0.5 - q.y) * 0.25); float F = texture2D(uBl, uv).r, pl = step(t, 2.5), w = clamp(fwidth(F) * 0.7, mix(0.003, 0.009, pl), 0.14), tk = mix(0.24, 0.10, pl), a = smoothstep(vB.y - w, vB.y + w, F);
        if (a < 0.02 || max(abs(vQ.x), abs(vQ.y)) > 0.494 || vC.x < vK.x || vC.x > vK.y || vC.y < vK.z || vC.y > vK.w) discard;
        bT = smoothstep(vB.y, vB.y + tk, F); bDry = clamp((uNow - vB.w) / 110.0, 0.0, 1.0); float e = 0.0011, x1 = texture2D(uBl, uv + vec2(e, 0.0)).r, y1 = texture2D(uBl, uv + vec2(0.0, e)).r; bG = (vec2(smoothstep(vB.y, vB.y + tk, x1), smoothstep(vB.y, vB.y + tk, y1)) - bT) / (e * 4.0);
        vec3 fresh = mix(vec3(0.125, 0.0036, 0.0026), vec3(0.0215, 0.0007, 0.0006), bT), old = mix(vec3(0.060, 0.0062, 0.0036), vec3(0.0150, 0.0014, 0.0010), bT); diffuseColor = vec4(mix(fresh, old, bDry * (1.0 - 0.45 * bT)), a * mix(0.90, 0.992, bT)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.26, 0.10, bT), mix(0.60, 0.22, bT), bDry);')
      // The film is thin, but its rim stands up and catches the light.
      .replace('#include <normal_fragment_maps>', '{ vec2 g = vec2(vRot.x * bG.x - vRot.y * bG.y, vRot.y * bG.x + vRot.x * bG.y) / vRot.zw * 0.0052; normal = normalize(normal - vU * clamp(g.x, -0.8, 0.8) - vV * clamp(g.y, -0.8, 0.8)); }');
  };
  m.customProgramCacheKey = (k => () => 'blood-' + k())(m.customProgramCacheKey.bind(m)); return m;
}

export class Blood {
  // lightAt(x, y, z, n): the light on a spot. puff(p, v, size, life): a breath of red mist.
  constructor(scene, world, map, o) {
    this.W = world; this.o = o; this.now = { value: 0 }; this.level = 1; this.small = o.quality === 'low'; const N = this.N = this.small ? 190 : 330, D = this.D = this.small ? 90 : 230;
    const lamped = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aLight', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(0.1), 3)); for (const a of ['aDir', 'aFr']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); q.receiveShadow = true; scene.add(q); return q; };
    const g = new THREE.PlaneGeometry(1, 1); for (const a of ['aB', 'aK']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)); this.marks = lamped(g, markMat(map, this.now), N); this.marks.renderOrder = 3;
    this.drops = lamped(new THREE.IcosahedronGeometry(1, 1), lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.050, 0.0016, 0.0012), roughness: 0.22 }), 'vertex'), D); this.meshes = [this.marks, this.drops]; this.clear();
  }
  clear() { this.live = []; this.grow = []; this.later = []; this.pools = []; this.feet = new Map(); this.lights = new Map(); this.n = 0; this.np = 0; this.now.value = 0; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (const q of this.meshes) { for (let i = 0; i < q.count; i++) q.setMatrixAt(i, z); q.instanceMatrix.needsUpdate = true; } this.marks.visible = this.drops.visible = false; }
  set amount(v) { this.level = HOW[v] ?? 1; if (!this.level) this.clear(); }

  light(x, y, z, n) { const k = `${(x * 2.5) | 0},${(y * 2.5) | 0},${(z * 2.5) | 0},${n}`; let l = this.lights.get(k); if (!l) { if (this.lights.size > 500) this.lights.clear(); this.lights.set(k, l = this.o.lightAt(x, y, z, n)); } return l; }
  shine(q, k, l) { const a = q.geometry.attributes; a.aLight.setXYZ(k, ...l.c); a.aDir.setXYZ(k, ...l.d); a.aFr.setXYZ(k, ...l.fr); a.aLight.needsUpdate = a.aDir.needsUpdate = a.aFr.needsUpdate = true; }
  solid(x, y, z) { return this.W.at(x, z) || this.W.props.some(p => !p.thin && x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1 && z > p.z0 && z < p.z1); }

  // Puts a mark on a surface. sx, sy: its size in metres. cut: 0.5 is all of it, 1 is none. a: turned by. It never hangs over an edge.
  mark(tile, x, y, z, n, sx, sy = sx, a = 0, cut = 0.5, pool = false) {
    const k = pool ? this.np++ % POOLS : POOLS + this.n++ % (this.N - POOLS), flat = Math.abs(n[1]) > 0.5, U = flat ? [1, 0, 0] : [n[2], 0, -n[0]], V = flat ? [0, 0, -1] : [0, 1, 0], c = [-0.5, 0.5, -0.5, 0.5];
    const probe = (d, s, h) => { // how far along d the surface goes on, up to h
      const st = 0.08; if (h < 0.09) return h; let gone = false; for (let q = st; q < h + st; q += st) { const t = Math.min(q, h), px = x + d[0] * s * t, py = y + d[1] * s * t, pz = z + d[2] * s * t;
        if (flat) { if (y > 0.1) { if (!this.solid(px, py - 0.05, pz)) return q - st; } else if (this.W.at(px, pz)) gone = true; else if (gone) return q - st; }
        else if (py < 0.004 || py > 2.98 || !this.solid(px - n[0] * 0.05, py, pz - n[2] * 0.05) || this.solid(px + n[0] * 0.05, py, pz + n[2] * 0.05)) return q - st; } return h; };
    c[0] = -probe(U, -1, sx / 2) / sx; c[1] = probe(U, 1, sx / 2) / sx; c[2] = -probe(V, -1, sy / 2) / sy; c[3] = probe(V, 1, sy / 2) / sy;
    const M = this.M ||= new THREE.Matrix4(), up = 0.004 + (k % 7) * 0.0004; M.set(U[0] * sx, V[0] * sy, n[0], x + n[0] * up, U[1] * sx, V[1] * sy, n[1], y + n[1] * up, U[2] * sx, V[2] * sy, n[2], z + n[2] * up, 0, 0, 0, 1); this.marks.setMatrixAt(k, M); this.marks.instanceMatrix.needsUpdate = true;
    const g = this.marks.geometry.attributes; g.aB.setXYZW(k, tile, cut, a, this.now.value); g.aK.setXYZW(k, ...c); g.aB.needsUpdate = g.aK.needsUpdate = true; this.shine(this.marks, k, this.light(x, y, z, n)); this.marks.visible = true; return k;
  }
  // Lets a mark spread from cut a to cut b over s seconds, fast first.
  spread(k, a, b, s, wait = 0) { this.grow = this.grow.filter(q => q.k !== k); this.grow.push({ k, a, b, s, t: -wait }); }

  // Drops thrown from p along d: n of them, at up to v metres a second, spreading by w.
  throw(p, d, n, v, w, size = 1, up = 0.25) {
    n = Math.round(n * this.level * (this.small ? 0.5 : 1)); if (!n) return; const L = this.light(p.x, p.y, p.z, UP);
    for (let i = 0; i < n; i++) { const s = (0.0022 + 0.0058 * R() ** 2.8) * size, q = v * (0.25 + 0.85 * R()); this.live.push({ x: p.x + (R() - 0.5) * 0.05, y: p.y + (R() - 0.5) * 0.05, z: p.z + (R() - 0.5) * 0.05, vx: (d.x + (R() - 0.5) * w * 2) * q, vy: (d.y + up + (R() - 0.5) * w * 2) * q, vz: (d.z + (R() - 0.5) * w * 2) * q, s, L, t: 0 }); }
    while (this.live.length > this.D) this.live.shift(); this.drops.visible = true;
  }

  // Someone is hit at p by something going along d. kill: he will not get up. hard: how hard, 1 for a pistol. head: it was the head.
  hit(p, d, { kill = false, hard = 1, head = false, blade = false } = {}) {
    if (!this.level) return; const k = this.level, back = { x: -d.x, y: 0.1, z: -d.z }, out = { x: p.x + d.x * 0.24, y: p.y, z: p.z + d.z * 0.24 }, fx = this.o.puff;
    this.throw(p, back, kill ? 30 : 12, kill ? 3.0 : 2.3, 0.6, 1.05); for (let i = 0; i < (kill && k === 1 ? 4 : 2); i++) fx(p, [back.x * (0.3 + R() * 1.1) + (R() - 0.5) * 0.7, 0.1 + (R() - 0.3) * 0.7, back.z * (0.3 + R() * 1.1) + (R() - 0.5) * 0.7], (kill ? 0.24 : 0.15) * (0.7 + R() * 0.7), 0.26 + R() * 0.24);
    if (blade) { this.throw(p, { x: -d.z, y: 0.2, z: d.x }, kill ? 26 : 12, 2.4, 0.5, 1.15); }
    else { this.throw(out, d, kill ? (head ? 74 : 58) : 20, kill ? 5.4 : 3.8, head ? 0.42 : 0.30, kill ? 1.25 : 0.95, 0.1); const m = kill ? head ? 7 : 5 : 2; for (let i = 0; i < m * (k < 1 ? 0.5 : 1); i++) fx(out, [d.x * (0.8 + R() * 2.2) + (R() - 0.5) * 0.5, 0.15 + (R() - 0.4) * 0.7, d.z * (0.8 + R() * 2.2) + (R() - 0.5) * 0.5], (kill ? 0.40 : 0.22) * (0.7 + R() * 0.7) * (head ? 1.2 : 1), 0.34 + R() * 0.40); }
    // The wall behind him.
    const w = blade ? { hit: false } : this.W.ray(out, d, kill ? 3.4 : 2.4), big = (kill ? 1 : 0.55) * (0.75 + 0.25 * hard) * (k < 1 ? 0.6 : 1);
    if (w.hit && !w.door && w.mat !== 'floor' && Math.abs(w.n[1]) < 0.5) this.later.push({ t: w.t * 0.035, f: () => { const x = out.x + d.x * w.t, y = out.y + d.y * w.t, z = out.z + d.z * w.t, s = big * (1.45 + 0.34 * w.t) * (0.85 + R() * 0.35); this.mark(pick(...SPLASH), x, y, z, w.n, s, s, R() * 6.3); if (!kill || k < 1) return;
      const U = [w.n[2], -w.n[0]], e = (R() - 0.5) * 0.35; this.mark(pick(...SPLASH), x + U[0] * e, y - 0.05 - R() * 0.25, z + U[1] * e, w.n, s * 0.62, s * 0.62, R() * 6.3); for (const [dx, h] of [[0, 1], [(R() - 0.5) * 0.24, 0.7]]) { const H = Math.min(1.25, y) * h * (0.8 + R() * 0.4), q = this.mark(pick(...RUNS), x + U[0] * dx, y - H * 0.47 + 0.02, z + U[1] * dx, w.n, 0.30 + R() * 0.16, H, 0, 0.985); this.spread(q, 0.985, 0.52, 7 + R() * 6, 0.25); } } });
    // And the floor, thrown out in the same direction.
    const l = Math.hypot(d.x, d.z) || 1, dx = d.x / l, dz = d.z / l, a = Math.atan2(-dz, dx), s = (kill ? 2.15 : 0.95) * (k < 1 ? 0.6 : 1) * (0.85 + R() * 0.3), t = 0.12 + s * 0.33, x = p.x + dx * t, z = p.z + dz * t; if (!blade && (kill || R() < 0.8)) this.later.push({ t: 0.16, f: () => { if (!this.W.at(x, z)) this.mark(pick(...CAST), x, 0.001, z, UP, s, s, a); if (kill && k === 1) { const q = s * 0.62, u = 0.05 + q * 0.33, b = a + (R() - 0.5) * 1.3, ex = p.x + Math.cos(b) * u, ez = p.z - Math.sin(b) * u; if (!this.W.at(ex, ez)) this.mark(pick(...CAST), ex, 0.001, ez, UP, q, q, b); } } });
  }
  // A pool under him. size: across, in metres.
  pool(x, z, size, wait = 0, time = 13) {
    if (!this.level) return null; const s = size * (this.level < 1 ? 0.55 : 1), y = this.W.ground({ x, y: 1.2, z }, 0), k = this.mark(pick(...POOL), x, y + 0.001, z, UP, s, s, R() * 6.3, 0.985, true); this.spread(k, 0.985, 0.505, time, wait); const q = { x, z, y, r: s * 0.30, k, t: -wait, time }; this.pools.push(q); if (this.pools.length > POOLS) this.pools.shift(); return q;
  }
  slap(x, z, s) { if (!this.level) return; const y = this.W.ground({ x, y: 1.2, z }, 0); this.mark(SLAP, x, y + 0.001, z, UP, s, s, R() * 6.3); this.throw({ x, y: y + 0.08, z }, { x: 0, y: 0.6, z: 0 }, 14, 1.5, 0.9, 1); }
  drip(x, z, s = 0.09) { if (!this.level) return; const y = this.W.ground({ x, y: 1.0, z }, 0); this.mark(s > 0.14 ? DROPS : DROP, x, y + 0.001, z, UP, s, s, R() * 6.3); }

  // Prints: somebody who has stood in it leaves it behind for a few steps. side: 1 left, -1 right.
  step(id, x, z, yaw, side) {
    if (!this.level) return; let f = this.feet.get(id); if (!f) this.feet.set(id, f = { wet: 0 }); const sx = x + Math.cos(yaw) * -0.10 * side, sz = z + Math.sin(yaw) * 0.10 * side;
    if (this.pools.some(q => q.t > 1.5 && Math.hypot(q.x - sx, q.z - sz) < q.r * Math.min(1, 0.5 + q.t / q.time * 0.6))) { f.wet = 1; return; }
    if (f.wet > 0.06) { this.mark(BOOT, sx, 0.001, sz, UP, 0.34, 0.34, yaw, 0.5 + (1 - f.wet) * 0.30); f.wet *= 0.80; }
  }

  update(dt) {
    if (!this.level) return; this.now.value += dt; const q = this.later; if (q.length) { this.later = []; for (const a of q) (a.t -= dt) > 0 ? this.later.push(a) : a.f(); } for (const p of this.pools) p.t += dt;
    if (this.grow.length) { const b = this.marks.geometry.attributes.aB; for (const g of this.grow) { g.t += dt; if (g.t < 0) continue; const u = Math.min(1, g.t / g.s); b.setY(g.k, g.a + (g.b - g.a) * (1 - (1 - u) ** 2.4)); } b.needsUpdate = true; this.grow = this.grow.filter(g => g.t < g.s); }
    if (!this.live.length) { this.drops.visible = false; return; }
    const M = this.M2 ||= new THREE.Matrix4(), Q = this.Q ||= new THREE.Quaternion(), v = this.v ||= V3(), P = this.P ||= V3(), S = this.S ||= V3(), Z = this.Z ||= V3(0, 0, 1); let left = this.small ? 3 : 7;
    this.live = this.live.filter(b => { b.t += dt; const drag = Math.exp(-dt * 0.9); b.vx *= drag; b.vz *= drag; b.vy = b.vy * drag - 9.8 * dt; const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt;
      if (this.W.at(nx, nz)) { if (left > 0 && b.s > 0.0032 && R() < 0.6) { const l = Math.hypot(b.vx, b.vy, b.vz) || 1, h = this.W.ray(b, { x: b.vx / l, y: b.vy / l, z: b.vz / l }, 0.6, true); if (h.hit && h.n && Math.abs(h.n[1]) < 0.5) { left--; const s = b.s * (12 + R() * 11); this.mark(DROP, b.x + b.vx / l * h.t, b.y + b.vy / l * h.t, b.z + b.vz / l * h.t, h.n, s * 0.9, s * 1.25, R() * 6.3); } } return false; }
      const f = b.vy < 0 && ny < 1.6 ? this.W.ground({ x: nx, y: b.y + 0.05, z: nz }, 0) : 0; if (ny <= f) { if (left > 0 && b.s > 0.0026 && R() < 0.62) { left--; const c = R() < 0.22, s = c ? 0.14 + b.s * 28 : b.s * (12 + R() * 12); this.mark(c ? DROPS : DROP, nx, f + 0.001, nz, UP, s, s, R() * 6.3); } return false; }
      b.x = nx; b.y = ny; b.z = nz; return b.t < 3; });
    for (let i = 0; i < this.D; i++) { const b = this.live[i]; if (!b) { M.makeScale(0, 0, 0); this.drops.setMatrixAt(i, M); continue; } const w = Math.hypot(b.vx, b.vy, b.vz), e = Math.min(9, 1 + w * 1.5), near = this.eye ? cl((Math.hypot(b.x - this.eye.x, b.y - this.eye.y, b.z - this.eye.z) - 0.35) / 0.7) : 1; Q.setFromUnitVectors(Z, v.set(b.vx, b.vy, b.vz).multiplyScalar(1 / (w || 1))); M.compose(P.set(b.x, b.y, b.z), Q, S.set(b.s / Math.cbrt(e) * near, b.s / Math.cbrt(e) * near, b.s * e * 0.8 * near)); this.drops.setMatrixAt(i, M); this.shine(this.drops, i, b.L); }
    this.drops.instanceMatrix.needsUpdate = true;
  }
}

// ---------- wounds: they are kept where they are on the body at rest, so the stain moves with the cloth ----------
const PARTS = [['Head', null, 0.105, 0.09], ['Neck', 'Head', 0.06], ['Spine2', 'Neck', 0.135], ['Spine1', 'Spine2', 0.13], ['Pelvis', 'Spine1', 0.13], ['L_UpperArm', 'L_Forearm', 0.048], ['R_UpperArm', 'R_Forearm', 0.048], ['L_Forearm', 'L_Hand', 0.038], ['R_Forearm', 'R_Hand', 0.038], ['L_Thigh', 'L_Calf', 0.075], ['R_Thigh', 'R_Calf', 0.075], ['L_Calf', 'L_Foot', 0.052], ['R_Calf', 'R_Foot', 0.052]];
const DOGS = [['dog_Head', null, 0.07, 0.05], ['dog_Neck1', 'dog_Head', 0.085], ['dog_Spine2', 'dog_Neck1', 0.12], ['dog_Pelvis', 'dog_Spine2', 0.115]];
const a = V3(), b = V3(), c = V3(), inv = new THREE.Matrix4();
export function restOf(m) { m.root.updateMatrixWorld(true); m.rw = {}; for (const k in m.bones) m.rw[k] = m.bones[k].matrixWorld.clone(); const s = m.skins.find(q => q.isSkinnedMesh)?.skeleton; if (s) m.u.uBind.value.multiplyMatrices(s.bones[0].matrixWorld, s.boneInverses[0]); m.wounds = []; }
export function heal(m) { m.wounds = []; if (m.u.uWn) m.u.uWn.value = 0; if (m.u.uGore) m.u.uGore.value = 0; }
// p: about where it went in, in the world. d: the way it was going. r: how far the stain will spread.
export function wound(m, p, d, r, fast = 1) {
  if (!m.rw) return null; m.root.updateMatrixWorld(true); let best = null; for (const [n, to, rad, up] of m.dog ? DOGS : PARTS) { const k = m.dog ? n : 'Bip01_' + n, B = m.bones[k]; if (!B) continue; a.setFromMatrixPosition(B.matrixWorld); if (to) b.setFromMatrixPosition(m.bones[m.dog ? to : 'Bip01_' + to].matrixWorld); else { b.copy(a).y += up; a.copy(b); } const l2 = b.distanceToSquared(a), t = l2 ? cl(c.copy(p).sub(a).dot(b.sub(a)) / l2) : 0; if (l2) a.addScaledVector(b, t); const D = a.distanceTo(p) - rad; if (!best || D < best.D) best = { D, k, rad, at: a.clone() }; }
  if (!best) return null; const o = c.copy(p).sub(best.at), e = o.dot(d); o.addScaledVector(d, -e).clampLength(0, best.rad * 0.8); const h = Math.sqrt(Math.max(0, best.rad ** 2 - o.lengthSq())), add = (s, R1) => { const q = best.at.clone().add(o).addScaledVector(d, h * s).applyMatrix4(inv.copy(m.bones[best.k].matrixWorld).invert()).applyMatrix4(m.rw[best.k]), w = { k: best.k, p: q, r: 0.012, to: R1, v: fast }; if (m.wounds.length < 8) m.wounds.push(w); else { const i = m.wounds.reduce((x, y, j, z) => y.to < z[x].to ? j : x, 0); m.wounds[i] = w; } return w; };
  const w = add(-1, r); add(1, r * 1.35); return w; // in, and out the other side, where it is worse
}
export function woundAt(m, w, out) { return out.copy(w.p).applyMatrix4(inv.copy(m.rw[w.k]).invert()).applyMatrix4(m.bones[w.k].matrixWorld); }
export function soak(m, dt, dead) { const W = m.wounds; if (!W?.length) return; m.u.uWn.value = W.length; for (let i = 0; i < W.length; i++) { const w = W[i], to = w.to * (dead ? 1.75 : 1); if (w.r < to) w.r = Math.min(to, w.r + (to - w.r) * (1 - Math.exp(-dt * (dead ? 0.32 : 0.55) * w.v)) + dt * 0.003); m.u.uW.value[i].set(w.p.x, w.p.y, w.p.z, w.r); } }
