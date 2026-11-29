# UI/UX Audit & Redesign Baseline

Dated historical record of the comprehensive UI/UX audit and usability assessment conducted on `2026-11-29` against `dapih/budi-repairshop-1@fbabade` (branch `ui_ux_improvement_plan`).

## Audit Methodology & Skill Constraints (`2026-11-29`)

- On `2026-11-29`, the user requested a thorough UI/UX review and improvement plan for `prototype/` using the three project-local skills installed in `.agents/skills/` (`ux-heuristics`, `design-audit`, `web-design-guidelines`), and explicitly instructed **not** to use the global `good-css` skill.
- Baseline specs, glossary, ADRs, user/technical docs, all 14 Vitest suites (`88` tests), and all UI source files in `prototype/src/` at `dapih/budi-repairshop-1@fbabade` were audited in parallel.

## Baseline Usability Scores (`dapih/budi-repairshop-1@fbabade`, `2026-11-29`)

Using the `ux-heuristics` 10-point Quick Diagnostic and Nielsen 0–4 severity scale (`4 = Catastrophic`, `3 = Major`):

- **Overall Prototype Score**: **2 / 10** (9 of 10 diagnostic checks failed; multiple Severity 4 blockers).
- **Per-Surface Scores**:
  - `Global Shell, Login & Customer Portal` (`App.tsx`, `LoginScreen.tsx`, `CustomerPortalShell.tsx`, `UiPrimitives.tsx`): **3 / 10** (Worst Sev **4**)
  - `Operations Hub` (`OpsModule.tsx`): **4 / 10** (Worst Sev **3**)
  - `Walk-In Intake & Triage` (`IntakeModule.tsx`): **2 / 10** (Worst Sev **4**)
  - `Bench Diagnosis & Repair` (`BenchModule.tsx`): **3 / 10** (Worst Sev **4**)
  - `4-Valued QA & Rework` (`QaModule.tsx`): **2 / 10** (Worst Sev **4**)
  - `Quoting, POS & Handover` (`PosModule.tsx`): **1 / 10** (Worst Sev **4**)
  - `Inventory & Procurement` (`InventoryModule.tsx`): **5 / 10** (Worst Sev **3**)
  - `Extended Channels` (`ChannelsModule.tsx`): **4 / 10** (Worst Sev **4**)
  - `Repair Knowledge / TKMS` (`TkmsModule.tsx`): **4 / 10** (Worst Sev **4**)
  - `Analytics & Accounting` (`AnalyticsModule.tsx`): **4 / 10** (Worst Sev **4**)
  - `Admin, Approvals & SQLite` (`AdminModule.tsx`, `AdminApprovalsTab.tsx`, `AdminUsersTab.tsx`, `AdminSqliteTab.tsx`): **3 / 10** (Worst Sev **4**)

## Key Systemic & UX-Breaking Defects Found at `dapih/budi-repairshop-1@fbabade` (`2026-11-29`)

1. **Design system & accessibility gaps**: `prototype/src/index.css` referenced an unloaded `'Inter'` font with no semantic tokens; `UiPrimitives.tsx` lacked `Button`, `FormField`, `Tabs`, `StatCard`, `StatusBadge`, `Toast`, `StepperWizard`, and `SlideOverDrawer`; modals/drawers lacked `<dialog>` / ARIA dialog semantics, Escape close, focus trap, and state reset; inputs used `focus:outline-none` without `:focus-visible` rings; `text-slate-400` on white failed WCAG AA contrast; mobile touch targets dropped to `24–36px` without safe-area insets.
2. **Dense navigation & beginner-hostile entry**: `App.tsx` stacked 2–3 sticky header rows plus a global unfiltered `Active Ticket` dropdown and `SQLite WASM` / `Hard Gates` badges; `LoginScreen.tsx` pre-filled `superadmin` and surfaced `SRO v2.1.0`, `TKMS`, and `SQLite WASM` plumbing up front.
3. **Jargon & inconsistent bilingual copy**: Frontline and admin screens exposed raw academic/researcher/DB tokens (`"8 Researcher Tensions"`, `"Sol61 / Qw4M"`, `"NormativeFault"`, `"EconomicDeath (BER)"`, `"Hibernation EOL"`, `"chk_block_reason_required"`, `"Tutup Shift Kasir (Buta)"`, `"90h garansi"`, raw `snake_case` channel statuses, and untranslated English FormSheets).
4. **Catastrophic state, safety & masking bugs**:
   - `IntakeModule.tsx` discarded ~80% of captured fields on submit and pre-filled fake IMEI/photos/consents/`pass` defaults.
   - `PosModule.tsx` hardcoded 4 selectable ticket IDs, dropped `retailCart`/discounts/deposits on checkout, leaked state across ticket switches, and printed the pickup OTP next to its input.
   - `CustomerPortalShell.tsx` mapped `triage_hold` and `awaiting_parts` back to Step 1, rendered `null` on 0 tickets, silently ignored empty quote declines, and allowed 1-click unguarded QRIS payments.
   - `QaModule.tsx` discarded LCI/tamper seal/IP disclosures and allowed editable free-text Four-Eyes approver names.
   - `BenchModule.tsx` used a manual Timebox slider and broken Soak timer (`Pause` added `+15s`), hardcoded `skus[0]` ledger attribution, and ran 1-click unconfirmed DOA/Breakage actions.
   - `ChannelsModule.tsx` shared local checklists/routes across all orders and omitted the input for `createMetaField2`.
   - `AnalyticsModule.tsx` leaked unmasked COGS/`SHOP_DAMAGE` in CSV preview/download and profit-split commissions to cost-masked roles.
   - `App.tsx`, `AdminSqliteTab.tsx`, `AdminModule.tsx`, and `InventoryModule.tsx` executed destructive DB Reset, `.sqlite` Import, DSR PII Erasure, and GRN Receive with zero confirmation.

## Resulting Plan

- See [ui-ux-improvement-plan.md](../ui-ux-improvement-plan.md) (authored `2026-11-29`) for the complete 3-phase redesign specification, 11 form-wizard flows vs. distraction-free workspace split, EN/ID copy matrix, bug ledger, and test-maintenance map. See [decisions.md](./decisions.md) for the locked user preferences governing implementation.

## Post-Redesign Implementation Status (`2026-11-29`)

All three phases of [ui-ux-improvement-plan.md](../ui-ux-improvement-plan.md) were implemented and verified on branch `ui_ux_improvement_plan`:

- **Phase 1 (Foundation, Shell, Portal & Core Wizards)**: Shipped Crisp Daylight semantic design tokens (`#F8FAFC` canvas, `#FFFFFF` cards, Indigo `#4338CA` primary accent), self-hosted IBM Plex Sans & Mono, full `UiPrimitives.tsx` library with accessible dialogs/drawers, simplified `LoginScreen`, single-row sticky topbar, fixed `CustomerPortalShell`, and `StepperWizard` flows in `IntakeModule`, `QaModule`, and `PosModule` (plus explicit `ConfirmActionModal` guards on `Reset Demo DB`, `Import .sqlite`, and `DSR PII Erasure`).
- **Phase 2 (Operational Modules, Admin & `EN / ID` Polish)**: Refactored `OpsModule` (clickable branch KPI strip, Solo-Counter cockpit, slide-over detail drawer), `BenchModule` (real `setInterval` timers, compact skill bar, explicit Affected SKU selector, keyboard SVG screw map), `InventoryModule` (`batch_sku` mode + editable `compatibleModels`), `ChannelsModule` (constrained order status transitions + per-order state), `TkmsModule` (inline Master-Detail Playbook Reader + role-gated Ontology tools + visible RAG claims), `AnalyticsModule` (3 tabs + branch/date filters + cost-masked CSV preview), and `AdminModule` (5 tabs, plain Shop Settings, 12-role RBAC matrix, Superadmin-only `System Diagnostics`), plus standardized `EN / ID` wording and a UI Presentation Note in [GLOSSARY.md](../../GLOSSARY.md).
- **Phase 3 (Chunk Splitting, URL Sync, A11y & Docs Sync)**: Configured Vite `manualChunks` (`vendor-sqljs`, `data-sro-ontology`, `vendor-icons`, `vendor-react`), added `?module=` query-parameter restoration and `replaceState` sync in `App.tsx`, and synchronized `docs/` (`tsc -b --noEmit` 0 errors, 14/14 Vitest suites / 87 tests passing, clean `build:pages`).
