-- Run after 4-upi-price-files.sql.
begin;
-- starts_at: hidden from customers until then. bw_rate: A4 black & white costs this while the offer runs.
alter table public.offers add column if not exists starts_at timestamptz not null default now();
alter table public.offers add column if not exists bw_rate numeric check (bw_rate > 0 and bw_rate < 1000);
grant insert (starts_at, bw_rate) on public.offers to authenticated;
drop policy if exists "offers are public" on public.offers;
create policy "offers are public" on public.offers for select to anon, authenticated using (starts_at <= now() or (select public.is_owner()));

-- Phones announce an offer when its number is higher than the last one they saw, so offers
-- that are still waiting always move behind a newer one.
create or replace function public.requeue_offers() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in select id from public.offers where starts_at > now() order by starts_at, id loop
    update public.offers set id = default where id = r.id;
  end loop;
  return null;
end $$;
drop trigger if exists requeue_offers on public.offers;
create trigger requeue_offers after insert on public.offers for each statement execute function public.requeue_offers();
commit;
