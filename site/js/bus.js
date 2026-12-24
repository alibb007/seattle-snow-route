// What Metro plans for each bus on a snow day, for the stops close to a place. The plan is Metro's own; the file is read once and the search runs here.
import { icon } from './icons.js';
import { esc, once } from './net.js';
import { km } from './snow.js';
import { now, stamp } from './time.js';
const WALK = .4, MOST = 10;   // km, about a quarter of a mile; downtown has 30 and more, so the closest are named
export const load = () => once('data/metro.json');
export function near(M, at) {
  const l = new Map(); for (const s of M.stops) { const d = km(at[0], at[1], s[0], s[1]); if (d < WALK) for (const i of s[2]) if (!(l.get(i) <= d)) l.set(i, d); }
  const all = [...l].sort((a, b) => a[1] - b[1]).map(x => x[0]); return Object.assign(all.slice(0, MOST).sort((a, b) => a - b).map(i => M.routes[i]), { more: Math.max(0, all.length - MOST) });
}
const KIND = [[1, 'route', 'Take another way'], [0, 'bus', 'Keep their way'], [2, 'x', 'Do not run'], [3, 'info', 'May not run']];
const badge = (M, r) => `<a href="${esc(r[4] ? M.maps + r[4] : M.page)}" target="_blank" rel="noopener" aria-label="${esc(r[0])}, ${esc(r[1])}. Metro's map">${esc(r[0].replace(/ Line$/, '').replace('DART ', ''))}</a>`;
// The saved file with Metro's notices, or nothing when it is over 12 hours old: an old notice is not news
export const recent = s => s && s.at > now() - 12 * 3600 ? s : null;
// ends: [[name, [lon, lat]], ...]
export function html(M, ends, saved) {
  if (!M) return ''; const group = l => KIND.map(([k, i, n]) => { const g = l.filter(r => r[2] === k); return g.length ? `<li class="b${k}">${icon(i, 20)}<b>${n}</b><span>${g.map(r => badge(M, r)).join('')}</span></li>` : ''; }).join('');
  const parts = ends.map(([n, at]) => { const l = near(M, at), stop = l.filter(r => r[2] < 2 && r[3] === 0); return `${n ? `<h4>${esc(n)}</h4>` : ''}${l.length ? `<ul>${group(l)}</ul>${stop.length ? `<p>In a snow emergency, also off: ${stop.map(r => esc(r[0])).join(', ')}</p>` : ''}${l.more ? `<p>The ${l.length} closest. ${l.more} more stop within a quarter mile.</p>` : ''}` : '<p>No Metro stop within a quarter mile.</p>'}`; }).join('');
  const s = recent(saved), said = s?.metro, news = said?.length ? ` <b>Metro's notice, ${stamp(s.at)}: ${esc(said[0])}</b>` : said ? ` No snow notice from Metro as of ${stamp(s.at)}.` : '';
  return `<section class="buses"><h3>${icon('bus')}Buses on a snow day</h3>${parts}<p class="fine">This is Metro's plan. It does not track buses.${news} Tap a bus for Metro's snow map.</p></section>`;
}
