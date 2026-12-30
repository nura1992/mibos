# MANAB-IBO — Phase 7: Workspace Management & Stock Movement History

## Scope

Phase 7 makes the workspace (branches/warehouses saved during onboarding) manageable after signup and exposes the stock **audit trail** that the backends already recorded internally:

1. **Workspace branch/warehouse management** in Settings — add/remove branches and warehouses, persisting to the server in live mode (`demo only` edits in demo mode).
2. **Stock movement history** — every inventory adjustment and every POS sale line records a movement; `GET /api/inventory/movements` returns the newest 50 and a "Recent stock movements" card shows them on the Products and Inventory pages.

Both backends (Node reference + Laravel) were updated in lockstep, like previous phases.

## Server contract (additions)

### `GET /api/inventory/movements` (authenticated)

Response: newest 50 records, each shaped:

```json
{
  "id": "MOV-1004",
  "productId": "PRD-1003",
  "productName": "Groundnut Oil 3L",
  "delta": -12,
  "balanceAfter": 50,
  "reason": "POS sale TXN-8839",
  "source": "sale",
  "ref": "TXN-8839",
  "at": "2026-12-30T10:15:00.000Z"
}
```

- `source: "adjust"` for manual adjustments (`ref` absent); `source: "sale"` with `ref` = sale id for POS movements.
- The Node backend seeds four demo movements mirroring the demo catalogue; Laravel derives the same fields from `stock_movements.reason` (`POS sale TXN-…`).

### Recording

- `POST /api/inventory/adjust` — writes one movement (`delta`, optional `reason`, post-adjust balance).
- `POST /api/pos/sales` — writes one movement per line (`delta: -qty`, reason `POS sale <saleId>`, updated balance). In Laravel this happens inside the same transaction as the stock decrement.

### Workspace writes (CSRF + role `owner` / `director` / `branch_manager`)

| Endpoint | Body | Notes |
|---|---|---|
| `POST /api/workspace/branches` | `{name, address?}` | `name` required (422 otherwise); duplicate name merges/updates |
| `POST /api/workspace/warehouses` | `{name}` | creates a warehouse row |
| `DELETE /api/workspace/branches/:name` | — | matched by stored name (URL-encoded); unknown → 404 |
| `DELETE /api/workspace/warehouses/:name` | — | unknown → 404 |

All four return the full workspace object: `{branches, warehouses, staff, teamSize, plan}`.

## Frontend

- `api.js`: `getWorkspace()`, `addBranch()/removeBranch()/addWarehouse()/removeWarehouse()` — live calls sync `demo().workspace` so both modes render identically; demo mode edits locally with a "Saved (demo)" toast.
- `modules.js` Settings page: "Branches" and "Warehouses" cards list current entries with remove buttons, plus name inputs and Add buttons; a team-size/plan hint shows the onboarding `teamSize`/`plan`.
- `inventory.js`: shared `renderMovementsInto()` card (product, signed delta colored green/red, balance after, reason, time) on both the Products and Inventory pages; a successful stock adjustment re-renders it. Demo mode uses the seeded fallback movements.

## Component/page impact

- No new pages or routes; Settings, Products, and Inventory pages extended.
- New endpoints added to the confirmed live map (`MIBOS_LIVE_ENDPOINTS`) only — original `MIBOS_ENDPOINTS` slots remain `null` as required by the contract rule.

## Verification evidence

- Phase 7 Node API suite: **16/16** — branch add/dedupe/422, cashier 403, delete + re-delete 404, warehouse add/delete, seeded movements shape, adjust-recorded movement, POS sale movement with correct balances, guest 401s.
- Phase 7 UI suite (jsdom, demo + live): **20/20** — Settings renders server/demo workspace, branch add/remove works in both modes with correct toasts, movements card shows seeded/demo/server rows (`POS sale TXN-8839`), zero uncaught errors.
- Regression battery green: Phase 2 API, Phase 6 RBAC API (29/29), Phase 5 API (22/22), accessibility audit **208 checks, 0 violations**.
- Laravel mirror added (`InventoryController::movements`, POS movement recording, workspace CRUD actions + role-gated routes, seeder movements, 2 feature tests) — statically verified (PHP runtime unavailable in the sandbox, consistent with prior phases).

## Known limitations (unchanged)

- Data resets on server restart; demo mode is fully client-side. *(Opt-in JSON persistence added in Phase 10 — see PHASE_10_PERSISTENCE.md.)*
- Movement history is capped at the newest 50 (no pagination yet); deletes match by exact stored name. *(Pagination added in Phase 8.)*
- Laravel code remains unexecuted in this environment.
