// The snow picture: one grey picture of the depth, coloured here, so it can build up as the storm goes on.
import { shares } from './snow.js';
let cv, g, img, deep, W, H, ix, iy, now = '';
const merc = a => Math.asinh(Math.tan(a * Math.PI / 180));
export async function load(url, pic, model) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }); W = b.width; H = b.height;
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'snow-cv'; cv.hidden = true; document.body.append(cv); }
  cv.width = W; cv.height = H; g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); img = g.getImageData(0, 0, W, H); deep = new Uint8Array(W * H); for (let i = 0; i < deep.length; i++) deep[i] = img.data[i * 4];
  const q = model.grid, n = merc(pic.lat[0]), s = merc(pic.lat[1]), clip = (v, m) => Math.min(m - 1.001, Math.max(0, v));
  ix = Float32Array.from({ length: W }, (_, x) => clip((pic.lon[0] + (x + .5) / W * (pic.lon[1] - pic.lon[0]) - q.w) / q.step, q.nx)); iy = Float32Array.from({ length: H }, (_, y) => clip((q.n - Math.atan(Math.sinh(n - (y + .5) / H * (n - s))) * 180 / Math.PI) / q.step, q.ny)); now = '';
}
export function paint(model, bands, cols, T) {
  const key = `${Math.round(Math.min(T, model.grid.t.at(-1)) / 300)} ${cols[0]}`; if (key === now) return false; now = key;
  const f = shares(model, T), nx = model.grid.nx, d = img.data, rgb = cols.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), cut = bands.map(b => b * 8);
  for (let y = 0, p = 0; y < H; y++) {
    const j = Math.floor(iy[y]), v = iy[y] - j;
    for (let x = 0; x < W; x++, p++) {
      const o = p * 4, z = deep[p]; if (z < cut[0]) { d[o + 3] = 0; continue; }
      const i = Math.floor(ix[x]), u = ix[x] - i, k = j * nx + i, w = z * ((f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + nx] * (1 - u) + f[k + nx + 1] * u) * v);
      let c = -1; while (c < 5 && w >= cut[c + 1]) c++;
      if (c < 0) { d[o + 3] = 0; continue; } d[o] = rgb[c][0]; d[o + 1] = rgb[c][1]; d[o + 2] = rgb[c][2]; d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0); return true;
}
