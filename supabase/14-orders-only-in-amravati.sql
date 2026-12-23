-- Run after 13-app-phones-and-city-survey.sql. An order is taken only from a phone that was found
-- in Amravati (15 km around the shop, same as AREA_KM in src/lib/area.js) within the last two days.
begin;
alter table public.app_phones add column if not exists area_at timestamptz; -- when the location was last seen
update public.app_phones set area = null where area_at is null; -- earlier it was only what the person said

-- The app's word for the city no longer counts, so p_area is ignored.
create or replace function public.phone_checkin(p_id uuid, p_device text, p_app text, p_version int default 0, p_area text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); dev text := left(coalesce(nullif(btrim(p_device), ''), 'Phone'), 80);
begin
  if p_id is null then raise exception 'Bad details'; end if;
  update public.app_phones set user_id = coalesce(uid, user_id), device = dev, app = p_app, version = coalesce(p_version, 0), last_seen = now() where id = p_id;
  if found then return; end if;
  if (select count(*) from public.app_phones where first_seen > now() - interval '1 hour') >= 300 then raise exception 'Too many'; end if;
  delete from public.app_phones where user_id is null and last_seen < now() - interval '1 year';
  insert into public.app_phones (id, user_id, device, app, version) values (p_id, uid, dev, p_app, coalesce(p_version, 0))
    on conflict (id) do nothing;
end $$;

-- Works out the distance from the shop and keeps only the answer.
create or replace function public.phone_area(p_id uuid, p_lat double precision, p_lng double precision) returns text
language plpgsql security definer set search_path = ''
as $$
declare km double precision; ans text;
begin
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'Bad details'; end if;
  km := 12742 * asin(least(1, sqrt(sin(radians(p_lat - 20.9432558) / 2) ^ 2 + cos(radians(20.9432558)) * cos(radians(p_lat)) * sin(radians(p_lng - 77.740937) / 2) ^ 2)));
  ans := case when km <= 15 then 'amravati' else 'other' end;
  update public.app_phones set area = ans, area_at = now() where id = p_id;
  return ans;
end $$;
revoke all on function public.phone_area(uuid, double precision, double precision) from public;
grant execute on function public.phone_area(uuid, double precision, double precision) to anon, authenticated;

create or replace function public.refuse_outside_area() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.app_phones where user_id = new.user_id and area = 'amravati' and area_at > now() - interval '2 days') then
    raise exception 'NOT_IN_AREA';
  end if;
  return new;
end $$;
revoke execute on function public.refuse_outside_area() from public, anon, authenticated;
drop trigger if exists refuse_outside_area on public.print_orders;
create trigger refuse_outside_area before insert on public.print_orders for each row execute function public.refuse_outside_area();
commit;
select tgname, tgenabled from pg_trigger where tgname in ('refuse_outside_area', 'refuse_when_closed');
