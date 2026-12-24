// Fahrzeuge: eigene, prozedural geloftete Karosserien. Keine Logos, keine fremden Modelle.
import * as THREE from 'three';
import { Geo } from './geo.js';

// Stationen (von hinten nach vorn): [z, halbe Breite, Unterkante, Höhe der breitesten Stelle, Schulterbreite, Schulterhöhe, Mittelhöhe]
// Kabine: [z, halbe Breite unten, Unterkante, halbe Dachbreite, Dachhöhe]
export const CARS = {
  f1: { name: 'Monoposto F1', kw: 760, kg: 800, top: 342, mu: 2.0, df: 3.1, wb: 3.4, front: .46, tw: .82, rw: .36, red: 12500, idle: 4000, cyl: 6, turbo: 1, gears: 8, grade: [98, 100, 100], f1: true },
  ibrida: { name: 'Ibrida Mille', kw: 735, kg: 1570, top: 340, mu: 1.42, df: .75, wb: 2.65, front: .45, tw: .84, rw: .355, red: 8000, idle: 1000, cyl: 8, turbo: 1, gears: 8, awd: 1, grade: [96, 97, 88],
    len: [-2.28, 2.36], body: [[-2.3, .78, .42, .62, .62, .86, .88], [-2.18, .93, .3, .66, .76, .93, .93], [-1.6, .985, .17, .66, .84, .97, .97], [-1.1, .98, .14, .62, .82, .93, 1.0], [-.5, .93, .13, .58, .78, .82, .9], [.3, .92, .13, .56, .78, .77, .8], [.9, .95, .13, .57, .8, .79, .74], [1.38, .975, .14, .58, .83, .85, .69], [1.85, .95, .14, .5, .78, .71, .57], [2.2, .84, .15, .38, .62, .5, .45], [2.38, .62, .19, .32, .46, .4, .4]],
    cab: [[-1.55, .5, .95, .3, .97], [-1.0, .68, .9, .46, 1.08], [-.45, .77, .84, .55, 1.175], [.05, .79, .8, .56, 1.185], [.5, .79, .78, .5, 1.05], [.95, .74, .75, .4, .86], [1.28, .6, .69, .3, .72]], roof: [-1.0, .3], pil: [[-.62, -.42]], detail: 'ibrida' },
  dodici: { name: 'Dodici GT', kw: 588, kg: 1525, top: 340, mu: 1.3, df: .55, wb: 2.72, front: .47, tw: .83, rw: .355, red: 9000, idle: 950, cyl: 12, gears: 7, grade: [92, 90, 82],
    len: [-2.2, 2.42], body: [[-2.24, .74, .4, .66, .62, .86, .9], [-2.08, .9, .27, .7, .74, .96, .98], [-1.45, .985, .16, .7, .84, .98, 1.0], [-.9, .96, .14, .64, .8, .9, .97], [-.2, .92, .13, .6, .8, .84, .9], [.6, .93, .13, .6, .8, .84, .88], [1.1, .965, .14, .62, .82, .87, .88], [1.55, .975, .14, .58, .8, .83, .8], [2.0, .92, .14, .5, .72, .7, .68], [2.32, .78, .17, .42, .56, .54, .55], [2.46, .56, .24, .38, .42, .46, .47]],
    cab: [[-1.75, .56, .96, .38, 1.0], [-1.2, .72, .95, .5, 1.15], [-.7, .78, .9, .56, 1.255], [-.2, .8, .87, .57, 1.27], [.2, .8, .86, .52, 1.15], [.62, .74, .86, .42, .97], [.86, .62, .86, .34, .89]], roof: [-1.2, 0], pil: [[-1.02, -.84]], detail: 'dodici' },
  quaranta: { name: 'Quaranta', kw: 352, kg: 1235, top: 324, mu: 1.16, df: .5, wb: 2.45, front: .43, tw: .82, rw: .34, red: 7750, idle: 1000, cyl: 8, turbo: 1, gears: 5, grade: [86, 78, 70],
    len: [-2.1, 2.24], body: [[-2.14, .93, .36, .6, .84, .86, .88], [-2.0, .965, .24, .62, .86, .91, .92], [-1.25, .985, .15, .62, .88, .92, .97], [-.6, .95, .13, .58, .84, .82, .92], [.1, .91, .13, .56, .8, .75, .78], [.7, .92, .13, .54, .8, .74, .72], [1.25, .95, .13, .56, .82, .81, .66], [1.7, .94, .13, .46, .82, .68, .54], [2.05, .86, .14, .33, .74, .42, .39], [2.26, .74, .17, .27, .64, .32, .32]],
    cab: [[-1.75, .6, .9, .44, .93], [-1.1, .7, .88, .5, 1.03], [-.5, .75, .82, .55, 1.115], [0, .77, .77, .55, 1.12], [.4, .77, .75, .48, .99], [.85, .72, .73, .38, .8], [1.1, .6, .68, .3, .7]], roof: [-1.1, .1], pil: [[-.55, -.3]], detail: 'quaranta', only: '#c1121a' },
  testa: { name: 'Testa Ottantaquattro', kw: 287, kg: 1506, top: 290, mu: 1.08, df: .3, wb: 2.55, front: .41, tw: .82, rw: .335, red: 6800, idle: 900, cyl: 12, gears: 5, grade: [80, 70, 64],
    len: [-2.2, 2.28], body: [[-2.24, .95, .34, .6, .88, .84, .86], [-2.1, .985, .24, .62, .9, .89, .9], [-1.3, .99, .15, .62, .9, .9, .95], [-.7, .96, .13, .57, .86, .81, .93], [0, .9, .13, .54, .8, .75, .8], [.7, .89, .13, .53, .79, .73, .71], [1.3, .93, .13, .56, .82, .8, .66], [1.78, .92, .13, .46, .82, .66, .55], [2.12, .87, .15, .35, .76, .45, .44], [2.3, .8, .19, .32, .7, .37, .38]],
    cab: [[-1.8, .6, .88, .46, .92], [-1.15, .7, .87, .52, 1.02], [-.5, .75, .82, .56, 1.12], [0, .77, .78, .56, 1.13], [.38, .77, .75, .48, .99], [.82, .72, .72, .38, .8], [1.08, .6, .68, .3, .69]], roof: [-1.15, .1], pil: [[-.55, -.34]], detail: 'testa' },
};
export const COLORS = { 'Rosso': '#c1121a', 'Giallo': '#f2c200', 'Nero': '#101114', 'Bianco': '#eceae4', 'Blu': '#123a7a', 'Argento': '#9aa0a6', 'Verde': '#15503a' };

const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
function resample(st, n) { // Catmull-Rom über z, gleichmäßig in z abgetastet
  const z0 = st[0][0], z1 = st.at(-1)[0], out = [];
  for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; let k = 0; while (k < st.length - 2 && st[k + 1][0] < z) k++; const t = (z - st[k][0]) / (st[k + 1][0] - st[k][0]), P = q => st[Math.max(0, Math.min(st.length - 1, q))];
    out.push(st[0].map((_, j) => j ? cr(P(k - 1)[j], P(k)[j], P(k + 1)[j], P(k + 2)[j], t) : z)); } return out;
}
// Ringe -> Fläche; pick(i,j) wählt die Materialgruppe
function loft(rings, pick, caps = true) {
  const m = rings[0].length, p = [], ix = [[], []]; rings.forEach(r => r.forEach(q => p.push(...q)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; ix[pick ? pick(i, j) : 0].push(a, b, c, b, d, c); }
  if (caps) for (const [i, f] of [[0, 1], [rings.length - 1, 0]]) { const r = rings[i], k = p.length / 3; let y = 0; r.forEach(q => { p.push(...q); y += q[1]; }); p.push(0, y / m, r[0][2]); for (let j = 0; j < m - 1; j++) f ? ix[0].push(k + j + 1, k + j, k + m) : ix[0].push(k + j, k + j + 1, k + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([...ix[0], ...ix[1]]); g.addGroup(0, ix[0].length, 0); g.addGroup(ix[0].length, ix[1].length, 1); g.computeVertexNormals(); return g;
}
function bodyRings(st, n, sub) {
  return resample(st, n).map(([z, w, yb, ym, ws, ys, yc]) => {
    const K = [[w * .86, yb], [w * .97, yb + .05], [w, (yb + ym) / 2 + .02], [w * .995, ym], [ws, ys], [ws * .55, ys + (yc - ys) * .8], [0, yc]], h = [[0, yb, z]];
    for (let i = 0; i < K.length - 1; i++) for (let s = 0; s < sub; s++) { const P = q => K[Math.max(0, q)] || [-K[K.length - 2][0], K[K.length - 2][1]], t = s / sub; h.push([cr(P(i - 1)[0], K[i][0], P(i + 1)[0], P(i + 2)[0], t), cr(P(i - 1)[1], K[i][1], P(i + 1)[1], P(i + 2)[1], t), z]); }
    h.push([0, yc, z]); for (let i = h.length - 2; i >= 0; i--) h.push([-h[i][0], h[i][1], z]); return h;
  });
}
function cabRings(st, n, sub) {
  return resample(st, n).map(([z, w, y0, wt, yt]) => {
    const K = [[w, y0 - .1], [w * .985, y0 + (yt - y0) * .35], [w * .45 + wt * .55, y0 + (yt - y0) * .74], [wt, yt - .035], [wt * .55, yt - .004], [0, yt]], h = [];
    for (let i = 0; i < K.length - 1; i++) for (let s = 0; s < sub; s++) { const P = q => K[Math.max(0, q)] || [-K[K.length - 2][0], K[K.length - 2][1]], t = s / sub; h.push([cr(P(i - 1)[0], K[i][0], P(i + 1)[0], P(i + 2)[0], t), cr(P(i - 1)[1], K[i][1], P(i + 1)[1], P(i + 2)[1], t), z]); }
    h.push([0, yt, z]); for (let i = h.length - 2; i >= 0; i--) h.push([-h[i][0], h[i][1], z]); return h;
  });
}

const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const SH = {};
function shared() {
  if (SH.dark) return SH; const S = (o) => new THREE.MeshStandardMaterial(o);
  SH.dark = S({ color: 0x0b0c0e, roughness: .62, metalness: .2 }); SH.detail = S({ vertexColors: true, roughness: .45, metalness: .35 }); SH.glass = new THREE.MeshPhysicalMaterial({ color: 0x07090c, roughness: .06, metalness: 0, clearcoat: 1, envMapIntensity: 1.3 });
  SH.well = new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.BackSide }); return SH;
}
function wheelGeo(r, w, f1) {
  const g = new Geo(), tire = new THREE.LatheGeometry([[r * .66, -w / 2], [r * .93, -w / 2], [r * .985, -w / 2 + .025], [r, -w * .3], [r, w * .3], [r * .985, w / 2 - .025], [r * .93, w / 2], [r * .66, w / 2]].map(q => new THREE.Vector2(...q)), 30), Rz = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  g.add(tire, Rz, col('#121214')); const rim = f1 ? '#26282b' : '#b9bdc2';
  g.add(new THREE.CylinderGeometry(r * .69, r * .69, w * .8, 26, 1, true), Rz, col('#4a4d52')); g.add(new THREE.CylinderGeometry(r * .5, r * .5, .03, 22), Rz, col('#5c5450'));
  for (let k = 0; k < 10; k++) { const a = (Math.floor(k / 2) + (k % 2 ? .17 : -.17)) / 5 * Math.PI * 2; g.add(new THREE.BoxGeometry(.03, r * .62, f1 ? .05 : .036), M4(w * .38, Math.cos(a) * r * .36, Math.sin(a) * r * .36, a), col(rim)); }
  g.add(new THREE.TorusGeometry(r * .68, .014, 5, 28), M4(w * .43, 0, 0, 0, Math.PI / 2), col(rim)); g.add(new THREE.CylinderGeometry(.045, .055, .05, 8), new THREE.Matrix4().makeTranslation(w * .38, 0, 0).multiply(Rz), col('#e8c21a'));
  if (f1) g.add(new THREE.TorusGeometry(r * .84, .009, 4, 30), M4(w / 2 + .002, 0, 0, 0, Math.PI / 2), col('#e01b1b')); return g.geometry();
}

export function buildCar(id, color = '#c1121a') {
  const s = CARS[id], S = shared(), root = new THREE.Group(), body = new THREE.Group(); root.add(body); color = s.only || color;
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: .28, clearcoat: 1, clearcoatRoughness: .035, envMapIntensity: 1.15 });
  const brake = new THREE.MeshStandardMaterial({ color: 0x5a0606, emissive: 0xff1408, emissiveIntensity: .35, roughness: .3 }), head = new THREE.MeshStandardMaterial({ color: 0xdfe8f0, emissive: 0xfff4d8, emissiveIntensity: .5, roughness: .15 });
  const zF = s.wb * (s.f1 ? .5 : .5) + (s.f1 ? .1 : .06), zR = zF - s.wb, D = new Geo(), add = (g, m, x = 1) => { const q = new THREE.Mesh(g, m); q.castShadow = true; body.add(q); return q; };
  const box = (x, y, z, sx, sy, sz, c, ...rot) => D.add(new THREE.BoxGeometry(sx, sy, sz), M4(x, y, z, ...rot), col(c)), pb = (m, x, y, z, sx, sy, sz, ...rot) => { const q = add(new THREE.BoxGeometry(sx, sy, sz), m); q.position.set(x, y, z); q.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); return q; };
  const both = f => { f(1); f(-1); };
  if (s.f1) f1Body(); else {
    const bump = .055; // Radhausausschnitt per Shader statt per Netzschnitt
    const cut = [zF, zR, s.rw, s.rw + bump].map(v => v.toFixed(3)); paint.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <clipping_planes_fragment>', `if(abs(vL.x)>.56 && (distance(vL.zy,vec2(${cut[0]},${cut[2]}))<${cut[3]} || distance(vL.zy,vec2(${cut[1]},${cut[2]}))<${cut[3]})) discard;\n#include <clipping_planes_fragment>`).replace('#include <color_fragment>', `#include <color_fragment>
      { float a=abs(vL.x), tz=${cut[0]}-${cut[3]}-.13, th=${cut[1]}+${cut[3]}+.16, l=1.; // Spaltmaße: Tür, Haube, Schweller
        if(a>.55){ float f=min(abs(vL.z-tz+(vL.y-.5)*.14), abs(vL.z-th-(vL.y-.5)*.3)); if(vL.y>.2&&vL.z<tz+.1&&vL.z>th-.1) l=min(l,smoothstep(.004,.009,f)); if(vL.z<tz+(.5-vL.y)*.14&&vL.z>th+(vL.y-.5)*.3) l=min(l,smoothstep(.004,.009,abs(vL.y-.2))); }
        else if(vL.y>.5&&vL.z>${cut[0]}-.5) l=min(l,smoothstep(.003,.008,abs(length(vec2(vL.x*.9,(vL.z-${cut[0]}+.42)*.62))-.5)));
        diffuseColor.rgb*=mix(.12,1.,l); }`); }; paint.customProgramCacheKey = () => 'cut' + id;
    const shell = add(loft(bodyRings(s.body, 56, 4)), paint), n = 40, cab = s.cab, z0 = cab[0][0], z1 = cab.at(-1)[0], sub = 3, m = 2 * (5 * sub) + 1, zi = i => z0 + (z1 - z0) * (i + .5) / n;
    add(loft(cabRings(cab, n, sub), (i, j) => { const z = zi(i), q = Math.min(j, m - 2 - j); return q >= 8 && z > s.roof[0] && z < s.roof[1] || q < 9 && s.pil.some(([a, b]) => z > a && z < b) || q > 5 && q < 8 && z > s.roof[0] ? 1 : 0; }, false), [S.glass, paint]);
    for (const z of [zF, zR]) both(d => { const w = add(new THREE.CylinderGeometry(s.rw + bump + .01, s.rw + bump + .01, .4, 24, 1, true, 0, Math.PI * 2), S.well); w.castShadow = false; w.rotation.z = Math.PI / 2; w.position.set(d * .72, s.rw, z); const c = add(new THREE.CircleGeometry(s.rw + bump, 20), S.well); c.castShadow = false; c.position.set(d * .53, s.rw, z); c.rotation.y = -d * Math.PI / 2; });
    box(0, .15, 0, 1.6, .06, 4, '#0c0d0f'); both(d => { box(d * .93, .16, (zF + zR) / 2, .1, .07, s.wb - .85, '#111214'); // Schweller
      box(d * .86, .9, s.cab[4][0] + .16, .2, .025, .05, '#151515'); { const q = add(new THREE.SphereGeometry(.1, 14, 10), paint); q.scale.set(1, .62, .7); q.position.set(d * 1.0, .93, s.cab[4][0] + .16); } }); // Spiegel
    const back = s.body[0][0] - .012, nose = s.body.at(-1)[0] - .02, lampR = (x, y, z, r = .085) => { const t = add(new THREE.CylinderGeometry(r, r, .05, 18), brake); t.rotation.x = Math.PI / 2; t.position.set(x, y, z); D.add(new THREE.TorusGeometry(r, .014, 6, 20), M4(x, y, z - .02), col('#1a1a1a')); }, pipe = (x, y, z, r = .05) => { D.add(new THREE.LatheGeometry([[r * .8, -.08], [r * .8, .07], [r * .9, .085], [r, .07], [r, -.08]].map(q => new THREE.Vector2(...q)), 22), M4(x, y, z, -Math.PI / 2), col('#c4c8cc')); D.add(new THREE.CircleGeometry(r * .82, 18), M4(x, y, z - .02, 0, Math.PI), col('#040404')); };
    const schild = (y, z) => { box(0, y, z, .4, .1, .02, '#101010'); box(0, y, z - .008, .38, .085, .02, '#eef0ee'); both(d => box(d * .174, y, z - .011, .03, .085, .02, '#1b48a8')); for (let k = 0; k < 7; k++) if (k !== 2) box(-.125 + k * .041, y, z - .013, .024, .052, .02, '#15171a'); };
    schild(...{ ibrida: [.36, back - .1], dodici: [.52, back - .02], quaranta: [.5, back - .035], testa: [.4, back - .02] }[id]);
    if (s.detail === 'ibrida') { both(d => { pb(head, d * .62, .6, 2.0, .34, .035, .1, -.45, d * .5, d * -.12); pb(S.dark, d * .6, .32, 2.285, .3, .1, .1, 0, d * .42, 0); pb(S.dark, d * .935, .62, -.66, .05, .22, .42, .25, d * .06, 0); pb(S.dark, d * .53, .775, back + .015, .44, .13, .06, 0, d * -.13, 0); for (const y of [.8, .75]) pb(brake, d * .53, y, back - .012, .4, .022, .05, 0, d * -.13, 0); pb(brake, d * .735, .775, back + .02, .02, .072, .05); pipe(d * .15, .6, back - .02, .065);
      pb(S.dark, d * .8, .4, back + .1, .06, .34, .3, 0, 0, d * -.12); box(d * .945, .2, -.02, .03, .1, 1.7, '#17181b', 0, 0, d * .3); }); pb(S.dark, 0, .595, back + .02, 1.36, .19, .09); for (let k = -15; k < 16; k++) if (Math.abs(Math.abs(k) - 3.5) > 2) box(k * .043, .595, back - .03, .01, .17, .02, '#2a2c30'); both(d => pb(paint, d * .5, .485, back + .02, .5, .035, .12)); pb(paint, 0, .44, back + .01, 1.42, .05, .1);
      pb(S.dark, 0, .33, back + .1, 1.46, .17, .22); { const q = pb(S.dark, 0, .2, back + .16, 1.5, .03, .62, .3); q.castShadow = false; } for (let k = -4; k < 5; k++) if (k) box(k * .17, .215, back + .07, .016, .17, .46, '#26282c', .16); pb(brake, 0, .235, back - .05, .1, .06, .04); pb(S.dark, 0, .945, back + .04, 1.42, .025, .16, .16); // Heck: Leuchtklingen, Gitter, Auspuff, Diffusor, Lippe
      for (let k = 0; k < 5; k++) box(0, 1.0 - k * .009, -1.36 - k * .13, 1.0 - k * .07, .016, .07, '#101114', -.18); pb(S.dark, 0, .2, nose - .08, 1.3, .035, .3); pb(S.dark, 0, .285, nose - .02, .74, .075, .06); }
    if (s.detail === 'dodici') { pb(S.dark, 0, .36, nose - .02, 1.0, .19, .14); for (let k = -4; k < 5; k++) box(k * .11, .36, nose + .05, .012, .18, .03, '#777b80'); both(d => { pb(head, d * .7, .65, 2.06, .15, .05, .42, -.3, d * .25, 0); pb(S.dark, d * .955, .5, .72, .05, .22, .3, 0, d * .03, 0); lampR(d * .66, .74, back - .0, .08); lampR(d * .46, .75, back - .02, .08); pipe(d * .62, .3, back); pipe(d * .48, .3, back); }); pb(S.dark, 0, .28, back + .06, 1.5, .18, .24); pb(paint, 0, .99, back + .1, 1.35, .03, .22, .18); }
    if (s.detail === 'quaranta') { both(d => { pb(paint, d * .88, 1.06, back + .2, .05, .34, .42); pb(S.dark, d * .955, .56, -.5, .05, .24, .42, 0, d * .06, 0); pb(S.dark, d * .52, .27, nose - .04, .34, .1, .1, 0, d * .12, 0); pb(head, d * .66, .43, 1.98, .26, .03, .16, -.5); lampR(d * .68, .68, back - .03, .075); lampR(d * .48, .68, back - .03, .075); box(d * .5, .625, 1.45, .3, .02, .3, '#141414', -.2); pipe(d * .1, .3, back - .02, .045); }); pipe(0, .3, back - .03, .055); pb(paint, 0, 1.24, back + .18, 1.82, .045, .36, -.06); pb(S.dark, 0, .5, back + .0, 1.1, .16, .06); pb(S.dark, 0, .24, back + .05, 1.7, .14, .2); for (let k = 0; k < 6; k++) box(0, .99 - k * .012, -.95 - k * .13, .9, .015, .06, '#1a1a1a'); }
    if (s.detail === 'testa') { both(d => { for (let k = 0; k < 5; k++) pb(paint, d * (.962 + .0 * k), .38 + k * .085, -.38, .05, .026, 1.25, 0, d * .045, 0); pb(S.dark, d * .925, .55, -.38, .05, .42, 1.2, 0, d * .045, 0); pb(head, d * .62, .4, nose - .03, .22, .06, .06, 0, d * .15, 0); }); pb(brake, 0, .66, back - .02, 1.6, .15, .05); for (let k = 0; k < 6; k++) box(0, .59 + k * .03, back - .05, 1.66, .012, .05, '#0a0a0a'); pb(S.dark, 0, .4, nose - .0, .9, .08, .1); pb(S.dark, 0, .28, back + .04, 1.7, .16, .2); for (let k = 0; k < 7; k++) box(0, .985 - k * .012, -.9 - k * .14, 1.0, .02, .07, '#141414'); both(d => { pipe(d * .5, .32, back - .02); pipe(d * .62, .32, back - .02); }); }
  }
  function f1Body() {
    const P = (st, n, sub = 3) => add(loft(bodyRings(st, n, sub)), paint);
    P([[-.35, .34, .1, .4, .3, .62, .66], [.3, .36, .1, .36, .3, .58, .6], [1.0, .3, .13, .34, .24, .52, .54], [1.7, .2, .2, .34, .16, .46, .48], [2.4, .12, .22, .28, .1, .35, .37], [2.78, .07, .2, .22, .05, .25, .26]], 30); // Nase, Monocoque
    P([[-2.15, .12, .2, .3, .08, .42, .46], [-1.5, .26, .14, .36, .14, .58, .66], [-.8, .42, .1, .4, .2, .7, .86], [-.35, .42, .1, .42, .17, .78, .95], [-.2, .36, .12, .42, .13, .76, .93]], 24); // Motorabdeckung
    both(d => { const q = add(loft(bodyRings([[-1.75, .1, .16, .24, .06, .32, .33], [-1.1, .24, .1, .3, .18, .44, .45], [-.3, .33, .12, .34, .27, .55, .56], [.25, .34, .2, .4, .28, .56, .56], [.42, .3, .26, .42, .24, .52, .52]], 20, 3)), paint); q.position.x = d * .5; pb(S.dark, d * .52, .42, .43, .46, .2, .03); // Seitenkästen
      pb(paint, d * .93, .2, 2.62, .03, .26, .5); pb(paint, d * .46, .7, -2.32, .025, .62, .55); pb(S.dark, d * .32, .43, -.02, .1, .1, .1);
      for (const [z, y] of [[zF, .3], [zF - .12, .42], [zF, .45], [zR, .3], [zR + .16, .4]]) box(d * .42, y, z, .85, .022, .05, '#1c1d20', 0, 0, d * -.06); pb(paint, d * .55, .68, .78, .16, .08, .06); box(d * .42, .64, .74, .16, .015, .03, '#1c1d20'); });
    box(0, .07, -.1, 1.5, .04, 3.3, '#101113'); for (const [z, y, a] of [[2.68, .14, 0], [2.52, .19, -.18], [2.4, .25, -.34]]) pb(z > 2.6 ? S.dark : paint, 0, y, z, 1.86, .02, .2, a); // Frontflügel
    pb(S.dark, 0, .92, -2.3, .92, .03, .3, .18); pb(paint, 0, 1.0, -2.46, .92, .025, .18, .5); pb(S.dark, 0, .5, -2.3, .92, .02, .2); pb(S.dark, 0, .2, -2.2, 1.0, .18, .35); box(0, .6, -2.2, .03, .66, .14, '#15161a'); pb(brake, 0, .34, -2.42, .1, .16, .04); // Heckflügel, Diffusor
    pb(paint, 0, .83, -1.3, .02, .3, .9, .12); // Finne
    { const h = add(new THREE.TorusGeometry(.33, .026, 8, 20, Math.PI), S.dark); h.rotation.x = -Math.PI / 2; h.scale.set(1, 1.6, 1); h.position.set(0, .82, .16); h.rotation.z = Math.PI; const c = pb(S.dark, 0, .74, .73, .035, .22, .05, .5); } // Halo
    { const he = add(new THREE.SphereGeometry(.145, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0xf2c200, clearcoat: 1, roughness: .3 })); he.position.set(0, .76, .1); pb(S.glass, 0, .77, .2, .2, .07, .1); pb(S.dark, 0, .6, .1, .46, .1, .8); }
    D.add(new THREE.CylinderGeometry(.045, .045, .2, 10), M4(0, .42, -2.35, Math.PI / 2), col('#8b8f94')); pb(S.dark, 0, .87, -.2, .17, .13, .06);
  }
  const dm = add(D.geometry(), S.detail); dm.castShadow = false;
  const wheels = [], wf = wheelGeo(s.rw, s.f1 ? .33 : .25, s.f1), wr = wheelGeo(s.rw, s.f1 ? .42 : .31, s.f1), off = s.f1 ? .82 : .815;
  for (const [x, z, g] of [[1, zF, wf], [-1, zF, wf], [1, zR, wr], [-1, zR, wr]]) { const st = new THREE.Group(), w = new THREE.Mesh(g, S.detail); w.castShadow = true; if (x < 0) w.rotation.y = Math.PI; const sp = new THREE.Group(); sp.add(w); st.add(sp); st.position.set(x * off, s.rw, z); { const c = new THREE.Mesh(SH.zange ??= new THREE.BoxGeometry(.07, .2, .09), SH.gelb ??= new THREE.MeshStandardMaterial({ color: 0xf0b800, roughness: .35 })); c.position.set(-x * .02, s.rw * .42, z > 0 ? -s.rw * .3 : s.rw * .3); c.rotation.x = z > 0 ? -.6 : .6; st.add(c); } root.add(st); wheels.push({ st, sp, y: s.rw }); }
  return { id, spec: s, root, body, wheels, paint, brake, head, zF, zR };
}

// Verkehr: ein Netz pro Modell, Farbe über instanceColor
export function trafficGeos() {
  const mk = (body, cab, roof, r, zF, zR, wx, van) => { const g = new Geo(), W = [1, 1, 1], gl = [.03, .035, .045]; g.add(loft(bodyRings(body, 14, 2)), null, W); const q = loft(cabRings(cab, 14, 2), (i, j) => { const z = cab[0][0] + (cab.at(-1)[0] - cab[0][0]) * (i + .5) / 14, n = Math.min(j, 19 - j); return n > 5 && z > roof[0] && z < roof[1] ? 1 : 0; }, true), nI = q.index; const sub = (gr, c) => { const t = q.clone(); t.setIndex(Array.from(nI.array).slice(gr.start, gr.start + gr.count)); g.add(t, null, c); }; sub(q.groups[0], van ? gl : gl); if (q.groups[1].count) sub(q.groups[1], W);
    for (const z of [zF, zR]) for (const d of [1, -1]) { g.add(new THREE.CylinderGeometry(r, r, .22, 14), M4(d * wx, r, z, 0, 0, Math.PI / 2), [.012, .012, .013]); g.add(new THREE.CylinderGeometry(r * .6, r * .6, .23, 10), M4(d * wx, r, z, 0, 0, Math.PI / 2), [.35, .36, .38]); }
    const f = body.at(-1), b = body[0]; for (const d of [1, -1]) { g.box(d * f[1] * .72, f[3], f[0] - .06, .3, .14, .1, [2.2, 2.2, 2]); g.box(d * b[1] * .82, b[3] + .05, b[0] - .01, .24, .17, .06, [.6, .01, .01]); g.box(d * (f[1] + .2), cab[0][2] + .02, zF - .42, .2, .13, .1, W); g.box(d * wx * 1.02, .24, (zF + zR) / 2, .08, .09, zF - zR - .7, gl); } g.box(0, .42, b[0] - .01, .5, .11, .03, [.8, .8, .8]); g.box(0, .3, f[0] + .01, 1, .14, .04, gl); g.box(0, .3, b[0] - .01, b[1] * 1.7, .12, .05, gl); return g.geometry(); };
  return [
    mk([[-1.72, .72, .3, .7, .66, .95, .98], [-1.5, .79, .22, .7, .73, .98, 1], [0, .81, .2, .65, .75, .93, .95], [1, .8, .2, .62, .74, .9, .93], [1.55, .77, .22, .56, .68, .78, .84], [1.78, .66, .3, .5, .58, .66, .7]], [[-1.66, .7, .97, .58, 1.2], [-1.4, .73, .96, .61, 1.5], [0, .75, .94, .62, 1.54], [.6, .74, .93, .56, 1.3], [1.1, .69, .92, .5, .98]], [-1.5, .35], .3, 1.12, -1.15, .7), // Kleinwagen
    mk([[-2.2, .76, .34, .7, .7, .95, .98], [-1.9, .87, .24, .7, .8, .98, 1], [0, .9, .2, .66, .82, .92, .95], [1.2, .89, .2, .62, .8, .86, .9], [1.9, .85, .22, .54, .74, .74, .78], [2.2, .7, .3, .48, .6, .62, .64]], [[-1.9, .72, .98, .56, 1.05], [-1.1, .8, .96, .62, 1.4], [0, .82, .94, .63, 1.45], [.6, .8, .92, .57, 1.22], [1.15, .74, .9, .5, .95]], [-1.2, .2], .32, 1.35, -1.35, .78), // Limousine
    mk([[-2.55, .92, .36, 1, .9, 2.05, 2.1], [-2.4, .97, .28, 1, .95, 2.1, 2.15], [0, .98, .26, 1, .95, 2.1, 2.15], [.9, .98, .26, .95, .94, 2.02, 2.08], [1.35, .97, .26, .8, .9, 1.4, 1.5], [1.9, .95, .28, .7, .84, 1.02, 1.08], [2.4, .84, .34, .6, .72, .8, .82]], [[1.0, .9, 1.6, .8, 2.0], [1.3, .92, 1.35, .8, 1.76], [1.75, .85, 1.1, .74, 1.2]], [9, 9], .34, 1.6, -1.55, .84, 1), // Lieferwagen
  ];
}
