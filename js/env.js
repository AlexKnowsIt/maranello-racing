// Himmel, Licht, Tageszeit, Partikel und Reifenspuren.
import * as THREE from 'three';
export const TIMES = {
  tag: { el: 48, az: 205, sun: 0xfff3dd, si: 3.1, sky: 0xd3dde6, gnd: 0x9a8f74, hi: 1.25, top: 0x2f6fc0, hor: 0xc4d9e8, fog: 0xc3d5e2, fd: .00023, exp: .92, cl: .5 },
  abend: { el: 13, az: 262, sun: 0xffb060, si: 3.3, sky: 0xb7bfe0, gnd: 0x8a6a4a, hi: .95, top: 0x34609f, hor: 0xffc48a, fog: 0xe6bd97, fd: .00027, exp: .98, cl: .62 },
  nacht: { el: 38, az: 150, sun: 0x8fa8e0, si: .7, sky: 0x4a5f92, gnd: 0x2a2c34, hi: 1.25, top: 0x050a1a, hor: 0x1c2740, fog: 0x141c2e, fd: .00042, exp: 1.12, cl: .35, night: 1 },
};
export class Env {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; this.sun = new THREE.DirectionalLight(0xffffff, 3); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.sun, this.sun.target, this.hemi); this.shadow(q);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, sd: { value: new THREE.Vector3() }, cl: { value: .5 }, nt: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
      fragmentShader: `uniform vec3 top,hor,sc,sd; uniform float cl,nt,t; varying vec3 d;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.62)); float s=max(dot(v,sd),0.);
          c+=sc*(pow(s,900.)*(nt>.5?3.:9.)+pow(s,24.)*.16+pow(s,5.)*.07)*(nt>.5?.35:1.);
          if(v.y>.015){ vec2 p=v.xz/(v.y+.13)*1.15+t*.004; float f=fbm(p), g=fbm(p+sd.xz*.12); float k=smoothstep(1.-cl,1.-cl+.32,f)*smoothstep(.015,.16,v.y); vec3 w=mix(hor*.72,sc*.55+hor*.62,clamp(.5+(f-g)*3.2,0.,1.)); c=mix(c,nt>.5?w*.5:w,k*.85); if(nt>.5) c+=step(.9985,h(floor(v.xz/(v.y+.3)*260.)))*(1.-k)*.8; }
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome); scene.fog = new THREE.FogExp2(0xffffff, .0003); this.pm = new THREE.PMREMGenerator(renderer);
  }
  shadow(q) { const s = this.sun; this.ext = q.shadow; s.castShadow = q.shadow > 0; if (!q.shadow) return; s.shadow.mapSize.set(q.smap, q.smap); const c = s.shadow.camera, e = q.shadow; c.left = c.bottom = -e; c.right = c.top = e; c.near = 10; c.far = 700; c.updateProjectionMatrix(); s.shadow.bias = -.00012; s.shadow.normalBias = .07; s.shadow.map?.dispose(); s.shadow.map = null; }
  set(id) {
    const T = this.T = TIMES[id], el = T.el * Math.PI / 180, az = T.az * Math.PI / 180, d = this.dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), u = this.mat.uniforms; this.sun.color.set(T.sun); this.sun.intensity = T.si; this.hemi.color.set(T.sky); this.hemi.groundColor.set(T.gnd); this.hemi.intensity = T.hi;
    u.top.value.set(T.top); u.hor.value.set(T.hor); u.sc.value.set(T.sun); u.sd.value.copy(d); u.cl.value = T.cl; u.nt.value = T.night || 0; this.scene.fog.color.set(T.fog); this.scene.fog.density = T.fd; this.r.toneMappingExposure = T.exp;
    const sc = new THREE.Scene(), dm = new THREE.Mesh(this.dome.geometry, this.mat), gr = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2).translate(0, -4, 0), new THREE.MeshBasicMaterial({ color: T.night ? 0x0a0c10 : 0x55534a })); sc.add(dm, gr); const old = this.rt; this.rt = this.pm.fromScene(sc, .01, .1, 200); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = T.night ? .7 : .85; old?.dispose();
  }
  update(p, t) { // Schattenkarte folgt dem Auto in ganzen Texelschritten, sonst flimmern die Kanten
    this.mat.uniforms.t.value = t; const st = this.ext ? this.ext * 2 / this.sun.shadow.mapSize.x * 8 : 1, x = Math.round(p.x / st) * st, y = Math.round(p.y / st) * st, z = Math.round(p.z / st) * st; this.sun.target.position.set(x, y, z); this.sun.position.set(x, y, z).addScaledVector(this.dir, 320); this.sun.target.updateMatrixWorld();
  }
}
export class Fx {
  constructor(scene, map) {
    this.m = map; const N = this.N = 420; this.i = 0; this.d = Array.from({ length: N }, () => ({ l: 0 })); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(N), 1));
    this.p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec4 c; attribute float s; uniform float h; varying vec4 vc; void main(){ vc=c; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(s*h/max(.1,-q.z),380.); }', fragmentShader: 'varying vec4 vc; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vc.rgb, vc.a*smoothstep(1.,.15,r));\n#include <colorspace_fragment>\n }' })); this.p.frustumCulled = false; this.p.renderOrder = 8; scene.add(this.p);
    const K = this.K = 900, s = this.sg = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 12), 3)); const ix = []; for (let k = 0; k < K; k++) ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2); s.setIndex(ix); this.k = 0; this.last = [null, null]; const sm = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -40 })); sm.frustumCulled = false; sm.renderOrder = 5; scene.add(sm);
  }
  emit(x, y, z, vx, vy, vz, life, size, col, a, grow = 1, g = 0) { Object.assign(this.d[this.i = (this.i + 1) % this.N], { x, y, z, vx, vy, vz, l: life, L: life, s: size, c: col, a, grow, g }); }
  skid(i, x, y, z, nx, nz, on) { const w = .13; if (!on) { this.last[i] = null; return; } const c = [x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w], l = this.last[i]; if (!l) { this.last[i] = c; return; } if (Math.hypot(c[0] - l[0], c[2] - l[2]) < .5) return; const a = this.sg.attributes.position; a.array.set([...l, ...c], this.k * 12); this.k = (this.k + 1) % this.K; a.needsUpdate = true; this.last[i] = c; }
  update(dt, h) { const P = this.g.attributes.position.array, C = this.g.attributes.c.array, Z = this.g.attributes.s.array; this.p.material.uniforms.h.value = h; this.d.forEach((q, i) => { if (q.l <= 0) { Z[i] = 0; C[i * 4 + 3] = 0; return; } q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy -= q.g * dt; q.vx *= 1 - dt * 1.2; q.vz *= 1 - dt * 1.2; const t = Math.max(0, q.l / q.L); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; Z[i] = q.s * (1 + (1 - t) * q.grow); C[i * 4] = q.c[0]; C[i * 4 + 1] = q.c[1]; C[i * 4 + 2] = q.c[2]; C[i * 4 + 3] = q.a * t; }); for (const k of ['position', 'c', 's']) this.g.attributes[k].needsUpdate = true; }
}
