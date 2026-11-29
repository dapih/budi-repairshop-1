# Technical Documentation Hub

This hub orients developers, operators, and Artificial Intelligence (AI) coding agents working on the Budi Repair Shop prototype (`dapih/budi-repairshop-1`). You'll find the tech stack summary, non-negotiable system invariants, and direct links to installation, architecture, schema, workflow, and troubleshooting guides.

## System Overview & Purpose

The Budi Repair Shop prototype delivers a full-scope, mobile-first repair shop Enterprise Resource Planning (ERP) web application running completely in the browser with zero backend servers.

The project lives inside `prototype/` and deploys statically to GitHub Pages at [https://dapih.github.io/budi-repairshop-1/](https://dapih.github.io/budi-repairshop-1/). It synthesizes multi-researcher operational proposals alongside the finalized Smartphone Repair Ontology (SRO) v2.1.0 corpus without Minimum Viable Product (MVP) feature cuts. Every shop workflow—from Layer 0.5 safety triage and microsoldering telemetry to 4-valued Quality Control (QC), serialized stock ledgers, and Indonesian Point of Sale (POS) split checkout—runs interactively against a real in-browser WebAssembly (WASM) SQLite database.

| Layer | Technology & Version | Role in Prototype |
|---|---|---|
| UI Framework | React `19.1.0` + TypeScript `5.8.3` (`strict: true`) | Component views, reactive state, compile-time domain contracts |
| Build & Dev Server | Vite `7.3.8` (`@vitejs/plugin-react` `4.4.1`) | Hot module reload, `import.meta.glob` module discovery, `manualChunks` splitting (`vendor-sqljs`, `data-sro-ontology`, `vendor-icons`, `vendor-react`) |
| Styling & Icons | Tailwind CSS `4.1.6` (`@tailwindcss/vite`) + `@fontsource/ibm-plex-sans` / `ibm-plex-mono` + `lucide-react` `0.511.0` | Crisp Daylight Workshop tokens (`index.css`), mobile-first responsive layout, accessible `<dialog>`/drawer primitives, icon registry |
| Local Relational DB | `sql.js` `1.17.0` + IndexedDB (`budi-repair-sqlite-v2`) | 27-table WASM SQLite mirror, Superadmin-gated read-only SQL inspector, bi-directional `.sqlite` snapshots |
| Test Runner | Vitest `3.1.3` + Testing Library `16.3.0` + `jsdom` `26.1.0` | 14 test suites running 87 tests against real WASM SQLite |
| Static Deployment | GitHub Actions (Node.js `24`) + GitHub Pages | Automated typecheck, Vitest gate, and `/budi-repairshop-1/` deployment |

## Core Engineering Principles & System Invariants

Six enforced engineering invariants govern every module, state mutation, and test suite across the codebase.

1. **Zero-collision module ownership**: Feature modules live in isolated folders under `prototype/src/modules/<slug>/*Module.tsx` and auto-register through `import.meta.glob` so parallel work avoids merge conflicts in central registries.
2. **Append-only operational ledgers**: Inventory events (`StockMovement`), audit entries (`AuditLogEntry`), and financial invoices (`PosInvoice`) append new records instead of overwriting history.
3. **Immutable closed tickets**: Active tickets are never hard-deleted; staff archive them with a mandatory `archiveReason`, and post-pickup warranty returns create a new `RepairTicket` linked through `priorTicketId`.
4. **Version-pinned `VisitSnapshot`**: Every ticket stores point-in-time device state (battery health, lock states, intake checklist, `ontologyVersion`, `policyVersion`) inside `VisitSnapshot` rather than mutating the timeless `DeviceRecord`.
5. **Four-Eyes Role-Based Access Control (RBAC) segregation**: Nine actor interfaces enforce strict boundaries across physical custody (`warehouse`), commercial purchasing (`procurement`), bench execution (`tech_l1`–`tech_l4`), independent quality verification (`qc_tester`), technical approval (`lead_tech`), and commercial approval (`owner` / `superadmin`).
6. **Deterministic offline-first browser state**: React state persists synchronously to `localStorage` (`budi-repair-prototype-v1`) and mirrors into 27 SQLite tables persisted in IndexedDB, with locally bundled `public/sql-wasm.wasm` requiring zero Content Delivery Network (CDN) access.

## Quick-Start Navigation for Developers & AI Agents

Use this index to jump straight to the specification, contract, or operational guide that matches your current task.

| Audience & Goal | Primary Document | What You'll Find |
|---|---|---|
| Developer: local setup & CI/CD | [Installation, Local Development & Deployment](./installation-and-setup.md) | Node.js 24 setup, Windows `npm.cmd` rules, npm scripts, GitHub Pages pipeline |
| Developer: system design & decisions | [Design Architecture & ADRs](./architecture-and-adrs.md) | System flowcharts, routing, dual persistence, Architecture Decision Records (ADRs) `0001`–`0003` |
| Developer & AI Agent: exact contracts | [Technical Specifications, Schema, RBAC & Ontology](./specifications-and-data-model.md) | 27 SQLite tables, `domain.ts` types, 12-role RBAC matrix, Hard Gates, SRO v2.1.0 |
| Developer & AI Agent: making changes | [Developer & AI Agent Workflows](./developer-and-agent-workflows.md) | Step-by-step recipes for modules, schema, RBAC, i18n, Vitest, and AI protocols |
| Developer & Operator: fixing issues | [Technical Troubleshooting, FAQ & Limitations](./troubleshooting-and-limitations.md) | Symptom-to-fix guide, technical FAQ, and code-verified prototype boundaries |
| AI Agent: repo entry & rules | [AGENTS.md](../../AGENTS.md) | Issue tracker (`gh` CLI), canonical triage labels, domain doc layout |
| AI Agent: canonical vocabulary | [GLOSSARY.md](../../GLOSSARY.md) | Single-context domain terms, 8 `EOLState` values, Council drift resolutions |
| Developer & AI Agent: baseline spec | [Interactive Prototype Specification](../prototype-spec.md) | Original cross-module specification and 9 pre-seeded Indonesian scenarios |
| Developer & AI Agent: governance docs | [Domain Docs](../agents/domain.md), [Issue Tracker](../agents/issue-tracker.md), [Triage Labels](../agents/triage-labels.md) | Vocabulary enforcement, ADR conflict flagging, GitHub Issues workflow |
| Non-technical staff & demos | [End-User Guidelines Hub](../user-guide/README.md) | Plain-language tutorials, role playbooks, and feature reference |
| Release & docs history | [Changelog](../CHANGELOG.md) | Git commit history and documentation revision log |
