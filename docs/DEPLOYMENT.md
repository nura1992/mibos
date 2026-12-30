# MANAB-IBO — Deployment & Pilot Runbook

This runbook takes the project from checkout to a running pilot. There are two backends implementing the identical HTTP contract; pick one:

- **Node reference backend** (`server/server.js`) — zero dependencies, serves the frontend itself. Best for demos, training, and short pilots. State is in-memory unless `MIBOS_DATA_FILE` is set (Phase 10).
- **Laravel backend** (`laravel/`) — the production target (PHP 8.3+, database-backed). The frontend is served statically and `/api` is proxied to Laravel (same-origin, so cookie sessions + CSRF work unchanged).

Demo accounts (all backends): the 18 accounts in [`DEMO_ACCOUNTS.md`](DEMO_ACCOUNTS.md), including six industry Branch Managers, password `123456` (change/disable before any real-data pilot).

---

## Option A — Node reference backend (5 minutes)

Prerequisites: Node ≥ 18. No `npm install` needed (zero dependencies).

```bash
node server/server.js                      # in-memory demo state
# or, with durable state + SMTP reset mail:
MIBOS_DATA_FILE=server/store.json \
MIBOS_SMTP_HOST=smtp.example.com MIBOS_SMTP_PORT=587 \
MIBOS_SMTP_USER=... MIBOS_SMTP_PASS=... \
MIBOS_MAIL_FROM="MANAB-IBO <no-reply@example.com>" \
node server/server.js
```

Environment:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8000` | Listen port (binds `0.0.0.0`) |
| `MIBOS_DATA_FILE` | *(unset = in-memory)* | JSON store path; restored on boot, snapshotted after every mutation (Phase 10) |
| `MIBOS_SMTP_HOST` / `MIBOS_SMTP_PORT` | unset / `587` | Deliver password-reset mail via SMTP; unset = dev outbox file (Phase 8) |
| `MIBOS_SMTP_USER` / `MIBOS_SMTP_PASS` | unset | SMTP AUTH (PLAIN preferred, LOGIN fallback) |
| `MIBOS_SMTP_SECURE` | `false` | `true` = implicit TLS (port 465 implies it); otherwise STARTTLS when advertised |
| `MIBOS_MAIL_FROM` | `MANAB-IBO <no-reply@manabibo.local>` | From header / envelope sender |
| `MIBOS_OUTBOX` | `server/outbox.jsonl` | Dev outbox path (also the SMTP-failure fallback) |
| `MIBOS_PUBLIC_BASE_URL` | *(empty)* | Prefix for reset links in e-mail |
| `NODE_ENV=production` | unset | Disables the dev-only reset-token echo in forgot-password responses — **set this for any real pilot** |
| `PAYSTACK_SECRET_KEY`, `FLUTTERWAVE_SECRET_HASH`, `MONIEPOINT_SECRET_KEY`, `ERCASPAY_SECRET_KEY`, `ERRANPAY_SECRET_KEY` | unset | Payment providers stay **disabled** until set (Phase 5); status is computed server-side and shown honestly in the UI |

URLs: app `http://localhost:8000/?live=1#/login` (live mode), plain `http://localhost:8000/` (demo mode), health `GET /api/health`.

Reset to seeds: stop the server and delete the `MIBOS_DATA_FILE` (and stray `*.tmp` / `*.corrupt-*` files).

## Option B — Laravel backend (production target)

Prerequisites: PHP `^8.3` with extensions `mbstring, openssl, pdo_mysql` (or `pdo_sqlite`), `tokenizer, xml, ctype, json, bcmath, fileinfo`; Composer 2; MySQL 8 (or SQLite for a tiny pilot). Node ≥ 18 is *not* needed for the frontend (prebuilt static files in `public/`).

```bash
cd laravel
composer install
cp .env.example .env
php artisan key:generate

# SQLite quick pilot (defaults in .env.example already use it):
touch database/database.sqlite
php artisan migrate --seed

# MySQL instead: set DB_CONNECTION=mysql + DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD, then migrate --seed.

php artisan test            # full contract suite (Phases 2–8 feature tests)
php artisan serve --port=8001   # Laravel API on :8001 (upstream for the proxy below)
```

Key `.env` values (defaults already sane for pilots): `APP_URL` (public base URL — used in reset e-mails), `DB_*`, `SESSION_DRIVER=database`, `CACHE_STORE=database`, `QUEUE_CONNECTION=database`.

**Mail (password resets):** set `MAIL_MAILER=smtp` and `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`; keep `log` while testing locally. Notifications link back to the SPA (`/#/reset-password?token=…`), so `APP_URL` must be the URL users open the app at.

**Serving the frontend (same-origin requirement):** cookie sessions + CSRF need the SPA and `/api` on one origin. Recommended pilot topology — static frontend from this repo's `public/`, `/api` proxied to Laravel:

```nginx
# nginx sketch
server {
    listen 443 ssl;
    root /srv/manab-ibo/public;          # this repository's public/
    location /api/ {
        proxy_pass http://127.0.0.1:8001; # php artisan serve, or php-fpm upstream
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    location / { try_files $uri /index.html; }
}
```

(With php-fpm, point `/api/` at Laravel's `public/index.php` instead of the artisan dev server.) Then open `https://<domain>/?live=1#/login`.

### Local Laravel + Node static proxy

The Node reference API does **not** implement the retail `/api/retail/*` routes. For the retail command centre, run the Laravel backend and point the Node static server at it with `LARAVEL_API_URL`:

```bash
# Terminal 1 — from laravel/ after composer install and migrate --seed
php artisan serve --host=0.0.0.0 --port=8001

# Terminal 2 — from the repository root
LARAVEL_API_URL=http://127.0.0.1:8001 PORT=8000 node server/server.js
```

Open `http://localhost:8000/?live=1#/login`. The browser keeps using relative `/api/*` URLs; the Node server proxies them to Laravel and forwards Laravel's session and CSRF cookies. `LARAVEL_API_URL` is server-side configuration, not a browser endpoint. Omit it to use the original Node reference API. For a remote Laravel host, use its HTTPS base URL instead. Add `MIBOS_LIVE_PREVIEW=1` to the Node command when you want the app-preview root `/` to redirect into this live dashboard flow; ordinary deployments should leave it unset.

**Reset to seeds:** `php artisan migrate:fresh --seed`.

**Phase 13 sandbox verification:** the Laravel mirror was executed with `@php-wasm/node` (PHP 8.4, file-backed SQLite) using a vendor tree assembled outside the repository. The HTTP-kernel smoke suite passed **79/79** checks, including auth/RBAC, CRUD, inventory, POS, modules, reports, password reset, all supported signed webhooks, all dashboard variants, and role-specific write permissions. The complete PHPUnit suite also passed under PHP-WASM with test-only settings: **27 tests, 166 assertions**. The duplicate Phase 12 `…_000008_add_user_id_to_warehouses_table.php` migration was removed because migration `…_000006_…` already adds `warehouses.user_id`; runtime testing also corrected the Laravel 13 password-reset status constant. See [`PHASE_13_LARAVEL_WASM.md`](PHASE_13_LARAVEL_WASM.md) for scope and evidence. These sandbox results do not replace native host `php artisan test` or real-browser QA.

## Payment webhooks (only when enabling a provider)

Providers remain disabled in the UI until their secret env var is set — enablement is server-side only (Phase 5). For each provider you enable:

| Provider | Webhook URL (append to your public base URL) | Secret env | Notes |
|---|---|---|---|
| Paystack | `/api/payments/webhook/paystack` | `PAYSTACK_SECRET_KEY` | `charge.success`; HMAC-SHA512 hex in `x-paystack-signature`; amount re-checked in NGN |
| Flutterwave | `/api/payments/webhook/flutterwave` | `FLUTTERWAVE_SECRET_HASH` | `verif-hash` header must equal the secret; `data.status === 'successful'` |
| Moniepoint | `/api/payments/webhook/moniepoint` | `MONIEPOINT_SECRET_KEY` | HMAC-SHA256; header name default `x-moniepoint-signature` (`MONIEPOINT_SIGNATURE_HEADER` to override) |
| ERCAS Pay / ErranPay | `/api/payments/webhook/{provider}` | `ERCASPAY_SECRET_KEY` / `ERRANPAY_SECRET_KEY` | Verification spec not yet provided — endpoint answers 503 until the spec lands; do not register |

Unconfigured providers return `503 Payment provider not configured.`; bad signatures `401`. Serve over HTTPS (providers require it) and keep the webhook routes CSRF-exempt (already configured).

## Pilot checklist

1. Pick a backend (A for a quick try, B for real data). Set `NODE_ENV=production` (Node) / `APP_ENV=production` + `APP_DEBUG=false` (Laravel), strong `APP_KEY`.
2. Serve over HTTPS; `?live=1` for the real app (the plain URL is demo mode).
3. Change or disable the 18 demo accounts (`123456`) before entering real business data; register your real owner account instead.
4. Configure mail and test a password reset end-to-end (forgot → inbox → link → new password). On Node without SMTP, reset mail lands in `server/outbox.jsonl` and the token is echoed in the API response only when `NODE_ENV` is not `production`.
5. Run one sale in the POS (live mode) and confirm the receipt shows `confirmedByServer`; queue one while offline (DevTools → Network offline) and watch it auto-confirm on reconnect (Phase 9).
6. Enable payment providers one at a time (secret → register webhook → test transaction → watch it settle as `confirmed`).
7. Backups: Node = copy the `MIBOS_DATA_FILE` (contains password hashes — protect it); Laravel = database backups. The store/outbox files are gitignored; keep them out of version control.
8. Optional: `rm server/preview-store.json` resets this workspace's preview to demo seeds.

## Known limitations (all phases)

- Reference backend state is one JSON file (Option A) — single-process only; Laravel + MySQL is the multi-instance path.
- No real-device/browser QA pass yet (jsdom-based suites are desktop-DOM only); do a quick pass on the pilot device, especially POS offline queueing and print/receipt flows.
- Laravel has passed PHP syntax checks, the Phase 13 WASM HTTP smoke suite, and the PHP-WASM PHPUnit suite (27 tests, 166 assertions); run native `php artisan test` on the production host and complete real-browser/device QA before a pilot.
