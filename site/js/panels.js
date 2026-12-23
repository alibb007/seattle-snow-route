import { icon } from './icons.js';
import { esc } from './net.js';
import { stamp, clock, day, long } from './time.js';
import { PEOPLE, KINDS } from './people.js';
import { wedge } from './card.js';
import { SOURCES } from './sources.js';
import { draw, empty, sum, pic, slide, DRIVE, TIRES, GAP, gapIn, stopSay } from './car.js';
import { levelNow } from './card.js';
const pct = ([a, b]) => Math.round(a / b * 100);
const head = t => `<header><h2 id="panel-h" tabindex="-1">${t}</h2><button class="ib" data-close aria-label="Close">${icon('x')}</button></header>`;

// ---- the storm, hour by hour
const steps = r => {
  const h = r.hours, rep = x => x[1] + x[2] + x[3], first = h.find(x => x[1] > 0), top = h.reduce((a, x) => rep(x) > rep(a) ? x : a), dark = h.filter(x => x[5]).reduce((a, x) => !a || x[5] + (x[6] || 0) > a[5] + (a[6] || 0) ? x : a, null);
  return [...r.warnings.map(w => [w.out, 'snow', w.name, `Weather Service. ${w.where}, ${stamp(w.from)} to ${stamp(w.to)}`]),
    first && [first[0], 'chat', 'First snow and ice requests in Seattle', `${first[1]} in that hour`, 1], [top[0], 'branch', 'The busiest hour for reports', `${rep(top)} in one hour`, 1],
    dark && [dark[0], 'wires', `${(dark[5] + (dark[6] || 0)).toLocaleString('en-US')} without power`, 'The most we read, two power companies together', 1], r.live && [r.live, 'clock', 'Saving started', 'From here the feeds are kept as they come']].filter(Boolean).sort((a, b) => a[0] - b[0]);
};
function strip(r) {
  const H = 3600, from = Math.min(r.from, ...r.warnings.filter(w => w.where.startsWith('Seattle')).map(w => Math.floor(w.out / H) * H)), to = Math.max(r.last || 0, r.hours.at(-1)[0]) + H, n = Math.ceil((to - from) / H), bin = n <= 110 ? 1 : n <= 600 ? 6 : 24, m = Math.ceil(n / bin), W = 380, x = t => (t - from) / (m * bin * H) * W;
  const rows = [['Reports', '--focus', q => q[1] + q[2] + q[3]], ['Plow records', '--bar', q => q[4]]].map(([name, c, f], j) => { const b = Array(m).fill(0); for (const q of r.hours) if (q[0] >= from) b[Math.floor((q[0] - from) / H / bin)] += f(q); const top = Math.max(...b, 1), y = 96 + j * 74;
    return `<text x="0" y="${y - 50}">${name}</text>` + b.map((v, i) => v ? `<rect x="${(i * W / m).toFixed(1)}" y="${(y - Math.max(1.5, v / top * 42)).toFixed(1)}" width="${(W / m * .82).toFixed(1)}" height="${Math.max(1.5, v / top * 42).toFixed(1)}" style="fill:var(${c})"><title>${stamp(from + i * bin * H)}: ${v.toLocaleString('en-US')}</title></rect>` : '').join('') + `<path d="M0 ${y}H${W}" class="base"/>`; }).join('');
  const city = r.warnings.filter(w => w.where.startsWith('Seattle')), days = []; for (let t = from; t < to; t += H) if (/^12:00.AM/.test(clock(t))) days.push(t);
  return `<svg class="strip" viewBox="0 0 ${W} 194" role="img" aria-label="Reports and plow records for each hour, with the Weather Service advisory above them">${r.live ? `<rect x="${x(r.live).toFixed(1)}" y="0" width="${Math.max(2, W - x(r.live)).toFixed(1)}" height="172" class="live"/>` : ''}${city.map(w => `<path d="M${x(w.out).toFixed(1)} 12H${x(w.from).toFixed(1)}" class="lead-in"/><rect x="${x(w.from).toFixed(1)}" y="5" width="${(x(Math.min(w.to, to)) - x(w.from)).toFixed(1)}" height="14" rx="3" class="adv"/><circle cx="${Math.max(5, x(w.out)).toFixed(1)}" cy="12" r="5" class="adv"/>`).join('')}${rows}${days.filter((d, i) => days.length < 8 || i % Math.ceil(days.length / 7) === 0).map(d => `<path d="M${x(d).toFixed(1)} 26V172" class="tick"/><text x="${Math.min(W - 44, x(d) + 3).toFixed(1)}" y="188">${day(d)}</text>`).join('')}</svg>`;
}
export function storm(S) {
  const r = S.rec, city = r?.warnings.find(w => w.where.startsWith('Seattle')), first = r?.hours.find(x => x[1] > 0), gap = city && first ? Math.floor((first[0] + 3600 - city.out) / 3600) : null;
  return head('The storm, hour by hour') + (r ? `${gap ? `<div class="big"><strong>${gap} hours</strong><span>from the Weather Service's advisory for Seattle to the first snow and ice request</span></div>` : ''}
  <button class="go" data-play>${icon('play')}Play it on the map</button>${strip(r)}
  <ul class="key"><li><i class="k-adv"></i>Advisory out, then in force</li>${r.live ? '<li><i class="k-live"></i>Saved as it came</li>' : ''}</ul>
  <ol class="story">${steps(r).map(([t, i, a, b, hr]) => `<li>${icon(i)}<div><span>${hr ? stamp(t).replace(/:00/, '') + ' hour' : stamp(t)}</span><b>${a}</b><small>${b}</small></div></li>`).join('')}</ol>
  <p class="sub">This page was not public on 20 and 21 Dec 2026. Those days are rebuilt from public records.${r.live ? ` Feeds are saved since ${stamp(r.live)}, ${r.readings} reading${r.readings === 1 ? '' : 's'} so far, the last at ${stamp(r.last)}.` : ''}</p>` : '<p class="sub">The storm record did not load.</p>') + people(S) + `<button class="go two" data-panel="proof">${icon('chart')}Does the map match what happened?</button>`;
}
// Posts and headlines have no place on a map, so they are a count and links
function news(S) {
  const L = S.latest || {}, a = (L.news || []).slice(0, 5);
  return (a.length ? `<h3>Local news</h3><ul class="press">${a.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a><span>${esc(x.site)}, ${stamp(x.t)}</span></li>`).join('')}</ul>` : '') + (L.posts ? `<p class="sub">${L.posts.n} public Mastodon post${L.posts.n === 1 ? '' : 's'} about snow or ice here in the last day. <a href="https://mastodon.social/tags/seattle" target="_blank" rel="noopener">Read them there</a></p>` : '');
}
export function people(S) {
  const D = S.data, upto = (D?.people || []).filter(r => r.t <= S.t), n = k => upto.filter(r => r.kind === k).length;
  const last = [...upto].reverse().filter(r => r.kind !== 'depth').slice(0, 8);
  const src = p => {
    const st = D?.status?.[p.id], c = p.off ? null : p.id === 'city' ? n('snow') + n('branch') : n(p.id);
    return `<li class="${p.off ? 'off' : ''}">${icon(p.icon)}<b>${p.name}</b><span>${p.off ? 'Not connected. ' + p.off : st && st.n === null ? 'Did not answer' : c + (c === 1 ? ' report' : ' reports')}</span></li>`;
  };
  return `<h3>What people reported</h3><p class="sub">${D?.live ? 'Last 24 hours' : 'Up to ' + stamp(S.t)}</p>
  <div class="tiles">${['snow', 'branch', 'wires', 'mvi', 'road', 'depth'].filter(k => k !== 'road' || D?.live).map(k => `<div style="--k:${KINDS[k].color}">${icon(KINDS[k].icon, 26)}<strong>${n(k)}</strong><span>${KINDS[k].name}</span></div>`).join('')}</div>
  <h3>Sources</h3><ul class="src">${PEOPLE.map(src).join('')}</ul>
  ${news(S)}<h3>Newest</h3>${last.length ? `<ul class="new">${last.map(r => `<li><button data-go="${r.lon},${r.lat}">${icon(KINDS[r.kind].icon)}<b>${KINDS[r.kind].name}</b><span>${stamp(r.t)}</span></button></li>`).join('')}</ul>` : '<p class="sub">Nothing reported.</p>'}`;
}
const bars = (title, rows, note) => `<figure class="bars"><figcaption>${title}</figcaption>${rows.map(([n, v, c], i) => `<div class="bar ${i ? '' : 'hot'}" tabindex="0" aria-label="${n}: ${c ?? pct(v) + '%, ' + v[0].toLocaleString('en-US') + ' of ' + v[1].toLocaleString('en-US')}"><span>${n}</span><i><u style="width:${c ? v : pct(v)}%"></u></i><b>${c ?? pct(v) + '%'}</b>${c ? '' : `<small>${v[0].toLocaleString('en-US')} of ${v[1].toLocaleString('en-US')}</small>`}</div>`).join('')}${note ? `<p>${note}</p>` : ''}</figure>`;
const ORDER = [['15% or more', '15 or more'], ['10 to 15%', '10 to 15'], ['5 to 10%', '5 to 10'], ['Under 5%', 'under 5']];
function crashes(S) {
  const c = S.crash; if (!c) return '<p class="sub">The crash records did not load.</p>';
  const b = c.bins, top = Math.max(...Object.values(b).map(x => x.per1000)), s = b['15 or more'], n = v => v.toLocaleString('en-US');
  return `<h3>Past crashes, ${c.years.join(' to ')}</h3>${bars('Seattle: crashes on snow or ice for every 1,000 on dry road, by steepness of the street', ORDER.map(([t, k]) => [t, b[k].per1000 / top * 100, `${b[k].per1000}`]), `Yes, steep streets get more of them: at 15% or more, ${s.ratio.toFixed(1)} times as many as under 5%. The range is ${s.lo.toFixed(1)} to ${s.hi.toFixed(1)}.`)}
  <ul class="nums"><li><strong>${s.same_height.toFixed(1)}x</strong><span>comparing only streets at the same height above sea level</span></li><li><strong>${s.no_top10.toFixed(1)}x</strong><span>with the ten worst days taken out</span></li></ul>
  <p class="sub">The same holds outside Seattle: ${c.outside['15 or more'].ratio.toFixed(1)} times as many at 15% or more (state records, ${c.rest.join(' to ')}). The range is ${c.outside['15 or more'].lo.toFixed(1)} to ${c.outside['15 or more'].hi.toFixed(1)}, from ${c.outside['15 or more'].slick} crashes.</p>
  <p class="sub">On the map: ${n(c.county.seattle)} on Seattle streets since ${c.years[0]}, ${n(c.county.streets)} on other streets and ${n(c.county.highways)} on highways, ${c.rest.join(' to ')}.</p>
  <p class="sub">Seattle records: ${n(c.slick)} crashes on snow or ice, ${n(c.dry)} on dry road. It does not tell you your own chance of a crash.</p><button class="go" data-layer="ice">${icon('crash')}${S.layers.ice ? 'Hide the heat map' : 'Show the heat map'}</button>`;
}
export function proof(S) {
  const p = S.data?.proof;
  if (!p) return head('Does it match?') + crashes(S) + `<h3>Requests in one storm</h3><p class="sub">Pick a past storm to see this.</p>`;
  const A = p.all_blocks, trio = (a, b) => [['Snow and ice requests', a.snow], ['Other requests', a.other], ['Any Seattle block', b]];
  return head('Does it match?') + crashes(S) + `<h3>Requests in one storm</h3><p class="sub">We checked the map against ${p.steep.snow[1]} "Snow and Ice" requests in Seattle, ${S.data.name}.</p>
  ${bars('A block that is steep and got 2 in or more is within 330 ft', trio(p.steep_snowy, A.steep_snowy), `Three times as often as for other requests. If the two had no link, a gap this wide would turn up less than once in 1,000 tries.`)}
  ${bars('A block that got 2 in or more is within 330 ft', trio(p.snowy, A.snowy), 'Snow depth is the stronger clue.')}
  ${bars('A steep block is within 330 ft', trio(p.steep, A.steep), 'For requests, steepness alone says little. Any Seattle block does nearly as well.')}
  <h3>Hills in the news</h3><ul class="named">${p.named.map(n => `<li><button data-go="${n.at}" data-id="${n.id}">${wedge(n.steepest, 0, S.theme, 120).replace(/<g .*<\/g>/, '')}<b>${esc(n.name)}</b><span>${n.steepest}% steep, about ${n.est} in. ${esc(n.note)}.</span></button><a href="${esc(n.url)}" rel="noopener" target="_blank">West Seattle Blog</a></li>`).join('')}</ul>
  <h3>County road closures</h3><p class="sub">We found no link. ${p.closures.steep} of ${p.closures.n} closed roads touch a steep block; about ${p.closures.usual} in 100 roads do. The county gives no reason for them.</p>
  <h3>The snow estimate</h3><p class="sub">Each report was left out in turn and guessed from the others: off by ${S.data.snow.miss} in on average, ${S.data.snow.worst} in at worst.</p>
  <p class="sub">One storm, one city's requests. People near a hill may also report more.</p>`;
}
const pickRow = (k, title, list, on) => `<h3 id="c-${k}">${title}</h3><div class="picks n${list.length}" role="group" aria-labelledby="c-${k}">${list.map(([id, n]) => `<button data-car="${k}:${id}" aria-pressed="${on === id}">${pic[k](id)}<span>${n}</span></button>`).join('')}</div>`;
// The room a car needs to stop, drawn in car lengths
function slides(S) {
  const W = S.way;
  const R = W?.plan[W.pick], down = R ? Math.max(0, ...R.steps.map(x => x.s === null ? 0 : -x.s)) : 0, hill = down >= 3 ? down : 10, rows = [['Dry road', slide('dry')], ['Packed snow', slide('snow')], ['Ice', slide('ice')], [`Ice, ${hill}% down`, slide('ice', hill), 1]], top = Math.min(40, Math.max(22, Math.ceil(Math.min(rows[3][1], 600) / 15)));
  const cars = f => { const n = f === Infinity ? top : Math.min(top, f / 15); return Array.from({ length: Math.ceil(n) }, (_, i) => `<i style="flex:${Math.min(1, n - i).toFixed(2)}"></i>`).join('') + (top - Math.ceil(n) > 0 ? `<s style="flex:${top - Math.ceil(n)}"></s>` : ''); };
  return `<h3>How far you slide from 25 mph</h3><div class="slides">${rows.map(([n, f, me]) => `<div class="${me ? 'me' : ''}"><span>${n}</span><b>${f === Infinity || f > 990 ? 'It keeps sliding' : `${Math.round(f)} ft`}</b><div aria-hidden="true">${cars(f)}</div></div>`).join('')}</div><p class="cap-t">Each block is one car length. ${down >= 3 ? `${hill}% is the steepest drop on your way.` : 'Many Seattle hills are 10% or steeper.'} ${S.car?.tires && S.car.tires !== 'all' ? `All-season tires. ${TIRES.find(t => t[0] === S.car.tires)[1]}: ${stopSay(S.car)[0].toLowerCase() + stopSay(S.car).slice(1)}.` : 'All-season tires.'}</p>`;
}
export function car(S) {
  const c = S.car || {}, W = S.way, deep = W ? W.plan[W.pick].deep : null, gap = gapIn(c), inch = deep ?? 3;
  return head('Your car') + levelNow(S) + draw(c, inch) + `<p class="cap-t">${deep == null ? 'Drawn in 3 in of snow' : `Drawn in ${deep.toFixed(1)} in, the most on your way. Estimate`}${!W && gap && inch > gap ? `. That is deeper than the ${gap} in under the car` : ''}</p>
  ${pickRow('gap', 'What do you drive?', GAP, c.gap)}${pickRow('tires', 'Tires', TIRES, c.tires)}${pickRow('drive', 'Wheels that pull', DRIVE, c.drive)}
  ${slides(S)}
  <button class="go" data-close>${W ? 'Back to my route' : 'Done'}</button>${empty(c) ? '' : `<button class="plain" data-car="none">Forget my car</button>`}
  <details><summary>Where the numbers come from</summary><p class="fine">Snow and ice: measured on a flat road. Dry road and hills: worked out from grip and slope. Winter tires slid 0 to 35% less than all-season, depending on the test. Chains gripped snow .27 against .15 for plain tires, which is about what a 12% hill takes away, so on a snowy way under 20% they take High to Medium. All-wheel drive pulled four times as hard when starting and did not help braking. Snow deeper than the room under the car, or summer tires on snow, puts the level one step up. We chose these steps. The route is the same for every car, and your car stays in this browser.</p>
  <p class="sub tests"><a href="https://public.websites.umich.edu/~umtriswt/PDF/SWT-2016-10.pdf" target="_blank" rel="noopener">Tires: University of Michigan, 2016</a><a href="https://www.wsdot.wa.gov/research/reports/fullreports/551.1.pdf" target="_blank" rel="noopener">Wheels and chains: Washington State DOT report 551.1</a></p></details>`;
}
export function data(S) {
  const D = S.data, st = D?.status || {};
  const when = s => { const x = s.live && st[s.live]; return x ? (x.n === null ? 'Did not answer at ' + clock(x.at) : `Read ${clock(x.at)}, ${x.n} row${x.n === 1 ? '' : 's'}`) : 'Read ' + s.read; };
  return head('About the data') + `<p class="warn">${icon('info')}<span>Made from public records, with no promise that it is right. Look at the road itself, and follow the city's and county's own notices.</span></p>
  <p class="sub">${D?.live ? `Read ${stamp(D.to)}` : 'Live feeds are read when you press Now.'}</p>
  <ul class="terms">${SOURCES.map(s => `<li><h3>${s.name}</h3><p>${s.use}</p><blockquote>${esc(s.terms)}</blockquote><p class="m"><a href="${esc(s.url)}" rel="noopener" target="_blank">Terms or source</a><span>${when(s)}</span></p></li>`).join('')}</ul>
  <h3>Not connected</h3><ul class="src">${[['X', 'Needs a key'], ['Reddit', 'Needs a key'], ['SeeClickFix', 'Its rules turned our reader away'], ['Bluesky', 'Its public search turned our reader away'], ['Renton, Sammamish, Issaquah, Shoreline and others', 'No plow route file found']].map(([a, b]) => `<li class="off">${icon('key')}<b>${a}</b><span>${b}</span></li>`).join('')}</ul>
  <h3>Left out to keep the map quick</h3><p class="sub">Highways and ramps (routes do use them), alleys, walkways, parking lots, and heights finer than half a metre.</p>`;
}
