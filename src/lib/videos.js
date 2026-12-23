import { VIDEOS } from '../data/videos';

// Films are kept on the phone in their own store, so they play without internet.
// The service worker leaves this store alone when the app updates.
const STORE = 'najam-videos';
const at = (id) => new URL(`./videos/${id}.mp4`, document.baseURI).href;
const store = () => (window.caches ? caches.open(STORE) : Promise.reject(new Error('no store')));

export const listVideos = (now = Date.now()) => VIDEOS.filter((v) => !v.until || now < Date.parse(`${v.until}T23:59:59+05:30`));

export async function savedIds() {
  try {
    const keys = (await (await store()).keys()).map((r) => r.url);
    return VIDEOS.filter((v) => keys.includes(at(v.id))).map((v) => v.id);
  } catch { return []; }
}

// One download per film, however many places ask for it.
const busy = {};
export function getVideo(id, onPart) {
  const job = busy[id] || (busy[id] = { heard: new Set() });
  if (onPart) job.heard.add(onPart);
  job.done ||= (async () => {
    try {
      const kept = await store().then((c) => c.match(at(id))).catch(() => null);
      if (kept) return await kept.blob();
      const res = await fetch(at(id));
      if (!res.ok) throw new Error(`video ${res.status}`);
      const all = Number(res.headers.get('content-length')) || 0;
      const parts = [];
      let got = 0;
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        if (all) job.heard.forEach((f) => f(Math.min(1, got / all)));
      }
      if (all && got < all) throw new Error('video cut short');
      const blob = new Blob(parts, { type: 'video/mp4' });
      await store().then((c) => c.put(at(id), new Response(blob, { headers: { 'content-type': 'video/mp4', 'content-length': String(blob.size) } }))).catch(() => {}); // a full phone can still watch it
      window.dispatchEvent(new Event('najam-videos'));
      return blob;
    } finally { delete busy[id]; }
  })();
  return job.done;
}

export async function saveAll() {
  navigator.storage?.persist?.().catch(() => {});
  const have = await savedIds();
  for (const v of listVideos()) if (!have.includes(v.id)) await getVideo(v.id);
}

// Films no longer in the list give their space back.
async function tidy() {
  const c = await store();
  const keep = listVideos().map((v) => at(v.id));
  for (const r of await c.keys()) if (!keep.includes(r.url)) await c.delete(r);
}

// On Wi-Fi the films save themselves. On mobile data nothing big is fetched until the person asks.
export function saveOnWifi() {
  const net = navigator.connection;
  tidy().catch(() => {});
  if (navigator.onLine && net?.type === 'wifi' && !net.saveData) saveAll().catch(() => {});
}
