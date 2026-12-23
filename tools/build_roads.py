"""Step 9. The road network for From and To. Usage: build_roads.py <work folder> <dem folder> <site/data>
Roads join only where the county says they join (point numbers), so a bridge does not touch the road below it.
Steepness is the same number the map shows: end to end over a block, long roads cut into pieces of about 200 m."""
import collections, gzip, json, math, re, struct, sys
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from demlib import Dem, resample, KX, KY
W, DEM, OUT = sys.argv[1:4]; dem = Dem(DEM); FT = 3.28084
B = [json.loads(l) for l in open(f'{W}/blocks.ndjson')]; T = STRtree([Point(b['mid'][0] * KX, b['mid'][1] * KY) for b in B]); cut = collections.Counter()
CITY = json.load(open(f'{OUT}/search/names.json'))['cities']; FILE = {CITY.index(c) for c in ('Seattle', 'King County', 'Bellevue', 'Kirkland', 'Burien', 'Kent', 'Redmond')}   # these share a plow route file
nodes, xy, E, names = {}, [], [], {'': 0}
def node(k, c):
    if k not in nodes: nodes[k] = len(xy); xy.append(c[:2])
    return nodes[k]
for x in json.load(open(f'{W}/network.json')):
    p, g, name = x['properties'], x['geometry'], (x['properties']['FULLNAME_L'] or '').strip(); k = p['CFCC_ID'] or ''
    if k in ('A73', 'A71', 'A5', 'A70', 'A7', 'A72') or k[:1] in 'BC': cut['alleys, walkways, rail'] += 1; continue
    if re.search(r'(\dfy|Ferry Route)$', name): cut['ferry routes'] += 1; continue
    if 'Expr' in name: cut['express lanes: they change direction in the day'] += 1; continue
    way = p['CAR_FLOW']; ramp = 'Ramp' in name or k == 'A63'; fast = p['KC_FCC_ID'] == 'F' or k in ('A15', 'A1')
    kind = 3 if ramp else 2 if fast else 1 if p['KC_FCC_ID'] in 'PM' else 0
    mph = p['SPEED_LIM'] if (p['SPEED_LIM'] or 0) >= 10 else 25
    if k in ('A74', 'A75', 'A64', 'A60') and not ramp: mph = min(mph, 10)          # private and service roads
    for part, c in enumerate([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        c = [v[:2] for v in c]; a, b = (p['FR_TPOINT'], p['TO_TPOINT']) if part == 0 else (('x', len(xy)), ('y', len(xy)))
        if way == 2: c, a, b = c[::-1], b, a                                         # 2 = one way against the line
        total, _, _ = resample(c); parts = max(1, round(total / 200)) if total > 300 else 1
        ls = LineString([(u * KX, v * KY) for u, v in c]); prev = node(a, c[0])
        for i in range(parts):
            s, e = total * i / parts, total * (i + 1) / parts; q = [c[0] if i == 0 else [ls.interpolate(s).x / KX, ls.interpolate(s).y / KY]]; at = 0
            for u, v in zip(c, c[1:]):
                at += math.hypot((v[0] - u[0]) * KX, (v[1] - u[1]) * KY)
                if s + .5 < at < e - .5: q.append(v)
            q.append(c[-1] if i == parts - 1 else [ls.interpolate(e).x / KX, ls.interpolate(e).y / KY])
            nxt = node(b if i == parts - 1 else ('m', len(xy)), q[-1])
            if prev != nxt: E.append((prev, nxt, total / parts, kind, mph, bool(way), names.setdefault(name, len(names)), q))
            prev = nxt
N = len(xy); XY = np.array(xy); A = np.array([e[0] for e in E]); Z = np.array([e[1] for e in E]); one = np.array([e[5] for e in E])
Hz = dem.at(XY[:, 0], XY[:, 1]) * FT
# keep the parts of the network you can drive into and out of again
r, c = np.r_[A, Z[~one]], np.r_[Z, A[~one]]; _, lab = connected_components(coo_matrix((np.ones(len(r)), (r, c)), (N, N)), connection='strong'); size = np.bincount(lab)
big = [i for i in np.argsort(-size) if size[i] >= 150]; rank = {int(v): i for i, v in enumerate(big)}; print('parts', [int(size[i]) for i in big][:8], 'of', N)
keep = [i for i in range(len(E)) if lab[A[i]] == lab[Z[i]] and int(lab[A[i]]) in rank]; cut['not joined to the rest'] = len(E) - len(keep)
used = np.unique(np.r_[A[keep], Z[keep]]); new = {int(v): i for i, v in enumerate(used)}
out = collections.defaultdict(list); shape = []; seen = collections.Counter()
for i in keep:
    a, b, d, kind, mph, way, nm, q = E[i]; ls = LineString([(u * KX, v * KY) for u, v in q]); m = ls.interpolate(.5, normalized=True)
    s = abs(Hz[b] - Hz[a]) / FT / d * 100 if d >= 15 else None; plow = 0; hit = None
    j = [int(v) for v in T.query(m, predicate='dwithin', distance=45)]; j = [v for v in j if ls.distance(T.geometries[v]) < 9]   # the same block on the map
    if j and kind < 2:
        hit = min(j, key=lambda v: T.geometries[v].distance(m)); s = B[hit]['s']; plow = 1 if 'p' in B[hit] else 0; seen['block found'] += 1
    if s is not None and (s > 35 or kind >= 2 and s > 8): s = None; seen['bridge or bad height: not worked out'] += 1
    up = Hz[b] >= Hz[a]
    out['a'].append(new[a]); out['b'].append(new[b]); out['len'].append(min(65535, round(d * 10))); out['slope'].append(127 if s is None else round(s) if up else -round(s))
    out['mph'].append(mph); out['flag'].append(kind | (4 if way else 0) | (8 if plow else 0) | (16 if hit is not None and B[hit]['c'] in FILE else 0) | (32 if hit is not None and B[hit]['c'] == 0 else 0)); out['name'].append(nm); out['block'].append(B[hit]['id'] if hit is not None else 0)
    w = [[round((v[0] + 123) * 1e5), round((v[1] - 47) * 1e5)] for v in [(x / KX, y / KY) for x, y in ls.simplify(1).coords]]; w = w[:-1]; pts = []   # to within 1 m; the last point is the join itself
    for u, v in zip(w, w[1:]):
        dx, dy = v[0] - u[0], v[1] - u[1]; pts += [dx, dy]
    assert all(abs(v) < 32000 for v in pts) and len(pts) < 510, len(pts); out['n'].append(len(pts) // 2); shape += pts
arr = [('nx', 'i4', [round((XY[i, 0] + 123) * 1e5) for i in used]), ('ny', 'i4', [round((XY[i, 1] - 47) * 1e5) for i in used]), ('a', 'u4', out['a']), ('b', 'u4', out['b']), ('block', 'u4', out['block']), ('nz', 'i2', np.round(Hz[used])), ('len', 'u2', out['len']), ('name', 'u2', out['name']), ('shape', 'i2', shape), ('part', 'u1', [rank[int(lab[i])] for i in used]), ('slope', 'i1', out['slope']), ('mph', 'u1', out['mph']), ('flag', 'u1', out['flag']), ('n', 'u1', out['n'])]
head = {'arrays': [], 'names': list(names)}; body = b''
for n, t, v in arr: b = np.asarray(v).astype('<' + t).tobytes(); head['arrays'].append([n, t, len(v)]); body += b + b'\0' * (-len(b) % 4)
h = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode(); h += b' ' * (-len(h) % 4)
z = gzip.compress(struct.pack('<I', len(h)) + h + body, 9, mtime=0); open(f'{OUT}/roads.bin', 'wb').write(z)
print(len(used), 'joins', len(keep), 'pieces', len(names), 'names', round(len(z) / 1e6, 2), 'MB', dict(cut), dict(seen))
