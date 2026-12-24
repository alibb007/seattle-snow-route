// Everything the map draws comes from here, in one shape for a saved storm and for "now".
import * as snowmap from './snowmap.js';
import { json, once } from './net.js';
import { PEOPLE } from './people.js';
import { fit, inBox } from './snow.js';
import { now } from './time.js';
import { read as wet } from './wet.js';
const K = 'https://gismaps.kingcounty.gov/arcgis/rest/services/RoadAlerts/';
const SEA = 'https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/';
const q = (where, fields) => `query?where=${encodeURIComponent(where)}&outFields=${fields}&outSR=4326&geometryPrecision=5&f=geojson`;
export const WHO = { red: 'Redmond', kc: 'King County', kir: 'Kirkland', sea: 'Seattle' };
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
  const off = (await once('config.json').catch(() => ({}))).off || [];   // a source named there is not shown
  const D = `data/storms/${s.id}/`;
  const [snow, plows, reports, proof, pic] = await Promise.all(['snow', 'plows', 'reports', 'proof', 'snow_picture'].map(n => once(`${D}${n}.json`)));
  const seen = [], byBlock = new Map();
  for (const w of s.plows.filter(w => !off.includes(w))) for (const [i, t, c] of plows[w] || []) { seen.push(line(pairs(c), { t, w })); byBlock.set(i, { t, w }); }
  const files = { snow, reports };
  await snowmap.load(D + 'snow.png', pic, snow);
  return { id: s.id, live: false, first: snow.first, from: s.from, to: s.to, name: s.name, snow, proof, 
    pic: pic,
    seen: FC(seen), byBlock, people: PEOPLE.flatMap(p => p.storm(files).map(r => p.sea ? { ...r, sea: 1 } : r)).sort((a, b) => a.t - b.t),
    closures: FC(reports.closures.flatMap(c => c.lines.map(l => line(l, { t: c.start, end: c.end || 4e9, name: c.name })))) };
}

// Live feeds. Each answers rows or an error of its own: one that fails never takes the others with it.
const LIVE = {
  'plow-kc': { name: 'King County plows', read: async () => (await Promise.all([2, 3, 4].map(n => all(`${K}AVL_LiGOplowdata/MapServer/${n}/${q('1=1', 'StartTime')}`)))).flat().flatMap(f => lines(f.geometry).map(c => line(c, { t: f.properties.StartTime / 1000, w: 'kc' }))) },
  'plow-red': { name: 'Redmond plows', read: async () => (await all('https://gis.redmond.gov/arcgis/rest/services/SnowPlow/SnowRoutes/MapServer/1/' + q('1=1', 'HoursSincePlowed'), 2000)).filter(f => f.properties.HoursSincePlowed != null && f.properties.HoursSincePlowed < 24).flatMap(f => lines(f.geometry).map(c => line(c, { t: Math.round(now() - f.properties.HoursSincePlowed * 3600), w: 'red', about: 1 }))) },
  'plow-kir': { name: 'Kirkland plows', read: async () => (await all('https://services2.arcgis.com/loGMwowmR0OPlOQb/arcgis/rest/services/AVL_Street_Status/FeatureServer/0/' + q(`Last_Serviced >= timestamp '${new Date(Date.now() - 864e5).toISOString().slice(0, 19).replace('T', ' ')}'`, 'Last_Serviced'), 2000)).flatMap(f => lines(f.geometry).map(c => line(c, { t: f.properties.Last_Serviced / 1000, w: 'kir' }))) },
  'plow-sea': { name: 'Seattle plows', read: async () => (await Promise.all(['0001', '0103', '0312'].map(n => all(`${SEA}WinterWeather_AVL_${n}hr_view/FeatureServer/0/${q('1=1', 'DATETIMESTAMP')}`, 2000)))).flat().flatMap(f => lines(f.geometry).map(c => line(c, { t: f.properties.DATETIMESTAMP / 1000, w: 'sea' }))) },
  shut: { name: 'County road closures', read: async () => (await all(K + 'KingCo_Road_Alerts/MapServer/2/' + q('1=1', '*'))).map(f => { const p = {}; for (const k in f.properties) p[k.split('.').pop()] = f.properties[k]; return [f, p]; })
    .filter(([, p]) => p.ActualClosedDate && p.ActualClosedDate < Date.now() && (!p.ActualOpenDate || p.ActualOpenDate > Date.now())).flatMap(([f, p]) => lines(f.geometry).map(c => line(c, { t: p.ActualClosedDate / 1000, end: 4e9, name: (p.LocationLimits || '').replace(/\s+/g, ' ') }))) },
  nws: { name: 'Weather Service warnings', read: async () => (await json('https://api.weather.gov/alerts/active?zone=WAC033')).features.map(f => ({ name: f.properties.event + ((f.properties.geocode?.UGC || []).some(z => z === 'WAZ315' || z === 'WAC033') ? '' : ', outside Seattle'), until: f.properties.ends || f.properties.expires })) },
  rivers: { name: 'River gauges', read: wet.rivers }, air: { name: 'Rain and fog', read: wet.air },
};
// Will it freeze? The Weather Service's own hours for that spot, up to 12 ahead. wet: rain or snow today, snow reported in the last day, or rain likely
export async function sky([lon, lat], D) {
  const p = await json(`https://api.weather.gov/points/${lat.toFixed(3)},${lon.toFixed(3)}`), h = (await json(p.properties.forecastHourly)).properties.periods.slice(0, 12), c = h.reduce((a, x) => x.temperature < a.temperature ? x : a);
  const rain = await json('https://mesonet.agron.iastate.edu/api/1/currents.json?network=WA_ASOS').then(d => d.data.some(x => ['SEA', 'BFI', 'RNT'].includes(x.station) && x.pday > .005), () => false);
  return { low: c.temperature, at: Date.parse(c.startTime) / 1000, wet: rain || h.some(x => (x.probabilityOfPrecipitation?.value ?? 0) >= 40) || D.people.some(r => r.kind === 'snow' || r.kind === 'depth') };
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
  const jobs = [...Object.entries(LIVE).filter(([id]) => !(cfg.off || []).includes(id.replace('plow-', ''))).map(([id, f]) => [id, f.name, f.read]), ...PEOPLE.filter(p => !p.pins).map(p => [p.id, p.name, () => p.live(net, since)])];
  if (cfg.saves) jobs.push(['saved', 'King County Metro', async () => { const d = await net.saves('latest.json'); return [d]; }]);
  await Promise.all(jobs.map(async ([id, name, read]) => {
    try { out[id] = await read(); status[id] = { name, n: out[id].length, at: now() }; }
    catch { out[id] = []; status[id] = { name, n: null, at: now() }; }
    told?.(Object.keys(status).length, jobs.length);
  }));
  const seen = ['plow-kc', 'plow-red', 'plow-kir', 'plow-sea'].flatMap(k => out[k] || []).filter(f => f.properties.t >= since);
  const people = [...PEOPLE.filter(p => !p.pins).flatMap(p => out[p.id].map(r => p.sea ? { ...r, sea: 1 } : r)), ...out.shut.filter((f, i, a) => !i || a[i - 1].properties.name !== f.properties.name).map(f => { const c = f.geometry.coordinates, [lon, lat] = c[Math.floor(c.length / 2)]; return { kind: 'shut', t: f.properties.t, lon, lat, note: f.properties.name }; })].filter(r => r.t >= since).sort((a, b) => a.t - b.t);
  const deep = people.filter(r => r.kind === 'depth' && inBox(r.lon, r.lat));
  let snow = null;
  if (deep.length >= 8) {
    try { const reports = (await Promise.all(deep.map(r => heightFt(r.lon, r.lat).then(ft => ({ ...r, ft }), () => null)))).filter(Boolean);   // one past the edge of the height map is left out
      if (reports.length >= 8) snow = { ...fit(reports), capFt: 1500, farKm: 15, soft: 8, reports, miss: null }; if (!(snow?.b > 0)) snow = null; } catch { snow = null; }
  }
  return { id: 'now', live: true, from: since, to: at, name: 'Now', snow, few: deep.length, proof: null, pic: null, seen: FC(seen), byBlock: null, people, closures: FC(out.shut), alerts: out.nws, rivers: out.rivers, air: out.air, saved: out.saved?.[0], status };
}
