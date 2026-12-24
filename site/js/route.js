// From and To. The road network sits in one file and the search runs here, so nobody is told where you are going.
import { unzip } from './net.js';
import { km, snowAt } from './snow.js';
export const NO = 127;   // steepness not worked out: a bridge, a freeway cut, or too short
const TYPES = { i4: Int32Array, u4: Uint32Array, i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array };
let R = null, wait = null;
export const ready = () => !!R;
export function read(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), G = { names: h.names }; let o = 4 + n;
  for (const [k, t, c] of h.arrays) { G[k] = new TYPES[t](buf, o, c); const b = c * TYPES[t].BYTES_PER_ELEMENT; o += b + (-b & 3); }
  const N = G.nx.length, E = G.a.length, deg = new Uint32Array(N + 1);
  for (let e = 0; e < E; e++) { deg[G.a[e] + 1]++; deg[G.b[e] + 1]++; }
  for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
  G.first = deg; G.next = new Uint32Array(2 * E); const at = deg.slice();
  for (let e = 0; e < E; e++) { G.next[at[G.a[e]]++] = e; G.next[at[G.b[e]]++] = e; }
  G.from = new Uint32Array(E + 1); for (let e = 0; e < E; e++) G.from[e + 1] = G.from[e] + 2 * G.n[e];
  G.lon = i => G.nx[i] / 1e5 - 123; G.lat = i => G.ny[i] / 1e5 + 47;
  return G;
}
// Bridges and winter sun, one entry for each piece of road. Without the file a way still works, it only says less
export const LITTLE = 2;   // hours of possible sun on 21 December: under this a road counts as shaded
export function spots(G, buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), E = G.a.length; if (h.pieces !== E) return;   // made for another road file
  G.bridges = h.bridges; G.br = new Uint16Array(buf, 4 + n, E); G.sun = new Uint8Array(buf, 4 + n + 2 * E, E);
}
export const load = () => wait ||= Promise.all([unzip('data/roads.bin'), unzip('data/spots.bin').catch(() => null)]).then(([b, s]) => { const G = read(b); if (s) spots(G, s); return R = G; }).catch(e => { wait = null; throw e; });
export const line = (G, e, back) => { const o = [[G.lon(G.a[e]), G.lat(G.a[e])]]; for (let k = G.from[e], x = G.nx[G.a[e]], y = G.ny[G.a[e]]; k < G.from[e + 1]; k += 2) { x += G.shape[k]; y += G.shape[k + 1]; o.push([x / 1e5 - 123, y / 1e5 + 47]); } o.push([G.lon(G.b[e]), G.lat(G.b[e])]); return back ? o.reverse() : o; };
// The closest corner of an ordinary street
export function nearest(G, [lon, lat], block) {
  let best = -1, d = Infinity;
  if (block) for (let e = 0; e < G.a.length; e++) if (G.block[e] === block) return G.a[e];
  for (let i = 0; i < G.nx.length; i++) {
    const q = km(lon, lat, G.lon(i), G.lat(i)); if (q >= d) continue;
    for (let k = G.first[i]; k < G.first[i + 1]; k++) if ((G.flag[G.next[k]] & 3) < 2 && G.mph[G.next[k]] > 10) { best = i; d = q; break; }
  }
  return best;
}
const seconds = (G, e) => G.len[e] / 10 / (G.mph[e] * .44704 * ((G.flag[e] & 3) > 1 ? 1 : .85));   // a little under the limit on streets
// On foot: Tobler's walking pace (1993), 5 km an hour on the flat and slower up or steeply down. No freeways or ramps, and nothing with a limit of 50 or more; one-way streets work both ways.
// State streets such as Aurora or Montlake Blvd sit with the highways in the county's file. They count as streets here, but not SR 99 from the tunnel's north end down to the river, or the state roads built as freeways
const pace = s => 6 * Math.exp(-3.5 * Math.abs((s ?? 0) / 100 + .05)) / 3.6;
const BUILT = /^I-|Fwy|Expy|Brg$|^SR (16|18|167|512|518|520|526|599)\b|Rest Area/;
function footways(G) {
  if (G.feet) return G.feet; const not = G.names.map(n => BUILT.test(n) && n !== 'Ballard Brg'), o = new Uint8Array(G.a.length);
  for (let e = 0; e < o.length; e++) { const k = G.flag[e] & 3, n = G.names[G.name[e]], y = G.lat(G.a[e]); o[e] = k !== 3 && G.mph[e] < 50 && !(k === 2 && not[G.name[e]]) && !(k === 2 && n === 'SR 99' && y > 47.54 && y < 47.627) ? 1 : 0; }
  return G.feet = o;
}
const walkSec = (G, e, back) => G.len[e] / 10 / pace(G.slope[e] === NO ? 0 : back ? -G.slope[e] : G.slope[e]);
// A search outward from the start, led toward the end. Going on a one-way street the wrong way is never tried.
export function search(G, s, t, cost, foot) {
  const walkable = foot && footways(G), N = G.nx.length, best = new Float64Array(N).fill(Infinity), by = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [], tx = G.lon(t), ty = G.lat(t);
  const ahead = i => km(G.lon(i), G.lat(i), tx, ty) * 1000 / (foot ? 1.7 : 31.3) * .98;   // 70 mph in a straight line can not be beaten
  const push = (f, i) => { let k = heap.length; heap.push([f, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= f) break; heap[k] = heap[p]; k = p; } heap[k] = [f, i]; };
  const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[k] = heap[c]; k = c; } heap[k] = x; } return top; };
  best[s] = 0; push(ahead(s), s);
  while (heap.length) {
    const i = pop()[1]; if (done[i]) continue; done[i] = 1; if (i === t) break;
    const wait = G.first[i + 1] - G.first[i] > 2 ? 4 : 0;      // a corner takes a few seconds
    for (let k = G.first[i]; k < G.first[i + 1]; k++) {
      const e = G.next[k], back = G.b[e] === i; if (foot ? !walkable[e] : back && G.flag[e] & 4) continue;
      const j = back ? G.a[e] : G.b[e]; if (done[j]) continue;
      const c = best[i] + cost(e, back) + (!foot && (G.flag[e] & 3) < 2 ? wait : 0);
      if (c < best[j]) { best[j] = c; by[j] = e; push(c + ahead(j), j); }
    }
  }
  if (!done[t]) return null;
  const path = []; for (let i = t; i !== s;) { const e = by[i], back = G.a[e] === i; path.push([e, back]); i = back ? G.b[e] : G.a[e]; }
  return path.reverse();
}
const inches = (G, snow, e) => { if (!snow) return null; const a = G.a[e], b = G.b[e]; return snowAt(snow, (G.lon(a) + G.lon(b)) / 2, (G.lat(a) + G.lat(b)) / 2, (G.nz[a] + G.nz[b]) / 2).inches; };
// How much longer a steep piece counts in the gentler route. Nothing under 4%, then growing with the square; more with snow. The same for every car: it used to loosen for
// winter tires, and then the "gentler" way of a better car had steeper hills. Always using the strictest weight cost no time on 120 trips.
export function extra(slope, deep) {
  const s = Math.abs(slope); if (slope === NO || s <= 4) return 0;
  return 1.95 * ((s - 4) / 6) ** 2 * (deep == null ? 1 : .6 + Math.min(deep, 6) / 3);
}
const gap = (p, a, b) => { if (Math.abs(p[0] - a[0]) > .02 && Math.abs(p[0] - b[0]) > .02) return 1; const ax = (a[0] - p[0]) * 75.2, ay = (a[1] - p[1]) * 111.2, dx = (b[0] - a[0]) * 75.2, dy = (b[1] - a[1]) * 111.2, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0; return Math.hypot(ax + t * dx, ay + t * dy); };
export function describe(G, path, snow, spots, foot) {
  const o = { path, steps: [], coords: [], m: 0, sec: 0, steep: 0, steepM: 0, worst: null, deep: null, plowM: 0, streetM: 0, fileM: 0, seaM: 0, crashes: 0, spots: [], fast: [], unknownM: 0, blocks: new Set(), via: [], up: 0, bridges: G.br ? [] : null, shadeM: G.sun ? 0 : null, shade: [] }, len = new Map();
  let start = path.length ? (path[0][1] ? G.b : G.a)[path[0][0]] : 0; o.profile = [[0, G.nz[start]]];
  path.forEach(([e, back], n) => {
    const d = G.len[e] / 10, s = G.slope[e] === NO ? null : back ? -G.slope[e] : G.slope[e], to = back ? G.a[e] : G.b[e], c = line(G, e, back), inch = inches(G, snow, e), kind = G.flag[e] & 3;
    o.steps.push({ s, d, at: o.m, c, inch, name: G.names[G.name[e]], block: G.block[e], z: G.nz[to] }); o.coords.push(...(n ? c.slice(1) : c));
    if (s === null) o.unknownM += d; else { if (Math.abs(s) >= 10) o.steepM += d; if (Math.abs(s) > o.steep || o.worst === null) { o.steep = Math.abs(s); o.worst = n; } }
    const bn = G.br?.[e], last = o.bridges?.at(-1);
    if (bn) { if (last && o.m - last.end < 40) { last.end = o.m + d; if (kind < 2) last.street = true; } else o.bridges.push({ at: o.m, end: o.m + d, name: G.names[G.name[e]], street: kind < 2 }); }
    if (G.sun && G.sun[e] < LITTLE * 4) { o.shadeM += d; const q = o.shade.at(-1); if (q && o.m - q[1] < 1) q[1] = o.m + d; else o.shade.push([o.m, o.m + d]); }
    if (kind > 1) o.fast.push(c);
    if (kind < 2 && G.block[e]) { o.streetM += d; if (G.flag[e] & 16) o.fileM += d; if (G.flag[e] & 32) o.seaM += d; if (G.flag[e] & 8) o.plowM += d; }
    if (inch != null) o.deep = Math.max(o.deep ?? 0, inch); if (G.block[e]) o.blocks.add(G.block[e]);
    o.m += d; if (s > 0) o.up += d * s / 30.48; o.sec += foot ? walkSec(G, e, back) : seconds(G, e) + (n && kind < 2 && G.first[(back ? G.b : G.a)[e] + 1] - G.first[(back ? G.b : G.a)[e]] > 2 ? 4 : 0); o.profile.push([o.m, G.nz[to]]);
    const nm = G.names[G.name[e]].replace(/ (Fwy|Expy)$/, ''); if (nm && !/Ramp|Unnamed/.test(nm)) len.set(nm, (len.get(nm) || 0) + d);
  });
  o.via = [...len].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
  // A crash counts when it touched a block on the way, or for a highway, when it sits within 130 ft of it, either direction
  if (spots) for (const p of spots) if (p[6] === 2 ? o.fast.some(c => c.some((q, i) => i && gap(p, c[i - 1], q) < .04)) : p[5].some(b => o.blocks.has(b))) { o.crashes += p[2]; o.spots.push(p); }
  return o;
}
// A walk of more than 3 miles that is over twice the straight line: a path we do not have may be shorter
const describeFar = (a, b, path, G) => { const m = path.reduce((x, [e]) => x + G.len[e] / 10, 0); return m > 4800 && m > 2100 * km(...a, ...b); };
export async function plan(from, to, { snow, spots, foot } = {}) {
  const G = R || await load(), s = nearest(G, from.at, from.id), t = nearest(G, to.at, to.id);
  if (s === t) return { same: true };
  if (G.part[s] !== G.part[t]) return { apart: true };
  const time = foot ? (e, back) => walkSec(G, e, back) : e => seconds(G, e), quick = search(G, s, t, time, foot); if (!quick) return { apart: true, foot };
  const deep = new Map(), snowOn = e => { if (!deep.has(e)) deep.set(e, inches(G, snow, e)); return deep.get(e); };
  const easy = search(G, s, t, (e, back) => { const sl = G.slope[e] === NO ? NO : back ? -G.slope[e] : G.slope[e]; return time(e, back) * (1 + (Math.abs(sl) > 4 && sl !== NO ? extra(sl, snowOn(e)) : 0)); }, foot);
  const same = quick.length === easy.length && quick.every((x, i) => x[0] === easy[i][0]);
  return { quick: describe(G, quick, snow, spots, foot), easy: describe(G, easy, snow, spots, foot), one: same, foot: !!foot, round: !!foot && describeFar(from.at, to.at, quick, G) };
}
