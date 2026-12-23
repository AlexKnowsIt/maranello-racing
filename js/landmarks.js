// Handgebaute Orte: Werkshalle zum Durchfahren, Museum, Windkanal, Kirchen, Burgen, Ortsschilder, Ladenschilder.
import * as THREE from 'three';
import { Geo, WHITE_UV } from './geo.js';
import { rahmen, flaeche, hecke } from './detail.js';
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
    this.hall(); yield; this.museo(); yield; this.windkanal(); this.churches(); yield; this.shops(); yield; this.townSigns(); yield; this.track(); this.sculpture(); this.gate(); yield; this.zentrum(); yield; this.museumsplatz(); this.garten();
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
    const g = new Geo(), n = b.p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = [b.p[2 * i], b.p[2 * i + 1]], B = [b.p[2 * j], b.p[2 * j + 1]], l = Math.hypot(A[0] - B[0], A[1] - B[1]), q = Math.max(1, Math.round(l / 4)); for (let s = 0; s < q; s++) for (let f = 0; f < 2; f++) { const P = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], u = P(s / q), v = P((s + 1) / q); g.quad([v[0], y + f * 4 - (f ? 0 : 1), v[1]], [u[0], y + f * 4 - (f ? 0 : 1), u[1]], [u[0], y + f * 4 + 4, u[1]], [v[0], y + f * 4 + 4, v[1]], cellUV(CELL.GLASS), lin('#8b9096')); } }
    this.w.slab(b.p, y + 9, 1, g, lin('#f4f3ef')); this.g.add(g.mesh(this.w.mat.wall, { cast: 1 }));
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
      const r = this.w.obb(b.p); for (const [u, v] of [[-.42, .5], [-.42, -.5], [.42, .5], [.42, -.5]]) { const c = Math.cos(r.a), s = Math.sin(r.a), w = 4.6, U = r.l * u, V = r.w * v + Math.sign(v) * (w / 2 + .3), x = r.x + c * U - s * V, z = r.z + s * U + c * V; if (m.onRoad(x, z, 4) || m.inBuilding(x, z, 0)) continue; this.tower(x, z, b.name?.includes('Biagio') ? 27 : 17 + rnd(x, z) * 8, w, { roof: b.name?.includes('Biagio') ? '#b98a72' : 0, spire: b.name?.includes('Biagio') ? 2.7 : 1 + rnd(z, x), col: rnd(x, x) < .5 ? '#d49a74' : '#e3c7a0' }); break; }
    }
    const S = m.B.find(b => b.name === 'Beata Vergine del Castello'); if (S) { const y = m.h(S.cx, S.cz), R = 6.5; const d = this.add(new THREE.CylinderGeometry(R, R, 9, 8), new THREE.MeshLambertMaterial({ color: 0xe6c79c }), S.cx, y + 14, S.cz); d.castShadow = true; this.add(new THREE.SphereGeometry(R * 1.02, 20, 10, 0, 7, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8a8f8c }), S.cx, y + 18.5, S.cz); this.add(new THREE.CylinderGeometry(1.1, 1.1, 3, 8), this.white, S.cx, y + 26, S.cz); }
    const near = (lat, lon, off, h, w) => { let [x, z] = LL(m, lat, lon); for (const [dx, dz] of off) { let q = [x + dx, z + dz]; if (m.onRoad(...q, 3)) continue; this.tower(q[0], q[1], h, w, { castle: 1, col: '#c98f6b' }); } };
    near(44.5753, 10.8464, [[0, 0], [34, 12], [-20, 30]], 21, 7); near(44.5215, 10.8465, [[0, 0], [-24, 16]], 20, 8); near(44.51995, 10.85845, [[0, 0], [16, 12]], 17, 7);
  }
  // Kreisel an der Via Nazionale, Fassade von San Biagio, Rathaus und Zypressenreihe an der Piazza
  zentrum() {
    const m = this.m, g = new Geo(), git = new Geo(), B = cellUV(CELL.BRICK), M = () => new THREE.Matrix4(), weiss = lin('#ece9e0'), dunkel = lin('#2e2f31');
    { const x = 24.3, z = 629.2, y = m.h(x, z), k = m.nearestSeg(x, z, c => c === C.SECONDARY, 0), R = Math.max(2.5, m.proj(k, x, z)[0] - m.ew[m.E[k]] / 2 - .5); // Insel
      const c = document.createElement('canvas'); c.width = 2048; c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#c9cbca'; q.fillRect(0, 0, 2048, 64); q.fillStyle = '#b3261e'; q.font = '500 44px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; for (let i = 0; i < 3; i++) q.fillText('Città di Maranello', 341 + i * 683, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      this.add(new THREE.CylinderGeometry(R, R, 1.1, 40, 1, true), new THREE.MeshLambertMaterial({ map: t }), x, y + .4, z); this.add(new THREE.CylinderGeometry(R * .35, R, .7, 32), new THREE.MeshLambertMaterial({ color: 0x5f8f35 }), x, y + 1.25, z);
for (const [u, v, l] of [[0, 1.7, 4.4], [-2.1, -.6, 2.6], [2.1, -.6, 2.6]]) { g.box(x + u, y + 1.3, z + v, l, .75, 1.7, weiss); for (let i = 0; i < l * 22; i++) g.add(new THREE.IcosahedronGeometry(i % 6 < 2 || i % 6 === 4 ? .07 + rnd(i, u) * .05 : .15 + rnd(i, u) * .14, 0), M().setPosition(x + u + (rnd(u, i) - .5) * (l - .3), y + (i % 6 < 2 || i % 6 === 4 ? 2.3 : 2.06) + rnd(i, v) * .14, z + v + (rnd(v, i) - .5) * 1.4), lin(['#e8a21c', '#d8402f', '#5f8a3a', '#7da24a', '#efe6d6', '#4d7a35'][i % 6])); } // Pflanztröge
      this.pferd(x, y + 1.6, z, -Math.PI / 2); for (let i = 0; i < 12; i++) { const p = a => [x + Math.cos(a * Math.PI / 6) * R, z + Math.sin(a * Math.PI / 6) * R]; this.walls.push([...p(i), ...p(i + 1)]); } }
    const edge = (b, f) => { let best = null; const p = b.p, n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, r = rahmen(p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1]), v = f(r); if (v > 0 && (!best || v > best.v)) best = { v, r }; } return best?.r; };
    const box = (r, u, y, d, su, sy, sd, col, uv) => { const p = r.P(u, y, d); g.box(p[0], y, p[2], su, sy, sd, col, r.yaw, uv); };
    const S = m.B.find(b => b.name?.includes('San Biagio')), fr = S && edge(S, r => r.nz > .8 ? r.l : 0); if (fr) { // lombardische Schaufassade mit Staffelgiebel und Fialen
      const r = fr, y = m.h(S.cx, S.cz), c = lin('#e0b795'), d = lin('#c79a78'), L = r.l, k = L / 2, H1 = 10, H2 = 15.5, P = (u, h, q = .5) => r.P(u, y + h, q);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = k + s * (4.4 + i * (k - 4.4) / 2), b = k + s * (4.4 + (i + 1) * (k - 4.4) / 2), ha = H1 + 2.2 - i * 1.5, hb = ha - 1.5, [u0, u1, h0, h1] = a < b ? [a, b, ha, hb] : [b, a, hb, ha]; g.quad(P(u1, -.5), P(u0, -.5), P(u0, h0), P(u1, h1), B, c); g.quad(P(u1, h1, .7), P(u0, h0, .7), P(u0, h0, -2), P(u1, h1, -2), WHITE_UV, d); for (let q = 0; q < 4; q++) { const t = (q + .5) / 4; box(r, u0 + (u1 - u0) * t, y + h0 + (h1 - h0) * t - .75, .6, .22, .6, .2, d); } }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) flaeche(g, r, k - 4.4 + i * 2.933, k - 4.4 + (i + 1) * 2.933, y - .5 + j * 3.5, y - .5 + (j + 1) * 3.5, 1, B, c);
      g.quad(P(k + 4.4, 13.5, 1), P(k - 4.4, 13.5, 1), P(k, H2 + 1.3, 1), P(k, H2 + 1.3, 1), WHITE_UV, [c[0] * .72, c[1] * .72, c[2] * .72]); for (const s of [-1, 1]) { const a = P(k + s * 4.7, 13.4, 1.3), b = P(k, H2 + 1.6, 1.3), a2 = P(k + s * 4.7, 13.4, -2), b2 = P(k, H2 + 1.6, -2); s > 0 ? g.quad(a, b, b2, a2, WHITE_UV, d) : g.quad(b, a, a2, b2, WHITE_UV, d); box(r, k + s * 4.35, y - .5, .3, .15, 14, 1.4, c); }
      for (let i = 0; i < 9; i++) box(r, k - 3.9 + i * .97, y + 12.4 + (4 - Math.abs(i - 4)) * .5, 1.05, .24, .8, .2, d);
      for (const [u, h] of [[.3, 9.2], [k - 4.4, 13.6], [k, H2 + 1.4], [k + 4.4, 13.6], [L - .3, 9.2]]) { box(r, u, y + h - 1, .5, .8, 2.6, .8, d, B); const p = P(u, h + 2.6); g.add(new THREE.ConeGeometry(.55, 1.7, 4), M().makeRotationY(r.yaw + .785).setPosition(p[0], p[1], p[2]), lin('#b98a6a')); }
      for (const [u, w, h, q] of [[k, 2.2, 4, 1.06], [2.6, 1.4, 2.8, .56], [L - 2.6, 1.4, 2.8, .56]]) { flaeche(g, r, u - w / 2 - .25, u + w / 2 + .25, y - .4, y + h + .3, q, WHITE_UV, weiss); flaeche(g, r, u - w / 2, u + w / 2, y - .4, y + h, q + .03, WHITE_UV, lin('#4a3021')); } flaeche(g, r, k - .8, k + .8, y + 7.6, y + 10.4, 1.05, cellUV(CELL.CHURCHWIN), c);
    }
    const R = m.B.find(b => b.name === 'Municipio di Maranello'); if (R) { // Ziegelbau der 30er Jahre: Turm mit hellem Lisenenband, Pfeilervorhalle, Schriftzug
      const y = m.h(R.cx, R.cz), ziegel = lin('#a96a55'), a = edge(R, r => r.nx < -.7 && r.l > 12 && r.az + r.dz * r.l / 2 < 750 ? r.l : 0), v = edge(R, r => r.nx < -.7 && r.l > 7 && Math.abs(r.az + r.dz * r.l / 2 - 757.5) < 3 ? r.l : 0);
      if (a) { const u = Math.hypot(a.ax - 85, a.az - 753) < 3 ? 3.4 : a.l - 3.4, T = 20, W = 6, tief = 5.6, mitte = 1.4 - tief / 2, p = a.P(u, 0, mitte), t = rahmen(...[-1, 1].flatMap(s => { const q = a.P(u + s * W / 2, 0, 1.4); return [q[0], q[2]]; }));
        for (let i = 0; i < 6; i++) box(a, u, y - .5 + i * T / 6, mitte, W, T / 6, tief, ziegel, B); box(a, u, y + T - .5, mitte, W + .1, 2.2, tief + .1, weiss); box(a, u, y + T + 1.7, mitte, W + .5, .2, tief + .5, dunkel); box(a, u + 1, y, 1.45, 1.5, T + 1.2, .3, weiss); for (let i = 0; i < 9; i++) box(a, u + 1, y + 2.4 + i * 1.9, 1.62, .4, 1.6, .02, dunkel); for (const h of [6.2, 11.4, 16.6]) { box(a, u - 1.4, y + h, 1.42, 1.7, 1.3, .06, weiss); box(a, u - 1.4, y + h + .2, 1.46, 1.3, .9, .04, lin('#7c3a2c')); }
        ['#2a57a5', '#1f8b4c', '#c9302c'].forEach((c, i) => { const q = u - 2.4 + i * .8; box(a, q, y + 4.4, 1.9, .05, 3, .05, weiss); box(a, q + .25, y + 5.2, 1.92, .5, 1.9, .03, lin(c)); }); const w = tief / 2; for (const [s, e] of [[-1, 1], [1, 1]]) this.walls.push([p[0] - W / 2, p[2] + s * w, p[0] + W / 2, p[2] + s * w]); }
      if (v) { const h = R.h, L = v.l; box(v, L / 2, y + h - 1.3, .9, L + .6, 1.5, 2, weiss); for (let i = 0; i < 4; i++) box(v, .6 + i * (L - 1.2) / 3, y - .4, 1.4, .8, h - .9, .8, ziegel, B); box(v, L / 2, y - .4, 1.6, L, .7, 3.2, lin('#b9b2a4')); const q = v.P(L / 2, 0, 1.93); this.board('MVNICIPIO', 5.4, .8, q[0], y + h - .55, q[2], Math.atan2(v.nx, v.nz), { bg: '#ece9e0', fg: '#8d4a38' }); }
    }
    const A = m.B.find(b => b.name === 'Auditorium Enzo Ferrari'), gelb = lin('#f3e3b0'); // gelber Palazzo: Eckquader, Gesimse, Dreiecksgiebel
    if (A) { const y = m.h(A.cx, A.cz), p = A.p, n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, r = rahmen(p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1]), L = r.l; if (L < 6) continue; box(r, L / 2, y + 4.4, .1, L, .3, .25, gelb); box(r, L / 2, y + 8.5, .15, L + .2, .45, .4, gelb); for (let q = 0; q < 11; q++) for (const u of [.4, L - .4]) box(r, u, y + q * .75, .05, q % 2 ? .9 : .6, .6, .14, gelb); if (L > 16) continue;
      const c = Math.max(1, Math.round(L / 3.1)); for (let q = 0; q < c; q++) { const u = (q + .5) * L / c, P = (a, h, d) => r.P(u + a, y + h, d); box(r, u, y + 7.35, .12, 1.7, .14, .28, gelb); g.quad(P(.95, 7.5, .22), P(-.95, 7.5, .22), P(0, 8.05, .22), P(0, 8.05, .22), WHITE_UV, gelb); } } }
    const W = m.inBuilding(-51, 677); if (W) { const y = m.h(W.cx, W.cz) + W.h, r = edge(W, r => r.nx > .7 && r.l > 4 ? r.ax : 0) || edge(W, r => r.nx > .7 ? r.l : 0); if (r) { const L = r.l; for (const d of [-.4, -5]) { box(r, L / 2, y + 2.7, d, L, .2, .2, weiss); for (let u = 0; u <= L + .1; u += L / 5) box(r, u, y, d, .16, 2.7, .16, weiss); } for (let u = 0; u <= L; u += .8) box(r, u, y + 2.9, -2.7, .1, .16, 5.6, weiss); } } // Pergola auf dem Dach
    const G = m.inBuilding(-34, 730), gr = G && edge(G, r => r.nx > .7 ? r.l : 0); if (gr) { const y = m.h(G.cx, G.cz), r = gr, L = r.l, u = L / 2; // Balkon mit Balustrade, Vordach mit Pflanztrögen
      box(r, u, y + 3.1, .7, 3.6, .28, 1.4, gelb); box(r, u, y + 4.05, 1.3, 3.6, .16, .24, gelb); for (let i = 0; i < 12; i++) { const q = r.P(u - 1.65 + i * .3, 0, 1.3); g.add(new THREE.CylinderGeometry(.05, .1, .7, 6), M().setPosition(q[0], y + 3.7, q[2]), gelb); } for (const h of [3, 6.1]) box(r, u, y + h, .05, L, .22, .14, gelb); for (const q of [.35, L / 3, L * 2 / 3, L - .35]) box(r, q, y + 3.2, .04, .5, G.h - 3.4, .1, gelb); }
    { const dx = .466, dz = -.885, P = t => [-20 + dx * t + 7.4 * .885, 748 + dz * t + 7.4 * .466], T = []; let l = null; // Hecke mit Säulenzypressen zwischen Straße und Parkplatz
      for (let t = 5; t < 40; t += 3) { const a = P(t), b = P(t + 3); if (m.onRoad(...a, 1) || m.onRoad(...b, 1) || m.inBuilding(...a, 1)) continue; hecke(g, git, rahmen(...a, ...b), m.h(...a), t, .95); this.walls.push([...a, ...b]); if (Math.round(t / 3) % 2) T.push([...a, .62 + rnd(t, 3) * .35, rnd(t, 1), 0]); }
      this.w.inst(this.g, this.w.trees[1], this.w.mat.leaf, T); }
    { const x = 40.5, z = 645.5, y = m.h(x, z); [['BOLOGNA 48  →', '#1557ab'], ['VIGNOLA 16  →', '#1557ab'], ['ABETONE 76  →', '#7a4a26'], ['autostrada  →', '#0f7a4a'], ['GORZANO  →', '#1557ab']].forEach(([t, bg], i) => { for (const s of [0, Math.PI]) this.board(t, 2, .32, x + Math.sin(s - .75) * .04, y + 3.2 - i * .36, z + Math.cos(s - .75) * .04, s - .75, { bg, fg: '#fff' }); }); for (const s of [-.8, .8]) g.box(x + Math.cos(.75) * s, y - .2, z + Math.sin(.75) * s, .07, 3.5, .07, lin('#8f969b')); }
    const a = g.mesh(this.w.mat.wall, { cast: 1 }), b = git.mesh(this.w.mat.gitter, { cast: 1 }); this.g.add(a, b);
  }
  // Museumsvorplatz: Raumfachwerk vor der dunklen Fassade, geschwungener Eingang, Zelte, Fahnen, Betonwall mit Schriftzug
  museumsplatz() {
    const m = this.m, b = m.B.find(b => b.name === 'Museo Galleria Ferrari'); if (!b) return; const g = new Geo(), weiss = lin('#f1f0ec'), rot = lin('#b01c22'), y = m.h(b.cx, b.cz), up = new THREE.Vector3(0, 1, 0);
    const stab = (a, c) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(A), l = d.length(); g.add(new THREE.CylinderGeometry(.055, .055, l, 4, 1, true), new THREE.Matrix4().compose(A.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1)), weiss); };
    const kanten = b => { const p = b.p, n = p.length / 2, L = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; L.push(rahmen(p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1])); } return L.filter(r => r.nz < -.7).sort((a, b) => b.l - a.l)[0]; };
    const r = kanten(b), T = 3.2; if (r) { for (let u = 24; u + T < r.l; u += T) { for (let f = 0; f < 2; f++) { const h = y + f * T, P = (a, e, q = 3) => r.P(u + a * T, h + e * T, q); stab(P(0, 0), P(0, 1)); stab(P(0, 1), P(1, 1)); stab(P(0, 0), P(1, 1)); stab(P(1, 0), P(0, 1)); if (f) { stab(P(0, 1), P(.5, 1.45, 1.4)); stab(P(1, 1), P(.5, 1.45, 1.4)); stab(P(.5, 1.45, 1.4), P(1.5, 1.45, 1.4)); stab(P(.5, 1.45, 1.4), P(0, 1, 0)); } } }
      ['#f0d21c', '#25407e', '', '#5a9bd0', '#f0d21c'].forEach((c, i) => { const p = r.P(30 + i * 5, 0, 4.6), h = m.h(p[0], p[2]); if (m.onRoad(p[0], p[2], 0)) return; g.box(p[0], h, p[2], .1, 9.5, .1, weiss); for (let k = 0; k < 6; k++) { const Q = (k, e) => r.P(30 + i * 5 + .1 + k * .42, h + 9.2 - e * 1.7 - k * k * .035, 4.6 + Math.sin(k * 1.3 + i) * .16), f = c ? lin(c) : lin(['#1f8b4c', '#f4f4f0', '#c9302c'][k >> 1]); g.quad(Q(k, 1), Q(k + 1, 1), Q(k + 1, 0), Q(k, 0), WHITE_UV, f); g.quad(Q(k + 1, 1), Q(k, 1), Q(k, 0), Q(k + 1, 0), WHITE_UV, f); } }); }
    const E = m.inBuilding(-394, 220), e = E && kanten(E); if (e) { const h = m.h(E.cx, E.cz), L = e.l, n = 14, H = t => 6.1 + 1.5 * Math.sin(t * Math.PI * .8); // weiße Welle über dem Eingang
      for (let i = 0; i < n; i++) { const a = i / n * L, c = (i + 1) / n * L, ha = h + H(i / n), hc = h + H((i + 1) / n); g.quad(e.P(c, hc - 1.3, 1), e.P(a, ha - 1.3, 1), e.P(a, ha, 1), e.P(c, hc, 1), WHITE_UV, weiss); g.quad(e.P(c, hc, 1), e.P(a, ha, 1), e.P(a, ha, -6), e.P(c, hc, -6), WHITE_UV, weiss); g.quad(e.P(a, ha - 1.3, 1), e.P(c, hc - 1.3, 1), e.P(c, hc - 1.3, -.2), e.P(a, ha - 1.3, -.2), WHITE_UV, [.6, .6, .6]); } for (const u of [.4, L - .4]) { const p = e.P(u, 0, .5); g.box(p[0], h, p[2], .8, 5.6, 1, weiss, e.yaw); }
      const p = e.P(L / 2, 0, 1.06); this.board('MUSEO', 4.4, .9, p[0], h + H(.5) - .65, p[2], Math.atan2(e.nx, e.nz), { bg: '#f1f0ec', fg: '#b3150f' });
      for (let i = 0; i < 4; i++) { const c = e.P(1.8 + i * 3.8, 0, 4.2); if (m.onRoad(c[0], c[2], 1.9)) continue; g.box(c[0], h + 2.7, c[2], 3.7, .5, 3.7, rot, e.yaw); g.add(new THREE.CylinderGeometry(.08, 2.6, 1.7, 4, 1).rotateY(Math.PI / 4 + e.yaw), new THREE.Matrix4().setPosition(c[0], h + 4.05, c[2]), weiss); for (const s of [-1.75, 1.75]) for (const t of [2.4, 6]) { const q = e.P(1.8 + i * 3.8 + s, 0, t); g.box(q[0], h, q[2], .09, 2.8, .09, weiss); } } }
    { const a = [-388, 179.3], c = [-336, 185.9], q = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / q, uz = (c[1] - a[1]) / q, P = (u, d, e) => { const x = a[0] + ux * u - uz * d, z = a[1] + uz * u + ux * d; return [x, m.h(x, z) + e, z]; }, wall = lin('#d9d8d3'), n = 13; // schräger Betonwall am Gehweg
      for (let i = 0; i < n; i++) { const u = i * q / n, v = (i + 1) * q / n; g.quad(P(v, 6.4, -.1), P(u, 6.4, -.1), P(u, 8, 1.25), P(v, 8, 1.25), WHITE_UV, wall); g.quad(P(v, 8, 1.25), P(u, 8, 1.25), P(u, 8.7, 1.25), P(v, 8.7, 1.25), WHITE_UV, wall); g.quad(P(u, 8.7, -.1), P(v, 8.7, -.1), P(v, 8.7, 1.25), P(u, 8.7, 1.25), WHITE_UV, wall); }
      const A = P(0, 6.4, 0), B = P(q, 6.4, 0); this.walls.push([A[0], A[2], B[0], B[2]]); const p = P(q / 2, 7.2, .62), t = this.board('MARANELLO', 15, 1.5, p[0], p[1], p[2], 0, { bg: '#d9d8d3', fg: '#6d7276' }); t.rotation.order = 'YXZ'; t.rotation.set(-.87, Math.atan2(uz, -ux), 0); }
    this.g.add(g.mesh(this.w.mat.wall, { cast: 1 }));
  }
  // Ortseingang an der Via Garibaldi: Säulenzypressen, Kiesbänder, Cortenwand und ein eigener Sportwagen
  garten() {
    const m = this.m, g = new Geo(), k = m.nearestSeg(-54, 376, c => c === C.SECONDARY, 0), rot = lin('#7d4a34'), T = [], P = (t, d) => { const s = m.NX[k] < 0 ? 1 : -1; return [-54.5 + m.NZ[k] * t + m.NX[k] * s * d, 376 - m.NX[k] * t + m.NZ[k] * s * d]; }, frei = (x, z, r) => !m.onRoad(x, z, r) && !m.inBuilding(x, z, r); this.gartenPos = P(0, 9);
    for (let i = 0; i < 7; i++) { const p = P(-9 + i * 3, 12.5 - i % 2 * .8); if (frei(...p, .5)) T.push([...p, .6 + rnd(i, 5) * .15, rnd(i, 1), 0]); } this.w.inst(this.g, this.w.trees[1], this.w.mat.leaf, T);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 14; i++) { const w = i / 13 * 2.6 - 1.3, R = 2.2 + j * .8, Q = (w, r) => { const p = P(Math.sin(w) * r + 4, 6.8 + Math.cos(w) * r * .55); return [p[0], m.h(p[0], p[1]) + .1, p[1]]; }, a = Q(w, R), b = Q(w + .2, R), c = Q(w + .2, R + .45), d = Q(w, R + .45); if (![a, b, c, d].every(p => frei(p[0], p[2], .4))) continue; const f = j % 2 ? lin('#e8e7e2') : lin('#4c5055'); (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) > 0 ? g.quad(b, a, d, c, WHITE_UV, f) : g.quad(a, b, c, d, WHITE_UV, f); }
    const a = P(-9, 9.4), b = P(1, 9.4), l = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2; if (frei(cx, cz, 1)) { const y = m.h(cx, cz), o = P(-4, 0), ry = Math.atan2(o[0] - cx, o[1] - cz), s = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2; g.box(cx, y - .3, cz, l, 1.3, .25, rot, s); this.walls.push([...a, ...b]); this.board('Città di Maranello', 7, .8, cx + Math.sin(ry) * .16, y + .5, cz + Math.cos(ry) * .16, ry, { bg: '#7d4a34', fg: '#c98a62' }); const q = P(-4, 11), c = buildCar('dodici', '#c1121a'); if (frei(...q, 1)) { c.root.position.set(q[0], m.h(...q) + .45, q[1]); c.root.rotation.y = ry + 1.2; this.g.add(c.root); } }
    const q = g.mesh(this.w.mat.wall, { cast: 1 }); if (q) this.g.add(q);
  }
  // Steigendes Pferd aus Kegelstümpfen und Kugeln, eigener Entwurf
  pferd(x, y, z, ry) {
    const g = new Geo(), c = lin('#3a3632'), V = (u, v, w = 0) => new THREE.Vector3(w, v, u), up = new THREE.Vector3(0, 1, 0), glied = (a, b, r0, r1) => { const d = b.clone().sub(a), l = d.length(), Q = new THREE.Quaternion().setFromUnitVectors(up, d.normalize()); g.add(new THREE.CylinderGeometry(r1, r0, l, 9), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), Q, new THREE.Vector3(1, 1, 1)), c); for (const [p, r] of [[a, r0], [b, r1]]) g.add(new THREE.SphereGeometry(r, 9, 7), new THREE.Matrix4().setPosition(p), c); }, zug = (...P) => { for (let i = 0; i + 1 < P.length; i++) glied(P[i][0], P[i + 1][0], P[i][1], P[i + 1][1]); };
    zug([V(-.5, 1.6), .52], [V(0, 2.1), .47], [V(.42, 2.65), .5], [V(.62, 3.1), .34], [V(.78, 3.7), .2]); zug([V(.76, 3.72), .2], [V(1.05, 3.62), .17], [V(1.42, 3.36), .1]); for (const s of [-.09, .09]) glied(V(.72, 3.85, s), V(.7, 4.08, s), .06, .02);
    zug([V(.52, 3.1), .1], [V(.5, 3.6), .12], [V(.62, 3.95), .07]); for (const s of [-1, 1]) { s > 0 ? zug([V(-.5, 1.5, .24), .34], [V(-.12, .98, .2), .17], [V(-.5, .5, .1), .1], [V(-.28, 0, .06), .1]) : zug([V(-.45, 1.5, -.24), .33], [V(.1, 1.15, -.3), .16], [V(.42, .75, -.3), .09], [V(.85, .8, -.3), .08]); zug([V(.55, 2.55, s * .24), .24], [V(1.2, 2.5 + s * .16, s * .25), .12], [V(1.02 + s * .1, 1.98 + s * .1, s * .25), .08], [V(1.2 + s * .1, 1.78 + s * .1, s * .25), .07]); }
    for (const [a, b] of [[0, 0], [.22, .3], [-.25, -.25]]) zug([V(-.9, 1.75), .1], [V(-1.35, 1.8 + a), .12], [V(-1.62, 2.3 + a, b * .4), .1], [V(-1.45 - a * .5, 2.95 + a, b * .6), .02]); // lodernder Schweif
    for (let i = 0; i < 9; i++) { const t = i / 8; glied(V(.4 + t * .3, 2.75 + t * 1.1), V(.02 + t * .32, 2.85 + t * 1.12 + (i % 2) * .1), .11, .015); } // Mähne
    const q = new THREE.Mesh(g.geometry(), new THREE.MeshStandardMaterial({ color: 0x3f3a35, roughness: .45, metalness: .5 })); q.position.set(x, y, z); q.rotation.y = ry; q.scale.setScalar(1.25); q.castShadow = true; this.g.add(q);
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
      for (const c of m.touching(x, z, 45)) for (const b of m.bIn[c]) { if (b.custom || b.st?.zu || b === m.hall || b.k === 6 || b.k === 7 || b.a < 60 || x < b.x0 - 22 || x > b.x1 + 22 || z < b.z0 - 22 || z > b.z1 + 22) continue; const n = b.p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = b.p[2 * i], az = b.p[2 * i + 1], bx = b.p[2 * j], bz = b.p[2 * j + 1], l = Math.hypot(bx - ax, bz - az); if (l < 4.5) continue; const nx = (bz - az) / l, nz = -(bx - ax) / l, t = Math.max(2.2 / l, Math.min(1 - 2.2 / l, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l / l)), px = ax + (bx - ax) * t, pz = az + (bz - az) * t, fr = this.w.frontage(b, px, pz, nx, nz), d = Math.hypot(px - x, pz - z) - fr * 14; if (d < 24 && (!best || d < best.d)) best = { d, b, px, pz, nx, nz, i, l }; } }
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
