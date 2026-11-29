# ADR-0001: Browser WASM SQLite (`sql.js`) + IndexedDB for Static Hosting

- **Status**: Accepted
- **Date**: 2026-11-29

## Context
The Budi Repair Shop prototype needed a real relational SQLite database seeded with dummy shop data, while also deploying cleanly as a zero-backend static site to GitHub Pages (`https://dapih.github.io/budi-repairshop-1/`).

## Decision
Use **WASM SQLite (`sql.js`)** backed by browser **IndexedDB** (`budi-repair-sqlite-v2`), bundling `sql-wasm.wasm` directly in `prototype/public/` via `prototype/scripts/copy-wasm.mjs` (zero external CDN calls). In Vitest (`jsdom`), load `public/sql-wasm.wasm` via Node `fs.readFileSync` as `wasmBinary` so real SQLite DDL, transactions, and read-only SQL queries run in unit tests.

## Consequences
- **Positive**: Zero server infrastructure needed; deploys statically to GitHub Pages; supports a real Superadmin SQLite Inspector (27 normalized tables—expanded from 24 on 2026-11-29 to include `stock_reservations`, `notification_outbox`, and `offline_sync_queue`, read-only SQL query runner, bi-directional `.sqlite` binary export/import hydration, and Reset Demo DB).
- **Trade-off**: Data persists per browser/device rather than syncing across separate physical devices until a backend API (`node:sqlite` or PostgreSQL `sro_ops`) is introduced for production.
