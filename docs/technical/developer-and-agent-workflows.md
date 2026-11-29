# Developer & AI Agent Workflows

This guide provides step-by-step engineering recipes for extending modules, SQLite tables, Role-Based Access Control (RBAC) policies, bilingual strings, and Vitest suites. It also defines the mandatory operating protocol for Artificial Intelligence (AI) coding agents working in `dapih/budi-repairshop-1`.

## Recipe 1: Add a New Auto-Discovered Module

Auto-discovery registers new feature modules without editing `moduleLoader.ts` by completing the six steps below (skipping step 3 when reusing an existing `ICON_MAP` icon).

1. Add the new slug to the `ModuleId` union in `prototype/src/types/domain.ts`.
2. Create `prototype/src/modules/<slug>/<Slug>Module.tsx` exporting a named `moduleDescriptor: ModuleDescriptor` with `id`, a unique `order` integer, bilingual `titleEn` / `titleId` and `shortTitleEn` / `shortTitleId`, a valid `iconName`, and the root React `Component`.
3. If your module uses a new `lucide-react` icon, import it and add it to `ICON_MAP` in `prototype/src/App.tsx`.
4. Add the new `ModuleId` to `allowedModules` (and optionally `bottomNavModules`) for each authorized role in `ACTOR_SHELLS` inside `prototype/src/auth/rbac.ts`.
5. Update `prototype/src/modules/moduleLoader.test.ts` to reflect the new module count and ordered `id` array, then add `<Slug>Module.test.tsx` in your module folder.
6. Run `npm.cmd run typecheck` and `npm.cmd test -- --run` inside `prototype/` to confirm `moduleLoader.test.ts` and your new suite pass.

## Recipe 2: Add or Modify a SQLite Table & Store Action

Every relational table must stay aligned across `schema.ts`, `sqliteEngine.ts`, `shopStore.tsx`, and `sqliteEngine.test.ts`.

1. Add or update the `CREATE TABLE IF NOT EXISTS` Data Definition Language (DDL) statement in `SQLITE_DDL` inside `prototype/src/db/schema.ts`. If adding a table, append its exact name to `SQLITE_TABLE_NAMES`.
2. Update `SqliteStatePayload`, `writePayloadIntoDb()`, and `readStateFromSqlite()` in `prototype/src/db/sqliteEngine.ts` with a prepared `INSERT INTO` statement (calling `.free()` before `COMMIT;`) and the matching `SELECT` hydration mapping so bi-directional `.sqlite` export and import remain complete.
3. Update `PersistedState`, `createDefaultState()`, `toSqlitePayload()`, `importSqlite()` hydration, and the exported mutation method on `ShopStoreContextValue` in `prototype/src/store/shopStore.tsx`.
4. Call `appendAudit(prev.auditLogs, getEffectiveActorRole(prev), '<ACTION_CODE>', targetId, '<summary>')` inside your state updater so every mutation extends the FIPS 180-4 SHA-256 hash-chained audit trail with `effectiveRole`.
5. Add table count and read-only `SELECT` assertions in `prototype/src/db/sqliteEngine.test.ts` (calling `clearSqliteMemoryForTests()` in `beforeEach`).
6. Run `npm.cmd test -- --run src/db/sqliteEngine.test.ts src/store/shopStore.test.tsx`.

## Recipe 3: Add a Role Permission, Policy Toggle, or Approval Gate

Keep permission flags centralized in `ACTOR_SHELLS` and enforce business gates inside `shopStore.tsx` rather than relying on UI-only hiding.

1. For a new role capability, add a boolean or numeric field to `ActorShellConfig` and populate it on all 12 roles in `ACTOR_SHELLS` (`prototype/src/auth/rbac.ts`).
2. For a new contesting policy, add the key and union values to `PolicyConfig` in `prototype/src/types/domain.ts`, set its default in `DEFAULT_POLICY_CONFIG` (`prototype/src/data/seedData.ts`), and add its control in `prototype/src/modules/admin/AdminModule.tsx`.
3. For a new approval type, extend `ApprovalKind` in `domain.ts`, wire the request creator via `requestApproval()`, and add its `approved` / `rejected` side-effect branch inside `decideApproval()` in `shopStore.tsx` (always logging `effectiveRole`).
4. In the module UI, use `ApprovalDecisionModal` from `prototype/src/components/UiPrimitives.tsx` so reviewers get consistent **Approve** / **Reject** controls with mandatory rejection reasons.
5. Verify role isolation and approval authorization in `prototype/src/auth/rbac.test.tsx`.

## Recipe 4: Add Bilingual i18n Keys & SRO Corpus Updates

Keep global chrome translations in `translations.ts` and ontology content in `sroCanonical.json`.

- **UI chrome strings**: Add matching `en` and `id` keys to `UI_DICT` (or `STAGE_LABELS` / `ROLE_LABELS` / `APPROVAL_KIND_LABELS` / `BOTTOM_NAV_SHORT_LABELS`) in `prototype/src/i18n/translations.ts`. TypeScript's `Record<Lang, ...>` shape fails compilation if either language omits a key. Follow **Human-First Progressive Disclosure** (documented in [`GLOSSARY.md`](../../GLOSSARY.md)): display plain shop wording on frontline/customer surfaces and expose canonical IDs (`KB-*`, `TKT-*`, `EOLState`) progressively in expert views.
- **Module-specific copy**: Read `const { lang } = useShopStore();` (or `useSafeLang()` inside standalone primitives in `prototype/src/components/UiPrimitives.tsx`) and render bilingual strings (`lang === 'en' ? ... : ...`) with `formatIdr()` for all Indonesian Rupiah (IDR) amounts. Use standardized Indonesian KBBI spelling (`Diagnosis`, `Triase`, `hari` instead of ambiguous `h`).
- **SRO v2.1.0 corpus refresh**: When upstream `initial-sources/previous-brainstorming/council-results/sro-kb-portal.html` changes, run `npm.cmd run extract:sro` from `prototype/`. Verify the output counts (`14` categories, `68` articles, `8` triage steps, `10` topology edges, `35` glossary terms, `4` skill levels) and confirm `shopStore.test.tsx` still passes the `CorruptedBitFault -> NormativeFault` assertion.

## Recipe 5: Write & Run Vitest + Testing Library Tests

Tests run in `jsdom` with `@testing-library/jest-dom` loaded via `prototype/src/test/setup.ts` and a `15000ms` per-test timeout configured in `prototype/vite.config.ts`.

### Store & Component Test Pattern

Import `STORAGE_KEY` (exported from `prototype/src/store/shopStore.tsx` as `'budi-repair-prototype-v1'`) and reset `localStorage` and `window.location.hash` in `beforeEach` so seeded state never leaks across tests:

```tsx
import { beforeEach } from 'vitest';
import { ShopProvider, STORAGE_KEY, useShopStore } from '../store/shopStore';

beforeEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
  window.location.hash = '';
});
```

Wrap hook or component renders in `<ShopProvider>` (or render `<App />` directly when testing routing, `LoginScreen`, or `CustomerPortalShell`). Call `demoLogin('USR-...')` from `useShopStore()` inside `act()` using any persona ID listed in `DEMO_PERSONA_IDS` (see [Role Override, View-As & Demo Persona Rules](./specifications-and-data-model.md#role-override-view-as--demo-persona-rules)) to switch personas without relying on login form DOM clicks.

### Real WASM SQLite Test Pattern

`sqliteEngine.ts` detects `process.env.VITEST` automatically and reads `prototype/public/sql-wasm.wasm` through `node:fs` as `wasmBinary`. Ensure `npm.cmd run copy:wasm` has run at least once so `public/sql-wasm.wasm` exists, call `clearSqliteMemoryForTests()` in `beforeEach`, and run real DDL, transactions, and `runReadOnlyQuery()` assertions.

### Verification Commands

Run full verification from `prototype/` before finalizing any change:

```powershell
npm.cmd run typecheck
npm.cmd test -- --run
```

## AI Agent Operating Protocol

AI coding agents working in this repository must follow these governance rules on every session.

1. **Read canonical docs before editing**: Read [`AGENTS.md`](../../AGENTS.md), [`GLOSSARY.md`](../../GLOSSARY.md), relevant ADRs in `docs/adr/`, and the three skill configs in [`docs/agents/domain.md`](../agents/domain.md), [`docs/agents/issue-tracker.md`](../agents/issue-tracker.md), and [`docs/agents/triage-labels.md`](../agents/triage-labels.md).
2. **Enforce canonical vocabulary**: Use exact terms from `GLOSSARY.md` (`RepairTicket`, `VisitSnapshot`, `ServiceIssue`, `Internal Rework`, `Warranty Return`, `Vendor RMA`, `SafetyHold`, `EconomicDeath`) in code, issues, tests, and docs. Never drift to unapproved synonyms.
3. **Surface ADR conflicts explicitly**: If a requested change contradicts an accepted ADR (`0001`–`0003`), flag the contradiction explicitly (for example, *Contradicts ADR-0002...*) before overriding it.
4. **Use GitHub Issues via `gh` CLI**: Track specs and work items in `dapih/budi-repairshop-1` using `gh issue` commands (`docs/agents/issue-tracker.md`). Apply only the five canonical triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). Pull Requests (PRs) are **not** a triage request surface (`PRs as a request surface: no`).
5. **Respect zero-collision file boundaries**: Scope each parallel ticket to its own module directory (`src/modules/<slug>/`) whenever possible. Avoid uncoordinated edits to `App.tsx`, `domain.ts`, or `shopStore.tsx` across concurrent agents.
6. **Keep both documentation tracks synchronized**: Whenever you change UI labels, policies, roles, tables, or scripts, sweep both [`docs/user-guide/`](../user-guide/README.md) and [`docs/technical/`](./README.md) using the amend checklist in [`docs/README.md`](../README.md), and record notable changes in [`docs/CHANGELOG.md`](../CHANGELOG.md).
