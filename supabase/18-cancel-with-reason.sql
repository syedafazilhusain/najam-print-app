-- Run after 17-same-phone-old-orders.sql. The shop can say why it cancelled an order, and a customer can take back
-- an order that the shop has not approved yet.
begin;
alter table public.print_orders add column if not exists cancelled_by text;
alter table public.print_orders add column if not exists cancel_note text;
alter table public.print_orders drop constraint if exists print_orders_cancel_check;
alter table public.print_orders add constraint print_orders_cancel_check
  check ((cancelled_by is null or cancelled_by = 'customer') and char_length(coalesce(cancel_note, '')) <= 200) not valid;

-- A new order never arrives with these, and an order that is brought back loses them.
create or replace function public.guard_cancel() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status <> 'cancelled' then new.cancelled_by := null; new.cancel_note := null; end if;
  return new;
end $$;
revoke execute on function public.guard_cancel() from public, anon, authenticated;
drop trigger if exists guard_cancel on public.print_orders;
create trigger guard_cancel before insert or update on public.print_orders for each row execute function public.guard_cancel();

create or replace function public.cancel_my_order(p_order uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare now_is text;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  update public.print_orders set status = 'cancelled', cancelled_by = 'customer'
    where id = p_order and status = 'pending' and (user_id = auth.uid() or user_id in (select public.my_history()));
  select status into now_is from public.print_orders where id = p_order and (user_id = auth.uid() or user_id in (select public.my_history()));
  return now_is; -- 'accepted' means that the shop was faster
end $$;
revoke all on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated;
commit;
select column_name from information_schema.columns where table_name = 'print_orders' and column_name in ('cancelled_by', 'cancel_note') order by 1;
