# MANAB-IBO — Phase 10: Optional File Persistence for the Reference Backend

## Scope

Until now the zero-dependency Node reference backend (`server/server.js`) kept everything in memory: a restart wiped products, transactions, accounts, workspaces — every phase doc carried the "data resets on server restart" limitation. Phase 10 adds **opt-in JSON file persistence** via a single environment variable, off by default so all existing behavior and test suites are unchanged when it is not set.

- `MIBOS_DATA_FILE=/path/to/store.json` — enables persistence. On boot the store is restored from that file (snapshotting `data`, all user accounts including workspaces and password hashes, and the id-sequence counters). After every mutating API request — and once more on graceful shutdown — the snapshot is written back atomically (temp file + rename).
- Unset (default) — purely in-memory, exactly as Phases 2–9.

No frontend or Laravel changes: Laravel is database-backed by design; this closes the equivalent gap for the reference backend so it can run a real multi-day pilot without Laravel.

## What is persisted

| State | Persisted? | Notes |
|---|---|---|
| `data` (products, customers, suppliers, transactions, payments, movements, batches, deliveries, marketers, seed employees, warehouses) | Yes | The whole object as-is (plain JSON data) |
| User accounts (`users` map) | Yes | Includes registered users (created via `/api/auth/register`, which only ever lived in the map), updated password hashes, profile fields, and per-user workspaces (branches/warehouses/staff/teamSize/plan) |
| Id sequences (`txnSeq`, `productSeq`, `customerSeq`, `supplierSeq`, `batchSeq`, `deliverySeq`, `movementSeq`) | Yes | Also recomputed on load as max(saved, highest existing id suffix), so ids are never reissued even if a snapshot were hand-edited |
| HTTP sessions (cookie → user) | **No** | Restart = everyone signs in again (fresh CSRF + session cookie) |
| Password-reset tokens | **No** | Tokens issued before a restart are invalid afterwards (verified in tests); request a new link |
| Generated reports (`reports` map / `reportSeq`) | **No** | Ephemeral by design, like sessions |
| Login rate-limit counters | **No** | Restart resets the counters |

Snapshot shape:

```json
{
  "version": 1,
  "savedAt": "2026-12-30T15:00:00.000Z",
  "seq": { "txnSeq": 8841, "productSeq": 1014, "customerSeq": 5, "supplierSeq": 4, "batchSeq": 1230, "deliverySeq": 2041, "movementSeq": 1009 },
  "data": { "products": ["..."], "transactions": ["..."], "accounts": ["..."], "...": "..." },
  "users": [{ "email": "owner@demo.manabibo.com", "passwordHash": "...", "workspace": { "branches": ["..."] } }]
}
```

`data.accounts` is part of the seeded `data` object and is carried along, but the authoritative account records after a restore are the `users` array (password resets and registrations mutate the live user records, not the seed copies).

## Behavior details

- **Write trigger**: the request listener persists after any non-GET/HEAD/OPTIONS `/api/*` request completes (all mutations flow through those handlers, including session-less payment webhooks), plus a final flush in the existing SIGTERM/SIGINT graceful-shutdown path. Persist failures are logged (`[store] persist failed: …`) and never fail the request.
- **Atomicity**: snapshot → `<file>.tmp` → rename over `<file>`. A crash mid-write leaves the previous snapshot intact (plus possibly an orphan `.tmp`).
- **Boot**: parent directory is created if needed. Missing file = fresh seed (and the server logs `persistence ON (… ) — fresh seed`). Existing valid file = restored (`— restored saved store`) and the Phase 6/7 seed blocks (movements, module fixtures, workspace defaults) are skipped because the snapshot already contains them.
- **Corruption recovery**: unparseable JSON or an unexpected shape → the file is renamed to `<file>.corrupt-<timestamp>`, an error is logged, and the backend reseeds demo data and keeps serving. It never fails to boot because of the store.
- **Security**: the store contains scrypt password hashes and workspace data — treat it like a database file. `*.store.json*` is gitignored. (Sessions/tokens are excluded partly for this reason; reset tokens never touch disk outside the dev outbox/mail.) There is no encryption at rest — appropriate for a reference/pilot backend, not for production data (use Laravel + a real database there).

## Verification evidence

- Phase 10 API suite: **32/32** —
  - **Restart survival**: created product + stock adjustment → branch + staff → confirmed POS sale → registered a new user → renamed their business → SIGTERM → restart → all present: product stock 12 (10+3−1), both movements (adjustment reason + sale `ref`), workspace branch/staff, registered-user login, renamed business.
  - **Snapshot on disk pre-shutdown**: store file exists after mutations with `version`, `data`, `users`, `seq` before any restart.
  - **Sequence resume**: post-restart sale gets a strictly greater TXN id; post-restart product gets a non-colliding PRD id (this caught a real bug during development — `productSeq` was initially missed from the snapshot).
  - **Token non-persistence**: a reset token issued before restart returns 422 after restart.
  - **Corrupt recovery**: garbage store file → server boots, reseeds (created product gone, seeds present), corrupt file preserved as `store.json.corrupt-<ts>`.
  - **Default unchanged**: without `MIBOS_DATA_FILE`, a branch added then forgotten after restart (in-memory behavior intact).
- Regression battery green with persistence **off** (default): Phase 2 API, Phase 3 hardening (13/13), Phase 5 API (22/22), Phase 6 API (29/29), Phase 7 API (16/16), Phase 8 API (31/31), Phase 1 DOM, Phase 8 UI (25/25), Phase 9 UI (36/36), accessibility audit clean.

## Usage

```bash
# Pilot the reference backend with durable state:
MIBOS_DATA_FILE=server/store.json node server/server.js

# Reset to demo seeds:
rm server/store.json
```

The live preview in this workspace runs with `MIBOS_DATA_FILE=server/preview-store.json` (gitignored) so data entered through the preview survives preview restarts; delete that file to reset the preview to seeds.
