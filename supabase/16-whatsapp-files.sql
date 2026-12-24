-- Files that customers forward to the shop's WhatsApp number. Only the "whatsapp" function (service key) can
-- touch these; a customer reaches them through the unguessable link that the bot sends, for 24 hours.
begin;
create table if not exists public.wa_batches (
  token text primary key,
  phone text not null,
  created_at timestamptz not null default now(),
  replied int not null default 0,
  opened_at timestamptz
);
create index if not exists wa_batches_phone on public.wa_batches (phone, created_at desc);
create table if not exists public.wa_files (
  id uuid primary key default gen_random_uuid(),
  token text not null references public.wa_batches (token) on delete cascade,
  msg_id text not null unique,          -- WhatsApp may tell us twice about one message
  name text not null,
  mime text not null,
  state text not null default 'coming' check (state in ('coming', 'here', 'bad')),
  at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists wa_files_token on public.wa_files (token);
alter table public.wa_batches enable row level security;
alter table public.wa_files enable row level security;
revoke all on public.wa_batches, public.wa_files from anon, authenticated;
grant all on public.wa_batches, public.wa_files to service_role;

-- A new file: joins the batch this phone is still sending, or starts one. Returns nothing for a repeat or too many.
create or replace function public.wa_add(p_phone text, p_msg text, p_name text, p_mime text)
returns table (id uuid, token text) language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare t text; f uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('wa' || p_phone, 0));
  if exists (select 1 from public.wa_files where msg_id = p_msg) then return; end if;
  if (select count(*) from public.wa_files w join public.wa_batches b on b.token = w.token
      where b.phone = p_phone and w.at > now() - interval '1 day') >= 100 then return; end if;
  select b.token into t from public.wa_batches b
    where b.phone = p_phone and b.opened_at is null
      and (select max(w.at) from public.wa_files w where w.token = b.token) > now() - interval '30 minutes'
      and (select count(*) from public.wa_files w where w.token = b.token) < 30
    order by b.created_at desc limit 1;
  if t is null then
    t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.wa_batches (token, phone) values (t, p_phone);
  end if;
  insert into public.wa_files (token, msg_id, name, mime) values (t, p_msg, left(p_name, 150), p_mime) returning wa_files.id into f;
  return query select f, t;
end $$;

create or replace function public.wa_done(p_id uuid, p_ok boolean) returns void language sql set search_path = '' as $$
  update public.wa_files set state = case when p_ok then 'here' else 'bad' end, done_at = clock_timestamp() where id = p_id $$;

-- Ten forwarded files must get one reply, not ten: only the caller who finds everything settled gets a row.
create or replace function public.wa_claim(p_token text)
returns table (good int, bad int) language plpgsql set search_path = '' as $$
declare g int; b int; n int; busy boolean; was int;
begin
  select replied into was from public.wa_batches where token = p_token for update;
  select count(*) filter (where state = 'here'), count(*) filter (where state = 'bad'), count(*),
         bool_or((state = 'coming' and at > now() - interval '2 minutes') or done_at > now() - interval '5 seconds')
    into g, b, n, busy from public.wa_files where token = p_token;
  if was is null or busy or n <= was then return; end if;
  update public.wa_batches set replied = n where token = p_token;
  return query select g, b;
end $$;

create or replace function public.wa_open(p_token text)
returns table (id uuid, name text, mime text) language plpgsql set search_path = '' as $$
#variable_conflict use_column
begin
  update public.wa_batches b set opened_at = coalesce(b.opened_at, now())
    where b.token = p_token and b.created_at > now() - interval '24 hours';
  if not found then return; end if;
  return query select w.id, w.name, w.mime from public.wa_files w where w.token = p_token and w.state = 'here' order by w.at, w.id;
end $$;

create or replace function public.wa_old() returns table (token text, id uuid) language sql stable set search_path = '' as $$
  select b.token, w.id from public.wa_batches b left join public.wa_files w on w.token = b.token
  where b.created_at < now() - interval '25 hours' order by b.created_at limit 200 $$;

revoke all on function public.wa_add(text, text, text, text), public.wa_done(uuid, boolean), public.wa_claim(text),
  public.wa_open(text), public.wa_old() from public, anon, authenticated;
grant execute on function public.wa_add(text, text, text, text), public.wa_done(uuid, boolean), public.wa_claim(text),
  public.wa_open(text), public.wa_old() to service_role;

insert into storage.buckets (id, name, public, file_size_limit) values ('wa-files', 'wa-files', false, 26214400)
  on conflict (id) do nothing;
commit;
