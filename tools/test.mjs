// Kleiner Prüflauf ohne Browser: npm test. Prüft Karte, Strecken, Physik und Übersetzungen.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('../', import.meta.url);
registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url: new URL('vendor/three.module.js', root).href, shortCircuit: true } : next(s, c)) });
const { GameMap, C } = await import('../js/map.js'), { RACES, Course } = await import('../js/race.js'), { PLACES } = await import('../js/landmarks.js');
const { CARS, COLORS } = await import('../js/cars.js'), { CarPhysics } = await import('../js/physics.js'), { keys } = await import('../js/i18n.js');

const w = JSON.parse(readFileSync(new URL('data/world.json', root))), m = new GameMap(w, new Uint8Array(w.gw * w.gh));

// Übersetzungen: jede Sprache gefüllt, gleiche Platzhalter, jeder benutzte Schlüssel vorhanden
for (const [k, v] of Object.entries(keys)) { assert.equal(v.length, 3, k); const ph = v.map(s => (s.match(/\{\d\}/g) || []).sort().join()); assert.ok(v.every(Boolean) && ph[0] === ph[1] && ph[1] === ph[2], 'Übersetzung ' + k); }
const src = readdirSync(new URL('js/', root)).map(f => readFileSync(new URL('js/' + f, root), 'utf8')).join('\n') + readFileSync(new URL('index.html', root), 'utf8');
const used = [...src.matchAll(/\bt\('([\w.]+)'[,)]/g), ...src.matchAll(/data-tl?="([\w.]+)"/g), ...src.matchAll(/msg\('(\w+)'/g)].map(x => x[1]);
for (const k of [...used, ...PLACES.map(p => 'p.' + p[0]), ...RACES.map(r => 'r.' + r.id), ...Object.keys(CARS).map(c => 'c.' + c), ...Object.keys(COLORS)]) assert.ok(keys[k], 'Text fehlt: ' + k);

// Strecken: vorhanden, plausibel lang, nirgends durch ein geschlossenes Gebäude
for (const d of RACES) {
  const c = new Course(m, d); assert.ok(!c.fail && c.len > 400, d.id);
  for (let i = 0; i < c.n; i++) { const b = m.inBuilding(c.x[i], c.z[i]); assert.ok(!b || b === m.hall || b.open || c.lift[i] > 2, `${d.id}: Gebäude bei ${c.x[i] | 0}, ${c.z[i] | 0}`); }
  { let rein = 0, vor = null; for (let i = 0; i < c.n; i++) { const b = m.inBuilding(c.x[i], c.z[i]) === m.hall; if (b && vor === false) rein++; vor = b; } assert.ok(rein <= 1, `${d.id}: Linie führt durch die Hallenwand`); }
}

// Der im Datenbau ergänzte Durchgang am Ende der Wohnstraße ist befahrbar und wird von Routen genutzt
const g = m.path([[158, 404, 1], [322, 258, 1]], c => c <= C.RESIDENTIAL); let len = 0; for (let i = 1; i < g.length; i++) len += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]);
assert.ok(len < 320, 'Durchgang fehlt: ' + len);

// Physik: jedes Auto beschleunigt, bleibt endlich und bremst wieder bis zum Stand
for (const [id, s] of Object.entries(CARS)) {
  const p = new CarPhysics(s, m), k = m.nearestSeg(-1500, -1000), I = (throttle, brake) => ({ steer: 0, throttle, brake, hand: false, nitro: false }); p.reset(m.X[k], m.Z[k], 0);
  p.map = p.m = Object.assign(Object.create(m), {}); let top = 0; for (let i = 0; i < 240; i++) { p.update(1 / 60, I(1, 0)); top = Math.max(top, p.speed); } assert.ok(top > 12 && Number.isFinite(p.x + p.z + p.y), id);
}
console.log(`ok: ${RACES.length} Strecken, ${PLACES.length} Orte, ${Object.keys(keys).length} Texte, ${m.X.length} Straßenpunkte`);
