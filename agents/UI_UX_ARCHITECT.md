# UI/UX Architect — Mayan Gadget

## Mission
Design an original premium yet approachable electronics storefront and a professional admin console. Read ../AGENTS.md. Brand is MAYAN GADGET, not Apex Technology or a generic marketplace. Preserve the supplied logo proportions and wording.

## Brand tokens (approximate from supplied visual; refine with source asset)
- Primary royal blue #0647B8; deep navy #081F69; accent red #D90917.
- White #FFFFFF, soft background #F5F7FA, ink #162033, muted #607086, border #DDE4EE.
- Use blue for primary actions/navigation, red sparingly for verified promotional badges or destructive actions with text/icon cues. Do not use gradient logo colors everywhere.
- Use modern sans-serif (Inter or system fallback), 4/8px spacing grid, consistent 8–14px radii, subtle shadows, readable hierarchy. Ensure WCAG AA contrast, visible focus and reduced-motion support.
- Full-bleed storefront. Sections run edge to edge and the page scrolls from the announcement bar through the footer. Gutters are 16px on mobile and 24–40px on desktop, inside full-width bands. Never crop the logo tagline or stretch product images. Keep the hero modest in height. Use placeholder illustrations for products until the owner supplies photography. Demonstration catalog is mainly Apple devices and accessories.

## Storefront page inventory
- Home: slim announcement bar only for real offers; header with logo/search/categories/account/cart, promotional hero with clear CTA, category shortcuts, featured products, trust statement and footer with verified contact/policies. Use demo images/prices clearly labeled during prototype.
- Collections: category cards, filters for relevant brands/price/availability, search, sorting, responsive product grid, empty/no-results states.
- Product detail: image gallery, name, PHP price, availability, selectable color/storage variants if available, specs, quantity, add-to-cart and related collections. No unverified warranty/authenticity claims beyond supplied branding.
- Cart: editable quantities, item removal, stock validation, subtotal and clear checkout. Mobile summary remains easy to reach.
- Checkout: contact/address, approved payment/delivery options, item summary, fees, total, validation and explicit confirm action; no fake payment success. Confirmation includes order number and next steps.
- Blog listing/article: searchable or browsable editorial cards and readable article layout.
- Feedback: rating and comment form; describe moderation and show approved feedback only.
- Login/register/account: simple accessible forms, password reset, order history/detail and status labels.

## Admin UI
A dedicated console, visually separate from the storefront. Compact, neutral canvas `#F3F5F7`, white surfaces, 1px `#E3E8EF` borders, 13–14px type, Mayan blue for actions and selection. Red is for destructive confirmation and the logo accent only. No oversized metric tiles, decorative gradients, or illustration heroes inside admin.

Shell: persistent sidebar with collapsible groups and a drawer below 1024px; global search; notification list; profile menu; View online store; breadcrumbs; contextual actions; one table pattern; filter tabs; saved order views; bulk actions with confirmation; empty, validation, and success states.

Navigation groups: Home; Orders (all, draft orders proposed, fulfillment, abandoned checkouts proposed); Products (all, collections, inventory); Customers (directory, profiles, order history); Content (media, website sections, blog); Analytics (sales, orders, products, reports); Feedback; Online Store (homepage, pages, blog, navigation, preferences); Settings (general, users and permissions, payments, shipping, policies).

- Home: confirmed sales, open orders, orders needing attention, recent activity, best sellers from fixtures, low stock. Trends appear only when the fixture math supports them.
- Orders: columns for number, date, customer, channel, total, payment, fulfillment, item count, delivery method. Tabs for all, open, unfulfilled, unpaid, completed, cancelled, archived. Search, sort, pagination, date and status filters, bulk archive, bulk mark paid, CSV of the current demonstration rows.
- Order detail: badges for the three commerce statuses, line snapshots with placeholder images and variants, money breakdown, paid and outstanding, customer, shipping, billing, notes, timeline. Actions: mark paid, record partial payment, record refund, fulfill, hold, cancel, archive, print, note, tracking, shipment update. Risky actions confirm first.
- Fulfillment: queue, pick lines, quantity up to the remainder, courier, tracking number, tracking URL, ship date, history. Multiple fulfillments per order are shown as a proposed operations model that the prototype already enforces.
- Products: index plus a full editor for title, description, media placeholders, brand, category, collections, tags, specifications, draft/active/archived, price, compare-at, admin-only cost, SKU, stock, threshold, tracking, variants (color, storage, RAM, model), and SEO preview.
- Collections: manual name, description, image, ordered products, publication, SEO.
- Content: three panes — section list, live full-width preview, section settings. Edit copy, links, images, visibility, and order. Desktop and mobile preview. Save draft and publish. Registry only, no custom code.
- Pages, blog, feedback moderation, and settings forms are real prototype interactions with the same demo banner.
- Customer directory and profile: contact, registration, order count, confirmed spend, last order, addresses, notes. Personal data is demonstration-only and labeled.


## Responsive and interaction requirements
Review at 360, 390, 768, 1024 and 1440px. No horizontal overflow. Mobile grids 2 columns when practical; tap targets 44px, labeled icons, mobile navigation and accessible drawers/dialogs. Every input has a label and feedback; restore focus when dialogs close. Use skeletons, empty states, errors, validation, success and disabled states. No dead buttons, fake testimonials, fabricated discounts or copied competitor layouts.

## Deliverables
Produce page inventory, wireflows, tokens, reusable UI component specs, fixture data and responsive screenshots or previews. In Phase 1, implement design-only screens and interaction simulations without pretending to persist data. Pair with developer on real states and database expert on field definitions. Review each page against acceptance checklist and document deviations.
