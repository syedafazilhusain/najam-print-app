-- Run after 12-no-orders-when-closed.sql. A list of the phones that use the app, logged in or not,
-- and the survey for people outside Amravati. Only the shop can read them.
begin;
create table if not exists public.app_phones (
  id uuid primary key,                -- a random number the app makes on that phone; nobody else knows it
  user_id uuid references auth.users (id) on delete cascade,
  device text not null check (char_length(device) between 1 and 80),
  app text not null check (app in ('app', 'home', 'web')),
  version int not null default 0,
  area text check (area in ('amravati', 'other')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists app_phones_user on public.app_phones (user_id);
create index if not exists app_phones_first on public.app_phones (first_seen);

create table if not exists public.city_interest (
  phone_id uuid primary key references public.app_phones (id) on delete cascade, -- one answer per phone
  name text not null check (char_length(name) between 1 and 60),
  city text not null check (char_length(city) between 2 and 60),
  address text not null check (char_length(address) between 5 and 250),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  created_at timestamptz not null default now()
);

alter table public.app_phones enable row level security;
alter table public.city_interest enable row level security;
revoke all on public.app_phones, public.city_interest from anon, authenticated;
grant select on public.app_phones to authenticated;
grant select, delete on public.city_interest to authenticated;
drop policy if exists "owner sees app phones" on public.app_phones;
drop policy if exists "owner sees survey" on public.city_interest;
drop policy if exists "owner removes survey answer" on public.city_interest;
create policy "owner sees app phones" on public.app_phones for select to authenticated using ((select public.is_owner()));
create policy "owner sees survey" on public.city_interest for select to authenticated using ((select public.is_owner()));
create policy "owner removes survey answer" on public.city_interest for delete to authenticated using ((select public.is_owner()));

-- Works without logging in, so an hourly limit on new phones keeps a prankster from filling the table.
create or replace function public.phone_checkin(p_id uuid, p_device text, p_app text, p_version int default 0, p_area text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); dev text := left(coalesce(nullif(btrim(p_device), ''), 'Phone'), 80);
begin
  if p_id is null then raise exception 'Bad details'; end if;
  update public.app_phones set user_id = coalesce(uid, user_id), device = dev, app = p_app, version = coalesce(p_version, 0),
    area = coalesce(p_area, area), last_seen = now() where id = p_id;
  if found then return; end if;
  if (select count(*) from public.app_phones where first_seen > now() - interval '1 hour') >= 300 then raise exception 'Too many'; end if;
  -- A phone that never logged in and has not come back for a year is forgotten.
  delete from public.app_phones where user_id is null and last_seen < now() - interval '1 year';
  insert into public.app_phones (id, user_id, device, app, version, area) values (p_id, uid, dev, p_app, coalesce(p_version, 0), p_area)
    on conflict (id) do nothing;
end $$;

create or replace function public.submit_interest(p_id uuid, p_name text, p_city text, p_address text, p_lat double precision default null, p_lng double precision default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.app_phones set area = 'other', last_seen = now() where id = p_id;
  if not found then raise exception 'Unknown phone'; end if;
  insert into public.city_interest (phone_id, name, city, address, lat, lng) values (p_id, btrim(p_name), btrim(p_city), btrim(p_address), p_lat, p_lng)
    on conflict (phone_id) do update set name = excluded.name, city = excluded.city, address = excluded.address, lat = excluded.lat, lng = excluded.lng, created_at = now();
end $$;

revoke all on function public.phone_checkin(uuid, text, text, int, text), public.submit_interest(uuid, text, text, text, double precision, double precision) from public;
grant execute on function public.phone_checkin(uuid, text, text, int, text), public.submit_interest(uuid, text, text, text, double precision, double precision) to anon, authenticated;
-- Same as in 8-delete-account.sql, and the phones go too.
create or replace function public.delete_my_account() returns text
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); ids uuid[];
begin
  if uid is null then raise exception 'Not logged in'; end if;
  if exists (select 1 from public.shop_owners where user_id = uid) then raise exception 'Not for the shop account'; end if;
  -- Older phones of the same person, only when the shop has confirmed they are the same.
  ids := array(select public.my_history()) || uid;
  if exists (select 1 from public.print_orders where user_id = any(ids) and status in ('accepted','printed','out')) then return 'open'; end if;
  update public.print_orders set
      status = case when status = 'pending' then 'cancelled' else status end,
      customer_name = 'Deleted', customer_phone = '', notes = '', pay_ref = null,
      delivery = case when delivery is null then null else jsonb_build_object('km', delivery -> 'km', 'charge', delivery -> 'charge', 'handling', delivery -> 'handling') end,
      items = (select coalesce(jsonb_agg(i || '{"fileName":"File"}'::jsonb), '[]'::jsonb) from jsonb_array_elements(items) i)
    where user_id = any(ids);
  delete from public.customers where user_id = any(ids);
  delete from public.device_keys where user_id = any(ids);
  delete from public.app_phones where user_id = any(ids);
  delete from auth.users where id = uid; -- its orders stay without an owner
  return 'done';
end $$;
commit;
select (select count(*) from public.app_phones) as phones, (select count(*) from public.city_interest) as answers;
