-- Run after 11-ring-when-open.sql. No order is taken while the shop is closed,
-- unless the owner has switched on "Orders while closed" (hours.orders).
begin;
create or replace function public.refuse_when_closed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.shop_is_open() and not coalesce((select (hours ->> 'orders')::boolean from public.shop_settings where id = 'main'), false) then
    raise exception 'SHOP_CLOSED';
  end if;
  return new;
end $$;
revoke execute on function public.refuse_when_closed() from public, anon, authenticated;
drop trigger if exists refuse_when_closed on public.print_orders;
create trigger refuse_when_closed before insert on public.print_orders for each row execute function public.refuse_when_closed();
commit;
select tgname, tgenabled from pg_trigger where tgname = 'refuse_when_closed';
