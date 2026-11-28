import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Filter,
  Kanban,
  ListFilter,
  PauseCircle,
  Search,
  ShieldAlert,
  Users,
  Zap,
} from 'lucide-react';
import { Badge, Card, EmptyState, SectionHeader } from '../../components/UiPrimitives';
import { STAGE_LABELS, formatIdr } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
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
  budi: 'Budi (L3)',
  raka: 'Raka (L2)',
  sinta: 'Sinta (L1)',
  hendra: 'Hendra (L4)',
  andi: 'Andi (L2)',
};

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
    tickets,
    branches,
    policy,
    selectedTicketId,
    setSelectedTicketId,
    setActiveModule,
    moveTicketStage,
  } = useShopStore();

  const [viewMode, setViewMode] = useState<OpsViewMode>('kanban');
  const [branchFilter, setBranchFilter] = useState<'all' | BranchId>('all');
  const [stageFilter, setStageFilter] = useState<'all' | TicketStage>('all');
  const [skillFilter, setSkillFilter] = useState<'all' | SkillTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [preemptedIds, setPreemptedIds] = useState<Record<string, boolean>>({});
  const [gateNotice, setGateNotice] = useState<{ ticketId: string; message: string } | null>(null);

  const isId = lang === 'id';

  const isUrgentPreempt = (ticket: RepairTicket): boolean =>
    Boolean(preemptedIds[ticket.id]) || ticket.priority === 'urgent_walkin';

  const toggleUrgentPreempt = (ticketId: string) => {
    setPreemptedIds((prev) => ({
      ...prev,
      [ticketId]: !prev[ticketId],
    }));
  };

  const handleStageChange = (ticketId: string, nextStage: TicketStage) => {
    const res = moveTicketStage(ticketId, nextStage);
    if (!res.ok && res.error) {
      setGateNotice({ ticketId, message: res.error });
    } else {
      setGateNotice(null);
    }
  };

  const handleJump = (ticketId: string, targetModule: ModuleId) => {
    setSelectedTicketId(ticketId);
    setActiveModule(targetModule);
  };

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets
      .filter((ticket) => {
        if (branchFilter !== 'all' && ticket.branchId !== branchFilter) return false;
        if (stageFilter !== 'all' && ticket.stage !== stageFilter) return false;
        if (
          skillFilter !== 'all' &&
          !ticket.issues.some((iss) => iss.requiredSkill === skillFilter)
        ) {
          return false;
        }
        if (onlyOverdue && !isOverdueTicket(ticket)) return false;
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
  }, [tickets, branchFilter, stageFilter, skillFilter, onlyOverdue, searchQuery, preemptedIds]);

  const awaitingApprovalTickets = useMemo(
    () => tickets.filter((t) => t.stage === 'awaiting_approval'),
    [tickets]
  );

  const overdueCount = useMemo(() => tickets.filter(isOverdueTicket).length, [tickets]);
  const safetyHoldCount = useMemo(
    () => tickets.filter((t) => t.triage.safetyHoldActive).length,
    [tickets]
  );
  const slaPausedCount = useMemo(() => tickets.filter(isSlaAutoPaused).length, [tickets]);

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

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? tickets[0];

  const renderTicketBadges = (ticket: RepairTicket) => {
    const paused = isSlaAutoPaused(ticket);
    const overdue = isOverdueTicket(ticket);
    const urgent = isUrgentPreempt(ticket);
    return (
      <div className="flex flex-wrap items-center gap-1">
        {ticket.triage.safetyHoldActive && (
          <Badge variant="red">
            <ShieldAlert className="h-3 w-3" />
            {isId ? 'Safety Hold' : 'Safety Hold'}
          </Badge>
        )}
        {ticket.triage.lockHoldActive && (
          <Badge variant="amber">
            <AlertTriangle className="h-3 w-3" />
            LOCK_HOLD
          </Badge>
        )}
        {paused && (
          <Badge variant="purple">
            <PauseCircle className="h-3 w-3" />
            {isId ? 'SLA Jeda Otomatis' : 'SLA Auto-Pause'}
          </Badge>
        )}
        {urgent && (
          <Badge variant="red">
            <Zap className="h-3 w-3" />
            {isId ? 'Urgent Preempt' : 'Urgent Preempt'}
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
            ? 'Kanban siklus hidup, antrean SLA, preemption walk-in mendesak, dan beban kerja teknisi.'
            : 'Lifecycle Kanban, SLA auto-pause queue, urgent walk-in preemption, and technician workload.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={policy.workflowEnforcement === 'hard_gates' ? 'blue' : 'amber'}>
              {policy.workflowEnforcement === 'hard_gates'
                ? isId
                  ? 'Mode Gerbang Ketat'
                  : 'Hard Gates Mode'
                : isId
                  ? 'Mode Kanban Fleksibel'
                  : 'Flexible Kanban Mode'}
            </Badge>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'kanban'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'list'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <ListFilter className="h-3.5 w-3.5" />
                {isId ? 'Daftar' : 'List'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('workload')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'workload'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                {isId ? 'Beban Teknisi' : 'Workload'}
              </button>
            </div>
          </div>
        }
      />

      {/* Solo-Counter Unified Cockpit */}
      {policy.shopMode === 'solo_counter' && (
        <div data-testid="solo-counter-cockpit">
          <Card className="border-blue-300 bg-gradient-to-r from-slate-900 to-blue-950 p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="blue">
                  {isId ? 'Mode Konter Tunggal' : 'Solo-Counter Unified View'}
                </Badge>
                <span className="text-xs text-blue-200">
                  {isId ? 'Kasir + Teknisi Terpadu' : 'Unified Cashier + Tech Cockpit'}
                </span>
              </div>
              <h3 className="mt-1 text-sm font-semibold">
                {selectedTicket
                  ? `${selectedTicket.id} — ${selectedTicket.device.brand} ${selectedTicket.device.model} (${selectedTicket.customer.name})`
                  : isId
                    ? 'Pilih tiket aktif'
                    : 'Select an active ticket'}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={isId ? 'Pilih Tiket Konter Tunggal' : 'Solo Counter Quick Ticket'}
                value={selectedTicket?.id ?? ''}
                onChange={(e) => setSelectedTicketId(e.target.value)}
                className="rounded-md border border-blue-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                {tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                  </option>
                ))}
              </select>

              {selectedTicket && (
                <>
                  <button
                    type="button"
                    onClick={() => handleJump(selectedTicket.id, 'intake')}
                    className="rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    {isId ? 'Ke Intake' : 'Jump Intake'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJump(selectedTicket.id, 'bench')}
                    className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    {isId ? 'Ke Bench' : 'Jump Bench'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJump(selectedTicket.id, 'pos')}
                    className="rounded-md bg-amber-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-500"
                  >
                    {isId ? 'Ke POS' : 'Jump POS'}
                  </button>
                </>
              )}
            </div>
          </div>

          {awaitingApprovalTickets.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-blue-800/70 pt-2.5 text-xs">
              <span className="font-medium text-amber-300">
                {isId ? 'Menunggu Persetujuan Pelanggan:' : 'Pending Customer Approvals:'}
              </span>
              {awaitingApprovalTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleJump(t.id, 'pos')}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20"
                >
                  <span>{t.id}</span>
                  <span className="text-blue-200">
                    ({t.quotation?.options[0] ? formatIdr(t.quotation.options[0].totalIdr) : 'Quote'})
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
          </Card>
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-3">
          <div className="text-xs text-slate-500">{isId ? 'Total Tiket' : 'Total Tickets'}</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{tickets.length}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-slate-500">{isId ? 'Safety Hold Aktif' : 'Active Safety Holds'}</div>
          <div className="mt-1 text-xl font-bold text-red-600">{safetyHoldCount}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-slate-500">{isId ? 'SLA Jeda Otomatis' : 'SLA Auto-Paused'}</div>
          <div className="mt-1 text-xl font-bold text-purple-700">{slaPausedCount}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-slate-500">{isId ? 'Tiket Lewat SLA' : 'Overdue Aging'}</div>
          <div className="mt-1 text-xl font-bold text-amber-600">{overdueCount}</div>
        </Card>
      </div>

      {/* Gate Warning Banner */}
      {gateNotice && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <span className="font-semibold">{gateNotice.ticketId}:</span> {gateNotice.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGateNotice(null)}
            className="text-xs font-medium text-red-700 underline"
          >
            {isId ? 'Tutup' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isId
                  ? 'Cari ID tiket, IMEI, pelanggan, perangkat...'
                  : 'Search ticket ID, IMEI, customer, device...'
              }
              aria-label={isId ? 'Cari tiket' : 'Search tickets'}
              className="w-full rounded-md border border-slate-200 py-1.5 pr-3 pl-8 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            aria-label={isId ? 'Filter Cabang' : 'Filter Branch'}
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value as 'all' | BranchId)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">{isId ? 'Semua Cabang' : 'All Branches'}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label={isId ? 'Filter Tahap' : 'Filter Stage'}
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | TicketStage)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">{isId ? 'Semua Tahap' : 'All Stages'}</option>
            {ALL_STAGES.map((st) => (
              <option key={st} value={st}>
                {STAGE_LABELS[st][lang]}
              </option>
            ))}
          </select>

          <select
            aria-label={isId ? 'Filter Tingkat Keahlian' : 'Filter Skill Tier'}
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value as 'all' | SkillTier)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">{isId ? 'Semua Skill' : 'All Skills'}</option>
            {SKILL_TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {tier}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyOverdue((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
              onlyOverdue
                ? 'border-amber-400 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            {isId ? 'Hanya Lewat SLA' : 'Overdue Only'}
          </button>
        </div>
      </Card>

      {/* Main View Content */}
      {filteredTickets.length === 0 ? (
        <EmptyState
          icon={<Search className="h-8 w-8" />}
          title={isId ? 'Tidak ada tiket cocok' : 'No matching tickets'}
          description={
            isId
              ? 'Ubah filter cabang, tahap, tingkat keahlian, atau kata kunci pencarian.'
              : 'Adjust branch, stage, skill tier, or search filters to see tickets.'
          }
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {ALL_STAGES.map((stage) => {
            const columnTickets = filteredTickets.filter((t) => t.stage === stage);
            return (
              <div
                key={stage}
                data-testid={`kanban-col-${stage}`}
                className="flex flex-col rounded-lg border border-slate-200 bg-slate-50/80 p-2.5"
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-semibold text-slate-800">
                    {STAGE_LABELS[stage][lang]}
                  </span>
                  <Badge variant="neutral">{columnTickets.length}</Badge>
                </div>

                <div className="space-y-2">
                  {columnTickets.map((ticket) => {
                    const isSelected = ticket.id === selectedTicketId;
                    const urgent = isUrgentPreempt(ticket);
                    const overdue = isOverdueTicket(ticket);
                    return (
                      <Card
                        key={ticket.id}
                        className={`cursor-pointer p-2.5 transition ${
                          isSelected
                            ? 'ring-2 ring-blue-500 bg-blue-50/30'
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
                          className="space-y-1.5 text-left"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {ticket.id}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {formatSlaDuration(ticket.slaElapsedMinutes)}
                            </span>
                          </div>

                          <div className="text-xs font-semibold text-slate-800">
                            {ticket.device.brand} {ticket.device.model}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ticket.customer.name} · {formatTechName(ticket.assignedTechId)}
                          </div>

                          {ticket.issues[0] && (
                            <div className="flex items-center justify-between text-[11px] text-slate-600">
                              <span className="truncate">{ticket.issues[0].kbId}</span>
                              <Badge variant="blue">{ticket.issues[0].requiredSkill}</Badge>
                            </div>
                          )}

                          {renderTicketBadges(ticket)}
                        </div>

                        <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                          <select
                            aria-label={`Move stage for ${ticket.id}`}
                            value={ticket.stage}
                            onChange={(e) =>
                              handleStageChange(ticket.id, e.target.value as TicketStage)
                            }
                            className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                          >
                            {ALL_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {STAGE_LABELS[st][lang]}
                              </option>
                            ))}
                          </select>

                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => toggleUrgentPreempt(ticket.id)}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                                urgent
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {urgent
                                ? isId
                                  ? 'Batalkan Preempt'
                                  : 'Preempted'
                                : isId
                                  ? 'Tandai Urgent Preempt'
                                  : 'Mark Urgent Walk-in Preempt'}
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleJump(ticket.id, 'bench')}
                                className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 hover:bg-blue-100"
                              >
                                Bench
                              </button>
                              <button
                                type="button"
                                onClick={() => handleJump(ticket.id, 'pos')}
                                className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                POS
                              </button>
                              <button
                                type="button"
                                onClick={() => handleJump(ticket.id, 'qa')}
                                className="rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-medium text-purple-700 hover:bg-purple-100"
                              >
                                QA
                              </button>
                            </div>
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
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">{isId ? 'Tiket' : 'Ticket'}</th>
                <th className="px-3 py-2.5 font-semibold">{isId ? 'Perangkat & IMEI' : 'Device & IMEI'}</th>
                <th className="px-3 py-2.5 font-semibold">{isId ? 'Pelanggan' : 'Customer'}</th>
                <th className="px-3 py-2.5 font-semibold">{isId ? 'Tahap' : 'Stage'}</th>
                <th className="px-3 py-2.5 font-semibold">{isId ? 'Teknisi' : 'Technician'}</th>
                <th className="px-3 py-2.5 font-semibold">SLA & Status</th>
                <th className="px-3 py-2.5 font-semibold">{isId ? 'Aksi' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTickets.map((ticket) => {
                const isSelected = ticket.id === selectedTicketId;
                return (
                  <tr
                    key={ticket.id}
                    onClick={() => setSelectedTicketId(ticket.id)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                      {ticket.id}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800">
                        {ticket.device.brand} {ticket.device.model}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {ticket.device.imei1}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{ticket.customer.name}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant="neutral">{STAGE_LABELS[ticket.stage][lang]}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {formatTechName(ticket.assignedTechId)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="mb-1 text-[11px] font-medium text-slate-600">
                        {formatSlaDuration(ticket.slaElapsedMinutes)}
                      </div>
                      {renderTicketBadges(ticket)}
                    </td>
                    <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleJump(ticket.id, 'intake')}
                          className="rounded bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                        >
                          Intake
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJump(ticket.id, 'bench')}
                          className="rounded bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                        >
                          Bench
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJump(ticket.id, 'pos')}
                          className="rounded bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          POS
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJump(ticket.id, 'qa')}
                          className="rounded bg-purple-50 px-2 py-1 text-[11px] font-medium text-purple-700 hover:bg-purple-100"
                        >
                          QA
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {techGroups.map(([techLabel, techTickets]) => {
            const activeCount = techTickets.filter((t) => t.stage !== 'closed').length;
            const maxCapacity = 4;
            return (
              <Card key={techLabel} className="p-4">
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{techLabel}</h3>
                    <p className="text-xs text-slate-500">
                      {isId ? 'Kapasitas aktif' : 'Active capacity'}: {activeCount}/{maxCapacity}
                    </p>
                  </div>
                  <Badge variant={activeCount >= maxCapacity ? 'red' : 'blue'}>
                    {techTickets.length} {isId ? 'tiket' : 'tickets'}
                  </Badge>
                </div>

                <div className="space-y-2">
                  {techTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`cursor-pointer rounded-md border p-2.5 transition ${
                        ticket.id === selectedTicketId
                          ? 'border-blue-500 bg-blue-50/40'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-slate-900">{ticket.id}</span>
                        <span className="text-slate-500">
                          {STAGE_LABELS[ticket.stage][lang]} ·{' '}
                          {formatSlaDuration(ticket.slaElapsedMinutes)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-700">
                        {ticket.device.brand} {ticket.device.model} — {ticket.customer.name}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        {renderTicketBadges(ticket)}
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleJump(ticket.id, 'bench')}
                            className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                          >
                            Bench
                          </button>
                          <button
                            type="button"
                            onClick={() => handleJump(ticket.id, 'qa')}
                            className="rounded bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-700 hover:bg-purple-100"
                          >
                            QA
                          </button>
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
