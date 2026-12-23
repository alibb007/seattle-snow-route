const kept = new Map();
export async function json(url, ms = 20000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
// The page's own files: one more try when the connection drops
const again = url => json(url).catch(() => new Promise(r => setTimeout(r, 600)).then(() => json(url)));
export const once = url => { if (!kept.has(url)) kept.set(url, again(url).catch(e => { kept.delete(url); throw e; })); return kept.get(url); };
export async function unzip(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
