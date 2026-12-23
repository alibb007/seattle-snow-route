import { once } from './net.js';
import { km } from './snow.js';
const D = 'data/search/';
const WORDS = { street: 'st', avenue: 'ave', av: 'ave', road: 'rd', drive: 'dr', boulevard: 'blvd', place: 'pl', court: 'ct', lane: 'ln', parkway: 'pkwy', highway: 'hwy', terrace: 'ter', circle: 'cir', north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th', eighth: '8th', ninth: '9th', tenth: '10th' };
// "155pl", "155th plse", "ne35th": words typed without the space between them
const T = 'street|st|avenue|ave|av|place|pl|court|ct|drive|dr|road|rd|lane|ln|way|blvd|ter|cir', DD = 'ne|nw|se|sw|n|s|e|w', last = n => /1[123]$/.test(n) ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
const apartWords = s => s.toLowerCase().replace(new RegExp(`\\b(${DD})(\\d+(?:st|nd|rd|th)?)(?=\\b|${T})`, 'g'), '$1 $2').replace(new RegExp(`\\b(\\d+)(st|nd|rd|th)?(${T})(${DD})?\\b`, 'g'), (all, n, o, t, d) => !o && t === last(n) && !d ? all : `${n}${last(n)} ${t} ${d || ''}`).replace(new RegExp(`\\b(${T})(ne|nw|se|sw)\\b`, 'g'), '$1 $2').replace(new RegExp(`\\b(\\d+) (${T})\\b`, 'g'), (_, n, t) => `${n}${last(n)} ${t}`);
export const tokens = s => apartWords(s).replace(/[.,'’]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(w => WORDS[w] || w).join(' ').replace(/\b(martin luther king( jr)?|martin l king( jr)?|m l king( jr)?|mlk( jr)?)\b/, 'mlk').split(' ').filter(Boolean);
export const shard = n => (n.replace(/^(N|S|E|W|NE|NW|SE|SW)\s+(?=\S)/, '').toLowerCase() + '__').slice(0, 2).replace(/[^a-z0-9]/g, '_');
const DIR = new Set(['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']), TYPE = new Set(['st', 'ave', 'rd', 'dr', 'blvd', 'pl', 'ct', 'ln', 'pkwy', 'hwy', 'ter', 'cir', 'way', 'trl', 'loop']);
// Short names people type, and places that are in no public list we read
const KNOWN = { uw: 'University of Washington', udub: 'University of Washington', seatac: 'Sea-Tac Airport', airport: 'Sea-Tac Airport', 'seatac airport': 'Sea-Tac Airport', 'sea tac airport': 'Sea-Tac Airport', 'sea tac': 'Sea-Tac Airport', downtown: 'Downtown Seattle', 'the summit': 'Snoqualmie Pass', 'the pass': 'Snoqualmie Pass', 'summit at snoqualmie': 'Snoqualmie Pass' };
const nick = text => KNOWN[tokens(text).join(' ')] || KNOWN[text.trim().toLowerCase()];
let N, PL, A;
// Every house number the county has, by street. The list of streets comes with the first number typed
const numbered = async () => A ||= (await once(D + 'a_names.json')).map(([n, c, lo, hi]) => ({ n, c, lo, hi, w: tokens(n), a: 1 }));
async function housesOf(r) {
  const o = [], l = (await once(`${D}a_${shard(r.n)}.json`))[`${r.n}|${r.c}`] || [];
  for (let i = 0, k = 0, x = 0, y = 0; i < l.length; i += 3) o.push([k += l[i], (x += l[i + 1]) / 1e5, (y += l[i + 2]) / 1e5]);
  return o;
}
export async function load() {
  if (N) return;
  const [a, b] = await Promise.all([once(D + 'names.json'), once(D + 'places.json')]);
  PL = b.map(p => ({ p, w: tokens(p[0]) }));
  N = { cities: a.cities, cityWords: a.cities.map(tokens), zips: a.zips || {}, rows: a.streets.map(([n, c, lo, hi, x, y]) => ({ n, c, lo, hi, x, y, w: tokens(n) })) };
}
export const cityName = c => c === 1 ? 'King County' : N ? N.cities[c] : '';
// Letters to change to get from one word to another, up to 3
function apart(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp = [];
  for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) { r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], pp[j - 2] + 1); } pp = p; p = r; }
  return p[b.length];
}
// Every typed word must start a word of the name; whole words, words in order and short names come first. "loose" also takes a word one or two letters off
function score(q, w, loose) {
  let s = 0, last = -1;
  for (const t of q) {
    let i = w.indexOf(t), v = 3;
    if (i < 0) { i = w.findIndex(x => x.startsWith(t)); v = 1; }
    if (i < 0 && loose && t.length > 3 && !/\d/.test(t)) { let best = t.length > 7 ? 3 : 2; w.forEach((x, k) => { const d = Math.min(apart(t, x), x.length > t.length ? apart(t, x.slice(0, t.length)) + .5 : 9); if (d < best) { best = d; i = k; } }); v = .8; }
    if (i < 0) return 0;
    s += v; if (i > last) s += .5; last = i;
  }
  return s + 1 / w.length + (w.length === q.length ? 1 : 0);
}
const rank = (q, loose, all = N.rows) => { const o = []; for (const r of all) { const s = score(q, r.w, loose); if (s) o.push([s + (r.c === 0 ? .3 : 0), r]); } return o.sort((a, b) => b[0] - a[0]); };
const streets = q => { let o = rank(q); if (!o.length) o = rank(q, true); return o.map(x => x[1]); };
export async function blocksOf(r) { return (await once(`${D}s_${shard(r.n)}.json`))[`${r.n}|${r.c}`] || []; }

// "14511 NE 35th St Apt 4, Bellevue, WA 98007" in parts: number, street words, city, zip
function parts(text) {
  let t = tokens(text.replace(/(^|[\s,])(#|(?:apt|apartment|unit|suite|ste|bldg|building|room|rm|floor|fl)\b\.?)\s*#?\s*[\w-]*/gi, ' ').replace(/\b(washington|wa)\b(?=[\s,]*(\d{5}(-\d{4})?)?[\s,]*(usa|us|united states)?\s*$)/i, ' ').replace(/,?\s*(usa|united states)\s*$/i, '').replace(/(\d{5})-\d{4}\s*$/, '$1')), num = null, zip = null, city = null;
  if (t.length > 1 && /^\d+[a-z]?$/.test(t[0]) && !/^\d{5}$/.test(t.at(-1) === t[0] ? t[0] : '')) { num = parseInt(t[0], 10); t = t.slice(1); }
  if (N.zips[t.at(-1)]) zip = t.pop();
  N.cityWords.forEach((w, i) => { if (i !== 1 && t.length > w.length && (city === null || w.length > N.cityWords[city].length) && t.slice(-w.length).join() === w.join()) city = i; });
  const all = t; if (city !== null) t = t.slice(0, -N.cityWords[city].length);
  return { t, all, num, zip, city };
}
const middle = {};
const cityAt = c => middle[c] ||= PL.find(x => x.p[3] === 2 && x.p[0] === N.cities[c])?.p.slice(1, 3);

export async function suggest(text) {
  await load();
  const cross = nick(text) ? [] : text.split(/\s*(?:&|\/|\band\b|\bat\b|@)\s*/i).filter(Boolean);
  if (cross.length === 2) { const c = await crossing(cross); if (c.length) return c; }
  const only = text.trim().match(/^\d{5}$/)?.[0]; if (only && N.zips[only]) return [{ kind: 'place', name: only, sub: 'Zip code', at: N.zips[only], big: 1 }];
  const q = parts(text); if (!q.t.length) return [];
  let l = await (q.num === null ? names(q, text) : numbers(q));
  // "Ravensdale", "Bellvue": a town we do not know by that name. Leave the last words out, one at a time
  for (let cut = 1; !l.length && cut <= 2 && q.t.length - cut >= (q.num === null ? 1 : 2); cut++) { const t = q.t.slice(0, -cut), k = { ...q, t, all: t }; l = await (q.num === null ? names(k, t.join(' ')) : numbers(k)); }
  if (!l.length && q.num !== null) l = await names({ ...q, t: tokens(text), all: tokens(text) }, text);   // "520 Bridge": the number belongs to the name
  if (!l.length && q.num !== null) l = await names(q, q.t.join(' '));
  if (!l.length && TYPE.has(q.t.at(-1)) && q.t.length > 1) { const t = q.t.slice(0, -1); l = await names({ ...q, t, all: t }, t.join(' ')); }
  return l;
}
// A house number picks the street: the ones that have that number come first, whatever city they are in
async function numbers({ t, all, num, zip, city }) {
  const near = zip ? N.zips[zip] : city !== null ? cityAt(city) : null, tries = [t], own = await numbered();
  if (all.length !== t.length) tries.push(all);
  if (t.some(w => DIR.has(w)) && t.length > 1) tries.push(t.filter(w => !DIR.has(w)));
  if (t.length > 1 && TYPE.has(t.at(-1))) tries.push(t.slice(0, -1).filter(w => !DIR.has(w) || t.length < 3));
  const got = new Map();
  for (const loose of [false, true]) for (const [k, words] of tries.entries()) {
    if (!words.length || [...got.values()].some(x => x.off === 0) || (loose && got.size)) continue;
    const l = rank(words, loose, own).filter(([, r]) => num >= r.lo - 100 && num <= r.hi + 100).slice(0, 40), houses = await Promise.all(l.map(x => housesOf(x[1]).catch(() => [])));
    l.forEach(([s, r], i) => {
      let b = null; for (const y of houses[i]) if (!b || Math.abs(y[0] - num) < Math.abs(b[0] - num)) b = y;
      const off = b ? Math.abs(b[0] - num) : 1e9, far = near && b ? km(b[1], b[2], ...near) : 0; if (off > 100) return;
      const x = { r, b, off, k, v: s - (off ? 2 + off / 25 : 0) - Math.min(6, far / 4) + (city !== null && r.c === city ? 1 : 0) - k * 2 - (loose ? 2 : 0) }, key = r.n + r.c;
      if (!got.has(key) || got.get(key).v < x.v) got.set(key, x);
    });
  }
  const out = [...got.values()].sort((a, b) => b.v - a.v), real = out.filter(x => !x.off), same = out.filter(x => x.off && x.k === 0);
  return (real.length ? [...real.slice(0, 5), ...same.slice(0, 2)].sort((a, b) => b.v - a.v) : out).slice(0, 6).map(x => ({ kind: 'house', name: `${x.b[0]} ${x.r.n}`, sub: (x.off ? `Closest to ${num}, ` : '') + cityName(x.r.c), at: [x.b[1], x.b[2]], num, exact: !x.off }));
}
function names({ t, all, zip, city }, text) {
  const spoken = tokens(text), known = nick(text);
  let st = streets(t); if (city !== null && st.some(r => r.c === city)) st = st.filter(r => r.c === city); else if (all.length !== t.length) st = streets(all);
  if (zip) { const z = N.zips[zip]; st = st.slice(0, 40).sort((a, b) => km(a.x, a.y, ...z) - km(b.x, b.y, ...z)); }
  const out = st.slice(0, 7).map(r => ({ kind: 'street', name: r.n, sub: cityName(r.c), r }));
  const place = loose => PL.map(x => [Math.max(score(all, x.w, loose), score(spoken, x.w, loose)) + (x.p[3] ? .6 : 0) + (x.p[0] === known ? 9 : 0), x]).filter(x => x[0] > .9).sort((a, b) => b[0] - a[0]);
  let pl = place(); if (known && !pl.some(x => x[1].p[0] === known)) { const x = PL.find(x => x.p[0] === known); if (x) pl.unshift([9, x]); } if (!pl.length) pl = place(true);
  pl = pl.slice(0, 5).map(([, x]) => ({ kind: 'place', name: x.p[0], sub: ['Place', 'Seattle neighborhood', 'City'][x.p[3]], at: [x.p[1], x.p[2]], big: x.p[3] }));
  const whole = pl.filter(p => p.name === known || [all, spoken].some(q => tokens(p.name).join(' ').startsWith(q.join(' '))));
  return [...whole.slice(0, 3), ...out.slice(0, 5), ...pl.filter(p => !whole.includes(p)).slice(0, 3)].slice(0, 8);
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
  if (h.kind === 'house') return { at: h.at, zoom: 15, exact: h.exact };
  if (h.at) return { at: h.at, id: h.id, zoom: h.kind === 'cross' ? 16 : h.big === 2 ? 12.5 : h.big === 1 ? 14.2 : 16 };
  const b = await blocksOf(h.r);
  if (!b.length) return null;
  const m = b[Math.floor(b.length / 2)]; return { at: [m[1], m[2]], id: m[3], zoom: 15 };
}
