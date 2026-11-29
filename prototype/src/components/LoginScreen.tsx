import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Crown,
  Eye,
  EyeOff,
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
import { ACTOR_SHELLS, STARTER_JOURNEY_IDS } from '../auth/rbac';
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

const ROLE_GROUPS: {
  id: string;
  titleEn: string;
  titleId: string;
  userIds: string[];
}[] = [
  {
    id: 'counter',
    titleEn: 'Counter & Customer',
    titleId: 'Konter & Pelanggan',
    userIds: ['USR-CS', 'USR-CUST'],
  },
  {
    id: 'repair',
    titleEn: 'Repair Floor (Technicians & Quality)',
    titleId: 'Meja Servis (Teknisi & Kualitas)',
    userIds: ['USR-TECH-L1', 'USR-TECH-L2', 'USR-TECH-L3', 'USR-TECH-L4', 'USR-LEAD', 'USR-QC'],
  },
  {
    id: 'stock',
    titleEn: 'Warehouse & Purchasing',
    titleId: 'Gudang & Pengadaan',
    userIds: ['USR-WH', 'USR-PROC'],
  },
  {
    id: 'admin',
    titleEn: 'Management & Admin',
    titleId: 'Manajemen & Admin',
    userIds: ['USR-OWNER', 'USR-SUPER'],
  },
];

export const LoginScreen: React.FC = () => {
  const { users, lang, setLang, login, demoLogin } = useShopStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showAllRoles, setShowAllRoles] = useState(false);
  const [error, setError] = useState('');

  const starterUsers = STARTER_JOURNEY_IDS.map((id) => users.find((u) => u.id === id)).filter(
    (u): u is NonNullable<typeof u> => Boolean(u)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError(
        lang === 'en'
          ? 'Enter your username and password to sign in.'
          : 'Masukkan nama pengguna dan kata sandi untuk masuk.'
      );
      return;
    }
    const res = login(username.trim(), password);
    if (!res.ok) {
      setError(
        res.error ??
          (lang === 'en'
            ? 'Username or password did not match. Try demo password budi123.'
            : 'Nama pengguna atau kata sandi salah. Coba kata sandi demo budi123.')
      );
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Light Elevated Top Header */}
      <header className="border-b border-slate-200 bg-white px-4 py-3.5">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              translate="no"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-700 text-sm font-bold text-white shadow-xs"
            >
              BR
            </div>
            <div>
              <h1 translate="no" className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Budi Repair Shop
              </h1>
              <p className="text-xs text-slate-600">
                {lang === 'en'
                  ? 'Workshop operations, counter POS & repair tracker'
                  : 'Operasional bengkel HP, kasir & pelacakan servis'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
            aria-label={lang === 'en' ? 'Switch language to Indonesian' : 'Ganti bahasa ke Inggris'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
            <span>{lang.toUpperCase()}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6 sm:py-8 lg:grid-cols-12">
        {/* Left/Primary: Guided Demo Journeys */}
        <section className="space-y-4 lg:col-span-7">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {lang === 'en'
                ? 'Start with a Guided Demo Role'
                : 'Mulai dengan Peran Demo Pilihan'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {lang === 'en'
                ? 'Pick the perspective you want to explore in one click — no setup required.'
                : 'Pilih tampilan peran yang ingin Anda coba dalam satu klik tanpa pengaturan tambahan.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {starterUsers.map((u) => {
              const shell = ACTOR_SHELLS[u.role];
              const Icon = ROLE_ICON[u.role] ?? Wrench;
              const isRecommended = u.id === 'USR-CS';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => demoLogin(u.id)}
                  className={`group flex min-h-[88px] items-start gap-3.5 rounded-xl border p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                    isRecommended
                      ? 'border-indigo-300 bg-indigo-50/70 hover:border-indigo-500 hover:bg-indigo-50'
                      : 'border-slate-200 bg-white shadow-xs hover:border-indigo-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      isRecommended
                        ? 'bg-indigo-700 text-white'
                        : 'bg-slate-100 text-slate-700 group-hover:bg-indigo-100 group-hover:text-indigo-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {u.displayName}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-700"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-indigo-700">
                      <span>{ROLE_LABELS[u.role][lang]}</span>
                      {isRecommended && (
                        <span className="rounded-full bg-indigo-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {lang === 'en' ? 'Recommended Start' : 'Mulai di Sini'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {lang === 'en' ? shell.subtitleEn : shell.subtitleId}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Expandable All 12 Demo Accounts */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <button
              type="button"
              aria-expanded={showAllRoles}
              onClick={() => setShowAllRoles((v) => !v)}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                {lang === 'en'
                  ? `Explore All ${users.length} Shop & Admin Roles`
                  : `Lihat Semua ${users.length} Peran Toko & Admin`}
              </span>
              {showAllRoles ? (
                <ChevronUp className="h-4 w-4 text-slate-600" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-600" aria-hidden="true" />
              )}
            </button>

            {showAllRoles && (
              <div className="space-y-4 border-t border-slate-200 p-4">
                {ROLE_GROUPS.map((group) => {
                  const groupUsers = group.userIds
                    .map((id) => users.find((u) => u.id === id))
                    .filter((u): u is NonNullable<typeof u> => Boolean(u));
                  return (
                    <div key={group.id}>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                        {lang === 'en' ? group.titleEn : group.titleId}
                      </h3>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {groupUsers.map((u) => {
                          const shell = ACTOR_SHELLS[u.role];
                          const Icon = ROLE_ICON[u.role] ?? Wrench;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => demoLogin(u.id)}
                              className="group flex min-h-[68px] items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-left transition-colors hover:border-indigo-300 hover:bg-white"
                            >
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs group-hover:text-indigo-700">
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-xs font-semibold text-slate-900">
                                    {u.displayName}
                                  </span>
                                  <ArrowRight
                                    className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:text-indigo-700"
                                    aria-hidden="true"
                                  />
                                </div>
                                <div className="mt-0.5 text-xs font-medium text-indigo-700">
                                  {ROLE_LABELS[u.role][lang]} ·{' '}
                                  <code translate="no" className="font-mono text-slate-600">
                                    {u.username}
                                  </code>
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                                  {lang === 'en' ? shell.subtitleEn : shell.subtitleId}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right/Secondary: Staff Sign-In Form */}
        <section className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {lang === 'en' ? 'Sign In with Account' : 'Masuk dengan Akun'}
                </h2>
                <p className="text-xs text-slate-600">
                  {lang === 'en'
                    ? 'Use your staff username or pick a demo role on the left.'
                    : 'Gunakan akun staf Anda atau pilih peran demo di sebelah kiri.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  {lang === 'en' ? 'Username' : 'Nama Pengguna'}
                </label>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20 sm:text-sm"
                  placeholder="cs_sari, tech_budi, owner…"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  {lang === 'en' ? 'Password' : 'Kata Sandi'}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 pr-11 pl-3 text-base text-slate-900 placeholder:text-slate-500 focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20 sm:text-sm"
                    placeholder="•••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? lang === 'en'
                          ? 'Hide password'
                          : 'Sembunyikan kata sandi'
                        : lang === 'en'
                          ? 'Show password'
                          : 'Lihat kata sandi'
                    }
                    className="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center rounded-r-lg text-slate-600 hover:text-slate-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'en' ? 'Sign In' : 'Masuk'}</span>
              </button>

              <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                {lang === 'en'
                  ? 'Demo accounts share the password:'
                  : 'Semua akun demo memakai kata sandi:'}{' '}
                <code translate="no" className="font-mono font-semibold text-slate-900">
                  budi123
                </code>
              </p>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
};
