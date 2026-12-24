// Motorsound und Effekte komplett synthetisch über WebAudio: Zündfolge als Obertonreihe, Auspuffresonanzen, Raumhall.
const KLANG = { // Resonanzen des Auspuffs (Hz), Schärfe
  f1: [820, 3100, 1], ibrida: [430, 1750, .75], dodici: [720, 2700, .9], quaranta: [340, 1350, .6], testa: [520, 1900, .7] };
export class Sound {
  constructor() { this.on = true; }
  start(spec) {
    if (!this.c) { try { this.init(); } catch { return; } } this.c.resume(); if (this.spec === spec) return; this.spec = spec; const id = spec.f1 ? 'f1' : spec.detail, [a, b, s] = KLANG[id] || KLANG.ibrida; this.sharp = s; this.f1.frequency.value = a; this.f2.frequency.value = b;
    this.osc.forEach((o, i) => o.o.setPeriodicWave(this.wave(spec.cyl, i ? .52 : 1.15)));
  }
  wave(cyl, fall) { // Grundton = ein Arbeitsspiel (zwei Umdrehungen); Zündordnung laut, Bank- und Nebenordnungen geben Rauheit
    const N = 128, re = new Float32Array(N), im = new Float32Array(N); let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let h = 1; h < N; h++) { const o = h / cyl, a = h % cyl === 0 ? o ** -fall : h % (cyl / 2) === 0 ? .42 * (o + .5) ** -fall : .07 * Math.exp(-h / 50), p = R() * 6.283; re[h] = a * Math.cos(p); im[h] = a * Math.sin(p); } return this.c.createPeriodicWave(re, im);
  }
  init() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), G = (v = 0, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, B = (type, f, Q = 1, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.gain.value = gain; return b; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination); this.master = G(.6, comp);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 1.5, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-i / c.sampleRate * 4.6); } const conv = c.createConvolver(); conv.buffer = ir; this.wet = G(0, conv); conv.connect(G(.9, comp));
    // Motor: zwei Klangfarben (Schub, Last) → Sättigung → Resonanzen → Tiefpass
    this.eng = G(0, this.master); this.eng.connect(this.wet); this.lp = B('lowpass', 900, .8); this.lp.connect(this.eng); this.f1 = B('peaking', 430, 1.1, 8); this.f2 = B('peaking', 1750, 1.4, 6); this.f1.connect(this.f2).connect(this.lp);
    const sh = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 2.2 + .18) - .17; } sh.curve = cv; sh.oversample = '2x'; sh.connect(this.f1);
    this.osc = [0, 1, 2].map(i => { const o = c.createOscillator(), g = G(0, sh); o.detune.value = [0, 4, -9][i]; o.connect(g); o.start(); return { o, g }; });
    const ns = (type, f, Q, to = this.master) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = B(type, f, Q), g = G(0, to); s.connect(b).connect(g); s.start(0, Math.random()); return { b, g }; };
    this.wind = ns('lowpass', 500, .4); this.tyre = ns('bandpass', 950, 7); this.tyre2 = ns('bandpass', 1450, 9); this.roll = ns('lowpass', 180, .8); this.dirt = ns('lowpass', 320, .7); this.scr = ns('bandpass', 2400, 1.2); this.turbo = ns('bandpass', 5200, 14); this.rasp = ns('bandpass', 700, 1.6, sh);
    this.pan = c.createStereoPanner ? c.createStereoPanner() : G(1); this.pan.connect(this.master); this.pan.connect(this.wet); this.geg = ns('lowpass', 700, .5, this.pan); { const o = c.createOscillator(), g = G(0), l = B('lowpass', 1500, .7); o.type = 'sawtooth'; o.connect(l).connect(g).connect(this.pan); o.start(); this.go = { o, g }; }
  }
  // nah: { d Abstand, vr Annäherung in m/s, pan -1..1, v Tempo, rennen } des nächsten Autos, raum: 0 frei … 1 Halle
  update(p, inp, dt, nah, raum = 0) {
    if (!this.c || !this.spec) return; const t = this.c.currentTime, s = this.spec, set = (a, v, k = .04) => a.setTargetAtTime(v, t, k), x = p.rpm / s.red, on = this.on ? 1 : 0, cut = p.shiftT > 0 ? .12 : 1; this.ld = (this.ld || 0) + ((inp.throttle * cut) - (this.ld || 0)) * Math.min(1, dt * 16); const load = this.ld, w = 1 + (Math.random() - .5) * .008;
    for (const o of this.osc) set(o.o.frequency, Math.max(6, p.rpm / 120 * w), .012); set(this.osc[0].g.gain, .55 - load * .2); set(this.osc[1].g.gain, load * (.35 + .5 * this.sharp * x)); set(this.osc[2].g.gain, load * .3 * x); set(this.rasp.g.gain, load * .1 * (.4 + x)); set(this.rasp.b.frequency, p.rpm / 120 * s.cyl * 1.5);
    set(this.lp.frequency, 420 + x * 2300 + load * (900 + x * 8200 * this.sharp)); set(this.eng.gain, on * (.07 + .1 * x + .2 * load * (.45 + x * .55)), .03); set(this.wet.gain, .05 + raum * .75, .2);
    set(this.wind.g.gain, on * Math.min(.36, (p.speed / 95) ** 2 * .32) * (1 - (p.draft || 0) * .45)); set(this.wind.b.frequency, 300 + p.speed * 16); set(this.roll.g.gain, on * (p.air ? 0 : Math.min(.3, p.speed * .005 + (p.rumble || 0) * 6)));
    const sl = Math.min(1, (p.off < .3 && !p.air ? p.slip * 3.2 : 0) + p.spin * .5); set(this.tyre.g.gain, on * sl * .34, .05); set(this.tyre.b.frequency, 700 + p.speed * 7 + sl * 260 + Math.random() * 50); set(this.tyre2.g.gain, on * Math.max(0, sl - .35) * .3, .05); set(this.tyre2.b.frequency, 1250 + p.speed * 9 + Math.random() * 90);
    set(this.dirt.g.gain, on * (p.off > .3 && !p.air ? Math.min(.6, p.speed * .024) : 0)); set(this.scr.g.gain, on * (p.scrape && p.speed > 4 ? .18 : 0), .03); set(this.turbo.g.gain, on * (s.turbo ? (p.boost || 0) * x * .05 : 0)); set(this.turbo.b.frequency, 3000 + (p.boost || 0) * x * 5200);
    if (nah) { const k = on / (1 + nah.d * nah.d / 90), dp = 340 / (340 - Math.max(-90, Math.min(90, nah.vr))); if (this.pan.pan) set(this.pan.pan, nah.pan * .8, .05); set(this.geg.g.gain, k * Math.min(.5, .1 + nah.v * .012)); set(this.geg.b.frequency, (400 + nah.v * 18) * dp); set(this.go.o.frequency, (nah.rennen ? 120 + (nah.v * 9) % 260 : 45 + nah.v * 3.2) * dp, .02); set(this.go.g.gain, k * (nah.rennen ? .2 : .07)); } else { set(this.geg.g.gain, 0); set(this.go.g.gain, 0); }
  }
  quiet() { if (this.c) for (const g of [this.eng, this.wind.g, this.tyre.g, this.tyre2.g, this.roll.g, this.dirt.g, this.scr.g, this.turbo.g, this.geg.g, this.go.g]) g.gain.setTargetAtTime(0, this.c.currentTime, .08); }
  burst(type, f0, f1, Q, v, d, at = 0) { if (!this.c || !this.on) return; const t = this.c.currentTime + at, s = this.c.createBufferSource(), g = this.c.createGain(), b = this.c.createBiquadFilter(); s.buffer = this.noise; b.type = type; b.Q.value = Q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g); g.connect(this.master); g.connect(this.wet); s.start(t, Math.random() * 1.5); s.stop(t + d + .02); }
  pop(v = 1) { this.burst('lowpass', 1900 + Math.random() * 1600, 180, 1.2, .5 * v, .07 + Math.random() * .05); } // Fehlzündung
  blow() { this.burst('bandpass', 4200, 1100, 2.2, .2, .32); } // Abblasventil
  shift() { this.burst('lowpass', 420, 90, .8, .34, .09); }
  tone(fs, d = .12, type = 'triangle', v = .18, gap = .07) { if (!this.c || !this.on) return; fs.forEach((f, i) => { const t = this.c.currentTime + i * gap, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.master); o.start(t); o.stop(t + d); }); }
  crash(v) { this.burst('lowpass', 700 + v * 2800, 160, .8, Math.min(.9, .25 + v), .24 + v * .35); if (v > .25) this.burst('bandpass', 2600, 1500, 5, Math.min(.35, v * .4), .3, .03); }
  coin() { this.tone([1320, 1760, 2640], .16, 'triangle', .14, .055); } good() { this.tone([523, 659, 784, 1047], .3, 'triangle', .16, .09); } beep(hi) { this.tone([hi ? 1046 : 523], hi ? .5 : .16, 'square', .1); }
  bell() { for (let i = 0; i < 3; i++) setTimeout(() => this.tone([392, 784, 1175, 1570], 2.2, 'sine', .1, 0), i * 900); }
}
