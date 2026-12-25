import { SHOP_LAT, SHOP_LNG, kmFromShop } from './delivery';

/* ---------- Home, Office and one more, kept on this phone ---------- */
const KEY = 'najam_places';
export const KINDS = ['home', 'office', 'other'];
const good = (p) => Boolean(p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && p.address);

export function loadPlaces(orders = []) {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable */ }
  if (!p) { // nothing saved yet: the address of the last delivery, also after a reinstall
    let old = null;
    try { old = JSON.parse(localStorage.getItem('najam_home')); } catch { /* unreadable */ }
    if (!good(old)) old = orders.filter((o) => good(o.delivery)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]?.delivery;
    p = good(old) ? { home: { lat: old.lat, lng: old.lng, address: old.address } } : {};
  }
  const out = {};
  for (const k of KINDS) if (good(p[k])) out[k] = { lat: p[k].lat, lng: p[k].lng, address: p[k].address };
  // The place chosen without an address: only shown at the top, and the first point on the map for a delivery.
  if (Number.isFinite(p.here?.lat) && Number.isFinite(p.here?.lng)) out.here = { lat: p.here.lat, lng: p.here.lng, name: String(p.here.name || ''), about: String(p.here.about || ''), at: Number(p.here.at) || 0 };
  out.main = out[p.main] ? p.main : KINDS.find((k) => out[k]) || 'home';
  return out;
}
// Only the saved addresses, without the last GPS place.
export const keptPlaces = (p) => Object.fromEntries(KINDS.filter((k) => p?.[k]).map((k) => [k, p[k]]));
export function savePlaces(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); localStorage.removeItem('najam_home'); } catch { /* full */ }
  return p;
}

/* ---------- "20.9432, 77.7409", 20°56'35"N 77°44'27"E, or a Google Maps link ---------- */
export function parseSpot(text) {
  let s = text.trim();
  try { s = decodeURIComponent(s); } catch { /* a stray % */ }
  const ok = (a, b) => { const lat = Number(a); const lng = Number(b); return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng) ? { lat: +lat.toFixed(6), lng: +lng.toFixed(6) } : null; };
  const n = '(-?\\d{1,3}\\.\\d+)';
  const link = s.match(new RegExp(`!3d${n}!4d${n}`)) || s.match(new RegExp(`[?&](?:q|query|ll|destination|daddr)=(?:loc:)?${n},\\s*\\+?${n}`)) || s.match(new RegExp(`@${n},${n}`)) || s.match(new RegExp(`/${n},\\+?\\s*${n}`));
  if (link) return ok(link[1], link[2]);
  const dms = [...s.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*([\d.]+)\s*(?:"|″|”|'')\s*([NSEW])/gi)];
  if (dms.length === 2) { const v = dms.map((m) => (+m[1] + m[2] / 60 + m[3] / 3600) * (/[SW]/i.test(m[4]) ? -1 : 1)); return ok(v[0], v[1]); }
  const m = s.match(/^\D{0,12}?(-?\d{1,3}(?:\.\d+)?)\s*°?\s*[NS]?[\s,;]+\D{0,12}?(-?\d{1,3}(?:\.\d+)?)\s*°?\s*[EW]?\s*$/i);
  return m && /\./.test(m[0]) ? ok(m[1], m[2]) : null;
}
export const shortMapsLink = (s) => /maps\.app\.goo\.gl|goo\.gl\/maps|share\.google|g\.co\//i.test(s);

/* ---------- search by name, forgiving about spelling ---------- */
// Jamil / Jameel / Jamill, Chowk / Chauk, Gadge / Gaadge sound the same here.
const sound = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ee|ii|ea/g, 'i').replace(/oo|uu/g, 'u').replace(/aa/g, 'a').replace(/au|ow|ou/g, 'o')
  .replace(/ph/g, 'f').replace(/z/g, 'j').replace(/w/g, 'v').replace(/q|ck/g, 'k').replace(/y/g, 'i').replace(/([bcdgjkpst])h/g, '$1').replace(/(.)\1+/g, '$1');
const words = (s) => s.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(sound).filter(Boolean);
function off(a, b) { // letters that differ
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function match(q, name) { // 0 = no match, higher = closer
  const whole = q.join(''); // raj kamal = rajkamal
  if (whole.length > 5 && name.join('').includes(whole)) return 2.9;
  let sum = 0;
  for (const w of q) {
    let best = 0;
    for (const n of name) {
      if (n === w) best = Math.max(best, 3);
      else if (w.length > 1 && n.startsWith(w)) best = Math.max(best, 2.4);
      else if (w.length > 3 && off(w, n) <= (w.length > 7 ? 2 : 1)) best = Math.max(best, 1.8);
    }
    if (!best) return 0;
    sum += best;
  }
  return sum / q.length;
}

export const fuzzy = (q, text) => { const w = words(q); return w.length ? match(w, words(text)) : 0; };

const OWN = [['Jameel Colony / Jamil Colony / Transport Nagar', 'Najam Cyber Cafe', SHOP_LAT, SHOP_LNG]];
let list = null;
export async function loadNames() {
  if (list) return;
  try {
    const r = await fetch('./places.json');
    const rows = r.ok ? await r.json() : [];
    list = [...OWN, ...rows].map(([name, about, lat, lng]) => ({ name, about, lat, lng, w: words(name) }));
  } catch { /* offline, or no list: only the online search */ }
}
export function searchNames(text) {
  const q = words(text).filter((w, _, all) => all.length === 1 || !['amravati', 'maharastra'].includes(w));
  if (!q.length || q.join('').length < 2) return [];
  return (list || OWN.map(([name, about, lat, lng]) => ({ name, about, lat, lng, w: words(name) })))
    .map((p) => ({ ...p, s: match(q, p.w) - p.w.length * 0.03 - kmFromShop(p.lat, p.lng) * 0.02 })).filter((p) => p.s > 0.9)
    .sort((a, b) => b.s - a.s).slice(0, 6).map(({ name, about, lat, lng }) => ({ name, about, lat, lng }));
}

// OpenStreetMap's own search: only when the person presses Search, at most one request a second.
let last = 0;
async function ask(q) {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const d = 0.13;
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', q, limit: 6, countrycodes: 'in', bounded: 1, viewbox: [SHOP_LNG - d, SHOP_LAT + d, SHOP_LNG + d, SHOP_LAT - d].join(',') })}`, { signal: AbortSignal.timeout?.(9000) });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()).map((x) => {
    const parts = x.display_name.split(', ');
    return { name: x.name || parts[0], about: parts.slice(1, 4).filter((p) => p !== x.name && !/^\d+$/.test(p)).join(', '), lat: +(+x.lat).toFixed(6), lng: +(+x.lon).toFixed(6) };
  });
}
export async function searchOnline(text) {
  const q = text.trim().replace(/[,\s]*\b(amravati|maharashtra|india)\b[,\s]*/gi, ' ').trim() || text.trim();
  const tries = [q];
  const main = q.split(/\s+/).filter((w) => !/^(near|opp|opposite|behind|road|rd|street|gali|lane|house|plot|flat|no|the|ke|ka|ki|paas|pass)\.?$/i.test(w) && !/\d/.test(w));
  if (main.length && main.join(' ') !== q) tries.push(main.join(' '));
  if (main.length > 2) tries.push(main.slice(-2).join(' '));
  for (const t of [...new Set(tries)]) { const found = await ask(t); if (found.length) return found; }
  return [];
}
/* ---------- any town in India, for the survey ---------- */
async function osm(path, more) {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const r = await fetch(`https://nominatim.openstreetmap.org/${path}?${new URLSearchParams({ format: 'jsonv2', addressdetails: 1, 'accept-language': 'en', ...more })}`, { signal: AbortSignal.timeout?.(9000) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
const town = (a = {}) => a.city || a.town || a.municipality || a.village || a.city_district || a.county || a.state_district || a.state || '';
const place = (x) => {
  const city = town(x.address).replace(/ (Municipal Corporation|Taluka|Tahsil|Tehsil|City|District)$/i, '');
  const name = x.name || x.display_name.split(', ')[0];
  return { name, about: x.display_name.split(', ').filter((p) => p !== name && p !== 'India' && !/^\d+$/.test(p)).slice(-3).join(', '), city, lat: +(+x.lat).toFixed(6), lng: +(+x.lon).toFixed(6) };
};
export const searchIndia = async (q) => (await osm('search', { q: q.trim(), limit: 6, countrycodes: 'in' })).map(place);
export const placeAt = async (lat, lng) => ({ ...place(await osm('reverse', { lat, lon: lng, zoom: 16 })), lat, lng });

/* A name for a spot: the colony it lies in and something close by, from the list on the phone; only else from the internet. */
const AREA = /^(neighbourhood|suburb|residential|quarter|village|hamlet|town|locality)$/;
export async function nameOf(p) {
  await loadNames();
  const far = (x) => { const k = Math.cos((p.lat * Math.PI) / 180); return Math.hypot(x.lat - p.lat, (x.lng - p.lng) * k) * 111.2; };
  const by = (test, max) => (list || []).filter((x) => test(x.about)).map((x) => ({ x, d: far(x) })).filter((o) => o.d < max).sort((a, b) => a.d - b.d)[0]?.x;
  const first = (s) => s.split(' / ')[0];
  const area = by((a) => AREA.test(a.split(', ').pop()), 0.6);
  const near = by((a) => !AREA.test(a.split(', ').pop()), 0.25);
  if (area) return { name: first(area.name), about: near ? `${first(near.name)}, Amravati` : 'Amravati' };
  try { const x = await placeAt(p.lat, p.lng); return { name: x.name, about: x.about }; } catch { return near ? { name: first(near.name), about: 'Amravati' } : { name: '', about: `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` }; }
}

export function join(a, b) {
  const out = [...a];
  for (const p of b) if (!out.some((o) => Math.abs(o.lat - p.lat) < 0.0008 && Math.abs(o.lng - p.lng) < 0.0008)) out.push(p);
  return out.slice(0, 7);
}
