# MANAB-IBO — Phase 9: Live Dashboards & Automatic Offline Sync

## Scope

Phase 9 makes live mode *look* live. Until now the role dashboards showed hardcoded illustrative KPIs and several hardcoded tables (production batches, waybills, reconciliation amounts, approvals queue, team-on-shift names, audit flags, platform sign-ups) in **both** modes — only the trend/branch charts and the transactions/hydrated tables used server data. Likewise, offline POS sales only synced when a user remembered to open the POS page and press Sync.

1. **Live-mode dashboards computed from server data** — in live mode every KPI and table is derived from the already-hydrated `Store.DEMO` datasets (transactions, products, payments, customers, suppliers, employees, marketers, batches, deliveries) plus the real offline-queue count. Demo mode is byte-for-byte the previous illustrative dashboard. No fabricated figures: labels say "Recorded …" and describe exactly what is being summed.
2. **Automatic offline sync** — pending POS sales now flush on reconnect (`online` event) and automatically after login hydration (`API.hydrate()`), single-flight and live-mode-only. The manual POS Sync button remains; `sync()` semantics are unchanged (a sale leaves the queue only on `confirmedByServer:true`).
3. **Live dashboard export** — the header Export button downloads a real CSV of recorded transactions in live mode (demo mode keeps the simulated-export toast).

No backend contract changes: both backends already serve `GET /api/dashboard/{role}` (`{trend, branches, transactions}`) and all module lists with identical shapes (verified in the Laravel `DashboardController`), and all Phase 9 computation happens client-side over those payloads. Laravel therefore needed no changes this phase.

## Frontend changes

### `public/assets/js/pages/dashboard.js`

- `render(kind)` is now `async` (it awaits the pending-queue count in live mode); the router fire-and-forget call is unaffected.
- New `liveStats()` aggregates: recorded sales Σ `transactions.amount`, transaction count, average basket, low-stock count, SKU count, stock value Σ `stock × price`, payments received Σ `payments.amount`, receivables Σ `customers.debt`, payables Σ `suppliers.balance`, recorded supplier orders Σ `suppliers.orders`.
- New `liveBody(kind, session, pendingCount)` renders per-role live dashboards reusing the existing card helpers:
  - **owner/director**: recorded sales, transactions, average basket / attention card (low stock, payables, receivables), pending sync; server trend + branch charts and tables (already live).
  - **branch_manager**: same metrics scoped to `session.branch` transactions (falls back to all-branch totals with an explanatory footnote when the branch has none); team-on-shift from hydrated employees.
  - **cashier**: recorded sales/transactions/average basket + real pending-sync count.
  - **accountant**: payments received, receivables (customers owing count), payables; reconciliation card grouped live by payment provider.
  - **warehouse / inventory**: stock value, SKU count, low-stock count (with a proper empty row), warehouse count; warehouse table from hydrated data.
  - **procurement**: active suppliers, payables, recorded orders, low stock.
  - **marketer**: personal target/achieved/commission/progress from the hydrated marketers list (matched by session name).
  - **production**: running/completed batch counts and planned/produced units from hydrated batches; batches table from the same records.
  - **logistics**: on-record/in-transit/completed/pending delivery counts; waybills table from hydrated deliveries.
  - **auditor**: transactions/payments on record + live recent-payments table (replaces the hardcoded audit-flags card in live mode).
  - **super_admin**: tenant catalogue/transactions/customers/suppliers counts derived from hydrated lists (replaces the hardcoded platform sign-ups table in live mode).
- `chartCard`/`tableCard`/`quickCard` now render their "Demo data" tag only in demo mode (previously the tag showed even in live mode).
- The Export button builds a CSV (`Reference,Date,Customer,Branch,Amount,Status`) of `Store.DEMO.transactions` and downloads it via a temporary anchor; failures (e.g. no `URL.createObjectURL`) degrade to a warning toast.

### `public/assets/js/offline.js`

- New `Offline.autoSync()`: single-flight flush that runs only when online + live mode + queue non-empty; toasts the `sync()` result when at least one sale was confirmed by the server.
- The `online` event handler now calls `autoSync()` after restoring state and toasting "Connection restored."
- `sync()` itself is unchanged (still requires `confirmedByServer:true` per sale, still marks `syncError` on failure, still a no-op in demo mode).

### `public/assets/js/api.js`

- `hydrate()` ends with `Offline.autoSync()` (fire-and-forget): after a fresh login/reload, sales queued in a previous session flush automatically once the session is authenticated and data is hydrated.

## Verification evidence

- Phase 9 UI suite (jsdom, demo + live): **36/36** —
  - Demo owner dashboard still shows the illustrative ₦842,500 KPI and "Demo data" tags (unchanged).
  - Live owner dashboard "Recorded Sales" equals the sum computed independently via REST from `/api/dashboard/owner` (₦188,550 at test time), shows Pending Sync 0, no "Demo data" tags, no fabricated "Today's Sales"; Export click handled with a toast.
  - Live cashier: sale queued while offline → dashboard Pending Sync = 1 → `online` event → queue empties with the confirmation toast → server records the sale movement (`source:'sale'`) → dashboard back to 0.
  - Live production dashboard lists a batch created moments earlier via REST (`BK-####`, "Phase9 Test Loaf").
  - Zero uncaught errors in all boots.
- Regression battery green: Phase 1 DOM, demo accounts, Phase 3 E2E (17/17 — exercises the now-async live dashboard render), Phase 6 UI (22/22), Phase 7 UI (20/20), Phase 8 UI (25/25), Phase 2 API, Phase 8 API (31/31), accessibility audit **211 checks, 0 violations**.
- No server or Laravel changes this phase (contract already supported everything); API suites re-run as a sanity check.

## Known limitations

- "Recorded" totals cover whatever the backend returns (the dashboard endpoint caps transactions at the newest 20 in Laravel; the Node reference returns all). There is no date-range filtering on dashboards yet — figures are all-time recorded totals, labelled as such.
- Auto-sync flushes queued sales with their original payloads; stock levels are re-validated server-side at confirmation time (a sale that can no longer be fulfilled stays queued with `syncError` for manual review — same as the manual Sync button).
- Service-worker background sync (`registration.sync`) is not registered; flush happens while the app is open (reconnect, hydration) which covers the supported offline-POS flow.
- Data still resets on reference-backend restart (persistence remains a candidate follow-up). *(Delivered in Phase 10 via `MIBOS_DATA_FILE`.)*

## Current Branch Manager extension

The later Branch Manager update supersedes the single shared demo body described above:

- Each industry now has its own operation KPIs and operational panel: Retail & Supermarket, Bakery, Wholesale & Distribution, Boutique & Fashion, Factory & Manufacturing, and Pharmacy & Chemist. Live panels use hydrated records rather than inventing industry figures.
- **Cash Collection** and **POS Collection** cards summarize the manager's branch. The POS card is a **company/gateway collection** view: Moniepoint, Paystack, Flutterwave, and other named providers are grouped by their payment `provider`, rather than by terminal. Demo mode uses clearly labelled gateway and cash payment fixtures; live mode combines recorded transactions and payments with one-to-one matching, keeps pending amounts separate from confirmed collections, and does not assign provider-less transactions to a gateway. Laravel dashboard transactions include payment methods, and payment responses include the matching sale's branch when it can be identified unambiguously.
- **View gateways** expands/collapses the provider list, and each gateway row expands/collapses its pending-gateway and transaction breakdown. The existing six-digit demo credential rules and server-confirmed POS semantics are unchanged.
