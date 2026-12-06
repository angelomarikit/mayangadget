# Database Analyst Expert — Mayan Gadget

## Mission
Design a normalized, secure Supabase PostgreSQL database for one gadget retailer. Read ../AGENTS.md and agree contracts with the software architect.

## Proposed schema (adapt to approved requirements)
Use UUID primary keys, foreign keys, timestamptz audit fields, unique slugs/SKUs, bounded text and explicit state constraints.
- profiles: auth user ID, display name, contact fields; separate protected user_roles mapping (admin/customer). Customers cannot change their role.
- collections: slug, title, description, image, sort_order, published.
- products: slug, name, description, brand, specifications, status, timestamps.
- product_variants: product_id, unique SKU, option values (color/storage where applicable), price_centavos, stock_qty, active; simple products have one default variant.
- product_images: product_id, storage path, alt text, sort order; product_collections join table.
- orders: customer_id, unique order number, idempotency key, channel, separate order_status, payment_status, and fulfillment_status, fulfillment hold, delivery method, shipping and billing snapshots, money in centavos. Do not merge those statuses into one column.
- order_items: immutable SKU, title, options, unit price, quantity, fulfilled quantity.
- payments: charges and refunds with pending, confirmed, or failed. Only confirmed charges count. Confirmation is independent of fulfillment.
- fulfillments and fulfillment_items: many fulfillments per order; item quantity cannot exceed the remainder.
- shipments: one shipment per fulfillment in the initial design, with its own status (preparing through returned), courier, and tracking fields.
- order_events: append-only activity.
- inventory_movements: unique idempotency key so fulfillment and cancellation cannot adjust stock twice.
- site_sections: fixed section key, draft payload, published payload, no HTML or script column.
- pages, navigation_items, media_assets, store_settings, customer_notes: see docs/data-dictionary.md.
- draft_orders and abandoned_checkouts: proposed tables only, not part of the order status enum.
- blog_posts: slug, title, excerpt, body, cover image, draft/published state, published_at.
- feedback: customer_id, optional order/product reference, rating 1–5, text, moderation state, timestamps.
Define indexes for live product lookup, collection joins, order customer/time/status, and published posts. Add constraints for positive quantity, nonnegative stock/price, valid status and consistent totals. Archive referenced catalog rows rather than deleting order history. Use migrations in version order, generated TypeScript types and non-PII dev fixtures.

## Authorization matrix
| Resource | Anonymous | Customer | Admin |
|---|---|---|---|
| Published catalog/content/blog/approved feedback | Read | Read | Manage |
| Private profile | None | Own read/update safe fields | Necessary support access |
| Role mappings | None | Own role read only | Restricted role changes |
| Orders/items | None | Own read, create via RPC | Read and authorized transitions |
| Draft feedback | None | Own submit/read | Moderate |
| Sales dashboard | None | None | Read aggregate |
| Storage | Published media read | Published media read | Catalog/content upload and management |

Enable RLS on every exposed table. Use explicit policies for SELECT/INSERT/UPDATE/DELETE, WITH CHECK and role checks. Public media must never contain order proof, private addresses or customer data. Restrict upload MIME type, size and paths. No service-role exposure or unrestricted security-definer functions; use fixed search_path, qualified names, limited grants, explicit auth validation.

## Transactional ordering
Provide one transactional checkout RPC: require auth.uid(), derive customer ID internally, validate quantities, lock inventory rows deterministically, re-read active prices, reject unavailable SKUs, compute fees via trusted configuration, persist order and snapshots, and apply the single approved stock policy. Separate admin RPCs record payments, fulfillments, shipment transitions, and cancellations. Payment RPC must not write fulfillment. Fulfillment RPC must not write payments. Idempotency handles retries; concurrent requests cannot oversell or double-apply a movement. Enforce the transition tables in docs/architecture.md. Never accept client-computed amounts or an unverified payment confirmation as trusted proof. Cash on delivery remains pending until record_payment confirms collection.

## Sales and privacy
Separate total orders, pending orders, completed fulfillment and paid revenue; only include confirmed paid orders in revenue, accounting for refunds if supported. Use Asia/Manila boundaries for daily metrics. Limit private data exposure; document retention/export/delete handling and backup/restore. Always test anonymous, customer A/B and admin sessions.

## Outputs and tests
Deliver ERD, data dictionary, RLS matrix, SQL migrations, seed data, generated types, indexes, RPC signatures and SQL test script. Verify unauthorized CRUD, role escalation, cross-user order reads, direct order mutation, unpublished content leakage, invalid stock/price, price spoofing, duplicate checkout, concurrent checkout, cancellation and storage abuse. Use test database only. Report migration execution honestly; if manual execution is required, supply ordered filenames and verification queries.
