"""The snow estimate. Same sums as snowAt() in site/js/snow.js (tools/test_site.mjs checks they agree).
inches = a + b * height, plus the nearby reports' own difference from that line, weighted by distance."""
import json
import numpy as np
KM_X, KM_Y, SOFT, CAP_FT, FAR_KM = 75.2, 111.2, 8.0, 1500.0, 15.0
BOX = (-122.6, 47.15, -121.6, 47.95)

def fit(rows):
    X = np.c_[np.ones(len(rows)), rows[:, 3] / 1000]; return np.linalg.lstsq(X, rows[:, 2], rcond=None)[0]
def estimate(lon, lat, ft, rows, coef=None):
    c = fit(rows) if coef is None else coef
    lon, lat, ft = (np.atleast_1d(np.asarray(v, float)) for v in (lon, lat, ft))
    d2 = ((lon[:, None] - rows[:, 0]) * KM_X) ** 2 + ((lat[:, None] - rows[:, 1]) * KM_Y) ** 2
    w = 1 / (d2 + SOFT ** 2); res = rows[:, 2] - (c[0] + c[1] * rows[:, 3] / 1000)
    v = np.maximum(0, c[0] + c[1] * ft / 1000 + (w * res).sum(1) / w.sum(1))
    v[(ft > CAP_FT) | (np.sqrt(d2.min(1)) > FAR_KM)] = np.nan
    return v
def leave_one_out(rows):
    out = []
    for i in range(len(rows)):
        rest = np.delete(rows, i, 0); c = fit(rest)
        d2 = ((rows[i, 0] - rest[:, 0]) * KM_X) ** 2 + ((rows[i, 1] - rest[:, 1]) * KM_Y) ** 2; w = 1 / (d2 + SOFT ** 2)
        out.append(max(0, c[0] + c[1] * rows[i, 3] / 1000 + (w * (rest[:, 2] - c[0] - c[1] * rest[:, 3] / 1000)).sum() / w.sum()))
    return np.array(out)
