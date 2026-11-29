import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Database,
  Globe,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  Search,
  ShieldCheck,
  Sliders,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { ACTOR_SHELLS, getAllowedModulesForRole } from './auth/rbac';
import { CustomerPortalShell } from './components/CustomerPortalShell';
import { ImpersonationBar } from './components/ImpersonationBar';
import { LoginScreen } from './components/LoginScreen';
import {
  ApprovalDecisionModal,
  ConfirmActionModal,
  EmptyState,
  SlideOverDrawer,
  StatusBadge,
  Toast,
} from './components/UiPrimitives';
import {
  APPROVAL_KIND_LABELS,
  BOTTOM_NAV_SHORT_LABELS,
  ROLE_LABELS,
  UI_DICT,
} from './i18n/translations';
import { getRegisteredModules } from './modules/moduleLoader';
import { ShopProvider, useShopStore } from './store/shopStore';
import type { ApprovalRequest, BranchId, ModuleDescriptor, ModuleId } from './types/domain';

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

interface NavGroupSpec {
  id: string;
  labelKey: 'navGroupCounter' | 'navGroupWorkshop' | 'navGroupStockReports' | 'navGroupSystem';
  moduleIds: ModuleId[];
}

const NAV_GROUPS: NavGroupSpec[] = [
  { id: 'counter', labelKey: 'navGroupCounter', moduleIds: ['ops', 'intake', 'pos', 'channels'] },
  { id: 'workshop', labelKey: 'navGroupWorkshop', moduleIds: ['bench', 'qa', 'tkms'] },
  { id: 'stock', labelKey: 'navGroupStockReports', moduleIds: ['inventory', 'analytics'] },
  { id: 'system', labelKey: 'navGroupSystem', moduleIds: ['admin'] },
];

const ShellContent: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    lang,
    setLang,
    currentUser,
    effectiveRole,
    logout,
    branchId,
    setBranchId,
    branches,
    tickets,
    setSelectedTicketId,
    policy,
    resetDemoData,
    approvalRequests,
    decideApproval,
    dbStatus,
  } = useShopStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [activeApproval, setActiveApproval] = useState<ApprovalRequest | null>(null);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const demoMenuRef = useRef<HTMLDivElement | null>(null);
  const didSyncInitialUrlRef = useRef(false);

  const allModules = useMemo(() => getRegisteredModules(), []);
  const allowedIds = useMemo(
    () => getAllowedModulesForRole(effectiveRole, policy.shopMode === 'solo_counter'),
    [effectiveRole, policy.shopMode]
  );

  const visibleModules = useMemo(
    () => allModules.filter((m) => allowedIds.includes(m.id)),
    [allModules, allowedIds]
  );

  const groupedModules = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        modules: g.moduleIds
          .map((id) => visibleModules.find((m) => m.id === id))
          .filter((m): m is ModuleDescriptor => Boolean(m)),
      })).filter((g) => g.modules.length > 0),
    [visibleModules]
  );

  const bottomNavModules = useMemo(() => {
    const preferred = ACTOR_SHELLS[effectiveRole].bottomNavModules;
    const matched = preferred
      .map((id) => visibleModules.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    return matched.length > 0 ? matched.slice(0, 5) : visibleModules.slice(0, 5);
  }, [visibleModules, effectiveRole]);

  const pendingApprovals = useMemo(
    () =>
      approvalRequests.filter(
        (a) =>
          a.status === 'pending' &&
          (effectiveRole === 'superadmin' || a.approverRoles.includes(effectiveRole))
      ),
    [approvalRequests, effectiveRole]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return tickets
      .filter((t) => !t.archivedAt)
      .filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.customer.name.toLowerCase().includes(q) ||
          t.customer.phone.toLowerCase().includes(q) ||
          t.device.model.toLowerCase().includes(q) ||
          t.device.imei1.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [tickets, searchQuery]);

  const dict = UI_DICT[lang];
  const currentModule =
    visibleModules.find((m) => m.id === activeModule) ?? visibleModules[0] ?? null;

  // Sync <html lang> and document <title>
  useEffect(() => {
    document.documentElement.lang = lang;
    if (!currentUser) {
      document.title = lang === 'en' ? 'Sign In — Budi Repair Shop' : 'Masuk — Budi Repair Shop';
      return;
    }
    if (effectiveRole === 'customer_portal') {
      document.title =
        lang === 'en' ? 'Repair Tracker — Budi Repair Shop' : 'Pelacak Servis — Budi Repair Shop';
      return;
    }
    const modTitle = currentModule
      ? lang === 'en'
        ? currentModule.shortTitleEn
        : currentModule.shortTitleId
      : dict.brandName;
    document.title = `${modTitle} — ${dict.brandName}`;
  }, [lang, currentUser, effectiveRole, currentModule, dict.brandName]);

  // Ctrl/Cmd+K quick search shortcut + outside click for Demo menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (demoMenuRef.current && !demoMenuRef.current.contains(e.target as Node)) {
        setDemoMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  // Initial ?module= / hash deep-link restoration + bidirectional URL sync
  useEffect(() => {
    if (!currentUser || effectiveRole === 'customer_portal' || didSyncInitialUrlRef.current) {
      return;
    }
    didSyncInitialUrlRef.current = true;
    const queryMod = new URLSearchParams(window.location.search).get('module') as ModuleId | null;
    const hashMod = window.location.hash.replace(/^#\/?/, '') as ModuleId;
    const candidate = queryMod ?? hashMod;
    if (candidate && allowedIds.includes(candidate)) {
      setActiveModule(candidate);
    }
  }, [currentUser, effectiveRole, allowedIds, setActiveModule]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const buildUrl = (hash: string) => {
      const qs = params.toString();
      return `${window.location.pathname}${qs ? `?${qs}` : ''}${hash}`;
    };

    if (!currentUser) {
      didSyncInitialUrlRef.current = false;
      params.delete('module');
      const nextUrl = buildUrl('#/login');
      const curUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (curUrl !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
      return;
    }
    if (effectiveRole === 'customer_portal') {
      params.delete('module');
      const nextUrl = buildUrl('#/portal');
      const curUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (curUrl !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
      return;
    }
    const targetId = currentModule?.id ?? activeModule;
    params.set('module', targetId);
    const nextUrl = buildUrl(`#/${targetId}`);
    const curUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (curUrl !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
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

  const handleSelectSearchTicket = (ticketId: string) => {
    setSelectedTicketId(ticketId);
    setSearchQuery('');
    setSearchFocused(false);
    const preferredOrder: ModuleId[] = ['ops', 'bench', 'pos', 'qa', 'intake'];
    const best = preferredOrder.find((id) => allowedIds.includes(id));
    if (best) setActiveModule(best);
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, modId: ModuleId) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setActiveModule(modId);
    setDrawerOpen(false);
  };

  const canResetDemo = effectiveRole === 'superadmin' || effectiveRole === 'owner';

  const renderGroupedNavLinks = (isMobileDrawer = false) =>
    groupedModules.map((group) => (
      <div key={group.id} className="space-y-1">
        <div className="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
          {dict[group.labelKey]}
        </div>
        {group.modules.map((mod) => {
          const Icon = ICON_MAP[mod.iconName] ?? Wrench;
          const active = currentModule?.id === mod.id;
          return (
            <a
              key={mod.id}
              href={`#/${mod.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => handleNavClick(e, mod.id)}
              className={`flex min-h-[44px] items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors sm:min-h-[40px] ${
                active
                  ? 'border-indigo-200 bg-indigo-50 font-semibold text-indigo-700'
                  : 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-700' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <span className="truncate">
                {isMobileDrawer
                  ? lang === 'en'
                    ? mod.shortTitleEn
                    : mod.shortTitleId
                  : lang === 'en'
                    ? mod.shortTitleEn
                    : mod.shortTitleId}
              </span>
            </a>
          );
        })}
      </div>
    ));

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 pb-20 text-slate-900 lg:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-indigo-700 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {dict.skipToContent}
      </a>

      <ImpersonationBar />

      {/* Single-Row Crisp Elevated Topbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div
          data-testid="topbar-primary"
          className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4"
        >
          {/* Left: Mobile Menu + Brand + Branch */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={dict.moreMenu}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <a
              href={`#/${visibleModules[0]?.id ?? 'ops'}`}
              onClick={(e) => {
                if (visibleModules[0]) handleNavClick(e, visibleModules[0].id);
              }}
              className="flex min-w-0 items-center gap-2.5 rounded-lg py-0.5"
            >
              <div
                translate="no"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-700 text-xs font-bold text-white shadow-xs"
              >
                BR
              </div>
              <div className="hidden min-w-0 sm:block">
                <div translate="no" className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {dict.brandName}
                </div>
                <div className="truncate text-xs font-medium text-indigo-700">
                  {ROLE_LABELS[effectiveRole][lang]}
                </div>
              </div>
            </a>

            {branches.length > 1 && policy.shopMode !== 'solo_counter' && (
              <div className="hidden items-center sm:flex">
                <select
                  aria-label={dict.branchLabel}
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value as BranchId)}
                  className="min-h-[38px] max-w-[190px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 hover:bg-white focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Center: Global Quick Search (md+) */}
          <div className="relative hidden max-w-sm flex-1 md:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              name="globalSearch"
              aria-label={dict.searchPlaceholder}
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={dict.searchPlaceholder}
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:border-indigo-600 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-indigo-600/20"
            />
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                {searchResults.length === 0 ? (
                  <div className="px-3.5 py-3 text-xs text-slate-600">
                    {dict.noSearchMatches}
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {searchResults.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSearchTicket(t.id);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-indigo-50/70"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                              <span translate="no" className="font-mono text-indigo-700">
                                {t.id}
                              </span>
                              <span className="truncate">{t.device.model}</span>
                            </div>
                            <div className="truncate text-xs text-slate-600">
                              {t.customer.name} · {t.customer.phone}
                            </div>
                          </div>
                          <StatusBadge stage={t.stage} lang={lang} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Right: Approvals Bell + Language + Demo Tools + Sign Out */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {pendingApprovals.length > 0 && (
              <button
                type="button"
                onClick={() => setApprovalsOpen(true)}
                aria-label={`${dict.pendingApprovals} (${pendingApprovals.length})`}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 tabular-nums"
              >
                <Bell className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                <span>{pendingApprovals.length}</span>
                <span className="hidden sm:inline">{dict.pendingApprovals}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
              aria-label={
                lang === 'en' ? 'Switch language to Indonesian' : 'Ganti bahasa ke Inggris'
              }
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
              <span>{lang.toUpperCase()}</span>
            </button>

            {canResetDemo && (
              <div ref={demoMenuRef} className="relative hidden sm:block">
                <button
                  type="button"
                  aria-expanded={demoMenuOpen}
                  onClick={() => setDemoMenuOpen((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Database className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span className="hidden md:inline">{dict.demoTools}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                </button>
                {demoMenuOpen && (
                  <div className="absolute right-0 z-50 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <span>{dict.sqliteReady}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {dbStatus}
                      </span>
                    </div>
                    {effectiveRole === 'superadmin' && allowedIds.includes('admin') && (
                      <button
                        type="button"
                        onClick={() => {
                          setDemoMenuOpen(false);
                          setActiveModule('admin');
                        }}
                        className="mt-1 flex min-h-[38px] w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Sliders className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span>{dict.openSqliteInspector}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDemoMenuOpen(false);
                        setResetConfirmOpen(true);
                      }}
                      className="mt-1 flex min-h-[38px] w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{dict.resetDemo}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              aria-label={dict.signOut}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{dict.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="left"
        title={currentUser.displayName}
        subtitle={ROLE_LABELS[effectiveRole][lang]}
        footer={
          <div className="space-y-2">
            {canResetDemo && (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setResetConfirmOpen(true);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.resetDemo}</span>
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.signOut}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {branches.length > 1 && policy.shopMode !== 'solo_counter' && (
            <div>
              <label
                htmlFor="mobile-branch-select"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {dict.branchLabel}
              </label>
              <select
                id="mobile-branch-select"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value as BranchId)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-base font-medium text-slate-900"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <nav aria-label="Mobile menu navigation" className="space-y-3">
            {renderGroupedNavLinks(true)}
          </nav>
        </div>
      </SlideOverDrawer>

      {/* Main Content Layout */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 gap-5 px-3 py-4 sm:px-5 sm:py-5">
        {/* Desktop Grouped Sidebar */}
        <aside className="hidden w-64 shrink-0 self-start lg:block">
          <div className="sticky top-20 space-y-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="text-sm font-semibold text-slate-900">{currentUser.displayName}</div>
              <div className="mt-0.5 text-xs font-medium text-indigo-700">
                {ROLE_LABELS[effectiveRole][lang]}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {lang === 'en'
                  ? ACTOR_SHELLS[effectiveRole].subtitleEn
                  : ACTOR_SHELLS[effectiveRole].subtitleId}
              </p>
            </div>

            <nav
              aria-label="Workspace navigation"
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs"
            >
              {visibleModules.length === 0 ? (
                <div className="p-3 text-xs text-slate-600">{dict.noModulesTitle}</div>
              ) : (
                renderGroupedNavLinks(false)
              )}
            </nav>
          </div>
        </aside>

        {/* Active Module Surface */}
        <main id="main-content" className="min-w-0 flex-1">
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
        aria-label={dict.mobileBottomNav}
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-xs lg:hidden"
      >
        {bottomNavModules.map((mod) => {
          const Icon = ICON_MAP[mod.iconName] ?? Wrench;
          const active = currentModule?.id === mod.id;
          return (
            <a
              key={mod.id}
              href={`#/${mod.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => handleNavClick(e, mod.id)}
              className={`relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs font-semibold transition-colors ${
                active ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-indigo-700"
                />
              )}
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">
                {BOTTOM_NAV_SHORT_LABELS[mod.id][lang]}
              </span>
            </a>
          );
        })}
      </nav>

      {/* Unified Pending Approvals Drawer */}
      <SlideOverDrawer
        open={approvalsOpen}
        onClose={() => setApprovalsOpen(false)}
        title={dict.pendingApprovals}
        subtitle={
          lang === 'en'
            ? `${pendingApprovals.length} waiting for your review`
            : `${pendingApprovals.length} menunggu peninjauan Anda`
        }
      >
        {pendingApprovals.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-8 w-8" />}
            title={dict.pendingApprovals}
            description={dict.noPendingApprovals}
          />
        ) : (
          <div className="space-y-3">
            {pendingApprovals.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-700">
                    {APPROVAL_KIND_LABELS[req.kind][lang]}
                  </span>
                  <span translate="no" className="font-mono text-xs text-slate-600">
                    {req.id}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-slate-900">{req.title}</p>
                {req.notes && <p className="mt-1 text-xs text-slate-600">{req.notes}</p>}
                <div className="mt-1.5 text-xs text-slate-600">
                  {req.requestedByName} · <span translate="no">{req.targetId}</span>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setActiveApproval(req)}
                    className="min-h-[40px] w-full rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white hover:bg-indigo-800"
                  >
                    {dict.reviewAndDecide}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SlideOverDrawer>

      <ApprovalDecisionModal
        open={Boolean(activeApproval)}
        onClose={() => setActiveApproval(null)}
        title={
          activeApproval
            ? `${APPROVAL_KIND_LABELS[activeApproval.kind][lang]} · ${activeApproval.id}`
            : ''
        }
        summary={
          activeApproval ? `${activeApproval.title}${activeApproval.notes ? ` — ${activeApproval.notes}` : ''}` : ''
        }
        onDecide={(decision, reason) => {
          if (!activeApproval) return;
          const res = decideApproval(activeApproval.id, decision, reason);
          if (res.ok) {
            setToastMsg(
              lang === 'en'
                ? `${activeApproval.id} ${decision}.`
                : `${activeApproval.id} ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`
            );
          }
          setActiveApproval(null);
        }}
      />

      <ConfirmActionModal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title={dict.resetDemoConfirmTitle}
        description={dict.resetDemoConfirmDesc}
        confirmLabel={dict.resetDemo}
        requireReason={false}
        onConfirm={() => {
          resetDemoData();
          setToastMsg(dict.resetDemoDone);
        }}
      />

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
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
