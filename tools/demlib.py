"""USGS 1/3 arc-second heights (about 10 m squares) for King County, and evenly spaced points along a line."""
import math
import numpy as np, rasterio
W, S, E, N = -122.56, 47.06, -121.05, 47.80
KX, KY = 111320 * math.cos(math.radians(47.5)), 111190     # metres in a degree here

class Dem:
    def __init__(s, folder):
        parts = []
        for name, w, e in (('w123', W, -122.0), ('w122', -122.0, E)):
            r = rasterio.open(f'{folder}/{name}.tif'); q = r.res[0]
            c0, c1 = (int(round((v - r.bounds.left) / q)) for v in (w, e))
            r0, r1 = (int(round((r.bounds.top - v) / q)) for v in (N, S))
            parts.append(r.read(1, window=((r0, r1), (c0, c1))))
            if name == 'w123': s.l, s.t, s.r = r.bounds.left + c0 * q, r.bounds.top - r0 * q, q
        s.z = np.hstack(parts); s.z[s.z < -100] = 0
    def at(s, lon, lat):
        x = np.clip((np.asarray(lon) - s.l) / s.r - .5, 0, s.z.shape[1] - 2); y = np.clip((s.t - np.asarray(lat)) / s.r - .5, 0, s.z.shape[0] - 2)
        i, j = x.astype(int), y.astype(int); f, g, z = x - i, y - j, s.z
        return (z[j, i] * (1 - f) + z[j, i + 1] * f) * (1 - g) + (z[j + 1, i] * (1 - f) + z[j + 1, i + 1] * f) * g

def resample(coords, step=10.):
    c = np.asarray(coords, float)[:, :2]; d = np.hypot(*np.diff(c * [KX, KY], axis=0).T); at = np.r_[0, np.cumsum(d)]
    n = max(2, int(round(at[-1] / step)) + 1); q = np.linspace(0, at[-1], n)
    return at[-1], np.interp(q, at, c[:, 0]), np.interp(q, at, c[:, 1])
