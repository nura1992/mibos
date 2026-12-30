# MANAB-IBO — Laravel Backend (Phase 2/3)

Production Laravel implementation of the Phase 2 API contract that the
frontend in `../public` already speaks. The contract, session/CSRF model and
test expectations are documented in `../docs/PHASE_2_BACKEND_INTEGRATION.md`;
this app exposes **identical routes and JSON shapes** to the Node reference
backend in `../server/`.

## Requirements

- PHP ^8.3 with common extensions (mbstring, openssl, pdo_sqlite or pdo_mysql, tokenizer, xml, ctype, json)
- Composer 2
- SQLite (default, zero-config) or MySQL via `.env`

## Setup

```bash
cd laravel
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8000
```

Seeded demo accounts: the same 18 accounts as the frontend demo, including
six industry Branch Managers (`owner@demo.manabibo.com` …
`pharmacy.manager@demo.manabibo.com`, password `123456`) — see
`../docs/DEMO_ACCOUNTS.md`. **Change/disable these in production.**

Smoke checks:

```bash
curl http://localhost:8000/api/health
curl http://localhost:8000/api/csrf-token      # note the mibos_csrf cookie
php artisan test                                # Phase2ContractTest mirrors the Node suite
```

## How the frontend connects

- **Same origin (recommended):** copy the frontend build into Laravel's
  `public/` (`cp -r ../public/assets ../public/icons ../public/manifest.webmanifest ../public/sw.js public/`
  and serve `../public/index.html` as the SPA shell, e.g. via a catch-all
  route returning it) and open `/?live=1#/login`. Cookies + CSRF just work.
- **Separate origins (dev):** run the frontend static server on another
  localhost port and set the `api-base` meta/con­fig base URL to this API
  (`http://127.0.0.1:8000`). Same-site localhost cookies are sent with
  `credentials: same-origin`-equivalent requests from the API layer
  (`fetch` uses `credentials: 'same-origin'`; cross-port dev needs
  `credentials: 'include'` — adjust `public/assets/js/api.js` if you split
  origins). Same-origin deployment avoids all of this.

## Authentication model

Cookie sessions exactly like the reference backend: the API middleware group
prepends `StartSession` + `VerifyCsrfToken` (see `bootstrap/app.php`), login
calls `Auth::attempt` + session regeneration, and mutations require the
`X-CSRF-TOKEN` header obtained from `GET /api/csrf-token`. No Sanctum package
is required for the same-origin SPA. If a token API for mobile apps is added
later, introduce Sanctum alongside — the frontend contract (JSON shapes)
does not change.

## Key files

| Area | Files |
|---|---|
| Routes | `routes/api.php` (full contract), `bootstrap/app.php` (session/CSRF API group) |
| Auth | `app/Http/Controllers/Api/AuthController.php` (register/login/logout/me/profile/onboarding/forgot/reset) |
| Catalogue & stock | `ProductController`, `InventoryController` (+ `StockMovement` audit) |
| POS | `PosController` — transactional, row-locked, server-priced, `confirmedByServer` only on success |
| Money | `PaymentController` (providers stay disabled in `config/manab.php` until credentials + webhooks exist), `DashboardController` |
| Reports | `ReportController` (generate + CSV/JSON download) |
| Data | `database/migrations/2026_12_30_*`, `database/seeders/DemoSeeder.php` + `data/demo.json`, `config/manab.php` |

## Not yet wired (by design)

- **Payment providers** (Moniepoint/Paystack/Flutterwave/ERCAS/ErranPay):
  webhook verification is implemented (`PaymentWebhookController`:
  Paystack HMAC-SHA512, Flutterwave `verif-hash`, Moniepoint HMAC-SHA256),
  but every provider stays **disabled** until its secret is set in `.env`
  (`PAYSTACK_SECRET_KEY`, `FLUTTERWAVE_SECRET_HASH`, `MONIEPOINT_SECRET_KEY`,
  …). Setting a secret for a provider with a verified spec flips that
  provider's status to enabled in the API and activates
  `/api/payments/webhook/{provider}` (CSRF-exempt, signature-verified,
  amount-checked; verified events flip the matching payment
  `pending → confirmed`). ERCAS/ErranPay have no spec yet: they stay
  disabled even when secrets are present and answer 503. Until then POS
  money movements remain `pending`.
- **Password-reset emails**: the reset endpoint mirrors the reference
  backend (email + new password). Switch to the password broker token flow
  (`Password::broker()->reset(...)` with the emailed token) before launch.
- **Onboarding branches/warehouses/staff persistence**: completion updates
  the user profile (business/industry/first branch); full branch/warehouse
  records are a Phase 3 data task.
