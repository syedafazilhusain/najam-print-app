// Files sent to the app with "Share" in WhatsApp, Gmail or the file manager.
// The Android shell keeps them itself; for Chrome's installed app the service worker keeps them in a cache.
const N = () => window.NajamNative;
const CACHE = 'najam-shared';

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function fromShell() {
  const got = N().shared();
  if (!got) return [];
  const { id, files, open } = JSON.parse(got);
  const out = [];
  out.open = open; // "Open with" on a PDF: to read it, not to order
  for (let i = 0; i < files.length; i += 1) {
    const { name, mime, size } = files[i];
    if (size > (open ? 80 : 25) * 1048576) { out.push({ name, size }); continue; } // too big: only the name, for the message
    const parts = [];
    for (let at = 0; at < size;) {
      const part = bytes(N().sharedPart(id, i, at));
      if (!part.length) break;
      parts.push(part);
      at += part.length;
      await new Promise((ok) => setTimeout(ok)); // the screen keeps moving
    }
    const file = new File(parts, name, { type: mime });
    if (file.size === size && size > 0) out.push(file);
  }
  N().sharedDone(id);
  return out;
}

async function fromCache() {
  if (!window.caches || !(await caches.has(CACHE))) return [];
  const cache = await caches.open(CACHE);
  const out = [];
  for (const key of await cache.keys()) {
    const r = await cache.match(key);
    const name = decodeURIComponent(r.headers.get('X-Name') || 'file');
    const size = Number(r.headers.get('X-Size'));
    const blob = await r.blob();
    if (blob.size === size) out.push(new File([blob], name, { type: blob.type })); else out.push({ name, size });
  }
  await caches.delete(CACHE);
  return out;
}

let busy = Promise.resolve([]);
/** Gives each shared file once, even when two parts of the app ask at the same time. */
export function takeShared() {
  busy = busy.catch(() => []).then(() => (N()?.shared ? fromShell() : N() ? [] : fromCache())).catch(() => []);
  return busy;
}
