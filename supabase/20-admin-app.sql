-- Run after 19-saved-addresses.sql. The admin app: one or more phones of the owner of the system, opened with an admin PIN.
-- Only those phones change the look of the customer app, the UPI ID and the list of phones. Everything the shop changes is
-- written down with the old values, and the admin can put them back.
begin;
alter table public.owner_devices add column if not exists is_admin boolean not null default false;

create table if not exists public.shop_admin (
  id int primary key default 1 check (id = 1),
  salt text not null, pin_hash text not null,
  fails int not null default 0, locked_until timestamptz, set_at timestamptz not null default now()
);
alter table public.shop_admin enable row level security;
revoke all on public.shop_admin from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.shop_owners s join public.owner_devices d on d.user_id = s.user_id
  where s.user_id = (select auth.uid()) and d.session_id = (select public.my_session()) and d.removed_at is null and d.is_admin) $$;

-- 'new': nobody is admin yet. 'pin': this phone has to give the PIN. 'in': this phone is an admin phone.
create or replace function public.admin_state() returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  if public.is_admin() then return 'in'; end if;
  return case when exists (select 1 from public.shop_admin) then 'pin' else 'new' end;
end $$;

-- The first one to come sets the PIN. After five wrong ones it waits 15 minutes.
create or replace function public.admin_enter(p_pin text) returns text
language plpgsql security definer set search_path = ''
as $$
declare a public.shop_admin; s text;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{6}$' then return 'wrong'; end if;
  perform pg_advisory_xact_lock(918273);
  select * into a from public.shop_admin where id = 1;
  if a.id is null then
    s := gen_random_uuid()::text || gen_random_uuid()::text;
    insert into public.shop_admin (salt, pin_hash) values (s, encode(sha256(convert_to(s || p_pin, 'UTF8')), 'hex'));
  else
    if a.locked_until > now() then return 'locked'; end if;
    if a.pin_hash <> encode(sha256(convert_to(a.salt || p_pin, 'UTF8')), 'hex') then
      update public.shop_admin set fails = case when a.fails >= 4 then 0 else a.fails + 1 end, locked_until = case when a.fails >= 4 then now() + interval '15 minutes' end where id = 1;
      return case when a.fails >= 4 then 'locked' else 'wrong' end;
    end if;
    update public.shop_admin set fails = 0, locked_until = null where id = 1;
  end if;
  update public.owner_devices set is_admin = true where session_id = public.my_session();
  return 'in';
end $$;

create or replace function public.admin_change_pin(p_pin text) returns void
language plpgsql security definer set search_path = ''
as $$
declare s text := gen_random_uuid()::text || gen_random_uuid()::text;
begin
  if not public.is_admin() or p_pin is null or p_pin !~ '^[0-9]{6}$' then raise exception 'Not allowed'; end if;
  update public.shop_admin set salt = s, pin_hash = encode(sha256(convert_to(s || p_pin, 'UTF8')), 'hex'), fails = 0, locked_until = null, set_at = now() where id = 1;
end $$;

-- ---------- what only the admin changes ----------
create or replace function public.guard_admin_settings() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() or not exists (select 1 from public.shop_admin) then return new; end if;
  if new.look is distinct from old.look or new.upi is distinct from old.upi then raise exception 'ADMIN_ONLY'; end if;
  return new;
end $$;
drop trigger if exists guard_admin_settings on public.shop_settings;
create trigger guard_admin_settings before update on public.shop_settings for each row execute function public.guard_admin_settings();

create or replace function public.remove_owner_device(p_session uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  if p_session is distinct from public.my_session() and not public.is_admin() and exists (select 1 from public.shop_admin) then raise exception 'ADMIN_ONLY'; end if;
  update public.owner_devices set removed_at = now(), is_admin = false where session_id = p_session and removed_at is null;
  delete from public.device_keys where session_id = p_session;
  begin delete from auth.sessions where id = p_session; exception when others then null; end; -- the line above already locks it out
end $$;

-- ---------- what was changed, by which phone, and what it was before ----------
create table if not exists public.shop_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who text not null default '', by_admin boolean not null default false, session_id uuid,
  kind text not null, ref text not null, name text not null default '', act text not null,
  old jsonb not null default '{}'::jsonb, new jsonb not null default '{}'::jsonb,
  undone_at timestamptz
);
create index if not exists shop_log_at on public.shop_log (at desc);
alter table public.shop_log enable row level security;
revoke all on public.shop_log from anon, authenticated;
grant select on public.shop_log to authenticated;
drop policy if exists "admin sees changes" on public.shop_log;
create policy "admin sees changes" on public.shop_log for select to authenticated using ((select public.is_admin()));

create or replace function public.write_log(p_kind text, p_ref text, p_name text, p_act text, p_old jsonb, p_new jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare d public.owner_devices;
begin
  if current_setting('najam.undo', true) = 'on' then return; end if;
  select * into d from public.owner_devices where session_id = public.my_session();
  if d.session_id is null and auth.uid() is not null then return; end if; -- a customer
  insert into public.shop_log (who, by_admin, session_id, kind, ref, name, act, old, new)
    values (case when d.session_id is null then 'Notification or system' else d.name end, coalesce(d.is_admin, false), d.session_id, p_kind, p_ref, left(coalesce(p_name, ''), 120), p_act, coalesce(p_old, '{}'::jsonb), coalesce(p_new, '{}'::jsonb));
  if random() < 0.02 then delete from public.shop_log where at < now() - interval '1 year'; end if;
end $$;

create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end; n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
        cols text[]; a jsonb; b jsonb;
begin
  if tg_table_name = 'shop_settings' then cols := array['force_status','announcement','promo_badge','bulk_threshold','bulk_rate','paper_sizes','add_ons','upi','delivery','hours','look'];
  elsif tg_table_name = 'print_orders' then cols := array['status','total_amount','price_was','price_note','pay_state','cancel_note','delivery'];
  else cols := array['title','body','starts_at','ends_at','bw_rate']; end if;
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(k, o -> k), '{}'::jsonb), coalesce(jsonb_object_agg(k, n -> k), '{}'::jsonb) into a, b from unnest(cols) k where (o -> k) is distinct from (n -> k);
    -- A finished order loses the customer's address by itself. That is not a change by a person, and the address is not kept here.
    if tg_table_name = 'print_orders' then a := a - 'delivery'; b := b - 'delivery'; end if;
    if a = '{}'::jsonb and b = '{}'::jsonb then return null; end if;
  else
    select coalesce(jsonb_object_agg(k, o -> k) filter (where o ? k), '{}'::jsonb), coalesce(jsonb_object_agg(k, n -> k) filter (where n ? k), '{}'::jsonb) into a, b from unnest(cols) k;
  end if;
  perform public.write_log(case tg_table_name when 'shop_settings' then 'settings' when 'print_orders' then 'order' else 'offer' end,
    coalesce(n ->> 'id', o ->> 'id'), coalesce(n ->> 'code', o ->> 'code', n ->> 'title', o ->> 'title', ''), lower(tg_op), a, b);
  return null;
end $$;
drop trigger if exists log_change on public.shop_settings;
create trigger log_change after update on public.shop_settings for each row execute function public.log_change();
drop trigger if exists log_change on public.print_orders;
create trigger log_change after update of status, total_amount, price_was, price_note, pay_state, cancel_note on public.print_orders for each row execute function public.log_change();
drop trigger if exists log_change on public.offers;
create trigger log_change after insert or update of title, body, starts_at, ends_at, bw_rate or delete on public.offers for each row execute function public.log_change();

-- A phone that logged in or was taken off the list.
create or replace function public.log_phone() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then perform public.write_log('phone', new.session_id::text, new.name, 'insert', '{}'::jsonb, '{}'::jsonb);
  elsif new.removed_at is not null and old.removed_at is null then perform public.write_log('phone', new.session_id::text, new.name, 'delete', '{}'::jsonb, '{}'::jsonb); end if;
  return null;
end $$;
drop trigger if exists log_phone on public.owner_devices;
create trigger log_phone after insert or update of removed_at on public.owner_devices for each row execute function public.log_phone();

-- Puts the old values back. 'newer': it was changed again later, so the app asks once more (p_force).
create or replace function public.admin_undo(p_id bigint, p_force boolean default false) returns text
language plpgsql security definer set search_path = ''
as $$
declare l public.shop_log; now_is jsonb; k text; s public.shop_settings; o public.print_orders; f public.offers;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select * into l from public.shop_log where id = p_id for update;
  if l.id is null or l.kind = 'phone' then raise exception 'Cannot be undone'; end if;
  if l.kind = 'settings' then select to_jsonb(x) into now_is from public.shop_settings x where x.id = l.ref;
  elsif l.kind = 'order' then select to_jsonb(x) into now_is from public.print_orders x where x.id = l.ref::uuid;
  elsif l.act <> 'delete' then select to_jsonb(x) into now_is from public.offers x where x.id = l.ref::bigint; end if;
  if now_is is null and l.act <> 'delete' then return 'gone'; end if;
  if not p_force and l.act = 'update' then
    for k in select jsonb_object_keys(l.new) loop if (now_is -> k) is distinct from (l.new -> k) then return 'newer'; end if; end loop;
  end if;
  if l.kind = 'settings' then
    s := jsonb_populate_record(null::public.shop_settings, now_is || l.old);
    update public.shop_settings set force_status = s.force_status, announcement = s.announcement, promo_badge = s.promo_badge, bulk_threshold = s.bulk_threshold, bulk_rate = s.bulk_rate,
      paper_sizes = s.paper_sizes, add_ons = s.add_ons, upi = s.upi, delivery = s.delivery, hours = s.hours, look = s.look where id = l.ref;
  elsif l.kind = 'order' then
    o := jsonb_populate_record(null::public.print_orders, now_is || l.old);
    update public.print_orders set status = o.status, total_amount = o.total_amount, price_was = o.price_was, price_note = o.price_note, pay_state = o.pay_state, cancel_note = o.cancel_note where id = o.id;
  elsif l.act = 'insert' then delete from public.offers where id = l.ref::bigint;
  elsif l.act = 'update' then
    f := jsonb_populate_record(null::public.offers, now_is || l.old);
    update public.offers set title = f.title, body = f.body, starts_at = f.starts_at, ends_at = f.ends_at, bw_rate = f.bw_rate where id = f.id;
  else
    f := jsonb_populate_record(null::public.offers, l.old);
    insert into public.offers (title, body, starts_at, ends_at, bw_rate) values (f.title, f.body, f.starts_at, f.ends_at, f.bw_rate);
  end if;
  update public.shop_log set undone_at = now() where id = p_id;
  return 'done';
end $$;
revoke all on function public.is_admin(), public.admin_state(), public.admin_enter(text), public.admin_change_pin(text), public.admin_undo(bigint, boolean) from public, anon;
grant execute on function public.is_admin(), public.admin_state(), public.admin_enter(text), public.admin_change_pin(text), public.admin_undo(bigint, boolean) to authenticated;
revoke all on function public.write_log(text, text, text, text, jsonb, jsonb), public.log_change(), public.log_phone(), public.guard_admin_settings() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shop_log') then
    alter publication supabase_realtime add table public.shop_log; end if;
end $$;
commit;
select tablename, (select count(*) from pg_trigger where tgname in ('log_change', 'log_phone', 'guard_admin_settings')) as triggers from pg_tables where tablename in ('shop_log', 'shop_admin') order by 1;
