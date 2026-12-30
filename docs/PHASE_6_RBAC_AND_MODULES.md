# MANAB-IBO — Phase 6: Server-Side RBAC + Live Business Modules

**Status:** complete and verified. Authorization is now enforced by the API
itself (previously the UI hid nav items per role, but any authenticated user
could call mutating endpoints directly). Customers/suppliers gained write
APIs, and HR, marketing, manufacturing and logistics run on real endpoints
rendered from server data in live mode.

**Date:** 30 December 2026 (Africa/Lagos) · **Branch:** `arena/bfccc913-mibos`

---

## 1. Server-side RBAC

Identical role matrix in the Node reference backend (`requireRole`) and
Laravel (`EnsureRole` middleware, alias `role:…`). Denials return
`403 {message: "This action is unauthorized."}`. Reads stay open to any
authenticated user; mutations are gated:

| Action | Allowed roles |
|---|---|
| Create/update/delete products, inventory adjust | owner, director, branch_manager, inventory_controller, warehouse_manager, procurement_officer |
| POS sale (`POST /api/pos/sales`) | owner, director, branch_manager, cashier |
| Report generate + download | owner, director, branch_manager, accountant, auditor, inventory_controller |
| Customer create/update/delete | owner, director, branch_manager, accountant |
| Supplier create/update/delete | owner, director, branch_manager, procurement_officer, accountant |
| Employee create | owner, director, branch_manager |
| Batch create | owner, director, branch_manager, production_manager |
| Delivery create | owner, director, branch_manager, delivery_operator |

Examples now denied server-side: a cashier deleting products, an auditor
ringing up a POS sale, a marketer creating customers, procurement creating
customers.

## 2. New/expanded endpoints (both backends)

| Endpoint | Notes |
|---|---|
| `POST /api/customers`, `PUT /api/customers/:id`, `DELETE /api/customers/:id` | validated create/update; name required |
| `POST /api/suppliers`, `PUT /api/suppliers/:id`, `DELETE /api/suppliers/:id` | validated create/update; name required |
| `GET /api/employees` | seed staff merged with the current user's team members (deduped by name) |
| `POST /api/employees` | adds a team member (name/role/branch/email) |
| `GET /api/marketing/marketers` | targets/achieved/progress/commission |
| `GET/POST /api/manufacturing/batches` | seeded batches; create → next `BK-…`, `produced 0`, `processing` |
| `GET/POST /api/logistics/deliveries` | seeded waybills; create → next `WB-…`, `pending` |

Laravel adds migration `…000007` (`production_batches`, `deliveries`),
models, `ModuleController`, customer/supplier write actions, seed config
(`config/manab.php`: `employees`, `marketers`, `batches`, `deliveries`),
and seeder updates. The Node reference mirrors the same shapes with
in-memory seeds (workspace-scoped employees, like Laravel's `team_members`).

## 3. Frontend wiring

- `config.js`: live slots for `hr.employees`, `marketing.marketers`,
  `manufacturing.batches`, `logistics.deliveries`.
- `api.js`: `createCustomer/createSupplier/employees/createEmployee/
  marketers/batches/createBatch/deliveries/createDelivery` with demo
  adapters that sync into the demo store; `hydrate()` now also prefetches
  the four module lists in live mode (failures never break hydration).
- `modules.js`: HR/marketing/manufacturing/logistics pages render
  `Store.DEMO` lists (server-hydrated in live mode, labelled demo fixtures
  otherwise); a shared create-form modal now backs **Add customer**,
  **Add supplier** (relabeled from the simulated purchase-order button),
  **Add employee**, **New production plan**, and **New dispatch** — each
  persists via API in live mode (403s surface as error toasts) and locally
  in demo mode.

## 4. Verification evidence (all suites green)

| Suite | Result |
|---|---|
| Phase 6 API: 13 RBAC denials/allows across cashier/auditor/marketer/procurement/inventory roles + customer/supplier CRUD + employees/marketers/batches/deliveries | ✅ **29/29** |
| Phase 6 UI: demo-mode create flows (customer, employee, batch) + live-mode pages render a REST-planted marker employee and server batches/deliveries/marketers | ✅ **22/22** |
| Phase 2 API · Phase 4 API (21) · Phase 5 API (22) · Phase 3 hardening (13) · Phase 3 E2E (17) · Phase 4 UI reset (9) | ✅ ALL PASSED |
| Phase 1 DOM · demo-account regression · Phase 2 live frontend · accessibility audit (202 checks) | ✅ ALL PASSED / 0 violations |

Laravel gained matching feature tests (`test_rbac_denies_cashier_product_writes`,
`test_rbac_denies_auditor_pos_sale`, `test_customer_create_update_and_rbac`,
`test_module_endpoints_seed_and_create`); still structurally verified +
mirrored — PHP remains unavailable in the sandbox.

## 5. Files changed

- `server/server.js` — RBAC matrix/helpers + gates, customers/suppliers writes, module endpoints + seeds
- `laravel/` — `EnsureRole` middleware + bootstrap alias, route restructure with `role:` middleware, `ModuleController`, customer/supplier writes, migration `…000007`, `ProductionBatch`/`Delivery` models, config seeds, seeder, tests
- `public/assets/js/config.js` — module live endpoint slots
- `public/assets/js/api.js` — module methods + hydrate extension
- `public/assets/js/pages/modules.js` — server-data rendering + create modals for customers/suppliers/employees/batches/deliveries
