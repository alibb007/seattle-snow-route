// Step 4. Cut the street blocks and land shapes into map tiles. Usage: node build_tiles.mjs <work folder> <site/data> <folder with node_modules>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import {createRequire} from 'node:module';
const [work, out, mods] = process.argv.slice(2), req = createRequire(path.resolve(mods, 'x.js'));
const geojsonvt = (await import(path.resolve(mods, 'node_modules/geojson-vt/src/index.js'))).default, vtpbf = req('vt-pbf');
const rows = fs.readFileSync(`${work}/blocks.ndjson`, 'utf8').trim().split('\n').map(JSON.parse);
const feat = b => { const p = {i: b.id, n: b.n, c: b.c, e: b.e, l: b.lo, h: b.hi, d: b.len};
  if (b.s != null) p.s = b.s; if (b.b) p.b = b.b; if (b.k) p.k = b.k; if (b.p) p.p = b.p; if (b.m) p.m = 1;
  return {type: 'Feature', properties: p, geometry: {type: 'LineString', coordinates: b.g}}; };
const slim = b => { const f = feat(b); f.properties = {s: b.s ?? -1, m: b.m}; if (b.p) f.properties.p = 1; return f; };
const fc = features => ({type: 'FeatureCollection', features}), o = {extent: 4096, buffer: 64, indexMaxPoints: 0, tolerance: 3};
const base = JSON.parse(fs.readFileSync(`${work}/base.json`));
const idx = (f, z, t = 3) => geojsonvt(f, {...o, maxZoom: z, indexMaxZoom: 5, tolerance: t});
const steep = idx(fc(rows.filter(b => b.s >= 8 || b.m).map(slim)), 11), full = idx(fc(rows.map(feat)), 13, 2);
const land = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, idx(v, 13, k === 'water' ? 0 : 3)]));   // smoothing water further makes river banks cross, and the map then fills land as a lake
const B = [-122.56, 47.06, -121.05, 47.80], X = (l, z) => Math.floor((l + 180) / 360 * 2 ** z), Y = (a, z) => Math.floor((1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
let n = 0, total = 0, big = 0; const have = [];
for (let z = 8; z <= 13; z++) for (let x = X(B[0], z); x <= X(B[2], z); x++) for (let y = Y(B[3], z); y <= Y(B[1], z); y++) {
  const L = {}; const add = (k, t) => { if (t && t.features.length) L[k] = t; };
  if (z >= 12) add('blocks', full.getTile(z, x, y)); else add('main', steep.getTile(z, x, y));
  if (z <= 12) for (const k in land) add(k, land[k].getTile(z, x, y)); else if (L.blocks) for (const k in land) add(k, land[k].getTile(z, x, y));
  if (!Object.keys(L).length) continue;
  const buf = zlib.gzipSync(vtpbf.fromGeojsonVt(L, {version: 2, extent: 4096}), {level: 9}), f = `${out}/tiles/${z}/${x}/${y}.bin`;
  fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, buf); n++; total += buf.length; big = Math.max(big, buf.length); have.push(`${z}/${x}/${y}`);
}
fs.writeFileSync(`${out}/tiles/have.json`, JSON.stringify(have)); console.log(n, 'tiles', (total / 1e6).toFixed(1), 'MB, biggest', (big / 1e3).toFixed(0), 'KB');
