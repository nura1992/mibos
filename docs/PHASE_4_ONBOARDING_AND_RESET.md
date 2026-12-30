# MANAB-IBO — Phase 4: Deep Onboarding Persistence + Token-Based Password Reset

**Status:** complete and verified. Onboarding now persists real workspace
records (branches, warehouses, team size, plan, named staff) server-side in
both backends, and password reset uses single-use expiring tokens (dev-echo
in the reference backend only; broker e-mail flow in Laravel). The MIBO logo
assets were also regenerated from the freshly uploaded source files.

**Date:** 30 December 2026 (Africa/Lagos) · **Branch:** `arena/bfccc913-mibos`

---

## 1. Logo assets refreshed

The latest brand upload replaces the earlier generated icon set:

- `Favicon.png` → `public/icons/favicon-64.png` and `laravel/public/favicon.ico`
- `Dashboard Icon.png` → `public/icons/icon-192.png`
- `App Icon.png` → `public/icons/icon-512.png`
- `Primary logo.png` → `public/assets/img/logo-primary.png`
- Service-worker shell cache bumped `v3 → v4`

The icon PNGs are square and retain transparency; the Laravel favicon is a
valid multi-size ICO. Existing SPA wiring (public header/footer, app sidebar,
auth screens, favicons and PWA manifest) continues to use the same paths.

## 2. Deep onboarding persistence

The wizard's Branch/Warehouse steps (comma-separated names), Team-size step
and Plan step are now persisted as structured workspace records instead of
being summarized into the first branch name.

**Contract additions (identical in Node reference + Laravel):**

- `POST /api/onboarding/complete` accepts (in addition to business/industry):
  - `branches`: array of `{name, address?}` or legacy comma string
  - `warehouses`: array of `{name}` or legacy comma string
  - `staff`: array of `{name, role?, email?}` (named team members)
  - `teamSize`: string (e.g. `"6-20"`); legacy `staff` string also accepted
  - `plan`: string (e.g. `"Growth — ₦120,000/month"`)
  - Records merge/upsert by (user, name) — re-running setup never duplicates.
  - Response adds `workspace: {branches, warehouses, staff, teamSize, plan}`.
- `GET /api/workspace` (auth) returns the current workspace records.

**Laravel:** migration `2026_12_30_000006` (`branches`, `team_members`,
`warehouses.user_id`, `users.team_size`, `users.plan`), `Branch`/
`TeamMember` models, `User` relations, `AuthController::completeOnboarding`
extended + `workspace()` action, `DemoSeeder` now creates a branch record
per demo account. Seeded demo warehouses are shared (`user_id = null`) and
shown in every workspace; user-added warehouses are workspace-scoped.

**Frontend:** the wizard's final step sends structured arrays
(`branches`/`warehouses` parsed from the comma inputs, `teamSize`, `plan`);
the returned workspace is cached in preferences. Legacy string payloads keep
working server-side. Auth-screen sidebars now show live-aware copy
("Connected to the MANAB-IBO server…" vs the demo-adapter note).

## 3. Token-based password reset

**Before:** reset accepted email + new password (anyone could reset any
account). **Now:** reset requires a single-use token.

- `POST /api/auth/forgot-password` — always the same generic message
  (enumeration-safe). If the account exists, a token is issued (SHA-256
  hashed at rest, 60-minute expiry, single-use).
  - *Reference backend (dev):* the token is also returned in the response
    **unless `NODE_ENV=production`** — the reference server has no mailer,
    so this keeps the pilot/test flow completable. Verified: a
    `NODE_ENV=production` instance never discloses the token.
  - *Laravel:* token delivered exclusively via the emailed broker link
    (`Password::broker()->sendResetLink`, works with the log mailer in dev).
- `POST /api/auth/reset-password` — requires `email` + `token` + `password`
  (min 8). Missing/invalid/expired/reused token → `422 {errors:{token:[…]}}`.
  Laravel uses the full broker reset flow (token rotation of
  `remember_token` included).
- **Frontend:** the reset page gained a token field (prefilled from
  `?token=` links); in dev mode the forgot-password submit auto-continues
  to the reset form with the token prefilled.

## 4. Verification evidence (all suites green)

| Suite | Result |
|---|---|
| Phase 4 API suite (Node): register → no-token 422 → forgot (generic + dev token; unknown email leaks nothing) → wrong token 422 → valid token 200 → reuse 422 → login; onboarding deep persist (2 branches/2 warehouses/staff roles/teamSize/plan) → `GET /workspace`; legacy-string merge; guest 401; production-mode non-disclosure | ✅ **21/21** |
| Phase 4 UI suite (jsdom, live mode): forgot → token redirect → prefilled reset form → reset → login with new password → dashboard | ✅ **9/9** |
| Phase 2 backend suite (updated to token contract) | ✅ ALL PASSED |
| Phase 3 hardening suite | ✅ 13/13 |
| Phase 3 E2E journey (register → onboarding → POS → reports → re-login) | ✅ 17/17 |
| Phase 2 live frontend · Phase 1 DOM · demo-account regression | ✅ ALL PASSED |

Laravel additions are structurally verified (brace/paren balance, route
inventory) and mirrored 1:1 from the tested reference implementation;
`Phase2ContractTest` gained `test_password_reset_requires_valid_broker_token`
and `test_onboarding_persists_workspace_records`. PHP remains unavailable in
the sandbox — `php artisan test` on a PHP 8.3+ host is still the first setup step.

## 5. Files changed

- `public/icons/*`, `public/assets/img/logo-primary.png`, `public/sw.js` (cache v4)
- `laravel/public/favicon.ico`, `laravel/resources/views/welcome.blade.php` (favicon link)
- `server/server.js` — reset tokens, workspace store/helpers, onboarding v2, `GET /api/workspace`
- `laravel/` — migration `…000006`, `Branch`/`TeamMember` models, `User`/`Warehouse` relations, `AuthController` (onboarding v2, workspace, broker reset), `routes/api.php`, `DemoSeeder`, `Phase2ContractTest`
- `public/assets/js/config.js` — `workspace` live endpoint
- `public/assets/js/api.js` — `getWorkspace()`
- `public/assets/js/pages/auth.js` — structured onboarding payload, reset-token field + prefill, dev forgot→reset redirect, live-aware auth copy
