import React, { useMemo, useState } from 'react';
import { CheckSquare, Clock } from 'lucide-react';
import {
  ApprovalDecisionModal,
  Badge,
  Button,
  Card,
  EmptyState,
  InlineAlert,
  Toast,
  formatIdr,
} from '../../components/UiPrimitives';
import { APPROVAL_KIND_LABELS, ROLE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type { ApprovalRequest, ApprovalStatus } from '../../types/domain';

type ApprovalFilter = 'all' | ApprovalStatus;

const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, { en: string; id: string }> = {
  pending: { en: 'Pending', id: 'Menunggu' },
  approved: { en: 'Approved', id: 'Disetujui' },
  rejected: { en: 'Rejected', id: 'Ditolak' },
};

export const AdminApprovalsTab: React.FC = () => {
  const { lang, approvalRequests, effectiveRole, decideApproval } = useShopStore();
  const isEn = lang === 'en';

  const [statusFilter, setStatusFilter] = useState<ApprovalFilter>('pending');
  const [activeApproval, setActiveApproval] = useState<ApprovalRequest | null>(null);
  const [actionError, setActionError] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
      setToastMsg(
        isEn
          ? `${activeApproval.id} marked as ${decision}.`
          : `${activeApproval.id} ditandai ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`
      );
    }
  };

  return (
    <div data-testid="admin-approvals-panel">
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <CheckSquare className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              {isEn ? 'Approvals Queue' : 'Antrean Persetujuan'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? 'Review purchase orders, stock variances, quality exceptions, warranty waivers, and guide promotions.'
                : 'Tinjau pesanan pembelian, selisih stok, pengecualian QA, pembebasan garansi, dan promosi panduan.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter Approvals">
            {(
              [
                { key: 'pending', labelEn: 'Pending', labelId: 'Menunggu' },
                { key: 'approved', labelEn: 'Approved', labelId: 'Disetujui' },
                { key: 'rejected', labelEn: 'Rejected', labelId: 'Ditolak' },
                { key: 'all', labelEn: 'All', labelId: 'Semua' },
              ] as const
            ).map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(f.key)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-indigo-700 bg-indigo-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{isEn ? f.labelEn : f.labelId}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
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
          <div className="mb-4">
            <InlineAlert tone="danger">{actionError}</InlineAlert>
          </div>
        )}

        {filteredRequests.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-8 w-8" />}
            title={isEn ? 'No approval requests in this view' : 'Tidak ada permintaan persetujuan'}
            description={
              isEn
                ? 'Switch filter tabs above to inspect decided requests.'
                : 'Ganti tab filter di atas untuk melihat permintaan yang sudah diputuskan.'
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
              const kindLabel = APPROVAL_KIND_LABELS[req.kind][lang];
              const statusLabel = APPROVAL_STATUS_LABELS[req.status][lang];
              const approverLabels = req.approverRoles.map((r) => ROLE_LABELS[r][lang]).join(', ');

              return (
                <div
                  key={req.id}
                  data-testid={`approval-card-${req.id}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-slate-700" translate="no">
                          {req.id}
                        </span>
                        <Badge variant="indigo">{kindLabel}</Badge>
                        <Badge variant={statusVariant}>{statusLabel}</Badge>
                        {req.amountIdr !== undefined && (
                          <Badge variant="neutral">{formatIdr(req.amountIdr)}</Badge>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-slate-900">{req.title}</div>
                      <p className="text-xs text-slate-600">{req.notes}</p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span>
                          {isEn ? 'Target:' : 'Target:'}{' '}
                          <code className="font-mono text-slate-700" translate="no">
                            {req.targetId}
                          </code>
                        </span>
                        <span>
                          {isEn ? 'Requested by:' : 'Diminta oleh:'} {req.requestedByName}
                        </span>
                        <span>
                          {isEn ? 'Approvers:' : 'Penyetuju:'} {approverLabels}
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
                          <Button
                            variant="primary"
                            size="md"
                            onClick={() => {
                              setActionError('');
                              setActiveApproval(req);
                            }}
                            className="w-full sm:w-auto"
                          >
                            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            {isEn ? 'Review & Decide' : 'Tinjau & Putuskan'}
                          </Button>
                        ) : (
                          <Badge variant="neutral">
                            {isEn ? 'Requires:' : 'Perlu:'} {approverLabels}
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
          title={
            activeApproval
              ? `${activeApproval.id} — ${APPROVAL_KIND_LABELS[activeApproval.kind][lang]}`
              : ''
          }
          summary={activeApproval ? `${activeApproval.title} — ${activeApproval.notes}` : ''}
          onDecide={handleDecide}
        />
      </Card>

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
};
