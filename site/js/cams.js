// The live cameras along a route, played one after the other like a drive. Pictures come straight from the city, county and state sites.
import { icon } from './icons.js';
import { esc } from './net.js';
import { km } from './snow.js';
import { isLive, live } from './live.js';
const BY = ['the City of Seattle', 'WSDOT', 'King County', 'the City of Redmond', 'the City of Kirkland', 'the City of Bellevue'];   // the state asks for these words
const NEAR = .12, GAP = .25, MOST = 14, X = 75.2, Y = 111.2;   // km
export const fresh = u => `${u}${u.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 60000)}`;
// Seattle sends a small sign when a camera is down
export const isSign = im => im.src.includes('seattle.gov') && im.naturalWidth === 352 && im.naturalHeight === 240;
const lens = c => { const o = [0]; for (let i = 1; i < c.length; i++) o.push(o[i - 1] + km(...c[i - 1], ...c[i])); return o; };
// Cameras within 400 ft of the way, in driving order. Two at one corner count once, and a long way keeps 14 spread out
export function onWay(coords, cams) {
  const at = lens(coords), all = at.at(-1), found = [];
  cams.forEach((c, n) => {
    let best = Infinity, where = 0;
    for (let i = 1; i < coords.length; i++) {
      const ax = (coords[i - 1][0] - c[1]) * X, ay = (coords[i - 1][1] - c[2]) * Y, bx = (coords[i][0] - c[1]) * X, by = (coords[i][1] - c[2]) * Y, dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0, d = Math.hypot(ax + k * dx, ay + k * dy);
      if (d < best) { best = d; where = at[i - 1] + (at[i] - at[i - 1]) * k; }
    }
    if (best <= NEAR) found.push({ n, name: c[0], url: c[3], owner: c[4], km: where, off: best });
  });
  found.sort((a, b) => a.km - b.km); const kept = [];
  for (const f of found) { const l = kept.at(-1); if (l && f.km - l.km < GAP) { if (f.off < l.off) kept[kept.length - 1] = f; } else kept.push(f); }
  const few = kept.length <= MOST ? kept : Array.from({ length: MOST }, (_, i) => kept[Math.round(i * (kept.length - 1) / (MOST - 1))]);
  return Object.assign(few, { all, total: found.length });
}
export function placeAt(coords, d) { const at = lens(coords); let i = 1; while (i < at.length - 1 && at[i] < d) i++; const k = Math.max(0, Math.min(1, (d - at[i - 1]) / (at[i] - at[i - 1] || 1))); return coords[i - 1].map((v, j) => v + (coords[i][j] - v) * k); }
export const html = l => l.length < 2 ? '' : `<section class="drive" aria-label="Live cameras on your way"><h3>${icon('cam')}Live cameras on your way</h3><div class="dv-stage"><p class="dv-wait">Asking the cameras</p><div class="dv-sign"><b></b><span></span></div><button class="dv-play" aria-label="Pause the cameras">${icon('pause', 26)}</button></div>
  <div class="dv-road"><i class="dv-done"></i>${l.map((c, i) => `<button data-cam="${i}" style="left:${(c.km / l.all * 100).toFixed(2)}%" aria-label="Camera ${i + 1} of ${l.length}: ${esc(c.name)}"></button>`).join('')}<em>${icon('car', 24)}</em></div><p class="fine"></p></section>`;
export function mount(el, l, coords, { calm, note, move, say }) {
  const $ = s => el.querySelector(s), stage = $('.dv-stage'), HOLD = 2600, GO = 750, got = new Map(); let i = -1, on = false, raf = 0, run = 0, now = l[0].km, over = false; const dead = new Set();
  const get = n => { if (!l[n]) return Promise.resolve(null); if (!got.has(n)) got.set(n, isLive(l[n].url) ? live(l[n].url, l[n].name) : new Promise(ok => { const im = new Image(), late = setTimeout(() => ok(null), 9000); im.referrerPolicy = 'no-referrer'; im.onload = () => { clearTimeout(late); ok(isSign(im) ? null : im); }; im.onerror = () => { clearTimeout(late); ok(null); }; im.alt = `Traffic camera at ${l[n].name}`; im.src = fresh(l[n].url); })); return got.get(n); };
  const put = d => { now = d; const p = (d / l.all * 100).toFixed(2) + '%'; $('.dv-road em').style.left = p; $('.dv-done').style.width = p; move(placeAt(coords, d)); };
  const button = () => { const b = $('.dv-play'), end = over; b.innerHTML = icon(on ? 'pause' : 'play', 26); b.setAttribute('aria-label', on ? 'Pause the cameras' : end ? 'Play the cameras again' : 'Play the cameras'); };
  const glide = (to, ms, mine) => new Promise(ok => { cancelAnimationFrame(raf); if (calm()) { put(to); return ok(); } const a = now, t0 = performance.now(); let last = 0; const f = t => { if (mine !== run || !el.isConnected) return ok(); const k = Math.min(1, (t - t0) / ms); if (t - last > 30 || k === 1) { last = t; put(a + (to - a) * k * k * (3 - 2 * k)); } k < 1 ? raf = requestAnimationFrame(f) : ok(); }; raf = requestAnimationFrame(f); });
  async function show(n, mine, ms = GO) {
    const im = await get(n); if (mine !== run || !el.isConnected) return false;
    const mark = $(`[data-cam="${n}"]`);
    if (!im) { mark.classList.add('off'); dead.add(n); if (dead.size >= l.length) { on = false; button(); $('.dv-wait').hidden = false; $('.dv-wait').textContent = 'None of these cameras answered.'; } return false; }
    get(n + 1); get(n + 2); $('.dv-wait').hidden = true;
    const old = [...stage.querySelectorAll('img,video')], c = l[n], back = n < i; i = n;
    im.getAnimations().forEach(a => a.cancel()); stage.prepend(im); old.forEach(o => { if (o !== im) stage.insertBefore(im, o); }); if (im.end) im.again();
    // a video that has gone by stops loading, and is asked for again if someone comes back to it
    for (const [k, p] of got) if (isLive(l[k].url) && (k < n - 1 || k > n + 2)) { got.delete(k); p.then(v => v?.end()); }
    if (!calm()) {   // the old picture rushes past, the next one comes up the road
      old.forEach(o => { if (o === im) return; o.getAnimations().forEach(a => a.pause()); o.animate([{ transform: getComputedStyle(o).transform, opacity: 1, filter: 'blur(0)' }, { transform: `scale(${back ? .7 : 2.1})`, opacity: 0, filter: 'blur(9px)' }], { duration: ms, easing: 'cubic-bezier(.55,0,.8,.5)', fill: 'forwards' }).finished.then(() => o.remove(), () => {}); });
      im.animate([{ transform: `scale(${back ? 1.35 : .8})`, filter: 'blur(5px)' }, { transform: 'scale(1)', filter: 'blur(0)', offset: ms / (HOLD + 1600), easing: 'linear' }, { transform: 'scale(1.09)', filter: 'blur(0)' }], { duration: HOLD + 1600, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
    } else old.forEach(o => o !== im && o.remove());
    $('.dv-sign b').textContent = c.name; $('.dv-sign span').textContent = `${isLive(c.url) ? 'Live video, ' : ''}${(c.km / 1.609).toFixed(1)} mi from the start`; $('.dv-sign').classList.add('on'); $('.fine').textContent = `Camera image provided by ${BY[c.owner]}. ${note}`;
    el.querySelectorAll('[data-cam]').forEach((b, k) => { b.classList.toggle('past', k < n); k === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); }); button();
    return true;
  }
  const rest = (ms, mine) => new Promise(ok => { let left = ms, t = performance.now(); const f = () => { if (mine !== run || !el.isConnected) return ok(false); const q = performance.now(); if (!document.hidden) left -= Math.min(200, q - t); t = q; left > 0 ? setTimeout(f, 100) : ok(true); }; f(); });
  async function play(from) {
    const mine = ++run, gone = () => { if (mine !== run) return true; if (el.isConnected) return false; on = false; button(); return true; }; on = true; over = false; button();
    for (let n = from; n < l.length; n++) {
      if (await get(n)) { if (gone()) return; await glide(l[n].km, i < 0 ? 1 : GO + 250, mine); }
      if (gone()) return;
      if (await show(n, mine)) await rest(HOLD, mine);
      if (gone()) return;
    }
    on = false; over = true; button();
  }
  const hold = () => { run++; on = false; cancelAnimationFrame(raf); stage.querySelectorAll('img,video').forEach(x => x.getAnimations().forEach(a => a.playState === 'running' && a.pause())); button(); };
  $('.dv-play').onclick = () => { if (on) return hold(); play(over || i === l.length - 1 ? 0 : Math.max(0, i + 1)); };
  $('.dv-road').onclick = async e => { const b = e.target.closest('[data-cam]'); if (!b) return; hold(); over = false; const mine = ++run, n = +b.dataset.cam; glide(l[n].km, 500, mine); if (!await show(n, mine, 500) && mine === run) say('That camera did not answer.'); };
  $('.fine').textContent = note;
  if (calm()) { on = false; const mine = ++run; put(l[0].km); (async () => { for (let n = 0; n < l.length; n++) if (await show(n, mine) || mine !== run) break; })(); button(); } else play(0);
}
