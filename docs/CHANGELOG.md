# Release and Documentation Changelog

This changelog tracks both documentation bundle revisions and prototype software commits for Budi Repair Shop (`dapih/budi-repairshop-1`). Use it to verify which prototype capabilities, database schemas, and user guides match your current branch or the live GitHub Pages deployment at https://dapih.github.io/budi-repairshop-1/.

## Documentation Bundle Revision History

Documentation versions follow semantic versioning (`MAJOR.MINOR.PATCH`) and increment whenever you add pages, revise workflows, or sync guides after a prototype change.

| Doc Version | Date | Scope | Summary of Changes |
| --- | --- | --- | --- |
| `v1.1.0` | 2026-11-29 | Scoped staleness sweep (both tracks) | Synchronized [Documentation Hub](./README.md), [End-User Guidelines](./user-guide/README.md), [Technical Documentation](./technical/README.md), [Interactive Prototype Specification](./prototype-spec.md), and [ADR-0001](./adr/0001-wasm-sqlite-for-github-pages.md) after the `v1.1.0` prototype quirk remediation: 27 normalized SQLite tables, bi-directional `.sqlite` export/import hydration, FIPS 180-4 SHA-256 hashing (`src/utils/sha256.ts`), consistent `effectiveRole` audit logging, `CustomerPortalShell` `linkedCustomerId` scoping and ticket-switch reset, complete `EN` / `ID` modal and portal localization, and 88 passing tests across 14 Vitest suites. |
| `v1.0.0` | 2026-11-29 | Initial dual-audience bundle | Added the central [Documentation Hub](./README.md), complete 8-page [End-User Guidelines](./user-guide/README.md) across all 9 actor roles, complete 6-page [Technical Documentation](./technical/README.md) for developers and Artificial Intelligence (AI) agents, this changelog, and updated root `README.md` navigation links. |

## Prototype Release History

Every prototype milestone below maps directly to verified commits on the `dapih/budi-repairshop-1` repository history, ordered from newest to oldest.

### `c42fb1b` — 2026-11-29 — Prototype Quirk Remediation (`v1.1.0`)

This release resolves six code-verified prototype quirks across hashing, SQLite completeness, bi-directional snapshot hydration, impersonated audit logging, customer portal scoping, and bilingual UI coverage.

- User-facing change: **Import .sqlite** now hydrates all 27 tables directly into live application state and persists across subsequent actions and page reloads (with automatic legacy 24-table snapshot compatibility). Customer portal logins with `linkedCustomerId` (such as `USR-CUST` -> `CUST-003`) see only their own non-archived tickets, switching portal tickets resets quote and WhatsApp form fields cleanly, and all shared modals (`UiPrimitives.tsx`) and `CustomerPortalShell.tsx` controls translate between `EN` and `ID`.
- Technical change: Added pure-TypeScript synchronous FIPS 180-4 SHA-256 (`prototype/src/utils/sha256.ts`) powering `hashPasswordSync()` and `computeAuditHash()` (`sha256-<64-hex>`). Expanded `SQLITE_DDL` and `SQLITE_TABLE_NAMES` from 24 to 27 tables by adding `stock_reservations`, `notification_outbox`, and `offline_sync_queue`. Added `flushStateToSqliteSync()` before `exportSqlite()`, `readStateFromSqlite()` + `importSqlite()` state hydration with `ensureOptionalColumns()` legacy support, and unified `getEffectiveActorRole(prev)` across all v1 and v2 store mutations (including `recordShiftCashUp`). Verified with `tsc -b --noEmit` (0 errors), **14 Vitest suites / 88 passing tests**, and `build:pages`.

### `40f0a32` — 2026-11-29 — Two-Row Desktop Topbar Fix

This release resolves header crowding on desktop viewports so global controls never overlap branch and ticket selectors.

- User-facing change: Split the sticky desktop topbar into Row 1 (brand, role badge, pending **Approvals** pill, language toggle, **Reset Demo DB**, and **Sign Out**) and Row 2 (branch selector, active ticket selector, policy pill, and SQLite status).
- Technical change: Added `data-testid="topbar-primary"` and `data-testid="topbar-context"` in `prototype/src/App.tsx` with non-overlapping responsive flex wrapping.

### `0792427` — 2026-11-29 — Root README, ADRs 0001–0003, and Spec Sync

This release establishes the baseline repository documentation and architectural governance records.

- User-facing change: Added the root `README.md` with the 9-actor demo account directory (`budi123`), key capability summary, and local PowerShell (`npm.cmd`) startup commands.
- Technical change: Added [ADR 0001](./adr/0001-wasm-sqlite-for-github-pages.md), [ADR 0002](./adr/0002-nine-actor-rbac-and-four-eyes-approvals.md), and [ADR 0003](./adr/0003-auto-discovered-module-architecture.md), and synchronized [Interactive Prototype Specification](./prototype-spec.md) and [Domain Glossary](../GLOSSARY.md).

### `3ba1950` — 2026-11-29 — Mobile-First 9-Actor Auth, WASM SQLite, CRUD Forms, and GitHub Pages Deploy

This release upgrades the prototype to a full mobile-first multi-actor application backed by an in-browser SQLite engine and automated static deployment.

- User-facing change: Added standalone `LoginScreen` (`#/login`) with 9 1-click demo actor cards and 3 technician tier quick chips, standalone `CustomerPortalShell` (`#/portal`), Superadmin View-As role impersonation, responsive `FormSheet` bottom-sheet Create, Read, Update, and Delete (CRUD) dialogs, 6 `ApprovalKind` values (5 internal staff approval workflows—`purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, and `kb_claim`—plus customer `quotation` approval), and sticky mobile bottom navigation.
- Technical change: Integrated `sql.js` WebAssembly (WASM) SQLite (`public/sql-wasm.wasm`) with 24 normalized tables in `prototype/src/db/schema.ts`, IndexedDB (`budi-repair-sqlite-v2`) persistence, read-only SQL inspector, `.sqlite` export/import, hash routing, and `.github/workflows/deploy-pages.yml` targeting `/budi-repairshop-1/`. Verified with 81 passing tests across 14 Vitest suites.

### `4379915` — 2026-11-28 — All 10 Verified Shop Modules (`t01`–`t10`)

This release delivers the complete 10-module functional surface for daily Indonesian smartphone repair shop operations.

- User-facing change: Landed all 10 interactive modules: Operations Hub (`ops`), Walk-In Intake and Layer 0.5 Triage (`intake`), Diagnosis and Bench Execution (`bench`), Quoting, Point of Sale (POS), and Handover (`pos`), 4-Valued Quality Assurance / Quality Control (QA/QC) and Rework (`qa`), Inventory, Donor Boards, and Procurement (`inventory`), Technical Knowledge Management System (TKMS) and Smartphone Repair Ontology (SRO) (`tkms`), Extended Channels and Customer Portal (`channels`), Analytics, Key Performance Indicators (KPIs), and Commissions (`analytics`), and Admin, Audit, and Policy Lab (`admin`).
- Technical change: Auto-discovered all 10 `*Module.tsx` modules via `prototype/src/modules/moduleLoader.ts` with paired module test suites and verified icon parity against `ICON_MAP` in `prototype/src/App.tsx`.

### `c4a42d3` — 2026-11-28 — Foundation Shell, SRO v2.1.0 Canonical Data, and Reactive Store

This release builds the core frontend foundation, domain types, seed dataset, and bilingual ontology corpus.

- User-facing change: Added the live `EN / ID` bilingual toggle, Indonesian Rupiah (`Rp`) currency formatter, 9 pre-seeded Indonesian repair scenarios (`TKT-2026-001` through `TKT-2026-009`), 3 branches (`jkt-pusat`, `jkt-selatan`, `bdg-dago`), and 8 live contesting shop policies.
- Technical change: Scaffolded Vite 7, React 19, TypeScript strict mode, Tailwind CSS v4, `prototype/scripts/extract-sro.mjs`, `prototype/src/data/sroCanonical.json` (14 categories, 68 playbooks, 8 Layer 0.5 triage steps, 10 topology edges, and 35 glossary terms), `prototype/src/types/domain.ts`, and `prototype/src/store/shopStore.tsx`.

### `2a71b5e` — 2026-11-28 — Phase 2 Glossary, Prototype Spec, and Zero-Collision Tickets

This release defines the shared domain vocabulary and parallel implementation contract prior to coding the prototype.

- User-facing change: Established canonical repair-shop terminology in [Domain Glossary](../GLOSSARY.md), including the 8 End-of-Life (`EOLState`) jurisdictions, 5 standardized part grades, and 4 internal technician skill tiers (`L1`–`L4`) plus `Outsource` (5 `SkillTier` values).
- Technical change: Created [Interactive Prototype Specification](./prototype-spec.md) and scoped 11 zero-collision implementation tickets (`t00` through `t10`) for parallel module authoring.
