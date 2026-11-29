import React, { useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  Lock,
  Play,
  RotateCcw,
  Terminal,
  Upload,
} from 'lucide-react';
import { Badge, Card, ConfirmActionModal } from '../../components/UiPrimitives';
import type { SqlQueryResult } from '../../db/sqliteEngine';
import { useShopStore } from '../../store/shopStore';

const SAMPLE_QUERIES = [
  { label: 'Tickets', sql: 'SELECT id, stage, branch_id FROM tickets;' },
  { label: 'Users', sql: 'SELECT id, username, role, active FROM users;' },
  { label: 'Approvals', sql: 'SELECT id, kind, status, title FROM approval_requests;' },
  { label: 'SKUs', sql: 'SELECT id, name, unit_cost_idr, retail_price_idr FROM stock_skus;' },
  { label: 'PRAGMA', sql: 'PRAGMA table_info(tickets);' },
] as const;

export const AdminSqliteTab: React.FC = () => {
  const {
    lang,
    effectiveRole,
    dbStatus,
    sqliteTables,
    runSqlQuery,
    exportSqlite,
    importSqlite,
    resetDemoData,
  } = useShopStore();
  const isEn = lang === 'en';

  const [sqlInput, setSqlInput] = useState<string>('SELECT id, stage, branch_id FROM tickets;');
  const [queryResult, setQueryResult] = useState<SqlQueryResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [statusVariant, setStatusVariant] = useState<'info' | 'error'>('info');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [pendingImportFile, setPendingImportFile] = useState<{
    name: string;
    bytes: Uint8Array;
  } | null>(null);

  if (effectiveRole !== 'superadmin') {
    return (
      <div data-testid="sqlite-gated-notice">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {isEn ? 'Superadmin Access Required' : 'Akses Superadmin Diperlukan'}
            </h3>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              {isEn
                ? 'SQLite WASM DB Inspector, read-only SQL query runner, and .sqlite export/import are restricted to the Superadmin role.'
                : 'Inspektor SQLite WASM DB, penjalan kueri SQL baca-saja, dan ekspor/impor .sqlite dibatasi khusus untuk peran Superadmin.'}
            </p>
          </div>
        </div>
      </Card>
      </div>
    );
  }

  const handleRunQuery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const res = runSqlQuery(sqlInput);
    setQueryResult(res);
  };

  const handleExportSqlite = () => {
    const bytes = exportSqlite();
    if (!bytes) {
      setStatusVariant('error');
      setStatusMessage(isEn ? 'SQLite database is not ready yet.' : 'Database SQLite belum siap.');
      return;
    }
    try {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'budi-repair-shop.sqlite';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Safe no-op in headless/JSDOM test environments
    }
    setStatusVariant('info');
    setStatusMessage(
      isEn
        ? `Exported .sqlite snapshot (${bytes.byteLength} bytes).`
        : `Berhasil ekspor snapshot .sqlite (${bytes.byteLength} byte).`
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      setPendingImportFile({ name: file.name, bytes: new Uint8Array(buffer) });
    } catch (err) {
      setStatusVariant('error');
      setStatusMessage(err instanceof Error ? err.message : 'Failed to read file.');
    } finally {
      e.target.value = '';
    }
  };

  const confirmImportSqlite = async () => {
    if (!pendingImportFile) return;
    const { name, bytes } = pendingImportFile;
    setPendingImportFile(null);
    const res = await importSqlite(bytes);
    if (res.ok) {
      setStatusVariant('info');
      setStatusMessage(
        isEn ? `Imported SQLite file: ${name}` : `Berhasil impor berkas SQLite: ${name}`
      );
    } else {
      setStatusVariant('error');
      setStatusMessage(res.error ?? 'Failed to import SQLite file.');
    }
  };

  const handleResetDb = () => {
    resetDemoData();
    setQueryResult(null);
    setStatusVariant('info');
    setStatusMessage(
      isEn
        ? 'Demo database reset to initial seed state.'
        : 'Database demo berhasil direset ke kondisi awal.'
    );
  };

  return (
    <div className="space-y-4" data-testid="admin-sqlite-panel">
      {/* Status & Export/Import/Reset Controls */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Database className="h-4 w-4 text-purple-600" />
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'SQLite WASM DB Inspector' : 'Inspektor DB SQLite WASM'}
              </h3>
              <Badge
                variant={
                  dbStatus === 'ready' ? 'green' : dbStatus === 'error' ? 'red' : 'amber'
                }
              >
                DB: {dbStatus}
              </Badge>
              <Badge variant="neutral">
                {sqliteTables.length} {isEn ? 'tables' : 'tabel'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {isEn
                ? 'In-browser sql.js WASM mirror persisted to IndexedDB. Read-only SQL guard blocks writes.'
                : 'Cermin sql.js WASM di peramban yang tersimpan ke IndexedDB. Penjaga baca-saja memblokir penulisan.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportSqlite}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              {isEn ? 'Export .sqlite' : 'Ekspor .sqlite'}
            </button>

            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              <span>{isEn ? 'Import .sqlite' : 'Impor .sqlite'}</span>
              <input
                type="file"
                accept=".sqlite,.db,application/x-sqlite3"
                aria-label="Import SQLite File"
                onChange={handleImportFile}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {isEn ? 'Reset Demo DB' : 'Reset DB Demo'}
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            role={statusVariant === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mt-3 rounded-lg border px-3 py-2 text-xs font-medium ${
              statusVariant === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {statusMessage}
          </div>
        )}

        {/* Table Row Counts */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {isEn ? 'Table Row Counts (tap to query)' : 'Jumlah Baris Tabel (ketuk untuk kueri)'}
          </div>
          {sqliteTables.length === 0 ? (
            <p className="text-xs text-slate-500">
              {isEn ? 'Initializing SQLite WASM tables...' : 'Menginisialisasi tabel SQLite WASM...'}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {sqliteTables.map((t) => (
                <button
                  key={t.table}
                  type="button"
                  onClick={() => setSqlInput(`SELECT * FROM ${t.table} LIMIT 20;`)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs transition hover:border-blue-400 hover:bg-blue-50/40"
                >
                  <span className="truncate font-mono font-medium text-slate-800">{t.table}</span>
                  <Badge variant="neutral">{t.count}</Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Read-Only SQL Query Runner */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Terminal className="h-4 w-4 text-slate-700" />
            {isEn ? 'Read-Only SQL Query Runner' : 'Penjalan Kueri SQL Baca-Saja'}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUERIES.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => setSqlInput(q.sql)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleRunQuery} className="space-y-3">
          <div>
            <label htmlFor="sqlite-sql-input" className="sr-only">
              SQL Query
            </label>
            <textarea
              id="sqlite-sql-input"
              aria-label="SQL Query"
              rows={3}
              value={sqlInput}
              onChange={(e) => setSqlInput(e.target.value)}
              placeholder="SELECT id, stage, branch_id FROM tickets;"
              className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {isEn
                ? 'Permitted: SELECT, WITH, PRAGMA, EXPLAIN. Write statements are blocked.'
                : 'Diizinkan: SELECT, WITH, PRAGMA, EXPLAIN. Pernyataan tulis diblokir.'}
            </span>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              {isEn ? 'Run Query' : 'Jalankan Kueri'}
            </button>
          </div>
        </form>

        {queryResult && (
          <div className="mt-4">
            {queryResult.error ? (
              <div
                data-testid="sql-error"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{queryResult.error}</span>
              </div>
            ) : (
              <div className="space-y-2" data-testid="sql-results">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {queryResult.rows.length} {isEn ? 'row(s) returned' : 'baris ditemukan'}
                  </span>
                  <span>{queryResult.elapsedMs} ms</span>
                </div>
                {queryResult.columns.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {isEn ? 'Query returned 0 rows.' : 'Kueri tidak mengembalikan baris.'}
                  </p>
                ) : (
                  <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                    <table className="w-full min-w-[480px] text-left text-xs">
                      <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          {queryResult.columns.map((col) => (
                            <th key={col} className="px-3 py-2 font-mono font-semibold">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {queryResult.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-1.5 font-mono text-slate-800 whitespace-nowrap">
                                {cell === null ? <span className="text-slate-400">NULL</span> : String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      <ConfirmActionModal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title={isEn ? 'Reset Demo Database?' : 'Reset Database Demo?'}
        description={
          isEn
            ? 'All local tickets, inventory, approvals, and settings will be restored to the initial demo baseline.'
            : 'Semua tiket, stok, persetujuan, dan pengaturan lokal akan dikembalikan ke data awal demo.'
        }
        confirmLabel={isEn ? 'Confirm Reset DB' : 'Konfirmasi Reset DB'}
        requireReason={false}
        onConfirm={handleResetDb}
      />

      <ConfirmActionModal
        open={Boolean(pendingImportFile)}
        onClose={() => setPendingImportFile(null)}
        title={isEn ? 'Replace Local Database?' : 'Ganti Database Lokal?'}
        description={
          isEn
            ? `Importing "${pendingImportFile?.name ?? ''}" will replace all current local shop data in this browser.`
            : `Mengimpor "${pendingImportFile?.name ?? ''}" akan mengganti seluruh data toko lokal saat ini di browser ini.`
        }
        confirmLabel={isEn ? 'Confirm Import' : 'Konfirmasi Impor'}
        requireReason={false}
        onConfirm={() => {
          void confirmImportSqlite();
        }}
      />
    </div>
  );
};
