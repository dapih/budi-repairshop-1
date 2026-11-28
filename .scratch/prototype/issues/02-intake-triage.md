# Ticket 02: Intake, Custody & Layer 0.5 Triage (`t02-intake-triage`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `intake` module (`IntakeModule`) covering <90s walk-in check-in, Customer CRM & Device Registry (IMEI Luhn + GSMA/Kemenperin lookup), 2D cosmetic wireframe, ConsentGate waivers, `DeviceAccess` (respecting `passcodePolicy`), 15-pt adaptive pre-repair checklist, QR/barcode claim slip preview, and hard-gated Layer 0.5 Triage (`T01`–`T08`).

## Exclusive Files Owned
- `prototype/src/modules/intake/IntakeModule.tsx`
- `prototype/src/modules/intake/IntakeModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/intake/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/intake/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'intake'`, `order: 2`, bilingual titles (`Intake & Layer 0.5 Triage` / `Penerimaan & Triase Layer 0.5`), `iconName: 'ClipboardCheck'`.
2. **Walk-In Intake & CRM Wizard**:
   - Lookup or create customer + device; validate IMEI (Luhn check + duplicate/warranty-return alert + simulated GSMA/Kemenperin registration status + `IMEI_UNVERIFIED` toggle for dead phones).
   - **Two-Layer Layman Symptom Mapper**: Map Indonesian/English layman complaints (e.g., `"mati total"`, `"sentuh hantu"`, `"baterai kembung"`) via SRO `glossary` & `articles` to canonical `KB-*` issue codes and non-binding `Estimate` (`P50–P90` range).
   - **2D Interactive Cosmetic Wireframe** (SVG Front/Back/Frame zones clickable to mark scratch/crack/dent/missing screw + LCI status + 4–6 photo evidence slots + accessories received).
   - **15-Point Adaptive Pre-Repair Checklist** (bootable `pass`/`fail` vs auto-`unable_to_test` with `blockReason` when device is dead/locked).
   - **`ConsentGate` & `DeviceAccess`**: Data backup, factory-wipe waiver, liquid zero-warranty waiver, `ownershipVerified` + `stolenCheckPassed` (for `KB-C10-02`), e-signature capture, and `DeviceAccess` honoring `policy.passcodePolicy` (`repair_mode_only` hides passcode field; `owner_only_vault` masks from techs; `assigned_tech_vault` allows authorized view).
   - **Custody & Dual/Triple QR Label Preview**: Bin/shelf assignment + printable claim ticket / SIM-tray / ESD bin QR preview.
3. **Layer 0.5 Safety-Patched Triage (`T01`–`T08` from `sroCanonical.json`)**:
   - Interactive `T01`–`T08` wizard: answering `YES` to `T01` (Liquid) or `T02` (Swollen Battery) triggers `SafetyHold` and **hard-locks `T03`** (power-on/charging) until both `T01` and `T02` are explicitly cleared `NO` (or mitigated).
   - For `TKT-2026-004` (`KB-C10-02`), provide interactive ownership + stolen-check verification gate (`verifyOwnershipLockGate`).

## Verification Test (`prototype/src/modules/intake/IntakeModule.test.tsx`)
1. Answering `YES` on `T01` or `T02` displays `SafetyHold` warning and keeps `T03` disabled; clearing both `T01` and `T02` to `NO` unlocks `T03`.
2. Creating a new walk-in ticket via the form adds a `RepairTicket` to the store and generates a QR custody slip preview.
3. Selecting `TKT-2026-004` allows verifying ownership + stolen check via `verifyOwnershipLockGate`.
4. Switching `passcodePolicy` to `repair_mode_only` disables/hides raw passcode entry.
