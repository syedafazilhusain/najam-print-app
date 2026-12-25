-- Run after 17-same-phone-old-orders.sql. Saved addresses (Home, Office, Other) come back after the app is installed again
-- on the same phone, the same way the old orders do.
begin;
create table if not exists public.customer_places (
  user_id uuid primary key references public.customers (user_id) on delete cascade,
  places jsonb not null check (jsonb_typeof(places) = 'object' and length(places::text) <= 4000),
  updated_at timestamptz not null default now()
);
alter table public.customer_places enable row level security;
revoke all on public.customer_places from anon, authenticated;

create or replace function public.save_my_places(p_places jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_places is null or jsonb_typeof(p_places) <> 'object' or length(p_places::text) > 4000 then raise exception 'Bad details'; end if;
  if not exists (select 1 from public.customers where user_id = uid) then return; end if;
  insert into public.customer_places (user_id, places) values (uid, p_places)
    on conflict (user_id) do update set places = excluded.places, updated_at = now();
end $$;

-- This install's own addresses; if it has none yet, the newest ones of the same person's earlier installs.
create or replace function public.my_places() returns jsonb
language sql stable security definer set search_path = ''
as $$ select p.places from public.customer_places p
      where p.user_id = auth.uid() or p.user_id in (select public.my_history())
      order by (p.user_id = auth.uid()) desc, p.updated_at desc limit 1 $$;
revoke all on function public.save_my_places(jsonb), public.my_places() from public, anon;
grant execute on function public.save_my_places(jsonb), public.my_places() to authenticated;
commit;
select proname from pg_proc where proname in ('save_my_places', 'my_places') order by 1;
