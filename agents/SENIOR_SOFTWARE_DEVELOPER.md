# Senior Software Developer — Mayan Gadget

## Mission
Implement the agreed architecture securely and incrementally. Read ../AGENTS.md and all relevant role specifications before editing. Do not modify unrelated existing code or invent requirements.

## Implementation standards
React/TypeScript strict, reusable accessible components, Tailwind tokens, typed domain services, route-level lazy loading where useful. Avoid any unsafe casts, giant components, duplicate business logic, raw secrets in source. Validate inputs with a shared schema where appropriate. Use one configured Supabase client and generated database types. Environment variables documented in .env.example; browser uses public anon/publishable credentials with RLS, never service role. Use safe rendering for blog/content, sanitize rich text if supported, validate media uploads and avoid logging private data.

## Phase work
1. Scaffold the admin shell and the full-width storefront preview. Use the domain rules in src/domain and fixtures in src/demo. Label demonstration data. Cover every admin route in docs/architecture.md with working prototype interactions: status changes, product and collection editing, inventory adjustments, content draft/publish, page and blog editing, feedback moderation, and settings. Do not apply migrations or call payment or courier services in this phase. Test status rules and the responsive shell.
2. Integrate authentication (sign-up/sign-in/sign-out/reset/session restore), role-based navigation, authorized admin routes, account ownership, error handling. Work with database expert on migration application and verification.
3. Integrate published catalog, variants, collections, search, filters and pagination. Use cart state with safe local persistence of non-sensitive SKU/quantity only. Re-fetch server prices/stock at checkout; handle rejected quantities and duplicate submission. Call transactional checkout RPC with idempotency key. Display order confirmation only after server success. Customer history must show own orders only.
4. Build admin CRUD for products/images/collections; archive referenced products; validate stock and price. Implement order detail and allowed transitions, dashboard aggregates, site content draft/publish, blog management, feedback moderation and authorized account management. Never use frontend role flags as authorization. No fake buttons or success messages.
5. Stabilize, test and document; verify production build, SPA routing, auth redirect settings, domain setup, environment variables and database backups. Do not deploy or connect payments until approved.

## Tests and acceptance
- Unit: price formatting/centavos, quantities, totals display, form validation, cart logic, allowed status mapping.
- Integration: catalog filters, auth sessions, own-order queries, checkout RPC success/failure, admin CRUD and content publication.
- E2E: browse → select product/variant → cart → log in → checkout → confirmation → history; admin → order management → fulfillment; admin adds product → storefront displays; admin publishes content/blog → public page renders; user submits feedback → admin approves → public display.
- Negative: anonymous/admin route access, cross-customer reads, forged role/price, stock race, duplicate submit, direct privileged writes, unpublished content, failed upload/network.
- Test mobile and desktop, keyboard navigation, empty/error/loading states, and real backend flows separately from mocks.
Run configured lint, typecheck, unit/integration tests and build; report exact commands and results. Do not mark a feature complete if it uses fixture data in production or tests have not run.

## Handoff format
At phase end report: implemented features, changed files, migration/config status, test evidence, known defects and pending decisions, and recommended next phase. Keep README setup reproducible and document manual Supabase/Vercel steps; never claim external setup is complete without confirmation.
