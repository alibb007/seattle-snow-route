"""The storm's log, hour by hour: only counts, times and the Weather Service's own warnings. No places, no names.
Usage: record.py <saves folder> <record.json> [<raw storm folder>]
Each run reads the saved days, puts them beside what the record already holds and keeps the larger count for each hour,
so a feed that forgets its past never makes the record smaller. snapshot.py calls it after every reading."""
import json, sys, time, urllib.request
from pathlib import Path
IEM = 'https://mesonet.agron.iastate.edu/json/vtec_events.py?wfo=SEW&year='; WINTER = {'WS', 'WW', 'BZ', 'IS', 'SQ', 'LE', 'ZR'}
COLS = ['snow', 'branch', 'wires', 'plows']; KIND = {'Snow and Ice': 'snow', 'Vegetation Near Power Lines': 'branch'}
import calendar
utc = lambda s: calendar.timegm(time.strptime(s, '%Y-%m-%dT%H:%M:%SZ'))

def warnings(since):
    """Winter watches, warnings and advisories for King County, with the minute each one went out."""
    out = []
    for y in sorted({time.gmtime(since).tm_year, time.gmtime().tm_year}):
        for e in json.load(urllib.request.urlopen(urllib.request.Request(IEM + str(y), headers={'User-Agent': 'seattle-snow-route'}), timeout=40))['events']:
            city = 'City of Seattle' in e['locations']
            if e['phenomena'] in WINTER and (city or 'King' in e['locations']) and utc(e['expire']) > since: out.append({'name': f"{e['ph_name']} {e['sig_name']}", 'where': 'Seattle and the lowlands' if city else 'Mountains and foothills', 'out': utc(e['product_issue']), 'from': utc(e['issue']), 'to': utc(e['expire'])})
    return sorted(out, key=lambda e: e['out'])

def hours_of(rows_of, power):
    h = {}
    def add(t, col, n=1): r = h.setdefault(int(t) // 3600 * 3600, [0, 0, 0, 0, None, None]); r[col] += n
    for k, t, *_ in rows_of('requests'):
        if k in KIND: add(t, COLS.index(KIND[k]))
    for t, *_ in rows_of('wires_down'): add(t, 2)
    for kind, i in (('kc_trucks', 0), ('redmond_trucks', 1), ('kirkland', 1), ('seattle_trucks', 0)):
        for r in rows_of(kind): add(r[i], 3)
    for t, pse, scl in power:
        r = h.setdefault(int(t) // 3600 * 3600, [0, 0, 0, 0, None, None])
        for c, x in ((4, pse), (5, scl)):
            if x: r[c] = max(r[c] or 0, x['customers'])
    return h

def merge(old, new):
    for t, r in new.items():
        a = old.setdefault(t, [0, 0, 0, 0, None, None]); old[t] = [max(x, y) for x, y in zip(a[:4], r[:4])] + [max((v for v in (x, y) if v is not None), default=None) for x, y in zip(a[4:], r[4:])]
    return old

def update(saves, path, start=None, reading=None):
    old = json.loads(path.read_text()) if path.exists() else {'from': start, 'live': None, 'last': None, 'readings': 0, 'warnings': [], 'hours': []}
    days = sorted(p for p in saves.iterdir() if p.is_dir() and len(p.name) == 10) if saves.is_dir() else []
    def rows_of(kind): return [json.loads(l) for d in days for f in [d / f'{kind}.ndjson'] if f.exists() for l in f.read_text().splitlines() if l]
    h = merge({r[0]: r[1:] for r in old['hours']}, {t: r for t, r in hours_of(rows_of, rows_of('power')).items() if t >= old['from']})
    if reading: old['live'] = old['live'] or reading; old['last'] = reading; old['readings'] += 1
    try: old['warnings'] = warnings(old['from']) or old['warnings']
    except Exception as e: print('warnings', 'no answer:', type(e).__name__)
    old['hours'] = [[t, *h[t]] for t in sorted(h)]; path.write_text(json.dumps(old, separators=(',', ':'))); return old

if __name__ == '__main__':
    saves, path = Path(sys.argv[1]), Path(sys.argv[2])
    if len(sys.argv) > 3:      # first run: start from a storm that was gathered by hand
        raw = Path(sys.argv[3]); J = lambda n: json.loads((raw / f'{n}.json').read_text()); q = J('requests'); K = q['kinds']; pick = {'requests': lambda: [[K[r[0]], *r[1:]] for r in q['rows']], 'wires_down': lambda: J('wires_down'), 'kc_trucks': lambda: J('raw_kc_trucks'), 'redmond_trucks': lambda: J('raw_redmond_trucks'), 'kirkland': lambda: J('raw_kirkland'), 'seattle_trucks': lambda: []}
        start = 1797753600; pw = {w['who']: w for w in J('power')}; at = 1797980400
        h = {t: r for t, r in hours_of(lambda k: pick[k](), [[at, pw.get('Puget Sound Energy'), pw.get('Seattle City Light')]]).items() if t >= start}
        path.write_text(json.dumps({'from': start, 'live': None, 'last': None, 'readings': 0, 'warnings': [], 'hours': [[t, *h[t]] for t in sorted(h)]}))
    r = update(saves, path); print(len(r['hours']), 'hours', r['warnings'])
