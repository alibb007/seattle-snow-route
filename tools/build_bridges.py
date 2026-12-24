"""Which pieces of road are bridges. Usage: build_bridges.py <folder with nbi.json, sea.json, wsdot.json> <site/data>
One list for every town: the federal National Bridge Inventory. A bridge is matched to a road by the name of the road it carries, never by distance alone, so a road passing under it does not count.
Left out: culverts (type 19, earth on top), tunnels (18), bridges for walking or rail only. The Seattle and state bridge lines are used only to check the result.
Writes bridges.json in the first folder; the numbers of the road pieces are those of roads.bin, so run it again after build_roads.py."""
import collections, gzip, json, math, re, struct, sys
import numpy as np
from shapely.geometry import LineString, Point, shape
from shapely import transform
from shapely.strtree import STRtree
KX, KY = 111320 * math.cos(math.radians(47.5)), 111190
def roads(p):
    b = gzip.open(p).read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); o = 4 + n; G = {'names': h['names']}
    for k, t, c in h['arrays']: G[k] = np.frombuffer(b, '<' + t, c, o); s = G[k].nbytes; o += s + (-s % 4)
    G['at'] = np.r_[0, np.cumsum(G['n'].astype(int) * 2)]; return G
def line(G, e):   # lon, lat
    a, b, k0, k1 = G['a'][e], G['b'][e], G['at'][e], G['at'][e + 1]; d = np.cumsum(G['shape'][k0:k1].reshape(-1, 2).astype(int), 0) + [G['nx'][a], G['ny'][a]]
    return np.r_[[[G['nx'][a], G['ny'][a]]], d.reshape(-1, 2), [[G['nx'][b], G['ny'][b]]]] / 1e5 + [-123, 47]
DROP = {'ST', 'STREET', 'AVE', 'AVENUE', 'AV', 'RD', 'ROAD', 'WAY', 'WY', 'DR', 'DRIVE', 'BLVD', 'BV', 'PL', 'PLACE', 'PKWY', 'PARKWAY', 'HWY', 'HIGHWAY', 'LN', 'LANE', 'CT', 'BR', 'BRG', 'BRIDGE', 'SO', 'N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW', 'NORTH', 'SOUTH', 'EAST', 'WEST', 'NORTHWEST', 'NORTHEAST', 'SOUTHWEST', 'SOUTHEAST', 'EB', 'WB', 'NB', 'SB', 'THE', 'OLD', 'CR', 'TR', 'TRAIL', 'FWY', 'TER', 'CIR'}
# Three big Seattle bridges have their own name on the county's road map
CALLED = {'15TH AVE W': 'BALLARD BRG', 'W GARFIELD ST': 'MAGNOLIA BRG', 'SW SPOKANE ST': 'WEST SEATTLE BRG', 'SPOKANE ST WB LANE': 'WEST SEATTLE BRG', 'SW SPOKANE ST-W SEA': 'WEST SEATTLE BRG'}
def key(s):
    s = s.upper().replace('.', ' ').replace("'", ''); ramp = bool(re.search(r'RAMP|\bCD\b|[NS]BCD', s)); m = re.search(r'\b(?:I|SR|US|INTERSTATE|STATE ROUTE)[ -]*(?:HWY )?(\d+)\b', s)
    if m: return ('ramp' if ramp else 'R') + m[1], frozenset()
    return ('ramp' if ramp else ''), frozenset(re.sub(r'^(\d+)(ST|ND|RD|TH)$', r'\1', w).lstrip('0') for w in re.findall(r'[A-Z0-9]+', re.sub(r'\b([NSEW]{1,2})(\d)', r'\1 \2', s)) if w not in DROP and w != 'RAMP')
if __name__ == '__main__':
    W, OUT = sys.argv[1:3]; G = roads(f'{OUT}/roads.bin'); E = len(G['a']); K = [key(n) for n in G['names']]; xy = [LineString(line(G, e) * [KX, KY]) for e in range(E)]; T = STRtree(xy); why = collections.Counter(); bridges, on = [], {}
    def same(a, b): return a[0] == b[0] and (bool(a[0]) and a[0][-1].isdigit() or len(a[1] & b[1]) and (a[1] <= b[1] or b[1] <= a[1]))
    for f in json.load(open(f'{W}/nbi.json')):
        p = f['properties']; g = f['geometry'] and f['geometry']['coordinates']; L = float(p['STRUCTURE_LEN_MT_049'] or 0); road = (p['FACILITY_CARRIED_007'] or '').strip()
        if p['STRUCTURE_TYPE_043B'] in ('18', '19'): why['culvert or tunnel'] += 1; continue
        if p['SERVICE_ON_042A'] not in '145678': why['no cars'] += 1; continue
        if not g or not (-122.6 < g[0] < -121 and 47 < g[1] < 47.85): why['no place'] += 1; continue
        q = Point(g[0] * KX, g[1] * KY); k = key(road); far = min(120, 40 + L / 2); cand = [int(e) for e in T.query(q, predicate='dwithin', distance=far)]; hit = [e for e in cand if same(k, K[G['name'][e]])] or [e for e in cand if road in CALLED and G['names'][G['name'][e]].upper() == CALLED[road]]
        if not hit and not k[1] and not k[0]:    # "ROAD": taken only when it is the one road there
            near = {G['names'][G['name'][e]] for e in cand if xy[e].distance(q) < 40}; hit = [e for e in cand if xy[e].distance(q) < 40] if len(near) == 1 else []
        if not hit: why['road name not found beside it'] += 1; continue
        d0 = min(xy[e].distance(q) for e in hit); near = min(hit, key=lambda e: xy[e].distance(q)); c = xy[near].interpolate(xy[near].project(q)); zone = c.buffer(max(L / 2, 8)); got = []
        for e in T.query(zone):
            e = int(e)
            if not same(K[G['name'][near]], K[G['name'][e]]) and e != near: continue
            m = xy[e].intersection(zone).length
            if e == near or m >= min(10, .5 * L): got.append((e, round(min(m, xy[e].length))))
        i = len(bridges); bridges.append([G['names'][G['name'][near]], (p['FEATURES_DESC_006A'] or '').strip(), round(L * 3.28084), round(c.x / KX, 5), round(c.y / KY, 5), p['STRUCTURE_NUMBER_008'].strip()]); why['matched'] += 1
        for e, m in got: on.setdefault(e, []).append((m, i))
    print(dict(why), 'pieces of road', len(on), 'km', round(sum(max(m for m, _ in v) for v in on.values()) / 1000, 1))
    # ---- the lines the city and the state draw: first a check, then they fill what the federal points leave out (long bridges, ramps)
    lines = []
    for n, name, ft in (('sea', lambda p: p['BR_FACILITIES'] or '', lambda p: None), ('wsdot', lambda p: p['FeatureName'] or '', lambda p: p['StructureLengthByFeet'])):
        for f in json.load(open(f'{W}/{n}.json')):
            if f['geometry'] and not re.search('PED|TRAIL|MONORAIL|RAILROAD', name(f['properties'])): lines.append((n, transform(shape(f['geometry']), lambda c: c * [KX, KY]), name(f['properties']).strip(), ft(f['properties'])))
    LT = STRtree([l[1] for l in lines]); chk = collections.Counter(); bad = []
    for e, v in on.items():
        b = bridges[max(v)[1]]
        if b[2] < 60: continue
        ok = len(LT.query(Point(b[3] * KX, b[4] * KY), predicate='dwithin', distance=60)) > 0; st = G['flag'][e] & 3 > 1; chk[('highway' if st else 'street', ok)] += 1
        if not ok and st: bad.append(b[:5])
    print('piece of road lies within 60 m of a city or state bridge line:', dict(chk)); print(bad[:12]); miss = collections.Counter(); lost = []
    BT = STRtree([Point(b[3] * KX, b[4] * KY) for b in bridges])
    for n, g, nm, _ in lines:
        ok = len(BT.query(g, predicate='dwithin', distance=60)) > 0; miss[(n, ok)] += 1
        if not ok: lost.append((n, nm.strip(), round(g.length)))
    print('city and state lines with one of ours on them:', dict(miss)); print(sorted(lost, key=lambda x: -x[2])[:30])
    more = collections.Counter()
    for n, g, nm, ft in lines:
        z = g.buffer(9); k = key(nm)
        for e in T.query(z):
            e = int(e); m = xy[e].intersection(z).length; ke = K[G['name'][e]]
            if e in on or m < min(12, .6 * xy[e].length) or m < .6 * min(g.length, xy[e].length): continue
            ramp = G['flag'][e] & 3 == 3
            if not (same(k, ke) or k[0][:1] == 'R' and ke[0] == k[0] or ramp and re.search(r'RAMP|FROM|TO ', nm)): continue
            bridges.append([G['names'][G['name'][e]], '', ft or round(g.length * 3.28084), *[round(v / q, 5) for v, q in zip(xy[e].interpolate(.5, normalized=True).coords[0], (KX, KY))], n]); on[e] = [(round(m), len(bridges) - 1)]; more[n + (' ramp' if ramp else '')] += 1
    for e in range(E):   # the road's own name says it
        nm = G['names'][G['name'][e]]
        if e not in on and re.search(r'\bBrg$', nm): bridges.append([nm, '', None, *[round(v / q, 5) for v, q in zip(xy[e].interpolate(.5, normalized=True).coords[0], (KX, KY))], 'name']); on[e] = [(round(xy[e].length), len(bridges) - 1)]; more['by its name'] += 1
    print('added from the lines', dict(more), 'pieces now', len(on), 'km', round(sum(max(v)[0] for v in on.values()) / 1000, 1))
    json.dump({'bridges': bridges, 'on': [[e, *[i for _, i in sorted(v, reverse=True)]] for e, v in sorted(on.items())]}, open(f'{W}/bridges.json', 'w'), separators=(',', ':'), ensure_ascii=False)
