"""Step 2. Street blocks with slope, height, plow route. Usage: build_blocks.py <work folder> <dem folder> <site/data>
Writes <work>/blocks.ndjson (for build_tiles.mjs), the search files and data/build.json (what was cut, how well the slope method agrees)."""
import json, re, sys, collections, os
import numpy as np
from shapely.geometry import LineString, Point, shape
from shapely.strtree import STRtree
from demlib import Dem, resample, KX, KY
W, DEM, OUT = sys.argv[1:4]
L = lambda n: json.load(open(f'{W}/{n}.json'))
dem = Dem(DEM); FT = 3.28084; cut = collections.Counter(); blocks = []
CITIES = ['Seattle', 'King County'] + sorted({x['properties']['CITYNAME'] for x in L('cities')} - {'Seattle', 'King County'}); CI = {c: i for i, c in enumerate(CITIES)}

def title(s):
    s = re.sub(r"[A-Za-z']+", lambda m: m[0].capitalize(), s.lower())
    s = re.sub(r'(\d)(St|Nd|Rd|Th)\b', lambda m: m[1] + m[2].lower(), s)
    return re.sub(r'\b(Nw|Ne|Sw|Se)\b', lambda m: m[0].upper(), s)
def heights(c):
    n, lo, la = resample(c); return n, dem.at(lo, la) * FT, lo, la

# Seattle: the city's own slope number. Our method is run beside it, only to measure how well it agrees.
ours, theirs = [], []
for x in L('seattle'):
    p, c = x['properties'], x['geometry']['coordinates']
    if p['STATUS'] in ('OUTSVC', 'PLANNED', 'UNDERCONS'): cut['Seattle: not in service'] += 1; continue
    n, z, _, _ = heights(c); s = p['SLOPE_PCT']
    if s is not None and n >= 15: theirs.append(s); ours.append(abs(z[-1] - z[0]) / FT / n * 100)
    a, b = title(p['XSTRLO'] or ''), title(p['XSTRHI'] or '')
    blocks.append(dict(n=title(p['ONSTREET'] or 'Street'), b=f'{a} to {b}' if a and b else '', k=p['BLOCKNBR'] or 0, c=0, s=s, z=z, g=c, m=1 if (p['ARTCLASS'] or 0) > 0 else 0, len=n))
ours, theirs = np.array(ours), np.array(theirs)
agree = dict(blocks=len(ours), r=round(float(np.corrcoef(ours, theirs)[0, 1]), 3), typical_miss=round(float(abs(ours - theirs).mean()), 2), within2=round(float((abs(ours - theirs) <= 2).mean() * 100), 1),
             steep_city=int((theirs >= 10).sum()), steep_found=int(((ours >= 9.5) & (theirs >= 10)).sum()))

# The rest of King County: slope worked out end to end from USGS heights, long roads cut into pieces of about 200 m
for x in L('kc'):
    p, g = x['properties'], x['geometry']; city = p['CITY_L']
    if city == 'Seattle': cut['county copy of Seattle streets'] += 1; continue
    if city not in CI: cut['outside King County'] += 1; continue
    if p['KC_FCC_ID'] == 'F' or p['CFCC_ID'] in ('A63',) or 'Ramp' in p['FULLNAME_L']: cut['freeways and ramps'] += 1; continue
    if re.search(r'(\dfy|Ferry Route)$', p['FULLNAME_L'].strip()): cut['ferry routes'] += 1; continue
    if p['CFCC_ID'] in ('A70', 'A71', 'A73', 'A75', 'A5', 'A20') and p['CFCC_ID'] != 'A20': cut['alleys, walkways, parking access'] += 1; continue
    for c in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        total, _, _ = resample(c); parts = max(1, round(total / 200)) if total > 300 else 1
        nums = [v for v in (p['FR_ADD_L_T'], p['TO_ADD_L_T'], p['FR_ADD_R_T'], p['TO_ADD_R_T']) if v]
        lo, hi = (min(nums), max(nums)) if nums else (0, 0)
        ls = LineString([(a * KX, b * KY) for a, b, *_ in c])
        rev = bool(p['FR_ADD_L_T'] and p['TO_ADD_L_T'] and p['FR_ADD_L_T'] > p['TO_ADD_L_T'])
        for i in range(parts):
            if parts == 1: q = [v[:2] for v in c]
            else:
                a, b = total * i / parts, total * (i + 1) / parts; q = [ls.interpolate(a)] ; at = 0
                for u, v in zip(ls.coords, ls.coords[1:]):
                    at += ((u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2) ** .5
                    if a < at < b: q.append(Point(v))
                q = [[r.x / KX, r.y / KY] for r in q + [ls.interpolate(b)]]
            n, z, _, _ = heights(q)
            if n < 3: continue
            s = round(abs(z[-1] - z[0]) / FT / n * 100) if n >= 15 else None
            if s is not None and s > 35: cut['slope over 35%: shown as not worked out'] += 1; s = None
            f = (i + .5) / parts; f = 1 - f if rev else f
            blocks.append(dict(n=p['FULLNAME_L'].strip(), b='', k=int(lo + (hi - lo) * f) if lo else 0, c=CI[city], s=s, z=z, g=q, m=1 if p['KC_FCC_ID'] in 'PMC' else 0, len=n))
print(len(blocks), cut, agree)

# Plow routes: a block is on a route when two of its three inner points lie within 15 m of the route line
ROUTES = [('sea', 'plow_sea', lambda p: str(p['SI_LOS']), 'Seattle'), ('bel', 'plow_bel', lambda p: {'Primary': '1', 'Secondary': '2', 'Tertiary': '3', '': None}.get(p['SnowResponsePriorityCode'], 'n'), 'Bellevue'),
          ('kir', 'plow_kir', lambda p: (re.search(r'PRI(\d)', p['SNOWROUTET'] or '') or [0, 'n'])[1], 'Kirkland'), ('bur', 'plow_bur', lambda p: {'Primary': '1', 'Secondary': '2'}.get(p['RTE_PRIOR'], 'n'), 'Burien'),
          ('ken', 'plow_kent', lambda p: {'Primary': '1', 'Secondary': '2', '3rd Priority': '3'}.get(p['RouteCategory'], 'n'), 'Kent'), ('red', None, None, 'Redmond'), ('kc', 'plow_kc', lambda p: str(p['Categories']), 'King County')]
XY = []
for b in blocks:
    l = LineString([(u * KX, v * KY) for u, v, *_ in b['g']]); XY.append([l.interpolate(f, normalized=True) for f in (.25, .5, .75)])
flat = [p for t in XY for p in t]; tree_pts = STRtree(flat)
stats = {}
for key, name, prio, who in ROUTES:
    if key == 'red': src = [(x['line'], x['prio'][0]) for x in json.load(open(os.path.join(os.path.dirname(__file__), 'storm_raw/raw_redmond_routes.json')))]
    else: src = [(c, prio(x['properties'])) for x in L(name) for c in ([x['geometry']['coordinates']] if x['geometry']['type'] == 'LineString' else x['geometry']['coordinates'])]
    hit = collections.defaultdict(collections.Counter)
    for c, pr in src:
        if pr is None or len(c) < 2: continue
        for i in tree_pts.query(LineString([(u * KX, v * KY) for u, v, *_ in c]), predicate='dwithin', distance=15): hit[i // 3][(pr, i % 3)] = 1
    k = 0
    for i, h in hit.items():
        if len({t for _, t in h}) >= 2 and 'p' not in blocks[i]: blocks[i]['p'] = key + min(pr for pr, _ in h); k += 1
    stats[who] = k
print(stats)

os.makedirs(OUT + '/search', exist_ok=True)
with open(f'{W}/blocks.ndjson', 'w') as f:
    for i, b in enumerate(blocks, 1):
        z = b.pop('z'); m = XY[i - 1][1]; b['mid'] = [round(m.x / KX, 5), round(m.y / KY, 5)]
        b.update(id=i, e=int(round(float(np.mean(z)))), lo=int(round(float(min(z)))), hi=int(round(float(max(z)))), g=[[round(u, 6), round(v, 6)] for u, v, *_ in b['g']], len=round(b['len']))
        f.write(json.dumps(b, separators=(',', ':')) + '\n')

# Search: one list of street names, and the blocks of each street in small files by the first two letters or digits
core = lambda n: (re.sub(r'^(N|S|E|W|NE|NW|SE|SW)\s+(?=\S)', '', n).lower() + '__'); shard = lambda n: re.sub(r'[^a-z0-9]', '_', core(n)[:2])
st = collections.defaultdict(list)
for i, b in enumerate(blocks, 1):
    if b['n'] not in ('Unnamed', 'Private Rd', 'Access Rd', 'Street'): st[(b['n'], b['c'])].append([b['k'], *b['mid'], i])
names, sh = [], collections.defaultdict(dict)
for (n, c), v in sorted(st.items()):
    v.sort(); names.append([n, c]); sh[shard(n)][f'{n}|{c}'] = v
json.dump({'cities': CITIES, 'streets': names}, open(OUT + '/search/names.json', 'w'), separators=(',', ':'))
for k, v in sh.items(): json.dump(v, open(f'{OUT}/search/s_{k}.json', 'w'), separators=(',', ':'))
KEEP = {330, 660, 661, 662, 663, 390, 570, 500, 510, 690, 600, 240, 180, 480}
pl = [[x['properties']['NAME'].strip(), *x['geometry']['coordinates'][:2], 0] for x in L('poi') if x['properties']['CODE'] in KEEP]
area = lambda x: shape(x['geometry']).representative_point()
pl += [[x['properties']['S_HOOD'], round(area(x).x, 5), round(area(x).y, 5), 1] for x in L('hoods') if x['properties']['S_HOOD']]
# names people use that are in no list above
pl += [['West Seattle', -122.3868, 47.5612, 1], ['Capitol Hill', -122.3208, 47.619, 1], ['Downtown Seattle', -122.3375, 47.6117, 1], ['Sea-Tac Airport', -122.302, 47.4435, 0], ['University of Washington', -122.3095, 47.656, 0], ['Snoqualmie Pass', -121.413, 47.424, 0]]
big = {}
for x in L('cities'):
    g = shape(x['geometry']); n = x['properties']['CITYNAME']
    if n not in ('King County',) and (n not in big or g.area > big[n].area): big[n] = g
pl += [[n, round(g.representative_point().x, 5), round(g.representative_point().y, 5), 2] for n, g in big.items()]
json.dump(sorted(pl), open(OUT + '/search/places.json', 'w'), separators=(',', ':'))
sl = [b['s'] for b in blocks]
json.dump({'blocks': len(blocks), 'steep10': sum(1 for s in sl if s is not None and s >= 10), 'no_slope': sum(s is None for s in sl), 'cut': cut, 'agree': agree, 'routes': stats,
           'by_city': {CITIES[c]: n for c, n in collections.Counter(b['c'] for b in blocks).most_common()}}, open(OUT + '/build.json', 'w'), indent=1)
print(len(names), 'streets', len(sh), 'shards', len(pl), 'places')
