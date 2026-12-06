# Architecture — Mayan Gadget

Phase 1 admin prototype. Read `AGENTS.md`, `docs/decisions.md`, and `docs/data-dictionary.md` with this document.

## System shape

```text
Browser
  /            Storefront (homepage)
  /admin/login Supabase admin sign-in (when configured)
  /admin/*     Admin shell
        │
        ▼
src/domain        Pure rules: money, statuses, fulfillment, inventory
src/demo          Session store + empty default; optional Supabase sync
src/features      Admin pages and storefront
src/lib/supabase  Auth client, admin snapshot, public storefront snapshot
        │
        ▼
Supabase          Auth, PostgreSQL (admin_store_state, storefront_public), RLS
                  Migration file provided; run on your project to activate
```

Presentation reads and writes the demo store. Domain functions are the only place that change orders, stock, and publication snapshots. Pages do not invent totals or skip transition checks.

## Admin shell

`AdminShell` is a dedicated layout. It does not reuse the storefront header.

- Persistent left sidebar, collapsible groups, independent scroll
- Drawer below the `lg` breakpoint
- Top bar: breadcrumbs, global search, notifications, view-online-store, profile
- Sticky demo banner so placeholder data cannot be read as live operations
- Main column scrolls page content, including long editors

## Route inventory

| Path | Screen |
|---|---|
| `/` | Storefront homepage |
| `/collections` | Collection index |
| `/collections/:slug` | Collection products |
| `/products/:slug` | Product detail |
| `/cart`, `/checkout` | Cart and checkout |
| `/wholesale` | Wholesale price list |
| `/pages/:slug` | Information pages |
| `/admin/login` | Admin sign-in (Supabase) |
| `/admin` | Business overview |
| `/admin/orders` | Order index |
| `/admin/orders/drafts` | Draft orders. Conversion does not change stock |
| `/admin/orders/wholesale` | Wholesale desk for bulk orders |
| `/admin/orders/abandoned` | Abandoned checkouts. Recovery stores a note and can create a draft |
| `/admin/orders/:orderId` | Order detail |
| `/admin/fulfillment` | Fulfillment queue |
| `/admin/products` | Product index |
| `/admin/products/new` | Create product |
| `/admin/products/:productId` | Product editor |
| `/admin/collections` | Collections |
| `/admin/collections/:collectionId` | Collection editor |
| `/admin/inventory` | Inventory and movements |
| `/admin/customers` | Customer directory |
| `/admin/customers/history` | Order history across customers |
| `/admin/customers/:customerId` | Profile, addresses, notes, orders |
| `/admin/content/media` | Media library placeholders |
| `/admin/content` | Website section editor |
| `/admin/blog` and `/admin/blog/:postId` | Blog |
| `/admin/analytics/sales` | Sales overview |
| `/admin/analytics/orders` | Order report |
| `/admin/analytics/products` | Product performance |
| `/admin/analytics/reports` | Channel split, payment mix, fulfillment aging, and CSV |
| `/admin/feedback` | Moderation |
| `/admin/online-store` | Same section editor as content |
| `/admin/online-store/pages` | Information pages |
| `/admin/online-store/pages/:pageId` | Page editor |
| `/admin/online-store/navigation` | Header/footer menu |
| `/admin/online-store/preferences` | Storefront preferences |
| `/admin/settings` | General store profile |
| `/admin/settings/users` | Demonstration accounts and permission matrix |
| `/admin/settings/payments` | Manual payment methods |
| `/admin/settings/shipping` | Delivery methods and demo fees |
| `/admin/settings/policies` | Policy page status |

Legacy `/store/*` URLs redirect to the matching path without the `/store` prefix. Customer account routes (`/login`, `/register`, `/account`) remain future work. When Supabase is configured, `/admin` requires an admin role; without env vars, `/admin` stays open for local development.

## Status transitions

### Order

| From | Allowed |
|---|---|
| open | completed, cancelled, archived |
| completed | archived |
| cancelled | archived |
| archived | restore to the status stored before archive |

`completed` is rejected unless payment is `paid` or `partially_refunded` and fulfillment is `fulfilled`.

### Payment (derived from payment records, never from fulfillment)

| Status | Meaning |
|---|---|
| pending | No confirmed cash yet, collection still open (including cash on delivery) |
| partially_paid | Confirmed net is above zero and below the total |
| paid | Confirmed net covers the total |
| partially_refunded | A refund exists and a net balance remains |
| refunded | Confirmed charges were fully refunded |
| failed | No confirmed cash and the attempt failed, including a cancel of an unpaid order |

### Fulfillment

| Status | Meaning |
|---|---|
| unfulfilled | Nothing fulfilled, not on hold |
| partially_fulfilled | Some units fulfilled |
| fulfilled | All units fulfilled |
| on_hold | Hold flag set and the order is not fully fulfilled |

### Shipment

`preparing → packed → shipped → in_transit → delivered`, with `returned` available after dispatch. Dispatch at fulfillment time may move `preparing → shipped` when a tracking number is recorded. `delivered` does not mark the order paid.

## Order lifecycle (prototype)

1. An open order already exists in fixtures, or a draft is converted. Stock is unchanged until fulfillment.
2. Domain code snapshots line price, SKU, and options on the line. Later catalog edits do not rewrite those snapshots.
3. Recording payment inserts a payment row and recomputes payment status only.
4. Fulfillment inserts fulfillment items, one shipment, and inventory movements, then recomputes fulfillment status only.
5. Cancellation of an open order restocks unfulfilled units once and leaves confirmed payments for a separate refund.
6. Archive keeps the record and removes it from the open queue. It does not refund or restock.

## Content lifecycle

Editors mutate a draft document. The storefront preview reads the published snapshot. Discard draft restores the draft from published. Publish copies draft onto published inside the prototype session.

## Module map

| Module | Responsibility |
|---|---|
| `src/domain` | Money, validation, transitions, mutations |
| `src/demo` | Apple-catalog fixtures and `DemoProvider` |
| `src/components/admin` | Shell, table, dialogs, badges |
| `src/features/admin` | Screens |
| `src/features/storefront` | Full-width section preview |
| `docs` | Decisions, schema proposal, phase evidence |

Future `src/lib/supabase.ts` is intentionally absent until phase 2.

## Security boundary

The prototype has no authentication. Copy on the users screen states that. Production must enforce the matrix in `docs/data-dictionary.md` with RLS and transactional functions. UI checks in this phase are usability, not security.
