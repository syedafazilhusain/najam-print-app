-- Run after 6-stop-offer.sql. Safe to run again. Customers can pay by UPI before they collect.
-- pay_state: claimed = the customer says it is paid, paid = the shop saw the money, missing = the shop did not find it.
begin;
alter table public.print_orders add column if not exists pay_state text;
alter table public.print_orders add column if not exists pay_ref text;
alter table public.print_orders add column if not exists paid_at timestamptz;
alter table public.print_orders drop constraint if exists print_orders_pay_check;
alter table public.print_orders add constraint print_orders_pay_check
  check ((pay_state is null or pay_state in ('claimed','paid','missing')) and (pay_ref is null or pay_ref ~ '^[0-9]{12}$')) not valid;
create unique index if not exists print_orders_pay_ref_uniq on public.print_orders (pay_ref) where pay_ref is not null;

-- A new order never arrives as already paid, and the time of payment is always the database's own.
create or replace function public.guard_payment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.pay_state := null; new.pay_ref := null; new.paid_at := null;
  elsif new.pay_state is distinct from old.pay_state then
    new.paid_at := case when new.pay_state = 'paid' then now() end;
  else
    new.paid_at := old.paid_at;
  end if;
  return new;
end $$;
drop trigger if exists guard_payment on public.print_orders;
create trigger guard_payment before insert or update on public.print_orders
  for each row execute function public.guard_payment();

-- The only thing a customer can say about an order that is already placed.
create or replace function public.claim_payment(p_order uuid, p_ref text default null) returns text
language plpgsql security definer set search_path = ''
as $$
declare ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  if ref is not null and ref !~ '^[0-9]{12}$' then raise exception 'BAD_REF'; end if;
  begin
    update public.print_orders set pay_state = 'claimed', pay_ref = ref
      where id = p_order and user_id = auth.uid() and status in ('accepted','printed','out')
        and (pay_state is null or pay_state = 'missing');
  exception when unique_violation then raise exception 'USED_REF';
  end;
  return (select pay_state from public.print_orders where id = p_order and user_id = auth.uid());
end $$;
revoke all on function public.claim_payment(uuid, text), public.guard_payment() from public, anon;
grant execute on function public.claim_payment(uuid, text) to authenticated;
commit;
