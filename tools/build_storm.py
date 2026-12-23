"""Step 5. The 20-21 Dec 2026 storm: snow model, saved records per block, and the proof numbers.
Usage: build_storm.py <work folder> <dem folder> <site/data> [<raw folder> <id> <name> <from> <to>]
The last five are for a later storm: a folder made by storm_from_saves.py, "2027-01-05", "5-6 Jan 2027", and its first and last second."""
import json, os, sys, collections, math
import numpy as np, rasterio
from PIL import Image
from scipy.stats import fisher_exact, mannwhitneyu
from shapely.geometry import LineString, Point, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import contains_xy
import snow
from demlib import Dem, KX, KY
W, DEM, OUT = sys.argv[1:4]; RAW, SID, NAME, FROM, TO = sys.argv[4:9] if len(sys.argv) > 4 else (os.path.join(os.path.dirname(__file__), 'storm_raw'), '2026-12-20', '20–21 Dec 2026', 1797796800, 1797980400); D = f'{OUT}/storms/{SID}'; os.makedirs(D, exist_ok=True)
J = lambda n: json.load(open(f'{RAW}/{n}.json'))
def save(n, d): json.dump(d, open(f'{D}/{n}.json', 'w'), separators=(',', ':')); print(n, os.path.getsize(f'{D}/{n}.json'))
m = lambda c: [(a * KX, b * KY) for a, b, *_ in c]
B = [json.loads(l) for l in open(f'{W}/blocks.ndjson')]; G = [LineString(m(b['g'])) for b in B]; T = STRtree(G)
S = np.array([-1 if b['s'] is None else b['s'] for b in B]); MID = np.array([b['mid'] for b in B]); E = np.array([b['e'] for b in B], float); C = np.array([b['c'] for b in B])

# 1. snow model. A report's place is rounded to 0.01 degree, so its height is the middle height inside that square.
R = {-1: rasterio.open(f'{DEM}/w123.tif'), 1: rasterio.open(f'{DEM}/w122.tif')}
def height(lo, la):
    r = R[-1 if lo < -122 else 1]; a, b = r.index(lo - .005, la + .005), r.index(lo + .005, la - .005)
    return float(np.median(r.read(1, window=((a[0], b[0]), (a[1], b[1]))))) * 3.28084
x0, y0, x1, y1 = snow.BOX; rep = [r for r in J('snow_reports') if x0 < r['lon'] < x1 and y0 < r['lat'] < y1]
for r in rep: r['ft'] = round(height(r['lon'], r['lat']))
rows = np.array([[r['lon'], r['lat'], r['in'], r['ft']] for r in rep], float); coef = snow.fit(rows); loo = snow.leave_one_out(rows); miss = abs(loo - rows[:, 2])
print('snow', len(rows), coef, 'typical miss', miss.mean(), 'median', np.median(miss), 'r', np.corrcoef(loo, rows[:, 2])[0, 1])
save('snow', {'a': round(float(coef[0]), 4), 'b': round(float(coef[1]), 4), 'miss': round(float(miss.mean()), 1), 'worst': round(float(miss.max()), 1), 'capFt': snow.CAP_FT, 'farKm': snow.FAR_KM, 'soft': snow.SOFT,
              'reports': [{k: r[k] for k in ('t', 'in', 'lon', 'lat', 'ft', 'place', 'by')} for r in rep]})
EST = snow.estimate(MID[:, 0], MID[:, 1], E, rows, coef)

# 2. snow picture: one flat blue step per depth band, drawn on the web map's own grid
dem = Dem(DEM); w, s, e, n = -122.56, 47.07, -121.4, 47.80; merc = lambda a: math.asinh(math.tan(math.radians(a))); PW = 1160; PH = round(PW * (merc(n) - merc(s)) / math.radians(e - w))
lo = w + (np.arange(PW) + .5) / PW * (e - w); la = np.degrees(np.arctan(np.sinh(merc(n) - (np.arange(PH) + .5) / PH * (merc(n) - merc(s))))); gx, gy = np.meshgrid(lo, la)
ft = dem.at(gx, gy) * 3.28084; v = np.concatenate([snow.estimate(gx[i], gy[i], ft[i], rows, coef) for i in range(PH)]).reshape(PH, PW)
county = unary_union([shape(x['geometry']).buffer(0) for x in json.load(open(f'{W}/cities.json'))]); water = unary_union([shape(x['geometry']).buffer(0) for x in json.load(open(f'{W}/water.json')) if x['properties']['WATER'] == 'Water'])
v[~contains_xy(county, gx, gy) | contains_xy(water, gx, gy)] = np.nan
BANDS = [1, 2, 3, 4, 5]
for theme, cols in (('light', ['#d3e6f3', '#a9cde6', '#79aed3', '#4b8bbb', '#256a9f']), ('dark', ['#16384f', '#1d5273', '#2a7099', '#4391bd', '#76b7dc'])):
    img = np.zeros((PH, PW, 4), 'uint8')
    for lo_, c in zip(BANDS, cols): img[np.nan_to_num(v, nan=-1) >= lo_] = [*bytes.fromhex(c[1:]), 255]
    Image.fromarray(img).quantize(8).save(f'{D}/snow_{theme}.png', optimize=True)
json.dump({'corners': [[w, n], [e, n], [e, s], [w, s]], 'bands': BANDS}, open(f'{D}/snow_picture.json', 'w'))

# 3. plow records. One latest time per block and source; nothing here says a street was never served.
plow = {}
def put(i, src, t):
    if str(B[i]['id']) not in plow or plow[str(B[i]['id'])][1] < t: plow[str(B[i]['id'])] = [src, t]
for _, t, x, y, _ in J('raw_redmond_trucks'):
    p = Point(x * KX, y * KY); i = int(T.nearest(p))
    if G[i].distance(p) < 14: put(i, 'red', t)
def lines(rows, src, dist):
    for t, c in rows:
        if len(c) < 2: continue
        l = LineString(m(c))
        for i in T.query(l, predicate='dwithin', distance=dist):
            if sum(l.distance(G[i].interpolate(f, normalized=True)) < dist for f in (.25, .5, .75)) >= 2: put(int(i), src, t)
lines([(t, c) for t, _, c in J('raw_kc_trucks')], 'kc', 14); lines([(t, c) for _, t, c in J('raw_kirkland')], 'kir', 9)
if os.path.exists(f'{RAW}/raw_seattle_trucks.json'): lines([(t, c) for t, _, c in J('raw_seattle_trucks')], 'sea', 12)
print('plow', collections.Counter(p[0] for p in plow.values())); 
BY = {str(b['id']): b['g'] for b in B}   # {source: [[block id, time, [lon, lat, lon, lat, ...]], ...]}
save('plows', {src: [[int(k), v[1], [round(z, 5) for p in BY[k] for z in p[:2]]] for k, v in plow.items() if v[0] == src] for src in ('red', 'kc', 'kir', 'sea')})
q = J('requests'); K = q['kinds']; keep = {K.index('Snow and Ice'): 'snow', K.index('Vegetation Near Power Lines'): 'branch'}
save('reports', {'city': [[keep[k], t, x, y] for k, t, x, y in q['rows'] if k in keep] + [['wires', t, x, y] for t, x, y in J('wires_down')] + [['mvi', t, x, y] for t, x, y in J('crash_calls')], 'closures': J('closures_kc'), 'power': J('power')})

# 4. proof. "By a steep block" = any block of 10% or more within 100 m of the point.
def near(x, y, r=100):
    i = T.query(Point(x * KX, y * KY), predicate='dwithin', distance=r); return i
def look(pts, r=100, cutp=10, inches=2):
    out = []
    for x, y in pts:
        i = near(x, y, r)
        if not len(i): continue
        st = S[i] >= cutp; wet = np.nan_to_num(EST[i], nan=-1) >= inches; out.append((bool(st.any()), bool((st & wet).any()), float(np.nanmean(EST[i])), bool(wet.any())))
    return out
sn = [(x, y) for k, _, x, y in q['rows'] if K[k] == 'Snow and Ice']; ot = [(x, y) for k, _, x, y in q['rows'] if K[k] != 'Snow and Ice']
rng = np.random.default_rng(1); sea = np.flatnonzero(C == 0); allb = [tuple(MID[i]) for i in sea]
def table(a, b, j):
    x, y = sum(r[j] for r in a), sum(r[j] for r in b); o, p = fisher_exact([[x, len(a) - x], [y, len(b) - y]]); return dict(snow=[x, len(a)], other=[y, len(b)], odds=round(float(o), 2), p=float(f'{p:.2g}'))
proof = {}; a, b, z = look(sn), look(ot), look(allb)
proof['steep'] = table(a, b, 0); proof['steep_snowy'] = table(a, b, 1); proof['all_blocks'] = {'steep': [sum(r[0] for r in z), len(z)], 'steep_snowy': [sum(r[1] for r in z), len(z)], 'snowy': [sum(r[3] for r in z), len(z)]}
proof['snowy'] = table(a, b, 3)
for k in ('steep', 'steep_snowy', 'snowy'):
    n1, n2 = proof[k]['snow'][0], proof['all_blocks'][k][0]; proof[k]['p_vs_blocks'] = float(f'{fisher_exact([[n1, len(a) - n1], [n2, len(z) - n2]])[1]:.2g}')
se, oe = [r[2] for r in a], [r[2] for r in b]; proof['inches'] = {'snow': round(float(np.median(se)), 1), 'other': round(float(np.median(oe)), 1), 'blocks': round(float(np.nanmedian(EST[sea])), 1), 'p': float(f'{mannwhitneyu(se, oe)[1]:.2g}')}
proof['other_settings'] = [{'metres': r, 'percent': c, **{k: v for k, v in table(look(sn, r, c), look(ot, r, c), 0).items()}} for r in (50, 100, 150) for c in (8, 10, 12)]
# county closures against stretches of the same length on other county-kept main roads
cl = J('closures_kc'); hits = []; L_ = []
for c in cl:
    g = unary_union([LineString(m(l)) for l in c['lines'] if len(l) > 1]); i = T.query(g.buffer(12, cap_style='flat'), predicate='intersects'); i = [k for k in i if g.distance(G[k].interpolate(.5, normalized=True)) < 15]
    c['steepest'] = int(S[i].max()) if len(i) else None; c['est'] = None if not len(i) or np.isnan(EST[i]).all() else round(float(np.nanmean(EST[i])), 1); hits.append(c); L_.append(g.length)
by = collections.defaultdict(list)
for k, bl in enumerate(B):
    if bl['c'] == 1 and bl['m']: by[bl['n']].append(k)
pool = [k for v_ in by.values() for k in v_]; base = []
for t in range(1000):
    k = pool[rng.integers(len(pool))]; half = L_[rng.integers(len(L_))] / 2; c0 = G[k].interpolate(.5, normalized=True)
    base.append(max(S[j] for j in by[B[k]['n']] if G[j].interpolate(.5, normalized=True).distance(c0) <= half + 1))
ok = [c for c in hits if c['steepest'] is not None]
proof['closures'] = {'n': len(ok), 'of': len(cl), 'steep': sum(c['steepest'] >= 10 for c in ok), 'usual': round(100 * float(np.mean(np.array(base) >= 10))), 'list': [{'name': c['name'], 'steepest': c['steepest'], 'est': c['est']} for c in hits]}
def spot(name, a_, b_, note, url):
    i = [k for k in sea if B[k]['n'] == a_ and b_(B[k])]; j = max(i, key=lambda k: S[k]); return {'name': name, 'steepest': int(S[j]), 'block': B[j]['n'] + ', ' + B[j]['b'], 'est': round(float(EST[j]), 1), 'note': note, 'id': B[j]['id'], 'at': B[j]['mid'], 'url': url}
WSB = 'https://westseattleblog.com/2026/12/west-seattle-westher-snow-and-sleet/'
proof['named'] = [] if SID != '2026-12-20' else [spot('Highland Park Way SW hill', 'Highland Park Way SW', lambda b: True, 'Closed 20 Dec, trees down', WSB), spot('SW Barton St, up to Delridge', 'SW Barton St', lambda b: 2000 <= b['k'] <= 2600, 'Buses stuck 20 Dec', WSB),
                  spot('SW Henderson St at 25th', 'SW Henderson St', lambda b: 2300 <= b['k'] <= 2600, 'Buses stuck 20 Dec', WSB), spot('SW Hanford St, California to 42nd', 'SW Hanford St', lambda b: 4100 <= b['k'] <= 4300, 'Blocked 20 Dec, tree and pole down', WSB)]
json.dump(proof, open(f'{D}/proof.json', 'w'), indent=1); show = dict(proof); show['closures'] = {k: v for k, v in proof['closures'].items() if k != 'list'}; print(json.dumps(show, indent=0)); [print(c['name'][:70], c['steepest'], c['est']) for c in hits]
LIST = f'{OUT}/storms/list.json'; others = [x for x in (json.load(open(LIST)) if os.path.exists(LIST) else []) if x['id'] != SID]   # newest first; take a word out of "plows" to switch that source off
json.dump(sorted(others + [{'id': SID, 'name': NAME, 'from': int(FROM), 'to': int(TO), 'plows': ['red', 'kc', 'kir'] + (['sea'] if any(v[0] == 'sea' for v in plow.values()) else [])}], key=lambda x: x['id'], reverse=True), open(LIST, 'w'), ensure_ascii=False)
print('blocks steep and 2 in or more:', int(((S >= 10) & (EST >= 2)).sum()), 'no estimate', int(np.isnan(EST).sum()))
