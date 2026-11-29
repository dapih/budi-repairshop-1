# Installation, Local Development & Deployment

This guide covers everything you need to install dependencies, run the local development server, verify typechecks and tests, and deploy the Budi Repair Shop prototype to GitHub Pages. It includes exact commands for both macOS/Linux shells and Windows PowerShell.

## Prerequisites

Install these four required tools (plus the optional GitHub CLI for contributors) before cloning or building the repository.

- **Node.js `24`**: Matches the Continuous Integration and Continuous Deployment (CI/CD) runner in [`.github/workflows/deploy-pages.yml`](../../.github/workflows/deploy-pages.yml).
- **npm**: Bundled with Node.js `24`; used to install packages from `prototype/package-lock.json`.
- **Git**: Required for cloning, branching, and pushing commits to `dapih/budi-repairshop-1`.
- **Modern browser**: Any recent Chromium, Firefox, or Safari release supporting WebAssembly (WASM) and IndexedDB.
- **GitHub CLI (`gh`) (optional / contributors)**: Required for creating and triaging issues on `dapih/budi-repairshop-1` per [`AGENTS.md`](../../AGENTS.md) and [`docs/agents/issue-tracker.md`](../agents/issue-tracker.md).

## Local Setup

Clone the repository and install all prototype dependencies inside the `prototype/` directory.

### macOS and Linux

Run these commands from your terminal to install packages and launch the local Vite dev server:

```bash
git clone https://github.com/dapih/budi-repairshop-1.git
cd budi-repairshop-1/prototype
npm install
npm run dev
```

### Windows PowerShell

On Windows PowerShell, always use `npm.cmd` instead of `npm` or `npx`. PowerShell blocks `.ps1` shim scripts under restricted execution policies and misparses ampersand (`&`) characters in workspace paths when invoking `.ps1` wrappers. Wrap any directory path containing `&` in single quotes when changing directories (for example, `cd 'C:\path\with&char\prototype'`).

```powershell
git clone https://github.com/dapih/budi-repairshop-1.git
cd budi-repairshop-1\prototype
npm.cmd install
npm.cmd run dev
```

The `dev` script copies `sql-wasm.wasm` into `prototype/public/` automatically before launching Vite. Open the local URL printed by Vite (default `http://localhost:5173/`) to reach `#/login`.

## npm Scripts Reference

All scripts run from `prototype/` and invoke local Node.js binaries directly from `prototype/node_modules/` to keep execution predictable across operating systems.

| Script | Underlying Command (`prototype/package.json`) | Purpose |
|---|---|---|
| `dev` | `node scripts/copy-wasm.mjs && node ./node_modules/vite/bin/vite.js` | Copies WASM binary to `public/` and starts Vite dev server |
| `build` | `node scripts/copy-wasm.mjs && node ./node_modules/typescript/bin/tsc -b && node ./node_modules/vite/bin/vite.js build` | Typechecks and compiles relative-base (`./`) bundle into `prototype/dist/` |
| `build:pages` | `node scripts/copy-wasm.mjs && node ./node_modules/typescript/bin/tsc -b && node ./node_modules/vite/bin/vite.js build --base=/budi-repairshop-1/` | Typechecks and builds GitHub Pages bundle with `/budi-repairshop-1/` base |
| `typecheck` | `node ./node_modules/typescript/bin/tsc -b --noEmit` | Runs strict TypeScript compiler checks across app and node configs without emitting files |
| `preview` | `node ./node_modules/vite/bin/vite.js preview` | Serves the compiled `prototype/dist/` build locally for verification |
| `test` | `node ./node_modules/vitest/vitest.mjs` | Launches Vitest (`-- --run` runs all suites once without watch mode) |
| `copy:wasm` | `node scripts/copy-wasm.mjs` | Copies `sql-wasm.wasm` from `node_modules/sql.js/dist/` into `public/` |
| `extract:sro` | `node scripts/extract-sro.mjs` | Rebuilds `src/data/sroCanonical.json` from the canonical HTML corpus |

## Asset & Corpus Build Scripts

Two Node.js scripts under `prototype/scripts/` prepare static assets so the app runs offline with zero external Content Delivery Network (CDN) calls.

### Bundling `sql-wasm.wasm` (`scripts/copy-wasm.mjs`)

`prototype/scripts/copy-wasm.mjs` checks that `node_modules/sql.js/dist/sql-wasm.wasm` exists, creates `prototype/public/` if missing, and copies the binary to `prototype/public/sql-wasm.wasm`. Vite serves `public/` assets at the configured `BASE_URL` during development and copies them verbatim into `prototype/dist/sql-wasm.wasm` during production builds. Because `dev`, `build`, and `build:pages` run `copy-wasm.mjs` first, `sql.js` never fetches WASM binaries from an external CDN.

### Extracting SRO v2.1.0 (`scripts/extract-sro.mjs`)

`prototype/scripts/extract-sro.mjs` parses the embedded `<script type="application/json" id="sro-canonical-data">` block from `initial-sources/previous-brainstorming/council-results/sro-kb-portal.html` and writes formatted JSON to `prototype/src/data/sroCanonical.json`. During extraction, it enforces two Council drift patches:

1. **CorruptedBitFault modality**: Rewrites `fault_modality` on `KB-C12-01` and any article or glossary entry referencing `CorruptedBitFault` to `NormativeFault` (replacing `PrivativeFault`).
2. **EOL jurisdiction alignment**: Aligns `ClinicalDeath` to `["DiagnosticTool", "Technician"]` with vital metric `batteryHealthPct < 80`, and aligns `LegalDeath` to `["Carrier", "Regulator", "Manufacturer"]`.

You only need to re-run `npm.cmd run extract:sro` if the upstream Smartphone Repair Ontology (SRO) source file changes. The generated `src/data/sroCanonical.json` file is already committed in the repository.

## Verification Checklist

Run these three commands from `prototype/` before committing code or opening a pull request.

```powershell
npm.cmd run typecheck
npm.cmd test -- --run
npm.cmd run build:pages
```

Confirm each gate matches the expected output:

1. **Typecheck**: `tsc -b --noEmit` exits with code `0` and zero TypeScript errors (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`).
2. **Test suite**: Vitest runs **14 test files** and passes all **87 tests** (`sqliteEngine`, `shopStore`, `rbac`, `moduleLoader`, and all 10 feature modules) within the `15000ms` per-test timeout set in [`prototype/vite.config.ts`](../../prototype/vite.config.ts).
3. **Production Pages build**: `build:pages` generates `prototype/dist/index.html`, split JS/CSS chunks (`vendor-icons`, `vendor-sqljs`, `vendor-react`, `data-sro-ontology`, `index`) under `/budi-repairshop-1/assets/`, and `prototype/dist/sql-wasm.wasm`.

## GitHub Pages CI/CD Pipeline

Every push to `main` (or manual `workflow_dispatch` trigger) runs [`.github/workflows/deploy-pages.yml`](../../.github/workflows/deploy-pages.yml) to test, build, and publish the live demo.

The workflow uses concurrency group `pages` with `cancel-in-progress: true` and executes two sequential jobs:

1. **`build` job (`ubuntu-latest`)**: Checks out the repo, configures Node.js `24` with npm caching keyed on `prototype/package-lock.json`, runs `npm ci` inside `prototype/`, runs `npm run typecheck` and `npm run test -- --run`, builds the static site with `GITHUB_PAGES='true'` and `npm run build:pages`, and uploads `prototype/dist` using `actions/upload-pages-artifact@v3`.
2. **`deploy` job (`ubuntu-latest`, `needs: build`)**: Deploys the uploaded artifact to the `github-pages` environment using `actions/deploy-pages@v4` with `pages: write` and `id-token: write` permissions.

In [`prototype/vite.config.ts`](../../prototype/vite.config.ts), the dynamic `base` setting controls asset resolution:

```ts
base: process.env.GITHUB_PAGES === 'true' ? '/budi-repairshop-1/' : './',
```

`npm.cmd run build:pages` already passes `--base=/budi-repairshop-1/` to Vite directly, so `import.meta.env.BASE_URL` resolves `sql-wasm.wasm` to `/budi-repairshop-1/sql-wasm.wasm` without setting environment variables. To match the GitHub Actions CI command verbatim, pass `GITHUB_PAGES='true'` using your shell's syntax:

```powershell
# Windows PowerShell
$env:GITHUB_PAGES='true'; npm.cmd run build:pages
```

```bash
# macOS / Linux (POSIX)
GITHUB_PAGES='true' npm run build:pages
```

For local static hosting or previews, `npm.cmd run build` defaults to relative `./` paths.

## Working with `.sqlite` Snapshots

Operators and developers can export, inspect, and restore full 27-table relational snapshots directly from the running app when signed in as `superadmin`.

Open **Admin & Shop Settings** (`#/admin`), select the Superadmin-only **System Diagnostics** tab (or select **Demo Tools** -> **Open DB Inspector** in the topbar), and click **Export .sqlite** to flush pending React state synchronously via `flushStateToSqliteSync()` and download `budi-repair-shop.sqlite` with zero debounce lag. You can inspect that binary file locally with the `sqlite3` CLI or DB Browser for SQLite. Uploading a valid `.sqlite` file through **Import .sqlite** opens a confirmation dialog (`ConfirmActionModal`), validates the database, runs `SQLITE_DDL` and `ensureOptionalColumns()` for backward compatibility with legacy 24-table snapshots, writes to IndexedDB, and hydrates all 27 tables into live React state and `localStorage` so imported records persist across subsequent UI actions and page reloads while keeping your active login session intact; see [Technical Troubleshooting, FAQ & Limitations](./troubleshooting-and-limitations.md) for validation errors and recovery steps.
