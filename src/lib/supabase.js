import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  : null;

const BUCKET = 'print-files';

function sanitizeFileName(name) {
  return (name || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
}

/**
 * Upload raw PDF or Image File object to Supabase Storage bucket `print-files`
 */
export async function uploadOrderFile(orderCode, rawFile) {
  if (!supabase || !rawFile) return null;
  const safeName = sanitizeFileName(rawFile.name);
  const path = `orders/${orderCode}/${Date.now()}-${safeName}`;

  const { data, error } = await supabase.storage.from(BUCKET).upload(path, rawFile, {
    cacheControl: '3600',
    contentType: rawFile.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    console.error('Supabase file upload failed:', error.message);
    return { error: error.message };
  }
  return { storagePath: data.path };
}

/**
 * Generate a 1-hour signed download URL so Shop Counter can open/download customer PDF/Image
 */
export async function getSignedDownloadUrl(storagePath, downloadFileName) {
  if (!supabase || !storagePath) return null;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, 3600, downloadFileName ? { download: downloadFileName } : undefined);

  if (error) {
    console.error('Signed URL error:', error.message);
    return null;
  }
  return data?.signedUrl || null;
}

/**
 * Convert DB row (snake_case) to UI order object (camelCase)
 */
export function mapRowToOrder(row) {
  if (!row) return null;
  const created = row.created_at ? new Date(row.created_at) : new Date();
  return {
    id: row.id,
    code: row.code,
    customerName: row.customer_name || 'Walk-in Customer',
    customerPhone: row.customer_phone || '',
    notes: row.notes || '',
    paymentMode: row.payment_mode || 'COD',
    status: row.status || 'pending',
    totalAmount: Number(row.total_amount) || 0,
    totalSavings: Number(row.total_savings) || 0,
    totalImpressions: Number(row.total_impressions) || 0,
    totalSheets: Number(row.total_sheets) || 0,
    sentToPhone: row.sent_to_phone || '',
    items: Array.isArray(row.items) ? row.items : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    dateLabel: created.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    synced: true,
  };
}

/**
 * Save a new customer order to Supabase Postgres (`public.print_orders`)
 */
export async function createCloudOrder(order) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };

  const payload = {
    code: order.code,
    customer_name: order.customerName || 'Walk-in Customer',
    customer_phone: order.customerPhone || '',
    notes: order.notes || '',
    payment_mode: order.paymentMode || 'COD',
    status: 'pending',
    total_amount: Number(order.totalAmount) || 0,
    total_savings: Number(order.totalSavings) || 0,
    total_impressions: Number(order.totalImpressions) || 0,
    total_sheets: Number(order.totalSheets) || 0,
    sent_to_phone: order.sentToPhone || '',
    items: order.items.map(({ previewUrl, rawFile, ...rest }) => rest),
  };

  const { data, error } = await supabase
    .from('print_orders')
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error('Supabase insert order failed:', error.message);
    return { data: null, error: error.message };
  }
  return { data: mapRowToOrder(data), error: null };
}

/**
 * Fetch latest 100 orders for Shop Counter
 */
export async function fetchCloudOrders() {
  if (!supabase) return { data: [], error: 'Supabase not configured' };

  const { data, error } = await supabase
    .from('print_orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    console.error('Supabase fetch orders failed:', error.message);
    return { data: [], error: error.message };
  }
  return { data: (data || []).map(mapRowToOrder), error: null };
}

/**
 * Update order status (`pending` | `printed` | `delivered` | `cancelled`)
 */
export async function updateCloudOrderStatus(code, status) {
  if (!supabase) return { error: 'Supabase not configured' };

  const { error } = await supabase
    .from('print_orders')
    .update({ status })
    .eq('code', code);

  if (error) {
    console.error('Supabase update status failed:', error.message);
    return { error: error.message };
  }
  return { error: null };
}

/**
 * Delete order and any uploaded files from Supabase Storage
 */
export async function deleteCloudOrder(code, items = []) {
  if (!supabase) return { error: 'Supabase not configured' };

  const paths = items.map((it) => it?.storagePath).filter(Boolean);
  if (paths.length > 0) {
    await supabase.storage.from(BUCKET).remove(paths).catch(() => {});
  }

  const { error } = await supabase.from('print_orders').delete().eq('code', code);
  if (error) {
    console.error('Supabase delete failed:', error.message);
    return { error: error.message };
  }
  return { error: null };
}

/**
 * Subscribe to real-time INSERT / UPDATE / DELETE changes on `public.print_orders`
 */
export function subscribeToCloudOrders(onEvent) {
  if (!supabase) return () => {};

  const channel = supabase
    .channel('print-orders-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'print_orders' },
      (payload) => {
        onEvent(payload);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Fetch live remote shop settings (rates, services, add-ons, announcements, open/closed override, PIN)
 */
export async function fetchShopSettings() {
  if (!supabase) return { data: null, error: 'Supabase not configured' };

  const { data, error } = await supabase
    .from('shop_settings')
    .select('*')
    .eq('id', 'main')
    .maybeSingle();

  if (error) {
    console.error('Supabase fetch shop_settings failed:', error.message);
    return { data: null, error: error.message };
  }
  return { data: data ? mapRowToSettings(data) : null, error: null };
}

export function mapRowToSettings(row) {
  return {
    id: row.id || 'main',
    forceStatus: row.force_status || 'auto',
    announcement: row.announcement || '',
    promoBadge: row.promo_badge || '50+ A4 B&W = ₹1.5 / PAGE',
    bulkThreshold: Number(row.bulk_threshold) || 50,
    bulkRate: Number(row.bulk_rate ?? 1.5),
    ownerPin: row.owner_pin || '1234',
    paperSizes: Array.isArray(row.paper_sizes) ? row.paper_sizes : [],
    addOns: Array.isArray(row.add_ons) ? row.add_ons : [],
    updatedAt: row.updated_at,
  };
}

export async function saveShopSettings(settings) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };

  const payload = {
    id: 'main',
    force_status: settings.forceStatus || 'auto',
    announcement: (settings.announcement || '').trim(),
    promo_badge: (settings.promoBadge || '').trim(),
    bulk_threshold: Math.max(1, parseInt(settings.bulkThreshold, 10) || 50),
    bulk_rate: Math.max(0, Number(settings.bulkRate ?? 1.5)),
    owner_pin: (settings.ownerPin || '1234').trim() || '1234',
    paper_sizes: Array.isArray(settings.paperSizes) ? settings.paperSizes : [],
    add_ons: Array.isArray(settings.addOns) ? settings.addOns : [],
  };

  const { data, error } = await supabase
    .from('shop_settings')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('Supabase save shop_settings failed:', error.message);
    return { data: null, error: error.message };
  }
  return { data: mapRowToSettings(data), error: null };
}

export function subscribeToShopSettings(onChange) {
  if (!supabase) return () => {};

  const channel = supabase
    .channel('shop-settings-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'shop_settings', filter: 'id=eq.main' },
      (payload) => {
        if (payload.new) onChange(mapRowToSettings(payload.new));
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
