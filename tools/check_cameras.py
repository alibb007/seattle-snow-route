"""Step 5b. Take out cameras that give no picture. Usage: check_cameras.py <site/data>
Asks each address up to three times, a few seconds apart: one bad answer is not enough to drop a camera."""
import json, sys, time, urllib.request, collections
from concurrent.futures import ThreadPoolExecutor
f = sys.argv[1] + '/cameras.json'; C = json.load(open(f))
def picture(c):
    try:
        with urllib.request.urlopen(urllib.request.Request(c[3], headers={'User-Agent': 'seattle-snow-route'}), timeout=12) as r: b = r.read(4)
        return b[:2] == b'\xff\xd8' or b[:4] in (b'\x89PNG', b'GIF8')
    except Exception: return False
left = C
for go in range(3):
    if go: time.sleep(6)
    with ThreadPoolExecutor(12) as x: good = list(x.map(picture, left))
    left = [c for c, g in zip(left, good) if not g]; print('no picture', len(left))
gone = {c[3] for c in left}
if len(gone) > len(C) * .2: sys.exit('Too many at once: looks like a network fault, nothing changed.')
json.dump([c for c in C if c[3] not in gone], open(f, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(C), '->', len(C) - len(gone), collections.Counter(c[4] for c in left))
