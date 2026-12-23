// "What people say": every source is one adapter with the same shape.
//   id, name, icon        what the page shows
//   off                   set when the source is not connected; the page says so and draws nothing
//   storm(files)          rows saved for a past storm
//   live(net, since)      rows of the last day, read from the public feed
// A row is {t: seconds, lon, lat, kind: one of KINDS, in?, place?, note?}. Never a name, handle or address.
// X and Reddit need a key, and a key can never sit in a public page. When there is one, tools/people_sources.py
// reads them in the 15-minute job and saves rows of this same shape: then delete `off` here and read them with fromSaves().
import { fromLocal, iso } from './time.js';
import { inBox } from './snow.js';
const SEA = 'https://data.seattle.gov/resource/';
const KIND = { 'Snow and Ice': 'snow', 'Vegetation Near Power Lines': 'branch' };
const fromSaves = id => (net, since) => net.saves('people.json').then(d => (d[id] || []).filter(r => r.t >= since));
export const KINDS = {
  snow: { name: 'Snow and ice', icon: 'snow', color: '#0b5394' }, branch: { name: 'Branch near power line', icon: 'branch', color: '#1d5f3a' },
  wires: { name: 'Wires down', icon: 'wires', color: '#8f1d1d' }, mvi: { name: 'Crash call to 911', icon: 'crash', color: '#4a2c91' }, road: { name: 'State road alert', icon: 'shut', color: '#7a3b06' },
  depth: { name: 'Snow measured', icon: 'depth', color: '#0b2f4f' },
};
export const PEOPLE = [
  { id: 'city', name: 'Seattle service requests', icon: 'snow',
    storm: f => f.reports.city.filter(r => r[0] === 'snow' || r[0] === 'branch').map(([kind, t, lon, lat]) => ({ kind, t, lon, lat })),
    live: async (net, since) => (await net.json(`${SEA}5ngg-rpne.json?$select=webintakeservicerequests,createddate,latitude,longitude&$where=createddate>'${iso(since)}' AND webintakeservicerequests in('Snow and Ice','Vegetation Near Power Lines')&$limit=2000`))
      .filter(x => x.latitude).map(x => ({ kind: KIND[x.webintakeservicerequests], t: fromLocal(x.createddate), lon: +x.longitude, lat: +x.latitude })) },
  { id: 'wires', name: 'Seattle 911: wires down', icon: 'wires',
    storm: f => f.reports.city.filter(r => r[0] === 'wires').map(([kind, t, lon, lat]) => ({ kind, t, lon, lat })),
    live: async (net, since) => (await net.json(`${SEA}kzjm-xkqj.json?$select=datetime,latitude,longitude&$where=datetime>'${iso(since)}' AND type='Wires Down'&$limit=1000`))
      .filter(x => x.latitude).map(x => ({ kind: 'wires', t: fromLocal(x.datetime), lon: +x.longitude, lat: +x.latitude })) },
  { id: 'mvi', name: 'Seattle 911: crashes', icon: 'crash',
    storm: f => f.reports.city.filter(r => r[0] === 'mvi').map(([kind, t, lon, lat]) => ({ kind, t, lon, lat })),
    live: async (net, since) => (await net.json(`${SEA}kzjm-xkqj.json?$select=datetime,latitude,longitude&$where=datetime>'${iso(since)}' AND type like 'MVI%25'&$limit=1000`))
      .filter(x => x.latitude).map(x => ({ kind: 'mvi', t: fromLocal(x.datetime), lon: +x.longitude, lat: +x.latitude })) },
  // Road work is left out: it is not about the weather
  { id: 'road', name: 'State road alerts', icon: 'shut', storm: () => [],
    live: async net => (await net.json("https://data.wsdot.wa.gov/arcgis/rest/services/TravelInformation/TravelInfoRoadAlerts/FeatureServer/0/query?where=EventCategoryTypeDescription%20NOT%20IN%20('Construction','Maintenance')&outFields=EventCategoryDescription,HeadlineMessage,LastModifiedDate&geometry=-122.55,47.08,-121.06,47.78&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&geometryPrecision=5&f=geojson")).features
      .map(f => ({ kind: 'road', t: f.properties.LastModifiedDate / 1000, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], place: f.properties.EventCategoryDescription, note: String(f.properties.HeadlineMessage || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').slice(0, 220) })) },
  { id: 'depth', name: 'Snow watchers', icon: 'depth',
    storm: f => f.snow.reports.map(r => ({ kind: 'depth', t: r.t, lon: r.lon, lat: r.lat, in: r.in, place: r.place })),
    live: async net => (await net.json('https://mesonet.agron.iastate.edu/geojson/lsr.geojson?states=WA&hours=24')).features.map(f => f.properties)
      .filter(p => p.wfo === 'SEW' && p.typetext === 'SNOW' && inBox(p.lon, p.lat)).map(p => ({ kind: 'depth', t: Date.parse(p.valid) / 1000, lon: p.lon, lat: p.lat, in: +p.magf, place: p.city })) },
  { id: 'x', name: 'X', icon: 'key', off: 'Needs a key', live: fromSaves('x') },
  { id: 'reddit', name: 'Reddit', icon: 'key', off: 'Needs a key', live: fromSaves('reddit') },
];
