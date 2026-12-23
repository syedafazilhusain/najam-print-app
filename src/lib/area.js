import { appVersion, deviceName, isApp } from './native';
import { kmFromShop } from './delivery';
import { hasSession, phoneCheckin, submitInterest } from './supabase';

// The shop works in and around Amravati. Further than this from the shop counts as another city.
export const AREA_KM = 25;
export const isNear = (p) => kmFromShop(p.lat, p.lng) <= AREA_KM;

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/* 'amravati' or 'other', as the person said once on this phone. */
export const loadArea = () => get('najam_area');
export const saveArea = (a) => { set('najam_area', a); checkin(); };
export const interestSent = () => get('najam_interest') === '1';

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
export function checkin() {
  running = running.catch(() => {}).then(async () => {
    if (await hasSession('owner')) return; // the shop's own phone or computer
    await phoneCheckin({ id: phoneId(), device: await device(), app: kind(), version: appVersion(), area: loadArea() });
  });
  running.catch(() => {});
  return running;
}

export async function sendInterest(answer) {
  set('najam_area', 'other');
  await phoneCheckin({ id: phoneId(), device: await device(), app: kind(), version: appVersion(), area: 'other' });
  await submitInterest({ id: phoneId(), ...answer });
  set('najam_interest', '1');
}
