# ADR-0003: Auto-Discovered Module Architecture via `import.meta.glob`

- **Status**: Accepted
- **Date**: 2026-11-29

## Context
Parallel development across 10 feature modules (`ops`, `intake`, `bench`, `pos`, `qa`, `inventory`, `tkms`, `channels`, `analytics`, `admin`) risks merge conflicts if every module must be manually imported into a central registry file.

## Decision
Use Vite's `import.meta.glob<ModuleExports>('./*/*Module.tsx', { eager: true })` in `prototype/src/modules/moduleLoader.ts` to auto-discover every module's `moduleDescriptor` export sorted by `order` (`1..10`), and guard icon key parity (`ICON_MAP` in `App.tsx`) with `prototype/src/modules/moduleLoader.test.ts`.

## Consequences
- **Positive**: Zero-collision parallel module authoring; adding or removing a module requires zero edits to `App.tsx` or `moduleLoader.ts`.
- **Trade-off**: Dynamic icon string lookup requires contract test coverage (`moduleLoader.test.ts`) to catch typos between tickets and `ICON_MAP`.
