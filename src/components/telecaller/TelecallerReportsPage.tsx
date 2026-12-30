import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  MessageCircle,
  NotebookPen,
  Search,
  Send,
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
  isFollowUpOverdue,
  isFollowUpToday,
} from '../../lib/crmUtils';
import type { Lead, LeadCategory, LeadStatus, TelecallerProfile } from '../../types/crm';

interface TelecallerReportsPageProps {
  profile: TelecallerProfile;
  leads: Lead[];
  monthlyTarget: number;
  onBack: () => void;
  onOpenLeadChat: (leadId: string) => void;
}

type PeriodMode = 'this_month' | 'last_month' | 'all' | string;
type OutcomeFilter =
  | 'All'
  | 'Converted'
  | 'In Progress'
  | 'Not Interested'
  | 'Today Follow-ups';

const STATUS_BAR_COLORS: Record<LeadStatus, string> = {
  New: 'bg-sky-500',
  Contacted: 'bg-indigo-500',
  Interested: 'bg-amber-500',
  'Follow-up': 'bg-purple-500',
  Converted: 'bg-[#25D366]',
  'Not Interested': 'bg-rose-500',
};

function computeLeadMetrics(lead: Lead) {
  const incomingMsgs = lead.messages.filter((m) => m.sender === 'customer').length;
  const outgoingMsgs = lead.messages.filter((m) => m.sender === 'telecaller').length;
  const imagesSent = lead.messages.filter(
    (m) => m.sender === 'telecaller' && m.attachment?.type === 'image'
  ).length;
  const videosSent = lead.messages.filter(
    (m) => m.sender === 'telecaller' && m.attachment?.type === 'video'
  ).length;
  const pdfsSent = lead.messages.filter(
    (m) => m.sender === 'telecaller' && m.attachment?.type === 'pdf'
  ).length;
  const callNotes = lead.timeline.filter((t) => t.type === 'call_note').length;
  const totalMedia = imagesSent + videosSent + pdfsSent;
  return {
    incomingMsgs,
    outgoingMsgs,
    imagesSent,
    videosSent,
    pdfsSent,
    totalMedia,
    callNotes,
    timelineCount: lead.timeline.length,
  };
}

function summarizeGroup(items: Lead[]) {
  const total = items.length;
  const converted = items.filter((l) => l.status === 'Converted').length;
  const lost = items.filter((l) => l.status === 'Not Interested').length;
  const inProgress = total - converted - lost;
  const convRate = total > 0 ? Math.round((converted / total) * 100) : 0;

  let incomingMsgs = 0;
  let outgoingMsgs = 0;
  let imagesSent = 0;
  let videosSent = 0;
  let pdfsSent = 0;
  let callNotes = 0;

  for (const lead of items) {
    const m = computeLeadMetrics(lead);
    incomingMsgs += m.incomingMsgs;
    outgoingMsgs += m.outgoingMsgs;
    imagesSent += m.imagesSent;
    videosSent += m.videosSent;
    pdfsSent += m.pdfsSent;
    callNotes += m.callNotes;
  }

  return {
    total,
    converted,
    lost,
    inProgress,
    convRate,
    incomingMsgs,
    outgoingMsgs,
    imagesSent,
    videosSent,
    pdfsSent,
    totalMedia: imagesSent + videosSent + pdfsSent,
    callNotes,
    todayFollowUps: items.filter((l) => isFollowUpToday(l.nextFollowUp)).length,
    overdueFollowUps: items.filter((l) => isFollowUpOverdue(l.nextFollowUp)).length,
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function TelecallerReportsPage({
  profile,
  leads,
  monthlyTarget,
  onBack,
  onOpenLeadChat,
}: TelecallerReportsPageProps) {
  const currentMonthKey = getCurrentMonthKey();
  const prevMonthKey = getPreviousMonthKey();

  const [period, setPeriod] = useState<PeriodMode>('this_month');
  const [categoryFilter, setCategoryFilter] = useState<'All' | LeadCategory>('All');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const reportListRef = useRef<HTMLElement | null>(null);

  const handleKpiClick = (filter: OutcomeFilter) => {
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
    for (const l of leads) {
      set.add(getMonthKeyFromDate(l.createdAt));
    }
    return [...set].sort().reverse();
  }, [leads, currentMonthKey, prevMonthKey]);

  const categoryScopedLeads = useMemo(
    () =>
      categoryFilter === 'All'
        ? leads
        : leads.filter((l) => l.category === categoryFilter),
    [leads, categoryFilter]
  );

  const thisMonthLeads = useMemo(
    () =>
      categoryScopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === currentMonthKey),
    [categoryScopedLeads, currentMonthKey]
  );
  const lastMonthLeads = useMemo(
    () =>
      categoryScopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === prevMonthKey),
    [categoryScopedLeads, prevMonthKey]
  );

  const categoryPeriodLeads = useMemo(() => {
    if (period === 'this_month')
      return leads.filter((l) => getMonthKeyFromDate(l.createdAt) === currentMonthKey);
    if (period === 'last_month')
      return leads.filter((l) => getMonthKeyFromDate(l.createdAt) === prevMonthKey);
    if (period === 'all') return leads;
    return leads.filter((l) => getMonthKeyFromDate(l.createdAt) === period);
  }, [period, leads, currentMonthKey, prevMonthKey]);

  const thisMonthStats = useMemo(() => summarizeGroup(thisMonthLeads), [thisMonthLeads]);
  const lastMonthStats = useMemo(() => summarizeGroup(lastMonthLeads), [lastMonthLeads]);

  const periodLeads = useMemo(() => {
    if (period === 'this_month') return thisMonthLeads;
    if (period === 'last_month') return lastMonthLeads;
    if (period === 'all') return categoryScopedLeads;
    return categoryScopedLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === period);
  }, [period, categoryScopedLeads, thisMonthLeads, lastMonthLeads]);

  const periodLabel = useMemo(() => {
    if (period === 'this_month') return formatMonthLabel(currentMonthKey);
    if (period === 'last_month') return formatMonthLabel(prevMonthKey);
    if (period === 'all') return 'All Time';
    return formatMonthLabel(period);
  }, [period, currentMonthKey, prevMonthKey]);

  const stats = useMemo(() => summarizeGroup(periodLeads), [periodLeads]);

  const statusBreakdown = useMemo(
    () =>
      LEAD_STATUSES.map((status) => {
        const count = periodLeads.filter((l) => l.status === status).length;
        const percent = periodLeads.length > 0 ? Math.round((count / periodLeads.length) * 100) : 0;
        return { status, count, percent };
      }),
    [periodLeads]
  );

  const sourceBreakdown = useMemo(() => {
    const sources: Array<Lead['source']> = ['WhatsApp', 'WhatsApp Ad', 'Website WA'];
    return sources.map((source) => {
      const group = periodLeads.filter((l) => l.source === source);
      const converted = group.filter((l) => l.status === 'Converted').length;
      const rate = group.length > 0 ? Math.round((converted / group.length) * 100) : 0;
      return { source, total: group.length, converted, rate };
    });
  }, [periodLeads]);

  const filteredReportLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodLeads.filter((lead) => {
      const matchesOutcome =
        outcomeFilter === 'All' ||
        (outcomeFilter === 'Converted' && lead.status === 'Converted') ||
        (outcomeFilter === 'Not Interested' && lead.status === 'Not Interested') ||
        (outcomeFilter === 'In Progress' &&
          lead.status !== 'Converted' &&
          lead.status !== 'Not Interested') ||
        (outcomeFilter === 'Today Follow-ups' && isFollowUpToday(lead.nextFollowUp));

      const matchesSearch =
        !q ||
        lead.name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        (lead.company?.toLowerCase().includes(q) ?? false) ||
        (lead.city?.toLowerCase().includes(q) ?? false) ||
        lead.status.toLowerCase().includes(q);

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
      'Company',
      'City',
      'Category',
      'Source',
      'Received Date',
      'Status',
      'Converted Date',
      'Lost Reason',
      'Incoming Messages',
      'Outgoing Messages',
      'Images Sent',
      'Videos Sent',
      'PDFs Sent',
      'Call Notes',
      'Timeline Events',
      'Next Follow-up',
      'Last Message',
    ];

    const rows = filteredReportLeads.map((lead) => {
      const m = computeLeadMetrics(lead);
      return [
        lead.name,
        lead.phone,
        lead.company ?? '',
        lead.city ?? '',
        lead.category ?? '',
        lead.source,
        lead.createdAt,
        lead.status,
        lead.convertedAt ?? '',
        lead.lostReason ?? '',
        m.incomingMsgs,
        m.outgoingMsgs,
        m.imagesSent,
        m.videosSent,
        m.pdfsSent,
        m.callNotes,
        m.timelineCount,
        formatFollowUpLabel(lead.nextFollowUp),
        lead.lastMessagePreview,
      ]
        .map(csvCell)
        .join(',');
    });

    const csv = [headers.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prigo-crm-report-${periodLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const leadDelta = thisMonthStats.total - lastMonthStats.total;
  const convertedDelta = thisMonthStats.converted - lastMonthStats.converted;
  const convRateDelta = thisMonthStats.convRate - lastMonthStats.convRate;

  const safeTarget = Math.max(1, monthlyTarget);
  const targetPercent = Math.round((thisMonthStats.converted / safeTarget) * 100);
  const targetBarWidth = Math.min(100, targetPercent);
  const targetRemaining = Math.max(0, safeTarget - thisMonthStats.converted);

  const currentMonthShort = formatMonthLabel(currentMonthKey).split(' ')[0];
  const prevMonthShort = formatMonthLabel(prevMonthKey).split(' ')[0];

  const handleSelectMonth = (value: string) => {
    if (value === currentMonthKey) setPeriod('this_month');
    else if (value === prevMonthKey) setPeriod('last_month');
    else setPeriod(value);
  };

  const selectValue =
    period === 'this_month'
      ? currentMonthKey
      : period === 'last_month'
        ? prevMonthKey
        : period;

  const outcomeOptions: OutcomeFilter[] = [
    'All',
    'Converted',
    'In Progress',
    'Not Interested',
    'Today Follow-ups',
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* App Header */}
      <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#075E54] via-[#008069] to-[#008f75] px-4 py-2.5 text-white shadow-xs lg:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold leading-tight sm:text-base">
              Reports
            </h1>
            <p className="truncate text-[11px] text-white/80">
              {profile.name} • {periodLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredReportLeads.length === 0}
          aria-label="Export CSV report"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-3 text-xs font-bold text-[#075E54] shadow-2xs transition hover:brightness-95 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export CSV</span>
          <span className="sm:hidden">CSV</span>
        </button>
      </header>

      {/* Main Scrollable Body */}
      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-6xl space-y-3.5 sm:space-y-5">
          {/* Period Filter Bar — Dropdown only on mobile, pills + dropdown on desktop */}
          <section className="flex items-center justify-between gap-3 rounded-2xl border border-[#e9edef] bg-white px-3 py-2.5 shadow-2xs">
            <div className="hidden flex-wrap gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => setPeriod('this_month')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === 'this_month'
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                This Month ({currentMonthShort})
              </button>
              <button
                type="button"
                onClick={() => setPeriod('last_month')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === 'last_month'
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                Last Month ({prevMonthShort})
              </button>
              <button
                type="button"
                onClick={() => setPeriod('all')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  period === 'all'
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                All Time
              </button>
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <Calendar className="h-4 w-4 shrink-0 text-[#008069]" />
              <select
                aria-label="Select report period"
                value={selectValue}
                onChange={(e) => handleSelectMonth(e.target.value)}
                className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none sm:w-auto sm:rounded-lg sm:py-1.5"
              >
                <option value="all">All Time</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                    {m === currentMonthKey
                      ? ' (This Month)'
                      : m === prevMonthKey
                        ? ' (Last Month)'
                        : ''}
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
                className="shrink-0 rounded-xl border border-[#e9edef] bg-[#f8fafb] px-2.5 py-2 text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none sm:rounded-lg sm:py-1.5"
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

          {/* Compact Executive Monthly Snapshot — crisp 3-col strip on mobile too! */}
          <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#075E54] via-[#008069] to-[#008f75] p-4 text-white shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold tracking-wide text-white/90 uppercase sm:text-sm sm:normal-case sm:tracking-normal sm:font-bold sm:text-white">
                {currentMonthShort} vs {prevMonthShort}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-[#25D366]" />
                Live
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/15 rounded-xl bg-white/10 py-3 backdrop-blur-xs">
              <div className="px-2.5 text-center sm:px-4 sm:text-left">
                <p className="text-[10px] font-medium text-white/75 sm:text-[11px]">Leads</p>
                <div className="mt-1 flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-2xl font-bold tabular-nums leading-none sm:text-[26px]">
                    {thisMonthStats.total}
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
                  {prevMonthShort}: {lastMonthStats.total}
                </p>
              </div>

              <div className="px-2.5 text-center sm:px-4 sm:text-left">
                <p className="text-[10px] font-medium text-white/75 sm:text-[11px]">
                  Converted
                </p>
                <div className="mt-1 flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-2xl font-bold tabular-nums leading-none sm:text-[26px]">
                    {thisMonthStats.converted}
                  </span>
                  <span className="rounded-full bg-[#25D366]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9fdd3]">
                    {convertedDelta >= 0 ? `+${convertedDelta}` : convertedDelta}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-white/65">
                  {prevMonthShort}: {lastMonthStats.converted}
                </p>
              </div>

              <div className="px-2.5 text-center sm:px-4 sm:text-left">
                <p className="text-[10px] font-medium text-white/75 sm:text-[11px]">
                  Conv. Rate
                </p>
                <div className="mt-1 flex flex-col items-center gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-2xl font-bold tabular-nums leading-none sm:text-[26px]">
                    {thisMonthStats.convRate}%
                  </span>
                  <span className="rounded-full bg-[#25D366]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9fdd3]">
                    {convRateDelta >= 0 ? `+${convRateDelta}%` : `${convRateDelta}%`}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-white/65">
                  {prevMonthShort}: {lastMonthStats.convRate}%
                </p>
              </div>
            </div>

            {/* Assigned Monthly Target Progress */}
            <div className="mt-3 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Target className="h-3.5 w-3.5 text-[#d9fdd3]" />
                  Monthly Target ({currentMonthShort})
                </span>
                <span className="font-bold tabular-nums text-[#d9fdd3]">
                  {thisMonthStats.converted} / {safeTarget} • {targetPercent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-[#25D366] transition-all"
                  style={{ width: `${targetBarWidth}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-white/75">
                {targetRemaining === 0
                  ? 'Target achieved'
                  : `${targetRemaining} more to reach target`}
              </p>
            </div>
          </section>

          {/* Selected Period KPIs — clickable on both phone & laptop to filter matching leads */}
          <section className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => handleKpiClick('All')}
              aria-pressed={outcomeFilter === 'All'}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'All'
                  ? 'border-sky-500 ring-2 ring-sky-500/20 shadow-xs'
                  : 'border-[#e9edef] shadow-2xs hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  Leads Received
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <Users className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#111b21]">
                {stats.total}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] text-[#667781] sm:text-[11px]">
                <span className="truncate">{periodLabel}</span>
                <span className="shrink-0 font-semibold text-sky-600">View →</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiClick('Converted')}
              aria-pressed={outcomeFilter === 'Converted'}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'Converted'
                  ? 'border-[#008069] ring-2 ring-[#008069]/20 shadow-xs'
                  : 'border-[#e9edef] shadow-2xs hover:border-[#00a884]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  Converted
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e7fce3] text-[#008069]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#008069]">
                {stats.converted}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] font-semibold text-[#008069] sm:text-[11px]">
                <span>{stats.convRate}% Conversion</span>
                <span className="shrink-0">View →</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiClick('In Progress')}
              aria-pressed={outcomeFilter === 'In Progress'}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'In Progress'
                  ? 'border-purple-500 ring-2 ring-purple-500/20 shadow-xs'
                  : 'border-[#e9edef] shadow-2xs hover:border-purple-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  In Progress
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                  <Clock className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#111b21]">
                {stats.inProgress}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] font-medium text-purple-700 sm:text-[11px]">
                <span>{stats.todayFollowUps} due today</span>
                <span className="shrink-0 font-semibold">View →</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiClick('Not Interested')}
              aria-pressed={outcomeFilter === 'Not Interested'}
              className={`rounded-2xl border bg-white p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
                outcomeFilter === 'Not Interested'
                  ? 'border-rose-500 ring-2 ring-rose-500/20 shadow-xs'
                  : 'border-[#e9edef] shadow-2xs hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[#667781] sm:text-xs">
                  Not Interested
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
                  <XCircle className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-600">
                {stats.lost}
              </p>
              <p className="mt-0.5 flex items-center justify-between text-[10px] text-[#667781] sm:text-[11px]">
                <span className="truncate">{periodLabel}</span>
                <span className="shrink-0 font-semibold text-rose-600">View →</span>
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

          {/* Pipeline + Communication + Source Breakdown */}
          <div className="grid gap-3.5 sm:gap-5 lg:grid-cols-3">
            {/* Pipeline Status Funnel */}
            <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                  <BarChart3 className="h-4 w-4 text-[#008069]" />
                  Status Breakdown
                </h3>
                <span className="rounded-full bg-[#f0f2f5] px-2 py-0.5 text-[11px] font-medium text-[#54656f]">
                  {stats.total} leads
                </span>
              </div>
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
                        className={`h-full rounded-full transition-all ${STATUS_BAR_COLORS[status]}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Messages, Media & Notes */}
            <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
              <h3 className="mb-3.5 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                <MessageCircle className="h-4 w-4 text-[#008069]" />
                Work &amp; Messages
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#f0f2f5] p-3">
                  <span className="text-[11px] text-[#667781]">Msgs Received</span>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#111b21]">
                    {stats.incomingMsgs}
                  </p>
                </div>
                <div className="rounded-xl bg-[#e7fce3] p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#008069]">
                    <Send className="h-3 w-3" />
                    Replies Sent
                  </span>
                  <p className="mt-1 text-xl font-bold tabular-nums text-[#008069]">
                    {stats.outgoingMsgs}
                  </p>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#54656f]">
                    <NotebookPen className="h-3.5 w-3.5 text-[#008069]" />
                    Call Notes Logged
                  </span>
                  <p className="text-lg font-bold tabular-nums text-[#111b21]">
                    {stats.callNotes}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#e9edef] px-3.5 py-2.5 text-xs">
                <span className="font-medium text-[#54656f]">Media Sent</span>
                <div className="flex items-center gap-3 font-semibold tabular-nums text-[#111b21]">
                  <span className="inline-flex items-center gap-1" title="Images">
                    <ImageIcon className="h-3.5 w-3.5 text-sky-600" />
                    {stats.imagesSent}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Videos">
                    <Film className="h-3.5 w-3.5 text-purple-600" />
                    {stats.videosSent}
                  </span>
                  <span className="inline-flex items-center gap-1" title="PDFs">
                    <FileText className="h-3.5 w-3.5 text-rose-600" />
                    {stats.pdfsSent}
                  </span>
                </div>
              </div>
            </section>

            {/* Lead Source Performance */}
            <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
              <h3 className="mb-3.5 text-sm font-bold text-[#111b21]">Lead Sources</h3>
              <div className="space-y-2.5">
                {sourceBreakdown.map((item) => (
                  <div
                    key={item.source}
                    className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#111b21]">{item.source}</p>
                      <p className="text-[11px] text-[#667781]">
                        {item.total} leads • {item.converted} converted
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-[#008069] shadow-2xs">
                      {item.rate}%
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Lead-by-Lead Complete Audit Table with crisp mobile card view */}
          <section
            ref={reportListRef}
            className="scroll-mt-4 overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs"
          >
            <div className="space-y-3 border-b border-[#e9edef] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#111b21]">
                    <span>
                      {outcomeFilter === 'All'
                        ? `All Leads (${filteredReportLeads.length})`
                        : `${outcomeFilter} (${filteredReportLeads.length})`}
                    </span>
                    {outcomeFilter !== 'All' && (
                      <button
                        type="button"
                        onClick={() => setOutcomeFilter('All')}
                        className="rounded-full bg-[#f0f2f5] px-2 py-0.5 text-[10px] font-semibold text-[#54656f] hover:bg-[#e9edef]"
                      >
                        Show All
                      </button>
                    )}
                  </h3>
                  <p className="text-[11px] text-[#667781]">
                    Tap any lead to view full timeline &amp; outcome
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667781]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search lead, phone, city..."
                    aria-label="Filter report leads"
                    className="w-full rounded-full bg-[#f0f2f5] py-2 pl-9 pr-3 text-xs text-[#111b21] placeholder:text-[#667781] focus:outline-none focus:ring-2 focus:ring-[#00a884]/30 sm:py-1.5"
                  />
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                {outcomeOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setOutcomeFilter(opt)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                      outcomeFilter === opt
                        ? 'bg-[#008069] text-white'
                        : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

                {filteredReportLeads.length === 0 ? (
              <div className="px-6 py-12 text-center text-xs text-[#667781]">
                No leads match the selected month and filter.
              </div>
            ) : (
              <>
              <div className="divide-y divide-[#f0f2f5]">
                {/* Desktop Table Header */}
                <div className="hidden grid-cols-12 gap-2 bg-[#f0f2f5] px-4 py-2.5 text-[11px] font-semibold uppercase text-[#54656f] lg:grid">
                  <div className="col-span-3">Lead</div>
                  <div className="col-span-2">Received / Source</div>
                  <div className="col-span-2">Status / Outcome</div>
                  <div className="col-span-2">Msgs (In/Out)</div>
                  <div className="col-span-2">Follow-up</div>
                  <div className="col-span-1 text-right">Details</div>
                </div>

                {paginatedReportLeads.map((lead) => {
                  const m = computeLeadMetrics(lead);
                  const isExpanded = expandedLeadId === lead.id;
                  const dueToday = isFollowUpToday(lead.nextFollowUp);

                  return (
                    <div key={lead.id} className="bg-white">
                      {/* Crisp Mobile Card Layout */}
                      <button
                        type="button"
                        onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                        className="flex w-full flex-col gap-2 px-3.5 py-3 text-left transition hover:bg-[#f5f6f6] lg:hidden"
                      >
                        <div className="flex items-start justify-between gap-2">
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
                              {lead.city ? ` • ${lead.city}` : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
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
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#54656f]">
                          <span>
                            {formatShortDate(lead.createdAt)} • {lead.source}
                          </span>
                          <span className="font-medium text-[#111b21] tabular-nums">
                            {m.incomingMsgs}/{m.outgoingMsgs} msgs • {m.callNotes} notes
                          </span>
                        </div>

                        {(lead.nextFollowUp || lead.convertedAt || lead.lostReason) && (
                          <div className="flex flex-wrap items-center gap-2 text-[10px]">
                            {lead.convertedAt && (
                              <span className="font-semibold text-[#008069]">
                                Closed {formatShortDate(lead.convertedAt)}
                              </span>
                            )}
                            {lead.lostReason && (
                              <span className="line-clamp-1 font-medium text-rose-600">
                                {lead.lostReason}
                              </span>
                            )}
                            {lead.nextFollowUp && (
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
                            )}
                          </div>
                        )}
                      </button>

                      {/* Desktop Table Row */}
                      <button
                        type="button"
                        onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                        className="hidden w-full grid-cols-12 items-center gap-2 px-4 py-3 text-left transition hover:bg-[#f5f6f6] lg:grid"
                      >
                        <div className="col-span-3">
                          <p className="text-xs font-bold text-[#111b21]">{lead.name}</p>
                          <p className="text-[11px] text-[#667781]">
                            {lead.phone}
                            {lead.city ? ` • ${lead.city}` : ''}
                          </p>
                        </div>

                        <div className="col-span-2 text-[11px] text-[#54656f]">
                          <p className="font-medium text-[#111b21]">
                            {formatShortDate(lead.createdAt)}
                          </p>
                          <p>{lead.source}</p>
                        </div>

                        <div className="col-span-2">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                              STATUS_BADGE_STYLES[lead.status]
                            }`}
                          >
                            {lead.status}
                          </span>
                          {lead.convertedAt && (
                            <p className="mt-0.5 text-[10px] font-medium text-[#008069]">
                              Closed {formatShortDate(lead.convertedAt)}
                            </p>
                          )}
                          {lead.lostReason && (
                            <p className="mt-0.5 line-clamp-1 text-[10px] text-rose-600">
                              {lead.lostReason}
                            </p>
                          )}
                        </div>

                        <div className="col-span-2 text-[11px]">
                          <p className="font-semibold text-[#111b21]">
                            {m.incomingMsgs} in / {m.outgoingMsgs} out
                          </p>
                          <p className="text-[#667781]">
                            {m.totalMedia} media • {m.callNotes} notes
                          </p>
                        </div>

                        <div className="col-span-2 text-[11px]">
                          {lead.nextFollowUp ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                                dueToday
                                  ? 'bg-purple-50 text-purple-700'
                                  : 'text-[#54656f]'
                              }`}
                            >
                              <CalendarClock className="h-3 w-3" />
                              {formatFollowUpLabel(lead.nextFollowUp)}
                            </span>
                          ) : (
                            <span className="text-[#667781]">—</span>
                          )}
                        </div>

                        <div className="col-span-1 flex items-center justify-end text-[#008069]">
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </div>
                      </button>

                      {/* Expanded Full Story Panel */}
                      {isExpanded && (
                        <div className="border-t border-[#e9edef] bg-[#f8fafb] px-4 py-4">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#54656f]">
                              <span>
                                Company:{' '}
                                <strong className="text-[#111b21]">
                                  {lead.company || '—'}
                                </strong>
                              </span>
                              <span>
                                Media Sent:{' '}
                                <strong className="text-[#111b21]">
                                  {m.imagesSent} Img / {m.videosSent} Vid / {m.pdfsSent} PDF
                                </strong>
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onOpenLeadChat(lead.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#008069] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#075E54]"
                            >
                              Open Chat
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {lead.lostReason && (
                            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                              <strong>Reason not converted:</strong> {lead.lostReason}
                            </div>
                          )}

                          <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#667781]">
                              Complete Timeline ({lead.timeline.length} Events)
                            </p>
                            <ol className="space-y-2">
                              {lead.timeline.map((ev) => (
                                <li
                                  key={ev.id}
                                  className="rounded-lg border border-[#e9edef] bg-white px-3 py-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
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
