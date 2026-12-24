// Menschen: Passanten auf den Gehwegen und Zuschauer am Start. Sie weichen immer aus, angefahren wird niemand.
import * as THREE from 'three';
import { C, F, rnd } from './map.js';
import { Geo } from './geo.js';
const HEMD = ['#c8d4de', '#b32a22', '#2f4d74', '#e8e2d2', '#4d6b4a', '#d7a13a', '#7a4a6a', '#1f2328', '#d98a6a', '#8fb0c4'], BAUM = new THREE.Color();

function figur() { // teil: 0 fest, 1 Hemd, 2 Hose; glied: Drehpunkt-Höhe (0 = starr), Phase
  const g = new Geo(), T = [], add = (geo, x, y, z, col, teil, gl = 0, ph = 0) => { const n = g.p.length / 3; g.add(geo, new THREE.Matrix4().makeTranslation(x, y, z), col); for (let i = n; i < g.p.length / 3; i++) T.push(teil, gl, ph); }, zyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 7), haut = [.62, .38, .26], W = [1, 1, 1];
  for (const s of [-1, 1]) { add(zyl(.085, .06, .84), s * .095, .5, 0, W, 2, .9, s); add(new THREE.BoxGeometry(.1, .08, .26), s * .095, .05, .05, [.05, .045, .04], 0, .9, s); add(zyl(.05, .042, .56), s * .25, 1.16, 0, W, 1, 1.42, -s); add(new THREE.SphereGeometry(.05, 6, 5), s * .25, .86, 0, haut, 0, 1.42, -s); }
  { const b = zyl(.2, .155, .58); b.scale(1, 1, .62); add(b, 0, 1.18, 0, W, 1); } add(zyl(.055, .06, .1), 0, 1.51, 0, haut, 0); add(new THREE.SphereGeometry(.112, 10, 8), 0, 1.64, .01, haut, 0); { const h = new THREE.SphereGeometry(.122, 10, 6, 0, 6.3, 0, 1.75); add(h, 0, 1.655, -.015, [.07, .045, .03], 0); }
  const q = g.geometry(); q.setAttribute('teil', new THREE.Float32BufferAttribute(T, 3)); return q;
}
export class Leben {
  constructor(map, scene, n, zeit) {
    this.m = map; this.n = n; this.L = []; this.fest = []; this.max = n + 90; const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = s => { s.uniforms.uT = zeit; s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, outgoingLight/(.55+.45*max(outgoingLight.r,1.)));\n#include <opaque_fragment>'); // im Scheinwerfer nicht überstrahlen
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 teil; attribute vec3 gang; uniform float uT;') // gang = Schwung, Phase, 1 = Arme hoch
      .replace('#include <color_vertex>', 'vColor.rgb = teil.x<.5 ? color*(teil.y<.5||teil.y>1. ? .55+.75*fract(gang.y*1.7) : 1.) : teil.x<1.5 ? instanceColor : mix(vec3(.035,.05,.09), instanceColor.zxy*.35+.03, step(.45,fract(gang.y*3.1)));')
      .replace('#include <begin_vertex>', `vec3 transformed = position; if (teil.y>0.) { float arm = step(1.,teil.y), w = sin(uT*8.6+gang.y*9.)*gang.x*teil.z*(arm>.5?.55:.62); if (gang.z>.5&&arm>.5) w = 2.75+sin(uT*7.+gang.y*20.+teil.z)*.35; vec3 q = position-vec3(0.,teil.y,0.); float c=cos(w), s=sin(w); transformed = vec3(q.x, c*q.y+s*q.z, -s*q.y+c*q.z)+vec3(0.,teil.y,0.); }
        transformed.y += (gang.z>.5 ? max(0.,sin(uT*6.+gang.y*30.))*.12 : abs(sin(uT*8.6+gang.y*9.))*.025*gang.x); transformed *= .93+.13*fract(gang.y*5.3);`); };
    const me = this.me = new THREE.InstancedMesh(figur(), mat, this.max); this.g = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); me.geometry.setAttribute('gang', this.g); for (let i = 0; i < this.max; i++) me.setColorAt(i, BAUM.set(HEMD[i % HEMD.length])); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; me.count = 0; scene.add(me);
  }
  neu(P) { // neuer Passant 50 bis 150 m entfernt auf einem Gehweg
    const m = this.m, a = Math.random() * 6.283, d = (this.L.length < this.n / 2 ? 18 : 70) + Math.random() * 80, k = m.nearestSeg(P.x + Math.sin(a) * d, P.z + Math.cos(a) * d, c => c <= C.LIVING || c === C.PEDESTRIAN, 0); if (k < 0) return; const e = m.E[k], ped = m.ec[e] === C.PEDESTRIAN; if (!(m.ef[e] & F.SIDEWALK) && !ped || m.lifted[e] || m.el[e] < 24 || Math.hypot(m.X[k] - P.x, m.Z[k] - P.z) > 170) return;
    this.L.push({ e, s: Math.max(9, Math.min(m.el[e] - 9, m.S[k])), d: Math.random() < .5 ? 1 : -1, o: (Math.random() < .5 ? 1 : -1) * (ped ? Math.random() * m.ew[e] * .4 : m.ew[e] / 2 + .75 + Math.random() * .55), v: 1.1 + Math.random() * .5, u: Math.random(), weg: 0, h: ped ? .06 : .15, yaw: 0 });
  }
  zuschauer(c, bis = 60) { // Grüppchen links und rechts der Startgeraden und in den ersten Kurven
    this.fest = []; const m = this.m; for (let i = -6; i < c.n && this.fest.length < bis; i++) { const k = c.at(i), dicht = i < 14 ? .75 : c.k[k] > .02 ? .4 : .02; for (const s of [-1, 1]) { if (rnd(i, s * 7) > dicht) continue; const o = c.hw[k] + 1.5 + rnd(i * 3, s) * 1.8, x = c.c[k][0] + c.nx[k][0] * o * s, z = c.c[k][1] + c.nx[k][1] * o * s; if (c.lift[k] > .3 || m.onRoad(x, z, .7) || m.inBuilding(x, z, .3)) continue; this.fest.push({ x, z, y: m.h(x, z) + .06, yaw: Math.atan2(-c.nx[k][0] * s, -c.nx[k][1] * s) + rnd(i, 5) - .5, u: rnd(x, z) }); } }
  }
  update(dt, P) {
    const m = this.m; if (!this.n) return; this.L = this.L.filter(p => p.x === undefined || Math.hypot(p.x - P.x, p.z - P.z) < 190); for (let i = 0; i < 3 && this.L.length < this.n; i++) this.neu(P); let k = 0; const G = this.g.array;
    const setze = (x, y, z, yaw, u, gang, hoch) => { M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, yaw), E1); this.me.setMatrixAt(k, M); G[k * 3] = gang; G[k * 3 + 1] = u; G[k * 3 + 2] = hoch; this.me.setColorAt(k, BAUM.set(HEMD[(u * 97 | 0) % HEMD.length])); k++; };
    for (const p of this.L) { p.s += p.d * p.v * dt; if (p.s < 8 || p.s > m.el[p.e] - 8) { p.d *= -1; p.s = Math.max(8, Math.min(m.el[p.e] - 8, p.s)); }
      let lo = m.es[p.e], hi = m.es[p.e + 1] - 1; while (hi - lo > 1) { const c = (lo + hi) >> 1; m.S[c] <= p.s ? lo = c : hi = c; } const t = (p.s - m.S[lo]) / (m.S[hi] - m.S[lo] || 1), nx = m.NX[lo], nz = m.NZ[lo], sg = Math.sign(p.o) || 1, x0 = m.X[lo] + (m.X[hi] - m.X[lo]) * t, z0 = m.Z[lo] + (m.Z[hi] - m.Z[lo]) * t;
      // Ausweichen: kommt das Auto näher, springt die Person rechtzeitig zur Hausseite oder um das Auto herum
      const w = p.o + sg * p.weg, bx = x0 + nx * w, bz = z0 + nz * w, dx = bx - P.x, dz = bz - P.z, d = Math.hypot(dx, dz), f = (dx * P.wx + dz * P.wz) / (P.speed || 1), l = Math.abs(dx * P.wz - dz * P.wx) / (P.speed || 1), gefahr = P.speed > 5 && f > -2 && f < 6 + P.speed * .9 && l < 2.6; p.weg += ((gefahr ? 2.4 : 0) - p.weg) * Math.min(1, dt * (gefahr ? 7 : 1.2));
      let x = bx, z = bz; if (d < 2.7) { const q = (2.7 - d) / (d || 1); x += dx * q; z += dz * q; } p.x = x; p.z = z; const yaw = Math.atan2(nz * p.d, -nx * p.d), dy = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.yaw += dy * Math.min(1, dt * 6); if (m.inBuilding(x, z)) { p.x = P.x + 999; continue; } setze(x, m.h(x, z) + p.h, z, p.yaw, p.u, gefahr ? 1.6 : 1, 0); }
    for (const p of this.fest) { if (Math.abs(p.x - P.x) > 260 || Math.abs(p.z - P.z) > 260 || k >= this.max) continue; const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz), q = d < 3 ? (3 - d) / (d || 1) : 0; setze(p.x + dx * q, p.y, p.z + dz * q, p.yaw, p.u, 0, p.u < .75 ? 1 : 0); }
    this.me.count = k; this.me.instanceMatrix.needsUpdate = this.g.needsUpdate = this.me.instanceColor.needsUpdate = true;
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), E1 = new THREE.Vector3(1, 1, 1);
