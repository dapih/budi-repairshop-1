# Ticket 09: Analytics, KPIs & Commissions (`t09-analytics-kpi`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `analytics` module (`AnalyticsModule`) computing live Operational & Repair Quality KPIs, Gross Margin & `SHOP_DAMAGE` breakage analytics, Technician Performance & Commission Calculator, and Indonesian/Global Accounting Exports (`Jurnal`, `Accurate`, `QuickBooks`, `Xero`, `Coretax CSV`).

## Exclusive Files Owned
- `prototype/src/modules/analytics/AnalyticsModule.tsx`
- `prototype/src/modules/analytics/AnalyticsModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/analytics/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/analytics/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'analytics'`, `order: 9`, bilingual titles (`Analytics, KPIs & Commissions` / `Analitik, KPI & Komisi`), `iconName: 'BarChart3'`.
2. **Operational & Quality KPI Cards (Derived Live from Store)**:
   - Median & P90 Turnaround Time (explicitly excluding hold/customer-approval wait time), First-Pass Yield (FPY %), Escape / Warranty-Return Rate, Quote Conversion Rate, Stock Turns & Dead Stock (>180d) valuation.
   - **Rework Pareto Chart**: Visual SVG/CSS bar breakdown by `ReworkCauseCode` (`PART_DEFECT`, `WORKMANSHIP`, `MISDIAGNOSIS`, `NEW_DAMAGE`, `SOFTWARE_OS`).
3. **Financial Margin & Breakage Ledger**:
   - Revenue vs. Part COGS vs. `SHOP_DAMAGE` Operational Loss vs. Net Gross Margin in `Rp` (respecting role visibility: mask cost/margin columns when `role === 'front_desk'` or `tech_*` unless `policy.shopMode === 'solo_counter'`).
4. **Technician Commission Engine**:
   - Per-technician table (`Budi`, `Raka`, `Sinta`, `Hendra`): completed jobs, billable vs. clocked hours, warranty/redo rate, configurable commission rule (tiered profit-split vs. flat rate with redo deduction), and calculated `Rp` payout.
5. **Accounting & Tax Export Preview**:
   - Interactive format selector (`Jurnal.id`, `Accurate`, `DJP Coretax / e-Faktur CSV`, `QuickBooks`, `Xero`) generating a live downloadable/copyable CSV preview from store invoices & stock movements.

## Verification Test (`prototype/src/modules/analytics/AnalyticsModule.test.tsx`)
1. Renders live KPI metrics and Rework Pareto breakdown derived from store tickets.
2. Computes technician commission payouts in IDR (`Rp`) and updates totals when changing commission split parameters.
3. Masks cost/margin figures when `role === 'front_desk'` in `'multi_role_branch'` mode, and reveals them for `'owner'` (or `'solo_counter'`).
4. Generates valid CSV export preview for `Jurnal.id` / `Coretax`.
