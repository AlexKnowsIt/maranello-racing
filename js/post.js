// Bildnachbearbeitung: HDR-Zwischenbild, Umgebungsverdeckung, Bloom, Bewegungsunschärfe, Tonwerte.
import * as THREE from 'three';

const VS = 'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }';
const LIN = 'uniform vec4 pr; float lin(float d){ return pr.z/(pr.w-d*(pr.w-pr.x)); }'; // pr = (near, -, near*far, far): Tiefe -> Abstand in Metern

const AO = `precision highp float; varying vec2 uv0; uniform highp sampler2D dep; uniform vec2 ip,px; ${LIN}
vec3 P(vec2 u){ float z=lin(texture2D(dep,u).r); return vec3((u*2.-1.)*ip*z,-z); }
void main(){ vec3 p=P(uv0); float z=-p.z; if(z>220.){ gl_FragColor=vec4(1.,1.,1.,1.); return; }
  vec3 r=P(uv0+vec2(px.x,0.))-p, l=p-P(uv0-vec2(px.x,0.)), u=P(uv0+vec2(0.,px.y))-p, d=p-P(uv0-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(d.z)?u:d));
  ivec2 g=ivec2(gl_FragCoord.xy)&3; float a=float(((g.x+g.y*4)*7)&15)/16.*6.2832, s=0.; // 4×4-Muster, das der Weichzeichner genau herausmittelt
 
  for(int i=0;i<TAPS;i++){ float R=(i&1)==0?.8:3.6, f=(float(i)+.5)/float(TAPS), q=min(R/(z*ip.y*2.),.22)*sqrt(f); float w=a+float(i)*2.39996;
    vec3 v=P(uv0+vec2(cos(w)*ip.y/ip.x,sin(w))*q)-p; float vv=dot(v,v), k=max(1.-vv/(R*R),0.); s+=k*max(dot(v,n)-.012-z*.0012,0.)/(sqrt(vv)+.02); }
  float o=clamp(1.-s*2.1/float(TAPS),0.,1.); gl_FragColor=vec4(mix(o,1.,smoothstep(120.,220.,z)),log2(z+1.)/8.,0.,1.); }`;
const BLUR = `precision highp float; varying vec2 uv0; uniform sampler2D t; uniform vec2 px;
void main(){ vec2 c=texture2D(t,uv0).rg; float s=0.,w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 q=texture2D(t,uv0+(vec2(x,y)+.5)*px).rg; float k=exp(-abs(q.g-c.g)/.012); s+=q.r*k; w+=k; } gl_FragColor=vec4(w>.01?s/w:c.r); }`;
const DOWN = `precision highp float; varying vec2 uv0; uniform sampler2D t; uniform vec2 px; uniform float th;
vec3 g(float x,float y){ vec3 c=min(texture2D(t,uv0+vec2(x,y)*px).rgb,vec3(24.)); if(th>0.){ float b=max(c.r,max(c.g,c.b)); c*=max(b-th,0.)/max(b,1e-4); c/=1.+max(c.r,max(c.g,c.b))*.08; } return c; }
void main(){ gl_FragColor=vec4((g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,2.)+g(0.,-2.))*.0625+g(0.,0.)*.25,1.); }`;
const UP = `precision highp float; varying vec2 uv0; uniform sampler2D t; uniform vec2 px; uniform float f;
void main(){ vec3 c=texture2D(t,uv0).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*2.-1.; c+=texture2D(t,uv0+o*px).rgb+texture2D(t,uv0+vec2(o.x*(i<2?1.4:0.),o.y*(i<2?0.:1.4))*px).rgb*2.; } gl_FragColor=vec4(c/16.*f,1.); }`;
const OUT = `precision highp float; varying vec2 uv0; uniform sampler2D t,ao,bl; uniform highp sampler2D dep; uniform vec2 px,mb; uniform vec3 lift,gain; uniform float ex,hasAo,vig,sat,zeit; ${LIN}
vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
void main(){ vec3 c=texture2D(t,uv0).rgb; float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  // leichtes Nachschärfen, gleicht reduzierte Auflösung aus
  vec3 n=texture2D(t,uv0+vec2(0.,px.y)).rgb, s=texture2D(t,uv0-vec2(0.,px.y)).rgb, e=texture2D(t,uv0+vec2(px.x,0.)).rgb, w=texture2D(t,uv0-vec2(px.x,0.)).rgb; vec3 lo=min(min(n,s),min(e,w)), hi=max(max(n,s),max(e,w)); c=clamp(c+(c*4.-n-s-e-w)*.14,min(lo,c),max(hi,c));
  #ifdef MB
  if(mb.x>.001 && lin(texture2D(dep,uv0).r)>mb.y){ vec2 d=uv0-vec2(.5,.52); d*=dot(d,d)*mb.x; float W=1.; for(int i=1;i<MB;i++){ vec2 u=uv0-d*(float(i)+ign)/float(MB); float k=step(mb.y,lin(texture2D(dep,u).r)); c+=texture2D(t,u).rgb*k; W+=k; } c/=W; }
  #endif
  if(hasAo>0.){ float o=texture2D(ao,uv0).r, y=dot(c,vec3(.25,.6,.15)); c*=mix(mix(vec3(o),vec3(1.),.12)+vec3(.05,.03,.0)*(1.-o)*o, vec3(1.), smoothstep(.55,2.2,y)*.55); }
  c+=texture2D(bl,uv0).rgb; c=aces(c*ex/.6);
  float y=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(y),c,sat); c=c*mix(lift,gain,smoothstep(0.,.75,y)); // kühle Tiefen, warme Lichter
  vec2 q=uv0-.5; c*=1.-dot(q,q)*vig; c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(fract(sin(dot(gl_FragCoord.xy+zeit,vec2(12.9898,78.233)))*43758.5453)-.5)*.011; gl_FragColor=vec4(c,1.); }`;

export class Post {
  static ok(r) { return r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); } // iPhones melden oft nur die zweite
  geht() { const r = this.r, g = r.getContext(); this.size(64, 64); r.setRenderTarget(this.main); r.clear(); const k = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; r.setRenderTarget(null); return k; } // Probelauf: sonst direktes Bild ohne Nachbearbeitung
  constructor(r, q) {
    this.r = r; this.q = q; this.ao = q.ao; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.sc.add(this.tri);
    const V = (...a) => ({ value: a.length === 2 ? new THREE.Vector2(...a) : a.length === 3 ? new THREE.Vector3(...a) : new THREE.Vector4(...a) }), N = v => ({ value: v }), pr = V(0, 0, 0, 0), ip = V(1, 1), M = (fragmentShader, uniforms, defines = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.m = { ao: M(AO, { dep: N(null), ip, px: V(0, 0), pr }, { TAPS: q.ao || 8 }), blur: M(BLUR, { t: N(null), px: V(0, 0) }), down: M(DOWN, { t: N(null), px: V(0, 0), th: N(0) }), up: M(UP, { t: N(null), px: V(0, 0), f: N(1) }, {}, { blending: THREE.AdditiveBlending, transparent: true }),
      out: M(OUT, { t: N(null), ao: N(null), bl: N(null), dep: N(null), px: V(0, 0), mb: V(0, 9), lift: V(.95, .99, 1.07), gain: V(1.035, 1.005, .955), ex: N(1), hasAo: N(0), vig: N(.42), sat: N(1.08), zeit: N(0), pr }, q.mb ? { MB: q.mb } : {}) };
    const D = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: D });
    const T = type => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }); this.a = [T(THREE.UnsignedByteType), T(THREE.UnsignedByteType)]; this.b = Array.from({ length: q.bloom }, () => T(THREE.HalfFloatType));
  }
  size(w, h) { this.w = w = Math.max(8, w | 0); this.h = h = Math.max(8, h | 0); this.main.setSize(w, h); this.a.forEach(t => t.setSize(w >> 1, h >> 1)); this.b.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); }
  pass(m, to, set) { const u = m.uniforms; for (const k in set) { const v = set[k]; if (Array.isArray(v)) u[k].value.set(...v); else u[k].value = v; } this.tri.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, o) {
    const r = this.r, { m, main, a, b, w, h } = this, e = cam.projectionMatrix.elements, ac = r.autoClear; r.setRenderTarget(main); r.render(scene, cam); r.autoClear = false;
    m.out.uniforms.pr.value.set(cam.near, 0, cam.near * cam.far, cam.far); m.ao.uniforms.ip.value.set(1 / e[0], 1 / e[5]);
    if (this.ao) { this.pass(m.ao, a[0], { dep: main.depthTexture, px: [2 / w, 2 / h] }); this.pass(m.blur, a[1], { t: a[0].texture, px: [2 / w, 2 / h] }); }
    let s = main; b.forEach((t, i) => { this.pass(m.down, t, { t: s.texture, px: [1 / s.width, 1 / s.height], th: i ? 0 : 1.15 }); s = t; });
    for (let i = b.length - 1; i > 0; i--) this.pass(m.up, b[i - 1], { t: b[i].texture, px: [1 / b[i].width, 1 / b[i].height], f: .85 });
    this.pass(m.out, null, { t: main.texture, ao: a[1].texture, bl: b[0].texture, dep: main.depthTexture, px: [1 / w, 1 / h], ex: r.toneMappingExposure, hasAo: this.ao ? 1 : 0, mb: [o.blur, o.near], zeit: o.t % 7, vig: o.night ? .6 : .42 }); r.autoClear = ac;
  }
}
