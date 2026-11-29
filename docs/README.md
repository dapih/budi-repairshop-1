# Budi Repair Shop Documentation Hub

This portal connects you to two complete documentation tracks for the Budi Repair Shop prototype (`dapih/budi-repairshop-1`). Shop staff and customers can use the plain-language End-User Guidelines in `./user-guide/`, while software engineers and Artificial Intelligence (AI) coding agents can use the Technical Documentation in `./technical/`. Both tracks mirror the live web application at https://dapih.github.io/budi-repairshop-1/ and share the canonical domain vocabulary in [GLOSSARY.md](../GLOSSARY.md).

## Choose Your Documentation Track

Pick the track that matches your role and goal so you land directly on the right level of detail.

| Audience | Primary Goal | Start Here |
| --- | --- | --- |
| Front desk staff, technicians, Quality Control (QC) testers, warehouse, procurement, owners, and customers | Learn daily shop workflows, try a 5-minute shift, or fix counter errors without reading code | [Budi Repair Shop End-User Guidelines](./user-guide/README.md) |
| First-time demo visitors (non-technical) | Complete one guided end-to-end ticket shift and customer quote approval in 7 minutes | [Quickstart Tutorial: Your First 7-Minute Shift](./user-guide/quickstart-tutorial.md) |
| Shop owners evaluating policies and governance | Understand safety gates, Four-Eyes approvals, and the 8 shop operating policies | [Concepts and Principles](./user-guide/concepts-and-principles.md) |
| Developers, maintainers, and DevOps engineers | Install locally, inspect the 27-table WebAssembly (WASM) SQLite schema, or deploy to GitHub Pages | [Technical Documentation Hub](./technical/README.md) |
| Contributors and AI coding agents | Add auto-discovered modules, extend Role-Based Access Control (RBAC), or follow repository governance rules | [Developer & AI Agent Workflows](./technical/developer-and-agent-workflows.md) |
| Release trackers and auditors | Review prototype commit milestones and documentation revision history | [Release and Documentation Changelog](./CHANGELOG.md) |

## Diataxis Map Across Both Tracks

This documentation bundle organizes every guide into the four Diataxis modes plus dedicated troubleshooting so tutorials stay fast, references stay factual, and explanations stay clear of step-by-step noise.

| Mode | Purpose | End-User Guidelines (`docs/user-guide/`) | Technical Documentation (`docs/technical/`) |
| --- | --- | --- | --- |
| Tutorial (Learning-Oriented) | Guide you through one guaranteed happy path with visible results | [Quickstart Tutorial: Your First 7-Minute Shift](./user-guide/quickstart-tutorial.md) | [Installation, Local Development & Deployment](./technical/installation-and-setup.md) |
| How-To Guides (Task-Oriented) | Give imperative numbered steps for one concrete task at a time | [How-To Guides](./user-guide/how-to-guides.md) and [End-to-End Workflows by Role](./user-guide/workflows-by-role.md) | [Developer & AI Agent Workflows](./technical/developer-and-agent-workflows.md) |
| Explanation (Understanding-Oriented) | Explain mental models, safety principles, and architectural trade-offs | [Concepts and Principles](./user-guide/concepts-and-principles.md) | [Design Architecture & ADRs](./technical/architecture-and-adrs.md) |
| Reference (Information-Oriented) | Mirror every screen, role, table, policy, and contract neutrally | [Product Feature Reference](./user-guide/feature-reference.md) and [Guided Scenario Walkthroughs & Tips](./user-guide/walkthroughs-and-tips.md) | [Technical Specifications, Schema, RBAC & Ontology](./technical/specifications-and-data-model.md) |
| Troubleshooting and Operations | Resolve errors using Symptom, Cause, and Fix steps plus known limits | [Troubleshooting, Known Limitations & FAQ](./user-guide/troubleshooting-and-faq.md) | [Technical Troubleshooting, FAQ & Architectural Limitations](./technical/troubleshooting-and-limitations.md) |

## Canonical Repository Artifacts

These existing repository files remain the authoritative domain, architecture, and agent-governance records linked throughout both documentation tracks.

- [Budi Repair Shop — Domain Glossary (Single-Context)](../GLOSSARY.md) defines every operational entity, lifecycle stage, part grade, skill tier, and Smartphone Repair Ontology (SRO) v2.1.0 resolution.
- [Budi Repair Shop — Interactive Prototype Specification](./prototype-spec.md) documents the 10-module build contract, Crisp Daylight shell, directory layout, and pre-seeded scenarios.
- [Budi Repair Shop — UI/UX Improvement Plan](./ui-ux-improvement-plan.md) records the 3-phase Crisp Daylight design system, guided wizard plan, EN/ID copy matrix, and UX bug remediation blueprint.
- [ADR-0001: Browser WASM SQLite (`sql.js`) + IndexedDB for Static Hosting](./adr/0001-wasm-sqlite-for-github-pages.md) records the zero-backend browser database decision.
- [ADR-0002: Nine-Actor RBAC Roster & Four-Eyes Approval Boundaries](./adr/0002-nine-actor-rbac-and-four-eyes-approvals.md) records the 9-actor permission model and 6 `ApprovalKind` values (5 internal staff approval workflows—`purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, and `kb_claim`—plus customer `quotation` approval).
- [ADR-0003: Auto-Discovered Module Architecture via `import.meta.glob`](./adr/0003-auto-discovered-module-architecture.md) records the zero-collision `ModuleDescriptor` auto-discovery contract.
- [Domain Docs](./agents/domain.md), [Issue tracker: GitHub](./agents/issue-tracker.md), and [Triage Labels](./agents/triage-labels.md) define how engineering agents collaborate on `dapih/budi-repairshop-1`.
- [Release and Documentation Changelog](./CHANGELOG.md) logs every prototype commit and documentation revision.

## Documentation Maintenance and Amend Guide

Follow this scoped staleness-sweep process whenever code, UI labels, SQLite tables, or shop policies change so neither documentation track drifts from the live prototype.

1. Identify every changed user-visible surface, policy key, role rule, or database table from your pull request or commit diff.
2. Sweep all five Diataxis areas in both `./user-guide/` and `./technical/` for affected references, starting with exact UI button labels, badge text, and field names.
3. Update the tutorial in [Quickstart Tutorial: Your First 7-Minute Shift](./user-guide/quickstart-tutorial.md) if any step in the primary happy path changes, keeping it free of branches or error detours.
4. Update task steps in [How-To Guides](./user-guide/how-to-guides.md) and [Developer & AI Agent Workflows](./technical/developer-and-agent-workflows.md) when workflows add or rename controls.
5. Update neutral mirrors in [Product Feature Reference](./user-guide/feature-reference.md) and [Technical Specifications, Schema, RBAC & Ontology](./technical/specifications-and-data-model.md) whenever screens, roles, policy keys, or the 27 SQLite tables change.
6. Update [Troubleshooting, Known Limitations & FAQ](./user-guide/troubleshooting-and-faq.md) and [Technical Troubleshooting, FAQ & Architectural Limitations](./technical/troubleshooting-and-limitations.md) when error messages change or prototype limitations are resolved.
7. Update [Budi Repair Shop — Domain Glossary (Single-Context)](../GLOSSARY.md) or add a new Architecture Decision Record (ADR) under `./adr/` if you introduce new domain vocabulary or structural invariants.
8. Bump the documentation bundle version and add a dated entry under the revision history table in [Release and Documentation Changelog](./CHANGELOG.md).
