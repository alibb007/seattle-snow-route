"""Step 4a. King County's address points (about 676,000), number, street, town and place only. Usage: fetch_addresses.py <work folder>"""
import json, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
S = 'https://services.arcgis.com/Ej0PsM5Aw677QF1W/arcgis/rest/services/ADDRESS_POINT_642/FeatureServer/0/query'
def ask(**k):
    for go in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(S, urllib.parse.urlencode({'f': 'json', **k}).encode(), {'User-Agent': 'seattle-snow-route'}), timeout=60) as r: d = json.load(r)
            if 'error' not in d: return d
        except Exception: pass
        time.sleep(2 + go * 3)
    sys.exit('no answer')
if __name__ == '__main__':
    ids = sorted(ask(where='1=1', returnIdsOnly='true')['objectIds']); step = 1000; cuts = [ids[i:i + step] for i in range(0, len(ids), step)]
    def part(c): return [[a['ADDR_NUM'], a['FULLNAME'], a['CTYNAME'], a['ZIP5'], round(a['LON'], 5), round(a['LAT'], 5)] for a in (x['attributes'] for x in ask(where=f'OBJECTID>={c[0]} AND OBJECTID<={c[-1]}', outFields='ADDR_NUM,FULLNAME,CTYNAME,ZIP5,LON,LAT', returnGeometry='false', resultRecordCount=step)['features']) if a['ADDR_NUM'] and a['FULLNAME'] and a['LON']]
    with ThreadPoolExecutor(6) as x: rows = [r for l in x.map(part, cuts) for r in l]
    json.dump(rows, open(sys.argv[1] + '/addresses.json', 'w'), separators=(',', ':')); print(len(ids), 'asked,', len(rows), 'kept')
