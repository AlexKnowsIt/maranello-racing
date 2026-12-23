"""Lädt den Kartenausschnitt aus Overture Maps (S3, anonym) als Parquet nach <outdir>.

Aufruf: python tools/fetch_overture.py <outdir>
Overture enthält die OpenStreetMap-Daten (ODbL) in einem per HTTP-Range lesbaren Format,
deshalb werden nur die passenden Row-Groups übertragen statt des ganzen Planeten.
"""
import io, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, requests

RELEASE = "2026-12-16.0"
BBOX = (10.74, 44.46, 11.01, 44.64)  # W, S, E, N
HOST = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"
THEMES = {
    "segment": "transportation", "connector": "transportation", "building": "buildings",
    "building_part": "buildings", "land_use": "base", "land": "base", "water": "base",
    "infrastructure": "base", "land_cover": "base", "place": "places", "division_area": "divisions",
    "division": "divisions",
}
S = requests.Session()
S.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=64, max_retries=5))


class RangeFile(io.RawIOBase):
    def __init__(self, key):
        self.url, self.pos = HOST + key, 0
        self.size = int(S.head(self.url, timeout=60).headers["Content-Length"])

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, o, w=0):
        self.pos = o if w == 0 else self.pos + o if w == 1 else self.size + o
        return self.pos

    def read(self, n=-1):
        n = self.size - self.pos if n < 0 else min(n, self.size - self.pos)
        if n <= 0: return b""
        r = S.get(self.url, headers={"Range": f"bytes={self.pos}-{self.pos + n - 1}"}, timeout=180)
        r.raise_for_status()
        self.pos += len(r.content)
        return r.content


def keys(prefix):
    out, tok = [], None
    while True:
        p = {"list-type": 2, "prefix": prefix}
        if tok: p["continuation-token"] = tok
        t = S.get(HOST, params=p, timeout=60).text
        out += re.findall(r"<Key>([^<]+\.parquet)</Key>", t)
        m = re.search(r"<NextContinuationToken>([^<]+)", t)
        if not m: return out
        tok = m[1]


def part(key):
    pf = pq.ParquetFile(RangeFile(key))
    md, hit = pf.metadata, []
    idx = {md.schema.column(i).path: i for i in range(md.num_columns)}
    for g in range(md.num_row_groups):
        st = lambda c: md.row_group(g).column(idx["bbox." + c]).statistics
        if (st("xmin").min <= BBOX[2] and st("xmax").max >= BBOX[0]
                and st("ymin").min <= BBOX[3] and st("ymax").max >= BBOX[1]):
            hit.append(g)
    if not hit: return None
    t = pf.read_row_groups(hit)
    b = t["bbox"].combine_chunks()
    f = lambda c: pc.struct_field(b, c)
    m = pc.and_(pc.and_(pc.less_equal(f("xmin"), BBOX[2]), pc.greater_equal(f("xmax"), BBOX[0])),
                pc.and_(pc.less_equal(f("ymin"), BBOX[3]), pc.greater_equal(f("ymax"), BBOX[1])))
    return t.filter(m)


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for typ, theme in THEMES.items():
        dst = f"{out}/{typ}.parquet"
        if os.path.exists(dst): continue
        with ThreadPoolExecutor(24) as ex:
            ts = [t for t in ex.map(part, keys(f"release/{RELEASE}/theme={theme}/type={typ}/")) if t is not None and len(t)]
        if not ts: print(typ, 0); continue
        t = pa.concat_tables(ts, promote_options="permissive")
        pq.write_table(t, dst)
        print(typ, len(t), flush=True)
