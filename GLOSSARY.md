# Budi Repair Shop — Domain Glossary (Single-Context)

Canonical vocabulary for the **Budi Repair Shop** prototype, aligned with **SRO v2.1.0** (`council-results/`) and the unified research synthesis (`research-lanjut/`). Every UI label, TypeScript symbol, spec, and test uses these exact terms.

---

## Core Operational Entities

- **`RepairTicket`**: Exactly one work-order record per customer device visit (`TKT-YYYY-NNN`), containing a `VisitSnapshot` and 1..N `ServiceIssue`s. Warranty returns never mutate a closed ticket; they create a new `RepairTicket` linked via `priorTicketId`. Active tickets are never hard-deleted; they are voided/archived with a mandatory `archiveReason`.
- **`VisitSnapshot`**: Version-pinned (`ontology_version`, `policy_version`), immutable point-in-time device state captured per visit (hardware identifiers, battery SoH, lock states, technical clearance, estimated cost, `pii_redacted` export projection). Mutable state is never attached directly to a timeless `Device` record.
- **`ServiceIssue`**: An individual problem scope within a `VisitSnapshot` (`KB-C01-01`..`KB-C14-03`), holding its own `SymptomReport`, `TestRun`s, `FaultAssessment`s, `RepairAction`s, and `QualityCheck`s.
- **`ApprovalRequest`**: An audited decision item (`quotation`, `purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, `kb_claim`) routed to authorized roles (`approverRoles`) with mandatory rejection reasons and hash-chained audit logging.
- **`StockOpnameRecord`**: A physical shelf count vs. system stock count submitted by `Warehouse`, generating an `ApprovalRequest` for `Owner` / `Superadmin` when variance exists before posting an `ADJUST` movement.

## Lifecycle Stages

- **`Intake` (Layer 0)**: Customer & device check-in, `CustodyBaseline` (4–6 sided cosmetic wireframe, LCI, SIM/case/loaner), `ConsentGate` (ownership proof, stolen check, backup/wipe/destructive-DR/liquid waivers), `DeviceAccess`, and QR/thermal receipt issuance.
- **`Triage` (Layer 0.5–1)**: Rapid safety/legal gating (`T01`–`T08`), non-invasive checks, `Skill × Channel × Stock` routing, and non-binding `Estimate`. `T01` (liquid ingress) and `T02` (swollen Li-ion) trigger a mandatory **`SafetyHold`** that blocks `T03` (power-on/charging) until mitigated.
- **`Diagnosis` (Layer 2–3)**: Timeboxed hypothesis-driven bench troubleshooting (Bayesian priors + Value-of-Information `TestCatalog`), structured telemetry (5-stage DCPS power-rail cascade, inline USB-PD ammeter, `redOnGround` diode mode, `panic-full` / `adb` harness), and root-cause confirmation.

## Pricing & Quoting

- **`Estimate`**: Non-binding triage-stage `P50–P90` price and turnaround range with a confidence level.
- **`Quotation`**: Versioned, binding post-diagnosis itemized contract (supports Multi-Tier options across part grades or single itemized quotes), pre-approved cost ceilings, and mid-repair photo-backed re-consent revisions.

## Skill Tiers (`SRO v2.1.0`)

- **`L1` (`L1_BASIC` / `tier_1_triage`)**: OS software recovery, stock flashing/reset (post-consent), accessory checks, frontline triage. No soldering.
- **`L2` (`L2_HARDWARE_SWAP` / `tier_2_modular`)**: Full modular teardown, display/battery/FPC/camera/speaker/motor swaps, frame resealing, basic wire soldering.
- **`L3` (`L3_MICROSOLDERING` / `tier_3_microsoldering`)**: Board-level SMD rework, USB-C receptacle soldering, minor BGA IC replacement, OCA display lamination (`SPECIALIZED_DISPLAY_REFURB`), schematics & diode-mode testing.
- **`L4` (`L4_MASTER_BOARD_DATA` / `tier_4_board_data`)**: Master BGA reballing (CPU/SoC, UFS/eMMC, PMIC, Baseband), multi-layer sandwich trace/pad reconstruction, and encrypted FBE / Cryptographic Quartet data recovery.
- **`Outsource`**: Escalation to an external L3/L4 specialist vendor with SLA and pass-through costing.

## 9-Actor RBAC Roles

- **`Superadmin`**: Root platform access across all branches, all 10 modules, User/Role CRUD, Shop Operating Policies, System Diagnostics (Offline Sync & SQLite WASM DB Inspector), and View-As role impersonation.
- **`Owner / Manager`**: Multi-branch oversight, financial margins, analytics, commissions, cash-up, and commercial approvals (Purchase Orders, Stock Opname variances, `Rp 0` Warranty Return coverage).
- **`Front Desk / Cashier (CS)`**: Counter intake, Layer 0.5 triage, quoting, split POS checkout, handover, and customer comms (cost/margin fields masked).
- **`Lead Technician`**: Supervises `L1`–`L4` technicians and `QC / Tester`s, assigns/reassigns bench queue, reviews timebox escalations & `SHOP_DAMAGE` breakage, and approves QA pre-existing exceptions & KB claim promotions.
- **`Technician` (`L1`–`L4`)**: Skill-tier-scoped bench workbench (queue, diagnosis/telemetry, SOP/screw map, `QC-1` self-check, TKMS).
- **`QC / Tester`**: Independent Four-Eyes `QC-2` workstation running 4-valued checks, enforcing the Intake-vs-QA Regression Hard Block, and rejecting failures into `Internal Rework`.
- **`Warehouse (Gudang)`**: Physical stock custody (serials, reservations, branch transfers, Stock Opname submissions, GRN receiving, donor boards, test jigs).
- **`Procurement (Purchasing)`**: Commercial sourcing (suppliers & defect scorecards, POs, special-order deposits, Vendor RMA credit tracking).
- **`Customer Portal`**: Standalone consumer mobile view for tracking live timelines, approving/rejecting multi-tier quotes, simulated QRIS payment, and digital warranty cards.

## Standardized Part Grades

- **`Genuine OEM`** (`oem_new`): Factory-new original manufacturer component.
- **`OEM Pulled`** (`oem_pull`): Original component harvested from a donor/refurbished device.
- **`Refurbished OEM`** (`oem_refurbished`): Factory original panel/module with refurbished outer glass/flex.
- **`Aftermarket High`** (`aftermarket_high`): High-grade third-party replacement (e.g., Soft OLED).
- **`Aftermarket Standard`** (`aftermarket_std`): Budget third-party replacement (e.g., Incell LCD).

## Rework, Returns & RMA

- **`Internal Rework`**: Pre-pickup quality failure detected during `4-Valued QA/QC` that bounces the `ServiceIssue` back to `in_repair` with a coded cause (`PART_DEFECT`, `WORKMANSHIP`, `MISDIAGNOSIS`, `NEW_DAMAGE`, `SOFTWARE_OS`). Any new `RepairAction` automatically invalidates all prior `QualityCheck` rows on that `ServiceIssue`.
- **`Warranty Return`**: Post-pickup return of the same IMEI/fault within the warranty window; creates a new `RepairTicket` referencing `priorTicketId`, booked at `Rp 0` revenue unless manager marks out-of-warranty (liquid/impact/broken seal).
- **`Vendor RMA`**: B2B defective-part return to a supplier (`Pending_Return` → `Shipped` → `Credited` / `Replaced`), quarantined from sellable stock with defect photo evidence.

## Access, Locks & Cryptographic Identity

- **`DeviceAccess`**: Temporary OS screen unlock mechanism for testing (preferring OEM Repair/Maintenance Mode, or audited encrypted passcode vault / limited-test waiver).
- **`ActivationLock`**: Account, enterprise, or carrier-level lock (`iCloud Activation Lock`, `Google FRP`, `Xiaomi Mi Account`, `Samsung Knox 0x1 e-fuse`, `Carrier Lock`). Unlocking (`KB-C10-02`) requires `consentGate.ownershipVerified === true && consentGate.stolenCheckPassed === true`.
- **`Cryptographic Quartet`**: Hardware-fused identity quartet (`SoC`, `NANDFlash`, `BasebandProcessor` with `0..N` `IMEI`s, `BiometricEnclaveModule`).

## 8 `EOLState` Jurisdictions (SQL / SHACL `S2` Aligned)

1. **`TechnicalDeath`**: Physically unrepairable (`Technician` / `RepairShop`).
2. **`ClinicalDeath`**: Vital threshold breach, e.g., `batteryHealthPct < 80` (`DiagnosticTool` / `Technician`).
3. **`EconomicDeath (BER)`**: Beyond Economical Repair — estimated repair cost exceeds 60–70% of replacement market value (`RepairShop` / `Insurer`). Combined with positive `technicallyViable` clearance, classifies as `RefurbishCandidateSnapshot`.
4. **`LegalDeath`**: Blacklisted IMEI or unresolved ownership/activation lock (`Carrier` / `Regulator` / `Manufacturer`).
5. **`CorporateDeath`**: Manufacturer Vintage / Obsolete EOL (`Manufacturer`).
6. **`SocialDeath`**: `requiresMinApi > maxSupportedApi` (`AppDeveloper`).
7. **`EcologicalDeath`**: End-of-life material disposal / B3 hazmat (`Recycler`).
8. **`Hibernation`**: Inactive / uncollected device (`User`).

## Inventory & Ledger Terms

- **`StockMovement`**: Append-only immutable inventory event (`RECEIPT`, `RESERVE`, `CONSUME`, `RELEASE`, `RETURN`, `TRANSFER`, `ADJUST`, `SCRAP`, `SHOP_DAMAGE`).
- **`StockReservation`**: Transactional hold on SKU/serial availability (`available = onHand - reserved`).
- **`PartInstance`**: Individual serialized spare part unit tracking `partGrade`, cost, supplier/donor source, OEM cryptographic pairing status, and known-good test jig usage count.

## Council Drift Resolutions (`SRO v2.1.0`)

- **`CorruptedBitFault`**: Classified strictly as **`NormativeFault`** (never `PrivativeFault`).
- **`KB-C02-02` (Swollen Li-ion)**: `urgency = IMMEDIATE`, `heatGunProhibited = true`, IPA + plastic spudger only, resolution blocked until `b3HazmatDisposalLogged = true`.
- **`KB-C04-02` (Board Short)**: Diode mode (`redOnGround`) screening + current-limited, voltage-capped PSU injection (`voltageInjectionCapped = true`).
- **`KB-C05-02b` (Null IMEI)**: Strictly factory-original IMEIs across `0..N` slots (`originalImeiVerified = true`; zero cloning/spoofing).
- **`KB-C12-03` (Dead-Board Data Recovery)**: Codifies Android FBE / Apple Quartet `SoC` key binding (chip-off alone unreadable).

## UI Presentation Note: Human-First Progressive Disclosure

While this glossary, the underlying SRO ontology, and the SQLite/JSON-LD data layer preserve exact canonical domain terms (`triage_hold`, `NormativeFault`, `EOLState`, `PartInstance`, `ActivationLock`, `BER`, `KB-C*`), the prototype UI follows **Human-First Progressive Disclosure**:

- **Frontline & Customer Surfaces** (`Login`, `Customer Portal`, `Ops`, `Intake`, `POS`, `Channels`, `Approvals`): Present plain-language shop terms first in `EN` and standardized KBBI `ID` (e.g., *Diagnosis*, *Triase / Tahan*, *Pemeriksaan Ketat*, *Kunci Aktivasi / Akun*, *Layak Servis / Beyond Economical Repair*) so first-time staff and customers never confront raw enum keys or internal ontology shorthand.
- **Expert & Governance Surfaces** (`Bench`, `TKMS`, `Analytics`, `Admin` / `System Diagnostics`): Expose canonical ontology IDs (`KB-C*`, `TKT-*`, `SKU-*`), Bayesian/diode telemetry, SHACL `S2` `EOLState` classifications, JSON-LD validators, and read-only SQL views progressively inside role-gated tabs or collapsible detail drawers.
