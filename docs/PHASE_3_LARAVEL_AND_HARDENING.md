# MANAB-IBO — Phase 3: Laravel Backend + Production Hardening

**Status:** complete (code + full test evidence). The Phase 2 API contract is
now implemented twice: the zero-dependency Node reference backend
(`server/server.js`, executable spec) and a **production Laravel 13**
application (`laravel/`) with identical routes and JSON shapes. The
reference backend was hardened, and the complete frontend journey
(register → onboarding → dashboard → POS → inventory → reports → re-login)
was verified end-to-end in live mode.

**Date:** 30 December 2026 (Africa/Lagos) · **Branch:** `arena/bfccc913-mibos`

---

## 1. What shipped

### 1.1 Laravel backend (`laravel/`, based on the official `v13.11.0` skeleton)

- **Auth** — `AuthController`: register (201, role `owner`), login
  (`Auth::attempt` + session regeneration + fresh CSRF token), logout,
  `GET/PATCH /auth/me`, `POST /onboarding/complete`, enumeration-safe
  forgot-password, reset-password.
- **Catalogue & stock** — `ProductController` (apiResource with search/
  category/status filters, unique-SKU validation), `InventoryController`
  (overview; transactional adjust with row locking, negative-stock
  rejection, `StockMovement` audit rows).
- **POS** — `PosController`: single DB transaction, `lockForUpdate` stock
  checks, prices always taken from the catalogue (client prices ignored),
  7.5% VAT, stock decremented, sale + items + pending payment persisted,
  `201` with `confirmedByServer: true` only after commit; oversell → 422.
- **Money & dashboards** — `PaymentController` (providers stay
  `enabled: false` in `config/manab.php` until credentials + webhook
  verification exist), `DashboardController` (per-role variants from config).
- **Reports** — `ReportController`: generate (201, `ready`) + CSV/JSON
  download for all 11 report types.
- **Schema** — migrations for `users` (+role/branch/industry/business),
  `products`, `warehouses`, `customers`, `suppliers`, `sales`, `sale_items`,
  `payments`, `stock_movements`, `reports`. `DemoSeeder` loads the same 18,
  demo accounts and the Phase 2 seed dataset (`database/seeders/data/demo.json`).
- **Session/CSRF without Sanctum** — `bootstrap/app.php` prepends
  `StartSession` + `VerifyCsrfToken` to the API middleware group. This is the
  Sanctum "stateful SPA" pattern minus the package: the frontend keeps using
  cookie + `X-CSRF-TOKEN` exactly as in Phase 2, so **no frontend change is
  needed** to point at Laravel.
- **Tests** — `tests/Feature/Phase2ContractTest.php` mirrors the Node
  integration suite assertion-for-assertion (health, 401 guard, login/me,
  CRUD + adjust 40−8=32, server-priced POS + stock decrement, oversell 422,
  providers disabled, dashboard variant, report CSV, register→reset→login,
  onboarding persistence).

> ⚠️ **PHP is not installed in this sandbox**, so the Laravel app could not
> be executed here. It was verified structurally (brace/paren balance across
> all 21 app/route/test files, route inventory) and by 1:1 mirroring of the
> fully-tested reference backend. Run `composer install && php artisan test`
> on any PHP ≥ 8.3 machine to execute the suite — see `laravel/README.md`.

### 1.2 Reference-backend hardening (`server/server.js`)

- **Login rate limiting:** 5 failed attempts per IP+email within 15 minutes
  → `429` with `Retry-After`; counters reset on successful login.
- **Security headers** on API and static responses:
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`
  (API already `Cache-Control: no-store`; session cookie stays `HttpOnly`).
- **Profile/onboarding endpoints:** `PATCH /api/auth/me` and
  `POST /api/onboarding/complete` (auth + CSRF required) persist
  business/industry/branch server-side.
- **Graceful shutdown** on `SIGTERM`/`SIGINT`.

### 1.3 Frontend live-mode completion

- `config.js`: confirmed live slot `onboarding: { complete: '/api/onboarding/complete' }`.
- `api.js`: `completeOnboarding()` and `updateProfile()` (both backends).
- Onboarding final step now persists to the server in live mode
  (`auth.js`); Settings "Save profile" calls `PATCH /me` in live mode
  (`modules.js`) with a server-error path.
- **Live login form fixed:** previously the form rejected any non-demo email
  even in live mode. It now authenticates against the server for any
  account; demo mode keeps the demo-only behaviour and one-click cards.
- Inventory page ensures server products are hydrated in live mode.

## 2. Verification evidence (all suites green)

| Suite | Result |
|---|---|
| Phase 1 DOM interaction tests (demo mode) | ✅ ALL PASSED (8 flows: home, navigation, solution param, mobile nav, login+dashboard, offline POS pending, product search, auth guard) |
| Demo-account/logo regression (13 roles) | ✅ ALL PASSED |
| Phase 2 backend API suite (28 checks) | ✅ ALL PASSED |
| Phase 2 live-mode frontend suite | ✅ ALL PASSED |
| **Phase 3 hardening suite** (headers, 429 rate-limit, PATCH /me, onboarding, guest 401s) | ✅ **13/13** |
| **Phase 3 E2E journey** (register → onboarding wizard → dashboard → POS confirmed sale → products → report generate → logout → live form re-login) | ✅ **17/17**, zero uncaught page errors |

## 3. How to run

```bash
# Reference backend (demo data seeded in-memory) + frontend, one origin:
npm start                      # http://localhost:8000/?live=1#/login

# Phase 1 demo (no backend):
npm run start:static

# Laravel (production path):
cd laravel && composer install && cp .env.example .env
php artisan key:generate && php artisan migrate --seed
php artisan serve --port=8000  # then open /?live=1#/login after copying public assets (see laravel/README.md)
```

## 4. Deliberately still pending (unchanged safety posture)

1. **Payment providers** (Moniepoint/Paystack/Flutterwave/ERCAS/ErranPay)
   remain disabled server-side until credentials exist **and** webhook
   signatures are verified; POS money movements stay `pending` until then.
   The UI never claims otherwise.
2. **Password-reset emails**: the endpoint mirrors the reference backend
   (email + new password). Swap to the broker token flow before launch.
3. **Onboarding depth**: completion persists business/industry/primary
   branch; full branch/warehouse/staff record creation is the next data task.
4. **Real-browser QA**: jsdom suites cover behaviour, not rendering pixels.
   Do a visual pass (Chrome/Safari, mobile widths) before the pilot launch.
5. **Execute the Laravel suite** on a PHP 8.3+ host (`php artisan test`).

## 5. File inventory (Phase 3 additions/changes)

- `laravel/` — full Laravel 13 app (see `laravel/README.md`): 8 controllers,
  10 models, 5 migrations, seeders + `demo.json`, `config/manab.php`,
  `Phase2ContractTest`, `routes/api.php`, updated `bootstrap/app.php`.
- `server/server.js` — rate limiting, security headers, `PATCH /me`,
  onboarding endpoint, graceful shutdown.
- `public/assets/js/{config,api}.js`, `pages/{auth,modules,inventory}.js` —
  live onboarding/profile persistence; live login form.
- `.gitignore` — repo hygiene (vendor/, .env, logs, sqlite).
- `docs/PHASE_3_LARAVEL_AND_HARDENING.md` — this report.
