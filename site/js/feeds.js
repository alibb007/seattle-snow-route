// Everything the map draws comes from here, in one shape for a saved storm and for "now".
import * as snowmap from './snowmap.js';
import { json, once } from './net.js';
import { PEOPLE } from './people.js';
import { fit, inBox } from './snow.js';
import { iso, now } from './time.js';
import { recent } from './bus.js';
import { read as wet } from './wet.js';
const K = 'https://gismaps.kingcounty.gov/arcgis/rest/services/RoadAlerts/';
const q = (where, fields) => `query?where=${encodeURIComponent(where)}&outFields=${fields}&outSR=4326&geometryPrecision=5&f=geojson`;
const line = (coords, p) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: coords } });
const lines = g => !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
const FC = features => ({ type: 'FeatureCollection', features });
const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
async function all(url, page = 1000) {   // ArcGIS gives a page at a time
  const out = [];
  for (let o = 0; o < 8 * page; o += page) { const d = await json(`${url}&resultOffset=${o}&resultRecordCount=${page}`); if (d.error) throw new Error('refused'); out.push(...(d.features || [])); if ((d.features || []).length < page) break; }
  return out;
}
export const storms = () => once('data/storms/list.json');
// The hour-by-hour log: the one that keeps growing if this page saves its feeds, else the copy that came with the page
export const record = async () => { const cfg = await once('config.json').catch(() => ({})); return (cfg.saves && await json(cfg.saves + 'record.json').catch(() => null)) || once('data/record.json').catch(() => null); };

export async function storm(s) {
  const D = `data/storms/${s.id}/`;
  const [snow, reports, proof, pic] = await Promise.all(['snow', 'reports', 'proof', 'snow_picture'].map(n => once(`${D}${n}.json`)));
  const files = { snow, reports };
  await snowmap.load(D + 'snow.png', pic, snow);
  return { id: s.id, live: false, first: snow.first, from: s.from, to: s.to, name: s.name, snow, proof, 
    pic: pic,
    people: PEOPLE.flatMap(p => p.storm(files)).sort((a, b) => a.t - b.t),
    closures: FC(reports.closures.flatMap(c => c.lines.map(l => line(l, { t: c.start, end: c.end || 4e9, name: c.name })))) };
}

// Live feeds. Each answers rows or an error of its own: one that fails never takes the others with it.
const LIVE = {
  shut: { name: 'County road closures', read: async () => (await all(K + 'KingCo_Road_Alerts/MapServer/2/' + q('1=1', '*'))).map(f => { const p = {}; for (const k in f.properties) p[k.split('.').pop()] = f.properties[k]; return [f, p]; })
    .filter(([, p]) => p.ActualClosedDate && p.ActualClosedDate < Date.now() && (!p.ActualOpenDate || p.ActualOpenDate > Date.now())).flatMap(([f, p]) => lines(f.geometry).map(c => line(c, { t: p.ActualClosedDate / 1000, end: 4e9, name: (p.LocationLimits || '').replace(/\s+/g, ' ') }))) },
  nws: { name: 'Weather Service warnings', read: async () => (await json('https://api.weather.gov/alerts/active?zone=WAC033')).features.map(f => ({ name: f.properties.event + ((f.properties.geocode?.UGC || []).some(z => z === 'WAZ315' || z === 'WAC033') ? '' : ', outside Seattle'), until: f.properties.ends || f.properties.expires })) },
  rivers: { name: 'River gauges', read: wet.rivers }, air: { name: 'Rain and fog', read: wet.air },
};
// Did it rain at the airports? Before noon yesterday counts too: rain from last evening is still on the road. null: not known
const AIRPORTS = ['SEA', 'BFI', 'RNT'], IEM = 'https://mesonet.agron.iastate.edu/api/1/';
async function rained() {
  const some = (u, k) => json(IEM + u).then(d => { const l = d.data.filter(x => AIRPORTS.includes(x.station) && x[k] != null); return l.length ? l.some(x => x[k] > .005) : null; }).catch(() => null), t = now();
  const l = await Promise.all([some('currents.json?network=WA_ASOS', 'pday'), ...(+iso(t).slice(11, 13) < 12 ? [some('daily.json?network=WA_ASOS&date=' + iso(t - 86400).slice(0, 10), 'precip')] : [])]);
  return l.includes(true) ? true : l.includes(null) ? null : false;
}
// Will it freeze? The Weather Service's own hours for each spot, up to 12 ahead; null for a spot that gets no answer. wet: rain or snow lately, or rain likely
export async function sky(spots, D) {
  const rain = rained(), snowed = D.people.some(r => r.kind === 'snow' || r.kind === 'depth');
  return Promise.all(spots.map(async ([lon, lat]) => {
    try {
      const p = await json(`https://api.weather.gov/points/${lat.toFixed(3)},${lon.toFixed(3)}`), h = (await json(p.properties.forecastHourly)).properties.periods.slice(0, 12), c = h.reduce((a, x) => x.temperature < a.temperature ? x : a);
      return { low: c.temperature, at: Date.parse(c.startTime) / 1000, wet: snowed || h.some(x => (x.probabilityOfPrecipitation?.value ?? 0) >= 40) || await rain };
    } catch { return null; }
  }));
}
export const latest = async () => { const cfg = await once('config.json').catch(() => ({})); return cfg.saves ? json(cfg.saves + 'latest.json').catch(() => null) : null; };
// Height of the ground from the page's own terrain tiles
const dem = new Map();
export async function heightFt(lon, lat) {
  const z = 11, n = 2 ** z, x = (lon + 180) / 360 * n, r = lat * Math.PI / 180, y = (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n, k = `${Math.floor(x)}/${Math.floor(y)}`;
  if (!dem.has(k)) dem.set(k, (async () => { const b = await createImageBitmap(await (await fetch(`data/terrain/${z}/${k}.webp`)).blob(), { colorSpaceConversion: 'none' }); const c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); return g; })().catch(e => { dem.delete(k); throw e; }));
  const g = await dem.get(k), s = g.canvas.width, [R, G, B] = g.getImageData(Math.floor(x % 1 * s), Math.floor(y % 1 * s), 1, 1).data;
  return (R * 256 + G + B / 256 - 32768) * 3.28084;
}
export async function live(told) {
  const at = now(), since = at - 86400, cfg = await once('config.json').catch(() => ({})), out = {}, status = {};
  const net = { json, saves: f => cfg.saves ? json(cfg.saves + f) : Promise.reject(new Error('no saves')) };
  const jobs = [...Object.entries(LIVE).map(([id, f]) => [id, f.name, f.read]), ...PEOPLE.filter(p => !p.pins).map(p => [p.id, p.name, () => p.live(net, since)])];
  if (cfg.saves) jobs.push(['saved', 'King County Metro', async () => { const d = await net.saves('latest.json'); return [d]; }]);
  await Promise.all(jobs.map(async ([id, name, read]) => {
    try { out[id] = await read(); status[id] = { name, n: out[id].length, at: now() }; }
    catch { out[id] = []; status[id] = { name, n: null, at: now() }; }
    told?.(Object.keys(status).length, jobs.length);
  }));
  // The state lists an alert for as long as it holds, and its time is the last edit: an old one still counts
  const people = [...PEOPLE.filter(p => !p.pins).flatMap(p => out[p.id]), ...out.shut.filter((f, i, a) => !i || a[i - 1].properties.name !== f.properties.name).map(f => { const c = f.geometry.coordinates, [lon, lat] = c[Math.floor(c.length / 2)]; return { kind: 'shut', t: f.properties.t, lon, lat, note: f.properties.name }; })].filter(r => r.t >= since || r.kind === 'road').sort((a, b) => a.t - b.t);
  const deep = people.filter(r => r.kind === 'depth' && inBox(r.lon, r.lat));
  let snow = null;
  if (deep.length >= 8) {
    try { const reports = (await Promise.all(deep.map(r => heightFt(r.lon, r.lat).then(ft => ({ ...r, ft }), () => null)))).filter(Boolean);   // one past the edge of the height map is left out
      if (reports.length >= 8) snow = { ...fit(reports), capFt: 1500, farKm: 15, soft: 8, reports, miss: null }; if (!(snow?.b > 0)) snow = null; } catch { snow = null; }
  }
  return { id: 'now', live: true, from: since, to: at, name: 'Now', snow, few: deep.length, proof: null, pic: null, people, closures: FC(out.shut), alerts: out.nws, rivers: out.rivers, air: out.air, saved: recent(out.saved?.[0]), status };
}
