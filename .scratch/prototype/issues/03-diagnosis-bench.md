# Ticket 03: Diagnosis & Bench Execution (`t03-diagnosis-bench`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `bench` module (`BenchModule`) covering hypothesis-driven Bayesian diagnostics, 5-stage DCPS + Diode Mode (`redOnGround`) + `panic-full`/`adb` harness, timebox/soak timer, preflight hard gate, interactive step-gated SOPs & Screw Map, part serial swap + calibration, DOA RMA / breakage ledger, and 10" Tablet Split-View.

## Exclusive Files Owned
- `prototype/src/modules/bench/BenchModule.tsx`
- `prototype/src/modules/bench/BenchModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/bench/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/bench/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'bench'`, `order: 3`, bilingual titles (`Diagnosis & Bench Execution` / `Diagnosa & Eksekusi Meja`), `iconName: 'Wrench'`.
2. **Tablet Split-View Toggle**: Toggle between standard tabbed view and **10" Tablet Split-View** (left: active checklist/SOP/measurements; right: SRO KB guide, Screw Map & DCPS reference).
3. **Hypothesis-Driven Diagnostic Engine (`TKT-2026-002` showcase)**:
   - Bayesian fault probabilities updated by `TestCatalog` runs ranked by Value-of-Information (`Δentropy / (min × invasiveness × risk)`).
   - **5-Stage DCPS Boot Cascade** (`1. VBUS` → `2. VDD_MAIN/VBAT` → `3. Power Key/PMIC` → `4. Secondary LDO/Buck` → `5. BootROM/NAND`) + inline USB-PD ammeter + **`redOnGround` Diode Mode table** (auto-classifying `0.000–0.015V` short, `0.300–0.750V` nominal, `OL` open) + **`panic-full` / `adb` Log Parser Simulator** (PII-scrubbed) + Diagnosis Timebox (80% escalation warning) & NFF Soak Timer.
   - Enforces `KB-C04-02` capped current-limited voltage injection warning and `KB-C12-03` FBE/Quartet SoC key warning.
4. **Bench Execution & Preflight Gate (`TKT-2026-005` & `TKT-2026-001` showcase)**:
   - **Preflight Hard Gate**: Verifies quote approved, parts reserved, hazard clear (`KB-C02-02` enforces `heatGunProhibited` + B3 hazmat logging), backup/access consent.
   - **Step-Gated SOP & Interactive SVG Screw Map**: Check off SOP steps, record milestone photos, log **Part Serial Swap + Calibration** (`True Tone` / `Repair Assistant` / `BMS`).
   - **Mid-Repair Exception Actions**: 1-click **"Flag Part DOA → Vendor RMA"** (`triggerDoaSwap`) and **"Log Shop Damage → Breakage Ledger"** (`recordShopBreakage`, never billed to customer).
   - Recording any `RepairAction` visibly alerts that prior `QualityCheck` items were invalidated.

## Verification Test (`prototype/src/modules/bench/BenchModule.test.tsx`)
1. On `TKT-2026-002`, renders 5-stage DCPS readings, `redOnGround` diode table, and lets user add a new telemetry reading updating Bayesian probabilities.
2. On `TKT-2026-005`, lets user toggle SOP steps, complete calibration, trigger `triggerDoaSwap` / `recordShopBreakage`, and switch to Tablet Split-View.
3. On `TKT-2026-001` (`KB-C02-02`), displays the `HEAT GUN PROHIBITED` + B3 hazmat gate banner.
