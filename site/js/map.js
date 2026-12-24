import * as maplibregl from '../lib/maplibre-gl.mjs';
import { unzip, once } from './net.js';
import { carTop, pin, sign } from './icons.js';
import { KINDS } from './people.js';
import { rows as wetRows, pinOf } from './wet.js';
export { maplibregl };
export const STEPS = [5, 10, 15, 20];
export const LOOK = {
  light: { land: '#eef2f4', out: '#dfe5e9', shore: '#6f9db8', free: '#566b7c', freeIn: '#ffffff', water: '#b9d3e2', park: '#d9e6dc', edge: '#8fa1af', flat: '#aab7c1', none: '#c3ccd3', steep: ['#e89a5b', '#cc6a24', '#9a430f', '#5c2207'], route: '#00796f', way: '#3cff78', wayIn: '#04140c', seen: '#12b5a6', ink: '#0b2239', halo: '#ffffff', pick: '#0b2239', shut: '#8f1d1d', shade: '#5b7183', snow: ['#d3e6f3', '#a9cde6', '#79aed3', '#4b8bbb', '#256a9f', '#123f6e'], cam: '#33475b', snowA: 0.88, heat: ['#cfc4ee', '#9f8bdc', '#6c4fc0', '#3a1f86'] },
  dark: { land: '#14293b', out: '#26333f', shore: '#5a93b0', free: '#07111b', freeIn: '#b9c9d6', water: '#0a3043', park: '#17362f', edge: '#4d657a', flat: '#4a5f72', none: '#33475a', steep: ['#8a4a1e', '#c4702f', '#eda261', '#ffdcb0'], route: '#3fd0c0', way: '#3cff78', wayIn: '#04140c', seen: '#0f8f84', ink: '#f2f7fa', halo: '#08131e', pick: '#ffffff', shut: '#ff9d8a', shade: '#02060a', snow: ['#1d4866', '#266287', '#327da9', '#4c9bc7', '#7dbce0', '#d3edfa'], cam: '#5d7489', snowA: 0.88, heat: ['#3a2f78', '#5f4fb8', '#9484e6', '#e2dbff'] },
};
const EMPTY = { type: 'FeatureCollection', features: [] };
const wide = (a, b, c, d) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 14, b, 16, c, 18, d];
const vis = on => ({ visibility: on ? 'visible' : 'none' });

// The map files end just past the county: the same colour goes on beyond them
export const EDGE = [[-123.3, 46.75], [-120.4, 48.1]];
const FAR = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-130, 42], [-114, 42], [-114, 52], [-130, 52], [-130, 42]], [[-122.59, 47.06], [-122.59, 47.81], [-121.01, 47.81], [-121.01, 47.06], [-122.59, 47.06]]] } };
export function style(S) {
  const C = LOOK[S.theme], L = S.layers, D = S.data, upTo = ['<=', ['get', 't'], S.t], some = L.sea ? (L.people ? upTo : ['all', upTo, ['has', 'sea']]) : ['all', upTo, ['!', ['has', 'sea']]];
  const steep = ['case', ['all', ['has', 's'], ['>=', ['get', 's'], 0]], ['step', ['get', 's'], C.flat, ...STEPS.flatMap((s, i) => [s, C.steep[i]])], C.none];
  const vt = { type: 'vector', tiles: ['hill://{z}/{x}/{y}'], minzoom: 8, maxzoom: 13, bounds: [-122.6, 47.05, -121, 47.82] };
  const ground = { type: 'raster-dem', tiles: ['ground://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 512, minzoom: 8, maxzoom: 11, bounds: [-122.6, 47.05, -121, 47.82] };
  const inside = ['case', ['has', 's'], ['step', ['get', 's'], S.theme === 'dark' ? '#7d95a9' : '#c6d3dc', ...STEPS.flatMap((s, i) => [s, C.steep[i]])], S.theme === 'dark' ? '#7d95a9' : '#c6d3dc'];
  const line = (id, layer, extra, paint, layout = {}) => ({ id, type: 'line', source: 'v', 'source-layer': layer, layout: { 'line-cap': 'round', 'line-join': 'round', ...layout }, paint, ...extra });
  return {
    version: 8, name: 'Seattle Snow Route',
    sources: {
      v: vt,
      dem: ground, ...(S.tilt ? { dem3: ground } : {}),
      seen: { type: 'geojson', data: D?.seen || EMPTY }, shut: { type: 'geojson', data: D?.closures || EMPTY },
      people: { type: 'geojson', data: S.people || EMPTY }, cams: { type: 'geojson', data: S.cams || EMPTY }, towns: { type: 'geojson', data: S.towns || EMPTY },
      far: { type: 'geojson', data: FAR }, way: { type: 'geojson', data: S.way?.main || EMPTY }, way2: { type: 'geojson', data: S.way?.other || EMPTY }, ends: { type: 'geojson', data: S.way?.ends || S.pins || EMPTY }, dot: { type: 'geojson', data: S.way?.dot || EMPTY }, ice: { type: 'geojson', data: S.ice || EMPTY }, lakes: { type: 'geojson', data: S.lakes || EMPTY }, wet: { type: 'geojson', data: { type: 'FeatureCollection', features: wetRows(D).map((x, n) => ({ type: 'Feature', properties: { n, i: pinOf(x) }, geometry: { type: 'Point', coordinates: [x.lon, x.lat] } })) } },
      ...(D?.pic ? { snow: { type: 'canvas', canvas: 'snow-cv', animate: false, coordinates: D.pic.corners } } : {}),
    },
    sky: S.theme === 'dark' ? { 'sky-color': '#1b3a55', 'horizon-color': '#4b6f8a', 'fog-color': '#33495b', 'sky-horizon-blend': .7, 'horizon-fog-blend': .6, 'fog-ground-blend': .8 } : { 'sky-color': '#9cc4de', 'horizon-color': '#e8f0f5', 'fog-color': '#e3eaef', 'sky-horizon-blend': .7, 'horizon-fog-blend': .6, 'fog-ground-blend': .8 },
    ...(S.tilt ? { terrain: { source: 'dem3', exaggeration: 1.6 } } : {}),
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': C.land } },
      { id: 'parks', type: 'fill', source: 'v', 'source-layer': 'parks', paint: { 'fill-color': C.park } },
      ...(D?.pic ? [{ id: 'snow', type: 'raster', source: 'snow', layout: vis(L.snow), paint: { 'raster-opacity': C.snowA, 'raster-resampling': 'linear', 'raster-fade-duration': 0 } }] : []),
      { id: 'shade', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': .38, 'hillshade-shadow-color': C.shade, 'hillshade-highlight-color': S.theme === 'dark' ? '#27445c' : '#ffffff', 'hillshade-accent-color': C.shade } },
      { id: 'water', type: 'fill', source: 'v', 'source-layer': 'water', paint: { 'fill-color': C.water } },
      line('shore', 'water', {}, { 'line-color': C.shore, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, .5, 13, 1.2], 'line-opacity': .8 }),
      { id: 'far', type: 'fill', source: 'far', paint: { 'fill-color': C.out, 'fill-antialias': false } },
      { id: 'outside', type: 'fill', source: 'v', 'source-layer': 'outside', paint: { 'fill-color': C.out } },
      line('cities', 'cities', {}, { 'line-color': C.edge, 'line-width': 1, 'line-dasharray': [3, 3] }),
      line('county', 'county', {}, { 'line-color': C.edge, 'line-width': 1.6 }),
      { id: 'seen', type: 'line', source: 'seen', filter: upTo, layout: { ...vis(L.seen), 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.seen, 'line-opacity': .85, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 9, 2.4, 12, 5, 14, 10, 16, 20, 18, 40] } },
      line('main', 'main', S.tilt ? {} : { maxzoom: 12 }, { 'line-color': steep, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, ['case', ['>=', ['get', 's'], 10], .9, .5], 11.9, ['case', ['>=', ['get', 's'], 10], 2.2, 1.1]] }, { 'line-sort-key': ['get', 's'] }),
      line('blocks', 'blocks', { minzoom: S.tilt ? 10 : 12 }, { 'line-color': steep, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, ['case', ['>=', ['coalesce', ['get', 's'], 0], 10], 2.2, 1.1], 14, ['case', ['>=', ['coalesce', ['get', 's'], 0], 10], 5, 3], 16, 10, 18, 24] }, { 'line-sort-key': ['coalesce', ['get', 's'], -1] }),
      line('free-o', 'free', {}, { 'line-color': C.free, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, ['case', ['has', 'r'], .6, 2.6], 12, ['case', ['has', 'r'], 2, 5], 14, ['case', ['has', 'r'], 5, 9], 18, ['case', ['has', 'r'], 22, 34]] }),
      line('free', 'free', { filter: ['!', ['has', 'r']] }, { 'line-color': C.freeIn, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, 1, 12, 2.4, 14, 5.5, 18, 24] }),
      line('free-r', 'free', { minzoom: 11.5, filter: ['has', 'r'] }, { 'line-color': C.freeIn, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, .8, 14, 2.6, 18, 14] }),
      line('route-low', 'main', { ...(S.tilt ? {} : { maxzoom: 12 }), filter: ['has', 'p'] }, { 'line-color': C.route, 'line-width': 1, 'line-gap-width': 1.4, 'line-opacity': .8 }, { 'line-cap': 'butt', ...vis(L.routes) }),
      line('route', 'blocks', { minzoom: S.tilt ? 10 : 12, filter: ['has', 'p'] }, { 'line-color': C.route, 'line-width': wide(1, 1.5, 2.4, 4), 'line-gap-width': wide(2.6, 6.4, 13, 29) }, { 'line-cap': 'butt', ...vis(L.routes) }),
      { id: 'shut', type: 'line', source: 'shut', filter: ['all', upTo, ['>', ['get', 'end'], S.t]], layout: { ...vis(L.people), 'line-cap': 'butt' }, paint: { 'line-color': C.shut, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 8, 17, 16], 'line-dasharray': [1, .7] } },
      line('pick-o', 'blocks', { minzoom: S.tilt ? 10 : 12, filter: ['==', ['get', 'i'], S.pick || -1] }, { 'line-color': C.pick, 'line-width': wide(2.5, 3, 4, 5), 'line-gap-width': wide(5, 8, 15, 32) }),
      { id: 'ice', type: 'heatmap', source: 'ice', layout: vis(L.ice), paint: { 'heatmap-weight': ['interpolate', ['linear'], ['get', 'c'], 0, 0, 5, 1], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 9, .5, 12, 1.3, 15, 2.2], 'heatmap-radius': ['interpolate', ['exponential', 1.5], ['zoom'], 9, 9, 12, 24, 15, 60, 18, 150], 'heatmap-opacity': .85, 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', ...C.heat.flatMap((c, i) => [[.08, .3, .55, .85][i], c])] } },
      { id: 'ice-hit', type: 'circle', source: 'ice', minzoom: 13, layout: vis(L.ice), paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 9, 17, 20], 'circle-opacity': 0 } },
      // The other way: dashes on a dark line, so they hold on snow of any depth
      { id: 'way2-o', type: 'line', source: 'way2', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.wayIn, 'line-width': wide(7, 8.5, 12, 18) } },
      { id: 'way2', type: 'line', source: 'way2', layout: { 'line-join': 'round' }, paint: { 'line-color': C.way, 'line-width': wide(3.5, 4.5, 6.5, 10), 'line-dasharray': [1.6, 1.1] } },
      { id: 'way-o', type: 'line', source: 'way', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.wayIn, 'line-width': wide(16, 20, 29, 48) } },
      { id: 'way', type: 'line', source: 'way', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.way, 'line-width': wide(9.5, 12.5, 19, 34) } },
      // The way is one colour of its own. Only the steep parts of it carry the steepness colours, down the middle
      { id: 'way-s', type: 'line', source: 'way', filter: ['>=', ['coalesce', ['get', 's'], 0], 10], layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-color': inside, 'line-width': wide(4, 5, 8, 15) } },
      { id: 'names', type: 'symbol', source: 'v', 'source-layer': 'blocks', minzoom: 14.6, filter: ['!', ['in', ['get', 'n'], ['literal', ['Unnamed', 'Private Rd', 'Access Rd', 'Street']]]], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-font': ['Overpass'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14.6, 13, 18, 16], 'symbol-spacing': 420 }, paint: { 'text-color': C.ink, 'text-halo-color': C.halo, 'text-halo-width': 2 } },
      { id: 'free-n', type: 'symbol', source: 'v', 'source-layer': 'free', filter: ['all', ['has', 'n'], ['!=', ['get', 'n'], '']], layout: { 'symbol-placement': 'line', 'symbol-spacing': 340, 'icon-image': ['concat', 'road-', S.theme, '-', ['get', 'n']], 'icon-rotation-alignment': 'viewport', 'icon-padding': 12 } },
      { id: 'lakes', type: 'symbol', source: 'lakes', filter: ['>=', ['+', ['zoom'], 0], ['get', 'z']], layout: { 'text-field': ['get', 'n'], 'text-font': ['Overpass'], 'text-size': 14, 'text-max-width': 6, 'symbol-sort-key': ['get', 'z'] }, paint: { 'text-color': S.theme === 'dark' ? '#cfe6f2' : '#0f4463', 'text-halo-color': S.theme === 'dark' ? '#06202e' : '#ffffff', 'text-halo-width': 1.8 } },
      // Always on the map: thinned out from afar, every one of them up close
      { id: 'cams', type: 'symbol', source: 'cams', layout: { ...vis(L.cams), 'icon-image': 'cam-' + S.theme, 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, .62, 12, .72, 14, 1], 'icon-allow-overlap': ['step', ['zoom'], false, 12.6, true], 'icon-padding': ['interpolate', ['linear'], ['zoom'], 9, 10, 12.6, 1], 'icon-ignore-placement': ['step', ['zoom'], false, 12.6, true] } },
      { id: 'fresh', type: 'circle', source: 'people', filter: ['all', some, ['>', ['get', 't'], S.t - 3600]], layout: vis(L.people || L.sea), paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 11, 14, 20], 'circle-color': C.ink, 'circle-opacity': .16, 'circle-stroke-color': C.ink, 'circle-stroke-width': 1.5 } },
      { id: 'people', type: 'symbol', source: 'people', filter: some, layout: { ...vis(L.people || L.sea), 'icon-image': ['get', 'kind'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, .55, 12, .8, 14, 1], 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 't'], 'text-field': ['case', ['has', 'in'], ['concat', ['to-string', ['get', 'in']], ' in'], ''], 'text-font': ['Overpass'], 'text-size': 14, 'text-offset': [0, 1.15], 'text-optional': true }, paint: { 'text-color': C.ink, 'text-halo-color': C.halo, 'text-halo-width': 2 } },
      { id: 'wet', type: 'symbol', source: 'wet', layout: { ...vis(L.wet), 'icon-image': ['get', 'i'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, .9, 13, 1.2], 'icon-allow-overlap': true } },
      { id: 'ends', type: 'circle', source: 'ends', paint: { 'circle-radius': 15, 'circle-color': C.way, 'circle-stroke-color': C.wayIn, 'circle-stroke-width': 3.5 } },
      { id: 'ends-t', type: 'symbol', source: 'ends', layout: { 'text-field': ['get', 'n'], 'text-font': ['Overpass'], 'text-size': 15, 'text-offset': [0, .08], 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': C.wayIn } },
      { id: 'dot', type: 'symbol', source: 'dot', layout: { 'icon-image': S.way?.plan.foot ? 'walker' : 'mycar-' + S.theme, 'icon-rotate': S.way?.plan.foot ? 0 : ['get', 'b'], 'icon-rotation-alignment': S.way?.plan.foot ? 'viewport' : 'map', 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, .8, 13, 1, 17, 1.35], 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
      { id: 'towns', type: 'symbol', source: 'towns', filter: ['==', ['get', 'k'], 2], maxzoom: 13, layout: { 'text-field': ['get', 'n'], 'text-font': ['Overpass'], 'text-size': ['interpolate', ['linear'], ['zoom'], 9, ['case', ['==', ['get', 'n'], 'Seattle'], 18, 14], 12, 20], 'symbol-sort-key': ['get', 'r'], 'text-padding': 6 }, paint: { 'text-color': C.ink, 'text-halo-color': C.halo, 'text-halo-width': 2.4 } },
      { id: 'hoods', type: 'symbol', source: 'towns', filter: ['==', ['get', 'k'], 1], minzoom: 11.6, maxzoom: 15, layout: { 'text-field': ['get', 'n'], 'text-font': ['Overpass'], 'text-size': 14, 'text-max-width': 7, 'text-padding': 6 }, paint: { 'text-color': C.ink, 'text-halo-color': C.halo, 'text-halo-width': 2 } },
    ],
  };
}

const bytes = (u, left = 1) => fetch(u).then(r => { if (!r.ok) throw r; return r.arrayBuffer(); }).catch(() => left ? bytes(u, left - 1) : null);
export async function make(S) {
  const [have, ground] = (await Promise.all([once('data/tiles/have.json'), once('data/terrain/have.json')])).map(a => new Set(a));
  const level = () => { const c = new OffscreenCanvas(512, 512), g = c.getContext('2d'); g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 512, 512); return c.convertToBlob().then(b => b.arrayBuffer()); };   // sea level, where there is no tile
  maplibregl.setWorkerUrl(new URL('../lib/maplibre-gl-worker.mjs', import.meta.url).href);
  maplibregl.addProtocol('hill', async ({ url }) => { const k = url.slice(7); return { data: have.has(k) ? await unzip(`data/tiles/${k}.bin`).catch(() => unzip(`data/tiles/${k}.bin`)) : new ArrayBuffer(0) }; });
  maplibregl.addProtocol('ground', async ({ url }) => ({ data: (ground.has(url.slice(9)) && await bytes(`data/terrain/${url.slice(9)}.webp`)) || await level() }));
  await document.fonts.load('600 20px Overpass').catch(() => {});
  const map = new maplibregl.Map({
    container: 'map', style: style(S), bounds: innerWidth < 900 ? [[-122.44, 47.49], [-122.02, 47.74]] : [[-122.43, 47.5], [-122.0, 47.74]], fitBoundsOptions: { padding: innerWidth < 900 ? innerHeight < 501 ? { top: 10, bottom: 70, left: Math.min(350, innerWidth / 2), right: 10 } : { top: 170, bottom: 140, left: 0, right: 0 } : { top: 20, bottom: 130, left: 430, right: 100 } }, minZoom: 8.4, maxZoom: 18, maxPitch: 60,
    maxBounds: EDGE, attributionControl: false, fadeDuration: 150, locale: { 'Map.Title': 'Map. Arrow keys move, plus and minus zoom, Enter picks the street in the middle' },
  });
  map.setMissingStyleImageResolver(id => {
    if (map.hasImage(id)) return;
    if (KINDS[id]) map.addImage(id, pin(KINDS[id].icon, KINDS[id].color), { pixelRatio: 2 });
    if (id.startsWith('road-')) { const [, t, n] = id.match(/^road-(\w+?)-(.*)$/); map.addImage(id, sign(n, t === 'dark' ? '#dfe9f0' : '#24465f', t === 'dark' ? '#0b2239' : '#ffffff'), { pixelRatio: 2 }); }
    if (id.startsWith('mycar-')) map.addImage(id, carTop('#ffffff', '#04140c'), { pixelRatio: 2 });
    if (id === 'walker') map.addImage(id, pin('walk', '#04140c', '#ffffff', 36), { pixelRatio: 2 });
    { const w = id.match(/^(river|rain|fog)(#\w+)$/); if (w) map.addImage(id, pin(w[1], w[2], '#fff', 30), { pixelRatio: 2 }); }
    if (id.startsWith('cam-')) map.addImage(id, pin('cam', LOOK[id.slice(4)].cam, '#fff', 24), { pixelRatio: 2 });
  });
  await new Promise(r => map.once('style.load', r));
  // Tilted, the map would load far streets from a coarser level that holds main roads only: the near part looked lit and the far part empty
  map.setSourceTileLodParams(1, 40, 'v');
  return map;
}
