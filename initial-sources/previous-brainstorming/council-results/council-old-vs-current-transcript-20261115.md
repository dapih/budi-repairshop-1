# LLM Council Transcript — Comparing Baseline ("Current Works") vs. Legacy KM Corpus ("Old Works")

- **Timestamp:** `2026-11-15T15:39:50+07:00`
- **Baseline ("Current Works", `./`):** SRO `v2.0.0` (`ontology-smartphone-repairment-final.md`, `sro-ontology.ttl`, `sro-shapes-and-queries.ttl`, `repair-shop-schema.sql`, `repair-shop-schema.json`, `triage-and-subontologies-reference.md`, `ontology-diagrams.md`)
- **Comparison Corpus ("Old Works", `old-works/` — Strictly Read-Only):** `KM_Ontologi_Android.ttl`, `KM_Ontologi_Android.jsonld`, `Diagram_Mermaid_Kerusakan_Android.md`, `Topologi_Taksonomi.mermaid`, `kb-handbook-perbaikan-smartphone.html`, `budi-topologi-kerusakan-smartphone.html`, `budi-diagram-kerusakan-dan-perbaikan-smartphone.html`, `kb-handbook-perbaikan-smartphone.pdf`
- **Deliverable Target (`v2.1.0`):** Upgraded SRO `v2.1.0` across all 7 existing deliverables in this folder plus offline interactive portal [`sro-kb-portal.html`](sro-kb-portal.html) and Council briefing report [`council-old-vs-current-report-20261115.html`](council-old-vs-current-report-20261115.html).

---

## 1. Original User Request & Locked Clarifications

> "I just included some old, unfinished works to `old-works/` ("old works") since I think it may refine or enhance our current works. Set this folder as baseline and "current works", run the council using /llm-council to compare current works vs old works and see whether old works can improve current works. All edit and revisions are in current works only (or in newly created folders), file changes and modification in old works is not allowed."

Resolved user clarifications:
- **A1 — Integration Depth:** Full synthesis — integrate all 14 categories (`C01`–`C14`), 68 fault articles (`KB-C01-01`..`KB-C14-03`, including `KB-C05-02b`), 10 cross-fault topological relations, 35 glossary terms, KM/CS routing dimensions (`UrgencyLevel`, `DIYLevel`, `CostBand`, `ServiceChannel`, `L1`–`L4`, `Difficulty 1–5`, 6-month governance), and Section 10 compliance rules into SRO, subject to Council structural vetting.
- **A2 — Bilingual Metadata Strategy:** English-primary prose and technical identifiers (`sro:`, SQL, JSON keys), with preserved `C01`–`C14` / `KB-Cxx-xx` codes and embedded `@en`/`@id` labels, customer symptom phrases, and SKOS synonyms.
- **A3 — Deliverables:** Upgrade all 7 existing technical files to `v2.1.0`, save this new Council report & transcript, and build a unified offline HTML Knowledge Base & Topology Portal ([`sro-kb-portal.html`](sro-kb-portal.html)).

---

## 2. Framed Question Presented to the Council

**Core Decision:** Should and how should `old-works/` (`KM Android v1.0/v2.0-KM`) be integrated into this folder (`SRO v2.0.0`), given user requirements for full synthesis, bilingual `@en`/`@id` metadata in English-primary docs, all 7 deliverables upgraded to `v2.1.0`, plus a unified interactive HTML KB & Topology Portal, with zero edits to `old-works/`?

**What's at Stake:** Integrating an unvetted legacy KM corpus could dramatically upgrade `SRO v2.0.0` from a formal academic ontology into an exhaustive 68-fault shop-floor + CS + KM operating system, OR silently inject OWL 2 DL disjointness violations, physical fire hazards, Android-only assumptions, enum collisions, and schema drift into the verified baseline.

---

## 3. Independent Advisor Responses (Parallel Stage 1)

### Advisor 1: The Contrarian
**Do NOT merge `old-works/` into SRO v2.0.0 as-is. Direct integration corrupts OWL 2 DL semantics, breaks strict schema contracts, and reintroduces lethal bench hazards.**

1. **Broken OWL Semantics & Unusable Turtle:** `KM_Ontologi_Android.ttl` fails OWL 2 DL immediately. `:hasSeverity`, `:hasUrgency`, `:hasDIYLevel`, `:hasCostBand`, `:recommendedChannel`, and `:mayReplaceComponent` are declared `owl:ObjectProperty` (lines 24–33), yet every `:KnowledgeArticle` populates them with untagged strings (`"Ringan"`). Meanwhile, `:requiresTool` and `:TriageStep` have zero instances, and `:cat_C01`–`:cat_C14`, `:diff_1`–`:diff_5`, `:tech_L1`–`:tech_L4` are dangling undeclared IRIs diverging from `kb-handbook-perbaikan-smartphone.html`. Reject direct `.ttl` import.
2. **Lethal Layer 0.5 Safety Regressions:** `kb-handbook-perbaikan-smartphone.pdf` (p. 7) and `.html` (`DATA.triase[0]`) place "no power" at Step 1, before liquid ingress (Step 2) and swollen battery (Step 3), instructing users to charge 15 minutes (`"Cek isi daya 15 menit"`). This violates `ontology-smartphone-repairment-final.md` Layer 0.5 and `repair-shop-schema.sql` trigger `trg_block_power_test_on_hazard`. Worse, `KB-C02-02` (*Baterai kembung*) lists `"Heat gun"` in `alat` (`.html`, `.pdf` p. 10, Mermaid L395), a Li-ion fire hazard, while `KB-C04-02` advises `"Injeksi tegangan"` without current or voltage caps.
3. **Corrupted Topology & Android Blind Spots:** `Diagram_Mermaid_Kerusakan_Android.md` (L204–213) and `KM_Ontologi_Android.ttl` encode inverted causality (`:kb_C14_03 :triggeredBy :kb_C04_01` contradicts its *"overheat accelerates cracked solder"* note, risking `sro-shapes-and-queries.ttl` `S4` cycle violations) and category errors (`:kb_C13_02 :dependsOn :kb_C01_02` links fingerprint failure to a *broken* screen fault). `KB-C12-03` recommends standalone NAND chip-off dumps while ignoring FBE encryption keys bound to `sro:SoC`; `KB-C05-02b` trivializes IMEI repair, ignoring `BasebandProcessor`’s `0..N` `sro:IMEI`; `KB-C01-01` misroutes OCA lamination to `"microsoldering"`. It omits iOS `ActivationLockFault`, `CryptographicQuartet`, `CalibrationAct`, and Knox `0x1`.
4. **Mandatory Refactoring Gate:** Never map `:KnowledgeArticle` onto `sro:Fault` (breaks `sro-ontology.ttl` `AllDisjointClasses`) or push `DIYLevel`, `CostBand`, or `UrgencyLevel` onto `visit_snapshot` or `repair-shop-schema.json` (`additionalProperties: false`; `tech_skill_tier_enum` has 3 tiers vs `L1`–`L4`). Quarantine articles in `technical_claim` and `applicability_scope` (adding `@en`/`@id` support), enforce Layer 0.5 in `Pohon Triase`, and strip hazardous tooling before upgrading to v2.1.0.

---

### Advisor 2: The First Principles Thinker
**The Fundamental Boundary: Map vs. Territory**

The core ontological problem is separating **what physically fails in reality** (`sro:Device`, `sro:Component`, `sro:Fault`, causal edges, `sro:TestRun`) from **how humans document and route tickets** (`sro:InformationEntity`: `KnowledgeArticle`, `GlossaryTerm`, `DamageCategory`, `ServiceChannel`, `DIYLevel`). `sro-ontology.ttl` enforces this via a pairwise-disjoint 12-class partition (`owl:AllDisjointClasses`) isolating physical/event classes (`sro:MaterialEntity`, `sro:DigitalEntity`, `sro:Fault`, `sro:Event`, `sro:Procedure`) from epistemic records (`sro:InformationEntity`: `sro:VisitSnapshot`, `sro:FaultAssessment`, `sro:TechnicalClaim`, `sro:KnowledgeSourceRevision`).

`old-works/` collapses this boundary:
1. **Causal Category Error:** `KM_Ontologi_Android.jsonld` constrains `:causes`, `:dependsOn`, `:sharesComponentWith`, and `:triggeredBy` to `"rdfs:range": "KnowledgeArticle"`, while `KM_Ontologi_Android.ttl` asserts `:kb_C02_02 :causes :kb_C09_04` and `:kb_C11_01 :causes :kb_C04_02`. Documents cannot physically cause documents; a `sro:SwollenCellFault` deforms a chassis, and a `sro:WaterIngressEvent` induces `sro:CorrosionFault`.
2. **Flat Ontological Conflation:** `Topologi_Taksonomi.mermaid` packs environmental triggers (`C11`), `RelationalFault` locks (`C10-02` FRP), repair `Procedure`s (`C12-03` data recovery), and `PositiveFault`s (`C04-02`) under one flat `:DamageClass` (`DamageCategory` `C01`–`C14`) tree—clashing with SRO’s disjoint modalities (`sro:PositiveFault`, `sro:PrivativeFault`, `sro:RelationalFault`, `sro:NormativeFault`).
3. **DL & Safety Violations:** `KM_Ontologi_Android.ttl` binds string literals (`"Ringan"`) to declared `owl:ObjectProperty` predicates (`:hasSeverity`, `:recommendedChannel`), breaking OWL 2 DL, while `kb-handbook-perbaikan-smartphone.html` (`DATA.triase` Step 1) advises 15-minute charging *before* Step 2’s liquid check—violating `ontology-smartphone-repairment-final.md`’s Layer 0.5 Safety Gate and `repair-shop-schema.sql`’s `trg_block_power_test_on_hazard`.

**First-Principles Integration Rule:** Integrate `old-works/` into SRO v2.1.0 **strictly inside `sro:InformationEntity` and Plane 1 KM tables, keeping the physical/fault TBox pure**:
- Re-anchor `:KnowledgeArticle` (`KB-C01-01`..`KB-C14-03`) under `sro:InformationEntity` alongside `sro:TechnicalClaim`, linking outward to canonical `sro:Fault`, `sro:Symptom`, `sro:TestDefinition`, and `sro:RepairProcedure` IRIs.
- Demote `:DamageClass` (`C01`–`C14`) and `:GlossaryTerm` to `skos:ConceptScheme` indices with `@en`/`@id` labels.
- Model `:ServiceChannel`, `:DIYLevel`, `:UrgencyLevel`, `:CostBand`, and `:TechnicianLevel` as `sro:StateType`/`sro:InformationEntity` routing descriptors.
- Lift the 10 topological edges onto `sro:Fault`/`sro:UsageEvent`/`sro:Component` nodes (validated by `sro-shapes-and-queries.ttl` `S3`–`S4`), keeping article links purely navigational.

---

### Advisor 3: The Expansionist
Integrate `old-works/` into SRO v2.1.0 as an active **Operational Dispatch and Diagnostic Inference Layer**, transforming this folder from a formal verification engine into an automated service platform. Alone, `sro-ontology.ttl` and `repair-shop-schema.sql` lack a shop-floor fault catalog, while `KM_Ontologi_Android.ttl` and `kb-handbook-perbaikan-smartphone.html` hold 68 battle-tested playbooks (`KB-C01-01` to `KB-C14-03`) without safety interlocks, temporal snapshots, or cryptographic identity.

Four high-leverage synergies unlock when combined:
1. **Cross-Fault Co-Occurrence & Causal Inference:** Mapping the 10 topological edges in `KM_Ontologi_Android.ttl` and `budi-topologi-kerusakan-smartphone.html` (`:sharesComponentWith`, `:causes`, `:dependsOn`, `:triggeredBy`) onto `sro:directlyCauses` and `sro:triggersNextState` turns isolated articles into multi-symptom inference chains (`KB-C05-03` Wi-Fi + `KB-C05-04` BT combo IC; `KB-C05-06` NFC + `KB-C03-04` coil; `KB-C13-02` `dependsOn` `KB-C01-02`; `KB-C14-03` BGA fatigue).
2. **Bilingual Layman-to-Ontology Resolution:** Promoting the 35 `:GlossaryTerm` SKOS synonyms (`@en`/`@id` `skos:altLabel`) onto `sro:Symptom` maps `symptom_report.verbatim_customer_text` directly to `sro:Fault` and `KB-Cxx-yy` playbooks, bridging `sro:userLifeworld` phrasing (*"baterai kembung"*, *"sentuh hantu"*) to `sro:benchClinic` probes.
3. **CS Deflection, L1–L4 Staffing & Salvage Automation:** Binding `:hasDIYLevel`, `:recommendedChannel`, `:requiresTechnicianLevel` (`:tech_L1`–`:tech_L4`), `:hasCostBand`, and `:estimatedTime` to `ontology_repair_procedure` and `part_lot` enables `Self-service` deflection (`KB-C10-03`), skill-tier bench routing, `diagnostic_cost_cap` screening (`RefurbishCandidateSnapshot`), and `vw_donor_candidate_components` allocation.
4. **Executable Compliance & Dual-Persona v2.1.0 Portal:** Section 10 rules (B3 Li-ion hazmat, original-IMEI-only `KB-C05-02b`, FRP ownership proof `KB-C10-02`) become hard gates in `trg_block_power_test_on_hazard` and `consent_gate`. Extending `kb-handbook-perbaikan-smartphone.html` delivers a bilingual portal serving customers and technicians with `Layer 0.5` holds, `redOnGround` Diode Mode baselines, interactive topology graphs, and JSON-LD exports.

---

### Advisor 4: The Outsider
Yes—integrate `old-works/` into SRO v2.1.0 **strictly as a Frontline KM & Intake Layer**, never by merging Indonesian shop categories and academic OWL jargon into one undifferentiated document.

Inspecting both suites reveals five concrete usability and safety traps:
1. **Contradictory, Unsafe Triage:** `kb-handbook-perbaikan-smartphone.pdf` (p. 7 `Pohon Triase`) and `kb-handbook-perbaikan-smartphone.html` tell CS agents at Step 1 to charge a dead phone *"15 menit dgn charger asli"* **before** checking liquid ingress (Step 2) or battery swelling (Step 3). That flatly contradicts SRO's **Layer 0.5 Safety Gate** (`triage-and-subontologies-reference.md`, `trg_block_power_test_on_hazard` in `repair-shop-schema.sql`). v2.1.0 must force Layer 0.5 before any charging step.
2. **Curse of Knowledge:** `ontology-smartphone-repairment-final.md` leads with Heidegger (*Zuhandenheit*), Annemarie Mol, BFO, and eight metaphorical "deaths" (`clinicalDeath`, `socialDeath`) before showing practical diagnostics. Conversely, `old-works/` (`glosarium`, `KB-C01`–`KB-C14`) uses real customer language (*"sentuh hantu"*, *"baterai kembung"*). Default the v2.1.0 HTML portal to plain symptoms, DIY/cost/channel tags, and synonyms; tuck `SROIQ` and BFO into a separate ontologist/developer view.
3. **Routing & Enum Collisions:** `old-works/` routes `KB-C02-02` (swollen battery, `level: "L2"`, `kesulitan: 2`) to `channel: "Spesialis board/data"` (an L4 channel), and classifies `KB-C10-02` (FRP) as `L1` DIY without SRO's `ownership_verified` gate (`repair-shop-schema.json`). Meanwhile, `L1`–`L4` (`budi-topologi-kerusakan-smartphone.html`, `Diagram_Mermaid_Kerusakan_Android.md`) clashes with `tech_skill_tier_enum` (`tier_1_triage`–`tier_3_microsoldering`) and `repair_tier` (1–4). Worse, `data_risk_enum` (`none`, `low`, `high` in `repair-shop-schema.sql` and `repair-shop-schema.json`) contradicts both `triage-and-subontologies-reference.md` (`Medium`, `Critical`) and `old-works/` (`Rendah`, `Menengah`, `Tinggi`).
4. **Platform Blindspot:** `old-works/` covers Android 2016–2026 only, while SRO emphasizes Apple (`CryptographicQuartet`, `panic-full`). Tag every `KB-Cxx-xx` entry with `os_family` applicability.
5. **Language-Mixing Friction:** Keep JSON keys (`additionalProperties: false` in `repair-shop-schema.json`), SQL enums, and `sro:` IRIs strictly English; expose `@en`/`@id` labels and `glosarium` terms via clean UI language toggles, not interleaved bilingual prose.

---

### Advisor 5: The Executor
**Verdict: Integrate via ADR-001's two-plane contract as SRO `v2.1.0`; do not merge `old-works/` verbatim.** Direct inspection exposes three breaking mismatches: `KM_Ontologi_Android.ttl` binds untyped string literals (`"Rendah"`, `"2026-06-16"`) onto `owl:ObjectProperty` predicates (`:hasUrgency`, `:hasDIYLevel`, `:hasCostBand`, `:recommendedChannel`), breaking OWL 2 DL; `kb-handbook-perbaikan-smartphone.html` `DATA.triase` Step 1 instructs 15-minute charging *before* Steps 2–3 liquid/swelling checks, violating Layer 0.5 Safety Gates (`trg_block_power_test_on_hazard`); and `repair-shop-schema.sql` uses 3-tier `tech_skill_tier_enum` while `Topologi_Taksonomi.mermaid` uses `L1`–`L4`.

**Pragmatic `v2.1.0` Contract (Zero Drift, Offline-Verifiable):**
1. **OWL (`sro-ontology.ttl`):** Bump `owl:versionInfo` to `"2.1.0"`; keep the 12-class `AllDisjointClasses` partition intact. Put `sro:KnowledgeArticle`, `sro:GlossaryTerm`, `sro:TriageStep`, and `sro:FaultCategory` (`cat_C01`–`cat_C14`) under `sro:InformationEntity`; put `UrgencyLevel`, `DIYLevel`, `CostBand`, `ServiceChannel`, `TechnicianLevel` (`L1`–`L4`), and `DifficultyLevel` (`1–5`) under `sro:StateType` as `owl:AllDifferent` IRIs with `xsd:date` review fields. Map `KB-C01-01`–`KB-C14-03` (`KB-C05-02b` inclusive) to `sro:Fault`; model `budi-topologi-kerusakan-smartphone.html`'s 10 `DATA.relations` edges via non-transitive `sro:kbTopologyLink` so `sro:causes+` remains acyclic.
2. **SHACL/SPARQL (`sro-shapes-and-queries.ttl`):** Add `S8` (non-literal `C01`–`C14`/enum IRIs, `1–5` difficulty), `S9` (Section 10 compliance: `KB-C10-02` FRP/`KB-C05-02b` IMEI require `consent_gates.ownership_verified`; `C02-02`/`C11` trigger Layer 0.5 holds), `S10` (6-month `nextReview` SLA), and `CQ11–CQ14` (modality coverage, `L1`–`L4` escalation, topology traversal, review/glossary queries).
3. **SQL (`repair-shop-schema.sql`):** Add 5 ENUMs (`urgency_level_enum`, `diy_level_enum`, `cost_band_enum`, `service_channel_enum`, `km_tech_level_enum`) and 5 seeded tables (`km_fault_category`, `km_knowledge_article`, `km_topology_edge`, `km_glossary_term`, `km_triage_step` with Layer 0.5 first) FK-linked to `ontology_fault` and `knowledge_source_revision`.
4. **JSON, Docs & Portal:** Bump `repair-shop-schema.json` `ontology_version`, extend `@context` with KM IRIs, and add `allOf` gates linking `kb_article_id` (`KB-C10-02`/`KB-C05-02b`/`C11`) to `consent_gates.ownership_verified` and `safety_hazards`. Sync `ontology-diagrams.md` (adding a `C01–C14` + 10-edge atlas), `triage-and-subontologies-reference.md`, and `ontology-smartphone-repairment-final.md`. In `sro-kb-portal.html`, embed the unified 68-article/35-glossary/8-triage-step/10-edge dataset inside `<script type="application/json">` rather than JS literals so PowerShell `ConvertFrom-Json` validates both `repair-shop-schema.json` and portal data alongside cross-ID/syntax checks on `.ttl`/`.sql`/`.md`, leaving `old-works/` untouched.

---

## 4. Blind Peer Review Round (Stage 2)

**Anonymization Mapping Key (Revealed):**
- **Response A** = The Contrarian
- **Response B** = The Expansionist
- **Response C** = The First Principles Thinker
- **Response D** = The Executor
- **Response E** = The Outsider

| Peer Reviewer | 1st (Best) | 2nd | 3rd | 4th | 5th (Worst) |
|---|---|---|---|---|---|
| **Reviewer 1 (Contrarian lens)** | **D** (Executor) | **C** (First Principles) | **E** (Outsider) | **A** (Contrarian) | **B** (Expansionist) |
| **Reviewer 2 (First Principles lens)** | **D** (Executor) | **C** (First Principles) | **A** (Contrarian) | **E** (Outsider) | **B** (Expansionist) |
| **Reviewer 3 (Expansionist lens)** | **D** (Executor) | **C** (First Principles) | **A** (Contrarian) | **E** (Outsider) | **B** (Expansionist) |
| **Reviewer 4 (Outsider lens)** | **D** (Executor) | **A** (Contrarian) | **C** (First Principles) | **E** (Outsider) | **B** (Expansionist) |
| **Reviewer 5 (Executor lens)** | **D** (Executor) | **A** (Contrarian) | **C** (First Principles) | **E** (Outsider) | **B** (Expansionist) |

### Peer Reviewer 1 (Contrarian lens)
- **Strongest: D.** Translates ADR-001 into a concrete `v2.1.0` blueprint across OWL, SHACL, SQL, JSON Schema, docs, and an offline-verifiable portal—preserving `AllDisjointClasses` and separating `kbTopologyLink` from `sro:causes+`. Still misses `KB-C02-02` Heat gun and `KB-C04-02` uncapped-voltage hazards, `data_risk_enum` clashes, `os_family` tagging, and unmapped RDF IRIs in `S9`.
- **Biggest Blind Spot: B.** Introduces safety and OWL 2 DL failures: ingesting Step 1 charging, `KB-C02-02` Heat gun, and uncapped voltage injection without sanitization; mapping symmetric `:sharesComponentWith` onto asymmetric `sro:directlyCauses` (violating `S4` and `AllDisjointClasses`); promoting tool/IC `:GlossaryTerm`s onto `sro:Symptom`; and ignoring `tech_skill_tier_enum` vs `L1`–`L4` and `data_risk_enum` collisions.
- **Missed by All Five:** Empty SQL catalogs (`0` `INSERT` seeds in `repair-shop-schema.sql`, `NOT NULL` `reuse_license_terms`) & sparse SRO ABox (`5` `Symptom`/`Function` individuals with `0` `@id` tags, missing software/audio/camera fault classes); internal `old-works/` defects (`KM_Ontologi_Android.jsonld` `@context` omits `vocab:`/`cat:`/`kb:` and `@type:"@id"`, `v1.0` vs `v2.0-KM` drift); bilingual SQL/JSON mechanics under `additionalProperties: false`.

### Peer Reviewer 2 (First Principles lens)
- **Strongest: D.** Only actionable `v2.1.0` contract across all 7 deliverables plus `sro-kb-portal.html` preserving ADR-001's Two-Plane seam, `AllDisjointClasses`, `S4` acyclicity (`kbTopologyLink`), and Layer 0.5/Section 10 gates. Caveat: maps `KB-*` 1:1 to `sro:Fault`, duplicates `technical_claim` via `km_*` tables, and omits `@en`/`@id` details.
- **Biggest Blind Spot: B.** Treats `old-works/` as production-safe, missing OWL 2 DL string-on-`ObjectProperty` errors, lethal Layer 0.5 regressions (`DATA.triase[0]`, `"Heat gun"` in `KB-C02-02`), inverted edges (`KB-C14-03 -> KB-C04-01`), `L1`–`L4`/3-tier/`data_risk_enum` clashes, `AllDisjointClasses` breaks, and `additionalProperties: false`.
- **Missed by All Five:** Single-source sync & zero `ontology_*` SQL seed rows; `v2.0.0 -> v2.1.0` backward compatibility (`owl:priorVersion`, pinned `VisitSnapshot`s); `1:N` decomposition of multi-cause `KB-*` bundles (`KB-C01-02`); `case_reference -> claim_review_decision` feedback; `custody_pii`-isolated offline portal.

### Peer Reviewer 3 (Expansionist lens)
- **Strongest: D.** Only concrete, verifiable `v2.1.0` contract across all 7 deliverables and `sro-kb-portal.html` (`S8`–`S10`, `CQ11`–`CQ14`, JSON `@context`, `allOf` gates, `<script type="application/json">`). Omits `@en`/`@id` bilingual specs and duplicates `technical_claim`.
- **Biggest Blind Spot: B.** Maps `KM` edges directly onto `sro:directlyCauses`/`sro:triggersNextState`, missing OWL 2 DL string-on-`ObjectProperty` crashes, `AllDisjointClasses` collisions, inverted edges, lethal Layer 0.5 hazards, and enum clashes.
- **Missed by All Five:** Rich `alat`/`komponen`/`waktu` fields in `.jsonld` (208 nodes) & `.html` (dropped by `.ttl`) aligned with `triage-and-subontologies-reference.md`’s 25-row matrix and `est_duration_min`; closed-loop portal emitting validated `repair-shop-schema.json` intake payloads and feeding QC outcomes back into `claim_review_decision` and `bayesian_probe_prior`.

### Peer Reviewer 4 (Outsider lens)
- **Strongest: D.** Full `v2.1.0` ADR-001 plan across all 7 deliverables + `sro-kb-portal.html` with `<script type="application/json">`, Layer 0.5 restored, and `kbTopologyLink` avoiding `S4` cycles.
- **Biggest Blind Spot: B.** Ignores OWL 2 DL corruption, `AllDisjointClasses` breaks, Layer 0.5 hazards, `"Heat gun"`, inverted `C14-03`, and enum clashes.
- **Missed by All Five:** `v2.0.0` `VisitSnapshot` compatibility with `DEFAULT '2.0.0'` and version-gated schemas; offline CDN-free portal (since `old-works` HTML loads CDN Mermaid); audit of `.xlsx`/`.docx`/dual PDFs/`v1.0` vs `v2.0-KM` drift.

### Peer Reviewer 5 (Executor lens)
- **Strongest: D.** Only executable blueprint covering all 7 `v2.1.0` deliverables plus `sro-kb-portal.html` with `S8`–`S10`/`CQ11`–`CQ14`, SQL tables/ENUMs, JSON `allOf` gates, and JSON-embedded portal data.
- **Biggest Blind Spot: B.** Unbuildable and hazardous (`AllDisjointClasses` breaks, `KB-C14-03` cycle errors, string-on-`ObjectProperty`, unpatched Step 1 charging & `"Heat gun"`, enum collisions).
- **Missed by All Five:** Zero `INSERT` seeds in `repair-shop-schema.sql` for `ontology_fault`/`knowledge_source_revision` breaking D's FKs + duplication with `technical_claim`/`applicability_scope`; local runtime tooling (`node` runs locally while `python` stub/no `psql`/`pyshacl`/`riot` exist, and PowerShell `ConvertFrom-Json` cannot validate `allOf`, OWL, SHACL, or SQL triggers); SSOT generator and `v2.0.0` snapshot migration compatibility.

---

## 5. Chairman's Synthesis & Final Verdict

## Where the Council Agrees
Advisors and blind reviewers agree to integrate `old-works/` (kept strictly read-only) only via structural refactoring:
- **No raw `.ttl`/`.jsonld` import:** `KM_Ontologi_Android.ttl` breaks OWL 2 DL (`owl:ObjectProperty` holding string literals, dangling IRIs, zero `:requiresTool`/`:TriageStep` instances) and cannot touch `repair-shop-schema.json` (`additionalProperties: false`).
- **Keep the 12-class `owl:AllDisjointClasses` core:** Model `KnowledgeArticle` (`KB-C01-01`–`KB-C14-03`), `GlossaryTerm`, `TriageStep`, and `FaultCategory` (`C01`–`C14`) under `sro:InformationEntity` / `skos:ConceptScheme`—never under `sro:Fault` or `sro:MaterialEntity`.
- **Enforce Layer 0.5 safety first:** Reject legacy Step 1 ("charge 15 minutes"); mandate swollen-cell and liquid-ingress holds (`SafetyHazardObservation`, `trg_block_power_test_on_hazard`) before applying power.
- **English-canonical contracts, `@en`/`@id` presentation:** Keep SQL schemas, enums, JSON keys, and IRIs English; expose bilingual labels/synonyms via SKOS and UI toggles.
- **Preserve acyclic `sro:causes+` (`S4`):** Prohibit document-to-document causal assertions (`:kb_* :causes :kb_*`).

## Where the Council Clashes
1. **Quarantine vs. Operational Dispatch:** *Contrarian (A)* and *First Principles (C)* confine legacy articles to `InformationEntity` and `technical_claim`/`applicability_scope`, while *Expansionist (B)* pushes active cross-fault inference, `L1`–`L4` routing, Section 10 gates, and salvage allocation (`vw_donor_candidate_components`).
2. **1:1 vs. 1:N Fault Mapping:** *Executor (D)* maps `KB-*` 1:1 to `sro:Fault`, while *PR2* proves bundled articles (e.g., `KB-C01-02`) span multiple faults, symptoms, and procedures.
3. **Standalone `km_*` vs. Existing KM Tables:** *Executor (D)* adds five `km_*` tables, risking drift against `repair-shop-schema.sql`'s existing `knowledge_source_revision`, `technical_claim`, `applicability_scope`, and `claim_review_decision`.
4. **Tier & Enum Collisions:** Legacy `L1`–`L4` channels and `kesulitan` (`1–5`) clash with `tech_skill_tier_enum` (`tier_1_triage`–`tier_3_microsoldering`) and `repair_tier` (`1–4`); `data_risk_enum` (`none`/`low`/`high`) omits `medium`/`critical`.

## Blind Spots the Council Caught
- **Unseeded Catalogs & Sparse ABox:** `repair-shop-schema.sql` has zero `INSERT` seeds (`ontology_*`, `knowledge_source_revision` with `reuse_license_terms NOT NULL`), breaking FKs; `sro-ontology.ttl` seeds only five `Symptom`/`Function` individuals and omits audio/camera/software fault classes.
- **Hazards & Misrouting:** `KB-C02-02` lists `"Heat gun"` on swollen Li-ion cells and misroutes `kesulitan: 2` to `L4` (`Spesialis board/data`); `KB-C04-02` advises uncapped `"Injeksi tegangan"`; `KB-C10-02` allows `L1` DIY unlock without `ownership_verified`; `KB-C01-01` misroutes OCA lamination to `"microsoldering"`.
- **Broken Topology & `@context`:** `C14-03 -> C04-01` inverts thermal-to-solder-fatigue causality; `C13-02 -> C01-02` conflates `CalibrationAct` gating with display faults; `KM_Ontologi_Android.jsonld` (208 nodes) `@context` omits `vocab:`/`cat:`/`kb:`, while `.jsonld`/`.html` carry `alat`/`komponen`/`waktu` dropped by `.ttl`.
- **Platform & Cryptography Gaps:** `KB-C12-03` omits FBE keys bound to `sro:SoC`; `KB-C05-02b` omits `0..N` `sro:IMEI` on `BasebandProcessor`; Android-era data lacks `os_family` (`iOS` `ActivationLockFault`, `CryptographicQuartet`, `CalibrationAct`, Knox `0x1`).
- **Compatibility, Drift & Offline Verification:** Missing `v2.0.0 -> v2.1.0` `VisitSnapshot` compatibility (`owl:priorVersion`), `case_reference -> claim_review_decision` feedback, `.xlsx`/`.docx`/dual-PDF/`v1.0`-vs-`v2.0-KM` drift audit, CDN-free portal (`custody_pii`-isolated), and local validation gaps (`node` works; `python` stub/missing `psql`/`riot`/`pyshacl`; PowerShell `ConvertFrom-Json` skips `allOf`, OWL, SHACL, SQL triggers).

## The Recommendation
Adopt **Executor's (D) `v2.1.0` two-plane architecture**, hardened with Contrarian/First-Principles boundaries and Peer Review fixes:
- **OWL (`sro-ontology.ttl`):** Bump to `2.1.0` (`owl:priorVersion` `2.0.0`). Keep `AllDisjointClasses`; place `KnowledgeArticle`, `TriageStep`, and `C01`–`C14` + 35 `@en`/`@id` `GlossaryTerm`s as `skos:ConceptScheme` under `InformationEntity`, with `UrgencyLevel`/`DIYLevel`/`CostBand`/`ServiceChannel`/`TechnicianLevel`/`DifficultyLevel` as `AllDifferent` individuals under `StateType`. Add audio/camera/software fault classes, expanded `Symptom`/`Function` individuals, 1:N article links, and non-transitive `sro:kbTopologyLink` for the 10 corrected edges (fixing `C14-03`/`C04-01`, gating `C13-02` via `CalibrationAct`).
- **SHACL/SPARQL (`sro-shapes-and-queries.ttl`):** Add `S8` (IRI enums, `1–5`, `os_family`), `S9` (ownership proof, IMEI/B3 compliance, banning heat guns on `SwollenCell` and uncapped injection), `S10` (6-month `nextReview` SLA), and `CQ11–CQ14`.
- **SQL (`repair-shop-schema.sql`):** Keep `DEFAULT '2.0.0'` snapshot compatibility, extend `data_risk_enum` (`none`/`low`/`medium`/`high`/`critical`), and map `L1`–`L4` to `repair_tier` + `tech_skill_tier_enum`. Unify KM: seed `ontology_*` and `knowledge_source_revision`, project all 68 articles into `technical_claim` + `applicability_scope` (`os_family`, `est_duration_min`, `alat`, FBE/Quartet rules), pair with `km_fault_category`, `km_article_catalog`, `km_topology_edge`, `km_glossary_term`, and Layer-0.5-first `km_triage_step`, and wire `case_reference -> claim_review_decision`.
- **JSON, Docs & Portal:** Add `allOf` `kb_article_id` consent/hazard gates to `repair-shop-schema.json`. Upgrade all 7 deliverables to `v2.1.0` (English-primary, `@en`/`@id` metadata, scrubbed hazards/routing). Deliver offline, CDN-free `sro-kb-portal.html` embedding the canonical JSON dataset (`<script type="application/json">`), `@en`/`@id` toggle, Frontline-vs-Developer views, inline topology/Diode Mode baselines, and `custody_pii`-free JSON-LD export—verified by a Node validator.

## The One Thing to Do First
**Audit all `old-works/` variants (`v1.0` vs. `v2.0-KM`, `.jsonld`, `.html`, `.xlsx`, `.docx`, dual PDFs) and generate one hazard-scrubbed canonical JSON master dataset plus the `repair-shop-schema.sql` `ontology_*`/`knowledge_source_revision` seed script**, resolving Layer 0.5 holds, 1:N fault links, `C14-03` causality, `os_family` tags, and enum mappings before editing downstream files.
