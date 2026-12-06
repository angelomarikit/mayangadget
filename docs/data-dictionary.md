# Proposed data dictionary — Mayan Gadget

**Schema file:** `supabase/migrations/20261206130000_mayan_gadget_schema.sql` — run once on your Supabase project. Until you run it, the app uses browser session mode. Names below match the migration and the prototype domain.

Conventions: UUID primary keys, `timestamptz` in UTC, display in `Asia/Manila`, money in integer centavos, unique slugs and SKUs, check constraints for enums below. Archive catalog rows that orders reference. Do not delete historical order lines.

## Commercial records

### orders
| Column | Notes |
|---|---|
| id | UUID |
| order_number | Unique, store-generated |
| customer_id | FK profiles |
| idempotency_key | Unique per customer for checkout retries |
| channel | `online_store` |
| order_status | `open` `completed` `cancelled` `archived` |
| payment_status | Derived cache of payment rows: `pending` `partially_paid` `paid` `partially_refunded` `refunded` `failed` |
| fulfillment_status | Derived cache: `unfulfilled` `partially_fulfilled` `fulfilled` `on_hold` |
| fulfillment_hold | Boolean |
| archived_from | Previous order status |
| delivery_method | `standard_delivery` `store_pickup` |
| currency | `PHP` |
| subtotal_centavos, discount_centavos, shipping_centavos, total_centavos | Nonnegative, `total = subtotal - discount + shipping` |
| shipping snapshot | Name, phone, address lines captured at checkout |
| billing snapshot | Same shape |
| placed_at | |

Payment status and fulfillment status stay in separate columns. Triggers or the transactional function refresh the caches from child rows. Application code must not set one to imply the other.

### order_items
Immutable snapshot: order_id, variant_id (nullable if later removed), sku, title, option label, unit_price_centavos, quantity, fulfilled_quantity. `fulfilled_quantity <= quantity`.

### payments
id, order_id, entry_type `charge` or `refund`, method `cod` `bank_transfer` `e_wallet` `card_manual`, amount_centavos, state `pending` `confirmed` `failed`, confirmed_at, note. A charge is revenue only when `state = confirmed`. Refunds reference the order and cannot exceed net confirmed charges. No gateway reference in phase 1.

### fulfillments
id, order_id, idempotency_key unique, note, created_at, created_by.

### fulfillment_items
fulfillment_id, order_item_id, quantity. Sum per order item cannot exceed ordered quantity. Enforced in the transactional function.

### shipments
id, fulfillment_id unique in the initial design, status `preparing` `packed` `shipped` `in_transit` `delivered` `returned`, courier, tracking_number, tracking_url, shipped_at, delivered_at. Status changes go through the transition list in `docs/architecture.md`.

### order_events
id, order_id, actor_id, at, message, from/to payloads for each status family that changed. Insert-only.

### inventory_movements
id, variant_id, quantity_delta, reason, source_type `fulfillment` `cancellation` `adjustment`, source_id, idempotency_key unique, created_at. The fulfillment function inserts movements and updates `stock_qty` in one transaction. A second call with the same key is a no-op.

## Catalog

### products
slug unique, title, description, brand, category, specifications jsonb, status `draft` `active` `archived`, seo fields, timestamps.

### product_variants
product_id, sku unique, option_color, option_storage, option_ram, option_model, price_centavos, compare_at_centavos nullable, cost_centavos nullable, stock_qty, low_stock_threshold, track_inventory, available. Cost is omitted from customer policies.

### product_images
product_id or variant_id, storage_path, alt, sort_order.

### collections
Manual only: slug, title, description, image, published, seo fields.

### product_collections
collection_id, product_id, sort_order. Primary key on the pair.

## Customers and access

### profiles
auth user id, display name, phone, created_at. Customers update their own safe fields.

### user_roles
user_id, role `admin` or `customer`. Customers cannot update this table. Admin changes are a restricted policy, not a profile column the user can edit.

### customer_notes
customer_id, author_id, body, created_at. Admin read/write. Never selected by the public storefront.

### addresses
Owned by the customer for account use. Orders keep their own snapshots so later address edits do not rewrite history.

## Content

### media_assets
id, path, alt, mime, byte_size, created_by. Public bucket only for published catalog and content images. No payment proofs or address documents.

### site_sections
Fixed `section_key` check constraint matching the registry in D-11. `draft_payload` and `published_payload` jsonb validated by the application schema (titles, hrefs, media ids, product ids, visibility, sort). No raw HTML column.

### pages
slug unique, title, body text, status `draft` or `published`, seo fields. Policy slugs are seeded. Publication of policy copy is an owner decision.

### blog_posts
slug, title, excerpt, body, cover, status, published_at.

### navigation_items
menu `header` or `footer`, label, href restricted to internal paths, sort_order, visible.

### store_settings
Single-row store profile: legal name, trade name, contact, timezone `Asia/Manila`, currency `PHP`, COD enabled, manual bank instructions, pickup and delivery fees. No secret keys.

### feedback
author, rating 1–5, body, status `pending` `published` `rejected`, optional product_id. Public read only `published`.

## Proposed tables (not production until approved)

### draft_orders
Separate from `orders`. Conversion creates a real order in one transaction.

### abandoned_checkouts
Contact, cart snapshot, last activity. Recovery messaging is not part of the schema until approved. Do not store card data.

## Transactional functions

| Function | Duty |
|---|---|
| `place_order` | Phase 3. Auth customer, lock variants, re-read price and stock, insert order, items, pending payment, events. |
| `record_payment` | Admin. Insert payment, refresh payment_status, insert event. Do not touch fulfillment. |
| `fulfill_order` | Admin. Lock order items and variants, reject excess quantity, insert fulfillment, shipment, movements, refresh fulfillment_status. |
| `cancel_order` | Admin. Open orders only. Restock unfulfilled quantity once. Do not auto-refund confirmed payments. |
| `publish_site_sections` | Admin. Copy validated draft payload to published. |

Each function is `security invoker` or a tightly scoped `security definer` with fixed `search_path`, explicit role check, and no broad grants.

## Row Level Security

| Resource | Anonymous | Customer | Admin |
|---|---|---|---|
| Published catalog, pages, blog, published sections, approved feedback | Read | Read | Manage |
| profiles | None | Own safe columns | Support read |
| user_roles | None | Own row read | Restricted update |
| orders, items, payments, fulfillments, shipments, events | None | Own order read; create only via `place_order` | Read and call transition functions |
| customer_notes, cost_centavos, inventory movements | None | None | Admin |
| Draft pages, draft sections, draft posts | None | None | Admin |
| Storage objects | Published media | Published media | Catalog and content paths |

Enable RLS on every table exposed to the Data API. Customer order policies use `customer_id = auth.uid()` and never a client-supplied role.

## Indexes

- products (status, slug), variants (sku), product_collections (collection_id, sort_order)
- orders (customer_id, placed_at desc), orders (order_status, payment_status, fulfillment_status)
- payments (order_id), fulfillments (order_id), movements (variant_id, created_at), movements (idempotency_key unique)
- pages and blog_posts (status, slug)

## Sales definitions

Confirmed sales = sum of confirmed charges minus confirmed refunds on orders that are not cancelled, using `Asia/Manila` day boundaries. Open unpaid totals are reported separately and are not sales. The prototype dashboard uses the same definition.
