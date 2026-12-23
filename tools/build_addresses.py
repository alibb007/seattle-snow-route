"""Step 4c. Every house number in the county, for the search box. Usage: build_addresses.py <work folder> <site/data>
Writes search/a_names.json, rows [street, city index, lowest number, highest number], and search/a_XX.json: "street|city" -> numbers and
places, each written as the step from the one before it (number, then longitude and latitude in 0.00001 degrees)."""
import collections, json, re, sys
from pathlib import Path
D = Path(sys.argv[2]) / 'search'; C = json.loads((D / 'names.json').read_text())['cities']; low = {c.lower(): i for i, c in enumerate(C)}
KEEP = {'NE', 'NW', 'SE', 'SW', 'N', 'S', 'E', 'W', 'SR', 'US', 'I'}
nice = lambda n: ' '.join(w if w in KEEP else w.lower() if re.match(r'\d', w) else '-'.join(p.capitalize() for p in w.split('-')) for w in n.upper().split())
shard = lambda n: re.sub(r'[^a-z0-9]', '_', (re.sub(r'^(N|S|E|W|NE|NW|SE|SW)\s+(?=\S)', '', n).lower() + '__')[:2])
at, other = collections.defaultdict(dict), collections.Counter()
for num, name, city, z, lon, lat in json.load(open(sys.argv[1] + '/addresses.json')):
    c = low.get((city or 'king county').lower())
    if c is None: other[city] += 1; c = 1
    at[nice(name), c].setdefault(num, (round(lon * 1e5), round(lat * 1e5)))
for f in D.glob('a_*.json'): f.unlink()
sh, names = collections.defaultdict(dict), []
for (n, c), v in sorted(at.items()):
    o, p = [], (0, 0, 0)
    for k in sorted(v): q = (k, *v[k]); o += [a - b for a, b in zip(q, p)]; p = q
    names.append([n, c, min(v), max(v)]); sh[shard(n)][f'{n}|{c}'] = o
w = lambda f, d: (D / f).write_text(json.dumps(d, separators=(',', ':')))
w('a_names.json', names)
for k, d in sh.items(): w(f'a_{k}.json', d)
print(sum(map(len, at.values())), 'addresses', len(names), 'streets', len(sh), 'files', round(sum(f.stat().st_size for f in D.glob('a_*.json')) / 1e6, 1), 'MB', 'largest', max(f.stat().st_size for f in D.glob('a_*.json')) // 1000, 'KB', dict(other))
