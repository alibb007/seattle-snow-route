// The storm, played back over the map: snow falls where NOAA's grid says it fell in that hour, reports drop in when they came, three snowmen grow.
import { rateAt, snowAt, inCounty } from './snow.js';
import { icon, pin } from './icons.js';
import { KINDS } from './people.js';
import { long } from './time.js';
import { once } from './net.js';
const $ = s => document.querySelector(s);
const pic = {}, art = k => pic[k] ||= (() => { const c = document.createElement('canvas'), p = pin(KINDS[k].icon, KINDS[k].color, '#fff', 40); c.width = p.width; c.height = p.height; c.getContext('2d').putImageData(p, 0, 0); return c; })();
// How each report arrives: a branch falls over, a closed road drops with a thud, a crash slides in turning, a measuring stick grows out of the ground
const back = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const MOVE = { shut: x => ({ y: -90 * (1 - Math.min(1, x * 2.2)) ** 2, s: x > .45 && x < .6 ? 1.18 : 1 }), branch: x => ({ r: (1 - back(Math.min(1, x * 1.4))) * -1.5 }), mvi: x => ({ x: -70 * (1 - x) ** 3, r: (1 - x) ** 2 * 11 }), wires: x => ({ x: x < .7 ? Math.sin(x * 70) * 5 : 0, s: 1 + (1 - x) * .5 }), depth: x => ({ s: back(Math.min(1, x * 1.6)) }), snow: x => ({ y: -60 * (1 - x), r: (1 - x) * 5 }), road: x => ({ s: back(x) }) };

export const man = (inches, w = 74) => {   // a snowman that grows with the snow
  const h = inches < .2 ? 0 : 20 + 50 * Math.sqrt(Math.min(inches, 20) / 20), a = h * .3, b = h * .22, c = h * .16, y = 104, x = w / 2;
  if (!h) return `<svg viewBox="0 0 ${w} 108" aria-hidden="true"><ellipse cx="${x}" cy="104" rx="10" ry="2.500" class="sm-puddle"/></svg>`;
  return `<svg viewBox="0 0 ${w} 108" aria-hidden="true"><g class="sm"><circle cx="${x}" cy="${y - a}" r="${a}"/><circle cx="${x}" cy="${y - a * 1.8 - b}" r="${b}"/><circle cx="${x}" cy="${y - a * 1.8 - b * 1.8 - c}" r="${c}"/></g><path d="M${x + c * .2} ${y - a * 1.8 - b * 1.8 - c}l${c * 1.3} ${c * .3}l${-c * 1.3} ${c * .3}z" class="sm-nose"/>${h > 30 ? `<path d="M${x - b} ${y - a * 1.8 - b * 1.2}l${-b * 1.2} ${-b}M${x + b} ${y - a * 1.8 - b * 1.2}l${b * 1.2} ${-b}" class="sm-arm"/><path d="M${x - c * 1.2} ${y - a * 1.8 - b * 1.8 - c * 1.7}h${c * 2.4}M${x - c * .7} ${y - a * 1.8 - b * 1.8 - c * 1.8}v${-c}h${c * 1.4}v${c}z" class="sm-hat"/><circle cx="${x - c * .2}" cy="${y - a * 1.8 - b * 1.8 - c * 1.15}" r="${Math.max(.8, c * .14)}" class="sm-eye"/>` : ''}</svg>`;
};
// What is told while it plays: news and records, each with its source and its own time
let beatsOf = null, news = null;
export async function ready(D) {
  news ||= await once('data/news.json').catch(() => ({}));
  const shut = D.people.filter(r => r.kind === 'shut'), depth = D.people.filter(r => r.kind === 'depth' && inCounty(r)), most = depth.reduce((a, r) => !a || r.in > a.in ? r : a, null), N = news[D.id];
  const at = { from: D.from, first: D.first, shut: shut[0]?.t, depth: most?.t, to: D.to }, word = { in: most?.in, place: /renton/i.test(most?.place) ? 'Renton' : most?.place, shut: shut.length };
  const l = N ? N.beats.map(([t, i, h, s, k]) => ({ t: typeof t === 'string' ? at[t] : t, i, h: h.replace(/{(\w+)}/g, (_, w) => word[w]), s, src: N.src[k][0] })) : [{ t: D.from, i: 'snow', h: 'The storm begins', s: 'Snow, reports and closures come in by the hour.', src: 'Public records' }, { t: D.to, i: 'hill', h: 'Now look at your own route', s: '', src: '' }];
  beatsOf = l.filter(x => x.t != null && x.t >= D.from - 1 && x.t <= D.to).sort((a, b) => a.t - b.t); beatsOf.forEach((x, i, l) => { if (i && x.t < l[i - 1].t + 60) x.t = Math.min(D.to, l[i - 1].t + 1800); }); return beatsOf;   // two at the same minute: one after the other
}
let raf = 0, sample = 0, pops = [];
export function stop() { cancelAnimationFrame(raf); raf = 0; pops = []; const c = $('#fx'); c.getContext('2d').clearRect(0, 0, c.width, c.height); }
export function hide() { $('#show').hidden = true; document.body.classList.remove('playing'); }
export function pop(r) { if (pops.length < 60) pops.push({ r, at: performance.now() }); }
// The card keeps its size from the first second to the last: every line has its place, empty or not
export function tell(D, T, done) {
  const el = $('#show'), l = beatsOf || [], n = Math.max(0, l.filter(x => x.t <= T + 1).length - 1), x = l[n];
  if (el.hidden || !el.firstChild) { el.hidden = false; el.innerHTML = `<header><div class="when-now"></div><button class="ib" data-quit aria-label="Back to the map">${icon('x')}</button></header><div class="beat"></div><ol class="pips">${l.map(() => '<li></li>').join('')}</ol><div class="men">${(D.snow.places || []).map(() => '<div><i></i><b></b><span></span></div>').join('')}</div><div class="after"><button class="go" data-quit="route">${icon('route')}Check my route</button></div>`; }
  el.querySelector('.when-now').textContent = long(Math.round(T / 900) * 900);
  (D.snow.places || []).forEach((p, i) => { const d = el.querySelectorAll('.men > div')[i], z = snowAt(D.snow, p.lon, p.lat, p.ft, T).inches, key = z.toFixed(1); if (d.dataset.k === key) return; d.dataset.k = key; d.querySelector('i').innerHTML = man(z); d.querySelector('b').textContent = key + ' in'; d.querySelector('span').textContent = p.name; });
  el.classList.toggle('done', !!done);
  const b = el.querySelector('.beat'); if (!x || b.dataset.k === String(n)) return;
  b.dataset.k = n; b.innerHTML = `<i>${icon(x.i, 30)}</i><div><h2>${x.h}</h2><p>${x.s}</p><small>${x.src}</small></div>`; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
  el.querySelectorAll('.pips li').forEach((p, k) => { p.classList.toggle('on', k <= n); });
}
export function start(map, D, time, dark) {
  const c = $('#fx'), g = c.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), box = map.getContainer().getBoundingClientRect(), W = c.width = box.width * k, H = c.height = box.height * k, NX = 14, NY = 9, rate = new Float32Array(NX * NY); let last = performance.now(); sample = 0;
  const n = Math.round(Math.min(620, box.width * box.height / 2100)), bits = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .5 + Math.random(), p: Math.random() * 7, u: Math.random() }));
  const step = t => {
    raf = requestAnimationFrame(step); const dt = Math.min(.05, (t - last) / 1000); last = t; g.clearRect(0, 0, W, H);
    if (t - sample > 200) { sample = t; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = map.unproject([(i + .5) / NX * box.width, (j + .5) / NY * box.height]); rate[j * NX + i] = q.lng < -122.62 || q.lng > -120.98 || q.lat < 47 || q.lat > 47.9 ? 0 : rateAt(D.snow, q.lng, q.lat, time()); } }
    g.fillStyle = dark() ? '#ffffff' : '#ffffff'; g.strokeStyle = dark() ? '#0b2239' : '#2b5f8a'; g.lineWidth = k * .8;
    for (const f of bits) {
      f.y += dt * 95 * f.z * k; f.x += Math.sin(t / 700 + f.p) * dt * 26 * k; if (f.y > H) { f.y = -6; f.x = Math.random() * W; }
      const here = rate[Math.min(NY - 1, Math.max(0, Math.floor(f.y / H * NY))) * NX + Math.min(NX - 1, Math.max(0, Math.floor(f.x / W * NX)))]; if (here < .03 || f.u > here * 2.6 + .12) continue;
      g.beginPath(); g.arc(f.x, f.y, f.z * 2.6 * k, 0, 7); g.fill(); g.stroke();
    }
    pops = pops.filter(p => t - p.at < 1500);
    for (const p of pops) {
      const a = (t - p.at) / 1000; if (a < 0) continue; const x = Math.min(1, a / .95), q = map.project([p.r.lon, p.r.lat]), m = MOVE[p.r.kind]?.(x) || {}, s = 40 * k * (m.s ?? 1), fade = a > 1.2 ? 1 - (a - 1.2) / .3 : 1; g.globalAlpha = fade;
      if (x > .4) { g.beginPath(); g.arc(q.x * k, q.y * k, (20 + (x - .4) * 42) * k, 0, 7); g.lineWidth = 3 * k; g.strokeStyle = KINDS[p.r.kind].color; g.globalAlpha = fade * (1 - (x - .4) / .6) + .001; g.stroke(); g.globalAlpha = fade; g.lineWidth = k * .8; }
      g.save(); g.translate((q.x + (m.x || 0)) * k, (q.y + (m.y || 0)) * k); g.rotate(m.r || 0); g.drawImage(art(p.r.kind), -s / 2, -s / 2, s, s); g.restore();
    }
    g.globalAlpha = 1;
  };
  cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
}
