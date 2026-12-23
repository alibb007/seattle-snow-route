// The snow estimate. Same sums as tools/snow.py (tools/test_site.mjs checks that the two agree).
export const BOX = [-122.6, 47.15, -121.6, 47.95];
const KX = 75.2, KY = 111.2;
export const km = (a, b, c, d) => Math.hypot((a - c) * KX, (b - d) * KY);
export const inBox = (lon, lat) => lon > BOX[0] && lon < BOX[2] && lat > BOX[1] && lat < BOX[3];

export function fit(reports) {
  const n = reports.length; let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const r of reports) { const x = r.ft / 1000; sx += x; sy += r.in; sxx += x * x; sxy += x * r.in; }
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  return { a: (sy - b * sx) / n, b };
}
// ---- NOAA's snowfall grid: g = {w, n, step, nx, ny, t: [...], cum: [[...], ...]}, inches so far at each time
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// King County, near enough for a caption: reports from the next counties still count in the estimate
export const inCounty = r => r.lat < 47.78 && r.lat > 47.08 && r.lon > -122.55;
export function onGrid(g, lon, lat, row) {
  const x = Math.min(g.nx - 1.001, Math.max(0, (lon - g.w) / g.step)), y = Math.min(g.ny - 1.001, Math.max(0, (g.n - lat) / g.step)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * g.nx + i;
  return (row[k] * (1 - u) + row[k + 1] * u) * (1 - v) + (row[k + g.nx] * (1 - u) + row[k + g.nx + 1] * u) * v;
}
// For every cell, the share of its snow that had come down by time T. Low ground that had none before `first` starts then: it rained until that minute.
const memo = new Map();
export function shares(model, T) {
  const g = model.grid, key = Math.round(T / 300); if (memo.has(key) && memo.of === model) return memo.get(key); if (memo.of !== model) { memo.clear(); memo.of = model; }
  const n = g.t.length, i = Math.min(n - 2, Math.max(0, g.t.findIndex((t, k) => k && T <= t) - 1)), last = g.cum[n - 1], a = g.cum[i], b = g.cum[i + 1], late = model.first > g.t[i] && model.first < g.t[i + 1], end = T >= g.t[n - 1];
  const f = Math.min(1, Math.max(0, (T - g.t[i]) / (g.t[i + 1] - g.t[i]))), f2 = late ? Math.max(0, (T - model.first) / (g.t[i + 1] - model.first)) : f;
  let up = 0, all = 0; const o = Float32Array.from(last, (z, k) => { const c = end ? z : a[k] + (b[k] - a[k]) * (late && a[k] < .3 ? f2 : f); up += c; all += z; return z > .05 ? c / z : -1; });
  for (let k = 0; k < o.length; k++) if (o[k] < 0) o[k] = up / all;
  if (memo.size > 40) memo.delete(memo.keys().next().value); memo.set(key, o); return o;
}
export const shareAt = (model, lon, lat, T) => !model.grid || T == null || T >= model.grid.t.at(-1) ? 1 : onGrid(model.grid, lon, lat, shares(model, T));
// Inches an hour, right now and right there
export const rateAt = (model, lon, lat, T) => { const g = model.grid; if (!g || T <= g.t[0] || T >= g.t.at(-1)) return 0; const z = onGrid(g, lon, lat, g.cum.at(-1)); return z * (onGrid(g, lon, lat, shares(model, T + 900)) - onGrid(g, lon, lat, shares(model, T - 900))) * 2; };
// model = {a, b, capFt, farKm, soft, reports:[{lon,lat,in,ft,t,place}], grid?}. High up or far from a report the grid takes over; with no grid the answer there is null.
export function snowAt(model, lon, lat, ft, T) {
  let near = null, nearKm = Infinity, sw = 0, swr = 0;
  for (const r of model.reports) {
    const d = km(lon, lat, r.lon, r.lat), w = 1 / (d * d + model.soft * model.soft);
    if (d < nearKm) { nearKm = d; near = r; }
    sw += w; swr += w * (r.in - model.a - model.b * r.ft / 1000);
  }
  const est = Math.max(0, model.a + model.b * ft / 1000 + swr / sw);
  if (model.grid) { const k = Math.max(ease((ft - model.capFt + 300) / 600), ease((nearKm - model.farKm + 3) / 6)); return { inches: (est * (1 - k) + (k ? onGrid(model.grid, lon, lat, model.grid.cum.at(-1)) * k : 0)) * shareAt(model, lon, lat, T), why: null, near, nearKm, noaa: k > .5 }; }
  const why = ft > model.capFt ? 'high' : nearKm > model.farKm ? 'far' : null;
  return { inches: why ? null : est, why, near, nearKm };
}
