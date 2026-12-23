// "What people say": every source is one adapter with the same shape.
//   id, name, icon        what the page shows
//   sea                   only Seattle publishes it, so it has its own layer and is never counted for the whole county
//   off                   set when the source is not connected; the page says so and draws nothing
//   storm(files)          rows saved for a past storm
//   live(net, since)      rows of the last day, read from the public feed
// A row is {t: seconds, lon, lat, kind: one of KINDS, in?, place?, note?}. Never a name, handle or address.
// X and Reddit need a key, and a key can never sit in a public page. When there is one, tools/people_sources.py
// reads them in the 15-minute job and saves rows of this same shape: then delete `off` here and read them with fromSaves().
import { fromLocal, iso } from './time.js';
import { inBox, km } from './snow.js';
const SEA = 'https://data.seattle.gov/resource/';
const KIND = { 'Snow and Ice': 'snow', 'Vegetation Near Power Lines': 'branch' };
const fromSaves = id => (net, since) => net.saves('people.json').then(d => (d[id] || []).filter(r => r.t >= since));
export const KINDS = {
  snow: { name: 'Snow and ice', icon: 'snow', color: '#0b5394' }, branch: { name: 'Branch near power line', icon: 'branch', color: '#1d5f3a' },
  wires: { name: 'Wires down', icon: 'wires', color: '#6b3a00' }, mvi: { name: 'Crash call to 911', icon: 'crash', color: '#4a2c91' }, shut: { name: 'County road closed', icon: 'shut', color: '#8f1d1d' }, road: { name: 'State road alert', icon: 'shut', color: '#7a3b06' },
  depth: { name: 'Snow measured', icon: 'depth', color: '#0b2f4f' },
};
export const PEOPLE = [
  { id: 'city', name: 'Service requests', icon: 'snow', sea: 1,
    storm: f => f.reports.city.filter(r => r[0] === 'snow' || r[0] === 'branch').map(([kind, t, lon, lat]) => ({ kind, t, lon, lat })),
    live: async (net, since) => (await net.json(`${SEA}5ngg-rpne.json?$select=webintakeservicerequests,createddate,latitude,longitude&$where=createddate>'${iso(since)}' AND webintakeservicerequests in('Snow and Ice','Vegetation Near Power Lines')&$limit=2000`))
      .filter(x => x.latitude).map(x => ({ kind: KIND[x.webintakeservicerequests], t: fromLocal(x.createddate), lon: +x.longitude, lat: +x.latitude })) },
  { id: 'wires', name: '911: wires down', icon: 'wires', sea: 1,
    storm: f => f.reports.city.filter(r => r[0] === 'wires').map(([kind, t, lon, lat]) => ({ kind, t, lon, lat })),
    live: async (net, since) => (await net.json(`${SEA}kzjm-xkqj.json?$select=datetime,latitude,longitude&$where=datetime>'${iso(since)}' AND type='Wires Down'&$limit=1000`))
      .filter(x => x.latitude).map(x => ({ kind: 'wires', t: fromLocal(x.datetime), lon: +x.longitude, lat: +x.latitude })) },
  { id: 'mvi', name: '911: crashes', icon: 'crash', sea: 1,
    storm: f => f.reports.city.filter(r => r[0] === 'mvi').map(([kind, t, lon, lat]) => ({ kind, t, lon, lat })),
    live: async (net, since) => (await net.json(`${SEA}kzjm-xkqj.json?$select=datetime,latitude,longitude&$where=datetime>'${iso(since)}' AND type like 'MVI%25'&$limit=1000`))
      .filter(x => x.latitude).map(x => ({ kind: 'mvi', t: fromLocal(x.datetime), lon: +x.longitude, lat: +x.latitude })) },
  // The closures come with their own reader in feeds.js; here they become pins
  { id: 'shut', name: 'County road closures', icon: 'shut', pins: 1,
    storm: f => f.reports.closures.map(c => { const l = c.lines[0], [lon, lat] = l[Math.floor(l.length / 2)]; return { kind: 'shut', t: c.start, lon, lat, note: c.name }; }), live: async () => [] },
  // Road work is left out: it is not about the weather
  { id: 'road', name: 'State road alerts', icon: 'shut', storm: f => (f.reports.road || []).map(([t, lon, lat, place, note]) => ({ kind: 'road', t, lon, lat, place, note })),
    live: async net => (await net.json("https://data.wsdot.wa.gov/arcgis/rest/services/TravelInformation/TravelInfoRoadAlerts/FeatureServer/0/query?where=EventCategoryTypeDescription%20NOT%20IN%20('Construction','Maintenance')&outFields=EventCategoryDescription,HeadlineMessage,LastModifiedDate&geometry=-122.55,47.08,-121.06,47.78&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&geometryPrecision=5&f=geojson")).features
      .map(f => ({ kind: 'road', t: f.properties.LastModifiedDate / 1000, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], place: f.properties.EventCategoryDescription, note: String(f.properties.HeadlineMessage || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').slice(0, 220) })) },
  { id: 'depth', name: 'Snow volunteers and watchers', icon: 'depth',
    storm: f => f.snow.reports.map(r => ({ kind: 'depth', t: r.t, lon: r.lon, lat: r.lat, in: r.in, place: r.place })),
    live: async net => {   // the Weather Service's list, then the CoCoRaHS volunteers it left out
      const day = iso(Date.now() / 1000).slice(0, 10), [a, b] = await Promise.all([net.json('https://mesonet.agron.iastate.edu/geojson/lsr.geojson?states=WA&hours=24'), net.json('https://mesonet.agron.iastate.edu/api/1/daily.geojson?network=WA_COCORAHS&date=' + day).catch(() => ({ features: [] }))]);
      const r = a.features.map(f => f.properties).filter(p => p.wfo === 'SEW' && p.typetext === 'SNOW' && inBox(p.lon, p.lat)).map(p => ({ kind: 'depth', t: Date.parse(p.valid) / 1000, lon: p.lon, lat: p.lat, in: +p.magf, place: p.city }));
      for (const f of b.features) { const p = f.properties, [lon, lat] = f.geometry?.coordinates || []; if (p.snow >= .1 && inBox(lon, lat) && !r.some(x => km(x.lon, x.lat, lon, lat) < 1.3 && Math.abs(x.in - p.snow) < .15)) r.push({ kind: 'depth', t: fromLocal(day + 'T07:00:00'), lon: +lon.toFixed(2), lat: +lat.toFixed(2), in: +p.snow.toFixed(1), place: p.name }); }
      return r; } },
  { id: 'x', name: 'X', icon: 'key', off: 'Needs a key', live: fromSaves('x') },
  { id: 'reddit', name: 'Reddit', icon: 'key', off: 'Needs a key', live: fromSaves('reddit') },
];
