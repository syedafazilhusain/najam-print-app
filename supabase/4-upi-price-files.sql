-- Run after 3-delivery.sql.
begin;
alter table public.shop_settings add column if not exists upi text;
alter table public.print_orders add column if not exists price_was numeric;
alter table public.print_orders add column if not exists price_note text;
update storage.buckets set allowed_mime_types = array['application/pdf','image/jpeg','image/png','image/webp','audio/webm','audio/mp4','audio/ogg',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'] where id = 'print-files';
commit;
