"""Snow for one storm that reaches the whole county, mountains too. Adds to a raw storm folder:
  snow_grid.json     snow that fell, every 6 hours, on NOAA's 4 km grid (National Snowfall Analysis), added up
  snow_reports.json  gains the CoCoRaHS volunteers that the Weather Service's own list left out
Usage: fetch_snow.py <raw folder> <first 6-hour step, UTC> <last> <report day>      e.g. storm_raw 2026122012 2026122300 2026-12-21
A step is named for the hour it ends."""
import datetime as D, json, math, sys, urllib.request
from pathlib import Path
import numpy as np
from rasterio.io import MemoryFile
from rasterio.windows import Window
RAW, A, B, DAY = Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]; W, N, NX, NY, STEP = -122.66, 47.90, 43, 23, .04
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'seattle-snow-route'}), timeout=60).read()
t = lambda s: D.datetime.strptime(s, '%Y%m%d%H').replace(tzinfo=D.timezone.utc); at, end, times, cum, total = t(A), t(B), [int(t(A).timestamp()) - 21600], [np.zeros((NY, NX))], np.zeros((NY, NX))
while at <= end:
    with MemoryFile(get(f'https://www.nohrsc.noaa.gov/snowfall_v2/data/{at:%Y%m}/sfav2_CONUS_6h_{at:%Y%m%d%H}.tif')) as m, m.open() as r:
        row, col = r.index(W + STEP / 2, N - STEP / 2); v = r.read(1, window=Window(col, row, NX, NY)).astype(float); x0, y0 = r.xy(row, col)
    total = total + np.where(v > 0, v, 0); cum.append(total); times.append(int(at.timestamp())); at += D.timedelta(hours=6)
(RAW / 'snow_grid.json').write_text(json.dumps({'w': round(x0, 3), 'n': round(y0, 3), 'step': STEP, 'nx': NX, 'ny': NY, 't': times, 'cum': [[round(float(q), 1) for q in c.ravel()] for c in cum]}, separators=(',', ':'))); print('grid', len(times), 'times, most', total.max().round(1), 'in')
rep = json.loads((RAW / 'snow_reports.json').read_text()); new = 0; cut = []
for f in json.loads(get(f'https://mesonet.agron.iastate.edu/api/1/daily.geojson?network=WA_COCORAHS&date={DAY}'))['features']:
    p = f['properties']; s = p.get('snow')
    if s is None or not f['geometry']: continue
    lo, la = f['geometry']['coordinates'][:2]
    if not (-122.6 < lo < -121.6 and 47.05 < la < 47.95): continue
    if s == 0 and p.get('snowd') is None: cut.append(p['name']); continue     # a nought with no depth beside it: the snow box was left at nought
    if any(math.hypot((r['lon'] - lo) * 75.2, (r['lat'] - la) * 111.2) < 1.3 and abs(r['in'] - s) < .15 for r in rep): continue      # the same volunteer, already in the Weather Service's list
    rep.append({'t': int(D.datetime.fromisoformat(DAY + 'T07:00:00-08:00').timestamp()), 'in': round(s, 1), 'lon': round(lo, 2), 'lat': round(la, 2), 'place': p['name'], 'county': '', 'by': 'CoCoRaHS'}); new += 1; print('  added', p['name'], s)
(RAW / 'snow_reports.json').write_text(json.dumps(rep, separators=(',', ':'))); print(new, 'reports added, left out as not measured:', cut)
