// Echtes Gras rund um das Auto: ein Ring aus 8-m-Zellen, der beim Fahren mitwandert. Jede Zelle hat feste Plätze im InstancedMesh.
import * as THREE from 'three';
import { F, C, rnd } from './map.js';
import { halmTex } from './textures.js';
const Z = 6, HOCH = { 0: .36, 1: .26, 3: .3, 5: .13, 7: .38, 8: .06, 13: .42, 17: .38 };

export class Gras {
  constructor(map, scene, noise, zeit, frag, dichte) { // dichte = Büschel je Zelle, 0 = aus
    this.m = map; this.n = dichte; if (!dichte) return; const N = this.N = 13, K = this.K = N * N * dichte, g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), p = [], u = [], ix = [];
    for (const a of [.3, 1.35, 2.4]) { const q = g.attributes, b = p.length / 3; for (let i = 0; i < 4; i++) { p.push(q.position.getX(i) * Math.cos(a), q.position.getY(i), q.position.getX(i) * Math.sin(a)); u.push(q.uv.getX(i), q.uv.getY(i)); } ix.push(b, b + 2, b + 1, b + 2, b + 3, b + 1); }
    const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); G.setIndex(ix); G.instanceCount = K;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(K * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(K * 2), 2); G.setAttribute('ort', this.a); G.setAttribute('art', this.b); // x,y,z,Höhe | Bodenklasse,Zufall
    const mat = new THREE.MeshLambertMaterial({ map: halmTex(), alphaTest: .42, side: THREE.DoubleSide }), R = Z * (N - 1) / 2; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { nz: { value: noise }, uT: zeit });
      s.vertexShader = s.vertexShader.replace('#include <common>', `precision highp usampler2D;\n#include <common>\nattribute vec4 ort; attribute vec2 art; uniform float uT; varying vec3 vG;\n${frag.replace('varying vec3 vW;', '')}`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = vMapUv.x*.5 + (art.y>.86 && ort.w>.25 ? .5 : 0.);').replace('#include <begin_vertex>', `
        float d = distance(ort.xz, cameraPosition.xz), k = ort.w*smoothstep(${R.toFixed(1)}, ${(R * .55).toFixed(1)}, d)*(.65+.7*fract(art.y*7.3)), an = art.y*6.28; vec3 q = position; q.xz = mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz*(.42+ort.w*.8);
        float wi = sin(uT*1.7+ort.x*.21+ort.z*.13)*.5+sin(uT*3.1+ort.x*.7)*.2; q.y *= k; q.xz += vec2(.22,.13)*wi*q.y; vec3 transformed = ort.xyz + q; if (ort.w<=0.) transformed = vec3(0.,-999.,0.);
        vec3 nn = texture2D(nz, ort.xz/37.).rgb; nn.r = mix(nn.r, texture2D(nz, ort.xz/410.).r, .55); nn.g = mix(nn.g, texture2D(nz, ort.xz/5.3).g, .5); vG = gcol(uint(art.x+.5), ort.xz, nn, 0., 1.)*mix(.85, 1.45, position.y);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vG*1.5;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;');
    };
    const me = this.me = new THREE.Mesh(G, mat); me.frustumCulled = false; me.receiveShadow = true; me.matrixAutoUpdate = false; scene.add(me); this.key = new Int32Array(N * N * 2).fill(1e9);
  }
  zelle(i, j, slot) {
    const m = this.m, x0 = i * Z, z0 = j * Z, A = this.a.array, B = this.b.array, S = [], cx = x0 + Z / 2, cz = z0 + Z / 2;
    for (const c of m.touching(cx, cz, 14)) for (const k of m.segs[c]) { const e = m.E[k]; if (m.ec[e] === C.RAIL) continue; const w = m.ew[e] / 2 + (m.ef[e] & F.SIDEWALK ? 1.85 : .25); if (m.proj(k, cx, cz)[0] < w + 6) S.push([k, w]); }
    for (let q = 0; q < this.n; q++) { const o = slot * this.n + q, u = rnd(x0 + q * 1.7, z0 - q), v = rnd(z0 + q * 2.3, x0 + q), x = x0 + u * Z, z = z0 + v * Z, c = m.code(x, z); let h = HOCH[c] || 0;
      if (h && (!HOCH[m.code(x + 1.3, z)] || !HOCH[m.code(x - 1.3, z)] || !HOCH[m.code(x, z + 1.3)] || !HOCH[m.code(x, z - 1.3)] || S.some(([k, w]) => m.proj(k, x, z)[0] < w) || m.inBuilding(x, z, .15))) h = 0;
      A[o * 4] = x; A[o * 4 + 1] = m.h(x, z) - .02; A[o * 4 + 2] = z; A[o * 4 + 3] = h; B[o * 2] = c; B[o * 2 + 1] = (u * 53) % 1; }
    this.a.addUpdateRange(slot * this.n * 4, this.n * 4); this.b.addUpdateRange(slot * this.n * 2, this.n * 2);
  }
  update(x, z, max = 14) { // höchstens max neue Zellen je Bild
    if (!this.n) return; const N = this.N, h = N >> 1, ci = Math.floor(x / Z), cj = Math.floor(z / Z); let n = 0;
    for (let j = cj - h; j <= cj + h && n < max; j++) for (let i = ci - h; i <= ci + h && n < max; i++) { const s = ((j % N) + N) % N * N + ((i % N) + N) % N; if (this.key[s * 2] === i && this.key[s * 2 + 1] === j) continue; this.key[s * 2] = i; this.key[s * 2 + 1] = j; this.zelle(i, j, s); n++; }
    if (n) this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
