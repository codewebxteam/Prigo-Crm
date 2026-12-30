import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Search,
  Shield,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { CategoryBreakdownCard } from '../common/CategoryBreakdownCard';
import { Pagination, REPORT_PAGE_SIZE } from '../common/Pagination';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  LEAD_STATUSES,
  STATUS_BADGE_STYLES,
  formatFollowUpLabel,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthKey,
  getMonthKeyFromDate,
  getPreviousMonthKey,
  isFollowUpToday,
} from '../../lib/crmUtils';
import type {
  Lead,
  LeadCategory,
  LeadStatus,
  ManagerProfile,
  TeamMember,
} from '../../types/crm';

export type AdminOutcomeFilter =
  | 'All'
  | 'Converted'
  | 'In Progress'
  | 'Not Interested'
  | 'Today Follow-ups';

interface AdminReportsPageProps {
  leads: Lead[];
  managers: ManagerProfile[];
  telecallers: TeamMember[];
  initialOutcome?: AdminOutcomeFilter;
  onOpenLeadChat: (leadId: string) => void;
  onReassignLead: (lead: Lead) => void;
  onViewManager: (manager: ManagerProfile) => void;
  onViewTelecaller: (member: TeamMember) => void;
}

const STATUS_BAR_COLORS: Record<LeadStatus, string> = {
  New: 'bg-sky-500',
  Contacted: 'bg-indigo-500',
  Interested: 'bg-amber-500',
  'Follow-up': 'bg-purple-500',
  Converted: 'bg-[#25D366]',
  'Not Interested': 'bg-rose-500',
};

function summarize(items: Lead[]) {
  const total = items.length;
  const converted = items.filter((l) => l.status === 'Converted').length;
  const lost = items.filter((l) => l.status === 'Not Interested').length;
  const inProgress = total - converted - lost;
  const convRate = total > 0 ? Math.round((converted / total) * 100) : 0;
  const todayFollowUps = items.filter((l) => isFollowUpToday(l.nextFollowUp)).length;
  return { total, converted, lost, inProgress, convRate, todayFollowUps };
}

function monthsSinceJoined(joinedAt: string): number {
  const parsed = new Date(`1 ${joinedAt}`);
  if (Number.isNaN(parsed.getTime())) return 1;
  const now = new Date();
  const diff =
    (now.getFullYear() - parsed.getFullYear()) * 12 +
    (now.getMonth() - parsed.getMonth()) +
    1;
  return Math.max(1, diff);
}

function csvCell(v: string | number): string {
  return `"${String(v).replace(/"/g, '""')}"`;
}

export function AdminReportsPage({
  leads,
  managers,
  telecallers,
  initialOutcome = 'All',
  onOpenLeadChat,
  onReassignLead,
  onViewManager,
  onViewTelecaller,
}: AdminReportsPageProps) {
  const currentMonthKey = getCurrentMonthKey();
  const prevMonthKey = getPreviousMonthKey();
  const currentMonthShort = formatMonthLabel(currentMonthKey).split(' ')[0];
  const prevMonthShort = formatMonthLabel(prevMonthKey).split(' ')[0];

  const [period, setPeriod] = useState<string>('this_month');
  const [managerFilter, setManagerFilter] = useState<string>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | LeadCategory>('All');
  const [outcomeFilter, setOutcomeFilter] = useState<AdminOutcomeFilter>(initialOutcome);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const reportListRef = useRef<HTMLElement | null>(null);

  const handleKpiClick = (filter: AdminOutcomeFilter) => {
    setOutcomeFilter(filter);
    setSearchQuery('');
    setExpandedLeadId(null);
    setPage(1);
    requestAnimationFrame(() => {
      reportListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey, prevMonthKey]);
    for (const l of leads) set.add(getMonthKeyFromDate(l.createdAt));
    return [...set].sort().reverse();
  }, [leads, currentMonthKey, prevMonthKey]);

  const ownerManagerMap = useMemo(() => {
    const m = new Map<string, string | null>();
    for (const t of telecallers) m.set(t.id, t.managerId);
    return m;
  }, [telecallers]);

  const baseScopedLeads = useMemo(() => {
    return leads.filter((l) => {
      if (ownerFilter !== 'all' && l.assignedToId !== ownerFilter) return false;
      if (managerFilter !== 'all') {
        const mgId = ownerManagerMap.get(l.assignedToId) ?? null;
        if (managerFilter === 'unassigned') return mgId === null;
        return mgId === managerFilter;
      }
      return true;
    });
  }, [leads, ownerFilter, managerFilter, ownerManagerMap]);

  const scopedLeads = useMemo(
    () =>
      categoryFilter === 'All'
        ? baseScopedLeads
        : baseScopedLeads.filter((l) => l.category === categoryFilter),
    [baseScopedLeads, categoryFilter]
  );

  const categoryPeriodLeads = useMemo(() => {
    if (period === 'this_month')
      return baseScopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === currentMonthKey);
    if (period === 'last_month')
      return baseScopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === prevMonthKey);
    if (period === 'all') return baseScopedLeads;
    return baseScopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === period);
  }, [period, baseScopedLeads, currentMonthKey, prevMonthKey]);

  const thisMonthLeads = useMemo(
    () => scopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === currentMonthKey),
    [scopedLeads, currentMonthKey]
  );
  const lastMonthLeads = useMemo(
    () => scopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === prevMonthKey),
    [scopedLeads, prevMonthKey]
  );

  const thisStats = useMemo(() => summarize(thisMonthLeads), [thisMonthLeads]);
  const lastStats = useMemo(() => summarize(lastMonthLeads), [lastMonthLeads]);

  const periodLeads = useMemo(() => {
    if (period === 'this_month') return thisMonthLeads;
    if (period === 'last_month') return lastMonthLeads;
    if (period === 'all') return scopedLeads;
    return scopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === period);
  }, [period, scopedLeads, thisMonthLeads, lastMonthLeads]);

  const periodLabel = useMemo(() => {
    if (period === 'this_month') return formatMonthLabel(currentMonthKey);
    if (period === 'last_month') return formatMonthLabel(prevMonthKey);
    if (period === 'all') return 'All Time';
    return formatMonthLabel(period);
  }, [period, currentMonthKey, prevMonthKey]);

  const stats = useMemo(() => summarize(periodLeads), [periodLeads]);

  const periodAllLeads = useMemo(() => {
    if (period === 'this_month')
      return leads.filter((l) => getMonthKeyFromDate(l.createdAt) === currentMonthKey);
    if (period === 'last_month')
      return leads.filter((l) => getMonthKeyFromDate(l.createdAt) === prevMonthKey);
    if (period === 'all') return leads;
    return leads.filter((l) => getMonthKeyFromDate(l.createdAt) === period);
  }, [leads, period, currentMonthKey, prevMonthKey]);

  const managerBreakdown = useMemo(
    () =>
      managers.map((mg) => {
        const members = telecallers.filter((t) => t.managerId === mg.id);
        const ids = new Set(members.map((t) => t.id));
        const mLeads = periodAllLeads.filter((l) => ids.has(l.assignedToId));
        const converted = mLeads.filter((l) => l.status === 'Converted').length;
        const rate = mLeads.length > 0 ? Math.round((converted / mLeads.length) * 100) : 0;
        return { manager: mg, teamSize: members.length, total: mLeads.length, converted, rate };
      }),
    [managers, telecallers, periodAllLeads]
  );

  const telecallerBreakdown = useMemo(
    () =>
      telecallers
        .filter((t) =>
          managerFilter === 'all'
            ? true
            : managerFilter === 'unassigned'
              ? t.managerId === null
              : t.managerId === managerFilter
        )
        .map((t) => {
          const tLeads = periodAllLeads.filter((l) => l.assignedToId === t.id);
          const converted = tLeads.filter((l) => l.status === 'Converted').length;
          const target =
            period === 'all'
              ? Math.max(1, t.targetMonthly * monthsSinceJoined(t.joinedAt))
              : Math.max(1, t.targetMonthly);
          const targetPct = Math.round((converted / target) * 100);
          return { member: t, total: tLeads.length, converted, target, targetPct };
        }),
    [telecallers, managerFilter, periodAllLeads, period]
  );

  const statusBreakdown = useMemo(
    () =>
      LEAD_STATUSES.map((status) => {
        const count = periodLeads.filter((l) => l.status === status).length;
        const percent = periodLeads.length > 0 ? Math.round((count / periodLeads.length) * 100) : 0;
        return { status, count, percent };
      }),
    [periodLeads]
  );

  const filteredReportLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodLeads.filter((l) => {
      const matchesOutcome =
        outcomeFilter === 'All' ||
        (outcomeFilter === 'Converted' && l.status === 'Converted') ||
        (outcomeFilter === 'Not Interested' && l.status === 'Not Interested') ||
        (outcomeFilter === 'In Progress' &&
          l.status !== 'Converted' &&
          l.status !== 'Not Interested') ||
        (outcomeFilter === 'Today Follow-ups' && isFollowUpToday(l.nextFollowUp));
      const matchesSearch =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.assignedToName.toLowerCase().includes(q) ||
        (l.city?.toLowerCase().includes(q) ?? false);
      return matchesOutcome && matchesSearch;
    });
  }, [periodLeads, outcomeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredReportLeads.length / REPORT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedReportLeads = useMemo(
    () =>
      filteredReportLeads.slice(
        (safePage - 1) * REPORT_PAGE_SIZE,
        safePage * REPORT_PAGE_SIZE
      ),
    [filteredReportLeads, safePage]
  );

  const handleExportCsv = () => {
    const headers = [
      'Lead Name',
      'Phone',
      'City',
      'Category',
      'Assigned Telecaller',
      'Source',
      'Received Date',
      'Status',
      'Converted Date',
      'Lost Reason',
      'Follow-up',
      'Timeline Events',
    ];
    const rows = filteredReportLeads.map((l) =>
      [
        l.name,
        l.phone,
        l.city ?? '',
        l.category ?? '',
        l.assignedToName,
        l.source,
        l.createdAt,
        l.status,
        l.convertedAt ?? '',
        l.lostReason ?? '',
        formatFollowUpLabel(l.nextFollowUp),
        l.timeline.length,
      ]
        .map(csvCell)
        .join(',')
    );
    const csv = [headers.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prigo-company-report-${periodLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const leadDelta = thisStats.total - lastStats.total;
  const convDelta = thisStats.converted - lastStats.converted;
  const rateDelta = thisStats.convRate - lastStats.convRate;

  const selectValue =
    period === 'this_month'
      ? currentMonthKey
      : period === 'last_month'
        ? prevMonthKey
        : period;

  const outcomeOptions: AdminOutcomeFilter[] = [
    'All',
    'Converted',
    'In Progress',
    'Not Interested',
    'Today Follow-ups',
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <div className="flex items-center justify-between gap-3 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold text-[#111b21]">
            Company Reports
          </h1>
          <p className="truncate text-[11px] text-[#667781]">{periodLabel}</p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredReportLeads.length === 0}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-3 text-xs font-bold text-[#075E54] hover:brightness-95 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export CSV</span>
          <span className="sm:hidden">CSV</span>
        </button>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-6xl space-y-3.5 sm:space-y-5">
          {/* Period + Manager + Telecaller Filters */}
          <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#e9edef] bg-white px-3 py-2.5 shadow-2xs">
            <div className="hidden flex-wrap gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => setPeriod('this_month')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  period === 'this_month'
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f]'
                }`}
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => setPeriod('last_month')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  period === 'last_month'
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f]'
                }`}
              >
                Last Month
              </button>
              <button
                type="button"
                onClick={() => setPeriod('all')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  period === 'all'
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f]'
                }`}
              >
                All Time
              </button>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <Calendar className="h-4 w-4 shrink-0 text-[#008069]" />
              <select
                aria-label="Select period"
                value={selectValue}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === currentMonthKey) setPeriod('this_month');
                  else if (v === prevMonthKey) setPeriod('last_month');
                  else setPeriod(v);
                }}
                className="min-w-0 flex-1 rounded-xl border border-[#e9edef] bg-[#f8fafb] px-2.5 py-1.5 text-xs font-semibold text-[#111b21] sm:flex-initial"
              >
                <option value="all">All Time</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by manager"
                value={managerFilter}
                onChange={(e) => {
                  setManagerFilter(e.target.value);
                  setOwnerFilter('all');
                }}
                className="rounded-xl border border-[#e9edef] bg-[#f8fafb] px-2.5 py-1.5 text-xs font-semibold text-[#111b21]"
              >
                <option value="all">All Mgrs</option>
                <option value="unassigned">Unassigned</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name.split(' ')[0]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by telecaller"
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                className="rounded-xl border border-[#e9edef] bg-[#f8fafb] px-2.5 py-1.5 text-xs font-semibold text-[#111b21]"
              >
                <option value="all">All Team</option>
                {telecallers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name.split(' ')[0]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as 'All' | LeadCategory);
                  setPage(1);
                }}
                className="rounded-xl border border-[#e9edef] bg-[#f8fafb] px-2.5 py-1.5 text-xs font-semibold text-[#111b21]"
              >
                <option value="All">All Categories</option>
                {LEAD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* 3-Col Monthly Snapshot */}
          <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#075E54] via-[#008069] to-[#008f75] p-4 text-white shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-white/90 sm:text-sm sm:normal-case sm:tracking-normal sm:font-bold">
                {currentMonthShort} vs {prevMonthShort}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-[#25D366]" />
                Live
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/15 rounded-xl bg-white/10 py-3">
              <div className="px-2.5 text-center sm:px-4 sm:text-left">
                <p className="text-[10px] text-white/75 sm:text-[11px]">Leads</p>
                <div className="mt-1 flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-2xl font-bold tabular-nums leading-none">
                    {thisStats.total}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#25D366]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9fdd3]">
                    {leadDelta >= 0 ? (
                      <TrendingUp className="h-2.5 w-2.5" />
                    ) : (
                      <TrendingDown className="h-2.5 w-2.5" />
                    )}
                    {leadDelta >= 0 ? `+${leadDelta}` : leadDelta}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-white/65">
                  {prevMonthShort}: {lastStats.total}
                </p>
              </div>

              <div className="px-2.5 text-center sm:px-4 sm:text-left">
                <p className="text-[10px] text-white/75 sm:text-[11px]">Converted</p>
                <div className="mt-1 flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-2xl font-bold tabular-nums leading-none">
                    {thisStats.converted}
                  </span>
                  <span className="rounded-full bg-[#25D366]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9fdd3]">
                    {convDelta >= 0 ? `+${convDelta}` : convDelta}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-white/65">
                  {prevMonthShort}: {lastStats.converted}
                </p>
              </div>

              <div className="px-2.5 text-center sm:px-4 sm:text-left">
                <p className="text-[10px] text-white/75 sm:text-[11px]">Conv. Rate</p>
                <div className="mt-1 flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-2xl font-bold tabular-nums leading-none">
                    {thisStats.convRate}%
                  </span>
                  <span className="rounded-full bg-[#25D366]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9fdd3]">
                    {rateDelta >= 0 ? `+${rateDelta}%` : `${rateDelta}%`}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-white/65">
                  {prevMonthShort}: {lastStats.convRate}%
                </p>
              </div>
            </div>
          </section>

          {/* 4 Clickable KPIs */}
          <section className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => handleKpiClick('All')}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'All'
                  ? 'border-sky-500 ring-2 ring-sky-500/20'
                  : 'border-[#e9edef] shadow-2xs hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  Leads Received
                </span>
                <Users className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#111b21]">
                {stats.total}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] text-[#667781]">
                <span>{periodLabel}</span>
                <span className="font-semibold text-sky-600">View →</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiClick('Converted')}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'Converted'
                  ? 'border-[#008069] ring-2 ring-[#008069]/20'
                  : 'border-[#e9edef] shadow-2xs hover:border-[#00a884]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  Converted
                </span>
                <CheckCircle2 className="h-4 w-4 text-[#008069]" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#008069]">
                {stats.converted}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] font-semibold text-[#008069]">
                <span>{stats.convRate}% Rate</span>
                <span>View →</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiClick('In Progress')}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'In Progress'
                  ? 'border-purple-500 ring-2 ring-purple-500/20'
                  : 'border-[#e9edef] shadow-2xs hover:border-purple-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  In Progress
                </span>
                <Clock className="h-4 w-4 text-purple-600" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#111b21]">
                {stats.inProgress}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] font-medium text-purple-700">
                <span>{stats.todayFollowUps} today</span>
                <span className="font-semibold">View →</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiClick('Not Interested')}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'Not Interested'
                  ? 'border-rose-500 ring-2 ring-rose-500/20'
                  : 'border-[#e9edef] shadow-2xs hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  Not Interested
                </span>
                <XCircle className="h-4 w-4 text-rose-500" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-600">
                {stats.lost}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] text-[#667781]">
                <span>{periodLabel}</span>
                <span className="font-semibold text-rose-600">View →</span>
              </p>
            </button>
          </section>

          <CategoryBreakdownCard
            leads={categoryPeriodLeads}
            selectedCategory={categoryFilter}
            onSelectCategory={(cat) => {
              setCategoryFilter(cat);
              setPage(1);
            }}
          />

          {/* Manager Comparison + Status Breakdown */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
              <h3 className="mb-3.5 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                <Shield className="h-4 w-4 text-[#008069]" />
                Manager Comparison
              </h3>
              <div className="space-y-2.5">
                {managerBreakdown.map(({ manager, teamSize, total, converted, rate }) => (
                  <div
                    key={manager.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#111b21]">
                        {manager.name}
                        <span className="ml-1.5 text-[10px] font-medium text-[#667781]">
                          {teamSize} team
                        </span>
                      </p>
                      <p className="text-[11px] tabular-nums text-[#667781]">
                        {total} leads • {converted} conv.
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewManager(manager)}
                        className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#111b21] hover:bg-[#e7fce3] hover:text-[#008069]"
                      >
                        Profile
                      </button>
                      <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-[#008069]">
                        {rate}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
              <h3 className="mb-3.5 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                <BarChart3 className="h-4 w-4 text-[#008069]" />
                Status Breakdown
              </h3>
              <div className="space-y-2.5">
                {statusBreakdown.map(({ status, count, percent }) => (
                  <div key={status}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111b21]">{status}</span>
                      <span className="tabular-nums text-[#667781]">
                        <strong className="text-[#111b21]">{count}</strong> • {percent}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#f0f2f5]">
                      <div
                        className={`h-full rounded-full ${STATUS_BAR_COLORS[status]}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* All Telecallers Target Performance */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
            <h3 className="mb-3.5 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Target className="h-4 w-4 text-[#008069]" />
              Telecaller Performance ({periodLabel})
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {telecallerBreakdown.map(({ member, total, converted, target, targetPct }) => (
                <div
                  key={member.id}
                  className="flex flex-col gap-2 rounded-xl bg-[#f8fafb] p-3 ring-1 ring-[#e9edef]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#111b21]">
                        {member.name}
                      </p>
                      <p className="text-[11px] tabular-nums text-[#667781]">
                        {total} leads • {converted}/{target} target
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewTelecaller(member)}
                      className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#008069] ring-1 ring-[#e9edef] hover:bg-[#e7fce3]"
                    >
                      Profile
                    </button>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e9edef]">
                    <div
                      className={`h-full rounded-full ${
                        targetPct >= 100 ? 'bg-[#25D366]' : 'bg-[#008069]'
                      }`}
                      style={{ width: `${Math.min(100, targetPct)}%` }}
                    />
                  </div>
                  <p className="text-right text-[10px] font-bold tabular-nums text-[#008069]">
                    {targetPct}%
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Lead-by-Lead Audit List */}
          <section
            ref={reportListRef}
            className="scroll-mt-4 overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs"
          >
            <div className="space-y-3 border-b border-[#e9edef] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#111b21]">
                  <span>
                    {outcomeFilter === 'All'
                      ? `All Leads (${filteredReportLeads.length})`
                      : `${outcomeFilter} (${filteredReportLeads.length})`}
                  </span>
                  {outcomeFilter !== 'All' && (
                    <button
                      type="button"
                      onClick={() => setOutcomeFilter('All')}
                      className="rounded-full bg-[#f0f2f5] px-2 py-0.5 text-[10px] font-semibold text-[#54656f]"
                    >
                      Show All
                    </button>
                  )}
                </h3>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667781]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search lead, phone, owner..."
                    className="w-full rounded-full bg-[#f0f2f5] py-1.5 pl-9 pr-3 text-xs text-[#111b21] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                {outcomeOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setOutcomeFilter(opt)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                      outcomeFilter === opt
                        ? 'bg-[#008069] text-white'
                        : 'bg-[#f0f2f5] text-[#54656f]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {filteredReportLeads.length === 0 ? (
              <div className="px-6 py-12 text-center text-xs text-[#667781]">
                No leads found.
              </div>
            ) : (
              <>
              <div className="divide-y divide-[#f0f2f5]">
                {paginatedReportLeads.map((lead) => {
                  const isExpanded = expandedLeadId === lead.id;
                  const dueToday = isFollowUpToday(lead.nextFollowUp);

                  return (
                    <div key={lead.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                        className="flex w-full flex-col gap-2 px-3.5 py-3 text-left hover:bg-[#f5f6f6] lg:grid lg:grid-cols-12 lg:items-center lg:gap-2 lg:px-4"
                      >
                        <div className="flex items-start justify-between gap-2 lg:col-span-3">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate text-[13px] font-bold text-[#111b21]">
                              <span className="truncate">{lead.name}</span>
                              {lead.category && (
                                <span
                                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ring-1 ring-inset ${
                                    CATEGORY_BADGE_STYLES[lead.category]
                                  }`}
                                >
                                  {lead.category}
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-[#667781]">
                              {lead.phone}
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 lg:hidden">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                                STATUS_BADGE_STYLES[lead.status]
                              }`}
                            >
                              {lead.status}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-[#008069]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#8696a0]" />
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#54656f] lg:col-span-3 lg:block">
                          <span className="font-semibold text-[#111b21]">
                            {lead.assignedToName}
                          </span>
                          <span className="lg:block">{formatShortDate(lead.createdAt)}</span>
                        </div>

                        <div className="hidden lg:col-span-2 lg:block">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                              STATUS_BADGE_STYLES[lead.status]
                            }`}
                          >
                            {lead.status}
                          </span>
                        </div>

                        <div className="text-[11px] lg:col-span-3">
                          {lead.nextFollowUp ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                                dueToday
                                  ? 'bg-purple-50 text-purple-700'
                                  : 'bg-[#f0f2f5] text-[#54656f]'
                              }`}
                            >
                              <CalendarClock className="h-3 w-3" />
                              {formatFollowUpLabel(lead.nextFollowUp)}
                            </span>
                          ) : (
                            <span className="text-[#8696a0]">{lead.source}</span>
                          )}
                        </div>

                        <div className="hidden items-center justify-end text-[#008069] lg:col-span-1 lg:flex">
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="space-y-2.5 border-t border-[#e9edef] bg-[#f8fafb] px-4 py-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-[#54656f]">
                              Assigned:{' '}
                              <strong className="text-[#111b21]">
                                {lead.assignedToName}
                              </strong>
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onReassignLead(lead)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#e7fce3] px-3 py-1.5 text-xs font-semibold text-[#008069] hover:bg-[#d9fdd3]"
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                                Reassign
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenLeadChat(lead.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#008069] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#075E54]"
                              >
                                Open Chat
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <ol className="space-y-1.5">
                            {[...lead.timeline].reverse().map((ev) => (
                              <li
                                key={ev.id}
                                className="rounded-lg border border-[#e9edef] bg-white px-3 py-2 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <span className="font-semibold text-[#111b21]">
                                    {ev.title}
                                  </span>
                                  <span className="text-[10px] text-[#667781]">
                                    {ev.actor} • {ev.timestamp}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[#54656f]">{ev.description}</p>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <Pagination
                currentPage={safePage}
                totalItems={filteredReportLeads.length}
                onPageChange={(next) => {
                  setPage(next);
                  setExpandedLeadId(null);
                  reportListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
