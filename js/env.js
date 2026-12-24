// Himmel, Licht, Tageszeit, Partikel und Reifenspuren.
import * as THREE from 'three';
// Luftperspektive und Wolkenschatten für alle Materialien. Schlichte Objekte statt THREE.Vector: So teilen sich alle Materialien dieselben Werte.
export const LUFT = { dir: { x: 0, y: 1, z: 0 }, glut: { x: 1, y: 1, z: 1 }, w: { x: 0, y: 0, z: 0 } }; // w = Wolkenversatz x/z, Wolkendichte
{ const S = THREE.ShaderChunk, U = { luftDir: { value: LUFT.dir }, luftGlut: { value: LUFT.glut }, luftW: { value: LUFT.w } }; for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'points']) Object.assign(THREE.ShaderLib[k].uniforms, U);
  S.fog_pars_vertex = `#ifdef USE_FOG
    varying vec3 vLuft; varying float vWolke; uniform vec3 luftW;
    float wh(vec2 p){ return fract(sin(dot(p,vec2(27.1,61.7)))*4375.85); } float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+1.),f.x),f.y); }
  #endif`;
  S.fog_vertex = `#ifdef USE_FOG
    vLuft=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz; { vec2 q=(vLuft.xz+cameraPosition.xz+luftW.xy)/310.; vWolke=1.-.72*smoothstep(1.-luftW.z,1.3-luftW.z,wn(q)*.68+wn(q*2.7+3.)*.32); }
  #endif`;
  S.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor, luftDir, luftGlut; uniform float fogDensity; varying vec3 vLuft; varying float vWolke;
  #endif`;
  S.fog_fragment = `#ifdef USE_FOG
    { float d=length(vLuft), y=vLuft.y/240.; vec3 v=vLuft/max(d,.001); float k=abs(y)<.01?1.:(1.-exp(-y))/y; float f=1.-exp(-d*fogDensity*clamp(k,.2,2.5)); // unten dichter als oben
      gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,luftGlut,pow(max(dot(v,luftDir),0.),7.)*.75),f); }
  #endif`;
  S.lights_fragment_begin = S.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\ndirectLight.color *= vWolke;\n#endif'); }
export const TIMES = {
  tag: { el: 48, az: 205, sun: 0xfff3dd, si: 4.3, sky: 0xbfd4ee, gnd: 0xa09374, hi: 1.75, top: 0x2464b8, hor: 0xbfd6e8, fog: 0xb4cade, fd: .00013, exp: .84, cl: .5 },
  abend: { el: 13, az: 262, sun: 0xffb060, si: 4.6, sky: 0xa9b4e0, gnd: 0x8a6a50, hi: 1.6, top: 0x2f5796, hor: 0xffbd80, fog: 0xd2a88c, fd: .00017, exp: 1.16, cl: .62 },
  nacht: { el: 38, az: 150, sun: 0x8fa8e0, si: .7, sky: 0x4a5f92, gnd: 0x2a2c34, hi: 1.25, top: 0x050a1a, hor: 0x1c2740, fog: 0x141c2e, fd: .0002, exp: 1.12, cl: .35, night: 1 },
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
    u.top.value.set(T.top); u.hor.value.set(T.hor); u.sc.value.set(T.sun); u.sd.value.copy(d); u.cl.value = T.cl; u.nt.value = T.night || 0; this.scene.fog.color.set(T.fog); this.scene.fog.density = T.fd; const g = new THREE.Color(T.sun).multiplyScalar(T.night ? .06 : 1.25); Object.assign(LUFT.glut, { x: g.r, y: g.g, z: g.b }); Object.assign(LUFT.dir, { x: d.x, y: d.y, z: d.z }); LUFT.w.z = T.night ? 0 : T.cl * .92; this.r.toneMappingExposure = T.exp;
    const sc = new THREE.Scene(), dm = new THREE.Mesh(this.dome.geometry, this.mat), gr = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2).translate(0, -4, 0), new THREE.MeshBasicMaterial({ color: T.night ? 0x0a0c10 : 0x55534a })); sc.add(dm, gr);
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.2832, u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, h = 3 + u * 9, b = new THREE.Mesh(new THREE.BoxGeometry(7.5, h, 2), new THREE.MeshBasicMaterial({ color: [0x8a5a44, 0xb08f66, 0x4c5a38, 0x9a8f7c, 0x3f4d30][(u * 97 | 0) % 5] })); b.material.color.multiplyScalar(T.night ? .06 : .5 + .6 * Math.max(0, -Math.cos(a - az))); b.position.set(Math.sin(a) * 55, h / 2 - 4, -Math.cos(a) * 55); b.rotation.y = -a; sc.add(b); } // Häuserkranz, damit Lack und Fenster etwas zu spiegeln haben const old = this.rt; this.rt = this.pm.fromScene(sc, .01, .1, 200); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = T.night ? .7 : .85; old?.dispose();
  }
  update(p, t) { // Schattenkarte folgt dem Auto in ganzen Texelschritten, sonst flimmern die Kanten
    this.mat.uniforms.t.value = t; LUFT.w.x = t * 5; LUFT.w.y = t * 2.2; const st = this.ext ? this.ext * 2 / this.sun.shadow.mapSize.x * 8 : 1, x = Math.round(p.x / st) * st, y = Math.round(p.y / st) * st, z = Math.round(p.z / st) * st; this.sun.target.position.set(x, y, z); this.sun.position.set(x, y, z).addScaledVector(this.dir, 320); this.sun.target.updateMatrixWorld();
  }
}
export class Fx {
  constructor(scene, map) {
    this.m = map; const N = this.N = 640; this.i = 0; this.d = Array.from({ length: N }, () => ({ l: 0 })); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); // s = Größe, Leuchten, Zufall
    this.p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, licht: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'attribute vec4 c; attribute vec3 s; uniform float h; varying vec4 vc; varying vec2 vs; void main(){ vc=c; vs=s.yz; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(s.x*h/max(.1,-q.z),420.); }',
      fragmentShader: `uniform vec3 licht; varying vec4 vc; varying vec2 vs; float k(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(k(i),k(i+vec2(1,0)),f.x),mix(k(i+vec2(0,1)),k(i+1.),f.x),f.y); }
        void main(){ vec2 p=gl_PointCoord-.5; float r=length(p)*2.; if(r>1.) discard; if(vs.x>.5){ gl_FragColor=vec4(vc.rgb*vs.x*3.,vc.a*smoothstep(1.,.1,r)); } // leuchtend: Funken, Flammen
          else { float w=vs.y*6.28; vec2 q=mat2(cos(w),-sin(w),sin(w),cos(w))*p*3.4+vs.y*37.; float f=n(q)*.6+n(q*2.3)*.4; float a=smoothstep(1.,.25,r+f*.7-.28); gl_FragColor=vec4(vc.rgb*licht*(.72+.5*f-p.y*.5),vc.a*a); }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); this.p.frustumCulled = false; this.p.renderOrder = 8; scene.add(this.p);
    const K = this.K = 2400, s = this.sg = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 12), 3)); s.setAttribute('color', new THREE.BufferAttribute(new Float32Array(K * 16), 4)); const ix = []; for (let k = 0; k < K; k++) ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2); s.setIndex(ix); this.k = 0; this.last = [null, null, null, null]; const sm = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -40 })); sm.frustumCulled = false; sm.renderOrder = 5; scene.add(sm);
  }
  emit(x, y, z, vx, vy, vz, life, size, col, a, grow = 1, g = 0, glow = 0) { Object.assign(this.d[this.i = (this.i + 1) % this.N], { x, y, z, vx, vy, vz, l: life, L: life, s: size, c: col, a, grow, g, glow, u: Math.random() }); }
  // Reifenspur: a = Stärke 0..1, w = halbe Breite, c = Farbe
  skid(i, x, y, z, nx, nz, a, w = .13, c = .008) { if (a <= .02) { this.last[i] = null; return; } const q = [x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w], l = this.last[i]; if (!l) { this.last[i] = { q, a: 0 }; return; } if (Math.hypot(q[0] - l.q[0], q[2] - l.q[2]) < .35) return; const P = this.sg.attributes.position, C = this.sg.attributes.color, k = this.k; P.array.set([...l.q, ...q], k * 12); C.array.set([c, c, c, l.a, c, c, c, l.a, c, c, c, a, c, c, c, a], k * 16); P.addUpdateRange(k * 12, 12); C.addUpdateRange(k * 16, 16); this.k = (k + 1) % this.K; P.needsUpdate = C.needsUpdate = true; this.last[i] = { q, a }; }
  update(dt, h) { const P = this.g.attributes.position.array, C = this.g.attributes.c.array, Z = this.g.attributes.s.array; this.p.material.uniforms.h.value = h; this.d.forEach((q, i) => { if (q.l <= 0) { Z[i * 3] = 0; C[i * 4 + 3] = 0; return; } q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy -= q.g * dt; q.vx *= 1 - dt * 1.6; q.vz *= 1 - dt * 1.6; const t = Math.max(0, q.l / q.L); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; Z[i * 3] = q.s * (1 + (1 - t) * q.grow); Z[i * 3 + 1] = q.glow; Z[i * 3 + 2] = q.u; C[i * 4] = q.c[0]; C[i * 4 + 1] = q.c[1]; C[i * 4 + 2] = q.c[2]; C[i * 4 + 3] = q.a * t * Math.min(1, (1 - t) * 8 + .25); }); for (const k of ['position', 'c', 's']) this.g.attributes[k].needsUpdate = true; }
}
