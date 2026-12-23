"""Step 10. Past crashes on snow or ice in the county, and whether they sit on hills. Usage: build_crashes.py <work folder> <site/data>
Dry-road crashes are the yardstick: they show where people drive and crash anyway. Without them busy streets would look slippery."""
import json, sys, time, collections, math
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
W, OUT = sys.argv[1:3]; KX, KY = 111320 * math.cos(math.radians(47.5)), 111190
B = [b for b in map(json.loads, open(f'{W}/blocks.ndjson')) if b['c'] == 0 and b['s'] is not None]
T = STRtree([LineString([(x * KX, y * KY) for x, y in b['g']]) for b in B]); S = np.array([b['s'] for b in B]); M = np.array([b['m'] for b in B])
C = [f for f in json.load(open(f'{W}/crashes.json')) if f['geometry']]
pts = [Point(f['geometry']['coordinates'][0] * KX, f['geometry']['coordinates'][1] * KY) for f in C]
near = collections.defaultdict(list)
for i, j in T.query(pts, predicate='dwithin', distance=15).T: near[i].append(j)
row = []   # slick?, steepest block it touches, on a main street?, at a junction?, when
for i, f in enumerate(C):
    if i in near: p = f['properties']; j = near[i]; row.append((p['ROADCOND'] in ('Ice', 'Snow/Slush'), S[j].max(), M[j].max(), p['ADDRTYPE'] == 'I', p['INCDATE'] / 1000, p['ROADCOND'] == 'Dry', p['ROADCOND'] == 'Wet'))
R = np.array(row, float); slick, dry, wet = R[:, 0] == 1, R[:, 5] == 1, R[:, 6] == 1
BINS = [(0, 2), (2, 5), (5, 10), (10, 15), (15, 99)]; pct = lambda a, b: round(100 * float(a) / max(1, float(b)), 1)
def table(m, base):
    o = []
    for a, b in BINS: k = m & (R[:, 1] >= a) & (R[:, 1] < b); o.append([int((k & slick).sum()), int((k & base).sum())])
    return o
def ratio(t): r0 = t[0][0] / t[0][1]; return [round(s / d / r0, 2) for s, d in t]
def ci(s, d, s0, d0): l = math.log(s / d / (s0 / d0)); e = 1.96 * math.sqrt(1 / s + 1 / d + 1 / s0 + 1 / d0); return [round(math.exp(l - e), 2), round(math.exp(l + e), 2)]
every = np.ones(len(R), bool); t = table(every, dry)
print('used', len(R), 'of', len(C), 'slick', int(slick.sum()), 'dry', int(dry.sum()))
print('blocks by bin', [int(((S >= a) & (S < b)).sum()) for a, b in BINS])
print('all  ', t, ratio(t), [ci(*x, *t[0]) for x in t])
for n, m in (('main streets', R[:, 2] == 1), ('side streets', R[:, 2] == 0), ('mid-block', R[:, 3] == 0), ('junction', R[:, 3] == 1), ('2004-2014', R[:, 4] < 1420070400), ('2015-2026', R[:, 4] >= 1420070400), ('winter only', np.array([time.gmtime(x).tm_mon in (11, 12, 1, 2, 3) for x in R[:, 4]]))): q = table(m, dry); print(n, q, ratio(q))
q = table(every, wet); print('against wet', q, ratio(q))
h, e = R[:, 1] >= 10, every
print('10%+ share: slick', pct((slick & h).sum(), slick.sum()), 'dry', pct((dry & h).sum(), dry.sum()), 'wet', pct((wet & h).sum(), wet.sum()), 'blocks', pct((S >= 10).sum(), len(S)))

# Two ways this could fool us. 1) Hills are higher and get more snow: compare inside bands of the same height. 2) Crashes bunch on storm days: draw whole days again and again.
E_ = np.array([b['e'] for b in B]); alt = np.array([E_[near[i]].mean() for i in range(len(C)) if i in near])
def pooled(m, hi):   # Mantel-Haenszel ratio of steep (hi) to under 5%, inside height bands and main or side streets
    a = b = 0; lo = R[:, 1] < 5
    for x, y in zip((-99, 100, 200, 300, 400), (100, 200, 300, 400, 9999)):
        for main in (0, 1):
            k = m & (alt >= x) & (alt < y) & (R[:, 2] == main); A, D, c, d = [(k & s & g).sum() for s, g in ((slick, hi), (dry, hi), (slick, lo), (dry, lo))]; n = A + D + c + d
            if n: a += A * d / n; b += D * c / n
    return a / b
day = (R[:, 4] // 86400).astype(int); storm = np.unique(day[slick]); rng = np.random.default_rng(7); res = {}
G = {'5 to 10': (R[:, 1] >= 5) & (R[:, 1] < 10), '10 to 15': (R[:, 1] >= 10) & (R[:, 1] < 15), '15 or more': R[:, 1] >= 15}
for n, g in G.items():
    lo = R[:, 1] < 5; sg = np.bincount(np.searchsorted(storm, day[slick & g]), minlength=len(storm)); sl = np.bincount(np.searchsorted(storm, day[slick & lo]), minlength=len(storm)); base = (dry & g).sum() / (dry & lo).sum()
    boot = [sg[k].sum() / sl[k].sum() / base for k in rng.integers(0, len(storm), (4000, len(storm)))]
    top = np.argsort(-(sg + sl))[:10]; keep = np.ones(len(storm), bool); keep[top] = False
    res[n] = dict(slick=int((slick & g).sum()), dry=int((dry & g).sum()), ratio=round(sg.sum() / sl.sum() / base, 2), lo=round(float(np.percentile(boot, 2.5)), 2), hi=round(float(np.percentile(boot, 97.5)), 2), same_height=round(pooled(every, g), 2), no_top10=round(sg[keep].sum() / sl[keep].sum() / base, 2))
    print(n, res[n])
lo = R[:, 1] < 5; res['under 5'] = dict(slick=int((slick & lo).sum()), dry=int((dry & lo).sum()), ratio=1)
for v in res.values(): v['per1000'] = round(1000 * v['slick'] / v['dry'], 1)
years = [time.gmtime(R[slick, 4].min()).tm_year, time.gmtime(R[:, 4].max()).tm_year]; spots = {}
SLICK = ('Ice', 'Snow/Slush'); Y0, Y1 = 2018, 2023   # the years the state file covers: the heat map uses these for everyone, so 22 years of Seattle do not outshine 6 years elsewhere
def add(at, hurt, year, blocks, kind):   # kind 0 Seattle street, 1 street outside Seattle, 2 highway
    s = spots.setdefault((*(round(v, 5) for v in at[:2]), kind), [0, 0, 0, sorted(blocks), 0]); s[0] += 1; s[1] += bool(hurt); s[2] = max(s[2], year); s[4] += Y0 <= year <= Y1
for i, f in enumerate(C):
    p = f['properties']
    if p['ROADCOND'] in SLICK and i in near: add(f['geometry']['coordinates'], (p['INJURIES'] or 0) + (p['SERIOUSINJURIES'] or 0) + (p['FATALITIES'] or 0), time.gmtime(p['INCDATE'] / 1000).tm_year, {B[j]['id'] for j in near[i]}, 0)
# ---- the rest of the county and every highway, from the state's reports
A = [b for b in map(json.loads, open(f'{W}/blocks.ndjson'))]; TA = STRtree([LineString([(x * KX, y * KY) for x, y in b['g']]) for b in A])
hw = []
for x in json.load(open(f'{W}/network.json')):
    p, g = x['properties'], x['geometry']; k = p['CFCC_ID'] or ''
    if 'Ramp' in (p['FULLNAME_L'] or '') or k == 'A63' or p['KC_FCC_ID'] == 'F' or k in ('A15', 'A1'): hw += [LineString([(v[0] * KX, v[1] * KY) for v in l]) for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates'])]
TH = STRtree(hw); city = collections.defaultdict(list); cut = collections.Counter(); SR = []
for f in C: city[time.strftime('%Y-%m-%d', time.gmtime(f['properties']['INCDATE'] / 1000))].append((f['geometry']['coordinates'][0] * KX, f['geometry']['coordinates'][1] * KY))
for f in json.load(open(f'{W}/crashes_state.json')):
    p = f['properties']; c = p['ROADWAY_SURFACE_CONDITION']
    if c not in SLICK + ('Dry',) or not f['geometry']: continue
    x, y = f['geometry']['coordinates'][0] * KX, f['geometry']['coordinates'][1] * KY; q = Point(x, y); wet = c in SLICK
    if p['CITY'] == 'Seattle' and p['JURISDICTION'] != 'State Route': cut['Seattle street: the city has it', wet] += 1; continue
    if any(math.hypot(a - x, b - y) < 60 for a, b in city[p['DATE'][:10]]): cut['already in the city file', wet] += 1; continue
    j = [int(v) for v in TA.query(q, predicate='dwithin', distance=15)]; h = TH.query_nearest(q, max_distance=40, return_distance=True)[1]; h = float(h[0]) if len(h) else 99
    d = min((TA.geometries[v].distance(q) for v in j), default=99)
    if p['JURISDICTION'] == 'State Route' and h < 40 and h <= d + 5: kind, j = 2, []
    elif not j: cut['no street within 50 ft', wet] += 1; continue
    elif any(A[v]['c'] == 0 for v in j): cut['on a Seattle block, not in the city file', wet] += 1; continue
    else: kind = 1
    cut[('street', 'highway')[kind - 1], wet] += 1
    if kind == 1:
        s = [A[v]['s'] for v in j if A[v]['s'] is not None]
        if s: SR.append((wet, max(s), np.mean([A[v]['e'] for v in j]), max(A[v]['m'] for v in j), int(p['DATE'][:4]) * 400 + time.strptime(p['DATE'][:10], '%Y-%m-%d').tm_yday))
    if wet: add(f['geometry']['coordinates'], (p['F__INJ'] or 0) + (p['F__FAT'] or 0), int(p['DATE'][:4]), {A[v]['id'] for v in j}, kind)
for k, v in sorted(cut.items()): print(k[0], 'slick' if k[1] else 'dry', v)
# the same question asked again where the first answer did not come from
Q = np.array(SR, float); ws = Q[:, 0] == 1; low = Q[:, 1] < 5; out = {}; dq = np.unique(Q[ws, 4])
for n, a, b in (('5 to 10', 5, 10), ('10 to 15', 10, 15), ('15 or more', 15, 99)):
    g = (Q[:, 1] >= a) & (Q[:, 1] < b); base = (~ws & g).sum() / (~ws & low).sum(); sg = np.bincount(np.searchsorted(dq, Q[ws & g, 4]), minlength=len(dq)); sl = np.bincount(np.searchsorted(dq, Q[ws & low, 4]), minlength=len(dq))
    boot = [sg[k].sum() / sl[k].sum() / base for k in rng.integers(0, len(dq), (4000, len(dq)))]; u = v = 0
    for x, y in zip((-99, 100, 200, 300, 400, 500), (100, 200, 300, 400, 500, 9999)):
        for main in (0, 1):
            k = (Q[:, 2] >= x) & (Q[:, 2] < y) & (Q[:, 3] == main); a1, d1, c1, d0 = (int((k & z).sum()) for z in (ws & g, ~ws & g, ws & low, ~ws & low)); t = a1 + d1 + c1 + d0
            if t: u += a1 * d0 / t; v += d1 * c1 / t
    out[n] = dict(slick=int((ws & g).sum()), dry=int((~ws & g).sum()), ratio=round(sg.sum() / sl.sum() / base, 2), lo=round(float(np.percentile(boot, 2.5)), 2), hi=round(float(np.percentile(boot, 97.5)), 2), same_height=round(u / v, 2)); print('outside Seattle', n, out[n])
out['under 5'] = dict(slick=int((ws & low).sum()), dry=int((~ws & low).sum()), ratio=1); print('outside Seattle under 5', out['under 5'])
n = [sum(v[0] for k, v in spots.items() if k[2] == i) for i in (0, 1, 2)]
json.dump({'years': years, 'rest': [Y0, Y1], 'slick': int(slick.sum()), 'dry': int(dry.sum()), 'days': len(storm), 'county': {'seattle': n[0], 'streets': n[1], 'highways': n[2]}, 'bins': res, 'outside': out,
           'spots': [[k[0], k[1], *v[:4], k[2], v[4]] for k, v in sorted(spots.items())]}, open(f'{OUT}/crashes.json', 'w'), separators=(',', ':'))
print(years, len(spots), 'places', n, 'crashes; heat map', sum(v[4] for v in spots.values()))
