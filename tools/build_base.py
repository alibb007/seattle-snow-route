"""Step 3. Land shapes, heights as map tiles, and place labels. Usage: build_base.py <work folder> <dem folder> <site/data>"""
import json, math, os, sys
import numpy as np
from PIL import Image
from shapely.geometry import shape, mapping, box
from shapely.ops import unary_union
from shapely import set_precision
from demlib import Dem, W, S, E, N
from concurrent.futures import ThreadPoolExecutor
WK, DEM, OUT = sys.argv[1:4]
L = lambda n: json.load(open(f'{WK}/{n}.json'))
fc = lambda rows: {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': p, 'geometry': mapping(g)} for p, g in rows if not g.is_empty]}
frame = box(W, S, E, N)
def tidy(g, tol): return set_precision(g.buffer(0).simplify(tol), 1e-5)
water = unary_union([shape(x['geometry']).buffer(0) for x in L('water') if x['properties']['WATER'] == 'Water' or 'bridge' in x['properties'].get('FEAT_TYPE', 'bridge')]).intersection(frame)
cities = [(x['properties']['CITYNAME'], shape(x['geometry']).buffer(0)) for x in L('cities')]
county = unary_union([g for _, g in cities]).buffer(.0003).buffer(-.0003)
parks = unary_union([shape(x['geometry']).buffer(0) for x in L('parks')]).intersection(frame)
json.dump({'water': fc([({}, tidy(g, .00004)) for g in getattr(water, 'geoms', [water])]),
           'parks': fc([({}, tidy(g, .00008)) for g in getattr(parks, 'geoms', [parks]) if g.area > 2e-6]),
           'cities': fc([({'n': n}, tidy(g.boundary, .00005) if False else set_precision(g.boundary.simplify(.00005), 1e-5)) for n, g in cities if n != 'King County']),
           'county': fc([({}, set_precision(county.boundary.simplify(.0002), 1e-5))]),
           'outside': fc([({}, set_precision(box(W - 2, S - 2, E + 2, N + 2).difference(county.simplify(.0002)), 1e-5))])}, open(f'{WK}/base.json', 'w'))

# Heights: "terrarium" picture tiles (height written into red, green, blue), rounded to half a metre so they stay small
dem = Dem(DEM); T = 512
def lon(x, z): return x / 2 ** z * 360 - 180
def lat(y, z): return np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * np.asarray(y) / 2 ** z))))
def tx(z): return range(int((W + 180) / 360 * 2 ** z), int((E + 180) / 360 * 2 ** z) + 1)
def ty(z):
    f = lambda a: (1 - math.asinh(math.tan(math.radians(a))) / math.pi) / 2 * 2 ** z; return range(int(f(N)), int(f(S)) + 1)
def tile(a):
    z, x, y = a; b = box(lon(x, z), float(lat(y + 1, z)), lon(x + 1, z), float(lat(y, z)))
    if not b.intersects(county): return 0
    k = max(1, round(2 ** (12.2 - z)))       # average over the square a pixel covers
    lo = lon(x + (np.arange(T * k) + .5) / (T * k), z); la = lat(y + (np.arange(T * k) + .5) / (T * k), z)
    h = dem.at(*np.meshgrid(lo, la)).reshape(T, k, T, k).mean((1, 3))
    h = np.round(np.clip(h, 0, None) * 2) / 2 + 32768
    img = np.dstack([h // 256, h % 256, (h % 1) * 256]).astype('uint8')
    d = f'{OUT}/terrain/{z}/{x}'; os.makedirs(d, exist_ok=True); Image.fromarray(img).save(f'{d}/{y}.webp', lossless=True, quality=100, method=4)
    return os.path.getsize(f'{d}/{y}.webp')
jobs = [(z, x, y) for z in (8, 9, 10, 11) for x in tx(z) for y in ty(z)]
with ThreadPoolExecutor(6) as ex: sz = list(ex.map(tile, jobs))
print('terrain', sum(s > 0 for s in sz), 'tiles', round(sum(sz) / 1e6, 1), 'MB, biggest', max(sz))
json.dump(['%d/%d/%d' % j for j, s in zip(jobs, sz) if s], open(f'{OUT}/terrain/have.json', 'w'), separators=(',', ':'))
