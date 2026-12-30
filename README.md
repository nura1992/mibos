# MIBOS — MANAB-IBO

**MANAB-IBO (Intelligent Business Operations)** is a multi-branch ERP/CRM platform for Nigerian retail, pharmacy, bakery, wholesale, boutique and factory businesses — sales/POS, inventory, finance, HR, procurement, manufacturing, logistics and reporting in one place.

## Phase 1 frontend (current)

A complete static-first frontend lives in [`public/`](public/): public website, authentication + onboarding, role-based app shell with 13 role dashboards and six industry-specific Branch Manager layouts, inventory, offline-capable POS, business modules and reports. It runs in a clearly labelled **demo mode** until the Laravel backend endpoints are confirmed (see `public/assets/js/config.js` — all endpoint slots are intentionally `null`, and payment providers stay disabled until server-side verification).

Full architecture, route map, component library, implementation plan and test results: **[docs/PHASE_1_FRONTEND_REPORT.md](docs/PHASE_1_FRONTEND_REPORT.md)**.

### Run the demo

```bash
python3 -m http.server 8000 --bind 0.0.0.0 --directory public
# open http://localhost:8000/#/
```

### Run Phase 2/3 (backend-connected)

```bash
npm start   # Node reference backend: API + frontend on http://localhost:8000
# open http://localhost:8000/?live=1#/login   (demo accounts, password 123456)
```

Live mode uses httpOnly cookie sessions + CSRF against the Phase 2 API contract; POS sales are confirmed by the server and reports download as CSV. The contract is implemented twice with identical routes/shapes: the Node reference backend (`server/server.js`, hardened in Phase 3 with login rate limiting + security headers) and the production **Laravel 13** app in [`laravel/`](laravel/README.md) (`composer install && php artisan migrate --seed && php artisan serve`). See **[docs/PHASE_2_BACKEND_INTEGRATION.md](docs/PHASE_2_BACKEND_INTEGRATION.md)** (contract) and **[docs/PHASE_3_LARAVEL_AND_HARDENING.md](docs/PHASE_3_LARAVEL_AND_HARDENING.md)** (Laravel port, hardening, E2E evidence).

Sign in on `#/login` with any email/password and choose a demo role (owner, cashier, accountant, inventory controller, branch manager, …) to explore its dashboard. Serve the `public/` directory over HTTP — opening `index.html` via `file://` is not supported.

### Repository structure

```
public/                 # Phase 1 frontend (SPA shell, CSS, JS, PWA assets)
  index.html            #   entry shell
  assets/css/           #   design system + public + app stylesheets
  assets/js/            #   config, UI library, store, API service, offline/PWA, router
  assets/js/pages/      #   public site, auth/onboarding, dashboards, inventory, POS, modules, reports
  manifest.webmanifest  #   installable PWA manifest
  sw.js                 #   service worker (app-shell cache only; never caches /api/)
server/
  server.js           # Phase 2 reference backend (API + static), zero dependencies
  data.js             # seed dataset (demo passwords as scrypt hashes)
laravel/              # Phase 3 production backend (Laravel 13, same API contract)
  app/Http/Controllers/Api/  # auth, products, inventory, POS, payments, dashboards, reports
  database/migrations/  # users+profiles, products, sales, payments, reports, stock movements
  database/seeders/     # DemoSeeder: 18 demo accounts + catalogue dataset
  tests/Feature/Phase2ContractTest.php  # contract suite mirroring the Node tests
docs/
  PHASE_1_FRONTEND_REPORT.md   # architecture, plan, testing and backend contract
  PHASE_2_BACKEND_INTEGRATION.md  # API contract, live-mode wiring, Laravel mapping
  PHASE_3_LARAVEL_AND_HARDENING.md  # Laravel port, hardening, E2E journey evidence
  PHASE_4_ONBOARDING_AND_RESET.md  # workspace persistence, token-based resets, logo refresh
  PHASE_5_WEBHOOKS_MAIL_A11Y.md  # payment webhook verification, mail outbox, a11y audit, caching
  PHASE_6_RBAC_AND_MODULES.md  # server-side role enforcement, customers/suppliers writes, live modules
  PHASE_7_WORKSPACE_AND_MOVEMENTS.md  # Settings workspace management + stock movement history (audit trail)
  PHASE_8_TEAM_PAGINATION_SMTP.md  # team members in Settings, paginated movements, SMTP reset mail
  PHASE_9_LIVE_DASHBOARD_SYNC.md  # live dashboards computed from server data, automatic offline sync
  RETAIL_COMMAND_CENTRE.md      # 36-route retail shell, branch-scoped workflows and verification
  PHASE_10_PERSISTENCE.md  # optional MIBOS_DATA_FILE persistence for the reference backend
  PHASE_11_PARITY_AUDIT.md  # Node/Laravel contract parity audit + full Laravel syntax verification
  DEMO_ACCOUNTS.md    # all 18 demo login accounts
  DEPLOYMENT.md       # pilot runbook: Node + Laravel setup, env, webhooks, checklist
```

## Status / next steps

- **Retail & Supermarket command centre: implemented** — shared renderer for 36 module routes, branch-scoped Laravel operations, server-priced POS, persisted workflow records, dashboard/report/settings APIs, explicit branch grants, and cross-branch rejection. See **[docs/RETAIL_COMMAND_CENTRE.md](docs/RETAIL_COMMAND_CENTRE.md)**.
- **Phase 1 (frontend): complete** — public site, auth/onboarding, 18 demo accounts with six industry-specific Branch Manager dashboards, inventory, offline POS, modules and reports.
- **Phase 2 (backend integration): complete against the confirmed contract** — `MIBOS_LIVE_ENDPOINTS`, cookie sessions + CSRF, server-confirmed POS sales, product/inventory writes, report CSV downloads; implemented and tested via the zero-dependency reference backend in `server/`. Payment providers remain disabled until server credentials + webhook verification are configured.
- **Phase 12 (wiring audit + runbook): complete** — static cross-reference audit (routes→controllers/methods, imports, config keys, model↔migration columns, frontend endpoint coverage) caught and fixed a missing `warehouses.user_id` column in Laravel; new [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) pilot runbook (both backends, env tables, webhook registration, checklist).
- **Phase 11 (parity audit): complete** — route-by-route Node↔Laravel audit (three missing Node endpoints added: GET product by id, DELETE customer/supplier; Laravel model-binding 404s normalized to the Node shape) and AST syntax verification of all 64 Laravel PHP files via php-parser (PHP execution itself remains blocked by sandbox network policy — rationale documented). See **[docs/PHASE_11_PARITY_AUDIT.md](docs/PHASE_11_PARITY_AUDIT.md)**.
- **Phase 10 (reference-backend persistence): complete** — `MIBOS_DATA_FILE` opts the Node backend into an atomic JSON store (data + accounts/workspaces + id sequences) restored on boot and snapshotted after every mutation; corrupt stores are moved aside and reseeded; sessions/reset tokens intentionally not persisted; default remains in-memory. See **[docs/PHASE_10_PERSISTENCE.md](docs/PHASE_10_PERSISTENCE.md)**.
- **Phase 9 (live dashboards + auto-sync): complete** — live-mode dashboards now compute every KPI/table from server-hydrated records (demo mode unchanged); offline POS sales auto-flush on reconnect and after login hydration; dashboard Export downloads a real transactions CSV in live mode. No backend changes needed. See **[docs/PHASE_9_LIVE_DASHBOARD_SYNC.md](docs/PHASE_9_LIVE_DASHBOARD_SYNC.md)**.
- **Phase 8 (team, pagination, SMTP): complete** — Settings manages workspace team members (server-persisted, owner/director/branch_manager; also feeds the HR page); `GET /api/inventory/movements` is paginated (`limit`/`offset`/`meta`) with a Load-more movements card; the reference backend gained real SMTP delivery for password-reset mail (STARTTLS/AUTH, outbox fallback, still zero-dependency). See **[docs/PHASE_8_TEAM_PAGINATION_SMTP.md](docs/PHASE_8_TEAM_PAGINATION_SMTP.md)**.
- **Phase 7 (workspace + stock movements): complete** — Settings now manages branches/warehouses (server-persisted, owner/director/branch_manager, both backends); adjustments and POS sales record stock movements exposed via `GET /api/inventory/movements` with a movements card on Products/Inventory. See **[docs/PHASE_7_WORKSPACE_AND_MOVEMENTS.md](docs/PHASE_7_WORKSPACE_AND_MOVEMENTS.md)**.
- **Phase 6 (RBAC + live modules): complete** — role matrix enforced server-side in both backends (403 on unauthorized mutations); customers/suppliers write APIs; employees/marketers/batches/deliveries endpoints with pages rendering server data and working create flows. See **[docs/PHASE_6_RBAC_AND_MODULES.md](docs/PHASE_6_RBAC_AND_MODULES.md)**.
- **Phase 5 (webhooks, mail, a11y, caching): complete** — signature-verified payment webhooks in both backends (Paystack HMAC-SHA512, Flutterwave verif-hash, Moniepoint HMAC-SHA256), still disabled until secrets are configured; reset e-mail delivery wired (dev outbox + SPA-aware Laravel notification); accessibility audit clean (202 checks, 0 violations); static Last-Modified/304 caching. See **[docs/PHASE_5_WEBHOOKS_MAIL_A11Y.md](docs/PHASE_5_WEBHOOKS_MAIL_A11Y.md)**.
- **Phase 4 (onboarding depth + secure resets): complete** — onboarding persists branches/warehouses/team-size/plan/staff records (`POST /api/onboarding/complete` v2 + `GET /api/workspace`, both backends); password reset now requires a single-use 60-minute token (dev-echo in the reference backend unless `NODE_ENV=production`; Laravel broker e-mail flow); logo assets regenerated from the latest upload. See **[docs/PHASE_4_ONBOARDING_AND_RESET.md](docs/PHASE_4_ONBOARDING_AND_RESET.md)**.
- **Phase 3 (Laravel port + hardening): complete** — full Laravel 13 implementation of the same contract in `laravel/` (cookie-session API middleware, transactional POS, seeded demo tenant, contract feature tests); reference backend hardened (login rate limiting, security headers, graceful shutdown); onboarding/profile persistence wired end-to-end; full register→onboarding→POS→reports→re-login journey verified in live mode (17/17) with all earlier suites still green. PHP isn't available in the dev sandbox, so `php artisan test` should be run on first server setup.
- **Next:** follow [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) on a PHP 8.3+ host — `php artisan test`, configure provider secrets + register webhook URLs and production SMTP, real-browser/assistive-tech QA, then the live pilot.
