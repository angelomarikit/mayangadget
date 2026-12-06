-- Mayan Gadget — normalized storefront + admin schema (run ONCE in Supabase SQL editor)
-- If policies already exist (error 42710), do NOT re-run this file. Run instead:
--   supabase/migrations/20261206150000_postgrest_table_grants.sql
-- After first run: create Auth user, then grant admin:
--   insert into public.user_roles (user_id, role) values ('<uuid>', 'admin');

create extension if not exists pgcrypto;

-- ─── Auth helpers ───────────────────────────────────────────────────────────

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'customer')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  );
$$;

grant execute on function public.is_admin() to authenticated, anon;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Store settings (single row) ────────────────────────────────────────────

create table if not exists public.store_settings (
  id text primary key default 'default',
  legal_name text not null default '',
  trade_name text not null default 'Mayan Gadget',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  branches jsonb not null default '[]'::jsonb,
  timezone text not null default 'Asia/Manila',
  currency text not null default 'PHP',
  cod_enabled boolean not null default true,
  bank_instructions text not null default '',
  ewallet_instructions text not null default '',
  card_manual_note text not null default '',
  payment_qr_path text not null default '',
  standard_delivery_fee_centavos int not null default 15000,
  free_delivery_threshold_centavos int not null default 5000000,
  jnt_rates jsonb not null default '{}'::jsonb,
  lbc_rates jsonb not null default '{}'::jsonb,
  pickup_enabled boolean not null default true,
  pickup_note text not null default '',
  homepage_title text not null default '',
  meta_description text not null default '',
  stock_policy text not null default 'on_fulfillment',
  placeholder_product_photos boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ─── Homepage sections ───────────────────────────────────────────────────────

create table if not exists public.site_sections (
  section_key text primary key,
  sort_order int not null,
  draft jsonb not null,
  published jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.navigation_items (
  id text primary key,
  menu text not null check (menu in ('header', 'footer')),
  label text not null,
  href text not null,
  visible boolean not null default true,
  sort_order int not null default 0
);

-- ─── Catalog ─────────────────────────────────────────────────────────────────

create table if not exists public.collections (
  id text primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  image_path text not null default '',
  image_url text not null default '',
  tint text not null default '#0647b8',
  published boolean not null default false,
  seo_title text not null default '',
  seo_description text not null default '',
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  brand text not null default '',
  category text not null default '',
  tags text[] not null default '{}',
  specs jsonb not null default '[]'::jsonb,
  status text not null check (status in ('draft', 'active', 'archived')),
  seo_title text not null default '',
  seo_description text not null default '',
  image_path text not null default '',
  image_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_variants (
  id text primary key,
  product_id text not null references public.products (id) on delete cascade,
  sku text not null unique,
  color text not null default '',
  storage text not null default '',
  ram text not null default '',
  model text not null default '',
  device_kind text not null default 'phone',
  price_centavos int not null check (price_centavos >= 0),
  compare_at_centavos int,
  cost_centavos int,
  wholesale_price_centavos int not null default 0,
  wholesale_min_qty int not null default 1,
  stock_qty int not null default 0,
  low_stock_threshold int not null default 0,
  track_inventory boolean not null default true,
  available boolean not null default true,
  tint text not null default '#1c3d73'
);

create table if not exists public.product_images (
  id text primary key,
  product_id text not null references public.products (id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  sort_order int not null default 0
);

create table if not exists public.product_collections (
  collection_id text not null references public.collections (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  sort_order int not null default 0,
  primary key (collection_id, product_id)
);

-- ─── Customers ───────────────────────────────────────────────────────────────

create table if not exists public.customers (
  id text primary key,
  profile_id uuid references public.profiles (user_id) on delete set null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  kind text not null check (kind in ('retail', 'wholesale')),
  registered_at timestamptz not null default now(),
  address jsonb not null default '{}'::jsonb
);

create table if not exists public.customer_notes (
  id text primary key,
  customer_id text not null references public.customers (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- ─── Orders ─────────────────────────────────────────────────────────────────

create table if not exists public.orders (
  id text primary key,
  order_number text not null unique,
  customer_id text not null references public.customers (id),
  channel text not null check (channel in ('online_store', 'wholesale')),
  order_status text not null,
  payment_status text not null,
  fulfillment_status text not null,
  fulfillment_hold boolean not null default false,
  archived_from text,
  delivery_method text not null,
  shipping_zone text,
  subtotal_centavos int not null,
  discount_centavos int not null default 0,
  shipping_centavos int not null default 0,
  total_centavos int not null,
  shipping jsonb not null,
  billing jsonb not null,
  placed_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id text primary key,
  order_id text not null references public.orders (id) on delete cascade,
  variant_id text not null,
  product_id text not null,
  title text not null,
  variant_label text not null,
  sku text not null,
  tint text not null default '',
  device_kind text not null default 'phone',
  unit_price_centavos int not null,
  quantity int not null check (quantity > 0),
  fulfilled_qty int not null default 0 check (fulfilled_qty >= 0)
);

create table if not exists public.payments (
  id text primary key,
  order_id text not null references public.orders (id) on delete cascade,
  entry_type text not null check (entry_type in ('charge', 'refund')),
  method text not null,
  amount_centavos int not null,
  state text not null check (state in ('pending', 'confirmed', 'failed')),
  note text not null default '',
  proof_path text not null default '',
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table if not exists public.fulfillments (
  id text primary key,
  order_id text not null references public.orders (id) on delete cascade,
  idempotency_key text not null unique,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.fulfillment_items (
  fulfillment_id text not null references public.fulfillments (id) on delete cascade,
  order_item_id text not null references public.order_items (id) on delete cascade,
  quantity int not null check (quantity > 0),
  primary key (fulfillment_id, order_item_id)
);

create table if not exists public.shipments (
  id text primary key,
  fulfillment_id text not null unique references public.fulfillments (id) on delete cascade,
  status text not null,
  courier text not null default '',
  tracking_number text not null default '',
  tracking_url text not null default '',
  shipped_at timestamptz,
  delivered_at timestamptz
);

create table if not exists public.order_events (
  id text primary key,
  order_id text not null references public.orders (id) on delete cascade,
  actor text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.order_notes (
  id text primary key,
  order_id text not null references public.orders (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id text primary key,
  variant_id text not null,
  quantity_delta int not null,
  reason text not null,
  source_type text not null,
  source_id text not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.draft_orders (
  id text primary key,
  draft_number text not null,
  customer_id text not null references public.customers (id),
  channel text not null,
  lines jsonb not null default '[]'::jsonb,
  note text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.abandoned_checkouts (
  id text primary key,
  customer_id text,
  customer_label text not null,
  email text not null default '',
  lines jsonb not null default '[]'::jsonb,
  summary text not null default '',
  total_centavos int not null default 0,
  status text not null default 'open',
  recovery_note text not null default '',
  updated_at timestamptz not null default now()
);

-- ─── Content ─────────────────────────────────────────────────────────────────

create table if not exists public.pages (
  id text primary key,
  slug text not null unique,
  title text not null,
  body text not null default '',
  status text not null check (status in ('draft', 'published')),
  seo_title text not null default '',
  seo_description text not null default '',
  is_policy boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id text primary key,
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  body text not null default '',
  status text not null check (status in ('draft', 'published')),
  updated_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id text primary key,
  customer_id text not null references public.customers (id),
  rating int not null check (rating between 1 and 5),
  body text not null,
  status text not null check (status in ('pending', 'published', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id text primary key,
  name text not null,
  alt text not null default '',
  kind text not null,
  tint text not null default '#0647b8',
  storage_path text not null default ''
);

create table if not exists public.saved_order_views (
  id text primary key,
  name text not null,
  tab text not null,
  payment text not null,
  fulfillment text not null,
  from_date text not null default '',
  to_date text not null default ''
);

-- ─── Indexes ─────────────────────────────────────────────────────────────────

create index if not exists products_status_slug_idx on public.products (status, slug);
create index if not exists product_variants_product_idx on public.product_variants (product_id);
create index if not exists orders_placed_idx on public.orders (placed_at desc);
create index if not exists orders_status_idx on public.orders (order_status, payment_status, fulfillment_status);

-- ─── RLS ─────────────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.store_settings enable row level security;
alter table public.site_sections enable row level security;
alter table public.navigation_items enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.product_collections enable row level security;
alter table public.customers enable row level security;
alter table public.customer_notes enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.fulfillments enable row level security;
alter table public.fulfillment_items enable row level security;
alter table public.shipments enable row level security;
alter table public.order_events enable row level security;
alter table public.order_notes enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.draft_orders enable row level security;
alter table public.abandoned_checkouts enable row level security;
alter table public.pages enable row level security;
alter table public.blog_posts enable row level security;
alter table public.feedback enable row level security;
alter table public.media_assets enable row level security;
alter table public.saved_order_views enable row level security;

-- Profiles / roles
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Public read: published catalog & storefront content
create policy settings_public_read on public.store_settings for select to anon, authenticated using (true);
create policy settings_admin_write on public.store_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy sections_public_read on public.site_sections for select to anon, authenticated using (true);
create policy sections_admin_write on public.site_sections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy navigation_public_read on public.navigation_items for select to anon, authenticated using (visible = true);
create policy navigation_admin_all on public.navigation_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy collections_public_read on public.collections for select to anon, authenticated using (published = true);
create policy collections_admin_all on public.collections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy products_public_read on public.products for select to anon, authenticated
  using (status = 'active');
create policy products_admin_all on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy variants_public_read on public.product_variants for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy variants_admin_all on public.product_variants for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy product_images_public_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy product_images_admin_all on public.product_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy product_collections_public_read on public.product_collections for select to anon, authenticated using (true);
create policy product_collections_admin_all on public.product_collections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy pages_public_read on public.pages for select to anon, authenticated using (status = 'published');
create policy pages_admin_all on public.pages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy blog_public_read on public.blog_posts for select to anon, authenticated using (status = 'published');
create policy blog_admin_all on public.blog_posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy feedback_public_read on public.feedback for select to anon, authenticated using (status = 'published');
create policy feedback_admin_all on public.feedback for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Admin-only operational data
create policy customers_admin on public.customers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy customer_notes_admin on public.customer_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy orders_admin on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy order_items_admin on public.order_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy payments_admin on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy fulfillments_admin on public.fulfillments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy fulfillment_items_admin on public.fulfillment_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy shipments_admin on public.shipments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy order_events_admin on public.order_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy order_notes_admin on public.order_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy movements_admin on public.inventory_movements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy drafts_admin on public.draft_orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy abandoned_admin on public.abandoned_checkouts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy media_admin on public.media_assets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy saved_views_admin on public.saved_order_views for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- PostgREST needs role grants in addition to RLS (see 20261206150000_postgrest_table_grants.sql).

-- Guest checkout: allow anonymous inserts into orders graph (admin loads them)
create policy orders_anon_insert on public.orders for insert to anon with check (true);
create policy order_items_anon_insert on public.order_items for insert to anon with check (true);
create policy payments_anon_insert on public.payments for insert to anon with check (true);
create policy order_events_anon_insert on public.order_events for insert to anon with check (true);

-- ─── Storage buckets ─────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('catalog', 'catalog', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('collections', 'collections', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('content', 'content', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('store-assets', 'store-assets', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy catalog_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'catalog');
create policy catalog_admin_write on storage.objects for all to authenticated
  using (bucket_id = 'catalog' and public.is_admin()) with check (bucket_id = 'catalog' and public.is_admin());

create policy collections_storage_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'collections');
create policy collections_storage_write on storage.objects for all to authenticated
  using (bucket_id = 'collections' and public.is_admin()) with check (bucket_id = 'collections' and public.is_admin());

create policy content_storage_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'content');
create policy content_storage_write on storage.objects for all to authenticated
  using (bucket_id = 'content' and public.is_admin()) with check (bucket_id = 'content' and public.is_admin());

create policy store_assets_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'store-assets');
create policy store_assets_write on storage.objects for all to authenticated
  using (bucket_id = 'store-assets' and public.is_admin()) with check (bucket_id = 'store-assets' and public.is_admin());

create policy payment_proofs_admin on storage.objects for all to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin()) with check (bucket_id = 'payment-proofs' and public.is_admin());

-- ─── Seed (empty catalog, live homepage structure) ───────────────────────────

insert into public.store_settings (id) values ('default') on conflict (id) do nothing;

insert into public.customers (id, name, email, phone, kind, address) values
  ('cus_retail', 'Guest checkout', '', '', 'retail', '{"name":"","phone":"","line1":"","city":"","region":"","postal":""}'::jsonb),
  ('cus_wholesale', 'Wholesale buyer', '', '', 'wholesale', '{"name":"","phone":"","line1":"","city":"","region":"","postal":""}'::jsonb)
on conflict (id) do nothing;

insert into public.collections (id, slug, title, description, image_url, tint, published, seo_title, seo_description, sort_order) values
  ('col_phones', 'smartphones', 'Smartphones', 'Phones you publish in the catalog.', '/images/collections/smartphones.webp', '#1c3d73', true, 'Smartphones', 'Smartphones at Mayan Gadget.', 1),
  ('col_tablets', 'tablets', 'Tablets', 'Tablets you publish in the catalog.', '/images/collections/tablets.webp', '#4b5563', true, 'Tablets', 'Tablets at Mayan Gadget.', 2),
  ('col_computers', 'laptops', 'Laptops', 'Laptops you publish in the catalog.', '/images/collections/laptops.webp', '#7ea4c4', true, 'Laptops', 'Laptops at Mayan Gadget.', 3),
  ('col_wearables', 'wearables', 'Wearables', 'Wearables you publish in the catalog.', '/images/collections/wearables.webp', '#111827', true, 'Wearables', 'Wearables at Mayan Gadget.', 4),
  ('col_audio', 'audio', 'Audio', 'Audio you publish in the catalog.', '/images/collections/audio.webp', '#e5e7eb', true, 'Audio', 'Audio at Mayan Gadget.', 5),
  ('col_accessories', 'accessories', 'Accessories', 'Accessories you publish in the catalog.', '/images/collections/accessories.webp', '#f8fafc', true, 'Accessories', 'Accessories at Mayan Gadget.', 6)
on conflict (id) do nothing;

insert into public.navigation_items (id, menu, label, href, visible, sort_order) values
  ('nav_phones', 'header', 'Smartphones', '/collections/smartphones', true, 1),
  ('nav_wholesale', 'header', 'Wholesale', '/wholesale', true, 2),
  ('nav_tablets', 'header', 'Tablets', '/collections/tablets', true, 3),
  ('nav_audio', 'header', 'Audio', '/collections/audio', true, 4),
  ('nav_wear', 'header', 'Wearables', '/collections/wearables', true, 5),
  ('nav_about', 'footer', 'About', '#pages-about', true, 1),
  ('nav_contact', 'footer', 'Contact', '#pages-contact', true, 2),
  ('nav_faq', 'footer', 'FAQ', '#pages-faq', true, 3)
on conflict (id) do nothing;

insert into public.pages (id, slug, title, body, status, is_policy) values
  ('page_about', 'about', 'About', 'Draft about page. Edit in Admin → Online store → Pages.', 'draft', false),
  ('page_contact', 'contact', 'Contact', 'Draft contact page. Edit in Admin → Online store → Pages.', 'draft', false),
  ('page_shipping', 'shipping-policy', 'Shipping policy', 'Draft shipping policy.', 'draft', true),
  ('page_returns', 'returns-policy', 'Returns policy', 'Draft returns policy.', 'draft', true),
  ('page_privacy', 'privacy-policy', 'Privacy policy', 'Draft privacy policy.', 'draft', true)
on conflict (id) do nothing;