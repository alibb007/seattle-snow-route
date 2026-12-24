"""One small file with both, one entry for each piece of road in roads.bin. Usage: build_spots.py <bridges.json> <shade.npz> <site/data>
Layout after gunzip: u32 length of the header, header (JSON, bridges and a check on the number of pieces), u16 bridge number + 1 (0 = none), u8 possible sun on 21 December in quarter hours (255 = not known)."""
import gzip, json, struct, sys
import numpy as np
from build_bridges import roads
BR, SH, OUT = sys.argv[1:4]; G = roads(f'{OUT}/roads.bin'); E = len(G['a']); D = json.load(open(BR)); br = np.zeros(E, '<u2')
for e, i, *_ in D['on']: br[e] = i + 1
sun = np.minimum(np.rint(np.load(SH)['sun'] * 4), 254).astype('u1'); sun[br > 0] = 255
h = json.dumps({'pieces': E, 'bridges': [[b[0], b[2]] for b in D['bridges']]}, separators=(',', ':'), ensure_ascii=False).encode(); h += b' ' * (-len(h) % 4)
b = gzip.compress(struct.pack('<I', len(h)) + h + br.tobytes() + sun.tobytes(), 9, mtime=0); open(f'{OUT}/spots.bin', 'wb').write(b); print(E, 'pieces', int((br > 0).sum()), 'on a bridge', round(len(b) / 1e3), 'KB')
