-- Run once after setup.sql (and again whenever setup.sql is run again).
begin;

-- ---------- which phones have the shop app ----------
-- Every login of the owner account must register here before the database lets it do anything,
-- so a phone that can open the shop is always on the list, and removing it cuts it off at once.
create table if not exists public.owner_devices (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Phone',
  app text not null default 'web',
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  removed_at timestamptz
);
alter table public.owner_devices enable row level security;
revoke all on public.owner_devices from anon, authenticated;

create or replace function public.my_session() returns uuid language sql stable set search_path = ''
as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id')::uuid $$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.shop_owners s join public.owner_devices d on d.user_id = s.user_id
  where s.user_id = (select auth.uid()) and d.session_id = (select public.my_session()) and d.removed_at is null) $$;

alter table public.device_keys add column if not exists session_id uuid default public.my_session();

create or replace function public.owner_checkin(p_name text, p_app text, p_key_hash text default null) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); sid uuid := public.my_session();
begin
  if uid is null or sid is null or not exists (select 1 from public.shop_owners where user_id = uid) then return false; end if;
  if exists (select 1 from public.owner_devices where session_id = sid and removed_at is not null) then return false; end if;
  insert into public.owner_devices (session_id, user_id, name, app)
    values (sid, uid, coalesce(nullif(left(btrim(p_name), 60), ''), 'Phone'), left(coalesce(p_app, 'web'), 10))
    on conflict (session_id) do update set last_seen = now(), name = excluded.name, app = excluded.app;
  update public.device_keys set session_id = sid where key_hash = p_key_hash and user_id = uid;
  return true;
end $$;

create or replace function public.remove_owner_device(p_session uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  update public.owner_devices set removed_at = now() where session_id = p_session and removed_at is null;
  delete from public.device_keys where session_id = p_session;
  begin delete from auth.sessions where id = p_session; exception when others then null; end; -- the line above already locks it out
end $$;

drop policy if exists "owner sees shop phones" on public.owner_devices;
create policy "owner sees shop phones" on public.owner_devices for select to authenticated using ((select public.is_owner()));
grant select on public.owner_devices to authenticated;

create or replace function public.device_orders(key text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid; sid uuid; own boolean;
begin
  select user_id, session_id into uid, sid from public.device_keys where key_hash = encode(sha256(convert_to(key, 'UTF8')), 'hex');
  if uid is null then return null; end if;
  own := exists (select 1 from public.shop_owners where user_id = uid);
  if own and not exists (select 1 from public.owner_devices where session_id = sid and removed_at is null) then
    return case when sid is null then '[]'::jsonb end;
  end if;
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
                 join public.owner_devices d on d.session_id = k.session_id and d.removed_at is null
                 where k.key_hash = encode(sha256(convert_to(key, 'UTF8')), 'hex')) then raise exception 'Not allowed'; end if;
  update public.print_orders set status = case when approve then 'accepted' else 'cancelled' end
    where id = order_id and status = 'pending';
  select status into now_is from public.print_orders where id = order_id;
  return now_is;
end $$;

-- ---------- customer login: mobile number + a 4-digit PIN they choose ----------
-- joined: this phone's orders belong to the number's history. linked: this phone may see that history.
alter table public.customers add column if not exists joined boolean not null default false;
alter table public.customers add column if not exists linked boolean not null default false;
create index if not exists customers_phone_idx on public.customers (phone);
create table if not exists public.customer_pins (
  phone text primary key,
  salt text not null,
  pin_hash text not null,
  fails integer not null default 0,
  locked_until timestamptz
);
alter table public.customer_pins enable row level security;
revoke all on public.customer_pins from anon, authenticated; -- no policy: only the functions below use it

create or replace function public.customer_login(p_name text, p_phone text, p_pin text) returns text
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); r public.customer_pins; s text; result text := 'ok';
begin
  if uid is null then raise exception 'Not logged in'; end if;
  if p_phone !~ '^[6-9][0-9]{9}$' or p_pin !~ '^[0-9]{4}$' or char_length(btrim(p_name)) not between 1 and 60 then raise exception 'Bad details'; end if;
  perform pg_advisory_xact_lock(hashtext(p_phone));
  select * into r from public.customer_pins where phone = p_phone;
  if not found then
    if p_pin ~ '^(.)\1{3}$' or p_pin in ('1234', '4321') then return 'weak'; end if;
    s := gen_random_uuid()::text;
    insert into public.customer_pins (phone, salt, pin_hash) values (p_phone, s, encode(sha256(convert_to(s || p_pin, 'UTF8')), 'hex'));
    result := 'new';
  else
    if r.fails >= 15 then return 'ask_shop'; end if;
    if r.locked_until > now() then return 'locked'; end if;
    if r.pin_hash <> encode(sha256(convert_to(r.salt || p_pin, 'UTF8')), 'hex') then
      update public.customer_pins set fails = fails + 1,
        locked_until = case when (fails + 1) % 5 = 0 then now() + case when fails + 1 >= 10 then interval '1 day' else interval '15 minutes' end end
        where phone = p_phone;
      return 'wrong';
    end if;
    update public.customer_pins set fails = 0, locked_until = null where phone = p_phone;
  end if;
  insert into public.customers (user_id, name, phone, joined, linked) values (uid, btrim(p_name), p_phone, true, true)
    on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, joined = true, linked = true, updated_at = now();
  return result;
end $$;

-- Forgotten PIN: the shop clears it, every phone on that number has to log in again, the orders stay.
create or replace function public.reset_customer_pin(p_phone text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  delete from public.customer_pins where phone = p_phone;
  update public.customers set linked = false where phone = p_phone;
end $$;

create or replace function public.my_history() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select o.user_id from public.customers m join public.customers o on o.phone = m.phone and o.joined
      where m.user_id = auth.uid() and m.linked $$;

-- Names and numbers are saved only through customer_login now.
drop policy if exists "save own details" on public.customers;
drop policy if exists "change own details" on public.customers;
revoke insert, update on public.customers from authenticated;
revoke insert (user_id, name, phone), update (user_id, name, phone) on public.customers from authenticated;

drop policy if exists "see own orders, owner sees all" on public.print_orders;
create policy "see own orders, owner sees all" on public.print_orders for select to authenticated
  using (user_id = (select auth.uid()) or user_id in (select public.my_history()) or (select public.is_owner()));

-- ---------- offers sent to every customer ----------
create table if not exists public.offers (
  id bigint generated always as identity primary key,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  body text not null default '' check (char_length(body) <= 200),
  created_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '3 days'
);
alter table public.offers enable row level security;
revoke all on public.offers from anon, authenticated;
grant select on public.offers to anon, authenticated;
grant insert (title, body, ends_at), delete on public.offers to authenticated;
drop policy if exists "offers are public" on public.offers;
drop policy if exists "owner sends offers" on public.offers;
drop policy if exists "owner removes offers" on public.offers;
create policy "offers are public" on public.offers for select to anon, authenticated using (true);
create policy "owner sends offers" on public.offers for insert to authenticated with check ((select public.is_owner()));
create policy "owner removes offers" on public.offers for delete to authenticated using ((select public.is_owner()));
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'offers') then
    alter publication supabase_realtime add table public.offers;
  end if;
end $$;

revoke all on function public.owner_checkin(text, text, text), public.remove_owner_device(uuid), public.customer_login(text, text, text),
  public.reset_customer_pin(text), public.my_history() from public, anon;
grant execute on function public.owner_checkin(text, text, text), public.remove_owner_device(uuid), public.customer_login(text, text, text),
  public.reset_customer_pin(text), public.my_history() to authenticated;
commit;
