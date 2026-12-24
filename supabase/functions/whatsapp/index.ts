// The shop's WhatsApp bot. Customers forward any number of files to the shop's number; the bot answers once,
// with a link that opens Najam Print with all of them added. It never answers ordinary messages: those are the shop's.
// Secrets (Supabase > Edge Functions > Secrets): WA_VERIFY, WA_APP_SECRET, WA_TOKEN, WA_PHONE_ID.
// Deploy with "Verify JWT" off: Meta has no Supabase login. Every POST must carry Meta's own signature instead.
const env = (k: string) => Deno.env.get(k) || '';
const GRAPH = env('WA_GRAPH') || 'https://graph.facebook.com/v23.0';
const LINK = env('WA_LINK') || 'https://najamprint.github.io/wa/#';
const WAIT = Number(env('WA_WAIT')) || 7000;
const MAX = 25 * 1048576;
const OFFICE = 'application/vnd.openxmlformats-officedocument.';
const EXT: Record<string, string> = {
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'application/msword': 'doc', 'application/vnd.ms-excel': 'xls', 'application/vnd.ms-powerpoint': 'ppt',
  [`${OFFICE}wordprocessingml.document`]: 'docx', [`${OFFICE}spreadsheetml.sheet`]: 'xlsx', [`${OFFICE}presentationml.presentation`]: 'pptx',
};
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type', 'Cache-Control': 'no-store' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

async function base(path: string, body?: BodyInit, more: Record<string, string> = {}, method = 'POST') {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(env('SUPABASE_URL') + path, { method, body, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...more } });
  if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const rpc = (name: string, args = {}) => base(`/rest/v1/rpc/${name}`, JSON.stringify(args));
const meta = (path: string, init: RequestInit = {}) =>
  fetch(path.startsWith('http') ? path : `${GRAPH}/${path}`, { ...init, headers: { Authorization: `Bearer ${env('WA_TOKEN')}`, ...init.headers } });

async function signed(raw: Uint8Array, header: string | null) {
  const secret = env('WA_APP_SECRET');
  const hex = header?.match(/^sha256=([0-9a-f]{64})$/)?.[1];
  if (!secret || !hex) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16)), raw as BufferSource);
}

async function fetchFile(mediaId: string, path: string, mime: string) {
  if (!EXT[mime]) return false;
  const about = await (await meta(encodeURIComponent(mediaId))).json();
  if (!about.url || Number(about.file_size) > MAX) return false;
  const r = await meta(about.url);
  if (!r.ok) return false;
  const bytes = await r.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX) return false;
  await base(`/storage/v1/object/wa-files/${path}`, bytes, { 'Content-Type': mime, 'x-upsert': 'true' });
  return true;
}

async function answer(to: string, token: string, good: number, bad: number) {
  const no = bad ? `${bad} file nahi li ja saki. PDF, photo, Word, Excel ya PowerPoint bhejein, 25 MB tak.` : '';
  const message = good ? {
    type: 'interactive',
    interactive: {
      type: 'cta_url',
      body: { text: `${good} ${good > 1 ? 'files mil gayin' : 'file mil gayi'} ✅\nNeeche tap karein, app me sab lagi hui milengi. Bas print chunein aur order karein.${no ? `\n\n${no}` : ''}` },
      footer: { text: 'Najam Print. Link 24 ghante chalega.' },
      action: { name: 'cta_url', parameters: { display_text: 'Order karein', url: LINK + token } },
    },
  } : { type: 'text', text: { body: no } };
  const r = await meta(`${env('WA_PHONE_ID')}/messages`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, ...message }),
  });
  if (!r.ok) console.error('reply not sent', r.status, (await r.text()).slice(0, 300));
}

// deno-lint-ignore no-explicit-any
async function take(m: any) {
  const media = m.type === 'document' ? m.document : m.type === 'image' ? m.image : null;
  if (!media?.id || !m.from || !m.id) return;
  const mime = String(media.mime_type || '').split(';')[0].trim().toLowerCase();
  const ext = EXT[mime];
  let name = String(media.filename || `WhatsApp photo ${String(m.timestamp || '').slice(-6)}`).replace(/[\\/\u0000-\u001f]/g, ' ').trim().slice(0, 120) || 'file';
  if (ext && !/\.(pdf|jpe?g|png|webp|docx?|xlsx?|pptx?)$/i.test(name)) name += `.${ext}`;
  const [row] = await rpc('wa_add', { p_phone: m.from, p_msg: m.id, p_name: name, p_mime: mime });
  if (!row) return;
  const ok = await fetchFile(media.id, `${row.token}/${row.id}`, mime).catch((e) => { console.error(String(e)); return false; });
  await rpc('wa_done', { p_id: row.id, p_ok: ok });
  await new Promise((done) => setTimeout(done, WAIT)); // more may be on their way
  const [say] = await rpc('wa_claim', { p_token: row.token });
  if (say) await answer(m.from, row.token, say.good, say.bad);
}

async function sweep() {
  const old: { token: string; id: string | null }[] = await rpc('wa_old');
  if (!old.length) return;
  const files = old.filter((o) => o.id).map((o) => `${o.token}/${o.id}`);
  if (files.length) await base('/storage/v1/object/wa-files', JSON.stringify({ prefixes: files }), {}, 'DELETE');
  // the list goes only after the files themselves
  const ids = old.filter((o) => o.id).map((o) => o.id);
  if (ids.length) await base(`/rest/v1/wa_files?id=in.(${ids.join(',')})`, undefined, {}, 'DELETE');
  const empty = old.filter((o) => !o.id).map((o) => o.token);
  if (empty.length) await base(`/rest/v1/wa_batches?token=in.(${empty.join(',')})`, undefined, {}, 'DELETE');
}

async function files(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return json({ files: [] }, 404);
  const rows: { id: string; name: string; mime: string }[] = await rpc('wa_open', { p_token: token });
  if (!rows.length) return json({ files: [] }, 404);
  const urls: { signedURL: string | null }[] = await base('/storage/v1/object/sign/wa-files', JSON.stringify({ expiresIn: 900, paths: rows.map((r) => `${token}/${r.id}`) }));
  return json({ files: rows.map((r, i) => ({ name: r.name, mime: r.mime, url: urls[i]?.signedURL ? `${env('SUPABASE_URL')}/storage/v1${urls[i].signedURL}` : null })) });
}

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams;
  try {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method === 'GET' && q.has('t')) return await files(q.get('t')!);
    if (req.method === 'GET') {
      const right = env('WA_VERIFY') && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === env('WA_VERIFY');
      return right ? new Response(q.get('hub.challenge')) : new Response('no', { status: 403 });
    }
    if (req.method !== 'POST') return new Response('no', { status: 405 });
    const raw = new Uint8Array(await req.arrayBuffer());
    if (!(await signed(raw, req.headers.get('x-hub-signature-256')))) return new Response('no', { status: 401 });
    const body = JSON.parse(new TextDecoder().decode(raw));
    const all = [];
    for (const e of body.entry || []) for (const c of e.changes || []) {
      if (c.field !== 'messages' || c.value?.metadata?.phone_number_id !== env('WA_PHONE_ID')) continue;
      for (const m of c.value.messages || []) all.push(take(m));
    }
    if (all.length) {
      const work = Promise.allSettled([...all, sweep()]).then((l) => l.forEach((x) => x.status === 'rejected' && console.error(String(x.reason))));
      // deno-lint-ignore no-explicit-any
      (globalThis as any).EdgeRuntime?.waitUntil(work); // Meta wants its answer at once
    }
    return new Response('ok');
  } catch (e) {
    console.error(String(e));
    return json({ error: 'try again' }, 500);
  }
});
