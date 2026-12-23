// Counts visits when config.json names a counter. It only adds one to a few named numbers (abacus.jasoncameron.dev):
// no cookie, no address that was typed, nothing about who it is
import { once } from './net.js';
const API = 'https://abacus.jasoncameron.dev/hit/', ON = /\.github\.io$/;
const FROM = [[/linkedin|lnkd\.in/, 'linkedin'], [/^t\.co$|twitter|(^|\.)x\.com$/, 'x'], [/google/, 'google'], [/reddit/, 'reddit'], [/facebook|instagram/, 'facebook'], [/github\.com$/, 'github']];
const keep = (box, k) => { try { const had = box.getItem(k); box.setItem(k, '1'); return !had; } catch { return false; } };   // true the first time
export function keys() {
  const page = { 'findings.html': 'insights', 'methods.html': 'methods' }[location.pathname.split('/').pop()] || 'map', out = ['page-' + page];
  if (!keep(sessionStorage, 'hc-visit')) return out;   // the same visit, another page
  let host = ''; try { host = new URL(document.referrer).hostname; } catch {}
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  out.push('visits', 'day-' + day, 'from-' + (!host || host === location.hostname ? 'direct' : FROM.find(([r]) => r.test(host))?.[1] || 'other'), matchMedia('(max-width: 899px)').matches ? 'on-phone' : 'on-computer');
  if (keep(localStorage, 'hc-been')) out.push('people');
  return out;
}
export async function count() {
  const { count: id } = await once('config.json').catch(() => ({}));
  const p = document.querySelector('[data-counted]'); if (p && id) p.textContent = p.dataset.counted;
  if (!id || !ON.test(location.hostname) || navigator.webdriver) return;
  for (const k of keys()) fetch(API + id + '/' + k, { keepalive: true, referrerPolicy: 'no-referrer', credentials: 'omit' }).catch(() => {});
}
count();
