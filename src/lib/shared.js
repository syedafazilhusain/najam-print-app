// Files sent to the app with "Share" in WhatsApp, Gmail or the file manager.
// The Android shell keeps them itself; for Chrome's installed app the service worker keeps them in a cache.
const N = () => window.NajamNative;
const CACHE = 'najam-shared';

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function fromShell() {
  const got = N().shared();
  if (!got) return [];
  const { id, files } = JSON.parse(got);
  const out = [];
  for (let i = 0; i < files.length; i += 1) {
    const { name, mime, size } = files[i];
    if (size > 25 * 1048576) { out.push({ name, size }); continue; } // too big: only the name, for the message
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

/* ---------- files the customer forwarded to the shop on WhatsApp: the bot's link carries a token ---------- */
const WA = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/whatsapp`;
const USED = 'najam-wa-used'; // opening the same link again must not add everything twice
const used = () => { try { return JSON.parse(localStorage.getItem(USED)) || []; } catch { return []; } };

/** The token waiting to be collected, or ''. */
export function waToken() {
  const t = N()?.link?.() || window.location.hash.match(/^#wa=([0-9a-f]{64})$/)?.[1] || '';
  if (!/^[0-9a-f]{64}$/.test(t)) return '';
  if (!used().includes(t)) return t;
  waClear();
  return '';
}
export function waClear(t) {
  N()?.linkDone?.();
  if (window.location.hash.startsWith('#wa=')) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (t) try { localStorage.setItem(USED, JSON.stringify([t, ...used()].slice(0, 20))); } catch { /* private mode */ }
}
/** The files, or 'old' when the link has ended. Throws when the internet fails, so it can be tried again. */
export async function waFiles(t) {
  const r = await fetch(`${WA}?t=${t}`);
  if (r.status === 404) return 'old';
  if (!r.ok) throw new Error('wa');
  const { files } = await r.json();
  return Promise.all(files.map(async (f) => {
    const got = await fetch(f.url);
    if (!got.ok) throw new Error('wa');
    return new File([await got.blob()], f.name, { type: f.mime });
  }));
}
