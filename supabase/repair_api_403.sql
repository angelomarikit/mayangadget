-- Supabase SQL Editor: paste and Run (safe to run again).
-- Fixes 403 on REST API and "could not sync". Do NOT re-run the full schema migration.

grant usage on schema public to anon, authenticated;

grant select on public.store_settings to anon, authenticated;
grant select on public.site_sections to anon, authenticated;
grant select on public.navigation_items to anon, authenticated;
grant select on public.collections to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_variants to anon, authenticated;
grant select on public.product_images to anon, authenticated;
grant select on public.product_collections to anon, authenticated;
grant select on public.pages to anon, authenticated;
grant select on public.blog_posts to anon, authenticated;
grant select on public.feedback to anon, authenticated;

grant insert on public.orders to anon;
grant insert on public.order_items to anon;
grant insert on public.payments to anon;
grant insert on public.order_events to anon;

grant select, insert, update, delete on public.store_settings to authenticated;
grant select, insert, update, delete on public.site_sections to authenticated;
grant select, insert, update, delete on public.navigation_items to authenticated;
grant select, insert, update, delete on public.collections to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_variants to authenticated;
grant select, insert, update, delete on public.product_images to authenticated;
grant select, insert, update, delete on public.product_collections to authenticated;
grant select, insert, update, delete on public.pages to authenticated;
grant select, insert, update, delete on public.blog_posts to authenticated;
grant select, insert, update, delete on public.feedback to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.customer_notes to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select, insert, update, delete on public.order_items to authenticated;
grant select, insert, update, delete on public.payments to authenticated;
grant select, insert, update, delete on public.fulfillments to authenticated;
grant select, insert, update, delete on public.fulfillment_items to authenticated;
grant select, insert, update, delete on public.shipments to authenticated;
grant select, insert, update, delete on public.order_events to authenticated;
grant select, insert, update, delete on public.order_notes to authenticated;
grant select, insert, update, delete on public.inventory_movements to authenticated;
grant select, insert, update, delete on public.draft_orders to authenticated;
grant select, insert, update, delete on public.abandoned_checkouts to authenticated;
grant select, insert, update, delete on public.media_assets to authenticated;
grant select, insert, update, delete on public.saved_order_views to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;

grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.current_user_is_admin() to anon, authenticated;

-- Storage API (product photo uploads)
grant usage on schema storage to anon, authenticated;
grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;

drop policy if exists payment_proofs_anon_insert on storage.objects;
create policy payment_proofs_anon_insert on storage.objects
  for insert to anon
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'orders'
  );

-- Restore menu if a failed sync wiped navigation_items
insert into public.navigation_items (id, menu, label, href, visible, sort_order) values
  ('nav_phones', 'header', 'Smartphones', '/collections/smartphones', true, 1),
  ('nav_wholesale', 'header', 'Wholesale', '/wholesale', true, 2),
  ('nav_tablets', 'header', 'Tablets', '/collections/tablets', true, 3),
  ('nav_audio', 'header', 'Audio', '/collections/audio', true, 4),
  ('nav_wear', 'header', 'Wearables', '/collections/wearables', true, 5),
  ('nav_about', 'footer', 'About', '/pages/about', true, 1),
  ('nav_contact', 'footer', 'Contact', '/pages/contact', true, 2),
  ('nav_faq', 'footer', 'FAQ', '/pages/faq', true, 3)
on conflict (id) do update set
  menu = excluded.menu,
  label = excluded.label,
  href = excluded.href,
  visible = excluded.visible,
  sort_order = excluded.sort_order;