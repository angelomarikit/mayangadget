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

2. Run **one** SQL migration in the Supabase SQL editor:

   `supabase/migrations/20261206130000_mayan_gadget_schema.sql`

   This creates normalized tables (catalog, orders, content, settings), **storage buckets** (`catalog`, `collections`, `content`, `store-assets`, `payment-proofs`), RLS, and seed rows (collections, navigation, guest customers, draft pages).

3. Create your admin user under **Authentication → Users**, then:

   ```sql
   insert into public.user_roles (user_id, role)
   values ('<your-user-uuid>', 'admin');
   ```

4. Restart `npm run dev`, sign in at `/admin/login`.

### How data syncs

| Area | Tables |
|------|--------|
| Settings, shipping, payment QR | `store_settings` + `store-assets` bucket |
| Homepage sections | `site_sections` |
| Navigation | `navigation_items` |
| Collections / products / variants / photos | `collections`, `products`, `product_variants`, `product_images`, `product_collections` + `catalog` / `collections` buckets |
| Orders, payments, fulfillment | `orders`, `order_items`, `payments`, `fulfillments`, … + `payment-proofs` bucket |
| Customers, pages, blog, feedback | matching tables |

- **Admin (signed in):** changes debounce-save to the database (~800ms).
- **Storefront visitors:** load published catalog and content via anon RLS (no orders or costs).
- **Guest checkout:** new orders insert via anon policies; admin sees them after sync.

Product and collection images uploaded in admin are stored in Supabase Storage, not only in the browser.

## Documentation

- `docs/architecture.md` — routes and modules
- `docs/data-dictionary.md` — column contracts
- `docs/phase-status.md` — phase gate

## Brand

Logo: `public/brand/mayan-gadget-logo.png`