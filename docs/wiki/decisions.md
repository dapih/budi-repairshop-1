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
