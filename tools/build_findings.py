"""The numbers on the Findings page. Usage: build_findings.py <work folder> <site/data>
Everything is for the whole county and for one span of years, so no town counts more because it keeps better records.
Ranges: whole days are drawn again and again, because slick crashes bunch on a few storm days."""
import collections, json, math, sys
import numpy as np
W, OUT = sys.argv[1:3]; rng = np.random.default_rng(5); J = lambda f: json.load(open(f))
Q = [f['properties'] for f in J(f'{W}/crashes_state.json') if f['geometry']]; surf = lambda p: p['ROADWAY_SURFACE_CONDITION']
ICE, SNOW, DRY = ([p for p in Q if surf(p) == s] for s in ('Ice', 'Snow/Slush', 'Dry')); SLICK = ICE + SNOW
def share(rows, f, n=2000):
    d = collections.defaultdict(lambda: [0, 0])
    for p in rows:
        v = f(p)
        if v is not None: d[p['DATE'][:10]][0] += v; d[p['DATE'][:10]][1] += 1
    a = np.array(list(d.values()), float); k = rng.integers(0, len(a), (n, len(a))); b = a[k, 0].sum(1) / a[k, 1].sum(1)
    return {'pct': round(float(100 * a[:, 0].sum() / a[:, 1].sum()), 1), 'lo': round(100 * float(np.percentile(b, 2.5)), 1), 'hi': round(100 * float(np.percentile(b, 97.5)), 1), 'n': int(a[:, 0].sum()), 'of': int(a[:, 1].sum())}
# hours
hour = lambda p: int(p['TIME'][:2]) if p['TIME'] else None
def hours(rows): h = np.bincount([hour(p) for p in rows if p['TIME']], minlength=24); return [round(float(100 * x / h.sum()), 2) for x in h]
early = lambda p: None if hour(p) is None else int(5 <= hour(p) < 9)
# was anything falling?  what was hit?  what kind of vehicle?
falling = lambda p: None if p['WEATHER'] in (None, 'Unknown', 'Other') else int(p['WEATHER'] in ('Snowing', 'Sleet or Hail or Freezing Rain', 'Raining', 'Blowing Sand or Dirt or Snow'))
HIT = ('barrier', 'guardrail', 'ditch', 'fence', 'tree or stump', 'bridge rail', 'pole', 'earth bank', 'sign post', 'curb', 'retaining wall', 'utility box', 'fire hydrant', 'over embankment', 'crash cushion', 'building', 'mailbox', 'boulder', 'traffic island')
fixed = lambda p: int(any(w in (p['FIRST_COLLISION_TYPE___OBJECT_S'] or '').lower() for w in HIT))
big = lambda p: None if p['VEHICLE_1_TYPE'] in (None, 'Not Stated') else int(p['VEHICLE_1_TYPE'].startswith('Pickup'))
# half of them on how many days
day = collections.Counter(p['DATE'][:10] for p in SLICK); v = np.array(sorted(day.values(), reverse=True)); half = int(np.searchsorted(np.cumsum(v), v.sum() / 2) + 1)
# plow routes by steepness, in the areas whose route file we could read
A = [json.loads(l) for l in open(f'{W}/blocks.ndjson')]; has = {b['c'] for b in A if b.get('p')}; per = collections.Counter(b['c'] for b in A if b.get('p')); tot = collections.Counter(b['c'] for b in A)
files = {c for c in has if per[c] > 100}   # a few stray blocks of a county route run into other towns
def plow(keep):
    o = []
    for a, b in ((0, 5), (5, 10), (10, 15), (15, 99)):
        k = [x for x in A if x['s'] is not None and a <= x['s'] < b and x['c'] in files and keep(x)]; o.append({'pct': round(100 * sum(x['len'] for x in k if x.get('p')) / sum(x['len'] for x in k), 1), 'blocks': len(k), 'miles': round(sum(x['len'] for x in k) / 1609.344)})
    return o
C = J(f'{OUT}/crashes.json'); sid = J(f'{OUT}/storms/list.json')[0]; D = f"{OUT}/storms/{sid['id']}"; S = J(f'{D}/snow.json'); P = J(f'{D}/proof.json')
out = {'years': C['years'], 'slick': len(SLICK), 'ice': len(ICE), 'dry': len(DRY), 'days': {'half': half, 'with': len(day), 'all': 2191, 'top': sorted(day, key=lambda k: -day[k])[:half], 'list': [[k, n] for k, n in sorted(day.items())]},
    'steep': [C['bins'][k]['per1000'] for k in ('under 5', '5 to 10', '10 to 15', '15 or more')], 'steep15': C['bins']['15 or more'], 'hours': {'ice': hours(ICE), 'dry': hours(DRY)}, 'early': {'ice': share(ICE, early), 'dry': share(DRY, early)},
    'falling': {'ice': share(ICE, falling), 'slick': share(SLICK, falling)}, 'fixed': {'slick': share(SLICK, fixed), 'dry': share(DRY, fixed)}, 'big': {'slick': share(SLICK, big), 'dry': share(DRY, big)},
    'plow': {'all': plow(lambda x: True), 'side': plow(lambda x: not x['m']), 'cities': sorted(files)}, 'storm': {'name': sid['name'], 'places': S['places']}, 'blocks': {'all': len(A), 'steep': sum((x['s'] or 0) >= 10 for x in A), 'very': sum((x['s'] or 0) >= 15 for x in A)}}
json.dump(out, open(f'{OUT}/findings.json', 'w'), separators=(',', ':')); print({k: x for k, x in out.items() if k != 'days'}); print(half, len(day), v[:8], tot.most_common(0), {c: (per[c], tot[c]) for c in has})
