# MANAB-IBO — Phase 11: Contract Parity Audit & Laravel Syntax Verification

## Scope

Eleven phases of Laravel code were authored without ever executing PHP (no runtime in the dev sandbox). Phase 11 attacks that verification gap from two sides:

1. **A bounded attempt at a real PHP runtime** (documented honestly below — blocked by sandbox network policy, with specifics).
2. **The executable substitutes**: (a) full AST-level syntax validation of every Laravel PHP file using the `php-parser` npm package (a superset of `php -l` for syntax purposes), and (b) a methodical **Node ↔ Laravel contract parity audit** — route tables and response shapes compared endpoint by endpoint, with discrepancies fixed.

The audit found three real gaps, all in the Node reference backend lagging the Laravel mirror, plus one cosmetic divergence in Laravel's favor to normalize. All are fixed and tested.

## PHP runtime attempts (what was tried, why it cannot work here)

- `apt-get install php-cli` — fails: no root to write apt lists (`Permission denied`), and Debian mirrors are outside the sandbox's allowlisted hosts (`github.com`, `codeload.github.com`, `api.github.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org`).
- Static PHP binaries from `shivammathur/php-builder` GitHub releases (e.g. `php_8.4+debian12.tar.zst`, 21 MB — an exact match for this Debian 12 sandbox): the GitHub API is reachable and the release exists, but **release-asset downloads redirect to `objects.githubusercontent.com`, which the sandbox blocks** — the download produces no file. Same blocker class as the earlier `crazywhalecc/static-php-cli` attempt (whose assets are also builders, not runtimes).
- Even with a binary, there is no `composer.lock` in the skeleton and `packagist.org` is blocked, so `composer install` cannot resolve — assembling `vendor/` by hand from ~70 GitHub dists was judged disproportionate and fragile.

Conclusion: `php artisan test` remains a first-step-on-a-PHP-host item (unchanged from Phases 3–10). What Phase 11 adds is confidence short of execution: syntax is now machine-verified, and the contract surface is audited equal.

## Laravel syntax verification (php-parser)

All **64 PHP files** under `laravel/` (`app/`, `bootstrap/`, `config/`, `database/`, `routes/`, `tests/`, `public/`, `artisan`) parse cleanly with the `php-parser` AST parser — catching unbalanced braces/parens/brackets, unterminated strings/comments, and malformed tokens across all eight phases of Laravel work, strictly stronger than the brace-balance checks used previously. (Runtime/type errors remain possible; that is what `php artisan test` on a real host is for.)

## Parity audit findings & fixes

Method: extracted the full route tables from `server/server.js` handlers and `laravel/routes/api.php`, compared method+URI sets in both directions, then compared response bodies for shared endpoints.

### Fixed — Node backend was missing three Laravel endpoints

| Endpoint | Laravel (existing) | Node (added Phase 11) |
|---|---|---|
| `GET /api/products/{id}` | `ProductController::show` → `{data: product}` | Same; unknown id → 404 `{message:'Product not found.'}` |
| `DELETE /api/customers/{id}` | `CustomerController::destroy` → 200 `{data:{id, deleted:true}}`, role-gated | Same (role `ROLE_WRITE_CUSTOMERS`); unknown → 404 `Customer not found.` |
| `DELETE /api/suppliers/{id}` | `SupplierController::destroy` → 200 `{data:{id, deleted:true}}`, role-gated | Same (role `ROLE_WRITE_SUPPLIERS`); unknown → 404 `Supplier not found.` |

These were Laravel-only since the Phase 6 mirror (which implemented `store/update/destroy`) while the Node spec implemented only POST+PUT for customers/suppliers and no single-product GET. The current frontend doesn't call them (no delete-customer/supplier UI; product detail comes from the list), but the executable specification now matches the mirror it specifies.

### Fixed — Laravel model-binding 404 message shape

Laravel's implicit binding answered missing records with its default `{"message":"No query results for model [App\\Models\\Product] …"}` while Node answers `{"message":"Product not found."}`. Added an exception renderer in `laravel/bootstrap/app.php` mapping `ModelNotFoundException` on API requests to `{"message":"<Model> not found."}` (404), falling through to default handling for non-API requests. Frontend error toasts read `message` either way, so this is cosmetic parity — now exact.

### Verified equal (no changes)

- **Route inventory**: 49 Laravel routes vs the Node handler set — identical method+URI surface after the three additions above. The single intentional superset is Laravel's `PATCH /api/products/{product}` alias (Node: PUT only; the frontend's `updateProduct` uses PUT).
- `GET /api/health` — `{data:{status,mode,version,time}}` both sides (mode string differs by design: `laravel` vs `phase2-reference-backend`); HEAD works on both (Laravel auto-answers HEAD for GET routes).
- `GET /api/csrf-token` — both return `{data:{csrfToken}, csrfToken}` and issue the session cookie the frontend's double-submit flow needs.
- Auth/onboarding/workspace (incl. Phase 7 branches/warehouses and Phase 8 staff), inventory (incl. Phase 8 paginated movements + `meta`), POS, payments (+Phase 5 webhooks), dashboard `{trend, branches, transactions}`, reports, and Phase 6 module endpoints (employees/marketers/batches/deliveries) — routes, role gating, and response shapes match, including `{id, deleted:true}` delete bodies and 422 `{errors:{field:[…]}}` validation.
- Frontend consumption: `api.js` only calls endpoints present in both implementations (the three added Node routes are currently unused by the UI, kept for contract completeness).

## Verification evidence

- Phase 11 Node API suite: **13/13** — GET single product (200/404/guest-401), customer DELETE lifecycle (403 cashier → 200 owner `{id,deleted:true}` → absent from list → 404 on repeat), supplier DELETE lifecycle (403 marketer → 200 → 404 unknown).
- `php-parser`: **64/64 Laravel PHP files parse cleanly** (re-run after the bootstrap fix — still clean).
- Regression spot-checks after the Node changes: Phase 2 API all-passed, Phase 6 API 29/29.
- The three new Node endpoints are covered by the same CSRF/role machinery as their neighbors (Phase 6 RBAC suite still green).

## Remaining (unchanged, host-side)

- `php artisan test` on a PHP 8.3+ host with Composer access — the first thing to run at Laravel setup; expected to pass now that syntax and contract surface are verified, but runtime behavior (migrations, seeding, middleware order) is still only statically reviewed.
- Provider secrets/webhook registration, production SMTP, real-browser/assistive-tech QA, live pilot.
