// Alltagsverkehr: Autos folgen dem Straßengraphen, halten rechts, bremsen in Kurven und hinter anderen.
import * as THREE from 'three';
import { C, F } from './map.js';
import { trafficGeos } from './cars.js';
import { poolTex } from './textures.js';
const V = [34, 27, 21, 16.5, 14, 13, 9.5, 6], COL = ['#d9dadb', '#8c9196', '#2b2f34', '#eceae4', '#6b1f1c', '#27476b', '#a9adb0', '#4b5a45', '#b8a37e', '#d3b83a', '#3f6f8f'];

export class Traffic {
  constructor(map, scene, n) {
    this.m = map; this.N = n; this.cars = []; this.on = true;
    const mat = this.mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, metalness: .1, clearcoat: .8, clearcoatRoughness: .08 }), L = this.licht = { value: 0 }; // Leuchten stecken als Übersteuerung in den Eckfarben
    mat.onBeforeCompile = s => { s.uniforms.uL = L; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLm;').replace('#include <color_vertex>', '#include <color_vertex>\nvLm = color.r>1.8 ? 1. : color.r>.55&&color.g<.05 ? 2. : 0.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uL; varying float vLm;').replace('#include <emissivemap_fragment>', 'if(vLm>1.5) totalEmissiveRadiance += vec3(1.,.02,.01)*(.15+uL*1.6); else if(vLm>.5) totalEmissiveRadiance += vec3(1.,.93,.78)*(.1+uL*5.);'); };
    this.meshes = trafficGeos().map(g => { const q = new THREE.InstancedMesh(g, mat, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.count = 0; scene.add(q); return q; });
    this.beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.6, 15).rotateX(-Math.PI / 2).translate(0, 0, 8.4), new THREE.MeshBasicMaterial({ map: poolTex(), color: 0xffe9b8, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false }), n + 1); this.beams.frustumCulled = false; this.beams.visible = false; scene.add(this.beams);
  }
  clear() { this.cars.length = 0; }
  spawn(px, pz, close) {
    const m = this.m, a = Math.random() * 6.283, d = (close ? 50 : 170) + Math.random() * 200, k = m.nearestSeg(px + Math.cos(a) * d, pz + Math.sin(a) * d, c => c <= C.RESIDENTIAL); if (k < 0) return;
    const e = m.E[k], c = m.ec[e]; if (c > C.TERTIARY && Math.random() < .55 || m.el[e] < 12) return; if (Math.hypot(m.X[k] - px, m.Z[k] - pz) < (close ? 45 : 140)) return;
    const fwd = m.ef[e] & F.ONEWAY ? true : Math.random() < .5, s = fwd ? m.S[k] : m.el[e] - m.S[k]; if (this.cars.some(o => o.e === e && Math.abs(o.s - s) < 14)) return;
    const r = Math.random(); this.cars.push({ e, fwd, s, v: V[c] * .7, t: r < .55 ? 0 : r < .85 ? 1 : 2, col: new THREE.Color(COL[(Math.random() * COL.length) | 0]), f: .85 + Math.random() * .3, lane: Math.random(), x: m.X[k], z: m.Z[k], y: m.h(m.X[k], m.Z[k]), yaw: 0, knock: 0, vx: 0, vz: 0, w: 0, nm: 0, fresh: 1 });
  }
  // Punkt auf der Kante bei Bogenlänge s (in Fahrtrichtung)
  at(e, fwd, s) { const m = this.m, a = m.es[e], b = m.es[e + 1] - 1, q = fwd ? s : m.el[e] - s; let lo = a, hi = b; while (hi - lo > 1) { const c = (lo + hi) >> 1; m.S[c] <= q ? lo = c : hi = c; } const t = Math.max(0, Math.min(1, (q - m.S[lo]) / (m.S[hi] - m.S[lo] || 1))), g = fwd ? 1 : -1; O.x = m.X[lo] + (m.X[hi] - m.X[lo]) * t; O.z = m.Z[lo] + (m.Z[hi] - m.Z[lo]) * t; O.l = m.L[lo] + (m.L[hi] - m.L[lo]) * t; O.nx = (m.NX[lo] + (m.NX[hi] - m.NX[lo]) * t) * g; O.nz = (m.NZ[lo] + (m.NZ[hi] - m.NZ[lo]) * t) * g; return O; }
  next(c) {
    const m = this.m, v = c.fwd ? m.eb[c.e] : m.ea[c.e], o = this.at(c.e, c.fwd, m.el[c.e] - .01), dx = o.nz, dz = -o.nx; let best = -1, bw = 0, bf = true;
    for (const e of m.adj[v]) { if (e === c.e || m.ec[e] > C.RESIDENTIAL) continue; const f = m.ea[e] === v; if (!f && m.ef[e] & F.ONEWAY) continue; const p = this.at(e, f, .01), dot = p.nz * dx - p.nx * dz, w = (Math.max(.02, dot + .8) ** 2) * (8 - m.ec[e]) * (.3 + Math.random()); if (w > bw) { bw = w; best = e; bf = f; } }
    if (best < 0) return false; c.s = 0; c.e = best; c.fwd = bf; return true;
  }
  update(dt, P, want) {
    const m = this.m; this.cars = this.cars.filter(c => Math.hypot(c.x - P.x, c.z - P.z) < 430 && !c.dead); const n = this.on ? want : 0; if (this.cars.length > n) this.cars.length = n; for (let i = 0; i < 3 && this.cars.length < n; i++) this.spawn(P.x, P.z, this.cars.length < n * .4);
    let hit = 0, miss = 0;
    for (const c of this.cars) {
      if (c.knock > 0) { c.knock -= dt; c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt; const f = Math.exp(-dt * 1.5); c.vx *= f; c.vz *= f; c.w *= f; c.y = m.h(c.x, c.z) + (c.l || 0); if (m.inBuilding(c.x, c.z)) { c.vx *= -.4; c.vz *= -.4; } if (c.knock <= 0) c.dead = Math.hypot(c.x - P.x, c.z - P.z) > 60 ? 1 : (c.knock = 1, 0); }
      else {
        const cl = m.ec[c.e], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let tv = V[cl] * c.f; if (m.ef[c.e] & F.ROUND) tv = Math.min(tv, 8); const o1 = this.at(c.e, c.fwd, Math.min(m.el[c.e], c.s + 4 + c.v * 1.1)), turn = Math.abs(o1.nz * fx - o1.nx * fz), bend = 1 - Math.min(1, turn); tv *= 1 - Math.min(.65, bend * 2.4); if (m.el[c.e] - c.s < 16 && m.nd[c.fwd ? m.eb[c.e] : m.ea[c.e]] > 2 && cl > 1) tv = Math.min(tv, 7);
        const ahead = (x, z, v) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 7 + c.v * 1.3 && s < 1.7) tv = Math.min(tv, Math.max(0, (f - 6.5) * .9 + v * .5)); };
        for (const o of this.cars) if (o !== c && Math.abs(o.x - c.x) < 45 && Math.abs(o.z - c.z) < 45 && (Math.cos(o.yaw - c.yaw) > .2 || o.knock > 0)) ahead(o.x, o.z, o.knock > 0 ? 0 : o.v); ahead(P.x, P.z, 0);
        c.v += Math.max(-9 * dt, Math.min(3 * dt, tv - c.v)); c.s += c.v * dt; if (c.s >= m.el[c.e]) { const r = c.s - m.el[c.e]; if (!this.next(c)) { c.dead = 1; continue; } c.s = r; }
        const o = this.at(c.e, c.fwd, c.s), w = m.ew[c.e], one = m.ef[c.e] & F.ONEWAY, off = one ? (cl === C.MOTORWAY ? w / 6 + (c.lane < .3 ? -w / 3 : 0) : w > 7.5 ? w / 4 * (c.lane < .25 ? -1 : 1) : 0) : Math.max(.9, w / 4), tx = o.x + o.nx * off, tz = o.z + o.nz * off, q = c.fresh ? 1 : Math.min(1, dt * 5);
        const nx = c.x + (tx - c.x) * q, nz = c.z + (tz - c.z) * q; if (c.fresh) c.yaw = Math.atan2(o.nz, -o.nx); else if (Math.hypot(nx - c.x, nz - c.z) > .02) { let d = Math.atan2(nx - c.x, nz - c.z) - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * Math.min(1, dt * 8); }
        c.x = nx; c.z = nz; c.l = o.l; c.y = m.h(nx, nz) + o.l + .05; c.fresh = 0;
      }
      // Berührung mit dem Spieler: zwei Kreise gegen zwei Kreise
      const dx = P.x - c.x, dz = P.z - c.z, d2 = dx * dx + dz * dz; if (d2 < 40 && Math.abs(P.y - c.y) < 2) { let touched = false; for (const a of [1.15, -1.15]) for (const b of [1.15, -1.15]) { const ax = P.x + Math.sin(P.yaw) * a, az = P.z + Math.cos(P.yaw) * a, bx = c.x + Math.sin(c.yaw) * b, bz = c.z + Math.cos(c.yaw) * b, d = Math.hypot(ax - bx, az - bz); if (d < 1.8 && d > .01) { const nx = (ax - bx) / d, nz = (az - bz) / d, vx = c.knock > 0 ? c.vx : Math.sin(c.yaw) * c.v, vz = c.knock > 0 ? c.vz : Math.cos(c.yaw) * c.v, pv = P.contact(nx, nz, (1.8 - d) * .6, a, vx, vz, -.35); touched = true; if (pv > 1) { hit = Math.max(hit, pv); c.vx = vx - nx * pv * .85; c.vz = vz - nz * pv * .85; c.w = (Math.random() - .5) * pv * .35 + (nx * Math.cos(c.yaw) - nz * Math.sin(c.yaw)) * b * pv * .12; c.knock = 6; } } }
        const lat = Math.abs(dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)); if (!touched && !c.nm && c.knock <= 0 && lat < 2.9 && P.vx > 24) c.nm = 1; else if (touched) c.nm = -1; }
      else if (c.nm === 1 && d2 > 60) { miss++; c.nm = 0; } else if (d2 > 900) c.nm = 0;
    }
    const cnt = [0, 0, 0]; this.cars.forEach((c, i) => { E.set(0, c.yaw, 0); M.compose(p.set(c.x, c.y, c.z), q.setFromEuler(E), one); const me = this.meshes[c.t], k = cnt[c.t]++; me.setMatrixAt(k, M); me.setColorAt(k, c.col); p.y += .16; M.setPosition(p); this.beams.setMatrixAt(i, M); });
    this.meshes.forEach((me, i) => { me.count = cnt[i]; me.instanceMatrix.needsUpdate = true; if (me.instanceColor) me.instanceColor.needsUpdate = true; }); E.set(P.gp, P.yaw, 0, 'YXZ'); M.compose(p.set(P.x, P.y + .2, P.z), q.setFromEuler(E), breit); this.beams.setMatrixAt(this.cars.length, M); E.order = 'XYZ'; this.beams.count = this.cars.length + 1; // letzter Lichtkegel: eigenes Auto
    this.beams.instanceMatrix.needsUpdate = true;
    return { hit, miss };
  }
}
const O = {}, M = new THREE.Matrix4(), E = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), breit = new THREE.Vector3(1.9, 1, 2.3);
