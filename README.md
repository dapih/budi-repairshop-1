# Budi Repair Shop — Mobile-First Repair ERP & SRO v2.1.0 Prototype

An interactive, stateful **mobile-first** web prototype for an Indonesian smartphone repair shop (**Budi Repair Shop**), synthesizing all operational, diagnostic, inventory, knowledge-management, extended-channel, and governance proposals from `initial-sources/previous-brainstorming/` (`research-lanjut/` and `council-results/`).

- **Live Demo (GitHub Pages)**: https://dapih.github.io/budi-repairshop-1/
- **UI System**: **Crisp Daylight** light workspace (`#F8FAFC` / `#FFFFFF` / Deep Indigo `#4338CA`), self-hosted IBM Plex Sans & Mono typography, guided multi-step wizards (`Intake`, `QA`, `POS` Checkout & Warranty), and Human-First Progressive Disclosure across `EN / ID`
- **Ontology & Knowledge Base**: Full **SRO v2.1.0** bilingual (`@en` / `@id`) corpus (14 categories, 68 playbooks, 8 Layer 0.5 triage steps, 10 topology edges, 35 SKOS glossary terms, 4 technician skill levels)
- **Persistence**: Zero-backend **WASM SQLite (`sql.js`)** with 27 normalized tables persisted in browser IndexedDB (`budi-repair-sqlite-v2`), plus full `.sqlite` export/import restoration and confirmed Reset Demo DB
- **Currency & Locale**: Indonesian IDR (`Rp`) with live `EN / ID` language toggle (defaults to `EN`)

---

## 9-Actor Demo Login Accounts

All seeded demo accounts use password **`budi123`**, or can be launched directly from the 4 starter persona cards (or the expandable **Explore All 12 Shop & Admin Roles** accordion) on `#/login`:

| Actor Interface | Username | Role Code | Primary Scope & Authority |
|---|---|---|---|
| **Superadmin** | `superadmin` | `superadmin` | All 10 modules, all branches, User/Role CRUD, SQLite WASM Inspector, View-As impersonation |
| **Owner / Manager** | `owner` | `owner` | Multi-branch oversight, margins, analytics, commissions, commercial approvals (PO, Opname, Warranty `Rp 0`) |
| **Front Desk / CS** | `cs_sari` | `front_desk` | Counter intake, Layer 0.5 triage, quoting, split POS checkout, handover, comms (costs/margins masked) |
| **Lead Technician** | `lead_arif` | `lead_tech` | Supervises L1–L4 techs & QC, reassigns bench queue, approves QA pre-existing exceptions & KB claims |
| **Technician (`L1`–`L4`)** | `tech_citra` (`L1`), `tech_andi` (`L2`), `tech_budi` (`L3`), `tech_budi_l4` (`L4`) | `tech_l1`..`tech_l4` | Tier-scoped bench cockpit (SOPs, DCPS/Diode telemetry, `QC-1` self-check, TKMS) |
| **QC / Tester** | `qc_nadia` | `qc_tester` | Independent Four-Eyes `QC-2` workstation, 4-valued QC diff, Regression Hard Block, coded `Internal Rework` |
| **Warehouse (Gudang)** | `gudang_agus` | `warehouse` | Physical stock ledger, serial reservations, branch transfers, Stock Opname, GRN receive, donor boards, test jigs |
| **Procurement** | `proc_maya` | `procurement` | Suppliers & defect scorecards, PO create/edit/cancel, special-order deposits, Vendor RMA credits |
| **Customer Portal** | `customer_dimas` | `customer_portal` | Standalone mobile tracker (`#/portal`) — timeline, multi-tier quote approve/decline, QRIS checkout, warranty card |

---

## Key Capabilities

1. **Mobile-First Crisp Daylight Shell (`prototype/src/App.tsx`)**: Single-row sticky topbar with global quick search (`Ctrl/Cmd+K`), Branch selector, `Demo Tools` dropdown, sticky mobile bottom tab bar, slide-over drawer, standalone `LoginScreen` & `CustomerPortalShell`, dual `?module=` + hash routing (`#/login`, `#/portal`, `#/<module>`), and accessible `<dialog>` / `FormSheet` / `StepperWizard` / `SlideOverDrawer` primitives.
2. **27-Table WASM SQLite Engine (`prototype/src/db/`)**: Real in-browser SQLite (`public/sql-wasm.wasm` loaded locally, zero CDN), Superadmin-only **System Diagnostics** SQL query runner, full `.sqlite` binary export/import restoration (backward-compatible with older 24-table backups), and IndexedDB persistence.
3. **5 Audited Approval Workflows**: Quotations (Customer/CS), Purchase Orders & Stock Opname Variances (Owner/Superadmin), `Rp 0` Warranty Return Coverage (Owner/Superadmin), QA Pre-Existing Exceptions (Lead Tech/Owner/Superadmin), and KB Claim Promotions (Lead Tech/Owner/Superadmin).
4. **Shop Operating Policies (`Admin & Shop Settings`)**: Live toggles for 8 operational shop policies (*Multi-Role vs. Solo-Counter*, *Repair Mode vs. Passcode Vault*, *Hard Gates vs. Flexible Kanban*, *Serialized PartInstance vs. Batch SKU*, *Link-First Safe References vs. Structured Assist Capture*, *WhatsApp vs. SMS/Email vs. Manual*, *Multi-Tier vs. Single Quote*, *Special-Order Deposits*).
5. **Pre-Seeded Indonesian Scenarios (`TKT-2026-001`..`009`)**: Swollen Li-ion (`KB-C02-02` B3 hazmat gate), Liquid + `VDD_MAIN` board short (`KB-C04-02` + donor PMIC `U3300`), Display + Face ID multi-tier quote (`TKT-2026-003`), Google FRP `LOCK_HOLD` (`KB-C10-02`), Active Bench Repair (`TKT-2026-005`), 4-Valued QC Regression Hard Block (`TKT-2026-006`), Split Cash/QRIS Handover (`TKT-2026-007`), Linked `Rp 0` Warranty Return (`TKT-2026-008`), `EconomicDeath (BER)` (`TKT-2026-009`), plus Mail-In, On-Site, Trade-In/NIST 800-88 Refurb, B2B Fleet, Loaner, and L4 Outsource records.

---

## Local Development & Verification

> **Windows PowerShell note**: Use `npm.cmd` (not `npm` or `npx`) if `.ps1` script execution is restricted or if the workspace path contains `&`.

```powershell
cd prototype
npm.cmd install
npm.cmd run dev          # Copies sql-wasm.wasm & starts Vite dev server
npm.cmd run typecheck    # Runs tsc -b --noEmit
npm.cmd test -- --run    # Runs all 14 Vitest suites (87 tests)
npm.cmd run build:pages  # Chunked production build for GitHub Pages (/budi-repairshop-1/)
```

---

## Repository Documentation

- [docs/README.md](docs/README.md) — **Documentation Hub** (start-here portal routing non-technical users, developers, and AI agents across both tracks)
- [docs/user-guide/README.md](docs/user-guide/README.md) — **End-User Guidelines** (plain-language Quickstart, Role Workflows, Task How-Tos, Concepts, Scenario Walkthroughs, Feature Reference, and Troubleshooting across all 9 actors)
- [docs/technical/README.md](docs/technical/README.md) — **Technical Documentation** (local setup, architecture & ADRs, 27-table SQLite & domain specs, developer/AI-agent workflows, and technical limitations)
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — **Release & Documentation Changelog** (prototype commit history and documentation bundle versions)
- [GLOSSARY.md](GLOSSARY.md) — Canonical single-context domain vocabulary & 9-actor roles
- [docs/prototype-spec.md](docs/prototype-spec.md) — Full architecture, schema, RBAC, and module specification
- [docs/adr/](docs/adr/) — Architecture Decision Records (`0001`–`0003`)
- [docs/agents/](docs/agents/) — Engineering skill configuration (`issue-tracker.md`, `triage-labels.md`, `domain.md`)
- [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) — Automated GitHub Pages build & deploy workflow
- `initial-sources/` — Preliminary research reports (`research-lanjut/`) and finalized SRO v2.1.0 ontology artifacts (`council-results/`)
