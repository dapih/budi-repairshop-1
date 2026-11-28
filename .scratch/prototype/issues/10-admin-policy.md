# Ticket 10: Admin, Audit & Policy Lab (`t10-admin-policy`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `admin` module (`AdminModule`) housing the live **Contesting Policy Switcher** (all 8 researcher tensions), Branch & RBAC Matrix, Tamper-Evident Hash-Chain Audit Log with integrity verifier, Offline PWA Sync Queue Simulator, and UU PDP No. 27/2022 DSR Erasure console.

## Exclusive Files Owned
- `prototype/src/modules/admin/AdminModule.tsx`
- `prototype/src/modules/admin/AdminModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/admin/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/admin/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'admin'`, `order: 10`, bilingual titles (`Admin, Audit & Policy Lab` / `Admin, Audit & Lab Kebijakan`), `iconName: 'Settings'`.
2. **Contesting Policy & Mode Switcher**:
   - Interactive controls for all 8 contested researcher policies (`shopMode`, `passcodePolicy`, `workflowEnforcement`, `stockMode`, `tkmsMode`, `commsChannel`, `pricingPolicy`, `specialOrderDeposit`), each showing **which researchers hold which stance** (e.g., `Sol61` vs `Arg4`/`Qw4M` vs `GLM53`) and updating the live store immediately.
3. **Branches & RBAC Matrix**:
   - Displays all 3 branches (`Jakarta Pusat`, `Jakarta Selatan`, `Bandung Dago`) + Role permission matrix (`Owner`, `Front Desk`, `Tech L1–L4`, `Warehouse`, `Customer Portal`) showing field-level margin/passcode masking rules.
4. **Tamper-Evident Hash-Chain Audit Log**:
   - Displays chronological `AuditLogEntry` records with `prevHash` → `hash`, plus a **"Verify Hash Chain"** button running `verifyAuditChain()` and reporting intact/tampered status.
5. **Offline PWA Sync Queue Simulator**:
   - Toggle simulated Offline Mode, enqueue offline operations (`queueOfflineAction`), and click **"Sync Queue"** (`syncOfflineQueue`) demonstrating server-authoritative stock conflict handling.
6. **UU PDP No. 27/2022 Data Subject Request (DSR) Erasure**:
   - Select a customer and click **"Execute DSR PII Erasure"** (`eraseCustomerPiiDsr`), redacting personal name/phone/passcode while preserving statutory financial & warranty records.

## Verification Test (`prototype/src/modules/admin/AdminModule.test.tsx`)
1. Renders all 8 contesting policy controls and toggling `shopMode` / `passcodePolicy` updates `policy` in `shopStore`.
2. Displays hash-chained audit log and clicking Verify confirms chain integrity.
3. Simulates queuing an offline operation and syncing it via `syncOfflineQueue`.
4. Executing DSR PII Erasure anonymizes the selected customer's PII while keeping ticket financial totals intact.
