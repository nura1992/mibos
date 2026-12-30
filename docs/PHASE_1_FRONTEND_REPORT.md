# MANAB-IBO — Phase 1 Frontend Report

**Date:** 30 December 2026  
**Branch:** `arena/bfccc913-mibos`  
**Status:** Phase 1 frontend complete (demo mode). Backend integration is pending endpoint confirmation — no production endpoints have been invented.

---

## 1. Executive summary

Phase 1 delivers a complete, runnable frontend for MANAB-IBO (Intelligent Business Operations) in `public/`:

- **21 files**, ~2,450 lines (HTML/CSS/JS), no build step required.
- A static-first **Vanilla ES6 single-page application** with hash routing (`#/...`), designed to run standalone today and embed into Laravel Blade in Phase 2 without rewrites.
- **17 public website page templates**, authentication + 6-step onboarding, **15 application routes**, **13 role dashboards** (later extended with six industry-specific Branch Manager layouts), **13 roles**, and **6 industry profiles** (supermarket, pharmacy, bakery, wholesale, boutique, factory) with industry-aware terminology.
- All sample figures are explicitly labelled **demo data**. Payment providers are shown as *not configured* until the backend verifies them, and offline POS sales remain **pending** until the server confirms them.

## 2. Frontend architecture

```
index.html (SPA shell)
  ├─ config.js ........ routes contract, roles, industries, nav, endpoint slots (null)
  ├─ ui.js ............ reusable components: icons, tables, modals, toasts, charts
  ├─ store.js ......... session + preferences + clearly-labelled DEMO dataset
  ├─ api.js ........... centralised API service (CSRF, 401 handling, demo adapter)
  ├─ offline.js ....... IndexedDB product cache + pending-sales queue, PWA/SW
  ├─ router.js ........ hash router with guards, params and query parsing
  ├─ pages/public.js .. public website (17 templates)
  ├─ pages/auth.js .... login / register / password flows / onboarding
  ├─ pages/dashboard.js  role + industry dashboards
  ├─ pages/inventory.js products + inventory
  ├─ pages/pos.js ..... point of sale with offline queue
  ├─ pages/modules.js . payments, CRM, procurement, finance, HR, marketing,
  │                      manufacturing, logistics, subscription, settings
  ├─ pages/reports.js . reports & analytics catalogue
  └─ app.js ........... app shell (sidebar/topbar/search/notifications), route guards, boot
```

**Layer responsibilities**

| Layer | Files | Responsibility |
|---|---|---|
| Presentation | `design-system.css`, `public.css`, `app.css` | Design tokens, public site, app shell, POS, responsive rules |
| Routing | `router.js`, route table in `app.js` | Hash routes, `:param` segments via regex groups, query strings, auth/role guards |
| State | `store.js` | Session/profile, preferences (sidebar density/collapse, industry), DEMO dataset |
| Services | `api.js`, `offline.js` | All network access goes through `API.*`; offline queue + service worker in `offline.js` |
| Components | `ui.js` | Icons, formatting, badges, data tables, modals, toasts, charts |
| Pages | `pages/*.js` | One module per surface; render functions only, no direct `fetch` |

**Key design decisions**

1. **No framework/build step in Phase 1** — the frontend runs from any static server and can be dropped into Blade later; page modules already follow a component-like structure.
2. **Centralised configuration** — every environment/endpoint value lives in `config.js` (`MIBOS_CONFIG`, `MIBOS_ENDPOINTS`). All endpoint slots are `null` until the Laravel backend confirms real paths.
3. **Demo adapter, honestly labelled** — when endpoints are unconfigured, `api.js` resolves labelled sample records and writes mutate only the in-memory DEMO dataset. Demo banners/tags appear on dashboards, POS, inventory and reports.
4. **Security defaults** — all user/dynamic text passes through `escapeHtml`; credentials and payment secrets are never stored in the browser; offline records strip sensitive fields before persisting.
5. **PWA** — `manifest.webmanifest` + `sw.js` cache only the app shell (GET assets). `/api/` traffic and non-GET requests are never cached.

## 3. Page structure / route map

**Public website (17 templates)** — `pages/public.js`

`#/`, `#/features`, `#/solutions`, `#/solutions/:industry`, `#/pricing`, `#/faq`, `#/contact`, `#/about`, `#/privacy`, `#/terms`, `#/security`, `#/partners`, `#/careers`, `#/press`, `#/blog`, `#/help`, `#/status`

**Authentication & onboarding** — `pages/auth.js`

`#/login` (with demo role picker), `#/register`, `#/forgot-password`, `#/reset-password`, `#/onboarding` (6 steps: Business → Industry → Branches → Warehouses → Staff → Plan, with stepper + progress bar; guarded).

**Application (15 routes, role-gated)** — `app.js` + `pages/*.js`

| Route | Module | Notes |
|---|---|---|
| `#/app/dashboard` | `dashboard.js` | 5 variants: owner, branch manager, cashier, accountant, inventory |
| `#/app/pos` | `pos.js` | Catalogue, cart, VAT, payment method, receipt, offline queue |
| `#/app/payments` | `modules.js` | Provider status (disabled until backend) + transactions |
| `#/app/products` | `inventory.js` | CRUD modal, search/filter/sort/pagination/bulk actions |
| `#/app/inventory` | `inventory.js` | Stock levels, warehouses, adjust/transfer, alerts |
| `#/app/customers` | `modules.js` | CRM: groups, loyalty points, debt |
| `#/app/suppliers` | `modules.js` | Procurement: suppliers, balances, purchase orders |
| `#/app/finance` | `modules.js` | Income/expenses/KPIs, ledger entries |
| `#/app/hr` | `modules.js` | Employees, roles, branches |
| `#/app/marketing` | `modules.js` | Marketer targets vs achievement, commission |
| `#/app/manufacturing` | `modules.js` | Production batches, planned vs produced |
| `#/app/logistics` | `modules.js` | Waybills, routes, operators, delivery status |
| `#/app/reports` | `reports.js` | 11 report types + sales overview chart |
| `#/app/subscription` | `modules.js` | Current plan + usage meters |
| `#/app/settings` | `modules.js` | Business profile, industry, preferences |

Navigation in the sidebar is generated from `MIBOS_NAV` and filtered per role (13 roles defined in `config.js`). Industry selection retitles Products/Sales/Stock throughout (e.g. pharmacy *Items → Medicines*).

## 4. Reusable components

**`ui.js` component library**

- 44 inline-SVG icons (`UI.icon`) — no icon font dependency.
- Formatters: `money` (NGN via `Intl`), `num`, `date`, `initials`, `uid`; `escapeHtml` for safe rendering.
- `badge(status)` status pills, `demoBanner()`, `emptyState()`.
- `toast()` notifications and `modal()` / `confirmDialog()` dialogs.
- `chart()` — Chart.js wrapper with a dependency-free canvas fallback (used automatically if the CDN is unavailable).
- `dataTable()` — search, filters, sortable columns, pagination, bulk selection/actions, row actions, and automatic mobile card layout. Used by Products, Inventory, Customers, Suppliers and Payments.

**CSS component system** (`design-system.css` + surface sheets)

- Tokens (navy/teal palette, radii, shadows, sidebar/topbar sizing), typography and utilities.
- Buttons (primary/navy/outline/ghost/danger/warning, sizes, block, icon), cards with `card-header`, forms (`field`, `form-grid`, `hint`, `form-actions`, `input/select/textarea`, checkbox rows), tables, alerts, badges/chips, progress bars, avatars, tabs, skeleton/spinner/empty states.
- Public: sticky header with dropdown + mobile nav, hero with product preview, feature/industry/pricing/quote cards, FAQ, CTA band, footer grid, auth split layout, onboarding stepper.
- App: collapsible sidebar, topbar with global search + notifications + user menu + sync pill, KPI cards, chart boxes, toolbar/pagination, full POS grid/cart/receipt, popovers.

## 5. Implementation plan

**Phase 1 — delivered (this report)**

1. Design system CSS → public/app stylesheets → SPA shell, PWA manifest, icon, service worker.
2. Configuration/route contract (`config.js`) → core services (`ui`, `store`, `api`, `offline`, `router`).
3. Public website → auth/onboarding → 5 dashboards → inventory/POS/modules/reports → app shell with guards.
4. Verification pass: asset smoke tests, syntax checks, static contract audits, headless DOM interaction tests, responsive audit, and fixes (see §6).

**Phase 2 — backend integration (next)**

1. Confirm Laravel endpoint paths and fill `MIBOS_ENDPOINTS` in `config.js` (auth, products, inventory, CRM, procurement, payments, POS sync, dashboards). Switch `demoMode` off; screens already call `API.*` only.
2. Session strategy: prefer httpOnly cookie sessions (`useSessionCookie`) with CSRF token from the page meta; keep 401 → logout/redirect behaviour.
3. POS offline sync: implement the sale endpoint returning `{ data: { confirmedByServer: true } }` — the UI only clears pending sales on that confirmation.
4. Payments: configure Moniepoint / Paystack / Flutterwave / ERCAS / ErranPay secrets server-side with webhook verification; UI flips providers to *Enabled* only from server state.
5. Server-generated report exports (PDF/CSV) behind the existing report cards.

**Phase 3 — hardening & pilot**

1. Real-browser E2E (Playwright) on desktop + mobile viewports; accessibility audit (keyboard focus, ARIA, contrast); performance pass (self-host/vendor CDN assets, font strategy).
2. Security review (XSS surface via `escapeHtml`, CSP headers, session storage policy), seed/demo-data removal checklist.
3. Pilot with one live business (supermarket or pharmacy), field-test offline POS sync and a payment provider in sandbox → live.

## 6. Testing performed

- **HTTP asset smoke test:** all 21 files (HTML, CSS, JS, manifest, SW, icon) returned `200` from the local static server.
- **Syntax:** `node --check` passed for every JavaScript module.
- **Static contract audits:** every reference in `index.html` resolves to a real file; every page module referenced by `app.js` is defined; every `UI/Store/API/Offline/Router` method called exists; every icon name used exists in the UI icon set; CSS class audit — 190 classes used in markup vs 275 defined locally (remaining “missing” tokens are dynamic-template fragments such as `badge-` whose real variants, e.g. `badge-success`, are defined); CSS brace balance verified.
- **Headless DOM interaction tests** (jsdom + fake IndexedDB, local-only resources): home render, hash navigation (Features, `#/solutions/pharmacy` param), mobile-nav toggle, login → owner dashboard, POS add-to-cart → checkout receipt with *pending server confirmation* warning and exactly one non-confirmed queued sale in IndexedDB, products table search/filter, logout + guard redirect to login, zero uncaught errors. **All passed.**
- **Responsive audit:** breakpoints at 1000 / 900 / 760 / 640 / 560 px; sidebar becomes an off-canvas drawer with backdrop at ≤760 px, data tables transform to labelled cards, POS stacks to one column, KPI/progress grids collapse, public nav switches to the mobile menu, and `prefers-reduced-motion` is honoured. *Note:* jsdom has no layout engine, so a final visual pass on real devices is still recommended before production.
- **Fixes applied during verification:** router guards now stop on redirect (no home-page flash); initial render waits for deferred Chart.js; canvas-null guards in the chart fallback; template classes normalised to the design system (`field`, `form-grid`, `card-header`, `checkbox-row`, `auth-panel`, stepper classes); missing component styles added (`kpi-grid`, `footer-grid`, `mobile-nav`, `auth-sub/auth-foot`, `form-actions`, `progress-bar`, `mt-auto`); sidebar backdrop only appears in its `show` state; small-screen popover/footer rules.

## 7. Backend integration contract (pending confirmations)

- `MIBOS_ENDPOINTS` groups — `auth`, `products`, `dashboard`, `inventory`, `crm`, `procurement`, `payments`, `pos` — are intentionally **`null`**. Phase 2 fills them with confirmed Laravel routes; unconfigured writes fail explicitly with a descriptive error rather than guessing URLs.
- **Payments:** Moniepoint, Paystack, Flutterwave, ERCAS (ErcasPay) and ErranPay are listed but `enabled: false`. Credentials live only on the server; the UI shows *Confirmed* only for server-verified transactions.
- **Offline POS:** sales are stored locally as `pending_sync` with `confirmedByServer: false`. Sync removes a record only when the server responds with `confirmedByServer: true`; failures keep the record flagged for retry.
- **Content:** testimonials carry a placeholder banner, pricing is illustrative, and every dashboard/report surface is tagged demo data until real APIs land.

## 8. How to run Phase 1

```bash
# from the repository root — any static server works (Node/Python are fine)
python3 -m http.server 8000 --bind 0.0.0.0 --directory public
# then open  http://localhost:8000/#/   (or the Arena live-preview URL)
```

Demo login: use any email/password on `#/login` and pick a role to explore its dashboard; the app is fully labelled as a development demo until the backend is connected. Opening `index.html` via `file://` is not supported (absolute asset paths) — serve the `public/` directory instead.

## 9. File inventory

| Area | Files |
|---|---|
| Shell & PWA | `public/index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/icons/icon-512.png`, `icon-192.png`, `favicon-64.png`, `public/assets/img/logo-primary.png` |
| Styles | `public/assets/css/design-system.css`, `public.css`, `app.css` |
| Core JS | `public/assets/js/config.js`, `ui.js`, `store.js`, `api.js`, `offline.js`, `router.js`, `app.js` |
| Pages | `public/assets/js/pages/public.js`, `auth.js`, `dashboard.js`, `inventory.js`, `pos.js`, `modules.js`, `reports.js` |
| Docs | `docs/PHASE_1_FRONTEND_REPORT.md` (this file), `README.md` |

## 10. Immediate next actions

1. Confirm Laravel API routes/session strategy and fill `MIBOS_ENDPOINTS` (Phase 2 §5).
2. Decide hosting for CDN assets (Bootstrap/Chart.js/Inter) vs self-hosting for production.
3. Run the real-device visual/responsive pass and a Playwright E2E suite in CI.
4. Replace DEMO dataset and placeholder testimonials/pricing with real content at integration time.
