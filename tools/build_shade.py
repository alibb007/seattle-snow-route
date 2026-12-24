"""How much direct sun can reach each piece of road on 21 December, if the sky is clear. Usage: build_shade.py <dem folder> <canopy.npy> <site/data> <out.npz>
For every point about 25 m apart along a road and every 20 minutes of the day, look toward the sun: a hill (USGS heights) or trees (canopy map) higher than the sun means shade.
An estimate: buildings are not in it, bare winter trees count like evergreens, and bridges are left out because their height is not known."""
import json, math, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from build_bridges import roads, line, KX, KY
from demlib import Dem
DEMF, CAN, OUT = sys.argv[1:4]; R0 = 1.1943285669558747 * 4; X0, Y0 = -13697515.468703585, 6105178.323193598; RAD = math.pi / 180; STEP = 20
def suns(lat=47.5, dec=-23.44):   # azimuth and height of the sun, every STEP minutes of solar time
    o = []
    for m in range(0, 1440, STEP):
        h = (m / 4 - 180) * RAD; a, d = lat * RAD, dec * RAD; el = math.asin(math.sin(a) * math.sin(d) + math.cos(a) * math.cos(d) * math.cos(h))
        if el > 0: o.append((math.atan2(-math.cos(d) * math.sin(h), math.sin(d) * math.cos(a) - math.cos(d) * math.sin(a) * math.cos(h)), el))
    return o
def canopy(C, lon, lat):
    x = ((lon * 20037508.342789 / 180 - X0) / R0).astype(int); y = ((Y0 - np.log(np.tan((90 + lat) * RAD / 2)) / RAD * 20037508.342789 / 180) / R0).astype(int)
    return C[np.clip(y, 0, C.shape[0] - 1), np.clip(x, 0, C.shape[1] - 1)].astype('f4')
NEAR = np.r_[np.arange(8, 60, 4), np.arange(60, 260, 10)]; FAR = np.r_[np.arange(260, 1000, 60), np.geomspace(1000, 12000, 16)]   # trees and hills near by; hills only far away
def work(job):
    lon, lat = job; D = Dem(DEMF); C = np.load(CAN, mmap_mode='r'); z0 = D.at(lon, lat) + 1; hit = {}
    sun = np.zeros(len(lon), 'f4'); hill = np.zeros(len(lon), 'f4')
    for az, el in suns():
        dx, dy = math.sin(az) / KX, math.cos(az) / KY; t = math.tan(el); top = np.zeros(len(lon), bool); land = np.zeros(len(lon), bool)
        for d in NEAR: x, y = lon + dx * d, lat + dy * d; g = D.at(x, y); need = z0 + d * t; land |= g > need; top |= g + canopy(C, x, y) > need
        for d in FAR: land |= D.at(lon + dx * d, lat + dy * d) - d * d / 14.7e6 > z0 + d * t      # the earth curves away
        sun += ~(top | land); hill += ~land
    return sun * STEP / 60, hill * STEP / 60
if __name__ == '__main__':
    G = roads(f'{OUT}/roads.bin'); E = len(G['a']); own, lo, la = [], [], []
    for e in range(E):
        c = line(G, e); d = np.r_[0, np.cumsum(np.hypot(*(np.diff(c, axis=0) * [KX, KY]).T))]; n = max(1, min(6, round(d[-1] / 25))); q = (np.arange(n) + .5) / n * d[-1]; own += [e] * n; lo.append(np.interp(q, d, c[:, 0])); la.append(np.interp(q, d, c[:, 1]))
    own = np.array(own); lo, la = np.concatenate(lo), np.concatenate(la); print(len(own), 'points', len(suns()) * STEP / 60, 'hours of sun over open flat ground'); cut = np.array_split(np.arange(len(own)), 24)
    if '--part' in sys.argv: cut = cut[:2]
    with ProcessPoolExecutor(4) as ex: r = list(ex.map(work, [(lo[c], la[c]) for c in cut]))
    if '--part' in sys.argv: print([np.percentile(v[0], [5, 25, 50, 75, 95]) for v in r]); sys.exit()
    s, h = (np.concatenate([v[i] for v in r]) for i in (0, 1)); n = np.bincount(own, minlength=E); np.savez(sys.argv[4], sun=np.bincount(own, s, E) / n, hill=np.bincount(own, h, E) / n)
