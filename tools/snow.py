"""The snow estimate. Same sums as snowAt() in site/js/snow.js (tools/test_site.mjs checks they agree).
inches = a + b * height, plus the nearby reports' own difference from that line, weighted by distance.
Reports are all below 1,500 ft and near towns. Higher up or far from one, NOAA's snowfall grid takes over, a little at a time."""
import json
import numpy as np
KM_X, KM_Y, SOFT, CAP_FT, FAR_KM = 75.2, 111.2, 8.0, 1500.0, 15.0
BOX = (-122.6, 47.15, -121.6, 47.95)

def fit(rows):
    X = np.c_[np.ones(len(rows)), rows[:, 3] / 1000]; return np.linalg.lstsq(X, rows[:, 2], rcond=None)[0]
def on_grid(g, lon, lat, layer=-1):   # between the four nearest cell centres
    c = np.asarray(g['cum'][layer], float).reshape(g['ny'], g['nx']); x = np.clip((lon - g['w']) / g['step'], 0, g['nx'] - 1.001); y = np.clip((g['n'] - lat) / g['step'], 0, g['ny'] - 1.001)
    i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; return (c[j, i] * (1 - u) + c[j, i + 1] * u) * (1 - v) + (c[j + 1, i] * (1 - u) + c[j + 1, i + 1] * u) * v
def ease(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def estimate(lon, lat, ft, rows, coef=None, grid=None):
    c = fit(rows) if coef is None else coef
    lon, lat, ft = (np.atleast_1d(np.asarray(v, float)) for v in (lon, lat, ft))
    d2 = ((lon[:, None] - rows[:, 0]) * KM_X) ** 2 + ((lat[:, None] - rows[:, 1]) * KM_Y) ** 2
    w = 1 / (d2 + SOFT ** 2); res = rows[:, 2] - (c[0] + c[1] * rows[:, 3] / 1000)
    v = np.maximum(0, c[0] + c[1] * ft / 1000 + (w * res).sum(1) / w.sum(1))
    if grid is not None:
        k = np.maximum(ease((ft - CAP_FT + 300) / 600), ease((np.sqrt(d2.min(1)) - FAR_KM + 3) / 6)); return v * (1 - k) + on_grid(grid, lon, lat) * k
    v[(ft > CAP_FT) | (np.sqrt(d2.min(1)) > FAR_KM)] = np.nan
    return v
def leave_one_out(rows):
    out = []
    for i in range(len(rows)):
        rest = np.delete(rows, i, 0); c = fit(rest)
        d2 = ((rows[i, 0] - rest[:, 0]) * KM_X) ** 2 + ((rows[i, 1] - rest[:, 1]) * KM_Y) ** 2; w = 1 / (d2 + SOFT ** 2)
        out.append(max(0, c[0] + c[1] * rows[i, 3] / 1000 + (w * (rest[:, 2] - c[0] - c[1] * rest[:, 3] / 1000)).sum() / w.sum()))
    return np.array(out)
