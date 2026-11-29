import React from 'react';
import { Eye } from 'lucide-react';
import { ROLE_LABELS, UI_DICT } from '../i18n/translations';
import { useShopStore } from '../store/shopStore';
import type { UserRole } from '../types/domain';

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

export const ImpersonationBar: React.FC = () => {
  const { currentUser, impersonatedRole, setImpersonatedRole, lang } = useShopStore();
  if (currentUser?.role !== 'superadmin') return null;

  const dict = UI_DICT[lang];
  const label =
    impersonatedRole === 'customer_portal'
      ? lang === 'en'
        ? 'Superadmin View-As: Customer Portal'
        : 'Simulasi Superadmin: Portal Pelanggan'
      : impersonatedRole
        ? `${dict.impersonatingPrefix}: ${ROLE_LABELS[impersonatedRole][lang]}`
        : dict.superadminRootMode;

  return (
    <div className="border-b border-amber-200 bg-amber-50 text-xs text-amber-950">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 font-semibold">
          <Eye className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={dict.viewAsRoleLabel}
            value={impersonatedRole ?? 'superadmin'}
            onChange={(e) => {
              const v = e.target.value as UserRole;
              setImpersonatedRole(v === 'superadmin' ? null : v);
            }}
            className="min-h-[36px] rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-base font-medium text-slate-900 focus-visible:ring-2 focus-visible:ring-indigo-600 sm:min-h-[32px] sm:text-xs"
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
              className="min-h-[36px] shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 sm:min-h-[32px]"
            >
              {dict.exitImpersonation}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
