import { once } from './net.js';
import { km } from './snow.js';
const D = 'data/search/';
const WORDS = { street: 'st', avenue: 'ave', av: 'ave', road: 'rd', drive: 'dr', boulevard: 'blvd', place: 'pl', court: 'ct', lane: 'ln', parkway: 'pkwy', highway: 'hwy', terrace: 'ter', circle: 'cir', north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th', eighth: '8th', ninth: '9th', tenth: '10th' };
export const tokens = s => s.toLowerCase().replace(/[.,']/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(w => WORDS[w] || w);
export const shard = n => (n.replace(/^(N|S|E|W|NE|NW|SE|SW)\s+(?=\S)/, '').toLowerCase() + '__').slice(0, 2).replace(/[^a-z0-9]/g, '_');
let N, PL;
export async function load() {
  if (N) return;
  const [a, b] = await Promise.all([once(D + 'names.json'), once(D + 'places.json')]);
  PL = b.map(p => ({ p, w: tokens(p[0]) }));
  N = { cities: a.cities, rows: a.streets.map(([n, c]) => ({ n, c, w: tokens(n) })) };
}
export const cityName = c => c === 1 ? 'King County' : N ? N.cities[c] : '';
// Every typed word must start a word of the name; whole words, words in order and short names come first
function score(q, w) {
  let s = 0, last = -1;
  for (const t of q) {
    let i = w.indexOf(t), whole = i >= 0;
    if (!whole) i = w.findIndex(x => x.startsWith(t));
    if (i < 0) return 0;
    s += whole ? 3 : 1; if (i > last) s += .5; last = i;
  }
  return s + 1 / w.length + (w.length === q.length ? 1 : 0);
}
const streets = q => { const o = []; for (const r of N.rows) { const s = score(q, r.w); if (s) o.push([s + (r.c === 0 ? .3 : 0), r]); } return o.sort((a, b) => b[0] - a[0]).map(x => x[1]); };
export async function blocksOf(r) { return (await once(`${D}s_${shard(r.n)}.json`))[`${r.n}|${r.c}`] || []; }

export async function suggest(text) {
  await load();
  const cross = text.split(/\s*(?:&|\/|\band\b|\bat\b|@)\s*/i).filter(Boolean);
  if (cross.length === 2) { const c = await crossing(cross); if (c.length) return c; }
  let t = tokens(text), num = null;
  if (t.length > 1 && /^\d+$/.test(t[0])) { num = +t[0]; t = t.slice(1); }
  if (!t.length) return [];
  const spoken = tokens(text);
  // "4000 sw holden st, seattle, wa 98136": the city, state and zip at the end are only a hint
  if (t.length > 1) t = t.filter(w => !/^(wa|\d{5})$/.test(w));
  let city = null;
  N.cities.forEach((c, i) => { const w = tokens(c); if (i !== 1 && t.length > w.length && (city === null || w.length > tokens(N.cities[city]).length) && t.slice(-w.length).join() === w.join()) city = i; });
  if (city !== null) { const st = t.slice(0, -tokens(N.cities[city]).length); if (streets(st).some(r => r.c === city)) t = st; else city = null; }
  let st = streets(t); if (city !== null) st = st.filter(r => r.c === city);
  const out = st.slice(0, 7).map(r => ({ kind: 'street', name: (num ? num + ' ' : '') + r.n, sub: cityName(r.c), r, num }));
  if (num === null) {
    const pl = PL.map(x => [Math.max(score(t, x.w), score(spoken, x.w)) + (x.p[3] ? .6 : 0), x]).filter(x => x[0] > .9).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, x]) => ({ kind: 'place', name: x.p[0], sub: ['Place', 'Seattle neighborhood', 'City'][x.p[3]], at: [x.p[1], x.p[2]], big: x.p[3] }));
    const whole = pl.filter(p => [t, spoken].some(q => tokens(p.name).join(' ').startsWith(q.join(' '))));
    return [...whole.slice(0, 3), ...out.slice(0, 5), ...pl.filter(p => !whole.includes(p)).slice(0, 2)].slice(0, 8);
  }
  return out;
}
async function crossing([a, b]) {
  const A = streets(tokens(a)).slice(0, 10), B = streets(tokens(b)).slice(0, 10), out = [];
  const load1 = l => Promise.all(l.map(async r => [r, await blocksOf(r).catch(() => [])]));
  const [ga, gb] = await Promise.all([load1(A), load1(B)]);
  for (const [ra, x] of ga) for (const [rb, y] of gb) {
    if (ra.n === rb.n) continue;
    let best = null;
    for (const p of x) for (const q of y) { const d = km(p[1], p[2], q[1], q[2]); if (d < .16 && (!best || d < best[0])) best = [d, p, q]; }
    if (best) out.push({ kind: 'cross', name: `${ra.n} and ${rb.n}`, sub: cityName(ra.c), at: [(best[1][1] + best[2][1]) / 2, (best[1][2] + best[2][2]) / 2], id: best[1][3] });
  }
  return out.slice(0, 8);
}
// Which block a suggestion means: the block with that house number, else the middle of the street
export async function find(h) {
  if (h.at) return { at: h.at, id: h.id, zoom: h.kind === 'cross' ? 16 : h.big === 2 ? 12.5 : h.big === 1 ? 14.2 : 16 };
  const b = await blocksOf(h.r);
  if (!b.length) return null;
  if (!h.num) { const m = b[Math.floor(b.length / 2)]; return { at: [m[1], m[2]], id: m[3], zoom: 15, all: b }; }
  let best = b[0];
  const off = x => x[0] ? (h.num >= x[0] ? h.num - x[0] : (x[0] - h.num) * 1.5) : 1e6;
  for (const x of b) if (off(x) < off(best)) best = x;
  return { at: [best[1], best[2]], id: best[3], zoom: 15.8, exact: off(best) < 100 };
}
