# MANAB-IBO — Phase 8: Team Management, Movement Pagination & SMTP Mail

## Scope

Phase 8 closes three loose ends from earlier phases:

1. **Workspace team members** — the staff records captured during onboarding (Phase 4) are now manageable in Settings alongside branches/warehouses (Phase 7): add/remove with server persistence in live mode. Staff added here also appears on the HR page, since `GET /api/employees` already merges workspace staff (Phase 6).
2. **Stock movement pagination** — `GET /api/inventory/movements` accepts `?limit=&offset=` and returns a `meta` block; the movements card on the Products/Inventory pages loads pages of 20 with a "Load more" button (removes the Phase 7 newest-50 cap).
3. **Real SMTP delivery** (Node reference backend) — when `MIBOS_SMTP_HOST` is configured, password-reset email is delivered over SMTP (plain / STARTTLS / implicit TLS, AUTH PLAIN or LOGIN) via a minimal built-in client; delivery failures fall back to the dev outbox so reset flows never break. Laravel already sends via its configured mailer (`MAIL_*` env), unchanged.

Both backends were updated in lockstep for items 1–2; item 3 is Node-side (Laravel equivalent is standard env configuration).

## Server contract (additions)

### Workspace team members (CSRF + role `owner` / `director` / `branch_manager`)

| Endpoint | Body | Notes |
|---|---|---|
| `POST /api/workspace/staff` | `{name, role?, email?}` | `name` required (422 otherwise); duplicate name merges/updates (email lowercased) |
| `DELETE /api/workspace/staff/:name` | — | matched by stored name (URL-encoded); unknown → 404 |

Responses return the full workspace `{branches, warehouses, staff, teamSize, plan}`. In Laravel these write `team_members` rows scoped to the caller.

### `GET /api/inventory/movements?limit=&offset=`

- `limit` default 50, clamped to 1–200; `offset` default 0, min 0.
- Response: `{data: [...], meta: {total, limit, offset}}` — `data` shape unchanged from Phase 7 (backward compatible); `meta` is additive.
- Offset beyond the end returns an empty `data` array with the correct `total`.

## SMTP transport (Node reference backend)

`server/mailer.js` now selects the transport by environment:

| Env | Default | Meaning |
|---|---|---|
| `MIBOS_SMTP_HOST` | *(unset)* | When set, deliver via SMTP instead of the outbox |
| `MIBOS_SMTP_PORT` | `587` | Port; `465` implies implicit TLS |
| `MIBOS_SMTP_USER` / `MIBOS_SMTP_PASS` | *(unset)* | AUTH PLAIN preferred, LOGIN fallback, only when the server advertises them |
| `MIBOS_SMTP_SECURE` | `false` | `true` forces implicit TLS (STARTTLS skipped) |
| `MIBOS_MAIL_FROM` | `MANAB-IBO <no-reply@manabibo.local>` | `From:` header; envelope address extracted from `<…>` |
| `MIBOS_SMTP_TIMEOUT_MS` | `10000` | Overall delivery timeout; on failure the email falls back to the outbox |

Behavior notes:

- The client speaks EHLO → (STARTTLS upgrade when advertised) → (AUTH) → `MAIL FROM` / `RCPT TO` / `DATA` with dot-stuffing → `QUIT`. Multipart messages are not needed (reset mail is plain text).
- `sendResetEmail` is now async; the forgot-password handler awaits it. The HTTP response is unchanged (generic message; dev-only `data.resetToken` unless `NODE_ENV=production` — that gate is untouched).
- On any SMTP error/timeout the email is written to the outbox (`MIBOS_OUTBOX`) and a warning logged; the reset token issued in the response remains the valid one either way.
- The backend stays zero-dependency: the SMTP client is built on `node:net`/`node:tls`. Production deployments should still prefer the Laravel app with Laravel's mailer.

## Frontend

- `api.js`: `addStaff()` / `removeStaff()` (live POST/DELETE syncing `demo().workspace`; demo local edits with the usual merge-by-name semantics); `stockMovements({limit, offset})` builds the query string when params are given.
- `modules.js` Settings page: new full-width **Team members** card — list with role/email subtext and remove buttons, name + role inputs and an Add button. The shared list renderer now shows `address · role · email` subtext (branches/warehouses display is unchanged in practice).
- `inventory.js`: `renderMovementsInto()` pages through the endpoint (20 per page) accumulating rows with a "Load more" button while `offset < meta.total`; a successful stock adjustment resets to page one. Demo mode still renders the seeded fallback set (no button needed). Servers without `meta` are treated as single-page.

No new pages/routes and no new live-endpoint slots: workspace staff reuses the confirmed `workspace` base URL (same pattern as branches/warehouses), and movements reuses the Phase 7 URL. Original `MIBOS_ENDPOINTS` slots remain `null` per the contract rule.

## Verification evidence

- Phase 8 Node API suite: **31/31** — staff add/merge/422/cashier-403/delete/404, staff visible via `/api/employees`, guest 401; pagination default meta, disjoint pages, limit clamping (9999 → 200), out-of-range offset; **SMTP sink test**: a local SMTP server advertised `AUTH LOGIN`, the backend authenticated with the configured credentials, delivered the reset email containing the exact issued token, the outbox stayed unused, and `reset-password` succeeded with the token captured from the wire; with SMTP pointing at a closed port the flow fell back to the outbox and reset still succeeded.
- Phase 8 UI suite (jsdom, demo + live): **25/25** — team add/remove in both modes with correct toasts; 23 REST-seeded movements → live movements card shows 20 rows + "Load more", click appends to 27 and the button disappears; zero uncaught errors.
- Full regression battery green: Phase 2 API, Phase 3 hardening (13/13) + E2E (17/17), Phase 4 API (21/21), Phase 5 API (22/22), Phase 6 API (29/29) + UI (22/22), Phase 7 API (16/16) + UI (20/20), Phase 1 DOM, accessibility audit **211 checks, 0 violations**.
- Laravel mirror added (staff CRUD actions + role-gated routes, paginated movements with `meta`, 2 feature tests) — statically verified (PHP runtime unavailable in the sandbox, consistent with prior phases). SMTP on the Laravel side remains configuration (`MAIL_MAILER=smtp`, `MAIL_HOST`, … in `.env.example`); STARTTLS/implicit-TLS paths of the Node client are implemented but only plain+AUTH was exercised against the sink.

## Known limitations

- Data still resets on server restart; demo mode is fully client-side. *(Opt-in JSON persistence added in Phase 10.)*
- Staff deletes match by exact stored name (same constraint as branches/warehouses).
- The Node SMTP client sends single-part text mail only (sufficient for reset mail) and does not verify the server certificate beyond Node's default TLS validation — fine for a reference backend; use Laravel+Symfony Mailer for production mail.
- Laravel code remains unexecuted in this environment.
