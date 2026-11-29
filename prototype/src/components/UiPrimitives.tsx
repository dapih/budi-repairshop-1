import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { ROLE_LABELS, STAGE_LABELS, UI_DICT, formatIdr } from '../i18n/translations';
import { useShopStore } from '../store/shopStore';
import type { Lang, TicketStage, UserRole } from '../types/domain';

export { formatIdr };

function useSafeLang(): Lang {
  try {
    return useShopStore().lang;
  } catch {
    return 'en';
  }
}

/**
 * Shared accessible dialog behavior: Escape key close, body scroll lock,
 * and focus capture/restoration when opening and closing modals/drawers.
 */
function useDialogBehavior(open: boolean, onClose: () => void) {
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      openerRef.current?.focus();
    };
  }, [open, onClose]);
}

export type BadgeVariant =
  | 'neutral'
  | 'blue'
  | 'indigo'
  | 'green'
  | 'amber'
  | 'red'
  | 'purple'
  | 'sky';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  blue: 'bg-sky-50 text-sky-800 border-sky-200',
  sky: 'bg-sky-50 text-sky-800 border-sky-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);

const STAGE_BADGE_VARIANT: Record<TicketStage, BadgeVariant> = {
  intake: 'neutral',
  triage_hold: 'red',
  diagnosis: 'sky',
  awaiting_approval: 'amber',
  awaiting_parts: 'amber',
  in_repair: 'indigo',
  qa_qc: 'purple',
  ready_for_pickup: 'green',
  closed: 'neutral',
};

const GENERIC_STATUS_MAP: Record<
  string,
  { variant: BadgeVariant; en: string; id: string }
> = {
  pending: { variant: 'amber', en: 'Pending', id: 'Menunggu' },
  approved: { variant: 'green', en: 'Approved', id: 'Disetujui' },
  rejected: { variant: 'red', en: 'Rejected', id: 'Ditolak' },
  declined: { variant: 'red', en: 'Declined', id: 'Ditolak' },
  sent: { variant: 'amber', en: 'Waiting Approval', id: 'Menunggu Persetujuan' },
  draft: { variant: 'neutral', en: 'Draft', id: 'Draf' },
  ordered: { variant: 'sky', en: 'Ordered', id: 'Dipesan' },
  received: { variant: 'green', en: 'Received', id: 'Diterima' },
  cancelled: { variant: 'neutral', en: 'Cancelled', id: 'Dibatalkan' },
  Pending_Return: { variant: 'amber', en: 'Pending Return', id: 'Menunggu Retur' },
  Shipped: { variant: 'sky', en: 'Shipped', id: 'Dikirim' },
  Credited: { variant: 'green', en: 'Credited', id: 'Dikreditkan' },
  Replaced: { variant: 'green', en: 'Replaced', id: 'Diganti' },
};

export const StatusBadge: React.FC<{
  stage?: TicketStage;
  status?: string;
  lang?: Lang;
  className?: string;
}> = ({ stage, status, lang: langProp, className = '' }) => {
  const storeLang = useSafeLang();
  const lang = langProp ?? storeLang;

  if (stage) {
    return (
      <Badge variant={STAGE_BADGE_VARIANT[stage]} className={className}>
        {STAGE_LABELS[stage][lang]}
      </Badge>
    );
  }

  const key = status ?? 'draft';
  const mapped = GENERIC_STATUS_MAP[key];
  if (mapped) {
    return (
      <Badge variant={mapped.variant} className={className}>
        {mapped[lang]}
      </Badge>
    );
  }

  const humanized = key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <Badge variant="neutral" className={className}>
      {humanized}
    </Badge>
  );
};

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md';

const BUTTON_VARIANT_CLS: Record<ButtonVariant, string> = {
  primary:
    'bg-indigo-700 text-white border border-indigo-700 hover:bg-indigo-800 hover:border-indigo-800 shadow-xs',
  secondary:
    'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-slate-900 shadow-xs',
  ghost: 'bg-transparent text-slate-700 border border-transparent hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-rose-600 text-white border border-rose-600 hover:bg-rose-700 hover:border-rose-700 shadow-xs',
  success:
    'bg-emerald-700 text-white border border-emerald-700 hover:bg-emerald-800 hover:border-emerald-800 shadow-xs',
};

const BUTTON_SIZE_CLS: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] sm:min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANT_CLS[variant]} ${BUTTON_SIZE_CLS[size]} ${className}`}
    {...rest}
  >
    {children}
  </button>
);

const CONTROL_BASE_CLS =
  'min-h-[44px] sm:min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...rest
}) => <input className={`${CONTROL_BASE_CLS} ${className}`} {...rest} />;

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <select className={`${CONTROL_BASE_CLS} ${className}`} {...rest}>
    {children}
  </select>
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  className = '',
  ...rest
}) => (
  <textarea
    className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 ${className}`}
    {...rest}
  />
);

export const FormField: React.FC<{
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ id, label, optional = false, hint, error, children, className = '' }) => {
  const lang = useSafeLang();
  const errorId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
        <span>{label}</span>
        {optional && (
          <span className="text-xs font-normal text-slate-500">
            ({lang === 'en' ? 'Optional' : 'Opsional'})
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
      {error && (
        <p id={errorId} role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`rounded-xl border border-slate-200 bg-white shadow-xs ${className}`}>
    {children}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  as?: 'h1' | 'h2';
}> = ({ title, subtitle, actions, as = 'h1' }) => {
  const HeadingTag = as;
  const headingCls =
    as === 'h1'
      ? 'text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl'
      : 'text-base font-semibold text-slate-900 sm:text-lg';

  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <div className="min-w-0">
        <HeadingTag className={headingCls}>{title}</HeadingTag>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export const Tabs: React.FC<{
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}> = ({ items, activeId, onChange, ariaLabel, className = '' }) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className={`flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-1 ${className}`}
  >
    {items.map((item) => {
      const selected = item.id === activeId;
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={selected}
          onClick={() => onChange(item.id)}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-indigo-600 ${
            selected
              ? 'bg-white text-indigo-700 shadow-xs font-semibold'
              : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
          }`}
        >
          <span>{item.label}</span>
          {typeof item.count === 'number' && (
            <span
              className={`tabular-nums rounded-full px-2 py-0.5 text-xs font-semibold ${
                selected ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {item.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  tone?: 'neutral' | 'indigo' | 'emerald' | 'amber' | 'rose';
  active?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({ label, value, subtext, tone = 'neutral', active = false, onClick, className = '' }) => {
  const toneValueCls: Record<NonNullable<typeof tone>, string> = {
    neutral: 'text-slate-900',
    indigo: 'text-indigo-700',
    emerald: 'text-emerald-700',
    amber: 'text-amber-800',
    rose: 'text-rose-700',
  };

  const baseCls = `w-full rounded-xl border p-4 text-left transition-colors ${
    active
      ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600'
      : 'border-slate-200 bg-white shadow-xs'
  } ${className}`;

  const body = (
    <>
      <div className="text-xs font-medium text-slate-600">{label}</div>
      <div className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${toneValueCls[tone]}`}>
        {value}
      </div>
      {subtext && <div className="mt-1 text-xs text-slate-600">{subtext}</div>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`${baseCls} hover:border-indigo-300 focus-visible:ring-2 focus-visible:ring-indigo-600`}
      >
        {body}
      </button>
    );
  }

  return <div className={baseCls}>{body}</div>;
};

export const InlineAlert: React.FC<{
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, children, className = '' }) => {
  const toneCls = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-950',
    danger: 'border-rose-200 bg-rose-50 text-rose-900',
  }[tone];

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? ShieldAlert
        : tone === 'danger'
          ? XCircle
          : Info;

  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      aria-live="polite"
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${toneCls} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
};

export const Toast: React.FC<{
  message: string | null;
  tone?: 'success' | 'info' | 'danger';
  onDismiss?: () => void;
}> = ({ message, tone = 'success', onDismiss }) => {
  const lang = useSafeLang();
  if (!message) return null;

  const toneCls =
    tone === 'danger'
      ? 'border-rose-300 bg-rose-700 text-white'
      : tone === 'info'
        ? 'border-slate-700 bg-slate-900 text-white'
        : 'border-emerald-700 bg-emerald-700 text-white';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 pb-safe lg:bottom-6">
      <div
        role={tone === 'danger' ? 'alert' : 'status'}
        aria-live="polite"
        className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${toneCls}`}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">{message}</span>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={lang === 'en' ? 'Dismiss notification' : 'Tutup notifikasi'}
            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, children, footer }) => {
  const lang = useSafeLang();
  const titleId = useId();
  useDialogBehavior(open, onClose);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-w-2xl sm:rounded-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-3.5">
          <h3 id={titleId} className="text-base font-semibold text-slate-900">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:min-h-[36px] sm:min-w-[36px]"
            aria-label={lang === 'en' ? 'Close' : 'Tutup'}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {children}
        </div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-safe sm:px-5">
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
  const titleId = useId();
  useDialogBehavior(open, onClose);

  if (!open) return null;
  const resolvedSubmitLabel = submitLabel ?? (lang === 'en' ? 'Save' : 'Simpan');
  const btnCls =
    submitVariant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : submitVariant === 'success'
        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
        : 'bg-indigo-700 hover:bg-indigo-800 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={onSubmit}
        className="flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-xl sm:rounded-xl"
      >
        <div className="flex shrink-0 items-start justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
          <div>
            <h3 id={titleId} className="text-base font-semibold text-slate-900">
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:min-h-[36px] sm:min-w-[36px]"
            aria-label={lang === 'en' ? 'Close' : 'Tutup'}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {children}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-safe sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:min-h-[40px]"
          >
            {lang === 'en' ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="submit"
            className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold shadow-xs sm:min-h-[40px] ${btnCls}`}
          >
            {resolvedSubmitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

export const SlideOverDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, side = 'right', children, footer }) => {
  const lang = useSafeLang();
  const titleId = useId();
  useDialogBehavior(open, onClose);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex bg-slate-900/50 ${
        side === 'right' ? 'justify-end' : 'justify-start'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-full w-full max-w-md flex-col border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h3 id={titleId} className="text-base font-semibold text-slate-900">
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close' : 'Tutup'}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:min-h-[36px] sm:min-w-[36px]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-safe sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export interface WizardStep {
  id: string;
  title: string;
  subtitle?: string;
}

export const StepperWizard: React.FC<{
  steps: WizardStep[];
  currentStep: number;
  onStepSelect?: (idx: number) => void;
  onBack?: () => void;
  onNext?: () => void;
  onFinish?: () => void;
  canNext?: boolean;
  backLabel?: string;
  nextLabel?: string;
  finishLabel?: string;
  children: React.ReactNode;
}> = ({
  steps,
  currentStep,
  onStepSelect,
  onBack,
  onNext,
  onFinish,
  canNext = true,
  backLabel,
  nextLabel,
  finishLabel,
  children,
}) => {
  const lang = useSafeLang();
  const isFirst = currentStep <= 0;
  const isLast = currentStep >= steps.length - 1;
  const active = steps[currentStep];

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 px-4 py-3.5 sm:px-5">
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <span className="text-xs font-semibold text-indigo-700">
            {lang === 'en'
              ? `Step ${currentStep + 1} of ${steps.length}`
              : `Langkah ${currentStep + 1} dari ${steps.length}`}
          </span>
          <span className="truncate text-xs font-medium text-slate-700">{active?.title}</span>
        </div>

        <ol className="hidden gap-2 sm:flex sm:items-center">
          {steps.map((step, idx) => {
            const done = idx < currentStep;
            const current = idx === currentStep;
            const clickable = Boolean(onStepSelect && idx <= currentStep);
            return (
              <li key={step.id} className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && onStepSelect?.(idx)}
                  aria-current={current ? 'step' : undefined}
                  className={`flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors ${
                    clickable ? 'hover:bg-slate-50' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      done
                        ? 'bg-emerald-700 text-white'
                        : current
                          ? 'bg-indigo-700 text-white'
                          : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </span>
                  <span
                    className={`truncate text-xs ${
                      current
                        ? 'font-semibold text-indigo-700'
                        : done
                          ? 'font-medium text-slate-900'
                          : 'font-medium text-slate-600'
                    }`}
                  >
                    {step.title}
                  </span>
                </button>
                {idx < steps.length - 1 && (
                  <div className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="p-4 sm:p-5">{children}</div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-safe sm:px-5">
        <Button
          variant="secondary"
          disabled={isFirst || !onBack}
          onClick={onBack}
          className={isFirst ? 'invisible' : ''}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel ?? (lang === 'en' ? 'Back' : 'Kembali')}
        </Button>

        {isLast ? (
          <Button variant="primary" disabled={!canNext} onClick={onFinish}>
            {finishLabel ?? (lang === 'en' ? 'Finish' : 'Selesai')}
          </Button>
        ) : (
          <Button variant="primary" disabled={!canNext} onClick={onNext}>
            {nextLabel ?? (lang === 'en' ? 'Continue' : 'Lanjut')}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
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
  const inputId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) {
      setReason('');
      setErr('');
    }
  }, [open]);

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
      textareaRef.current?.focus();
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
          <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-slate-800">
            {resolvedReasonLabel}
          </label>
          <textarea
            id={inputId}
            ref={textareaRef}
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErr('');
            }}
            aria-invalid={Boolean(err)}
            aria-describedby={err ? errorId : undefined}
            placeholder={lang === 'en' ? 'Enter audit reason…' : 'Masukkan alasan audit…'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20"
          />
          {err && (
            <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-rose-700">
              {err}
            </p>
          )}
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
  const inputId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) {
      setReason('');
      setErr('');
    }
  }, [open]);

  if (!open) return null;

  const submitDecision = (decision: 'approved' | 'rejected') => {
    if (decision === 'rejected' && !reason.trim()) {
      setErr(
        lang === 'en' ? 'Rejection reason is mandatory.' : 'Alasan penolakan wajib diisi.'
      );
      textareaRef.current?.focus();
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
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 sm:min-h-[40px]"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            {lang === 'en' ? 'Reject' : 'Tolak'}
          </button>
          <button
            type="button"
            onClick={() => submitDecision('approved')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 sm:min-h-[40px]"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {lang === 'en' ? 'Approve' : 'Setujui'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{summary}</p>
        <div>
          <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-slate-800">
            {lang === 'en'
              ? 'Decision Notes / Rejection Reason'
              : 'Catatan Keputusan / Alasan Penolakan'}
          </label>
          <textarea
            id={inputId}
            ref={textareaRef}
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErr('');
            }}
            aria-invalid={Boolean(err)}
            aria-describedby={err ? errorId : undefined}
            placeholder={
              lang === 'en'
                ? 'Required when rejecting; optional note when approving…'
                : 'Wajib diisi saat menolak; opsional saat menyetujui…'
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20"
          />
          {err && (
            <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-rose-700">
              {err}
            </p>
          )}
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
    {icon && (
      <div className="mb-3 text-slate-500" aria-hidden="true">
        {icon}
      </div>
    )}
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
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
    <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
      <div>
        <span className="font-semibold">{dict.accessRestricted}:</span>{' '}
        {lang === 'en'
          ? messageEn ?? `Recommended for ${roleNames}. ${dict.switchRoleHint}`
          : messageId ?? `Disarankan untuk ${roleNames}. ${dict.switchRoleHint}`}
      </div>
    </div>
  );
};
