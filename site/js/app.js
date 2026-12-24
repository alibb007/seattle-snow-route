import { icon } from './icons.js';
import { once, esc } from './net.js';
import * as feeds from './feeds.js';
import * as time from './time.js';
import * as search from './search.js';
import * as card from './card.js';
import * as panels from './panels.js';
import { KINDS } from './people.js';
import { km } from './snow.js';
import * as snowmap from './snowmap.js';
import * as show_ from './play.js';
import { make, style, LOOK, STEPS, EDGE } from './map.js';
import * as roads from './route.js';
import { empty, sum } from './car.js';
import * as drives from './cams.js';
import { live } from './live.js';
import * as wet from './wet.js';
import * as bus from './bus.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), darkQ = matchMedia('(prefers-color-scheme: dark)'), small = matchMedia('(max-width: 899px)');
const themeNow = () => root.dataset.theme || (darkQ.matches ? 'dark' : 'light');
const S = { theme: themeNow(), t: 0, data: null, pick: null, tilt: false, camRows: [], people: null, cams: null, towns: null, layers: { snow: true, routes: false, seen: false, people: true, sea: false, cams: true, ice: false, wet: false }, car: null, way: null, crash: null, ice: null, rec: null };
const LAYERS = [['snow', 'Snow estimate', 'snow'], ['routes', 'Plow routes', 'route'], ['seen', 'Plow seen', 'plow'], ['people', 'Reports, whole county', 'chat'], ['sea', 'Seattle\'s own reports', 'chat'], ['ice', 'Past ice crashes', 'crash'], ['wet', 'Rain, rivers and fog', 'rain'], ['cams', 'Live Cameras', 'cam']];
let story = false, before = null;
let ready; const up = new Promise(r => { ready = r; });   // the map can be drawn on
let map, storms = [], which = null, shown = null, playing = 0, from = null;
const say = t => { $('#say').textContent = ''; requestAnimationFrame(() => $('#say').textContent = t); $('#say').classList.toggle('on', !!t); clearTimeout(say.z); say.z = setTimeout(() => $('#say').classList.remove('on'), 5000); };
const FC = features => ({ type: 'FeatureCollection', features });
const pt = (at, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: at } });

$$('[data-i]').forEach(e => e.innerHTML = icon(e.dataset.i, 20));
for (const [id, i] of [['zin', 'plus'], ['zout', 'minus'], ['me', 'me'], ['swap', 'swap'], ['tl-b', 'left'], ['tr-b', 'right'], ['north', 'north']]) $('#' + id).innerHTML = icon(i);

const keep = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }, kept = k => { try { return localStorage.getItem(k); } catch { return null; } };
function draw() { if (!map) return; paintSnow(); map.setStyle(style(S), { diff: true }); }
function paintSnow() { const D = S.data; if (!D?.pic || !D.snow?.grid) return false; return snowmap.paint(D.snow, D.pic.bands, LOOK[S.theme].snow, S.t); }
// The picture is a canvas: after it changes, the map has to take it up again
function letItSnow() { if (paintSnow()) { const s = map.getSource('snow'); if (s?.play) { s.play(); s.pause(); } } }
function chrome() {
  $('#theme').innerHTML = icon(S.theme === 'dark' ? 'sun' : 'moon'); $('#theme').setAttribute('aria-label', S.theme === 'dark' ? 'Use light colours' : 'Use dark colours');
  const snow = !!S.data?.pic;
  $('#layers').innerHTML = LAYERS.map(([k, n, i]) => `<button data-layer="${k}" aria-pressed="${S.layers[k] && (k !== 'snow' || snow)}" ${k === 'snow' && !snow ? 'disabled' : ''}>${icon(i)}<span>${n}</span></button>`).join('');
  $('[data-tilt]').setAttribute('aria-pressed', S.tilt); legend();
}
function legend() {
  const C = LOOK[S.theme], names = ['0', '5', '10', '15', '20+'];
  $('#legend').innerHTML = `<div class="lg"><b>Steepness, %</b><ol>${names.map((n, i) => `<li><i style="background:${i ? C.steep[i - 1] : C.flat}"></i>${n}</li>`).join('')}</ol></div>`
    + (S.data?.pic && S.layers.snow ? `<div class="lg"><b>${S.data.carry ? 'Snow<u> that fell</u> ' + S.data.carry : 'Snow estimate'}, in<u>ches</u></b><ol>${S.data.pic.bands.map((b, i) => `<li><i style="background:${C.snow[i]}"></i>${b}${i === 5 ? '+' : ''}</li>`).join('')}</ol></div>` : '')
    + (S.layers.routes || S.layers.seen || S.layers.ice ? `<div class="lg two">${S.layers.routes ? `<span><i class="rt" style="--c:${C.route}"></i>Plow route</span>` : ''}${S.layers.seen ? `<span><i class="sn" style="--c:${C.seen}"></i>Plow seen</span>` : ''}${S.layers.ice ? `<span class="heat"><i style="background:linear-gradient(90deg,${C.heat.join()})"></i>Fewer to more ice crashes, ${S.crash ? S.crash.years.join(' to ') : ''}. Busy roads have more</span>` : ''}</div>` : '');
  $('#mini').innerHTML = $$('#legend .lg:not(.two)').map((g, i) => `<b>${i ? 'Snow' : 'Steep'}</b><i>${[...g.querySelectorAll('li i')].map(x => `<u style="${x.getAttribute('style')}"></u>`).join('')}</i>`).join('');
}
// ---- phones: the search, the card and the colour key each fold away, so the map keeps most of the screen
const folds = document.body.classList; let deckOff = false;   // deckOff: the search was folded by hand
function folded(k, on) {
  folds.toggle(k + '-in', on); const b = k === 'card' ? $('#card .grab') : $(`#${k}-b`), n = { deck: 'the search', card: 'the details', foot: 'the map colours and notes' }[k];
  if (b) { b.setAttribute('aria-expanded', !on); b.setAttribute('aria-label', (on ? 'Show ' : 'Hide ') + n); }
}
const cardUp = () => folds.contains('has-card') && !folds.contains('card-in');
function foldDeck(on) { if (on && folds.contains('editing')) { folds.remove('editing'); return folded('card', false); } deckOff = on; folded('deck', on); if (!on && cardUp()) folded('card', true); }
function foldCard(on) { folded('card', on); folded('deck', on ? deckOff : true); }
$('#deck-b').onclick = () => foldDeck(!folds.contains('deck-in')); $('.brand h1').onclick = () => { if (small.matches && folds.contains('deck-in')) foldDeck(false); };
$('#foot-b').onclick = () => folded('foot', !folds.contains('foot-in'));
let swipe = null;
$('#card').addEventListener('touchstart', e => { swipe = e.touches.length === 1 && e.target.closest('.grab, #card > header') ? e.touches[0].clientY : null; }, { passive: true });
$('#card').addEventListener('touchend', e => { if (swipe === null || !small.matches) return; const d = e.changedTouches[0].clientY - swipe; swipe = null; if (Math.abs(d) > 36) { foldCard(d > 0); e.preventDefault(); } });
$('#card').addEventListener('click', e => { if (small.matches && (e.target.closest('.grab') || (e.target.closest('#card > header') && !e.target.closest('button')))) foldCard(!folds.contains('card-in')); });
folded('foot', true);
// ---- time in the storm
const count = (k, t) => S.data.people.filter(r => r.kind === k && r.t <= t).length;
const newest = D => { const a = D.seen.features.map(f => f.properties), b = a.filter(p => !p.about), t = Math.max(...(b.length ? b : a).map(p => p.t)); return (b.length ? time.stamp : time.hour)(t); };
function timebar() {
  const D = S.data, el = $('#time');
  if (!D) { el.innerHTML = ''; return; }
  if (D.live) {
    const bad = Object.values(D.status).filter(s => s.n === null), al = D.alerts || [], sv = D.saved, wide = D.people.filter(r => !r.sea).length;
    el.className = 'now';
    el.innerHTML = `<div class="nowrow"><b>Last 24 hours, read ${time.clock(D.to)}</b><button id="again">Read again</button></div><ul>
      <li>${icon('snow')}<span>${al.length ? al.map(a => esc(a.name)).join('. ') : D.status.nws.n === null ? 'Warnings did not answer' : 'No Weather Service warning in the county'}</span></li>
      <li>${icon('plow')}<span>${D.seen.features.length ? `Last plow record ${newest(D)}` : 'No plow record'}</span></li>
      <li>${icon('chat')}<span>${wide} report${wide === 1 ? '' : 's'} across the county</span></li>
      ${sv?.metro?.length ? `<li>${icon('route')}<span>${sv.metro.length} Metro snow notice${sv.metro.length > 1 ? 's' : ''}</span></li>` : ''}
      ${wet.lines(D).map(([i, t]) => `<li>${icon(i)}<span>${esc(t)}</span></li>`).join('')}</ul>
      ${bad.length ? `<p>${bad.length} of ${Object.keys(D.status).length} feeds did not answer. <button data-panel="status">Which ones</button></p>` : ''}`;
    $('#again').onclick = () => load('now', true);
    return;
  }
  const H = 3600, n = Math.ceil((D.to - D.from) / H), b = D.snow.grid ? panels.falling(D.snow, D.from, D.to) : Array(n).fill(0);   // snow coming down, hour by hour
  const top = Math.max(...b, 1e-9);
  el.className = '';
  el.innerHTML = `<button class="ib play" id="play" aria-label="Play the storm">${icon('play')}</button><div class="track"><p><b id="tl"></b><span id="tn"></span></p><svg viewBox="0 0 ${n} 20" preserveAspectRatio="none" aria-hidden="true">${b.map((v, i) => v > top * .004 ? `<rect data-h="${i}" x="${i + .1}" y="${(20 - v / top * 20).toFixed(2)}" width=".8" height="${(v / top * 20).toFixed(2)}"/>` : '').join('')}</svg><input type="range" id="tr" min="${D.from}" max="${D.to}" step="900" aria-label="Time in the storm"></div>`;
  $('#tr').value = S.t; $('#tr').oninput = e => { stop(); at(+e.target.value); if (document.body.classList.contains('playing')) show_.tell(S.data, S.t); }; $('#play').onclick = () => playing ? stop() : play();
  label();
}
function label() {
  const D = S.data; if (!D || D.live) return;
  $('#tl').textContent = time.long(S.t); $('#tr').setAttribute('aria-valuetext', time.long(S.t));
  const c = count('shut', S.t); $('#tn').textContent = `${c} county road closure${c === 1 ? '' : 's'}`;
  $$('#time rect').forEach(r => r.classList.toggle('on', D.from + r.dataset.h * 3600 < S.t));
}
function at(t) {
  S.t = Math.min(S.data.to, Math.max(S.data.from, t));
  if (map.getLayer('people')) {
    const up = ['<=', ['get', 't'], S.t], L = S.layers, some = L.sea ? (L.people ? up : ['all', up, ['has', 'sea']]) : ['all', up, ['!', ['has', 'sea']]];
    map.setFilter('people', some); map.setFilter('seen', up); map.setFilter('fresh', ['all', some, ['>', ['get', 't'], S.t - 3600]]); map.setFilter('shut', ['all', up, ['>', ['get', 'end'], S.t]]);
  }
  letItSnow(); label(); if (!playing) again();
}
// The storm is told in steps. Each one stays long enough to read, whatever the clock does between them
const READ = 4600; let seat = null, pace = [], plays = 0;
function play(from0) {
  const D = S.data; if (!D || D.live || !map) return; stop(); const mine = ++plays; if (from0 || S.t >= D.to - 1) S.t = D.from;
  show_.ready(D).then(l => {
    if (S.data !== D || mine !== plays) return;
    pace = l.map((x, i) => [i * READ, x.t]); pace.push([l.length * READ, D.to]);
    if (!document.body.classList.contains('playing')) { seat = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }; document.body.classList.add('playing'); reports(true); if (!$('#panel').hidden) closePanel(); ask(); shut(); }
    show_.tell(D, S.t); wholeCounty();
    const inv = t => { for (let i = pace.length - 1; i > 0; i--) if (t >= pace[i - 1][1]) { const [a, u] = pace[i - 1], [b, v] = pace[i]; return a + (v > u ? Math.min(1, (t - u) / (v - u)) : 0) * (b - a); } return 0; };
    const when = p => { for (let i = 1; i < pace.length; i++) if (p < pace[i][0]) { const [a, u] = pace[i - 1], [b, v] = pace[i]; return u + (p - a) / (b - a) * (v - u); } return D.to; };
    const end = pace.at(-1)[0], p0 = inv(S.t), t0 = performance.now(); let was = S.t;
    const tick = () => {
      const p = p0 + performance.now() - t0; at(when(p)); $('#tr').value = S.t; show_.tell(D, S.t, p >= end - READ);
      if (!calm.matches) for (const r of D.people) if (r.t > was && r.t <= S.t && (r.sea ? S.layers.sea : S.layers.people)) show_.pop(r);
      was = S.t; if (p >= end) stop();
    };
    playing = setInterval(tick, calm.matches ? 1300 : 130); if (!calm.matches) show_.start(map, D, () => S.t, () => S.theme === 'dark'); tick();
    $('#play').innerHTML = icon('pause'); $('#play').setAttribute('aria-label', 'Pause');
  });
}
// All of King County in the room the story card leaves free
function wholeCounty() {
  const c = $('#show').getBoundingClientRect(), f = $('.foot').getBoundingClientRect(), wide = innerWidth >= 900;
  map.setMaxBounds(null); map.fitBounds(wide || innerWidth > 599 ? [[-122.53, 47.09], [-121.2, 47.78]] : [[-122.46, 47.3], [-121.58, 47.74]], { padding: less(wide ? { top: 20, bottom: innerHeight - f.top + 16, left: c.right + 16, right: 20 } : { top: c.bottom + 10, bottom: innerHeight - f.top + 10, left: 6, right: 6 }), bearing: 0, pitch: 0, duration: calm.matches ? 0 : 900 });
}
function stop() { if (!playing) return; clearInterval(playing); playing = 0; show_.stop(); if ($('#play')) { $('#play').innerHTML = icon('play'); $('#play').setAttribute('aria-label', 'Play the storm'); } }
// Everything goes back to where it was before the storm was played
// A route hides the reports. The storm brings back the ones that were on, and puts them away again after it
let aside = null;
function reports(on) { if (on ? !before : !aside) return; if (on) { aside = S.layers; S.layers = { ...before }; } else { S.layers = aside; aside = null; } chrome(); draw(); }
function quit(route) {
  plays++;
  if (!document.body.classList.contains('playing')) return; stop(); show_.hide(); reports(false); if (S.data && !S.data.live) { at(S.data.to); if ($('#tr')) $('#tr').value = S.t; }
  map.setMaxBounds(EDGE); if (seat) map.easeTo({ ...seat, duration: calm.matches ? 0 : 700 }); seat = null; again(); if (which !== 'now') load('now'); if (route) { cur = 'from'; box.from.focus(); }
}

// The page is always about now. A storm is only loaded to be played, and closing it comes back here
function take(D) {
  if ((D.rivers || []).some(r => wet.top(r)) && S.layers.wet === false && !take.wet) { take.wet = true; S.layers.wet = true; if (before) before.wet = true; }   // a river near flood level shows itself, once
  S.data = D; S.t = D.to; if (S.way) makeWay(true);   // other snow, so the way and its numbers are worked out again
  S.people = FC(D.people.map((r, i) => pt([r.lon, r.lat], { kind: r.kind, t: r.t, n: i, ...(r.in != null ? { in: r.in } : {}), ...(r.sea ? { sea: 1 } : {}) })));
  chrome(); draw(); again(); if (!$('#panel').hidden) openPanel($('#panel').dataset.kind);
}
// Snow of a storm that ended less than three days ago may still lie there: it stays on the map, with its dates, unless new snow has been measured
function carry(D) {
  const p = S.past; if (!p?.snow || D.to - p.to > 3 * 86400) return D;
  const r = (D.snow?.reports || []).map(x => x.in).sort((a, b) => a - b); if (r[r.length >> 1] >= 1) return D;
  return Object.assign(D, { snow: p.snow, pic: p.pic, carry: p.name.replace(/ \d{4}$/, '') });
}
const reading = '<div class="nowrow"><b>Reading the live feeds</b></div><progress max="1"></progress>';
async function load(id, fresh) {
  quit(); which = id;
  document.body.classList.add('busy');
  try {
    S.past ||= await feeds.storm(storms[0]); if (which !== id) return;
    if (id !== 'now') { take(S.past); timebar(); return; }
    if (S.live && !fresh && time.now() - S.live.to < 600) { take(S.live); timebar(); return; }
    $('#time').className = 'now'; $('#time').innerHTML = reading;
    if (!S.data) take(carry({ id, live: true, from: time.now() - 86400, to: time.now(), name: 'Now', snow: null, pic: null, seen: FC([]), people: [], closures: FC([]), alerts: [], status: {} }));   // the snow first, the feeds when they answer
    const D = carry(await feeds.live((n, m) => { const p = $('#time progress'); if (p && which === id) { p.max = m; p.value = n; } }));
    if (which !== id) return;
    S.live = D; take(D); timebar();
  } catch (e) { console.error(e); if (which !== id) return; say('That did not load. Try once more.'); $('#time').innerHTML = '<div class="nowrow"><b>The records did not load</b><button id="retry">Try again</button></div>'; $('#retry').onclick = () => load(id, true); }
  finally { if (which === id) document.body.classList.remove('busy'); }
}
// ---- the card
function show(html, focus, same) {   // same: new numbers in the card that is already there
  story = false;
  const el = $('#card'), low = folds.contains('card-in'); el.innerHTML = `<button class="grab">${icon('fold')}</button>` + html; el.hidden = false; el.scrollTop = 0; document.body.classList.add('has-card');
  watchAll(el); if ($('#along')) along();
  const dv = el.querySelector('.drive'); if (dv) drive(dv);
  // With one end still to fill, the search stays and the card waits below
  if (same) folded('card', low); else { const wait = !S.way && !!(ends.from || ends.to); folded('card', wait); folded('deck', !wait || deckOff); }
  if (focus) el.querySelector('h2').focus({ preventScroll: true });
}
// The car on the map, pointing the way the road goes there
function carAt(W, at) {
  const c = W.plan[W.pick].coords; let best = 9e9, b = 0;
  for (let i = 1; i < c.length; i++) { const u = (c[i][0] - c[i - 1][0]) * .675, v = c[i][1] - c[i - 1][1], x = (at[0] - c[i - 1][0]) * .675, y = at[1] - c[i - 1][1], l = u * u + v * v; if (!l) continue; const k = Math.max(0, Math.min(1, (x * u + y * v) / l)), d = (x - k * u) ** 2 + (y - k * v) ** 2; if (d < best) { best = d; b = Math.atan2(u, v) * 57.3; } }
  W.dot = FC([pt(at, { b })]); map.getSource('dot')?.setData(W.dot);
}
// The cameras along the way. The same way keeps its running pictures when only the card's numbers change
let driving = null;
function drive(el) {
  const W = S.way, R = W.plan[W.pick]; if (driving?.R === R && driving.live === !!S.data?.live) { el.replaceWith(driving.el); return; }
  driving = { R, el, live: !!S.data?.live };
  drives.mount(el, R.cams, R.coords, { calm: () => calm.matches, say, move: at => { if (S.way !== W || W.plan[W.pick] !== R) return; carAt(W, at); },
    note: `Pictures from ${time.clock(time.now())}${S.data?.live ? '' : ' today, not from the storm'}. Each camera points its own way.` });
}
// A camera that does not answer: a saved copy if this page carries one, else the next camera, else a link to the picture
const watchCam = i => { i.onerror = () => nextCam(i); i.onload = () => drives.isSign(i) && nextCam(i); };
const watchAll = el => el.querySelectorAll('.cam > img, .cam > [data-live]').forEach(x => x.dataset.live === undefined ? watchCam(x) : film(x));
// A live video camera in the card. After half a minute it rests, with a button to go on
async function film(box) {
  const f = box.closest('.cam'), v = await live(f.dataset.url, f.querySelector('b').textContent); if (!f.isConnected) return v?.end(); if (!v) return nextCam(box);
  const b = Object.assign(document.createElement('button'), { className: 'dv-play', hidden: true, innerHTML: icon('play', 26) }), w = Object.assign(document.createElement('div'), { className: 'film' }); b.setAttribute('aria-label', 'Play the live video again'); w.append(v, b); box.replaceWith(w);
  v.addEventListener('rest', () => { b.hidden = false; }); b.onclick = () => { b.hidden = true; v.again(); }; new MutationObserver((_, o) => { if (!w.isConnected) { v.end(); o.disconnect(); } }).observe($('#card'), { childList: true, subtree: true });
}
async function nextCam(img) {
  const f = img.closest('.cam'); if (!f) return;
  if (window.savedCamera && img.src && !img.src.startsWith('blob:')) { const s = await window.savedCamera(f.dataset.url).catch(() => null); if (s) { img.src = s.url; const t = f.querySelector('span'); t.textContent = t.textContent.replace(/Camera at [^.]*\./, `Saved picture, ${time.stamp(s.t)}.`); return; } }
  const [n, ...rest] = f.dataset.rest.split(',').filter(Boolean);
  if (!n) { const a = Object.assign(document.createElement('p'), { className: 'noimg' }); a.innerHTML = `The camera did not answer. <a href="${esc(f.dataset.url)}" target="_blank" rel="noopener">Try its own page</a>`; return img.replaceWith(a); }
  const [i, d] = n.split(':'); f.outerHTML = card.camera(S.camRows[i], card.miles(+d), !S.data?.live, rest);
  watchAll($('#card'));
}
const mode = () => shown?.way ? 'way' : shown?.p ? 'block' : '';
function closeCard() { if (S.way && mode() !== 'way') return showWay(); if (!S.way) return hide(); setEnd('from', null); setEnd('to', null); hello(); }
function hello() { if (S.way || shown) return; show(card.story(S)); story = true; foldCard(true); }
// With a route on the map the form folds to one line, and the pins step aside so the way can be seen
function fold() { const on = !!S.way; document.body.classList.toggle('has-way', on); document.body.classList.remove('editing');
  if (on && !before) { before = { ...S.layers }; S.layers.people = S.layers.seen = S.layers.sea = false; chrome(); } else if (!on && before) { S.layers = before; before = null; chrome(); } }
function hide() { story = false; $('#card').hidden = true; document.body.classList.remove('has-card'); folded('deck', deckOff); shown = null; setPick(null); }
function setPick(id) { S.pick = id; if (map.getLayer('pick-o')) map.setFilter('pick-o', ['==', ['get', 'i'], id || -1]); }
function pickBlock(p, where, focus) { shown = { p, at: where }; setPick(p.i); show(card.block(p, where, S), focus); busy_(); }
// Metro's plan is only read once a card asks for it
function busy_() { if (S.metro || busy_.on) return; busy_.on = true; bus.load().then(m => { S.metro = m; if (shown) again(); }, () => { busy_.on = false; }); }
const again = () => { if (story) { show(card.story(S), false, true); story = true; return; } if (shown && !$('#card').hidden) { const y = $('#card').scrollTop, open = $('#card details')?.open, cam = $('#card .cam'), v = $('#along')?.value, w = shown.way; show(w ? card.route(S.way, S) : card.block(shown.p, shown.at, S), false, true); const fresh = $('#card .cam'); if (cam && fresh && shown.cam !== null) fresh.replaceWith(cam); if (v && $('#along')) { $('#along').value = v; along(); } if (open && $('#card details')) $('#card details').open = true; $('#card').scrollTop = y; } };
const pad = r => [[r.x - r.r, r.y - r.r], [r.x + r.r, r.y + r.r]];
function hit(point, focus, r = 9) {
  const box = pad({ ...point, x: point.x, y: point.y, r }), q = l => l.some(x => map.getLayer(x)) ? map.queryRenderedFeatures(box, { layers: l.filter(x => map.getLayer(x)) }) : [];
  const ppl = q(['people']); if (ppl.length) { const ids = [...new Set(ppl.map(f => f.properties.n))]; shown = null; setPick(null); return show(card.reportCard(ids.map(i => S.data.people[i]).sort((a, b) => b.t - a.t)), focus); }
  const ice = q(['ice-hit']); if (ice.length) { shown = null; setPick(null); return show(card.iceCard(S.crash.spots[ice[0].properties.n], S.crash), focus); }
  const w = q(['wet']); if (w.length) { shown = null; setPick(null); return show(card.wetCard(wet.rows(S.data)[w[0].properties.n]), focus); }
  const cam = q(['cams']); if (cam.length) { shown = null; setPick(null); return show(card.camCard(S.camRows[cam[0].properties.n], S), focus); }
  const shut = q(['shut']); if (shut.length) { shown = null; setPick(null); return show(card.shutCard(shut[0].properties), focus); }
  const ll = map.unproject([point.x, point.y]);
  const bl = near(q(['blocks', 'main']), ll);   // a click never moves the map
  if (bl) return pickBlock(bl.properties, mid(bl, ll), focus);
  if (r < 40) return hit(point, focus, r + 16);
  if (focus) say('No street here. Move the map a little.'); else if (!S.way) hide();
}
const lines = g => g.type === 'LineString' ? [g.coordinates] : g.coordinates;
function near(fs, ll) { let b = null; for (const f of fs) for (const l of lines(f.geometry)) for (let i = 1; i < l.length; i++) for (let k = 0; k <= 4; k++) { const x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / 4, y = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / 4, d = km(ll.lng, ll.lat, x, y); if (!b || d < b[0]) b = [d, f]; } return b?.[1]; }
function mid(f, ll) { const l = lines(f.geometry)[0], m = l[Math.floor(l.length / 2)], n = l[Math.floor((l.length - 1) / 2)]; return [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]; }
const room = () => small.matches && innerHeight < 501 ? { top: 40, bottom: 90, left: 40, right: innerWidth - 320 } : small.matches ? { top: S.way ? 44 : 190, bottom: S.way || !(ends.from || ends.to) ? Math.round(innerHeight * .46) + 94 : 210, left: 40, right: 40 } : { top: 40, bottom: $('.foot').offsetHeight + 34, left: 450, right: 130 };
let trip = 0;
function go(where, zoom, id, focus) {   // id: a block number, 0 = whatever is there, null = only move
  const mine = ++trip, o = { center: where, zoom: Math.max(map.getZoom(), Math.min(zoom, 13.6)), padding: room(), duration: calm.matches ? 0 : 1100 };
  let left = 40;
  const land = () => {
    if (mine !== trip) return;
    if (id === 0) return map.areTilesLoaded() || !left-- ? hit(map.project(where), focus, 24) : setTimeout(land, 200);
    const f = map.querySourceFeatures('v', { sourceLayer: 'blocks', filter: ['==', ['get', 'i'], id] })[0];
    f ? pickBlock(f.properties, where, focus) : left-- ? setTimeout(land, 200) : say('That street did not load. Try once more.');
  };
  map.stop();   // a move still under way would end now and be taken for this one
  if (id !== null) map.once('moveend', land);
  map.easeTo(o);
}
// ---- From and To
let hits = [], hot = -1, turn = 0, cur = 'from', walk = 0;
const ends = { from: null, to: null }, box = { from: $('#q'), to: $('#q2') }, ul = $('#hits');
const HERE = { kind: 'me', name: 'Where I am', sub: '' };
const shut = () => { hits = []; hot = -1; ul.hidden = true; for (const k in box) { box[k].setAttribute('aria-expanded', false); box[k].removeAttribute('aria-activedescendant'); } };
const wipes = () => { for (const k in box) $(`[data-wipe=${k}]`).hidden = !box[k].value; };
function list(none) {
  const q = box[cur]; ul.hidden = !hits.length && !none; q.setAttribute('aria-expanded', !ul.hidden); wipes();
  ul.innerHTML = hits.length ? hits.map((h, i) => `<li id="h${i}" role="option" aria-selected="${i === hot}">${icon(h.kind === 'cross' ? 'plus' : h.kind === 'street' ? 'route' : 'me', 20)}<b>${esc(h.name)}</b><span>${esc(h.sub)}</span></li>`).join('') : none ? `<li class="none">${none}</li>` : '';
  hot >= 0 ? q.setAttribute('aria-activedescendant', 'h' + hot) : q.removeAttribute('aria-activedescendant');
}
async function type() {
  const mine = ++turn, v = box[cur].value.trim(); hot = -1;
  if (v.length < 2) { hits = v ? [] : [HERE]; return list(); }
  hits = hits.filter(h => h !== HERE); if (!hits.length) list('Looking for it');
  try { const h = await search.suggest(v); if (mine === turn) { hits = h; list(h.length ? '' : 'No street or place by that name in King County'); } } catch { if (mine === turn) { hits = []; list('The street list did not load. Try once more.'); } }
}
const inCounty = c => !(c[0] < -122.6 || c[0] > -121 || c[1] < 47.05 || c[1] > 47.82);
const whereAmI = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { const c = [p.coords.longitude, p.coords.latitude]; inCounty(c) ? ok(c) : no('You are outside King County.'); }, () => no('Your place was not shared.'), { timeout: 8000 }) : no('This browser cannot share a place.'));
const asked = { from: 0, to: 0 };
async function choose(h) {
  const k = cur, mine = ++asked[k]; box[k].value = h.name; shut(); wipes();
  let f; try { await up; f = h.kind === 'me' ? { at: await whereAmI(), zoom: 16 } : await search.find(h); } catch (e) { if (mine !== asked[k]) return; if (h.kind === 'me') { box[k].value = ''; wipes(); } return say(typeof e === 'string' ? e : 'That did not load. Try once more.'); }
  if (mine !== asked[k]) return;   // another place was picked or typed while this one was looked up
  if (!f) return say('That street has no block to show.');
  if (h.num && !f.exact) say('That number was not found. This is the closest one.');
  if (small.matches) box[k].blur();
  setEnd(k, { at: f.at, id: h.big ? 0 : f.id ?? 0, name: h.name });
  if (!(ends.from && ends.to)) { if (h.big) hide(); go(f.at, f.zoom, h.big ? null : f.id ?? 0, false); if (!small.matches) box[k === 'from' ? 'to' : 'from'].focus({ preventScroll: true }); shut(); }
}
function pins() { S.pins = FC(['from', 'to'].filter(x => ends[x]).map(x => pt(ends[x].at, { n: x === 'from' ? 'A' : 'B' }))); }
function setEnd(k, v) { asked[k]++; ends[k] = v; box[k].value = v ? v.name : ''; wipes(); pins(); if (ends.from && ends.to) makeWay(); else { dropWay(); draw(); } }
function dropWay() { walk++; if (!S.way) return; S.way = null; fold(); if (mode() === 'way') { shown = null; hide(); } draw(); }
const feat = (coords, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: coords } });
// Pieces next to each other with the same colour go in one line
const painted = R => { const o = []; for (const s of R.steps) { const c = s.s === null ? null : STEPS.filter(x => Math.abs(s.s) >= x).at(-1) ?? 0, l = o.at(-1); if (l && l.c === c) l.p.push(...s.c.slice(1)); else o.push({ c, p: [...s.c] }); } return FC(o.map(x => feat(x.p, x.c === null ? {} : { s: x.c }))); };
function layWay() { const W = S.way, R = W.plan[W.pick], a = R.coords; W.main = painted(R); W.other = W.plan.one ? FC([]) : FC([feat(W.plan[W.pick === 'quick' ? 'easy' : 'quick'].coords)]); W.ends = FC([pt(a[0], { n: 'A' }), pt(a.at(-1), { n: 'B' })]); carAt(W, a[0]); }
async function makeWay(still, told) {
  const mine = ++walk, from = ends.from, to = ends.to; document.body.classList.add('busy'); if (!told && !roads.ready()) say('Reading the road network');
  try {
    const p = await roads.plan(from, to, { snow: S.data?.snow, spots: S.crash?.spots, foot: S.foot }); if (mine !== walk) return; if (!told) $('#say').classList.remove('on');
    if (p.same) { dropWay(); return say('Those two are the same place.'); }
    if (p.apart && p.foot) { S.foot = false; say('We know no way on foot between those two, so this is the drive. Footpaths, such as the ones on the lake bridges, are not in our map.'); return makeWay(still, true); }
    if (p.apart) { dropWay(); return say('No road joins those two. Vashon needs a ferry.'); }
    // A place picked on the map takes the name of the street the way starts or ends on
    for (const [k, v, l] of [['from', from, p.quick.steps], ['to', to, [...p.quick.steps].reverse()]]) if (v.blank) { const n = l.find(x => x.name && !/Unnamed|Ramp/.test(x.name))?.name; if (n) { v.name = box[k].value = 'Near ' + n; v.blank = false; } }
    S.way = { from, to, plan: p, pick: S.way && still ? S.way.pick : p.one ? 'quick' : 'easy' }; layWay(); fold(); draw(); if (!still) { trip++; if (!$('#panel').hidden) closePanel(); showWay(true); } else if (mode() === 'way') again(); weather();
  } catch (e) { console.error(e); if (mine === walk) say('The road network did not load. Try once more.'); } finally { if (mine === walk) document.body.classList.remove('busy'); }
}
// In "Now", the forecast at the steepest part. It comes after the card, so a slow answer holds nothing up
async function weather() {
  const W = S.way, D = S.data; if (!W || !D?.live || W.sky) return; const R = W.plan[W.pick], s = R.steps[R.worst] || R.steps[0];
  const k = await feeds.sky(s.c[Math.floor(s.c.length / 2)], D).catch(() => null); if (!k || S.way !== W || !S.data?.live) return; W.sky = { ...k, when: time.clock(k.at) }; if (mode() === 'way') again();
}
// The map adds this to the room it already keeps free, so only the difference is passed on
const less = r => { const p = map.getPadding(); return { top: r.top - p.top, bottom: r.bottom - p.bottom, left: r.left - p.left, right: r.right - p.right }; };
function showWay(move) {
  shown = { way: true }; setPick(null); show(card.route(S.way, S)); busy_(); if (!move) return;
  const all = [...S.way.plan.quick.coords, ...S.way.plan.easy.coords], x = all.map(c => c[0]), y = all.map(c => c[1]);
  map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: less(room()), maxZoom: 14.5, bearing: map.getBearing(), pitch: map.getPitch(), duration: calm.matches ? 0 : 1100 });
}
function along(e) {
  const el = $('#along'), R = S.way.plan[S.way.pick], first = !e && R.steps[el.dataset.step], m = first ? first.at + first.d / 2 : el.value / 1000 * R.m, s = first || R.steps.find(x => m <= x.at + x.d) || R.steps.at(-1), f = Math.min(1, Math.max(0, (m - s.at) / s.d)), n = f * (s.c.length - 1), i = Math.min(s.c.length - 2, Math.floor(n)), k = n - i, a = s.c[i], b = s.c[i + 1];
  const h = $('#hair'); h.hidden = false; h.style.left = `calc(${el.value / 10}% + ${(11 - el.value / 1000 * 22).toFixed(1)}px)`;
  const t = `${s.name || 'Unnamed street'}: ${card.slopeSay(s.s)}${s.inch != null ? `, about ${s.inch.toFixed(1)} in of snow` : ''}`; $('#spot').textContent = t; el.setAttribute('aria-valuetext', t);
  carAt(S.way, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); el.oninput = along;
}
for (const k in box) {
  const q = box[k];
  q.addEventListener('focus', () => { cur = k; search.load().catch(() => {}); if (!ends[k] || !q.value) type(); });
  q.addEventListener('input', () => { cur = k; asked[k]++; if (ends[k]) { ends[k] = null; pins(); dropWay(); draw(); } type(); });
  q.addEventListener('blur', () => setTimeout(() => { if (cur === k && document.activeElement !== q) shut(); }, 150));
  q.addEventListener('keydown', e => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) { e.preventDefault(); hot = (hot + (e.key === 'ArrowDown' ? 1 : hits.length)) % hits.length; if (hot < 0) hot = hits.length - 1; list(); $('#h' + hot).scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Escape') { e.stopPropagation(); shut(); }
  });
}
$('#find').addEventListener('submit', async e => { e.preventDefault(); if (hot < 0 && ends[cur]) return; if (hot < 0 && box[cur].value.trim().length > 1) await type(); const h = hits[Math.max(0, hot)]; if (h && (h.kind !== 'me' || hot >= 0)) choose(h); });
ul.addEventListener('mousedown', e => e.preventDefault());
ul.addEventListener('click', e => { const li = e.target.closest('[role=option]'); if (li) choose(hits[+li.id.slice(1)]); });
$('#swap').onclick = () => { const { from: a, to: b } = ends, t = box.from.value; box.from.value = box.to.value; box.to.value = t; ends.from = b; ends.to = a; asked.from++; asked.to++; pins(); wipes(); shut(); if (a && b) makeWay(); else draw(); };
// ---- right-click or long press: From here, To here
let askedAt = 0, spot = null;
function ask(p, focus) {
  const el = $('#ask'); if (!p) { el.hidden = true; spot = null; return; }
  const ll = map.unproject([p.x, p.y]); if (!inCounty([ll.lng, ll.lat])) { ask(); return say('That is outside King County.'); }
  const l = ['blocks', 'main'].filter(x => map.getLayer(x)), f = near(map.queryRenderedFeatures(pad({ ...p, x: p.x, y: p.y, r: 26 }), { layers: l }), ll), q = f?.properties, named = q?.n && !['Unnamed', 'Street'].includes(q.n);
  spot = { at: [ll.lng, ll.lat], id: q?.i ?? 0, name: named ? `${q.n}${q.b ? ', ' + q.b.split(' to ')[0] : q.k ? ' ' + q.k : ''}` : 'Place on the map', blank: !named }; askedAt = Date.now(); menu(false);
  el.innerHTML = `<p>${esc(spot.name)}</p><button data-here="from"><i>A</i>From here</button><button data-here="to"><i>B</i>To here</button>`; el.hidden = false;
  el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, p.x + 6)) + 'px'; el.style.top = Math.max(8, Math.min(innerHeight - el.offsetHeight - 8, p.y + 6)) + 'px'; if (focus) el.querySelector('button').focus();
}
let sized = 0; addEventListener('resize', () => { ask(); clearTimeout(sized); sized = setTimeout(() => document.body.classList.contains('playing') && wholeCounty(), 250); });
// ---- your car
function carButton() { const c = S.car, on = !empty(c); $('#car-b').innerHTML = `${icon('car')}<span>Car</span>`; $('#car-b').classList.toggle('set', on); $('#car-b').setAttribute('aria-label', on ? 'Your car: ' + sum(c) : 'Your car, if you like'); }
function setCar(v) {
  if (v === 'none') S.car = null; else { const [k, x] = v.split(':'); S.car = { ...S.car, [k]: S.car?.[k] === x ? undefined : x }; }
  keep('hc-car', empty(S.car) ? null : JSON.stringify(S.car)); carButton(); const y = $('#panel').scrollTop; openPanel('car'); $('#panel').scrollTop = y; ($(`[data-car="${v}"]`) || $('#panel h2')).focus({ preventScroll: true }); if (S.way) again();
}
// ---- panels
function openPanel(k) {
  const el = $('#panel'); el.dataset.kind = k; el.innerHTML = panels[k](S); el.hidden = false; el.scrollTop = 0; document.body.classList.add('has-panel');
  $$('.tools [data-panel]').forEach(b => b.setAttribute('aria-expanded', b.dataset.panel === k)); el.classList.toggle('side-l', k === 'car'); el.classList.toggle('big-p', k === 'insights'); if (k === 'insights') panels.fill(el);
}
function closePanel() { $('#panel').hidden = true; document.body.classList.remove('has-panel'); $$('.tools [data-panel]').forEach(b => b.setAttribute('aria-expanded', false)); from?.isConnected && from.focus(); from = null; }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) { if (!e.target.closest('.tools')) menu(false); return; }
  if (b.dataset.panel) { const open = $('#panel').dataset.kind === b.dataset.panel && !$('#panel').hidden; if (open) return closePanel(); from = b; openPanel(b.dataset.panel); $('#panel h2').focus({ preventScroll: true }); }
  if ('quit' in b.dataset) return quit(b.dataset.quit === 'route');
  if (b.dataset.car) return setCar(b.dataset.car);
  if (b.dataset.way && S.way) { S.way.pick = b.dataset.way; layWay(); draw(); const y = $('#card').scrollTop; show(card.route(S.way, S)); $('#card').scrollTop = y; $(`[data-way=${b.dataset.way}]`).focus({ preventScroll: true }); }
  if (b.dataset.by && S.way && !!S.foot !== (b.dataset.by === 'foot')) { S.foot = b.dataset.by === 'foot'; S.way.pick = 'easy'; return makeWay(); }
  if (b.dataset.wipe) { cur = b.dataset.wipe; setEnd(cur, null); box[cur].focus(); }
  if (b.dataset.end && shown?.p) { const p = shown.p, at = shown.at, k = b.dataset.end; setEnd(k, { at, id: p.i, name: `${p.n}${p.b ? ', ' + p.b.split(' to ')[0] : p.k ? ' ' + p.k : ''}` }); if (!S.way && !(ends.from && ends.to)) say(k === 'from' ? 'Now pick where you go.' : 'Now pick where you start.'); }
  if (b.dataset.here && spot) { const v = spot, k = b.dataset.here; ask(); setEnd(k, v); if (!S.way && !(ends.from && ends.to)) { if (story) hide(); say(k === 'from' ? 'Now pick where you go.' : 'Now pick where you start.'); } return; }
  if ('start' in b.dataset) { if (small.matches) hide(); cur = 'from'; box.from.focus(); }
  if ('play' in b.dataset) { closePanel(); if (which !== storms[0].id) load(storms[0].id).then(() => play(true)); else { stop(); play(true); } return; }
  if ('change' in b.dataset) { document.body.classList.add('editing'); folded('deck', false); folded('card', true); box.from.focus(); box.from.select(); }
  if (b.dataset.layer) { S.layers[b.dataset.layer] = !S.layers[b.dataset.layer]; if (before) before[b.dataset.layer] = S.layers[b.dataset.layer]; chrome(); draw(); if (!$('#panel').hidden) { const y = $('#panel').scrollTop; openPanel($('#panel').dataset.kind); $('#panel').scrollTop = y; } $(b.closest('#panel') ? '#panel .go' : `#layers [data-layer=${b.dataset.layer}]`)?.focus({ preventScroll: true }); }
  if ('tilt' in b.dataset) { if (!map) return; S.tilt = !S.tilt; chrome(); draw(); map.easeTo({ pitch: S.tilt ? 50 : 0, bearing: map.getBearing() || (S.tilt ? -18 : 0), zoom: S.tilt ? Math.max(S.way ? 11.5 : 12.4, map.getZoom()) : map.getZoom(), duration: calm.matches ? 0 : 900 }); $('[data-tilt]').focus({ preventScroll: true }); }
  if ('close' in b.dataset) b.closest('#panel') ? closePanel() : (closeCard(), $('#card').hidden && map.getCanvas().focus({ preventScroll: true }));
  if (b.dataset.go) { const [x, y] = b.dataset.go.split(',').map(Number); if (small.matches) closePanel(); go([x, y], 16, +b.dataset.id || 0); }
});
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (document.body.classList.contains('playing')) return quit(); if (!$('#ask').hidden) { ask(); map.getCanvas().focus({ preventScroll: true }); } else if (!$('#panel').hidden) closePanel(); else if ($('.tools').classList.contains('open')) { menu(false); $('#layers-b').focus(); } else if (!$('#card').hidden) closeCard(); });
function menu(on) { $('.tools').classList.toggle('open', on); $('#layers-b').setAttribute('aria-expanded', on); }
$('#layers-b').onclick = () => menu(!$('.tools').classList.contains('open'));
function retheme() { if (playing) stop(); S.theme = themeNow(); chrome(); draw(); again(); if (!$('#panel').hidden) openPanel($('#panel').dataset.kind); }
$('#theme').onclick = () => { root.dataset.theme = S.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('hc-theme', root.dataset.theme); } catch {} retheme(); $('#theme').focus(); };
darkQ.addEventListener('change', retheme); new MutationObserver(() => { if (themeNow() !== S.theme && map) retheme(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
$('#credit').innerHTML = `Made by <a href="https://github.com/alibb007" rel="author">Ali Barfi Bafghi</a><u>. Data: Seattle, King County, USGS and <a href="methods.html#sources">others</a>. Map: <a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre</a></u>. <a href="methods.html#legal"><u>Free to use, t</u><s>T</s>erms<s> and sources</s></a>`;

// ---- start
try {
  const [cams, places, st] = await Promise.all([once('data/cameras.json'), once('data/search/places.json'), feeds.storms(), search.load()]);
  storms = st; S.camRows = cams; S.cams = FC(cams.map((c, n) => pt([c[1], c[2]], { n })));
  const big = ['Seattle', 'Bellevue', 'Redmond', 'Kirkland', 'Renton', 'Kent', 'Federal Way', 'Issaquah', 'Sammamish', 'Shoreline', 'Auburn', 'Woodinville', 'North Bend', 'Enumclaw'];
  S.towns = FC(places.filter(p => p[3]).map(p => pt([p[1], p[2]], { n: p[0], k: p[3], r: big.includes(p[0]) ? big.indexOf(p[0]) : 50 })));
  S.lakes = FC((await once('data/lakes.json').catch(() => [])).map((l, i) => pt([l[1], l[2]], { n: l[0], z: i < 4 ? 8 : i < 10 ? 9.4 : i < 20 ? 11 : 12.5 })));
  S.crash = await once('data/crashes.json').catch(() => null); if (S.crash) S.ice = FC(S.crash.spots.map((p, n) => pt([p[0], p[1]], { n, c: p[2] })));
  try { S.car = JSON.parse(kept('hc-car')); } catch {} carButton(); wipes();
  which = 'now'; chrome();
  for (const l of ['wheel', 'drag']) $('#show').addEventListener(l, e => e.stopPropagation());
  map = await make(S); ready(); if (location.hostname === "localhost") window.__map = map;
  $('#zin').onclick = () => map.zoomIn(); $('#zout').onclick = () => map.zoomOut();
  $('#me').onclick = () => whereAmI().then(c => go(c, 16, 0), say);
  const turnBy = d => map.easeTo({ bearing: Math.round((map.getBearing() + d) / 45) * 45, duration: calm.matches ? 0 : 450 });
  $('#tl-b').onclick = () => turnBy(-45); $('#tr-b').onclick = () => turnBy(45); $('#north').onclick = () => map.easeTo({ bearing: 0, duration: calm.matches ? 0 : 450 });
  const needle = () => { $('#north svg').style.transform = `rotate(${-map.getBearing()}deg)`; }; map.on('rotate', needle); needle();
  map.on('click', e => { menu(false); if (document.body.classList.contains('playing')) return; if (askedAt > Date.now() - 700) return; ask(); hit(e.point); });
  map.on('contextmenu', e => { e.originalEvent.preventDefault(); ask(e.point); }); map.on('movestart', e => { if (e.originalEvent) ask(); });
  // iPhones send no right-click for a long press, so it is timed here. A second finger or a moved one is a map gesture
  let press = 0, down = null; const box = map.getCanvasContainer(), drop = () => { clearTimeout(press); press = 0; };
  box.addEventListener('touchstart', e => { drop(); if (e.touches.length > 1) return; const r = box.getBoundingClientRect(), t = e.touches[0]; down = [t.clientX, t.clientY]; press = setTimeout(() => ask({ x: down[0] - r.left, y: down[1] - r.top }), 550); }, { passive: true });
  box.addEventListener('touchmove', e => { const t = e.touches[0]; if (e.touches.length > 1 || Math.hypot(t.clientX - down[0], t.clientY - down[1]) > 10) drop(); }, { passive: true });
  for (const k of ['touchend', 'touchcancel']) box.addEventListener(k, drop, { passive: true });
  map.on('mousemove', e => { const l = ['people', 'ice-hit', 'cams', 'wet', 'shut', 'blocks'].filter(x => map.getLayer(x)); map.getCanvas().style.cursor = map.queryRenderedFeatures(e.point, { layers: l }).length ? 'pointer' : ''; });
  const cv = map.getCanvas(); cv.setAttribute('aria-label', 'Map. Arrow keys move it, plus and minus zoom, Enter picks the street in the middle.');
  cv.addEventListener('focus', () => $('#cross').hidden = !cv.matches(':focus-visible')); cv.addEventListener('blur', () => $('#cross').hidden = true);
  cv.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const r = cv.getBoundingClientRect(); hit({ x: r.width / 2, y: r.height / 2 }, true); } if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); const r = cv.getBoundingClientRect(); ask({ x: r.width / 2, y: r.height / 2 }, true); } });
  new ResizeObserver(() => root.style.setProperty('--deck', $('.deck').offsetHeight + 'px')).observe($('.deck'));
  hello();   // before the feeds: a slow one must not hold up the first card
  [S.rec, S.latest] = await Promise.all([feeds.record(), feeds.latest()]);
  await load('now');
} catch (e) { console.error(e); $('#time').innerHTML = '<div class="nowrow"><b>The map did not load. Reload the page to try again.</b></div>'; }
