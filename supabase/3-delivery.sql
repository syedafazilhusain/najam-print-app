-- Run after 2-login-devices-offers.sql.
begin;
alter table public.shop_settings add column if not exists delivery jsonb;
alter table public.print_orders add column if not exists delivery jsonb;
alter table public.print_orders drop constraint if exists print_orders_delivery_check;
alter table public.print_orders add constraint print_orders_delivery_check
  check (delivery is null or (jsonb_typeof(delivery) = 'object' and pg_column_size(delivery) < 2000)) not valid;
alter table public.print_orders drop constraint if exists print_orders_status_check;
alter table public.print_orders add constraint print_orders_status_check
  check (status in ('pending','accepted','printed','out','delivered','cancelled')) not valid;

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
      'name', o.customer_name, 'home', o.delivery is not null,
      'open', o.status in ('pending', 'accepted') or (o.delivery is not null and o.status in ('printed', 'out')),
      'what', case when o.delivery is not null then 'HOME DELIVERY ' || coalesce(o.delivery ->> 'km', '?') || ' km, ' else '' end
        || (select string_agg(coalesce(i ->> 'sizeLabel', i ->> 'paperSize', 'File') || ' x ' || coalesce(i ->> 'copies', '1'), ', ')
            from jsonb_array_elements(o.items) i)) order by o.created_at)
    from (select * from public.print_orders p
          where case when own then p.status = 'pending' else p.user_id = uid and p.created_at > now() - interval '3 days' end
          order by p.created_at desc limit 30) o), '[]'::jsonb);
end $$;
commit;
