import { createClient } from '@supabase/supabase-js';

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

// A customer never sees a login. Their phone gets a private id on the first order.
export async function ensureCustomer() {
  const existing = await hasSession('customer');
  if (existing) return existing.user.id;
  const { data, error } = await db('customer').auth.signInAnonymously();
  if (error) throw error;
  return data.user.id;
}

export async function isOwner() {
  const { data, error } = await db('owner').rpc('is_owner');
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

export const ownerLogout = () => db('owner').auth.signOut({ scope: 'local' });
export const ownerChangePassword = (password) => db('owner').auth.updateUser({ password });

/* ---------- customer details ---------- */

export async function saveCustomer({ name, phone }) {
  const uid = await ensureCustomer();
  const { error } = await db('customer').from('customers').upsert({ user_id: uid, name, phone }, { onConflict: 'user_id' });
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

/* ---------- files ---------- */

const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', webm: 'audio/webm', m4a: 'audio/mp4', ogg: 'audio/ogg' };

export async function uploadOrderFile(uid, code, file) {
  const safe = (file.name || 'file').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
  const ext = safe.split('.').pop().toLowerCase();
  const path = `orders/${uid}/${code}/${Date.now()}-${safe}`;
  const { data, error } = await db('customer').storage.from(BUCKET).upload(path, file, {
    contentType: MIME[ext] || file.type,
    upsert: false,
  });
  if (error) throw error;
  return data.path;
}

export async function getSignedDownloadUrl(role, storagePath, downloadName) {
  const { data, error } = await db(role)
    .storage.from(BUCKET)
    .createSignedUrl(storagePath, 3600, downloadName ? { download: downloadName } : undefined);
  return error ? null : data?.signedUrl || null;
}

// Removes the documents of finished orders. The order and its amount stay for the accounts.
export async function removeOrderFiles(order) {
  const paths = [...order.items.map((i) => i.storagePath), order.voicePath].filter(Boolean);
  if (!paths.length) return true;
  const { error } = await db('owner').storage.from(BUCKET).remove(paths);
  if (error) return false;
  const items = order.items.map(({ storagePath, ...rest }) => ({ ...rest, fileDeleted: true }));
  // Notes and voice go too: they can hold a PDF password.
  const res = await db('owner').from('print_orders').update({ items, notes: '', ...(order.voicePath && { voice_path: null }) }).eq('id', order.id);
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
    status: row.status || 'pending',
    totalAmount: Number(row.total_amount) || 0,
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

export async function updateOrderStatus(id, status) {
  const { data, error } = await db('owner').from('print_orders').update({ status }).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('not allowed');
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
  };
}

export async function fetchSettings(role) {
  const { data, error } = await db(role).from('shop_settings').select('*').eq('id', 'main').maybeSingle();
  if (error) throw error;
  return data ? mapRowToSettings(data) : null;
}

export async function saveSettings(s) {
  const { data, error } = await db('owner')
    .from('shop_settings')
    .upsert(
      {
        id: 'main',
        force_status: s.forceStatus,
        announcement: s.announcement.trim(),
        bulk_threshold: Math.max(1, parseInt(s.bulkThreshold, 10) || 50),
        bulk_rate: Math.max(0, Number(s.bulkRate) || 0),
        paper_sizes: s.paperSizes,
        add_ons: s.addOns,
      },
      { onConflict: 'id' }
    )
    .select()
    .single();
  if (error) throw error;
  return mapRowToSettings(data);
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
