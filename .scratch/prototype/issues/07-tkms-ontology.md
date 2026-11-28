# Ticket 07: TKMS & SRO Ontology (`t07-tkms-ontology`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `tkms` module (`TkmsModule`) porting and upgrading the full SRO v2.1.0 portal (68 bilingual `@en`/`@id` playbooks, 35 SKOS glossary terms, interactive 10-edge Topology SVG, SQL/SHACL-aligned 8 `EOLState`s & Diode/Quartet reference) PLUS all TKMS research features: Ticket-to-KB flywheel, Atomic Claims with Wilson trust scores, Cited RAG Bench Copilot with Abstention, Link-First vs. Multimodal Ingestion (`tkmsMode`), and live `VisitSnapshot` JSON-LD & Section 10 validator.

## Exclusive Files Owned
- `prototype/src/modules/tkms/TkmsModule.tsx`
- `prototype/src/modules/tkms/TkmsModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/tkms/`)

**BOUNDARY:** Read-only access to shared files (including `src/data/sroCanonical.json`). NEVER modify files outside `prototype/src/modules/tkms/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'tkms'`, `order: 7`, bilingual titles (`TKMS & SRO Ontology` / `TKMS & Ontologi SRO`), `iconName: 'BookOpen'`.
2. **SRO v2.1.0 Explorer**:
   - **68 Bilingual Playbooks**: Category pills (`C01`–`C14`), search, L1–L4 / Service Channel / OS Scope / Safety-Legal Gates filters, Ontologist Dev-mode toggle (exposing `sro:Fault` classes, `NormativeFault` for `CorruptedBitFault`, SLA review dates), and Detail Modal.
   - **35 SKOS Glossary Terms (`GLOS-01`–`GLOS-35`)**: Searchable cards with colloquial Indonesian synonyms and `rdfs:seeAlso` IRIs.
   - **Interactive 10-Edge Topology SVG (`TOPO-01`–`TOPO-10`)**: Clickable nodes opening the linked KB modal, highlighting `TOPO-09` calibration dependency and `TOPO-10` corrected causal direction.
   - **8 `EOLState` Jurisdictions & Diode/Quartet Reference**: Strictly aligned to SQL/SHACL `S2` (`ClinicalDeath` = vital metric e.g. `<80%` battery SoH by `DiagnosticTool`/`Technician`; `LegalDeath` = `Carrier`/`Regulator`/`Manufacturer`; `EconomicDeath` = BER) + `sro:redOnGround` diode baselines + Cryptographic Quartet.
3. **TKMS Research Subsystems**:
   - **Atomic Claims, Wilson Trust Scores & Ticket-to-KB Flywheel**: Scope-tuple (`model × variant × board_rev × OS`) claims with Trust Tiers (`T0`–`T4`, `T-INT`), Wilson score badges, 6-month SLA review alerts, and 1-click **"Promote Active Ticket to KB Claim"** (`promoteTicketToKbClaim`).
   - **Cited RAG Bench Copilot (with Abstention)**: Interactive query box over `sroCanonical.json` + `kbClaims`; returns cited playbooks/claims on strong matches, or triggers a **Strict Abstention / Refusal** banner with zero-hit backlog logging when confidence is below threshold (plus 200-Q golden eval pass-rate badge).
   - **Content Ingestion Pipeline (`policy.tkmsMode`)**: Toggle/view reflecting `'link_first_ip_safe'` (YouTube timestamp embeds, licensed dongle launcher `ZXW`/`Borneo`, iFixit CC BY-NC-SA attribution warning) vs. `'multimodal_scraper_ai'` (keyframe CV + Whisper + PDF OCR simulator).
   - **Live `VisitSnapshot` JSON-LD Builder**: Generates `pii_redacted: true` JSON-LD for the selected ticket (or manual overrides) and runs live Section 10 `allOf` compliance checks (`KB-C02-02`, `KB-C05-02b`, `KB-C10-02`).

## Verification Test (`prototype/src/modules/tkms/TkmsModule.test.tsx`)
1. Renders all 68 articles from `sroCanonical.json` (and filters cleanly by category/search/gate), plus 35 glossary terms and 10 topology edges.
2. Shows `CorruptedBitFault` as `NormativeFault` and SQL/SHACL `S2` aligned EOL authorities.
3. RAG Copilot returns cited KB matches for `"swollen battery"` / `"ghost touch"` and triggers **Abstention** on an out-of-scope/nonsense query like `"quantum flux capacitor"`.
4. `VisitSnapshot` JSON-LD validator flags Section 10 violation on `KB-C10-02` (`TKT-2026-004`) when `ownershipVerified` is false, and passes when true.
