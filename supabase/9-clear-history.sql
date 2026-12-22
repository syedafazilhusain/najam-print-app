-- Run after 8-delete-account.sql. A customer can remove finished orders from their own list.
-- The shop still sees them, so its accounts stay right.
begin;
alter table public.print_orders add column if not exists customer_hidden boolean not null default false;
create or replace function public.hide_orders(p_order uuid default null) returns integer
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  update public.print_orders set customer_hidden = true
    where (user_id = auth.uid() or user_id in (select public.my_history())) and status in ('delivered','cancelled')
      and not customer_hidden and (p_order is null or id = p_order);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.hide_orders(uuid) from public, anon;
grant execute on function public.hide_orders(uuid) to authenticated;
commit;
