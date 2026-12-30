# Retail & Supermarket command centre

## Scope

The Retail & Supermarket Branch Manager workspace uses one shared SPA renderer for 36 routes under `#/app/retail/...`. It includes the branch dashboard, POS, catalogue and inventory registers, people/payments/customers, procurement/finance controls, reports, notifications, daily closing, and branch settings. The renderer uses the same table, filter, pagination, export, modal, and loading/error patterns across those routes.

The command centre is a live Laravel workflow, not a second set of browser-demo figures. In demo mode, the existing dashboard remains available; opening a retail command-centre route explains that the Laravel API is required instead of presenting invented server records. With `?live=1` and a Laravel session, the retail shell and API are used.

## Backend

`laravel/routes/api.php` registers authenticated `/api/retail` routes for:

- context, dashboard, search, notifications, reports, settings, and branch access;
- module list/create/show/update and approval, rejection, reconciliation, and till-close actions.

The persistence layer adds business/branch scope to the existing core tables and introduces `retail_operations`, `retail_batches`, `retail_notifications`, `retail_settings`, and `retail_branch_access`. Existing sales, payments, products, customers, suppliers, warehouses, sale items, and stock movements remain the source for dashboard metrics and reports.

`RetailBranchScope` is the single branch selector. Branch managers receive their assigned branch plus explicit grants; owners/directors can select branches in their own business. A requested branch must be in the server-resolved allowlist. The same selected branch is applied to reads and mutations, and cross-branch record lookups return 403/404 rather than returning another branch's data.

POS prices, variants, price levels, discount limits, unit costs, stock, and sale confirmation are server-side. Sale confirmation and payment confirmation are separate: provider payments remain pending until verified webhook processing, and gross profit is marked unavailable when sale-time unit costs are missing. Offline POS records are explicitly pending synchronization and are removed only after a server-confirmed response. Retail catalogue caches and queued sales are namespaced by business and branch; legacy unscoped cache entries are not used as a retail fallback.

## Running locally

The Node reference API does not implement these retail routes. After installing the native PHP 8.3+ Laravel dependencies and running its migrations/seeder, start Laravel on port `8001`, then start the static server with `LARAVEL_API_URL=http://127.0.0.1:8001`. Open `?live=1` on the static server's origin. The complete commands and cookie/CSRF proxy details are in `DEPLOYMENT.md`.

## Verification

The focused suite is `laravel/tests/Feature/RetailCommandCentreTest.php`. It covers assigned-branch dashboard/register isolation, granted-branch selection and writes, server POS pricing and cross-branch rejection (including cashiers), authoritative customer/cashier resolution and duplicate-line stock protection, batch receiving and quarantine/reactivation, approval-gated stock changes, rejection/direct-edit safeguards, scoped relationship and nested held-sale edits, expenses, reconciliation, complete-cost report summaries, partial settings updates, webhook ambiguity/scope safeguards, explicit grants, and every backend register/report route.

Run on a PHP 8.3+ host with Composer dependencies:

```bash
cd laravel
php artisan test
```

The sandbox PHP-WASM run passed **43 tests / 339 assertions**. A focused HTTP-kernel retail smoke passed **17/17 checks** with cookie sessions and CSRF, and the corrected pre-existing HTTP-kernel suite passed **79/79 checks**. DOM smoke coverage exercised all 36 retail routes and POS add-to-cart/server-confirmed checkout against a mocked live API with no runtime errors; the pre-existing DOM interaction suite also passed. A live-mode DOM pass through the Node-to-Laravel proxy also rendered the branch dashboard and all 36 retail routes from the real API with no runtime errors. A focused IndexedDB check verified business/branch-scoped catalogue caches and offline queues, including confirmation-only removal. The PHP-WASM runner is documented in `PHASE_13_LARAVEL_WASM.md`. Native PHP, production database migrations, real camera hardware, and production payment-webhook configuration still require host/device QA.
