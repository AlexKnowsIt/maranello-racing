// Alles, was die Wohnstraßen lebendig macht: Balkone, Reihenhäuser, Zäune, Vorgärten, geparkte Autos, Bäume aus Laubkarten.
import * as THREE from 'three';
import { C, F, CH, rnd } from './map.js';
import { CELL as K, cellUV, GIT, gitUV, VOLL, schildUV } from './textures.js';
import { Geo, lin, mul, WHITE_UV } from './geo.js';
import { trafficGeos } from './cars.js';

const hex = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, lin(v)]));
const F1 = hex({ weiss: '#f0eee8', beton: '#d6d8d5', silber: '#aab1b6', dunkel: '#4c5358', orange: '#eb9540', sand: '#e6c380', rost: '#b5664a', gruen: '#4f7a53', braun: '#6b564b', stein: '#b5b0a5', hecke: '#4c6a2c', putz: '#e4e1d8' });

// Gebäude mit bekanntem Aussehen: Punkt im Gebäude, dann Stil. Alle anderen würfelt World.stil().
const REIHE = { ziegel: lin('#b98f7c'), dach: lin('#55463f'), trauf: 1.35, giebel: 1, sockel: 1.35 };
const KLINKER = { ziegel: lin('#d3bba6'), trauf: .9, balkon: 'stab' };
export const STIL = [
  [202, 274, { ...REIHE, teile: [[0, .2, .15], [.2, .4, 0], [.4, .6, .15], [.6, .8, 0], [.8, 1, .15]], reihe: 1 }],
  [190, 307, { ...REIHE, ziegel: lin('#bf8973'), sockel: 2.7, garagen: 1, balkon: 'welle', trauf: .9, dach: lin('#6b564c'), teile: [[0, .24, 0], [.24, .46, .2], [.46, .7, 0], [.7, 1, -3.1]] }],
  [138, 374, { ziegel: lin('#b18a79'), balkon: 'beton', flach: 1, band: 1, bullauge: 1, terrasse: 1, eg: 3.8 }],
  [148, 329, { putz: lin('#e9e1cd'), balkon: 'beton', flach: 1, gesims: 1, aufbau: lin('#d9bf5c') }],
  [160, 290, { ziegel: lin('#b98470'), balkon: 'beton', dach: lin('#b8745a'), trauf: 1, band: 1 }],
  [203, 252, { ziegel: lin('#b98872'), balkon: 'beton', trauf: .9 }],
  [218, 352, { putz: lin('#f2d58c'), flach: 1, gesims: 1 }], [226, 375, { putz: lin('#e8a07c'), flach: 1, gesims: 1 }], [205, 376, { putz: lin('#a9cbb8'), flach: 1, gesims: 1 }],
  // Zentrum
  [64, 594, { ziegel: lin('#c6aa9c'), balkon: 'stab', band: 1, trauf: 1.1, dach: lin('#b9745a') }], [37, 650, { putz: lin('#d8c9a2'), trauf: .9 }], [56, 692, { putz: lin('#c3b196'), balkon: 'stab', trauf: .9 }], [-9, 602, { putz: lin('#dcc09c'), trauf: .8 }],
  [-34, 730, { putz: lin('#dd9a70'), trauf: .7, palazzo: 1 }], [-35, 705, { putz: lin('#ecd592'), flach: 1, gesims: 1, palazzo: 1, zu: 1 }], [-51, 677, { putz: lin('#e6e6e3'), flach: 1, gesims: 1 }], [-394, 220, { putz: lin('#f1f0ec'), flach: 1, gesims: 1 }],
  [-82, 356, { ...KLINKER, flach: 1 }], [-129, 399, { ...KLINKER, flach: 1 }], ...[[-66, 415], [-87, 421], [-109, 428], [-130, 435], [-112, 348], [-71, 387], [-129, 372]].map(([x, z]) => [x, z, KLINKER]),
  [90, 758, { ziegel: lin('#b98c7c'), flach: 1 }], [125, 723, { putz: lin('#dcb3a0'), balkon: 'stab', trauf: .9 }], [97, 712, { ziegel: lin('#c4a698'), balkon: 'beton', trauf: .8 }], [18, 728, { putz: lin('#dd9a72'), flach: 1, gesims: 1 }],
];
// Straßen mit bekanntem Belag (0 Asphalt, 1 Polygonalplatten, 2 Betonplatten), Randlinie und Zaunart je Seite
export const STRASSE = { 'Via Flavio Gioia': { belag: 1, rand: 1, zaun: [0, 2], parken: .5 } };
// Auffällige Bäume und Hecken: Modell (siehe modelle()), x, z, Größe
export const GRUEN = [[0, 153.5, 351, 1.35], [0, 150.5, 354, 1.1], [1, 147, 350, 1.3], [1, 158, 312, 1.25], [7, 224, 303.5, 1.05], [7, 214, 301.8, .95], [7, 205, 300.6, .9], [9, 222, 285, .9], [0, 197, 281.9, .5], [0, 189, 280.6, .45], [0, 227, 288, .7], [6, 159, 360, .7], [6, 157, 366, .7], [8, 238, 306, .9], [8, 241, 288.5, 1], [6, 155.5, 372, .6], [0, 244, 368, 1], [0, 226, 392, 1.1], [0, 240, 390, 1.2],
  [10, 29, 752, 1.1], [10, 36, 734, 1], [10, 47, 562, 1.05], [10, 116, 748, .8], [10, 19, 567, 1.05], [7, 26, 563, 1.1], [1, 43, 570, 1], [1, 41, 566, 1.1], [0, 50, 611, 1.3], [0, 45, 616, 1.1], [0, 8, 606, 1.3], [3, 84, 795, .7], [1, 72, 797, 1], [0, 74, 735, .9],
  ...[[-38, 398], [-42, 384], [-45, 374], [-32, 395], [-93, 391], [-95, 397], [-108, 389]].map(([x, z], i) => [9, x, z, .85 + i % 3 * .12]), [7, -86, 385, 1.2], [7, -101, 398, 1]];
// Putzfelder -> gleiche Öffnung im Klinker
export const BR = { [K.PLASTER]: K.BRICK, [K.SHUT_OPEN]: K.BRICKWIN, [K.HALFSHUT]: K.BRICKSHUT, [K.WINDOW]: K.BRICKSHUT, [K.SHUT_CLOSED]: K.BRICKSHUT, [K.ROLL]: K.BRICKSHUT, [K.BALCONY]: K.BRICKDOOR, [K.GARAGE]: K.BRICKGAR, [K.DOOR]: K.BRICKDOOR, [K.BAND]: K.BRICKSHUT };

// Wandrahmen: u entlang der Wand, d nach außen
export function rahmen(ax, az, bx, bz) { const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; return { l, ax, az, dx, dz, nx: dz, nz: -dx, yaw: Math.atan2(-dz, dx), P(u, y, d) { return [ax + dx * u + dz * d, y, az + dz * u - dx * d]; } }; }
const kasten = (g, r, u, y, d, su, sy, sd, col) => { const p = r.P(u, y, d); g.box(p[0], y, p[2], su, sy, sd, col, r.yaw); };
export const flaeche = (g, r, u0, u1, y0, y1, d, uv, col) => g.quad(r.P(u1, y0, d), r.P(u0, y0, d), r.P(u0, y1, d), r.P(u1, y1, d), uv, col);
const seite = (g, r, u, y0, y1, d0, d1, uv, col) => g.quad(r.P(u, y0, d0), r.P(u, y0, d1), r.P(u, y1, d1), r.P(u, y1, d0), uv, col);
function gelaender(g, r, u0, u1, y, d, k, col, h = .98) { const n = Math.max(1, Math.round((u1 - u0) / (k === GIT.BETON ? 2.6 : 1.5))), w = (u1 - u0) / n; for (let i = 0; i < n; i++) flaeche(g, r, u0 + i * w, u0 + (i + 1) * w, y, y + h, d, gitUV(k), col); }

export function balkon(wall, git, r, u0, u1, y, H, art, u) {
  const D = 1.25, w = u1 - u0; kasten(wall, r, (u0 + u1) / 2, y - .16, D / 2, w, .17, D, F1.beton);
  const [k, col] = art === 'beton' ? [GIT.BETON, F1.beton] : art === 'welle' ? [GIT.WELLE, F1.weiss] : [GIT.STAB, u < .5 ? F1.dunkel : F1.silber];
  gelaender(git, r, u0, u1, y, D, k, col); for (const q of [u0, u1]) seite(git, r, q, y, y + .98, 0, D, gitUV(k), col);
  if (u > .68) markise(wall, r, u0 + .1, u1 - .1, y + H - .35, u > .84 ? F1.orange : u > .76 ? F1.sand : F1.gruen, 1.45);
}
function markise(g, r, u0, u1, y, col, d) { g.quad(r.P(u1, y - .75, d), r.P(u0, y - .75, d), r.P(u0, y, .05), r.P(u1, y, .05), WHITE_UV, col); flaeche(g, r, u0, u1, y - 1, y - .75, d, WHITE_UV, mul(col, .8)); }

// Straßenseite eines Reihenhauses: durchgehender Balkon mit Sonnensegeln, Hochparterre mit Freitreppe
export function reihenhaus(wall, git, r, y, top, sock, seed) {
  const H = (top - y - sock) / 2, y1 = y + sock, y2 = y1 + H, L = r.l, D = 1.35, u = i => rnd(seed + i * 1.7, seed * .3 + i), a = .12, b = L - .12;
  for (const q of [y1, y2]) kasten(wall, r, L / 2, q - .17, D / 2, b - a, .18, D, F1.beton);
  for (const q of [a + .05, b - .05]) { kasten(wall, r, q, y2, D / 2, .1, 1, D, F1.beton); kasten(wall, r, q, y1, D / 2, .1, 1, D, F1.beton); }
  gelaender(git, r, a, b, y2, D, GIT.SCHMUCK, F1.silber, 1);
  for (const q of [a, L / 2, b]) kasten(wall, r, q, y2, D, .06, top - y2, .06, F1.silber); // Pfosten bis zur Traufe
  [[a, L / 2], [L / 2, b]].forEach(([p, q], i) => { const c = u(i) < .62 ? F1.orange : F1.sand, lo = y2 + (u(i + 5) < .7 ? .25 : 1.1), hi = top - .05, m = (lo + hi) / 2; if (u(i + 9) < .12) return; // Segel hängen leicht durch
    wall.quad(r.P(q - .05, lo, D - .1), r.P(p + .05, lo, D - .1), r.P(p + .05, m, D + .12), r.P(q - .05, m, D + .12), WHITE_UV, mul(c, .82)); wall.quad(r.P(q - .05, m, D + .12), r.P(p + .05, m, D + .12), r.P(p + .05, hi, D - .02), r.P(q - .05, hi, D - .02), WHITE_UV, c); });
  const s0 = u(3) < .5 ? .9 : L - 2.3, s1 = s0 + 1.4, n = 8; // Treppe
  if (s0 > a + 1) gelaender(git, r, a, s0, y1, D, GIT.SCHMUCK, F1.silber, 1); if (s1 < b - 1) gelaender(git, r, s1, b, y1, D, GIT.SCHMUCK, F1.silber, 1);
  for (let i = 0; i < n; i++) kasten(wall, r, (s0 + s1) / 2, y1 - .17 - (i + 1) * sock / n, D + .15 + i * .28, 1.4, .17, .32, F1.stein);
  const E = D + n * .28; for (const q of [s0, s1]) { const g = gitUV(GIT.STAB); git.quad(r.P(q, y1 - sock + .05, E), r.P(q, y1, D), r.P(q, y1 + 1, D), r.P(q, y1 - sock + 1.05, E), g, F1.silber); }
  markise(wall, r, s1 < L / 2 ? L / 2 : .4, s1 < L / 2 ? L - .4 : L / 2, y2 - .3, u(7) < .5 ? F1.rost : F1.orange, 2);
}
// Dachterrasse mit Betonbrüstung und weißer Stahlpergola
export function dachterrasse(p, y, wall, git) {
  const n = p.length / 2; let lang = 0, best = null; for (let i = 0; i < n; i++) { const j = (i + 1) % n, r = rahmen(p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1]); gelaender(git, r, 0, r.l, y, 0, GIT.BETON, F1.beton, 1.15); if (r.l > lang && r.nx > .5) { lang = r.l; best = r; } }
  if (!best) return; const r = best, T = 5.5, h = 2.7; for (let u = .3; u < r.l; u += 3.2) { for (const d of [-.25, -T]) kasten(wall, r, u, y, d, .1, h, .1, F1.weiss); kasten(wall, r, u, y + h, -T / 2, .08, .14, T + .6, F1.weiss); }
  for (let d = .1; d > -T; d -= .62) kasten(wall, r, r.l / 2, y + h + .14, d, r.l, .05, .2, F1.weiss);
}
// Viereckiges Reihenhaus entlang der langen Seite in Abschnitte [von, bis, Höhe ±] teilen
export function zerlegen(b, teile) {
  const p = b.p, n = p.length / 2, P = i => [p[2 * (i % n)], p[2 * (i % n) + 1]]; let k = 0, bl = 0; for (let i = 0; i < n; i++) { const l = Math.hypot(P(i)[0] - P(i + 1)[0], P(i)[1] - P(i + 1)[1]); if (l > bl + .5) { bl = l; k = i; } }
  let A = P(k), B = P(k + 1), E = P(k + 2), D = P(k + 3); if (A[0] > B[0]) [A, B, E, D] = [E, D, A, B]; const q = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  return teile.map(([s, t, dh]) => { const v = [q(A, B, s), q(A, B, t), q(D, E, t), q(D, E, s)]; return { ...b, p: v.flat(), h: b.h + dh, a: b.a * (t - s), cx: (v[0][0] + v[2][0]) / 2, cz: (v[0][1] + v[2][1]) / 2, st: { ...b.st, teile: null }, ganz: b }; });
}

// ---- Vorgärten: Zaun am Gehweg, sobald dahinter ein Wohnhaus steht. Liefert Kollisionswände in o.walls und Pflanzen in o.gruen
export function* zaeune(W, o, wall, roof, git) {
  const m = W.map, c = o.c, X0 = m.x0 + (c % m.cx) * CH, Z0 = m.z0 + ((c / m.cx) | 0) * CH, near = []; o.walls = []; o.gruen = GRUEN.filter(([, x, z]) => m.ci(x, z) === c && !m.onRoad(x, z, .8) && !m.inBuilding(x, z));
  for (const q of m.touching(X0 + CH / 2, Z0 + CH / 2, CH)) for (const b of m.bIn[q]) if (b.x1 > X0 - 20 && b.x0 < X0 + CH + 20 && b.z1 > Z0 - 20 && b.z0 < Z0 + CH + 20) near.push(b);
  const inB = (x, z) => near.find(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && W.inP(b.p, x, z)), B = 3; let zahl = 0;
  const at = (e, k, s) => { while (k < m.es[e + 1] - 2 && m.S[k + 1] < s) k++; const t = Math.min(1, (s - m.S[k]) / (m.S[k + 1] - m.S[k] || 1)), f = (a) => a[k] + (a[k + 1] - a[k]) * t; return [f(m.X), f(m.Z), f(m.NX), f(m.NZ)]; };
  for (const k of m.segs[c]) {
    const e = m.E[k], cl = m.ec[e]; if (cl < C.UNCLASSIFIED || cl > C.LIVING || !(m.ef[e] & F.SIDEWALK) || m.lifted[e]) continue; const st = STRASSE[m.names[m.en[e]]];
    for (let i = Math.ceil(m.S[k] / B); i * B < m.S[k + 1]; i++) {
      const s = i * B; if (s + B > m.el[e]) break; const A = at(e, k, s), E = at(e, k, s + B);
      for (const sd of [1, -1]) {
        const d = (m.ew[e] / 2 + 1.98) * sd, ax = A[0] + A[2] * d, az = A[1] + A[3] * d, bx = E[0] + E[2] * d, bz = E[1] + E[3] * d, mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = A[2] * sd, nz = A[3] * sd; let b = null, t = 0;
        for (t = 0; t < 15 && !b; t += 1.6) b = inB(mx + nx * t, mz + nz * t); if (!b || t < 4 || b.k > 1 && b.k !== 8 || b.custom) continue;
        if (m.onRoad(ax, az, 1) || m.onRoad(bx, bz, 1) || m.onRoad(mx, mz, 1) || inB(ax, az) || inB(bx, bz)) continue; const w = m.nearestSeg(mx, mz, q => q === C.FOOT || q === C.CYCLE, 0); if (w >= 0 && m.proj(w, mx, mz)[0] < 3) continue;
        const h = rnd(b.cx, b.cz), u = rnd(mx, mz), gross = b.k === 1 && !b.st?.reihe && !b.st?.garagen; let art = b.k === 8 ? 5 : b.st?.terrasse ? 6 : b.st?.reihe ? 0 : b.st?.garagen ? 2 : gross ? (h < .55 ? 4 : 3) : [0, 1, 2, 3, 4, 1][(h * 6) | 0]; if (art === 6) continue; // offener Rasen
        const r = rahmen(ax, az, bx, bz), ya = m.h(ax, az), yb = m.h(bx, bz), y = Math.min(ya, yb), tor = !gross && b.k !== 8 && i % 5 === 1, pforte = !gross && b.k !== 8 && i % 5 === 3; o.walls.push([ax, az, bx, bz, nx, nz]); zahl++;
        const pc = art === 2 ? F1.stein : F1.putz, mh = art === 4 ? 0 : tor ? .06 : art ? .42 : .22; if (mh) kasten(wall, r, r.l / 2, y - .3, 0, r.l, mh + .3, .22, pc);
        if (art === 4) { hecke(wall, git, r, y, u); continue; }
        const [gk, gc] = art === 0 ? [GIT.SCHMUCK, F1.silber] : art === 1 ? [GIT.WELLE, F1.weiss] : art === 2 ? (i % 5 === 2 || tor ? [GIT.STAB, F1.silber] : [GIT.STEIN, F1.weiss]) : art === 5 ? [GIT.STAB, [F1.orange, F1.gruen, F1.sand, F1.rost][i & 3]] : [GIT.STAB, h < .5 ? F1.gruen : F1.dunkel], gh = art === 2 && gk === GIT.STEIN ? .75 : tor ? 1.35 : .95, n = 2;
        for (let q = 0; q < n; q++) flaeche(git, r, r.l * q / n, r.l * (q + 1) / n, y + mh, y + mh + gh, 0, gitUV(gk), gc);
        if (art !== 5) { const hoch = tor || i % 5 === 2 || pforte || i % 5 === 4 ? 1.65 : 1.45; kasten(wall, r, 0, y - .3, 0, .36, hoch + .3, .36, pc); kasten(wall, r, 0, y + hoch, 0, .48, .1, .48, F1.stein); }
        if (pforte) { // Pforte unter kleinem Ziegeldach
          for (const q of [.95, 2.15]) kasten(wall, r, q, y, 0, .3, 2.15, .3, pc); const y0 = y + 2.12, u0 = .5, u1 = 2.6, dt = .8, rc = F1.braun, uv = [0, 0, 1, .4], g = q => r.P(q, y0 + .42, 0);
          roof.quad(r.P(u1, y0, dt), r.P(u0, y0, dt), g(u0), g(u1), uv, rc); roof.quad(r.P(u0, y0, -dt), r.P(u1, y0, -dt), g(u1), g(u0), uv, rc); kasten(wall, r, 1.55, y0 - .12, 0, 1.8, .13, 1.1, F1.weiss); }
        // Garten dahinter: Sträucher am Zaun, einzelne Bäume, Platten vor den Toren
        const G = (dd, uu) => r.P(uu * r.l, 0, sd * 0 + dd * (r.nx * nx + r.nz * nz > 0 ? 1 : -1)), tief = t - 1.6; if (!tor && !pforte && u < .62) { const g = G(1 + u, .5); o.gruen.push([u < .12 ? 8 : 6, g[0], g[2], .55 + u * .55]); }
        const v = rnd(mz, mx); if (tief > 5 && v < (st ? .34 : .15) && !tor) { const g = G(Math.min(2.6, tief / 2), .5); if (!inB(g[0], g[2])) o.gruen.push([v < .17 ? 7 : v < .24 ? 9 : 0, g[0], g[2], v < .17 ? .8 + u * .3 : v < .24 ? .9 : .6 + u * .15]); }
      }
    }
    if (zahl > 30) { zahl = 0; yield; }
  }
}

// ---- Geparkte Autos: halb auf dem Gehweg in Wohnstraßen, quer auf Parkplätzen (dort mit Parkbuchten)
let CARG = null; const LACK = ['#d9dadb', '#8c9196', '#2b2f34', '#eceae4', '#8d1f1c', '#27476b', '#a9adb0', '#4f5257', '#b8a37e', '#c3271f', '#3f6f8f'].map(h => new THREE.Color(h));
export function parken(W, o, mark, g) {
  const m = W.map, L = [[], [], []]; o.autos = [];
  const set = (x, z, yaw) => { const u = rnd(x, z); L[u < .55 ? 0 : u < .88 ? 1 : 2].push([x, z, 1, (u * 91) % 1, yaw, m.h(x, z) + .06]); for (const d of [-1.25, 0, 1.25]) o.autos.push([x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, .84]); };
  for (const k of m.segs[o.c]) {
    const e = m.E[k], cl = m.ec[e], res = cl >= C.UNCLASSIFIED && cl <= C.LIVING && m.ef[e] & F.SIDEWALK && m.ew[e] > 5.4, lot = cl === C.SERVICE && m.ew[e] > 5.5; if (!res && !lot || m.lifted[e]) continue; const per = lot ? 2.6 : 6.2, dicht = STRASSE[m.names[m.en[e]]]?.parken ?? .2;
    for (let i = Math.ceil(m.S[k] / per); i * per < m.S[k + 1]; i++) {
      const s = i * per; if (s < 11 || s > m.el[e] - 11) continue; const t = (s - m.S[k]) / (m.S[k + 1] - m.S[k]), x = m.X[k] + (m.X[k + 1] - m.X[k]) * t, z = m.Z[k] + (m.Z[k + 1] - m.Z[k]) * t, nx = m.NX[k], nz = m.NZ[k];
      if (res) { const sd = rnd(e, (s / 45) | 0) < .5 ? 1 : -1; if (rnd(x, z + e) > dicht) continue; const d = (m.ew[e] / 2 + .82) * sd, px = x + nx * d, pz = z + nz * d; if (m.inBuilding(px, pz, 1) || m.onRoad(px + nx * sd * .4, pz + nz * sd * .4, .1) || zebra(m, px, pz)) continue; set(px, pz, Math.atan2(nz, -nx) + (sd > 0 ? 0 : Math.PI)); }
      else for (const sd of [1, -1]) { const P = d => [x + nx * d * sd, z + nz * d * sd], w = m.ew[e] / 2, q = P(w + 2.6); if (![6, 12, 11, 15, 14].includes(m.code(...q)) || m.onRoad(...q, 1.9) || m.inBuilding(...P(w + 1)) || m.inBuilding(...P(w + 5))) continue;
        const a = P(w + .1), b = P(w + 5), tx = nz * .06, tz = -nx * .06, V = (p, f) => mark.v(p[0] + tx * f - nz * 1.3, m.h(...p) + .1, p[1] + tz * f + nx * 1.3, 0, 1, 0, p[0] / 7, p[1] / 7, F1.weiss), A = V(a, -1), B2 = V(a, 1), D = V(b, -1), H = V(b, 1); mark.i.push(A, B2, D, B2, H, D, A, D, B2, B2, D, H); if (rnd(q[0], q[1]) < .5) set(...q, Math.atan2(nx, nz) + (rnd(q[1], q[0]) < .5 ? Math.PI : 0)); }
    }
  }
  CARG ??= trafficGeos(); CARG.forEach((geo, i) => { const me = W.inst(g, geo, W.mat.auto, L[i], true, 1); if (me) L[i].forEach((l, j) => me.setColorAt(j, LACK[(l[3] * LACK.length) | 0])); });
}
const zebra = (m, x, z) => m.around(x, z, 0).some(c => [...m.pts.zebra?.[c] || [], ...m.pts.bus?.[c] || []].some(p => Math.hypot(p[0] - x, p[1] - z) < 9));

// Buntes Spielgerät neben dem Kindergarten
export function spielplatz(W, g, x, z) { const y = W.map.h(x, z), B = (a, b, c, d, e, f, col, yaw = 0) => g.box(x + a, y + b, z + c, d, e, f, lin(col), yaw);
  for (const [a, c] of [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]]) B(a, 0, c, .12, 2.8, .12, '#d8402f'); B(0, 1.3, 0, 1.8, .1, 1.8, '#f0c22e'); B(0, 2.8, 0, 2, .12, 2, '#2f7fc1'); for (let i = 0; i < 14; i++) B(1 + i * .18, 1.24 - i * .09, 0, .2, .1, .7, '#f0c22e'); for (const s of [-1.5, 1.5]) B(s - 4.5, 0, 0, .1, 2.3, .1, '#3c9a57'); B(-4.5, 2.3, 0, 3.2, .1, .1, '#3c9a57'); for (const s of [-.7, .7]) { B(s - 4.5, .5, 0, .5, .05, .25, '#d8402f'); B(s - 4.5, .5, 0, .03, 1.8, .03, '#777777'); } }

// ---- Pflanzenmodelle: dunkler Kern plus Laubkarten, deren Normalen die Krone rund schattieren
function karte(g, x, y, z, s, yaw, kipp, col, n, k = GIT.LAUB) { const c = Math.cos(yaw), q = Math.sin(yaw), h = s / 2, ck = Math.cos(kipp), sk = Math.sin(kipp), [u0, v0, u1, v1] = gitUV(k), P = (a, b) => [x + a * c + b * sk * q, y + b * ck, z - a * q + b * sk * c], V = (a, b, u, v) => { const p = P(a * h, b * h); return g.v(p[0], p[1], p[2], n[0], n[1], n[2], u, v, col); }, A = V(-1, -1, u0, v0), B = V(1, -1, u1, v0), D = V(1, 1, u1, v1), E = V(-1, 1, u0, v1); g.i.push(A, B, D, A, D, E); }
function krone(g, x, y, z, rx, ry, rz, n, s, col, seed) {
  const kern = new THREE.IcosahedronGeometry(1, 1); g.add(kern, new THREE.Matrix4().makeScale(rx * .74, ry * .74, rz * .74).setPosition(x, y, z), mul(col, .42));
  for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + .5) / n, a = i * 2.39996 + seed, r = Math.sqrt(1 - h * h), f = .72 + rnd(i, seed) * .3, nx = Math.cos(a) * r, nz = Math.sin(a) * r, l = .62 + .3 * (h + 1) / 2 + rnd(seed, i) * .22; karte(g, x + nx * rx * f, y + h * ry * f, z + nz * rz * f, s * (.8 + rnd(i + 3, seed) * .5), Math.atan2(nx, nz) + (rnd(seed + 1, i) - .5) * 1.5, -h * .9 + (rnd(i, seed + 2) - .5) * .8, mul(col, l), [nx * .8, h * .75 + .35, nz * .8]); }
}
export function modelle() {
  const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n), rinde = lin('#5d4a38'), T = [], neu = f => { const g = new Geo(); f(g); const q = g.geometry(), uv = q.attributes.uv; T.push(q); for (let i = 0; i < uv.count; i++) if (Math.abs(uv.getX(i) - WHITE_UV[0]) < 1e-5 && Math.abs(uv.getY(i) - WHITE_UV[1]) < 1e-5) uv.setXY(i, VOLL[0], VOLL[1]); };
  const g1 = lin('#829a5a'), g2 = lin('#748d4e');
  neu(g => { g.add(cyl(.12, .22, 3.4), at(0, 1.7, 0), rinde); krone(g, 0, 5, 0, 2.3, 2.3, 2.3, 34, 2, g1, 1); krone(g, 1.3, 4, .8, 1.4, 1.2, 1.4, 12, 1.6, g2, 2); krone(g, -1.2, 4.2, -.9, 1.4, 1.3, 1.4, 12, 1.6, g1, 3); });   // Linde
  neu(g => { g.add(cyl(.1, .16, 1.2), at(0, .6, 0), rinde); krone(g, 0, 4.7, 0, .85, 4.2, .85, 40, 1.1, lin('#3d5f31'), 4); });                                                                                          // Zypresse
  neu(g => { g.add(cyl(.16, .28, 6.4), at(0, 3.2, 0), lin('#7a5a42')); krone(g, 0, 7.4, 0, 3.3, 1.2, 3.3, 32, 2.1, lin('#4d7234'), 5); krone(g, 1.4, 6.8, .6, 1.9, .8, 1.9, 10, 1.6, lin('#446630'), 6); });           // Pinie
  neu(g => { g.add(cyl(.14, .22, 2.4), at(0, 1.2, 0), rinde); krone(g, 0, 6.3, 0, 1.45, 4.6, 1.45, 44, 1.7, lin('#7a9350'), 7); });                                                                                    // Pappel
  neu(g => { g.add(cyl(.2, .3, 3, 5), at(0, 1.5, 0), rinde); krone(g, 0, 5.2, 0, 2.9, 3.1, 2.9, 14, 3.3, lin('#6a8a3e'), 8); });                                                                                         // Wald, sparsam
  neu(g => { g.box(0, .4, 0, 4.6, 1.05, .45, lin('#4c6a26')); g.box(0, 0, 0, .1, 1.8, .1, rinde); for (let i = 0; i < 5; i++) karte(g, -1.9 + i * .95, 1.1, 0, 1.3, (i % 2 - .5) * .5, 0, lin(i % 2 ? '#77993c' : '#688a35'), [0, .8, .6]); }); // Rebzeile
  neu(g => krone(g, 0, .85, 0, 1, .85, 1, 14, 1.05, lin('#7f9f4c'), 9));                                                                                                                                                   // Busch
  neu(g => { g.add(cyl(.09, .13, 1.7), at(0, .8, 0), rinde); krone(g, 0, 3.7, 0, 1.55, 2.5, 1.55, 40, 1.35, lin('#587a3a'), 10); });                                                                                     // Magnolie
  neu(g => { krone(g, 0, 1, 0, .95, 1, .95, 12, 1, lin('#5d7f3c'), 11); krone(g, 0, 1.15, 0, 1.05, 1, 1.05, 8, .75, lin('#d87a9a'), 12); });                                                                               // Oleander
  neu(g => { g.add(cyl(.13, .17, 2.9), at(0, 1.45, 0), lin('#7b6248')); const uv = gitUV(GIT.PALME); for (let i = 0; i < 16; i++) { const a = i * 2.4, l = 1.5 + (i % 3) * .15, up = .75 - (i % 4) * .38, c = Math.cos(a), s = Math.sin(a), w = .5, y = 2.95, P = (r, q, h) => [c * r - s * q, y + h, s * r + c * q], col = mul(lin('#7fa04a'), .7 + (i % 4) * .12), N = [c * .4, .8, s * .4], V = (p, u, v) => g.v(...p, ...N, u, v, col); const A = V(P(0, -w, 0), uv[0], uv[1]), B = V(P(0, w, 0), uv[0], uv[3]), mu = (uv[0] + uv[2]) / 2, D = V(P(l * .6, -w, up), mu, uv[1]), E = V(P(l * .6, w, up), mu, uv[3]), G = V(P(l * 1.1, -w, up - .55), uv[2], uv[1]), H = V(P(l * 1.1, w, up - .55), uv[2], uv[3]); g.i.push(A, B, D, B, E, D, D, E, G, E, H, G); } }); // Hanfpalme
  neu(g => { g.add(cyl(.28, .5, 9.5, 8), at(0, 4.75, 0), lin('#4f4136')); const nadel = lin('#5d7a58'); for (let i = 0; i < 6; i++) { const y = 2.9 + i * 1.75, r = 5.6 - i * .85, n = 6 - (i >> 1); for (let j = 0; j < n; j++) { const a = j * 6.2832 / n + i * .9, l = r * (.55 + rnd(i, j) * .2); krone(g, Math.cos(a) * l, y + rnd(j, i) * .7, Math.sin(a) * l, r * .42, .55, r * .42, 9, 2, nadel, i * 7 + j); } } krone(g, 0, 13, 0, .9, 1.9, .9, 12, 1.4, nadel, 91); }); // Zeder: flache Etagen
  return T;
}
export function furtschild() { const g = new Geo(); g.box(0, 0, 0, .07, 2.5, .07, lin('#9aa1a6')); g.box(0, 2.2, 0, .62, .62, .03, lin('#7d8489')); const uv = g.u; for (let i = 0; i < uv.length; i += 2) { uv[i] = VOLL[0]; uv[i + 1] = VOLL[1]; } for (const s of [1, -1]) g.quad([-.32 * s, 2.19, .03 * s], [.32 * s, 2.19, .03 * s], [.32 * s, 2.83, .03 * s], [-.32 * s, 2.83, .03 * s], schildUV(0), [1, 1, 1]); return g.geometry(); }
export function hecke(wall, git, r, y, u, h = 1.15) {
  kasten(wall, r, r.l / 2, y - .2, 0, r.l + .1, h + .2, .6, F1.hecke); const n = Math.max(1, Math.round(r.l)); // Kern mit Laubkarten rundum
  for (let q = 0; q < n; q++) { for (const f of [-1, 1]) { const v = r.P((q + .5) * r.l / n, 0, .36 * f), w = rnd(q + f, u); karte(git, v[0], y + h * .48 + w * .12, v[2], h * 1.48, Math.atan2(r.nx * f, r.nz * f) + (w - .5) * .3, -.05, mul(F1.hecke, 1.3 + w * .7), [r.nx * f * .8, .5, r.nz * f * .8]); }
    const v = r.P((q + .5) * r.l / n, 0, 0); karte(git, v[0], y + h + .03, v[2], 1.6, r.yaw, -1.45, mul(F1.hecke, 1.9 + rnd(u, q) * .5), [0, 1, 0]); }
}
