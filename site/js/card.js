import * as cams from './cams.js';
import { isLive } from './live.js';
import { icon } from './icons.js';
import { esc } from './net.js';
import { stamp, clock, now, day } from './time.js';
import { snowAt, km } from './snow.js';
import { KINDS } from './people.js';
import { cityName } from './search.js';
import { LOOK, STEPS } from './map.js';
import { scene, empty, sum } from './car.js';
import { rate, example, EXAMPLE } from './level.js';
import * as wet from './wet.js';
import * as bus from './bus.js';
export const OWNER = ['City of Seattle', 'Washington State DOT', 'King County', 'City of Redmond', 'City of Kirkland', 'City of Bellevue'];
const ROUTE = { sea: 'Seattle', bel: 'Bellevue', kir: 'Kirkland', bur: 'Burien', ken: 'Kent', red: 'Redmond', kc: 'King County' };
const HAS_ROUTES = { Seattle: 1, Bellevue: 1, Kirkland: 1, Burien: 1, Kent: 1, Redmond: 1, 'King County': 1 };
export const miles = k => { const m = k / 1.609344; return m < .19 ? `${Math.max(50, Math.round(m * 5280 / 50) * 50)} ft` : `${m.toFixed(1)} mi`; };
export const steepWord = s => s == null ? 'Not worked out' : s < 2 ? 'Nearly flat' : s < 5 ? 'Gentle' : s < 10 ? 'Some slope' : s < 15 ? 'Steep' : s < 20 ? 'Very steep' : 'One of the steepest';
export const ramp = (s, theme) => { const i = STEPS.filter(x => s >= x).length; return i ? LOOK[theme].steep[i - 1] : LOOK[theme].flat; };
// The street seen from the side, at its true angle. The white layer is the snow estimate, thicker than life.
export function wedge(s, inches, theme, w = 320) {
  const rise = Math.min(35, s ?? 0) / 100 * (w - 20), cap = inches ? Math.min(16, 3 + inches * 2) : 0, h = Math.max(rise + cap + 24, rise * .3 + cap + 50), b = h - 6, y = b - 8 - rise;
  const deg = -Math.atan2(rise, w - 20) * 180 / Math.PI, cx = 10 + (w - 20) * .3, cy = b - 8 - rise * .3 - cap;
  return `<svg class="wedge" viewBox="0 0 ${w} ${h.toFixed(0)}" role="img" aria-label="The street from the side at its true angle"><path d="M10 ${b}V${b - 8}L${w - 10} ${y.toFixed(1)}V${b}z" fill="${s == null ? 'var(--line)' : ramp(s, theme)}"/>${cap ? `<path d="M10 ${b - 8}L${w - 10} ${y.toFixed(1)}V${(y - cap).toFixed(1)}L10 ${b - 8 - cap}z" class="cap"/>` : ''}<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${deg.toFixed(2)})" class="car"><path d="M2-5h40v-7q0-3-4-3l-6-1-6-6H13l-6 7-3 1q-2 1-2 4z"/><circle cx="11" cy="-4.500" r="4.500"/><circle cx="33" cy="-4.500" r="4.500"/></g></svg>`;
}
const days = t => [...new Set([day(Math.min(...t)), day(Math.max(...t))])].join(' to ');
const row = (i, head, sub = '', cls = '') => `<li class="${cls}">${icon(i)}<div><b>${head}</b>${sub ? `<span>${sub}</span>` : ''}</div></li>`;
const top = (title, sub) => `<header><div><h2 tabindex="-1">${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button class="ib" data-close aria-label="Close">${icon('x')}</button></header>`;

export function camera(c, away, past, rest = []) {
  return `<figure class="cam" data-rest="${rest.join()}" data-url="${esc(c[3])}">${isLive(c[3]) ? '<div class="noimg" data-live>Asking the camera</div>' : `<img alt="Traffic camera at ${esc(c[0])}" src="${esc(c[3])}${c[3].includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 60000)}" referrerpolicy="no-referrer">`}<figcaption>${icon('cam')}<div><b>${esc(c[0])}</b><span>${away ? away + ' away. ' : ''}${isLive(c[3]) ? 'Live video' : 'Camera'} at ${clock(now())}${past ? ' today, not during the storm' : ''}. Camera image provided by ${c[4] === 1 ? 'WSDOT' : OWNER[c[4]]}</span></div></figcaption></figure>`;
}
// The nearest camera, with the next few behind it: when a picture does not come, the page takes the next one
export const closeCams = (cams, lon, lat, n = 6) => cams.map((c, i) => [km(lon, lat, c[1], c[2]), i]).filter(x => x[0] < 5).sort((a, b) => a[0] - b[0]).slice(0, n);
export const camsAt = (S, at) => { const l = closeCams(S.camRows, ...at); return l.length ? camera(S.camRows[l[0][1]], miles(l[0][0]), !S.data?.live, l.slice(1).map(x => x[1] + ':' + x[0].toFixed(3))) : ''; };
export function lineDist(lon, lat, coords) {   // km to the nearest piece of a line
  const X = 75.2, Y = 111.2; let best = Infinity;
  for (let i = 1; i < coords.length; i++) {
    const ax = (coords[i - 1][0] - lon) * X, ay = (coords[i - 1][1] - lat) * Y, bx = (coords[i][0] - lon) * X, by = (coords[i][1] - lat) * Y, dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
export function block(p, at, S) {
  const D = S.data, T = S.t, city = cityName(p.c), named = !['Unnamed', 'Street'].includes(p.n);
  const sn = D?.snow ? snowAt(D.snow, at[0], at[1], p.e, D.live ? null : T) : null;
  const near = (D?.people || []).filter(r => r.t <= T && r.kind !== 'depth').map(r => [km(at[0], at[1], r.lon, r.lat), r]).filter(x => x[0] < .8).sort((a, b) => b[1].t - a[1].t);
  const ice = S.crash ? S.crash.spots.filter(x => x[5].includes(p.i)).reduce((a, x) => a + x[2], 0) : null, inch = sn?.inches, last = near[0], more = [];
  const known = closuresKnown(D), shutNear = openShut(D, T).some(l => lineDist(at[0], at[1], l) < .8);
  // Three yes-or-no facts, each a coloured tile
  const quad = [
    p.p ? tile('route', 'Plow route', ROUTE[Object.keys(ROUTE).find(k => p.p.startsWith(k))], 'yes') : tile('route', HAS_ROUTES[city] ? 'No plow route' : 'Route not known', HAS_ROUTES[city] ? `on ${city}'s map` : 'no map we can read', 'dim'),
    shutNear && !near.some(x => x[1].kind === 'shut') ? tile('shut', 'Road closed', 'by the county, within half a mile', 'warn-t') : near.length ? tile(KINDS[last[1].kind].icon, `${near.length} report${near.length > 1 ? 's' : ''}`, 'within half a mile', 'warn-t') : known ? tile('shut', 'No closure', 'within half a mile', 'dim') : tile('shut', 'Not known', 'closures did not load', 'dim'),
    ice === null ? tile('crash', 'Not known', 'crash records did not load', 'dim') : tile('crash', `${ice || 'No'} ice crash${ice === 1 ? '' : 'es'}`, `here, ${S.crash.years.join(' to ')}`, ice ? 'warn-t' : 'dim')];
  if (near.length) more.push(row('chat', 'Reports nearby', near.slice(0, 3).map(([d, r]) => `${KINDS[r.kind].name}, ${miles(d)}, ${stamp(r.t)}`).join('<br>')));
  if (inch != null) more.push(row('snow', 'Snow is an estimate', `${sn.noaa ? 'From NOAA\'s snowfall map. ' : `Nearest report: ${sn.near.in} in, ${miles(sn.nearKm)} away, ${stamp(sn.near.t)}. `}Worked out from the height of the street and ${D.snow.reports.length} snow reports, ${days(D.snow.reports.map(r => r.t))}. Snow that fell, not snow on the road now.${D.snow.miss ? ` Tested on the reports themselves, it was off by ${D.snow.miss} in on average.` : ''}`));
  if (p.s != null) more.push(row('hill', `${Math.round(p.d * 3.28084 / 10) * 10} ft long`, `From ${p.l.toLocaleString('en-US')} to ${p.h.toLocaleString('en-US')} ft. The slope is drawn at its true angle`));
  const where = [p.b ? esc(p.b) : p.k ? (p.c === 0 ? `${p.k} block` : `Near number ${Math.round(p.k / 100) * 100 || p.k}`) : '', city].filter(Boolean).join('. ');
  const snowSay = inch != null ? [inch < .25 ? '0 in' : inch.toFixed(1) + ' in', 'of snow, estimate'] : ['?', sn ? 'no snow estimate here' : 'too few snow reports now'];
  return top(named ? p.n : 'Unnamed street', where) + `<div class="hillview">${wedge(p.s, inch, S.theme)}<div class="two-n"><p><strong>${p.s == null ? '?' : p.s + '%'}</strong><span>${p.s == null ? 'steepness not known' : steepWord(p.s).toLowerCase()}</span></p><p><strong>${snowSay[0]}</strong><span>${snowSay[1]}</span></p></div></div>${camsAt(S, at)}<ul class="trio facts3">${quad.join('')}</ul><div class="pair"><button data-end="from">${icon('route', 20)}Start here</button><button data-end="to">${icon('hill', 20)}Go here</button></div>${bus.html(S.metro, [['', at]], S.data?.saved)}<details><summary>More about this street</summary><ul class="facts">${more.join('')}</ul></details>`;
}
export const camCard = (c, S) => top('Live camera', '') + camera(c, '', !S.data?.live, closeCams(S.camRows, c[1], c[2]).filter(x => S.camRows[x[1]] !== c).map(x => x[1] + ':' + x[0].toFixed(3)));
export const reportCard = rows => top(rows.length > 1 ? `${rows.length} reports here` : KINDS[rows[0].kind].name, '') + `<ul class="facts">${rows.slice(0, 12).map(r => row(KINDS[r.kind].icon, r.kind === 'depth' ? `${r.in} in of snow measured` : KINDS[r.kind].name, `${r.note ? esc(r.note) + '<br>' : ''}${stamp(r.t)}${r.place && !r.note ? '. ' + esc(r.place.replace(/^(\d+) ([NSEW]+) /, '$1 mi $2 of ')) : ''}`)).join('')}</ul>`;
export const shutCard = p => top('Road closed by the county', '') + `<ul class="facts">${row('shut', esc(p.name), `From ${stamp(p.t)}${p.end < 4e9 ? ` to ${stamp(p.end)}` : ''}`)}</ul>`;
export const wetCard = x => wet.card(x, top, row);
export const iceCard = (x, C) => top(`${x[2]} crash${x[2] > 1 ? 'es' : ''} on snow or ice here`, '') + `<ul class="facts">${row('crash', x[3] ? `${x[3]} with someone hurt` : 'Nobody reported hurt', `${x[6] === 2 ? 'On the highway. ' : ''}State records, ${C.years.join(' to ')}. Latest in ${x[4]}`)}</ul>`;
// ---- first look
export const story = S => `<header><div><h2 tabindex="-1">Do you know the hills on your way?</h2></div><button class="ib" data-close aria-label="Close">${icon('x')}</button></header>${wet.now3(S.data, tile)}${rideCard(S)}<p class="lead">The December 2026 storm left 3 in of snow on Capitol Hill and 7 in near Renton. One in three Seattle blocks is on a hill, and some climb at 19%, about 11 degrees. Look at your route first, then decide.</p>
  <button class="go" data-start>${icon('route')}Check my route</button><button class="go two-b" data-play>${icon('play')}Watch the storm</button>`;
// ---- the route
const mins = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const mi = m => (m / 1609.344).toFixed(1) + ' mi';
export function profile(R, S) {
  const spot = rate(R).at || R.steps[R.worst] || R.steps[0];   // starts where the slip level comes from
  const w = 340, h = 104, z = R.profile.map(p => p[1]), lo = Math.min(...z), span = Math.max(150, Math.max(...z) - lo), x = m => m / R.m * w, y = v => h - 12 - (v - lo) / span * (h - 30);
  const bars = R.steps.map((s, i) => `<path d="M${x(s.at).toFixed(1)} ${h}V${y(R.profile[i][1]).toFixed(1)}L${x(s.at + s.d).toFixed(1)} ${y(R.profile[i + 1][1]).toFixed(1)}V${h}z" fill="${s.s === null ? 'var(--line)' : ramp(Math.abs(s.s), S.theme)}"/>`).join('');
  return `<div class="prof">${strip(R)}<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="The height of the ground along the route. Lowest ${lo} ft, highest ${Math.max(...z)} ft"><g shape-rendering="crispEdges">${bars}</g><path d="M${R.profile.map(([m, v]) => x(m).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" class="ridge" vector-effect="non-scaling-stroke"/></svg><i id="hair" hidden></i>
    <input type="range" id="along" min="0" max="1000" data-step="${R.steps.indexOf(spot)}" value="${Math.round((spot.at + spot.d / 2) / R.m * 1000)}" aria-label="Move along the route"><p id="spot"></p></div>`;
}
// Bridges and roads with little winter sun: a strip over the hills, and two tiles that move the car there
const pct = (R, m) => (m / R.m * 100).toFixed(2) + '%';
const strip = R => !R.bridges?.length && !R.shade.length ? '' : `<div class="cold" aria-hidden="true">${R.shade.map(([a, b]) => `<i style="left:${pct(R, a)};width:${pct(R, b - a)}"></i>`).join('')}${R.bridges.reduce((o, b) => { const x = (b.at + b.end) / 2 / R.m * 100; return x - o.x < 7 ? o : { x, h: o.h + `<b style="left:${x.toFixed(2)}%">${icon('bridge', 16)}</b>` }; }, { x: -9, h: '' }).h}</div>`;
const seek = (R, m) => `data-seek="${Math.round(m / R.m * 1000)}"`;
function cold(R) {
  if (!R.bridges) return ''; const n = R.bridges.length, s = R.shade.reduce((a, b) => b[1] - b[0] > a[1] - a[0] ? b : a, [0, 0]), o = [];
  if (n) { const b = R.bridges.find(x => x.street) || R.bridges[0]; o.push(`<button ${seek(R, (b.at + b.end) / 2)}>${icon('bridge', 24)}<strong>${n} bridge${n > 1 ? 's' : ''}</strong><span>can freeze before the road</span></button>`); }
  if (R.shadeM > 80) o.push(`<button ${seek(R, (s[0] + s[1]) / 2)}>${icon('shade', 24)}<strong>${miles(R.shadeM / 1000)}</strong><span>with little winter sun, estimate</span></button>`);
  return o.length ? `<div class="colds">${o.join('')}</div>` : '';
}
export const slopeSay = s => s === null ? 'steepness not worked out' : s === 0 ? 'flat' : `${Math.abs(s)}% ${s > 0 ? 'up' : 'down'}`;
const tile = (n, big, small, cls = '') => `<li class="${cls}">${icon(n, 20)}<strong>${big}</strong><span>${small}</span></li>`;
const LEVELS = ['Low', 'Medium', 'High'];
const gauge = n => `<svg class="gauge" viewBox="0 0 92 54" aria-hidden="true">${[0, 1, 2].map(i => { const f = k => { const a = Math.PI * (1 - k); return `${(46 + 36 * Math.cos(a)).toFixed(1)} ${(46 - 36 * Math.sin(a)).toFixed(1)}`; }; return `<path d="M${f(i / 3 + .02)}A36 36 0 0 1 ${f((i + 1) / 3 - .02)}" class="${i <= n ? 'lit' : ''}"/>`; }).join('')}<path d="M46 46L${(46 + 23 * Math.cos(Math.PI * (1 - (n + .5) / 3))).toFixed(1)} ${(46 - 23 * Math.sin(Math.PI * (1 - (n + .5) / 3))).toFixed(1)}" class="hand"/><circle cx="46" cy="46" r="5"/></svg>`;
// A closed road counts when the way runs along it, not when it only crosses it: 40 m or more side by side, or most of a shorter one
export function along(l, coords) {
  const box = [0, 1].map(j => coords.reduce(([a, b], c) => [Math.min(a, c[j]), Math.max(b, c[j])], [Infinity, -Infinity])), out = l.every(q => q[0] < box[0][0] - .001) || l.every(q => q[0] > box[0][1] + .001) || l.every(q => q[1] < box[1][0] - .001) || l.every(q => q[1] > box[1][1] + .001);
  if (out) return false; let on = 0, all = 0;
  for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.ceil(km(...a, ...b) * 100)), d = km(...a, ...b) / n; for (let k = 0; k < n; k++) { const f = (k + .5) / n; all += d; if (lineDist(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, coords) < .012) on += d; } }
  return on >= Math.min(.04, all * .8) && on > 0;
}
const isShut = (f, T) => f.properties.t <= T && f.properties.end > T, parts = g => g.type === 'LineString' ? [g.coordinates] : g.coordinates;
const openShut = (D, T) => (D?.closures?.features || []).filter(f => isShut(f, T)).flatMap(f => parts(f.geometry));
const closuresKnown = D => !!D && (!D.live || (D.status?.shut && D.status.shut.n !== null));
const met = new WeakMap();   // the walk along every closed road is done once for a way
const shutOn = (R, S) => { const D = S.data; if (!D) return []; if (met.get(R)?.D !== D) met.set(R, { D, on: (D.closures?.features || []).filter(f => parts(f.geometry).some(l => along(l, R.coords))) }); return met.get(R).on.filter(f => isShut(f, S.t)); };
const level = (R, S) => rate(R, shutOn(R, S).length, S.car, S.data?.live ? R.sky : null);
// The level at the top of the car panel, so each choice shows what it did
// The car panel speaks of the way only when it is a drive
const drove = S => S.way && !S.way.plan.foot;
export function levelNow(S) {
  const way = drove(S), L = way ? level(S.way.plan[S.way.pick], S) : example(S.car);
  return `<div class="mini l${L.n}" role="status"><span>${way ? 'Slip level on your way' : `Slip level on an ${EXAMPLE.slope}% hill`}</span><strong>${L.road !== L.n ? `<s>${LEVELS[L.road]}</s>` : ''}${LEVELS[L.n]}</strong>${L.car ? `<p>${L.car}</p>` : ''}</div>`;
}
// The car on the part of the way the slip level comes from, or on the example hill
export function ride(S) {
  if (!drove(S)) return scene(S.car, { ...EXAMPLE, level: example(S.car).n });
  const R = S.way.plan[S.way.pick], L = level(R, S); return scene(S.car, { slope: L.at?.s ?? 0, inches: L.at?.inch ?? R.deep ?? 0, level: L.n });
}
const rideSay = S => { if (!drove(S)) return `An ${EXAMPLE.slope}% hill in ${EXAMPLE.inches} in of snow. Only a drawing`; const R = S.way.plan[S.way.pick], at = level(R, S).at, s = at?.s, z = at?.inch ?? R.deep; return `${s == null ? 'Your way' : slopeSay(s)[0].toUpperCase() + slopeSay(s).slice(1)}${z == null ? ', snow not known' : `, about ${z.toFixed(1)} in of snow`}. Only a drawing`; };
export const rideCard = S => `<button class="ride" data-panel="car" aria-label="${empty(S.car) ? 'Add your car' : 'Change your car'}">${ride(S)}<span class="try">${icon('car', 20)}${empty(S.car) ? 'Add your car' : sum(S.car)}</span></button><p class="cap-t">${rideSay(S)}</p>`;
const by = W => `<div class="how" role="group" aria-label="How you go"><button data-by="car" aria-pressed="${!W.plan.foot}">${icon('car')}Drive</button><button data-by="foot" aria-pressed="${!!W.plan.foot}">${icon('walk')}Walk</button></div>`;
const head = W => `<header><div><h2 tabindex="-1" class="ends"><span>${esc(W.from.name)}</span> <span>to ${esc(W.to.name)}</span></h2></div><button class="chg" data-change>Change</button><button class="ib" data-close aria-label="Close this route">${icon('x')}</button></header>`;
const notes = (R, S) => { const l = S.data?.live ? wet.onWay(S.data, R.coords, lineDist, S.way?.plan.foot) : []; return l.length ? `<ul class="wet-n">${l.map(([i, t]) => `<li>${icon(i)}<span>${t}</span></li>`).join('')}</ul>` : ''; };
const buses = (W, S) => bus.html(S.metro, [[W.from.name, W.plan.quick.coords[0]], [W.to.name, W.plan.quick.coords.at(-1)]], S.data?.saved);
// On foot there is no slip level: its bands come from car crashes. The card shows the hill, the climb and the snow as they are
function onFoot(W, S) {
  const P = W.plan, R = P[W.pick], more = Math.round(P.easy.sec / 60) - Math.round(P.quick.sec / 60), w = R.steps[R.worst] || R.steps[0], n = R.steep >= 15 ? 2 : R.steep >= 10 ? 1 : 0, shut = shutOn(R, S);
  const tab = (k, t) => `<button data-way="${k}" aria-pressed="${W.pick === k}"><b>${t}</b><strong>${mins(P[k].sec)}</strong><span>${mi(P[k].m)}, ${P[k].steep}%</span></button>`;
  const tip = P.one ? 'We found no gentler way.' : W.pick === 'easy' && P.easy.steep < P.quick.steep ? `${more > 0 ? more + ' min more' : 'About as quick'}, and it skips a ${P.quick.steep}% hill.` : W.pick === 'quick' && P.easy.steep < P.quick.steep ? `The gentler way ${more > 0 ? `takes ${more} min more and ` : ''}tops out at ${P.easy.steep}%.` : '';
  return `${head(W)}${by(W)}
    <section class="verdict onfoot l${n}">${icon('walk', 56)}<div><p>Steepest hill</p><strong>${R.steep}%</strong></div><p class="why">${w?.name && !/Unnamed/.test(w.name) ? `On ${esc(w.name)}. ` : ''}${tip ? `<b>${tip}</b>` : ''}${P.round ? ' This goes a long way around. Footpaths, such as the ones on the lake bridges, are not in our map, so there may be a shorter way.' : ''}</p></section>${notes(R, S)}
    <div class="ways${P.one ? ' one' : ''}">${P.one ? tab('quick', 'Quickest and gentlest we found') : tab('quick', 'Quickest') + tab('easy', 'Gentler')}</div>
    <ul class="trio">${tile('up', Math.round(R.up).toLocaleString('en-US') + ' ft', 'of climbing')}${tile('hill', R.steepM > 15 ? miles(R.steepM / 1000) : '0 ft', 'at 10% or more')}${R.deep == null ? tile('snow', '?', 'snow not known', 'dim') : tile('snow', R.deep.toFixed(1) + ' in', 'snow, estimate')}</ul>
    ${profile(R, S)}${cold(R)}
    ${shut.length ? `<ul class="facts">${row('shut', 'The county closed a road on this route', shut.map(f => esc(f.properties.name)).join('<br>'), 'on')}</ul>` : ''}
    ${buses(W, S)}
    <p class="fine">Our map has streets but no sidewalks, stairs or trails. The minutes are for a dry walk, and hills add to them.</p><p class="more"><button class="plain" data-panel="insights">Insights</button><a class="plain" href="methods.html#foot">Methods</a></p>`;
}
export function route(W, S) {
  if (W.plan.foot) return onFoot(W, S);
  const P = W.plan, R = P[W.pick], D = S.data, w = R.steps[R.worst] || R.steps[0], c = S.car, near = (D?.people || []).filter(r => r.t <= S.t && r.kind !== 'depth' && lineDist(r.lon, r.lat, R.coords) < .1), li = [];
  const shut = shutOn(R, S), L = level(R, S), other = P[W.pick === 'quick' ? 'easy' : 'quick'], L2 = level(other, S), more = Math.round(P.easy.sec / 60) - Math.round(P.quick.sec / 60);
  if (shut.length) li.push(row('shut', 'The county closed a road on this route', shut.map(f => esc(f.properties.name)).join('<br>'), 'on'));
  if (!closuresKnown(D)) li.push(row('shut', 'County closures not known', 'The closure feed has not answered'));
  const bare = R.streetM - R.fileM, plowed = R.fileM > 100 ? Math.round(R.plowM / R.fileM * 100) : null;
  li.push(row('hill', R.steepM > 15 ? `${miles(R.steepM / 1000)} at 10% or more` : 'Nothing at 10% or more', R.unknownM > 80 ? `${miles(R.unknownM / 1000)} not worked out: bridges and highways` : ''));
  li.push(plowed == null ? row('plow', 'No plow route file for these streets', 'Highways are not counted') : row('plow', `${plowed}% of the streets are on a plow route`, bare > 160 ? `Not counted: highways, and ${miles(bare / 1000)} where we have no route file` : 'Highways are not counted'));
  li.push(row('crash', S.crash ? `${R.crashes || 'No'} past crash${R.crashes === 1 ? '' : 'es'} on snow or ice` : 'Crash records did not load', S.crash ? `${S.crash.years.join(' to ')}. Busy roads have more of every crash` : ''));
  if (R.sky && D?.live) li.push(row('snow', `Lowest ${R.sky.low}°F in the next 12 hours`, `At the steepest part, ${R.sky.when}. Weather Service forecast${R.sky.low > 32 ? '. Above freezing' : R.sky.wet ? '. Wet roads can freeze' : R.sky.wet === null ? '. We do not know if the road is wet' : '. The road may be dry'}`));
  li.push(row('chat', `${near.length || 'No'} report${near.length === 1 ? '' : 's'} within 330 ft of the way`, D?.live ? near.some(r => r.t < D.from) ? 'Last 24 hours, and state alerts still active' : 'Last 24 hours' : `Up to ${stamp(S.t)}`));
  const tab = (k, n) => { const l = level(P[k], S).n; return `<button data-way="${k}" aria-pressed="${W.pick === k}"><b>${n}</b><strong>${mins(P[k].sec)}</strong><span class="lv l${l}"><i></i>${LEVELS[l]}, ${P[k].steep}%</span></button>`; };
  const tip = P.one ? 'We found no gentler way.' : W.pick === 'quick' && P.easy.steep < P.quick.steep ? `The gentler way ${more > 0 ? `takes ${more} min more and ` : ''}tops out at ${P.easy.steep}%.` : W.pick === 'easy' && P.easy.steep < P.quick.steep ? `${more > 0 ? more + ' min more' : 'About as quick'}, and it skips a ${P.quick.steep}% hill.` : L.n === 2 && L2.n === 2 ? 'Both ways have a steep part.' : '';
  return `${head(W)}${by(W)}
    <section class="verdict l${L.n}">${gauge(L.n)}<div><p>Slip level</p><strong>${LEVELS[L.n]}</strong></div><p class="why">${L.shut ? 'The county closed a road on this way.' : L.why + (closuresKnown(D) ? '' : ' Road closures are not known.')}${tip ? ` <b>${tip}</b>` : ''}</p>${L.car ? `<button class="forcar" data-panel="car">${icon('car', 20)}<span>${L.road !== L.n ? `<s>${LEVELS[L.road]}</s> ${LEVELS[L.n]} for your car. ` : ''}${L.car}</span></button>` : ''}</section>${notes(R, S)}
    <div class="ways${P.one ? ' one' : ''}">${P.one ? tab('quick', 'Quickest and gentlest we found') : tab('quick', 'Quickest') + tab('easy', 'Gentler')}</div>
    ${cams.html(R.cams ||= cams.onWay(R.coords, S.camRows))}
    <ul class="trio">${tile('hill', R.steep + '%', 'steepest')}${R.deep == null ? tile('snow', '?', 'snow not known', 'dim') : tile('snow', R.deep.toFixed(1) + ' in', 'snow, estimate')}${!S.crash ? tile('crash', '?', 'no crash records', 'dim') : tile('crash', R.crashes, 'past ice crashes')}</ul>
    ${profile(R, S)}${cold(R)}
    ${rideCard(S)}
    ${buses(W, S)}
    <details><summary>Everything on this way</summary><ul class="facts">${li.join('')}</ul>${R.cams.length < 2 ? camsAt(S, w.c[Math.floor(w.c.length / 2)]) : ''}
    <p class="fine">Snow is what fell ${D?.carry ? esc(D.carry) + ', and some may have melted' : D?.live ? 'in the last 24 hours' : 'on ' + esc(D?.name || '')}. The road may look different now. The slip level goes up with the steepest part and the snow there: High from 15%, or from 10% with 2 in of snow. We chose the bands. ${S.data?.live ? 'When it is wet and may freeze, a road counts as if it had 2 in of snow. ' : ''}Your car can move it one step. Minutes are without snow or traffic.</p></details><p class="more"><button class="plain" data-panel="insights">Insights</button><a class="plain" href="methods.html">Methods</a></p>`;
}
