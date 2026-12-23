"""Save what the live feeds say now, because most of them forget within a day.
Usage: python snapshot.py <saves folder> [--dry]      (only Python's own library, no keys)
  <day>/<kind>.ndjson   one row a line, only rows not saved before, same shapes as tools/storm_raw
  latest.json           outage totals, snow notices from Metro, local headlines and a count of public posts, for the page
  record.json           the log the page draws: counts for each hour, and when each warning went out
  people.json           rows from sources that need a key (none is connected yet)
Staff names, truck ids, street addresses and request numbers are never written."""
import datetime as D, json, re, sys, time, urllib.parse, urllib.request, zoneinfo
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); import people_sources, record
PT = zoneinfo.ZoneInfo('America/Los_Angeles'); NOW = int(time.time()); SINCE = NOW - 26 * 3600
KC = 'https://gismaps.kingcounty.gov/arcgis/rest/services/RoadAlerts/'; SEA = 'https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/'; SOC = 'https://data.seattle.gov/resource/'
KINDS = ['Snow and Ice', 'Vegetation Near Power Lines']

def get(url):
    for wait in (0, 4):
        time.sleep(wait)
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'seattle-snow-route'}), timeout=40))
        except Exception as e: err = e
    raise err
def arc(layer, where='1=1', fields='*', page=2000):
    out = []
    for o in range(0, 20 * page, page):
        d = get(f'{layer}/query?' + urllib.parse.urlencode({'where': where, 'outFields': fields, 'outSR': 4326, 'geometryPrecision': 5, 'f': 'geojson', 'resultOffset': o, 'resultRecordCount': page}))
        if 'error' in d: raise RuntimeError(d['error'])
        out += d['features']
        if len(d['features']) < page: break
    return out
def lines(f):
    g = f['geometry'] or {}; return [g['coordinates']] if g.get('type') == 'LineString' else g.get('coordinates', [])
local = lambda s: int(D.datetime.fromisoformat(s[:19]).replace(tzinfo=PT).timestamp())
text = lambda s: D.datetime.fromtimestamp(s, PT).strftime('%Y-%m-%dT%H:%M:%S')
soc = lambda table, **q: get(f'{SOC}{table}.json?' + urllib.parse.urlencode({'$' + k: v for k, v in q.items()}))
place = lambda x: [round(float(x['longitude']), 4), round(float(x['latitude']), 4)]

def kc_trucks(): return [[f['properties']['StartTime'] // 1000, f['properties']['Label'], l] for n in (2, 3, 4) for f in arc(f'{KC}AVL_LiGOplowdata/MapServer/{n}', fields='StartTime,Label', page=1000) for l in lines(f)]
def redmond_trucks(): return [[0, f['properties']['ReportTime'] // 1000, *f['geometry']['coordinates'], f['properties']['SpreaderStatus']] for f in arc('https://gis.redmond.gov/arcgis/rest/services/SnowPlow/SnowRoutes/MapServer/0', fields='ReportTime,SpreaderStatus')]
def kirkland():
    w = D.datetime.fromtimestamp(SINCE, D.timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
    return [[f['properties']['FULL_STRNAME'], f['properties']['Last_Serviced'] // 1000, l] for f in arc('https://services2.arcgis.com/loGMwowmR0OPlOQb/arcgis/rest/services/AVL_Street_Status/FeatureServer/0', f"Last_Serviced >= timestamp '{w}'", 'FULL_STRNAME,Last_Serviced') for l in lines(f)]
def seattle_trucks(): return [[f['properties']['DATETIMESTAMP'] // 1000, 'truck', l] for n in ('0001', '0103', '0312') for f in arc(f'{SEA}WinterWeather_AVL_{n}hr_view/FeatureServer/0', fields='DATETIMESTAMP') for l in lines(f)]
def requests(): return [[x['webintakeservicerequests'], local(x['createddate']), *place(x)] for x in soc('5ngg-rpne', select='webintakeservicerequests,createddate,latitude,longitude', where=f"createddate>'{text(SINCE)}'", limit=50000) if x.get('latitude') and x.get('webintakeservicerequests')]
def wires_down(): return [[local(x['datetime']), *place(x)] for x in soc('kzjm-xkqj', select='datetime,latitude,longitude', where=f"datetime>'{text(SINCE)}' AND type='Wires Down'", limit=5000) if x.get('latitude')]
def crash_calls(): return [[local(x['datetime']), *place(x)] for x in soc('kzjm-xkqj', select='datetime,latitude,longitude', where=f"datetime>'{text(SINCE)}' AND type like 'MVI%'", limit=5000) if x.get('latitude')]
def state_alerts():
    q = {'where': "EventCategoryTypeDescription NOT IN ('Construction','Maintenance')", 'outFields': 'EventCategoryDescription,HeadlineMessage,LastModifiedDate', 'geometry': '-122.55,47.08,-121.06,47.78', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'outSR': 4326, 'geometryPrecision': 5, 'f': 'geojson'}
    return [[f['properties']['LastModifiedDate'] // 1000, *f['geometry']['coordinates'], f['properties']['EventCategoryDescription'], ' '.join(re.sub('<[^>]*>', '', f['properties']['HeadlineMessage'] or '').split())[:220]] for f in get('https://data.wsdot.wa.gov/arcgis/rest/services/TravelInformation/TravelInfoRoadAlerts/FeatureServer/0/query?' + urllib.parse.urlencode(q))['features']]
# Headlines from the news feeds these sites publish for readers: title, link, time, nothing else
FEEDS = {'West Seattle Blog': 'https://westseattleblog.com/feed/', 'My Ballard': 'https://www.myballard.com/feed/', 'Capitol Hill Seattle': 'https://www.capitolhillseattle.com/feed/', 'Shoreline Area News': 'https://www.shorelineareanews.com/feeds/posts/default?alt=rss', 'The B-Town Blog': 'https://b-townblog.com/feed/', 'Redmond Reporter': 'https://www.redmond-reporter.com/feed/', 'MyNorthwest': 'https://mynorthwest.com/feed/', 'SDOT Blog': 'https://sdotblog.seattle.gov/feed/'}
WINTER = re.compile(r'\b(snow\w*|icy|black ice|ice storm|slush\w*|slick|sledding|freez\w+|winter storm|unplowed)\b', re.I)
def news():
    import email.utils, html, xml.etree.ElementTree as X
    def one(kv):
        try:
            raw = urllib.request.urlopen(urllib.request.Request(kv[1], headers={'User-Agent': 'seattle-snow-route'}), timeout=25).read(3_000_000)
            if b'<!DOCTYPE' in raw[:500] or b'<!ENTITY' in raw: return None
            return [[int(email.utils.parsedate_to_datetime(i.findtext('pubDate')).timestamp()), kv[0], html.unescape(i.findtext('title') or '').strip()[:140], (i.findtext('link') or '').strip()] for i in X.fromstring(raw).iter('item') if i.findtext('pubDate')]
        except Exception: return None
    with ThreadPoolExecutor(4) as ex: got = [g for g in ex.map(one, FEEDS.items()) if g is not None]
    if not got: raise RuntimeError('no news feed answered')
    return sorted((r for g in got for r in g if r[0] > NOW - 72 * 3600 and WINTER.search(r[2]) and not re.search('Snow White|DUI', r[2]) and r[3].startswith('https://')), reverse=True)
def posts():   # how many public Mastodon posts under Seattle weather tags speak of snow or ice; the posts themselves are not kept
    seen = set()
    for tag in ('seattle', 'wawx', 'seattlesnow', 'pnw'):
        for x in get(f'https://mastodon.social/api/v1/timelines/tag/{tag}?limit=40'):
            if D.datetime.fromisoformat(x['created_at'].replace('Z', '+00:00')).timestamp() > NOW - 86400 and re.search(r'\b(snow\w*|ice|icy|slush\w*|slick)\b', re.sub('<[^>]*>', ' ', x['content']), re.I) and (tag != 'pnw' or 'seattle' in x['content'].lower()): seen.add(x['uri'])
    return {'n': len(seen)}
def snow_reports():
    ps = [f['properties'] for f in get('https://mesonet.agron.iastate.edu/geojson/lsr.geojson?states=WA&hours=26')['features']]
    return [[int(D.datetime.fromisoformat(p['valid'].replace('Z', '+00:00')).timestamp()), float(p['magf']), p['lon'], p['lat'], p['city'], p['county'], p['source']] for p in ps if p['wfo'] == 'SEW' and p['typetext'] == 'SNOW']
def closures():
    out = []
    for f in arc(f'{KC}KingCo_Road_Alerts/MapServer/2'):
        p = {k.split('.')[-1]: v for k, v in f['properties'].items()}; s = p.get('ActualClosedDate')
        if s and s / 1000 > SINCE - 5 * 86400: out += [[p['ClosureID'], ' '.join((p['LocationLimits'] or '').split()), s // 1000, (p['ActualOpenDate'] or 0) // 1000, p['ClosureReason'], l] for l in lines(f)]
    return out
def power():
    s = get('https://www.pse.com/api/sitecore/OutageMap/AnonymoussMapListView')['UnplannedOutageSummary']; return {'customers': s['CustomerAfftectedCount'], 'outages': s['OutageCount']}
def city_light():
    e = get('https://utilisocial.io/datacapable/v2/p/scl/map/events'); return {'customers': sum(x.get('numPeople') or 0 for x in e), 'outages': len(e)}
def metro():
    heads = [e['alert']['header_text']['translation'][0]['text'] for e in get('https://s3.amazonaws.com/kcm-alerts-realtime-prod/alerts_enhanced.json')['entity'] if e.get('alert')]
    return [h for h in heads if re.search(r'\b(snow|ice|icy|slush)\b', h, re.I)][:30]

OFF = json.loads((Path(__file__).parent.parent / 'site/config.json').read_text()).get('off', [])   # sources switched off for the page are not saved either
ROWS = [f for f in (kc_trucks, redmond_trucks, kirkland, seattle_trucks, requests, wires_down, crash_calls, state_alerts, news, snow_reports, closures) if not ('kir' in OFF and f is kirkland)]
def attempt(f):
    try: return f.__name__, f(), None
    except Exception as e: return f.__name__, None, f'{type(e).__name__} {str(e)[:80]}'
def when(kind, r): return r[{'kc_trucks': 0, 'seattle_trucks': 0, 'wires_down': 0, 'crash_calls': 0, 'state_alerts': 0, 'news': 0, 'snow_reports': 0, 'closures': 2}.get(kind, 1)]

def main(out, dry=False):
    with ThreadPoolExecutor(4) as ex: got = {k: (v, e) for k, v, e in ex.map(attempt, ROWS + [power, city_light, metro, posts])}
    log = {}
    for f in ROWS:
        k = f.__name__; rows, err = got[k]
        if err: log[k] = 'no answer: ' + err; continue
        days, new = {}, 0
        for r in rows: days.setdefault(text(when(k, r))[:10], []).append(json.dumps(r, separators=(',', ':'), ensure_ascii=False))
        for day, rs in days.items():
            p = out / day / f'{k}.ndjson'; old = set(p.read_text().split('\n')) if p.exists() else set(); add = [r for r in dict.fromkeys(rs) if r not in old]; new += len(add)
            if add and not dry: p.parent.mkdir(parents=True, exist_ok=True); p.open('a').write('\n'.join(add) + '\n')
        log[k] = f'{len(rows)} rows, {new} new'
    pw, cl, me = (got[k] for k in ('power', 'city_light', 'metro')); log.update({k: got[k][1] and 'no answer: ' + got[k][1] or str(got[k][0])[:80] for k in ('power', 'city_light', 'metro', 'posts')})
    latest = {'at': NOW, 'pse': pw[0], 'scl': cl[0], 'metro': me[0], 'news': [dict(zip(('t', 'site', 'title', 'url'), r)) for r in (got['news'][0] or [])[:12]], 'posts': got['posts'][0]}
    people, off = people_sources.read_all(SINCE); log['not connected'] = '; '.join(off.values())
    if not dry:
        out.mkdir(parents=True, exist_ok=True); (out / 'latest.json').write_text(json.dumps(latest)); (out / 'people.json').write_text(json.dumps(people))
        d = out / text(NOW)[:10]; d.mkdir(exist_ok=True); (d / 'power.ndjson').open('a').write(json.dumps([NOW, pw[0], cl[0]]) + '\n')
        if not (out / 'record.json').exists(): (out / 'record.json').write_bytes((Path(__file__).parent.parent / 'site/data/record.json').read_bytes())
        r = record.update(out, out / 'record.json', reading=NOW); log['record'] = f"{len(r['hours'])} hours, {len(r['warnings'])} warnings"
    for k, v in log.items(): print(f'{k:16} {v}')
    return 0 if any(got[f.__name__][1] is None for f in ROWS) else 1
if __name__ == '__main__': sys.exit(main(Path(sys.argv[1]), '--dry' in sys.argv))
