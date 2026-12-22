-- Run after 5-scheduled-offers.sql. Lets the shop end a running offer early.
begin;
grant update (ends_at) on public.offers to authenticated;
drop policy if exists "owner stops offers" on public.offers;
create policy "owner stops offers" on public.offers for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
commit;
