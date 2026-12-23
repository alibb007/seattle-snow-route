// Every time on the page is Seattle time, wherever the visitor is.
const TZ = 'America/Los_Angeles';
const F = o => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o });
const H = F({ hour: 'numeric' }), T = F({ hour: 'numeric', minute: '2-digit' }), D = F({ day: 'numeric' }), M = F({ month: 'short' }), W = F({ weekday: 'short' });
const P = F({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const d = s => new Date(s * 1000);
export const clock = s => T.format(d(s)).replace(/\s/g, '\u00a0');
export const day = s => `${D.format(d(s))}\u00a0${M.format(d(s))}`;
export const stamp = s => `${day(s)}, ${clock(s)}`;
export const hour = s => `${day(s)}, about ${H.format(d(s))}`;   // for sources that only give whole hours
export const long = s => `${W.format(d(s))} ${day(s)}, ${clock(s)}`;
export const now = () => Math.floor(Date.now() / 1000);
const parts = s => Object.fromEntries(P.formatToParts(d(s)).map(p => [p.type, p.value]));
export const iso = s => { const p = parts(s); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`; };
// "2026-12-21T15:27:02.000" written in Seattle time -> seconds
export function fromLocal(text) {
  const u = Date.parse(text.slice(0, 19) + 'Z') / 1000;
  const off = s => Date.parse(iso(s) + 'Z') / 1000 - s;
  return u - off(u - off(u));
}
