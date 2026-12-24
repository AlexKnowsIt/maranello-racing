// Rennen, Gegner, Ideallinie. Strecken entstehen aus Wegpunkten auf dem echten Straßennetz.
import * as THREE from 'three';
import { C } from './map.js';
import { buildCar, CARS } from './cars.js';
import { LL } from './landmarks.js';
import { textBoard } from './textures.js';

// w: Wegpunkte in Metern (x Ost, z Süd) um das Werk, raw: Punkte, die ohne Straßengraph direkt verbunden werden
export const RACES = [
  { id: 'fiorano', n: 'Pista di Fiorano', laps: 3, opp: 5, race: 1 },
  { id: 'giro', n: 'Giro di Maranello', laps: 3, opp: 5, w: [[-100, 250], [22, 625], [620, 130], [545, 72, 1], [60, -40, 1], [-155, 50]], serv: 1 },
  { id: 'quartiere', n: 'Giro del Quartiere', laps: 5, opp: 3, w: [[158, 404, 1], [231, 294, 1], [322, 258, 1], [482, 285, 1], [393, 442, 1], [331, 432, 1]] },
  { id: 'fabbrica', n: 'Fabbrica Sprint', laps: 1, opp: 0, factory: 1 },
  { id: 'superstrada', n: 'Superstrada Modena', laps: 1, opp: 0, traffic: 1, w: [[545, -500], [-3990, -2350], [900, -10600]] },
  { id: 'collina', n: 'Salita in Collina', laps: 1, opp: 4, w: [[322, 258, 1], [231, 294, 1], [158, 404, 1], [20, 700], [-1000, 4950]] },
  { id: 'grangiro', n: 'Il Gran Giro', laps: 1, opp: 5, w: [[322, 258, 1], [231, 294, 1], [158, 404, 1], [545, -500], [-3990, -2350], [900, -10600], [4700, -7450], [3000, -4000], [2560, 0], [560, -60]] },
];
const G = 9.81;
export function grip(s, v) { return s.mu * (G + s.df * v * v * (s.f1 ? 1.2 : .55) / s.kg); }

export class Course {
  constructor(map, def) {
    this.def = def; const race = c => c === C.RACE, road = c => c <= C.RESIDENTIAL, serv = c => c <= C.SERVICE; let p;
    if (def.race) { const v = map.adj.findIndex(a => a.length && map.ec[a[0]] === C.RACE), e0 = map.ec.findIndex(c => c === C.RACE); p = []; let e = e0; do { for (let k = map.es[e] + (p.length ? 1 : 0); k < map.es[e + 1]; k++) p.push([map.X[k], map.Z[k], map.L[k], 5]); e = map.adj[map.eb[e]].find(q => map.ea[q] === map.eb[e]); } while (e !== e0 && e !== undefined); }
    else if (def.factory) { const a = map.path([[545, 72, 1], [60, -40, 1], [22, -45, 1], [-8, -72, 1], [-8, -92, 1]], serv) || [], raw = [[-9, -101], [-18, -107], [-80, -127], [-153, -150], [-159.5, -146], [-164, -136], [-171.5, -126], [-172, -114], [-164, -107.5], [-151, -106]], b = map.path([[-160, -110, 1], [-155, 50]], serv) || []; p = [...a, ...raw.map(q => [...q, 0, 4]), ...b]; }
    else p = map.path(def.w, def.serv ? serv : road, def.laps > 1);
    if (!p) { this.fail = true; return; } this.loop = def.laps > 1; if (this.loop && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 3) p.pop();
    // Schleifen entfernen (Route fährt in eine Sackgasse und zurück) und gleichmäßig alle 4 m abtasten
    const q = [p[0]]; for (let i = 1; i < p.length; i++) if (Math.hypot(p[i][0] - q.at(-1)[0], p[i][1] - q.at(-1)[1]) > .3) q.push(p[i]); if (this.loop) q.push(q[0]); const st = 4, out = []; let rest = 0; for (let i = 0; i + 1 < q.length; i++) { const l = Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); let d = rest; for (; d < l; d += st) { const t = d / l; out.push([0, 1, 2, 3].map(k => q[i][k] + (q[i + 1][k] - q[i][k]) * t)); } rest = d - l; }
    const n = this.n = out.length; this.len = n * st; this.st = st; this.c = out; const at = i => this.loop ? (i % n + n) % n : Math.max(0, Math.min(n - 1, i)); this.at = at;
    // Ideallinie: Gummiband innerhalb der Fahrbahn
    this.nx = []; for (let i = 0; i < n; i++) { const a = out[at(i - 2)], b = out[at(i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; this.nx.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]); }
    const off = new Float32Array(n), hw = out.map(o => Math.max(.2, o[3] - 1.5)); for (let it = 0; it < 70; it++) for (let i = 0; i < n; i++) { if (!this.loop && (i < 2 || i > n - 3)) continue; const a = at(i - 2), b = at(i + 2), P = k => [out[k][0] + this.nx[k][0] * off[k], out[k][1] + this.nx[k][1] * off[k]], A = P(a), B = P(b), mx = (A[0] + B[0]) / 2 - out[i][0], mz = (A[1] + B[1]) / 2 - out[i][1]; let o = mx * this.nx[i][0] + mz * this.nx[i][1]; off[i] = Math.max(-hw[i], Math.min(hw[i], off[i] + (o - off[i]) * .8)); }
    this.x = out.map((o, i) => o[0] + this.nx[i][0] * off[i]); this.z = out.map((o, i) => o[1] + this.nx[i][1] * off[i]); this.lift = out.map(o => o[2]); this.hw = out.map(o => o[3]);
    this.k = this.x.map((_, i) => { const a = at(i - 3), b = at(i + 3), x1 = this.x[i] - this.x[a], z1 = this.z[i] - this.z[a], x2 = this.x[b] - this.x[i], z2 = this.z[b] - this.z[i], l1 = Math.hypot(x1, z1), l2 = Math.hypot(x2, z2); return l1 < 1 || l2 < 1 ? 0 : Math.abs(Math.atan2(x1 * z2 - z1 * x2, x1 * x2 + z1 * z2)) / ((l1 + l2) / 2); });
  }
  profile(s, f = 1) { // erlaubtes Tempo je Punkt für ein Auto; f skaliert die Haftung
    const n = this.n, v = new Float32Array(n), vt = s.top / 3.6; for (let i = 0; i < n; i++) { let q = vt; for (let k = 0; k < 6; k++) q = Math.min(vt, Math.sqrt(grip(s, q) * f / Math.max(1e-4, this.k[i]))); v[i] = Math.max(6, q); }
    for (let r = 0; r < (this.loop ? 2 : 1); r++) for (let i = n - 1; i >= 0; i--) { if (!this.loop && i === n - 1) continue; const j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] ** 2 + 2 * grip(s, v[j]) * f * .8 * this.st)); } return v;
  }
  ideal(s) { const v = this.profile(s, .82); let t = 0, q = 0; for (let l = 0; l < this.def.laps; l++) for (let i = 0; i < this.n; i++) { q = Math.min(v[i], Math.sqrt(q * q + 2 * Math.min(grip(s, q) * .75, s.kw * 850 / Math.max(q, 8) / s.kg) * this.st)); t += this.st / Math.max(q, 5); } return t; }
}

export class Race {
  constructor(game, course) {
    this.g = game; this.c = course; const c = course, s = game.car.spec, P = game.phys; this.t = -3.6; this.prog = 0; this.idx = 0; this.done = false; this.vp = c.profile(s, .92); this.pos = 1; this.laps = c.def.laps; this.total = c.len * this.laps - (c.loop ? 0 : 60);
    this.par = c.ideal(s); this.gold = [1.1, 1.24, 1.45].map(f => this.par * f); const g0 = c.def.opp ? 4 + Math.ceil(c.def.opp / 2) * 2 : 3;
    const start = i => { const k = c.at(i), k2 = c.at(k + 1); return [c.c[k][0], c.c[k][1], Math.atan2(c.c[k2][0] - c.c[k][0], c.c[k2][1] - c.c[k][1]), k]; }; const n = c.def.opp, base = c.loop ? 0 : g0;
    const [x, z, yaw, k0] = start(base - (n ? g0 : 0)); P.reset(x, z, yaw, game.map.h(x, z) + c.lift[k0] + .1); this.idx = k0; this.s0 = this.prog = c.loop && n ? -g0 * c.st : k0 * c.st;
    this.opp = []; const ids = s.f1 ? ['f1'] : Object.keys(CARS).filter(k => k !== 'f1'), cols = ['#f2c200', '#123a7a', '#eceae4', '#15503a', '#101114', '#c1121a']; for (let i = 0; i < n; i++) { const car = buildCar(ids[(i + 1) % ids.length], cols[i % 6]); game.scene.add(car.root); const sk = .74 + .18 * i / Math.max(1, n - 1), row = g0 / 2 - 1 - (i >> 1); this.opp.push({ car, s: (base ? base : 0) * c.st - (row + (i & 1) * .5) * 2 * c.st - (n && base ? 0 : 0) , off: (i & 1 ? 1 : -1) * 1.7, v: 0, sk, prof: c.profile({ ...s, mu: s.mu * (.9 + .1 * sk) }, sk), rot: 0, yaw, push: 0, name: ['Rossi', 'Bianchi', 'Moretti', 'Galli', 'Conti', 'Ferri'][i] }); }
    if (n && base) this.opp.forEach(o => { o.s = Math.max(4, o.s); });
    this.line(); this.gate(); this.bogen(k0); game.leben.zuschauer(c);
  }
  line() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.75, 0, -.5, 0, 0, .35, 0, 0, .95, -.75, 0, .1, .75, 0, -.5, .75, 0, .1], 3)); g.setIndex([0, 3, 1, 3, 2, 1, 4, 1, 5, 5, 1, 2]); this.ln = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 }), 46); this.ln.frustumCulled = false; this.ln.renderOrder = 6; this.g.scene.add(this.ln); }
  bogen(k0) { // aufblasbarer Startbogen quer über die Straße, die Pfosten stehen außerhalb der Fahrbahn
    const c = this.c, m = this.g.map, i = c.at(this.c.loop ? 0 : k0 + 5), j = c.at(i + 1), G = this.sb = new THREE.Group(), w = c.hw[i] + 1.1, rot = new THREE.MeshPhysicalMaterial({ color: 0xc0140f, roughness: .45, clearcoat: .5 }), H = 5.6, x = c.c[i][0], z = c.c[i][1]; this.g.scene.add(G); if (c.def.race) return; // Fiorano hat ein festes Portal
    const p = new THREE.CatmullRomCurve3([[-w, -.3], [-w * 1.01, H * .55], [-w * .93, H * .93], [-w * .7, H], [w * .7, H], [w * .93, H * .93], [w * 1.01, H * .55], [w, -.3]].map(q => new THREE.Vector3(q[0], q[1], 0)), false, 'catmullrom', .35), t = new THREE.Mesh(new THREE.TubeGeometry(p, 60, .42, 14), rot); t.castShadow = true; G.add(t);
    const T = new THREE.MeshLambertMaterial({ map: textBoard(c.def.n.toUpperCase(), { bg: '#c0140f', fg: '#fff', w: 1024, h: 128 }), emissive: 0xffffff, emissiveIntensity: this.g.night ? .5 : .06 }); T.emissiveMap = T.map; for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, w * .17), T); b.position.set(0, H, s * .44); if (s < 0) b.rotation.y = Math.PI; G.add(b); }
    G.position.set(x, m.h(x, z) + c.lift[i], z); G.rotation.y = Math.atan2(c.c[j][0] - x, c.c[j][1] - z);
  }
  gate() { const g = this.gt = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd23a }), f = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 6, 8), m); p.position.set(s * 6.2, 3, 0); g.add(p); } const b = new THREE.Mesh(new THREE.BoxGeometry(12.7, .3, .3), m); b.position.y = 6; g.add(b); const q = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 6), f); q.position.y = 3; g.add(q); this.g.scene.add(g); this.cpN = Math.max(3, Math.round(this.c.len / 260)); }
  dispose() { const s = this.g.scene; this.opp.forEach(o => s.remove(o.car.root)); s.remove(this.ln, this.gt, this.sb); this.g.leben.fest = []; }
  get lap() { return Math.min(this.laps, Math.max(1, Math.floor(Math.max(0, this.prog) / this.c.len) + 1)); }
  update(dt) {
    const c = this.c, P = this.g.phys, m = this.g.map, was = this.t; this.t += dt; if (was < 0) { const a = Math.ceil(-was), b = Math.ceil(-this.t); if (a !== b && b < 4) this.g.count(b); }
    // Fortschritt des Spielers: nächster Punkt in einem Fenster nach vorn, Abkürzen zählt daher nicht
    let bi = this.idx, bd = 1e9; for (let d = -6; d < 34; d++) { const i = c.at(this.idx + d), q = Math.hypot(c.c[i][0] - P.x, c.c[i][1] - P.z); if (q < bd) { bd = q; bi = c.loop ? this.idx + d : i; } } this.dist = bd; if (bd < 32) { this.prog += (bi - this.idx) * c.st; this.idx = c.loop ? bi : c.at(bi); if (c.loop && Math.abs(this.idx) > 1e7) this.idx = c.at(this.idx); }
    const k = c.at(this.idx), k2 = c.at(this.idx + 2), dir = Math.atan2(c.c[k2][0] - c.c[k][0], c.c[k2][1] - c.c[k][1]); this.wrong = P.vx > 6 && Math.cos(P.yaw - dir) < -.4;
    const cp = c.len / this.cpN, nx = (Math.floor(Math.max(0, this.prog) / cp) + 1) * cp, gi = c.at(Math.round(nx / c.st)); this.cp = Math.floor(Math.max(0, this.prog) / cp); if (this.lastCp !== undefined && this.cp > this.lastCp) this.g.snd.tone([880, 1320], .1, 'triangle', .1); this.lastCp = this.cp; { const g2 = c.at(gi + 1), x = c.c[gi][0], z = c.c[gi][1]; this.gt.position.set(x, m.h(x, z) + c.lift[gi], z); this.gt.rotation.y = Math.atan2(c.c[g2][0] - x, c.c[g2][1] - z); this.gt.visible = nx < this.total + 20; }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(1.25, 1, 1.9), col = new THREE.Color(); let n = 0;
    for (let j = 3; j < 95 && n < 46; j += 2) { if (!c.loop && this.idx + j > c.n - 3) break; const i = c.at(this.idx + j), i2 = c.at(i + 1), x = c.x[i], z = c.z[i]; E.set(0, Math.atan2(c.x[i2] - x, c.z[i2] - z), 0); M.compose(V.set(x, m.h(x, z) + c.lift[i] + .13, z), Q.setFromEuler(E), S); this.ln.setMatrixAt(n, M); const need = P.speed ** 2 - this.vp[i] ** 2, a = need / (2 * j * c.st * grip(this.g.car.spec, P.speed)); col.setHSL(a > .75 ? 0 : a > .35 ? .09 : .37, 1, .5); this.ln.setColorAt(n++, col); }
    this.ln.count = n; this.ln.instanceMatrix.needsUpdate = true; if (this.ln.instanceColor) this.ln.instanceColor.needsUpdate = true;
    const go = this.t >= 0; let ahead = 0; for (const o of this.opp) {
      const i = c.at(Math.floor(o.s / c.st)), gap = o.s - this.prog, rub = gap > 160 ? .86 : gap > 50 ? .94 : gap < -220 ? 1.14 : gap < -50 ? 1.05 : 1; let tv = o.prof[i] * rub; const sp = this.g.car.spec, acc = Math.min(grip(sp, o.v) * .72, sp.kw * 800 / Math.max(o.v, 8) / sp.kg) * (.86 + .14 * o.sk) * (gap < -50 ? 1.12 : 1);
      if (o.fin) tv = 12; let want = o.off; for (const q of this.opp) if (q !== o) { const d = q.s - o.s; if (d > 0 && d < 9 && Math.abs(q.off - o.off) < 1.9) { tv = Math.min(tv, q.v * .98); want = q.off + (o.off > q.off ? 2.1 : -2.1); } } { const d = this.prog - o.s; if (d > 0 && d < 10 + o.v * .15 && !this.done && Math.abs(this.latP(k, P) - this.latO(o, i)) < 1.9) want += this.latP(k, P) > this.latO(o, i) ? -2.2 : 2.2; }
      const room = Math.max(.3, c.hw[i] - 1.1); want = Math.max(-room, Math.min(room, want)); o.off += (want - o.off) * Math.min(1, dt * 1.6); if (go) { o.v += Math.max(-grip(sp, o.v) * .95 * dt, Math.min(acc * dt, tv - o.v)); o.v = Math.max(0, o.v); o.s += o.v * dt; if (o.s > 60) o.off *= 1 - dt * .12; } if (!c.loop && o.s > c.len - 12) { o.s = c.len - 12; o.v = 0; o.car.root.visible = false; } // Ziel erreicht: Straße frei machen
      if (o.s >= this.total && !o.fin) o.fin = this.t;
      const f = o.s / c.st, a = c.at(Math.floor(f)), b = c.at(a + 1), t = f - Math.floor(f), L = (A) => A[a] + (A[b] - A[a]) * t, lx = L(c.x), lz = L(c.z), nxx = c.nx[a][0], nz = c.nx[a][1]; let lat = (lx - c.c[a][0]) * nxx + (lz - c.c[a][1]) * nz, tot = Math.max(-c.hw[a] + 1.1, Math.min(c.hw[a] - 1.1, lat + o.off)); const cx = lx + nxx * (tot - lat), cz = lz + nz * (tot - lat), y = m.h(cx, cz) + L(c.lift) + .06; const yw = o.x === undefined ? o.yaw : Math.hypot(cx - o.x, cz - o.z) > .03 ? Math.atan2(cx - o.x, cz - o.z) : o.yaw; let dy = Math.atan2(Math.sin(yw - o.yaw), Math.cos(yw - o.yaw)); o.yaw += dy * Math.min(1, dt * 9); o.x = cx; o.z = cz; o.rot += o.v * dt / .35; const R = o.car.root; const fy = m.h(cx + Math.sin(o.yaw) * 2, cz + Math.cos(o.yaw) * 2) - m.h(cx - Math.sin(o.yaw) * 2, cz - Math.cos(o.yaw) * 2); R.position.set(cx, y, cz); R.rotation.set(-fy / 4, o.yaw, 0, 'YXZ'); o.car.wheels.forEach((w, q) => { w.sp.rotation.x = o.rot; if (q < 2) w.st.rotation.y = Math.max(-.4, Math.min(.4, dy * 3)); }); o.car.brake.emissiveIntensity = tv < o.v - 1 ? 3 : .35;
      const dx = P.x - cx, dz = P.z - cz; if (o.car.root.visible && dx * dx + dz * dz < 36 && Math.abs(P.y - y) < 2) for (const A of [1.2, -1.2]) for (const B of [1.2, -1.2]) { const ax = P.x + Math.sin(P.yaw) * A - cx - Math.sin(o.yaw) * B, az = P.z + Math.cos(P.yaw) * A - cz - Math.cos(o.yaw) * B, d = Math.hypot(ax, az); if (d < 1.75 && d > .01) { const pv = P.contact(ax / d, az / d, (1.75 - d) * .7, A, Math.sin(o.yaw) * o.v, Math.cos(o.yaw) * o.v, -.5); o.off -= (ax * nxx + az * nz) / d * .12; if (pv > 1) { o.v *= A > 0 ? 1.02 : .93; this.g.snd.crash(pv / 22); } } }
      if (o.fin || o.s > this.prog) ahead++; }
    if (!this.done) this.pos = ahead + 1; if (!this.done && this.prog >= this.total && go) { this.done = true; this.g.finish(this); }
  }
  latP(k, P) { const c = this.c; return (P.x - c.c[k][0]) * c.nx[k][0] + (P.z - c.c[k][1]) * c.nx[k][1]; }
  latO(o, i) { const c = this.c; return (c.x[i] - c.c[i][0]) * c.nx[i][0] + (c.z[i] - c.c[i][1]) * c.nx[i][1] + o.off; }
  respawn() { const c = this.c, k = c.at(this.idx), k2 = c.at(k + 2), x = c.c[k][0], z = c.c[k][1]; this.g.phys.reset(x, z, Math.atan2(c.c[k2][0] - x, c.c[k2][1] - z), this.g.map.h(x, z) + c.lift[k] + .1); }
}
