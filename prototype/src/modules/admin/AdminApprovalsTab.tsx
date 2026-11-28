import React, { useMemo, useState } from 'react';
import { CheckSquare, Clock, ShieldAlert } from 'lucide-react';
import {
  ApprovalDecisionModal,
  Badge,
  Card,
  EmptyState,
  formatIdr,
} from '../../components/UiPrimitives';
import { ROLE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type { ApprovalRequest, ApprovalStatus } from '../../types/domain';

type ApprovalFilter = 'all' | ApprovalStatus;

export const AdminApprovalsTab: React.FC = () => {
  const { lang, approvalRequests, effectiveRole, decideApproval } = useShopStore();
  const isEn = lang === 'en';

  const [statusFilter, setStatusFilter] = useState<ApprovalFilter>('all');
  const [activeApproval, setActiveApproval] = useState<ApprovalRequest | null>(null);
  const [actionError, setActionError] = useState('');

  const counts = useMemo(
    () => ({
      all: approvalRequests.length,
      pending: approvalRequests.filter((a) => a.status === 'pending').length,
      approved: approvalRequests.filter((a) => a.status === 'approved').length,
      rejected: approvalRequests.filter((a) => a.status === 'rejected').length,
    }),
    [approvalRequests]
  );

  const filteredRequests = useMemo(
    () =>
      statusFilter === 'all'
        ? approvalRequests
        : approvalRequests.filter((a) => a.status === statusFilter),
    [approvalRequests, statusFilter]
  );

  const handleDecide = (decision: 'approved' | 'rejected', reason: string) => {
    if (!activeApproval) return;
    const res = decideApproval(activeApproval.id, decision, reason);
    if (!res.ok) {
      setActionError(res.error ?? 'Unable to record approval decision.');
    } else {
      setActionError('');
    }
  };

  return (
    <div data-testid="admin-approvals-panel">
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <CheckSquare className="h-4 w-4 text-blue-600" />
            {isEn ? 'Multi-Role Approvals Console' : 'Konsol Persetujuan Multi-Peran'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEn
              ? 'Review POs, stock opname variances, QA exceptions, warranty waivers, and KB claim promotions.'
              : 'Tinjau PO, selisih opname stok, pengecualian QA, pembebasan garansi, dan promosi klaim KB.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter Approvals">
          {(
            [
              { key: 'all', labelEn: 'All', labelId: 'Semua' },
              { key: 'pending', labelEn: 'Pending', labelId: 'Menunggu' },
              { key: 'approved', labelEn: 'Approved', labelId: 'Disetujui' },
              { key: 'rejected', labelEn: 'Rejected', labelId: 'Ditolak' },
            ] as const
          ).map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(f.key)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{isEn ? f.labelEn : f.labelId}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {counts[f.key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {filteredRequests.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-8 w-8" />}
          title={isEn ? 'No approval requests in this view' : 'Tidak ada permintaan persetujuan'}
          description={
            isEn
              ? 'Switch filter tabs above to inspect other approval statuses.'
              : 'Ganti tab filter di atas untuk melihat status lainnya.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((req) => {
            const isAuthorized =
              effectiveRole === 'superadmin' || req.approverRoles.includes(effectiveRole);
            const statusVariant =
              req.status === 'approved'
                ? 'green'
                : req.status === 'rejected'
                  ? 'red'
                  : 'amber';

            return (
              <div
                key={req.id}
                data-testid={`approval-card-${req.id}`}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {req.id}
                      </span>
                      <Badge variant="blue">{req.kind}</Badge>
                      <Badge variant={statusVariant}>{req.status}</Badge>
                      {req.amountIdr !== undefined && (
                        <Badge variant="neutral">{formatIdr(req.amountIdr)}</Badge>
                      )}
                    </div>

                    <div className="text-sm font-semibold text-slate-900">{req.title}</div>
                    <p className="text-xs text-slate-600">{req.notes}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>
                        {isEn ? 'Target:' : 'Target:'}{' '}
                        <code className="font-mono text-slate-700">{req.targetId}</code>
                      </span>
                      <span>
                        {isEn ? 'Requested by:' : 'Diminta oleh:'} {req.requestedByName}
                      </span>
                      <span>
                        {isEn ? 'Approvers:' : 'Penyetuju:'}{' '}
                        {req.approverRoles.map((r) => ROLE_LABELS[r][lang]).join(', ')}
                      </span>
                    </div>

                    {req.status !== 'pending' && (
                      <div className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                        <span className="font-semibold">
                          {req.status === 'approved'
                            ? isEn
                              ? 'Approved by'
                              : 'Disetujui oleh'
                            : isEn
                              ? 'Rejected by'
                              : 'Ditolak oleh'}{' '}
                          {req.decidedBy ?? '—'}:
                        </span>{' '}
                        {req.decisionReason || '—'}
                      </div>
                    )}
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex shrink-0 items-center sm:justify-end">
                      {isAuthorized ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActionError('');
                            setActiveApproval(req);
                          }}
                          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 sm:w-auto"
                        >
                          <CheckSquare className="h-3.5 w-3.5" />
                          {isEn ? 'Review & Decide' : 'Tinjau & Putuskan'}
                        </button>
                      ) : (
                        <Badge variant="neutral">
                          {isEn ? 'Requires:' : 'Perlu:'} {req.approverRoles.join(' / ')}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ApprovalDecisionModal
        open={Boolean(activeApproval)}
        onClose={() => setActiveApproval(null)}
        title={activeApproval ? `${activeApproval.id} — ${activeApproval.kind}` : ''}
        summary={
          activeApproval ? `${activeApproval.title} — ${activeApproval.notes}` : ''
        }
        onDecide={handleDecide}
      />
    </Card>
    </div>
  );
};
