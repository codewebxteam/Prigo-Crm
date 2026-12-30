import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  ShieldBan,
  ShieldCheck,
  Target,
  UserMinus,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { Pagination, REPORT_PAGE_SIZE } from '../common/Pagination';
import {
  buildCredentialsShareText,
  generateTempPassword,
} from '../../lib/crmUtils';
import {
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
import type { Lead, LeadStatus, TeamMember } from '../../types/crm';

interface TelecallerDetailPageProps {
  member: TeamMember;
  leads: Lead[];
  onBack: () => void;
  onEdit: (member: TeamMember) => void;
  onToggleActive: (member: TeamMember) => void;
  onResetPassword: (memberId: string, newPassword: string) => void;
  onRelease: (member: TeamMember) => void;
  onToggleBlock?: (member: TeamMember) => void;
  onAddToTeam?: (memberId: string) => void;
  onAssignManager?: (memberId: string, managerId: string | null) => void;
  managers?: Array<{ id: string; name: string }>;
  onViewLeads: (memberId: string) => void;
  onOpenLeadChat?: (leadId: string) => void;
}

const STATUS_BAR_COLORS: Record<LeadStatus, string> = {
  New: 'bg-sky-500',
  Contacted: 'bg-indigo-500',
  Interested: 'bg-amber-500',
  'Follow-up': 'bg-purple-500',
  Converted: 'bg-[#25D366]',
  'Not Interested': 'bg-rose-500',
};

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

export function TelecallerDetailPage({
  member,
  leads,
  onBack,
  onEdit,
  onToggleActive,
  onResetPassword,
  onRelease,
  onToggleBlock,
  onAddToTeam,
  onAssignManager,
  managers,
  onViewLeads,
  onOpenLeadChat,
}: TelecallerDetailPageProps) {
  const currentMonthKey = getCurrentMonthKey();
  const prevMonthKey = getPreviousMonthKey();
  const isUnassigned = member.managerId === null;

  const [showPass, setShowPass] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'id' | 'pass' | 'all' | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [reportPeriod, setReportPeriod] = useState<string>('all');
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const memberLeads = useMemo(
    () => leads.filter((l) => l.assignedToId === member.id),
    [leads, member.id]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey, prevMonthKey]);
    for (const l of memberLeads) set.add(getMonthKeyFromDate(l.createdAt));
    return [...set].sort().reverse();
  }, [memberLeads, currentMonthKey, prevMonthKey]);

  const periodLeads = useMemo(() => {
    if (reportPeriod === 'all') return memberLeads;
    return memberLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === reportPeriod);
  }, [memberLeads, reportPeriod]);

  const totalHistoryPages = Math.max(1, Math.ceil(periodLeads.length / REPORT_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedPeriodLeads = useMemo(
    () =>
      periodLeads.slice(
        (safeHistoryPage - 1) * REPORT_PAGE_SIZE,
        safeHistoryPage * REPORT_PAGE_SIZE
      ),
    [periodLeads, safeHistoryPage]
  );

  const totalLeads = periodLeads.length;
  const converted = periodLeads.filter((l) => l.status === 'Converted').length;
  const lost = periodLeads.filter((l) => l.status === 'Not Interested').length;
  const inProgress = totalLeads - converted - lost;
  const todayCount = periodLeads.filter((l) => isFollowUpToday(l.nextFollowUp)).length;
  const convRate = totalLeads > 0 ? Math.round((converted / totalLeads) * 100) : 0;

  const targetForPeriod =
    reportPeriod === 'all'
      ? Math.max(1, member.targetMonthly * monthsSinceJoined(member.joinedAt))
      : Math.max(1, member.targetMonthly);
  const targetPct = Math.round((converted / targetForPeriod) * 100);
  const targetBarWidth = Math.min(100, targetPct);

  const statusBreakdown = useMemo(
    () =>
      LEAD_STATUSES.map((status) => {
        const count = periodLeads.filter((l) => l.status === status).length;
        const percent = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
        return { status, count, percent };
      }),
    [periodLeads, totalLeads]
  );

  const handleCopy = async (text: string, key: 'id' | 'pass' | 'all') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleReset = () => {
    const nextPass = generateTempPassword();
    onResetPassword(member.id, nextPass);
    setShowPass(true);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 2500);
  };

  const waHref = `https://wa.me/${member.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
    buildCredentialsShareText(member)
  )}`;

  const initials = member.name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('');

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#111b21] hover:bg-[#f0f2f5]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-[#111b21]">
              {member.name}
            </h1>
            <p className="text-[11px] text-[#667781]">
              {member.employeeCode} • {isUnassigned ? 'Unassigned' : member.experience}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isUnassigned && onAddToTeam ? (
            <button
              type="button"
              onClick={() => onAddToTeam(member.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#008069] px-3.5 text-xs font-semibold text-white hover:bg-[#075E54]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add to Team
            </button>
          ) : (
            <>
              {!member.isBlocked && (
                <button
                  type="button"
                  onClick={() => onToggleActive(member)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ring-inset transition ${
                    member.isActive
                      ? 'bg-[#e7fce3] text-[#008069] ring-[#008069]/25 hover:bg-[#d9fdd3]'
                      : 'bg-slate-100 text-slate-600 ring-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      member.isActive ? 'bg-[#25D366]' : 'bg-slate-400'
                    }`}
                  />
                  {member.isActive ? 'Active' : 'Paused'}
                </button>
              )}

              <button
                type="button"
                onClick={() => onEdit(member)}
                aria-label="Edit profile"
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#f0f2f5] px-3 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </button>

              {onToggleBlock ? (
                <button
                  type="button"
                  onClick={() => onToggleBlock(member)}
                  title={member.isBlocked ? 'Unblock account' : 'Block account'}
                  aria-label={member.isBlocked ? 'Unblock account' : 'Block account'}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                    member.isBlocked
                      ? 'bg-[#e7fce3] text-[#008069] hover:bg-[#d9fdd3]'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  {member.isBlocked ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Unblock</span>
                    </>
                  ) : (
                    <>
                      <ShieldBan className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Block</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRelease(member)}
                  title="Release from team"
                  aria-label="Release from team"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Release</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Scrollable Page Content */}
      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          {/* Identity Banner Card */}
          <section className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs">
            <div className="h-20 bg-gradient-to-r from-[#075E54] via-[#008069] to-[#008f75]" />
            <div className="px-5 pb-5">
              <div className="-mt-9 flex flex-wrap items-end justify-between gap-3">
                <div className="flex h-18 w-18 items-center justify-center rounded-2xl border-4 border-white bg-[#d9fdd3] text-xl font-bold text-[#075E54] shadow-md">
                  {initials}
                </div>
                {!isUnassigned && (
                  <button
                    type="button"
                    onClick={() => onViewLeads(member.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075E54]"
                  >
                    View Leads ({memberLeads.length})
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="mt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-[#111b21]">{member.name}</h2>
                  <BadgeCheck className="h-4 w-4 text-[#008069]" />
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      member.experience === 'Experienced'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {member.experience}
                  </span>
                  {isUnassigned && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      Unassigned{member.releasedAt ? ` • ${member.releasedAt}` : ''}
                    </span>
                  )}
                </div>
                {member.bio && (
                  <p className="mt-1 text-xs text-[#667781]">{member.bio}</p>
                )}
              </div>
            </div>
          </section>

          {/* FULL REPORT & PERFORMANCE HISTORY */}
          <section className="space-y-4 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#008069]" />
                <h3 className="text-sm font-bold text-[#111b21]">
                  Performance Report
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#008069]" />
                <select
                  aria-label="Select telecaller report period"
                  value={reportPeriod}
                  onChange={(e) => setReportPeriod(e.target.value)}
                  className="rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-1.5 text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:outline-none"
                >
                  <option value="all">All Time (Since {member.joinedAt})</option>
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
              </div>
            </div>

            {/* 4 Report KPIs */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-[#f8fafb] p-3 ring-1 ring-[#e9edef]">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#667781]">
                  <Users className="h-3.5 w-3.5 text-sky-600" />
                  Leads
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#111b21]">
                  {totalLeads}
                </p>
              </div>
              <div className="rounded-xl bg-[#e7fce3]/60 p-3 ring-1 ring-[#008069]/15">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#008069]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Converted
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#008069]">
                  {converted}
                  <span className="ml-1.5 text-xs font-semibold">{convRate}%</span>
                </p>
              </div>
              <div className="rounded-xl bg-purple-50/60 p-3 ring-1 ring-purple-200/60">
                <span className="inline-flex items-center gap-1 text-[11px] text-purple-700">
                  <Clock className="h-3.5 w-3.5" />
                  In Progress
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#111b21]">
                  {inProgress}
                  <span className="ml-1.5 text-[10px] font-semibold text-purple-700">
                    {todayCount} today
                  </span>
                </p>
              </div>
              <div className="rounded-xl bg-rose-50/60 p-3 ring-1 ring-rose-200/60">
                <span className="inline-flex items-center gap-1 text-[11px] text-rose-600">
                  <XCircle className="h-3.5 w-3.5" />
                  Not Interested
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600">
                  {lost}
                </p>
              </div>
            </div>

            {/* Target Progress Bar */}
            <div className="rounded-xl bg-[#f0f2f5] px-4 py-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#111b21]">
                  <Target className="h-3.5 w-3.5 text-[#008069]" />
                  {reportPeriod === 'all'
                    ? `Lifetime Target (Since ${member.joinedAt})`
                    : `${formatMonthLabel(reportPeriod)} Target`}
                </span>
                <span className="font-bold tabular-nums text-[#008069]">
                  {converted} / {targetForPeriod} • {targetPct}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                <div
                  className={`h-full rounded-full transition-all ${
                    targetPct >= 100 ? 'bg-[#25D366]' : 'bg-[#008069]'
                  }`}
                  style={{ width: `${targetBarWidth}%` }}
                />
              </div>
            </div>

            {/* Status Breakdown Bars */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {statusBreakdown.map(({ status, count, percent }) => (
                <div key={status} className="rounded-xl bg-[#f8fafb] p-2.5 ring-1 ring-[#f0f2f5]">
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#111b21]">{status}</span>
                    <span className="tabular-nums text-[#667781]">
                      <strong className="text-[#111b21]">{count}</strong> ({percent}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e9edef]">
                    <div
                      className={`h-full rounded-full ${STATUS_BAR_COLORS[status]}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Lead-by-Lead History */}
            <div className="overflow-hidden rounded-xl border border-[#e9edef]">
              <div className="border-b border-[#e9edef] bg-[#f8fafb] px-3.5 py-2.5 text-xs font-bold text-[#111b21]">
                Lead History ({periodLeads.length})
              </div>

              {periodLeads.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-[#667781]">
                  No leads in this period.
                </p>
              ) : (
                <>
                <div className="divide-y divide-[#f0f2f5]">
                  {paginatedPeriodLeads.map((lead) => {
                    const expanded = expandedLeadId === lead.id;
                    return (
                      <div key={lead.id} className="bg-white">
                        <button
                          type="button"
                          onClick={() => setExpandedLeadId(expanded ? null : lead.id)}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition hover:bg-[#f5f6f6]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#111b21]">
                              {lead.name}
                            </p>
                            <p className="truncate text-[11px] text-[#667781]">
                              {lead.phone} • {formatShortDate(lead.createdAt)} •{' '}
                              {lead.source}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                                STATUS_BADGE_STYLES[lead.status]
                              }`}
                            >
                              {lead.status}
                            </span>
                            {expanded ? (
                              <ChevronUp className="h-4 w-4 text-[#008069]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#8696a0]" />
                            )}
                          </div>
                        </button>

                        {expanded && (
                          <div className="space-y-2 border-t border-[#e9edef] bg-[#f8fafb] px-3.5 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1 text-[#54656f]">
                                <CalendarClock className="h-3.5 w-3.5" />
                                Follow-up: {formatFollowUpLabel(lead.nextFollowUp)}
                              </span>
                              {onOpenLeadChat && (
                                <button
                                  type="button"
                                  onClick={() => onOpenLeadChat(lead.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#008069] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#075E54]"
                                >
                                  Open Chat
                                  <ArrowUpRight className="h-3 w-3" />
                                </button>
                              )}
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
                  currentPage={safeHistoryPage}
                  totalItems={periodLeads.length}
                  onPageChange={(next) => {
                    setHistoryPage(next);
                    setExpandedLeadId(null);
                  }}
                />
                </>
              )}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Login Credentials Card */}
            <section className="rounded-2xl border border-[#008069]/20 bg-white p-5 shadow-2xs">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
                  <KeyRound className="h-4 w-4" />
                  Login Credentials
                </h3>
                {resetSuccess ? (
                  <span className="rounded-full bg-[#008069] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                    Password Reset
                  </span>
                ) : member.mustChangePassword ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                    Temp Password
                  </span>
                ) : (
                  <span className="rounded-full bg-[#e7fce3] px-2.5 py-0.5 text-[10px] font-semibold text-[#008069]">
                    Active
                  </span>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f8fafb] px-3.5 py-2.5 ring-1 ring-[#e9edef]">
                  <span className="text-[#667781]">Login ID</span>
                  <div className="flex items-center gap-1.5">
                    <code className="font-mono font-bold text-[#111b21]">
                      {member.loginId}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(member.loginId, 'id')}
                      aria-label="Copy login ID"
                      className="rounded-md p-1 text-[#667781] hover:bg-[#e9edef]"
                    >
                      {copiedKey === 'id' ? (
                        <Check className="h-3.5 w-3.5 text-[#008069]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f8fafb] px-3.5 py-2.5 ring-1 ring-[#e9edef]">
                  <span className="text-[#667781]">Password</span>
                  <div className="flex items-center gap-1">
                    <code className="font-mono font-bold text-[#008069]">
                      {showPass ? member.password : '••••••••'}
                    </code>
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="rounded-md p-1 text-[#667781] hover:bg-[#e9edef]"
                    >
                      {showPass ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(member.password, 'pass')}
                      aria-label="Copy password"
                      className="rounded-md p-1 text-[#667781] hover:bg-[#e9edef]"
                    >
                      {copiedKey === 'pass' ? (
                        <Check className="h-3.5 w-3.5 text-[#008069]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reset Pass
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(buildCredentialsShareText(member), 'all')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                >
                  {copiedKey === 'all' ? (
                    <Check className="h-3.5 w-3.5 text-[#008069]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === 'all' ? 'Copied' : 'Copy All'}
                </button>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-[#075E54] hover:brightness-95"
                >
                  <Send className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              </div>
            </section>

            {/* Personal & Work Details */}
            <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
              <h3 className="mb-3.5 text-sm font-bold text-[#111b21]">
                Profile Details
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Phone className="h-3.5 w-3.5" />
                    Phone
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{member.phone}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <MessageSquare className="h-3.5 w-3.5 text-[#008069]" />
                    WhatsApp Line
                  </dt>
                  <dd className="font-semibold text-[#111b21]">
                    {member.whatsappNumber}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </dt>
                  <dd className="truncate font-semibold text-[#111b21]">
                    {member.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Briefcase className="h-3.5 w-3.5" />
                    Department
                  </dt>
                  <dd className="truncate font-semibold text-[#111b21]">
                    {member.department}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <MapPin className="h-3.5 w-3.5" />
                    City
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{member.city}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Clock className="h-3.5 w-3.5" />
                    Shift
                  </dt>
                  <dd className="truncate font-semibold text-[#111b21]">{member.shift}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Calendar className="h-3.5 w-3.5" />
                    Joined
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{member.joinedAt}</dd>
                </div>
                {managers && onAssignManager && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#e7fce3]/60 px-3.5 py-2">
                    <dt className="font-semibold text-[#075E54]">Manager</dt>
                    <dd>
                      <select
                        aria-label="Assign manager"
                        value={member.managerId ?? ''}
                        onChange={(e) =>
                          onAssignManager(member.id, e.target.value || null)
                        }
                        className="rounded-lg border border-[#008069]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:outline-none"
                      >
                        <option value="">Unassigned</option>
                        {managers.map((mg) => (
                          <option key={mg.id} value={mg.id}>
                            {mg.name}
                          </option>
                        ))}
                      </select>
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
