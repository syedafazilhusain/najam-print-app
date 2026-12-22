-- Run after 7-payments.sql. Lets a customer delete their account and personal details from the app.
-- The shop keeps only the order code, what was printed and the amount, for its accounts.
begin;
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
  delete from auth.users where id = uid; -- its orders stay without an owner
  return 'done';
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
commit;
