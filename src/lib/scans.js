// Finished scans and the one in progress. They stay in this phone's own storage and are never sent anywhere.
let opening = null;
const db = () => {
  opening = opening || new Promise((ok, no) => {
    const r = indexedDB.open('najam-scans', 2);
    r.onupgradeneeded = (e) => { if (e.oldVersion < 1) { r.result.createObjectStore('done', { keyPath: 'id' }); r.result.createObjectStore('draft'); } r.result.createObjectStore('past'); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; ok(r.result); };
    r.onerror = () => no(r.error);
  });
  return opening;
};
const run = async (name, mode, go) => {
  const t = (await db()).transaction(name, mode);
  const r = go(t.objectStore(name));
  return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
};
const quiet = (p, d) => p.catch(() => d); // private mode or a full phone: the scanner works, it just keeps nothing

const KEEP = 60;
export const allScans = () => quiet(run('done', 'readonly', (s) => s.getAll()).then((l) => l.sort((a, b) => b.at - a.at)), []);
export async function keepScan(scan) {
  await quiet(run('done', 'readwrite', (s) => s.put(scan)));
  const old = (await allScans()).slice(KEEP);
  if (old.length) await quiet(run('done', 'readwrite', (s) => { old.forEach((x) => s.delete(x.id)); }));
  old.forEach((x) => dropPast(x.id));
}
export const dropScan = (id) => { dropPast(id); return quiet(run('done', 'readwrite', (s) => s.delete(id))); };

/* Earlier and undone versions of a file, so that undo and redo still work when it is opened again another day.
   The very first version always stays; of the others the newest, as long as they are not too big together. */
const MOST = 8; const HEAVY = 60e6;
export function trimPast(l) {
  const out = [...l];
  while (out.length > 1 && (out.length > MOST || out.reduce((s, b) => s + b.length, 0) > HEAVY)) out.splice(out.length > 2 ? 1 : 0, 1);
  return out;
}
export const getPast = (id) => quiet(run('past', 'readonly', (s) => s.get(id)).then((h) => h || { past: [], next: [] }), { past: [], next: [] });
export const keepPast = (id, past, next) => quiet(run('past', 'readwrite', (s) => (past.length || next.length ? s.put({ past, next }, id) : s.delete(id))));
const dropPast = (id) => quiet(run('past', 'readwrite', (s) => s.delete(id)));

export const getScan = (id) => quiet(run('done', 'readonly', (s) => s.get(id)), null);

// Photos are big, so the draft is written a moment after the last change and not at every tap.
let turn = Promise.resolve(); let wait = null;
const put = (d) => { turn = turn.then(() => quiet(run('draft', 'readwrite', (s) => (d ? s.put(d, 'now') : s.delete('now'))))); return turn; };
export const saveDraft = (d) => { clearTimeout(wait); if (!d) { put(null); return; } wait = setTimeout(() => put(d), 900); };
export const loadDraft = () => quiet(run('draft', 'readonly', (s) => s.get('now')).then((d) => (d && Date.now() - d.at < 24 * 3600000 && d.pages?.length ? d : null)), null);

// Some phones close the app while the camera is open. This mark opens the scanner again, with its pages.
const MARK = 'najam_scan_open';
export const markOpen = (on) => { try { if (on) localStorage.setItem(MARK, String(Date.now())); else localStorage.removeItem(MARK); } catch { /* private mode */ } };
export const wasOpen = () => { try { return Date.now() - Number(localStorage.getItem(MARK) || 0) < 10 * 60000; } catch { return false; } };
