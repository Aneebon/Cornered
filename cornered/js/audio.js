// Recorded sounds, placed in the stage.
// Each one goes: recording > wall filter > HRTF panner. When walls block the straight line, a second copy
// is played from the corner the sound would really come around, so your ears point you at the way in.

const FEET = new Set(['concrete', 'metal', 'gravel', 'water', 'wood', 'carpet']);
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), R = Math.random;

export class Sound {
  constructor(ctx) {
    this.ctx = ctx || null; this.volume = 0.8; this.world = null; this.log = []; this.loops = []; this.wet = 0.3; this.map = null; this.onHear = null; this.score = 0.6; this.tune = null;
    this.ear = { x: 0, y: 1.6, z: 0 };
  }

  // Bytes can be fetched before the first click; decoding needs the audio context that the click creates.
  fetch(base = 'snd/') { return this.bytes ||= Promise.all([fetch(base + 'bank.json').then(r => r.json()), ...['bank.wav', 'talk.mp3', 'hum.mp3', 'drips.mp3', 'air.mp3', 'm1.mp3', 'm2.mp3', 'm3.mp3', 'm4.mp3'].map(f => fetch(base + f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }))]); }
  async start() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C({ latencyHint: 'interactive' }); }
    const c = this.ctx; if (c.state === 'suspended' && !c.startRendering) c.resume(); if (this.master) return this.ready;
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.2; this.muff = c.createBiquadFilter(); this.muff.type = 'lowpass'; this.muff.frequency.value = 20000; this.master.connect(this.muff); this.muff.connect(comp); this.clean = c.createGain(); this.clean.gain.value = this.volume; this.clean.connect(comp); comp.connect(c.destination); this.music = c.createGain(); this.music.gain.value = this.volume * this.score; this.music.connect(this.muff);
    this.send = c.createGain(); this.verb = c.createConvolver(); this.send.gain.value = this.wet; this.send.connect(this.verb); this.verb.connect(this.master); this.room(false);
    return this.ready = this.fetch().then(async ([map, ...b]) => { const [bank, talk, hum, drips, air, ...parts] = await Promise.all(b.map(x => c.decodeAudioData(x.slice(0)))); this.map = map; this.bank = bank; this.talk = talk; this.beds = { hum, drips, air }; this.parts = parts; if (this.world) this.enter(this.world, this.dark); });
  }

  // Echo, worked out from a real room: every bounce off four walls, floor and ceiling up to the fourth order,
  // each a little duller than the last, then a dense tail whose highs die first.
  room(dark) {
    const c = this.ctx, sr = c.sampleRate, len = dark ? 2.4 : 1.7, n = Math.ceil(len * sr), b = c.createBuffer(2, n, sr), [W, H, D] = dark ? [2.6, 3.2, 15] : [9, 3.2, 12], src = [W * 0.42, 1.5, D * 0.38], ears = [[W * 0.55 - 0.1, 1.6, D * 0.52], [W * 0.55 + 0.1, 1.6, D * 0.52]], keep = dark ? 0.8 : 0.76;
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), e = ears[ch], hits = [];
      for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = -4; z <= 4; z++) { const o = Math.abs(x) + Math.abs(y) + Math.abs(z); if (!o || o > 5) continue; const im = (k, L, s) => k * L + (k & 1 ? L - s : s), dist = Math.hypot(im(x, W, src[0]) - e[0], im(y, H, src[1]) - e[1], im(z, D, src[2]) - e[2]); hits.push([dist / 343, Math.pow(keep, o) / dist, o]); }
      for (const [t, g, o] of hits) { const i = Math.floor(t * sr), w = 2 + o * 3; if (i + w * 3 >= n) continue; for (let k = 0; k < w * 3; k++) d[i + k] += g * 1.5 * Math.exp(-k / w) / Math.sqrt(w) * (R() < 0.5 && o > 2 ? -1 : 1); }
      let l1 = 0, l2 = 0, l3 = 0; const on = dark ? 0.03 : 0.045; for (let i = 0; i < n; i++) { const t = i / sr, x = R() * 2 - 1; l1 += (x - l1) * 0.5; l2 += (x - l2) * 0.12; l3 += (x - l3) * 0.025; const up = Math.min(1, Math.max(0, (t - 0.008) / on)); d[i] += up * ((l1 - l2) * 0.10 * Math.exp(-t * (dark ? 6.5 : 9)) + (l2 - l3) * 0.34 * Math.exp(-t * (dark ? 3.4 : 5)) + l3 * 0.5 * Math.exp(-t * (dark ? 2.6 : 3.8))); }
    }
    this.verb.buffer = b;
  }

  enter(world, dark) {
    this.world = world; this.dark = dark; this.quiet(); if (!this.bank) return; this.room(dark); const c = this.ctx;
    const bed = (buf, gain, pos) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = true; s.loopStart = 0.06; s.loopEnd = buf.duration - 0.06; g.gain.value = 0; s.connect(g); const l = { s, g, gain, pos }; if (pos) { l.f = c.createBiquadFilter(); l.f.type = 'lowpass'; l.p = this.panner(pos.x, 1, pos.z, 1.8, 1.4); g.connect(l.f); l.f.connect(l.p); l.p.connect(this.master); } else g.connect(this.master); s.start(0, R() * buf.duration * 0.8); this.loops.push(l); };
    bed(this.beds.air, dark ? 0.2 : 0.08); for (const [n, x, z, g] of world.def.loops) bed(this.beds[n], g, { x, z }); this.beat = 0; this.play();
  }
  // The score is four recordings of the same 24 seconds, started together. How tense things are decides how much of each you hear.
  play() { const c = this.ctx, at = c.currentTime + 0.05; this.tune = this.parts.map(b => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.25; s.loopEnd = 24.25; g.gain.value = 0; s.connect(g); g.connect(this.music); s.start(at, 0.25); return { s, g, v: 0 }; }); this.tuneT = 0; }
  tension(h, alarm) {
    if (!this.tune || !this.ctx) return; const now = this.ctx.currentTime; if (now < this.tuneT) return; this.tuneT = now + 0.12; const up = (a, b) => { const x = cl((h - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, want = [0.42 + 0.3 * h, 0.85 * up(0.18, 0.5), 0.9 * up(0.42, 0.75), Math.max(0.85 * up(0.7, 0.92), alarm ? 0.3 : 0)];
    this.tune.forEach((t, i) => { if (Math.abs(want[i] - t.v) < 0.01) return; t.g.gain.setTargetAtTime(want[i], now, want[i] > t.v ? 0.5 : 2.2); t.v = want[i]; });
  }
  setMusic(v) { this.score = v; if (this.music) this.music.gain.setTargetAtTime(this.volume * v, this.ctx.currentTime, 0.05); }
  quiet() { for (const t of this.tune || []) { try { t.s.stop(); } catch { /* already stopped */ } t.g.disconnect(); } this.tune = null; for (const l of this.loops) { try { l.s.stop(); } catch { /* already stopped */ } l.g.disconnect(); l.p?.disconnect(); } this.loops = []; }
  // After a flashbang the world goes quiet and dull for a moment; the ringing does not.
  deafen(k) { if (!this.ctx || !this.muff) return; const t = this.ctx.currentTime, f = this.muff.frequency; f.cancelScheduledValues(t); f.setValueAtTime(320, t); f.setValueAtTime(320, t + 1.1 * k); f.exponentialRampToValueAtTime(20000, t + 1.1 * k + 2.6); }
  hush(on) { if (this.ctx && this.master) this.master.gain.setTargetAtTime(on ? this.volume * 0.12 : this.volume, this.ctx.currentTime, 0.08); if (this.music) this.music.gain.setTargetAtTime(this.volume * this.score * (on ? 0.25 : 1), this.ctx.currentTime, 0.2); }
  setVolume(v) { this.volume = v; if (this.master) { this.master.gain.value = v; this.clean.gain.value = v; this.music.gain.value = v * this.score; } }

  listen(p, yaw, pitch, dt = 0) {
    this.ear = { x: p.x, y: p.y, z: p.z }; if (!this.ctx) return;
    const l = this.ctx.listener, cp = Math.cos(pitch), f = [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp], u = [Math.sin(yaw) * Math.sin(pitch), cp, Math.cos(yaw) * Math.sin(pitch)];
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2]; l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2]; }
    else { l.setPosition(p.x, p.y, p.z); l.setOrientation(...f, ...u); }
    // Four times a second: how open is this space, and what do the machines sound like from here?
    if ((this.beat = (this.beat ?? 0) - dt) > 0 || !this.world || !this.master) return; this.beat = 0.25; const now = this.ctx.currentTime;
    let open = 0; for (let i = 0; i < 8; i++) { const a = i * 0.785; open += Math.min(12, this.world.ray({ x: p.x, y: 1.5, z: p.z }, { x: Math.cos(a), y: 0, z: Math.sin(a) }, 12).t) / 8; }
    this.wet = cl(0.12 + open * 0.05, 0.14, 0.46); this.send.gain.setTargetAtTime(this.wet, now, 0.2);
    for (const q of this.loops) { let g = q.gain; if (q.pos) { const m = this.world.muffle(p.x, p.y, p.z, q.pos.x, 1, q.pos.z); g *= m.gain; q.f.frequency.setTargetAtTime(m.cutoff, now, 0.15); } q.g.gain.setTargetAtTime(g, now, 0.2); }
  }

  panner(x, y, z, ref, roll = 1.15) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 90; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); return p; }
  voice(name, gain, rate, when, out) { if (name === 'carpet') { name = 'concrete'; gain *= 0.4; rate *= 0.8; } const t = this.map?.[name]; if (!t) return null; const L = this.last ||= {}; let k = (R() * t.length) | 0; if (t.length > 1 && k === L[name]) k = (k + 1) % t.length; L[name] = k; const [o, d, spoken] = t[k], c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = spoken ? this.talk : this.bank; s.playbackRate.value = rate * (spoken ? 1 : 0.95 + R() * 0.1); g.gain.value = gain; s.connect(g); g.connect(out); s.start(c.currentTime + when, o, d); return s; }

  // A sound at a place in the stage.
  at(name, x, y, z, gain = 1, { ref = 2.4, rate = 1, delay = 0 } = {}) {
    const e = this.ear, W = this.world, m = W ? W.muffle(e.x, e.y, e.z, x, y, z) : { gain: 1, cutoff: 17000, walls: 0, loss: 0 }, dist = Math.hypot(x - e.x, z - e.z);
    let bend = null;
    if (W && m.walls && dist < 26) { const p = W.path(e.x, e.z, x, z); if (p) { let L = 0, k = -1, q = e; for (let i = 0; i < p.length; i++) { L += Math.hypot(p[i].x - q.x, p[i].z - q.z); q = p[i]; if (k === i - 1 && !W.walk(e.x, e.z, q.x, q.z, w => w > 0)) k = i; } if (L < 34 && k >= 0) bend = { x: p[k].x, z: p[k].z, L, turns: p.length - k }; } }
    const far = d => ref / (ref + 1.15 * Math.max(0, d - ref)); let loud = gain * m.gain * far(dist);
    if (bend) { const d1 = Math.hypot(bend.x - e.x, bend.z - e.z); bend.gain = gain * 0.6 * Math.pow(0.8, bend.turns - 1) * far(bend.L) / far(d1); loud = Math.max(loud, bend.gain * far(d1)); }
    this.log.push({ name, x, z, gain, walls: m.walls, loss: m.loss, dist, loud, bend: !!bend }); if (this.log.length > 200) this.log.shift();
    this.onHear?.(name, x, z, loud, bend);
    if (!this.map || loud < 0.004) return;
    const c = this.ctx, wire = (gn, cut, px, pz, when) => { const f = c.createBiquadFilter(), p = this.panner(px, y, pz, ref), wet = c.createGain(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.3; wet.gain.value = 0.7; f.connect(p); p.connect(this.master); p.connect(wet); wet.connect(this.send); const s = this.voice(name, gn, rate, when + delay, f); if (s) s.onended = () => { p.disconnect(); wet.disconnect(); }; };
    wire(gain * m.gain, m.cutoff, x, z, dist / 343); if (bend) wire(bend.gain, Math.max(900, 7500 * Math.pow(0.72, bend.turns)), bend.x, bend.z, bend.L / 343);
  }

  // A sound in the player's own hands or head. Shots ring the room far more than a footstep does; feet fall left, then right.
  own(name, gain = 1, rate = 1, delay = 0) {
    if (!this.map) return; const c = this.ctx, g = c.createGain(), w = c.createGain(), feet = FEET.has(name); w.gain.value = name === 'gun' || name === 'shotgun' ? 2.1 : name === 'gunQuiet' ? 0.7 : feet ? 0.8 : 1; let out = g;
    if (feet && c.createStereoPanner) { out = c.createStereoPanner(); this.foot = -(this.foot || 1); out.pan.value = this.foot * 0.16; g.connect(out); } out.connect(name === 'ring' ? this.clean : this.master); if (name !== 'ring') { out.connect(w); w.connect(this.send); } const s = this.voice(name, gain, rate, delay, g); if (s) s.onended = () => { g.disconnect(); out.disconnect(); w.disconnect(); };
  }
}
