-- Run after 10-shop-hours.sql. While the shop is closed the owner's phone is not told about waiting
-- orders. At opening time they all show up for it and ring. Same rules as src/lib/hours.js.
begin;
create or replace function public.shop_is_open(p_at timestamptz default now()) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare f text; h jsonb; u timestamptz; t timestamp; d date; v jsonb; a time; b time;
begin
  select force_status, coalesce(hours, '{}'::jsonb) into f, h from public.shop_settings where id = 'main';
  h := coalesce(h, '{}'::jsonb);
  u := (h ->> 'until')::timestamptz;
  if f in ('open', 'closed') and (u is null or u > p_at) then return f = 'open'; end if;
  t := p_at at time zone 'Asia/Kolkata';
  for i in 0..1 loop -- yesterday too, for a closing time after midnight
    d := t::date - i;
    v := h -> 'days' -> extract(dow from d)::int::text;
    continue when v = '"closed"'::jsonb
      or exists (select 1 from jsonb_array_elements(coalesce(h -> 'off', '[]'::jsonb)) o where d between (o ->> 'from')::date and (o ->> 'to')::date);
    a := coalesce(v ->> 0, h ->> 'open', '10:00')::time;
    b := coalesce(v ->> 1, h ->> 'close', '23:30')::time;
    if d + a <= t and t < d + b + (case when b <= a then interval '1 day' else interval '0' end) then return true; end if;
  end loop;
  return false;
exception when others then return true; -- a broken setting must never silence the shop
end $$;
revoke execute on function public.shop_is_open(timestamptz) from public, anon, authenticated;

create or replace function public.device_orders(key text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid; sid uuid; own boolean; ring boolean;
begin
  select user_id, session_id into uid, sid from public.device_keys where key_hash = encode(sha256(convert_to(key, 'UTF8')), 'hex');
  if uid is null then return null; end if;
  own := exists (select 1 from public.shop_owners where user_id = uid);
  if own and not exists (select 1 from public.owner_devices where session_id = sid and removed_at is null) then
    return case when sid is null then '[]'::jsonb end;
  end if;
  ring := own and public.shop_is_open();
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'code', o.code, 'status', o.status, 'amount', o.total_amount,
      'name', o.customer_name, 'home', o.delivery is not null,
      'open', o.status in ('pending', 'accepted') or (o.delivery is not null and o.status in ('printed', 'out')),
      'what', case when o.delivery is not null then 'HOME DELIVERY ' || coalesce(o.delivery ->> 'km', '?') || ' km, ' else '' end
        || (select string_agg(coalesce(i ->> 'sizeLabel', i ->> 'paperSize', 'File') || ' x ' || coalesce(i ->> 'copies', '1'), ', ')
            from jsonb_array_elements(o.items) i)) order by o.created_at)
    from (select * from public.print_orders p
          where case when own then ring and p.status = 'pending' else p.user_id = uid and p.created_at > now() - interval '3 days' end
          order by p.created_at desc limit 30) o), '[]'::jsonb);
end $$;
commit;
select public.shop_is_open() as open_now, public.shop_is_open('2026-12-23 15:00+05:30') as open_at_3pm;
