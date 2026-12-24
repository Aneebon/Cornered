// The picture around the scene: the room mirrored in wet floors, soft shade in corners, light hanging in the air,
// then glow around bright things, film-like tone, a little lens character.
import * as THREE from '../lib/three.module.min.js';

const M4 = () => new THREE.Matrix4(), V3 = () => new THREE.Vector3(), V4 = () => new THREE.Vector4(), few = f => [f(), f(), f()];
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const M = (u, fs) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = M({ t: null, px: new THREE.Vector2(), first: 0 }, `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, vec3(40.0)); return c; } float w(vec3 c){ return first > 0.5 ? 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * 0.35) : 1.0; }
      void main(){ vec3 a = s(vec2(-1,-1)), b = s(vec2(1,-1)), c = s(vec2(-1,1)), d = s(vec2(1,1)), e = s(vec2(0)); float wa = w(a), wb = w(b), wc = w(c), wd = w(d), we = w(e) * 2.0; vec3 r = (a*wa + b*wb + c*wc + d*wd + e*we) / (wa+wb+wc+wd+we); if (first > 0.5) { float l = max(r.r, max(r.g, r.b)); r *= smoothstep(0.55, 1.9, l); } gl_FragColor = vec4(r, 1.0); }`);
    this.up = M({ t: null, lo: null, px: new THREE.Vector2(), k: 0.85 }, `varying vec2 v; uniform sampler2D t, lo; uniform vec2 px; uniform float k; void main(){ vec3 r = vec3(0.0); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { float w = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); r += texture2D(lo, v + vec2(i, j) * px).rgb * w; } gl_FragColor = vec4(texture2D(t, v).rgb + r / 16.0 * k, 1.0); }`);
    // Half-size pass: how closed-in each point is (alpha) and light caught by dust between it and the eye (colour).
    this.air = M({ tD: null, S0: null, S1: null, S2: null, px: new THREE.Vector2(), tanF: new THREE.Vector2(), nf: new THREE.Vector2(0.05, 70), cw: M4(), eye: V3(), LP: few(V4), LD: few(V4), LC: few(V3), LM: few(M4), WM: few(M4), WC: few(V4), wb: V3(), time: 0, haze: 0.016 }, `#include <packing>
      #define RAYS RAYSN\n#define DOTS DOTSN
      varying vec2 v; uniform sampler2D tD, S0, S1, S2; uniform vec2 px, tanF, nf; uniform mat4 cw, LM[3], WM[3]; uniform vec3 eye, LC[3], wb; uniform vec4 LP[3], LD[3], WC[3]; uniform float time, haze;
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
      vec3 at(vec2 u){ float z = lin(texture2D(tD, u).r); return vec3((u * 2.0 - 1.0) * tanF * z, -z); }
      float sh(int i, vec3 p){ vec4 q = LM[i] * vec4(p, 1.0); if (q.w <= 0.0) return 1.0; q.xyz /= q.w; if (abs(q.x - 0.5) > 0.5 || abs(q.y - 0.5) > 0.5) return 0.0; vec4 t = i == 0 ? texture2D(S0, q.xy) : i == 1 ? texture2D(S1, q.xy) : texture2D(S2, q.xy); return step(q.z - 0.002, unpackRGBAToDepth(t)); }
      float dust(vec3 p){ p += vec3(time * 0.05, -time * 0.03, time * 0.04); return 0.72 + 0.28 * sin(p.x * 2.1 + sin(p.z * 1.7) * 1.4) * sin(p.y * 2.7 + sin(p.x * 1.3)) + 0.12 * sin(p.z * 5.3 + p.y * 3.1); }
      void main(){
        float d = texture2D(tD, v).r; bool hand = d < 0.02; vec3 P = at(v); float n = ign(gl_FragCoord.xy), ao = 1.0;
        if (!hand && P.z > -22.0) { vec3 a = at(v + vec2(px.x, 0.0)) - P, b = P - at(v - vec2(px.x, 0.0)), c = at(v + vec2(0.0, px.y)) - P, e = P - at(v - vec2(0.0, px.y)); vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e)); float r = 0.55, R2 = min(r / (-P.z * tanF.y) * 0.5, 0.28), s = 0.0;
          for (int i = 0; i < DOTS; i++) { float k = (float(i) + n) / float(DOTS), an = k * 6.2832 * 2.6 + n * 6.2832; vec2 u = v + vec2(cos(an) * tanF.y / tanF.x, sin(an)) * R2 * (0.06 + 0.94 * k); float dd = texture2D(tD, u).r; if (dd < 0.02) continue; vec3 q = at(u) - P; float l2 = dot(q, q); s += max(dot(q, N) - 0.012 - 0.004 * -P.z, 0.0) / (l2 + 0.012) * smoothstep(r * r * 1.6, r * r * 0.3, l2); }
          ao = clamp(1.0 - s * 0.62 / float(DOTS), 0.0, 1.0); ao = mix(ao * ao, 1.0, smoothstep(12.0, 22.0, -P.z)); }
        vec3 rd = normalize(mat3(cw) * vec3((v * 2.0 - 1.0) * tanF, -1.0)); float tm = hand ? 0.5 : min(length(P), 22.0); vec3 sum = vec3(0.0);
        for (int i = 0; i < 3; i++) { if (LP[i].w <= 0.0) continue; vec3 o = LP[i].xyz - eye; float dl = dot(o, rd), D = max(length(o - rd * dl), 0.22), A = atan(-dl, D), B = atan(tm - dl, D), s = 0.0;
          for (int k = 0; k < RAYS; k++) { float t = dl + D * tan(mix(A, B, (float(k) + n) / float(RAYS))); vec3 p = eye + rd * t, q = p - LP[i].xyz; float l = length(q), c = smoothstep(LD[i].w, mix(LD[i].w, 1.0, 0.55), dot(q / l, LD[i].xyz)); if (c > 0.0) s += c * sh(i, p) * dust(p) * exp(-l * 0.09); }
          if (!hand) sum += LC[i] * LP[i].w * s / float(RAYS) * (B - A) / D * haze; }
        for (int i = 0; i < 3; i++) { if (WC[i].w <= 0.0) continue; vec3 o = (WM[i] * vec4(eye, 1.0)).xyz, r = mat3(WM[i]) * rd, k = 1.0 / (abs(r) + 1e-5) * sign(r + 1e-9), a = (-wb - o) * k, b = (wb - o) * k, lo = min(a, b), hi = max(a, b); float t0 = max(max(lo.x, lo.y), max(lo.z, 0.0)), t1 = min(min(hi.x, hi.y), min(hi.z, tm)); if (t1 <= t0) continue; vec3 m = o + r * mix(t0, t1, 0.5), w0 = eye + rd * mix(t0, t1, 0.3 + 0.4 * n); float bars = 0.75 + 0.25 * cos(m.x * 28.56); sum += WC[i].rgb * (t1 - t0) * exp(-abs(m.z) * 0.35) * dust(w0 * 1.6) * bars * WC[i].w; }
        gl_FragColor = vec4(min(sum, vec3(6.0)), ao); }`);
    this.soft = M({ t: null, tD: null, dir: new THREE.Vector2(), nf: new THREE.Vector2(0.05, 70) }, `varying vec2 v; uniform sampler2D t, tD; uniform vec2 dir, nf; float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
      void main(){ float z = lin(texture2D(tD, v).r), w = 1.0; vec4 s = texture2D(t, v); for (int i = -3; i < 4; i++) { if (i == 0) continue; vec2 u = v + dir * float(i); float k = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(lin(texture2D(tD, u).r) - z) / (0.05 * z + 0.03)); s += texture2D(t, u) * k; w += k; } gl_FragColor = s / w; }`);
    this.last = M({ t: null, b: null, tA: null, tD: null, airOn: 0, apx: new THREE.Vector2(), nf: new THREE.Vector2(0.05, 70), white: 0, glow: 0.12, exposure: 1, time: 0, hurt: 0, res: new THREE.Vector2() }, `varying vec2 v; uniform sampler2D t, b; uniform sampler2D tA, tD; uniform float glow, exposure, time, hurt, airOn, white; uniform vec2 res, apx, nf; float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
      vec4 air(vec2 u){ float z = lin(texture2D(tD, u).r), w = 1e-4; vec4 s = vec4(0.0, 0.0, 0.0, 1e-4); for (int i = 0; i < 4; i++) { vec2 q = u + (vec2(i & 1, i >> 1) - 0.5) * apx; float k = 1.0 / (0.02 + abs(lin(texture2D(tD, q).r) - z) / z); s += texture2D(tA, q) * k; w += k; } return s / w; }
      vec3 aces(vec3 c){ c = mat3(0.59719,0.076,0.0284,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777) * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.432951) + 0.238081); return clamp(mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602) * c, 0.0, 1.0); }
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){ vec2 c = v - 0.5; float r2 = dot(c, c); vec2 o = c * r2 * (0.010 + hurt * 0.03); vec3 a = vec3(texture2D(t, v + o).r, texture2D(t, v).g, texture2D(t, v - o).b); if (airOn > 0.5) { vec4 r = air(v); a *= mix(r.a, 1.0, smoothstep(0.8, 3.0, max(a.r, max(a.g, a.b)))); a += r.rgb; } a += texture2D(b, v).rgb * glow; a += white * 9.0; a *= exposure * 1.35 * (1.0 - r2 * 0.85);
        a = aces(a); float l = dot(a, vec3(0.3, 0.59, 0.11)); a = mix(vec3(l), a, 1.08 - hurt * 0.5); a = mix(a, a * vec3(0.94, 1.0, 1.03), (1.0 - l) * 0.6); a = pow(a, vec3(1.0 / 2.2)); a += (h(v * res + fract(time) * 61.7) - 0.5) * 0.028 * (1.0 - l * 0.6); gl_FragColor = vec4(a, 1.0); }`);
    this.air.src = this.air.fragmentShader; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.mc = new THREE.PerspectiveCamera(); this.mc.layers.enable(1); this.lamps = [];
  }
  resize(w, h, q) {
    if (w === this.w && h === this.h && q === this.q) return; this.w = w; this.h = h; this.q = q; this.free(); const O = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const fine = q !== 'low'; this.fine = fine; const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(w, h, { ...O, samples: fine ? 4 : 0, ...(fine ? { depthTexture: depth } : {}) }); this.halves = fine ? [0, 1].map(() => new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...O, depthBuffer: false })) : []; this.mir = fine ? new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }) : null;
    if (fine) { const hi = q === 'high'; this.air.fragmentShader = this.air.src.replace('RAYSN', hi ? 12 : 7).replace('DOTSN', hi ? 16 : 9); this.air.needsUpdate = true; } this.chain = []; if (q !== 'low') for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && b > 8; i++, a >>= 1, b >>= 1) this.chain.push([new THREE.WebGLRenderTarget(a, b, { ...O, depthBuffer: false }), new THREE.WebGLRenderTarget(a, b, { ...O, depthBuffer: false })]);
  }
  free() { this.rt?.depthTexture?.dispose(); this.mir?.dispose(); this.halves?.forEach(x => x.dispose()); this.rt?.dispose(); this.chain?.forEach(p => p.forEach(x => x.dispose())); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  // Draws the room as the floor sees it, for wet floors to mirror. U: the uniforms every floor shares.
  mirror(scene, cam, U) {
    if (!this.mir) { U.uRfOn.value = 0; return; } const c = this.mc, m = cam.matrixWorld.elements, M = c.matrixWorld.makeBasis(new THREE.Vector3(m[0], -m[1], m[2]), new THREE.Vector3(-m[4], m[5], -m[6]), new THREE.Vector3(m[8], -m[9], m[10])); M.setPosition(m[12], -m[13], m[14]); M.decompose(c.position, c.quaternion, c.scale); c.near = cam.near; c.far = cam.far; c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix();
    U.uRf.value = this.black; U.uRfOn.value = 0; U.uCutOn.value = 0; this.r.setRenderTarget(this.mir); this.r.clear(); this.r.render(scene, c); U.uCutOn.value = 1; U.uRf.value = this.mir.texture; U.uRfOn.value = 1; U.uRes.value.set(1 / this.w, 1 / this.h);
  }
  begin() { this.r.setRenderTarget(this.rt); this.r.clear(); }
  // lights: spot lights with shadow maps; wins: nearest windows as { m, c, k }.
  haze(cam, lights, wins, box, amount, time) {
    if (!this.fine) return; const U = this.air.uniforms, [a, b] = this.halves; U.tD.value = this.rt.depthTexture; U.px.value.set(1 / this.w, 1 / this.h); const t = Math.tan(cam.fov / 114.59156); U.tanF.value.set(t * cam.aspect, t); U.cw.value.copy(cam.matrixWorld); U.eye.value.setFromMatrixPosition(cam.matrixWorld); U.time.value = time; U.haze.value = amount; U.wb.value.copy(box);
    for (let i = 0; i < 3; i++) { const l = lights[i], on = l && l.intensity > 0.2 && l.shadow.map; U.LP.value[i].w = on ? l.intensity : 0; U['S' + i].value = on ? l.shadow.map.texture : this.black; if (on) { const p = U.LP.value[i]; p.set(l.position.x, l.position.y, l.position.z, l.intensity * (i ? 1 : 0.045)); /* your own beam is seen from behind, so it barely shows */ const d = l.target.position.clone().sub(l.position).normalize(); U.LD.value[i].set(d.x, d.y, d.z, Math.cos(l.angle)); U.LC.value[i].set(l.color.r, l.color.g, l.color.b); U.LM.value[i].copy(l.shadow.matrix); } const w = wins[i]; U.WC.value[i].w = w ? w.k : 0; if (w) { U.WM.value[i].copy(w.m); U.WC.value[i].x = w.c[0]; U.WC.value[i].y = w.c[1]; U.WC.value[i].z = w.c[2]; } }
    this.pass(this.air, a); const S = this.soft.uniforms; S.tD.value = this.rt.depthTexture; S.t.value = a.texture; S.dir.value.set(1 / a.width, 0); this.pass(this.soft, b); S.t.value = b.texture; S.dir.value.set(0, 1 / a.height); this.pass(this.soft, a);
  }
  end(exposure, hurt, time, white = 0) {
    const C = this.chain, D = this.down.uniforms, U = this.up.uniforms, L = this.last.uniforms; let src = this.rt;
    C.forEach(([a], i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, a); src = a; });
    let lo = src; for (let i = C.length - 2; i >= 0; i--) { U.t.value = C[i][0].texture; U.lo.value = lo.texture; U.px.value.set(1 / lo.width, 1 / lo.height); this.pass(this.up, C[i][1]); lo = C[i][1]; }
    L.airOn.value = this.fine ? 1 : 0; L.tA.value = this.fine ? this.halves[0].texture : null; L.tD.value = this.fine ? this.rt.depthTexture : null; if (this.fine) L.apx.value.set(2 / this.w, 2 / this.h); L.white.value = white; L.t.value = this.rt.texture; L.b.value = C.length ? lo.texture : null; L.glow.value = C.length ? 0.2 : 0; L.exposure.value = exposure; L.hurt.value = hurt; L.time.value = time; L.res.value.set(this.w, this.h); this.pass(this.last, null);
  }
}
