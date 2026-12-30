# Phase 13 — Laravel runtime verification

## Goal

Execute the Laravel 13 mirror in the sandbox instead of relying only on static syntax and route audits. Native PHP and Composer are unavailable in this environment, so the verification uses `@php-wasm/node` with PHP 8.4 and a file-backed SQLite database.

The dependency tree and generated autoloader are test scaffolding outside the repository. No `vendor/` tree, lockfile, database, or generated cache is committed.

## Runtime fixes verified by execution

- Removed the duplicate `2026_12_30_000008_add_user_id_to_warehouses_table.php` migration. Migration `2026_12_30_000006_create_branches_and_team_members_tables.php` already adds `warehouses.user_id`; the duplicate made every fresh migration fail.
- Configured API guests to receive JSON `401` responses instead of attempting to redirect to a nonexistent Blade `login` route.
- Updated the model-not-found renderer for Laravel 13's exception preparation order. API misses now return shapes such as `{"message":"Product not found."}` with status 404.
- Replaced the nonexistent `PasswordBroker::RESET` reference with `Password::PASSWORD_RESET`, restoring broker-issued, single-use password resets.
- Aligned provider status with webhook verification support in both backends, so secrets for unsupported providers cannot enable them.
- Added a configurable authentication time-box duration and test-only PHPUnit settings so failed-auth time-box sleeps and deferred console commands work under PHP-WASM. Production retains the 200000-microsecond default.

## Verification result

The complete PHPUnit suite passed under PHP-WASM: **27 tests, 166 assertions**. The tests use file-backed SQLite and repository-only test configuration (`APP_RUNNING_IN_CONSOLE`, synchronous Artisan commands, and a zero-duration authentication time box in `phpunit.xml`). No framework files were patched for this result.

The HTTP-kernel smoke harness boots the real application, runs fresh migrations and `DemoSeeder`, and drives requests with cookie jars and CSRF tokens. The final run passed **79/79 checks**, covering:

- application boot, migrations, and demo seeding;
- health, CSRF, login, registration, profile, onboarding, and workspace reads;
- guest 401 and role-based 403 responses;
- product, customer, and supplier create/update/delete flows;
- inventory adjustments, stock movements, and pagination metadata;
- server-authoritative POS totals, stock changes, and `confirmedByServer`;
- workspace branch, warehouse, and staff creation/deletion;
- employees, marketers, production batches, and deliveries;
- CSV and JSON report generation/download;
- generic forgot-password responses, broker-token reset, single-use tokens, and new-password login;
- provider-disabled status, unconfigured webhook 503, invalid signatures 401, valid Paystack/Flutterwave/Moniepoint confirmations, amount-mismatch 422, and persisted payment status;
- all 13 role dashboard variants and six industry-specific Branch Manager layouts, role-specific allowed/denied writes, dashboard payloads, and model-not-found 404 shapes.

Additional checks:

- PHP parser: all repository PHP files parsed cleanly after removing generated test views.
- Phase 12 static wiring audit: all checks passed.
- Existing Node API and UI regression suites remained green.
- A focused PHP-WASM seeder/login check confirmed 18 accounts and all six industry Branch Manager passwords.

## Scope and remaining host checks

The PHPUnit result verifies the application tests under PHP 8.4/PHP-WASM, but it is not a substitute for native PHP, Composer, or real-browser execution. The PHPUnit and 79-check HTTP suites are separate runtime checks; neither validates browser-only behavior.

Before a production pilot, still run on a PHP 8.3+ host with Composer dependencies installed:

```bash
cd laravel
composer install
cp .env.example .env
php artisan key:generate
php artisan test
```

Also complete real-browser/device QA, production SMTP verification, provider-specific webhook configuration, and the live pilot checklist in [`DEPLOYMENT.md`](DEPLOYMENT.md).
