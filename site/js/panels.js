import { icon } from './icons.js';
import { build, watch, files } from './findings.js';
import { esc } from './net.js';
import { stamp, clock, day } from './time.js';
import { PEOPLE, KINDS } from './people.js';
import { shares, inCounty } from './snow.js';
import { empty, pic, DRIVE, TIRES, GAP } from './car.js';
import { levelNow, ride, counted } from './card.js';
const head = t => `<header><h2 id="panel-h" tabindex="-1">${t}</h2><button class="ib" data-close aria-label="Close">${icon('x')}</button></header>`;
// Snow coming down, hour by hour: the mean over the whole map
export function falling(m, from, to) { const g = m.grid, last = g.cum.at(-1), all = last.reduce((a, b) => a + b, 0), at = t => shares(m, t).reduce((a, f, k) => a + f * last[k], 0) / all, o = []; for (let t = from; t < to; t += 3600) o.push(Math.max(0, at(t + 3600) - at(t))); return o; }

// ---- the storm, hour by hour
const steps = (r, D) => { const shut = D.people.filter(x => x.kind === 'shut'), d = D.people.filter(x => x.kind === 'depth' && inCounty(x)), most = d.reduce((a, x) => !a || x.in > a.in ? x : a, null);
  return [...r.warnings.map(w => [w.out, 'snow', w.name, `Weather Service. ${w.where}, ${stamp(w.from)} to ${stamp(w.to)}`]), D.first && [D.first, 'snow', 'First snow at Sea-Tac airport', 'It had rained since morning'],
    shut.length && [shut[0].t, 'shut', 'First county road closes', `${shut.length} closures by the end`], most && [most.t, 'depth', `Most snow a volunteer measured: ${most.in} in`, esc(most.place)], r.live && [r.live, 'clock', 'Saving started', 'From here the feeds are kept as they come']].filter(Boolean).sort((a, b) => a[0] - b[0]); };
function strip(r, D) {
  const H = 3600, city = r.warnings.filter(w => w.where.startsWith('Seattle')), from = Math.floor(Math.min(D.from, ...city.map(w => w.out)) / H) * H, to = Math.ceil(D.to / H) * H, n = Math.ceil((to - from) / H), W = 380, x = t => (t - from) / (n * H) * W, plows = Array(n).fill(0); for (const q of r.hours) if (q[0] >= from && q[0] < to) plows[(q[0] - from) / H] += q[4];
  const rows = [['Snow falling', '--focus', D.snow.grid ? falling(D.snow, from, to) : plows.map(() => 0)], ['Plow records', '--bar', plows]].map(([name, c, b], j) => { const top = Math.max(...b, 1e-9), y = 96 + j * 74;
    return `<text x="0" y="${y - 50}">${name}</text>` + b.map((v, i) => v > top * .004 ? `<rect x="${(i * W / n).toFixed(1)}" y="${(y - Math.max(1.5, v / top * 42)).toFixed(1)}" width="${(W / n * .82).toFixed(1)}" height="${Math.max(1.5, v / top * 42).toFixed(1)}" style="fill:var(${c})"><title>${stamp(from + i * H)}${j ? ': ' + v.toLocaleString('en-US') : ''}</title></rect>` : '').join('') + `<path d="M0 ${y}H${W}" class="base"/>`; }).join('');
  const days = []; for (let t = from; t < to; t += H) if (/^12:00.AM/.test(clock(t))) days.push(t);
  return `<svg class="strip" viewBox="0 0 ${W} 194" role="img" aria-label="Snow falling and plow records for each hour, with the Weather Service advisory above them">${city.filter(w => w.from < to).map(w => `<path d="M${x(w.out).toFixed(1)} 12H${x(w.from).toFixed(1)}" class="lead-in"/><rect x="${x(w.from).toFixed(1)}" y="5" width="${(x(Math.min(w.to, to)) - x(w.from)).toFixed(1)}" height="14" rx="3" class="adv"/><circle cx="${Math.max(5, x(w.out)).toFixed(1)}" cy="12" r="5" class="adv"/>`).join('')}${rows}${days.map(d => `<path d="M${x(d).toFixed(1)} 26V172" class="tick"/><text x="${Math.min(W - 44, x(d) + 3).toFixed(1)}" y="188">${day(d)}</text>`).join('')}</svg>`;
}
export function storm(S) {
  const r = S.rec, D = S.past, city = r?.warnings.find(w => w.where.startsWith('Seattle')), gap = city && D?.first ? Math.round((city.out - D.first) / 60) : 0;
  return head('The storm, hour by hour') + (r && D ? `${gap > 0 ? `<div class="big"><strong>${Math.floor(gap / 60)} h ${gap % 60} min</strong><span>from the first snow at Sea-Tac to the Weather Service's advisory for Seattle</span></div>` : ''}
  <button class="go" data-play>${icon('play')}Play it on the map</button>${strip(r, D)}
  <ul class="key"><li><i class="k-adv"></i>Advisory out, then in force</li></ul>
  <ol class="story">${steps(r, D).map(([t, i, a, b]) => `<li>${icon(i)}<div><span>${stamp(t)}</span><b>${a}</b><small>${b}</small></div></li>`).join('')}</ol>
  <p class="sub">This page was not public on 20 and 21 Dec 2026. Those days are rebuilt from public records.${r.live ? ` Feeds are saved since ${stamp(r.live)}, ${r.readings} reading${r.readings === 1 ? '' : 's'} so far, the last at ${stamp(r.last)}.` : ''}</p>` : '<p class="sub">The storm record did not load.</p>') + people(S);
}
// Posts and headlines have no place on a map, so they are a count and links
function news(S) {
  const L = S.latest || {}, a = (L.news || []).slice(0, 5);
  return (a.length ? `<h3>Local news</h3><ul class="press">${a.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a><span>${esc(x.site)}, ${stamp(x.t)}</span></li>`).join('')}</ul>` : '') + (L.posts ? `<p class="sub">${L.posts.n} public Mastodon post${L.posts.n === 1 ? '' : 's'} about snow or ice under Seattle tags in the last day. <a href="https://mastodon.social/tags/seattle" target="_blank" rel="noopener">Read them there</a></p>` : '');
}
export function people(S) {
  const D = S.data, upto = (D?.people || []).filter(r => r.t <= S.t), n = k => upto.filter(r => r.kind === k).length, last = [...upto].reverse().filter(r => r.kind !== 'depth' && counted(S, r)).slice(0, 8);
  const src = p => { const st = D?.status?.[p.id], c = p.id === 'city' ? n('snow') + n('branch') : n(p.id); return `<li class="">${icon(p.icon)}<b>${p.name}</b><span>${p.id === 'road' && !D?.live && !c ? 'Kept since 22 Dec' : st && st.n === null ? 'Did not answer' : c.toLocaleString('en-US')}</span></li>`; }, some = f => `<ul class="src">${PEOPLE.filter(f).map(src).join('')}</ul>`;
  return `<h3>Reports, the whole county</h3><p class="sub">${D?.live ? 'Last 24 hours' : 'Up to ' + stamp(S.t)}. The same sources for every town.</p>${some(p => !p.sea)}
  <h3>Seattle only</h3><p class="sub">We found no other city that publishes these. They have their own layer and never count toward a route unless you switch it on.</p>${some(p => p.sea)}<button class="go" data-layer="sea">${icon('chat')}${S.layers.sea ? 'Hide them' : 'Show them on the map'}</button>${news(S)}<h3>Newest</h3>${last.length ? `<ul class="new">${last.map(r => `<li><button data-go="${r.lon},${r.lat}">${icon(KINDS[r.kind].icon)}<b>${KINDS[r.kind].name}</b><span>${stamp(r.t)}</span></button></li>`).join('')}</ul>` : '<p class="sub">Nothing reported.</p>'}`;
}
// ---- insights: the same tiles as the page
let told = null;
export function insights() { return head('Insights') + `<div class="ins"><div class="grid">${told ? build(told[0], told[1], 580, told[2], told[3]) : '<p>Reading the numbers</p>'}</div></div><p class="sub"><a href="methods.html">How we worked it out</a></p>`; }
export async function fill(el) { if (!told) { const t = await files(); if (!t[0]) { el.querySelector('.grid').innerHTML = '<p>The numbers did not load. Close this and try again.</p>'; return; } told = t; if (el.dataset.kind !== 'insights') return; el.querySelector('.grid').innerHTML = build(told[0], told[1], 580, told[2], told[3]); } watch(el, el); }
// ---- your car
const pickRow = (k, title, list, on) => `<h3 id="c-${k}">${title}</h3><div class="picks n${list.length}" role="group" aria-labelledby="c-${k}">${list.map(([id, n]) => `<button data-car="${k}:${id}" aria-pressed="${on === id}">${pic[k](id)}<span>${n}</span></button>`).join('')}</div>`;
export function car(S) {
  const c = S.car || {};
  return head('Your car') + levelNow(S) + ride(S) + pickRow('gap', 'What do you drive?', GAP, c.gap) + pickRow('tires', 'Tires', TIRES, c.tires) + pickRow('drive', 'Wheels that pull', DRIVE, c.drive) +
  `<button class="go" data-close>${S.way ? 'Back to my route' : 'Done'}</button>${empty(c) ? '' : `<button class="plain" data-car="none">Forget my car</button>`}<p class="sub"><a href="methods.html#car">How your car counts</a></p>`;
}
// ---- which live feeds answered
export function status(S) {
  const l = Object.values(S.data?.status || {});
  return head('Live feeds') + `<ul class="src">${l.map(s => `<li>${icon(s.n === null ? 'x' : 'clock')}<b>${s.name}</b><span>${s.n === null ? 'Did not answer' : `${s.n.toLocaleString('en-US')} row${s.n === 1 ? '' : 's'}, ${clock(s.at)}`}</span></li>`).join('')}</ul><p class="sub"><a href="methods.html#sources">Every source and its terms</a></p>`;
}
