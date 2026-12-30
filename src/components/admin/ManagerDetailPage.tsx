import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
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
  Users,
  XCircle,
} from 'lucide-react';
import { Pagination, REPORT_PAGE_SIZE } from '../common/Pagination';
import {
  buildCredentialsShareText,
  generateTempPassword,
} from '../../lib/crmUtils';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  getMonthKeyFromDate,
  getPreviousMonthKey,
} from '../../lib/crmUtils';
import type { Lead, ManagerProfile, TeamMember } from '../../types/crm';

interface ManagerDetailPageProps {
  manager: ManagerProfile;
  telecallers: TeamMember[];
  leads: Lead[];
  onBack: () => void;
  onEdit: (manager: ManagerProfile) => void;
  onToggleActive: (manager: ManagerProfile) => void;
  onToggleBlock: (manager: ManagerProfile) => void;
  onResetPassword: (managerId: string, newPassword: string) => void;
  onViewTelecaller: (member: TeamMember) => void;
}

export function ManagerDetailPage({
  manager,
  telecallers,
  leads,
  onBack,
  onEdit,
  onToggleActive,
  onToggleBlock,
  onResetPassword,
  onViewTelecaller,
}: ManagerDetailPageProps) {
  const currentMonthKey = getCurrentMonthKey();
  const prevMonthKey = getPreviousMonthKey();
  const [reportPeriod, setReportPeriod] = useState<string>('all');
  const [teamPage, setTeamPage] = useState(1);
  const [showPass, setShowPass] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'id' | 'pass' | 'all' | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  const team = useMemo(
    () => telecallers.filter((t) => t.managerId === manager.id),
    [telecallers, manager.id]
  );
  const teamIds = useMemo(() => new Set(team.map((t) => t.id)), [team]);
  const teamTotalPages = Math.max(1, Math.ceil(team.length / REPORT_PAGE_SIZE));
  const safeTeamPage = Math.min(teamPage, teamTotalPages);
  const paginatedTeam = useMemo(
    () =>
      team.slice(
        (safeTeamPage - 1) * REPORT_PAGE_SIZE,
        safeTeamPage * REPORT_PAGE_SIZE
      ),
    [team, safeTeamPage]
  );
  const teamLeads = useMemo(
    () => leads.filter((l) => teamIds.has(l.assignedToId)),
    [leads, teamIds]
  );

  const periodLeads = useMemo(() => {
    if (reportPeriod === 'all') return teamLeads;
    return teamLeads.filter((l) => getMonthKeyFromDate(l.createdAt) === reportPeriod);
  }, [teamLeads, reportPeriod]);

  const totalLeads = periodLeads.length;
  const converted = periodLeads.filter((l) => l.status === 'Converted').length;
  const lost = periodLeads.filter((l) => l.status === 'Not Interested').length;
  const inProgress = totalLeads - converted - lost;
  const convRate = totalLeads > 0 ? Math.round((converted / totalLeads) * 100) : 0;

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey, prevMonthKey]);
    for (const l of teamLeads) set.add(getMonthKeyFromDate(l.createdAt));
    return [...set].sort().reverse();
  }, [teamLeads, currentMonthKey, prevMonthKey]);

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
    onResetPassword(manager.id, generateTempPassword());
    setShowPass(true);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 2500);
  };

  const waHref = `https://wa.me/${manager.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
    buildCredentialsShareText(manager)
  )}`;

  const initials = manager.name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('');

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <div className="flex items-center justify-between gap-2 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to managers"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#111b21] hover:bg-[#f0f2f5]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-[#111b21]">
              {manager.name}
            </h1>
            <p className="text-[11px] text-[#667781]">
              {manager.employeeCode} • Manager
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!manager.isBlocked && (
            <button
              type="button"
              onClick={() => onToggleActive(manager)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ring-inset transition ${
                manager.isActive
                  ? 'bg-[#e7fce3] text-[#008069] ring-[#008069]/25 hover:bg-[#d9fdd3]'
                  : 'bg-slate-100 text-slate-600 ring-slate-300 hover:bg-slate-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  manager.isActive ? 'bg-[#25D366]' : 'bg-slate-400'
                }`}
              />
              {manager.isActive ? 'Active' : 'Paused'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(manager)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#f0f2f5] px-3 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Edit</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleBlock(manager)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
              manager.isBlocked
                ? 'bg-[#e7fce3] text-[#008069] hover:bg-[#d9fdd3]'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            {manager.isBlocked ? (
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
        </div>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          {/* Identity Banner */}
          <section className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs">
            <div className="h-20 bg-gradient-to-r from-[#075E54] via-[#008069] to-[#008f75]" />
            <div className="px-5 pb-5">
              <div className="-mt-9 flex items-end justify-between gap-3">
                <div className="flex h-18 w-18 items-center justify-center rounded-2xl border-4 border-white bg-[#d9fdd3] text-xl font-bold text-[#075E54] shadow-md">
                  {initials}
                </div>
                <span className="rounded-full bg-[#e7fce3] px-3 py-1 text-xs font-semibold text-[#008069]">
                  {team.length} Telecallers
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xl font-bold text-[#111b21]">{manager.name}</h2>
                  <BadgeCheck className="h-4 w-4 text-[#008069]" />
                </div>
                <p className="text-xs text-[#667781]">
                  {manager.department} • {manager.city}
                </p>
                {manager.bio && (
                  <p className="mt-1 text-xs text-[#54656f]">{manager.bio}</p>
                )}
              </div>
            </div>
          </section>

          {/* Team Performance Report */}
          <section className="space-y-4 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                <Users className="h-4 w-4 text-[#008069]" />
                Team Report
              </h3>
              <select
                aria-label="Select manager report period"
                value={reportPeriod}
                onChange={(e) => setReportPeriod(e.target.value)}
                className="rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-1.5 text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:outline-none"
              >
                <option value="all">All Time (Since {manager.joinedAt})</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-[#f8fafb] p-3 ring-1 ring-[#e9edef]">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#667781]">
                  <MessageSquare className="h-3.5 w-3.5 text-sky-600" />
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
                </p>
              </div>
              <div className="rounded-xl bg-rose-50/60 p-3 ring-1 ring-rose-200/60">
                <span className="inline-flex items-center gap-1 text-[11px] text-rose-600">
                  <XCircle className="h-3.5 w-3.5" />
                  Lost
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600">
                  {lost}
                </p>
              </div>
            </div>

            {/* Telecallers Under This Manager */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#54656f]">
                Telecallers Under {manager.name} ({team.length})
              </p>
              {team.length === 0 ? (
                <p className="rounded-xl bg-[#f8fafb] p-4 text-center text-xs text-[#667781]">
                  No telecallers assigned yet.
                </p>
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {paginatedTeam.map((member) => {
                    const mLeads = periodLeads.filter(
                      (l) => l.assignedToId === member.id
                    );
                    const mConv = mLeads.filter((l) => l.status === 'Converted').length;
                    const tPct = Math.round(
                      (mConv / Math.max(1, member.targetMonthly)) * 100
                    );
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => onViewTelecaller(member)}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#f8fafb] px-3.5 py-3 text-left ring-1 ring-[#e9edef] transition hover:bg-[#e7fce3]/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#111b21]">
                            {member.name}
                            <span className="ml-1.5 text-[10px] font-medium text-[#667781]">
                              {member.experience}
                            </span>
                          </p>
                          <p className="text-[11px] tabular-nums text-[#667781]">
                            {mLeads.length} leads • {mConv} conv.
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#008069] shadow-2xs">
                            <Target className="h-3 w-3" />
                            {tPct}%
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#8696a0]" />
                        </div>
                      </button>
                    );
                  })}
                  </div>
                  <div className="overflow-hidden rounded-xl border border-[#e9edef]">
                    <Pagination
                      currentPage={safeTeamPage}
                      totalItems={team.length}
                      onPageChange={setTeamPage}
                    />
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Credentials */}
            <section className="rounded-2xl border border-[#008069]/20 bg-white p-5 shadow-2xs">
              <div className="mb-3.5 flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
                  <KeyRound className="h-4 w-4" />
                  Login Credentials
                </h3>
                {resetSuccess && (
                  <span className="rounded-full bg-[#008069] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                    Password Reset
                  </span>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-[#f8fafb] px-3.5 py-2.5 ring-1 ring-[#e9edef]">
                  <span className="text-[#667781]">Login ID</span>
                  <div className="flex items-center gap-1.5">
                    <code className="font-mono font-bold text-[#111b21]">
                      {manager.loginId}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(manager.loginId, 'id')}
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

                <div className="flex items-center justify-between rounded-xl bg-[#f8fafb] px-3.5 py-2.5 ring-1 ring-[#e9edef]">
                  <span className="text-[#667781]">Password</span>
                  <div className="flex items-center gap-1">
                    <code className="font-mono font-bold text-[#008069]">
                      {showPass ? manager.password : '••••••••'}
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
                      onClick={() => handleCopy(manager.password, 'pass')}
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
                  onClick={() => handleCopy(buildCredentialsShareText(manager), 'all')}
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

            {/* Profile Details */}
            <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
              <h3 className="mb-3.5 text-sm font-bold text-[#111b21]">
                Profile Details
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Phone className="h-3.5 w-3.5" />
                    Phone
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{manager.phone}</dd>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </dt>
                  <dd className="truncate font-semibold text-[#111b21]">
                    {manager.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Briefcase className="h-3.5 w-3.5" />
                    Department
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{manager.department}</dd>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <MapPin className="h-3.5 w-3.5" />
                    City
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{manager.city}</dd>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Clock className="h-3.5 w-3.5" />
                    Shift
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{manager.shift}</dd>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                  <dt className="inline-flex items-center gap-2 text-[#667781]">
                    <Calendar className="h-3.5 w-3.5" />
                    Joined
                  </dt>
                  <dd className="font-semibold text-[#111b21]">{manager.joinedAt}</dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
