-- Run after 9-clear-history.sql. Opening times, weekly off days and holidays.
begin;
alter table public.shop_settings add column if not exists hours jsonb;
alter table public.shop_settings drop constraint if exists shop_settings_hours_check;
alter table public.shop_settings add constraint shop_settings_hours_check
  check (hours is null or (jsonb_typeof(hours) = 'object' and pg_column_size(hours) < 8000));
-- From here the shop follows its timing, instead of staying on "open" till someone changes it.
update public.shop_settings set force_status = 'auto' where id = 'main' and hours is null and force_status = 'open';
commit;
select force_status, hours from public.shop_settings where id = 'main';
