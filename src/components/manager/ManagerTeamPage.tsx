import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Edit3,
  KeyRound,
  Plus,
  Search,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  isFollowUpToday,
  normalizeDepartment,
} from '../../lib/crmUtils';
import type { Lead, TeamMember } from '../../types/crm';

interface ManagerTeamPageProps {
  teamMembers: TeamMember[];
  leads: Lead[];
  onAddClick: () => void;
  onViewProfile: (member: TeamMember) => void;
  onEditClick: (member: TeamMember) => void;
  onToggleMemberActive: (member: TeamMember) => void;
  onReleaseMember: (member: TeamMember) => void;
  onViewMemberLeads: (memberId: string) => void;
}

type TeamFilter = 'All' | 'Active' | 'Paused' | 'Fresher' | 'Experienced';

export function ManagerTeamPage({
  teamMembers,
  leads,
  onAddClick,
  onViewProfile,
  onEditClick,
  onToggleMemberActive,
  onReleaseMember,
  onViewMemberLeads,
}: ManagerTeamPageProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TeamFilter>('All');

  const activeCount = teamMembers.filter((m) => m.isActive).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamMembers.filter((m) => {
      const matchesFilter =
        filter === 'All' ||
        (filter === 'Active' && m.isActive) ||
        (filter === 'Paused' && !m.isActive) ||
        (filter === 'Fresher' && m.experience === 'Fresher') ||
        (filter === 'Experienced' && m.experience === 'Experienced');
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.loginId.toLowerCase().includes(q) ||
        m.employeeCode.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [teamMembers, search, filter]);

  const filterOptions: TeamFilter[] = [
    'All',
    'Active',
    'Paused',
    'Experienced',
    'Fresher',
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div>
          <h1 className="text-base font-bold text-[#111b21]">
            My Team ({teamMembers.length})
          </h1>
          <p className="text-[11px] text-[#667781]">
            {activeCount} active in Round-Robin
          </p>
        </div>

        <button
          type="button"
          onClick={onAddClick}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#008069] px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#075E54]"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Onboard Telecaller</span>
          <span className="sm:hidden">Onboard</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="border-b border-[#e9edef] bg-white px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667781]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, login ID, phone..."
              className="w-full rounded-full bg-[#f0f2f5] py-1.5 pl-9 pr-3 text-xs text-[#111b21] placeholder:text-[#667781] focus:outline-none focus:ring-2 focus:ring-[#00a884]/30"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {filterOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  filter === opt
                    ? 'bg-[#008069] text-white'
                    : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Team Cards Grid */}
      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        {filtered.length === 0 ? (
          <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-[#e9edef] bg-white p-8 text-center">
            <UserCheck className="mx-auto mb-2 h-8 w-8 text-[#aebac1]" />
            <p className="text-sm font-semibold text-[#111b21]">No telecallers found</p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-6xl gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((member) => {
              const memberLeads = leads.filter((l) => l.assignedToId === member.id);
              const converted = memberLeads.filter((l) => l.status === 'Converted').length;
              const todayFollowUps = memberLeads.filter((l) =>
                isFollowUpToday(l.nextFollowUp)
              ).length;
              const convRate =
                memberLeads.length > 0
                  ? Math.round((converted / memberLeads.length) * 100)
                  : 0;
              const targetPct = Math.min(
                100,
                Math.round((converted / Math.max(1, member.targetMonthly)) * 100)
              );
              const initials = member.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('');

              return (
                <section
                  key={member.id}
                  className="flex flex-col rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs transition hover:border-[#00a884]/40 hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProfile(member)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                          member.isActive
                            ? 'bg-[#d9fdd3] text-[#075E54]'
                            : 'bg-[#f0f2f5] text-[#667781]'
                        }`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-bold text-[#111b21]">
                          {member.name}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {(() => {
                            const dept = normalizeDepartment(member.department);
                            return dept ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                                  CATEGORY_BADGE_STYLES[dept]
                                }`}
                              >
                                {dept}
                              </span>
                            ) : null;
                          })()}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              member.experience === 'Experienced'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {member.experience}
                          </span>
                          <span className="text-[10px] text-[#8696a0]">
                            {member.city}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMemberActive(member)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition ${
                        member.isActive
                          ? 'bg-[#e7fce3] text-[#008069] ring-[#008069]/20 hover:bg-[#d9fdd3]'
                          : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          member.isActive ? 'bg-[#25D366]' : 'bg-slate-400'
                        }`}
                      />
                      {member.isActive ? 'Active' : 'Paused'}
                    </button>
                  </div>

                  {/* Login ID Pill */}
                  <button
                    type="button"
                    onClick={() => onViewProfile(member)}
                    className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#f8fafb] px-3 py-2 text-left text-[11px] ring-1 ring-[#e9edef] transition hover:bg-[#e7fce3]/40"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#54656f]">
                      <KeyRound className="h-3.5 w-3.5 text-[#008069]" />
                      <code className="font-mono font-semibold text-[#111b21]">
                        {member.loginId}
                      </code>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        member.mustChangePassword
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-[#e7fce3] text-[#008069]'
                      }`}
                    >
                      {member.mustChangePassword ? 'Temp Pass' : 'Active Login'}
                    </span>
                  </button>

                  {/* Live Performance */}
                  <div className="mt-3 grid grid-cols-4 divide-x divide-[#f0f2f5] rounded-xl bg-[#f8fafb] py-2.5 text-center ring-1 ring-[#f0f2f5]">
                    <div>
                      <p className="text-sm font-bold tabular-nums text-[#111b21]">
                        {memberLeads.length}
                      </p>
                      <p className="text-[10px] text-[#667781]">Leads</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold tabular-nums text-purple-700">
                        {todayFollowUps}
                      </p>
                      <p className="text-[10px] text-[#667781]">Today</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold tabular-nums text-[#008069]">
                        {converted}
                      </p>
                      <p className="text-[10px] text-[#667781]">Conv.</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold tabular-nums text-[#008069]">
                        {convRate}%
                      </p>
                      <p className="text-[10px] text-[#667781]">Rate</p>
                    </div>
                  </div>

                  {/* Target Bar */}
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[10px] text-[#667781]">
                      <span>Target</span>
                      <span className="font-semibold tabular-nums text-[#111b21]">
                        {converted}/{member.targetMonthly} ({targetPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0f2f5]">
                      <div
                        className="h-full rounded-full bg-[#00a884] transition-all"
                        style={{ width: `${targetPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex items-center gap-2 border-t border-[#f0f2f5] pt-3">
                    <button
                      type="button"
                      onClick={() => onViewProfile(member)}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#111b21] transition hover:bg-[#e9edef]"
                    >
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewMemberLeads(member.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#e7fce3] px-3 py-2 text-xs font-semibold text-[#008069] transition hover:bg-[#d9fdd3]"
                    >
                      Leads
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditClick(member)}
                      aria-label={`Edit ${member.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f0f2f5] text-[#54656f] transition hover:bg-[#e9edef] hover:text-[#111b21]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReleaseMember(member)}
                      aria-label={`Release ${member.name} from team`}
                      title="Release from team"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
