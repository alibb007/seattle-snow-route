import { icon } from './icons.js';
import { esc } from './net.js';
import { pic } from './car.js';
import { SOURCES } from './sources.js';
const $$ = s => document.querySelectorAll(s), J = u => fetch(u).then(r => r.json()), n = v => v.toLocaleString('en-US'), pct = ([a, b]) => Math.round(a / b * 100);
$$('[data-i]').forEach(e => e.innerHTML = icon(e.dataset.i, 28));
$$('[data-c]').forEach(e => { const k = e.dataset.c; e.innerHTML = k === 'four' ? pic.drive('four') : k === 'gap' ? pic.gap('high') : pic.tires(k); });
document.querySelector('#terms').innerHTML = SOURCES.map(s => `<li><h3>${s.name}</h3><p>${s.use}</p><blockquote>${esc(s.terms)}</blockquote><p class="m"><a href="${esc(s.url)}" rel="noopener" target="_blank">Terms or source</a><span>Read ${s.read}</span></p></li>`).join('');
try {
  const s = (await J('data/storms/list.json'))[0], [m, p, c, L] = await Promise.all([J(`data/storms/${s.id}/snow.json`), J(`data/storms/${s.id}/proof.json`), J('data/crashes.json'), J('data/level_test.json')]), b = c.bins['15 or more'], l = c.long.bins['15 or more'], set = (k, t) => { document.querySelector(`[data-n=${k}]`).textContent = t; };
  set('snow', `${m.reports.length} measurements`); set('miss', `Each one guessed from the others: off by ${m.miss} in on average, ${m.worst} in at worst`); set('crash', `${n(c.county.seattle + c.county.streets + c.county.highways)} crashes`);
  document.querySelector('#checks').innerHTML = [[`${L.held.level.high[0].toFixed(1)}x`, `On the same days, High places had ${L.held.level.high[0].toFixed(1)} times the ice crashes of Low ones for the same driving, and Medium ${L.held.level.medium[0].toFixed(1)}. Tested on ${n(L.held.crashes)} Seattle crashes from other years than the ones we set the levels on.`], [`${b.same_height.toFixed(1)}x`, `Hills are higher and get more snow. Comparing only streets at the same height, steep ones still have ${b.same_height.toFixed(1)} times the ice crashes.`], [`${l.ratio.toFixed(1)}x`, `Seattle's own records, ${c.long.years.join(' to ')}, show the same link on ${n(c.long.slick)} reports.`], [`${pct(p.steep_snowy.snow)}% vs ${pct(p.steep_snowy.other)}%`, `In the ${s.name} storm, snow requests in Seattle were more often near a steep, snowy block than other requests were.`], ['No link', `${p.closures.steep} of ${p.closures.n} closed county roads touch a steep block. About ${p.closures.usual} in 100 roads do.`]].map(([a, t]) => `<div><strong>${a}</strong><p>${t}</p></div>`).join('');
} catch (e) { console.error(e); }
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
