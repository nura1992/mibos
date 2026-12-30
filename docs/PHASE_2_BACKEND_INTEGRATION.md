# MANAB-IBO — Phase 2 Backend Integration

**Date:** 30 December 2026 · **Branch:** `arena/bfccc913-mibos` · **Status:** Phase 2 contract + reference backend complete

---

## 1. What Phase 2 delivers

Phase 1 ended with a complete frontend in labelled demo mode and every API endpoint slot set to `null`. Phase 2 connects that frontend to a real HTTP backend **without changing any screen code paths**:

- **Confirmed API contract** implemented in `MIBOS_LIVE_ENDPOINTS` (`public/assets/js/config.js`) — the exact routes the Laravel backend must expose (§3).
- **`server/server.js`** — a zero-dependency Node.js reference backend that implements the contract (also serves the frontend on the same origin). It is the executable specification for the Laravel port in §6.
- **Live mode** in the frontend: open the app with **`?live=1`** (e.g. `/?live=1#/login`) and the same demo accounts (see `docs/DEMO_ACCOUNTS.md`) sign in against the server with **httpOnly cookie sessions + CSRF**, screens hydrate from server records, POS sales are **confirmed by the server** before the receipt says so, and reports generate real CSV downloads.
- Default (no `?live=1`) remains the Phase 1 in-browser demo, so the static preview still works standalone.

> **Why Node and not Laravel in this sandbox?** PHP is not installed here, so a Laravel app could not be run or tested. The reference backend therefore implements the identical contract in Node; §6 maps every route to its Laravel equivalent (routes/controllers/session/CSRF) for the production port. Nothing about the frontend changes when Laravel replaces the reference server — only `MIBOS_LIVE_ENDPOINTS` values (already path-identical) and the host differ.

## 2. How to run

```bash
# Phase 2 backend + frontend on http://localhost:8000  (Node >= 18, no deps)
npm start
#   App (live):  http://localhost:8000/?live=1#/login
#   Health:      http://localhost:8000/api/health

# Phase 1 static demo (unchanged)
npm run start:static
```

Demo login in live mode: pick any account card on `#/login` (email + `Demo@123`) — credentials are verified by the server (scrypt-hashed passwords, never plaintext).

## 3. API contract (implemented)

All responses are JSON `{ data, message?, errors? }`. Errors: `401` unauthenticated, `419` CSRF mismatch, `422` validation (`{ message, errors: { field: [...] } }`), `404` unknown resource/route.

| Method & path | Auth | CSRF | Description |
|---|---|---|---|
| `GET /api/health` | – | – | `{ status:'ok', mode:'phase2-reference-backend', version }` |
| `GET /api/csrf-token` | – | – | Issues `mibos_csrf` cookie + returns `{ csrfToken }` (double-submit) |
| `POST /api/auth/register` | – | ✔ | `{name,email,password≥8,industry,business}` → `201` owner profile |
| `POST /api/auth/login` | – | ✔ | `{email,password}` → profile + `csrfToken`; sets `mibos_session` **HttpOnly** cookie |
| `POST /api/auth/logout` | ✔ | ✔ | Destroys session, clears cookie |
| `GET /api/auth/me` | ✔ | – | Current user profile (session restore on reload) |
| `POST /api/auth/forgot-password` | – | ✔ | Enumeration-safe generic message (mock sends no email) |
| `POST /api/auth/reset-password` | – | ✔ | `{email,password≥8}` sets new password (mock: token flow via email in production) |
| `GET /api/products?q=&category=&status=` | ✔ | – | Product list (server catalogue) |
| `POST /api/products` | ✔ | ✔ | Create; validation `422`; server derives `status` from stock/reorder |
| `PUT /api/products/:id` | ✔ | ✔ | Update (partial) |
| `DELETE /api/products/:id` | ✔ | ✔ | Delete |
| `GET /api/inventory/overview` | ✔ | – | `{ products, warehouses }` |
| `POST /api/inventory/adjust` | ✔ | ✔ | `{id, delta, reason}`; rejects adjustments that would go negative |
| `GET /api/customers` | ✔ | – | CRM customer list |
| `GET /api/suppliers` | ✔ | – | Supplier list |
| `GET /api/payments/transactions` | ✔ | – | `{ data: payments, providers }` |
| `GET /api/payments/providers` | ✔ | – | Provider statuses — all `enabled:false` until credentials+webhooks (see §5) |
| `GET /api/dashboard/:role` | ✔ | – | `{ variant, trend, branches, transactions }` for any of the 13 roles |
| `POST /api/pos/sales` | ✔ | ✔ | **Server-authoritative sale**: validates items/stock, uses *server* prices, decrements stock, adds 7.5% VAT, returns `{ id:'TXN-…', confirmedByServer:true, … }` (`201`) or `422` |
| `POST /api/reports/generate` | ✔ | ✔ | `{type, format:'csv'}` → report `{id,status:'ready'}` |
| `GET /api/reports/:id/download` | ✔ | – | CSV file for the report (sales, inventory, customers, suppliers, branches, employees, commissions, production, profitLoss, expenses, cashflow) |

### Session & CSRF model

- Login creates a server session; the browser carries only the **HttpOnly** `mibos_session` cookie (no token in JS-readable storage). `API.me()` restores the profile after reload; a `401` anywhere clears the local session and redirects to `#/login`.
- Mutations require header `X-CSRF-TOKEN` matching the `mibos_csrf` cookie or the session CSRF (obtained from `GET /api/csrf-token` at boot / login response). Missing/mismatched → `419`, mirroring Laravel.
- Passwords are stored as **scrypt hashes with per-user salts**; login uses constant-time comparison. Passwords/secrets are never logged.

### Frontend wiring (`public/assets/js/api.js`)

- `EP()` selects `MIBOS_LIVE_ENDPOINTS` in live mode, otherwise the null Phase 1 slots (demo adapter).
- `API.hydrate()` (called before first app screen in live mode) fetches products/inventory/customers/suppliers/payments/dashboard into `Store.DEMO`, so **all existing screens render server data unchanged**; provider statuses are overwritten from the server response.
- Writes (`saveProduct`, `deleteProduct`, `adjustStock`) sync the local copy from the server response. `API.posSale()` refreshes the catalogue after confirmation.
- Offline POS (`offline.js`) now syncs through `API.posSale()` and removes a queued sale **only** when the server replies `confirmedByServer:true`; failures keep it queued as pending.
- Pages touched: POS checkout (live confirm → green “Confirmed by server” receipt with TXN ref; failure → queues locally with pending receipt), Inventory adjust (server call), Reports (generate → CSV download), Auth (register/login/reset error handling). Demo banners auto-hide in live mode.

## 4. Verified behaviour (tests)

- **Backend integration suite (28 checks, Node fetch):** health, 401 guard, CSRF issuance + 419 enforcement, wrong/correct login, HttpOnly cookie, `/me`, product CRUD, inventory adjust, POS confirmation with server-recomputed totals (client-sent price `1` ignored), stock decrement, oversell `422`, providers disabled, dashboard variant payloads, report generation + CSV contents, register → forgot → reset → login, logout, delete. **All passed.**
- **Live-mode browser suite (jsdom):** `?live=1` flags, CSRF boot fetch, cashier card → real login → hydrated dashboard (12 server products, no demo banner), POS checkout → “Confirmed by server” receipt with TXN ref and empty offline queue, products page on server data. **All passed.**
- **Phase 1 regression (jsdom demo mode):** logo, 13 demo accounts, card logins, wrong-password rejection — **all passed** after the refactor.

## 5. Payments — deliberately still disabled

Providers (Moniepoint, Paystack, Flutterwave, ERCAS/ErcasPay, ErranPay) remain `enabled:false` **on the server**. Enabling any of them requires, server-side only: API keys/secrets in `.env`, a charge/initiate endpoint, and a **webhook endpoint that verifies signatures** before marking a transaction confirmed. The mock backend records POS card/transfer sales as payments with status `pending` until such verification exists — the UI never upgrades them locally.

## 6. Laravel production mapping (next step)

| Reference backend | Laravel |
|---|---|
| `server/server.js` routes | `routes/api.php` (same paths) + `web` middleware group for session cookie |
| Session map + cookies | Laravel session driver (database/Redis), `StartSession` + `VerifyCsrfToken`; Sanctum SPA mode if a token API is ever needed |
| `users` map + scrypt | `users` table, `Hash::make` (bcrypt/argon2), `email` unique |
| Product/stock tables | `products`, `warehouses`, `stock_movements` migrations;form requests for validation (`422 {errors}` shape matches Laravel's default) |
| `POST /api/pos/sales` | `PosController@store` inside a DB transaction: lock product rows (`lockForUpdate`), validate stock, decrement, write `sales`+`sale_items`+`stock_movements`, return `confirmedByServer:true` |
| Reports generate/download | `ReportController` + queued job generating CSV/PDF to storage, signed download URL |
| Forgot/reset (mock) | Laravel password broker + notifications (mail) with expiring tokens |
| Providers (disabled) | `.env` credentials per provider, `PaymentController` initiate/verify + webhook routes with signature checks, idempotency keys |

Recommended follow-ups: run the same 28-check suite against the Laravel build (swap base URL), add Playwright E2E in CI, seed production data, and pilot with one live business.

## 7. File inventory (Phase 2 additions/changes)

| File | Change |
|---|---|
| `server/server.js` | **New** — reference backend (API + static serving), zero dependencies |
| `server/data.js` | **New** — seed dataset generated from Phase 1 fixtures (passwords as scrypt hashes) |
| `package.json` | **New** — `npm start` (backend) / `npm run start:static` (Phase 1 demo) |
| `public/assets/js/config.js` | `MIBOS_LIVE_ENDPOINTS` contract + `?live=1` override |
| `public/assets/js/api.js` | Live transport (fetch/XHR), cookie-session login, `hydrate()`, `me()`, `adjustStock()`, `posSale()`, reports |
| `public/assets/js/offline.js` | Sync via `API.posSale()` against the live endpoint |
| `public/assets/js/app.js` | Hydrate-on-first-app-route; CSRF/`me()` at boot |
| `public/assets/js/pages/pos.js` | Server-confirmed vs pending receipts |
| `public/assets/js/pages/inventory.js` | Server stock adjustments |
| `public/assets/js/pages/reports.js` | Generate + CSV download in live mode |
| `public/assets/js/pages/auth.js` | Register/reset error handling + reset email field |
| `public/assets/js/ui.js` | Demo banner hidden in live mode |
