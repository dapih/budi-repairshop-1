# Design Architecture & ADRs

This document explains how the Budi Repair Shop prototype organizes its user interface shell, auto-discovered modules, reactive state store, dual persistence engine, and bilingual localization. It also synthesizes Architecture Decision Records (ADRs) `0001` through `0003` and shows how to propose new ADRs.

## High-Level System Architecture

The application runs as a single-page React 19 client where an auto-discovered module layer reads and mutates a central React Context store mirrored into an in-browser WebAssembly (WASM) SQLite database.

```mermaid
flowchart TD
    subgraph UI["UI Shell & Auth Guard (src/App.tsx)"]
        Login["LoginScreen (#/login)"]
        Portal["CustomerPortalShell (#/portal)"]
        Shell["Staff Shell: Single-Row Daylight Topbar + Grouped Sidebar / Bottom Bar"]
        Primitives["UiPrimitives: StepperWizard, SlideOverDrawer, FormSheet, ConfirmActionModal, ApprovalDecisionModal"]
    end

    subgraph Modules["Auto-Discovered Feature Modules (1..10)"]
        Loader["moduleLoader.ts (import.meta.glob)"]
        ModSet["ops | intake | bench | pos | qa | inventory | tkms | channels | analytics | admin"]
    end

    subgraph Core["State, Policy & Access Layer"]
        Store["ShopProvider / useShopStore (src/store/shopStore.tsx)"]
        RBAC["RBAC Engine (src/auth/rbac.ts — 12 roles / 9 actors)"]
        I18N["Bilingual Dictionary & formatIdr (src/i18n/translations.ts)"]
        SRO["Canonical Corpus (src/data/sroCanonical.json)"]
    end

    subgraph Persist["Dual Browser Persistence"]
        LS["localStorage: budi-repair-prototype-v1 (Sync Write)"]
        SQLite["sql.js WASM SQLite (27 Tables, 120ms Debounce + Sync Flush)"]
        IDB["IndexedDB: budi-repair-sqlite-v2 (store: db, key: main)"]
        WASM["public/sql-wasm.wasm (Local Asset, Zero CDN)"]
    end

    Login --> Store
    Portal --> Store
    Shell --> Loader
    Loader --> ModSet
    ModSet --> Primitives
    ModSet --> Store
    Shell --> RBAC
    ModSet --> RBAC
    ModSet --> I18N
    ModSet --> SRO
    Store -->|"Immediate JSON.stringify"| LS
    Store -->|"120ms debounced / sync flush tx"| SQLite
    SQLite -->|"importSqlite() -> readStateFromSqlite()"| Store
    WASM -->|"locateFile / fs.readFileSync"| SQLite
    SQLite -->|"db.export() Uint8Array"| IDB
```

## Routing & Responsive Mobile-First Shell

`prototype/src/App.tsx` wraps the entire application in `<ShopProvider>` and renders one of three top-level views based on authentication state and `effectiveRole`.

- **Dual URL & hash routing**: `App.tsx` reads `?module=<moduleId>` (or `#/<moduleId>`) on initial authenticated load and syncs both query params and `window.location.hash` via `window.history.replaceState` (`#/login` when `currentUser` is `null`, `#/portal` when `effectiveRole === 'customer_portal'`, and `?module=<moduleId>#/<moduleId>` for shop staff roles). Hash routing prevents 404 errors on browser refresh under GitHub Pages static hosting while `?module=` supports clean deep-linking.
- **Superadmin View-As strip (`src/components/ImpersonationBar.tsx`)**: When `currentUser.role === 'superadmin'`, `App.tsx` renders a dedicated impersonation banner above the header with a **View As Role** dropdown covering all 12 `UserRole` values and a one-click **Exit View-As** button.
- **Single-row Crisp Daylight topbar (`data-testid="topbar-primary"`)**: A light elevated `#FFFFFF` sticky header holds the mobile menu button, brand mark, global quick search (`Ctrl/Cmd+K`) across active tickets/customers/IMEIs, **Branch** selector, active role badge, pending **Approvals** counter pill, `EN` / `ID` toggle, **Demo Tools** dropdown (**Reset Demo DB** guarded by `ConfirmActionModal` for `owner`/`superadmin`, plus **Open DB Inspector** for `superadmin`), and **Sign Out**. Ticket selection lives inside each ticket-centric module (`Ops`, `Intake`, `Bench`, `POS`, `QA`, `Inventory`) rather than cluttering the global header.
- **Responsive navigation surfaces**: Below Tailwind's `lg` breakpoint, staff navigate through a sticky bottom tab bar (`min-h-[56px]`, showing up to 5 role-priority modules from `ACTOR_SHELLS[effectiveRole].bottomNavModules`) plus a slide-over drawer showing grouped modules. At `lg` and wider, a sticky left sidebar groups allowed modules into four sections (*Counter & Service*, *Workshop Floor*, *Stock & Reports*, *Administration*).
- **Shared design system & primitives (`src/index.css` & `src/components/UiPrimitives.tsx`)**: Self-hosted `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-mono` pair with Crisp Daylight semantic tokens (`#F8FAFC` canvas, `#FFFFFF` cards, Deep Indigo `#4338CA` primary accent). Shared components include `Button`, `FormField`, `Input`, `Select`, `Tabs`, `StatCard`, `StatusBadge`, `InlineAlert`, `Toast`, `StepperWizard` (progressive numbered steps in `Intake`, `QA`, and `POS`), `SlideOverDrawer` (Ops Ticket Detail & POS Cash Count), `FormSheet` (mobile bottom sheet `rounded-t-2xl`, centered modal on `sm:+`), `ConfirmActionModal` (domain-safe destructive/archive confirmation), and `ApprovalDecisionModal` (Approve/Reject wired to `decideApproval`).

## Auto-Discovered Module Architecture

Feature modules register themselves at build time with zero edits to `moduleLoader.ts`, and zero edits to `App.tsx` when reusing one of the 10 existing `ICON_MAP` icons (edit `ICON_MAP` in `App.tsx` only when introducing a new `lucide-react` icon).

`prototype/src/modules/moduleLoader.ts` calls `import.meta.glob<ModuleExports>('./*/*Module.tsx', { eager: true })`. Each module file under `src/modules/<slug>/` exports a named `moduleDescriptor` conforming to `ModuleDescriptor` in `src/types/domain.ts`:

- `id`: Union member of `ModuleId` (`ops`, `intake`, `bench`, `pos`, `qa`, `inventory`, `tkms`, `channels`, `analytics`, `admin`).
- `order`: Deterministic sort rank (`1` through `10`).
- `titleEn` / `titleId` and `shortTitleEn` / `shortTitleId`: Bilingual labels for drawers, sidebars, and compact mobile tabs.
- `iconName`: String key resolved against `ICON_MAP` in `App.tsx` (`Activity`, `ClipboardList`, `Wrench`, `CreditCard`, `ShieldCheck`, `Package`, `BookOpen`, `Smartphone`, `BarChart3`, `Sliders`).
- `Component`: Root React component for the module.

Because `iconName` is a runtime string lookup, `prototype/src/modules/moduleLoader.test.ts` asserts that all 10 modules load in exact order `1..10` and that every `mod.iconName` exists in `Object.keys(ICON_MAP)`.

## Dual Persistence & WASM SQLite Lifecycle

The store combines synchronous `localStorage` persistence for zero-latency React hydration with a real 27-table `sql.js` WASM SQLite database backed by IndexedDB, supporting bi-directional `.sqlite` export and import hydration.

```mermaid
sequenceDiagram
    participant App as ShopProvider (React)
    participant LS as localStorage
    participant Eng as sqliteEngine.ts
    participant IDB as IndexedDB

    App->>LS: loadInitialState() synchronously on mount
    LS-->>App: PersistedState (or createDefaultState())
    App->>Eng: initSqliteDb(() => toSqlitePayload(state))
    Eng->>IDB: readIdbBytes("budi-repair-sqlite-v2" / "db" / "main")
    alt Saved bytes exist
        IDB-->>Eng: Uint8Array
        Eng->>Eng: new SQL.Database(savedBytes) + SQLITE_DDL
    else Empty or corrupted
        Eng->>Eng: new SQL.Database() + writePayloadIntoDb()
        Eng->>IDB: writeIdbBytes(db.export())
    end
    Eng-->>App: dbStatus = "ready" + getTableSummaries()

    Note over App,IDB: On every React state mutation
    App->>LS: localStorage.setItem("budi-repair-prototype-v1", JSON)
    App->>Eng: After 120ms debounce: syncStateToSqlite(payload)
    Eng->>Eng: BEGIN TRANSACTION -> DELETE 27 tables -> INSERT rows -> COMMIT
    Eng->>IDB: writeIdbBytes(db.export())

    Note over App,IDB: On Export / Import .sqlite
    App->>Eng: Export: flushStateToSqliteSync(payload) -> exportDatabaseBytes()
    App->>Eng: Import: importDatabaseBytes(bytes) -> SQLITE_DDL + ensureOptionalColumns()
    Eng->>IDB: writeIdbBytes(db.export())
    App->>Eng: readStateFromSqlite() -> hydrate all 27 domain tables
    App->>LS: Persist hydrated PersistedState (session preserved)
```

Five implementation details shape how `prototype/src/db/sqliteEngine.ts` works across browsers and tests:

1. **Full-replace atomic sync**: `writePayloadIntoDb()` executes `SQLITE_DDL` (which sets `PRAGMA foreign_keys = OFF;`), begins a transaction, deletes rows from all 27 tables in `SQLITE_TABLE_NAMES`, re-inserts normalized rows using prepared statements, and commits (or rolls back on error).
2. **Environment-aware WASM loading**: In browsers, `getSqlJs()` passes `locateFile: () => "${normalizedBase}sql-wasm.wasm"` using `import.meta.env.BASE_URL`. In Vitest (`process.env.VITEST` or `NODE_ENV === 'test'`), it reads `public/sql-wasm.wasm` synchronously through `node:fs` and passes `wasmBinary` directly to `initSqlJs`.
3. **Read-only SQL guard**: `runReadOnlyQuery()` accepts only statements starting with `SELECT`, `PRAGMA`, `EXPLAIN`, or `WITH`, and rejects any query matching `/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|VACUUM)\b/i`.
4. **Bi-directional `.sqlite` export and import hydration**: `exportSqlite()` calls `flushStateToSqliteSync(payload)` synchronously before `exportDatabaseBytes()` so exported binaries never lag behind the 120ms debounce timer. `importSqlite(bytes)` calls `importDatabaseBytes(bytes)`—which validates `SELECT COUNT(*) FROM tickets;`, runs `SQLITE_DDL` (`CREATE TABLE IF NOT EXISTS`) plus `ensureOptionalColumns()` for backward compatibility with legacy 24-table `.sqlite` files, and writes to IndexedDB—then calls `readStateFromSqlite()` to hydrate all 27 tables into live React state and `localStorage` while clamping `branchId`/`selectedTicketId` and preserving the active session.
5. **Reset behavior**: `resetDemoData()` resets React state while preserving the current login (`currentUserId` and `role`), overwrites `localStorage`, and calls `resetSqliteDatabase()` to close the old WASM instance, re-seed all 27 tables, and overwrite IndexedDB.

## Bilingual Internationalization (i18n) & Currency Formatting

The topbar `EN` / `ID` button toggles `lang` (`'en'` | `'id'`, defaulting to `'en'`) across global chrome, shared modal primitives, the customer portal, and ontology content.

- **Chrome dictionary**: `prototype/src/i18n/translations.ts` exports `STAGE_LABELS` (all 9 `TicketStage` values), `ROLE_LABELS` (all 12 `UserRole` values), `APPROVAL_KIND_LABELS` (all 6 `ApprovalKind` values), `BOTTOM_NAV_SHORT_LABELS`, and `UI_DICT` (shell buttons, selectors, and notices). `App.tsx` also syncs `<html lang>` and `document.title` dynamically.
- **Shared primitives & portal localization**: `prototype/src/components/UiPrimitives.tsx` reads the active language via `useSafeLang()` across `Modal`, `FormSheet`, `ConfirmActionModal`, and `ApprovalDecisionModal`, and `prototype/src/components/CustomerPortalShell.tsx` translates all controls, safety/lock notices, payment status labels, and validation messages between `EN` and `ID`.
- **Currency helper**: `formatIdr(amount)` rounds to integer Indonesian Rupiah (IDR), inserts dot thousand separators, and formats negative values as `-Rp 150.000` or positive values as `Rp 4.800.000`.
- **Ontology corpus**: `prototype/src/data/sroCanonical.json` carries parallel `_en` / `_id` fields across categories, 68 articles, triage steps, and 35 glossary terms so Technical Knowledge Management System (TKMS) views switch languages live without reloading.

## Architecture Decision Records (ADRs)

Three accepted ADRs in `docs/adr/` document the foundational architectural choices of this repository.

| ADR | Title | Status & Date | Core Decision | Primary Trade-Off |
|---|---|---|---|---|
| [ADR-0001](../adr/0001-wasm-sqlite-for-github-pages.md) | Browser WASM SQLite (`sql.js`) + IndexedDB for Static Hosting | Accepted (2026-11-29) | Bundle `public/sql-wasm.wasm` locally and persist 27 SQLite tables in IndexedDB with bi-directional `.sqlite` export/import; load via `fs.readFileSync` in Vitest | State persists per browser/device until a production backend (`node:sqlite` or PostgreSQL) replaces it |
| [ADR-0002](../adr/0002-nine-actor-rbac-and-four-eyes-approvals.md) | Nine-Actor RBAC Roster & Four-Eyes Approval Boundaries | Accepted (2026-11-29) | Separate 9 actor interfaces (`warehouse` vs `procurement`, `tech_l1..l4` vs `qc_tester` vs `lead_tech`, `owner`/`superadmin` commercial approvals) with `solo_counter` escape hatch | Testing end-to-end flows requires switching personas (mitigated by Quick Demo Login and View-As) |
| [ADR-0003](../adr/0003-auto-discovered-module-architecture.md) | Auto-Discovered Module Architecture via `import.meta.glob` | Accepted (2026-11-29) | Auto-register `./*/*Module.tsx` via Vite eager glob sorted by `order`; guard `ICON_MAP` keys via `moduleLoader.test.ts` | Dynamic icon string lookup requires contract test coverage to catch typos |

### Proposing and Recording a New ADR

This repository follows the single-context domain documentation layout defined in [Domain Docs](../agents/domain.md). Whenever you make an architectural change that alters persistence, Role-Based Access Control (RBAC) boundaries, module contracts, or deployment topology:

1. Check existing files in `docs/adr/` first. If your proposal contradicts an accepted ADR, call it out explicitly in your issue or design note (for example: *Contradicts ADR-0001, worth reopening because...*) instead of silently overriding it.
2. Create the next sequential file under `docs/adr/` using zero-padded numbering (for example, `docs/adr/0004-backend-sync-adapter.md`) with **Status**, **Date**, **Context**, **Decision**, and **Consequences** sections.
3. Update any new domain vocabulary in [`GLOSSARY.md`](../../GLOSSARY.md) and add the new ADR row to the index table above.
