import React, { useMemo } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardList,
  CreditCard,
  Globe,
  Package,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { EmptyState } from './components/UiPrimitives';
import { ROLE_LABELS, STAGE_LABELS, UI_DICT } from './i18n/translations';
import { getRegisteredModules } from './modules/moduleLoader';
import { ShopProvider, useShopStore } from './store/shopStore';
import type { BranchId, UserRole } from './types/domain';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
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
  'owner',
  'front_desk',
  'tech_l1',
  'tech_l2',
  'tech_l3',
  'tech_l4',
  'warehouse',
  'customer_portal',
];

const ShellContent: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    lang,
    setLang,
    role,
    setRole,
    branchId,
    setBranchId,
    branches,
    tickets,
    selectedTicketId,
    setSelectedTicketId,
    policy,
    resetDemoData,
  } = useShopStore();

  const modules = useMemo(() => getRegisteredModules(), []);
  const dict = UI_DICT[lang];
  const currentModule =
    modules.find((m) => m.id === activeModule) ?? modules[0] ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Sticky Industrial Workbench Topbar */}
      <header className="sticky top-0 z-40 border-b-2 border-[#2563eb] bg-[#0f172a] text-slate-100 shadow-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          {/* Brand & Branch */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563eb] font-bold text-white">
                BR
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-white">
                  {dict.brandName}
                </div>
                <div className="text-[11px] text-slate-400">SRO v2.1.0 Workbench</div>
              </div>
            </div>

            <div className="h-6 w-px bg-slate-700" />

            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="text-slate-400">{dict.branchLabel}:</span>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value as BranchId)}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="text-slate-400">{dict.roleLabel}:</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r][lang]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="text-slate-400">{dict.ticketLabel}:</span>
              <select
                value={selectedTicketId}
                onChange={(e) => setSelectedTicketId(e.target.value)}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-blue-300 focus:border-blue-500 focus:outline-none"
              >
                {tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Right Controls: Policy pill, Lang toggle, Reset */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModule('admin')}
              className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/90 px-3 py-1 text-xs font-medium text-slate-200 hover:border-blue-500 hover:text-white"
              title={dict.policiesLabel}
            >
              <Sliders className="h-3.5 w-3.5 text-blue-400" />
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

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <Globe className="h-3.5 w-3.5 text-blue-400" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={resetDemoData}
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-red-500/60 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{dict.resetDemo}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 gap-4 px-4 py-4">
        {/* Left Sidebar */}
        <aside className="w-60 shrink-0">
          <nav className="sticky top-20 flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
            {modules.length === 0 ? (
              <div className="p-3 text-xs text-slate-500">{dict.noModulesTitle}</div>
            ) : (
              modules.map((mod) => {
                const Icon = ICON_MAP[mod.iconName] ?? Wrench;
                const active = currentModule?.id === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setActiveModule(mod.id)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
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
