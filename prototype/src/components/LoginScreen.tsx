import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Crown,
  Database,
  Globe,
  KeyRound,
  LogIn,
  Package,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Users,
  Wrench,
} from 'lucide-react';
import { ACTOR_SHELLS, DEMO_PERSONA_IDS } from '../auth/rbac';
import { ROLE_LABELS } from '../i18n/translations';
import { useShopStore } from '../store/shopStore';
import type { UserRole } from '../types/domain';

const ROLE_ICON: Record<UserRole, React.ComponentType<{ className?: string }>> = {
  superadmin: Shield,
  owner: Crown,
  front_desk: ClipboardList,
  lead_tech: Briefcase,
  tech_l1: Wrench,
  tech_l2: Wrench,
  tech_l3: Wrench,
  tech_l4: Wrench,
  qc_tester: ShieldCheck,
  warehouse: Package,
  procurement: ShoppingCart,
  customer_portal: Smartphone,
};

export const LoginScreen: React.FC = () => {
  const { users, lang, setLang, login, demoLogin, dbStatus } = useShopStore();
  const [username, setUsername] = useState('superadmin');
  const [password, setPassword] = useState('budi123');
  const [error, setError] = useState('');

  const demoUsers = DEMO_PERSONA_IDS.map((id) => users.find((u) => u.id === id)).filter(
    (u): u is NonNullable<typeof u> => Boolean(u)
  );
  const extraTechs = users.filter((u) =>
    ['USR-TECH-L1', 'USR-TECH-L2', 'USR-TECH-L4'].includes(u.id)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = login(username, password);
    if (!res.ok) {
      setError(res.error ?? 'Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="border-b-2 border-blue-600 bg-[#0f172a] px-4 py-3 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              BR
            </div>
            <div>
              <h1 className="text-sm font-bold sm:text-base">Budi Repair Shop</h1>
              <p className="text-[11px] text-slate-400">
                SRO v2.1.0 · Mobile-First Repair ERP &amp; TKMS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-emerald-300 sm:inline-flex">
              <Database className="h-3 w-3" />
              SQLite WASM: {dbStatus}
            </span>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
              className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <Globe className="h-3.5 w-3.5 text-blue-400" />
              {lang.toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Password Sign-in Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'en' ? 'Sign In to Workspace' : 'Masuk ke Ruang Kerja'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Authenticated against browser WASM SQLite users table.'
                  : 'Terautentikasi langsung terhadap tabel users SQLite WASM.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {lang === 'en' ? 'Username' : 'Nama Pengguna'}
              </label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="superadmin, cs_sari, tech_budi..."
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {lang === 'en' ? 'Password' : 'Kata Sandi'}
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="budi123"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
            >
              <LogIn className="h-4 w-4" />
              {lang === 'en' ? 'Sign In' : 'Masuk'}
            </button>

            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              {lang === 'en'
                ? 'All seeded demo accounts use password:'
                : 'Semua akun demo menggunakan kata sandi:'}{' '}
              <code className="font-mono font-bold text-slate-900">budi123</code>
            </p>
          </form>

          {/* Technician Tier Quick Chips */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Users className="h-3.5 w-3.5 text-blue-600" />
              {lang === 'en'
                ? 'Technician Skill Tiers (L1–L4 Quick Switch)'
                : 'Tingkatan Teknisi (L1–L4)'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {extraTechs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => demoLogin(t.id)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                >
                  {t.displayName}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 9 Quick Demo Actor Cards */}
        <section className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'en'
                  ? '1-Click Quick Demo Login (9 Actors)'
                  : 'Masuk Demo 1-Klik (9 Aktor)'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Each actor launches its own mobile-first role interface & approval scope.'
                  : 'Setiap aktor membuka antarmuka peran & izin persetujuannya sendiri.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {demoUsers.map((u) => {
              const shell = ACTOR_SHELLS[u.role];
              const Icon = ROLE_ICON[u.role] ?? Wrench;
              const isSuper = u.role === 'superadmin';
              const isCustomer = u.role === 'customer_portal';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => demoLogin(u.id)}
                  className={`flex min-h-[76px] items-start gap-3 rounded-xl border p-3.5 text-left transition-all hover:shadow-sm ${
                    isSuper
                      ? 'border-blue-300 bg-blue-50/60 hover:border-blue-500'
                      : isCustomer
                        ? 'border-emerald-300 bg-emerald-50/50 hover:border-emerald-500'
                        : 'border-slate-200 bg-white hover:border-blue-400'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      isSuper
                        ? 'bg-blue-600 text-white'
                        : isCustomer
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {u.displayName}
                      </span>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-slate-300" />
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-blue-700">
                      {ROLE_LABELS[u.role][lang]} · <code className="font-mono">{u.username}</code>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600">
                      {lang === 'en' ? shell.subtitleEn : shell.subtitleId}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
