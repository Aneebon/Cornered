// The player's arms: one jointed hand and one sleeve, used for both sides. The hand holds on to the weapon, the shoulder stays
// with the body, and the elbow goes wherever that leaves it, so whatever the weapon does the whole arm does with it.
import * as THREE from '../lib/three.module.min.js';
import { bytes } from './load.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = (...a) => new THREE.Quaternion(...a), T = { u8: Uint8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array };
const UPPER = 0.300, FORE = 0.262, CUFF = 0.027, SIDE = { '1': [V(0.185, -0.215, 0.09), V(0.55, -1, 0)], '-1': [V(-0.185, -0.215, 0.09), V(-0.80, -1, 0)] };
let D = null;
export async function loadArms() {
  if (D) return D; const buf = await bytes('mdl/arms.bin'), n = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), a = {};
  for (const [name, t, o, len, sc, off] of J.arrays) a[name] = { v: new T[t](buf, 4 + n + o, len), sc, off };
  const open = q => { const o = new Float32Array(q.v.length), k = q.sc.length; for (let i = 0; i < o.length; i++) o[i] = q.v[i] * q.sc[i % k] + q.off[i % k]; return new THREE.BufferAttribute(o, k); }, geo = (p, m, u, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', open(a[p])); g.setAttribute('normal', new THREE.BufferAttribute(a[m].v, 3, true)); g.setAttribute('uv', open(a[u])); g.setIndex(new THREE.BufferAttribute(a[i].v, 1)); return g; };
  const hand = geo('hp', 'hn', 'hu', 'hi'), sleeve = geo('sp', 'sn', 'su', 'si'), grey = v => { const c = new Float32Array(v.length * 3); for (let i = 0; i < v.length; i++) c.fill(v[i] / 255 * 1.2, i * 3, i * 3 + 3); return new THREE.BufferAttribute(c, 3); };
  hand.setAttribute('skinIndex', new THREE.BufferAttribute(a.hj.v, 4)); hand.setAttribute('skinWeight', new THREE.BufferAttribute(a.hw.v, 4, true)); sleeve.setAttribute('color', grey(a.sc.v));
  const poses = {}; for (const k in J.poses) { const q = J.poses[k]; poses[k] = { p: V(...q.p), q: Q(...q.q), f: q.f.map(f => Q(...f)) }; }
  const ao = {}; for (const k in a) if (k.startsWith('ao_')) ao[k.slice(3)] = a[k].v; ao.open = new Uint8Array(a.ao_grip.v.length).fill(235);
  return D = { hand, sleeve, joints: J.joints, arm: V(...J.arm), poses, ao };
}
const w = V(), e = V(), d = V(), u = V(), h = V(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q0 = Q(), q1 = Q(), X = V(), Y = V(), Z = V();
export class Arm {
  // side: 1 right, -1 left. A left hand is the right one in a mirror.
  constructor(skin, cloth, side) {
    this.side = side; this.root = new THREE.Group(); this.root.scale.z = side; this.pose = { p: V(), q: Q(), f: D.poses.grip.f.map(() => Q()) }; this.shift = V();
    const g = this.geo = D.hand.clone(); this.shade = new Uint8Array(D.ao.open.length * 3); g.setAttribute('color', new THREE.BufferAttribute(this.shade, 3, true)); this.mesh = new THREE.SkinnedMesh(g, skin); const heads = [];
    this.bones = D.joints.map(([par, ...p], i) => { const b = new THREE.Bone(), q = V(...p); heads.push(q); b.position.copy(q); if (par >= 0) b.position.sub(heads[par]); return b; }); D.joints.forEach(([par], i) => { (par < 0 ? this.root : this.bones[par]).add(this.bones[i]); });
    this.mesh.bind(new THREE.Skeleton(this.bones, heads.map(q => new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z))), new THREE.Matrix4()); this.sleeve = new THREE.Mesh(D.sleeve, cloth); this.root.add(this.mesh, this.sleeve);
    for (const o of [this.mesh, this.sleeve]) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.layers.enable(1); } this.closed({ open: 1 });
  }
  // Between two poses. swing: how far it bows out on the way.
  between(a, b, k, off) { const A = typeof a === 'string' ? D.poses[a] : a, B = typeof b === 'string' ? D.poses[b] : b, P = this.pose; P.p.lerpVectors(A.p, B.p, k); if (off) { P.p.x += off.x; P.p.y += off.y; P.p.z += off.z * this.side; } P.q.slerpQuaternions(A.q, B.q, k); for (let i = 0; i < P.f.length; i++) P.f[i].slerpQuaternions(A.f[i], B.f[i], k); return this; }
  fingers(a, k) { const A = D.poses[a]; for (let i = 0; i < 15; i++) this.pose.f[i].slerp(A.f[i], k); return this; }
  finger(a, k, from = 3, to = 6) { const A = D.poses[a]; for (let i = from; i < to; i++) this.pose.f[i].slerp(A.f[i], k); return this; }
  // How closed-in every part of it is, mixed from the poses it was measured in.
  closed(mix) { const id = Object.entries(mix).map(([k, v]) => k + Math.round(v * 24)).join(); if (id === this.id) return; this.id = id; const L = Object.entries(mix).filter(q => q[1] > 0.01), s = this.shade, n = s.length / 3; for (let i = 0; i < n; i++) { let v = 0; for (const [k, c] of L) v += D.ao[k][i] * c; const f = Math.min(255, 255 * Math.pow(v / 255, 0.8)); s[i * 3] = s[i * 3 + 1] = s[i * 3 + 2] = f; } this.geo.attributes.color.needsUpdate = true; }
  // Puts the bones there and works out the elbow. give: how far the shoulder is pushed, in camera space.
  settle(give) {
    const P = this.pose, B = this.bones, R = this.root; B[0].position.copy(P.p); B[0].quaternion.copy(P.q); for (let i = 0; i < 15; i++) B[i + 2].quaternion.copy(P.f[i]);
    R.updateWorldMatrix(true, false); m.copy(R.matrixWorld); w.copy(P.p).applyMatrix4(m); const [S, pole] = SIDE[this.side]; h.copy(S); if (give) h.add(give);
    d.subVectors(w, h); const l = Math.min(d.length(), (UPPER + FORE) * 0.995); d.normalize(); const a = (UPPER * UPPER - FORE * FORE + l * l) / (2 * l), r = Math.sqrt(Math.max(0, UPPER * UPPER - a * a)); u.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); e.copy(h).addScaledVector(d, a).addScaledVector(u, r);
    X.subVectors(e, w).applyMatrix3(new THREE.Matrix3().setFromMatrix4(m2.copy(m).invert())).normalize(); q0.copy(P.q).invert(); q1.setFromUnitVectors(D.arm, Y.copy(X).applyQuaternion(q0)); B[1].quaternion.copy(q1);
    Y.set(1, 0, 0).applyQuaternion(q0.copy(P.q).multiply(q1)); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); this.sleeve.quaternion.setFromRotationMatrix(m2.makeBasis(X, Y, Z)); this.sleeve.position.copy(P.p).addScaledVector(X, CUFF); return this;
  }
  // Turns the hand about a line along the weapon, at height y.
  roll(y, a) { const P = this.pose, c = Math.cos(a), s = Math.sin(a), b = P.p.y - y, z = P.p.z; P.p.y = y + b * c - z * s; P.p.z = b * s + z * c; P.q.premultiply(q0.setFromAxisAngle(X.set(1, 0, 0), a)); return this; }
  hold(o) { if (this.root.parent !== o) o.add(this.root); return this; }
  set visible(v) { this.root.visible = v; }
}
// A pose given as you see it (at: where the knuckles are, ahead of your eyes) turned into the weapon's own space.
const S1 = new THREE.Matrix4(), AIR = new THREE.Matrix4(), sc = V(), TURN = Q().setFromAxisAngle(V(0, 1, 0), Math.PI / 2);
export const spare = () => ({ p: V(), q: Q(), f: [] });
export function seen(arm, weapon, name, x, y, z, out) { const P = typeof name === 'string' ? D.poses[name] : name; weapon.updateWorldMatrix(true, false); S1.makeScale(1, 1, arm.side); AIR.makeRotationFromQuaternion(TURN).setPosition(x, y, z).multiply(S1); m.copy(weapon.matrixWorld).multiply(S1).invert().multiply(AIR); m.decompose(w, q0, sc); out.p.copy(P.p).applyMatrix4(m); out.q.copy(q0).multiply(P.q); out.f = P.f; return out; }
export const poseOf = k => D.poses[k];
