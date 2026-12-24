// Kartendaten: dekodiert world.json/ground.png und beantwortet Geometrie-Fragen (Höhe, Straße, Wände, Route).
// Kein three.js hier, damit sich Physik und Routing auch in Node testen lassen (tools/test.mjs).

export const C = { MOTORWAY: 0, TRUNK: 1, PRIMARY: 2, SECONDARY: 3, TERTIARY: 4, UNCLASSIFIED: 5, RESIDENTIAL: 6, LIVING: 7,
  SERVICE: 8, TRACK: 9, PEDESTRIAN: 10, CYCLE: 11, FOOT: 12, RACE: 13, RAIL: 14 };
export const F = { ONEWAY: 1, LINK: 2, ROUND: 4, SIDEWALK: 8, URBAN: 16 };
export const CH = 240;          // Chunk-Kantenlänge in m
const HC = 10;                  // feines Höhenraster in m
const RAMP_LOOK = 0.8;

export const drivable = c => c <= C.TRACK || c === C.RACE;
export const rnd = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };

export class GameMap {
  constructor(w, ground) {
    this.w = w; this.ground = ground;
    [this.x0, this.z0, this.x1, this.z1] = w.bounds;
    this.names = w.names; this.marks = w.marks; this.comuni = w.comuni.map(([n, ...ps]) => ({ n, ps: ps.map(p => decode(p)) }));
    this.cx = Math.ceil((this.x1 - this.x0) / CH); this.cz = Math.ceil((this.z1 - this.z0) / CH);
    this.buildHeights(); this.buildRoads(); this.buildBuildings(); this.bucketObjects();
  }

  // ---- Höhen: 30-m-Raster per kubischem B-Spline auf 10 m verfeinert; h() trifft exakt die Dreiecke des Geländes
  buildHeights() {
    const { nx, nz, heights } = this.w, n = (nx - 1) * 3 + 1, m = (nz - 1) * 3 + 1;
    const src = new Float32Array(nx * nz);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0, a = 0; i < nx; i++, k++) src[k] = (a += heights[k]) / 10;
    const W = [0, 1 / 3, 2 / 3].map(t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]);
    const tmp = new Float32Array(n * nz), H = new Float32Array(n * m), cl = (v, h) => v < 0 ? 0 : v > h ? h : v;
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) {
      const b = (i / 3) | 0, w = W[i % 3]; let s = 0;
      for (let q = 0; q < 4; q++) s += w[q] * src[j * nx + cl(b + q - 1, nx - 1)];
      tmp[j * n + i] = s;
    }
    for (let j = 0; j < m; j++) { const b = (j / 3) | 0, w = W[j % 3];
      for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < 4; q++) s += w[q] * tmp[cl(b + q - 1, nz - 1) * n + i]; H[j * n + i] = s; } }
    this.H = H; this.hn = n; this.hm = m; this.w.heights = null;
  }
  h(x, z) {
    const n = this.hn; let u = (x - this.x0) / HC, v = (z - this.z0) / HC;
    u = u < 0 ? 0 : u > n - 1.001 ? n - 1.001 : u; v = v < 0 ? 0 : v > this.hm - 1.001 ? this.hm - 1.001 : v;
    const i = u | 0, j = v | 0, k = j * n + i, H = this.H; u -= i; v -= j;
    const b = H[k + 1], c = H[k + n];
    if (u + v <= 1) { const a = H[k]; return a + (b - a) * u + (c - a) * v; }
    const d = H[k + n + 1]; return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  code(x, z) {
    const w = this.w, i = ((x - this.x0) / w.px) | 0, j = ((z - this.z0) / w.px) | 0;
    return i < 0 || j < 0 || i >= w.gw || j >= w.gh ? 1 : this.ground[j * w.gw + i];
  }

  // ---- Straßen: jede Kante wird geglättet und dicht abgetastet; alle Systeme nutzen dieselben Punkte
  buildRoads() {
    const R = this.w.roads, X = [], Z = [], L = [], S = [], E = [];
    const N = R.length;
    this.ec = new Uint8Array(N); this.ew = new Float32Array(N); this.ef = new Uint8Array(N); this.en = new Uint32Array(N);
    this.ea = new Uint32Array(N); this.eb = new Uint32Array(N); this.es = new Uint32Array(N + 1); this.el = new Float32Array(N);
    this.adj = Array.from({ length: this.w.nodes }, () => []);
    this.lifted = new Uint8Array(N);
    for (let e = 0; e < N; e++) {
      const r = R[e], c = r[0], p = decode(r, 6), n = p.length / 2, lift = this.w.lifts[e];
      this.ec[e] = c; this.ew[e] = r[1] / 10; this.ef[e] = r[2]; this.en[e] = r[3]; this.ea[e] = r[4]; this.eb[e] = r[5];
      if (c !== C.RAIL) { this.adj[r[4]].push(e); this.adj[r[5]].push(e); }
      this.es[e] = X.length; if (lift) this.lifted[e] = 1;
      let s = 0;
      const put = (x, z, l) => {
        const k = X.length; if (k > this.es[e]) { const d = Math.hypot(x - X[k - 1], z - Z[k - 1]); if (d < .05) return; s += d; }
        X.push(x); Z.push(z); L.push(l); S.push(s); E.push(e);
      };
      for (let i = 0; i < n - 1; i++) {
        const x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * i + 2], z2 = p[2 * i + 3], d = Math.hypot(x2 - x1, z2 - z1);
        const l1 = lift ? lift[i] / 10 : 0, l2 = lift ? lift[i + 1] / 10 : 0;
        // Tangenten für Hermite-Glättung; an scharfen Ecken und Enden bleibt es gerade
        const tan = (j, ux, uz) => {
          if (j <= 0 || j >= n - 1) return [ux, uz];
          let ax = p[2 * j] - p[2 * j - 2], az = p[2 * j + 1] - p[2 * j - 1], bx = p[2 * j + 2] - p[2 * j], bz = p[2 * j + 3] - p[2 * j + 1];
          const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
          if (ax * bx + az * bz < .55) return [ux, uz];
          const tx = ax * lb + bx * la, tz = az * lb + bz * la, l = Math.hypot(tx, tz) || 1; return [tx / l, tz / l];
        };
        const ux = (x2 - x1) / (d || 1), uz = (z2 - z1) / (d || 1), a = tan(i, ux, uz), b = tan(i + 1, ux, uz);
        const bend = 1 - Math.min(a[0] * ux + a[1] * uz, b[0] * ux + b[1] * uz);
        const m = Math.max(1, Math.ceil(d / (bend > 1e-4 ? 4 : 9)));
        for (let q = i ? 1 : 0; q <= m; q++) {
          const t = q / m, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 1 - h0, h3 = t3 - t2;
          put(h0 * x1 + h1 * d * a[0] + h2 * x2 + h3 * d * b[0], h0 * z1 + h1 * d * a[1] + h2 * z2 + h3 * d * b[1], l1 + (l2 - l1) * t);
        }
      }
      this.el[e] = s;
    }
    this.es[N] = X.length;
    this.X = Float32Array.from(X); this.Z = Float32Array.from(Z); this.L = Float32Array.from(L); this.S = Float32Array.from(S); this.E = Uint32Array.from(E);
    // Mitten-Höhe und Normalen vorberechnen
    const M = X.length; this.NX = new Float32Array(M); this.NZ = new Float32Array(M);
    this.segs = Array.from({ length: this.cx * this.cz }, () => []);
    for (let k = 0; k < M; k++) {
      const e = E[k], a = k > this.es[e] ? k - 1 : k, b = k < this.es[e + 1] - 1 ? k + 1 : k;
      let dx = X[b] - X[a], dz = Z[b] - Z[a]; const l = Math.hypot(dx, dz) || 1;
      this.NX[k] = -dz / l; this.NZ[k] = dx / l; // zeigt in Fahrtrichtung nach rechts
      if (k < this.es[e + 1] - 1) this.segs[this.ci((X[k] + X[k + 1]) / 2, (Z[k] + Z[k + 1]) / 2)].push(k);
    }
    // Knoten: Position, Grad (nur echte Straßen), größte Breite
    const nn = this.w.nodes; this.nx = new Float32Array(nn); this.nz = new Float32Array(nn); this.nd = new Uint8Array(nn);
    this.nodeIn = Array.from({ length: this.cx * this.cz }, () => []);
    for (let v = 0; v < nn; v++) {
      const a = this.adj[v]; if (!a.length) continue;
      const e = a[0], k = this.ea[e] === v ? this.es[e] : this.es[e + 1] - 1;
      this.nx[v] = X[k]; this.nz[v] = Z[k]; this.nodeIn[this.ci(X[k], Z[k])].push(v);
      for (const q of a) if (this.ec[q] <= C.LIVING || this.ec[q] === C.RACE) this.nd[v] += this.ea[q] === this.eb[q] ? 2 : 1;
    }
    this.w.roads = null;
  }
  ci(x, z) {
    const i = Math.max(0, Math.min(this.cx - 1, ((x - this.x0) / CH) | 0)), j = Math.max(0, Math.min(this.cz - 1, ((z - this.z0) / CH) | 0));
    return j * this.cx + i;
  }
  around(x, z, r = 1) {
    const i0 = ((x - this.x0) / CH) | 0, j0 = ((z - this.z0) / CH) | 0, out = [];
    for (let j = Math.max(0, j0 - r); j <= Math.min(this.cz - 1, j0 + r); j++)
      for (let i = Math.max(0, i0 - r); i <= Math.min(this.cx - 1, i0 + r); i++) out.push(j * this.cx + i);
    return out;
  }
  // Chunks, die den Kreis (x,z,r) berühren
  touching(x, z, r) {
    const out = [], i0 = Math.max(0, ((x - r - this.x0) / CH) | 0), i1 = Math.min(this.cx - 1, ((x + r - this.x0) / CH) | 0),
      j0 = Math.max(0, ((z - r - this.z0) / CH) | 0), j1 = Math.min(this.cz - 1, ((z + r - this.z0) / CH) | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(j * this.cx + i);
    return out;
  }
  // Lot auf Segment k -> [Abstand, t]
  proj(k, x, z) {
    const X = this.X, Z = this.Z, ax = X[k], az = Z[k], dx = X[k + 1] - ax, dz = Z[k + 1] - az;
    let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    PR[0] = Math.hypot(x - ax - dx * t, z - az - dz * t); PR[1] = t; return PR;
  }
  // Oberfläche unter (x,z) für ein Objekt auf Höhe y: {y, road: Segment | -1, d, nearest benannte Straße}
  surface(x, z, y, out = {}) {
    const base = this.h(x, z); let top = base, road = -1, rd = 1e9, near = -1, nd = 40, geh = 0;
    for (const c of this.touching(x, z, 16)) for (const k of this.segs[c]) {
      const e = this.E[k], cl = this.ec[e];
      if (cl > C.TRACK && cl !== C.RACE && cl !== C.PEDESTRIAN && cl !== C.CYCLE) continue;
      const X = this.X, Z = this.Z;
      if (Math.min(X[k], X[k + 1]) - 40 > x || Math.max(X[k], X[k + 1]) + 40 < x || Math.min(Z[k], Z[k + 1]) - 40 > z || Math.max(Z[k], Z[k + 1]) + 40 < z) continue;
      const [d, t] = this.proj(k, x, z), hw = this.ew[e] / 2, l = this.L[k] + (this.L[k + 1] - this.L[k]) * t, sy = base + l;
      if (sy > y + RAMP_LOOK || y - sy > 4 && l > .1) continue;
      if (d < hw + (l > .3 ? .8 : .35)) {
        if (l > .05 && sy > top) top = sy;
        if (d - hw < rd) { rd = d - hw; road = k; }
      }
      if (this.ef[e] & F.SIDEWALK && cl <= C.LIVING && l < .1) { if (d < hw) geh = -1; else if (d < hw + 1.7 && !geh) geh = 1; } // Gehweg: 8 cm Bordstein
      if (this.en[e] && d - hw < nd) { nd = d - hw; near = k; }
    }
    out.y = top + (geh > 0 ? .08 : 0); out.rand = rd; out.road = road; out.near = near; return out;
  }
  nearestSeg(x, z, ok = c => c <= C.LIVING, r = 1) {
    let best = -1, bd = 1e9;
    for (const c of this.around(x, z, r)) for (const k of this.segs[c]) {
      if (!ok(this.ec[this.E[k]], this.E[k])) continue;
      const d = this.proj(k, x, z)[0]; if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  onRoad(x, z, m = 0, level0 = false) { // liegt der Punkt auf einer befahrbaren Straße (+ Rand m)?
    for (const c of this.touching(x, z, 12)) for (const k of this.segs[c]) {
      const e = this.E[k]; if (!drivable(this.ec[e]) || level0 && this.L[k] > .4) continue;
      if (Math.abs(this.X[k] - x) > 40 || Math.abs(this.Z[k] - z) > 40) continue;
      if (this.proj(k, x, z)[0] < this.ew[e] / 2 + m) return true;
    }
    return false;
  }

  // ---- Gebäude
  buildBuildings() {
    this.bIn = Array.from({ length: this.cx * this.cz }, () => []);
    this.B = this.w.buildings.map((r, i) => {
      const p = decode(r, 2), n = p.length / 2; let a = 0, mx = 0, mz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < n; k++) { const x = p[2 * k], z = p[2 * k + 1], q = (k + 1) % n; a += x * p[2 * q + 1] - p[2 * q] * z; mx += x; mz += z;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (a < 0) { const q = []; for (let k = n - 1; k >= 0; k--) q.push(p[2 * k], p[2 * k + 1]); p.splice(0, p.length, ...q); }
      const b = { i, k: r[0] % 20, open: r[0] >= 20, h: r[1] / 10, p, a: Math.abs(a / 2), cx: mx / n, cz: mz / n, x0, x1, z0, z1, name: this.marks[i], walls: null };
      this.bIn[this.ci(b.cx, b.cz)].push(b); return b;
    });
    this.w.buildings = null;
    this.hall = this.B.find(b => b.name === 'WERKSHALLE');
  }
  inBuilding(x, z, m = 0) {
    for (const c of this.touching(x, z, 120)) for (const b of this.bIn[c])
      if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && inPoly(b.p, x, z)) return b;
    return null;
  }
  // Wandstücke [ax,az,bx,bz] eines Gebäudes; Durchfahrten bleiben offen
  bWalls(b) {
    if (b.walls) return b.walls;
    const out = [], p = b.p, n = p.length / 2;
    if (b.k !== 6) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1];
      if (b === this.hall) { const l = Math.hypot(bx - ax, bz - az); if (l < 90) { // Stirnseiten: 16-m-Tor
        const u = 8 / l; out.push([ax, az, ax + (bx - ax) * (.5 - u), az + (bz - az) * (.5 - u)], [ax + (bx - ax) * (.5 + u), az + (bz - az) * (.5 + u), bx, bz]); continue; } }
      if (!b.open) { out.push([ax, az, bx, bz]); continue; }
      const l = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(l / 3.2)); let s = -1;
      for (let q = 0; q <= m; q++) {
        const t = (q + .5) / m, free = q === m || this.onRoad(ax + (bx - ax) * t, az + (bz - az) * t, .9);
        if (!free && s < 0) s = q;
        if (free && s >= 0) { out.push([ax + (bx - ax) * s / m, az + (bz - az) * s / m, ax + (bx - ax) * q / m, az + (bz - az) * q / m]); s = -1; }
      }
    }
    return b.walls = out;
  }

  bucketObjects() {
    const mk = () => Array.from({ length: this.cx * this.cz }, () => []);
    this.pts = {};
    for (const [k, a] of Object.entries(this.w.points)) { const g = mk(), p = decode(a); for (let i = 0; i < p.length; i += 2) g[this.ci(p[i], p[i + 1])].push([p[i], p[i + 1]]); this.pts[k] = g; }
    this.barr = mk();
    for (const b of this.w.barriers) { const p = decode(b, 1); for (let i = 0; i + 3 < p.length; i += 2) this.barr[this.ci((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2)].push([b[0], p[i], p[i + 1], p[i + 2], p[i + 3]]); }
    this.railCache = new Map();
  }
  // Leitplanken an Schnellstraßen und Dämmen: [ax,az,bx,bz,Deck a,Deck b,offen unten]
  rails(c) {
    let out = this.railCache.get(c); if (out) return out; out = [];
    for (const k of this.segs[c]) {
      const e = this.E[k], cl = this.ec[e], fast = cl <= C.TRUNK, li = Math.max(this.L[k], this.L[k + 1]);
      if (!drivable(cl) || !(fast || li > .5)) continue;
      const o = this.ew[e] / 2 + .7;
      for (const s of [-1, 1]) {
        const ax = this.X[k] + this.NX[k] * o * s, az = this.Z[k] + this.NZ[k] * o * s, bx = this.X[k + 1] + this.NX[k + 1] * o * s, bz = this.Z[k + 1] + this.NZ[k + 1] * o * s;
        if (this.blocked(ax, az, e, this.L[k]) || this.blocked(bx, bz, e, this.L[k + 1]) || this.blocked((ax + bx) / 2, (az + bz) / 2, e, li)) continue;
        const under = li > 3 && this.onRoad((ax + bx) / 2, (az + bz) / 2, 6, true);
        out.push([ax, az, bx, bz, this.L[k], this.L[k + 1], under]);
      }
    }
    this.railCache.set(c, out); return out;
  }
  blocked(x, z, self, l) { // andere Fahrbahn auf gleicher Höhe?
    for (const c of this.touching(x, z, 12)) for (const k of this.segs[c]) {
      const e = this.E[k]; if (e === self || !drivable(this.ec[e]) || Math.abs(this.L[k] - l) > 1.6) continue;
      if (Math.abs(this.X[k] - x) > 30 || Math.abs(this.Z[k] - z) > 30) continue;
      if (this.proj(k, x, z)[0] < this.ew[e] / 2 + .9) return true;
    }
    return false;
  }

  comune(x, z) { for (const c of this.comuni) for (const p of c.ps) if (inPoly(p, x, z)) return c.n; return ''; }

  // ---- Routing (A*) über Knoten; liefert dichte Punktliste [x,z,Lift,halbe Breite,...]
  nearestNode(x, z, ok) {
    let best = -1, bd = 1e9;
    for (let r = 1; r < 6 && best < 0; r++) for (const c of this.around(x, z, r)) for (const v of this.nodeIn[c]) {
      if (!this.adj[v].some(e => ok(this.ec[e], e))) continue;
      const d = Math.hypot(this.nx[v] - x, this.nz[v] - z); if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  route(from, to, ok) {
    const heap = [[0, from]], g = new Map([[from, 0]]), prev = new Map(), done = new Set();
    const push = it => { let i = heap.push(it) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const PEN = [.55, .62, .8, .85, .95, 1.15, 1.25, 1.6, 2.2, 3, 4, 9, 9, 1, 9];
    while (heap.length) {
      const [, v] = pop(); if (done.has(v)) continue; done.add(v);
      if (v === to) { const es = []; let q = to; while (q !== from) { const [e, u] = prev.get(q); es.push([e, this.ea[e] === u]); q = u; } return es.reverse(); }
      for (const e of this.adj[v]) {
        if (!ok(this.ec[e], e)) continue;
        const fwd = this.ea[e] === v; if (!fwd && this.ef[e] & F.ONEWAY) continue;
        const u = fwd ? this.eb[e] : this.ea[e], ng = g.get(v) + this.el[e] * PEN[this.ec[e]];
        if (ng < (g.get(u) ?? 1e18)) { g.set(u, ng); prev.set(u, [e, v]); push([ng + .55 * Math.hypot(this.nx[u] - this.nx[to], this.nz[u] - this.nz[to]), u]); }
      }
    }
    return null;
  }
  // Wegpunkte (x,z) -> durchgehende Mittellinie
  path(way, ok, loop = false) {
    const major = (c, e) => ok(c, e) && c <= C.TERTIARY, nodes = way.map(([x, z, any]) => this.nearestNode(x, z, any ? ok : major)), es = [], pts = [];
    if (loop) nodes.push(nodes[0]);
    for (let i = 0; i + 1 < nodes.length; i++) {
      if (nodes[i] === nodes[i + 1]) continue;
      const r = this.route(nodes[i], nodes[i + 1], ok); if (!r) return null;
      for (const q of r) if (es.length && es.at(-1)[0] === q[0]) es.pop(); else es.push(q); // Stichfahrt zum Wegpunkt streichen
    }
    for (const [e, fwd] of es) {
      const a = this.es[e], b = this.es[e + 1] - 1;
      for (let q = pts.length ? 1 : 0; q <= b - a; q++) { const k = fwd ? a + q : b - q; pts.push([this.X[k], this.Z[k], this.L[k], this.ew[e] / 2, e]); }
    }
    return pts;
  }
}
const PR = [0, 0];
export function decode(a, s = 0) { const o = new Array(a.length - s); let x = 0, z = 0; for (let i = s; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o[i - s] = x / 10; o[i - s + 1] = z / 10; } return o; }
export function inPoly(p, x, z) { let r = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r; return r; }
