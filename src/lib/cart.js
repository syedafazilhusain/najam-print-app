// The files someone has added stay on their phone until the order is placed. Without this, a phone that
// closes the app while they fetch the next file from WhatsApp would lose the first one.
const KEEP_MS = 24 * 3600000; // a file added at night is there when the shop opens
let opening = null;
const db = () => {
  opening = opening || new Promise((ok, no) => {
    const r = indexedDB.open('najam-cart', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('raw'); r.result.createObjectStore('list'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return opening;
};
const done = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

const stored = new Set(); // ids whose file is already written
let turn = Promise.resolve();
export function saveCart(files) {
  turn = turn.then(async () => {
    const d = await db();
    const t = d.transaction(['raw', 'list'], 'readwrite');
    const raw = t.objectStore('raw');
    for (const f of files) if (!stored.has(f.id)) { raw.put(f.rawFile, f.id); stored.add(f.id); }
    for (const id of [...stored]) if (!files.some((f) => f.id === id)) { raw.delete(id); stored.delete(id); }
    t.objectStore('list').put({ at: Date.now(), files: files.map(({ rawFile, ...rest }) => rest) }, 'cart');
    await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
  }).catch(() => {}); // no room or private mode: the files stay only while the app is open
  return turn;
}

export async function loadCart() {
  try {
    const d = await db();
    const s = (name) => d.transaction(name).objectStore(name);
    const cart = await done(s('list').get('cart'));
    for (const id of await done(s('raw').getAllKeys())) stored.add(id); // leftovers go with the next save
    if (!cart || Math.abs(Date.now() - cart.at) > KEEP_MS) return [];
    const out = [];
    for (const f of cart.files) {
      const rawFile = await done(s('raw').get(f.id));
      if (rawFile && rawFile.size === f.fileSize) out.push({ ...f, rawFile });
    }
    return out;
  } catch { return []; }
}
