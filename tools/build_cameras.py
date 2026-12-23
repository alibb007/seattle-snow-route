"""Make site/data/cameras.json from the public camera lists.

    python build_cameras.py <folder with the lists> <site/data>

Lists (saved as JSON in the folder):
  cams.json     Seattle Travelers map list (Seattle and WSDOT cameras)
  kcra3.json    King County road alerts service, camera layer
  cam_red.json  Redmond traffic cameras
  cam_kir.json  Kirkland traffic cameras
  cam_state.json  the state's own camera list, data.wsdot.wa.gov TravelInfoCamerasWeather layer 0
  cam_bel.json  Bellevue's camera list, TrafficCameras_Public_View layer 0. These are live video, not pictures
  cities.json   King County city shapes, to keep the state's list to this county
Row: [name, lon, lat, picture or video address, owner 0 Seattle, 1 WSDOT, 2 King County, 3 Redmond, 4 Kirkland, 5 Bellevue]
"""
import json, re, sys, collections
src, out = sys.argv[1], sys.argv[2]
load = lambda n: json.load(open(f'{src}/{n}'))
rows, seen = [], set()

def add(name, lon, lat, url, owner):
    url = (url or '').strip().replace('http://', 'https://')
    if not url.startswith('https://') or not re.search(r'\.(jpe?g|m3u8)$', url, re.I) or not (-122.6 < lon < -121 and 47 < lat < 47.85):
        return
    key = url.lower().split('/')[-2 if url.endswith('.m3u8') else -1]
    if key in seen:
        return
    seen.add(key)
    name = re.sub(r'\s+', ' ', re.sub(r'^\[.*?\]\s*', '', name or '')).strip()
    rows.append([name, round(lon, 5), round(lat, 5), url, owner])

for f in load('cam_red.json')['features']:
    p = f['properties']
    add(p['Description'], *f['geometry']['coordinates'][:2], p['ImagePath'], 3)
for f in load('kcra3.json')['features']:
    p = f['properties']
    if p.get('Live') == 1:
        add(re.sub(r'\s+-\s.*', '', p['Location'] or ''), *f['geometry']['coordinates'][:2], p['ImageURL'], 2)
for f in load('cams.json')['Features']:
    lat, lon = f['PointCoordinate']
    for c in f['Cameras']:
        base = {'sdot': 'https://www.seattle.gov/trafficcams/images/', 'wsdot': 'https://images.wsdot.wa.gov/nw/'}[c['Type']]
        add(c['Description'], lon, lat, base + c['ImageUrl'], 0 if c['Type'] == 'sdot' else 1)
for f in load('cam_kir.json')['features']:
    p = f['properties']
    who = {'CoK': 4, 'WSDOT': 1}.get(p['OWNER'], 5 if 'ellevue' in (p['OWNER'] or '') + (p['IMAGE_'] or '') else 3)
    add(p['LOCATION'], *f['geometry']['coordinates'][:2], p['IMAGE_'], who)
from shapely.geometry import shape, Point
from shapely.ops import unary_union
shapes = load('cities.json'); county = unary_union([shape(x['geometry']).buffer(0) for x in (shapes if isinstance(shapes, list) else shapes['features'])]).buffer(.004)
for f in load('cam_state.json')['features']:
    p, at = f['properties'], f['geometry']['coordinates'][:2]
    if county.contains(Point(at)) and '/airports/' not in p['ImageURL'].lower() and '/wsf/' not in p['ImageURL'].lower():
        add(re.sub(r' at MP [\d.]+: ', ' @ ', p['CameraTitle']), *at, p['ImageURL'], 1)
for f in load('cam_bel.json')['features']:
    p = f['properties']
    if p['Media'] == 'Stream' and p['ID']:
        add(p['Display_Address'], *f['geometry']['coordinates'][:2], f"https://trafficcams.bellevuewa.gov/traffic-edge/{p['ID'].strip()}L.stream/playlist.m3u8", 5)
json.dump(rows, open(f'{out}/cameras.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(rows), collections.Counter(r[4] for r in rows))
print({u: n for u, n in collections.Counter('/'.join(r[3].split('/')[:4]) for r in rows).items()})
