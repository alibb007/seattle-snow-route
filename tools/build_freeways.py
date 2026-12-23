"""Step 3b. Freeways, ramps and lake names. Usage: build_freeways.py <work folder> <site/data>
Freeways have no steepness here, so build_blocks.py leaves them out. This puts them on the map as plain roads."""
import collections, json, re, sys
from shapely.geometry import shape, mapping, box
from shapely.ops import linemerge, unary_union
from shapely import set_precision
W, OUT = sys.argv[1:3]; L = lambda n: json.load(open(f'{W}/{n}.json')); frame = box(-122.56, 47.06, -121.05, 47.80)
roads = collections.defaultdict(list)
for x in L('kc'):
    p = x['properties']; name = p['FULLNAME_L'] or ''; ramp = 'Ramp' in name or p['CFCC_ID'] == 'A63'
    if not (p['KC_FCC_ID'] == 'F' or ramp) or not x['geometry']: continue
    no = re.search(r'(I-\d+|SR \d+)', name); roads[no[1] if no else '', ramp].append(shape(x['geometry']))
out = []
for (no, ramp), g in sorted(roads.items()):
    m = linemerge(unary_union(g)).intersection(frame)
    for l in getattr(m, 'geoms', [m]):
        if l.geom_type == 'LineString' and l.length: out.append({'type': 'Feature', 'properties': {'r': 1} if ramp else {'n': no}, 'geometry': mapping(set_precision(l.simplify(.00001), 1e-6))})
b = json.load(open(f'{W}/base.json')); b['free'] = {'type': 'FeatureCollection', 'features': out}; json.dump(b, open(f'{W}/base.json', 'w'))
from shapely import union_all
out_side = union_all([shape(f['geometry']) for f in b['outside']['features']])
lakes = collections.defaultdict(list)
for x in L('water'):
    n = (x['properties']['NAME'] or '').strip()
    if x['properties']['WATER'] == 'Water' and n and re.search(r'lake|reservoir|sound|bay', n, re.I): lakes[n].append(shape(x['geometry']).buffer(0))
big = sorted(((unary_union(g).intersection(frame), n) for n, g in lakes.items()), key=lambda r: -r[0].area)[:40]
rows = []
for g, n in big:
    if g.is_empty: continue
    part = max(getattr(g, 'geoms', [g]), key=lambda q: q.area); q = part.buffer(-(part.area ** .5) / 12); q = (q if not q.is_empty else part).representative_point()
    if not out_side.contains(q): rows.append([n, round(q.x, 5), round(q.y, 5)])
json.dump(rows, open(f'{OUT}/lakes.json', 'w'), separators=(',', ':')); print(len(out), collections.Counter(f['properties'].get('n', 'ramp') for f in out)); print(rows)
