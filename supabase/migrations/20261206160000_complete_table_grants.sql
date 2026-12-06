-- Run if repair_api_403.sql was run before media_assets and other admin tables were listed.
-- Safe to run multiple times.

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

grant usage on schema storage to anon, authenticated;
grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.current_user_is_admin() to anon, authenticated;