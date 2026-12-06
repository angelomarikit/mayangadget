# Phase status — Mayan Gadget

## Current phase
**Phase 2 bootstrap — Supabase auth + JSON snapshot sync**, while catalog/checkout logic remains in the session domain layer. Continue with normalized tables (products, orders, RPC checkout) after snapshot flow is validated in production.

## Completed in this change
- Storefront at `/` (not `/store`); legacy `/store/*` redirects.
- Empty admin default (`createEmptyState`) — no sample orders, products, or dashboard filler metrics.
- Supabase client, `AuthProvider`, `/admin/login`, `RequireAdmin` when env is set.
- Normalized SQL migration: catalog, orders, content, settings, storage buckets, RLS (`supabase/migrations/20261206130000_mayan_gadget_schema.sql`).
- Frontend load/persist per table (`fetchDemoState` / `persistDemoState`); product/collection images in Storage.

## Explicitly not done
- Migrations **applied on a live Supabase project** (file only until you run it).
- Normalized product/order tables, transactional checkout RPC, Storage buckets, customer auth.
- Payment gateways, courier APIs, email recovery, production deployment.

## Evidence
Recorded 6 Dec 2026 from this workspace:

- `npm test` — Vitest, 14 tests passed.
- `npm run typecheck` — `tsc --noEmit` passed.

Re-run browser QA after setting `VITE_SUPABASE_*` and applying the migration: `/`, `/admin/login`, protected `/admin`, empty dashboard, sign-in sync.

## Next steps
1. Apply migration and create admin `user_roles` row (see `README.md`).
2. Add products/collections in admin; confirm `storefront_public` updates for anonymous `/`.
3. Plan normalized schema per `DATABASE_ANALYST_EXPERT.md` and retire full JSON snapshots for catalog/orders when ready.