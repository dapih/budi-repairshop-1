# Ticket 04: Quoting, POS & Handover (`t04-quoting-pos`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `pos` module (`PosModule`) covering `Estimate` vs. versioned `Quotation` (Multi-Tier vs. Single Itemized), mid-repair re-consent, `EconomicDeath (BER)` calculator, unified Repair+Retail POS with split Cash/QRIS/Transfer/Midtrans, blind shift cash-up, OTP/QR handover + passcode purge + digital warranty card, `Warranty Return` creation, and abandoned device aging.

## Exclusive Files Owned
- `prototype/src/modules/pos/PosModule.tsx`
- `prototype/src/modules/pos/PosModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/pos/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/pos/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'pos'`, `order: 4`, bilingual titles (`Quoting, POS & Handover` / `Penawaran, Kasir & Serah Terima`), `iconName: 'Receipt'`.
2. **Versioned Quoting & BER Check (`TKT-2026-003` & `TKT-2026-009` showcase)**:
   - Honor `policy.pricingPolicy`: in `'multi_tier_quote'`, show side-by-side `Genuine OEM` / `OEM Pulled` / `Aftermarket High` options + Primary/Secondary fault toggles; in `'single_itemized'`, show a single itemized quotation builder.
   - Support **Pre-Approved Cost Ceiling**, **Mid-Repair Photo Re-Consent** (creates immutable Quote `v2`, pauses work), **EU-style Standardized Quote Form preview**, and **Declined/Unrepairable Path** (diagnostic fee + release reserved parts).
   - **`EconomicDeath (BER)` Panel**: Flag when repair cost > 65% of market value (`TKT-2026-009`) with 1-click "Offer Trade-In / Refurbish" action.
3. **Unified Repair + Retail POS & Shift Cash-Up (`TKT-2026-007` showcase)**:
   - Load ticket quote lines + add direct retail accessories (tempered glass, charger, case), apply permissioned discount (masked/blocked per role), deposits/credits, and **Split Payment** (`Cash` + `QRIS` + `Bank Transfer` + simulated `Midtrans/Xendit` link).
   - Printable Thermal Receipt (ESC/POS 80mm preview) + formal Invoice PDF preview (PPN tax).
   - **End-of-Day Blind Shift Cash-Up** form computing expected vs. counted cash variance.
4. **Verified Handover, Warranty & Abandoned Aging**:
   - Customer co-test confirmation + **OTP / QR Pickup Verification** (`completeHandover`), automatically purging stored `DeviceAccess` passcode and generating a **Digital Warranty Card** (with exclusions & IP non-recertification notice).
   - 1-click **"Open Linked Warranty Return (Rp 0)"** (`createWarrantyReturn`) and an **Abandoned Device Aging (>30/60/90d)** queue tab.

## Verification Test (`prototype/src/modules/pos/PosModule.test.tsx`)
1. On `TKT-2026-003`, renders 3 quotation tiers in IDR (`Rp`) and approving an option advances the ticket out of `awaiting_approval`.
2. On `TKT-2026-009`, displays the `EconomicDeath (BER)` >65% warning.
3. On `TKT-2026-007`, processes a split Cash + QRIS checkout and completes OTP handover (purging passcode and issuing warranty card).
4. Shift cash-up calculates variance accurately and `createWarrantyReturn` creates a new linked `Rp 0` ticket.
