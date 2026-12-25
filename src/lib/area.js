import { appVersion, deviceName, isApp } from './native';
import { kmFromShop } from './delivery';
import { hasSession, phoneArea, phoneCheckin, submitInterest } from './supabase';

// Orders are taken only in Amravati city and close around it (Badnera, Walgaon, Nandgaon Peth), up to this far from the shop.
// The database checks the same distance before it takes an order (14-orders-only-in-amravati.sql).
export const AREA_KM = 15;
export const isNear = (p) => kmFromShop(p.lat, p.lng) <= AREA_KM;

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/* Where this phone was last found: { lat, lng, at }. */
let held = null;
export function loadSpot() {
  if (held) return held;
  try { const p = JSON.parse(get('najam_spot')); if (Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && p.at) held = p; } catch { /* unreadable */ }
  return held;
}
const age = () => Date.now() - (loadSpot()?.at || 0);
export const spotOld = () => Math.abs(age()) > 3600000; // looked at again, quietly, after an hour
// An order needs a phone that was found in the area within the last day.
export const inArea = () => { const p = loadSpot(); return Boolean(p && isNear(p) && Math.abs(age()) < 86400000); };
export const farAway = () => { const p = loadSpot(); return Boolean(p && !isNear(p)); };
export const interestSent = () => get('najam_interest') === '1';

const where = (options) => new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, options));
// The place the customer chose for the order counts as much as the phone's own.
export function chosen(p) {
  const near = isNear(p);
  held = { lat: +(+p.lat).toFixed(6), lng: +(+p.lng).toFixed(6), at: Date.now() };
  set('najam_spot', JSON.stringify(held));
  checkin();
  return near;
}
// Throws 'denied', 'off' or 'rough' (the phone gave only a vague area, so nobody is let in or sent away on it).
export async function findPhone() {
  if (!navigator.geolocation) throw new Error('off');
  const p = await where({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 })
    .catch((e) => { if (e.code === 1) throw new Error('denied'); return where({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }).catch((x) => { throw new Error(x.code === 1 ? 'denied' : 'off'); }); });
  const spot = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), at: Date.now() };
  const km = kmFromShop(spot.lat, spot.lng);
  const slack = (p.coords.accuracy || 0) / 1000;
  if (slack > 1 && km - slack < AREA_KM && km + slack > AREA_KM) throw new Error('rough');
  held = spot;
  set('najam_spot', JSON.stringify(spot));
  checkin();
  return spot;
}

const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
let mine = null;
function phoneId() {
  mine = mine || get('najam_phone_id');
  if (!mine) { mine = uuid(); set('najam_phone_id', mine); }
  return mine;
}

// Chrome hides the model in its usual name, and tells it when asked.
async function device() {
  if (!isApp()) {
    const model = await navigator.userAgentData?.getHighEntropyValues?.(['model']).then((v) => v.model).catch(() => '');
    if (model) return deviceName().replace(/Android phone$/, model);
  }
  return deviceName();
}
const kind = () => (isApp() ? 'app' : window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone ? 'home' : 'web');

// Tells the shop which phones use the app. Quiet: it never holds anything up.
let running = Promise.resolve();
export function checkin(ordering) {
  running = running.catch(() => {}).then(async () => {
    if (!ordering && await hasSession('owner')) return; // the shop's own phone or computer
    await phoneCheckin({ id: phoneId(), device: await device(), app: kind(), version: appVersion() });
    if (loadSpot()) await phoneArea({ id: phoneId(), ...loadSpot() });
  });
  running.catch(() => {});
  return running;
}

export async function sendInterest(answer) {
  await phoneCheckin({ id: phoneId(), device: await device(), app: kind(), version: appVersion() });
  await submitInterest({ id: phoneId(), ...answer });
  set('najam_interest', '1');
}
