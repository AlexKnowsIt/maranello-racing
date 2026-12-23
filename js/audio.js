// Motorsound und Effekte komplett synthetisch über WebAudio.
export class Sound {
  constructor() { this.on = true; }
  start(spec) {
    if (!this.c) { try { this.init(); } catch { return; } } this.c.resume(); this.spec = spec; const v = spec.cyl;
    this.harm = spec.f1 ? [[1, .5], [2, .26], [.5, .18], [3, .1]] : v === 12 ? [[1, .42], [.5, .3], [1.5, .2], [2, .16]] : [[1, .4], [.5, .42], [.25, .22], [1.5, .1]];
    this.osc.forEach((o, i) => (o.g.gain.value = this.harm[i][1] * .5));
  }
  init() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.master = c.createGain(); this.master.gain.value = .5; const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    this.eng = c.createGain(); this.eng.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.2; const sh = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 2.6); } sh.curve = cv;
    const mix = c.createGain(); mix.connect(sh).connect(this.lp).connect(this.eng).connect(this.master);
    this.osc = [0, 1, 2, 3].map(i => { const o = c.createOscillator(), g = c.createGain(); o.type = i === 1 ? 'square' : 'sawtooth'; o.detune.value = [0, 6, -7, 3][i]; o.connect(g).connect(mix); o.start(); return { o, g }; });
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const ns = (type, f, Q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.master); s.start(); return { b, g }; };
    this.wind = ns('lowpass', 500, .4); this.tyre = ns('bandpass', 950, 5); this.dirt = ns('lowpass', 260, .7); this.scr = ns('bandpass', 2400, 1.2); this.turbo = ns('bandpass', 5200, 9);
  }
  update(p, inp, dt) {
    if (!this.c || !this.spec) return; const t = this.c.currentTime, s = this.spec, set = (a, v, k = .04) => a.setTargetAtTime(v, t, k), f = p.rpm / 60 * s.cyl / 2, x = p.rpm / s.red, on = this.on ? 1 : 0;
    this.osc.forEach((o, i) => set(o.o.frequency, Math.max(20, f * this.harm[i][0] * (1 + (Math.random() - .5) * .006)), .015)); const load = p.shiftT > 0 ? .15 : .35 + inp.throttle * .65;
    set(this.lp.frequency, 260 + x * 2600 + load * x * (s.f1 ? 5200 : 3400)); set(this.eng.gain, on * (.1 + .2 * load * (.4 + x * .6)), .03); set(this.wind.g.gain, on * Math.min(.34, (p.speed / 95) ** 2 * .3)); set(this.wind.b.frequency, 300 + p.speed * 14);
    set(this.tyre.g.gain, on * Math.min(.26, (p.off < .3 ? p.slip : 0) * 1.1 + p.spin * .2), .05); set(this.tyre.b.frequency, 780 + p.speed * 6 + Math.random() * 60); set(this.dirt.g.gain, on * (p.off > .3 ? Math.min(.5, p.speed * .02) : 0)); set(this.scr.g.gain, on * (p.scrape && p.speed > 4 ? .16 : 0), .03); set(this.turbo.g.gain, on * (s.turbo ? load * x * .035 : 0));
  }
  quiet() { if (this.c) for (const g of [this.eng, this.wind.g, this.tyre.g, this.dirt.g, this.scr.g, this.turbo.g]) g.gain.setTargetAtTime(0, this.c.currentTime, .08); }
  tone(fs, d = .12, type = 'triangle', v = .18, gap = .07) { if (!this.c || !this.on) return; fs.forEach((f, i) => { const t = this.c.currentTime + i * gap, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.master); o.start(t); o.stop(t + d); }); }
  crash(v) { if (!this.c || !this.on) return; const t = this.c.currentTime, s = this.c.createBufferSource(), g = this.c.createGain(), b = this.c.createBiquadFilter(); s.buffer = this.noise; b.type = 'lowpass'; b.frequency.value = 500 + v * 2600; g.gain.setValueAtTime(Math.min(.8, .2 + v), t); g.gain.exponentialRampToValueAtTime(.001, t + .22 + v * .3); s.connect(b).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + .6); }
  coin() { this.tone([1320, 1760, 2640], .16, 'triangle', .14, .055); } good() { this.tone([523, 659, 784, 1047], .3, 'triangle', .16, .09); } beep(hi) { this.tone([hi ? 1046 : 523], hi ? .5 : .16, 'square', .1); }
  bell() { for (let i = 0; i < 3; i++) setTimeout(() => this.tone([392, 784, 1175, 1570], 2.2, 'sine', .1, 0), i * 900); }
}
