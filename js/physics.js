// Fahrphysik: Zweispurmodell als "Fahrrad" mit Reifenkennlinie, fester Zeitschritt. Bewusst arcadig: Lenkhilfe und Gegenlenken inklusive.
import { C } from './map.js';
const G = 9.81, DT = 1 / 240;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class CarPhysics {
  constructor(spec, map) { this.s = spec; this.m = map; this.a = spec.wb * .54; this.b = spec.wb - this.a; this.surf = {}; this.damage = 0;
    // Gangstufen: letzter Gang erreicht Topspeed bei Nenndrehzahl
    const vt = spec.top / 3.6, v1 = spec.f1 ? 24 : 18; this.vg = Array.from({ length: spec.gears }, (_, i) => v1 * (vt * 1.03 / v1) ** (i / (spec.gears - 1)) );
    this.reset(0, 0, 0); }
  reset(x, z, yaw, y) { Object.assign(this, { x, z, yaw, vx: 0, vy: 0, r: 0, steer: 0, y: y ?? this.m.h(x, z), vyy: 0, air: 0, gear: 0, rpm: this.s.idle, pitch: 0, roll: 0, gp: 0, gr: 0, slip: 0, spin: 0, ax: 0, ay: 0, acc: 0, hit: 0, scrape: 0, shiftT: 0, nitro: this.nitro ?? 0, off: 0, wheelRot: 0, brk: 0, fric: 1, boost: 0, draft: 0, rumble: 0, hv: 0, hvv: 0, pv: 0, rv: 0, wh: [0, 0, 0, 0] }); this.m.surface(x, z, this.y + 1, this.surf); this.y = this.surf.y; }
  get speed() { return Math.hypot(this.vx, this.vy); }
  // Weltgeschwindigkeit
  get wx() { return Math.sin(this.yaw) * this.vx + Math.cos(this.yaw) * this.vy; }
  get wz() { return Math.cos(this.yaw) * this.vx - Math.sin(this.yaw) * this.vy; }
  setWorld(wx, wz) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.vx = wx * s + wz * c; this.vy = wx * c - wz * s; }

  update(dt, inp, world) {
    const s = this.s; this.hit *= Math.exp(-dt * 8); this.scrape = 0; this.acc = Math.min(.1, this.acc + dt);
    this.m.surface(this.x, this.z, this.y, this.surf); this.under();
    while (this.acc >= DT) { this.acc -= DT; this.step(DT, inp); }
    if (world) this.walls(world);
    // Fahrwerk: Bodenhöhe unter jedem Rad legt die Lage fest, der Aufbau schwingt als Feder-Dämpfer-System nach
    const k = 1 - Math.exp(-dt * 11), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), H = this.wh, e = s.wb / 2, q = this.b4 ||= [0, 0, 0, 0], race = this.surf.road >= 0 && this.m.ec[this.m.E[this.surf.road]] === C.RACE, amp = this.off > .3 ? .022 * Math.min(1, this.off) : .0022; let rum = 0;
    if (!this.air) { for (let i = 0; i < 4; i++) { const a = i & 1 ? -.8 : .8, b = i < 2 ? e : -e, x = this.x + cy * a + sy * b, z = this.z - sy * a + cy * b, S = this.m.surface(x, z, this.y + .3, TMP), curb = race && S.rand > -.1 && S.rand < 1.2 && Math.sin((x + z) * 4.2) > 0 ? .03 : 0, r = (Math.sin(x * 1.7 + z * 2.3) + Math.sin(x * 4.1 - z * 3.7) * .6) * amp + curb; rum = Math.max(rum, Math.abs(r)); q[i] = S.y + r; }
      const f = (q[0] + q[1]) / 2, b = (q[2] + q[3]) / 2, l = (q[0] + q[2]) / 2, r = (q[1] + q[3]) / 2, m = (f + b) / 2; this.gp += (Math.atan2(b - f, 2 * e) - this.gp) * k; this.gr += (Math.atan2(l - r, 1.6) - this.gr) * k;
      for (let i = 0; i < 4; i++) { const plan = m + (i < 2 ? -1 : 1) * Math.tan(this.gp) * e + (i & 1 ? -1 : 1) * Math.tan(this.gr) * .8; H[i] += (clamp(q[i] - plan, -.07, .07) - H[i]) * Math.min(1, dt * 45); } } else for (let i = 0; i < 4; i++) H[i] += (-.07 - H[i]) * Math.min(1, dt * 9);
    this.rumble = this.air ? 0 : rum * Math.min(1, this.speed / 12);
    const w = s.f1 ? 24 : 12.5, D = 2 * w * (s.f1 ? .6 : .38), soft = s.f1 ? .32 : 1, pt = clamp(-this.ax * .0052 * soft, -.07, .085) + (H[2] + H[3] - H[0] - H[1]) / (4 * e), rt = clamp(this.ay * .0062 * soft, -.095, .095) + (H[0] + H[2] - H[1] - H[3]) / 3.2, ht = (H[0] + H[1] + H[2] + H[3]) / 4, n = 2, h = dt / n;
    for (let i = 0; i < n; i++) { this.pv += ((pt - this.pitch) * w * w - D * this.pv) * h; this.pitch = clamp(this.pitch + this.pv * h, -.12, .12); this.rv += ((rt - this.roll) * w * w - D * this.rv) * h; this.roll = clamp(this.roll + this.rv * h, -.13, .13); this.hvv += ((ht - this.hv) * w * w - D * this.hvv) * h; this.hv = clamp(this.hv + this.hvv * h, -.07, .08); }
    this.wheelRot += this.vx / s.rw * dt + this.spin * dt * 40;
  }
  under() {
    const k = this.surf.road, cl = k < 0 ? -1 : this.m.ec[this.m.E[k]], code = k < 0 ? this.m.code(this.x, this.z) : 0;
    const hard = k >= 0 || [5, 6, 12, 15].includes(code); this.off = cl === C.TRACK ? .45 : k >= 0 ? 0 : hard ? .12 : code === 9 ? 1.4 : 1;
    this.fric = cl === C.TRACK ? .78 : k >= 0 ? 1 : hard ? .95 : code === 9 ? .5 : .66;
  }
  step(dt, inp) {
    const s = this.s, v = Math.abs(this.vx), m = s.kg; let thr = inp.throttle, br = inp.brake, rev = false;
    if (this.vx < 1.2 && br > .1 && thr < .1) { rev = true; thr = br; br = 0; } else if (this.vx < -.5 && thr > .1) { br = thr; thr = 0; }
    // Lenkung: maximaler Winkel sinkt mit dem Tempo so, dass der Vorderreifen knapp hinter dem Haftungsmaximum bleibt
    const mu = s.mu * this.fric, N = m * G + s.df * 1.0 * v * v * (s.f1 ? 1.2 : .55), grip = mu * N / m, peak = .135, geo = Math.min(.58, Math.atan(s.wb * grip * 1.05 / Math.max(9, v * v)) + peak * .62);
    const slipA = v > 4 ? Math.atan2(this.vy, v) : 0; let target = inp.steer * geo; if (this.vx > 4) target += clamp(slipA * .72 - this.r * .035, -.5, .5) * (inp.assist ?? 1); // Lenkhilfe fängt Drifts ab
    const rate = (Math.abs(inp.steer) > .02 ? 3.4 : 5.5) * (1.15 - Math.min(.5, v / 130)); this.steer += clamp(target - this.steer, -rate * dt, rate * dt); this.steer = clamp(this.steer, -.66, .66);
    // Antrieb
    const pw = s.kw * 1000 * (inp.nitro ? 1.38 : 1), vt = s.top / 3.6 * (inp.nitro ? 1.12 : 1) * (this.off ? 1 - this.off * .28 : 1);
    if (this.shiftT > 0) this.shiftT -= dt;
    const vgear = this.vg[this.gear]; if (this.shiftT <= 0 && !rev) { if (v > vgear * .985 && this.gear < s.gears - 1 && thr > .1) { this.gear++; this.shiftT = s.f1 ? .04 : .09; } else if (this.gear > 0 && v < this.vg[this.gear - 1] * (thr > .5 ? .74 : .6)) { this.gear--; this.shiftT = .06; } }
    // Drehmomentverlauf je Gang und Ladedruck (Hybrid und F1 füllen das Turboloch elektrisch)
    this.boost += ((s.turbo ? thr * clamp(this.rpm / s.red * 1.7, .2, 1) : 0) - this.boost) * dt * (thr > .1 ? 3.2 : 9); const nx = this.rpm / s.red, kurve = Math.max(.8, 1 - 1.3 * (nx - .8) ** 2) * (s.turbo ? s.f1 || s.awd ? .95 + .05 * this.boost : .76 + .24 * this.boost : 1);
    let F = 0; if (rev) F = -thr * m * 4.5 * (this.vx > -13 ? 1 : 0); else if (thr > 0 && this.shiftT <= 0) F = thr * Math.min(pw * .94 * kurve / Math.max(v, 7), mu * N * (s.awd ? 1.05 : .8)) * (v < vt ? 1 : 0);
    const cd = s.kw * 1000 * .82 / (s.top / 3.6) ** 3; F -= Math.sign(this.vx) * (cd * v * v * (1 - .34 * this.draft) + m * (.12 + this.off * (1.2 + v * .055)));
    if (thr < .05 && !rev) F -= Math.sign(this.vx) * m * .9; // Motorbremse
    let B = br * mu * N * .96; if (inp.hand) B = Math.max(B, m * 3.4); const vmin = B * dt / m; this.brk = br;
    // Reifen
    const Fzf = N * this.b / s.wb - this.ax * m * .11, Fzr = N * this.a / s.wb + this.ax * m * .11, low = clamp((v - 1.5) / 3.5, 0, 1), vv = Math.max(v, 2.2), dir = this.vx < 0 ? -1 : 1;
    const af = Math.atan2(this.vy + this.a * this.r, vv) - this.steer * dir, ar = Math.atan2(this.vy - this.b * this.r, vv), tyre = (al, k) => Math.sin(1.42 * Math.atan(k * al)), usedR = clamp((F > 0 ? F * (s.awd ? .55 : 1) : 0) / (mu * Fzr), 0, 1);
    const rg = (inp.hand ? .42 : 1.06) * Math.sqrt(1 - usedR * usedR * .42) * (1 - .1 * (br > .6 ? 1 : 0)), Fyf = -mu * Fzf * tyre(af, 11), Fyr = -mu * Fzr * rg * tyre(ar, 13);
    if (!this.air) {
      const ax = F / m, bx = Math.sign(this.vx) * Math.min(Math.abs(this.vx), vmin), c = Math.cos(this.steer), sn = Math.sin(this.steer);
      const nvx = this.vx + (ax + this.vy * this.r * low - Math.abs(Fyf * sn) / m * .55 * dir) * dt - bx; let nvy = this.vy + ((Fyf * c + Fyr) / m - this.vx * this.r) * dt * low, nr = this.r + (this.a * Fyf * c - this.b * Fyr) / (m * this.a * this.b * 1.12) * dt * low;
      if (low < 1) { const kr = this.vx * Math.tan(this.steer) / s.wb, q = 1 - Math.exp(-dt * 26 * (1 - low)); nr += (kr - nr) * q; nvy += (kr * this.b - nvy) * q; }
      if (inp.hand && v > 7) nr += inp.steer * dt * 2.4; nr *= 1 - dt * .9; // Handbremse stellt das Heck an
      this.ax += ((nvx - this.vx) / dt - this.vy * this.r - this.ax) * dt * 14; this.ay += (((Fyf + Fyr) / m) - this.ay) * dt * 14;
      // Hangabtrieb
      this.vx = nvx + Math.sin(this.gp) * G * .8 * dt; this.vy = nvy; this.r = nr;
      if (thr < .02 && br < .02 && Math.abs(this.vx) < .25) { this.vx *= .96; this.vy *= .9; this.r *= .9; }
    }
    this.slip = low * Math.max(0, Math.max(Math.abs(ar) - .1, (Math.abs(af) - .15) * .6)); this.spin = !this.air && thr > .9 && v < 9 && !rev ? 1 - v / 9 : 0;
    this.yaw += this.r * dt; this.x += this.wx * dt; this.z += this.wz * dt;
    // Höhe: folgt der Fahrbahn, hebt über Kuppen ab
    const gy = this.surf.y; if (this.air) { this.vyy -= G * dt; this.y += this.vyy * dt; if (this.y <= gy) { this.hit = Math.max(this.hit, clamp(-this.vyy / 12, 0, 1) * .6); this.hvv += this.vyy * .35; this.y = gy; this.air = 0; this.vyy = 0; } else this.air += dt; }
    else { const vy = (gy - this.y) / dt; this.vyG = (this.vyG ?? 0) + (clamp(vy, -30, 30) - (this.vyG ?? 0)) * Math.min(1, dt * 25); if (gy < this.y - .22 && v > 12) { this.air = dt; this.vyy = clamp(this.vyG, -3, 6); } else this.y += (gy - this.y) * Math.min(1, dt * 30); }
    const want = rev ? s.idle + thr * (s.red - s.idle) * .4 : s.idle + (s.red - s.idle) * clamp(v / vgear, 0, 1.02) ** .8; const rv = v < 3 && inp.throttle > .1 ? s.idle + (s.red - s.idle) * .55 * inp.throttle : want; this.rpm += (clamp(rv, s.idle, s.red) - this.rpm) * Math.min(1, dt * (this.shiftT > 0 ? 30 : 16));
  }
  // Kollision: drei Kreise entlang der Längsachse gegen Wandsegmente [ax,az,bx,bz,(yu),(yo)]
  walls(world) {
    const m = this.m, L = this.s.f1 ? 1.95 : 1.55, R = .93, y = this.y; this.pushed = false;
    for (let it = 0; it < 2; it++) for (const off of [L, 0, -L]) {
      const test = (ax, az, bx, bz, r = R) => { const px = this.x + Math.sin(this.yaw) * off, pz = this.z + Math.cos(this.yaw) * off, dx = bx - ax, dz = bz - az; let t = ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1); t = clamp(t, 0, 1); const nx = px - ax - dx * t, nz = pz - az - dz * t, d = Math.hypot(nx, nz); if (d < r && d > 1e-4) this.contact(nx / d, nz / d, r - d, off); };
      const px = this.x, pz = this.z;
      for (const c of m.touching(px, pz, 6)) {
        for (const r of m.rails(c)) { if (Math.abs(r[0] - px) > 14 || Math.abs(r[1] - pz) > 14) continue; const g = m.h(r[0], r[1]), top = g + Math.max(r[4], r[5]) + .7, lo = r[6] ? top - 1.9 : g - 1; if (y < top && y + 1 > lo) test(r[0], r[1], r[2], r[3], R + .05); }
        for (const w of m.barr[c]) if (w[0] !== 2 && y < m.h(w[1], w[2]) + 1.2 && Math.min(w[1], w[3]) - 4 < px && Math.max(w[1], w[3]) + 4 > px && Math.min(w[2], w[4]) - 4 < pz && Math.max(w[2], w[4]) + 4 > pz) test(w[1], w[2], w[3], w[4], R + .08);
        for (const w of world.walls?.(c) || []) if ((px - w[0]) * w[4] + (pz - w[1]) * w[5] < 0 && Math.abs(w[0] - px) < 7 && Math.abs(w[1] - pz) < 7) /* Zäune halten nur von der Straße aus, so bleibt niemand im Garten gefangen */ test(w[0], w[1], w[2], w[3], R + .1);
        for (const [tx, tz, tr] of world.solids(c)) if (Math.abs(tx - px) < 5 && Math.abs(tz - pz) < 5) test(tx, tz, tx, tz, R + (tr || .22));
      }
      for (const c of m.touching(px, pz, 125)) for (const b of m.bIn[c]) if (b.x0 - 4 < px && b.x1 + 4 > px && b.z0 - 4 < pz && b.z1 + 4 > pz && y < m.h(b.cx, b.cz) + b.h) for (const w of m.bWalls(b)) test(w[0], w[1], w[2], w[3]);
      for (const w of world.extraWalls) if (Math.abs(w[0] - px) < 90 && Math.abs(w[1] - pz) < 90) test(w[0], w[1], w[2], w[3]);
    }
    const M = 25; if (this.x < m.x0 + M || this.x > m.x1 - M || this.z < m.z0 + M || this.z > m.z1 - M) { this.x = clamp(this.x, m.x0 + M, m.x1 - M); this.z = clamp(this.z, m.z0 + M, m.z1 - M); this.vx *= .9; this.edge = true; }
  }
  contact(nx, nz, depth, off, vox = 0, voz = 0, e = .25) {
    this.x += nx * depth; this.z += nz * depth; const wx = this.wx - vox, wz = this.wz - voz, vn = wx * nx + wz * nz; if (vn >= 0) return 0;
    const tx = wx + nx * -vn * (1 + e), tz = wz + nz * -vn * (1 + e), sp = Math.hypot(wx, wz), graze = 1 - Math.min(1, -vn / (sp + .1)), keep = .985 - .25 * (1 - graze);
    this.setWorld(tx * keep + vox, tz * keep + voz); const sx = Math.sin(this.yaw), cx = Math.cos(this.yaw), cross = off * (sx * nz - cx * nx); // Drehimpuls: schiebt das Auto parallel zur Wand
    this.r = clamp(this.r * .7 - cross * -vn * .09, -3, 3); this.hit = Math.max(this.hit, clamp(-vn / 14, 0, 1)); if (sp > 4) this.scrape = 1; this.cn = [nx, nz]; return -vn;
  }
}
const TMP = {};
