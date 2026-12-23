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
// model = {a, b, capFt, farKm, soft, reports:[{lon,lat,in,ft,t,place}]}. Answers null where the reports cannot tell.
export function snowAt(model, lon, lat, ft) {
  let near = null, nearKm = Infinity, sw = 0, swr = 0;
  for (const r of model.reports) {
    const d = km(lon, lat, r.lon, r.lat), w = 1 / (d * d + model.soft * model.soft);
    if (d < nearKm) { nearKm = d; near = r; }
    sw += w; swr += w * (r.in - model.a - model.b * r.ft / 1000);
  }
  const est = Math.max(0, model.a + model.b * ft / 1000 + swr / sw);
  const why = ft > model.capFt ? 'high' : nearKm > model.farKm ? 'far' : null;
  return { inches: why ? null : est, why, near, nearKm };
}
