"""Buses when it snows. Usage: build_metro.py <GTFS folder> <site/data/metro.json>
What Metro plans for each route comes from its own snow routes page, and stops from its schedule file (GTFS).
The county also publishes a layer of reroute lines (TRANSIT_REROUTES_LINE_646). It is not drawn: its pieces matched Metro's printed maps for routes 48 and 128,
but only 25 of the 105 routes that change have one marked Active, so a map of them would make the other 80 look unchanged. Each bus links to Metro's own map."""
import collections, csv, datetime, html, json, re, sys, urllib.request
from pathlib import Path
G, OUT = Path(sys.argv[1]), Path(sys.argv[2]); get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'seattle-snow-route'}), timeout=60).read().decode()
PAGE = 'https://kingcounty.gov/en/dept/metro/routes-and-service/snow-routes'
R, odd = {}, []
for c in get(PAGE).split('<div class="card">')[1:]:
    m = re.search(r'<span class="badge[^>]*>\s*(.*?)\s*</span>\s*(.*?)\s*</h2>', c, re.S); t = re.search(r'class="title-sm">(.*?)</p>\s*<p>(.*?)</p>', c, re.S); u = re.search(r'data-src="([^"]+/(m\d+)\.jpg)"', c)
    if not m or not t: continue
    name, badge = (html.unescape(' '.join(re.sub('<[^>]*>', ' ', x).split())) for x in m.groups()); say = html.unescape(' '.join(re.sub('<[^>]*>', ' ', t[2]).split())); b = badge.lower()
    # snow: 0 same way, 1 another way, 2 does not run, 3 may be moved or stopped. esn, the Emergency Snow Network: 1 runs, 0 does not, 2 only a shuttle
    snow = 3 if 'rerouted or canceled' in b or 'interrupted' in b else 2 if 'cancel' in b else 0 if 'follow the regular routing' in say or b.startswith('regular') else 1 if 'snow route' in b else None
    if snow is None: odd.append((name, badge)); continue
    esn = 2 if 'only the shuttle' in say else 0 if 'will not operate. ' in say + ' ' and 'declares an emergency, the bus will not operate' in say else int('esn' in b)
    R[name] = {'n': name, 'to': html.unescape(re.sub('<[^>]*>', '', t[1])).split(' - ', 1)[-1].strip(), 'snow': snow, 'esn': esn, 'map': u and u[1], 'badge': badge}
print(len(R), 'routes', collections.Counter((r['snow'], r['esn'], r['badge']) for r in R.values()), 'not read:', odd)
ids = {r['route_id']: r['route_short_name'] for r in csv.DictReader(open(G / 'routes.txt'))}; trips = {t['trip_id']: ids[t['route_id']] for t in csv.DictReader(open(G / 'trips.txt'))}; at = collections.defaultdict(set)
with open(G / 'stop_times.txt') as f:
    rd = csv.reader(f); h = next(rd); a, b = h.index('trip_id'), h.index('stop_id')
    for x in rd: at[x[b]].add(trips.get(x[a]))
order = list(R); idx = {k: i for i, k in enumerate(order)}; alias = {k.replace(' Line', '').replace('DART ', ''): k for k in order}; key = lambda n: idx.get(n, idx.get(alias.get((n or '').replace(' Line', ''))))
def there(u):   # Metro's page can name a map picture that is not there; the bus then links to the page itself
    try: return urllib.request.urlopen(urllib.request.Request(u, method='HEAD', headers={'User-Agent': 'seattle-snow-route'}), timeout=30).status == 200
    except OSError: return False
BASE = next(r['map'] for r in R.values() if r['map']).rsplit('/', 1)[0] + '/'
for r in R.values():
    if r['map'] and not there(r['map']): print('no map picture:', r['n']); r['map'] = None
stops = []
for s in csv.DictReader(open(G / 'stops.txt')):
    l = sorted({key(n) for n in at[s['stop_id']]} - {None})
    if l: stops.append([round(float(s['stop_lon']), 5), round(float(s['stop_lat']), 5), l])
seen = {i for s in stops for i in s[2]}; print(len(stops), 'stops; no stop in the schedule:', [order[i] for i in range(len(order)) if i not in seen])
json.dump({'read': str(datetime.date.today()), 'page': PAGE, 'routes': [[r['n'], r['to'], r['snow'], r['esn'], (r['map'] or '').rsplit('/', 1)[-1]] for r in R.values()], 'maps': BASE, 'stops': stops}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
