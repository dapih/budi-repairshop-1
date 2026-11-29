import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert, X, XCircle } from 'lucide-react';
import { ROLE_LABELS, UI_DICT, formatIdr } from '../i18n/translations';
import { useShopStore } from '../store/shopStore';
import type { Lang, UserRole } from '../types/domain';

export { formatIdr };

function useSafeLang(): Lang {
  try {
    return useShopStore().lang;
  } catch {
    return 'en';
  }
}

export type BadgeVariant = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${BADGE_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`rounded-lg border border-slate-200 bg-white shadow-xs ${className}`}>
    {children}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-3">
    <div className="min-w-0">
      <h2 className="text-base font-semibold text-slate-900 sm:text-lg">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, children, footer }) => {
  const lang = useSafeLang();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-w-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-3.5">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label={lang === 'en' ? 'Close' : 'Tutup'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const FormSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel?: string;
  submitVariant?: 'primary' | 'danger' | 'success';
  children: React.ReactNode;
}> = ({
  open,
  onClose,
  title,
  subtitle,
  onSubmit,
  submitLabel,
  submitVariant = 'primary',
  children,
}) => {
  const lang = useSafeLang();
  if (!open) return null;
  const resolvedSubmitLabel = submitLabel ?? (lang === 'en' ? 'Save' : 'Simpan');
  const btnCls =
    submitVariant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : submitVariant === 'success'
        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
        : 'bg-blue-600 hover:bg-blue-700 text-white';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
      <form
        onSubmit={onSubmit}
        className="flex max-h-[92vh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-xl sm:rounded-xl"
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label={lang === 'en' ? 'Close' : 'Tutup'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {lang === 'en' ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="submit"
            className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-semibold shadow-xs ${btnCls}`}
          >
            {resolvedSubmitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

export const ConfirmActionModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  requireReason?: boolean;
  reasonLabel?: string;
  onConfirm: (reason: string) => void;
}> = ({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  requireReason = true,
  reasonLabel,
  onConfirm,
}) => {
  const lang = useSafeLang();
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  if (!open) return null;

  const resolvedConfirmLabel = confirmLabel ?? (lang === 'en' ? 'Confirm' : 'Konfirmasi');
  const resolvedReasonLabel =
    reasonLabel ?? (lang === 'en' ? 'Reason / Notes' : 'Alasan / Catatan');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && !reason.trim()) {
      setErr(
        lang === 'en'
          ? 'Reason is required for audit compliance.'
          : 'Alasan wajib diisi untuk kepatuhan audit.'
      );
      return;
    }
    onConfirm(reason.trim());
    setReason('');
    setErr('');
    onClose();
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={title}
      onSubmit={handleSubmit}
      submitLabel={resolvedConfirmLabel}
      submitVariant="danger"
    >
      <p className="text-sm text-slate-700">{description}</p>
      {requireReason && (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {resolvedReasonLabel}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErr('');
            }}
            placeholder={lang === 'en' ? 'Enter audit reason...' : 'Masukkan alasan audit...'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
        </div>
      )}
    </FormSheet>
  );
};

export const ApprovalDecisionModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  summary: string;
  onDecide: (decision: 'approved' | 'rejected', reason: string) => void;
}> = ({ open, onClose, title, summary, onDecide }) => {
  const lang = useSafeLang();
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  if (!open) return null;

  const submitDecision = (decision: 'approved' | 'rejected') => {
    if (decision === 'rejected' && !reason.trim()) {
      setErr(
        lang === 'en' ? 'Rejection reason is mandatory.' : 'Alasan penolakan wajib diisi.'
      );
      return;
    }
    const defaultNote =
      lang === 'en' ? 'Approved by authorized reviewer' : 'Disetujui oleh peninjau berwenang';
    onDecide(decision, reason.trim() || defaultNote);
    setReason('');
    setErr('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button
            type="button"
            onClick={() => submitDecision('rejected')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            <XCircle className="h-4 w-4" />
            {lang === 'en' ? 'Reject' : 'Tolak'}
          </button>
          <button
            type="button"
            onClick={() => submitDecision('approved')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            {lang === 'en' ? 'Approve' : 'Setujui'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{summary}</p>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {lang === 'en'
              ? 'Decision Notes / Rejection Reason'
              : 'Catatan Keputusan / Alasan Penolakan'}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErr('');
            }}
            placeholder={
              lang === 'en'
                ? 'Required when rejecting; optional note when approving...'
                : 'Wajib diisi saat menolak; opsional saat menyetujui...'
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
        </div>
      </div>
    </Modal>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center sm:p-10">
    {icon && <div className="mb-3 text-slate-400">{icon}</div>}
    <h3 className="text-base font-semibold text-slate-800">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const RoleGateBanner: React.FC<{
  allowedRoles: UserRole[];
  messageEn?: string;
  messageId?: string;
}> = ({ allowedRoles, messageEn, messageId }) => {
  const { effectiveRole, lang, policy } = useShopStore();
  if (
    effectiveRole === 'superadmin' ||
    policy.shopMode === 'solo_counter' ||
    allowedRoles.includes(effectiveRole)
  ) {
    return null;
  }
  const dict = UI_DICT[lang];
  const roleNames = allowedRoles.map((r) => ROLE_LABELS[r][lang]).join(', ');
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <div>
        <span className="font-semibold">{dict.accessRestricted}:</span>{' '}
        {lang === 'en'
          ? messageEn ?? `Recommended for ${roleNames}. ${dict.switchRoleHint}`
          : messageId ?? `Disarankan untuk ${roleNames}. ${dict.switchRoleHint}`}
      </div>
    </div>
  );
};
