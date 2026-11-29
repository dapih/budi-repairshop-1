# Technical Troubleshooting, FAQ & Architectural Limitations

This guide diagnoses build, test, and runtime failures using Symptom, Cause, and Fix steps, answers recurring developer and Artificial Intelligence (AI) agent questions, and documents every code-verified architectural boundary in the current prototype.

## Technical Troubleshooting

Match the error message or runtime symptom below to apply the verified fix.

### PowerShell blocks `npm` or `npx` or fails on `&` in workspace paths

- **Symptom**: Running `npm run dev` or `npx vitest` in Windows PowerShell prints a script execution policy error (`cannot be loaded because running scripts is disabled`) or truncates the command at an `&` character in the directory path.
- **Cause**: PowerShell resolves `npm` and `npx` to `.ps1` wrapper scripts that fail under restricted execution policies or paths containing shell metacharacters.
- **Fix**:
  1. Quote any directory path containing `&` when changing directories in PowerShell (for example, `cd 'C:\path\with&char\prototype'`).
  2. Invoke `npm.cmd` and `npx.cmd` instead of `npm` and `npx` (for example, `npm.cmd run dev`, `npm.cmd run typecheck`, `npm.cmd test -- --run`).
  3. Run commands from inside the `prototype/` directory so `package.json` scripts call `node ./node_modules/...` directly.

### Missing `sql-wasm.wasm` or browser 404 on `sql-wasm.wasm`

- **Symptom**: `copy-wasm.mjs` exits with `Missing sql-wasm.wasm at .../node_modules/sql.js/dist/sql-wasm.wasm`, Vitest throws `ENOENT` reading `public/sql-wasm.wasm`, or the browser shows `SQLite WASM: error` with a 404 network request for `sql-wasm.wasm`.
- **Cause**: Dependencies were not installed, `copy:wasm` did not run before Vitest, or a GitHub Pages build ran `build` instead of `build:pages` (without `--base=/budi-repairshop-1/`), causing `import.meta.env.BASE_URL` to look at domain root instead of `/budi-repairshop-1/sql-wasm.wasm`.
- **Fix**:
  1. Run `npm.cmd install` inside `prototype/`.
  2. Run `npm.cmd run copy:wasm` to regenerate `prototype/public/sql-wasm.wasm`.
  3. For GitHub Pages deployments, run `npm.cmd run build:pages` (which already passes `--base=/budi-repairshop-1/` to Vite). To match CI parity verbatim, run `$env:GITHUB_PAGES='true'; npm.cmd run build:pages` in Windows PowerShell or `GITHUB_PAGES='true' npm run build:pages` in macOS/Linux shells so `dist/sql-wasm.wasm` resolves under `/budi-repairshop-1/`.

### Imported `.sqlite` file fails validation or shows empty new tables

- **Symptom**: Uploading a file in **Admin & Shop Settings** -> **System Diagnostics** (Superadmin-only tab) returns an error (such as `Invalid SQLite file` or `no such table: tickets`), or importing an older 24-table `.sqlite` backup leaves `stock_reservations`, `notification_outbox`, and `offline_sync_queue` at `0` rows.
- **Cause**: `importDatabaseBytes()` validates every uploaded binary with `SELECT COUNT(*) FROM tickets;`, rejecting non-SQLite files or schemas missing the `tickets` table. For valid legacy 24-table snapshots exported before `v1.1.0`, `importDatabaseBytes()` automatically applies `SQLITE_DDL` (`CREATE TABLE IF NOT EXISTS`) and `ensureOptionalColumns()`, persists the upgraded database to IndexedDB, and `importSqlite()` calls `readStateFromSqlite()` to hydrate all 27 tables into live React state and `localStorage` while clamping `branchId`/`selectedTicketId` and preserving your active login session.
- **Fix**:
  1. Confirm the uploaded file is a valid `.sqlite` binary exported via **Export .sqlite** (or a compatible Budi Repair Shop SQLite snapshot containing `tickets`).
  2. When importing a legacy 24-table snapshot, no manual SQL migration is required: all existing tables hydrate into live React state and persist across reloads while the three newer tables initialize empty.
  3. To discard an imported snapshot and restore the seeded dataset, click **Reset Demo DB** and confirm in the dialog.

### Read-only guard error in SQLite Inspector

- **Symptom**: Running a query in **Admin & Shop Settings** -> **System Diagnostics** (SQLite Inspector) returns `Read-only guard: only SELECT, WITH, PRAGMA, and EXPLAIN statements are permitted.`
- **Cause**: `runReadOnlyQuery()` in `prototype/src/db/sqliteEngine.ts` enforces two checks: the trimmed query must start with `SELECT`, `WITH`, `PRAGMA`, or `EXPLAIN`, and it must not match the forbidden Data Definition Language (DDL) / Data Manipulation Language (DML) regex `/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|VACUUM)\b/i` anywhere in the string.
- **Fix**:
  1. Rewrite the statement as a read-only `SELECT`, `WITH`, `PRAGMA`, or `EXPLAIN` query.
  2. Avoid using blocked keywords (such as `UPDATE` or `DELETE`) even inside comments or string literals in the SQL box.
  3. Perform all data mutations through the app's audited store actions and module forms.

### `moduleLoader.test.ts` fails after adding a module

- **Symptom**: `prototype/src/modules/moduleLoader.test.ts` fails on module length, ordered ID equality, or `expect(Object.keys(ICON_MAP)).toContain(mod.iconName)`.
- **Cause**: A new `*Module.tsx` file was auto-discovered by `import.meta.glob`, but either its `iconName` is missing from `ICON_MAP` in `App.tsx`, its `order` collides with an existing module, or `moduleLoader.test.ts` still asserts the previous 10-module list.
- **Fix**:
  1. Verify your `moduleDescriptor.order` is unique and `moduleDescriptor.iconName` matches an exact key in `ICON_MAP` inside `prototype/src/App.tsx`.
  2. Update the expected module count and ordered `id` array in `prototype/src/modules/moduleLoader.test.ts`.
  3. Re-run `npm.cmd test -- --run src/modules/moduleLoader.test.ts`.

### Vitest WASM or IndexedDB quirks in `jsdom`

- **Symptom**: A custom test times out waiting for `initSqliteDb()` or expects IndexedDB bytes to persist across tests in `jsdom`.
- **Cause**: `jsdom` lacks native IndexedDB (so `readIdbBytes()` and `writeIdbBytes()` gracefully no-op when `indexedDB` is `undefined`), and `sql.js` WASM initialization can take several seconds on cold runs.
- **Fix**:
  1. Keep `testTimeout: 15000` in `prototype/vite.config.ts` and confirm `prototype/public/sql-wasm.wasm` exists before running Vitest.
  2. Call `clearSqliteMemoryForTests()` in `beforeEach` inside SQLite tests so each test starts with a clean WASM instance.
  3. Remove `STORAGE_KEY` (`budi-repair-prototype-v1`) from `window.localStorage` in `beforeEach` inside store and UI tests.

### Stale demo state in browser after schema or seed upgrades

- **Symptom**: Newly seeded tickets, users, or policy fields do not appear in your browser after pulling new commits.
- **Cause**: `loadInitialState()` hydrates from `localStorage` (`budi-repair-prototype-v1`), and `initSqliteDb()` reloads existing binary bytes from IndexedDB (`budi-repair-sqlite-v2`) when present.
- **Fix**:
  1. Sign in as `owner` or `superadmin`, open **Demo Tools** in the topbar (or **Admin & Shop Settings** -> **System Diagnostics** as `superadmin`), click **Reset Demo DB**, and confirm in the dialog.
  2. If the UI cannot boot because of incompatible old JSON, open browser DevTools -> **Application** -> **Storage**, delete `localStorage` key `budi-repair-prototype-v1` and IndexedDB database `budi-repair-sqlite-v2`, then reload.

## Technical & AI-Agent FAQ

These eight answers address recurring architectural questions raised by developers and coding agents.

### Why use both `localStorage` and IndexedDB WASM SQLite?

`localStorage` hydrates `ShopProvider` synchronously on the first React render with zero loading flash, while `sql.js` + IndexedDB provides a genuine 27-table relational SQLite engine for Superadmin SQL queries, bi-directional `.sqlite` export/import snapshots, and schema validation without needing a server.

### Why does `SQLITE_DDL` set `PRAGMA foreign_keys = OFF;`?

`writePayloadIntoDb()` clears and repopulates all 27 tables inside one atomic transaction (`BEGIN TRANSACTION` .. `COMMIT`) in `SQLITE_TABLE_NAMES` order. Keeping `PRAGMA foreign_keys = OFF;` prevents delete-order constraint errors during full-replace sync while `shopStore.tsx` and TypeScript enforce relational integrity in application code.

### How would you migrate this prototype to a production backend (`node:sqlite` or PostgreSQL)?

Keep `src/types/domain.ts`, `src/db/schema.ts`, and `src/auth/rbac.ts` as the shared domain contract. Replace `ShopProvider`'s `localStorage` + `syncStateToSqlite()` calls with typed REST or RPC API clients backed by server-side `node:sqlite` or PostgreSQL, move password hashing from client-side SHA-256 to server-side Argon2id/scrypt and session tokens to `HttpOnly` cookies, and enforce RBAC and audit hashing exclusively on the server.

### Why do `.scratch/prototype/issues/00`–`10` differ slightly from the v2 codebase?

The initial 11 ticket files in `.scratch/prototype/issues/` defined the v1 prototype build (commits `2a71b5e`–`4379915`). Commit `3ba1950` expanded the app to mobile-first 9-actor authentication, 24-table WASM SQLite, `FormSheet` CRUD dialogs, and 6 `ApprovalKind` values (5 internal staff approval workflows—`purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, and `kb_claim`—plus customer `quotation` approval), and the `v1.1.0` remediation expanded the schema to 27 tables with bi-directional `.sqlite` hydration and FIPS 180-4 SHA-256 hashing. Treat [`docs/prototype-spec.md`](../prototype-spec.md), [`docs/technical/specifications-and-data-model.md`](./specifications-and-data-model.md), and live code in `prototype/src/` as the source of truth.

### How does `CustomerPortalShell` routing work?

When `effectiveRole === 'customer_portal'` (either by signing in as `customer_dimas` or using Superadmin View-As), `App.tsx` removes any `?module=` query parameter, sets `window.location.hash` to `#/portal`, and renders `<CustomerPortalShell />` directly, completely bypassing the shop topbar, sidebar, bottom tab bar, and SQLite status indicators. Customer accounts with `linkedCustomerId` set (such as `USR-CUST` -> `CUST-003`) see strictly their own linked non-archived tickets, whereas Superadmin View-As `customer_portal` (`linkedCustomerId` unset) can preview all non-archived tickets; switching tickets resets local quote selection, signature, rejection, and WhatsApp form state via `useEffect`.

### Why does `npm.cmd run build` differ from `npm.cmd run build:pages`?

`build` compiles with relative `./` asset paths for generic static servers or `npm.cmd run preview`. `build:pages` passes `--base=/budi-repairshop-1/` so asset links and `sql-wasm.wasm` resolve properly on GitHub Pages under the repository subpath.

### Can a module test run without starting Vite?

Yes. Vitest loads `vite.config.ts` directly, resolves `import.meta.glob` in `moduleLoader.ts`, and loads `public/sql-wasm.wasm` via `node:fs`. Run any single suite with `npm.cmd test -- --run src/modules/qa/QaModule.test.tsx`.

### How do I verify audit-chain integrity programmatically?

Call `verifyAuditChain()` from `useShopStore()`. It starts from `GENESIS-BUDI-REPAIR-2026`, checks every entry's `prevHash` link, recomputes `computeAuditHash()`, and returns `{ valid, checkedCount, brokenIndex }`.

## Code-Verified Architectural Limitations & Tech Debt Registry

This registry lists the four remaining intentional static-prototype boundaries after the `v1.1.0` remediation resolved earlier quirks (32-bit FNV/imul hashing, one-way `.sqlite` import, omitted SQLite tables, unfiltered customer portal scope/sticky state, inconsistent v1 `effectiveRole` audit logging, and English-only modal/portal controls).

1. **Client-side demo authentication and shared seed password**: Although `hashPasswordSync()` (`src/auth/rbac.ts`) and `computeAuditHash()` (`src/data/seedData.ts`) now compute genuine FIPS 180-4 SHA-256 digests (`sha256-<64-hex>`) via `src/utils/sha256.ts`, authentication still executes in the browser against `localStorage` session state and a shared demo password (`budi123`). Replace client-side auth with server-side Argon2id/scrypt hashing and `HttpOnly` session cookies before production use.
2. **Per-browser IndexedDB persistence without multi-device sync**: All 27 WASM SQLite tables persist locally inside each browser's IndexedDB (`budi-repair-sqlite-v2`) and `localStorage` (`budi-repair-prototype-v1`). State does not sync across separate physical devices without a backend API (`node:sqlite` or PostgreSQL), though staff can transfer snapshots manually using bi-directional **Export .sqlite** and **Import .sqlite**.
3. **`PRAGMA foreign_keys = OFF;` during full-replace sync**: `writePayloadIntoDb()` clears and re-inserts all 27 tables inside one atomic transaction with SQLite foreign-key checks disabled, relying on TypeScript contracts and `shopStore.tsx` actions to enforce referential integrity.
4. **Client-simulated external integrations**: GSMA/Kemenperin International Mobile Equipment Identity (IMEI) checks (flags IMEIs ending in `0`), Quick Response Code Indonesian Standard (QRIS) / Midtrans checkout, WhatsApp/SMS/Email outbox delivery, `panic-full` / `adb` log parsing, Progressive Web App (PWA) offline sync conflict detection (`idx === 0` with `"reserve"` in the label), and Multimodal Scraper AI ingestion remain deterministic client-side simulations with zero live network calls.
