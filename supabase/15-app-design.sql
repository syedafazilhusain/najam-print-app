-- Run after 14-orders-only-in-amravati.sql. The shop can change how the customer app looks and which videos it shows.
begin;
alter table public.shop_settings add column if not exists look jsonb;
alter table public.shop_settings drop constraint if exists shop_settings_look_check;
alter table public.shop_settings add constraint shop_settings_look_check
  check (look is null or (jsonb_typeof(look) = 'object' and pg_column_size(look) < 60000));

-- Videos and pictures the shop adds. Everyone may watch them; only the shop adds and removes.
insert into storage.buckets (id, name, public) values ('app-media', 'app-media', true)
  on conflict (id) do nothing;
update storage.buckets set public = true, file_size_limit = 41943040,
  allowed_mime_types = array['video/mp4','image/webp','image/jpeg','image/png']
  where id = 'app-media';
drop policy if exists "app-media: owner sees" on storage.objects;
drop policy if exists "app-media: owner adds" on storage.objects;
drop policy if exists "app-media: owner deletes" on storage.objects;
create policy "app-media: owner sees" on storage.objects for select to authenticated
  using (bucket_id = 'app-media' and (select public.is_owner()));
create policy "app-media: owner adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'app-media' and (select public.is_owner()));
create policy "app-media: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'app-media' and (select public.is_owner()));
commit;
select policyname, cmd, roles from pg_policies where schemaname = 'storage' and policyname like 'app-media%';
