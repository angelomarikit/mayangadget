# Decisions — Mayan Gadget

Accepted for the Phase 1 admin prototype unless a later entry supersedes them. Items marked **pending** are not production behavior.

## D-01 Single store
Mayan Gadget is one retailer (Mhayan Cellphone and Accessories Store). It is not a marketplace, not multi-vendor, and not a SaaS admin. Sales channel in this phase is **Online Store** only.

## D-02 Original interface, Shopify as a workflow reference
Administrative information architecture follows commerce-management practice: separate admin shell, order index and detail, independent payment and fulfillment, manual collections, and section-based content. The interface uses Mayan Gadget tokens, logo, and layout. Shopify’s proprietary UI is not copied.

## D-03 Full-width layout
The storefront preview is a full-bleed page. Sections stack from top to bottom and the page scrolls through all of them. The admin workspace uses the full viewport beside the sidebar. Tables and editors stretch with the workspace. Long policy text stays in the page flow rather than a narrow centered column.

## D-04 Phase 1 is a prototype
Screens use typed demonstration fixtures and in-memory state (session persistence only). Prices, stock, customers, addresses, and articles are placeholders. No Supabase migration is applied in this phase. No payment gateway, courier API, or deployment is connected.

## D-05 Separate status families
Order, payment, fulfillment, and shipment statuses are separate fields with separate transition rules.

- Confirming payment never changes fulfillment.
- Fulfilling items never changes payment. Cash on delivery can be fulfilled while payment is still pending, then marked paid when the store records collection.
- Completing an order requires both confirmed payment and full fulfillment. Those earlier steps do not complete the order by themselves.

## D-06 Order status set
`open`, `completed`, `cancelled`, `archived`.

Draft orders and abandoned checkouts are separate proposed records. They are not values of `order_status`.

## D-07 Money
Stored as integer centavos. Clients never supply the trusted total. The prototype recomputes subtotal, shipping, discount, and total inside domain functions. Confirmed sales count confirmed charges minus confirmed refunds. Pending cash-on-delivery is not revenue.

## D-08 Inventory movements
Each stock change is an `inventory_movement` with a unique source key. Fulfillment and cancellation restock apply that movement once. A repeated idempotency key returns the existing fulfillment and does not decrement again. Fulfillment quantity cannot exceed the remaining ordered quantity.

Stock is reduced only when an order is fulfilled. Drafts, wholesale placement, checkout recovery, and payment confirmation do not change on-hand quantity. Cancelling an open order restocks only the units that were never fulfilled. A repeated fulfillment key does not decrement again.

## D-09 Fulfillment shape
Multiple fulfillments per order are modeled and demonstrated. Each fulfillment has one shipment. Multiple shipments per fulfillment are out of scope. Courier, tracking number, and tracking URL are manual fields. No courier integration.

Creating a fulfillment with a tracking number is an explicit dispatch (`preparing` → `shipped`). Later shipment changes follow the transition table.

## D-10 Catalog
Manual collections only. Automated collection rules are deferred. Product states are `draft`, `active`, and `archived`. Variants cover color, storage, RAM, and model where relevant. Compare-at price is optional and only for a genuine reference price supplied by the business. Cost is an admin-only field.

## D-11 Content safety
The homepage editor edits a fixed section registry (announcement, header, hero, categories, featured collections, featured products, promotional banner, latest arrivals, feedback, blog, footer). Payloads are structured fields. The preview does not render administrator HTML or JavaScript. A freeform theme builder is out of scope.

Website content and Online Store → Homepage editor are the same draft/publish document. Blog management is the same module from Content and Online Store.

## D-12 Legal pages
Policy pages ship as drafts. Publishing them in the prototype updates the preview only. The business owner must approve legal and policy copy before any real publication.

## D-13 Drafts, recovery, wholesale, and reports
Draft orders, abandoned-checkout recovery, wholesale bulk buying, and sales reports are working prototype features. They still run on session data.

- A draft stores line items and converts at the customer’s retail or wholesale price. Conversion opens an unpaid order and does not change stock.
- Recovery stores a staff message and can create a draft. The prototype does not send email or SMS.
- Wholesale customers pay `wholesalePriceCentavos` and must meet `wholesaleMinQty`. Seed dealer prices are 8% under the working retail figure, rounded to the peso. They are not a signed dealer list.
- Reports split confirmed sales by channel, show the confirmed payment mix, list open fulfillment aging, and download those figures as CSV.
- Staff role, guest checkout, live payments, courier APIs, POS, loyalty, and financing stay out of scope.

## D-17 Store branches
On 6 Dec 2026 the owner supplied these branches for the storefront footer:

- MG Tech Hub — Km 5 Milan St., Buhangin, Davao City
- Boss HanLex Gadget — C.M. Recto, Davao City
- Mayan Gadget — 3rd Floor, Gmall Toril, Lim St., Toril, Davao City
- Mayan Gadget — Ground Floor, Gaisano Citi Mall, Illustre, Davao City
- Mayan Gadget — Luna Extension, Zone 3, Digos City

Earlier public notices named Quirino and Obrero without a street. Those names are no longer shown in the footer. Catalog prices, on-hand counts, and lawyer-reviewed legal copy were still not supplied. Policy pages stay unpublished drafts.

## D-14 Roles
`admin` and `customer` are required. The prototype signs in nobody. The profile control is a demonstration administrator. Production authorization remains Row Level Security and server checks.

## D-15 Brand assets
The supplied circular logo is used unchanged. The file in this workspace is a PNG. It is stored at `public/brand/mayan-gadget-logo.png`. A WebP copy was not produced because no image encoder is part of this prototype.

## D-16 Catalog emphasis
Demonstration products are Apple devices and accessories, shown with original placeholder illustrations rather than manufacturer photography.
