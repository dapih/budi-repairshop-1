# Decisions Log

Dated record of architectural, documentation, and workflow decisions in `dapih/budi-repairshop-1`.

## Wiki Location

- On 2026-11-29, the user agreed to store the chief-of-staff dated wiki in `docs/wiki/` inside `dapih/budi-repairshop-1`.

## Repository ADRs Cited

- As of `dapih/budi-repairshop-1@0792427` (2026-11-29), three Architecture Decision Records govern the prototype:
  - [ADR-0001](../adr/0001-wasm-sqlite-for-github-pages.md) — Browser WASM SQLite (`sql.js`) + IndexedDB (`budi-repair-sqlite-v2`) for zero-backend GitHub Pages static deployment.
  - [ADR-0002](../adr/0002-nine-actor-rbac-and-four-eyes-approvals.md) — 9-actor RBAC roster (12 `UserRole` codes) and Four-Eyes approval segregation.
  - [ADR-0003](../adr/0003-auto-discovered-module-architecture.md) — Zero-collision module auto-discovery via Vite `import.meta.glob` and `ModuleDescriptor`.

## Documentation Architecture

- On 2026-11-29, starting from `dapih/budi-repairshop-1@40f0a32`, the documentation bundle was organized into two separate tracks under `docs/` linked from `docs/README.md`:
  - `docs/user-guide/` — End-user guidelines for non-technical shop roles and customers following Diataxis, WCAG textual accessibility, and Vercel Writing Guidelines.
  - `docs/technical/` — Technical documentation for developers, operators, and AI agents.
- See [documentation-bundle.md](./documentation-bundle.md) for full bundle history and [prototype-quirks.md](./prototype-quirks.md) for code fixes triggered on 2026-11-29.

## UI/UX Redesign Direction (2026-11-29)

- On `2026-11-29`, after a parallel audit of `dapih/budi-repairshop-1@fbabade` using the three project-local skills (`ux-heuristics`, `design-audit`, `web-design-guidelines`), the user confirmed five binding design decisions for [ui-ux-improvement-plan.md](../ui-ux-improvement-plan.md):
  1. **Skill Constraint**: Use project-local `.agents/skills` (`web-design-guidelines`, `design-audit`, `ux-heuristics`) and explicitly exclude `good-css`.
  2. **Visual Direction (`A1`)**: **Crisp Daylight Workshop** — calm light surfaces (`#F8FAFC` / `#FFFFFF`), light elevated topbar, 1 restrained primary brand accent, strict semantic status colors, and a bundled primary typeface.
  3. **Bug Remediation Scope (`A2`)**: Fix all UX-breaking state, data-loss, masking, timeline, and destructive-confirmation bugs surfaced by the audit alongside the UI/UX redesign.
  4. **Terminology & Jargon (`A3`)**: **Human-First Progressive Disclosure** — plain EN/ID copy for frontline staff and customers, canonical SRO/KB codes retained strictly as subtle secondary badges or behind an optional Technical/Ontologist toggle, with lockstep Vitest updates and a presentation note in [GLOSSARY.md](../../GLOSSARY.md).
  5. **Onboarding & Demo Controls (`A4`)**: **Guided Journeys + Expandable Roster** — clean `#/login` highlighting 4 starter roles (*Front Desk*, *Technician*, *Shop Owner*, *Customer*) with an expandable "All 12 Demo Roles" drawer (no `superadmin` pre-fill), moving `SQLite WASM` / `Reset Demo DB` / simulators into a quiet **Demo Tools** menu inside the staff shell (hidden in Customer Portal).
  6. **Approval Gate (`A5`)**: Author [ui-ux-improvement-plan.md](../ui-ux-improvement-plan.md) and update `docs/wiki/` for review and approval before editing any files in `prototype/`.
  7. **Locked Implementation Checkpoints (`2026-11-29`)**: Deep Indigo (`#4338CA`) primary accent, `@fontsource/ibm-plex-sans` + `@fontsource/ibm-plex-mono` offline font pairing, sequential **Phase 1 → Phase 2 → Phase 3** execution directly on branch `ui_ux_improvement_plan`.
