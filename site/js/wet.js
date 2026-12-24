// Rain, rivers and fog. Both feeds are read for the whole county and sorted out here, so neither is told where you are going.
import { icon } from './icons.js';
import { esc, json } from './net.js';
import { km } from './snow.js';
import { clock, now } from './time.js';
// Weather Service river gauges in the county that have a flood level of their own
const RIVER = { AUBW1: 'Green River near Auburn', CRNW1: 'Snoqualmie River near Carnation', ISSW1: 'Issaquah Creek', LNDW1: 'Cedar River near Landsburg', RNTW1: 'Cedar River at Renton', SQUW1: 'Snoqualmie River at the falls', SSSW1: 'Skykomish River at Skykomish', TOLW1: 'Tolt River near Carnation', WRAW1: 'White River at Auburn', MMRW1: 'White River near Enumclaw' };
const AIR = { SEA: 'Sea-Tac airport', BFI: 'Boeing Field', RNT: 'Renton airport', S50: 'Auburn airport', SMP: 'Stampede Pass' };
const RANK = { no_flooding: 0, action: 1, minor: 2, moderate: 3, major: 4 }, SAY = ['Below flood level', 'Close to flood level', 'Minor flooding', 'Moderate flooding', 'Major flooding'];
const at = t => Date.parse(t) / 1000;
export function rivers(d) {
  return d.gauges.filter(g => RIVER[g.lid]).map(g => { const o = g.status?.observed ?? {}, f = g.status?.forecast ?? {}, t = at(o.validTime), fresh = t > now() - 12 * 3600 && o.primary != null && o.primary > -900;
    return { kind: 'river', name: RIVER[g.lid], lon: g.longitude, lat: g.latitude, n: fresh ? RANK[o.floodCategory] ?? null : null, next: at(f.validTime) > now() ? RANK[f.floodCategory] ?? null : null, till: at(f.validTime), t, v: fresh ? `${o.primaryUnit === 'kcfs' ? Math.round(o.primary * 1000).toLocaleString('en-US') + ' cubic ft a second' : o.primary + ' ft'}` : '' }; });
}
export function air(d) {
  return d.data.filter(x => AIR[x.station]).map(x => ({ kind: 'air', id: x.station, name: AIR[x.station], lon: x.lon, lat: x.lat, t: at(x.utc_valid), see: x.vsby, hour: x.phour, day: x.pday, f: x.tmpf, code: x.wxcodes || '' })).filter(x => x.t > now() - 2 * 3600);
}
export const read = { rivers: async () => rivers(await json('https://api.water.noaa.gov/nwps/v1/gauges?bbox.xmin=-122.55&bbox.ymin=47.05&bbox.xmax=-121.05&bbox.ymax=47.8&srid=EPSG_4326')), air: async () => air(await json('https://mesonet.agron.iastate.edu/api/1/currents.json?network=WA_ASOS')) };
export const top = r => Math.max(r.n ?? 0, r.next ?? 0);
export const raining = a => /RA|DZ/.test(a.code), foggy = a => a.see != null && a.see <= 1;
const far = v => v < 1 ? { .25: '¼', .5: '½', .75: '¾' }[v] || v.toFixed(2) : Math.round(v), why = a => /FG|BR/.test(a.code) ? 'Fog' : /SN/.test(a.code) ? 'Snow in the air' : 'Hard to see';
export const inches = v => v == null ? '?' : v < .01 ? v > 0 ? 'under 0.01' : '0' : v.toFixed(2);
export const riverSay = r => r.n > 0 ? SAY[r.n] : r.next > 0 ? `${SAY[r.next]} in the forecast` : r.n === null ? 'No new reading' : SAY[0];
// Only a river with a fresh reading can be called calm; a forecast flood counts without one
const heard = D => (D?.rivers || []).filter(r => r.n !== null || r.next > 0);
export const color = x => x.kind === 'river' ? top(x) > 1 ? '#8f1d1d' : top(x) ? '#7a3b06' : '#1f587f' : foggy(x) ? '#4a2c91' : '#33475b';
export const pinOf = x => (x.kind === 'river' ? 'river' : foggy(x) ? 'fog' : 'rain') + color(x);
export const rows = D => [...(D?.rivers || []), ...(D?.air || [])];
// One line each for the box at the foot of the map: what stands out, or that nothing does
export function lines(D) {
  const hi = (D.rivers || []).filter(r => top(r)), fog = (D.air || []).filter(a => a.id !== 'SMP' && foggy(a)), wet = (D.air || []).filter(a => a.day != null && a.id !== 'SMP').sort((a, b) => b.day - a.day)[0], o = [], ok = heard(D).length, mute = (D.rivers || []).length - ok;
  if (D.rivers?.length) o.push(['river', hi.length ? hi.map(r => `${r.name}: ${riverSay(r).toLowerCase()}`).join('. ') : ok ? `None of ${ok} river gauges near flood level${mute ? `. ${mute} sent no new reading` : ''}` : 'No new reading from the river gauges']);
  if (wet) o.push(['rain', `${inches(wet.day)} in of rain by ${clock(wet.t)}, ${wet.name}`]); if (fog.length) o.push(['fog', `${why(fog[0])} at ${fog.map(a => a.name).join(', ')}`]);
  return o;
}
// Three tiles for the first card
export function now3(D, tile) {
  const low = (D?.air || []).filter(a => a.id !== 'SMP'); if (!low.length && !D?.rivers?.length) return '';
  const wet = low.filter(a => a.day != null).sort((a, b) => b.day - a.day)[0], see = low.filter(a => a.see != null).sort((a, b) => a.see - b.see)[0], hi = (D.rivers || []).filter(r => top(r)), ok = heard(D).length;
  return `<h3 class="rn">Right now</h3><ul class="trio">${wet ? tile('rain', `${wet.day < .01 && wet.day > 0 ? 'Trace' : wet.day.toFixed(2) + ' in'}`, `rain by ${clock(wet.t)}, ${wet.name}`) : tile('rain', '?', 'rain not known', 'dim')}${see ? tile('fog', `${far(see.see)} mi`, `you can see, ${see.name}`, see.see <= 1 ? 'warn-t' : '') : tile('fog', '?', 'view not known', 'dim')}${ok ? tile('river', hi.length || 'None', hi.length ? `of ${ok} rivers near or over flood level` : `of ${ok} rivers near flood level`, hi.length ? 'warn-t' : '') : tile('river', '?', 'rivers not known', 'dim')}</ul>`;
}
// What of this matters on one way: rain or fog at the stations closest to its start, middle and end, a river at or near flood level within 2 miles
export function onWay(D, coords, dist, foot) {
  const by = m => (D?.air || []).map(x => [km(m[0], m[1], x.lon, x.lat), x]).filter(x => x[0] < 20).sort((p, q) => p[0] - q[0])[0]?.[1], l = [...new Set([coords[0], coords[Math.floor(coords.length / 2)], coords.at(-1)].map(by))].filter(Boolean), rain = l.filter(raining), o = [];
  for (const r of D?.rivers || []) if (top(r) && dist(r.lon, r.lat, coords) < 3.2) o.push(['river', `${esc(r.name)}: ${riverSay(r).toLowerCase()}`]);
  for (const a of l.filter(foggy)) o.push(['fog', `${why(a)}: you can see ${far(a.see)} mi at ${a.name}, ${clock(a.t)}`]);
  if (rain.length) o.push(['rain', `Rain at ${rain.map(a => a.name).join(', ')}, ${clock(rain[0].t)}${foot ? '' : '. The slip level counts only snow and ice'}`]);
  return o;
}
export function card(x, top_, row) {
  if (x.kind === 'river') return top_(x.name, 'Weather Service river gauge') + `<ul class="facts">${row('river', riverSay(x), x.v ? `${x.v}, ${clock(x.t)}` : 'The gauge has sent nothing for 12 hours')}${x.next != null ? row('clock', 'Forecast', `${SAY[x.next]} at the highest`) : ''}</ul><p class="fine">A flood level is for the river. Road closures are a separate layer: Reports.</p>`;
  return top_(x.name, `Weather station, ${clock(x.t)}`) + `<ul class="facts">${row('fog', x.see == null ? 'View not known' : `You can see ${far(x.see)} mi${x.see >= 10 ? ' or more' : ''}`, foggy(x) ? why(x) : '')}${row('rain', raining(x) ? 'Raining' : 'No rain reported', `${inches(x.hour)} in in the last hour, ${inches(x.day)} in since midnight`)}${x.f == null ? '' : row('snow', `${Math.round(x.f)}°F`, '')}</ul>`;
}
