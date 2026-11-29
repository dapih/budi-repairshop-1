# Budi Repair Shop — UI/UX Improvement Plan

Comprehensive, phased UI/UX redesign and usability remediation plan for the **Budi Repair Shop** prototype (`dapih/budi-repairshop-1`), audited against baseline commit `dapih/budi-repairshop-1@fbabade` on `2026-11-29`.

> **Review & Scope Note**: This document is a **design and execution plan only**. No files inside [prototype/](../prototype/) have been modified yet. Implementation begins after review and approval of the checkpoints in [Section 10](#10-open-review-checkpoints-before-implementation).

## 1. Executive Summary & Audit Baseline

### Audit Methodology

This audit combines three complementary project-local review frameworks:

1. **UX Heuristics (`ux-heuristics`)**: Steve Krug's Three Laws (*Don't Make Me Think*, *Mindless Clicks Over Deliberation*, *Get Rid of Half the Words*) + the **Trunk Test**, Jakob Nielsen's **10 Usability Heuristics**, the **0–4 Severity Rating Scale** (`4 = Catastrophic`, `3 = Major`, `2 = Minor`, `1 = Cosmetic`), and the **10/10 Quick Diagnostic Score**.
2. **Design Audit (`design-audit`)**: 15 visual dimensions (hierarchy, spacing/rhythm, typography, color, alignment/grid, component consistency, iconography, motion, empty/loading/error states, density, responsiveness, accessibility), the **Reduction Filter** (*remove anything that does not earn its place*), and a **3-phase delivery structure**.
3. **Web Interface Guidelines (`web-design-guidelines`)**: Concrete code-level compliance across semantic HTML, ARIA dialog/form wiring, `:focus-visible`, 44 px touch targets, viewport safe areas, `tabular-nums`, `prefers-reduced-motion`, `Intl.*` locale formatting, and destructive-action guardrails.

### Current Usability Scorecard (Baseline `dapih/budi-repairshop-1@fbabade` vs. Target `10 / 10`)

The overall prototype scores **2 / 10** on the `ux-heuristics` Quick Diagnostic (9 of 10 diagnostic checks fail, with multiple Severity 4 blockers across frontline, consumer, and admin flows).

| Surface / Module | Current Score | Worst Sev | Trunk Test Verdict | Top Audit Findings Blocking `10 / 10` |
| --- | :---: | :---: | --- | --- |
| **Global Shell, Login & Portal** (`App.tsx`, `LoginScreen.tsx`, `CustomerPortalShell.tsx`, `UiPrimitives.tsx`) | **3 / 10** | **4** | **Fail** (no search, shifting labels, 3-row topbar) | Unloaded `'Inter'` font & zero design tokens; 2–3 row sticky header + global `Active Ticket`; `superadmin` default + `SQLite WASM` jargon on Login; broken Portal timeline for `triage_hold`/`awaiting_parts`; blank `null` screen on 0 tickets; `focus:outline-none` & non-ARIA modals; unconfirmed `Reset Demo DB` |
| **Operations Hub** (`OpsModule.tsx`) | **4 / 10** | **3** | **Partial Fail** (options unclear, dead-end card click) | 8 controls + 7 badges inside 272 px Kanban cards; 9-column horizontal scroll; missing `+ New Walk-In` CTA; broken `urgent_walkin` Preempt toggle; KPI strip ignores active branch filter; raw enums (`LOCK_HOLD`, `urgent_walkin`, `req.kind`) |
| **Walk-In Intake & Triage** (`IntakeModule.tsx`) | **2 / 10** | **4** | **Fail** (existing-ticket editor bleeds onto New Walk-In) | **Silent loss of ~80% of captured fields on submit**; pre-filled fake IMEI, photos, consents, and `pass` checklist defaults; 55+ inputs on 1 screen; broken Intake → Triage handoff; raw IRIs (`mapped_sro_iri`) & `Layman` / `ownershipVerified` jargon |
| **Bench Diagnosis & Repair** (`BenchModule.tsx`) | **3 / 10** | **4** | **Fail** (stage-blind default tab, L1 tools buried) | Broken manual Timebox slider & Soak timer (`Pause` adds `+15s`); hardcoded `skus[0]` ledger attribution; 450 px top chrome + 4 locked escalation walls; duplicate inline + modal forms; 1-click unconfirmed DOA RMA / Shop Breakage; academic math (`H bits`, `ΔH`) |
| **4-Valued QA & Rework** (`QaModule.tsx`) | **2 / 10** | **4** | **Fail** (75 controls for 15 checks; hardcoded demo jump) | LCI, Tamper Seal & "Mandatory" IP disclosure silently discarded & unenforced; editable free-text Four-Eyes approver names; duplicate 4-button + `<select>` per row; 8 stacked banners; auto-passed fallback outcomes; DB constraint leakage (`chk_block_reason_required`) |
| **Quoting, POS & Handover** (`PosModule.tsx`) | **1 / 10** | **4** | **Fail** (hardcoded 4-ticket buttons block new tickets) | **Only 4 hardcoded tickets selectable**; checkout drops `retailCart`, discounts & deposits; state leaks across ticket switches; pickup OTP printed in badge & placeholder; unremovable cart items; 10 competing Tab 1 CTAs; `EconomicDeath`, `Tutup Shift (Buta)` & `EU Quote Form` jargon |
| **Inventory & Procurement** (`InventoryModule.tsx`) | **5 / 10** | **3** | **Partial Fail** (hidden `activeTicketId` dependency) | Invisible `activeTicketId` + hardcoded `'TKT-2026-002'` fallback; 1-click irreversible GRN receive, Consume, Harvest & Auto-Draft PO; 5 stacked sections in Tab 1; Batch Mode still shows `Serialized PartInstances`; missing empty states |
| **Extended Channels** (`ChannelsModule.tsx`) | **4 / 10** | **4** | **Fail** (mixed customer simulator + 5 queues without counts) | Shared local `unboxingChecks`, `vanStockChecked`, and `refurbRoute` across all orders; missing input for `createMetaField2`; unenforced unboxing checklist; raw `snake_case` status buttons; free-text status input; untranslated English modals |
| **Repair Knowledge (TKMS)** (`TkmsModule.tsx`) | **4 / 10** | **4** | **Fail** (bench tech collides with semantic-web tooling) | Exposed academic ontology (`NormativeFault`, `SHACL S2`, `rdfs:seeAlso`, `VisitSnapshot JSON-LD`); 15 category pills + 4 dropdowns; RAG matched claims counted but never rendered; ungated `tkmsMode` policy toggle; modal-only playbook reader |
| **Analytics & Accounting** (`AnalyticsModule.tsx`) | **4 / 10** | **4** | **Partial Fail** (branch/date scope ambiguous) | **Financial masking leakage** (unmasked COGS/`SHOP_DAMAGE` in CSV preview/download & profit-split commissions); orphaned 5-card KPI grid; cramped nested 4-col financial card; missing branch/date filters; hardcoded 4-tech list; false-positive copy success |
| **Admin, Approvals & SQLite** (`AdminModule.tsx`, `AdminApprovalsTab.tsx`, `AdminUsersTab.tsx`, `AdminSqliteTab.tsx`) | **3 / 10** | **4** | **Fail** (6 unrelated subsystems crammed in Tab 1) | **1-click unconfirmed `Reset Demo DB`, `Execute DSR PII Erasure`, and `Import .sqlite`**; researcher codes (`"8 Researcher Tensions"`, `"Sol61 / Qw4M"`); incomplete 8-role RBAC matrix; Owner sees locked `SQLite DB` tab; approvals split across 3 modules |

### Locked Design Decisions (Confirmed on `2026-11-29`)

| ID | Decision | Agreed Direction |
| --- | --- | --- |
| **A1** | **Visual Aesthetic & Color** | **Crisp Daylight Workshop** — calm light surfaces (`#F8FAFC` canvas, `#FFFFFF` cards), light elevated topbar, 1 restrained primary brand accent, strict semantic status colors, bundled primary typeface |
| **A2** | **Functional Bug Scope** | **Included** — remediate all UX-breaking state, data-loss, masking, timeline, and destructive-confirmation bugs alongside the UI/UX redesign |
| **A3** | **Jargon & Terminology** | **Human-First Progressive Disclosure** — plain EN/ID copy for frontline staff and customers; keep canonical SRO/KB codes as subtle secondary badges or behind an optional Technical/Ontologist toggle; co-update affected Vitest suites and add a presentation note to [GLOSSARY.md](../GLOSSARY.md) |
| **A4** | **Login & Demo Controls** | **Guided Journeys + Expandable Roster** — highlight 4 starter journeys (*Front Desk*, *Technician*, *Shop Owner*, *Customer*), tuck all 12 demo accounts inside an expandable drawer (no `superadmin` pre-fill), move `SQLite WASM` / `Reset Demo DB` / simulators into a quiet **Demo Tools** menu |
| **A5** | **Deliverable & Sequencing** | Author this plan + update [docs/wiki/](./wiki/index.md) for review and approval before editing any files in [prototype/](../prototype/) |

## 2. Non-Negotiable Product & Architectural Invariants

Every change in this plan must preserve the domain rules, security boundaries, and architecture documented in [README.md](../README.md), [GLOSSARY.md](../GLOSSARY.md), [prototype-spec.md](./prototype-spec.md), [ADR-0001](./adr/0001-wasm-sqlite-for-github-pages.md), [ADR-0002](./adr/0002-nine-actor-rbac-and-four-eyes-approvals.md), [ADR-0003](./adr/0003-auto-discovered-module-architecture.md), and [prototype-quirks.md](./wiki/prototype-quirks.md):

1. **9-Actor RBAC (12 `UserRole` Codes) & Masking**:
   - Module access across sidebar, drawer, and mobile bottom bar strictly honors `ACTOR_SHELLS[effectiveRole]`.
   - Cost/margin visibility (`canSeeCostsAndMargins`) remains visible only to `superadmin`, `owner`, `procurement`, or when `policy.shopMode === 'solo_counter'`; masked (`Rp ••••••` / omitted) everywhere—including analytics CSVs and commission views—for `front_desk`, `lead_tech`, `tech_l1..l4`, `qc_tester`, and `warehouse`.
   - POS discount caps (`front_desk` max **15%**, `owner`/`superadmin`/`solo_counter` **100%**, others **0%**), `techTierLevel` (`L1`–`L4`) locks, `USR-SUPER` protection, Superadmin **View-As** (`effectiveRole` logged on every audit entry & shift cash-up), and `CustomerPortalShell` `linkedCustomerId` isolation remain intact.
2. **Four-Eyes Separation & 6 Audited Approval Workflows**:
   - `purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, `kb_claim`, and customer `quotation` remain enforced with role gating, mandatory rejection reasons, and FIPS 180-4 SHA-256 hash-chained audit logging (`GENESIS-BUDI-REPAIR-2026`).
3. **Auto-Discovered Module Contract (`ADR-0003`)**:
   - `prototype/src/modules/moduleLoader.ts` keeps the 10-module `ModuleDescriptor` contract (`order` `1..10`) and `ICON_MAP` parity verified by `moduleLoader.test.ts` (even if component rendering is upgraded to lazy loading).
4. **Hard Safety, Legal & Quality Gates**:
   - `T01`–`T08` Layer 0.5 Triage with `SafetyHold` locking `T03`; `KB-C02-02` `heatGunProhibited` & `b3HazmatDisposalLogged` lock; `LOCK_HOLD` (`ownershipVerified && stolenCheckPassed`); 4-Valued QC (`pass`, `fail`, `unable_to_test`, `not_applicable` + mandatory `blockReason`) and Regression Hard Block; automatic QC invalidation on `recordRepairAction()`; immutable closed tickets + linked `Rp 0` `Warranty Return`; archive-with-reason (never hard-delete); OTP handover + `passcodeVaultToken` purge; UU PDP No. 27/2022 DSR erasure; and the 5 SRO v2.1.0 Council Drift Resolutions.
5. **8 Contesting Policy Lab Live Toggles**:
   - `shopMode`, `passcodePolicy`, `workflowEnforcement`, `stockMode`, `tkmsMode`, `commsChannel`, `pricingPolicy`, and `specialOrderDeposit` remain live-toggleable with immediate cross-module effect.
6. **Zero-Backend Static Stack & Bilingual Corpus**:
   - 27-table WASM SQLite (`public/sql-wasm.wasm`, zero CDN) + IndexedDB (`budi-repair-sqlite-v2`) + `.sqlite` export/import (including legacy 24-table import compatibility), GitHub Pages hash routing (`--base=/budi-repairshop-1/`), full `EN / ID` toggle with IDR (`Rp`), and all 9 pre-seeded Indonesian scenarios (`TKT-2026-001`..`009`).

## 3. "Crisp Daylight Workshop" Design System Specification

### Color Palette & Semantic Tokens

Define a centralized `@theme` / `:root` token set in [prototype/src/index.css](../prototype/src/index.css) replacing ad-hoc hexes (`#0f172a`, `#2563eb`) and color overloading:

| Token Group | Role | Hex / Tailwind Mapping | Usage Rules |
| --- | --- | --- | --- |
| **Surfaces** | `--bg-canvas` | `#F8FAFC` (`slate-50`) | Primary page backdrop across Login, Staff Shell, and Customer Portal |
| | `--bg-surface` | `#FFFFFF` (`white`) | Primary cards, light elevated topbar, sidebar, modals, drawers |
| | `--bg-subtle` | `#F1F5F9` (`slate-100`) | Secondary panels, table headers, segmented track backgrounds |
| **Borders** | `--border-default` | `#E2E8F0` (`slate-200`) | Card hairlines, header bottom border, dividers |
| | `--border-strong` | `#CBD5E1` (`slate-300`) | Interactive input borders, secondary button outlines |
| **Ink (WCAG AA)** | `--text-primary` | `#0F172A` (`slate-900`) | Headings, primary values, body copy (`>15:1` on white) |
| | `--text-secondary` | `#475569` (`slate-600`) | Descriptions, form labels, secondary copy (`~7.5:1` on white — replaces failing `slate-400`) |
| | `--text-muted` | `#64748B` (`slate-500`) | Non-critical metadata, icons, timestamps (`~4.7:1` on white; AA compliant) |
| **Brand Accent** | `--brand-primary` | `#4338CA` (`indigo-700`) / `#3730A3` hover | Reserved strictly for primary CTAs, active nav pills, active step dots, focus rings |
| | `--brand-tint` | `#EEF2FF` (`indigo-50`) / `#C7D2FE` border | Active sidebar item fill, selected option highlight |
| **Semantic Status** | `--status-success` | `emerald-700` on `emerald-50` / `emerald-200` | Completed steps, `Pass`, Paid, Verified clean checks |
| | `--status-warning` | `amber-800` on `amber-50` / `amber-200` | `LOCK_HOLD`, pending approvals, calibration due, awaiting parts |
| | `--status-danger` | `rose-700` on `rose-50` / `rose-200` | `SafetyHold`, `Fail`, Regression Block, Overdue (`rose-600` fill only on confirmed destructive/safety CTAs) |
| | `--status-info` | `sky-700` on `sky-50` / `sky-200` | Active in-progress stages (`Diagnosis`, `In Repair`) |
| | `--status-neutral` | `slate-700` on `slate-100` / `slate-200` | `Not Applicable`, Draft, Archived |

### Typography, Spacing & Radius Scale

- **Bundled Typeface**: Install `@fontsource/ibm-plex-sans` (weights 400, 500, 600, 700) and `@fontsource/ibm-plex-mono` (400, 500) directly in `prototype/package.json` so typography renders identically offline and on GitHub Pages without external CDNs (consistent with [ADR-0001](./adr/0001-wasm-sqlite-for-github-pages.md)). Fall back cleanly to `system-ui, sans-serif`. Paired with the locked **Deep Indigo (`#4338CA`)** primary accent, this gives a disciplined technical workshop look while keeping surfaces light and calm.
- **Fluid Scale with 12 px Floor**: Eliminate all `text-[10px]` and `text-[11px]` micro-copy.
  - `<h1>` Page Title: `22px–24px` (`font-semibold tracking-tight text-slate-900`, `text-wrap: balance`)
  - `<h2>` Section Title: `16px–18px` (`font-semibold text-slate-900`, `text-wrap: balance`)
  - `<h3>` Card / Modal Title: `15px` (`font-semibold text-slate-900`)
  - Body / Form Labels: `14px` (`text-sm leading-relaxed`)
  - Mobile Input Floor: `16px` (`text-base sm:text-sm`) on `<input>`, `<select>`, and `<textarea>` to prevent iOS Safari focus zoom
  - Badges / Captions: `12px` (`text-xs font-medium`)
  - Tabular Numerals: `tabular-nums` (`font-variant-numeric: tabular-nums`) on all IDR amounts, counters, SLA timers, telemetry readings, and numeric table columns.
- **Standardized Radii & Rhythm**:
  - `rounded-xl` (`12px`) for cards, modals, drawers, and wizard containers
  - `rounded-lg` (`8px`) for buttons, form controls, navigation links, and inner alert boxes
  - `rounded-full` for status pills, avatar chips, and step badges
  - Consistent card padding (`p-4 sm:p-5`), grid gutters (`gap-4`), and vertical section rhythm (`space-y-6`).

### Canonical UI Primitive Library (`prototype/src/components/UiPrimitives.tsx` or `components/ui/`)

Upgrade existing dialogs and add the missing shared primitives so all 10 modules look and behave as one product:

| Primitive | Key Requirements & Accessibility |
| --- | --- |
| **`Button`** | Variants: `primary`, `secondary`, `ghost`, `danger`; sizes `sm` (`min-h-[40px] sm:min-h-[36px]`), `md` (`min-h-[44px] sm:min-h-[40px]`); explicit `hover:`, `active:scale-[0.99]`, `focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2`, `disabled` state, and optional loading spinner (`…`). |
| **`FormField` / `Input` / `Select` / `Textarea`** | Always links `<label htmlFor>` to control `id`; marks optional fields `(Optional)` instead of cluttering asterisks; supports `hint`, `name`, `autoComplete`, `spellCheck`, `inputMode`, and inline error (`aria-invalid`, `aria-describedby`, `role="alert"`). |
| **`Modal` & `FormSheet`** | Migrated to native `<dialog>` (or ARIA `role="dialog" aria-modal="true" aria-labelledby`), Escape key close, focus trap + restore on close, backdrop click-to-close, background scroll lock, `overscroll-behavior: contain` on scrollable body, `max-h-[92dvh]`, and `pb-[env(safe-area-inset-bottom)]`. |
| **`ConfirmActionModal` & `ApprovalDecisionModal`** | Reset local `reason` and error state whenever `open` transitions to `false`; link `<label htmlFor>` and focus the invalid textarea on submit error. |
| **`StepperWizard`** | Shared multi-step container: compact clickable/read-only progress header (`Step X of N: Title`), sticky bottom bar (`Back`, `Save/Next`, `Finish`) with safe-area padding, step-level validation before advance, and unsaved-changes confirmation on exit. |
| **`SlideOverDrawer`** | Accessible side drawer (`max-w-lg`) for Ops Ticket Detail Inspector, Unified Approvals Inbox, and Demo Tools menu. |
| **`Tabs`** | Single unified tab-bar component (`role="tablist"`, `role="tab"`, `aria-selected`, keyboard arrow support, optional count badge) replacing the 3 conflicting tab styles across modules. |
| **`StatCard`** | Consistent KPI card with `tabular-nums`, concise subtitle, and optional interactive `onClick` filter state (`aria-pressed`). |
| **`StatusBadge`** | Centralized mapper translating every `TicketStage`, `ApprovalStatus`, `ReworkCauseCode`, `ChannelStatus`, `POStatus`, and `RmaStatus` into plain bilingual labels + soft semantic colors (zero raw `snake_case`). |
| **`Toast` / `InlineAlert`** | Viewport-visible feedback banner (`role="status"` / `role="alert"`, `aria-live="polite"`) replacing silent actions and off-screen scroll-top errors. |

### Web Interface & Mobile Ergonomics Baseline

- Update [prototype/index.html](../prototype/index.html): add `viewport-fit=cover`, `<meta name="theme-color" content="#FFFFFF">`, dynamic `<html lang={lang}>`, and dynamic `document.title` per active route/module.
- Global `:focus-visible` ring in `index.css`; remove every `focus:outline-none` without a `focus-visible:ring-*` replacement.
- `touch-action: manipulation` globally; `prefers-reduced-motion` guard around all animations; zero `transition: all` (list explicit properties such as `transition-colors`, `transition-[width]`).
- `aria-hidden="true"` on all decorative Lucide icons; explicit `aria-label` on every icon-only button.
- Replace hardcoded IDR regex formatting in [translations.ts](../prototype/src/i18n/translations.ts) with `Intl.NumberFormat('id-ID', ...)` and display dates with `Intl.DateTimeFormat`; wrap brand names, ticket IDs, IMEIs, and usernames in `translate="no"`.

## 4. Information Architecture, Navigation & First-Time Onboarding

### Unified Single-Row App Shell (`prototype/src/App.tsx`)

1. **Single-Row Light Topbar (`56px–60px`)**:
   - **Left**: Compact `Budi Repair` mark + Mobile Drawer toggle + Branch pill selector (hidden when shop has 1 branch or in `solo_counter`).
   - **Center / Right**: **Global Quick Search** (`Search ticket, customer, IMEI…`, `Ctrl+K` shortcut), **Approvals Bell** (opens the Unified Approvals Slide-Over Drawer for authorized roles instead of dead-ending on `admin`), **EN / ID** toggle, **Demo Tools** popover (`SQLite Status`, `Export/Import`, guarded `Reset Demo DB`, and demo aging/time simulators — never shown in Customer Portal), and **User Menu** (`Role` + `Sign Out`).
   - **Removed from global chrome**: Row 2 context bar, global branch-unfiltered `Active Ticket` `<select>` (ticket selection moves inside ticket modules scoped to active branch), `Hard Gates | Multi-Role` policy pill, and persistent `SQLite WASM: ready` indicator.
   - **Shared `ImpersonationBar`**: One consistent component used across both the staff shell and `CustomerPortalShell`, preserving the quick `View As` switcher and `Exit View-As` button even while previewing `#/portal`.
2. **Grouped Desktop Sidebar + Non-Truncating Mobile Bottom Bar**:
   - Render navigation items as `<a href="#/<id>">` with `aria-current="page"`, consistent module titles between sidebar and mobile drawer, and subtle count badges (`Pending QA`, `Active Holds`).
   - Group modules into 4 clear categories (each filtered by `ACTOR_SHELLS[effectiveRole]`):
     - *Counter & Service*: Operations (`ops`), Walk-In Intake (`intake`), Quoting & POS (`pos`), Channels (`channels`)
     - *Workshop Floor*: Bench (`bench`), Quality Check (`qa`), Repair Guides (`tkms`)
     - *Stock & Reports*: Inventory (`inventory`), Reports (`analytics`)
     - *System*: Shop Admin (`admin`)
   - Mobile bottom bar (max 5 tabs, crisp 1-word labels that fit cleanly at 375 px — e.g. EN: `Ops`, `Intake`, `Bench`, `POS`, `More`; ID: `Antrean`, `Masuk`, `Meja`, `Kasir`, `Lainnya` — active top pill indicator, `env(safe-area-inset-bottom)` padding).
   - Add a visually-hidden `Skip to main content` link at top of `<body>`.

### Beginner-Friendly `#/login` Screen (`LoginScreen.tsx`)

- Remove `SRO v2.1.0 · Mobile-First Repair ERP & TKMS`, `SQLite WASM: ready`, and `"Authenticated against browser WASM SQLite users table."`.
- Lead with warm value copy: *"Workshop repair tracking, counter POS & customer updates"* / *"Sistem operasional bengkel HP, kasir & pelacakan servis"*.
- Highlight **4 Curated Starter Journeys** (1-click launch with plain descriptions and `ArrowRight` affordance instead of `CheckCircle2`):
  1. **Front Desk / Counter** (`cs_sari` — *"Check in phones, send quotes & take payments"*) — highlighted as default recommended start.
  2. **Bench Technician** (`tech_budi` — *"Diagnose faults, follow repair steps & log checks"*)
  3. **Shop Owner / Manager** (`owner` — *"Monitor branches, margins & approve requests"*)
  4. **Customer Tracker** (`customer_dimas` — *"Track repair progress, approve quotes & pay"*)
- Tuck all **12 Demo Accounts** inside an expandable **"Explore All 12 Shop Roles"** accordion grouped by department (*Counter & Customer*, *Repair Floor (`L1`–`L4`, `Lead Tech`, `QC`)*, *Warehouse & Procurement*, *Platform Admin*).
- Clean Staff Sign-In form (empty or Front Desk default — never `superadmin` pre-fill — with `autoComplete`, `spellCheck={false}`, show/hide password toggle, and localized `role="alert"` validation).

### Consumer-Grade Customer Portal (`CustomerPortalShell.tsx`)

- Distinct light consumer header (no `#0f172a` dark ERP bar, no `SQLite` / policy chrome), plus a friendly `EmptyState` with Sign Out button when `!ticket` (fixing the blank `null` crash).
- **Fixed 9-Stage Timeline**: Map `triage_hold` and `awaiting_parts` onto the active milestone as clear amber/sky status callouts (never resetting to Step 1!), with distinct visual states for **Completed** (emerald check), **Current** (indigo active ring), and **Upcoming** (neutral dot) connected by a vertical rail.
- **Trustworthy Quote & QRIS Checkout**: Validate e-signature and decline reason with inline errors (`role="alert"`); show selected option + total price directly on the Approve CTA; gate QRIS payment to approved/ready tickets via a confirmation QRIS modal showing exact amount; surface confirmation feedback via viewport toast (`aria-live="polite"`).
- **Clean Consumer Copy & Chat**: Replace `"4-Valued Quality Check"`, `"Custody Verified"`, `"FRP / Activation Lock"`, and `"Simulate QRIS Payment"` with friendly customer phrasing; fix `"90h garansi"` → `"90 hari garansi"`; hide ticket `<select>` when `portalTickets.length <= 1`; style WhatsApp messages as incoming/outgoing bubbles with `Intl.DateTimeFormat` timestamps and linked `<label>`s.

### Unified Lifecycle & Navigation Flow

```mermaid
flowchart LR
    Login["#/login: 4 Starter Journeys"] --> Ops["Operations Hub (Live Queue + Detail Drawer)"]
    Login --> Portal["#/portal: Consumer Tracker (9-Stage Timeline + QRIS)"]
    Ops -->|"+ New Walk-In"| Intake["Intake 5-Step Wizard (Safety Gate + Consent + QR Slip)"]
    Intake -->|"Start Diagnosis →"| Bench["Bench Split-Pane Cockpit (Timers + Telemetry + SOP)"]
    Bench -->|"Draft Quote →"| Quote["POS 2-Step Quote Builder"]
    Quote -->|"Customer Approves"| Bench
    Bench -->|"Send to QA →"| QA["QA 3-Step Release Wizard (4-State Grid + Seal)"]
    QA -->|"Rework Needed"| Bench
    QA -->|"Go to Checkout →"| Checkout["POS 3-Step Pickup, Split Pay & Handover Wizard"]
    Checkout -->|"Warranty Return (Rp 0)"| Warranty["2-Step Warranty Claim Wizard"]
```

## 5. Form Wizards vs. Distraction-Free Workspaces Architecture

Guided multi-step form wizards enforce accuracy, safety ordering, and calm focus on **sequential, high-consequence flows**, while **high-frequency, monitoring, and non-linear tasks** remain single-screen distraction-free workspaces.

### Part A — Sequential Flows Redesigned as Guided Multi-Step Form Wizards (11 Flows)

| # | Module | Wizard Flow | Step Breakdown | UX & Bug Problems Solved |
| --- | --- | --- | --- | --- |
| **1** | **Intake** | **Walk-In Check-In, Safety & Custody** | **1.** Customer & Device (IMEI Luhn/CEIR check, clear stale GSMA on edit, zero fake pre-fills) → **2.** Safety First & Problem (`T01` Liquid / `T02` Swollen Battery before power-on; conditional Ownership/Stolen gate; bilingual symptom chips; price range) → **3.** Condition & Quick Check (keyboard-accessible 2D Wireframe, photo slots, accessories, "All Normal / Mark Exceptions" checklist) → **4.** Access & Customer Consent *(clean customer-facing screen)* (unchecked-by-default waivers, Repair Mode/Vault, required e-signature) → **5.** Review & Claim Slip (**persists all fields**, resets form, Triple QR slip + direct next-step CTAs) | Eliminates 55-input wall, fixes ~80% silent field loss, removes dangerous pre-checked consents/mitigation, merges Walk-In + Triage dead ends |
| **2** | **QA** | **Quality Check, Disposition & Release** | **1.** Functional Verification (single-control 4-state pill row — removes duplicate `<select>` — inline `blockReason` directly under row, no auto-passed fallbacks) → **2.** Issue Disposition *(auto-skipped if all pass)* (Regression Waiver OR Coded Internal Rework + Calibration verification) → **3.** Seal, Disclosures & Sign-Off (persisted & validated LCI, Tamper Seal, IP/Non-OEM check, locked authenticated QC-1/QC-2 actor + `"Go to Checkout →"`) | Eliminates 75-control grid & 8 stacked banners; stops silent loss of LCI/Tamper Seal/IP disclosures; locks Four-Eyes identity |
| **3** | **POS** | **Pickup Checkout, Co-Test & Handover** | **1.** Bill & Add-Ons (real searchable ticket picker, repair summary, add/**remove** accessories, clamped discount, deposit credit wired into `processPosCheckout`) → **2.** Split Payment & Receipt (presets, live Remaining Due/Change, Thermal/PDF receipt) → **3.** Customer Co-Test & Handover (unchecked co-tests synced to `qc3By`, masked OTP input [no exposed badge/placeholder], passcode purge, Digital Warranty Card) | Fixes hardcoded 4-ticket bug, checkout cart/discount drop, cross-ticket state leak, and exposed OTP; unifies Tab 2 & Tab 3 |
| **4** | **POS** | **Quotation Builder & Dispatch** | **1.** Build Pricing Tiers (with live BER >65% alert & Trade-In branch) → **2.** Customer Preview & Send (merges redundant inline + FormSheet + EU modal; 1 confirmed Decline modal) | Eliminates 10 competing Tab 1 CTAs and duplicate Reject vs. Decline flows |
| **5** | **POS** | **Warranty Return Claim (`Rp 0`)** | **1.** Eligibility & Tamper Seal Check → **2.** New Symptom & Owner Approval Submit | Prevents accidental 1-click ticket spawning without exclusion checks |
| **6** | **Bench** | **Mid-Repair Exception Sub-Flows** *(on-demand modal)* | **1.** Select exact SKU/Part (no hardcoded `skus[0]`) & real reason → **2.** Confirm RMA / Breakage / Escalation impact | Removes permanent red/amber cards and 1-click unconfirmed ledger mutations |
| **7** | **Inventory** | **PO Creation & Receive GRN** | **Create PO**: SKU/Supplier → Qty, Cost & Deposit Preview → Submit<br>**Receive GRN**: Verify Received Qty → Flag DOA to Vendor RMA → Enter Serials & Confirm | Prevents 1-click blind stock receipts and connects DOA directly to RMA |
| **8** | **Inventory** | **Stock Opname Count** | **1.** Branch & SKU(s) → **2.** Physical Count (live variance) → **3.** Mandatory Reason & Submit for Owner Sign-Off | Supports multi-SKU audit sessions with variance preview before approval |
| **9** | **Inventory** | **Multi-Branch Stock Transfer** | **1.** Source Branch & SKU (live available) → **2.** Destination & Qty → **3.** Confirm Dispatch | Prevents overdrafts and same-branch transfers |
| **10** | **Channels** | **Channel Intake & Dispatch Flows** | **Mail-In**: Courier/Resi → Hard-gated 4-pt Unboxing Video → Link Ticket<br>**Trade-In**: 80-pt Grade → Buyback Offer → NIST Wipe & Disposition<br>**On-Site / Outsource**: Ticket/Address/Vendor → Checklist/SLA (`createMetaField2`) → Dispatch | Fixes shared cross-order local state bug and missing `createMetaField2` inputs |
| **11** | **TKMS & Admin** | **Governance & Knowledge Wizards** | **Promote Ticket to Tip**: Select Ticket → Plain Symptom/Fix → Submit<br>**Add Staff Member**: Identity → Role & Live Permission Preview → Branch & Password<br>**UU PDP Erasure**: Inspect Retained Invoices → Legal Reference & Reason → Confirm Erasure | Eliminates hardcoded scope tuple and dangerous 1-click red DSR erasure |

### Part B — Distraction-Free Workspaces & Dashboards (Explicitly NOT Wizards)

1. **Operations Hub (`OpsModule`)**:
   - Clickable branch-scoped KPI strip, 5–6 active Kanban lanes (hiding `closed` by default behind a toggle) + List + Workload views with full action parity, clean cards (1 stage-contextual primary CTA + compact safety/SLA pills), click-to-open **Slide-Over Ticket Detail Drawer** (Edit, Reassign, Stage, Archive, persisted Preempt), prominent `+ New Walk-In` CTA, and the relocated **Uncollected / Aging (`>30/60/90d`)** queue.
2. **Bench Cockpit (`BenchModule`)**:
   - Persistent split-pane interactive workspace (stage-aware default tab `diagnosis` vs `execution`); compact 1-line Tier Badge popover replacing the 4-card static legend & 4 locked walls; 1 unified `"Escalate to L2/L3/L4"` bar with accurate copy; single telemetry & repair forms (removing duplicates); real `setInterval` Soak & Timebox timers; Preflight-gated SOP checkboxes; auto-docked collapsible Right Reference Rail (KB Guide, keyboard-accessible SVG Screw Map, Diode Reference); direct `"Draft Quote →"` and `"Send to QA →"` handoffs.
3. **Retail Quick Sale & Shift Cash-Up (`PosModule`)**:
   - Fast 1-screen **Accessory Sale** (10-second counter checkout) and a separate **End-of-Shift Cash-Up** drawer detached from live customer billing.
4. **Inventory Workspace (`InventoryModule`)**:
   - Role-scoped tabs (`Stock & Jigs` vs `Suppliers, PO & RMA`), explicit header **Ticket Context** picker (removing hidden `activeTicketId` and `'TKT-2026-002'` fallback), hide `Serialized PartInstances` when `batch_sku` mode is active, allow editing `Compatible Models`, add `EmptyState` across all tables/lists.
5. **TKMS Playbook Reader (`TkmsModule`)**:
   - Distraction-free master-detail split Playbook Reader (inline detail pane with Back breadcrumb instead of modal) + search + collapsible filter drawer (removing 15-pill wall); fix RAG matched claims rendering; relocate `Ontologist Dev-Mode`, `SKOS IRIs`, `Topology SVG`, `Scraper AI`, and `VisitSnapshot JSON-LD` into a Lead-Tech/Superadmin **"Ontology & Dev Tools"** tab; restrict `tkmsMode` policy switch and Claim deletion appropriately.
6. **Executive Analytics Dashboard (`AnalyticsModule`)**:
   - Segment into 3 clean tabs (`Overview`, `Commissions`, `Tax & Accounting Export`), add Branch + Date-Range filters, fix 5-card KPI grid orphan (`3×2` or `4` primary KPIs), fix cramped nested 4-col financial layout, populate technician roster dynamically from store users, **enforce `isCostMasked` inside CSV export/preview AND profit-split commissions**, replace dark `<pre>` CSV wall with a formatted preview table + optional raw toggle, and fix `handleCopyCsv` catch feedback.
7. **Governance Admin Console (`AdminModule`)**:
   - Split the 6-subsystem Overview into 5 focused tabs: **Approvals** (unified inbox defaulting to `Pending` with human-readable kinds), **Shop Settings** (plain-language grouped policy cards with zero `"Sol61 / Qw4M"` or `"8 Researcher Tensions"`), **Users & Branches** (complete 12-role RBAC matrix, mobile cards, password reveal toggle, branch guard tooltip), **Compliance & Audit** (searchable Audit Log + UU PDP Wizard), and **System Diagnostics** (Superadmin-only: Offline Sync + SQLite Inspector with confirmation modals on `Reset Demo DB` and `Import .sqlite`).

## 6. UX Copywriting & Bilingual (`EN / ID`) Style Guide

### Core Copy Rules

- **Active, concrete verbs**: `"Save Quotation"`, `"Verify & Release"`, `"Send to Quality Check"` instead of `"Persist"`, `"Execute"`, or `"Continue"`.
- **Three-part errors**: State what happened, why, and how to fix it in plain language (never DB constraints like `chk_block_reason_required` or `"Validation error"`).
- **Mark optional fields**: Label optional inputs `(Optional)` / `(Opsional)` rather than peppering every required field with `*`.
- **Zero raw internal symbols in primary copy**: Format all status pills via `StatusBadge`, move `KB-Cxx-xx` / `SRO` / `EOLState` tokens into secondary monospace tags or Technical Details, wrap IDs/brands in `translate="no"`, and use typographic `…`.
- **Consistent Bilingual Glossary**: Standardize Indonesian to `Diagnosis` (not `Diagnosa`), `Triase` (not `Tahan Triage`), `Pengadaan` (without English parentheticals), and spell out `hari` / `jam` (never ambiguous `90h`). Sync `<html lang>` dynamically.

### Concrete Before → After Copy Matrix

| Location / Context | Current (Confusing / Jargon) | Proposed EN | Proposed ID |
| --- | --- | --- | --- |
| Login Subtitle | `SRO v2.1.0 · Mobile-First Repair ERP & TKMS` | `Workshop operations, counter POS & repair tracker` | `Operasional bengkel HP, kasir & pelacakan servis` |
| Admin Settings Title | `Contesting Policy & Mode Switcher (8 Researcher Tensions)` | `Shop Operating Policies` | `Kebijakan Operasional Toko` |
| Policy Option Tags | `Sol61 / Qw4M`, `Arg4 / GLM53` | *(Removed completely)* | *(Dihapus sepenuhnya)* |
| POS BER Warning | `EconomicDeath (BER) Check — BER Alert: 72% > 65%` | `Repair Cost Alert: 72% of device value (above 65% limit)` | `Peringatan Biaya: 72% dari nilai HP (melebihi batas 65%)` |
| POS Aging Bucket | `>90d (Hibernation EOL)` | `Uncollected >90 Days` | `Tidak Diambil >90 Hari` |
| POS Shift Close | `Blind Shift Cash-Up` / `Tutup Shift Kasir (Buta)` | `End-of-Shift Cash Count` | `Tutup Shift Kasir (Hitung Mandiri)` |
| Intake Symptom Section | `2. Two-Layer Layman Symptom Mapper (SRO v2.1.0)` | `Reported Problem & Quick Symptoms` | `Keluhan & Gejala Cepat` |
| QA Validation Error | `blockReason is required when setting "unable_to_test" (chk_block_reason_required)` | `Please enter why this check could not be tested.` | `Mohon tulis alasan mengapa pemeriksaan ini tidak dapat diuji.` |
| Portal Timeline Step | `Checked In & Custody Verified` / `4-Valued Quality Check` | `Checked In & Inspected` / `Final Quality Check` | `Diterima & Diperiksa` / `Uji Kualitas Akhir` |
| Portal Warranty Unit | `90h garansi · ~4j estimasi` | `90 days warranty · ~4 hr estimate` | `90 hari garansi · estimasi ~4 jam` |
| Channel Status Button | `in_bench_repair` / `otp_handover_done` | `In Repair` / `Handed Over (OTP)` | `Sedang Diperbaiki` / `Diserahkan (OTP)` |
| Ledger / Rework Tags | `SHOP_DAMAGE` / `PART_DEFECT` / `Pending_Return` | `Workshop Breakage` / `Defective Part` / `Pending Return` | `Kerusakan Meja Teknisi` / `Suku Cadang Rusak` / `Menunggu Retur` |

## 7. Master Bug & Safety/Security Remediation Ledger (Scope A2)

| Module / File | Severity | Root Cause in Baseline (`fbabade`) | Required Fix & Target Phase |
| --- | :---: | --- | --- |
| `IntakeModule.tsx` | **4** | `createIntakeTicket()` drops checklist, wireframe, LCI, photos, accessories, ConsentGate, e-signature, and DeviceAccess passcode; pre-fills fake IMEI, photos, consents, `pass` checks, and safety mitigation; stale GSMA on IMEI edit | Persist all 5 wizard steps into `VisitSnapshot` / `RepairTicket`; start with clean empty inputs & unchecked consents/mitigation; reset form after creation; clear GSMA on IMEI change (**Phase 1C**) |
| `PosModule.tsx` | **4** | Hardcoded 4-ticket selector blocks new tickets; `processPosCheckout` drops `retailCart`, discount & deposit; local state leaks across ticket switches; pickup OTP printed in badge & placeholder; cart items cannot be removed; co-tests pre-checked | Replace with searchable live ticket picker; wire cart/discount/deposit into checkout; reset state on ticket switch; mask/hide expected OTP; allow cart item removal; uncheck co-tests by default (**Phase 1C**) |
| `CustomerPortalShell.tsx` | **4** | `TIMELINE_STEPS` omits `triage_hold` & `awaiting_parts` (resets to Step 1); active step styled identical to completed; `if (!ticket) return null` blanks page; silent empty decline failure; unguarded 1-click QRIS on estimates | Map all 9 stages properly with Distinct Completed/Active/Upcoming states; render `EmptyState` when `!ticket`; add inline decline/e-sign validation; gate QRIS with confirmation sheet on approved/ready tickets (**Phase 1B**) |
| `AnalyticsModule.tsx` | **4** | CSV preview/download & profit-split commissions expose unmasked COGS/`SHOP_DAMAGE` to masked roles; metrics ignore branch/date; hardcoded 4 techs; `handleCopyCsv` sets copied on error | Mask COGS, damage, and profit-split rows whenever `isCostMasked` is true; add Branch & Date-Range filters; read tech roster from store users; fix copy catch branch (**Phase 1C & 2B**) |
| `AdminSqliteTab.tsx` / `AdminModule.tsx` / `App.tsx` | **4** | `Reset Demo DB`, `Import .sqlite`, and `Execute DSR PII Erasure` execute immediately with zero confirmation; Owner sees locked SQLite tab; RBAC matrix omits 4 roles | Guard DB Reset, `.sqlite` Import, and DSR Erasure with `ConfirmActionModal`/wizard; hide SQLite/Diagnostics from non-Superadmin; complete 12-role RBAC matrix (**Phase 1B, 1C & 2B**) |
| `ChannelsModule.tsx` | **4** | Single `unboxingChecks`, `vanStockChecked`, `refurbRoute` shared across all orders; missing `createMetaField2` input; unenforced unboxing gate; free-text status input; unconfirmed quote decline | Store checklists/routes per order ID; render `createMetaField2` in wizard; enforce unboxing gate; use `<select>` for status; confirm quote decline (**Phase 1C & 2B**) |
| `BenchModule.tsx` | **4** | Timebox is a range slider; Soak timer has no `setInterval` (`Pause` adds `+15s`); `defaultSku = skus[0]` corrupts SKU attribution; 1-click unconfirmed DOA RMA / Breakage; SOP ignores Preflight gate; wrong L1 escalation label | Implement real `setInterval` timers; require explicit SKU selection; guard DOA/Breakage with 2-step modal; lock SOP behind Preflight; fix L1 copy; scope local state per ticket (**Phase 2A**) |
| `QaModule.tsx` | **4** | LCI, Tamper Seal, and IP/Non-OEM disclosures discarded & unenforced; free-text approver names allow Four-Eyes spoofing; auto-passed fallback outcomes; duplicate QC-3 | Persist & enforce disclosures in `submitQaSignoff()`; lock approver name to authenticated user; initialize untouched checks neutrally; sync QC-3 from POS Handover (**Phase 1C**) |
| `OpsModule.tsx` | **3** | `urgent_walkin` Preempt cannot clear & resets on unmount; KPI strip ignores `branchFilter`; `lead-tech-arif` vs `USR-LEAD` mismatch splits workload | Persist Preempt on ticket record; scope KPIs to active filters; unify Lead Tech ID; open Ticket Detail Drawer on click (**Phase 2A**) |
| `TkmsModule.tsx` | **3** | `ragResult.matchedClaims` counted but never rendered; any role can flip `tkmsMode` policy & edit/delete KB claims; hardcoded scope tuple on promotion | Render matched claims list; restrict policy toggle & destructive claim edits by role; add real ticket selector in Promote Wizard (**Phase 2B**) |

## 8. 3-Phase Implementation Roadmap

### Phase 1 — Critical Foundations, Shell Navigation, Safety & Core Frontline Wizards
*Goal: Lift usability score from `2 / 10` to `~7 / 10` by eliminating catastrophic UX, accessibility, safety, and data-loss blockers.*

1. **1A. Design System & Accessible Primitives**
   - Install `@fontsource/plus-jakarta-sans` & `@fontsource/jetbrains-mono` in [prototype/package.json](../prototype/package.json); update [prototype/index.html](../prototype/index.html) (`viewport-fit=cover`, `theme-color`, dynamic `lang` & `<title>`).
   - Define Crisp Daylight Workshop tokens, typography floor (`>= 12px`), `16px` mobile inputs, `tabular-nums`, `:focus-visible`, and `prefers-reduced-motion` rules in [prototype/src/index.css](../prototype/src/index.css).
   - Upgrade `Modal`, `FormSheet`, `ConfirmActionModal`, `ApprovalDecisionModal`, and add `Button`, `FormField`/`Input`/`Select`/`Textarea`, `Tabs`, `StatCard`, `StatusBadge`, `Toast`, `StepperWizard`, and `SlideOverDrawer` in [UiPrimitives.tsx](../prototype/src/components/UiPrimitives.tsx).
2. **1B. Clean App Shell, Guided Login & Consumer Customer Portal**
   - Refactor [App.tsx](../prototype/src/App.tsx) to single-row light topbar + Global Quick Search + Unified Approvals Drawer + quiet Demo Tools menu (with guarded `Reset Demo DB`), grouped `<a href>` sidebar, crisp 1-word mobile bottom bar with safe-area padding, and shared `ImpersonationBar`.
   - Redesign [LoginScreen.tsx](../prototype/src/components/LoginScreen.tsx) & [rbac.ts](../prototype/src/auth/rbac.ts) descriptions around 4 starter journeys + expandable 12-role drawer with no `superadmin` default.
   - Refactor [CustomerPortalShell.tsx](../prototype/src/components/CustomerPortalShell.tsx) with consumer light theme, 9-stage timeline fix, `!ticket` empty state, inline validation, gated QRIS confirmation sheet, and viewport toast.
3. **1C. Critical Bug Fixes & Core Frontline Wizards**
   - Convert [IntakeModule.tsx](../prototype/src/modules/intake/IntakeModule.tsx) to the **5-Step Walk-In Wizard** (persisting all fields, zero fake defaults, integrated T01–T08 triage & next-step handoff).
   - Convert [QaModule.tsx](../prototype/src/modules/qa/QaModule.tsx) to the **3-Step QA Release Wizard** (single 4-state pill row, persisted disclosures, locked Four-Eyes identity).
   - Convert [PosModule.tsx](../prototype/src/modules/pos/PosModule.tsx) to the **3-Step Checkout & Handover Wizard** + **2-Step Quote Wizard** + **2-Step Warranty Wizard** (live searchable ticket picker, cart/discount/deposit wiring, cart removal, hidden OTP, state reset).
   - Patch **Analytics CSV/commission masking leak** ([AnalyticsModule.tsx](../prototype/src/modules/analytics/AnalyticsModule.tsx)), **Admin/SQLite/DSR confirmation guards** ([AdminSqliteTab.tsx](../prototype/src/modules/admin/AdminSqliteTab.tsx), [AdminModule.tsx](../prototype/src/modules/admin/AdminModule.tsx)), and **Channels per-order state + `createMetaField2` input** ([ChannelsModule.tsx](../prototype/src/modules/channels/ChannelsModule.tsx)).

### Phase 2 — Module Workspaces, Secondary Wizards & Bilingual Copy Refinement
*Goal: Lift usability score from `~7 / 10` to `~9 / 10` across every operational, back-office, and governance screen.*

1. **2A. Frontline Workspaces**: Redesign [OpsModule.tsx](../prototype/src/modules/ops/OpsModule.tsx) (clickable branch-scoped KPIs, clean cards with 1 contextual CTA, Slide-Over Ticket Detail Drawer, `+ New Walk-In`, persisted Preempt, relocated Aging queue) and [BenchModule.tsx](../prototype/src/modules/bench/BenchModule.tsx) (stage-aware default tab, auto-docked Reference Rail, real `setInterval` timers, explicit SKU picker, 1 compact Escalation bar, 2-step DOA/Breakage modal, Quote/QA handoffs).
2. **2B. Back-Office Workspaces & Wizards**:
   - [InventoryModule.tsx](../prototype/src/modules/inventory/InventoryModule.tsx): Role-scoped tabs, header Ticket Context picker, batch-mode PartInstance hiding, editable Compatible Models, PO/GRN/Opname/Transfer wizards, empty states.
   - [ChannelsModule.tsx](../prototype/src/modules/channels/ChannelsModule.tsx): 3-step Mail-In / Trade-In / On-Site / Outsource wizards, human status labels, constrained status `<select>`, confirmed quote decline.
   - [TkmsModule.tsx](../prototype/src/modules/tkms/TkmsModule.tsx): Master-detail Playbook Reader with Back navigation, collapsible filter drawer, rendered RAG claims, role-gated **Ontology & Dev Tools** tab, Ticket-to-Tip wizard.
   - [AnalyticsModule.tsx](../prototype/src/modules/analytics/AnalyticsModule.tsx): 3-tab Executive Dashboard (`Overview`, `Commissions`, `Tax & Accounting Export`), Branch + Date-Range filters, symmetric KPI & margin grids, dynamic tech roster, formatted CSV preview table.
   - [AdminModule.tsx](../prototype/src/modules/admin/AdminModule.tsx), [AdminApprovalsTab.tsx](../prototype/src/modules/admin/AdminApprovalsTab.tsx), [AdminUsersTab.tsx](../prototype/src/modules/admin/AdminUsersTab.tsx): 5-tab Governance Console, unified Pending-first Approvals, plain-language Shop Settings, complete 12-role RBAC matrix, Add Staff & UU PDP Erasure wizards, Superadmin-only Diagnostics tab.
3. **2C. Bilingual (`EN / ID`) Copy & Glossary Alignment**:
   - Centralize all UI strings into [translations.ts](../prototype/src/i18n/translations.ts), fix all untranslated ID forms/modals and `hari`/`jam` units, migrate `formatIdr` to `Intl.NumberFormat`, add `translate="no"` tokens, and add a UI presentation note to [GLOSSARY.md](../GLOSSARY.md).

### Phase 3 — Polish, Micro-Interactions, Performance & Documentation Sweep
*Goal: Achieve `10 / 10` craft, keyboard completeness, and documentation parity.*

- Consistent `hover:` / `active:` feedback and explicit `prefers-reduced-motion` transitions (zero `transition-all`).
- Lazy-load the 10 module views via `React.lazy` + `Suspense` with calm skeleton states (while preserving `moduleLoader.ts` metadata discovery for `moduleLoader.test.ts`).
- URL query-param sync for active module sub-tabs & filters; keyboard navigation on SVG Wireframe, Screw Map, and Topology Graph (`Enter`/`Space` + `aria-label`); `aria-hidden="true"` audit across every Lucide icon; WhatsApp chat bubbles with `Intl.DateTimeFormat` timestamps; consistent `EmptyState` across all zero-row states.
- Execute the scoped staleness sweep across [docs/user-guide/](./user-guide/README.md), [docs/technical/](./technical/README.md), [docs/prototype-spec.md](./prototype-spec.md), and [docs/CHANGELOG.md](./CHANGELOG.md) as required by [docs/README.md](./README.md).

## 9. Test Maintenance & Verification Matrix

Existing unit/contract suites ([moduleLoader.test.ts](../prototype/src/modules/moduleLoader.test.ts), [sqliteEngine.test.ts](../prototype/src/db/sqliteEngine.test.ts), [shopStore.test.tsx](../prototype/src/store/shopStore.test.tsx)) remain untouched unless store payload expansions require additive coverage. Across the 11 UI suites (`88` total tests at `fbabade`), coordinate selectors and humanized copy intentionally per phase:

| Test Suite | Anchors to Preserve | Assertions Needing Intentional Co-Update |
| --- | --- | --- |
| [rbac.test.tsx](../prototype/src/auth/rbac.test.tsx) | `topbar-primary`, role logins, negative `SQLite WASM` check in portal, `View As Role`, `Exit View-As`, `Sign Out` | `topbar-context` removal; humanized login & portal copy (`4-Valued` / `Simulasi Bayar QRIS`); expanded starter/roster login layout |
| [OpsModule.test.tsx](../prototype/src/modules/ops/OpsModule.test.tsx) | `kanban-col-*`, `solo-counter-cockpit`, `pending-approvals-card`, `approval-item-*`, `bg-indigo-600` on Reassign (if kept or updated in lockstep) | Card actions moved into Slide-Over Ticket Detail Drawer; humanized priority & `LOCK_HOLD` labels |
| [IntakeModule.test.tsx](../prototype/src/modules/intake/IntakeModule.test.tsx) | `qr-custody-slip`, `selected-ticket-summary`, `SafetyHold` alert | 5-step wizard navigation between customer/safety/condition/consent/QR slip; humanized `ownershipVerified`, `stolenCheckPassed`, `repair_mode_only` |
| [BenchModule.test.tsx](../prototype/src/modules/bench/BenchModule.test.tsx) | `5-Stage DCPS Boot Cascade`, `KB-C04-02`, `KB-C02-02`, `HEAT GUN PROHIBITED` | Auto-docked split pane (`tablet-split-view`); single telemetry/repair forms; 2-step DOA/Breakage confirmation; humanized `redOnGround` / `H = ... bits` |
| [PosModule.test.tsx](../prototype/src/modules/pos/PosModule.test.tsx) | Split Cash/QRIS math, `Rp 0` Warranty Return creation, BER warning, `Cost/Margin Hidden` | Replace 4 hardcoded ticket buttons with live ticket selector; 3-step Checkout & Handover wizard; unified Decline Quote confirmation |
| [QaModule.test.tsx](../prototype/src/modules/qa/QaModule.test.tsx) | `four-eyes-banner`, `qc-checkpoint-mic`, `REGRESSION HARD BLOCK`, `min-h-[40px]` on `Pass` | 3-step wizard progression; removed duplicate `<select>`; humanized `blockReason` & `requiresCalibration`; locked approver identity |
| [InventoryModule.test.tsx](../prototype/src/modules/inventory/InventoryModule.test.tsx) | `sku-available-*`, `sku-row-*`, `jig-card-*`, `po-card-*`, `rma-card-*` | Explicit Ticket Context selector; PO/GRN/Opname confirmation steps; role-scoped tab visibility |
| [TkmsModule.test.tsx](../prototype/src/modules/tkms/TkmsModule.test.tsx) | `tkms-category-pills` (`overflow-x-auto`), `kb-claim-card-*`, `SRO Topology Graph` | Collapsible filter drawer / inline reader replacing playbook modal; `Ontologist Dev-Mode` moved to role-gated tab |
| [ChannelsModule.test.tsx](../prototype/src/modules/channels/ChannelsModule.test.tsx) | NIST certificate & 3-tier quote flow, archive workflow | Humanized channel status labels replacing `in_bench_repair` / `returned`; 3-step channel modals |
| [AnalyticsModule.test.tsx](../prototype/src/modules/analytics/AnalyticsModule.test.tsx) | `rework-pareto-card`, `commission-engine-card`, `fin-*`, `Rp ••••••` masking | 3-tab Executive Dashboard; masked CSV preview (`Rp ••••••`) for non-financial roles |
| [AdminModule.test.tsx](../prototype/src/modules/admin/AdminModule.test.tsx) | `policy-card-*`, `admin-users-panel`, `user-row-*`, `admin-approvals-panel`, `admin-sqlite-panel`, `sql-results` | Confirmation modals before `Reset Demo DB`, `Import .sqlite`, and DSR Erasure; removed `Sol61 / Qw4M`; Approvals defaulting to `Pending` |

### Per-Phase Verification Gates

Run after every phase inside `prototype/` (Windows PowerShell):

```powershell
npm.cmd run typecheck
npm.cmd test -- --run
$env:GITHUB_PAGES='true'; npm.cmd run build:pages
```

Plus interactive browser checks at **375 px** (mobile), **768 px** (tablet), and **1280 px** (desktop) in both `EN` and `ID`, verifying keyboard Tab/Escape traversal, zero `404`/console errors, and key journeys across Front Desk (`cs_sari`), Bench (`tech_citra`/`tech_budi`), QC (`qc_nadia`), Owner (`owner`), Superadmin (`superadmin` + View-As), and Customer (`customer_dimas`).

## 10. Open Review Checkpoints Before Implementation

Resolved by the user on `2026-11-29`:

1. **Primary Accent & Font Pairing**: **Deep Indigo (`#4338CA`)** primary brand accent + **`@fontsource/ibm-plex-sans` + `@fontsource/ibm-plex-mono`** offline font pairing.
2. **Phase Priority / Ordering**: Execute sequentially **Phase 1 → Phase 2 → Phase 3**.
3. **Execution Workflow**: Implement phase-by-phase directly on branch `ui_ux_improvement_plan`.
