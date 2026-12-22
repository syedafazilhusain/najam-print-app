// Alerts while the app is closed. The Android shell keeps a small watcher running that asks
// the database for new orders. It gets its own random key, never the login: the key can only
// read what needs an alert and, for the shop, approve or reject. Logging out removes it.
import { db, hasSession } from './supabase';
import { randomHex, readJson, sha256 } from './hash';

const N = () => window.NajamNative;
const slot = (role) => `najam_alert_${role}`;
export const canWatch = () => Boolean(N()?.watch);
export const alertState = () => { try { return JSON.parse(N().alertState()); } catch { return null; } };
export const fixAlerts = () => N()?.fixAlerts?.();
export const testAlert = () => N()?.testAlert?.();
export const clearAlert = (id) => N()?.clearAlert?.(id);

export async function startAlerts(role, texts = {}) {
  if (!canWatch()) return false;
  const session = await hasSession(role);
  if (!session) return false;
  let saved = readJson(slot(role));
  if (saved?.uid !== session.user.id) saved = { uid: session.user.id, key: randomHex(32) };
  const { error } = await db(role).from('device_keys').insert({ user_id: saved.uid, key_hash: await sha256(saved.key) });
  if (error && error.code !== '23505') throw error; // 23505: this phone is already registered
  localStorage.setItem(slot(role), JSON.stringify(saved));
  N().watch(JSON.stringify({ role, key: saved.key, url: import.meta.env.VITE_SUPABASE_URL, api: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, ...texts }));
  return true;
}

export async function stopAlerts(role) {
  N()?.unwatch?.();
  try {
    const saved = readJson(slot(role));
    localStorage.removeItem(slot(role));
    if (saved) await db(role).from('device_keys').delete().eq('key_hash', await sha256(saved.key));
  } catch { /* offline: the watcher has already forgotten the key */ }
}

// Offers reach a closed app through a check the phone runs now and then. last: the newest one already seen here.
export function watchOffers(last) {
  N()?.offers?.(JSON.stringify({ last, url: import.meta.env.VITE_SUPABASE_URL, api: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY }));
}
