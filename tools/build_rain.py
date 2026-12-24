"""Crashes on wet road, for the parts of the year without snow. Usage: build_rain.py <work folder> <site/data>
Same police reports, years and street matching as build_crashes.py: city and county streets, the steepest block within 15 m, no highways for the hill question."""
import collections, json, math, sys
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
W, OUT = sys.argv[1:3]; KX, KY = 111320 * math.cos(math.radians(47.5)), 111190; rng = np.random.default_rng(5); WET = ('Wet', 'Standing Water'); surf = lambda p: p['ROADWAY_SURFACE_CONDITION']
B = [json.loads(l) for l in open(f'{W}/blocks.ndjson')]; T = STRtree([LineString([(x * KX, y * KY) for x, y in b['g']]) for b in B]); C = [f for f in json.load(open(f'{W}/crashes_state.json')) if f['geometry']]
Q = [f for f in C if f['properties']['JURISDICTION'] != 'State Route' and surf(f['properties']) in (*WET, 'Dry')]; near = collections.defaultdict(list); day = collections.defaultdict(lambda: np.zeros((4, 2)))
for i, j in T.query([Point(f['geometry']['coordinates'][0] * KX, f['geometry']['coordinates'][1] * KY) for f in Q], predicate='dwithin', distance=15).T: near[i].append(j)
for i, js in near.items():
    s = [B[j]['s'] for j in js if B[j]['s'] is not None]
    if s: day[Q[i]['properties']['DATE'][:10]][int(np.searchsorted((5, 10, 15), max(s), 'right')), int(surf(Q[i]['properties']) == 'Dry')] += 1
D = np.array(list(day.values())); S = D.sum(0); r = lambda x: x[3, 0] / x[3, 1] / (x[0, 0] / x[0, 1]); boot = [r(D[k].sum(0)) for k in rng.integers(0, len(D), (2000, len(D)))]
m = collections.Counter((int(f['properties']['DATE'][5:7]), surf(f['properties']) in WET) for f in C if surf(f['properties']))
out = {'years': [2018, 2023], 'steep': [round(float(1000 * a / b), 1) for a, b in S], 'n': [[int(v) for v in x] for x in S], 'ratio': [round(float(v), 2) for v in (r(S), *np.percentile(boot, [2.5, 97.5]))], 'months': [[m[k, True], m[k, True] + m[k, False]] for k in range(1, 13)]}
json.dump(out, open(f'{OUT}/rain.json', 'w'), separators=(',', ':')); print(out)
