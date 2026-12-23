"""One-off: turn the feeds pulled on 22 Dec 2026 into small storm files.
Usage: capture_storm.py <folder with the raw feed files> <output folder>
Drops staff names, vehicle ids, street addresses and request numbers."""
import json, sys, datetime as D, zoneinfo
from pathlib import Path
src, out = Path(sys.argv[1]), Path(sys.argv[2])
PT = zoneinfo.ZoneInfo('America/Los_Angeles')
A = int(D.datetime(2026, 12, 20, tzinfo=PT).timestamp()); B = A + 2 * 86400
J = lambda n: json.loads((src / n).read_text())
local = lambda s: int(D.datetime.fromisoformat(s[:19]).replace(tzinfo=PT).timestamp())
r4 = lambda v: round(float(v), 4)
def save(n, d):
    (out / n).write_text(json.dumps(d, separators=(',', ':'))); print(n, len(d), (out / n).stat().st_size)

# City of Seattle service requests: every kind is kept (kind, time, place) because the proof needs the "other" ones too
kinds, rows = [], []
for x in J('fifi.json'):
    if not x.get('latitude') or float(x['latitude']) < 47: continue
    k = x['webintakeservicerequests']
    if k not in kinds: kinds.append(k)
    rows.append([kinds.index(k), local(x['createddate']), r4(x['longitude']), r4(x['latitude'])])
save('requests.json', {'kinds': kinds, 'rows': rows})
save('wires_down.json', [[local(x['datetime']), r4(x['longitude']), r4(x['latitude'])] for x in J('fire.json') if x['type'] == 'Wires Down'])

# Spotter snowfall reports, Seattle weather office. Sea-Tac came twice (official + public copy): keep one.
seen, rep = set(), []
for x in J('lsr.json')['features']:
    p = x['properties']
    if p['wfo'] != 'SEW' or p['typetext'] != 'SNOW': continue
    key = (p['valid'], p['lon'], p['lat'], p['magnitude'])
    if key in seen: continue
    seen.add(key)
    rep.append({'t': int(D.datetime.fromisoformat(p['valid'].replace('Z', '+00:00')).timestamp()), 'in': float(p['magnitude']),
                'lon': p['lon'], 'lat': p['lat'], 'place': p['city'], 'county': p['county'], 'by': p['source']})
save('snow_reports.json', rep)

# King County road closures that began in the two storm days. The county gives the reason as "Other" for all of them.
cl = {}
for x in J('kcra0.json')['features']:
    p, pre = x['properties'], 'roads.CurrentClosures_View.'
    s = p[pre + 'ActualClosedDate']
    if not s or not A <= s / 1000 < B: continue
    c = cl.setdefault(p[pre + 'ClosureID'], {'name': ' '.join(p[pre + 'LocationLimits'].split()), 'start': s // 1000, 'end': (p[pre + 'ActualOpenDate'] or 0) // 1000 or None,
                                            'reason': p[pre + 'ClosureReason'], 'lines': []})
    g = x['geometry']
    c['lines'] += [[[round(a, 5), round(b, 5)] for a, b in l] for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates'])]
save('closures_kc.json', list(cl.values()))

# Redmond trucks: GPS points, 24 h memory, so the first one we could keep is 21 Dec 3 PM. Truck ids become 1..n.
pts, ids = {}, {}
for o in (0, 2000, 4000, 6000):
    for x in J(f'redpos_{o}.json')['features']:
        p = x['properties']; ids.setdefault(p['VehicleId'], len(ids) + 1)
        pts[p['OBJECTID']] = [ids[p['VehicleId']], p['ReportTime'] // 1000, *[round(v, 5) for v in x['geometry']['coordinates']], p['SpreaderStatus']]
save('raw_redmond_trucks.json', sorted(pts.values()))
save('raw_redmond_routes.json', [{'name': x['properties']['StreetName'], 'hours': x['properties']['HoursSincePlowed'], 'prio': x['properties']['d_Priority'],
     'line': x['geometry']['coordinates'] if x['geometry']['type'] == 'LineString' else sum(x['geometry']['coordinates'], [])} for x in J('red1.json')['features']])

# King County trucks, 12 h memory: 22 Dec 8:44 AM to 1:43 PM is all that was left
kc = []
for n in ('kp4_0.json', 'kp4_1000.json', 'kp3.json'):
    for x in J(n)['features']:
        p, g = x['properties'], x['geometry']
        if g: kc.append([p['StartTime'] // 1000, p['Label'], [[round(a, 5), round(b, 5)] for a, b in (g['coordinates'] if g['type'] == 'LineString' else sum(g['coordinates'], []))]])
save('raw_kc_trucks.json', kc)

# Kirkland: last time a truck served each street piece, read 22 Dec 3:20 PM
save('raw_kirkland.json', [[x['properties']['FULL_STRNAME'], x['properties']['Last_Serviced'] // 1000, [[round(a, 5), round(b, 5)] for a, b in (x['geometry']['coordinates'] if x['geometry']['type'] == 'LineString' else sum(x['geometry']['coordinates'], []))]]
     for x in json.loads((src.parent / 'streets/kirk_serv.json').read_text()) if (x['properties']['Last_Serviced'] or 0) / 1000 >= A])

# Power: totals only (no terms were found for either feed)
pse, scl = J('pse.json'), J('scl.json')
save('power.json', [{'who': 'Puget Sound Energy', 'at': '2026-12-22 15:00', 'customers': pse['UnplannedOutageSummary']['CustomerAfftectedCount'], 'outages': pse['UnplannedOutageSummary']['OutageCount']},
                    {'who': 'Seattle City Light', 'at': '2026-12-22 15:08', 'customers': sum(e['numPeople'] for e in scl), 'outages': len(scl)}])
