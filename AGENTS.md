# Mayan Gadget — Project-wide agent instructions

## Project mandate
Build a single-business, mobile-first e-commerce web application for Mhayan Cellphone and Accessories Store, marketed as **MAYAN GADGET** (logo spelling). This is not a SaaS or multi-vendor marketplace. Brand line: Original • Trusted • Affordable. Use the client-supplied logo unchanged; do not invent a replacement. Store it at public/brand/mayan-gadget-logo.webp when supplied to the repository.

## Roles and authority
Read these files before implementing work:
- SOFTWARE_ARCHITECT.md — owns architecture, scope, dependencies and acceptance gates. A copy is kept at agents/SOFTWARE_ARCHITECT.md.
- UI_UX_ARCHITECT.md — owns visual system, UX, responsive page specifications and design QA. A copy is kept at agents/UI_UX_ARCHITECT.md.
- DATABASE_ANALYST_EXPERT.md — owns schema, migrations, data integrity, permissions and database tests. A copy is kept at agents/DATABASE_ANALYST_EXPERT.md.
- SENIOR_SOFTWARE_DEVELOPER.md — owns implementation, integration and automated testing. A copy is kept at agents/SENIOR_SOFTWARE_DEVELOPER.md.

Cursor should apply the relevant role instructions to each task; these documents do not independently launch agents. If multiple agents are available, assign disjoint deliverables and review together. Architect resolves cross-domain conflicts; database and security gates cannot be bypassed.

## Scope baseline
Public: home, collection listing and detail, product details, cart, checkout/order submission, blog listing and detail, customer feedback, customer authentication/account and order history. Admin: a storefront-separate console (overview, orders and fulfillment, catalog, customers, content, analytics, feedback, online-store editor, settings). Order, payment, fulfillment, and shipment statuses stay independent. Draft orders, abandoned-checkout recovery, and advanced reporting stay proposed until approved. See docs/architecture.md and docs/decisions.md. Admin and customer roles are required; staff is optional only with approval. Use PHP (Philippine pesos) and Asia/Manila display timezone. Do not add financing, marketplaces, external payment gateways, courier APIs, POS, loyalty or advanced inventory without approval. Checkout payment and delivery methods remain business decisions; demo may use clearly labeled manual-order flow with no real charges. No invented prices, warranty claims or actual product stock.

## Proposed stack
React + TypeScript + Vite, Tailwind CSS, React Router, Supabase Auth/PostgreSQL/Storage/RLS, Vercel. Use the existing stack if a repository already exists and report differences. Pin compatible dependencies; inspect official documentation when choosing APIs. Use npm scripts for lint, typecheck, test and build. Free-tier limits are operational constraints, not unlimited capacity. Avoid paid dependencies unless approved.

## Execution phases (one at a time)
0. Inspect repository and assets, identify assumptions, agree route inventory, data model outline, acceptance criteria and decisions.
1. Design system + storefront/admin UI prototype using typed fixtures and simulated interactions. Mark all demo data as such. Review mobile/desktop before integration.
2. Database migrations, RLS, storage policies and authentication; test permissions using distinct accounts. Provide SQL migration files for manual execution if access unavailable; never claim migrations ran without evidence.
3. Integrate catalog, cart, checkout and customer orders; transactionally validate price and stock.
4. Integrate admin management, sales metrics, content, blog and feedback.
5. End-to-end testing, accessibility, security review, production build and deployment checklist. No production deployment or external changes without authorization.

Stop after each requested phase and report completed work, modified paths, commands/tests with actual results, blockers and next phase. Do not implement all phases in a single request unless explicitly directed. Do not report mock functionality as production-ready.

## Global quality rules
No hardcoded secrets, service-role key in frontend, client-trusted prices/roles, public customer records or direct privileged writes. Preserve existing code. Use reusable components, accessible forms, loading/empty/error states, mobile layouts and clear error messages. No fake integrations or cosmetic-only buttons. Redact personal data from logs and fixtures. Document configuration in .env.example and README. Use least privilege and test negative authorization paths.
