// Counts a visit, when config.json names a GoatCounter site. One small picture request: no cookie, and nothing that was typed
import { once } from './net.js';
const ON = /\.github\.io$/;
export async function count() {
  const { count: id } = await once('config.json').catch(() => ({}));
  const p = document.querySelector('[data-counted]'); if (p && id) p.textContent = p.dataset.counted;
  if (!id || !ON.test(location.hostname) || navigator.globalPrivacyControl || navigator.webdriver) return;
  const q = new URLSearchParams({ p: location.pathname, t: document.title, r: document.referrer.split('?')[0], s: [screen.width, screen.height, devicePixelRatio].join(), rnd: Math.random().toString(36).slice(2) });
  new Image().src = `https://${id}.goatcounter.com/count?${q}`;
}
count();
