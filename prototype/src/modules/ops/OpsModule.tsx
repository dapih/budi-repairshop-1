import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckSquare,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Filter,
  Kanban,
  ListFilter,
  PauseCircle,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  ApprovalDecisionModal,
  Badge,
  Button,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormField,
  FormSheet,
  InlineAlert,
  Input,
  SectionHeader,
  Select,
  SlideOverDrawer,
  StatCard,
  StatusBadge,
  Textarea,
  Toast,
} from '../../components/UiPrimitives';
import {
  APPROVAL_KIND_LABELS,
  STAGE_LABELS,
  formatIdr,
} from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
  ApprovalRequest,
  BranchId,
  ModuleDescriptor,
  ModuleId,
  RepairTicket,
  SkillTier,
  TicketStage,
} from '../../types/domain';

type OpsViewMode = 'kanban' | 'list' | 'workload';

const ALL_STAGES: TicketStage[] = [
  'intake',
  'triage_hold',
  'diagnosis',
  'awaiting_approval',
  'awaiting_parts',
  'in_repair',
  'qa_qc',
  'ready_for_pickup',
  'closed',
];

const SKILL_TIERS: SkillTier[] = ['L1', 'L2', 'L3', 'L4', 'Outsource'];

const OVERDUE_MINUTES_THRESHOLD = 120;

const KNOWN_TECH_NAMES: Record<string, string> = {
  budi: 'Budi (L3/L4)',
  raka: 'Raka (L2)',
  sinta: 'Sinta (L1)',
  hendra: 'Hendra (L4)',
  andi: 'Andi (L2)',
  citra: 'Citra (L1)',
  reza: 'Reza (L2)',
  doni: 'Doni (L3)',
  arif: 'Arif (Lead Tech)',
  'usr-lead': 'Arif (Lead Tech)',
  'lead-tech': 'Arif (Lead Tech)',
};

const BASE_TECH_ROSTER: Array<{ id: string; label: string }> = [
  { id: 'tech-l1-citra', label: 'Citra (Tech L1)' },
  { id: 'tech-l2-andi', label: 'Andi (Tech L2)' },
  { id: 'tech-l2-reza', label: 'Reza (Tech L2)' },
  { id: 'tech-l3-doni', label: 'Doni (Tech L3)' },
  { id: 'tech-l4-budi', label: 'Budi (Tech L3/L4)' },
  { id: 'USR-LEAD', label: 'Arif (Lead Tech)' },
];

function formatTechName(techId: string): string {
  const lower = techId.toLowerCase();
  for (const [key, label] of Object.entries(KNOWN_TECH_NAMES)) {
    if (lower.includes(key)) return label;
  }
  return techId;
}

function isSlaAutoPaused(ticket: RepairTicket): boolean {
  return (
    ticket.slaPaused ||
    ticket.stage === 'awaiting_approval' ||
    ticket.stage === 'awaiting_parts' ||
    ticket.stage === 'triage_hold'
  );
}

function isOverdueTicket(ticket: RepairTicket): boolean {
  return (
    !ticket.archivedAt &&
    ticket.stage !== 'closed' &&
    !isSlaAutoPaused(ticket) &&
    ticket.slaElapsedMinutes >= OVERDUE_MINUTES_THRESHOLD
  );
}

function formatSlaDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export const OpsModule: React.FC = () => {
  const {
    lang,
    effectiveRole,
    tickets,
    users,
    branches,
    policy,
    approvalRequests,
    selectedTicketId,
    setSelectedTicketId,
    setActiveModule,
    moveTicketStage,
    updateTicket,
    archiveTicket,
    reassignTicket,
    decideApproval,
  } = useShopStore();

  const [viewMode, setViewMode] = useState<OpsViewMode>('kanban');
  const [branchFilter, setBranchFilter] = useState<'all' | BranchId>('all');
  const [stageFilter, setStageFilter] = useState<'all' | TicketStage>('all');
  const [skillFilter, setSkillFilter] = useState<'all' | SkillTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlySafetyHold, setOnlySafetyHold] = useState(false);
  const [onlySlaPaused, setOnlySlaPaused] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [hideClosedLane, setHideClosedLane] = useState(false);

  const [gateNotice, setGateNotice] = useState<{
    ticketId: string;
    message: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // SlideOver Ticket Detail Drawer
  const [drawerTicketId, setDrawerTicketId] = useState<string | null>(null);

  // Edit Ticket FormSheet state
  const [editingTicket, setEditingTicket] = useState<RepairTicket | null>(null);
  const [editPriority, setEditPriority] =
    useState<RepairTicket['priority']>('normal');
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editCosmeticNotes, setEditCosmeticNotes] = useState('');
  const [editSymptomSummary, setEditSymptomSummary] = useState('');

  // Reassign Tech / Tier FormSheet state
  const [reassigningTicket, setReassigningTicket] =
    useState<RepairTicket | null>(null);
  const [reassignTechId, setReassignTechId] = useState('tech-l2-andi');
  const [reassignTier, setReassignTier] = useState<SkillTier>('L2');

  // Archive / Void ConfirmActionModal state
  const [archivingTicket, setArchivingTicket] = useState<RepairTicket | null>(
    null
  );

  // Pending Approval DecisionModal state
  const [decidingApproval, setDecidingApproval] =
    useState<ApprovalRequest | null>(null);

  const isId = lang === 'id';
  const isLeadOrManager =
    effectiveRole === 'lead_tech' ||
    effectiveRole === 'owner' ||
    effectiveRole === 'superadmin';

  const techOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of BASE_TECH_ROSTER) {
      map.set(item.id, item.label);
    }
    for (const u of users) {
      if (u.active && (u.role.startsWith('tech_') || u.role === 'lead_tech')) {
        if (!map.has(u.id)) {
          map.set(u.id, u.displayName);
        }
      }
    }
    if (reassigningTicket && !map.has(reassigningTicket.assignedTechId)) {
      map.set(
        reassigningTicket.assignedTechId,
        formatTechName(reassigningTicket.assignedTechId)
      );
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [users, reassigningTicket]);

  const pendingApprovalsForRole = useMemo(
    () =>
      approvalRequests.filter(
        (req) =>
          req.status === 'pending' &&
          (effectiveRole === 'superadmin' ||
            req.approverRoles.includes(effectiveRole))
      ),
    [approvalRequests, effectiveRole]
  );

  const isUrgentPreempt = (ticket: RepairTicket): boolean =>
    ticket.priority === 'urgent_walkin';

  const toggleUrgentPreempt = (ticket: RepairTicket) => {
    const nextPriority: RepairTicket['priority'] =
      ticket.priority === 'urgent_walkin' ? 'normal' : 'urgent_walkin';
    updateTicket(ticket.id, { priority: nextPriority });
    setToastMessage(
      nextPriority === 'urgent_walkin'
        ? isId
          ? `${ticket.id} ditandai prioritas Walk-in Mendesak.`
          : `${ticket.id} marked Urgent Walk-in Priority.`
        : isId
        ? `${ticket.id} dikembalikan ke prioritas Normal.`
        : `${ticket.id} restored to Standard priority.`
    );
  };

  const handleStageChange = (ticketId: string, nextStage: TicketStage) => {
    const res = moveTicketStage(ticketId, nextStage);
    if (!res.ok && res.error) {
      setGateNotice({ ticketId, message: res.error });
    } else {
      setGateNotice(null);
      setToastMessage(
        isId
          ? `${ticketId} dipindahkan ke ${STAGE_LABELS[nextStage].id}.`
          : `Moved ${ticketId} to ${STAGE_LABELS[nextStage].en}.`
      );
    }
  };

  const handleJump = (ticketId: string, targetModule: ModuleId) => {
    setSelectedTicketId(ticketId);
    setActiveModule(targetModule);
  };

  const openEditSheet = (ticket: RepairTicket) => {
    setEditingTicket(ticket);
    setEditPriority(ticket.priority);
    setEditCustomerName(ticket.customer.name);
    setEditCustomerPhone(ticket.customer.phone);
    setEditCosmeticNotes(ticket.custody.cosmeticNotes);
    setEditSymptomSummary(ticket.issues[0]?.symptomSummary ?? '');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;
    updateTicket(editingTicket.id, {
      priority: editPriority,
      customerName: editCustomerName.trim() || editingTicket.customer.name,
      customerPhone: editCustomerPhone.trim() || editingTicket.customer.phone,
      cosmeticNotes: editCosmeticNotes.trim(),
      symptomSummary: editSymptomSummary.trim(),
    });
    setToastMessage(
      isId
        ? `Perubahan tiket ${editingTicket.id} disimpan.`
        : `Updated ${editingTicket.id}.`
    );
    setEditingTicket(null);
  };

  const openReassignSheet = (ticket: RepairTicket) => {
    setReassigningTicket(ticket);
    setReassignTechId(ticket.assignedTechId);
    setReassignTier(ticket.issues[0]?.requiredSkill ?? 'L2');
  };

  const handleReassignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassigningTicket) return;
    reassignTicket(reassigningTicket.id, reassignTechId, reassignTier);
    setToastMessage(
      isId
        ? `${reassigningTicket.id} ditugaskan ke ${formatTechName(
            reassignTechId
          )} (${reassignTier}).`
        : `Assigned ${reassigningTicket.id} to ${formatTechName(
            reassignTechId
          )} (${reassignTier}).`
    );
    setReassigningTicket(null);
  };

  const handleArchiveConfirm = (reason: string) => {
    if (!archivingTicket) return;
    const res = archiveTicket(archivingTicket.id, reason);
    if (!res.ok && res.error) {
      setGateNotice({ ticketId: archivingTicket.id, message: res.error });
    } else {
      setGateNotice(null);
      setToastMessage(
        isId
          ? `Tiket ${archivingTicket.id} diarsipkan.`
          : `Archived ticket ${archivingTicket.id}.`
      );
      if (drawerTicketId === archivingTicket.id) {
        setDrawerTicketId(null);
      }
    }
    setArchivingTicket(null);
  };

  const handleApprovalDecide = (
    decision: 'approved' | 'rejected',
    reason: string
  ) => {
    if (!decidingApproval) return;
    const res = decideApproval(decidingApproval.id, decision, reason);
    if (!res.ok && res.error) {
      setGateNotice({ ticketId: decidingApproval.targetId, message: res.error });
    } else {
      setGateNotice(null);
      setToastMessage(
        isId
          ? `Permintaan ${decidingApproval.id} ${
              decision === 'approved' ? 'disetujui' : 'ditolak'
            }.`
          : `Approval ${decidingApproval.id} ${decision}.`
      );
    }
    setDecidingApproval(null);
  };

  const archivedCount = useMemo(
    () =>
      tickets.filter(
        (t) =>
          Boolean(t.archivedAt) &&
          (branchFilter === 'all' || t.branchId === branchFilter)
      ).length,
    [tickets, branchFilter]
  );

  // Scoped to selected branch so KPI strip & counters accurately reflect active branch filter
  const branchScopedActiveTickets = useMemo(
    () =>
      tickets.filter(
        (t) =>
          !t.archivedAt &&
          (branchFilter === 'all' || t.branchId === branchFilter)
      ),
    [tickets, branchFilter]
  );

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets
      .filter((ticket) => {
        if (!showArchived && ticket.archivedAt) return false;
        if (branchFilter !== 'all' && ticket.branchId !== branchFilter)
          return false;
        if (stageFilter !== 'all' && ticket.stage !== stageFilter)
          return false;
        if (
          skillFilter !== 'all' &&
          !ticket.issues.some((iss) => iss.requiredSkill === skillFilter)
        ) {
          return false;
        }
        if (onlyOverdue && !isOverdueTicket(ticket)) return false;
        if (onlySafetyHold && !ticket.triage.safetyHoldActive) return false;
        if (onlySlaPaused && !isSlaAutoPaused(ticket)) return false;
        if (q) {
          const haystack = [
            ticket.id,
            ticket.device.imei1,
            ticket.device.imei2 ?? '',
            ticket.device.brand,
            ticket.device.model,
            ticket.customer.name,
            ticket.customer.phone,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aUrgent = isUrgentPreempt(a) ? 1 : 0;
        const bUrgent = isUrgentPreempt(b) ? 1 : 0;
        if (aUrgent !== bUrgent) return bUrgent - aUrgent;
        return b.slaElapsedMinutes - a.slaElapsedMinutes;
      });
  }, [
    tickets,
    showArchived,
    branchFilter,
    stageFilter,
    skillFilter,
    onlyOverdue,
    onlySafetyHold,
    onlySlaPaused,
    searchQuery,
  ]);

  const stageCounts = useMemo(() => {
    const counts = new Map<TicketStage, number>();
    for (const st of ALL_STAGES) counts.set(st, 0);
    for (const t of tickets) {
      if (!showArchived && t.archivedAt) continue;
      if (branchFilter !== 'all' && t.branchId !== branchFilter) continue;
      counts.set(t.stage, (counts.get(t.stage) ?? 0) + 1);
    }
    return counts;
  }, [tickets, showArchived, branchFilter]);

  const awaitingApprovalTickets = useMemo(
    () =>
      branchScopedActiveTickets.filter(
        (t) => t.stage === 'awaiting_approval'
      ),
    [branchScopedActiveTickets]
  );

  const overdueCount = useMemo(
    () => branchScopedActiveTickets.filter(isOverdueTicket).length,
    [branchScopedActiveTickets]
  );
  const safetyHoldCount = useMemo(
    () =>
      branchScopedActiveTickets.filter((t) => t.triage.safetyHoldActive)
        .length,
    [branchScopedActiveTickets]
  );
  const slaPausedCount = useMemo(
    () => branchScopedActiveTickets.filter(isSlaAutoPaused).length,
    [branchScopedActiveTickets]
  );

  const techGroups = useMemo(() => {
    const map = new Map<string, RepairTicket[]>();
    for (const ticket of filteredTickets) {
      const label = formatTechName(ticket.assignedTechId);
      const list = map.get(label) ?? [];
      list.push(ticket);
      map.set(label, list);
    }
    return Array.from(map.entries());
  }, [filteredTickets]);

  const selectedTicket =
    tickets.find((t) => t.id === selectedTicketId) ?? tickets[0];
  const drawerTicket = drawerTicketId
    ? tickets.find((t) => t.id === drawerTicketId) ?? null
    : null;

  const visibleKanbanStages = useMemo(
    () =>
      hideClosedLane
        ? ALL_STAGES.filter((st) => st !== 'closed')
        : ALL_STAGES,
    [hideClosedLane]
  );

  const renderTicketBadges = (ticket: RepairTicket) => {
    const paused = isSlaAutoPaused(ticket);
    const overdue = isOverdueTicket(ticket);
    const urgent = isUrgentPreempt(ticket);
    return (
      <div className="flex flex-wrap items-center gap-1">
        {ticket.archivedAt && (
          <Badge variant="neutral">
            <Archive className="h-3 w-3" />
            {isId ? 'Diarsipkan' : 'Archived'}: {ticket.archiveReason}
          </Badge>
        )}
        {ticket.triage.safetyHoldActive && (
          <Badge variant="red">
            <ShieldAlert className="h-3 w-3" />
            Safety Hold
          </Badge>
        )}
        {ticket.triage.lockHoldActive && (
          <Badge variant="amber">
            <AlertTriangle className="h-3 w-3" />
            {isId ? 'Kunci Aktivasi' : 'Activation Lock'}
          </Badge>
        )}
        {paused && (
          <Badge variant="indigo">
            <PauseCircle className="h-3 w-3" />
            {isId ? 'SLA Jeda Otomatis' : 'SLA Auto-Pause'}
          </Badge>
        )}
        {urgent && (
          <Badge variant="red">
            <Zap className="h-3 w-3" />
            {isId ? 'Prioritas Mendesak' : 'Urgent Preempt'}
          </Badge>
        )}
        {overdue && (
          <Badge variant="amber">
            <Clock className="h-3 w-3" />
            {isId ? 'Lewat SLA' : 'Overdue'}
          </Badge>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title={isId ? 'Pusat Operasi & Antrean' : 'Operations Hub & Queue'}
        subtitle={
          isId
            ? 'Pantau alur perbaikan, persetujuan tertunda, dan beban kerja teknisi.'
            : 'Monitor active repairs, SLA timers, pending approvals, and technician capacity.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                policy.workflowEnforcement === 'hard_gates' ? 'indigo' : 'amber'
              }
            >
              {policy.workflowEnforcement === 'hard_gates'
                ? isId
                  ? 'Mode Gerbang Ketat'
                  : 'Hard Gates Mode'
                : isId
                ? 'Mode Kanban Fleksibel'
                : 'Flexible Kanban Mode'}
            </Badge>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ListFilter className="h-3.5 w-3.5" />
                {isId ? 'Daftar' : 'List'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('workload')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'workload'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                {isId ? 'Beban Teknisi' : 'Workload'}
              </button>
            </div>

            <Button
              variant="primary"
              onClick={() => setActiveModule('intake')}
            >
              <Plus className="h-4 w-4" />
              {isId ? 'Penerimaan Baru' : 'New Walk-In'}
            </Button>
          </div>
        }
      />

      {/* Solo-Counter Unified Cockpit (Daylight Indigo surface) */}
      {policy.shopMode === 'solo_counter' && (
        <div data-testid="solo-counter-cockpit">
          <Card className="border-indigo-200 bg-indigo-50/70 p-4 text-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">
                    {isId ? 'Mode Konter Tunggal' : 'Solo-Counter Unified View'}
                  </Badge>
                  <span className="text-xs font-medium text-indigo-800">
                    {isId
                      ? 'Kasir + Teknisi Terpadu'
                      : 'Unified Cashier + Tech Cockpit'}
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">
                  {selectedTicket
                    ? `${selectedTicket.id} — ${selectedTicket.device.brand} ${selectedTicket.device.model} (${selectedTicket.customer.name})`
                    : isId
                    ? 'Pilih tiket aktif'
                    : 'Select an active ticket'}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label={
                    isId
                      ? 'Pilih Tiket Konter Tunggal'
                      : 'Solo Counter Quick Ticket'
                  }
                  value={selectedTicket?.id ?? ''}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                  className="w-auto min-w-[200px]"
                >
                  {branchScopedActiveTickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} · {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                    </option>
                  ))}
                </Select>

                {selectedTicket && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleJump(selectedTicket.id, 'intake')}
                    >
                      {isId ? 'Ke Penerimaan' : 'Jump Intake'}
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => handleJump(selectedTicket.id, 'bench')}
                    >
                      {isId ? 'Ke Meja Teknisi' : 'Jump Bench'}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleJump(selectedTicket.id, 'pos')}
                    >
                      {isId ? 'Ke Kasir' : 'Jump POS'}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {awaitingApprovalTickets.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-indigo-200/80 pt-2.5 text-xs">
                <span className="font-semibold text-amber-800">
                  {isId
                    ? 'Menunggu Persetujuan Pelanggan:'
                    : 'Pending Customer Approvals:'}
                </span>
                {awaitingApprovalTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleJump(t.id, 'pos')}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100/70"
                  >
                    <span className="font-mono">{t.id}</span>
                    <span className="text-slate-600 tabular-nums">
                      (
                      {t.quotation?.options[0]
                        ? formatIdr(t.quotation.options[0].totalIdr)
                        : 'Quote'}
                      )
                    </span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Clickable Branch-Scoped KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label={isId ? 'Total Tiket Aktif' : 'Active Tickets'}
          value={branchScopedActiveTickets.length}
          tone="indigo"
          active={!onlyOverdue && !onlySafetyHold && !onlySlaPaused}
          onClick={() => {
            setOnlyOverdue(false);
            setOnlySafetyHold(false);
            setOnlySlaPaused(false);
            setStageFilter('all');
          }}
          subtext={
            branchFilter === 'all'
              ? isId
                ? 'Semua cabang'
                : 'All branches'
              : branchFilter
          }
        />
        <StatCard
          label={isId ? 'Safety Hold Aktif' : 'Active Safety Holds'}
          value={safetyHoldCount}
          tone="rose"
          active={onlySafetyHold}
          onClick={() => {
            setOnlySafetyHold((v) => !v);
            setOnlyOverdue(false);
            setOnlySlaPaused(false);
          }}
          subtext={isId ? 'Klik untuk filter' : 'Click to filter'}
        />
        <StatCard
          label={isId ? 'SLA Jeda Otomatis' : 'SLA Auto-Paused'}
          value={slaPausedCount}
          tone="neutral"
          active={onlySlaPaused}
          onClick={() => {
            setOnlySlaPaused((v) => !v);
            setOnlyOverdue(false);
            setOnlySafetyHold(false);
          }}
          subtext={isId ? 'Menunggu suku cadang / izin' : 'Waiting customer / parts'}
        />
        <StatCard
          label={isId ? 'Tiket Lewat SLA' : 'Overdue Aging'}
          value={overdueCount}
          tone="amber"
          active={onlyOverdue}
          onClick={() => {
            setOnlyOverdue((v) => !v);
            setOnlySafetyHold(false);
            setOnlySlaPaused(false);
          }}
          subtext={isId ? '>= 2 jam berjalan' : '>= 2h active bench time'}
        />
      </div>

      {/* Pending Approvals Queue Card for Owner, Lead Tech & Superadmin */}
      {pendingApprovalsForRole.length > 0 && (
        <div data-testid="pending-approvals-card">
          <Card className="border-amber-200 bg-amber-50/40 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {isId ? 'Antrean Persetujuan Tertunda' : 'Pending Approvals Queue'}
                </h3>
                <Badge variant="amber">
                  {pendingApprovalsForRole.length}{' '}
                  {isId ? 'tertunda' : 'pending'}
                </Badge>
              </div>
              <span className="text-xs text-slate-600">
                {isId ? 'Peran Aktif:' : 'Active Role:'}{' '}
                <strong className="font-mono">{effectiveRole}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {pendingApprovalsForRole.map((req) => (
                <div
                  key={req.id}
                  data-testid={`approval-item-${req.id}`}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-amber-800">
                        {req.id}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="indigo">
                          {APPROVAL_KIND_LABELS[req.kind]?.[lang] ?? req.kind}
                        </Badge>
                        {req.amountIdr !== undefined && (
                          <Badge variant="neutral" className="tabular-nums">
                            {formatIdr(req.amountIdr)}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-slate-900">
                      {req.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Target: {req.targetId} ·{' '}
                      {isId ? 'Diminta oleh' : 'Requested by'}{' '}
                      {req.requestedByName}
                    </div>
                    <p className="text-xs text-slate-600">{req.notes}</p>
                  </div>

                  <div className="flex justify-end border-t border-slate-100 pt-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setDecidingApproval(req)}
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                      {isId ? 'Tinjau & Putuskan' : 'Review & Decide'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Gate Warning Banner */}
      {gateNotice && (
        <InlineAlert
          tone="danger"
          title={`${gateNotice.ticketId}: ${gateNotice.message}`}
        >
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setGateNotice(null)}
          >
            {isId ? 'Tutup' : 'Dismiss'}
          </Button>
        </InlineAlert>
      )}

      {/* Filter Bar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-3 left-2.5 h-4 w-4 text-slate-400" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isId
                  ? 'Cari ID tiket, IMEI, pelanggan, perangkat…'
                  : 'Search ticket ID, IMEI, customer, device…'
              }
              aria-label={isId ? 'Cari tiket' : 'Search tickets'}
              className="pl-8"
            />
          </div>

          <Select
            aria-label={isId ? 'Filter Cabang' : 'Filter Branch'}
            value={branchFilter}
            onChange={(e) =>
              setBranchFilter(e.target.value as 'all' | BranchId)
            }
            className="w-auto min-w-[140px]"
          >
            <option value="all">{isId ? 'Semua Cabang' : 'All Branches'}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label={isId ? 'Filter Tahap' : 'Filter Stage'}
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as 'all' | TicketStage)
            }
            className="w-auto min-w-[140px]"
          >
            <option value="all">{isId ? 'Semua Tahap' : 'All Stages'}</option>
            {ALL_STAGES.map((st) => (
              <option key={st} value={st}>
                {STAGE_LABELS[st][lang]}
              </option>
            ))}
          </Select>

          <Select
            aria-label={isId ? 'Filter Tingkat Keahlian' : 'Filter Skill Tier'}
            value={skillFilter}
            onChange={(e) =>
              setSkillFilter(e.target.value as 'all' | SkillTier)
            }
            className="w-auto min-w-[120px]"
          >
            <option value="all">{isId ? 'Semua Skill' : 'All Skills'}</option>
            {SKILL_TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {tier}
              </option>
            ))}
          </Select>

          <Button
            size="sm"
            variant={onlyOverdue ? 'primary' : 'secondary'}
            onClick={() => setOnlyOverdue((prev) => !prev)}
          >
            <Filter className="h-3.5 w-3.5" />
            {isId ? 'Hanya Lewat SLA' : 'Overdue Only'}
          </Button>

          {viewMode === 'kanban' && (
            <Button
              size="sm"
              variant={hideClosedLane ? 'primary' : 'secondary'}
              onClick={() => setHideClosedLane((v) => !v)}
            >
              {hideClosedLane
                ? isId
                  ? 'Tampilkan Selesai'
                  : 'Show Closed'
                : isId
                ? 'Sembunyikan Selesai'
                : 'Hide Closed'}
            </Button>
          )}

          <Button
            size="sm"
            variant={showArchived ? 'primary' : 'secondary'}
            onClick={() => setShowArchived((prev) => !prev)}
          >
            {showArchived ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            {isId
              ? `Tampilkan Arsip (${archivedCount})`
              : `Show Archived (${archivedCount})`}
          </Button>
        </div>
      </Card>

      {/* Mobile-first Stage Filter Pill Bar (<md only) */}
      {viewMode === 'kanban' && (
        <div
          data-testid="mobile-stage-pills"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden"
        >
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              stageFilter === 'all'
                ? 'border-indigo-700 bg-indigo-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {isId ? 'Semua' : 'All'} ({branchScopedActiveTickets.length})
          </button>
          {ALL_STAGES.map((st) => {
            const count = stageCounts.get(st) ?? 0;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  stageFilter === st
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {STAGE_LABELS[st][lang]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Main View Content */}
      {filteredTickets.length === 0 ? (
        <EmptyState
          icon={<Search className="h-7 w-7" />}
          title={isId ? 'Tidak ada tiket cocok' : 'No matching tickets'}
          description={
            isId
              ? 'Ubah filter cabang, tahap, tingkat keahlian, atau kata kunci pencarian.'
              : 'Adjust branch, stage, skill tier, or search filters to see tickets.'
          }
        />
      ) : viewMode === 'kanban' ? (
        <div className="flex flex-col gap-3 md:flex-row md:overflow-x-auto md:pb-2">
          {visibleKanbanStages.map((stage) => {
            const columnTickets = filteredTickets.filter(
              (t) => t.stage === stage
            );
            const colVisibilityCls =
              columnTickets.length === 0 ? 'hidden md:flex' : 'flex';
            return (
              <div
                key={stage}
                data-testid={`kanban-col-${stage}`}
                className={`${colVisibilityCls} flex-col rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 md:w-[276px] md:shrink-0`}
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-semibold text-slate-800">
                    {STAGE_LABELS[stage][lang]}
                  </span>
                  <Badge variant="neutral" className="tabular-nums">
                    {columnTickets.length}
                  </Badge>
                </div>

                <div className="space-y-2.5">
                  {columnTickets.map((ticket) => {
                    const isSelected = ticket.id === selectedTicketId;
                    const overdue = isOverdueTicket(ticket);
                    const issueTitle = isId
                      ? ticket.issues[0]?.titleId
                      : ticket.issues[0]?.titleEn;
                    return (
                      <Card
                        key={ticket.id}
                        className={`p-3 transition-colors ${
                          ticket.archivedAt
                            ? 'border-slate-300 bg-slate-100/70 opacity-85'
                            : isSelected
                            ? 'border-indigo-400 bg-indigo-50/30 ring-2 ring-indigo-500'
                            : overdue
                            ? 'border-amber-300 bg-amber-50/30 hover:border-amber-400'
                            : 'hover:border-slate-300'
                        }`}
                      >
                        <div
                          onClick={() => setSelectedTicketId(ticket.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedTicketId(ticket.id);
                            }
                          }}
                          className="cursor-pointer space-y-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-md"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              translate="no"
                              className="font-mono text-xs font-bold text-slate-900"
                            >
                              {ticket.id}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                              {formatSlaDuration(ticket.slaElapsedMinutes)}
                            </span>
                          </div>

                          <div className="text-xs font-semibold text-slate-900">
                            {ticket.device.brand} {ticket.device.model}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ticket.customer.name} ·{' '}
                            {formatTechName(ticket.assignedTechId)}
                          </div>

                          {ticket.issues[0] && (
                            <div className="flex items-center justify-between gap-1.5 text-[11px] text-slate-600">
                              <span className="truncate font-medium">
                                {issueTitle ?? ticket.issues[0].kbId}
                              </span>
                              <Badge variant="indigo">
                                {ticket.issues[0].requiredSkill}
                              </Badge>
                            </div>
                          )}

                          {renderTicketBadges(ticket)}
                        </div>

                        <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2">
                          <select
                            aria-label={`Move stage for ${ticket.id}`}
                            value={ticket.stage}
                            onChange={(e) =>
                              handleStageChange(
                                ticket.id,
                                e.target.value as TicketStage
                              )
                            }
                            className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                          >
                            {ALL_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {STAGE_LABELS[st][lang]}
                              </option>
                            ))}
                          </select>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditSheet(ticket)}
                              aria-label={`Edit ticket ${ticket.id}`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => openReassignSheet(ticket)}
                              aria-label={`Reassign tech for ${ticket.id}`}
                              className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                isLeadOrManager
                                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              {isId ? 'Tugaskan' : 'Reassign'}
                            </button>

                            {!ticket.archivedAt && (
                              <button
                                type="button"
                                onClick={() => setArchivingTicket(ticket)}
                                aria-label={`Archive ticket ${ticket.id}`}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                              >
                                <Archive className="h-3.5 w-3.5" />
                                {isId ? 'Arsip' : 'Archive'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTicketId(ticket.id);
                                setDrawerTicketId(ticket.id);
                              }}
                              aria-label={`Details for ${ticket.id}`}
                              className="ml-auto inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                              {isId ? 'Detail' : 'Details'}
                            </button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'list' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">
                    {isId ? 'Tiket' : 'Ticket'}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {isId ? 'Perangkat & IMEI' : 'Device & IMEI'}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {isId ? 'Pelanggan' : 'Customer'}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {isId ? 'Tahap' : 'Stage'}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {isId ? 'Teknisi' : 'Technician'}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">SLA & Status</th>
                  <th className="px-3 py-2.5 font-semibold">
                    {isId ? 'Aksi' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((ticket) => {
                  const isSelected = ticket.id === selectedTicketId;
                  return (
                    <tr
                      key={ticket.id}
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`cursor-pointer transition-colors ${
                        ticket.archivedAt
                          ? 'bg-slate-100/70 opacity-80'
                          : isSelected
                          ? 'bg-indigo-50/50'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td
                        translate="no"
                        className="px-3 py-2.5 font-mono font-semibold text-slate-900"
                      >
                        {ticket.id}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-800">
                          {ticket.device.brand} {ticket.device.model}
                        </div>
                        <div
                          translate="no"
                          className="font-mono text-[11px] text-slate-500"
                        >
                          {ticket.device.imei1}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {ticket.customer.name}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge stage={ticket.stage} lang={lang} />
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {formatTechName(ticket.assignedTechId)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="mb-1 text-[11px] font-medium text-slate-600 tabular-nums">
                          {formatSlaDuration(ticket.slaElapsedMinutes)}
                        </div>
                        {renderTicketBadges(ticket)}
                      </td>
                      <td
                        className="px-3 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openEditSheet(ticket)}
                          >
                            Edit
                          </Button>
                          <button
                            type="button"
                            onClick={() => openReassignSheet(ticket)}
                            className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              isLeadOrManager
                                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {isId ? 'Tugaskan' : 'Reassign'}
                          </button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedTicketId(ticket.id);
                              setDrawerTicketId(ticket.id);
                            }}
                          >
                            {isId ? 'Detail' : 'Details'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {techGroups.map(([techLabel, techTickets]) => {
            const activeCount = techTickets.filter(
              (t) => t.stage !== 'closed' && !t.archivedAt
            ).length;
            const maxCapacity = 4;
            const utilPct = Math.min(
              100,
              Math.round((activeCount / maxCapacity) * 100)
            );
            return (
              <Card key={techLabel} className="p-4">
                <div className="mb-3 space-y-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {techLabel}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {isId ? 'Kapasitas aktif' : 'Active capacity'}:{' '}
                        {activeCount}/{maxCapacity}
                      </p>
                    </div>
                    <Badge
                      variant={activeCount >= maxCapacity ? 'red' : 'indigo'}
                    >
                      {techTickets.length} {isId ? 'tiket' : 'tickets'}
                    </Badge>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-[width] ${
                        activeCount >= maxCapacity
                          ? 'bg-rose-600'
                          : 'bg-indigo-600'
                      }`}
                      style={{ width: `${utilPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {techTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${
                        ticket.id === selectedTicketId
                          ? 'border-indigo-500 bg-indigo-50/40'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-slate-900">
                          {ticket.id}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {STAGE_LABELS[ticket.stage][lang]} ·{' '}
                          {formatSlaDuration(ticket.slaElapsedMinutes)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-700">
                        {ticket.device.brand} {ticket.device.model} —{' '}
                        {ticket.customer.name}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        {renderTicketBadges(ticket)}
                        <div
                          className="flex flex-wrap items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openReassignSheet(ticket)}
                            className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              isLeadOrManager
                                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {isId ? 'Tugaskan' : 'Reassign'}
                          </button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleJump(ticket.id, 'bench')}
                          >
                            Bench
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleJump(ticket.id, 'qa')}
                          >
                            QA
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* SLIDE-OVER TICKET DETAIL DRAWER */}
      <SlideOverDrawer
        open={Boolean(drawerTicket)}
        onClose={() => setDrawerTicketId(null)}
        title={
          drawerTicket
            ? `${drawerTicket.id} — ${drawerTicket.device.brand} ${drawerTicket.device.model}`
            : ''
        }
        subtitle={
          drawerTicket
            ? `${drawerTicket.customer.name} · ${STAGE_LABELS[drawerTicket.stage][lang]}`
            : undefined
        }
      >
        {drawerTicket && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge stage={drawerTicket.stage} lang={lang} />
              {renderTicketBadges(drawerTicket)}
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-semibold text-slate-900">
                  {drawerTicket.customer.name} ({drawerTicket.customer.phone})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">IMEI:</span>
                <span className="font-mono">{drawerTicket.device.imei1}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Technician:</span>
                <span className="font-semibold">
                  {formatTechName(drawerTicket.assignedTechId)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">SLA Elapsed:</span>
                <span className="tabular-nums font-medium">
                  {formatSlaDuration(drawerTicket.slaElapsedMinutes)}
                </span>
              </div>
            </div>

            {drawerTicket.issues[0] && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {isId
                      ? drawerTicket.issues[0].titleId
                      : drawerTicket.issues[0].titleEn}
                  </span>
                  <Badge variant="neutral" className="font-mono">
                    {drawerTicket.issues[0].kbId}
                  </Badge>
                </div>
                <p className="text-slate-600">
                  {drawerTicket.issues[0].symptomSummary}
                </p>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-slate-200 p-3.5">
              <div className="font-semibold text-slate-900">
                {isId ? 'Prioritas & Ekskalasi' : 'Priority & Queue Controls'}
              </div>
              <Button
                variant={
                  isUrgentPreempt(drawerTicket) ? 'danger' : 'secondary'
                }
                className="w-full"
                onClick={() => toggleUrgentPreempt(drawerTicket)}
              >
                <Zap className="h-3.5 w-3.5" />
                {isUrgentPreempt(drawerTicket)
                  ? isId
                    ? 'Hapus Status Walk-in Mendesak'
                    : 'Clear Urgent Walk-in Priority'
                  : isId
                  ? 'Tandai Walk-in Mendesak'
                  : 'Mark Urgent Walk-in Preempt'}
              </Button>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3.5">
              <div className="font-semibold text-slate-900">
                {isId ? 'Buka di Workspace' : 'Open Ticket in Workspace'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleJump(drawerTicket.id, 'intake')}
                >
                  Intake
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => handleJump(drawerTicket.id, 'bench')}
                >
                  Bench
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleJump(drawerTicket.id, 'qa')}
                >
                  QA
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleJump(drawerTicket.id, 'pos')}
                >
                  POS & Quote
                </Button>
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Edit Ticket FormSheet */}
      <FormSheet
        open={Boolean(editingTicket)}
        onClose={() => setEditingTicket(null)}
        title={
          editingTicket
            ? isId
              ? `Edit Tiket ${editingTicket.id}`
              : `Edit Ticket ${editingTicket.id}`
            : ''
        }
        subtitle={
          editingTicket
            ? `${editingTicket.device.brand} ${editingTicket.device.model} (${editingTicket.device.imei1})`
            : undefined
        }
        onSubmit={handleEditSubmit}
        submitLabel={isId ? 'Simpan Perubahan' : 'Save Changes'}
      >
        <div data-testid="edit-ops-ticket-form" className="space-y-3">
          <FormField
            id="ops-edit-priority"
            label={isId ? 'Prioritas' : 'Priority'}
          >
            <Select
              id="ops-edit-priority"
              value={editPriority}
              onChange={(e) =>
                setEditPriority(e.target.value as RepairTicket['priority'])
              }
            >
              <option value="normal">
                {isId ? 'Standar (Normal)' : 'Standard'}
              </option>
              <option value="urgent_walkin">
                {isId ? 'Walk-in Mendesak' : 'Urgent Walk-in'}
              </option>
              <option value="b2b_sla">
                {isId ? 'Prioritas B2B SLA' : 'B2B SLA Priority'}
              </option>
            </Select>
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField
              id="ops-edit-customer-name"
              label={isId ? 'Nama Pelanggan' : 'Customer Name'}
            >
              <Input
                id="ops-edit-customer-name"
                type="text"
                value={editCustomerName}
                onChange={(e) => setEditCustomerName(e.target.value)}
              />
            </FormField>

            <FormField
              id="ops-edit-customer-phone"
              label={isId ? 'No. HP / WhatsApp' : 'Phone / WhatsApp'}
            >
              <Input
                id="ops-edit-customer-phone"
                type="text"
                value={editCustomerPhone}
                onChange={(e) => setEditCustomerPhone(e.target.value)}
              />
            </FormField>
          </div>

          <FormField
            id="ops-edit-cosmetic-notes"
            label={isId ? 'Catatan Kosmetik' : 'Cosmetic Notes'}
          >
            <Textarea
              id="ops-edit-cosmetic-notes"
              rows={2}
              value={editCosmeticNotes}
              onChange={(e) => setEditCosmeticNotes(e.target.value)}
            />
          </FormField>

          <FormField
            id="ops-edit-symptom-summary"
            label={
              isId ? 'Ringkasan Keluhan Utama' : 'Primary Symptom Summary'
            }
          >
            <Textarea
              id="ops-edit-symptom-summary"
              rows={2}
              value={editSymptomSummary}
              onChange={(e) => setEditSymptomSummary(e.target.value)}
            />
          </FormField>
        </div>
      </FormSheet>

      {/* Reassign Tech / Tier FormSheet */}
      <FormSheet
        open={Boolean(reassigningTicket)}
        onClose={() => setReassigningTicket(null)}
        title={
          reassigningTicket
            ? isId
              ? `Tugaskan Teknisi & Tier — ${reassigningTicket.id}`
              : `Reassign Tech / Tier — ${reassigningTicket.id}`
            : ''
        }
        subtitle={
          reassigningTicket
            ? `${reassigningTicket.device.brand} ${reassigningTicket.device.model} · ${STAGE_LABELS[reassigningTicket.stage][lang]}`
            : undefined
        }
        onSubmit={handleReassignSubmit}
        submitLabel={isId ? 'Terapkan Penugasan' : 'Apply Assignment'}
      >
        <div data-testid="reassign-ticket-form" className="space-y-3">
          <FormField
            id="ops-reassign-tech"
            label={isId ? 'Teknisi Ditugaskan' : 'Assigned Technician'}
          >
            <Select
              id="ops-reassign-tech"
              value={reassignTechId}
              onChange={(e) => setReassignTechId(e.target.value)}
            >
              {techOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id="ops-reassign-tier"
            label={isId ? 'Tingkat Keahlian (Tier)' : 'Required Skill Tier'}
          >
            <Select
              id="ops-reassign-tier"
              value={reassignTier}
              onChange={(e) => setReassignTier(e.target.value as SkillTier)}
            >
              {SKILL_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </FormSheet>

      {/* Archive / Void Ticket ConfirmActionModal */}
      <ConfirmActionModal
        open={Boolean(archivingTicket)}
        onClose={() => setArchivingTicket(null)}
        title={
          archivingTicket
            ? isId
              ? `Arsipkan / Void Tiket ${archivingTicket.id}`
              : `Archive / Void Ticket ${archivingTicket.id}`
            : ''
        }
        description={
          archivingTicket
            ? isId
              ? `Tiket ${archivingTicket.id} (${archivingTicket.device.brand} ${archivingTicket.device.model}) akan ditutup dan disembunyikan dari antrean aktif.`
              : `Ticket ${archivingTicket.id} (${archivingTicket.device.brand} ${archivingTicket.device.model}) will be closed and hidden from active queue.`
            : ''
        }
        confirmLabel={
          isId ? 'Arsipkan / Void Tiket' : 'Archive / Void Ticket'
        }
        requireReason
        reasonLabel={
          isId ? 'Alasan Pembatalan / Arsip' : 'Void / Archive Reason'
        }
        onConfirm={handleArchiveConfirm}
      />

      {/* Pending Approval DecisionModal */}
      <ApprovalDecisionModal
        open={Boolean(decidingApproval)}
        onClose={() => setDecidingApproval(null)}
        title={decidingApproval?.title ?? ''}
        summary={
          decidingApproval
            ? `${decidingApproval.notes} (${
                isId ? 'Diminta oleh' : 'Requested by'
              } ${decidingApproval.requestedByName})`
            : ''
        }
        onDecide={handleApprovalDecide}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'ops',
  order: 1,
  titleEn: 'Operations Hub & Queue',
  titleId: 'Pusat Operasi & Antrean',
  shortTitleEn: 'Ops Hub',
  shortTitleId: 'Operasi',
  iconName: 'Activity',
  Component: OpsModule,
};
