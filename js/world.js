// Baut die sichtbare Welt in 240-m-Chunks rund um die Kamera auf (nah: volles Detail, fern: Blockbebauung).
import * as THREE from 'three';
import { C, F, CH, drivable, rnd } from './map.js';
import { poolTex, noiseTex, asphaltTex, roofTex, facadeTex, CELL, cellUV, gitterTex, GIT, gitUV, plattenTex, fliesenTex } from './textures.js';
import { Gras } from './gras.js';
import { Geo, lin, mul, WHITE_UV } from './geo.js';
import { STIL, STRASSE, BR, rahmen, flaeche, balkon, reihenhaus, dachterrasse, zerlegen, zaeune, parken, modelle, spielplatz, furtschild } from './detail.js';

const KLINKER = ['#c9a08c', '#c4957f', '#bd8a72', '#cdab98', '#b98068'].map(lin);
const WALLS = ['#e6b678', '#dfa184', '#f1dfbd', '#eecb80', '#cd8b64', '#e9e2d4', '#f4eee0', '#d9b48c', '#e8c39d', '#d6d9c6', '#efb98f', '#c97f5b'].map(lin);
const ROOFS = ['#dd6a2e', '#cc5a28', '#e47a3a', '#b84e24', '#dc8448'].map(lin);
const INDW = ['#dfe2e2', '#cfd5d8', '#e8e2d5', '#c3ccd2', '#d8d0c0', '#eceff0'].map(lin);
const BLUEHT = ['#c4182a', '#d8406a', '#e8e4dc', '#c4182a', '#d86a1c'].map(lin);
const RC = { asphalt: lin('#6f7072'), dark: lin('#4a4c51'), old: lin('#7f7d79'), track: lin('#a08d6c'), foot: lin('#a9a294'), ped: lin('#a3948a'), race: lin('#45474c'), walk: lin('#a7a39b'), cyc: lin('#8f5a4a'), rail: lin('#7c7166'), stein: lin('#cbbdb4'), kante: lin('#c3beb4') };

const BORD = .15; // Höhe der Gehwege über dem Gelände, Fahrbahn liegt bei .07
const TERRAIN_FRAG = /* glsl */`
  uniform usampler2D gnd; uniform sampler2D nz; uniform vec4 gb; // x0,z0,px,_
  varying vec3 vW;
  vec3 gcol(uint c, vec2 w, vec3 n, float g, float mg){
    float t = n.r - .5, m = n.g - .5;
    vec3 grass = mix(vec3(.095,.125,.035), vec3(.17,.19,.065), n.r) * (1. + m*.7);
    if (c==0u) return grass;
    if (c==1u) { // Felder: Flickenteppich aus Getreide, Luzerne, Acker
      vec2 q = w + 40.*vec2(texture2D(nz, w/2300.).r, texture2D(nz, w/1900.+.5).r); q = mat2(.94,-.34,.34,.94)*q; vec2 id = floor(q/vec2(210.,130.));
      float h = fract(sin(dot(id, vec2(12.9,78.2)))*43758.5), r = fract(h*17.3);
      vec2 d = r<.5 ? vec2(.94,.34) : vec2(-.34,.94); float s = .5+.5*sin(dot(w,d)*2.4); s = mix(.5, s, mg);
      vec3 a = h<.3 ? vec3(.42,.32,.12) : h<.55 ? vec3(.16,.23,.05) : h<.75 ? vec3(.24,.16,.09) : h<.9 ? vec3(.30,.30,.09) : vec3(.12,.19,.04);
      return a*(.82+.3*s)*(1.+t*.5+m*.4); }
    if (c==2u) return mix(vec3(.17,.20,.06), vec3(.27,.20,.11), step(.45, fract(dot(w,vec2(.94,.34))/2.6))*mg+.25*(1.-mg))*(1.+m*.5);
    if (c==3u) return grass*vec3(1.05,1.02,.9);
    if (c==4u) return vec3(.075,.10,.03)*(1.+m*.9);
    if (c==5u) return mix(vec3(.105,.165,.045)*(1.+m*.5), vec3(.235,.23,.13), smoothstep(.5,.7,n.r*.65+n.g*.35))*(1.+m*.25);
    if (c==6u) return vec3(.235,.228,.215)*(1.+m*.35+t*.35)*(1.-.16*mg*step(min(fract(w.x/7.),fract(w.y/7.)),.012));
    if (c==7u) return mix(vec3(.085,.14,.035), vec3(.135,.185,.05), n.r)*(1.+m*.45);
    if (c==8u) return vec3(.10,.22,.045)*(.88+.2*step(.5,fract(w.x/9.)))*(1.+m*.2);
    if (c==9u) return vec3(.07,.12,.12)*(1.+m*.4);
    if (c==10u) return vec3(.38,.33,.26)*(1.+m*.7+t*.4);
    if (c==11u) return vec3(.42,.40,.36)*(1.+m*.7);
    if (c==12u) return vec3(.125,.127,.135)*(1.+m*.35);
    if (c==13u) return mix(vec3(.13,.15,.045), vec3(.27,.23,.12), n.r)*(1.+m*.7);
    if (c==14u) return vec3(.42,.40,.36)*(1.+m*.3);
    if (c==15u) return vec3(.36,.31,.27)*(1.+m*.25)*(.86+.14*step(.06,min(fract(w.x/1.2),fract(w.y/1.2))));
    if (c==16u) return vec3(.40,.20,.13)*(1.+m*.3);
    return mix(vec3(.17,.21,.06), vec3(.27,.27,.09), n.r)*(1.+m*.5);
  }`;
const TERRAIN_MAP = /* glsl */`{
  vec2 w = vW.xz; vec3 n = texture2D(nz, w/37.).rgb; n.r = mix(n.r, texture2D(nz, w/410.).r, .55); n.g = mix(n.g, texture2D(nz, w/5.3).g, .5);
  float mg = clamp(1.4 - fwidth(w.x+w.y)*.9, 0., 1.);
  vec2 f = (w - gb.xy)/gb.z - .5 + (texture2D(nz, w/19.).rg-.5)*.45; ivec2 b = ivec2(floor(f)); vec2 t = fract(f);
  uint c0=texelFetch(gnd,b,0).r, c1=texelFetch(gnd,b+ivec2(1,0),0).r, c2=texelFetch(gnd,b+ivec2(0,1),0).r, c3=texelFetch(gnd,b+ivec2(1,1),0).r;
  vec4 a = vec4((1.-t.x)*(1.-t.y), t.x*(1.-t.y), (1.-t.x)*t.y, t.x*t.y);
  float s0=a.x+(c1==c0?a.y:0.)+(c2==c0?a.z:0.)+(c3==c0?a.w:0.), s1=a.y+(c0==c1?a.x:0.)+(c2==c1?a.z:0.)+(c3==c1?a.w:0.);
  float s2=a.z+(c0==c2?a.x:0.)+(c1==c2?a.y:0.)+(c3==c2?a.w:0.), s3=a.w+(c0==c3?a.x:0.)+(c1==c3?a.y:0.)+(c2==c3?a.z:0.);
  uint c=c0; float s=s0; if(s1>s){s=s1;c=c1;} if(s2>s){s=s2;c=c2;} if(s3>s){c=c3;}
  diffuseColor.rgb = gcol(c, w, n, 0., mg) * (.86 + .28*texture2D(nz, w/1.7).b*mg + .14*(1.-mg));
}`;

export class World {
  constructor(map, scene, renderer, quality) {
    this.map = map; this.scene = scene; this.q = quality; this.chunks = new Map(); this.queue = null; this.time = { value: 0 };
    this.root = new THREE.Group(); scene.add(this.root);
    for (const [x, z, st] of STIL) { const b = map.inBuilding(x, z); if (b) b.st = st; }
    this.makeMaterials(); this.gras = new Gras(map, scene, this.noise, this.time, TERRAIN_FRAG, quality.gras || 0); this.makeModels(); this.makeFarTerrain();
  }
  makeMaterials() {
    const noise = this.noise = noiseTex(), w = this.map.w;
    const gt = new THREE.DataTexture(this.map.ground, w.gw, w.gh, THREE.RedIntegerFormat, THREE.UnsignedByteType); gt.internalFormat = 'R8UI'; gt.minFilter = gt.magFilter = THREE.NearestFilter; gt.unpackAlignment = 1; gt.needsUpdate = true;
    const terr = far => { const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { gnd: { value: gt }, nz: { value: noise }, gb: { value: new THREE.Vector4(this.map.x0, this.map.z0, w.px, 0) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;' + (far ? `transformed.y -= 14.*(1.-smoothstep(${(this.q.near + 60).toFixed(1)}, ${(this.q.near + 420).toFixed(1)}, distance(position.xz, cameraPosition.xz)));` : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', 'precision highp usampler2D;\n#include <common>\n' + TERRAIN_FRAG).replace('#include <map_fragment>', TERRAIN_MAP);
    }; m.customProgramCacheKey = () => 'terr' + far; return m; };
    const fac = this.facade = facadeTex(), asp = asphaltTex(), git = gitterTex(), dach = roofTex();
    const off = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 4 }), fein = this.q.shadow > 0; // Standard-Material mit Glanz und Relief nur ab mittlerer Stufe
    const M = o => { if (fein) return new THREE.MeshStandardMaterial(o); const { roughness, metalness, roughnessMap, normalMap, normalScale, envMapIntensity, ...l } = o; return new THREE.MeshLambertMaterial(l); }, ns = k => new THREE.Vector2(k, k);
    const boden = (t, k, relief, o = {}, risse = 0) => { const m = M({ map: t.map, normalMap: t.normal, normalScale: ns(relief), vertexColors: true, roughness: .86, ...off(k), ...o }); m.onBeforeCompile = s => { s.uniforms.nz = { value: noise };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D nz; varying vec2 vB;').replace('#include <map_fragment>', `#include <map_fragment>
        { float a = texture2D(nz, vB/61.).r, b = texture2D(nz, vB/13.7).g, c = texture2D(nz, vB/173.+.3).r; diffuseColor.rgb *= .80 + a*.22 + b*.16 + (c-.5)*.2; ${risse ? `
          float pw = fwidth(vB.x)+fwidth(vB.y), n = texture2D(nz, vB/29.+(texture2D(nz, vB/11.).rg-.5)*.03).r, d = abs(n-.5)*pw/max(fwidth(n),1e-5); diffuseColor.rgb *= 1.-.42*smoothstep(.04+pw*.5,.01,d)*smoothstep(.5,.62,texture2D(nz, vB/83.+.7).r)*clamp(1.3-pw*6.,0.,1.);` : ''} }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= .84 + .3*texture2D(nz, vB/9.3).g;`); }; m.customProgramCacheKey = () => 'boden' + risse + fein; return m; }; this.boden = boden; this.stoff = M;
    asp.map.repeat.set(3, 3); // 7 m je UV-Einheit, Kachel 2,3 m
    this.mat = {
      terr: terr(false), terrFar: terr(true),
      walk: boden(asp, 1, .35), stein: boden(plattenTex(), 1, .8), fliese: boden(fliesenTex(), 1, .8), road: boden(asp, 2, .55, { roughness: .8 }, 1), mark: boden(asp, 4, .3, { roughness: .62 }),
      wall: M({ map: fac.map, normalMap: fac.normal, normalScale: ns(.9), roughnessMap: fac.rau, roughness: 1, envMapIntensity: 1.25, emissiveMap: fac.emissive, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide }),
      roof: M({ map: dach.map, normalMap: dach.normal, normalScale: ns(1.1), roughness: .82, vertexColors: true, side: THREE.DoubleSide }),
      prop: M({ vertexColors: true, roughness: .55 }),
      leaf: new THREE.MeshLambertMaterial({ map: git, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }),
      gitter: new THREE.MeshLambertMaterial({ map: git, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }),
      auto: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, metalness: .1, clearcoat: fein ? .8 : 0, clearcoatRoughness: .08 }),
      lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff1cf }),
      pool: new THREE.MeshBasicMaterial({ map: poolTex(), color: 0xffc873, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -60 }),
    };
    // Beleuchtete Fenster: jedes Wandfeld würfelt, ob und in welchem Ton Licht brennt
    this.mat.wall.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying vec3 vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = fract(sin(vec3(dot(position,vec3(12.9,78.2,37.7)),dot(position,vec3(39.3,11.1,83.1)),dot(position,vec3(73.1,52.2,9.7))))*43758.5);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec3 vFl;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= step(.42,vFl.x)*(.35+.75*vFl.y)*mix(vec3(1.,.72,.42),vec3(.9,.95,1.),step(.86,vFl.z))*(.55+.6*fract(vMapUv.y*4.));'); };
    // Laub: leichtes Wiegen im Wind
    this.mat.leaf.onBeforeCompile = s => { s.uniforms.uT = this.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3].x*.3 + instanceMatrix[3].z*.21; transformed.xz += vec2(sin(uT*1.3+ph), cos(uT*1.1+ph))*.035*max(0., position.y-1.5);
      #endif`);
      // Laubkarten tragen die Normale der Krone; Rückseiten dürfen sie nicht umdrehen, sonst wird der Baum fleckig
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); };
  }

  makeModels() {
    const col = h => lin(h), M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));
    const cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n);
    this.trees = modelle();
    const grey = col('#6f757a'), dk = col('#33383c'), P = this.props = {};
    { const g = new Geo(); g.add(cyl(.05, .09, 6.6, 8), M(0, 3.3, 0), dk); g.add(cyl(.5, .1, .42, 12), M(0, 6.75, 0), dk); g.add(cyl(.52, .52, .06, 12), M(0, 6.99, 0), dk); P.lamp = { geo: g.geometry(), r: .25, m: 1 }; } // Schalenleuchte wie im Zentrum
    P.furt = { geo: furtschild(), r: .2, m: .6, mat: this.mat.gitter };
    { const g = new Geo(); g.add(cyl(.045, .07, 3.7, 8), M(0, 1.85, 0), col('#a9b0b4')); g.add(cyl(.12, .06, .16, 8), M(0, 3.74, 0), dk); g.add(new THREE.SphereGeometry(.22, 12, 6, 0, 6.2832, 0, 1.3), M(0, 3.98, 0), col('#565c60')); P.kugel = { geo: g.geometry(), r: .2, m: .8 }; }
    { const g = new Geo(); g.add(cyl(.06, .08, 3.4), M(0, 1.7, 0), dk); g.box(0, 2.5, .12, .34, .95, .22, dk); for (const [y, c] of [[3.2, '#d8261c'], [2.92, '#4a3a10'], [2.64, '#0f3a1c']]) g.box(0, y, .25, .19, .19, .04, col(c)); P.signal = { geo: g.geometry(), r: .25, m: 1 }; }
    { const g = new Geo(); g.box(0, .42, 0, 1.6, .07, .45, col('#80552f')); g.box(0, .5, -.22, 1.6, .4, .05, col('#80552f')); g.box(-.6, 0, 0, .06, .42, .4, dk); g.box(.6, 0, 0, .06, .42, .4, dk); P.bench = { geo: g.geometry(), r: .7, m: .5 }; }
    { const g = new Geo(); g.box(0, .1, 0, 1.25, 1.35, 1.05, col('#3d7a45')); g.box(0, 1.45, 0, 1.32, .12, 1.12, col('#d9b52a')); P.bin = { geo: g.geometry(), r: .75, m: .6 }; }
    { const g = new Geo(); for (const x of [-1.5, 1.5]) g.box(x, 0, -.6, .08, 2.4, .08, dk); g.box(0, 2.4, 0, 3.4, .1, 1.6, col('#c9372c')); g.box(0, .3, -.62, 3, 1.9, .04, col('#a9bcc4')); g.box(0, .45, -.35, 2.4, .06, .4, grey); P.bus = { geo: g.geometry(), r: 1.4, m: .8 }; }
    { const g = new Geo(); for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(z * .036, 0, -x * -.036)); g.add(cyl(.07, .13, 28, 4), new THREE.Matrix4().makeTranslation(x * .52, 14, z * .52).multiply(m), grey); }
      for (const y of [18, 22, 26]) g.box(0, y, 0, 11 - (y - 18) * .5, .25, .25, grey); for (let y = 2; y < 28; y += 4) { const s = 5.2 * (1 - y / 31); g.box(0, y, 0, s, .08, s, grey); } P.pylon = { geo: g.geometry(), r: 2.2, solid: 1 }; }
    { const g = new Geo(); g.add(cyl(2, 2.1, .7, 14), M(0, .35, 0), col('#c9c0ae')); g.add(cyl(1.75, 1.75, .05, 14), M(0, .7, 0), col('#6fa3b5')); g.add(cyl(.25, .4, 1.7, 8), M(0, .9, 0), col('#c9c0ae')); g.add(cyl(.8, .25, .3, 10), M(0, 1.8, 0), col('#c9c0ae')); P.fountain = { geo: g.geometry(), r: 2.1, solid: 1 }; }
    { const g = new Geo(), hz = col('#a5764a'), st = col('#e9e5da'), C = col('#ece2cc'), C2 = col('#d9c9a6'); g.add(cyl(.38, .38, .04, 14), M(0, .73, 0), st); g.add(cyl(.03, .03, .72), M(0, .36, 0), dk); g.add(cyl(.2, .24, .04, 10), M(0, .02, 0), dk); // Cafétisch mit Schirm
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, x = Math.sin(a) * .72, z = Math.cos(a) * .72; g.box(x, .43, z, .42, .04, .42, hz, a); g.box(x + Math.sin(a) * .2, .45, z + Math.cos(a) * .2, .42, .42, .03, hz, a); for (const [p, q] of [[-.18, -.18], [.18, -.18], [.18, .18], [-.18, .18]]) g.box(x + p * Math.cos(a) + q * Math.sin(a), 0, z - p * Math.sin(a) + q * Math.cos(a), .03, .44, .03, dk, a); }
      g.add(cyl(.025, .025, 2.5), M(.1, 1.25, .1), st); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = a + Math.PI / 4, p = (q, r, y) => [.1 + Math.cos(q) * r, y, .1 + Math.sin(q) * r], k = i % 2 ? C : C2; g.quad(p(b, 1.45, 2.05), p(a, 1.45, 2.05), p(a, .02, 2.55), p(b, .02, 2.55), WHITE_UV, k); g.quad(p(a, 1.45, 2.05), p(b, 1.45, 2.05), p(b, .02, 2.55), p(a, .02, 2.55), WHITE_UV, mul(k, .7)); g.quad(p(b, 1.45, 1.88), p(a, 1.45, 1.88), p(a, 1.45, 2.05), p(b, 1.45, 2.05), WHITE_UV, k); }
      P.cafe = { geo: g.geometry(), r: .55, m: .4 }; }
    this.kindMeshes = Object.keys(P);
  }

  makeFarTerrain() {
    const m = this.map, st = 6, n = Math.floor((m.hn - 1) / st), k = Math.floor((m.hm - 1) / st), B = 40;
    const hx = i => m.x0 + i * st * 10, hz = j => m.z0 + j * st * 10;
    for (let bj = 0; bj < k; bj += B) for (let bi = 0; bi < n; bi += B) {
      const w = Math.min(B, n - bi), h = Math.min(B, k - bj), pos = [], nor = [], idx = [];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const gi = bi + i, gj = bj + j; let x = hx(gi), z = hz(gj); const y = m.h(x, z), e = 60;
        const nx = m.h(x - e, z) - m.h(x + e, z), nz = m.h(x, z - e) - m.h(x, z + e), l = Math.hypot(nx, 2 * e, nz);
        if (gi === 0) x -= 7000; if (gi === n) x += 7000; if (gj === 0) z -= 7000; if (gj === k) z += 7000; // Rand bis zum Horizont ziehen
        pos.push(x, y, z); nor.push(nx / l, 2 * e / l, nz / l);
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i; idx.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      const me = new THREE.Mesh(g, this.mat.terrFar); me.matrixAutoUpdate = false; this.root.add(me);
    }
  }

  // ---------------------------------------------------------------- Streaming
  update(x, z, budget) {
    const m = this.map, R1 = this.q.near, R2 = this.q.far, need = [];
    for (const c of m.touching(x, z, R2)) {
      const cx = m.x0 + (c % m.cx + .5) * CH, cz = m.z0 + (((c / m.cx) | 0) + .5) * CH, d = Math.hypot(cx - x, cz - z); if (d > R2) continue;
      let o = this.chunks.get(c); if (!o) this.chunks.set(c, o = { c, near: null, far: null, props: [], trees: [] }); o.d = d;
      if (d < R1 && !o.near) need.push([d, o, 1]); else if (d >= R1 && !o.far) need.push([d + (o.near ? 5000 : 0), o, 0]);
    }
    for (const [c, o] of this.chunks) {
      const cx = m.x0 + (c % m.cx + .5) * CH, cz = m.z0 + (((c / m.cx) | 0) + .5) * CH, d = Math.hypot(cx - x, cz - z); o.d = d;
      if (d > R1 + 200 && o.near && o.far) { this.drop(o.near); o.near = o.fein = null; o.props = []; o.trees = []; o.walls = []; o.autos = []; }
      if (d > R2 + 300) { if (o.near) this.drop(o.near); if (o.far) this.drop(o.far); if (this.job?.o === o) this.job = null; this.chunks.delete(c); continue; }
      if (o.far) o.far.visible = !o.near; if (o.fein) o.fein.visible = d < R1 * .62; }
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.job) { if (!need.length) return 0; need.sort((a, b) => a[0] - b[0]); const [, o, near] = need.shift(); if (near ? o.near : o.far) continue; const g = new THREE.Group(); g.matrixAutoUpdate = false; this.job = { o, g, near, it: near ? this.buildNear(o, g) : this.buildFar(o, g) }; }
      const j = this.job; if (j.it.next().done) { this.root.add(j.g); if (j.near) j.o.near = j.g; else j.o.far = j.g; if (j.o.far) j.o.far.visible = !j.o.near; this.job = null; }
    }
    return need.length + 1;
  }
  drop(g) { this.root.remove(g); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.geometry.shared) o.geometry.dispose(); }); }

  *buildNear(o, g) {
    o.cafe = [];
    const m = this.map, c = o.c, X0 = m.x0 + (c % m.cx) * CH, Z0 = m.z0 + ((c / m.cx) | 0) * CH, put = me => me && g.add(me);
    { // Gelände 10 m
      const p = [], n = [], ix = []; for (let j = 0; j <= 24; j++) for (let i = 0; i <= 24; i++) { const x = X0 + i * 10, z = Z0 + j * 10, nx = m.h(x - 10, z) - m.h(x + 10, z), nz = m.h(x, z - 10) - m.h(x, z + 10), l = Math.hypot(nx, 20, nz); p.push(x, m.h(x, z), z); n.push(nx / l, 20 / l, nz / l); }
      for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) { const a = j * 25 + i; ix.push(a, a + 25, a + 1, a + 1, a + 25, a + 26); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setIndex(ix); const me = new THREE.Mesh(q, this.mat.terr); me.receiveShadow = true; me.matrixAutoUpdate = false; g.add(me);
    }
    yield; const walk = new Geo(), road = new Geo(), mark = new Geo(), misc = new Geo(), git = new Geo(), fein = o.fein = new THREE.Group(); fein.matrixAutoUpdate = false; g.add(fein); walk.self = walk; walk.stein = new Geo(); walk.fliese = new Geo(); this.roads(c, walk, road, mark, misc); parken(this, o, mark, fein);
    for (const k of ['walk', 'stein', 'fliese']) put((walk[k] || walk).mesh(this.mat[k], { order: 1 })); put(road.mesh(this.mat.road, { order: 2 })); put(mark.mesh(this.mat.mark, { order: 3 }));
    yield; this.barriers(c, misc);
    yield; const wall = new Geo(), roof = new Geo(); let q = 0; for (const b of m.bIn[c]) { if (b !== m.hall && !b.custom) this.building(b, wall, roof, git, o); if (++q % 14 === 0) yield; }
    yield* zaeune(this, o, misc, roof, git); if (m.ci(240, 374) === c) spielplatz(this, misc, 240, 374); yield; const gm = git.mesh(this.mat.gitter, { cast: 1 }); if (gm) fein.add(gm);
    put(wall.mesh(this.mat.wall, { cast: 1 })); put(roof.mesh(this.mat.roof, { cast: 1 }));
    yield; yield* this.plants(o, g, X0, Z0); yield; this.furniture(o, g); put(misc.mesh(this.mat.prop, { cast: 1 }));
  }
  *buildFar(o, g) {
    const m = this.map, road = new Geo(), wall = new Geo(); this.roads(o.c, null, road, null, null); const a = road.mesh(this.mat.road, { order: 2, receive: false }); if (a) g.add(a); yield;
    for (const b of m.bIn[o.c]) { if (b.a < 45) continue; const y = m.h(b.cx, b.cz), wc = this.wallCol(b), rc = b.k === 2 || b.k === 10 ? lin('#a9aaa6') : this.roofCol(b), n = b.p.length / 2, hh = b.h + (b.k < 2 || b.k === 5 ? 1 : 0);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = [b.p[2 * i], b.p[2 * i + 1]], B = [b.p[2 * j], b.p[2 * j + 1]]; wall.quad([B[0], y - 1, B[1]], [A[0], y - 1, A[1]], [A[0], y + hh, A[1]], [B[0], y + hh, B[1]], WHITE_UV, mul(wc, .8)); }
      this.flat(b.p, y + hh, wall, rc); }
    const w = wall.mesh(this.mat.wall, { receive: false }); if (w) g.add(w); yield;
    const X0 = m.x0 + (o.c % m.cx) * CH, Z0 = m.z0 + ((o.c / m.cx) | 0) * CH, L = []; // Wald in der Ferne: wenige große Kronen
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const x = X0 + (i + rnd(X0 + i, Z0 + j)) * 20, z = Z0 + (j + rnd(Z0 + j, X0 - i)) * 20, k = m.code(x, z); if (k === 4 || k === 5 && rnd(x, z) < .22 || k === 7 && rnd(x, z) < .3) if (k === 4 || !m.onRoad(x, z, 2) && !m.inBuilding(x, z)) L.push([x, z, k === 4 ? 1.9 : 1, rnd(z, x)]); }
    this.inst(g, this.trees[4], this.mat.leaf, L, false);
  }

  // ---------------------------------------------------------------- Straßen
  roads(c, walk, road, mark, misc) {
    const m = this.map, { X, Z, L, S, E, NX, NZ } = m, far = !walk, white = [.86, .86, .84], UV = 1 / 7;
    const strip = (g, k, a0, a1, y, col, b0 = a0, b1 = a1, uv = UV) => { // Band zwischen Querlagen a0..a1 (Start) und b0..b1 (Ende)
      const k2 = k + 1, q = (kk, o) => { const x = X[kk] + NX[kk] * o, z = Z[kk] + NZ[kk] * o; return g.v(x, m.h(x, z) + L[kk] + y, z, 0, 1, 0, x * uv, z * uv, col); };
      const A = q(k, a0), B = q(k, a1), D = q(k2, b0), H = q(k2, b1); g.i.push(A, B, D, B, H, D);
    };
    const rand = (g, k, a0, a1, y, c0, c1) => { const q = (kk, o, c) => { const x = X[kk] + NX[kk] * o, z = Z[kk] + NZ[kk] * o; return g.v(x, m.h(x, z) + L[kk] + y, z, 0, 1, 0, x * UV, z * UV, c); }, A = q(k, a0, c0), B = q(k, a1, c1), D = q(k + 1, a0, c0), H = q(k + 1, a1, c1); g.i.push(A, B, D, B, H, D); };
    const lay = c => c === C.MOTORWAY || c === C.TRUNK ? RC.dark : c === C.RACE ? RC.race : c <= C.TERTIARY ? RC.asphalt : c <= C.SERVICE ? RC.old : c === C.TRACK ? RC.track : c === C.PEDESTRIAN ? RC.ped : c === C.CYCLE ? RC.cyc : RC.foot;
    for (const k of m.segs[c]) {
      const e = E[k], cl = m.ec[e], w = m.ew[e] / 2, f = m.ef[e], col = lay(cl);
      if (far) { if (cl <= C.TERTIARY || cl === C.RACE || cl <= C.SERVICE && w > 2.4) strip(road, k, -w, w, .08, col); continue; }
      if (cl === C.RAIL) { strip(walk, k, -1.9, 1.9, .05, RC.rail); for (const o of [-.72, .72]) strip(mark, k, o - .05, o + .05, .2, [.3, .28, .27]); continue; }
      if (cl === C.FOOT || cl === C.CYCLE) { strip(walk, k, -w, w, .03, col); continue; }
      if (f & F.SIDEWALK) { const B = this.belag(e); strip(walk[B[0]], k, -w - 1.7, w + 1.7, .05, B[1], undefined, undefined, B[2]);
        for (const d of [-1, 1]) { const frei = o => [k, k + 1].every(q => !this.kreuzt(e, X[q] + NX[q] * d * o, Z[q] + NZ[q] * d * o)), hoch = frei(w + .3) && frei(w + 1.6), lo = d < 0 ? -w - .16 : w, hi = lo + .16;
          strip(walk, k, lo, hi, hoch ? BORD : .06, RC.kante); if (!hoch) continue; strip(walk[B[0]], k, d < 0 ? -w - 1.7 : hi, d < 0 ? lo : w + 1.7, BORD, B[1], undefined, undefined, B[2]);
          const P = (q, o, y) => [X[q] + NX[q] * o * d, m.h(X[q] + NX[q] * o * d, Z[q] + NZ[q] * o * d) + L[q] + y, Z[q] + NZ[q] * o * d], a = P(k, w, -.02), b = P(k + 1, w, -.02), c1 = P(k + 1, w, BORD), d1 = P(k, w, BORD), a2 = P(k, w + 1.7, -.1), b2 = P(k + 1, w + 1.7, -.1), c2 = P(k + 1, w + 1.7, BORD), d2 = P(k, w + 1.7, BORD), K = mul(RC.kante, .8);
          if (d > 0) { misc.quad(a, b, c1, d1, WHITE_UV, K); misc.quad(b2, a2, d2, c2, WHITE_UV, K); } else { misc.quad(b, a, d1, c1, WHITE_UV, K); misc.quad(a2, b2, c2, d2, WHITE_UV, K); } } }
      else if (L[k] > .3 || L[k + 1] > .3) strip(walk, k, -w - .9, w + .9, .05, RC.walk);
      { const y = cl === C.TRACK ? .05 : .07, r = Math.min(.55, w * .3), dk = mul(col, .74); rand(road, k, -w, -w + r, y, dk, col); strip(road, k, -w + r, w - r, y, col); rand(road, k, w - r, w, y, col, dk); }
      // Markierungen
      const n0 = m.nd[m.ea[e]] > 2 ? 8 : 0, n1 = m.nd[m.eb[e]] > 2 ? 8 : 0, s0 = S[k], s1 = S[k + 1], len = m.el[e], ok = s0 >= n0 && s1 <= len - n1;
      const dash = (o, on, period, hw = .07) => { for (let s = Math.floor(s0 / period) * period; s < s1; s += period) { const a = Math.max(s, s0, n0), b = Math.min(s + on, s1, len - n1); if (b - a < .3) continue; seg(o, a, b, hw); } };
      const seg = (o, a, b, hw, col2 = white) => { const ta = (a - s0) / (s1 - s0), tb = (b - s0) / (s1 - s0), q = (t, oo) => { const nx = NX[k] + (NX[k + 1] - NX[k]) * t, nz = NZ[k] + (NZ[k + 1] - NZ[k]) * t, x = X[k] + (X[k + 1] - X[k]) * t + nx * oo, z = Z[k] + (Z[k + 1] - Z[k]) * t + nz * oo; return mark.v(x, m.h(x, z) + L[k] + (L[k + 1] - L[k]) * t + .09, z, 0, 1, 0, x * UV, z * UV, col2); }; const A = q(ta, o - hw), B = q(ta, o + hw), D = q(tb, o - hw), H = q(tb, o + hw); mark.i.push(A, B, D, B, H, D); };
      const one = f & F.ONEWAY, link = f & F.LINK;
      if (cl === C.RACE) { for (const o of [-w + .15, w - .15]) strip(mark, k, o - .09, o + .09, .09, white);
        const a = Math.max(0, k - 2), b = k + 3, turn = E[a] === E[b] ? Math.abs(NX[a] * NZ[b] - NZ[a] * NX[b]) : 0; // Curbs in Kurven
        if (turn > .22) for (let q = Math.floor(s0 / 1.5); q * 1.5 < s1; q++) { const A = Math.max(s0, q * 1.5), B = Math.min(s1, q * 1.5 + 1.5); if (B - A > .05) for (const o of [-w - .45, w + .45]) seg(o, A, B, .5, q & 1 ? [.62, .03, .02] : white); }
      } else if (f & F.ROUND) { for (const o of [-w + .25, w - .25]) if (o < 0 || ok) strip(mark, k, o - .07, o + .07, .09, white); }
      else if (cl <= C.TERTIARY) {
        if (cl <= C.SECONDARY || !(f & F.URBAN)) { if (ok) for (const o of [-w + .3, w - .3]) strip(mark, k, o - .07, o + .07, .09, white); else dash(w - .3, 1, 2, .07); }
        if (cl === C.MOTORWAY && !link) { dash(-w / 3 - .2, 3, 12); dash(w / 3 - .5, 3, 12); } else if (one && !link && w > 3.4) dash(0, 3, 9); else if (!one && w > 2.6) { const bend = Math.abs(NX[Math.max(0, k - 3)] * NZ[k] - NZ[Math.max(0, k - 3)] * NX[k]); if (bend > .12 && E[Math.max(0, k - 3)] === e && !(f & F.URBAN)) { if (ok) strip(mark, k, -.07, .07, .09, white); } else dash(0, 3, 7.5); }
      } else if (cl <= C.RESIDENTIAL && !one && w > 3.2) { dash(0, 1.2, 3.4, .06); if (f & F.SIDEWALK && (STRASSE[m.names[m.en[e]]]?.rand ?? rnd(m.en[e], 7) < .4)) for (const o of [-w + .35, w - .35]) dash(o, 6, 6.5, .05); }
      if (cl >= C.TERTIARY && cl <= C.LIVING && !L[k]) { // Flicken, Schachtdeckel, Gullys
        for (let q = Math.ceil(s0 / 9); q * 9 < s1; q++) { const u = rnd(e + q * 3.1, q), s = q * 9; if (u < .16) seg((u * 40 % 1 - .5) * w, s, Math.min(s1, s + 1.5 + u * 20), .5 + u * 3, [.17, .17, .17]); else if (u < .3) seg((u * 30 % 1 - .5) * w * .8, s, Math.min(s1, s + .62), .31, [.1, .1, .105]); else if (u > .8 && f & F.SIDEWALK) seg((u > .9 ? 1 : -1) * (w - .25), s, Math.min(s1, s + .55), .2, [.05, .05, .055]); } }
    }
    if (far) return;
    // Kreuzungsflächen
    for (const v of m.nodeIn[c]) {
      let w = 0, sw = 0, col = null, l = 0, best = 99, cnt = 0; for (const e of m.adj[v]) { const cl = m.ec[e]; if (cl > C.TRACK && cl !== C.RACE && cl !== C.PEDESTRIAN) continue; cnt++; const h = m.ew[e] / 2; if (h > w) w = h; if (m.ef[e] & F.SIDEWALK) sw = Math.max(sw, h + 1.7); if (cl < best) { best = cl; col = lay(cl); } l = m.L[m.ea[e] === v ? m.es[e] : m.es[e + 1] - 1]; }
      if (!w || cnt < 2) continue; const x = m.nx[v], z = m.nz[v];
      const disc = (g, r, y, co, uv = UV) => { const n = 14, a = g.v(x, m.h(x, z) + l + y, z, 0, 1, 0, x * uv, z * uv, co); for (let i = 0; i < n; i++) { const px = x + Math.cos(i / n * 6.2832) * r, pz = z + Math.sin(i / n * 6.2832) * r; g.v(px, m.h(px, pz) + l + y, pz, 0, 1, 0, px * uv, pz * uv, co); } for (let i = 0; i < n; i++) g.i.push(a, a + 1 + (i + 1) % n, a + 1 + i); };
      if (sw) { const B = this.belag(m.adj[v].find(e => m.ef[e] & F.SIDEWALK)); disc(walk[B[0]], sw, .05, B[1], B[2]); } disc(road, w, .07, col);
    }
    // Zebrastreifen
    for (const [x, z] of m.pts.zebra?.[c] || []) {
      const k = m.nearestSeg(x, z, q => q <= C.LIVING, 0); if (k < 0 || m.proj(k, x, z)[0] > 3 || L[k] > .1) continue; const e = E[k], w = m.ew[e] / 2, nx = NX[k], nz = NZ[k], dx = nz, dz = -nx;
      for (let o = -w + .5; o < w - .3; o += 1) { const P = (a, b) => { const px = x + nx * (o + a) + dx * b, pz = z + nz * (o + a) + dz * b; return mark.v(px, m.h(px, pz) + .1, pz, 0, 1, 0, px * UV, pz * UV, white); }, A = P(0, -1.6), B = P(.5, -1.6), D = P(0, 1.6), H = P(.5, 1.6); mark.i.push(A, B, D, B, H, D); }
    }
    // Leitplanken, Dammseiten, Brückenträger
    const steel = lin('#aeb4b8'), conc = lin('#b5b0a6');
    for (const [ax, az, bx, bz, l0, l1, under] of m.rails(c)) {
      const y0 = m.h(ax, az) + l0, y1 = m.h(bx, bz) + l1, g0 = m.h(ax, az), g1 = m.h(bx, bz), both = (a, b, d, e, col) => { misc.quad(a, b, d, e, WHITE_UV, col); misc.quad(b, a, e, d, WHITE_UV, col); };
      both([ax, y0 + .42, az], [bx, y1 + .42, bz], [bx, y1 + .76, bz], [ax, y0 + .76, az], steel); misc.box(ax, y0 - .05, az, .1, .75, .1, steel);
      if (l0 > .1 || l1 > .1) { const lo0 = under ? y0 - .9 : g0 - .3, lo1 = under ? y1 - .9 : g1 - .3; both([ax, lo0, az], [bx, lo1, bz], [bx, y1 + .12, bz], [ax, y0 + .12, az], conc); }
    }
    for (const k of m.segs[c]) if (Math.min(L[k], L[k + 1]) > 4.2) { const w = m.ew[E[k]] / 2 + .7, q = (kk, o) => { const x = X[kk] + NX[kk] * o, z = Z[kk] + NZ[kk] * o; return [x, m.h(x, z) + L[kk] - .9, z]; }; misc.quad(q(k, -w), q(k + 1, -w), q(k + 1, w), q(k, w), WHITE_UV, mul(conc, .7)); }
  }

  kreuzt(e, x, z) { const m = this.map; for (const c of m.touching(x, z, 12)) for (const k of m.segs[c]) { const f = m.E[k]; if (f === e || !drivable(m.ec[f]) && m.ec[f] !== C.PEDESTRIAN || Math.abs(m.X[k] - x) > 30 || Math.abs(m.Z[k] - z) > 30) continue; if (m.proj(k, x, z)[0] < m.ew[f] / 2 + .25) return true; } return false; } // liegt der Punkt auf einer anderen Straße?
  belag(e) { const m = this.map, b = STRASSE[m.names[m.en[e]]]?.belag ?? (m.ec[e] < C.RESIDENTIAL ? 0 : (rnd(m.en[e], 3) * 3) | 0); return b === 1 ? ['stein', RC.stein, 1 / 3.8] : b === 2 ? ['fliese', RC.walk, 1 / 3.2] : ['self', RC.walk, 1 / 7]; }

  barriers(c, g) {
    const m = this.map, cols = [lin('#5f7a5c'), lin('#cdbfa6'), lin('#4f6b2c'), lin('#aeb4b8')], h = [1.4, 1.5, 1.5, .8], w = [.05, .25, .7, .1];
    for (const [k, ax, az, bx, bz] of m.barr[c]) { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 9)), yaw = Math.atan2(-(bz - az), bx - ax);
      for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = m.h(x, z);
        if (k === 0) { for (const q of [.25, .75, 1.3]) g.box(x, y + q, z, l / n, .05, .04, cols[0], yaw); g.box(x, y - .1, z, .07, 1.5, .07, cols[0], yaw); } else g.box(x, y - .2, z, l / n, h[k] + .2, w[k], cols[k], yaw); } }
  }

  // ---------------------------------------------------------------- Gebäude
  // Aussehen eines Hauses: bekannt (detail.js) oder aus der Lage gewürfelt, dann aber immer gleich
  stil(b) { if (b.st) return b.st; const u = rnd(b.cx + 3, b.cz), v = rnd(b.cz, b.cx + 5), w = b.k < 2; return b.st = { ziegel: w && u < (b.k ? .42 : .26) ? KLINKER[(v * KLINKER.length) | 0] : null, balkon: v < .4 ? 'beton' : v < .6 ? 'welle' : 'stab', trauf: w ? .6 + u * .4 : .45 }; }
  wallCol(b) { const u = rnd(b.cx, b.cz), st = this.stil(b); return st.ziegel || st.putz || (b.k === 2 || b.k === 9 ? INDW[(u * INDW.length) | 0] : b.k === 10 ? (u < .7 ? lin('#e9e6df') : lin('#e8cf9a')) : b.k === 3 ? lin('#e9d6b8') : b.k === 4 ? INDW[(u * 6) | 0] : WALLS[(u * WALLS.length) | 0]); }
  roofCol(b) { return this.stil(b).dach || (b.k === 2 || b.k === 10 || b.k === 4 || b.k === 9 ? lin('#b3b3ae') : ROOFS[(rnd(b.cz, b.cx) * ROOFS.length) | 0]); }
  flat(p, y, g, col, down = false, uvw = null) {
    const n = p.length / 2, v = []; for (let i = 0; i < n; i++) v.push(new THREE.Vector2(p[2 * i], p[2 * i + 1])); const b = g.p.length / 3, T = THREE.ShapeUtils.triangulateShape(v, []);
    for (let i = 0; i < n; i++) g.v(p[2 * i], y, p[2 * i + 1], 0, down ? -1 : 1, 0, uvw ? p[2 * i] * uvw : WHITE_UV[0], uvw ? p[2 * i + 1] * uvw : WHITE_UV[1], col); for (const [a, q, d] of T) down ? g.i.push(b + a, b + q, b + d) : g.i.push(b + a, b + d, b + q);
  }
  building(b, wall, roof, git, o) {
    const st = this.stil(b); if (st.teile) { for (const t of zerlegen(b, st.teile)) this.building(t, wall, roof, git, o); return; }
    const m = this.map, p = b.p, n = p.length / 2, K = CELL, wc = this.wallCol(b), rc = this.roofCol(b); let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n; i++) { const y = m.h(p[2 * i], p[2 * i + 1]); if (y < lo) lo = y; if (y > hi) hi = y; }
    const base = b.ganz ? m.h(b.ganz.cx, b.ganz.cz) : Math.min(hi, lo + 2), top = base + b.h, ind = b.k === 2 || b.k === 10, U = (i, q, s = 0) => rnd(b.cx + i * 3.7 + s, b.cz + q * 5.3);
    if (b.k === 6) { for (let i = 0; i < n; i++) wall.box(p[2 * i] * .94 + b.cx * .06, lo - .3, p[2 * i + 1] * .94 + b.cz * .06, .3, b.h + .3, .3, lin('#9aa0a4')); this.slab(p, top, .45, wall, lin('#d8d8d4')); return; }
    const cw = ind ? 6 : 3.1, fh = ind ? b.h : b.k === 3 ? Math.min(6, b.h) : b.k === 4 || b.k === 8 ? 3.6 : st.zu ? 4.4 : 3.05, sock = st.sockel || 0, fl = Math.max(1, Math.round((b.h - sock) / fh)), H = (b.h - sock) / fl;
    const plain = b.a < 45 || b.k === 7, style = rnd(b.cz + 1, b.cx + 2), old = b.k === 5;
    const shut = style < .45 ? K.SHUT_OPEN : style < .75 ? K.HALFSHUT : K.WINDOW, open = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1], l = Math.hypot(bx - ax, bz - az); if (l < .3) continue;
      const mxx = (ax + bx) / 2 + (bz - az) / l * 1.6, mzz = (az + bz) / 2 - (bx - ax) / l * 1.6, innen = m.inBuilding(mxx, mzz); if (innen && b.ganz && innen === b.ganz) { const nb = b.ganz; if (nb.st.teile) { wall.quad([bx, base + sock, bz], [ax, base + sock, az], [ax, top, az], [bx, top, bz], cellUV(K.BRICK), wc); continue; } }
      const q = Math.max(1, Math.round(l / cw)), r3 = !ind && !plain && l > 5 && b.k < 2 && !innen ? rahmen(ax, az, bx, bz) : null, front = l > 5 && !plain, street = front && b.k !== 3 && this.frontage(b, (ax + bx) / 2, (az + bz) / 2, (bz - az) / l, -(bx - ax) / l);
      if (sock) for (let s = 0; s < q; s++) { const A = [ax + (bx - ax) * s / q, az + (bz - az) * s / q], B = [ax + (bx - ax) * (s + 1) / q, az + (bz - az) * (s + 1) / q]; wall.quad([B[0], base - .3, B[1]], [A[0], base - .3, A[1]], [A[0], base + sock, A[1]], [B[0], base + sock, B[1]], cellUV(st.garagen && street && s % 4 < 3 ? K.BRICKGAR : K.SOCKEL), [.95, .94, .9]); }
      if (st.reihe && street && r3) reihenhaus(wall, git, r3, base, top, sock, b.cx);
      if (r3) { if (st.band) for (let f = 1; f <= fl; f++) flaeche(wall, r3, 0, l, base + sock + f * H - .22, base + sock + f * H, .03, WHITE_UV, [.62, .64, .64]); else if (!sock) flaeche(wall, r3, 0, l, base - .8, base + .55, .04, WHITE_UV, mul(wc, .62)); }
      const balk = r3 && !st.reihe && !st.zu && (b.k === 1 && l > 9 || street && l > 6 && style > .35) ? (s, f) => f + (sock ? 1 : 0) > 0 && (b.k === 1 ? (s + (style > .5 && !st.band ? f : 0)) % 4 < 2 && s < q - (q & 1) : s === (q >> 1)) : () => false;
      if (r3 && !st.reihe) for (let f = 0; f < fl; f++) for (let s = 0; s < q; s++) if (balk(s, f) && !(s && balk(s - 1, f) && b.k === 1 && s % 4 !== 0 && st.band)) { let e = s; while (e + 1 < q && balk(e + 1, f)) e++; balkon(wall, git, r3, s * l / q + .15, (e + 1) * l / q - .15, base + sock + f * H, H, st.balkon, U(i * 7 + s, f, 9)); s = e; }
      for (let s = 0; s < q; s++) {
        const t0 = s / q, t1 = (s + 1) / q, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        const gap = b.open && m.onRoad((x0 + x1) / 2, (z0 + z1) / 2, .9); if (gap) open.push(1);
        for (let f = 0; f < fl; f++) {
          let y0 = base + sock + f * H, y1 = y0 + H; if (gap) { if (y1 < base + 4.7) continue; y0 = Math.max(y0, base + 4.6); }
          const u = U(i * 9 + s, f); let k = K.PLASTER;
          if (ind) k = b.k === 10 ? (l < 7 ? K.CORR : K.WORKSBAND) : l < 6 ? K.CORR : f === 0 && street && s % 4 === 1 ? K.ROLLGATE : style < .5 ? K.CORR_WIN : style < .75 ? K.CORR : K.BAND;
          else if (st.reihe && street) k = f || !s ? K.BALCONY : K.HALFSHUT;
          else if (b.k === 9) k = K.GREENHOUSE; else if (b.k === 3) k = f === 0 && s % 2 === 1 && l > 8 ? K.CHURCHWIN : K.BRICK;
          else if (b.k === 4) k = style < .55 ? K.GLASS : K.BAND; else if (b.k === 8) k = l < 3 ? K.PLASTER : K.BAND;
          else if (plain) k = l > 2.4 && l < 7 && s === 0 && i === 0 ? K.GARAGE : K.PLASTER;
          else if (old) k = u < .4 ? K.BRICKWIN : u < .5 && !f ? K.PORTICO : K.BRICK;
          else if (l < 2) k = K.PLASTER;
          else if (f === 0 && street) k = b.shop || street > 1 && b.k === 1 && u < .75 ? (s % 3 === 1 ? K.SHOPDOOR : style < .5 ? K.SHOP : K.SHOP2) : s === (q >> 1) ? K.DOOR : u < .16 ? K.GARAGE : u < .8 ? shut : K.PLASTER;
          else if (balk(s, f)) k = K.BALCONY;
          else if (b.k === 1 && l > 9) k = u < .12 ? K.SHUT_CLOSED : u < .9 ? shut : K.PLASTER;
          else k = u < .14 ? K.SHUT_CLOSED : u < .72 ? shut : K.PLASTER;
          if (st.zu && k !== K.DOOR && l > 5) k = f ? K.SHUT_CLOSED : K.WINDOW;
          if (st.bullauge && !f) k = K.BRICKHOLE; if (st.ziegel) k = BR[k] ?? k; else if (k === K.BALCONY && r3) k = K.BALCONY;
          if (r3 && f && !st.zu && (k === K.SHUT_OPEN || k === K.HALFSHUT || k === K.WINDOW || k === K.BRICKSHUT) && (u * 31) % 1 < .3) { const p = r3.P((s + .5) * l / q, y0 + .58, .17), v = (u * 173) % 1; wall.box(p[0], y0 + .58, p[2], 1.05, .16, .22, [.36, .13, .07], r3.yaw); for (let i = 0; i < 6; i++) { const w = rnd(i, u * 99), e = r3.P((s + .5) * l / q - .42 + i * .168, 0, .15 + w * .1); wall.box(e[0], y0 + .7, e[2], .19, .12 + w * .15, .2, i % 2 ? [.07, .15, .03] : BLUEHT[(v * BLUEHT.length) | 0], r3.yaw + w); } } // Geranienkasten
          if (r3 && o && !f && b.shop && (k === K.SHOP || k === K.SHOP2)) { const p = r3.P((s + .5) * l / q, 0, 2.5); if (!m.onRoad(p[0], p[2], 1.35) && !m.inBuilding(p[0], p[2], .8) && !o.cafe.some(c => Math.hypot(c[0] - p[0], c[1] - p[2]) < 2.7)) o.cafe.push([p[0], p[2], 1, 0, r3.yaw + rnd(p[0], p[2])]); }
          wall.quad([x1, f || sock || gap ? y0 : lo - .8, z1], [x0, f || sock || gap ? y0 : lo - .8, z0], [x0, y1, z0], [x1, y1, z1], cellUV(k), wc);
        }
      }
    }
    if (b.open) this.flat(p, base + 4.6, wall, lin('#cfc8ba'), true);
    // Dach
    const r = this.obb(p); if (b.ganz && Math.abs(Math.sin(r.a - this.obb(b.ganz.p).a)) > .7) { [r.l, r.w] = [r.w, r.l]; r.a += Math.PI / 2; } // First läuft über die ganze Reihe
    const fill = b.a / (r.l * r.w), pitched = !st.flach && !ind && b.k !== 4 && b.k !== 9 && b.k !== 8 && r.w < 19 && fill > .52;
    if (!pitched) { if (st.gesims || st.terrasse) { const v = this.versatz(p, st.terrasse ? 1.2 : .8); this.slab(v, top + .25, .4, wall, lin('#e6e6e1')); if (st.terrasse) dachterrasse(v, top + .25, wall, git); if (st.aufbau) { wall.box(r.x, top, r.z, 5, 3.4, 4, st.aufbau, -r.a); wall.box(r.x, top + 3.4, r.z, 6.6, .35, 5.6, lin('#e6e6e1'), -r.a); } return; }
      this.parapet(p, top, wall, ind ? (b.k === 10 ? lin('#b3241b') : wc) : wc); this.flat(p, top + .02, wall, mul(rc, ind ? 1 : .8));
      if (ind && b.a > 1500) { const c = Math.cos(r.a), s = Math.sin(r.a); for (let v = -r.l / 2 + 8; v < r.l / 2 - 6; v += 14) { const x = r.x + c * v, z = r.z + s * v; if (!this.inP(p, x, z)) continue; wall.box(x, top, z, 2.4, .7, Math.min(r.w * .72, 60), lin('#dfe8ee'), -r.a); } }
      return; }
    const gable = st.giebel || b.k === 3 || b.k === 5 || rnd(b.cx * 2, b.cz) < .42, R = Math.max(0, r.l / 2 - (gable ? 0 : r.w / 2)), c = Math.cos(r.a), s = Math.sin(r.a), rh = r.w / 2 * (b.k === 3 ? .62 : b.ganz ? .3 : .4), q = []; { const v = this.versatz(p, st.trauf); for (let i = 0; i < n; i++) q.push([v[2 * i], v[2 * i + 1]]); } // Traufe nach außen versetzt
    const ridge = ([x, z]) => { let t = (x - r.x) * c + (z - r.z) * s; t = Math.max(-R, Math.min(R, t)); return [r.x + c * t, top + rh, r.z + s * t]; }, ey = top - .12;
    for (let i = 0; i < n; i++) { const A = q[i], B = q[(i + 1) % n], ra = ridge(A), rb = ridge(B), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, sl = Math.hypot(rh, r.w / 2);
      if (gable && Math.hypot(ra[0] - rb[0], ra[2] - rb[2]) < .5 && Math.abs((B[0] - A[0]) * c + (B[1] - A[1]) * s) < l * .4) { // Giebelwand
        const k = wall.v(B[0], ey, B[1], (B[1] - A[1]) / l, 0, -(B[0] - A[0]) / l, WHITE_UV[0], WHITE_UV[1], mul(wc, st.ziegel ? .66 : .86)); wall.v(A[0], ey, A[1], (B[1] - A[1]) / l, 0, -(B[0] - A[0]) / l, WHITE_UV[0], WHITE_UV[1], mul(wc, st.ziegel ? .66 : .86)); wall.v(ra[0], ra[1], ra[2], (B[1] - A[1]) / l, 0, -(B[0] - A[0]) / l, WHITE_UV[0], WHITE_UV[1], mul(wc, st.ziegel ? .66 : .86)); wall.i.push(k, k + 1, k + 2); continue; }
      roof.quad([B[0], ey, B[1]], [A[0], ey, A[1]], ra, rb, [0, 0, l / 2.4, sl / 2.4], rc); }
    this.flat(q.flat(), ey - .01, wall, st.ziegel ? [.9, .82, .7] : mul(wc, .8), true); // Dachuntersicht
    if (b.k < 2 && b.a > 60 && rnd(b.cx, b.cz + 4) < .6) { const x = r.x - c * R * .4, z = r.z - s * R * .4, y = top + rh * .8; wall.box(x, y, z, .05, 2.6, .05, [.3, .3, .3]); wall.box(x, y + 2.3, z, 1.1, .04, .04, [.35, .35, .35], .6); wall.box(x, y + 2.05, z, .8, .04, .04, [.35, .35, .35], .6); }
    if (b.k < 2 && b.a > 60) wall.box(r.x + c * R * .5 + s * r.w * .14, top + rh * .55, r.z + s * R * .5 - c * r.w * .14, .6, rh * .45 + 1, .6, lin('#b98563'), -r.a); // Schornstein
  }
  versatz(p, d) { const n = p.length / 2, o = []; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, e = (i + 1) % n, e1x = p[2 * i] - p[2 * a], e1z = p[2 * i + 1] - p[2 * a + 1], e2x = p[2 * e] - p[2 * i], e2z = p[2 * e + 1] - p[2 * i + 1], l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1, nx = e1z / l1 + e2z / l2, nz = -e1x / l1 - e2x / l2, l = Math.max(.7, (nx * nx + nz * nz) / 2); o.push(p[2 * i] + nx / l * d, p[2 * i + 1] + nz / l * d); } return o; }
  inP(p, x, z) { let r = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r; return r; }
  frontage(b, x, z, nx, nz) { // 0 = keine Straße davor, 1 = Wohnstraße, 2 = Hauptstraße
    const m = this.map, px = x + nx * 7, pz = z + nz * 7, k = m.nearestSeg(px, pz, c => c <= C.LIVING || c === C.PEDESTRIAN, 0); return k < 0 || m.proj(k, px, pz)[0] > 9 ? 0 : m.ec[m.E[k]] <= C.TERTIARY || m.ec[m.E[k]] === C.PEDESTRIAN ? 2 : 1;
  }
  slab(p, y, t, g, col) { const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad([p[2 * j], y - t, p[2 * j + 1]], [p[2 * i], y - t, p[2 * i + 1]], [p[2 * i], y, p[2 * i + 1]], [p[2 * j], y, p[2 * j + 1]], WHITE_UV, col); } this.flat(p, y, g, col); this.flat(p, y - t, g, mul(col, .7), true); }
  parapet(p, y, g, col) { const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad([p[2 * j], y - .02, p[2 * j + 1]], [p[2 * i], y - .02, p[2 * i + 1]], [p[2 * i], y + .55, p[2 * i + 1]], [p[2 * j], y + .55, p[2 * j + 1]], WHITE_UV, col); } }
  obb(p) { let best = null; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = Math.atan2(p[2 * j + 1] - p[2 * i + 1], p[2 * j] - p[2 * i]), c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let k = 0; k < n; k++) { const u = p[2 * k] * c + p[2 * k + 1] * s, v = -p[2 * k] * s + p[2 * k + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A - .01) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { A, l: u1 - u0, w: v1 - v0, a, x: u * c - v * s, z: u * s + v * c }; } } if (best.w > best.l) { [best.l, best.w] = [best.w, best.l]; best.a += Math.PI / 2; } return best; }

  // ---------------------------------------------------------------- Pflanzen und Straßenmöbel
  inst(g, geo, mat, L, cast = true, yaw = null) {
    if (!L.length) return null; const me = new THREE.InstancedMesh(geo, mat, L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Sx = new THREE.Vector3(), co = new THREE.Color();
    L.forEach(([x, z, s, u, rot, y], i) => { Q.setFromAxisAngle(Y, rot ?? u * 6.28); M.compose(P.set(x, y ?? this.map.h(x, z), z), Q, Sx.set(s, s * (yaw === null ? .85 + u * .35 : 1), s)); me.setMatrixAt(i, M); if (yaw === null) me.setColorAt(i, co.setRGB(.82 + u * .4, .88 + ((u * 7) % 1) * .24, .75 + ((u * 13) % 1) * .3)); });
    me.castShadow = cast; me.receiveShadow = cast; me.matrixAutoUpdate = false; geo.shared = true; g.add(me); return me;
  }
  *plants(o, g, X0, Z0) {
    const m = this.map, L = this.trees.map(() => []), free = (x, z, r) => !m.onRoad(x, z, r) && !m.inBuilding(x, z, 1.5), T = o.trees, D = this.q.plants; for (const [t, x, z, s] of o.gruen) L[t].push([x, z, s, rnd(z, x)]);
    for (const [x, z] of m.pts.tree?.[o.c] || []) { const u = rnd(x, z); if (m.inBuilding(x, z)) continue; L[u < .72 ? 0 : u < .82 ? 1 : u < .93 ? 2 : 3].push([x, z, .8 + u * .5, (u * 11) % 1]); T.push([x, z]); }
    yield;
    for (let j = 0; j < 24; j++) { for (let i = 0; i < 24; i++) {
      const x = X0 + (i + rnd(X0 + i, Z0 + j)) * 10, z = Z0 + (j + rnd(Z0 - j, X0 + i * 3)) * 10, k = m.code(x, z), u = rnd(x * 1.3, z * 1.7), v = (u * 97) % 1; let t = -1, s = 1;
      if (k === 4) { if (u < .92 * D) { t = 4; s = .85 + v * .6; } } else if (k === 13) { if (u < .5 * D) { t = u < .15 ? 4 : 6; s = .7 + v * .7; } }
      else if (k === 5) { if (u < .085) { t = v < .5 ? 0 : v < .68 ? 1 : v < .8 ? 2 : 6; s = .55 + v * .5; } else if (u < .13) { t = 6; s = .7; } } else if (k === 7) { if (u < .11) { t = v < .7 ? 0 : v < .85 ? 3 : 2; s = .8 + v * .5; } } else if (k === 3) { if (u < .8 * D) { t = 0; s = .5 + v * .1; } } else if ((k === 0 || k === 17) && u < .018) { t = v < .7 ? 0 : 3; s = .8 + v * .5; } else if (k === 1 && u < .0035) { t = 0; s = 1.2; }
      if (t >= 0 && free(x, z, t === 4 ? 2.6 : 3)) { L[t].push([x, z, s, v]); if (t !== 6 && t !== 4 || t === 4 && k === 4) T.push([x, z]); }
    } if (j % 6 === 5) yield; }
    // Rebzeilen (Lambrusco)
    const c = .34, s = .94; for (let a = -170; a < 170; a += 5.2 / D) for (let b = -170; b < 170; b += 5) { const x = X0 + 120 + a * s - b * c, z = Z0 + 120 + a * c + b * s; if (x < X0 || z < Z0 || x >= X0 + CH || z >= Z0 + CH || m.code(x, z) !== 2 || m.onRoad(x, z, 3)) continue; L[5].push([x, z, 1, .5, Math.atan2(-s, -c)]); }
    yield; L.forEach((l, i) => this.inst(g, this.trees[i], this.mat.leaf, l, i !== 5));
  }
  furniture(o, g) {
    const m = this.map, c = o.c, P = Object.fromEntries(this.kindMeshes.map(k => [k, []])), dirAt = (x, z) => { const k = m.nearestSeg(x, z, q => q <= C.SERVICE, 0); if (k < 0) return 0; const [, t] = m.proj(k, x, z), px = m.X[k] + (m.X[k + 1] - m.X[k]) * t - x, pz = m.Z[k] + (m.Z[k + 1] - m.Z[k]) * t - z; return Math.atan2(px, pz); };
    for (const k of m.segs[c]) { const e = m.E[k], cl = m.ec[e]; if (!(m.ef[e] & F.SIDEWALK) || m.lifted[e] || cl > C.LIVING) continue; const per = cl <= C.TERTIARY ? 32 : 26;
      for (let s = Math.ceil((m.S[k] - per / 2) / per) * per + per / 2; s < m.S[k + 1]; s += per) { if (s < m.S[k] || s < 9 || s > m.el[e] - 9) continue; const t = (s - m.S[k]) / (m.S[k + 1] - m.S[k]), sd = Math.round(s / per) & 1 ? 1 : -1, w = (m.ew[e] / 2 + 1.35) * sd, x = m.X[k] + (m.X[k + 1] - m.X[k]) * t + m.NX[k] * w, z = m.Z[k] + (m.Z[k + 1] - m.Z[k]) * t + m.NZ[k] * w; if (m.onRoad(x, z, .5) || m.inBuilding(x, z, .3)) continue; P[cl >= C.RESIDENTIAL ? 'kugel' : 'lamp'].push([x, z, 1, 0, Math.atan2(-m.NX[k] * sd, -m.NZ[k] * sd)]); } }
    for (const t of ['signal', 'bench', 'bin', 'bus', 'pylon', 'fountain']) for (let [x, z] of m.pts[t]?.[c] || []) { if (t === 'fountain' && Math.hypot(x - 24, z - 629) < 16) continue; // dort steht die Kreiselinsel
     
      if (t === 'signal' || t === 'bus') { const k = m.nearestSeg(x, z, q => q <= C.LIVING, 0); if (k < 0) continue; const w = m.ew[m.E[k]] / 2 + 1.5, side = (x - m.X[k]) * m.NX[k] + (z - m.Z[k]) * m.NZ[k] < 0 && !(m.ef[m.E[k]] & F.ONEWAY) ? -1 : 1, d = (x - m.X[k]) * m.NX[k] + (z - m.Z[k]) * m.NZ[k]; x += m.NX[k] * (w * side - d); z += m.NZ[k] * (w * side - d); }
      if (m.onRoad(x, z, .3) || m.inBuilding(x, z)) continue; P[t].push([x, z, 1, 0, t === 'pylon' ? rnd(x, z) * 3 : dirAt(x, z)]);
    }
    P.cafe.push(...o.cafe);
    for (const [x, z] of m.pts.zebra?.[c] || []) { const k = m.nearestSeg(x, z, q => q <= C.LIVING, 0); if (k < 0 || m.proj(k, x, z)[0] > 3 || m.L[k] > .1) continue; const w = m.ew[m.E[k]] / 2 + .55, nx = m.NX[k], nz = m.NZ[k]; // Schild je Fahrtrichtung rechts vor dem Zebrastreifen
      for (const s of [1, -1]) { const px = x + nx * w * s + nz * 2.1 * s, pz = z + nz * w * s - nx * 2.1 * s; if (!m.onRoad(px, pz, .2) && !m.inBuilding(px, pz, .3)) P.furt.push([px, pz, 1, 0, Math.atan2(nz * s, -nx * s)]); } }
    for (const k of this.kindMeshes) { const me = this.inst(g, this.props[k].geo, this.props[k].mat || this.mat.prop, P[k], true, 1); P[k].forEach(([x, z, , , rot], i) => this.props[k].solid ? o.trees.push([x, z, this.props[k].r]) : o.props.push({ x, z, r: this.props[k].r, me, i, k, rot })); }
    for (const [k, geo, v, h] of [['lamp', GLOW, 0, 6.94], ['kugel', KUGEL, 0, 3.92]]) { // Leuchtkörper und nächtlicher Lichtkreis
      const gl = this.inst(g, geo, this.mat.lampGlow, P[k].map(([x, z, , , r]) => [x + Math.sin(r) * v, z + Math.cos(r) * v, 1, 0, r, m.h(x, z) + h]), false, 1), po = this.inst(g, POOL, this.mat.pool, P[k].map(([x, z, , , r]) => [x + Math.sin(r) * 2, z + Math.cos(r) * 2, k === 'lamp' ? 1 : .7, 0, r, m.h(x, z) + .16]), false, 1);
      if (gl) { gl.receiveShadow = false; po.receiveShadow = false; po.renderOrder = 7; } o.licht = { ...o.licht, [k]: gl ? [gl, po] : [] };
    }
  }
}
const POOL = new THREE.PlaneGeometry(21, 21).rotateX(-Math.PI / 2);
const KUGEL = new THREE.SphereGeometry(.2, 14, 10);
const GLOW = new THREE.CylinderGeometry(.4, .3, .1, 12).translate(0, -.42, 0);
