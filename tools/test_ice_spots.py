"""Do bridges and shaded roads have more crashes on snow and ice? Usage: test_ice_spots.py <work folder> <bridges.json> <shade.npz> <site/data> [--save]
County crash records 2018 to 2023, highways and streets. Each crash goes to the nearest piece of road within 15 m. Dry-road crashes stand in for how much a place is driven.
The police report must agree with the road: a crash on a state route is not counted on a street over it, nor the other way round. This was added after the first run, which put freeway crashes on the overpasses above them.
Rules, written before the first run:
  bridges: on a bridge against off a bridge, only within the same named road.
  shade: under 2 hours of possible sun on 21 December against 4 hours or more, only within the same steepness (under 5, 5 to 9, 10 to 14, 15 and more), off bridges, streets only.
The result is shown on the site whichever way it goes. The range comes from drawing whole days again 2,000 times."""
import collections, json, sys
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
from build_bridges import roads, line, KX, KY
W, BR, SH, OUT = sys.argv[1:5]; rng = np.random.default_rng(7)
G = roads(f'{OUT}/roads.bin'); E = len(G['a']); T = STRtree([LineString(line(G, e) * [KX, KY]) for e in range(E)]); br = np.zeros(E, bool); br[[x[0] for x in json.load(open(BR))['on']]] = True
C = []
for f in json.load(open(f'{W}/crashes_state.json')):
    p = f['properties']; s = 1 if p['ROADWAY_SURFACE_CONDITION'] in ('Ice', 'Snow/Slush') else 0 if p['ROADWAY_SURFACE_CONDITION'] == 'Dry' else None
    if s is not None and f['geometry']: C.append((s, p['ROADWAY_SURFACE_CONDITION'] == 'Ice', p['DATE'][:10], *f['geometry']['coordinates'][:2], p['JURISDICTION'] == 'State Route', p['PRIMARY_TRAFFICWAY'] or ''))
i, e = T.query_nearest([Point(c[3] * KX, c[4] * KY) for c in C], max_distance=15, all_matches=False); print(len(C), 'crashes', len(i), 'on a road')
s = np.array([C[k][0] for k in i]); ice = np.array([C[k][1] for k in i]); day = np.unique([C[k][2] for k in i], return_inverse=True)[1]; kind = (G['flag'][e] & 3) > 1; hw = np.array([C[k][5] for k in i]); fits = kind == hw; name = G['name'][e].astype(int)
print('crashes on a street bridge:', int((br[e] & ~kind).sum()), 'of them the police put on a state route:', int((br[e] & ~kind & hw).sum()), '| on a highway bridge:', int((br[e] & kind).sum()), 'not on a state route:', int((br[e] & kind & ~hw).sum()))
def odds(x, grp, w, s):   # Mantel-Haenszel over the groups
    m = np.zeros((grp.max() + 1, 4)); np.add.at(m, (grp, x * 2 + s), w); d0, i0, d1, i1 = m.T; n = np.maximum(m.sum(1), 1); return (i1 * d0 / n).sum() / (d1 * i0 / n).sum()
def ask(title, keep, x, grp, s=s):
    x, g, q, d = x[keep].astype(int), np.unique(grp[keep], return_inverse=True)[1], s[keep], day[keep]; r = odds(x, g, np.ones(len(x)), q)
    b = [odds(x, g, np.bincount(rng.integers(0, day.max() + 1, day.max() + 1), minlength=day.max() + 1)[d].astype(float), q) for _ in range(2000)]; t = [int((x[q == v] == u).sum()) for u in (1, 0) for v in (1, 0)]
    o = {'times': round(float(r), 2), 'range': [round(float(v), 2) for v in np.nanpercentile(b, [2.5, 97.5])], 'ice': t[0], 'dry': t[1], 'other_ice': t[2], 'other_dry': t[3]}; print(title, o); return o
R = {'bridge': ask('bridges, same road', fits, br[e], name), 'bridge_highway': ask('  highways', hw & fits, br[e], name), 'bridge_street': ask('  streets', ~hw & fits, br[e], name)}
ask('  ice only, no snow', fits & ((s == 0) | ice), br[e], name)
if SH != '-':
    sun = np.load(SH)['sun']; sl = np.abs(G['slope'][e].astype(int)); band = np.digitize(sl, [5, 10, 15]); ok = ~hw & fits & ~br[e] & (sl < 127) & ((sun[e] < 2) | (sun[e] >= 4))
    R['shade'] = ask('shade, same steepness', ok, sun[e] < 2, band)
    for k, n in enumerate(('under 5%', '5 to 9', '10 to 14', '15+')): ask('  ' + n, ok & (band == k), sun[e] < 2, band)
    R['shade_road'] = ask('  check: same road too', ok, sun[e] < 2, name * 4 + band); ask('  check: ice only', ok & ((s == 0) | ice), sun[e] < 2, band)
    lit = (G['nz'][G['a'][e]] // 100).astype(int) + 1; R['shade_height'] = ask('  check: same height above the sea', ok, sun[e] < 2, lit * 4 + band)
if '--save' in sys.argv: json.dump(R, open(f'{OUT}/ice_spots.json', 'w'), separators=(',', ':'))
