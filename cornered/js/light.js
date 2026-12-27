// Lighting. The rooms are lit by ray-traced maps made ahead of time (lm/). People, hands and guns are lit live by the same lamps,
// and they cast soft shadows back onto the maps: blurred by the real length of the tube, sharp where they touch the ground.
import * as THREE from '../lib/three.module.min.js';

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), V4 = () => new THREE.Vector4(), V3 = () => new THREE.Vector3(), N6 = f => Array.from({ length: 6 }, f);
export const DYN = { uShT: { value: null }, uShM: { value: N6(() => new THREE.Matrix4()) }, uShL: { value: N6(V4) }, uShC: { value: N6(V3) }, uShA: { value: N6(V4) }, uShK: { value: [0, 0, 0, 0, 0, 0] }, uShO: { value: [0, 0, 0, 0, 0, 0] }, uBody: { value: Array.from({ length: 4 }, V4) }, uCapA: { value: Array.from({ length: 12 }, V4) }, uCapB: { value: Array.from({ length: 12 }, V4) }, uLeaf: { value: Array.from({ length: 6 }, V4) }, uDim: { value: null }, uGrid: { value: new THREE.Vector2(1, 1) }, uRf: { value: null }, uRfOn: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uCutOn: { value: 1 }, uDet: { value: null } };

const SHADOW = `uniform sampler2D uShT; uniform mat4 uShM[6]; uniform vec4 uShL[6]; uniform vec3 uShC[6]; uniform vec4 uShA[6]; uniform float uShK[6]; uniform float uShO[6]; varying vec3 vWp;
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float lumi(vec3 c){ return dot(c, vec3(0.3, 0.5, 0.2)); }
  float shz(int i, vec2 c){ return texture2D(uShT, (clamp(c, -0.996, 0.996) * 0.5 + 0.5 + vec2(float(i - (i / 3) * 3), float(i / 3))) * vec2(1.0 / 3.0, 0.5)).r + uShO[i]; }
  // How much of tube lamp i is hidden from P by a moving body: find what is in the way, then sample along the tube.
  float occ(int i, vec3 P, vec3 N, float bias){
    if (uShK[i] < 0.004) return 0.0; vec4 q = uShM[i] * vec4(P + N * bias, 1.0); if (q.w < 0.05) return 0.0; vec2 c = q.xy / q.w; float edge = max(abs(c.x), abs(c.y)); if (edge > 0.99) return 0.0;
    float zr = q.w, n = NOISE, zn = max(zr * 0.4, zr - 1.3), zb = 0.0, m = 0.0; vec4 A = uShA[i];
    for (int k = 0; k < TAPS / 2; k++) { float t = (float(k) + n) / float(TAPS / 2); float d = shz(i, c + (A.xy * (t * 2.0 - 1.0) + A.zw * (fract(float(k) * 0.618 + n) * 2.0 - 1.0)) * (zr - zn) / (zr * zn)); if (d < zr - bias) { zb += d; m += 1.0; } }
    if (m < 0.5) return 0.0; zb /= m; float s = 0.0, w = (zr - zb) / (zr * zb);
    for (int k = 0; k < TAPS; k++) { float t = (float(k) + n) / float(TAPS); s += step(shz(i, c + (A.xy * (t * 2.0 - 1.0) + A.zw * (fract(float(k) * 0.618 + n * 1.7) * 2.0 - 1.0)) * w), zr - bias); }
    return s / float(TAPS) * uShK[i] * (1.0 - smoothstep(0.84, 0.985, edge)); // somebody half outside this lamp's picture must not leave a cut-off shadow
  }
`;
const STATIC = SHADOW + `uniform vec4 uBody[4]; uniform vec4 uCapA[12]; uniform vec4 uCapB[12]; uniform vec4 uLeaf[6]; uniform sampler2D uDim; uniform vec2 uGrid;
  // P, N: the spot on a wall or floor. bl: the light that was baked there. bd: where most of it comes from, longer when it is all from one side.
  vec3 moving(vec3 P, vec3 N, vec3 bl, vec3 bd){
    float all = max(lumi(bl), 1e-4), live = 0.0;
    for (int i = 0; i < 4; i++) { if (uShK[i] < 0.004) continue; vec3 d = uShL[i].xyz - P; float d2 = dot(d, d), f = 1.0 - d2 / 121.0, nd = dot(N, d); if (f <= 0.0 || nd <= 0.0) continue; vec3 k = uShC[i] * (uShL[i].w * nd / sqrt(d2) / (d2 + 0.7) * f * f); float r = lumi(k) / max(lumi(bl), 1e-4); r = 1.0 - smoothstep(1.1, 1.6, r); if (r < 0.01) continue; live += lumi(k) * r * uShK[i]; bl -= min(bl * 0.96, k * occ(i, P, N, 0.012) * r); }
    // Light that no live shadow above stands for: other lamps, light off the walls. A body still blocks it, softly, on the side away from where it comes.
    float dl = min(length(bd), 1.0), rest = clamp(1.0 - live / all, 0.0, 1.0), a = 1.0, s = 1.0; vec3 L = normalize(bd + vec3(0.0, 1e-3, 0.0));
    for (int b = 0; b < 4; b++) { if (uBody[b].w <= 0.0) break; vec3 o = uBody[b].xyz - P; float R = uBody[b].w, o2 = dot(o, o), t = dot(o, L), side = sqrt(max(o2 - t * t, 0.0)); bool near = o2 < R * R * 5.0, ray = t > -R && side < R + 0.12 * max(t, 0.0) && t < 6.0; if (!near && !ray) continue;
      float hit = 0.0; for (int i = b * 3; i < b * 3 + 3; i++) { vec3 A = uCapA[i].xyz, ba = uCapB[i].xyz - A; float r = uCapA[i].w, bb = dot(ba, ba) + 1e-5;
        if (near) { vec3 d = A + ba * clamp(dot(P - A, ba) / bb, 0.0, 1.0) - P; float d2 = dot(d, d), r2 = r * r; if (d2 < r2 * 34.0) a *= 1.0 - clamp(dot(N, d) / sqrt(d2) * r2 / d2, 0.0, 0.8) * (1.0 - d2 / (r2 * 34.0)); }
        if (ray) { vec3 oa = P - A; float od = dot(oa, L), db = dot(L, ba), ob = dot(oa, ba), q = max(bb - db * db, 1e-4), tr = max((-od * bb + db * ob) / q, 1e-3), u = clamp((ob - od * db) / q, 0.0, 1.0); tr = max(dot(A + ba * u - P, L), 1e-3); float g = length(A + ba * u - P - L * tr) - r; hit = max(hit, (1.0 - smoothstep(-0.13 * tr - 0.01, 0.13 * tr + 0.01, g)) * smoothstep(5.0, 1.5, tr) * smoothstep(0.0, 0.06, tr)); } }
      s *= 1.0 - hit * 0.85; }
    #if LEAVES > 0
    if (dl > 0.12) {
    // Doors stand in the light too, and the baked light knows nothing about them.
    float w = 1.0; for (int i = 0; i < LEAVES; i++) { vec2 h = uLeaf[i].xy, e = uLeaf[i].zw; if (e.x == 0.0 && e.y == 0.0) break; vec2 n = vec2(e.y, -e.x); float t = dot(h - P.xz, n) / (dot(L.xz, n) + 1e-5); if (t < 0.03 || t > 6.0 || P.y + L.y * t > 2.8) continue; float l = length(e); e /= l; vec3 q = P + L * t; float u = dot(q.xz - h, e), k = 0.10 * t + 0.012; w *= 1.0 - smoothstep(-k, k, u) * smoothstep(-k, k, l - u) * smoothstep(-k, k, 2.44 - q.y) * smoothstep(6.0, 2.5, t); }
    bl *= mix(1.0, w, dl * 0.88); }
    #endif
    return bl * a * mix(1.0, s, dl * rest);
  }
`;
const BODY = SHADOW + `uniform vec3 uAmb[6]; uniform vec4 uLamp[4]; uniform vec3 uLampC[4]; uniform vec3 uVis[4]; uniform int uSlot[4]; uniform float uBase; uniform mat4 uWorld;
  // Blood on somebody. Each wound is a spot on the body at rest; it soaks outward and down through the cloth. uGore: how much has been thrown over them.
  uniform int uWn; uniform vec4 uW[8]; uniform float uGore; varying vec3 vRest; float gSt = 0.0, gTk = 0.0;
  float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fleck(vec3 p, float s, float k){ vec3 q = p * s, i = floor(q); float a = h3(i + s); if (a > k) return 0.0; vec3 o = vec3(h3(i + 3.1), h3(i + 7.7), h3(i + 13.3)) * 0.5 + 0.25; float r = 0.10 + 0.22 * fract(a * 91.7); return smoothstep(r, r * 0.6, length(fract(q) - o)); }
  void stain(inout vec4 c){
    float hole = 0.0, thick = 0.0;
    if (uWn > 0) { float nz = n3(vRest * 21.0) * 0.55 + n3(vRest * 55.0) * 0.30 + n3(vRest * 140.0) * 0.15;
      for (int i = 0; i < 8; i++) { if (i >= uWn) break; vec3 d = vRest - uW[i].xyz; float r3 = length(d); hole = max(hole, smoothstep(0.0085, 0.0045, r3)); d.y *= d.y < 0.0 ? 0.62 : 1.3; float r = length(d), R = uW[i].w * (0.55 + 0.9 * nz); gSt = max(gSt, smoothstep(R, R * 0.80, r) * (0.74 + 0.26 * smoothstep(R, R * 0.35, r))); thick = max(thick, smoothstep(R * 0.8, R * 0.1, r)); } }
    if (uGore > 0.0) { vec3 q = vRest + (vec3(n3(vRest * 64.0), n3(vRest * 64.0 + 9.0), n3(vRest * 64.0 + 21.0)) - 0.5) * vec3(0.016, 0.026, 0.016); float f = max(fleck(q, 31.0, uGore * 0.16), max(fleck(q + 1.7, 83.0, uGore * 0.42), fleck(q + 5.1, 190.0, uGore * 0.55)));
      #ifdef SMEAR
      { float w = n3(vRest * vec3(46.0, 70.0, 70.0)) * 0.55 + n3(vRest * 150.0) * 0.30 + n3(vRest * 420.0) * 0.15; w = smoothstep(0.66 - uGore * 0.34, 0.72 - uGore * 0.34, w); f = max(f, w); thick = max(thick, w); }
      #endif
      thick = max(thick, f * 0.6); gSt = max(gSt, f * 0.95); }
    if (gSt > 0.003) { float l = dot(c.rgb, vec3(0.3, 0.5, 0.2)); vec3 dye = c.rgb * vec3(0.55, 0.030, 0.024) + vec3(0.0060, 0.0002, 0.0002); c.rgb = mix(c.rgb, mix(dye, vec3(0.030, 0.0010, 0.0008) * (0.35 + min(l * 7.0, 1.5)), thick), gSt); c.rgb = mix(c.rgb, vec3(0.006, 0.0012, 0.001), hole); gTk = thick; }
  }
`;

// Close-up detail for walls, floors and boxes: a height map gives bricks and boards real depth, and a fine grain takes over when your nose is on the wall.
const NEAR = (par, taps) => `
  vec3 pV = cameraPosition - vWp; float pD = length(pV); pV /= pD; pUv = vMapUv; gU = dFdx(vMapUv); gV = dFdy(vMapUv);
  ${par && taps ? `{ float pK = 1.0 - smoothstep(2.6, 5.5, pD); if (pK > 0.0) {
    vec3 a = dFdx(vWp), b = dFdy(vWp), n = normalize(cross(a, b)); n *= sign(dot(n, pV)); vec3 b2 = cross(b, n), a2 = cross(n, a); float det = dot(a, b2); if (abs(det) > 1e-14) { vec3 tu = (b2 * gU.x + a2 * gV.x) / det, tv = (b2 * gU.y + a2 * gV.y) / det, off = (n * dot(n, pV) - pV) / max(dot(n, pV), 0.24);
    vec2 dq = vec2(dot(tu, off), dot(tv, off)) * ${par.toFixed(4)} * pK / float(${taps}), q = pUv; float L = 1.0, h = textureGrad(roughnessMap, q, gU, gV).b, ph = h, pL = 1.0;
    for (int i = 0; i < ${taps}; i++) { if (h >= L) break; pL = L; ph = h; L -= 1.0 / float(${taps}); q += dq; h = textureGrad(roughnessMap, q, gU, gV).b; } float a0 = h - L, b0 = pL - ph; pUv = q - dq * clamp(a0 / max(a0 + b0, 1e-4), 0.0, 1.0) * step(L, 0.999); } } }` : ''}
  float dF = 1.0 - smoothstep(0.9, 4.5, pD); vec3 dt = texture2D(uDet, vMapUv * 6.7).rgb; diffuseColor *= textureGrad(map, pUv, gU, gV); diffuseColor.rgb *= 1.0 + (dt.b - 0.5) * 0.55 * dF;`;
// Water rings from drips, and a slow swell.
const RIPPLE = `vec2 ripple(vec2 p){ vec2 g = vec2(cos(p.x * 5.1 + p.y * 2.3 + uTime * 1.1), cos(p.y * 4.3 - p.x * 1.9 - uTime * 0.9)) * 0.010 + vec2(cos(p.x * 13.0 - uTime * 2.1), cos(p.y * 11.0 + uTime * 1.7)) * 0.005;
    for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 0.55 : 0.8) + float(k) * 7.3, c = floor(q); float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5), t = uTime * (0.22 + h * 0.2) + h * 9.0, n = floor(t); t -= n; vec2 o = fract(sin(vec2(dot(c + n, vec2(12.9, 78.2)), dot(c + n, vec2(39.3, 11.1)))) * 43758.5) * 0.5 + 0.25, d = fract(q) - o; float r = length(d) + 1e-4, w = r - t * 0.42; g += d / r * sin(w * 95.0) * exp(-w * w * 900.0) * (1.0 - t) * (1.0 - t) * smoothstep(0.5, 0.35, max(abs(fract(q).x - 0.5), abs(fract(q).y - 0.5))) * 0.22; } return g; }`;

// mode 'map': light atlas. 'vertex': light stored per corner. 'body': a person. 'cut': the player's own body. 'view': held in front of the camera.
// o.kind: 'skin' or 'cloth', for the player's own hands and sleeves.
// o.surf: a tiled room surface, o.par: how deep its relief goes in metres, o.floor: it can mirror the room, o.wet: 1 puddles, 2 under water.
let TAPS = 12, FINE = 1; export const setTaps = (n, fine) => { TAPS = n; FINE = fine; };
export function lit(mat, mode, u, o = {}) {
  const stat = mode === 'map' || mode === 'vertex', cut = mode === 'cut', view = mode === 'view', decal = mat.transparent;
  const src = { map: ['attribute vec2 aLm; varying vec2 vLm;', 'vLm = aLm;', 'varying vec2 vLm; uniform sampler2D uLm; uniform sampler2D uDm; uniform sampler2D uFr; uniform float uMx;', 'vec3 e = texture2D(uLm, vLm).rgb, bl = e * e * e * uMx, bd = texture2D(uDm, vLm).xyz * 2.0 - 1.0, fr = texture2D(uFr, vLm).rgb;'],
    vertex: ['attribute vec3 aLight; attribute vec3 aDir; attribute vec3 aFr; varying vec3 vBl; varying vec3 vBd; varying vec3 vFr;', 'vBl = aLight; vBd = aDir; vFr = aFr;', 'varying vec3 vBl; varying vec3 vBd; varying vec3 vFr;', 'vec3 bl = vBl, bd = vBd, fr = vFr;'] }[mode] || [cut ? 'attribute float aCut; varying float vCut;' : '', cut ? 'vCut = aCut;' : '', cut ? 'varying float vCut; uniform float uCutOn;' : '', ''];
  if (!stat) { src[0] += 'varying vec3 vRest; uniform mat4 uBind;'; src[1] += '\n#ifdef USE_SKINNING\nvRest = (uBind * vec4(position, 1.0)).xyz;\n#else\nvRest = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)) + 40.0;\n#endif'; }
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u || {}, DYN); if (o.fab) s.uniforms.uWeave = { value: o.weave }; const mirror = (o.floor || decal) && stat && FINE > 0, low = o.floor ? '0.14' : decal ? '0.2' : o.surf ? '0.3' : '0.4';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\n' + src[0]).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + src[1]).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vWp = (modelMatrix * wp).xyz; }`);
    let f = s.fragmentShader; if (o.surf) f = f.replace('#include <map_fragment>', NEAR(o.par, FINE > 1 ? 16 : FINE > 0 ? 9 : 0)).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * textureGrad(roughnessMap, pUv, gU, gV).g;').replace('#include <normal_fragment_maps>', '{ vec3 mapN = textureGrad(normalMap, pUv, gU, gV).xyz * 2.0 - 1.0; mapN.xy = mapN.xy * normalScale + (dt.rg * 2.0 - 1.0) * 0.38 * dF * smoothstep(0.08, 0.3, roughnessFactor); normal = normalize(tbn * mapN); }').replace('#include <aomap_fragment>', '{ float ao = textureGrad(roughnessMap, pUv, gU, gV).r; reflectedLight.indirectDiffuse *= ao; reflectedLight.directSpecular *= mix(1.0, ao, 0.7); }');
    if (o.kind) f = f.replace('#include <color_fragment>', ''); // here the corner colours say how closed-in a spot is, not what colour it is
    if (o.fab) f = f.replace('#include <color_fragment>', '').replace('#include <common>', '#include <common>\nuniform sampler2D uWeave;').replace('#include <map_fragment>', `vec4 tx = texture2D(map, vMapUv); vec4 rm = texture2D(roughnessMap, vRoughnessMapUv); float sk = ${o.skin ? 'rm.r' : '0.0'}; diffuseColor.rgb = tx.rgb * mix(diffuse, vec3(0.80), sk); float near = 1.0 - smoothstep(1.5, 5.0, length(vViewPosition));
        ${FINE > 0 ? `{ float g = n3(vRest * vec3(9.0, 6.0, 9.0)) * 0.6 + n3(vRest * 31.0) * 0.4, m = smoothstep(0.46, 0.04, vRest.y + (g - 0.5) * 0.55) * (1.0 - sk); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.050, 0.041, 0.030) * (0.55 + 0.8 * g), m * 0.50); }` : ''}`)
      .replace('#include <normal_fragment_maps>', '{ vec3 mN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mN.xy *= normalScale; if (near > 0.0) mN.xy += (texture2D(uWeave, vNormalMapUv * ' + (o.fab === true ? 34 : o.fab).toFixed(1) + ').xy * 2.0 - 1.0) * 0.55 * near * (1.0 - sk); normal = normalize(tbn * mN); }\n#include <normal_fragment_maps>'.replace('\n#include <normal_fragment_maps>', '\n/*n*/'));
    if (!stat) f = f.replace('#include <alphamap_fragment>', 'if (uWn > 0 || uGore > 0.0) stain(diffuseColor);\n#include <alphamap_fragment>');
    const after = 'gGeo = nonPerturbedNormal;\n' + (stat ? '' : 'roughnessFactor = mix(roughnessFactor, 0.72 - 0.26 * gTk, gSt); metalnessFactor *= 1.0 - gSt;\n') + (o.wet ? `{ float wt = ${o.wet > 1 ? '1.0' : 'smoothstep(0.2, 0.06, roughnessFactor)'}; ${o.wet > 1 ? 'roughnessFactor = 0.035; diffuseColor.rgb *= vec3(0.24, 0.33, 0.32); normal = normalize(mix(normal, nonPerturbedNormal, 0.86));' : ''} vec2 rp = ripple(vWp.xz) * wt * ${o.wet > 1 ? '1.0' : '0.8'}; normal = normalize(normal + (viewMatrix * vec4(rp.x, 0.0, rp.y, 0.0)).xyz); }\n` : '') + 'gRough = roughnessFactor;\n{ vec3 nv = fwidth(normal); roughnessFactor = min(1.0, max(roughnessFactor, ' + (stat ? low : '0.12') + ') + min(dot(nv, nv) * 1.4, 0.5)); }';
    f = o.surf ? f.replace('#include <emissivemap_fragment>', after + '\n#include <emissivemap_fragment>') : f.replace(o.fab ? '/*n*/' : '#include <normal_fragment_maps>', (o.fab ? '' : '#include <normal_fragment_maps>\n') + after);
    s.fragmentShader = `${o.smear ? '#define SMEAR\n' : ''}#define LEAVES ${FINE > 1 ? 6 : FINE > 0 ? 3 : 0}\n#define TAPS ${view ? TAPS * 2 : stat ? TAPS : Math.round(TAPS * 1.6)}\n#define NOISE ${!stat ? '0.5' : 'ign(gl_FragCoord.xy)'}\n` + f.replace('#include <common>', '#include <common>\n' + src[2] + '\n' + (stat ? STATIC : BODY) + 'vec3 gGeo; float gRough;\n' + (o.surf ? 'uniform sampler2D uDet; vec2 pUv, gU, gV;\n' : '') + (o.wet ? 'uniform float uTime;\n' + RIPPLE : '') + (mirror ? 'uniform sampler2D uRf; uniform float uRfOn; uniform vec2 uRes;\n' : '')).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (cut ? 'if (vCut > 0.35 && uCutOn > 0.5) discard;' : '')).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      // Bumps must not catch light that the surface itself is turned away from.
      void RE_Direct_Soft(const in IncidentLight dl, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gc, const in PhysicalMaterial m, inout ReflectedLight r){ IncidentLight l = dl; l.color *= smoothstep(0.0, 0.2, dot(gGeo, l.direction)); RE_Direct_Physical(l, gp, gn, gv, gc, m, r); }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Soft`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + (stat ? '' : 'material.specularColor *= 1.0 - gSt * (0.86 - 0.45 * gTk);')).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + (stat ? `
      { reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(${o.floor ? '1.6' : decal ? '0.9' : '0.6'})); ${src[3]} vec3 gN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
        // Lamps that have been shot out, or that flicker, take their own share of the light with them.
        bl *= clamp(1.0 - dot(fr, 1.0 - texture2D(uDim, (vWp.xz + gN.xz * 0.3) * uGrid).rgb), 0.0, 1.0); bl = moving(vWp, gN, bl, bd); float dl = min(length(bd), 1.0); vec3 L = normalize((viewMatrix * vec4(bd + vec3(0.0, 1e-4, 0.0), 0.0)).xyz);
        float a = max(dot(normal, L), 0.0), b = max(dot(nonPerturbedNormal, L), 0.22); irradiance += bl * mix(1.0, clamp(a / b, 0.0, 2.4), dl) * PI;
        PhysicalMaterial sm = material; vec3 dn = fwidth(normal); sm.roughness = clamp(max(material.roughness, 0.2) + min(dot(dn, dn) * 2.0, 0.5), 0.2, 1.0); reflectedLight.directSpecular += min(BRDF_GGX(L, geometryViewDir, normal, sm) * a / b, vec3(1.0)) * bl * dl * PI * 0.8${mirror ? ' * mix(1.0, smoothstep(0.1, 0.5, gRough), uRfOn)' : ''};
        ${mirror ? `if (gN.y > 0.9 && uRfOn > 0.0 && gRough < 0.7) { float nv = max(dot(normal, geometryViewDir), 0.0), F = ${o.wet ? '0.075 + 0.925 * pow(1.0 - nv, 3.6)' : '0.045 + 0.955 * pow(1.0 - nv, 4.4)'}, g = 1.0 - gRough, lod = clamp((gRough - 0.03) * 10.0, 0.0, 5.0), r = exp2(lod) * 0.7, q = ign(gl_FragCoord.xy) * 6.283; vec2 su = gl_FragCoord.xy * uRes, dn2 = (normal - nonPerturbedNormal).xy; su.y = 1.0 - su.y; su += vec2(dn2.x, -dn2.y) * 0.14; vec2 e = vec2(cos(q), sin(q)) * r * uRes * 2.0; vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { c += min(textureLod(uRf, su + e, lod).rgb, vec3(14.0)); e = vec2(-e.y, e.x); } reflectedLight.directSpecular += c * 0.25 * F * g * g * g * uRfOn; }` : ''} }` : `
      { iblIrradiance *= 0.0; vec3 wN = inverseTransformDirection(normal, viewMatrix), P = vWp;
        ${view ? 'vec3 sN = wN; wN = mat3(uWorld) * wN; P = (uWorld * vec4(vWp, 1.0)).xyz;' : ''}
        vec3 n2 = wN * wN, am = n2.x * (wN.x > 0.0 ? uAmb[0] : uAmb[1]) + n2.y * (wN.y > 0.0 ? uAmb[2] : uAmb[3]) + n2.z * (wN.z > 0.0 ? uAmb[4] : uAmb[5]); am = am * 1.3 + 0.012; irradiance += am * PI; float h = clamp((P.y - uBase) / 1.65, 0.0, 1.0), lit = lumi(am);
        PhysicalMaterial sm = material; vec3 dn = fwidth(normal); sm.roughness = clamp(material.roughness + min(dot(dn, dn), 0.35), 0.08, 1.0);
        ${o.kind ? `float ao = max(vColor.r, 0.01)${o.kind === 'skin' ? ' * texelRoughness.r' : ''}, nv = max(dot(normal, geometryViewDir), 0.0);` : ''}
        ${o.fur ? 'float fz = pow(1.0 - max(dot(normal, geometryViewDir), 0.0), 2.5) * 0.5 * vH; irradiance += am * fz * PI; vec3 fT = length(vT) > 0.0 ? normalize(vT) : vec3(0.0, 1.0, 0.0);' : ''}
        ${o.fab ? 'float fz = pow(1.0 - max(dot(normal, geometryViewDir), 0.0), 3.0) * (1.0 - sk) * 0.55; irradiance += am * fz * PI;' : ''}
        ${o.kind === 'skin' ? `irradiance *= pow(vec3(ao), vec3(0.72, 1.02, 1.12)); vec3 gW = inverseTransformDirection(nonPerturbedNormal, viewMatrix); gW = mat3(uWorld) * gW; vec3 nR = normalize(mix(wN, gW, 0.82)), nG = normalize(mix(wN, gW, 0.45)), nB = normalize(mix(wN, gW, 0.22)), wr = vec3(0.34, 0.11, 0.05) * (0.45 + texelRoughness.b * 0.75) * smoothstep(0.0, 0.06, texelRoughness.b); float glv = 1.0 - smoothstep(0.0, 0.06, texelRoughness.b), fz = pow(1.0 - nv, 2.6) * 0.5 * glv; irradiance += am * fz * ao;` : o.kind === 'cloth' ? 'irradiance *= mix(ao, 1.0, 0.06); float fz = pow(1.0 - nv, 2.6) * 0.55; irradiance += am * fz * ao * 1.6;' : ''}
        for (int i = 0; i < 4; i++) { vec3 d = uLamp[i].xyz - P; float d2 = dot(d, d), f = 1.0 - d2 / 121.0; if (uLamp[i].w <= 0.0 || f <= 0.0) continue; vec3 wL = d / sqrt(d2); float nd = dot(wN, wL); vec3 vs = uVis[i]; float v = h < 0.5 ? mix(vs.x, vs.y, h * 2.0) : mix(vs.y, vs.z, h * 2.0 - 1.0); if (v < 0.003) continue;
          ${o.kind === 'skin' ? `float hid = nd > -0.35 && uSlot[i] >= 0 ? clamp(occ(uSlot[i], vWp, sN, 0.0042), 0.0, 1.0) : 0.0; vec3 c = uLampC[i] * (uLamp[i].w / (d2 + 0.7) * f * f * v * PI), thr = mix(vec3(1.0 - hid), vec3(sqrt(1.0 - hid), 1.0 - hid, (1.0 - hid) * (1.0 - hid * 0.4)), 0.7); lit += lumi(c) * 0.3 * (1.0 - hid);
          // Light sinks into skin and comes out redder a little further on, so edges of shadow glow and bumps are softer in red than in blue.
          vec3 n3 = (vec3(dot(nR, wL), dot(nG, wL), dot(nB, wL)) + wr) / ((1.0 + wr) * (1.0 + wr)); irradiance += c * max(n3, 0.0) * thr * mix(1.0, sqrt(ao), 0.7); c *= 1.0 - hid; nd = max(nd, 0.0);
          vec3 L = normalize((viewMatrix * vec4(wL * mat3(uWorld), 0.0)).xyz); PhysicalMaterial s2 = sm; s2.roughness = max(sm.roughness * 0.58, 0.16); reflectedLight.directSpecular += min(BRDF_GGX(L, geometryViewDir, normal, sm) * 0.78 + BRDF_GGX(L, geometryViewDir, normal, s2) * 0.22, vec3(3.0)) * c * nd * ao * 0.72 * (1.0 - glv * 0.42); irradiance += c * fz * ao * 0.35; }` : `if (nd > 0.0 && uSlot[i] >= 0) v *= 1.0 - occ(uSlot[i], ${view ? 'vWp, sN, 0.0038' : 'vWp, wN, 0.014'}); vec3 c = uLampC[i] * (uLamp[i].w / (d2 + 0.7) * f * f * v * PI); lit += lumi(c) * 0.3; ${o.kind === 'cloth' ? 'irradiance += c * (max(nd + 0.12, 0.0) / 1.25 + fz * max(nd + 0.5, 0.0) * 0.5) * mix(1.0, ao, 0.65); nd = max(nd, 0.0) * ao;' : o.fab ? 'irradiance += c * mix(vec3(max(nd, 0.0) + fz * max(nd + 0.45, 0.0) * 0.6), max((vec3(nd) + vec3(0.30, 0.10, 0.05)) / vec3(1.6, 1.2, 1.1), 0.0), sk); nd = max(nd, 0.0);' : 'nd = max(nd, 0.0); irradiance += c * nd;'}
          vec3 L = normalize((viewMatrix * vec4(${view ? 'wL * mat3(uWorld)' : 'wL'}, 0.0)).xyz); reflectedLight.directSpecular += min(BRDF_GGX(L, geometryViewDir, normal, sm), vec3(9.0)) * c * nd${o.kind === 'cloth' ? ' * 0.45' : ''};${o.fur ? ' { float th = dot(fT, normalize(L + geometryViewDir)), w = smoothstep(-0.3, 0.5, dot(wN, wL)); reflectedLight.directSpecular += c * w * vH * (pow(max(1.0 - th * th, 0.0), 34.0) * 0.030 + diffuseColor.rgb * pow(max(1.0 - th * th, 0.0), 9.0) * 0.12); irradiance += c * w * 0.16 * vH; }' : ''} }`}
        radiance *= clamp(lit * 2.2, 0.03, 1.6)${o.kind ? ' * ao' : ''}; }`));
  };
  mat.customProgramCacheKey = () => 'lit-' + mode + TAPS + '/' + FINE + (decal ? 't' : '') + (o.fur ? 'F' : '') + (o.smear ? 'M' : '') + (o.kind || '') + (o.fab ? 'w' + o.fab + (o.skin ? 'k' : '') : '') + (o.surf ? 's' + (o.par || 0) + (o.floor ? 'f' : '') + (o.wet || '') : ''); return mat;
}

// The baked numbers: light on every prop corner, and bounce light in open space.
export class Lighting {
  constructor(world, lamps, buf, plan) {
    this.world = world; this.lamps = lamps; this.plan = plan; this.dim = new Float32Array(lamps.length).fill(1); const { w, h, solid } = world, D = new DataView(buf); this.stamp = D.getUint32(0, true); const n = this.n = D.getUint32(4, true), cells = D.getUint32(8, true); this.max = D.getFloat32(16, true); const vm = D.getFloat32(20, true), pm = D.getFloat32(24, true); let o = 32;
    const y = new Uint16Array(buf, o, n); o += n * 2; const cr = new Uint8Array(buf, o, n); o += n; const cb = new Uint8Array(buf, o, n); o += n; const d = [0, 1, 2].map(() => { const a = new Int8Array(buf, o, n); o += n; return a; }), pr = new Uint8Array(buf, o, cells * 36); o += cells * 36; this.share = new Uint8Array(buf, o, n * 3); o += n * 3; this.cellShare = new Uint8Array(buf, o, cells * 3); this.grid = new Uint8Array(w * h * 4).fill(255); this.tex = new THREE.DataTexture(this.grid, w, h); this.tex.needsUpdate = true;
    this.color = new Float32Array(n * 3); this.dir = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const s = (y[i] / 65535) ** 2 * vm, r = cr[i] / 255, b = cb[i] / 255; this.color[i * 3] = s * r; this.color[i * 3 + 1] = s * Math.max(0, 1 - r - b); this.color[i * 3 + 2] = s * b; for (let c = 0; c < 3; c++) this.dir[i * 4 + c] = d[c][i]; }
    this.cell = new Int32Array(w * h).fill(-1); let k = 0; for (let i = 0; i < w * h; i++) if (!solid[i]) this.cell[i] = k++; this.pr = new Float32Array(pr.length); for (let i = 0; i < pr.length; i++) this.pr[i] = (pr[i] / 255) ** 2 * pm;
  }
  // Turns lamp i up or down (0 to 1) and tells every surface that it lit.
  setLamp(i, v) { if (this.dim[i] === v) return; this.dim[i] = v; const c = this.plan.chan[i], a = this.plan.who[c], q = Math.round(v * 255); for (let k = 0; k < a.length; k++) if (a[k] === i) this.grid[k * 4 + c] = q; this.dirty = true; }
  flush() { if (this.dirty) { this.dirty = false; this.tex.needsUpdate = true; } }
  cellDim(c, k) { let s = 1; for (let q = 0; q < 3; q++) { const l = this.plan.who[q][k]; if (l >= 0) s -= this.cellShare[c * 3 + q] / 255 * (1 - this.dim[l]); } return Math.max(0, s); }
  // Bounce light at a point, for six directions: +x -x +y -y +z -z.
  ambient(x, y, z, out) {
    const { w, h } = this.world, i = Math.floor(x - 0.5), j = Math.floor(z - 0.5), fx = x - 0.5 - i, fz = z - 0.5 - j, fy = cl((y - 0.35) / 1.1); let s = 0; for (const v of out) v.set(0, 0, 0);
    for (let q = 0; q < 4; q++) { const a = i + (q & 1), b = j + (q >> 1); if (a < 0 || b < 0 || a >= w || b >= h) continue; const c = this.cell[b * w + a]; if (c < 0) continue; const k = ((q & 1) ? fx : 1 - fx) * ((q >> 1) ? fz : 1 - fz) + 1e-4, dm = this.cellDim(c, b * w + a); s += k; for (let l = 0; l < 2; l++) { const kk = k * dm * (l ? fy : 1 - fy); for (let f = 0; f < 6; f++) { const p = (c * 12 + l * 6 + f) * 3; out[f].x += this.pr[p] * kk; out[f].y += this.pr[p + 1] * kk; out[f].z += this.pr[p + 2] * kk; } } }
    if (s) for (const v of out) v.multiplyScalar(1 / s); return out;
  }
  // The four lamps that matter most here, and how much of each reaches feet, chest and head.
  near(x, y, z) {
    const W = this.world, L = this.lamps.map((l, i) => { const d2 = (l.x - x) ** 2 + (l.y - y - 1) ** 2 + (l.z - z) ** 2, f = 1 - d2 / 121; return { l, i, d2, k: f > 0 ? l.i * this.dim[i] / (d2 + 0.7) * f * f : 0 }; }).filter(q => q.k > 0.004).sort((a, b) => b.k - a.k).slice(0, 9);
    for (const q of L) { const dx = -(q.l.z - z), dz = q.l.x - x, r = 0.16 / (Math.hypot(dx, dz) || 1); q.v = [0.15, 1.0, 1.6].map(h => { let s = 0; for (const o of [-1, 1]) for (const t of [-0.35, 0.35]) if (W.clear(x + dx * r * o, y + h, z + dz * r * o, q.l.x + q.l.dx * t, q.l.y, q.l.z + q.l.dz * t)) s += 0.25; return s; }); q.k2 = q.k * (q.v[0] + q.v[1] * 2 + q.v[2]) / 4; }
    return L.filter(q => q.k2 > 0.002).sort((a, b) => b.k2 - a.k2).slice(0, 4);
  }
  // Pours all of that into a person's light uniforms, easing so nothing pops.
  person(u, x, y, z, ease = 1) {
    const t = this.tmp ||= Array.from({ length: 6 }, V3); this.ambient(x, y + 0.9, z, t); for (let i = 0; i < 6; i++) u.uAmb.value[i].lerp(t[i], ease); u.uBase.value = y;
    const S = u.st ||= [null, null, null, null], best = ease >= 1 || !u.best || (u.tk = (u.tk || 0) + 1) % 3 === 0 ? (u.best = this.near(x, y, z)) : u.best; let lum = 0;
    for (let i = 0; i < 4; i++) if (S[i] && !best.some(b => b.i === S[i].i)) { S[i].out = true; } for (const b of best) if (!S.some(s => s && s.i === b.i)) { const f = S.findIndex(s => !s || (s.out && s.on < 0.05)); if (f >= 0) { S[f] = { i: b.i, on: ease >= 1 ? 1 : 0 }; u.uVis.value[f].set(...b.v).multiplyScalar(S[f].on); } }
    for (let i = 0; i < 4; i++) { const s = S[i], L = u.uLamp.value[i]; if (!s) { L.w = 0; continue; } const b = best.find(q => q.i === s.i), l = this.lamps[s.i]; if (b) s.out = false; s.on = 1; const v = u.uVis.value[i]; if (ease >= 1) v.set(...(b ? b.v : [0, 0, 0])); else { const tv = b ? b.v : [0, 0, 0]; v.x += (tv[0] - v.x) * ease; v.y += (tv[1] - v.y) * ease; v.z += (tv[2] - v.z) * ease; if (s.out && v.x + v.y + v.z < 0.02) { S[i] = null; L.w = 0; continue; } }
      L.set(l.x, l.y, l.z, l.i * this.dim[s.i]); u.uLampC.value[i].set(...l.c); if (b) lum += b.k * (v.x + v.y + v.z) / 3 * 0.6; }
    const a = u.uAmb.value; u.lum = lum + (a[0].y + a[1].y + a[2].y + a[3].y + a[4].y + a[5].y) / 6; return u.lum;
  }
}

// ---------- live shadows: six tiles, one per (person, lamp) pair, the last two for the hands ----------
export class Shadows {
  constructor(renderer, size = 512) {
    this.r = renderer; this.size = size; this.rt = new THREE.WebGLRenderTarget(size * 3, size * 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); DYN.uShT.value = this.rt.texture;
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
varying float vD;
uniform float uOff;
void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
#include <project_vertex>
vD = -mvPosition.z - uOff; }`, uniforms: { uOff: { value: 0 } }, fragmentShader: 'varying float vD; void main(){ gl_FragColor = vec4(vD, 0.0, 0.0, 1.0); }' });
    this.cams = N6(() => { const c = new THREE.PerspectiveCamera(60, 1, 0.08, 20); c.layers.set(1); return c; }); this.slots = N6(() => null); this.c0 = new THREE.Color(); this.far = new THREE.Color(500, 500, 500); this.vp = V4();
  }
  // want: [{ key, lamp, x, y, z, r }] best first. Keeps pairs in their tiles and fades them in and out.
  assign(want, dt, most) {
    const S = this.slots, W = want.slice(0, most); for (let i = 0; i < 4; i++) { const s = S[i]; if (!s) continue; const w = W.find(q => q.key === s.key); if (w) { Object.assign(s, w); s.k = Math.min(1, s.k + dt * 5); w.has = true; } else { s.k -= dt * 6; if (s.k <= 0) S[i] = null; } }
    for (const w of W) if (!w.has) { const f = [0, 1, 2, 3].find(i => !S[i]); if (f === undefined) break; S[f] = { ...w, k: 0.02 }; }
    for (let i = 0; i < 4; i++) DYN.uShK.value[i] = S[i] ? S[i].k : 0;
  }
  slotOf(who, lamp) { for (let i = 0; i < 4; i++) { const s = this.slots[i]; if (s && s.who === who && s.lampId === lamp) return i; } return -1; }
  aim(i, L, target, r, axis, cross) {
    const c = this.cams[i]; c.position.copy(L); c.up.set(0, 1, 0); const d = L.distanceTo(target); if (Math.hypot(L.x - target.x, L.z - target.z) < d * 0.12) c.up.set(1, 0, 0); c.lookAt(target); c.fov = cl(2 * Math.asin(cl(r / d, 0, 0.93)) * 57.3, 4, 130); c.near = Math.max(0.05, d - r - 0.3); c.far = d + r + 0.5; c.updateProjectionMatrix(); c.updateMatrixWorld(true); DYN.uShO.value[i] = d; DYN.uShM.value[i].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const e = c.matrixWorld.elements, th = Math.tan(c.fov / 114.6), dot = (v, k) => v.x * e[k] + v.y * e[k + 1] + v.z * e[k + 2]; DYN.uShA.value[i].set(dot(axis, 0) / th, dot(axis, 4) / th, dot(cross, 0) / th, dot(cross, 4) / th);
  }
  draw(i, scene) { const r = this.r, s = this.size; this.rt.viewport.set((i % 3) * s, Math.floor(i / 3) * s, s, s); this.rt.scissor.copy(this.rt.viewport); this.rt.scissorTest = true; r.setRenderTarget(this.rt); r.getClearColor(this.c0); const a = r.getClearAlpha(); r.setClearColor(this.far, 1); r.clear(); r.setClearColor(this.c0, a); const o = scene.overrideMaterial; this.mat.uniforms.uOff.value = DYN.uShO.value[i]; this.mat.uniformsNeedUpdate = true; scene.overrideMaterial = this.mat; r.render(scene, this.cams[i]); scene.overrideMaterial = o; }
}
