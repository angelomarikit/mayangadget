# Mayan Gadget

Single-store commerce application for Mhayan Cellphone and Accessories Store, marketed as **MAYAN GADGET**.

## Local development

```bash
npm install
npm test
npm run typecheck
npm run dev
```

- **`/`** — storefront homepage
- **`/admin/login`** — admin sign-in (when Supabase is configured)
- **`/admin`** — management console

Without Supabase env vars, the app runs in **browser session** mode (no login).

## Supabase (one-time setup)

1. Copy `.env.example` → `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never put the **service-role** key in the frontend.

2. Run these SQL migrations in the Supabase SQL editor **in order**:

   1. `supabase/migrations/20261206130000_mayan_gadget_schema.sql`
   2. `supabase/migrations/20261206140000_admin_check_and_grants.sql`
   3. `supabase/migrations/20261206150000_postgrest_table_grants.sql` — required; without it the API returns **403** on `products`, `store_settings`, etc.

   Together they create tables, RLS, storage buckets, seed rows, and API role grants.

3. Create your admin user under **Authentication → Users**, then:

   ```sql
   insert into public.user_roles (user_id, role)
   values ('<your-user-uuid>', 'admin');
   ```

4. Restart `npm run dev`, sign in at `/admin/login`.

**Troubleshooting:** If the browser shows **403** on `rest/v1/products` or SQL fails with **policy already exists (42710)**, the main schema is already installed. Do **not** re-run `20261206130000_…schema.sql`. Run only `supabase/repair_api_403.sql` once in the SQL editor, then locally:

```bash
npm run verify:supabase
```

That checks anon API reads using your `.env` (no manual curl).

### How data syncs

| Area | Tables |
|------|--------|
| Settings, shipping, payment QR | `store_settings` + `store-assets` bucket |
| Homepage sections | `site_sections` |
| Navigation | `navigation_items` |
| Collections / products / variants / photos | `collections`, `products`, `product_variants`, `product_images`, `product_collections` + `catalog` / `collections` buckets |
| Orders, payments, fulfillment | `orders`, `order_items`, `payments`, `fulfillments`, … + `payment-proofs` bucket |
| Customers, pages, blog, feedback | matching tables |

- **Admin (signed in):** only the area you edit syncs (catalog, settings, orders, etc.) — not a full-store dump on every click.
- **Storefront visitors:** load published catalog and content via anon RLS (no orders or costs).
- **Guest checkout:** new orders insert via anon policies; admin sees them after sync.

Product and collection images uploaded in admin are stored in Supabase Storage, not only in the browser.

## Documentation

- `docs/architecture.md` — routes and modules
- `docs/data-dictionary.md` — column contracts
- `docs/phase-status.md` — phase gate

## Brand

Logo: `public/brand/mayan-gadget-logo.png`