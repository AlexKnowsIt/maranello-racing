"""Baut aus den Overture-Parquets (siehe fetch_overture.py) und den Mapzen/AWS-Höhenkacheln die Spieldaten.

Aufruf: python tools/build_data.py <overture-dir> <kachel-cache> data/
Ausgabe: world.json (Straßengraph, Gebäude, Objekte, Höhenraster), ground.png (Bodenarten, 4 m/Pixel)
Koordinaten: Meter um ORIGIN, x = Osten, z = Süden. In world.json als Dezimeter-Ganzzahlen, delta-kodiert.
"""
import collections, heapq, io, json, math, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pyarrow.parquet as pq, requests, shapely
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
import shapely.ops
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

OV, CACHE, OUT = sys.argv[1:4]
LON0, LAT0 = 10.8664, 44.5320
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111120
W, S_, E, N = 10.755, 44.485, 10.990, 44.635
X0, X1, Z0, Z1 = (W - LON0) * KX, (E - LON0) * KX, -(N - LAT0) * KY, -(S_ - LAT0) * KY
PX = 4.0
CELL = 30.0
print("Ausdehnung m:", round(X1 - X0), round(Z1 - Z0))


def load(t):
    return pq.read_table(f"{OV}/{t}.parquet").to_pylist()


def proj(g):
    return shapely.transform(g, lambda a: np.column_stack(((a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KY)))


WORLD = shapely.box(X0 + 5, Z0 + 5, X1 - 5, Z1 - 5)


def geo(r):
    return proj(shapely.from_wkb(r["geometry"]))


def name(r):
    return (r.get("names") or {}).get("primary") or ""


def polys(g):
    if g.geom_type == "Polygon": return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]


def lines(g):
    if g.geom_type == "LineString": return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "LineString"]


def pseudo(x, y):
    v = math.sin(x * 12.9898 + y * 78.233) * 43758.5453
    return v - math.floor(v)


# ---------------------------------------------------------------- Höhen
def heights():
    z, n = 13, 2 ** 13
    tx = lambda lon: (lon + 180) / 360 * n
    ty = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    pad = 0.012
    a, b, c, d = int(tx(W - pad)), int(tx(E + pad)), int(ty(N + pad)), int(ty(S_ - pad))
    os.makedirs(CACHE, exist_ok=True)

    def tile(k):
        f = f"{CACHE}/{z}_{k[0]}_{k[1]}.png"
        if not os.path.exists(f):
            r = requests.get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{k[0]}/{k[1]}.png", timeout=60)
            r.raise_for_status()
            open(f, "wb").write(r.content)
        p = np.asarray(Image.open(f).convert("RGB")).astype(float)
        return k, p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768

    big = np.zeros(((d - c + 1) * 256, (b - a + 1) * 256))
    with ThreadPoolExecutor(8) as ex:
        for (i, j), t in ex.map(tile, [(i, j) for i in range(a, b + 1) for j in range(c, d + 1)]):
            big[(j - c) * 256:(j - c + 1) * 256, (i - a) * 256:(i - a + 1) * 256] = t
    mpp = 40075016 / n / 256 * math.cos(math.radians(LAT0))
    # Radar-Höhenmodelle enthalten Dächer und Bäume. In der Ebene stark glätten, in den Hügeln wenig.
    fine, mid, wide = (gaussian_filter(big, s / mpp) for s in (38, 90, 260))
    gy, gx = np.gradient(wide, mpp)
    slope = np.hypot(gx, gy)
    t = np.clip((slope - 0.02) / 0.05, 0, 1)
    sm = np.where(t < .5, wide + (mid - wide) * t * 2, mid + (fine - mid) * (t * 2 - 1))
    nx, nz = int((X1 - X0) / CELL) + 1, int((Z1 - Z0) / CELL) + 1
    lon = LON0 + (X0 + np.arange(nx) * CELL) / KX
    lat = LAT0 - (Z0 + np.arange(nz) * CELL) / KY
    px = (tx(lon) - a) * 256 - .5
    py = (np.array([ty(v) for v in lat]) - c) * 256 - .5
    PXX, PYY = np.meshgrid(px, py)
    return map_coordinates(sm, [PYY, PXX], order=1)


H = heights()
nz, nx = H.shape
print("Höhenraster", H.shape, "min/max", H.min().round(1), H.max().round(1))


def hat(x, z):
    fx, fz = np.clip((x - X0) / CELL, 0, nx - 1.001), np.clip((z - Z0) / CELL, 0, nz - 1.001)
    i, j = int(fx), int(fz); u, v = fx - i, fz - j
    return (H[j, i] * (1 - u) + H[j, i + 1] * u) * (1 - v) + (H[j + 1, i] * (1 - u) + H[j + 1, i + 1] * u) * v


# ---------------------------------------------------------------- Bodenarten
G = dict(grass=0, farm=1, vineyard=2, orchard=3, forest=4, urban=5, paved=6, park=7, pitch=8, water=9,
         bare=10, gravel=11, parking=12, scrub=13, cemetery=14, plaza=15, sand=16, meadow=17)
gw, gh = int((X1 - X0) / PX), int((Z1 - Z0) / PX)
img = Image.new("L", (gw, gh), G["farm"])
dr = ImageDraw.Draw(img)


def paint(g, code):
    for p in polys(g):
        if p.area < 12: continue
        pts = [((x - X0) / PX, (y - Z0) / PX) for x, y in p.exterior.coords]
        if not p.interiors:
            dr.polygon(pts, fill=code); continue
        x0, y0, x1, y1 = p.bounds
        ox, oy = max(0, int((x0 - X0) / PX) - 1), max(0, int((y0 - Z0) / PX) - 1)
        w, h = min(gw, int((x1 - X0) / PX) + 2) - ox, min(gh, int((y1 - Z0) / PX) + 2) - oy
        if w <= 0 or h <= 0: continue
        m = Image.new("1", (w, h)); md = ImageDraw.Draw(m)
        md.polygon([(a - ox, b - oy) for a, b in pts], fill=1)
        for r in p.interiors: md.polygon([((x - X0) / PX - ox, (y - Z0) / PX - oy) for x, y in r.coords], fill=0)
        img.paste(code, (ox, oy), m)


COVER = dict(forest="forest", shrub="scrub", crop="farm", urban="urban", barren="farm", grass="meadow", wetland="grass")
LUSE = dict(residential="urban", farmland="farm", grass="grass", vineyard="vineyard", pitch="pitch", park="park",
            orchard="orchard", farmyard="urban", garden="park", industrial="paved", school="urban", playground="park",
            meadow="meadow", pedestrian="plaza", retail="paved", kindergarten="park", works="paved", cemetery="cemetery",
            construction="bare", quarry="bare", commercial="paved", track="sand", plaza="plaza", village_green="park",
            plant_nursery="orchard", allotments="orchard", recreation_ground="park", grave_yard="cemetery", religious="plaza",
            hospital="urban", flowerbed="park", brownfield="bare", landfill="bare", greenfield="meadow", dog_park="park",
            golf_course="park", water_hazard="water", stadium="park", driving_range="park", bunker="sand", green="pitch")
layers = []
for r in load("land_cover"):
    g = geo(r)
    if g.intersects(WORLD): layers.append((0, -g.area, g, COVER[r["subtype"]]))
LU = load("land_use")
for r in LU:
    c = LUSE.get(r["class"])
    g = geo(r)
    if c and g.intersects(WORLD): layers.append((1, -g.area, g, c))
for r in load("land"):
    c = dict(wood="forest", forest="forest", scrub="scrub", grassland="meadow", grass="grass", sand="gravel", scree="bare",
             rock="bare", heath="scrub", shingle="gravel", wetland="grass").get(r["class"])
    g = geo(r)
    if c and g.intersects(WORLD): layers.append((2, -g.area, g, c))
INFRA = load("infrastructure")
for r in INFRA:
    if r["class"] in ("parking", "parking_space"):
        g = geo(r)
        if g.intersects(WORLD): layers.append((3, -g.area, g, "parking"))
for r in load("water"):
    g = geo(r)
    if not g.intersects(WORLD) or (r["level"] or 0) < 0: continue  # verrohrte Bäche bleiben unsichtbar
    if polys(g): layers.append((4, -g.area, g, "water"))
    elif r["class"] in ("river", "stream", "canal"): layers.append((4, 0, g.buffer(3.5 if r["class"] == "river" else 2.1), "water"))
layers.sort(key=lambda l: (l[0], l[1]))
for _, _, g, c in layers: paint(g, G[c])
ground = np.array(img)
os.makedirs(OUT, exist_ok=True)


def gat(x, z):
    return int(ground[min(gh - 1, max(0, int((z - Z0) / PX))), min(gw - 1, max(0, int((x - X0) / PX)))])


# ---------------------------------------------------------------- Straßen
CLS = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service",
       "track", "pedestrian", "cycleway", "footway", "raceway", "rail"]
WIDTH = dict(motorway=14, trunk=9.5, primary=9.5, secondary=8.4, tertiary=7.8, unclassified=6, residential=6.8, living_street=5.5,
             service=5, track=3.2, pedestrian=5, cycleway=2.4, footway=1.8, raceway=10, rail=3)
ONEWAY, LINK, ROUND, SIDEWALK, URBAN, PRIVATE = 1, 2, 4, 8, 16, 32
names, name_ix = [""], {"": 0}


def nid(s):
    if s not in name_ix: name_ix[s] = len(names); names.append(s)
    return name_ix[s]


BL = load("building")
bg = []
for r in BL:
    if r.get("is_underground"): continue
    g = geo(r)
    if not g.intersects(WORLD): continue
    for p in polys(g):
        p = Polygon(p.exterior).simplify(0.35)
        if p.area >= 14 and p.is_valid: bg.append((p, r))
btree = STRtree([b[0] for b in bg])
print("Gebäude", len(bg))


def at_value(rules, t, default=0):
    for x in rules or []:
        b = x.get("between")
        if not b or b[0] <= t <= b[1]: return x.get("value", x.get("values"))
    return default


edges, node_ix, node_xy = [], {}, []


def node(key, xy):
    if key not in node_ix: node_ix[key] = len(node_xy); node_xy.append(xy)
    return node_ix[key]


for r in load("segment"):
    rail = r["subtype"] == "rail"
    c = "rail" if rail else r["class"]
    if c == "unknown": c = "service"
    if c == "path": c = "footway"
    if c not in WIDTH or r.get("subclass") in ("sidewalk", "crosswalk", "cycle_crossing"): continue
    g = geo(r)
    if not g.within(WORLD): continue
    L = g.length
    if L < 1: continue
    ow = any((a.get("access_type") == "denied" and (a.get("when") or {}).get("heading") == "backward")
             for a in r.get("access_restrictions") or [])
    w = WIDTH[c]
    link = r.get("subclass") == "link"
    if link: w = 6.2
    if r.get("subclass") == "driveway": w = 3.6
    if r.get("subclass") == "alley": w = 4
    if r.get("subclass") == "parking_aisle": w = 6
    if name(r) == "Viale Enzo Ferrari": w = 8.5  # Werksstraße, Teil der Rennstrecken
    xy = list(g.coords)
    ring = False
    if len(xy) > 5:
        # Kreisverkehr: gleichmäßig gekrümmter Einbahnring
        A = np.array(xy); d = np.diff(A, axis=0); ang = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        ring = ow and abs(ang[-1] - ang[0]) / L > 1 / 45 and abs(ang[-1] - ang[0]) > .9 and not link
    if ow and not ring and not link and c in ("primary", "secondary", "tertiary"): w -= 1.4
    cons = sorted({(x["at"], x["connector_id"]) for x in r["connectors"]})
    if len(cons) < 2: continue
    for (t0, c0), (t1, c1) in zip(cons, cons[1:]):
        if (t1 - t0) * L < .3: continue
        p = shapely.ops.substring(g, t0, t1, normalized=True).simplify(.12)
        if p.geom_type != "LineString": continue
        tm = (t0 + t1) / 2
        fl = at_value(r["road_flags"], tm, []) or []
        lv = at_value(r["level_rules"], tm)
        if c in ("footway", "cycleway") and (lv or "is_bridge" in fl or "is_tunnel" in fl): continue
        if "is_under_construction" in fl or "is_abandoned" in fl: continue
        P = list(p.coords)
        edges.append(dict(c=c, w=w, f=(ow and ONEWAY) | (link and LINK) | (ring and ROUND), n=name(r), P=P, lv=lv or 0,
                          br="is_bridge" in fl, a=node(c0, P[0]), b=node(c1, P[-1]), cov="is_covered" in fl))

# Die Pista di Fiorano fehlt in Overture (highway=raceway). Ihre Mittellinie ist aus den Lücken zwischen den
# OSM-Grünflächen der Anlage abgelesen (Meter Ost/Nord um ORIGIN) und wird danach zwischen ihnen zentriert.
FIO = [(-897, 9), (-834, 98), (-774, 181), (-728, 234), (-680, 287), (-620, 350), (-560, 413), (-505, 475), (-468, 513),
       (-450, 545), (-438, 572), (-421, 580), (-405, 570), (-399, 545), (-396, 515), (-380, 490), (-363, 465), (-356, 430), (-364, 397),
       (-388, 374), (-420, 364), (-455, 367), (-495, 365), (-530, 345), (-555, 310), (-568, 262), (-567, 200), (-564, 140), (-574, 85),
       (-593, 57), (-620, 55), (-640, 82), (-664, 125), (-695, 180), (-729, 235), (-755, 275), (-768, 305), (-757, 328), (-725, 336), (-690, 352),
       (-640, 388), (-600, 425), (-560, 462), (-530, 492), (-519, 512), (-528, 531), (-548, 528), (-566, 503), (-600, 465), (-645, 430), (-700, 399),
       (-755, 384), (-800, 353), (-830, 300), (-844, 235), (-858, 200), (-900, 138), (-945, 72), (-975, 28), (-986, -2), (-975, -24), (-948, -29), (-921, -19)]


def catmull(P, step=6):
    out, n = [], len(P)
    for i in range(n):
        p0, p1, p2, p3 = (np.array(P[(i + k) % n], float) for k in (-1, 0, 1, 2))
        m = max(1, round(np.hypot(*(p2 - p1)) / step))
        for k in range(m):
            t = k / m
            out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out)


fio = catmull([(x, -y) for x, y in FIO])
area = shapely.box(-1050, -650, -330, 80)
greens = [p for r in LU if r["class"] in ("grass", "park") for p in polys(geo(r)) if p.intersects(area)]
gt = STRtree(greens)
for it in range(60):
    for i, p in enumerate(fio):
        q = Point(p); push = np.zeros(2)
        for k in gt.query(q.buffer(5.5)):
            gk = greens[k]; b = shapely.ops.nearest_points(gk.exterior, q)[0]; v = p - np.array(b.coords[0]); d = np.hypot(*v)
            if gk.contains(q): push -= v / (d + 1e-6) * min(1.2, d + .5)
            elif d < 5.5: push += v / (d + 1e-6) * (5.5 - d) * .35
        fio[i] = p + push
    fio = (np.roll(fio, 1, 0) + 2 * fio + np.roll(fio, -1, 0)) / 4 if it % 3 == 0 else fio
fl_ = np.vstack([fio, fio[:1]])
print("Pista di Fiorano Länge m:", round(LineString(fl_).length))
# In zwei Kanten teilen: Die zweite Hälfte führt über die Brücke.
half = len(fio) // 6
ks = [half, len(fio) // 2, len(fio) - 1]
idx = [0] + ks
fkeys = [f"fio{i}" for i in range(4)]
ring = np.roll(fio, 0, 0)
for q in range(4):
    a, b = idx[q], idx[q + 1] if q < 3 else len(fio)
    P = [tuple(ring[i % len(fio)]) for i in range(a, b + 1)]
    if len(P) < 2: continue
    edges.append(dict(c="raceway", w=10, f=ONEWAY, n="Pista di Fiorano", P=P, lv=1 if q == 2 else 0, br=False,
                      a=node(fkeys[q], P[0]), b=node(fkeys[(q + 1) % 4], P[-1]), cov=False))

# Die Wohnstraße endet in Wirklichkeit im Osten als Sackgasse. Im Spiel geht sie durch die Lücke zwischen den Häusern
# weiter und trifft über den vorhandenen Radweg auf die Via dei Navigatori.
def endet(e, p, r=3): return any(math.dist(p, q) < r for q in (e["P"][0], e["P"][-1]))


def knoten(e, p): return e["a"] if math.dist(p, e["P"][0]) < math.dist(p, e["P"][-1]) else e["b"]


ENDE, RAD, NAV = (231.5, 294), (273, 298), (281, 252)
stich = [e for e in edges if e["c"] == "residential" and endet(e, ENDE)]
rad = [e for e in edges if e["c"] == "cycleway" and endet(e, RAD) and endet(e, NAV)]
assert len(stich) == len(rad) == 1, "Durchgang nicht gefunden"
rad[0].update(c="residential", w=5.6, n="Via dei Navigatori")
P0, P1 = (min((e["P"][0], e["P"][-1]), key=lambda q: math.dist(p, q)) for e, p in ((stich[0], ENDE), (rad[0], RAD)))
edges.append(dict(stich[0], w=5.6, P=[P0, (241, 298.5), (252, 300.8), (264, 300.5), P1], a=knoten(stich[0], ENDE), b=knoten(rad[0], RAD)))

DRIVE = set(CLS[:9]) | {"raceway"}
# Kreuzungen ohne gemeinsamen Knoten = Über-/Unterführung. Untere Straße bleibt am Boden, obere wird angehoben.
CLEAR, RAMP = 5.8, 125.0
lift = collections.defaultdict(dict)  # Kante -> {Bogenlänge: True}
eg = [LineString(e["P"]) for e in edges]
et = STRtree(eg)
cross = 0
for i, e in enumerate(edges):
    if e["c"] not in DRIVE: continue
    for j in et.query(eg[i], predicate="crosses"):
        f = edges[j]
        if j <= i or f["c"] not in DRIVE | {"rail"}: continue
        X = eg[i].intersection(eg[j])
        for q in getattr(X, "geoms", [X]):
            if q.geom_type != "Point" or any(Point(node_xy[k]).distance(q) < 1 for k in (e["a"], e["b"], f["a"], f["b"])): continue
            if e["lv"] == f["lv"]: continue
            u, g_ = (e, eg[i]) if e["lv"] > f["lv"] else (f, eg[j])
            if u["c"] == "rail": continue
            u.setdefault("up", []).append((g_.project(q), CLEAR)); cross += 1
print("Über-/Unterführungen", cross)
# Kanten an Rampen verdichten und Anhebung im Graphen ausklingen lassen
adj = collections.defaultdict(list)
for i, e in enumerate(edges):
    if e["c"] in DRIVE or e["c"] == "track": adj[e["a"]].append(i); adj[e["b"]].append(i)
dist_node, pq_ = {}, []
for i, e in enumerate(edges):
    for s, _ in e.get("up", []):
        for n_, d in ((e["a"], s), (e["b"], eg[i].length - s)): heapq.heappush(pq_, (d, n_))
while pq_:
    d, n_ = heapq.heappop(pq_)
    if d > RAMP or n_ in dist_node: continue
    dist_node[n_] = d
    for i in adj[n_]:
        e = edges[i]; heapq.heappush(pq_, (d + eg[i].length, e["b"] if e["a"] == n_ else e["a"]))


def prof(d):
    t = min(1, max(0, 1 - (d - 12) / (RAMP - 12)))
    return CLEAR * t * t * (3 - 2 * t)


for i, e in enumerate(edges):
    if not (e["c"] in DRIVE or e["c"] == "track"): continue
    da, db = dist_node.get(e["a"], 1e9), dist_node.get(e["b"], 1e9)
    if min(da, db) > RAMP and "up" not in e: continue
    L = eg[i].length
    ds = sorted({*np.linspace(0, L, max(2, int(L / 9) + 1)), *(eg[i].project(Point(p)) for p in e["P"][1:-1])})
    ups = [s for s, _ in e.get("up", [])]
    e["P"] = [eg[i].interpolate(s).coords[0] for s in ds]
    e["y"] = [prof(min([da + s, db + L - s] + [abs(s - u) for u in ups])) for s in ds]
    eg[i] = LineString(e["P"])

# Breite an die Bebauung anpassen, Zufahrten vor Gebäuden kappen, Durchfahrten merken
passage = set()
keep = []
for i, e in enumerate(edges):
    if e["c"] == "rail" or "y" in e: keep.append(i); continue
    g = eg[i]
    hit = [k for k in btree.query(g, predicate="intersects")]
    drop = False
    for k in hit:
        inside = g.intersection(bg[k][0]).length
        if inside < 1.2: continue
        if e["c"] in ("footway", "cycleway", "pedestrian"): drop = inside > g.length * .3
        elif e["c"] in ("service", "track") and not e["cov"]:
            # endet im Gebäude oder läuft durch eine Halle: nur behalten, wenn der größte Teil frei ist
            if inside > g.length * .35: drop = True
            elif not (bg[k][0].contains(Point(e["P"][0])) or bg[k][0].contains(Point(e["P"][-1]))): passage.add(k)
        else: passage.add(k)
    if drop: continue
    mid = shapely.ops.substring(g, min(3, g.length * .2), max(g.length - 3, g.length * .8)) if g.length > 2 else g
    near = [bg[k][0] for k in btree.query(mid.buffer(e["w"] / 2 + .5)) if k not in passage and k not in hit]
    if near:
        cl = min(mid.distance(p) for p in near)
        e["w"] = max(2.6, min(e["w"], 2 * cl - .3))
    keep.append(i)
edges = [edges[i] for i in keep]; eg = [eg[i] for i in keep]
cent = np.array([[p.centroid.x, p.centroid.y] for p, _ in bg])
from scipy.spatial import cKDTree
bk = cKDTree(cent)
for e, g in zip(edges, eg):
    m = g.interpolate(.5, normalized=True)
    n_ = len(bk.query_ball_point((m.x, m.y), 55))
    if n_ >= 4 or gat(m.x, m.y) in (5, 6, 15): e["f"] |= URBAN
    if n_ >= 4 and e["c"] in ("primary", "secondary", "tertiary", "residential", "living_street", "unclassified") and not e["f"] & LINK:
        e["f"] |= SIDEWALK

# Bankette an Landstraßen und begrünte Kreisverkehrsinseln
vm = Image.new("1", (gw, gh)); vd = ImageDraw.Draw(vm)
for e in edges:
    if CLS.index(e["c"]) <= 6: vd.line([((x - X0) / PX, (y - Z0) / PX) for x, y in e["P"]], fill=1, width=max(3, round((e["w"] + 7) / PX)))
ground[np.asarray(vm) & np.isin(ground, [G["farm"], G["vineyard"], G["orchard"], G["meadow"]])] = G["grass"]
img = Image.fromarray(ground)
for p in shapely.ops.polygonize(shapely.unary_union([g for e, g in zip(edges, eg) if e["f"] & ROUND])):
    if p.area < 9000: paint(p.buffer(-2), G["park"])
img.save(f"{OUT}/ground.png", optimize=True)

enc = lambda v: int(round(v * 10))


def delta(P):
    out, px_, py_ = [], 0, 0
    for x, y in P:
        a, b = enc(x), enc(y); out += [a - px_, b - py_]; px_, py_ = a, b
    return out


roads, lifts = [], {}
for i, e in enumerate(edges):
    roads.append([CLS.index(e["c"]), enc(e["w"]), e["f"], nid(e["n"]), e["a"], e["b"]] + delta(e["P"]))
    if "y" in e: lifts[i] = [enc(v) for v in e["y"]]

# ---------------------------------------------------------------- Gebäude
KIND = ["house", "flats", "industrial", "church", "office", "farm", "canopy", "shed", "civic", "greenhouse", "works"]
CMAP = dict(industrial=2, warehouse=2, hangar=2, church=3, chapel=3, apartments=1, residential=1, terrace=0, detached=0, house=0,
            semidetached_house=0, garage=7, garages=7, shed=7, hut=7, kiosk=7, roof=6, shelter=6, school=8, kindergarten=8, university=8,
            hospital=8, civic=8, public=8, library=8, commercial=4, office=4, retail=4, supermarket=4, hotel=1, farm=5, farm_auxiliary=5,
            barn=5, cowshed=5, sty=5, greenhouse=9, parking=4, train_station=8, sports_centre=2, service=7, transformer_tower=7)
CMAP2 = dict(religious=3, commercial=4, education=8, medical=8, civic=8, entertainment=8, industrial=2, agricultural=5)
# Vor Ort anders als geschätzt: Punkt im Gebäude -> Art, Traufhöhe
HAND = {(202, 274): (1, 7.4), (190, 307): (1, 9.2), (138, 374): (1, 16.4), (148, 329): (1, 13), (160, 290): (1, 12.6),
        (218, 352): (8, 4.2), (226, 375): (8, 4), (205, 376): (8, 4), (64, 594): (1, 19), (37, 650): (1, 13.4), (56, 692): (1, 10.4), (-9, 602): (1, 10),
        (90, 758): (8, 8.6), (125, 723): (1, 15.8), (97, 712): (1, 7),
        (-35, 705): (0, 9.3), (-51, 677): (0, 7.2), (-82, 356): (1, 12.4), (-129, 399): (1, 9.3), (-394, 220): (4, 5.4)}
buildings, marks = [], {}
works = shapely.union_all([geo(r) for r in LU if name(r).startswith("Ferrari spa") or "Gestione Sportiva" in name(r)])
HALL = Point(-50, -130)  # große Halle am Viale Enzo Ferrari: im Spiel durchfahrbar
for k, (p, r) in enumerate(bg):
    c = p.representative_point(); A = p.area; gr = gat(c.x, c.y); h = r["height"]
    kd = CMAP.get(r["class"], CMAP2.get(r["subtype"], -1))
    if kd < 0:
        if A < 42: kd = 7
        elif gr in (6, 12) and A > 260 or A > 1300: kd = 2
        elif gr in (1, 2, 3, 17) and A > 330: kd = 5
        elif A > 330: kd = 1
        else: kd = 0
    u = pseudo(c.x, c.y)
    fl = r["num_floors"]
    if fl: h = max(h or 0, fl * 3.1)
    elif kd == 0: h = max(h or 0, 6.2 if u < .75 else 3.6 if A < 160 else 9) if not h or h < 5 else h
    elif kd == 1: h = h if h and h > 8 else (9.3 if u < .45 else 12.4 if u < .85 else 15.5)
    elif kd == 2: h = max(h or 0, 6.5 + u * 3 + min(4, A / 6000))
    elif kd == 3: h = max(h or 0, 6 if A < 90 else 11)
    elif kd in (4, 8): h = max(h or 0, 4.5 if A < 120 else 7.5)
    elif kd == 7: h = min(h or 2.7, 3.2)
    elif kd == 6: h = min(max(h or 4.5, 3.8), 6)
    else: h = h or 5
    kd, h = next((v for q, v in HAND.items() if p.contains(Point(q))), (kd, h))
    if kd in (1, 2, 4) and works.contains(c): kd = 10
    if p.contains(HALL): marks[len(buildings)] = "WERKSHALLE"
    if k in passage and kd != 6: kd += 20  # Durchfahrt: Erdgeschoss offen
    q = shapely.set_precision(p, .1).simplify(.2)
    if q.geom_type != "Polygon" or q.is_empty: continue
    q = shapely.geometry.polygon.orient(q, 1)
    if name(r) and len(buildings) not in marks: marks[len(buildings)] = name(r)
    buildings.append([kd, enc(h)] + delta(list(q.exterior.coords)[:-1]))

# ---------------------------------------------------------------- Objekte
pts = collections.defaultdict(list)
road_tree = STRtree(eg)


def clear_of_road(p, m=.4):
    for k in road_tree.query(p.buffer(8)):
        if edges[k]["c"] in DRIVE and eg[k].distance(p) < edges[k]["w"] / 2 + m: return False
    return True


for r in load("land"):
    if r["class"] in ("tree", "tree_row"):
        g = geo(r)
        if not g.intersects(WORLD): continue
        P = [g] if g.geom_type == "Point" else [l.interpolate(d) for l in lines(g) for d in np.arange(0, l.length, 8)]
        pts["tree"] += [(p.x, p.y) for p in P if clear_of_road(p)]
for r in INFRA:
    k = dict(street_lamp="lamp", traffic_signals="signal", bus_stop="bus", crossing="zebra", power_tower="pylon", bench="bench",
             recycling="bin", fountain="fountain").get(r["class"])
    if not k: continue
    g = geo(r).centroid
    if g.within(WORLD): pts[k].append((g.x, g.y))
barr = []
for r in INFRA:
    k = dict(fence=0, wall=1, hedge=2, retaining_wall=1, city_wall=1, guard_rail=3).get(r["class"])
    if k is None: continue
    g = geo(r)
    if g.distance(Point(0, 0)) > 6000: continue
    if polys(g): g = shapely.MultiLineString([p.exterior for p in polys(g)])
    cut = shapely.union_all([eg[q].buffer(edges[q]["w"] / 2 + 1) for q in road_tree.query(g) if edges[q]["c"] != "rail"])
    for l in lines(g.difference(cut) if not cut.is_empty else g):
        if l.length > 4: barr.append([k] + delta(l.simplify(.3).coords))
power = [delta(l.coords) for r in INFRA if r["class"] == "power_line" for l in lines(geo(r)) if l.intersects(WORLD)]

FOOD = re.compile("restaurant|bar$|pizz|cafe|coffee|hotel|supermarket|museum|pharmacy|gas_station|bank|store|shop|bakery|ice_cream|dealer|bed_and|"
                  "gym|library|trattoria|souvenir|winery|car_rental|racing|gelat|pub$|florist|optic|hair|tobacco", re.I)
shops, seen = [], set()
for r in sorted(load("place"), key=lambda r: -(r["confidence"] or 0)):
    cat = (r.get("categories") or {}).get("primary") or ((r.get("taxonomy") or {}).get("primary")) or r.get("basic_category") or ""
    g = geo(r); n = name(r).strip()
    if not n or not FOOD.search(cat) or (r["confidence"] or 0) < .6 or len(n) > 30: continue
    if g.distance(Point(0, 0)) > 2600 or n.lower() in seen: continue
    seen.add(n.lower()); shops.append([enc(g.x), enc(g.y), n])
shops = shops[:320]

comuni = []
for r in load("division_area"):
    if r["subtype"] == "locality" or r["subtype"] == "localadmin":
        g = geo(r)
        if g.intersects(WORLD) and name(r):
            comuni.append([name(r)] + [delta(p.simplify(12).exterior.coords) for p in polys(g.intersection(WORLD.buffer(5)))])
towns = []
for r in load("division"):
    g = geo(r)
    if g.within(WORLD) and name(r): towns.append([enc(g.x), enc(g.y), name(r), r["subtype"], r.get("population") or 0])

hi = np.round(H * 10).astype(int)
hd = np.diff(hi, axis=1, prepend=0)
world = dict(origin=[LON0, LAT0], kx=KX, ky=KY, bounds=[X0, Z0, X1, Z1], px=PX, gw=gw, gh=gh, cell=CELL, nx=nx, nz=nz,
             heights=hd.ravel().tolist(), classes=CLS, names=names, roads=roads, lifts=lifts, nodes=len(node_xy),
             buildings=buildings, marks=marks, points={k: delta(sorted(set(v))) for k, v in pts.items()}, barriers=barr, power=power,
             shops=shops, comuni=comuni, towns=towns, ground=G)
s = json.dumps(world, separators=(",", ":"), ensure_ascii=False, default=lambda o: o.item())
open(f"{OUT}/world.json", "w").write(s)
import gzip
print("Straßen", len(roads), "Durchfahrten", len(passage), "Gebäude", len(buildings), {k: len(v) for k, v in pts.items()}, "Barrieren", len(barr),
      "Läden", len(shops), [c[0] for c in comuni])
print("world.json MB", len(s) / 1e6, "gzip", len(gzip.compress(s.encode())) / 1e6, "ground.png", os.path.getsize(f"{OUT}/ground.png") / 1e6)
