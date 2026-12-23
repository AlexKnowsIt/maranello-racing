// Handgebaute Orte: Werkshalle zum Durchfahren, Museum, Windkanal, Kirchen, Burgen, Ortsschilder, Ladenschilder.
import * as THREE from 'three';
import { Geo } from './world.js';
import { C, rnd } from './map.js';
import { CELL, cellUV, signAtlas, textBoard } from './textures.js';
import { buildCar, CARS } from './cars.js';

const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const LL = (m, lat, lon) => [(lon - m.w.origin[0]) * m.w.kx, -(lat - m.w.origin[1]) * m.w.ky];

export const PLACES = [ // [id, Name, x, z, Radius]; Beschreibung in i18n.js unter p.<id>
  ['museo', 'Museo Ferrari', -385, 250, 60],
  ['tor', 'Historisches Werkstor', -190, -45, 45],
  ['halle', 'Werkshalle', -80, -127, 45],
  ['windkanal', 'Galleria del Vento', 417, 109, 60],
  ['fiorano', 'Pista di Fiorano', -640, -330, 90],
  ['piazza', 'Piazza Libertà', 25, 740, 60],
  ['biagio', 'Chiesa di San Biagio', 35, 528, 45],
  ['mabic', 'MABIC', -88, 757, 40],
  ['cavallino', 'Ristorante Cavallino', -221, -62, 35],
  ['santuario', 'Santuario di Fiorano', -4291, -609, 70],
  ['spezzano', 'Castello di Spezzano', -1578, 1163, 80],
  ['formigine', 'Castello di Formigine', -1610, -4790, 90],
  ['sassuolo', 'Palazzo Ducale di Sassuolo', -6560, -960, 130],
  ['maranellovecchio', 'Maranello Vecchio', -632, 1336, 110],
  ['pavarotti', 'Casa Museo Pavarotti', 3430, -7320, 80],
];

export class Landmarks {
  constructor(map, world, scene) {
    this.m = map; this.w = world; this.g = new THREE.Group(); scene.add(this.g); this.anim = []; this.lights = [];
    this.white = new THREE.MeshStandardMaterial({ color: 0xf0efeb, roughness: .55 }); this.red = new THREE.MeshStandardMaterial({ color: 0xb3150f, roughness: .4 }); this.glass = new THREE.MeshPhysicalMaterial({ color: 0x5b7484, roughness: .08, metalness: .1, transparent: true, opacity: .62 }); this.steel = new THREE.MeshStandardMaterial({ color: 0xa9afb4, roughness: .35, metalness: .7 });
  }
  add(geo, mat, x, y, z, ry = 0, cast = true) { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = cast; q.receiveShadow = true; this.g.add(q); return q; }
  board(t, w, h, x, y, z, ry, o = {}) { const m = new THREE.MeshLambertMaterial({ map: textBoard(t, { w: 1024, h: Math.max(64, Math.round(1024 * h / w)), ...o }), emissive: 0xffffff, emissiveIntensity: 0 }); m.emissiveMap = m.map; this.lights.push(m); const q = this.add(new THREE.PlaneGeometry(w, h), m, x, y, z, ry, false); return q; }
  *build() {
    this.hall(); yield; this.museo(); yield; this.windkanal(); this.churches(); yield; this.shops(); yield; this.townSigns(); yield; this.track(); this.sculpture(); this.gate();
  }

  hall() {
    const m = this.m, b = m.hall; if (!b) return; const r = this.w.obb(b.p); let a = r.a; if (Math.cos(a) < 0) a += Math.PI; const g = new THREE.Group(); const y = m.h(r.x, r.z); g.position.set(r.x, y, r.z); g.rotation.y = -a; this.g.add(g); this.hallG = g; this.hallBox = { x: r.x, z: r.z, a, l: r.l, w: r.w };
    const L = r.l, W = r.w, H = 11, wall = new Geo(), D = new Geo(), K = cellUV; const wc = lin('#e9e6df');
    const side = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 6)); for (let i = 0; i < n; i++) { const p = t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], A = p(i / n), B = p((i + 1) / n); wall.quad([A[0], -1, A[1]], [B[0], -1, B[1]], [B[0], H, B[1]], [A[0], H, A[1]], K(CELL.WORKSBAND), wc); } };
    side(-L / 2, W / 2, L / 2, W / 2); side(L / 2, -W / 2, -L / 2, -W / 2);
    for (const s of [1, -1]) { side(s * L / 2, s * W / 2, s * L / 2, s * 8); side(s * L / 2, -s * 8, s * L / 2, -s * W / 2); wall.quad([s * L / 2, 6.5, s * 8], [s * L / 2, 6.5, -s * 8], [s * L / 2, H, -s * 8], [s * L / 2, H, s * 8], K(CELL.CORR), wc); }
    const me = wall.mesh(this.w.mat.wall, { cast: 1 }); g.add(me); const at = (geo, mat, x, yy, z, ry = 0, cast = false) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, yy, z); q.rotation.y = ry; q.castShadow = cast; q.receiveShadow = true; g.add(q); return q; };
    const roof = at(new THREE.BoxGeometry(L, .3, W), new THREE.MeshLambertMaterial({ color: 0xb9bbb9 }), 0, H + .15, 0, 0, true); roof.receiveShadow = true;
    const floor = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: .28, metalness: .05 }), lane = new THREE.MeshStandardMaterial({ color: 0x8e1712, roughness: .35 }), yel = lin('#e8bf1d'), red = lin('#b3150f'), grey = lin('#80868b'), dk = lin('#26292d'), wh = lin('#f1f1ee');
    const fl = at(new THREE.PlaneGeometry(L, W), floor, 0, .12, 0); fl.rotation.set(-Math.PI / 2, 0, 0); const la = at(new THREE.PlaneGeometry(L, 9), lane, 0, .14, 0); la.rotation.set(-Math.PI / 2, 0, 0);
    for (const s of [-1, 1]) D.box(0, .13, s * 4.6, L, .02, .16, yel);
    const tubes = new Geo(); for (let x = -L / 2 + 8; x < L / 2 - 4; x += 12) { D.box(x, H - 1.1, 0, .35, .5, W - 1, grey); for (const z of [-22, -11, 11, 22]) D.box(x, 0, z, .4, H - .6, .4, wh); for (const z of [-28, -16, -5.6, 5.6, 16, 28]) tubes.box(x + 6, H - 1.3, z, 8, .1, .35, [1, 1, 1]); }
    g.add(tubes.mesh(new THREE.MeshBasicMaterial({ color: 0xfffbf0 }), { receive: false }));
    // Montagelinien: Bänder, Hängebahn, Roboter, Werkzeugwände
    for (const z of [-8.6, 8.6]) { D.box(0, .1, z, L - 34, .35, 3, dk); for (let x = -L / 2 + 22; x < L / 2 - 20; x += 13) { D.box(x, 0, z + Math.sign(z) * 3.4, 3.2, 1.9, .5, x % 2 ? red : grey); D.box(x + 5, 0, z + Math.sign(z) * 3.6, 1.6, 1, .8, red); } }
    for (const z of [-16.5, 16.5, -27, 27]) { D.box(0, 5.2, z, L - 26, .2, .3, yel); for (let x = -L / 2 + 20; x < L / 2 - 18; x += 17) { D.box(x, 0, z, 5, .9, 2.6, grey); D.box(x + 7, 0, z, 1.4, 2.2, 3.4, dk); } }
    const robot = new Geo(); robot.box(0, 0, 0, .9, .5, .9, dk); robot.box(0, .5, 0, .55, 1.3, .55, lin('#d8551d')); this.robots = [];
    const arm = new Geo(); arm.box(0, 0, 0, .3, 1.5, .3, lin('#d8551d')); arm.box(.55, 1.4, 0, 1.4, .24, .24, lin('#d8551d')); arm.box(1.2, 1.0, 0, .16, .5, .16, dk); const ag = arm.geometry();
    for (let x = -L / 2 + 28; x < L / 2 - 24; x += 26) for (const s of [-1, 1]) { const q = new THREE.Mesh(robot.geometry(), this.w.mat.prop); q.position.set(x, .1, s * 12); g.add(q); const p = new THREE.Mesh(ag, this.w.mat.prop); p.position.set(x, 1.8, s * 12); g.add(p); this.robots.push([p, s > 0 ? Math.PI / 2 : -Math.PI / 2, x]); }
    g.add(D.mesh(this.w.mat.prop, {}));
    const ids = ['ibrida', 'dodici', 'quaranta', 'testa'], cols = ['#c1121a', '#c1121a', '#f2c200', '#c1121a', '#101114', '#c1121a']; this.lineCars = [];
    let n = 0; for (const z of [-8.6, 8.6]) for (let x = -L / 2 + 24; x < L / 2 - 22; x += 13) { const c = buildCar(ids[z < 0 ? 0 : 1], cols[n++ % 6]); if (n % 4 === 0) c.wheels.forEach(w => (w.st.visible = false)); c.root.position.set(x, .46, z); c.root.rotation.y = Math.PI / 2; c.root.traverse(o => { o.castShadow = false; }); g.add(c.root); this.lineCars.push([c.root, x, L]); }
    for (const [t, s] of [['ASSEMBLAGGIO', 1], ['BUON LAVORO', -1]]) { const q = this.board(t, 11, 1.5, 0, 0, 0, 0, { bg: '#b3150f', fg: '#fff' }); g.add(q); q.position.set(s * (L / 2 + .15), 8.6, 0); q.rotation.y = s * Math.PI / 2; }
    this.hallLight = new THREE.PointLight(0xfff3df, 0, 60, 1.2); this.hallLight.position.set(0, 8, 0); g.add(this.hallLight);
  }
  // Position im Hallensystem: [längs, quer]
  inHall(x, z) { const h = this.hallBox; if (!h) return null; const dx = x - h.x, dz = z - h.z, c = Math.cos(h.a), s = Math.sin(h.a), u = dx * c + dz * s, v = -dx * s + dz * c; return Math.abs(u) < h.l / 2 && Math.abs(v) < h.w / 2 ? [u, v] : null; }

  museo() {
    const m = this.m, b = m.B.find(b => b.name === 'Museo Galleria Ferrari'); if (!b) return; const y = m.h(b.cx, b.cz), r = this.w.obb(b.p); b.custom = true;
    const g = new Geo(), n = b.p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = [b.p[2 * i], b.p[2 * i + 1]], B = [b.p[2 * j], b.p[2 * j + 1]], l = Math.hypot(A[0] - B[0], A[1] - B[1]), q = Math.max(1, Math.round(l / 4)); for (let s = 0; s < q; s++) for (let f = 0; f < 2; f++) { const P = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], u = P(s / q), v = P((s + 1) / q); g.quad([v[0], y + f * 4 - (f ? 0 : 1), v[1]], [u[0], y + f * 4 - (f ? 0 : 1), u[1]], [u[0], y + f * 4 + 4, u[1]], [v[0], y + f * 4 + 4, v[1]], cellUV(CELL.GLASS), lin('#ffffff')); } }
    this.w.slab(b.p, y + 9, 1, g, lin('#f4f3ef')); this.g.add(g.mesh(this.w.mat.wall, { cast: 1 }));
    // Vorplatz auf der Straßenseite: rotes Vordach und Schriftzug
    const k = m.nearestSeg(b.cx, b.cz, c => c <= C.RESIDENTIAL), rx = m.X[k], rz = m.Z[k], d = Math.hypot(rx - b.cx, rz - b.cz), ux = (rx - b.cx) / d, uz = (rz - b.cz) / d; let t = d - 11; while (t > 5 && m.inBuilding(b.cx + ux * (t - 3), b.cz + uz * (t - 3), 0) === null) t -= 1;
    const px = b.cx + ux * (t + 1), pz = b.cz + uz * (t + 1), ry = Math.atan2(ux, uz); this.board('MUSEO', 12, 2.6, px + ux * .5, y + 10.6, pz + uz * .5, ry, { bg: '#b3150f', fg: '#fff' }); this.add(new THREE.BoxGeometry(12.4, 3, .5), this.red, px + ux * .15, y + 10.6, pz + uz * .15, ry);
    this.add(new THREE.BoxGeometry(16, .35, 6), this.red, px + ux * 2, y + 4.4, pz + uz * 2, ry);
    // Rennwagen auf Stelen (steht wirklich dort)
    const [fx, fz] = LL(m, 44.53024, 10.86152), f = buildCar('f1'), fy = m.h(fx, fz); f.root.position.set(fx, fy + 1.4, fz); f.root.rotation.set(-.16, 1, 0); this.g.add(f.root); this.add(new THREE.CylinderGeometry(.5, .9, 1.5, 12), this.white, fx, fy + .7, fz);
  }
  windkanal() { // geschlossene Röhre als umlaufender Ring
    const m = this.m, b = m.B.find(b => b.name === 'Galleria del Vento'); if (!b) return; b.custom = true; const r = this.w.obb(b.p), y = m.h(b.cx, b.cz), g = new THREE.Group(); g.position.set(r.x, y, r.z); g.rotation.y = -r.a; this.g.add(g); const L = r.l * .5, W = 6.2;
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pts.push(new THREE.Vector3(Math.sign(c) * Math.abs(c) ** .45 * L, 5.4, Math.sign(s) * Math.abs(s) ** .6 * W)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 3.1, 18, true), this.white); tube.castShadow = tube.receiveShadow = true; g.add(tube);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 12, 28), this.white); c.rotation.z = Math.PI / 2; c.position.set(s * L * .35, 5.6, W * s); c.castShadow = true; g.add(c); const f = new THREE.Mesh(new THREE.TorusGeometry(4.6, .25, 8, 30), this.steel); f.rotation.y = Math.PI / 2; f.position.set(s * L * .35 + 6 * s, 5.6, W * s); g.add(f); }
    for (let x = -L; x <= L; x += 7) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 3.2, 6), this.steel); p.position.set(x, 1.4, s * W); g.add(p); }
  }
  tower(x, z, h, w, o = {}) {
    const g = new Geo(), y = this.m.h(x, z) - 1, col = lin(o.col || '#d8a07a'), K = o.brick === false ? CELL.PLASTER : CELL.BRICK, n = Math.ceil(h / 5); const face = (y0, y1, k, w2 = w) => { const q = w2 / 2, P = [[-q, q], [q, q], [q, -q], [-q, -q]]; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; g.quad([x + a[0], y0, z + a[1]], [x + b[0], y0, z + b[1]], [x + b[0], y1, z + b[1]], [x + a[0], y1, z + a[1]], cellUV(k), col); } };
    for (let i = 0; i < n; i++) face(y + h * i / n, y + h * (i + 1) / n, i === n - 1 && !o.castle ? CELL.CHURCHWIN : K);
    if (o.castle) { g.box(x, y + h, z, w + .9, .7, w + .9, col, 0, cellUV(CELL.BRICK)); for (let i = -1.5; i < 2; i++) for (const s of [-1, 1]) { g.box(x + i * w / 3.4, y + h + .7, z + s * w / 2, w / 6, 1.1, .5, col); g.box(x + s * w / 2, y + h + .7, z + i * w / 3.4, .5, 1.1, w / 6, col); } }
    else { g.box(x, y + h, z, w + .8, .4, w + .8, lin('#e9e1d2')); g.add(new THREE.ConeGeometry(w * .72, w * (o.spire || 1), 4), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(x, y + h + .4 + w * (o.spire || 1) / 2, z), lin(o.roof || '#a9593b')); g.box(x, y + h + w * (o.spire || 1), z, .12, 1.6, .12, lin('#333')); g.box(x, y + h + w * (o.spire || 1) + 1, z, .8, .12, .12, lin('#333')); }
    this.g.add(g.mesh(this.w.mat.wall, { cast: 1 }));
    const q = w / 2; this.walls.push([x - q, z - q, x + q, z - q], [x + q, z - q, x + q, z + q], [x + q, z + q, x - q, z + q], [x - q, z + q, x - q, z - q]);
  }
  churches() {
    this.walls = []; const m = this.m;
    for (const b of m.B) if (b.k === 3 && b.a > 190) { // Campanile neben jeder größeren Kirche, sofern Platz ist
      const r = this.w.obb(b.p); for (const [u, v] of [[-.42, .5], [-.42, -.5], [.42, .5], [.42, -.5]]) { const c = Math.cos(r.a), s = Math.sin(r.a), w = 4.6, U = r.l * u, V = r.w * v + Math.sign(v) * (w / 2 + .3), x = r.x + c * U - s * V, z = r.z + s * U + c * V; if (m.onRoad(x, z, 4) || m.inBuilding(x, z, 0)) continue; this.tower(x, z, b.name?.includes('Biagio') ? 27 : 17 + rnd(x, z) * 8, w, { spire: b.name?.includes('Biagio') ? 1.7 : 1 + rnd(z, x), col: rnd(x, x) < .5 ? '#d49a74' : '#e3c7a0' }); break; }
    }
    const S = m.B.find(b => b.name === 'Beata Vergine del Castello'); if (S) { const y = m.h(S.cx, S.cz), R = 6.5; const d = this.add(new THREE.CylinderGeometry(R, R, 9, 8), new THREE.MeshLambertMaterial({ color: 0xe6c79c }), S.cx, y + 14, S.cz); d.castShadow = true; this.add(new THREE.SphereGeometry(R * 1.02, 20, 10, 0, 7, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8a8f8c }), S.cx, y + 18.5, S.cz); this.add(new THREE.CylinderGeometry(1.1, 1.1, 3, 8), this.white, S.cx, y + 26, S.cz); }
    const near = (lat, lon, off, h, w) => { let [x, z] = LL(m, lat, lon); for (const [dx, dz] of off) { let q = [x + dx, z + dz]; if (m.onRoad(...q, 3)) continue; this.tower(q[0], q[1], h, w, { castle: 1, col: '#c98f6b' }); } };
    near(44.5753, 10.8464, [[0, 0], [34, 12], [-20, 30]], 21, 7); near(44.5215, 10.8465, [[0, 0], [-24, 16]], 20, 8); near(44.51995, 10.85845, [[0, 0], [16, 12]], 17, 7);
  }
  gate() { // Werkstor an der Via Abetone
    const m = this.m, b = m.B.find(b => b.open && b.k === 10 && b.x0 < -150 && b.x0 > -190 && b.cz > -80 && b.cz < 60); if (!b) return; const k = m.segs[m.ci(-165, -60)].concat(m.segs[m.ci(-100, -50)]).find(k => m.ec[m.E[k]] === C.SERVICE && m.names[m.en[m.E[k]]]?.includes('Enzo Ferrari') && Math.abs(m.X[k] + 168) < 14); this.gateSeg = k;
    let best = null; const w = m.nearestSeg(-190, -40, c => c === C.SECONDARY); for (const q of m.bWalls(b)) { const x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2, d = m.proj(w, x, z)[0]; if (!best || d < best.d) best = { d, q }; }
    // Schriftzug über der Durchfahrt: Lücke in der Wandlinie suchen
    const p = b.p, n = p.length / 2; let hit = null; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(p[2 * j] - p[2 * i], p[2 * j + 1] - p[2 * i + 1]); for (let t = .05; t < 1; t += .05) { const x = p[2 * i] + (p[2 * j] - p[2 * i]) * t, z = p[2 * i + 1] + (p[2 * j + 1] - p[2 * i + 1]) * t; if (!m.onRoad(x, z, -1)) continue; const s = Math.hypot(x + 190, z + 45); if (!hit || s < hit.s) hit = { s, x, z, nx: (p[2 * j + 1] - p[2 * i + 1]) / l, nz: -(p[2 * j] - p[2 * i]) / l }; } }
    if (hit) { const y = m.h(hit.x, hit.z), ry = Math.atan2(hit.nx, hit.nz); this.board('FABBRICA', 9, 1.3, hit.x + hit.nx * .3, y + 5.7, hit.z + hit.nz * .3, ry, { bg: '#e9cf8a', fg: '#a3140e' }); this.gatePos = hit; }
  }
  track() {
    const m = this.m, e = m.ec.findIndex(c => c === C.RACE), k = m.es[e] + 16, x = m.X[k], z = m.Z[k], y = m.h(x, z), ry = Math.atan2(m.X[k + 1] - x, m.Z[k + 1] - z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; this.g.add(g); this.startLine = { k, x, z, ry };
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 7, .5), this.steel); p.position.set(s * 6.6, 3.5, 0); p.castShadow = true; g.add(p); } const b = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.5, .5), this.red); b.position.y = 6.6; b.castShadow = true; g.add(b);
    for (const s of [-1, 1]) { const q = this.board('PISTA DI FIORANO', 13, 1.2, 0, 6.6, s * .27, s > 0 ? 0 : Math.PI, { bg: '#b3150f', fg: '#fff' }); g.add(q); }
    const c = document.createElement('canvas'); c.width = 128; c.height = 16; const q = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { q.fillStyle = (i + j) & 1 ? '#fff' : '#111'; q.fillRect(i * 8, j * 8, 8, 8); } const f = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.2), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30 })); f.rotation.x = -Math.PI / 2; f.position.y = .14; f.renderOrder = 4; g.add(f);
    this.walls.push(...[-1, 1].map(s => { const px = x + Math.cos(ry) * 6.6 * s, pz = z - Math.sin(ry) * 6.6 * s; return [px, pz, px + .1, pz]; }));
    // Reifenstapel in der Haarnadel
    const tg = new Geo(); for (const kk of m.segs[m.ci(-530, -520)]) if (m.ec[m.E[kk]] === C.RACE && kk % 2 === 0) { const o = -8.6, px = m.X[kk] + m.NX[kk] * o, pz = m.Z[kk] + m.NZ[kk] * o; if (m.onRoad(px, pz, 2)) continue; for (let h = 0; h < 3; h++) tg.add(new THREE.CylinderGeometry(.55, .55, .3, 10), new THREE.Matrix4().makeTranslation(px, m.h(px, pz) + .15 + h * .31, pz), h & 1 ? lin('#c1121a') : lin('#e8e8e8')); } const t = tg.mesh(this.w.mat.prop, { cast: 1 }); if (t) this.g.add(t);
  }
  sculpture() { // Kreisverkehr am Werk: abstrakte Stahlbögen statt des geschützten Originals
    const [x, z] = LL(this.m, 44.53348, 10.87353), y = this.m.h(x, z); this.add(new THREE.CylinderGeometry(4, 4.6, 1.2, 24), this.white, x, y + .5, z); for (let i = 0; i < 5; i++) { const q = this.add(new THREE.TorusGeometry(5.4 - i * .7, .2, 8, 30, Math.PI * (.62 + i * .05)), i % 2 ? this.steel : this.red, x, y + 1.2, z, i * .5); q.rotation.z = .5 + i * .12; }
  }

  shops() {
    const m = this.m, L = [], P = [], used = new Map(), bgs = [['#ffffff', '#1a1a1a'], ['#1d3b2a', '#f4e8c8'], ['#7c1712', '#fff'], ['#20262d', '#f2d27a'], ['#f3e3bd', '#5a2a12'], ['#174a7c', '#fff']];
    for (const [x10, z10, name] of m.w.shops) { const x = x10 / 10, z = z10 / 10; let best = null; if (P.length >= 252) break;
      for (const c of m.touching(x, z, 45)) for (const b of m.bIn[c]) { if (b.custom || b === m.hall || b.k === 6 || b.k === 7 || b.a < 60 || x < b.x0 - 22 || x > b.x1 + 22 || z < b.z0 - 22 || z > b.z1 + 22) continue; const n = b.p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = b.p[2 * i], az = b.p[2 * i + 1], bx = b.p[2 * j], bz = b.p[2 * j + 1], l = Math.hypot(bx - ax, bz - az); if (l < 4.5) continue; const nx = (bz - az) / l, nz = -(bx - ax) / l, t = Math.max(2.2 / l, Math.min(1 - 2.2 / l, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l / l)), px = ax + (bx - ax) * t, pz = az + (bz - az) * t, fr = this.w.frontage(b, px, pz, nx, nz), d = Math.hypot(px - x, pz - z) - fr * 14; if (d < 24 && (!best || d < best.d)) best = { d, b, px, pz, nx, nz, i, l }; } }
      if (!best) continue; const key = best.b.i + '_' + best.i, u = used.get(key) || 0; if (u > 2) continue; used.set(key, u + 1); best.b.shop = true; best.h = Math.min(best.b.h - .5, 3.35) + u * .8; if (best.h > best.b.h) continue; P.push(best); const [bg, fg] = bgs[(rnd(x, z) * 6) | 0]; L.push([name, bg, fg]); }
    const at = signAtlas(L, 4), g = new Geo(); P.forEach((p, i) => { const hw = Math.min(2.4, p.l / 2 - .2), y = m.h(p.px, p.pz) + p.h, tx = -p.nz, tz = p.nx, o = .16, q = (s, h) => [p.px + p.nx * o - tx * s * hw, y + h, p.pz + p.nz * o - tz * s * hw]; const a = q(-1, -.34), b = q(1, -.34), c = q(1, .34), d = q(-1, .34); const n = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).cross(new THREE.Vector3(0, 1, 0)); n.x * p.nx + n.z * p.nz > 0 ? g.quad(a, b, c, d, at.uv[i], [1, 1, 1]) : g.quad(b, a, d, c, at.uv[i], [1, 1, 1]); });
    const mat = new THREE.MeshLambertMaterial({ map: at.map, vertexColors: true, emissive: 0xffffff, emissiveMap: at.map, emissiveIntensity: 0 }); this.lights.push(mat); const me = g.mesh(mat); if (me) this.g.add(me); this.shopCount = P.length;
  }
  townSigns() {
    const m = this.m, S = 60, nx = Math.ceil((m.x1 - m.x0) / S), nz = Math.ceil((m.z1 - m.z0) / S), r = new Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) r[j * nx + i] = m.comune(m.x0 + (i + .5) * S, m.z0 + (j + .5) * S); this.com = { r, nx, nz, S };
    const q = [], names = []; for (let e = 0; e < m.ec.length; e++) { if (m.ec[e] > C.UNCLASSIFIED || m.ec[e] < C.PRIMARY || m.ef[e] & 4) continue; const a = m.es[e], b = m.es[e + 1] - 1; let pk = a, pc = this.comune(m.X[a], m.Z[a]); for (let k = a + 1; k <= b; k++) { if ((k - a) % 4 && k !== b) continue; const c = this.comune(m.X[k], m.Z[k]); if (c !== pc && c && pc) { q.push([k, c, 1], [pk, pc, -1]); } pc = c; pk = k; } }
    const g = new Geo(), pg = new Geo(), done = []; const put = q.filter(([k, c, s]) => { if (done.some(([x, z, n]) => n === c && Math.hypot(x - m.X[k], z - m.Z[k]) < 160)) return false; done.push([m.X[k], m.Z[k], c]); return true; }).slice(0, 120); const uq = [...new Set(put.map(p => p[1]))], at = signAtlas(uq.map(n => [n.toUpperCase(), '#fbfbf8', '#111', '#111']), 2, 1024, 128); this.townSignN = put.length;
    for (const [k, c, s] of put) { const e = m.E[k], w = m.ew[e] / 2 + 1.6, x = m.X[k] + m.NX[k] * w * s, z = m.Z[k] + m.NZ[k] * w * s; if (m.onRoad(x, z, .3) || m.inBuilding(x, z)) continue; const y = m.h(x, z) + m.L[k], fx = m.NZ[k] * s, fz = -m.NX[k] * s, tx = m.NX[k] * s, tz = m.NZ[k] * s, P = (a, h) => [x + tx * a - fx * .05, y + h, z + tz * a - fz * .05]; // Tafel blickt der Fahrtrichtung entgegen
      const A = P(-1.4, 1.5), B = P(1.4, 1.5), D = P(1.4, 2.25), H = P(-1.4, 2.25); g.quad(A, B, D, H, at.uv[uq.indexOf(c)], [1, 1, 1]); g.quad(B, A, H, D, [0, 0, .001, .001], [.4, .4, .4]); pg.box(x - tx * 1.1, y - .2, z - tz * 1.1, .08, 1.8, .08, lin('#777')); pg.box(x + tx * 1.1, y - .2, z + tz * 1.1, .08, 1.8, .08, lin('#777')); }
    const a = g.mesh(new THREE.MeshLambertMaterial({ map: at.map, vertexColors: true })), b = pg.mesh(this.w.mat.prop); if (a) this.g.add(a, b);
  }
  comune(x, z) { const { r, nx, nz, S } = this.com, i = Math.max(0, Math.min(nx - 1, ((x - this.m.x0) / S) | 0)), j = Math.max(0, Math.min(nz - 1, ((z - this.m.z0) / S) | 0)); return r[j * nx + i]; }

  update(t, px, pz, night) {
    const near = this.hallBox && Math.hypot(px - this.hallBox.x, pz - this.hallBox.z) < 700; if (this.hallG) this.hallG.visible = near; if (near) { for (const [a, r, x] of this.robots) { a.rotation.y = r + Math.sin(t * 1.3 + x) * .7; } for (const c of this.lineCars) { const [q, x, L] = c, span = L - 46; q.position.x = -L / 2 + 23 + ((x + L / 2 - 23 + t * .35) % span + span) % span; } this.hallLight.intensity = this.inHall(px, pz) ? 60 : 0; }
    for (const m of this.lights) m.emissiveIntensity = night ? .75 : .05;
  }
}
