# ADR-0002: Nine-Actor RBAC Roster & Four-Eyes Approval Boundaries

- **Status**: Accepted
- **Date**: 2026-11-29

## Context
Preliminary research (`research-lanjut/`) and `council-results/` showed tensions between strict segregation of duties (fraud/safety controls) and small-shop ergonomics, plus the need for dedicated post-repair quality verification and technical leadership.

## Decision
Implement **9 distinct actor interfaces** (`superadmin`, `owner`, `front_desk`, `lead_tech`, `tech_l1..l4`, `qc_tester`, `warehouse`, `procurement`, `customer_portal`) in `prototype/src/auth/rbac.ts`, enforcing:
1. **Warehouse vs. Procurement split**: Warehouse owns physical custody, serials, GRN, test jigs, donor boards, and Stock Opname submissions; Procurement owns suppliers, POs, deposits, and Vendor RMAs.
2. **QC / Tester vs. Technician vs. Lead Technician**: Technicians execute repair actions and `QC-1`; independent `qc_tester` owns `QC-2` sign-off and coded `Internal Rework` rejections without waiving regressions; `lead_tech` supervises `L1`–`L4` & QC and approves technical queues (`qa_exception`, `kb_claim`).
3. **Commercial Approvals**: `owner` / `superadmin` approve `purchase_order`, `stock_opname` variances, and `Rp 0` `warranty_claim` coverage.
4. **Solo-Counter Escape Hatch**: Preserved in `PolicyConfig.shopMode === 'solo_counter'` so Owner/Superadmin can preview unified single-counter ergonomics.

## Consequences
- **Positive**: Every actor gets a tailored mobile-first interface and bottom navigation bar without clutter, while all 5 approval workflows leave hash-chained audit entries.
- **Trade-off**: Testing all workflows requires switching personas (mitigated by 1-click Quick Demo Login cards and Superadmin View-As impersonation).
