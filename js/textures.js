// Alle Texturen entstehen zur Laufzeit auf Canvas – keine fremden Bilddateien, keine Lizenzfragen.
import * as THREE from 'three';

let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function tex(c, { srgb = true, repeat = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t;
}
function speckle(g, w, h, n, a, dark = .5) { for (let i = 0; i < n; i++) { g.fillStyle = R() < dark ? `rgba(0,0,0,${R() * a})` : `rgba(255,255,255,${R() * a})`; const s = 1 + R() * 1.6; g.fillRect(R() * w, R() * h, s, s); } }

// Normalenkarte aus der Helligkeit (Kanal 0) einer Zeichnung: hell = erhaben
export function normalVon(c, k = 2, o = {}) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const u = ((y + h - 1) % h) * w, m = y * w, l = ((y + 1) % h) * w; for (let x = 0; x < w; x++) {
    const a = (x + w - 1) % w, b = (x + 1) % w, dx = (s[(m + a) * 4] - s[(m + b) * 4]) * k, dy = (s[(l + x) * 4] - s[(u + x) * 4]) * k, f = 127 / Math.sqrt(dx * dx + dy * dy + 65025), q = (m + x) * 4; d[q] = 128 + dx * f; d[q + 1] = 128 + dy * f; d[q + 2] = 128 + 255 * f; d[q + 3] = 255; } }
  const [n, g] = cv(w, h); g.putImageData(new ImageData(d, w, h), 0, 0); return tex(n, { srgb: false, ...o });
}

// kachelbares Rauschen in Graustufen für Asphalt, Gras usw.
export function noiseTex(size = 256) {
  const d = new Uint8Array(size * size * 4), oct = [4, 8, 16, 32, 64, 128].map(f => ({ f, g: Float32Array.from({ length: f * f }, R) }));
  const val = (o, x, y) => { const fx = x / size * o.f, fy = y / size * o.f, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const q = (a, b) => o.g[(b % o.f) * o.f + a % o.f]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = (y * size + x) * 4;
    d[k] = 255 * (val(oct[0], x, y) * .5 + val(oct[1], x, y) * .3 + val(oct[2], x, y) * .2);         // grob
    d[k + 1] = 255 * (val(oct[3], x, y) * .35 + val(oct[4], x, y) * .35 + val(oct[5], x, y) * .3);   // mittel
    d[k + 2] = 255 * R();                                                                       // Korn
    d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function asphaltTex() { // feine Körnung mit einzelnen hellen und dunklen Splittkörnern; Risse kommen aus dem Shader
  const N = 512, [c, g] = cv(N), d = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { const l = 196 + (R() - .5) * 44; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = l; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
  for (let i = 0; i < 15000; i++) { const l = R() < .62 ? 118 + R() * 60 : 205 + R() * 45, a = .8 + R() * 1.5; g.fillStyle = `rgba(${l},${l},${l - 4},${.35 + R() * .5})`; g.beginPath(); g.ellipse(R() * N, R() * N, a, a * (.6 + R() * .4), R() * 3, 0, 7); g.fill(); }
  return { map: tex(c, { aniso: 16 }), normal: normalVon(c, 1.5, { aniso: 8 }) };
}

export function roofTex() { // Coppi: halbrunde Tonziegel
  const [c, g] = cv(256); const n = 8, w = 32;
  for (let r = 0; r < 8; r++) for (let i = 0; i < n; i++) {
    const l = 62 + R() * 22, x = i * w, y = r * w, gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, `hsl(${14 + R() * 8} 6% ${l * .55}%)`); gr.addColorStop(.45, `hsl(${16 + R() * 8} 10% ${l + 10}%)`); gr.addColorStop(1, `hsl(${14 + R() * 8} 6% ${l * .6}%)`);
    g.fillStyle = gr; g.fillRect(x, y, w, w); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + w - 4, w, 4);
  }
  return { map: tex(c, { aniso: 12 }), normal: normalVon(c, 1.6) };
}

// ---- Fassaden-Atlas: 8×4 Felder. Jedes Feld ist ein ca. 3 m breites Stück Wand
export const CELL = { SHUT_OPEN: 0, SHUT_CLOSED: 1, WINDOW: 2, BALCONY: 3, PLASTER: 4, DOOR: 5, GARAGE: 6, SHOP: 7, SHOPDOOR: 8, CORR: 9, CORR_WIN: 10, ROLLGATE: 11,
  GLASS: 12, BAND: 13, BRICK: 14, CHURCHWIN: 15, HALFSHUT: 16, FACTORY: 17, PORTICO: 18, GREENHOUSE: 19, BRICKWIN: 20, CONCRETE: 21, LOUVER: 22, WORKSBAND: 23, SHOP2: 24, WHITE: 25, BRICKSHUT: 26, BRICKDOOR: 27, BRICKHOLE: 28, BRICKGAR: 29, ROLL: 30, SOCKEL: 31 };
export const cellUV = i => { const u = (i % 8) / 8, v = 1 - (((i / 8) | 0) + 1) / 4, e = .0012; return [u + e, v + e, u + 1 / 8 - e, v + 1 / 4 - e]; };
export function facadeTex() {
  const P = 256, [c, g] = cv(P * 8, P * 4), [em, e] = cv(P * 4, P * 2); e.fillStyle = '#000'; e.fillRect(0, 0, em.width, em.height); e.scale(.5, .5);
  const [bm, b] = cv(P * 4, P * 2); b.scale(.5, .5); b.fillStyle = 'rgb(128,232,0)'; b.fillRect(0, 0, P * 8, P * 4); // Relief: Rot = Höhe, Grün = Rauheit
  const rel = (x, y, w, h, z, rau) => { b.fillStyle = `rgb(${z},${rau},0)`; b.fillRect(x, y, w, h); }, lin = (x, y, w, h, z, rau, lw) => { b.strokeStyle = `rgb(${z},${rau},0)`; b.lineWidth = lw; b.strokeRect(x, y, w, h); };
 
  const cell = (i, f) => { const x = (i % 8) * P, y = ((i / 8) | 0) * P; for (const q of [g, e, b]) { q.save(); q.beginPath(); q.rect(x, y, P, P); q.clip(); q.translate(x, y); } f(); for (const q of [g, e, b]) q.restore(); };
  const plaster = (b = 236) => { g.fillStyle = `rgb(${b},${b},${b})`; g.fillRect(0, 0, P, P); speckle(g, P, P, 2600, .09); const s = g.createLinearGradient(0, 0, 0, P); s.addColorStop(0, 'rgba(0,0,0,.10)'); s.addColorStop(.12, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.05)'); g.fillStyle = s; g.fillRect(0, 0, P, P); };
  const pane = (x, y, w, h, lit = '#ffd48a') => { const s = g.createLinearGradient(x, y, x + w, y + h); s.addColorStop(0, '#5f7382'); s.addColorStop(.45, '#27323b'); s.addColorStop(.5, '#7c93a3'); s.addColorStop(1, '#222b33'); g.fillStyle = s; g.fillRect(x, y, w, h); rel(x, y, w, h, 60, 14); if (lit) { e.fillStyle = lit; e.fillRect(x, y, w, h); } };
  const frame = (x, y, w, h, col = '#f4f1ea') => { lin(x, y, w, h, 104, 120, 8); rel(x + w / 2 - 3, y, 6, h, 92, 120); g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(x, y, w, h); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.lineWidth = 5; g.stroke(); };
  const sill = (x, y, w) => { rel(x - 10, y, w + 20, 9, 205, 215); g.fillStyle = '#cfc9bd'; g.fillRect(x - 10, y, w + 20, 9); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 10, y + 9, w + 20, 6); };
  const shutter = (x, y, w, h, col) => { rel(x, y, w, h, 176, 150); for (let q = y + 8; q < y + h - 6; q += 8) rel(x + 5, q, w - 10, 3, 130, 170); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 3, y + 4, w, h); g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.33)'; for (let q = y + 8; q < y + h - 6; q += 8) g.fillRect(x + 5, q, w - 10, 3); };
  const GR = '#3f6048', BRW = '#7a4e33';
  cell(0, () => { plaster(); pane(92, 62, 72, 122); frame(92, 62, 72, 122); shutter(50, 60, 40, 126, GR); shutter(166, 60, 40, 126, GR); sill(92, 186, 72); });
  cell(16, () => { plaster(); pane(92, 62, 72, 122, 0); frame(92, 62, 72, 122); shutter(50, 60, 40, 126, BRW); shutter(166, 60, 40, 126, BRW); sill(92, 186, 72); });
  cell(1, () => { plaster(); shutter(90, 62, 38, 124, GR); shutter(129, 62, 38, 124, GR); sill(92, 186, 72); });
  cell(2, () => { plaster(); pane(78, 66, 100, 112); frame(78, 66, 100, 112); g.fillStyle = '#e6e0d3'; g.fillRect(74, 52, 108, 14); g.fillStyle = '#d9d3c5'; g.fillRect(80, 66, 96, 30); sill(78, 180, 100); });
  cell(3, () => { plaster(); pane(72, 50, 112, 206); g.fillStyle = '#e6e3db'; g.fillRect(72, 50, 112, 56); g.strokeStyle = '#f1efe8'; g.lineWidth = 6; g.strokeRect(72, 50, 112, 210); g.beginPath(); g.moveTo(128, 50); g.lineTo(128, 256); g.stroke(); });
  cell(4, () => plaster());
  cell(5, () => { plaster(); g.fillStyle = '#c9c1b2'; g.fillRect(74, 44, 108, 212); g.fillStyle = '#5d3a22'; g.fillRect(86, 56, 84, 200); g.strokeStyle = '#3c2413'; g.lineWidth = 4; for (const [x, y, w, h] of [[94, 66, 30, 70], [132, 66, 30, 70], [94, 148, 30, 92], [132, 148, 30, 92]]) g.strokeRect(x, y, w, h); g.fillStyle = '#d6b45a'; g.fillRect(126, 142, 7, 12); });
  cell(6, () => { plaster(); g.fillStyle = '#8d8a83'; g.fillRect(24, 56, 208, 200); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; for (let y = 76; y < 256; y += 24) { g.beginPath(); g.moveTo(24, y); g.lineTo(232, y); g.stroke(); } });
  const shop = aw => () => { plaster(); pane(14, 70, 228, 170, '#ffe3ad'); g.strokeStyle = '#2b2b2b'; g.lineWidth = 6; g.strokeRect(14, 70, 228, 170); g.beginPath(); g.moveTo(128, 70); g.lineTo(128, 240); g.stroke(); for (let i = 0; i < 9; i++) { g.fillStyle = `hsl(${R() * 360} 45% 55%)`; g.fillRect(24 + i * 23, 196 + R() * 14, 16, 34); } for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#f2efe8' : aw; g.fillRect(4 + i * 20.7, 40, 20.7, 44); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(4, 84, 248, 12); };
  cell(7, shop('#b3261e')); cell(24, shop('#2f5d46'));
  cell(8, () => { plaster(); pane(50, 50, 156, 206, '#ffe3ad'); g.strokeStyle = '#3a3a3a'; g.lineWidth = 7; g.strokeRect(50, 50, 156, 206); g.beginPath(); g.moveTo(128, 50); g.lineTo(128, 256); g.stroke(); });
  const corr = () => { for (let x = 0; x < P; x += 12) { rel(x, 0, 5, P, 96, 128); rel(x + 5, 0, 7, P, 160, 118); g.fillStyle = '#d9dcde'; g.fillRect(x, 0, 12, P); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 4, P); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 5, 0, 3, P); } g.fillStyle = 'rgba(60,50,40,.18)'; g.fillRect(0, 226, P, 30); };
  cell(9, corr); cell(10, () => { corr(); pane(0, 30, P, 46, '#dfe9f2'); g.fillStyle = '#7b8184'; for (let x = 0; x < P; x += 64) g.fillRect(x, 30, 5, 46); });
  cell(11, () => { corr(); g.fillStyle = '#9a4a3c'; g.fillRect(34, 60, 188, 196); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; for (let y = 84; y < 256; y += 26) { g.beginPath(); g.moveTo(34, y); g.lineTo(222, y); g.stroke(); } });
  cell(12, () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const s = g.createLinearGradient(0, 0, 0, P); s.addColorStop(0, '#8fa9ba'); s.addColorStop(1, '#3a4a56'); g.fillStyle = s; g.fillRect(i * 86, j * 86, 84, 84); rel(i * 86, j * 86, 84, 84, 112, 10); if (R() < .2) { e.fillStyle = '#56606c'; e.fillRect(i * 86, j * 86, 84, 84); } }; g.strokeStyle = '#cfd4d8'; g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 85.3, 0); g.lineTo(i * 85.3, P); g.moveTo(0, i * 85.3); g.lineTo(P, i * 85.3); g.stroke(); } });
  cell(13, () => { plaster(225); pane(0, 70, P, 100, '#f3eedd'); g.fillStyle = '#e3e3e0'; for (let x = 0; x <= P; x += 64) g.fillRect(x - 3, 70, 6, 100); });
  const brick = () => { rel(0, 0, P, P, 104, 240); g.fillStyle = '#cdbfb2'; g.fillRect(0, 0, P, P); for (let r = 0; r < 40; r++) for (let i = -1; i < 13; i++) { const l = 72 + R() * 15; rel(i * 21.33 + (r % 2) * 10.67 + .7, r * 6.4 + .8, 20, 5, 126 + R() * 16, 222); g.fillStyle = `hsl(${14 + R() * 12} 17% ${l}%)`; g.fillRect(i * 21.33 + (r % 2) * 10.67 + .7, r * 6.4 + .8, 20, 5); } };
  cell(14, brick); cell(15, () => { brick(); g.fillStyle = '#e9e1d2'; g.beginPath(); g.arc(128, 96, 44, Math.PI, 0); g.lineTo(172, 214); g.lineTo(84, 214); g.fill(); g.fillStyle = '#2c3743'; g.beginPath(); g.arc(128, 98, 33, Math.PI, 0); g.lineTo(161, 204); g.lineTo(95, 204); g.fill(); e.fillStyle = '#c98a3d'; e.fillRect(95, 98, 66, 106); });
  cell(17, () => { brick(); pane(28, 40, 200, 150, '#fff0cf'); g.strokeStyle = '#8b1d18'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(28 + i * 40, 40); g.lineTo(28 + i * 40, 190); g.stroke(); } for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(28, 40 + i * 50); g.lineTo(228, 40 + i * 50); g.stroke(); } });
  cell(18, () => { plaster(); g.fillStyle = '#2a241f'; g.beginPath(); g.arc(128, 124, 88, Math.PI, 0); g.lineTo(216, 256); g.lineTo(40, 256); g.fill(); });
  cell(19, () => { pane(0, 0, P, P, 0); g.fillStyle = 'rgba(220,240,230,.55)'; g.fillRect(0, 0, P, P); g.strokeStyle = '#eef3f0'; g.lineWidth = 6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, P); g.stroke(); } });
  cell(20, () => { brick(); pane(88, 66, 80, 116); frame(88, 66, 80, 116, '#ded6c6'); sill(88, 184, 80); });
  cell(21, () => { plaster(205); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.strokeRect(0, 0, P, P); });
  cell(22, () => { plaster(200); g.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 20; y < 236; y += 18) g.fillRect(14, y, 228, 8); });
  cell(23, () => { corr(); g.fillStyle = '#b11c14'; g.fillRect(0, 0, P, 40); pane(0, 92, P, 62, '#eaf2ff'); g.fillStyle = '#c3c8cb'; for (let x = 0; x < P; x += 64) g.fillRect(x, 92, 6, 62); });
  cell(25, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, P, P); });
  // Klinkerfassaden der 70er: heller Sturz, weißer Rollladen auf unterschiedlicher Höhe
  const roll = (x, y, w, h, to) => { pane(x, y, w, h); g.fillStyle = '#e9e8e4'; g.fillRect(x, y, w, h * to); rel(x, y, w, h * to, 92, 140); for (let q = y + 7; q < y + h * to; q += 8) rel(x, q, w, 2, 72, 170); g.fillStyle = 'rgba(0,0,0,.13)'; for (let q = y + 7; q < y + h * to; q += 8) g.fillRect(x, q, w, 2); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + h * to, w, 4); g.strokeStyle = '#e3e1da'; g.lineWidth = 5; g.strokeRect(x, y, w, h); g.fillStyle = '#d3d1ca'; g.fillRect(x - 12, y - 16, w + 24, 14); };
  cell(26, () => { brick(); roll(84, 70, 88, 112, .55); sill(84, 184, 88); });
  cell(27, () => { brick(); roll(70, 52, 116, 204, .3); g.fillStyle = '#e3e1da'; g.fillRect(125, 52, 6, 204); });
  cell(28, () => { brick(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 9, P); g.fillStyle = '#5b4034'; g.beginPath(); g.arc(128, 118, 78, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(128, 118, 69, 0, 7); g.clip(); pane(58, 48, 140, 140, '#ffe3ad'); g.restore(); });
  cell(29, () => { g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, P, P); speckle(g, P, P, 2600, .09); g.fillStyle = '#8f8c86'; g.fillRect(16, 48, 224, 208); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (let x = 44; x < 240; x += 28) { g.beginPath(); g.moveTo(x, 48); g.lineTo(x, 256); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(16, 48, 224, 10); });
  cell(30, () => { plaster(); roll(84, 70, 88, 112, .4); sill(84, 184, 88); });
  cell(31, () => { g.fillStyle = '#e6e4de'; g.fillRect(0, 0, P, P); speckle(g, P, P, 2600, .1); const s = g.createLinearGradient(0, 150, 0, P); s.addColorStop(0, 'rgba(90,80,60,0)'); s.addColorStop(1, 'rgba(90,80,60,.4)'); g.fillStyle = s; g.fillRect(0, 0, P, P); });
  return { map: tex(c, { repeat: false, aniso: 12 }), emissive: tex(em, { repeat: false }), rau: tex(bm, { repeat: false, srgb: false }), normal: normalVon(bm, 1.9, { repeat: false }) };
}

// ---- Atlas mit Löchern (alphaTest): Zäune, Geländer, Laub. 4×2 Felder
export const GIT = { SCHMUCK: 0, WELLE: 1, STEIN: 2, STAB: 3, BETON: 4, LAUB: 5, PALME: 6, VOLL: 7 };
export const gitUV = i => { const u = (i % 4) / 4, v = 1 - (((i / 4) | 0) + 1) / 2, e = .004; return [u + e, v + e, u + 1 / 4 - e, v + 1 / 2 - e]; };
// Feld 7: Schild i (0 Zebrastreifen, 1 Vorfahrt achten, 2 Kreisverkehr) und ein weißer Punkt für Flächen ohne Muster
export const schildUV = i => { const q = [[4, 4, 116, 116], [0, 130, 124, 242], [134, 134, 250, 250]][i]; return [.75 + q[0] / 1024, .5 - q[3] / 512, .75 + q[2] / 1024, .5 - q[1] / 512]; };
export const VOLL = [.945, .42, .945, .42];
export function gitterTex() {
  const P = 256, [c, g] = cv(P * 4, P * 2), cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * P, ((i / 4) | 0) * P, P, P); g.clip(); g.translate((i % 4) * P, ((i / 4) | 0) * P); f(); g.restore(); };
  const bar = (x, y, w, h) => { g.fillStyle = '#f4f6f7'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.3)'; w < h ? g.fillRect(x + w * .62, y, w * .38, h) : g.fillRect(x, y + h * .62, w, h * .38); };
  cell(0, () => { bar(0, 4, P, 15); bar(0, 150, P, 10); bar(0, 236, P, 14); for (let i = 0; i < 12; i++) { const x = i * 21.33 + 7; bar(x, 14, 7, 228); if (i % 2) { g.strokeStyle = '#dfe3e6'; g.lineWidth = 5; for (const y of [78, 196]) for (const s of [-1, 1]) { g.beginPath(); g.arc(x + 3.5 + s * 9, y - 9, 7, 0, 7); g.arc(x + 3.5 + s * 9, y + 9, 7, 0, 7); g.stroke(); } } } });
  cell(1, () => { bar(0, 4, P, 14); bar(0, 236, P, 14); for (const [o, st, w] of [[3, '#8f9599', 9], [0, '#fbfbf9', 9]]) { g.strokeStyle = st; g.lineWidth = w; for (let i = 0; i < 10; i++) { g.beginPath(); for (let y = 12; y <= 240; y += 8) g.lineTo(i * 25.6 + 12.8 + o + Math.sin(y / 256 * 9.4) * 9, y); g.stroke(); } } });
  cell(2, () => { g.fillStyle = '#dedbd2'; g.fillRect(0, 0, P, P); speckle(g, P, P, 2000, .12); for (let r = 0; r < 4; r++) for (let i = -1; i < 5; i++) { const x = i * 64 + (r % 2) * 32 + 32, y = r * 64 + 32; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y - 3, 24, 19, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y + 2, 21, 15, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; } });
  cell(3, () => { bar(0, 4, P, 13); bar(0, 238, P, 12); for (let i = 0; i < 10; i++) bar(i * 25.6 + 9, 10, 8, 232); });
  cell(4, () => { g.fillStyle = '#e4e5e3'; g.fillRect(0, 0, P, P); speckle(g, P, P, 2400, .1); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, P, 10); g.fillRect(0, 246, P, 10); g.fillStyle = '#2a2d2f'; for (const x of [64, 192]) for (const y of [98, 152]) { g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 8, y); g.lineTo(x, y + 26); g.lineTo(x - 8, y); g.fill(); } });
  cell(5, () => { for (let i = 0; i < 1050; i++) { const a = R() * 6.283, r = Math.pow(R(), .62) * (96 + 22 * Math.sin(a * 5) * Math.sin(a * 3 + 1)), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 46 + R() * 54; g.save(); g.translate(x, y); g.rotate(R() * 6.283); g.fillStyle = `rgb(${l * 2.45},${l * 2.55},${l * 2.2})`; g.beginPath(); g.moveTo(-8.5, 0); g.quadraticCurveTo(0, -7.5, 8.5, 0); g.quadraticCurveTo(0, 7.5, -8.5, 0); g.fill(); g.restore(); } });
  cell(6, () => { g.strokeStyle = '#cfd6bd'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke(); for (let i = 0; i < 30; i++) for (const s of [-1, 1]) { const x = 8 + i * 8, l = 112 * Math.sin(Math.min(1, (i + 5) / 12) * 1.57) * (1 - i / 42); g.strokeStyle = i % 2 ? '#f2f5e6' : '#b9c29f'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 26, 128 + s * l); g.stroke(); } });
  cell(7, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, P, P); // oben rechts bleibt weiß, sonst Schilder: Zebrastreifen, Vorfahrt achten, Kreisverkehr
    g.fillStyle = '#1557ab'; g.fillRect(4, 4, 112, 112); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(60, 14); g.lineTo(108, 104); g.lineTo(12, 104); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(62, 42, 7, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.moveTo(61, 50); g.lineTo(60, 72); g.lineTo(46, 96); g.moveTo(60, 72); g.lineTo(74, 96); g.moveTo(46, 66); g.lineTo(60, 55); g.lineTo(76, 68); g.stroke();
    g.clearRect(0, 128, 256, 128); g.fillStyle = '#c4161c'; g.beginPath(); g.moveTo(4, 134); g.lineTo(120, 134); g.lineTo(62, 238); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(26, 147); g.lineTo(98, 147); g.lineTo(62, 212); g.fill();
    g.fillStyle = '#1557ab'; g.beginPath(); g.arc(192, 192, 56, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(192, 192, 32, i * 2.094 + .3, i * 2.094 + 1.75); g.stroke(); } });
  return tex(c, { repeat: false });
}
// Gehwegbeläge: Polygonalplatten aus Porphyr (wie überall in der Emilia) und Betonplatten
export function plattenTex() {
  const N = 512, [c, g] = cv(N), n = 9, pt = Array.from({ length: n * n }, (_, k) => [(k % n + .15 + R() * .7) * N / n, (((k / n) | 0) + .15 + R() * .7) * N / n, R()]), d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // Voronoi, kachelbar
    let a = 1e9, b = 1e9, ka = 0; const ci = (x / N * n) | 0, cj = (y / N * n) | 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const ii = ci + i, jj = cj + j, k = ((jj + n) % n) * n + (ii + n) % n, q = pt[k], dx = q[0] + (ii < 0 ? -N : ii >= n ? N : 0) - x, dy = q[1] + (jj < 0 ? -N : jj >= n ? N : 0) - y, r = Math.hypot(dx, dy); if (r < a) { b = a; a = r; ka = k; } else if (r < b) b = r; }
    const u = pt[ka][2], v = (u * 37) % 1, f = b - a < 4.5, s = 1 + (R() - .5) * .12, o = (y * N + x) * 4, col = f ? [205, 198, 186] : v < .2 ? [172, 128, 104] : [128 + u * 44, 112 + u * 40, 106 + u * 36]; for (let q = 0; q < 3; q++) d.data[o + q] = col[q] * s; d.data[o + 3] = 255; }
  g.putImageData(d, 0, 0); return { map: tex(c, { aniso: 16 }), normal: normalVon(c, .5) };
}
export function fliesenTex() { const [c, g] = cv(256); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const l = 196 + R() * 34; g.fillStyle = `rgb(${l},${l},${l - 5})`; g.fillRect(i * 32, j * 32, 32, 32); } speckle(g, 256, 256, 9000, .1); g.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32, 0, 2, 256); g.fillRect(0, i * 32, 256, 2); } return { map: tex(c, { aniso: 16 }), normal: normalVon(c, 1.2) }; }

// Beschriftungs-Atlas: [Text, Hintergrund, Schrift] -> UV-Kästchen
export function signAtlas(list, cols = 4, W = 2048, rowH = 64) {
  const rows = Math.ceil(list.length / cols), H = Math.min(4096, 2 ** Math.ceil(Math.log2(rows * rowH))), [c, g] = cv(W, H), cw = W / cols, uv = [];
  list.forEach(([t, bg, fg, b], i) => {
    const x = (i % cols) * cw, y = ((i / cols) | 0) * rowH; g.fillStyle = bg; g.fillRect(x, y, cw, rowH);
    if (b) { g.strokeStyle = b; g.lineWidth = 5; g.strokeRect(x + 5, y + 5, cw - 10, rowH - 10); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = rowH * .62; do { g.font = `700 ${s}px "Arial Narrow",Arial,sans-serif`; s -= 2; } while (g.measureText(t).width > cw - 34);
    g.fillText(t, x + cw / 2, y + rowH / 2 + 2); uv.push([x / W, 1 - (y + rowH) / H, (x + cw) / W, 1 - y / H]);
  });
  return { map: tex(c, { repeat: false }), uv };
}
export function textBoard(t, { bg = '#fff', fg = '#111', w = 1024, h = 256, font = 'Arial', weight = 700, border = 0 } = {}) {
  const [c, g] = cv(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = h * .05; g.strokeRect(h * .06, h * .06, w - h * .12, h - h * .12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = t.split('\n'); let s = h / L.length * .72; do { g.font = `${weight} ${s}px ${font}`; s -= 4; } while (Math.max(...L.map(x => g.measureText(x).width)) > w * .92);
  L.forEach((x, i) => g.fillText(x, w / 2, h * (i + .5) / L.length + s * .05)); return tex(c, { repeat: false });
}
export function poolTex() { const [c, g] = cv(128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c, { repeat: false }); }

export function halmTex() { // Grasbüschel, 2 Felder: Gras und blühende Wiese
  const [c, g] = cv(256, 128); for (const f of [0, 1]) for (let i = 0; i < 46; i++) { const x = f * 128 + 14 + R() * 100, h = 45 + R() * 74, b = (R() - .5) * 34, l = 205 + R() * 50; g.save(); g.beginPath(); g.rect(f * 128 + 1, 0, 126, 128); g.clip(); const s = g.createLinearGradient(0, 128, 0, 128 - h); s.addColorStop(0, `rgb(${l * .78},${l * .8},${l * .74})`); s.addColorStop(1, `rgb(${l},${l},${l * .88})`); g.fillStyle = s; g.beginPath(); g.moveTo(x - 2.6, 128); g.quadraticCurveTo(x - 1 + b * .2, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + 2 + b * .2, 128 - h * .55, x + 2.6, 128); g.fill(); if (f && i % 5 === 0) { g.fillStyle = ['#fff', '#ffe04a', '#ff5a48'][(i / 5 | 0) % 3]; g.beginPath(); g.arc(x + b, 128 - h + 3, 4.4, 0, 7); g.fill(); } g.restore(); }
  return tex(c, { repeat: false });
}
