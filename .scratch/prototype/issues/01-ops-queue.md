# Ticket 01: Operations Hub & Queue (`t01-ops-queue`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `ops` module (`OpsModule`) providing Kanban, List, Technician Workload, Aging/Overdue Queue, Urgent Walk-in Preemption, SLA Auto-Pause indicators, and Solo-Counter Unified View (`shopMode === 'solo_counter'`).

## Exclusive Files Owned
- `prototype/src/modules/ops/OpsModule.tsx`
- `prototype/src/modules/ops/OpsModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/ops/`)

**BOUNDARY:** Read-only access to `src/store/shopStore.tsx`, `src/types/domain.ts`, `src/components/UiPrimitives.tsx`, `src/i18n/translations.ts`. NEVER modify files outside `prototype/src/modules/ops/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'ops'`, `order: 1`, bilingual titles (`Operations Hub & Queue` / `Pusat Operasi & Antrean`), `iconName: 'LayoutDashboard'`.
2. **Multi-View Switcher**:
   - **Kanban Board**: Columns for ticket lifecycle stages (`intake`, `triage_hold`, `diagnosis`, `awaiting_approval`, `awaiting_parts`, `in_repair`, `qa_qc`, `ready_for_pickup`, `closed`). Respect `policy.workflowEnforcement`: in `hard_gates` mode, disable/warn free stage jumps and show gate reasons; in `flexible_kanban` mode, allow direct stage movement via `moveTicketStage`.
   - **Filterable List**: Filter by branch, stage, skill tier (`L1`–`L4`/`Outsource`), search by ticket ID/IMEI/customer/device.
   - **Technician Workload**: Group tickets by assigned technician (`Budi (L3)`, `Raka (L2)`, `Sinta (L1)`, `Hendra (L4)`), showing active capacity & SLA timers.
   - **Aging & Urgent Preemption**: Highlight overdue tickets, show SLA **Auto-Pause** badges on `awaiting_approval` / `awaiting_parts` / `triage_hold`, and provide a 1-click "Mark Urgent Walk-in Preempt" toggle.
3. **Solo-Counter Mode (`policy.shopMode === 'solo_counter'`)**: Display a compact unified Cashier + Tech cockpit strip combining quick ticket selection, instant jump buttons to Intake / Bench / POS, and pending customer approvals in one view.
4. Clicking any ticket selects it (`setSelectedTicketId`) and offers quick navigation buttons (`setActiveModule('intake' | 'bench' | 'pos' | 'qa')`).

## Verification Test (`prototype/src/modules/ops/OpsModule.test.tsx`)
1. Renders Kanban columns with seeded tickets (`TKT-2026-001`..`TKT-2026-009`), showing SLA pause indicator on `TKT-2026-003` (`awaiting_approval`) and Safety Hold badge on `TKT-2026-001`.
2. Switching view tabs (Kanban / List / Workload) filters and renders technician assignments.
3. In `hard_gates` vs `flexible_kanban` mode, verifies gate guard vs direct stage move.
4. Selecting a ticket updates `selectedTicketId` and switching `shopMode` to `'solo_counter'` renders the unified Solo-Counter cockpit.
