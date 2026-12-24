// Sammelt Dreiecke mit Farbe und UV zu einem einzigen Netz.
import * as THREE from 'three';
import { CELL, cellUV } from './textures.js';

export const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // a,b,c,d gegen den Uhrzeigersinn von außen; uv = [u0,v0,u1,v1]
  quad(a, b, c, d, uv, col) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = this.v(...a, nx, ny, nz, uv[0], uv[1], col); this.v(...b, nx, ny, nz, uv[2], uv[1], col); this.v(...c, nx, ny, nz, uv[2], uv[3], col); this.v(...d, nx, ny, nz, uv[0], uv[3], col);
    this.i.push(k, k + 1, k + 2, k + 3, k, k + 2); // beide Dreiecke enden auf derselben Ecke: „flat“-Werte gelten für die ganze Fläche
  }
  box(x, y, z, sx, sy, sz, col, yaw = 0, uv = WHITE_UV) { // Mittelpunkt unten
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c], X = sx / 2, Z = sz / 2;
    const q = [P(-X, 0, Z), P(X, 0, Z), P(X, 0, -Z), P(-X, 0, -Z), P(-X, sy, Z), P(X, sy, Z), P(X, sy, -Z), P(-X, sy, -Z)];
    this.quad(q[0], q[1], q[5], q[4], uv, col); this.quad(q[1], q[2], q[6], q[5], uv, col); this.quad(q[2], q[3], q[7], q[6], uv, col); this.quad(q[3], q[0], q[4], q[7], uv, col); this.quad(q[4], q[5], q[6], q[7], uv, col);
  }
  add(g, m, col) { // three-Geometrie einbacken
    const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m); const p = q.attributes.position, n = q.attributes.normal, b = this.p.length / 3;
    for (let k = 0; k < p.count; k++) { this.v(p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k), WHITE_UV[0], WHITE_UV[1], col); this.i.push(b + k); } return this;
  }
  mesh(mat, o = {}) {
    if (!this.i.length) return null; const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = !!o.cast; m.receiveShadow = o.receive !== false; m.matrixAutoUpdate = false; if (o.order) m.renderOrder = o.order; return m;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = a => new THREE.BufferAttribute(new Float32Array(a), a === this.u ? 2 : 3);
    g.setAttribute('position', f(this.p)); g.setAttribute('normal', f(this.n)); g.setAttribute('uv', f(this.u)); g.setAttribute('color', f(this.c));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); return g;
  }
}
const WU = cellUV(CELL.WHITE); export const WHITE_UV = [(WU[0] + WU[2]) / 2, (WU[1] + WU[3]) / 2, (WU[0] + WU[2]) / 2, (WU[1] + WU[3]) / 2];
