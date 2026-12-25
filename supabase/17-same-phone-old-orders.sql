-- Run after 14-orders-only-in-amravati.sql. Old orders come back by themselves when the app is installed again on the SAME phone.
-- The Android app sends a mark of the phone that stays the same after a reinstall and that no other app or phone can know.
-- Only what was ordered from that phone with that number comes back; a new phone still needs the shop's yes.
begin;
create table if not exists public.phone_marks (
  key_hash text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (key_hash, user_id)
);
create index if not exists phone_marks_user on public.phone_marks (user_id);
alter table public.phone_marks enable row level security;
revoke all on public.phone_marks from anon, authenticated;

-- Earlier installs on the caller's phone that used the same mobile number.
create or replace function public.my_phone_before() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select distinct o.user_id from public.phone_marks m
      join public.phone_marks b on b.key_hash = m.key_hash and b.user_id <> m.user_id
      join public.customers me on me.user_id = m.user_id
      join public.customers o on o.user_id = b.user_id and o.phone = me.phone and o.joined
      where m.user_id = auth.uid() $$;

create or replace function public.my_history() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select o.user_id from public.customers m join public.customers o on o.phone = m.phone and o.joined
      where m.user_id = auth.uid() and m.linked
      union select public.my_phone_before() $$;

-- 'ok': nothing is left to ask the shop. 'asked': the number also has orders from another phone.
create or replace function public.phone_mark(p_key text) returns text
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); k text; ph text; before uuid[];
begin
  if uid is null or p_key !~ '^[0-9a-f]{64}$' then raise exception 'Bad details'; end if;
  select phone into ph from public.customers where user_id = uid;
  if ph is null then return 'none'; end if;
  k := encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  insert into public.phone_marks (key_hash, user_id) values (k, uid) on conflict (key_hash, user_id) do update set seen_at = now();
  before := array(select public.my_phone_before());
  -- What the shop had allowed this phone moves on to its new install.
  if exists (select 1 from public.customers where user_id = any(before) and linked) then
    update public.customers set linked = false where user_id = any(before);
    update public.customers set linked = true where user_id = uid;
  end if;
  update public.customers set asked_at = null where user_id = uid and asked_at is not null and (linked or not exists (
    select 1 from public.customers c join public.print_orders o on o.user_id = c.user_id
    where c.phone = ph and c.user_id <> uid and c.user_id <> all(before)));
  return case when exists (select 1 from public.customers where user_id = uid and asked_at is not null) then 'asked' else 'ok' end;
end $$;
revoke all on function public.phone_mark(text), public.my_phone_before(), public.my_history() from public, anon;
grant execute on function public.phone_mark(text), public.my_phone_before(), public.my_history() to authenticated;
commit;
select proname from pg_proc where proname in ('phone_mark', 'my_phone_before') order by 1;
