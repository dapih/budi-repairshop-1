# Prototype Quirks & Remediation Log

Dated engineering record of prototype quirks surfaced during deep codebase research at `dapih/budi-repairshop-1@40f0a32` (2026-11-29).

## Quirks Discovered at `dapih/budi-repairshop-1@40f0a32` (2026-11-29)

1. **Non-cryptographic 32-bit FNV/imul hashing**: `hashPasswordSync()` (`prototype/src/auth/rbac.ts`) and `computeAuditHash()` (`prototype/src/data/seedData.ts`) used synchronous 32-bit `Math.imul` hashes rather than real SHA-256.
2. **One-way SQLite sync & `.sqlite` import overwrite**: `importSqlite()` (`prototype/src/store/shopStore.tsx`) updated SQLite/IndexedDB without rehydrating React state, so the next UI mutation overwrote imported rows after the 120ms debounce.
3. **Three `localStorage`-only arrays**: `reservations`, `outbox`, and `offlineQueue` persisted in `localStorage` (`budi-repair-prototype-v1`) but were absent from the 24-table `SQLITE_DDL` schema (`prototype/src/db/schema.ts`).
4. **`CustomerPortalShell` unfiltered ticket list & sticky local state**: `prototype/src/components/CustomerPortalShell.tsx` displayed all non-archived tickets regardless of `currentUser.linkedCustomerId` and did not reset `selectedOptId`/`signature` on ticket switches.
5. **Audit `actorRole` inconsistency during View-As**: Older v1 mutations in `prototype/src/store/shopStore.tsx` passed `prev.role` instead of `effectiveRole` (`prev.impersonatedRole ?? prev.role`) to `appendAudit()`.
6. **Partial English-only secondary UI strings**: `prototype/src/components/UiPrimitives.tsx` modals (`FormSheet`, `ConfirmActionModal`, `ApprovalDecisionModal`) and several status/chat strings in `prototype/src/components/CustomerPortalShell.tsx` remained English-only when `lang === 'id'`.
7. **Intentional static-hosting simulation boundaries** (retained by design per [ADR-0001](../adr/0001-wasm-sqlite-for-github-pages.md)): Per-browser persistence without a remote backend server, client-side demo credentials (`budi123`), and deterministic client-side simulations for IMEI checks, QRIS/Midtrans, WhatsApp/SMS/Email delivery, crash log parsing, offline sync conflict demo, and AI scraper ingestion.

## User Approval for Remediation (2026-11-29)

- On 2026-11-29, the user instructed fixing all fixable quirks (#1–#6 above) while keeping intentional zero-backend static hosting boundaries (#7) clearly documented. _(Superseded below by completion record on 2026-11-29.)_

## Remediation Completed at `dapih/budi-repairshop-1@c42fb1b` (2026-11-29)

- **#1 Real synchronous FIPS 180-4 SHA-256**: On 2026-11-29, added `prototype/src/utils/sha256.ts` (`sha256Hex`) and wired it into `hashPasswordSync()` (`prototype/src/auth/rbac.ts`) and `computeAuditHash()` (`prototype/src/data/seedData.ts`), verified against NIST FIPS 180-4 test vectors. _(Supersedes quirk #1 from `40f0a32`.)_
- **#2 & #3 27-table SQLite schema + bi-directional `.sqlite` import hydration**: On 2026-11-29, added `stock_reservations`, `notification_outbox`, and `offline_sync_queue` to `prototype/src/db/schema.ts` (24 → 27 tables), added `flushStateToSqliteSync()` and `readStateFromSqlite()` with backward-compatible 24-table migration in `prototype/src/db/sqliteEngine.ts`, and wired `importSqlite()` in `prototype/src/store/shopStore.tsx` to hydrate live React state and `localStorage`. _(Supersedes quirks #2 and #3 from `40f0a32`.)_
- **#4 `CustomerPortalShell` scoping & local state reset**: On 2026-11-29, updated `prototype/src/components/CustomerPortalShell.tsx` to scope `portalTickets` by `currentUser.linkedCustomerId` when set (preserving full non-archived ticket visibility for Superadmin View-As) and reset `selectedOptId`, `signature`, decline controls, reply, and feedback on ticket switch via `useEffect`. _(Supersedes quirk #4 from `40f0a32`.)_
- **#5 Consistent `effectiveRole` audit logging**: On 2026-11-29, standardized every `appendAudit()` call in `prototype/src/store/shopStore.tsx` to use `getEffectiveActorRole(prev)` (`prev.impersonatedRole ?? prev.role`) and aligned `recordShiftCashUp` `cashierRole` with `effectiveRole`. _(Supersedes quirk #5 from `40f0a32`.)_
- **#6 Complete `EN / ID` localization**: On 2026-11-29, added `useSafeLang()` in `prototype/src/components/UiPrimitives.tsx` (`Modal`, `FormSheet`, `ConfirmActionModal`, `ApprovalDecisionModal`) and translated all remaining English-only strings in `prototype/src/components/CustomerPortalShell.tsx`. _(Supersedes quirk #6 from `40f0a32`.)_
- **Verification (2026-11-29)**: `npm.cmd run typecheck` exited `0`; `npm.cmd test -- --run` passed **14 test files / 88 tests** (up from 81); `$env:GITHUB_PAGES='true'; npm.cmd run build:pages` succeeded in `2.89s`.
- **Retained intentional boundaries**: Item #7 remains by design per [ADR-0001](../adr/0001-wasm-sqlite-for-github-pages.md) (client-side demo credentials `budi123`, per-browser IndexedDB without multi-device sync, `PRAGMA foreign_keys = OFF;` during full-replace sync, and client-simulated external integrations).
