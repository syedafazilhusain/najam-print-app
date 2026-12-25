import { createClient } from '@supabase/supabase-js';
import { readJson, sha256 } from './hash';
import { deviceName, isApp, phoneKey } from './native';
import { HOURS } from './hours';
import { DELIVERY } from './delivery';
import { cleanLook } from './look';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const BUCKET = 'print-files';

// Owner and customer keep separate sessions, so opening the customer app on the
// shop PC never signs the owner out (both live on the same web address).
const clients = {};
export function db(role) {
  if (!clients[role]) {
    clients[role] = createClient(URL_, KEY, {
      auth: { storageKey: `najam-${role}-session`, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return clients[role];
}

/* ---------- sessions ---------- */

export async function hasSession(role) {
  const { data } = await db(role).auth.getSession();
  return data?.session || null;
}

// Each customer phone gets its own private id. customerLogin ties it to a mobile number.
export async function ensureCustomer() {
  const existing = await hasSession('customer');
  if (existing) return existing.user.id;
  const { data, error } = await db('customer').auth.signInAnonymously();
  if (error) throw error;
  return data.user.id;
}

// Puts this phone on the shop's list. The database lets no unlisted or removed phone in.
export async function isOwner(app) {
  const key = readJson('najam_alert_owner')?.key;
  const { data, error } = await db('owner').rpc('owner_checkin', { p_name: deviceName(), p_app: app || (isApp() ? 'app' : 'web'), p_key_hash: key ? await sha256(key) : null });
  if (error) throw error;
  return data === true;
}

export async function ownerLogin(email, password) {
  const { error } = await db('owner').auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    return /invalid/i.test(error.message) ? 'Email or password is wrong.' : `Could not log in: ${error.message}`;
  }
  try {
    if (await isOwner()) return null;
  } catch (e) {
    return `Could not check this account: ${e.message}`;
  }
  await ownerLogout();
  return 'This account is not a shop owner account.';
}

const sessionId = (s) => { try { return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).session_id; } catch { return null; } };
export async function ownerLogout() {
  const id = sessionId(await hasSession('owner'));
  if (id) await db('owner').rpc('remove_owner_device', { p_session: id }); // no longer listed; harmless if offline
  await db('owner').auth.signOut({ scope: 'local' });
}

export async function fetchDevices() {
  const me = sessionId(await hasSession('owner'));
  const { data, error } = await db('owner').from('owner_devices').select('session_id,name,app,first_seen,last_seen').is('removed_at', null).order('last_seen', { ascending: false });
  if (error) throw error;
  return data.map((d) => ({ id: d.session_id, name: d.name, app: d.app, firstSeen: d.first_seen, lastSeen: d.last_seen, mine: d.session_id === me })).sort((a, b) => b.mine - a.mine);
}
export async function removeDevice(id) {
  const { error } = await db('owner').rpc('remove_owner_device', { p_session: id });
  if (error) throw error;
}

/* ---------- offers ---------- */

const mapOffer = (o) => ({ id: o.id, title: o.title, body: o.body, startsAt: o.starts_at, endsAt: o.ends_at, bwRate: o.bw_rate == null ? null : Number(o.bw_rate) });
export async function fetchOffers(role, all = false) {
  let q = db(role).from('offers').select('id,title,body,starts_at,ends_at,bw_rate').order('id', { ascending: false }).limit(20);
  if (!all) q = q.gt('ends_at', new Date().toISOString());
  const { data, error } = await q;
  if (error) throw error;
  return data.map(mapOffer);
}
export async function sendOffer({ title, body, length, start, bwRate }) {
  const from = start || new Date();
  const { error } = await db('owner').from('offers').insert({ title, body, starts_at: from.toISOString(), ends_at: endOf(from, length, Boolean(start)).toISOString(), bw_rate: bwRate || null });
  if (error) throw error;
}
// length: '1d', '7d', '1m' or '2m'. An offer for a date runs till midnight of its last day.
export function endOf(from, length, dated) {
  const n = parseInt(length, 10);
  const end = new Date(from);
  if (dated) end.setHours(0, 0, 0, 0);
  if (length.endsWith('m')) end.setMonth(end.getMonth() + n); else end.setDate(end.getDate() + n);
  return end;
}
// Ends it now but keeps it on the list, so orders placed while it ran still have their right price.
export async function stopOffer(id) {
  const { data, error } = await db('owner').from('offers').update({ ends_at: new Date().toISOString() }).eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw new Error('offer not found');
}
export async function removeOffer(id) {
  const { error } = await db('owner').from('offers').delete().eq('id', id);
  if (error) throw error;
}
export function subscribeOffers(role, onChange) {
  const client = db(role);
  const channel = client.channel(`offers-${role}`).on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, (p) => onChange(p.eventType === 'INSERT' ? mapOffer(p.new) : null)).subscribe();
  return () => client.removeChannel(channel);
}
export const ownerChangePassword = (password) => db('owner').auth.updateUser({ password });

/* ---------- customer details ---------- */

// 'asked': this number has orders from another phone, and the shop now decides if this phone may see them.
export async function customerLogin({ name, phone }) {
  await ensureCustomer();
  const { data, error } = await db('customer').rpc('customer_login', { p_name: name, p_phone: phone });
  if (error) throw error;
  const seen = await markPhone().catch(() => null);
  return data === 'asked' ? seen || data : data;
}
// Tells the database which phone this is, so its old orders return after a reinstall. 'ok' when nothing is left to ask the shop.
export async function markPhone() {
  const key = phoneKey();
  if (!key || !await hasSession('customer')) return null;
  const { data, error } = await db('customer').rpc('phone_mark', { p_key: await sha256(`najam-customer:${key}`) });
  if (error) throw error;
  return data === 'none' ? null : data;
}

// Saved addresses also live with the customer's details, so they return after a reinstall.
export async function sendPlaces(places) {
  if (!await hasSession('customer')) return;
  const { error } = await db('customer').rpc('save_my_places', { p_places: places });
  if (error) throw error;
}
export async function bringPlaces() {
  if (!await hasSession('customer')) return null;
  const { data, error } = await db('customer').rpc('my_places');
  if (error) throw error;
  return data;
}

// 'open': an approved order is still going on, so nothing was deleted.
export async function deleteAccount() {
  const { data, error } = await db('customer').rpc('delete_my_account');
  if (error) throw error;
  if (data === 'done') await db('customer').auth.signOut({ scope: 'local' }).catch(() => {});
  return data;
}

export async function fetchRestoreAsks() {
  const { data, error } = await db('owner').from('customers').select('user_id,name,phone,asked_at').not('asked_at', 'is', null).order('asked_at');
  if (error) throw error;
  return data.map((c) => ({ userId: c.user_id, name: c.name, phone: c.phone, askedAt: c.asked_at }));
}
export async function answerRestore(userId, allow) {
  const { error } = await db('owner').rpc('answer_restore', { p_user: userId, p_allow: allow });
  if (error) throw error;
}

export async function fetchCustomers() {
  const PAGE = 1000;
  const all = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db('owner').from('customers').select('user_id,name,phone,created_at').order('created_at', { ascending: false }).order('user_id').range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data.map((c) => ({ userId: c.user_id, name: c.name, phone: c.phone, createdAt: c.created_at })));
    if (data.length < PAGE) return all;
  }
}

/* ---------- phones that use the app, and the survey for other cities ---------- */

export async function phoneCheckin({ id, device, app, version }) {
  await hasSession('customer'); // a fresh login goes along with it
  const { error } = await db('customer').rpc('phone_checkin', { p_id: id, p_device: device, p_app: app, p_version: version });
  if (error) throw error;
}
// The database works out the distance itself and keeps only the answer, not the place.
export async function phoneArea({ id, lat, lng }) {
  const { error } = await db('customer').rpc('phone_area', { p_id: id, p_lat: lat, p_lng: lng });
  if (error) throw error;
}
export async function submitInterest({ id, name, city, address, lat, lng }) {
  const { error } = await db('customer').rpc('submit_interest', { p_id: id, p_name: name, p_city: city, p_address: address, p_lat: lat ?? null, p_lng: lng ?? null });
  if (error) throw error;
}
async function allRows(table, columns, order) {
  const PAGE = 1000;
  const all = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db('owner').from(table).select(columns).order(order[0], { ascending: false }).order(order[1]).range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}
export const fetchPhones = async () => (await allRows('app_phones', 'id,user_id,device,app,version,area,first_seen,last_seen', ['last_seen', 'id']))
  .map((p) => ({ id: p.id, userId: p.user_id, device: p.device, app: p.app, version: p.version, area: p.area, firstSeen: p.first_seen, lastSeen: p.last_seen }));
export const fetchInterest = async () => (await allRows('city_interest', 'phone_id,name,city,address,lat,lng,created_at', ['created_at', 'phone_id']))
  .map((r) => ({ id: r.phone_id, name: r.name, city: r.city, address: r.address, lat: r.lat, lng: r.lng, createdAt: r.created_at }));
export async function removeInterest(id) {
  const { error } = await db('owner').from('city_interest').delete().eq('phone_id', id);
  if (error) throw error;
}

export function subscribeAsks(onChange) {
  const client = db('owner');
  const channel = client.channel('customers-owner').on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, onChange).subscribe();
  return () => client.removeChannel(channel);
}

/* ---------- files ---------- */

const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', webm: 'audio/webm', m4a: 'audio/mp4', ogg: 'audio/ogg',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };

// onPart(0 to 1) tells how much has gone.
export async function uploadOrderFile(uid, code, file, onPart) {
  const safe = (file.name || 'file').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
  const ext = safe.split('.').pop().toLowerCase();
  const path = `orders/${uid}/${code}/${Date.now()}-${safe}`;
  const token = (await hasSession('customer'))?.access_token;
  await new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${URL_}/storage/v1/object/${BUCKET}/${path}`);
    x.setRequestHeader('authorization', `Bearer ${token}`);
    x.setRequestHeader('apikey', KEY);
    x.setRequestHeader('x-upsert', 'false');
    x.setRequestHeader('cache-control', 'max-age=3600');
    x.setRequestHeader('content-type', MIME[ext] || file.type || 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onPart?.(e.loaded / e.total); };
    x.onload = () => { if (x.status < 300) ok(); else { let m = ''; try { m = JSON.parse(x.responseText).message; } catch { /* no words */ } no(new Error(m || `Upload ${x.status}`)); } };
    x.onerror = () => no(new Error('The internet stopped'));
    x.send(file);
  });
  return path;
}

export async function getSignedDownloadUrl(role, storagePath, downloadName) {
  const { data, error } = await db(role)
    .storage.from(BUCKET)
    .createSignedUrl(storagePath, 3600, downloadName ? { download: downloadName } : undefined);
  return error ? null : data?.signedUrl || null;
}

// Where someone lives is not kept after the order is done; the charges stay for the accounts.
export const withoutAddress = ({ km, charge, handling }) => ({ km, charge, handling });

// Removes the documents of finished orders. The order and its amount stay for the accounts.
export async function removeOrderFiles(order) {
  const paths = [...order.items.map((i) => i.storagePath), order.voicePath].filter(Boolean);
  if (!paths.length) return true;
  const { error } = await db('owner').storage.from(BUCKET).remove(paths);
  if (error) return false;
  const items = order.items.map(({ storagePath, ...rest }) => ({ ...rest, fileDeleted: true }));
  // Notes and voice go too: they can hold a PDF password.
  const res = await db('owner').from('print_orders').update({ items, notes: '', ...(order.voicePath && { voice_path: null }), ...(order.delivery && { delivery: withoutAddress(order.delivery) }) }).eq('id', order.id);
  return !res.error;
}

/* ---------- orders ---------- */

export function mapRowToOrder(row) {
  return {
    id: row.id,
    userId: row.user_id || null,
    code: row.code,
    customerName: row.customer_name || 'Customer',
    customerPhone: row.customer_phone || '',
    notes: row.notes || '',
    voicePath: row.voice_path || null,
    delivery: row.delivery || null, // { lat, lng, km, address, charge, handling }
    status: row.status || 'pending',
    totalAmount: Number(row.total_amount) || 0,
    priceWas: row.price_was == null ? null : Number(row.price_was),
    priceNote: row.price_note || '',
    payState: row.pay_state || null, // claimed, paid or missing
    payRef: row.pay_ref || '',
    paidAt: row.paid_at || null,
    cancelledBy: row.cancelled_by || '', // 'customer', or empty for the shop
    cancelNote: row.cancel_note || '',
    hidden: Boolean(row.customer_hidden), // the customer removed it from their own list
    totalSavings: Number(row.total_savings) || 0,
    totalSheets: Number(row.total_sheets) || 0,
    items: Array.isArray(row.items) ? row.items : [],
    createdAt: row.created_at,
    deliveredAt: row.delivered_at || (row.status === 'delivered' ? row.updated_at : null),
  };
}

export async function createOrder(uid, order) {
  const { data, error } = await db('customer')
    .from('print_orders')
    .insert({
      user_id: uid,
      code: order.code,
      customer_name: order.customerName,
      customer_phone: order.customerPhone,
      notes: order.notes,
      payment_mode: 'COD',
      status: 'pending',
      total_amount: order.totalAmount,
      total_savings: order.totalSavings,
      total_impressions: order.totalImpressions,
      total_sheets: order.totalSheets,
      sent_to_phone: '',
      items: order.items,
      ...(order.voicePath && { voice_path: order.voicePath }),
      ...(order.delivery && { delivery: order.delivery }),
    })
    .select()
    .single();
  if (error) throw error;
  return mapRowToOrder(data);
}

// The database decides which rows come back: a customer gets only their own.
export async function fetchOrders(role) {
  const PAGE = 1000;
  const all = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db(role)
      .from('print_orders')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all.map(mapRowToOrder);
  }
}

export async function updateOrderStatus(id, status, why) {
  const { data, error } = await db('owner').from('print_orders').update({ status, ...(why && { cancel_note: why.slice(0, 200) }) }).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('not allowed');
  return mapRowToOrder(data);
}

export async function changePrice(order, amount, note) {
  const { data, error } = await db('owner').from('print_orders').update({ total_amount: amount, price_was: order.priceWas ?? order.totalAmount, price_note: note || null }).eq('id', order.id).select().single();
  if (error) throw error;
  return mapRowToOrder(data);
}

// The customer says it is paid; only the shop can say that the money came.
export async function claimPayment(id, ref) {
  const { data, error } = await db('customer').rpc('claim_payment', { p_order: id, p_ref: ref || null });
  if (error) throw error;
  if (!data) throw new Error('order not found');
}
// 'cancelled', or the state it is in because the shop was faster.
export async function cancelMyOrder(id) {
  const { data, error } = await db('customer').rpc('cancel_my_order', { p_order: id });
  if (error) throw error;
  return data;
}
// Removes finished orders from the customer's list only; without an id, all of them.
export async function hideOrders(id) {
  const { error } = await db('customer').rpc('hide_orders', { p_order: id || null });
  if (error) throw error;
}
export async function setPayState(id, state) {
  const { data, error } = await db('owner').from('print_orders').update({ pay_state: state }).eq('id', id).select().single();
  if (error) throw error;
  return mapRowToOrder(data);
}

export function subscribeOrders(role, onRow, onState) {
  const client = db(role);
  let channel;
  let stopped = false;
  client.realtime.setAuth().then(() => {
    if (stopped) return;
    channel = client
      .channel(`orders-${role}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'print_orders' }, (p) => {
        if (p.new?.id) onRow(mapRowToOrder(p.new), p.eventType);
      })
      .subscribe((s) => onState?.(s === 'SUBSCRIBED'));
  });
  return () => {
    stopped = true;
    if (channel) client.removeChannel(channel);
  };
}

/* ---------- shop settings ---------- */

export function mapRowToSettings(row) {
  return {
    forceStatus: row.force_status || 'auto',
    announcement: row.announcement || '',
    bulkThreshold: Number(row.bulk_threshold) || 50,
    bulkRate: Number(row.bulk_rate ?? 1.5),
    paperSizes: Array.isArray(row.paper_sizes) ? row.paper_sizes : [],
    addOns: Array.isArray(row.add_ons) ? row.add_ons : [],
    delivery: { ...DELIVERY, ...row.delivery },
    upi: row.upi || '',
    hours: { ...HOURS, ...row.hours },
    look: cleanLook(row.look),
  };
}

export async function fetchSettings(role) {
  const { data, error } = await db(role).from('shop_settings').select('*').eq('id', 'main').maybeSingle();
  if (error) throw error;
  return data ? mapRowToSettings(data) : null;
}

export async function saveSettings(s, admin) {
  const { data, error } = await db('owner')
    .from('shop_settings')
    .upsert(
      {
        id: 'main',
        announcement: s.announcement.trim(),
        bulk_threshold: Math.max(1, parseInt(s.bulkThreshold, 10) || 50),
        bulk_rate: Math.max(0, Number(s.bulkRate) || 0),
        paper_sizes: s.paperSizes,
        add_ons: s.addOns,
        delivery: s.delivery,
        ...(admin && { upi: s.upi.trim() || null }), // the database lets only the admin change it
      },
      { onConflict: 'id' }
    )
    .select()
    .single();
  if (error) throw error;
  return mapRowToSettings(data);
}

// Kept apart from the rates, so saving one never puts back an old copy of the other.
export async function saveHours({ status, hours }) {
  const { data, error } = await db('owner').from('shop_settings').update({ force_status: status, hours }).eq('id', 'main').select().single();
  if (error) throw error;
  return mapRowToSettings(data);
}

/* ---------- how the customer app looks ---------- */
/* ---------- admin ---------- */
const ask = async (name, args) => { const { data, error } = await db('owner').rpc(name, args); if (error) throw error; return data; };
export const adminState = () => ask('admin_state');
export const adminEnter = (pin) => ask('admin_enter', { p_pin: pin });
export const adminChangePin = (pin) => ask('admin_change_pin', { p_pin: pin });
export const undoChange = (id, force = false) => ask('admin_undo', { p_id: id, p_force: force });
export async function fetchChanges(many = 100) {
  const { data, error } = await db('owner').from('shop_log').select('*').order('id', { ascending: false }).limit(many);
  if (error) throw error;
  return data.map((l) => ({ id: l.id, at: l.at, who: l.who, byAdmin: l.by_admin, kind: l.kind, ref: l.ref, name: l.name, act: l.act, old: l.old, new: l.new, undoneAt: l.undone_at }));
}
export function subscribeChanges(onChange) {
  const client = db('owner');
  const channel = client.channel('shop-log').on('postgres_changes', { event: '*', schema: 'public', table: 'shop_log' }, onChange).subscribe();
  return () => client.removeChannel(channel);
}
export async function saveLook(look) {
  const { data, error } = await db('owner').from('shop_settings').update({ look }).eq('id', 'main').select().single();
  if (error) throw error;
  return mapRowToSettings(data);
}
export async function addMedia(folder, file, ext) {
  const path = `${folder}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await db('owner').storage.from('app-media').upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return path;
}
export async function dropMedia(paths) {
  if (paths.length) await db('owner').storage.from('app-media').remove(paths);
}

export function subscribeSettings(role, onChange) {
  const client = db(role);
  const channel = client
    .channel(`settings-${role}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shop_settings' }, (p) => {
      if (p.new?.id === 'main') onChange(mapRowToSettings(p.new));
    })
    .subscribe();
  return () => client.removeChannel(channel);
}
