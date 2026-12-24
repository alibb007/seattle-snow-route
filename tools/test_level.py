"""Does the slip level point at the places where cars slide? Usage: test_level.py <work folder> <GHCN folder> <site/data>
The level is worked out again for every day with a crash on snow or ice, at every place where a crash happened, from the steepness and that day's snow at weather stations.
Then: on the same day, are High places over-represented among the snow and ice crashes? Dry-road crashes over all the years stand in for how much a place is driven.
Held out: Seattle's own file outside 2018 to 2023. The bands were set from the county's 2018 to 2023 records. That steep streets have more ice crashes in this longer file was already known; the snow and freezing rules and the same-day comparison were not tried on it before.
The rule below was written down before the first run and not changed after it."""
import collections, datetime as D, gzip, json, math, os, sys
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
from zoneinfo import ZoneInfo
W, G, OUT = sys.argv[1:4]; KX, KY = 111320 * math.cos(math.radians(47.5)), 111190; LA = ZoneInfo('America/Los_Angeles'); rng = np.random.default_rng(11); SOFT = 8.0
# ---- weather stations: snow that fell (inches), lowest temperature (F), rain or melted snow (inches) for each day
ST = {l[:11]: (float(l[21:30]), float(l[12:20]), float(l[31:37]) * 3.28084) for l in open(f'{G}/ghcnd-stations.txt') if l[:2] == 'US'}; obs = {k: collections.defaultdict(dict) for k in ('SNOW', 'TMIN', 'PRCP')}
for f in os.listdir(f'{G}/st'):
    i = f[:11]
    for l in gzip.open(f'{G}/st/{f}', 'rt'):
        r = l.split(',')
        if r[2] in obs and r[1] >= '20040101' and not r[5]: obs[r[2]][r[1]][i] = float(r[3]) * {'SNOW': 1 / 25.4, 'TMIN': .18, 'PRCP': 1 / 254}[r[2]] + (32 if r[2] == 'TMIN' else 0)
def spread(rows, x, y, ft, line=True):   # height line plus the stations' own difference from it, as in site/js/snow.js
    a = np.array([(*ST[i][:2], ST[i][2] / 1000, v) for i, v in rows]); A = np.c_[np.ones(len(a)), a[:, 2]]; c = np.linalg.lstsq(A, a[:, 3], rcond=None)[0] if line and np.ptp(a[:, 2]) > .2 else np.array([a[:, 3].mean(), 0])
    w = 1 / (((x[:, None] - a[:, 0]) * 75.2) ** 2 + ((y[:, None] - a[:, 1]) * 111.2) ** 2 + SOFT ** 2); return c[0] + c[1] * ft / 1000 + (w * (a[:, 3] - A @ c)).sum(1) / w.sum(1)
def fell(day, off):   # snow over the days in `off`, at stations that reported every one of them
    ks = [(day + D.timedelta(o)).strftime('%Y%m%d') for o in off]; ids = set.intersection(*(set(obs['SNOW'][k]) for k in ks)); return [(i, sum(obs['SNOW'][k][i] for k in ks)) for i in ids if ST[i][2] < 1800]
def level(h, i): return np.where((h >= 15) | ((h >= 10) & (i >= 2)), 2, np.where((h >= 10) | ((h >= 5) & (i >= 2)) | (i >= 4), 1, 0))   # site/js/level.js
# ---- crashes on streets
B = [json.loads(l) for l in open(f'{W}/blocks.ndjson')]; T = STRtree([LineString([(x * KX, y * KY) for x, y in b['g']]) for b in B])
def rows(fs, key):   # slick?, steepness, height, lon, lat, day
    q = [(f['geometry']['coordinates'], *key(f['properties'])) for f in fs if f['geometry']]; q = [r for r in q if r[1] is not None]; near = collections.defaultdict(list); out = []
    for i, j in T.query([Point(r[0][0] * KX, r[0][1] * KY) for r in q], predicate='dwithin', distance=15).T: near[i].append(j)
    for i, js in near.items():
        s = [B[j]['s'] for j in js if B[j]['s'] is not None]
        if s: out.append((q[i][1], max(s), np.mean([B[j]['e'] for j in js]), *q[i][0][:2], q[i][2]))
    return np.array(out, float)
slick = lambda c: 1 if c in ('Ice', 'Snow/Slush') else 0 if c == 'Dry' else None
def city(p): d = D.datetime.fromtimestamp(p['INCDATE'] / 1000, LA) if p['INCDATE'] else None; return (slick(p['ROADCOND']) if d and not 2018 <= d.year <= 2023 else None, d.toordinal() if d else 0)
SEA = rows(json.load(open(f'{W}/crashes.json')), city)
ALL = rows([f for f in json.load(open(f'{W}/crashes_state.json')) if f['properties']['JURISDICTION'] != 'State Route'], lambda p: (slick(p['ROADWAY_SURFACE_CONDITION']), D.date.fromisoformat(p['DATE'][:10]).toordinal()))
def mh(A, N, hi, lo):   # places compared only with places on the same day
    k = N[:, hi] + N[:, lo] > 0; A, N = A[k], N[k]; t = N[:, hi] + N[:, lo]; return (A[:, hi] * N[:, lo] / t).sum() / (A[:, lo] * N[:, hi] / t).sum()
def ask(Q, name, off=(-1, 0, 1), frost=True, least=0):
    s, d = Q[Q[:, 0] == 1], Q[Q[:, 0] == 0]; days = np.unique(s[:, 5]).astype(int); res = {k: ([], []) for k in ('level', 'hill', 'snow')}; used = lost = 0; auc = {k: [] for k in res}; seen = [0, 0]
    for o in days:
        day = D.date.fromordinal(int(o)); sn = fell(day, off); k0, k1 = (day.strftime('%Y%m%d'), (day + D.timedelta(1)).strftime('%Y%m%d')); m = s[s[:, 5] == o]
        if len(sn) < 8 or np.median([v for _, v in sn]) < least: lost += len(m); continue
        tm = [(i, v) for i, v in obs['TMIN'][k0].items() if ST[i][2] < 1800]; wet = max(np.median(list(obs['PRCP'][k].values()) or [0]) for k in (k0, k1)) >= .005; o_ = {}
        for n, q in (('a', m), ('n', d)):
            i = np.maximum(0, spread(sn, q[:, 3], q[:, 4], q[:, 2])); u = i.copy()
            if frost and wet and len(tm) >= 5: i = np.where(spread(tm, q[:, 3], q[:, 4], q[:, 2]) <= 32, np.maximum(i, 2), i)
            o_[n] = {'level': level(q[:, 1], i), 'hill': level(q[:, 1], 0), 'snow': (u >= 2).astype(int) + (u >= 4)}
        used += len(m)
        for k in res: res[k][0].append(np.bincount(o_['a'][k], minlength=3)); res[k][1].append(np.bincount(o_['n'][k], minlength=3))
    out = {'crashes': used, 'no_stations': lost, 'days': len(res['level'][0]), 'dry': len(d)}
    for k, (A, N) in res.items():
        A, N = np.array(A, float), np.array(N, float); pick = rng.integers(0, len(A), (2000, len(A))); r = {}
        for n, hi in (('medium', 1), ('high', 2)): b = [mh(A[p], N[p], hi, 0) for p in pick]; r[n] = [round(float(v), 2) for v in (mh(A, N, hi, 0), *np.nanpercentile(b, [2.5, 97.5]))]
        r['crashes'] = [int(v) for v in A.sum(0)]; r['share_crashes'] = [round(float(100 * v), 1) for v in A.sum(0) / A.sum()]; w = A.sum(1)[:, None]; r['share_driving'] = [round(float(100 * v), 1) for v in (N / N.sum(1)[:, None] * w).sum(0) / w.sum()]
        S = N / N.sum(1)[:, None]; low = np.c_[S[:, 1:].sum(1) * 0, S[:, 0], S[:, 0] + S[:, 1]]; r['rank'] = round(float((A * (low + S / 2)).sum() / A.sum()), 3); out[k] = r   # chance that a crash place is rated above a random driven place, that day
    print('\n' + name); [print('  ', k, v) for k, v in out.items()]; return out
if __name__ == '__main__':
    R = {'held': ask(SEA, 'Seattle 2004-2017 and 2024-2026, held out'), 'county': ask(ALL, 'Whole county 2018-2023 (steepness bands were set on these)')}
    R['checks'] = {'snow days only': ask(SEA, 'held out, days with 1 in or more at the middle station', least=1), 'snow known before': ask(SEA, 'held out, snow of the day and the day before', off=(-1, 0)), 'no freeze rule': ask(SEA, 'held out, no freeze rule', frost=False)}
    if '--save' in sys.argv: json.dump(R, open(f'{OUT}/level_test.json', 'w'), separators=(',', ':'))
