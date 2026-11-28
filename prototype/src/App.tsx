import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  CreditCard,
  Database,
  Eye,
  Globe,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Wrench,
  X,
} from 'lucide-react';
import { ACTOR_SHELLS, getAllowedModulesForRole } from './auth/rbac';
import { CustomerPortalShell } from './components/CustomerPortalShell';
import { LoginScreen } from './components/LoginScreen';
import { EmptyState } from './components/UiPrimitives';
import { ROLE_LABELS, STAGE_LABELS, UI_DICT } from './i18n/translations';
import { getRegisteredModules } from './modules/moduleLoader';
import { ShopProvider, useShopStore } from './store/shopStore';
import type { BranchId, ModuleId, UserRole } from './types/domain';

export const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Activity,
  ClipboardList,
  Wrench,
  CreditCard,
  ShieldCheck,
  Package,
  BookOpen,
  Smartphone,
  BarChart3,
  Sliders,
};

const ALL_ROLES: UserRole[] = [
  'superadmin',
  'owner',
  'front_desk',
  'lead_tech',
  'tech_l1',
  'tech_l2',
  'tech_l3',
  'tech_l4',
  'qc_tester',
  'warehouse',
  'procurement',
  'customer_portal',
];

const ShellContent: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    lang,
    setLang,
    currentUser,
    effectiveRole,
    impersonatedRole,
    setImpersonatedRole,
    logout,
    branchId,
    setBranchId,
    branches,
    tickets,
    selectedTicketId,
    setSelectedTicketId,
    policy,
    resetDemoData,
    approvalRequests,
    dbStatus,
  } = useShopStore();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const allModules = useMemo(() => getRegisteredModules(), []);
  const allowedIds = useMemo(
    () => getAllowedModulesForRole(effectiveRole, policy.shopMode === 'solo_counter'),
    [effectiveRole, policy.shopMode]
  );

  const visibleModules = useMemo(
    () => allModules.filter((m) => allowedIds.includes(m.id)),
    [allModules, allowedIds]
  );

  const bottomNavModules = useMemo(() => {
    const preferred = ACTOR_SHELLS[effectiveRole].bottomNavModules;
    const matched = preferred
      .map((id) => visibleModules.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    return matched.length > 0 ? matched.slice(0, 5) : visibleModules.slice(0, 5);
  }, [visibleModules, effectiveRole]);

  const pendingApprovalsCount = useMemo(
    () =>
      approvalRequests.filter(
        (a) =>
          a.status === 'pending' &&
          (effectiveRole === 'superadmin' || a.approverRoles.includes(effectiveRole))
      ).length,
    [approvalRequests, effectiveRole]
  );

  const dict = UI_DICT[lang];
  const currentModule =
    visibleModules.find((m) => m.id === activeModule) ?? visibleModules[0] ?? null;

  // Hash routing sync (#/login, #/portal, #/<moduleId>)
  useEffect(() => {
    if (!currentUser) {
      if (window.location.hash !== '#/login') window.location.hash = '#/login';
      return;
    }
    if (effectiveRole === 'customer_portal') {
      if (window.location.hash !== '#/portal') window.location.hash = '#/portal';
      return;
    }
    const targetHash = `#/${currentModule?.id ?? activeModule}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, [currentUser, effectiveRole, currentModule, activeModule]);

  useEffect(() => {
    const onHashChange = () => {
      const clean = window.location.hash.replace(/^#\/?/, '') as ModuleId;
      if (allowedIds.includes(clean)) {
        setActiveModule(clean);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [allowedIds, setActiveModule]);

  if (!currentUser) {
    return <LoginScreen />;
  }

  if (effectiveRole === 'customer_portal') {
    return <CustomerPortalShell />;
  }

  const shellConfig = ACTOR_SHELLS[effectiveRole];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-16 text-slate-900 lg:pb-0">
      {/* Superadmin Impersonation Strip */}
      {currentUser.role === 'superadmin' && (
        <div className="border-b border-amber-300 bg-amber-100 text-xs text-amber-950">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
            <div className="flex min-w-0 items-center gap-2 font-semibold">
              <Eye className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span className="truncate">
                {impersonatedRole
                  ? `${dict.impersonatingPrefix}: ${ROLE_LABELS[impersonatedRole][lang]}`
                  : 'Superadmin Root Mode'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="View As Role"
                value={impersonatedRole ?? 'superadmin'}
                onChange={(e) => {
                  const v = e.target.value as UserRole;
                  setImpersonatedRole(v === 'superadmin' ? null : v);
                }}
                className="rounded border border-amber-400 bg-white px-2 py-0.5 text-xs font-medium text-slate-900"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r][lang]}
                  </option>
                ))}
              </select>
              {impersonatedRole && (
                <button
                  type="button"
                  onClick={() => setImpersonatedRole(null)}
                  className="shrink-0 whitespace-nowrap rounded bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white"
                >
                  {dict.exitImpersonation}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Responsive 2-Row Sticky Topbar (Primary Actions + Context Bar) */}
      <header className="sticky [inset-block-start:0] z-40 overflow-x-clip border-b-2 border-[#2563eb] bg-[#0f172a] text-slate-100 shadow-md">
        {/* Row 1: Primary Brand + Action Controls */}
        <div
          data-testid="topbar-primary"
          className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 sm:px-4"
        >
          {/* Left: Hamburger (mobile) + Brand + Role */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={dict.moreMenu}
              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563eb] text-xs font-bold text-white">
                BR
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-white">
                  {dict.brandName}
                </div>
                <div className="truncate text-[11px] text-blue-300">
                  {ROLE_LABELS[effectiveRole][lang]}
                </div>
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {pendingApprovalsCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  setActiveModule(
                    allowedIds.includes('admin')
                      ? 'admin'
                      : allowedIds.includes('ops')
                        ? 'ops'
                        : currentModule?.id ?? 'ops'
                  )
                }
                className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                title={dict.pendingApprovals}
              >
                <Bell className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{pendingApprovalsCount}</span>
                <span className="hidden sm:inline">{dict.pendingApprovals}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
              className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <Globe className="h-3.5 w-3.5 shrink-0 text-blue-400" />
              <span>{lang.toUpperCase()}</span>
            </button>

            {(effectiveRole === 'superadmin' || effectiveRole === 'owner') && (
              <button
                type="button"
                onClick={resetDemoData}
                className="hidden min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-red-500/60 hover:text-white sm:flex"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden md:inline">{dict.resetDemo}</span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-red-400 hover:text-white"
              title={dict.signOut}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{dict.signOut}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Unified Context Bar (Branch + Active Ticket + Policy & SQLite Status) */}
        <div
          data-testid="topbar-context"
          className="border-t border-slate-800 bg-slate-900/95"
        >
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <label className="flex min-w-0 items-center gap-1.5 text-xs text-slate-300">
                <span className="hidden shrink-0 text-slate-400 sm:inline">
                  {dict.branchLabel}:
                </span>
                <select
                  aria-label={dict.branchLabel}
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value as BranchId)}
                  className="min-h-[34px] max-w-[180px] rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-white focus:border-blue-500 focus:outline-none sm:max-w-[220px]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-slate-300">
                <span className="hidden shrink-0 text-slate-400 sm:inline">
                  {dict.ticketLabel}:
                </span>
                <select
                  aria-label={dict.ticketLabel}
                  value={selectedTicketId}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                  className="min-h-[34px] min-w-0 flex-1 max-w-md rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-blue-300 focus:border-blue-500 focus:outline-none"
                >
                  {tickets
                    .filter((t) => !t.archivedAt)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} · {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <div className="hidden shrink-0 items-center gap-2 md:flex">
              {allowedIds.includes('admin') && (
                <button
                  type="button"
                  onClick={() => setActiveModule('admin')}
                  className="flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-700 bg-slate-800/90 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-blue-500 hover:text-white"
                  title={dict.policiesLabel}
                >
                  <Sliders className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                  <span>
                    {policy.workflowEnforcement === 'hard_gates'
                      ? dict.hardGatesActive
                      : dict.flexibleKanbanActive}
                  </span>
                  <span className="text-slate-500">|</span>
                  <span>
                    {policy.shopMode === 'solo_counter'
                      ? dict.soloCounterActive
                      : dict.multiRoleActive}
                  </span>
                </button>
              )}

              <span className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-emerald-300">
                <Database className="h-3 w-3 shrink-0" />
                {dict.sqliteReady}: {dbStatus}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0f172a] px-4 py-3 text-white">
              <div>
                <div className="text-sm font-bold">{currentUser.displayName}</div>
                <div className="text-[11px] text-blue-300">
                  {ROLE_LABELS[effectiveRole][lang]}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto p-3">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {lang === 'en' ? shellConfig.titleEn : shellConfig.titleId}
              </div>
              {visibleModules.map((mod) => {
                const Icon = ICON_MAP[mod.iconName] ?? Wrench;
                const active = currentModule?.id === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(mod.id);
                      setDrawerOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                      active ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{lang === 'en' ? mod.titleEn : mod.titleId}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-slate-200 p-3">
              {(effectiveRole === 'superadmin' || effectiveRole === 'owner') && (
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {dict.resetDemo}
                </button>
              )}
              <button
                type="button"
                onClick={logout}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-xs font-semibold text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                {dict.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 gap-4 px-3 py-3 sm:px-4 sm:py-4">
        {/* Desktop Role-Scoped Sidebar */}
        <aside className="hidden w-60 shrink-0 self-start lg:block">
          <div className="sticky [inset-block-start:7.5rem] space-y-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
              <div className="text-xs font-bold text-slate-900">{currentUser.displayName}</div>
              <div className="mt-0.5 text-[11px] font-medium text-blue-700">
                {ROLE_LABELS[effectiveRole][lang]}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-500">
                {lang === 'en' ? shellConfig.subtitleEn : shellConfig.subtitleId}
              </p>
            </div>

            <nav className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
              {visibleModules.length === 0 ? (
                <div className="p-3 text-xs text-slate-500">{dict.noModulesTitle}</div>
              ) : (
                visibleModules.map((mod) => {
                  const Icon = ICON_MAP[mod.iconName] ?? Wrench;
                  const active = currentModule?.id === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setActiveModule(mod.id)}
                      className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {lang === 'en' ? mod.shortTitleEn : mod.shortTitleId}
                      </span>
                    </button>
                  );
                })
              )}
            </nav>
          </div>
        </aside>

        {/* Active Module Surface */}
        <main className="min-w-0 flex-1">
          {currentModule ? (
            <currentModule.Component />
          ) : (
            <EmptyState
              icon={<Wrench className="h-10 w-10" />}
              title={dict.noModulesTitle}
              description={dict.noModulesDesc}
            />
          )}
        </main>
      </div>

      {/* Sticky Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white/95 backdrop-blur-xs lg:hidden"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, bottomNavModules.length)}, minmax(0, 1fr))` }}
      >
        {bottomNavModules.map((mod) => {
          const Icon = ICON_MAP[mod.iconName] ?? Wrench;
          const active = currentModule?.id === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveModule(mod.id)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] font-semibold ${
                active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="max-w-full truncate">
                {lang === 'en' ? mod.shortTitleEn : mod.shortTitleId}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export function App() {
  return (
    <ShopProvider>
      <ShellContent />
    </ShopProvider>
  );
}

export default App;
