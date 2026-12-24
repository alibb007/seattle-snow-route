// node tools/test_site.mjs      Checks the page's sums, files and words. No network, no browser.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), site = path.join(root, 'site'); process.chdir(site);
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')); let bad = 0;
const ok = (name, pass, more = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${more ? '  ' + more : ''}`); if (!pass) bad++; };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
globalThis.fetch = async u => ({ ok: true, json: async () => J(u) });

// 1. snow: the page and Python give the same answer
const { snowAt, shareAt, rateAt, fit } = await import(path.join(site, 'js/snow.js'));
const pts = Array.from({ length: 300 }, (_, i) => [-122.45 + (i * 37 % 100) / 120, 47.2 + (i * 53 % 100) / 170, (i * 71 % 1700)]);
for (const s of J('data/storms/list.json')) {
  const m = J(`data/storms/${s.id}/snow.json`);
  const py = `import sys,json;sys.path.insert(0,${JSON.stringify(path.join(root, 'tools'))});import numpy as np,snow;m=json.load(open('data/storms/${s.id}/snow.json'));r=np.array([[x['lon'],x['lat'],x['in'],x['ft']] for x in m['reports']],float);p=np.array(json.loads(sys.stdin.read()));e=snow.estimate(p[:,0],p[:,1],p[:,2],r,(m['a'],m['b']),grid=m.get('grid'));print(json.dumps({'e':[None if v!=v else float(v) for v in e],'c':[float(v) for v in snow.fit(r)]}))`;
  try {
    const o = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c', py], { input: JSON.stringify(pts), timeout: 60000, killSignal: 'SIGKILL' })), js = pts.map(p => snowAt(m, ...p).inches);
    const worst = Math.max(...o.e.map((v, i) => v === null || js[i] === null ? (v === js[i] ? 0 : 9) : Math.abs(v - js[i]))), c = fit(m.reports);
    ok(`snow sums agree with Python, storm ${s.id}`, worst < 1e-6 && Math.abs(c.a - o.c[0]) + Math.abs(c.b - o.c[1]) < 1e-6, `worst difference ${worst.toExponential(1)} in over ${pts.length} places, ${js.filter(v => v === null).length} with no estimate`);
    if (m.grid) {
      const t0 = m.grid.t[0], t1 = m.grid.t.at(-1), ts = Array.from({ length: 30 }, (_, i) => t0 + i / 29 * (t1 - t0)); ok('snow only ever adds up, from nothing to the whole', pts.slice(0, 60).every(([x, y]) => { const f = ts.map(t => shareAt(m, x, y, t)); return f[0] < 1e-6 && Math.abs(f.at(-1) - 1) < 1e-6 && f.every((v, i) => !i || v >= f[i - 1] - 1e-5); }));
      const sea = p => snowAt(m, -122.31, 47.45, 370, p).inches; ok('no snow at Sea-Tac before the airport saw it, snow after', sea(m.first - 600) < .15 && sea(m.first + 4 * 3600) > .1, `${sea(m.first - 600).toFixed(2)} in, then ${sea(m.first + 4 * 3600).toFixed(2)} in`);
      const pass = snowAt(m, -121.413, 47.424, 3022); ok('mountains: an estimate, from NOAA, more than the city', pass.noaa && pass.inches > 5 * snowAt(m, -122.335, 47.608, 128).inches, `${pass.inches.toFixed(1)} in at Snoqualmie Pass`);
    }
  } catch (e) { ok('snow sums agree with Python (needs numpy, set PYTHON=)', false, String(e.message).slice(0, 120)); }
}
// 2. time: Seattle time, both ways, summer and winter
const T = await import(path.join(site, 'js/time.js'));
ok('times', T.stamp(1797867000).replace(/\u00a0/g, ' ') === '21 Dec, 7:30 AM' && T.fromLocal('2026-12-21T07:30:00.000') === 1797867000 && T.fromLocal('2026-07-01T12:00:00') === Date.parse('2026-07-01T19:00:00Z') / 1000, T.stamp(1797867000));
// 3. files: every tile in the list exists, no copies, no big file, block numbers agree
const files = walk('.'), tiles = J('data/tiles/have.json'), size = f => fs.statSync(f).size;
ok('tile list = tile files', tiles.length === files.filter(f => /tiles.*\.bin$/.test(f)).length && tiles.every(t => fs.existsSync(`data/tiles/${t}.bin`)), tiles.length + ' tiles');
ok('no "name 2.ext" copies', !files.some(f => / \d+\./.test(f)));
ok('sizes', files.every(f => size(f) < (f.endsWith('roads.bin') ? 4.5e6 : 1.2e6)), `${(files.reduce((a, f) => a + size(f), 0) / 1e6).toFixed(1)} MB in ${files.length} files, biggest ${files.sort((a, b) => size(b) - size(a))[0]}`);
const text = zlib.gunzipSync(fs.readFileSync(`data/tiles/${tiles.find(t => t.startsWith('12/656/'))}.bin`)).toString('latin1'); ok('tiles unzip and hold streets', text.includes('blocks'));
const ids = new Set(); for (const f of files.filter(f => /search\/s_/.test(f))) for (const v of Object.values(J(f))) for (const b of v) ids.add(b[3]);
const total = J('data/build.json').blocks; for (const s of J('data/storms/list.json')) { const p = J(`data/storms/${s.id}/plows.json`); ok(`plow records point at real blocks, storm ${s.id}`, Object.values(p).flat().every(r => r[0] >= 1 && r[0] <= total)); }
ok('search blocks', [...ids].every(i => i >= 1 && i <= total), ids.size + ' of ' + total);
// 4. search finds what people type
const S = await import(path.join(site, 'js/search.js'));
for (const [q, want] of [['2400 sw barton st', 'SW Barton St'], ['35th and holden', '35th Ave SW and SW Holden St'], ['Queen Anne Avenue North', 'Queen Anne Ave N'], ['16700 ne 80th st redmond', 'NE 80th St'], ['ballard', 'Ballard'], ['Highland park way', 'Highland Park Way SW'], ['4000 ne 45th st, seattle, wa 98105', 'NE 45th St'], ['kent', 'Kent'], ['kent kangley rd', 'Kent-Kangley Rd'], ['148th ave ne, bellevue', '148th Ave NE'], ['seattle', 'Seattle'], ['1st ave s seattle', '1st Ave S']]) {
  const h = await S.suggest(q); ok(`search "${q}"`, h.slice(0, 3).some(x => x.name.includes(want)), h.slice(0, 3).map(x => `${x.name} (${x.sub})`).join(' | '));
}
for (const [q, name, city] of [['6081 155pl se', '6081 155th Pl SE', 'Bellevue'], ['6081 155th', '6081 155th Pl SE', 'Bellevue'], ['14511 NE 35th St', '14511 NE 35th St', 'Bellevue'], ['14511 ne35st', '14511 NE 35th St', 'Bellevue'], ['14511 ne 35th st bellvue', '14511 NE 35th St', 'Bellevue'], ['6083 155th pl se', '6081 155th Pl SE', 'Bellevue']]) {
  const [h] = await S.suggest(q), f = h && await S.find(h); ok(`address "${q}"`, h?.name === name && h.sub.includes(city) && Math.abs(f.at[0] + 122.14) < .05, `${h?.name} (${h?.sub})`);
}
{ const N = Object.values(J('data/news.json'))[0]; ok('storm story: every step has a time, words and a source', N.beats.every(b => b.length === 5 && b[2] && N.src[b[4]]) && Object.values(N.src).every(s => /^https:/.test(s[1])), `${N.beats.length} steps, ${Object.keys(N.src).length} sources`); }
{ const c = J('data/cameras.json'); ok('cameras: one address each, all in the box', new Set(c.map(x => x[3])).size === c.length && c.every(x => x[1] > -122.6 && x[1] < -121 && x[2] > 47 && x[2] < 47.9 && /^https:/.test(x[3])), `${c.length} cameras`); }
for (const q of ['the pass', 'summit at snoqualmie', 'snoqualmie pass']) ok(`search "${q}"`, (await S.suggest(q))[0]?.name === 'Snoqualmie Pass');
ok('search with nothing to find', (await S.suggest('zzqx blorp')).length === 0);
// 4b. routes: one-way streets, no wrong joins, the numbers equal the map's
const Rt = await import(path.join(site, 'js/route.js')), raw = zlib.gunzipSync(fs.readFileSync('data/roads.bin')), G = Rt.read(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
globalThis.fetch = async u => u.endsWith('.bin') ? { ok: true, body: new Blob([fs.readFileSync(u)]).stream() } : { ok: true, json: async () => J(u) };
const place = async q => { const h = (await S.suggest(q))[0]; return { ...(await S.find(h)), name: h.name }; }, snowy = J('data/storms/list.json')[0].id, opt = { snow: J(`data/storms/${snowy}/snow.json`), spots: J('data/crashes.json').spots };
const trips = [['400 broad st seattle', 'ballard'], ['queen anne ave n and w galer st', 'downtown seattle'], ['ballard', '15670 ne 85th st redmond'], ['west seattle', 'capitol hill'], ['north bend', 'seattle'], ['kent', 'enumclaw'], ['sea-tac airport', 'university of washington'], ['highland park way sw', 'west seattle']];
let wrong = 0, gaps = 0, worse = 0, slow = 0, off = 0; const told = [];
for (const [a, b] of trips) {
  const t0 = performance.now(), p = await Rt.plan(await place(a), await place(b), opt); slow = Math.max(slow, performance.now() - t0);
  for (const k of ['quick', 'easy']) { const R = p[k]; let at = null;
    for (const [e, back] of R.path) { if (back && G.flag[e] & 4) wrong++; const s = back ? G.b[e] : G.a[e]; if (at !== null && at !== s) gaps++; at = back ? G.a[e] : G.b[e]; }
    off = Math.max(off, Math.abs(R.steps.reduce((x, s) => x + s.d, 0) - R.m)); }
  const pain = R => R.steps.reduce((x, s) => x + (s.s === null ? 0 : s.d * Rt.extra(s.s, s.inch)), 0); if (pain(p.easy) > pain(p.quick) + 1e-6 || p.easy.sec < p.quick.sec - 30) worse++;
  told.push(`${a} to ${b} ${(p.quick.m / 1609.344).toFixed(1)} mi ${Math.round(p.quick.sec / 60)} min, ${p.quick.steep}% or ${p.easy.steep}%`);
}
ok('routes: never the wrong way on a one-way street, no gaps', !wrong && !gaps && off < 1, `${trips.length * 6} routes, slowest search ${slow.toFixed(0)} ms`);
ok('routes: the gentler one has less steepness and the quickest is quicker', !worse, told.join(' | '));
{ const { rate } = await import(path.join(site, 'js/level.js')), q = await place('capitol hill'), d = await place('queen anne'), p = await Rt.plan(q, d, opt); ok('routes: the gentler way never has a higher slip level', rate(p.easy).n <= rate(p.quick).n && rate(p.easy).n < 2, `${p.easy.steep}% against ${p.quick.steep}%`); }
{ const by = {}; for (const f of ['s_qu', 's_ga', 's_pi', 's_1s', 's_8t']) for (const v of Object.values(J(`data/search/${f}.json`))) for (const b of v) by[b[3]] = b; let n = 0, far = 0; const h = x => x * Math.PI / 180; for (let e = 0; e < G.a.length; e++) { const b = by[G.block[e]]; if (!b) continue; n++; const m = Rt.line(G, e)[0], d = Math.hypot((m[0] - b[1]) * 75.2, (m[1] - b[2]) * 111.2); if (d > .45) far++; } ok('routes: each piece is tied to a block right beside it', n > 1000 && far / n < .002, `${far} of ${n} over 450 m`); }
{ const far = (await Rt.plan(await place('kent'), await place('enumclaw'), opt)).quick, sea = (await Rt.plan(await place('ballard'), await place('west seattle'), opt)).quick; ok('routes: no file means no plow share, crash records reach the whole county', far.crashes > 0 && far.fileM < far.streetM && sea.seaM > .95 * sea.streetM && sea.fileM >= sea.plowM, `Kent to Enumclaw: ${Math.round((far.streetM - far.fileM) / 1609)} mi of ${Math.round(far.streetM / 1609)} with no route file`); }
ok('routes: Vashon needs a ferry', (await Rt.plan(await place('vashon'), await place('downtown seattle'), opt)).apart === true);
{ let bad = 0, n = 0, pain = 0, told = []; for (const [a, b] of [['queen anne', 'downtown seattle'], ['ballard', 'fremont'], ['kirkland', 'redmond'], ['university of washington', 'montlake']]) { const p = await Rt.plan(await place(a), await place(b), { ...opt, foot: true }); for (const k of ['quick', 'easy']) for (const [e] of p[k].path) { n++; if ((G.flag[e] & 3) === 3 || G.mph[e] >= 50 || /^I-|Fwy|Expy/.test(G.names[G.name[e]])) bad++; } if (p.easy.steep > p.quick.steep || p.quick.m / p.quick.sec > 1.7) pain++; told.push(`${a} to ${b} ${Math.round(p.quick.sec / 60)} min, ${p.quick.steep}% or ${p.easy.steep}%`); }
  ok('walking: no freeway, ramp or 50 mph road, never faster than a walk, gentler is gentler', !bad && !pain && n > 100, told.join(' | '));
  const lake = await Rt.plan(await place('leschi'), await place('mercer island'), { ...opt, foot: true }), drive = await Rt.plan(await place('leschi'), await place('mercer island'), opt); ok('walking: no way over the lake that we know, the drive still works', lake.apart && lake.foot && drive.quick.m > 1000); }
{ const M = J('data/metro.json'), B = await import(path.join(site, 'js/bus.js')), l = B.near(M, [-122.337, 47.611]), none = B.html(M, [['', [-121.5, 47.4]]], null); ok('buses: every stop names real routes, ten at most, and a place with none says so', M.stops.every(s => s[2].length && s[2].every(i => M.routes[i])) && M.routes.every(r => r[2] >= 0 && r[2] <= 3 && /^([\w-]+\.\w+)?$/.test(r[4])) && /Metro says now: 2 &lt;b&gt;/.test(B.html(M, [['', [-122.337, 47.611]]], { at: 1798000000, metro: ['2 <b>'] })) && l.length === 10 && l.more > 5 && /No Metro stop/.test(none), `${M.routes.length} routes, ${M.stops.length} stops`); }
{ const X = await import(path.join(site, 'js/wet.js')), t = Date.now() / 1000, iso = s => new Date(s * 1000).toISOString(), g = (lid, c, f, at = t) => ({ lid, longitude: -122.2, latitude: 47.48, status: { observed: { primary: 1.2, primaryUnit: 'kcfs', floodCategory: c, validTime: iso(at) }, forecast: { floodCategory: f, validTime: iso(t + 9e4) } } });
  const r = X.rivers({ gauges: [g('RNTW1', 'minor', 'major'), g('AUBW1', 'no_flooding', 'action'), g('ISSW1', 'major', 'no_flooding', t - 9e4), g('ZZZZ1', 'major', 'major')] }), a = X.air({ data: [{ station: 'SEA', lon: -122.3, lat: 47.45, utc_valid: iso(t - 600), vsby: .25, phour: .1, pday: .5, tmpf: 40, wxcodes: '-RA FG' }, { station: 'BFI', lon: -122.3, lat: 47.5, utc_valid: iso(t - 9e4), vsby: .1 }] });
  ok('rivers and fog: own gauges only, an old reading is never a flood', r.length === 3 && r[0].n === 2 && X.riverSay(r[0]) === 'Minor flooding' && /Close to flood level in the forecast/.test(X.riverSay(r[1])) && r[2].n === null && X.riverSay(r[2]) === 'No new reading' && a.length === 1 && X.foggy(a[0]) && X.raining(a[0]));
  ok('rivers and fog: a feed that fails is not called calm', /not known/.test(X.now3({ air: a }, (i, b, s) => b + s)) && !X.lines({ air: [] }).length && !X.lines({}).length); }
{ const b0 = zlib.gunzipSync(fs.readFileSync('data/spots.bin')), buf = b0.buffer.slice(b0.byteOffset, b0.byteOffset + b0.byteLength), H = Rt.read(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); Rt.spots(H, buf);
  const on = r => [...H.name].flatMap((n, e) => H.names[n] === r ? [H.br[e] > 0] : []), all = r => { const l = on(r); return l.length > 0 && l.every(Boolean); };
  ok('bridges: made for this road file, the big Seattle ones are in it', H.br?.length === H.a.length && ['West Seattle Brg', 'Ballard Brg', 'Magnolia Brg'].every(all) && H.br.every(v => v <= H.bridges.length));
  const steps = []; for (let e = 0; e < H.a.length && steps.length < 400; e++) if (!(H.flag[e] & 3)) steps.push([e, false]);
  const o = Rt.describe(H, steps, null, null, false); ok('winter sun: never on a bridge, lengths add up', H.sun.every((v, e) => !H.br[e] || v === 255) && Math.abs(o.shade.reduce((a, q) => a + q[1] - q[0], 0) - o.shadeM) < 1 && o.shadeM <= o.m);
  const bare = Rt.describe(Rt.read(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), steps.slice(0, 5), null, null, false); ok('a way still works without the bridge file', bare.bridges === null && bare.shade.length === 0 && bare.m > 0);
  const I = J('data/ice_spots.json'); ok('bridges and shade: numbers inside their ranges', Object.values(I).every(x => x.range[0] < x.times && x.times < x.range[1])); }
{ const L = J('data/level_test.json').held.level, W = J('data/rain.json'), F = J('data/findings.json'); ok('slip level test: High over Medium over Low, ranges around the number, shares add up', L.high[0] > L.medium[0] && L.medium[1] > 1 && [L.high, L.medium].every(x => x[1] < x[0] && x[0] < x[2]) && Math.abs(L.share_crashes.reduce((a, b) => a + b, 0) - (L.share_crashes[0] < 1 ? 1 : 100)) < .5 && W.months.length === 12 && W.n.every(([a, b], i) => Math.abs(1000 * a / b - W.steep[i]) < .1)); }
{ const { rate } = await import(path.join(site, 'js/level.js')), one = (s, inch) => ({ steps: [{ s, inch, d: 100, name: 'A St' }], m: 100, unknownM: s === null ? 100 : 0, deep: inch }), n = (s, i, shut) => rate(one(s, i), shut).n;
  ok('slip level: the bands', [[15, 0, 2], [-15, null, 2], [10, 2, 2], [14, 1.9, 1], [5, 2, 1], [9, 1, 0], [0, 4, 1], [0, 0, 0], [null, 0, 0]].every(([s, i, w]) => n(s, i) === w) && n(0, 0, 1) === 2);
  ok('slip level: what is not known is said', /not known/.test(rate(one(3, null)).why) && /not known/.test(rate(one(12, null)).why) && /no steepness/.test(rate(one(null, 0)).why) && /can hold ice/.test(rate(one(2, 0)).why)); }
{ const { rate } = await import(path.join(site, 'js/level.js')), one = (s, inch) => ({ steps: [{ s, inch, d: 100, name: 'A St' }], m: 100, unknownM: 0, steep: Math.abs(s), deep: inch }), n = (s, i, c, sky) => rate(one(s, i), 0, c, sky).n, ch = { gap: 'high', tires: 'chains', drive: 'four' };
  ok('car: chains take a snowy hill from High to Medium, never to Low', n(12, 4, ch) === 1 && n(18, 3, ch) === 1 && n(21, 3, ch) === 2 && n(6, 3, ch) === 1 && n(16, 0, ch) === 2);
  ok('car: snow deeper than the room under it wins over chains', n(10, 8.9, ch) === 2 && n(10, 5.5, { ...ch, gap: 'low' }) === 2 && /more than the/.test(rate(one(10, 8.9), 0, ch).car));
  ok('car: summer tires go up, all-wheel and winter stay, and it says why', n(6, 3, { tires: 'summer' }) === 2 && n(12, 4, { drive: 'four' }) === 2 && n(12, 4, { tires: 'winter' }) === 2 && /not help you stop/.test(rate(one(12, 4), 0, { drive: 'four' }).car));
  ok('car: a closed road stays High', rate(one(1, 3), 1, ch).n === 2);
  ok('freezing: only when wet and 32 or under', n(10, 0, null, { low: 30, wet: true }) === 2 && n(10, 0, null, { low: 30, wet: false }) === 1 && n(10, 0, null, { low: 35, wet: true }) === 1);
const { scene } = await import(path.join(site, 'js/car.js')), act = (c, o) => scene(c, o).match(/act-(\w+)/)[1]; ok('moving car: follows the slip level', act(null, { slope: 3, inches: 1, level: 0 }) === 'roll' && act(null, { slope: 11, inches: 1, level: 1 }) === 'slip' && act(null, { slope: 18, inches: 3, level: 2 }) === 'spin' && act(null, { slope: -18, inches: 3, level: 2 }) === 'slide' && act({ gap: 'low' }, { slope: 5, inches: 6, level: 2 }) === 'stuck'); }
{ const s = fs.readFileSync(path.join(site, 'js/map.js'), 'utf8'); ok('hills view: no zoom without streets', (s.match(/'blocks', \{ minzoom: S\.tilt \? 10 : 12/g) || []).length === 3 && !/'blocks', \{ minzoom: 12/.test(s) && /S\.tilt \? \{\} : \{ maxzoom: 12 \}/.test(s)); }
{ const r = J('data/record.json'), h = r.hours, city = r.warnings.find(w => w.where.startsWith('Seattle')); ok('storm record: hours in order, Seattle got its advisory after the first snow', h.every((x, i) => x.length === 5 && (!i || x[0] > h[i - 1][0])) && city.out > J(`data/storms/${snowy}/snow.json`).first && r.live > h[0][0], `${h.length} hours, ${r.warnings.length} warnings`); }
{ const c = J('data/crashes.json'), sum = c.spots.reduce((a, p) => a + p[2], 0), k = c.county, add = ['under 5', '5 to 10', '10 to 15', '15 or more'], F = J('data/findings.json');
  const right = b => Math.abs(b['15 or more'].slick / b['15 or more'].dry / (b['under 5'].slick / b['under 5'].dry) - b['15 or more'].ratio) < .01;
  ok('crash file adds up, one source for every town', sum === k.seattle + k.streets + k.highways && c.spots.every(p => p.length === 7 && (p[6] === 2) === !p[5].length && p[3] <= p[2]) && right(c.bins) && right(c.long.bins), `${sum} crashes at ${c.spots.length} places`);
  ok('findings agree with the crash file', add.every((n, i) => F.steep[i] === c.bins[n].per1000) && F.days.list.reduce((a, d) => a + d[1], 0) === F.slick && F.days.top.length === F.days.half && [F.hours.ice, F.hours.dry].every(h => Math.abs(h.reduce((a, b) => a + b, 0) - 100) < .2), `${F.slick} on snow or ice, ${F.dry} on dry road`); }
// 5. words the page must never say about a street, or show at all
const words = files.filter(f => /^(js|css)\/|\.html$|^config/.test(f)).map(f => [f, fs.readFileSync(f, 'utf8').replace(/https?:\/\/[^\s'"`)]+/g, '').replace(/ActualOpenDate|SIL Open Font|preventDefault/g, '')]);
const said = f => (f.match(/(>[^<>{}$`]+<)|('[^'\n]*')|("[^"\n]*")|(`[^`]*`)/g) || []).join('\n').replace(/\$\{[^}]*\}/g, ' ');
for (const w of ['safe', 'safer', 'safest', 'unsafe', 'dangerous', 'risky', 'recommended', 'unplowed', 'open', 'clear', 'passable', 'drivable']) { const hit = words.filter(([, t]) => new RegExp(`\\b${w}\\b`, 'i').test(said(t).replace(/aria-expanded[^\n]*|classList[^\n]*|'open'|\.open[^\n]*/g, ''))).map(x => x[0]); ok(`never says "${w}"`, !hit.length, hit.join(', ')); }
{ const app = fs.readFileSync(path.join(site, 'js/app.js'), 'utf8'), all = ['app', 'map', 'card', 'feeds', 'panels'].map(f => fs.readFileSync(path.join(site, `js/${f}.js`), 'utf8')).join('\n'); ok('one layer for every report, none for plows', (app.match(/\['people', 'Reports, whole county'/g) || []).length === 1 && !/Plow seen|plow-kc|layers\.(sea|seen)|byBlock/.test(all)); }
ok('no emoji', !words.some(([, t]) => /\p{Extended_Pictographic}/u.test(t.replace(/[©®™↔↕]/g, ''))));
const data = files.filter(f => /storms\//.test(f) && f.endsWith('.json')).map(f => fs.readFileSync(f, 'utf8')).join('\n'); ok('storm files: no banned word', !/\b(safe|unplowed|open|clear)\b/i.test(data));
const everything = [...words.map(x => x[1]), data, ...['README.md', 'SOURCES.md', 'PRODUCT.md', 'docs/METHODS.md', 'docs/BUILD.md'].filter(f => fs.existsSync(path.join(root, f))).map(f => fs.readFileSync(path.join(root, f), 'utf8'))].join('\n');
ok('no key, no e-mail', !/(api[_-]?key|bearer)\s*[=:]\s*['"][A-Za-z0-9]{12}|[\w.]+@[\w-]+\.(com|gov|org)/i.test(everything));
// 6. colours: text on every surface of the page, both themes, 7 to 1 or better
const css = fs.readFileSync('css/style.css', 'utf8'), lum = h => { const v = h.length === 4 ? [...h.slice(1)].map(c => c + c) : h.slice(1).match(/../g); const [r, g, b] = v.map(x => { x = parseInt(x, 16) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, con = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
for (const [n, block] of [['light', css.match(/:root \{([^]*?)\n\}/)[1]], ['dark', css.match(/\n:root\[data-theme=dark\] \{([^]*?)\}/)[1]]]) {
  const v = Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]+)/g)].map(m => [m[1], m[2]])), p = [['ink', 'panel'], ['ink', 'well'], ['ink2', 'panel'], ['ink2', 'well'], ['key-ink', 'key'], ['on-ink', 'on'], ['ink', 'on-soft']].map(([a, b]) => [con(v[a], v[b]), `${a} on ${b}`]).sort((a, b) => a[0] - b[0]);
  ok(`contrast, ${n}`, p[0][0] >= 7, `lowest ${p[0][0].toFixed(1)} (${p[0][1]})`);
}
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
