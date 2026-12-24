// One drawn set, 24 by 24, two-unit lines.
const P = {
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l5 5', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  me: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10a5 5 0 0 0 0-10', layers: 'M12 3l9 5l-9 5l-9-5zM3 13l9 5l9-5',
  bridge: 'M2 15h20M2 19h20M6 4v15M18 4v15M2 11C4 10 5.500 7.500 6 5c1.500 5 3.500 7 6 7s4.500-2 6-7c.5 2.500 2 5 4 6M12 12v3', shade: 'M12 2L6.500 9H9l-4 6h5.500v3M12 2l5.500 7H15l4 6h-5.500M3 21h18',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5', moon: 'M20 14.5A8.5 8.5 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
  play: 'M7 4.500l12 7.500l-12 7.500z', pause: 'M8 5v14M16 5v14', info: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 11v6M12 7.500v.1', chat: 'M4 5h16v11H10l-5 4v-4H4z', chart: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  snow: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500', branch: 'M12 21v-6M12 3l5 6h-3l4 6H6l4-6H7z', wires: 'M13 3L6 13h5l-1 8l7-11h-5z',
  depth: 'M6 3h7v18H6zM13 7h-3M13 11h-4M13 15h-3M17 21h3', cam: 'M3 7h13v10H3zM16 11l5-3v8l-5-3', plow: 'M4 6h7v9H4zM11 9h4l2 3v3h-6M7 15.500a1.800 1.800 0 1 0 .1 0M14 15.500a1.800 1.800 0 1 0 .1 0M20 8l1.500 11', route: 'M6 21L9 3M18 21L15 3M12 4v3M12 10.500v3M12 17v3',
  hill: 'M2 19h20L15 7l-4 6l-3-3z', up: 'M12 20V5M6 11l6-6l6 6', shut: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M7 12h10', back: 'M15 5l-7 7l7 7', out: 'M9 5H5v14h14v-4M13 4h7v7M20 4l-9 9',
  swap: 'M8 4v15M4 15l4 4l4-4M16 20V5M12 9l4-4l4 4', car: 'M3 16v-4l3-1l3-5h7l4 5l2 1v4zM7 16.500a2 2 0 1 0 .1 0M17 16.500a2 2 0 1 0 .1 0',
  left: 'M4 10a8.500 8.500 0 1 1 1 7M4 4v6h6', right: 'M20 10a8.500 8.500 0 1 0-1 7M20 4v6h-6', north: 'M12 3l5 17l-5-4l-5 4z', crash: 'M12 3l2.200 5.200L20 6l-2.500 5.200L22 14l-5.500.5L16 20l-4-3.500L8 20l-.5-5.500L2 14l4.500-2.800L4 6l5.800 2.200z', clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v5l3.500 2',
  plane: 'M12 3c1.200 0 1.800 1.200 1.800 2.500V10l7 4v2l-7-2v4l2 1.500V21l-3.800-1L8.200 21v-1.500l2-1.500v-4l-7 2v-2l7-4V5.500C10.200 4.200 10.800 3 12 3z', bus: 'M5 4h14v13H5zM5 11h14M7.500 17v2.500M16.500 17v2.500M8 14h.1M16 14h.1', signal: 'M8 3h8v18H8zM12 7h.1M12 12h.1M12 17h.1',
  check: 'M12 3a9 9 0 1 0 .1 0M8 12.500l3 3l5.500-6.500',
  fold: 'M6 15l6-6l6 6',
  walk: 'M13 3a1.800 1.800 0 1 0 .1 0M12.500 9l-2 6l3 2.500V22M10.500 15L8 21.500M12.500 9L8.500 11v3M12.500 9l2.500 3.500l3 .5', rain: 'M7 14a4 4 0 0 1 .5-8a5 5 0 0 1 9.500 1a3.500 3.500 0 0 1 0 7zM8 17.500l-1 3M12.500 17.500l-1 3M17 17.500l-1 3', fog: 'M7 12a3.700 3.700 0 0 1 .5-7.300a5 5 0 0 1 9.500.8a3.200 3.200 0 0 1 0 6.500zM4 16h16M7 20h11', river: 'M3 8c3-3 6 3 9 0s6-3 9 0M3 13c3-3 6 3 9 0s6-3 9 0M3 18c3-3 6 3 9 0s6-3 9 0',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 14.500v2',
  key: 'M8 11a4 4 0 1 0 .1 0M11 12l9-9M17 6l3 3',
};
export const icon = (n, s = 22) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
// A round map pin with the same drawing inside, for the map's own picture list
export function pin(n, fill, ink = '#fff', size = 26) {
  const k = 2, c = document.createElement('canvas'); c.width = c.height = size * k;
  const g = c.getContext('2d'); g.scale(k, k);
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = ink; g.stroke();
  const s = size * .58 / 24; g.translate(size / 2 - 12 * s, size / 2 - 12 * s); g.scale(s, s); g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(P[n]));
  return g.getImageData(0, 0, c.width, c.height);
}
// A road number on a small sign
export function sign(n, fill, ink) {
  const k = 2, c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 14px Overpass, sans-serif'; g.font = font;
  const w = Math.ceil(g.measureText(n).width) + 14, h = 22; c.width = w * k; c.height = h * k; g.scale(k, k);
  g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 6); g.fillStyle = fill; g.fill(); g.lineWidth = 1.5; g.strokeStyle = ink; g.stroke();
  g.font = font; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 1.5);
  return g.getImageData(0, 0, c.width, c.height);
}
// The car on the way, seen from above and nose up, so the map can turn it along the road
export function carTop(fill, ink) {
  const k = 2, c = document.createElement('canvas'), g = c.getContext('2d'), W = 34, H = 52; c.width = W * k; c.height = H * k; g.scale(k, k); g.lineJoin = 'round';
  const box = (x, y, w, h, r, f) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = f; g.fill(); };
  for (const [x, y] of [[4, 11], [26, 11], [4, 32], [26, 32]]) box(x, y, 4, 9, 2, '#0b1a29');
  g.beginPath(); g.roundRect(6, 4, 22, 44, [10, 10, 7, 7]); g.fillStyle = fill; g.fill(); g.lineWidth = 2.5; g.strokeStyle = ink; g.stroke();
  g.fillStyle = '#123a5c'; g.beginPath(); g.moveTo(9.5, 20); g.quadraticCurveTo(17, 14, 24.5, 20); g.lineTo(22.5, 25); g.lineTo(11.5, 25); g.closePath(); g.fill();
  box(11.5, 37, 11, 4, 1.5, '#123a5c'); box(9, 5.5, 4.5, 3, 1.5, '#ffb45c'); box(20.5, 5.5, 4.5, 3, 1.5, '#ffb45c');
  return g.getImageData(0, 0, c.width, c.height);
}
