// Procedural sound: ambient beds, footsteps, birds, traffic, splashes and UI chimes. No audio files.
export class Sound {
  constructor() { this.ctx = null; this.enabled = true; this.volume = 0.6; this.t = 0; this.nextBird = 2; }
  prepare() {
    if (this.preparedContext || this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // Opening the device can block for a full frame or more. Leave sources silent
    // until Play, which also supplies the activation needed by autoplay policies.
    try { this.preparedContext = new AC(); } catch { return; }
    const sampleRate = 48000, length = sampleRate * 3;
    const white = new Float32Array(length), brown = new Float32Array(length);
    let last = 0;
    for (let i = 0; i < length; i++) {
      white[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * white[i]) / 1.02;
      brown[i] = last * 3.5;
    }
    this.noise = { sampleRate, white, brown };
  }
  start() {
    if (!this.enabled) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    this.prepare();
    const ctx = this.preparedContext;
    if (!ctx) return;
    this.ctx = ctx;
    this.preparedContext = null;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    this.master = ctx.createGain(); this.master.gain.value = this.enabled ? this.volume : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    this.master.connect(comp); comp.connect(ctx.destination);
    const noise = this.noise;
    const white = ctx.createBuffer(1, noise.white.length, noise.sampleRate), brown = ctx.createBuffer(1, noise.brown.length, noise.sampleRate);
    white.getChannelData(0).set(noise.white); brown.getChannelData(0).set(noise.brown);
    this.white = white; this.brown = brown;
    this.noise = null;
    const bed = (buf, type, freq, q = 0.7, spatial = false) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0; src.loopEnd = 3;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      const p = spatial && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      src.connect(f); f.connect(g);
      if (p) { g.connect(p); p.connect(this.master); } else g.connect(this.master);
      src.start(0, Math.random() * 2.5);
      return { src, f, g, p };
    };
    this.city = bed(brown, 'lowpass', 320);
    this.wind = bed(white, 'bandpass', 500, 0.6);
    this.water = bed(brown, 'bandpass', 700, 1.2);
    this.hum = bed(brown, 'lowpass', 180);
    this.engine = bed(brown, 'lowpass', 140, 0.7, true);
    // Quiet filtered noise gives groups of students a nonverbal distant murmur.
    this.crowd = bed(white, 'bandpass', 700, 1.1, true);
    // fluorescent buzz for the corridor
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 400;
    this.buzz = ctx.createGain(); this.buzz.gain.value = 0; o.connect(of); of.connect(this.buzz); this.buzz.connect(this.master); o.start();
  }
  setEnabled(on, vol) {
    this.enabled = on; if (vol !== undefined) this.volume = vol;
    if (this.master) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.1);
  }
  ramp(node, v, k = 0.4) { if (node) node.g.gain.setTargetAtTime(v, this.ctx.currentTime, k); }
  // env: { inside, height, nearWater, day, carDist, carPan, crowdLevel, crowdPan, wind, swimming, season }
  update(dt, env) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.t += dt;
    const outside = env.inside ? 0 : 1;
    this.ramp(this.city, outside * (0.05 + 0.04 * env.day) * (env.height > 20 ? 0.6 : 1));
    const windAmt = outside * Math.min(0.13, 0.015 + env.height * 0.0016 + env.wind * 0.03) * (0.75 + 0.25 * Math.sin(this.t * 0.37) * Math.sin(this.t * 0.23));
    this.ramp(this.wind, windAmt, 0.8);
    this.wind.f.frequency.setTargetAtTime(380 + Math.sin(this.t * 0.31) * 120 + env.height * 3, this.ctx.currentTime, 0.5);
    this.ramp(this.water, outside * (env.swimming ? 0.16 : env.nearWater * 0.06), 0.5);
    this.ramp(this.hum, env.inside ? 0.06 : 0, 0.5);
    this.buzz.gain.setTargetAtTime(env.inside ? 0.004 : 0, this.ctx.currentTime, 0.5);
    const car = outside * Math.max(0, 1 - env.carDist / 45);
    this.ramp(this.engine, car * car * 0.14, 0.25);
    this.engine.f.frequency.setTargetAtTime(110 + car * 120, this.ctx.currentTime, 0.3);
    this.engine.p?.pan.setTargetAtTime((env.carPan ?? 0) * 0.8, this.ctx.currentTime, 0.25);
    const crowd = outside * (env.crowdLevel ?? 0) * (0.6 + 0.4 * env.day);
    // Smooth, irregular syllable-like fluctuations; not recorded or synthetic speech.
    const murmur = 0.78 + 0.12 * Math.sin(this.t * 2.7) + 0.10 * Math.sin(this.t * 4.3);
    this.ramp(this.crowd, crowd * murmur * 0.035, 0.35);
    this.crowd.p?.pan.setTargetAtTime((env.crowdPan ?? 0) * 0.65, this.ctx.currentTime, 0.35);
    // birds by day, outdoors, near the ground
    this.nextBird -= dt;
    if (this.nextBird <= 0) {
      this.nextBird = 1.5 + Math.random() * 5;
      if (outside && env.day > 0.4 && env.height < 25 && env.season !== 'winter') this.bird();
    }
  }
  env(attack, decay, peak = 1) {
    const g = this.ctx.createGain(); const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.master); return g;
  }
  noiseHit(freq, q, attack, decay, peak, type = 'bandpass', buf = this.white) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(this.env(attack, decay, peak)); s.start(0, Math.random() * 2); s.stop(this.ctx.currentTime + attack + decay + 0.05);
  }
  step(surface) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const v = 0.85 + Math.random() * 0.3;
    if (surface === 'grass') this.noiseHit(900 * v, 0.8, 0.005, 0.09, 0.09);
    else if (surface === 'tile') { this.noiseHit(2400 * v, 1.4, 0.002, 0.07, 0.12); this.noiseHit(300, 1, 0.002, 0.06, 0.08, 'lowpass', this.brown); }
    else if (surface === 'metal') this.noiseHit(3200 * v, 3, 0.002, 0.12, 0.1);
    else { this.noiseHit(1500 * v, 1.1, 0.002, 0.06, 0.09); this.noiseHit(220, 1, 0.002, 0.05, 0.07, 'lowpass', this.brown); }
  }
  land(h) { this.noiseHit(160, 0.8, 0.003, 0.18, Math.min(0.35, 0.1 + h * 0.03), 'lowpass', this.brown); }
  splash() { this.noiseHit(1200, 0.5, 0.01, 0.7, 0.35); this.noiseHit(400, 0.7, 0.01, 0.9, 0.3, 'lowpass', this.brown); }
  stroke() { this.noiseHit(900, 0.7, 0.05, 0.35, 0.08); }
  honk() { if (!this.ctx) return; for (let i = 0; i < 2; i++) this.tone(310 + Math.random() * 40, i * 0.18, 0.16, 0.05, 'sawtooth'); }
  tick() { this.noiseHit(5200, 6, 0.001, 0.025, 0.04); }
  tone(freq, start, dur, peak = 0.12, type = 'sine') {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = this.ctx.createGain(); const t = this.ctx.currentTime + start;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  chime() { this.tone(880, 0, 0.35, 0.07); this.tone(1320, 0.09, 0.45, 0.06); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.09, 0.6, 0.08, 'triangle')); }
  pad() { [220, 277, 330, 440].forEach((f) => this.tone(f, 0, 4, 0.04, 'sine')); }
  bird() {
    if (!this.ctx) return;
    const base = 2400 + Math.random() * 2200; const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const o = this.ctx.createOscillator(); o.type = 'sine';
      const t = this.ctx.currentTime + i * (0.09 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), t);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), t + 0.06);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; o.connect(g); g.connect(pan); pan.connect(this.master); } else { o.connect(g); g.connect(this.master); }
      o.start(t); o.stop(t + 0.1);
    }
  }
}
