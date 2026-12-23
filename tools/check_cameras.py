"""Step 5b. Take out cameras that are not live. Usage: check_cameras.py <site/data>
Three reasons: no picture in three tries, a picture more than a day old, or an "unavailable" sign in place of the road.
A sign is the same picture on three or more cameras of one owner. Run build_cameras.py first to bring back the ones that were fixed."""
import collections, email.utils, io, json, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
f = sys.argv[1] + '/cameras.json'; C = json.load(open(f))
def look(c):
    try:
        with urllib.request.urlopen(urllib.request.Request(c[3], headers={'User-Agent': 'seattle-snow-route'}), timeout=15) as r:
            at = r.headers.get('Last-Modified'); im = Image.open(io.BytesIO(r.read())); im.draft('L', (256, 256)); a = np.asarray(im.convert('L').resize((32, 32)), float)
        return a[:28], at and (time.time() - email.utils.parsedate_to_datetime(at).timestamp()) / 86400   # the last rows can hold a clock
    except Exception: return None
VIDEO = 5   # Bellevue: live video, so the test is a playlist that answers, not a picture
def plays(c):
    try: return urllib.request.urlopen(urllib.request.Request(c[3], headers={'User-Agent': 'seattle-snow-route'}), timeout=15).read(200).startswith(b'#EXTM3U')
    except Exception: return False
got = {}; left = [c for c in C if c[4] != VIDEO]; videos = [c for c in C if c[4] == VIDEO]
for go in range(3):
    if go: time.sleep(4)
    with ThreadPoolExecutor(24) as x: res = list(x.map(look, left))
    got |= {c[3]: r for c, r in zip(left, res) if r}; left = [c for c, r in zip(left, res) if not r]
why = {c[3]: 'no picture' for c in left}
with ThreadPoolExecutor(16) as x: why |= {c[3]: 'no video' for c, up in zip(videos, x.map(plays, videos)) if not up}
for c in C:
    r = got.get(c[3])
    if r and r[1] and r[1] > 1: why[c[3]] = 'old picture'
for own in {c[4] for c in C} - {VIDEO}:
    k = [c for c in C if c[4] == own and c[3] in got]; a = np.array([got[c[3]][0] for c in k])
    for c, g in zip(k, a):
        if (np.abs(a - g).mean((1, 2)) < 2).sum() >= 3 and g.std() > 8: why[c[3]] = 'unavailable sign'
print(collections.Counter((c[4], why[c[3]]) for c in C if c[3] in why))
if len(why) > len(C) * .25: sys.exit('Too many at once: looks like a network fault, nothing changed.')
json.dump([c for c in C if c[3] not in why], open(f, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(C), '->', len(C) - len(why))
