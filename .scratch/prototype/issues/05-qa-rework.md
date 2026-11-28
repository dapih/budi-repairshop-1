# Ticket 05: 4-Valued QA / QC & Rework (`t05-qa-rework`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `qa` module (`QaModule`) implementing 4-valued QC tests (`pass` | `fail` | `unable_to_test` | `not_applicable` with mandatory `blockReason`), the Intake-vs-QA Baseline Diff Engine with Regression Hard Block, 3-tier QC-1/QC-2/QC-3 sign-off, manager exception waivers, IP/seal disclosures, and coded `Internal Rework` loops.

## Exclusive Files Owned
- `prototype/src/modules/qa/QaModule.tsx`
- `prototype/src/modules/qa/QaModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/qa/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/qa/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'qa'`, `order: 5`, bilingual titles (`4-Valued QA / QC & Rework` / `QA / QC 4-Nilai & Pengerjaan Ulang`), `iconName: 'ShieldCheck'`.
2. **4-Valued QC Matrix**:
   - Every test item accepts `pass`, `fail`, `unable_to_test`, or `not_applicable`.
   - Selecting `unable_to_test` or `not_applicable` **requires a non-empty `blockReason`** before saving (aligned with `chk_block_reason_required` & JSON Schema `allOf`).
   - Show invalidation badges if a newer `RepairAction` invalidated prior checks.
3. **Intake-vs-QA Baseline Diff Engine (`TKT-2026-006` showcase)**:
   - Side-by-side comparison of **Intake Baseline** vs **Post-Repair QA** across all 15 checkpoints.
   - Highlight regressions (Intake = `pass` → QA = `fail`, e.g., `TKT-2026-006` Microphone) with a red **REGRESSION HARD BLOCK** banner preventing `ready_for_pickup` release.
   - Allow either **Send to `Internal Rework`** (`sendToInternalRework` with cause code `PART_DEFECT | WORKMANSHIP | MISDIAGNOSIS | NEW_DAMAGE | SOFTWARE_OS`) OR **Manager-Approved Pre-Existing Exception** (role-gated to `owner` / `solo_counter` with customer disclosure note).
4. **3-Tier Sign-Off & Hygiene/Legal Release Gate**:
   - `QC-1` (Technician Self-Check), `QC-2` (Four-Eyes Peer/Lead Check — flagged self-QC fallback in `solo_counter` mode), `QC-3` (Customer Co-Test at handover).
   - Checklist for LCI sticker, tamper-evident warranty seal, calibration verification (`requiresCalibration`), and mandatory IP water-resistance non-recertification + non-OEM disclosures.

## Verification Test (`prototype/src/modules/qa/QaModule.test.tsx`)
1. On `TKT-2026-006`, renders the Intake-vs-QA diff showing Microphone regression (`pass` → `fail`) and blocks release to `ready_for_pickup`.
2. Attempting to set `unable_to_test` without `blockReason` shows validation error; providing a `blockReason` saves cleanly.
3. Clicking `Send to Internal Rework` with cause code `WORKMANSHIP` moves `TKT-2026-006` back to `in_repair` and logs the rework event.
4. Shows `QC-1` / `QC-2` / `QC-3` sign-off controls and blocks release if `requiresCalibration` is unverified.
