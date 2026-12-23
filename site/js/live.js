// Live video cameras. The player is only fetched when one is shown, and it stops after half a minute, as the city's own page does
let lib = null;
const player = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../lib/hls.light.min.js', import.meta.url).href; s.onload = () => ok(window.Hls); s.onerror = e => { lib = null; no(e); }; document.head.append(s); });
export const isLive = url => url.endsWith('.m3u8');
// Gives a video element that shows a moving picture, or null when the camera does not answer
export async function live(url, name, secs = 30) {
  const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, autoplay: true, disableRemotePlayback: true }); v.setAttribute('aria-label', `Live video at ${name}`); v.setAttribute('muted', '');
  let h = null, t = 0, turn = 0;
  v.end = () => { turn++; clearTimeout(t); v.pause(); h?.destroy(); h = null; };
  const on = async () => {
    const mine = ++turn, Hls = await player().catch(() => null); if (mine !== turn) return;   // ended while the player was loading
    if (h) h.startLoad(); else if (Hls?.isSupported()) { h = new Hls({ maxBufferLength: 12, backBufferLength: 0 }); h.loadSource(url); h.attachMedia(v); h.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) v.dispatchEvent(new Event('dead')); }); } else v.src = url;
    v.play().catch(() => {}); clearTimeout(t); t = setTimeout(() => { v.end(); v.dispatchEvent(new Event('rest')); }, secs * 1000);
  };
  v.again = on;
  return new Promise(ok => { const late = setTimeout(() => { v.end(); ok(null); }, 10000); v.addEventListener('loadeddata', () => { clearTimeout(late); ok(v); }, { once: true }); for (const e of ['dead', 'error']) v.addEventListener(e, () => { clearTimeout(late); v.end(); ok(null); }, { once: true }); on(); });
}
