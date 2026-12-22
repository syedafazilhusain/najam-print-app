-- ============================================================
-- Najam Print: database lock
-- Supabase > SQL Editor > New query > paste all > Run
--
-- BEFORE running:
--  1. Authentication > Sign In / Providers > "Allow anonymous sign-ins" ON
--  2. Authentication > Users > Add user > Create new user
--     (owner's email + a strong password, tick "Auto Confirm User")
--  3. Put that same email in the line marked  <<<  below
--
-- Safe to run again. Orders are not deleted.
-- ============================================================
begin;

create table if not exists public.shop_owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.shop_owners enable row level security;
revoke all on public.shop_owners from anon, authenticated;

do $$
declare
  owner_email text := 'OWNER-EMAIL-HERE';   -- <<< change this
  uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(trim(owner_email));
  if uid is null then
    raise exception 'No user with email "%". Add the owner under Authentication > Users first, then put the same email in this file.', owner_email;
  end if;
  insert into public.shop_owners (user_id) values (uid) on conflict do nothing;
end $$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.shop_owners where user_id = (select auth.uid())) $$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

-- ---------- tables (created only if missing) ----------
create table if not exists public.print_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  customer_name text, customer_phone text, notes text,
  payment_mode text default 'COD',
  status text not null default 'pending',
  total_amount numeric default 0, total_savings numeric default 0,
  total_impressions integer default 0, total_sheets integer default 0,
  sent_to_phone text, items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.print_orders add column if not exists updated_at timestamptz not null default now();
alter table public.print_orders add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.print_orders add column if not exists delivered_at timestamptz;
alter table public.print_orders add column if not exists voice_path text;
alter table public.print_orders drop constraint if exists print_orders_voice_check;
alter table public.print_orders add constraint print_orders_voice_check
  check (voice_path is null or (char_length(voice_path) < 300 and voice_path like 'orders/' || user_id::text || '/%')) not valid;
create index if not exists print_orders_user_idx on public.print_orders (user_id, created_at desc);

alter table public.print_orders drop constraint if exists print_orders_status_check;
alter table public.print_orders add constraint print_orders_status_check
  check (status in ('pending','accepted','printed','delivered','cancelled')) not valid;

do $$ begin
  create unique index if not exists print_orders_code_uniq on public.print_orders (code);
exception when unique_violation then
  raise notice 'Some old orders share a code, so the unique rule was skipped.';
end $$;

create table if not exists public.shop_settings (
  id text primary key default 'main',
  force_status text default 'auto', announcement text default '', promo_badge text default '',
  bulk_threshold integer default 50, bulk_rate numeric default 1.5,
  paper_sizes jsonb default '[]'::jsonb, add_ons jsonb default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
-- The old PIN was readable by everyone. Login replaces it.
alter table public.shop_settings drop column if exists owner_pin;

-- ---------- customers: name and mobile, asked once ----------
create table if not exists public.customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- alerts while the app is closed ----------
-- Each phone gets a random key; only its hash is stored. With the key, the Android watcher can
-- call the two functions below and nothing else.
create table if not exists public.device_keys (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create or replace function public.device_orders(key text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid; own boolean;
begin
  select user_id into uid from public.device_keys where key_hash = encode(sha256(convert_to(key, 'UTF8')), 'hex');
  if uid is null then return null; end if;
  own := exists (select 1 from public.shop_owners where user_id = uid);
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'code', o.code, 'status', o.status, 'amount', o.total_amount,
      'name', o.customer_name, 'what', (select string_agg(coalesce(i ->> 'sizeLabel', i ->> 'paperSize', 'File') || ' x ' || coalesce(i ->> 'copies', '1'), ', ')
                                        from jsonb_array_elements(o.items) i)) order by o.created_at)
    from (select * from public.print_orders p
          where case when own then p.status = 'pending' else p.user_id = uid and p.created_at > now() - interval '3 days' end
          order by p.created_at desc limit 30) o), '[]'::jsonb);
end $$;
create or replace function public.device_decide(key text, order_id uuid, approve boolean) returns text
language plpgsql security definer set search_path = ''
as $$
declare now_is text;
begin
  if not exists (select 1 from public.device_keys k join public.shop_owners s on s.user_id = k.user_id
                 where k.key_hash = encode(sha256(convert_to(key, 'UTF8')), 'hex')) then raise exception 'Not allowed'; end if;
  update public.print_orders set status = case when approve then 'accepted' else 'cancelled' end
    where id = order_id and status = 'pending';
  select status into now_is from public.print_orders where id = order_id;
  return now_is;
end $$;
revoke all on function public.device_orders(text), public.device_decide(text, uuid, boolean) from public;
grant execute on function public.device_orders(text), public.device_decide(text, uuid, boolean) to anon, authenticated;

-- ---------- what a customer may write ----------
create or replace function public.guard_print_order() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      new.updated_at := now();
      new.delivered_at := case when new.status = 'delivered' then now() end;
    end if;
    return new;
  end if;

  if uid is not null and not public.is_owner() then
    new.user_id := uid;
    new.status := 'pending';
    new.created_at := now();
    new.updated_at := now();
    new.delivered_at := null;
    if new.code !~ '^NJM-[0-9]{4}[A-Z]$' then raise exception 'Bad pickup code'; end if;
    if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) not between 1 and 30
       or pg_column_size(new.items) > 60000 then raise exception 'Bad item list'; end if;
    if coalesce(new.total_amount, 0) < 0 then raise exception 'Bad total'; end if;
    new.customer_name := left(new.customer_name, 80);
    new.customer_phone := left(new.customer_phone, 20);
    new.notes := left(new.notes, 600);
    if (select count(*) from public.print_orders
        where user_id = uid and created_at > now() - interval '1 hour') >= 15 then
      raise exception 'Too many orders in one hour. Please call the shop.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_print_order on public.print_orders;
create trigger guard_print_order before insert or update on public.print_orders
  for each row execute function public.guard_print_order();

-- ---------- remove every old (open) policy, then add tight ones ----------
do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('print_orders','shop_settings','shop_owners','customers','device_keys')
  loop execute format('drop policy %I on public.%I', p.policyname, p.tablename); end loop;

  for p in select policyname from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and (coalesce(qual,'') || coalesce(with_check,'') like '%print-files%'
                  or coalesce(qual,'') || coalesce(with_check,'') not like '%bucket_id%')
  loop execute format('drop policy %I on storage.objects', p.policyname); end loop;
end $$;

alter table public.print_orders enable row level security;
alter table public.shop_settings enable row level security;
revoke all on public.print_orders, public.shop_settings from anon, authenticated;
grant select, insert, update on public.print_orders to authenticated;
grant select on public.shop_settings to anon, authenticated;
grant insert, update on public.shop_settings to authenticated;

create policy "see own orders, owner sees all" on public.print_orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_owner()));
create policy "place own order" on public.print_orders for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "owner updates orders" on public.print_orders for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
-- No delete policy on purpose: nobody can erase an order from the apps.

create policy "rates are public" on public.shop_settings for select to anon, authenticated using (true);
create policy "owner adds settings" on public.shop_settings for insert to authenticated
  with check ((select public.is_owner()));
create policy "owner edits settings" on public.shop_settings for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

alter table public.customers enable row level security;
revoke all on public.customers from anon, authenticated;
grant select on public.customers to authenticated;
grant insert (user_id, name, phone), update (user_id, name, phone) on public.customers to authenticated;
create policy "see own details, owner sees all" on public.customers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_owner()));
create policy "save own details" on public.customers for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "change own details" on public.customers for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.device_keys enable row level security;
revoke all on public.device_keys from anon, authenticated;
grant select, delete on public.device_keys to authenticated;
grant insert (key_hash, user_id) on public.device_keys to authenticated;
create policy "see own phone keys" on public.device_keys for select to authenticated using (user_id = (select auth.uid()));
create policy "add own phone key" on public.device_keys for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own phone key" on public.device_keys for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- customer files: private bucket ----------
insert into storage.buckets (id, name, public) values ('print-files', 'print-files', false)
  on conflict (id) do nothing;
update storage.buckets set public = false, file_size_limit = 26214400,
  allowed_mime_types = array['application/pdf','image/jpeg','image/png','image/webp',
                             'audio/webm','audio/mp4','audio/ogg']
  where id = 'print-files';

create policy "print-files: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'print-files' and (storage.foldername(name))[1] = 'orders'
              and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "print-files: open own, owner opens all" on storage.objects for select to authenticated
  using (bucket_id = 'print-files' and ((storage.foldername(name))[2] = (select auth.uid())::text
         or (select public.is_owner())));
create policy "print-files: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'print-files' and (select public.is_owner()));

-- ---------- live updates ----------
do $$ declare t text; begin
  foreach t in array array['print_orders','shop_settings','customers'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;

-- Result: every rule now in force. No row should have "anon" except "rates are public".
select tablename, policyname, cmd, roles from pg_policies
where (schemaname = 'public' and tablename in ('print_orders','shop_settings'))
   or (schemaname = 'storage' and policyname like 'print-files%')
order by 1, 3;
