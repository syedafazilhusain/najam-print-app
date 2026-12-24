// Films are kept on the phone in their own store, so they play without internet.
// The service worker leaves this store alone when the app updates.
const STORE = 'najam-videos';
const store = () => (window.caches ? caches.open(STORE) : Promise.reject(new Error('no store')));

// `v` is a film from videosOf(): { id, url, bytes }.
export async function savedIds(list) {
  try {
    const keys = (await (await store()).keys()).map((r) => r.url);
    return list.filter((v) => keys.includes(v.url)).map((v) => v.id);
  } catch { return []; }
}

// One download per film, however many places ask for it.
const busy = {};
export function getVideo(v, onPart) {
  const { url } = v;
  const job = busy[url] || (busy[url] = { heard: new Set() });
  if (onPart) job.heard.add(onPart);
  job.done ||= (async () => {
    try {
      const kept = await store().then((c) => c.match(url)).catch(() => null);
      if (kept) return await kept.blob();
      const res = await fetch(url);
      if (!res.ok) throw new Error(`video ${res.status}`);
      const all = Number(res.headers.get('content-length')) || v.bytes || 0;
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
      await store().then((c) => c.put(url, new Response(blob, { headers: { 'content-type': 'video/mp4', 'content-length': String(blob.size) } }))).catch(() => {}); // a full phone can still watch it
      window.dispatchEvent(new Event('najam-videos'));
      return blob;
    } finally { delete busy[url]; }
  })();
  return job.done;
}

export async function saveAll(list) {
  navigator.storage?.persist?.().catch(() => {});
  const have = await savedIds(list);
  for (const v of list) if (!have.includes(v.id)) await getVideo(v);
}

// Films no longer in the list give their space back.
async function tidy(list) {
  const c = await store();
  const keep = list.map((v) => v.url);
  for (const r of await c.keys()) if (!keep.includes(r.url)) await c.delete(r);
}

// On Wi-Fi the films that come with the app save themselves. On mobile data nothing big is fetched until the person asks.
// Films the shop added wait for a tap: they come from the shop's own storage, which has a monthly limit.
export function saveOnWifi(list) {
  const net = navigator.connection;
  tidy(list).catch(() => {});
  if (navigator.onLine && net?.type === 'wifi' && !net.saveData) saveAll(list.filter((v) => !v.src)).catch(() => {});
}
