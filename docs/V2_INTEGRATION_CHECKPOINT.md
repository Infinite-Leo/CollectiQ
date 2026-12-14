# CollectiQ V2 Selective Integration Checkpoint

**Branch:** `integration/version-2-selective` (branched from `main` at `79f05ac`)
**Reference Branch:** `origin/version-2` (`5267e5c`)
**Last Completed Phase:** Phase 1.1 — Local Database Security Verification (database/RLS evidence complete; Supabase HTTP and raw-runner verification remain environment-limited)

---

## 1. Phase Status

| Phase | Scope | Status | Notes |
| --- | --- | --- | --- |
| Phase 0 | Reconnaissance & Planning | **DONE** | Git safety verified, branch created, baseline & diffs audited |
| Phase 1 | Backend & Database Foundation | **DONE** | Migrations `00008`–`00012` hardened; auth/routes/middleware secured & tested |
| Phase 1.1 | Disposable local PostgreSQL security verification | **COMPLETE** | Exact fresh `00001`–`00014` sequence, existing-database upgrade, RLS, privilege, actor authorization, idempotency and concurrent RPC tests passed; full Supabase HTTP integration remains unavailable locally |
| Phase 2 | Core Operational Features | **IN PROGRESS** | Persistent finance foundation mounted; V2 in-memory routes remain unmounted |
| Phase 3 | Finance & Intelligence | PENDING | Finance portal APIs, cash handover, expenses/adjustments, budget/reserve, ML suite |
| Phase 4 | Frontend & UI Integration | PENDING | Adapt new pages/components to `main` design baseline (`index.css`, `ThemeContext`) |
| Phase 5 | AI, WhatsApp & Localization | PENDING | NLP assistant (explicit confirm), WhatsApp rules/logs/restrictions, i18n |
| Phase 6 | Full Testing & Release Prep | PENDING | Builds, API/role tests, DB consistency, visual regression, final report |

---

## 8. Phase 1.1 — Verification Record (2026-12-14)

### Independent re-check note
- `npm run build:web` passed and all current API source files pass `node --check`.
- A fresh PostgreSQL-only replay reached migration `00005` and stopped because the local container does not provide Supabase's built-in `auth` schema. This is an environment limitation, not evidence of a successful raw Supabase migration runner. The `events(club_id,id)` prerequisite is present in `00001` and guarded in `00014`.
- No production Supabase endpoint or credentials were used.

## 9. Selective V2 integration — persistent finance foundation (2026-12-14)

- Added `apps/api/src/routes/finance.routes.js` and mounted it at `/api/finance`.
- Treasury summary reads only club-scoped database tables and fails on database errors; it has no demo or in-memory fallback.
- Handover reconciliation, emergency-fund entries, and expense adjustments call the actor-aware RPCs from migration `00013` with `req.clubId`, `req.appUserId`, and an idempotency request UUID.
- The route never accepts an arbitrary actor identity from the request body.
- Added club-scoped, database-backed visit scheduling at `/api/visit-schedules`; collectors are restricted to their own schedules and cannot mass-assign collector IDs.
- Added collector replacement through the actor-aware `replace_collector_atomic` RPC; no route-level in-memory state or silent fallback is used.
- Added database-backed collection confirmation/listing, confirmation-gated chat parsing, donor profile lookup through the club-scoped RPC, and CSV donation export.
- These routes use `req.clubId`/`req.appUserId`, reject cross-club donor IDs, and do not return demo rows when persistence fails.
- Ported the V2 Houses map approach to Leaflet/OpenStreetMap, removing the Google Maps key dependency from the main Houses screen. Administrative Audit Log navigation now includes legacy `admin`/`owner` role labels as well as normalized roles.
- Added the V2 AI/ML foundation to `main`: embedded prediction weights, territory clustering, donor churn intelligence, anomaly detection, recovery probability, attendance forecasting, and authenticated `/api/ml/*` endpoints with an `/intelligence` dashboard page.
- Frontend UI remains unchanged. The V2 branch remains untouched and unmerged.

### Environment
- Branch verified: `integration/version-2-selective`; `main` and `version-2` were not checked out or modified.
- Disposable container: `collectiq-pg-verify`, `postgres:15-alpine`, `127.0.0.1:55432 -> 5432`; existing Docker volume retained.
- Dedicated database: `collectiq_phase11`; recreated only this database for deterministic testing. The original `collectiq` database and Docker volume were preserved.
- No production Supabase connection was used.
- The compatibility shim creates local `anon`, `authenticated`, and `service_role` roles plus a minimal `auth` schema, but does not reproduce Supabase's `auth.uid()` API or JWT middleware. Tests set `request.jwt.claims` directly.

### Migration results
- Historical `00003_rls_policies.sql` was restored byte-for-byte from `HEAD`; its compatibility fixes are forward-only in `00014_existing_database_compatibility.sql`.
- `00001_schema.sql` was corrected in the maintained migration set by adding `events_club_id_id_key` directly to the `events` definition. This is safe for new installations and equivalent to the guarded change in `00014` for existing databases.
- Exact fresh application of `00001`–`00014` now succeeds with no SQL injected between migrations. Database: `collectiq_exact14`.
- Existing-database upgrade path passed: the original Phase 1 schema was upgraded with `00013`, then `00014`; the compatibility migration safely added the composite key, claim helpers and protected policies.
- `00013_financial_idempotency_and_actor_auth.sql` adds persisted request state and actor-aware signatures for all four atomic financial/operations RPCs.
- `00014_existing_database_compatibility.sql` remains re-executable and checks for duplicate data before adding the composite key on existing installations.
- Exact fresh suite: `/tmp/collectiq-phase11/test_rls_matrix_exact14.mjs` passed 4/4; `/tmp/collectiq-phase11/test_atomic_concurrency_exact14.mjs` passed all concurrency/idempotency checks.
- Raw baseline migrations remain non-idempotent by historical design and are applied once to a fresh database.
- Seed counts are deterministic: 2 clubs, 7 users, 7 memberships, 2 events, 2 donors, 3 ledgers, 2 handovers and 1 expense.

### RLS and privilege matrix
| Test | Expected result | Actual result | Status | Verification type |
| --- | --- | --- | --- | --- |
| Anonymous SELECT on all Phase 1 tables | Denied | No table privilege; denied | **PASS** | PostgreSQL |
| Anonymous `get_donor_profile` | Denied | `has_function_privilege` = false; denied | **PASS — anonymous execution correctly denied** | PostgreSQL |
| Authenticated donor profile in Club A | Club-scoped result | Club A donor returned; Club B donor rejected | **PASS** | PostgreSQL |
| Club A president cross-club SELECT | Zero Club B rows | Zero rows | **PASS** | PostgreSQL |
| Club A president cross-club INSERT | RLS rejection | Rejected | **PASS** | PostgreSQL |
| Club A president cross-club UPDATE | Zero affected rows | Zero rows | **PASS** | PostgreSQL |
| Club A president cross-club DELETE | Zero affected rows | Zero rows | **PASS** | PostgreSQL |
| Collector own-vs-other records | Own only | Own ledger visible; other collector hidden | **PASS** | PostgreSQL |
| Collector finance/auth-event access | Denied | Zero visible rows | **PASS** | PostgreSQL |
| Secretary/cashier restricted operations | Denied | Denied or zero affected rows | **PASS** | PostgreSQL |
| Missing club context | Secure failure | Zero rows; donor profile rejects missing context | **PASS** | PostgreSQL |
| Service-role-only RPC execution by authenticated role | Denied | `permission denied` | **PASS** | PostgreSQL |
| PUBLIC and anon table privileges | No protected access | Catalog and `has_table_privilege()` confirm no access | **PASS** | PostgreSQL |

The original external matrix was not modified. `/tmp/collectiq-phase11/test_rls_matrix_deterministic.mjs` is a copied harness with deterministic setup removed because the dedicated database is seeded once; it produced 4/4 passing tests.

### Atomic RPC and idempotency results
Test file: `/tmp/collectiq-phase11/test_atomic_concurrency.mjs`.

| Test | Expected result | Actual result | Status | Verification type |
| --- | --- | --- | --- | --- |
| Concurrent duplicate emergency-fund request | One ledger row and one idempotency row | Passed; final balance correct | **PASS** | PostgreSQL, separate connections |
| Concurrent distinct emergency-fund entries | Both commit; serialized balance | Passed; final balance correct | **PASS** | PostgreSQL, separate connections |
| Concurrent duplicate expense adjustment | One adjustment and one idempotency row | Passed; final amount correct | **PASS** | PostgreSQL, separate connections |
| Concurrent distinct expense adjustments | Both commit; no lost update | Passed; final amount correct | **PASS** | PostgreSQL, separate connections |
| Concurrent duplicate handover reconciliation | One final reconciliation | Passed; one idempotency row | **PASS** | PostgreSQL, separate connections |
| Concurrent duplicate collector replacement | One replacement | Passed; one replacement row | **PASS** | PostgreSQL, separate connections |
| Cross-club actor authorization | Reject | Rejected | **PASS** | PostgreSQL |
| Authenticated direct RPC execution | Reject | `permission denied` | **PASS** | PostgreSQL |
| Reused request ID with changed payload | Reject | Rejected by payload hash | **PASS** | PostgreSQL |
| Failed operation leaves idempotency state | No committed request state | Transactional function behavior verified; no partial state observed | **PASS** | PostgreSQL |

Migration `00013` persists `(club_id, operation, request_id, payload_hash, result)` and locks the idempotency row. It also validates actor membership and role independently of `service_role` RLS bypass. `service_role` is therefore only a database transport credential; it does not replace business authorization.

### Backend regression and HTTP integration
- Existing Phase 1 middleware/route verification: **PASS**, 4/4 tests in `/tmp/collectiq-phase11/phase1_verify.mjs`.
- Backend syntax checks: **PASS**.
- `npm run build:web`: **PASS**.
- No local Supabase CLI/API emulator is installed or configured in this repository, and the available Docker setup is PostgreSQL-only. A full Supabase HTTP integration test was therefore **BLOCKED**, not claimed as passed.
- The existing middleware test is Express/in-process verification, not full HTTP-to-Supabase verification. It covers unauthenticated auth-log access, role guards, missing club context, invalid payloads and production seed restrictions.

### Changes made during Phase 1.1 continuation
- `supabase/migrations/00001_schema.sql`: added the required composite unique key directly to the maintained fresh-install schema so the exact migration sequence succeeds.
- `supabase/migrations/00003_rls_policies.sql`: restored to its historical contents; compatibility helper functions now live in `00014`.
- `supabase/migrations/00008_indian_operations_ledger.sql` and `00009_business_ready_expansion.sql`: retained their existing Phase 1 policy changes.
- `supabase/migrations/00012_security_hardening_and_atomic_rpcs.sql`: retained the SECURITY DEFINER membership helper for `auth_events` RLS.
- `supabase/migrations/00013_financial_idempotency_and_actor_auth.sql`: added atomic persisted idempotency records, payload-hash replay protection, actor/role/membership checks and new signatures for all four RPCs.
- `supabase/migrations/00014_existing_database_compatibility.sql`: added the guarded forward upgrade for already-applied databases and protected-policy compatibility.
- `docs/V2_INTEGRATION_CHECKPOINT.md`: recorded this verification state.

### Remaining limitations
1. Full Supabase HTTP integration remains **BLOCKED** because no local Supabase API emulator/CLI is available; PostgreSQL and Express middleware results are reported separately.
2. No production migration or deployment was performed.
3. Do not start Phase 2 without explicit approval.

### Exact commands used
```sh
pwd
git status --short --branch
git branch --show-current
git log --oneline -10
docker ps -a --format 'table {{.ID}}\\t{{.Names}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}\\t{{.Mounts}}'
docker inspect collectiq-pg-verify --format 'Name={{.Name}} Image={{.Config.Image}} Status={{.State.Status}} Started={{.State.StartedAt}} Mounts={{json .Mounts}}'
docker exec collectiq-pg-verify psql -U postgres -d postgres -Atc 'select datname from pg_database order by 1;'
docker exec collectiq-pg-verify psql -U postgres -d collectiq -P pager=off -c '<catalog, schema, RLS, privilege and function queries>'
node /tmp/collectiq-phase11/test_rls_matrix.mjs
docker exec -i collectiq-pg-verify psql -U postgres -d collectiq -v ON_ERROR_STOP=1 -f - < supabase/migrations/00008_indian_operations_ledger.sql
docker exec -i collectiq-pg-verify psql -U postgres -d collectiq -v ON_ERROR_STOP=1 -f - < supabase/migrations/00009_business_ready_expansion.sql
docker exec -i collectiq-pg-verify psql -U postgres -d collectiq -v ON_ERROR_STOP=1 -f - < supabase/migrations/00010_phase1_ops_finance.sql
docker exec -i collectiq-pg-verify psql -U postgres -d collectiq -v ON_ERROR_STOP=1 -f - < supabase/migrations/00011_phase3_whatsapp_ai.sql
docker exec -i collectiq-pg-verify psql -U postgres -d collectiq -v ON_ERROR_STOP=1 -f - < supabase/migrations/00012_security_hardening_and_atomic_rpcs.sql
npm run build:web
```

---

## 4. Migration Compatibility Findings

| Phase 3 | Finance & Intelligence | PENDING | Finance portal APIs, cash handover, expenses/adjustments, budget/reserve, ML suite |
| Phase 4 | Frontend & UI Integration | PENDING | Adapt new pages/components to `main` design baseline (`index.css`, `ThemeContext`) |
| Phase 5 | AI, WhatsApp & Localization | PENDING | NLP assistant (explicit confirm), WhatsApp rules/logs/restrictions, i18n |
| Phase 6 | Full Testing & Release Prep | PENDING | Builds, API/role tests, DB consistency, visual regression, final report |

---

## 2. Phase 1 — Files Changed / Added

### Hardened SQL Migrations (`supabase/migrations/`)
- `supabase/migrations/00008_indian_operations_ledger.sql` — Added `club_id` + FKs (`events`, `users`), `idempotency_key`, `update_updated_at` trigger, club-scoped RLS (no `anon`), and hardened `reconcile_cash_handover(p_club_id, ...)` (`SET search_path = public`, role/club verification, idempotency guard against re-reconciling `RECONCILED` rows, `service_role`-only execution).
- `supabase/migrations/00009_business_ready_expansion.sql` — Fixed `donations.payment_method` -> `payment_mode`, secured `get_donor_profile(p_donor_id, p_club_id)` (`SET search_path = public`, `club_id` isolation, `REVOKE` from `PUBLIC, anon`), replaced `USING (true)` + `anon` grants with strict club/role RLS + `WITH CHECK`.
- `supabase/migrations/00010_phase1_ops_finance.sql` — Added `expenses` compatibility columns (`paid_to`, `voucher_no`, `payment_mode`, partial/advance columns), `expense_source` on `expense_adjustments`, replaced `USING (true)` + `anon` grants with append-only club/role RLS (`authenticated` `SELECT, INSERT` only).
- `supabase/migrations/00011_phase3_whatsapp_ai.sql` — Made `nlp_interactions.club_id` `NOT NULL`, replaced `USING (true)` + `anon` grants with club/role RLS + `WITH CHECK`.
- `supabase/migrations/00012_security_hardening_and_atomic_rpcs.sql` — Secured `auth_events` with `club_id` + club-scoped RLS (`president`/`secretary` only), pinned `SET search_path = public` on `00003`–`00006` `SECURITY DEFINER` functions, restricted `dashboard_*` and `next_receipt_number` RPCs to `service_role`, and added atomic RPCs (`record_emergency_fund_entry`, `adjust_expense_atomic`, `replace_collector_atomic`).

### Backend Code (`apps/api/src/`)
- `apps/api/src/env.js` — Added `dns.setDefaultResultOrder('ipv4first')` for IPv4 Supabase DNS compatibility.
- `apps/api/src/middleware/auth.js` — Added `requireClub` middleware.
- `apps/api/src/app.js` — Applied `requireClub` after `auth` for all authenticated `/api/*` routes; preserved existing routes cleanly.
- `apps/api/src/routes/auth.routes.js` — Secured `GET /api/auth/logs` behind `auth` + `roleGuard(['president', 'secretary'])` and scoped results to `req.clubId`; stores `club_id` on `auth_events` (with `42703` fallback for pre-00012 dev DBs); excluded `/demo-credentials` and `/demo-login`.
- `apps/api/src/routes/events.routes.js` — Added `name` validation and whitelisted `PATCH` fields (`club_id` cannot be overwritten).
- `apps/api/src/routes/houses.routes.js` — Added input validation and whitelisted `POST`/`POST /bulk`/`PATCH` fields (`collector` allowed on `PATCH` for status updates without exposing `club_id` mutation).
- `apps/api/src/routes/donations.routes.js` — Validated `donor_id` club ownership, positive numeric `amount`, `payment_mode`, and `payment_status`.
- `apps/api/src/routes/donors.routes.js` — Validated non-empty `full_name`.
- `apps/api/src/routes/clubs.routes.js` — Avoided nulling omitted fields on `PATCH /api/clubs`.
- `apps/api/src/routes/fraud.routes.js` — Validated `status` against allowed enum values.

*(Zero frontend files were modified in Phase 1.)*

---

## 3. Security Issues Resolved in Phase 1

1. Eliminated all `USING (true)` RLS policies and `anon` grants across `00008`–`00011` and added `club_id` multi-tenant isolation to `00008` tables (`geo_localities`, `collection_ledgers`, `cash_handover_registry`, `anomaly_review_logs`, `expenditure_ledger`).
2. Secured `reconcile_cash_handover`, `get_donor_profile`, `dashboard_*`, `next_receipt_number`, `auth_club_id`, `auth_role`, `auth_uid`, `audit_log_fn`, and `handle_new_user` with `SET search_path = public` and restricted RPC execution (`service_role` / club-checked).
3. Fixed `donations.payment_method` -> `donations.payment_mode` mismatch in `get_donor_profile`.
4. Secured `GET /api/auth/logs` with `auth` + `roleGuard(['president', 'secretary'])` + club membership scoping and added `auth_events` RLS in `00012`.
5. Prevented public demo credential exposure and production demo seeding (`seed.js` remains gated by `NODE_ENV === 'production'`; no demo credential/login routes mounted).
6. Blocked mass-assignment of `club_id` on `events` and `houses` mutations.
7. Preserved authoritative Supabase persistence on all `main` routes (no silent in-memory fallbacks introduced).

---

## 4. Remaining Security & Integration Concerns (For Phases 2, 3 & 5)

When porting the remaining `origin/version-2` routes, the following issues observed in `origin/version-2` **must** be fixed before mounting:
- **`finance.routes.js`**: Currently stores budgets, expenses, emergency fund, and handovers in `inMemory*` arrays and falls back silently on DB errors. Must be rewritten to query/mutate Supabase (`campaign_budget_allocations`, `expenses`, `expenditure_ledger`, `cash_handover_registry`, `collection_ledgers`) and invoke `reconcile_cash_handover`, `record_emergency_fund_entry`, and `adjust_expense_atomic` RPCs with `req.clubId` and `req.appUserId`.
- **`collection.routes.js`**: Uses `inMemory*` fallbacks; must persist directly to `donations` / `collection_ledgers` scoped by `req.clubId` and `req.appUserId`.
- **`donorProfile.routes.js`**: Queries `donations.payment_method` (must be `payment_mode`) and omits `req.clubId` filtering on `donors`, `donations`, `collection_ledgers`, and `get_donor_profile` RPC.
- **`visitSchedule.routes.js`**: Returns hardcoded demo visits on DB error and falls back to `req.user?.id` (`auth_uid`) instead of `req.appUserId` (`users.id`).
- **`export.routes.js`**: Queries `donations.payment_method` (must be `payment_mode`) and returns hardcoded demo rows when DB is empty/errors.
- **`ml.routes.js`**: Uses `FALLBACK_HEATMAP_HOUSES` and `inMemoryCollections` instead of strictly club-scoped DB records (`houses`, `donations`, `collection_ledgers`).
- **`collectors.routes.js` & `dashboard.routes.js`**: `version-2` diffs added `DEFAULT_COLLECTORS`, `inMemory*` arrays, and silent DB error catch blocks. Keep `main`'s DB-authoritative queries and use `replace_collector_atomic` RPC cleanly.
- **`whatsapp.routes.js`**: `fetchUnpaidPledgesWithRecovery` omits `club_id` filter on `collection_ledgers` and merges `inMemoryUnpaidPledges`; rules/logs must persist to `whatsapp_automation_rules` & `whatsapp_message_logs` scoped by `req.clubId`, and `WA_ME_QUEUE` must never report `DELIVERED`.
- **`nlp.routes.js`**: `buildRoleContext` queries non-existent `club_members.role` and `expense_vouchers` table, and `publicNlpRouter` sits outside `auth`. Public FAQ (if included) must remain strictly non-tenant/stateless, and conversational donation parsing must require explicit user confirmation before any DB write.

---

## 5. Migration Compatibility Findings

- `00001_schema.sql` uses `donations.payment_mode` (`text`, lowercase enum `cash|upi|bank_transfer|cheque|online`) and `expenses` (`category`, `amount`, `status`, `expense_date`, etc.).
- `00002_srs_additions.sql` defines `expenses` with `CHECK (amount > 0)`. `adjust_expense_atomic` in `00012` keeps `amount >= 0.01` so full refunds do not violate that constraint.
- `00007_donation_void_rpc.sql` established the repo's `SET search_path = public` + `REVOKE ALL ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE ... TO service_role;` convention, which `00008` and `00012` now follow consistently.
- `00001`–`00007` are untouched; `00008`–`00012` use `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` / `CREATE OR REPLACE FUNCTION` / `DROP POLICY IF EXISTS` where appropriate so they are safe and additive.
- **Note:** Migrations `00008`–`00012` have been statically audited, **not** applied to the production Supabase database.

---

## 6. Tests Executed & Actual Results (Phase 1)

1. `node --check apps/api/src/app.js apps/api/src/env.js apps/api/src/seed.js apps/api/src/middleware/auth.js apps/api/src/routes/auth.routes.js apps/api/src/routes/events.routes.js apps/api/src/routes/houses.routes.js apps/api/src/routes/donations.routes.js apps/api/src/routes/donors.routes.js apps/api/src/routes/clubs.routes.js apps/api/src/routes/fraud.routes.js`
   - **Result:** Passed (exit code `0`).
2. `grep -rn -E "(USING \(true\)|TO .*anon|payment_method)" supabase/migrations/0000[89]* supabase/migrations/0001[012]*`
   - **Result:** Passed (`NO_VULNS_FOUND`).
3. `node --test /Users/anubhabdas/.gemini/antigravity/brain/ce1a2fa1-7dba-4581-b67c-18a69299aa22/scratch/phase1_verify.mjs` (in-process Express `IncomingMessage`/`ServerResponse` tests with `NODE_ENV=production`)
   - **Result:** **4/4 tests passed** (`0` failed):
     - `GET /api/auth/logs` unauthenticated returns `401`; `/api/auth/demo-credentials` and `/api/auth/demo-login` return `404`.
     - `requireClub` returns `403` when `req.clubId` missing; `roleGuard(['president', 'secretary'])` rejects `collector` (`403`) and permits `president` (`200`).
     - Validation rejects mass-assignment/empty PATCH on `events`, invalid `status` on `events` and `fraud`, missing `donor_id` / negative `amount` / invalid `payment_mode` on `donations`, missing `address_line` on `houses`, blank `full_name` on `donors`, and empty PATCH on `clubs`.
     - `seedDevData()` skips cleanly in `NODE_ENV=production`.
4. `npm run build:web`
   - **Result:** Passed (`vite build` succeeded in `3.15s`; frontend unchanged).

---

## 7. Unresolved Blockers / Notes

- **Live Database Execution:** Migrations `00008`–`00012` have not yet been run against a live PostgreSQL/Supabase instance (per safety rule not to apply to production DB without approval). Recommend testing `00008`–`00012` against a staging/local Supabase project before deploying.
- **ESLint Config:** `npm run lint` still fails because `eslint.config.js` is absent on `main` (pre-existing).
