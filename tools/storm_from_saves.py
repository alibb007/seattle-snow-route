"""Turn saved days into the raw files build_storm.py reads.
Usage: storm_from_saves.py <saves folder> <first day> <last day> <raw folder>      e.g. saves 2027-01-05 2027-01-06 raw
A raw folder that already holds a storm is added to, so nothing gathered earlier is lost."""
import collections, json, sys
from pathlib import Path
src, a, b, out = Path(sys.argv[1]), sys.argv[2], sys.argv[3], Path(sys.argv[4]); out.mkdir(parents=True, exist_ok=True)
def rows(kind): return [json.loads(l) for d in sorted(p for p in src.iterdir() if p.is_dir() and a <= p.name <= b) for f in [d / f'{kind}.ndjson'] if f.exists() for l in f.read_text().splitlines() if l]
def had(n, empty): f = out / f'{n}.json'; return json.loads(f.read_text()) if f.exists() else empty
def both(a, b): return [json.loads(x) for x in dict.fromkeys(json.dumps(r) for r in a + b)]
def save(n, d): (out / f'{n}.json').write_text(json.dumps(d, separators=(',', ':'))); print(n, len(d))
for k in ('kc_trucks', 'redmond_trucks', 'kirkland', 'seattle_trucks'): one = lambda r: [[0, *x[1:]] for x in r] if k == 'redmond_trucks' else r; save('raw_' + k, both(one(had('raw_' + k, [])), one(rows(k))))   # Redmond's first column once told trucks apart; the saver writes 0
o = had('requests', {'kinds': [], 'rows': []}); q = both([[o['kinds'][r[0]], *r[1:]] for r in o['rows']], rows('requests')); kinds = list(dict.fromkeys(['Snow and Ice', 'Vegetation Near Power Lines'] + [r[0] for r in q])); save('requests', {'kinds': kinds, 'rows': [[kinds.index(r[0]), *r[1:]] for r in q]})
save('wires_down', both(had('wires_down', []), rows('wires_down'))); save('crash_calls', both(had('crash_calls', []), rows('crash_calls')))
save('snow_reports', both(had('snow_reports', []), [dict(zip(('t', 'in', 'lon', 'lat', 'place', 'county', 'by'), r)) for r in rows('snow_reports')]))
c = {}
for i, name, s, e, why, line in rows('closures'): x = c.setdefault(i, {'name': name, 'start': s, 'end': None, 'reason': why, 'lines': []}); x['end'] = e or x['end']; x['lines'] += [line] if line not in x['lines'] else []
new = {(x['name'], x['start']) for x in c.values()}; save('closures_kc', [x for x in had('closures_kc', []) if (x['name'], x['start']) not in new] + list(c.values()))
p = rows('power'); was = {x['who']: x for x in had('power', [])}; best = lambda k: max((r for r in p if r[k]), key=lambda r: r[k]['customers'], default=None)
new = {w: {'who': w, 'at': r[0], **r[k]} for w, k in (('Puget Sound Energy', 1), ('Seattle City Light', 2)) for r in [best(k)] if r}
save('power', [max((x for x in (was.get(w), new.get(w)) if x), key=lambda x: x['customers']) for w in dict.fromkeys([*was, *new])])
