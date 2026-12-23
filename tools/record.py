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

ask = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'seattle-snow-route'}), timeout=40))
# One advisory can cover many areas and reach each one at another hour, so the time is read for each area
AREAS = {'WAZ315': 'Seattle and the lowlands', 'WAZ314': 'Eastside', 'WAZ302': 'Mountains and foothills', 'WAZ303': 'Mountains and foothills', 'WAZ307': 'Mountains and foothills'}
def warnings(since):
    """Winter watches, warnings and advisories for King County, with the minute each one went out for that area."""
    out = {}
    for y in sorted({time.gmtime(since).tm_year, time.gmtime().tm_year}):
        for e in ask(IEM + str(y))['events']:
            if e['phenomena'] not in WINTER or not ('Seattle' in e['locations'] or 'King' in e['locations'] or 'Eastside' in e['locations']) or utc(e['expire']) <= since: continue
            for u in ask(f"https://mesonet.agron.iastate.edu/json/vtec_event.py?wfo=KSEW&year={y}&phenomena={e['phenomena']}&significance={e['significance']}&etn={e['eventid']}")['ugcs']:
                if u['ugc'] not in AREAS or utc(u['utc_expire']) <= since: continue
                w = {'name': f"{e['ph_name']} {e['sig_name']}", 'where': AREAS[u['ugc']], 'out': utc(u['utc_product_issue']), 'from': utc(u['utc_issue']), 'to': utc(u['utc_expire'])}
                k = (w['name'], w['where']); o = next((x for x in out.values() if (x['name'], x['where']) == k and x['from'] < w['to'] and w['from'] < x['to']), None)
                if o: o.update(out=min(o['out'], w['out']), to=max(o['to'], w['to']), **{'from': min(o['from'], w['from'])})
                else: out[len(out)] = w
    return sorted(out.values(), key=lambda e: e['out'])

def hours_of(rows_of):
    h = {}
    def add(t, col, n=1): r = h.setdefault(int(t) // 3600 * 3600, [0, 0, 0, 0]); r[col] += n
    for k, t, *_ in rows_of('requests'):
        if k in KIND: add(t, COLS.index(KIND[k]))
    for t, *_ in rows_of('wires_down'): add(t, 2)
    for kind, i in (('kc_trucks', 0), ('redmond_trucks', 1), ('kirkland', 1), ('seattle_trucks', 0)):
        for r in rows_of(kind): add(r[i], 3)
    return h

def merge(old, new):
    for t, r in new.items():
        a = old.setdefault(t, [0, 0, 0, 0]); old[t] = [max(x, y) for x, y in zip(a[:4], r[:4])]
    return old

def update(saves, path, start=None, reading=None):
    old = json.loads(path.read_text()) if path.exists() else {'from': start, 'live': None, 'last': None, 'readings': 0, 'warnings': [], 'hours': []}
    days = sorted(p for p in saves.iterdir() if p.is_dir() and len(p.name) == 10) if saves.is_dir() else []
    def rows_of(kind): return [json.loads(l) for d in days for f in [d / f'{kind}.ndjson'] if f.exists() for l in f.read_text().splitlines() if l]
    h = merge({r[0]: r[1:5] for r in old['hours']}, {t: r for t, r in hours_of(rows_of).items() if t >= old['from']})
    if reading: old['live'] = old['live'] or reading; old['last'] = reading; old['readings'] += 1
    try: old['warnings'] = warnings(old['from']) or old['warnings']
    except Exception as e: print('warnings', 'no answer:', type(e).__name__)
    old['hours'] = [[t, *h[t]] for t in sorted(h)]; path.write_text(json.dumps(old, separators=(',', ':'))); return old

if __name__ == '__main__':
    saves, path = Path(sys.argv[1]), Path(sys.argv[2])
    if len(sys.argv) > 3:      # first run: start from a storm that was gathered by hand
        raw = Path(sys.argv[3]); J = lambda n: json.loads((raw / f'{n}.json').read_text()); q = J('requests'); K = q['kinds']; pick = {'requests': lambda: [[K[r[0]], *r[1:]] for r in q['rows']], 'wires_down': lambda: J('wires_down'), 'kc_trucks': lambda: J('raw_kc_trucks'), 'redmond_trucks': lambda: J('raw_redmond_trucks'), 'kirkland': lambda: J('raw_kirkland'), 'seattle_trucks': lambda: []}
        start = 1797753600
        h = {t: r for t, r in hours_of(lambda k: pick[k]()).items() if t >= start}
        path.write_text(json.dumps({'from': start, 'live': None, 'last': None, 'readings': 0, 'warnings': [], 'hours': [[t, *h[t]] for t in sorted(h)]}))
    r = update(saves, path); print(len(r['hours']), 'hours', r['warnings'])
