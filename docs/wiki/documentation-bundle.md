# Documentation Bundle History

Dated log of how the Budi Repair Shop documentation bundle was built, tested, and amended.

## v1.0.0 Initial Dual-Audience Bundle (2026-11-29)

- On 2026-11-29, based on `dapih/budi-repairshop-1@40f0a32`, 16 new markdown files (`docs/README.md`, `docs/CHANGELOG.md`, 8 files in `docs/user-guide/`, and 6 files in `docs/technical/`) plus an updated root `README.md` were authored via parallel subagents combining `authoring-user-guide`, `user-guide-creation`, `writing-guidelines`, and `doc-coauthoring`.
- Stage 3 blind reader testing on 2026-11-29 (separate fresh-context end-user and developer/AI-agent reader agents) plus automated link/style auditing verified 157 relative links (0 broken), 3 Mermaid diagrams (0 syntax errors), and surfaced 20 concrete polish fixes (reconciling 5-vs-6 approval counts, fixing `owner` reset/`QA / QC` guidance, correcting screw map `S1`–`S5`, removing `eol_states` from `sroCanonical.json` top-level keys, adding the verbatim `ModuleDescriptor` interface and `allowedModules` matrix, and translating raw code identifiers in `docs/user-guide/`).
- All 20 findings were fixed in a two-track polish pass on 2026-11-29 before user handoff.

## Planned v1.1.0 Amend Sweep (2026-11-29)

- On 2026-11-29, the user approved fixing the code quirks logged in [prototype-quirks.md](./prototype-quirks.md). _(Superseded below by completed `v1.1.0` sweep on 2026-11-29.)_

## v1.1.0 Scoped Staleness Sweep (2026-11-29)

- On 2026-11-29, after all 6 quirk fixes landed in `dapih/budi-repairshop-1@c42fb1b` and passed `typecheck`, **14 Vitest suites (88 tests)**, and `build:pages`, two parallel amend subagents swept `README.md`, `docs/README.md`, `docs/CHANGELOG.md`, `docs/prototype-spec.md`, `docs/adr/0001-wasm-sqlite-for-github-pages.md`, all 8 files in `docs/user-guide/`, and all 6 files in `docs/technical/`.
- Updated all affected references to 27 SQLite tables, synchronous flush + bi-directional `.sqlite` import hydration (with legacy 24-table import compatibility), FIPS 180-4 SHA-256 hashing, `CustomerPortalShell` `linkedCustomerId` scoping and form reset, consistent `effectiveRole` audit logging, complete `EN / ID` modal/portal localization, and 88 passing tests.
- Automated checks on 2026-11-29 confirmed 0 broken relative links or heading anchors, 0 horizontal rules (`---`) in authored docs, 0 banned weasel words, and 0 stale `24 tables` or `81 tests` claims outside historical commit notes and legacy 24-table backup compatibility mentions.
