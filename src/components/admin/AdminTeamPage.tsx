import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Edit3,
  KeyRound,
  Plus,
  Search,
  Shield,
  ShieldBan,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  isFollowUpToday,
  normalizeDepartment,
} from '../../lib/crmUtils';
import type { Lead, LeadCategory, ManagerProfile, TeamMember } from '../../types/crm';

interface AdminTeamPageProps {
  telecallers: TeamMember[];
  managers: ManagerProfile[];
  leads: Lead[];
  initialFilter?: TeamChip;
  onAddClick: () => void;
  onViewProfile: (member: TeamMember) => void;
  onEditMember: (member: TeamMember) => void;
  onToggleActive: (member: TeamMember) => void;
  onToggleBlock: (member: TeamMember) => void;
  onViewMemberLeads: (memberId: string) => void;
}

export type TeamChip =
  | 'All'
  | 'Active'
  | 'Paused'
  | 'Blocked'
  | 'Unassigned'
  | 'Experienced'
  | 'Fresher';

export function AdminTeamPage({
  telecallers,
  managers,
  leads,
  initialFilter = 'All',
  onAddClick,
  onViewProfile,
  onEditMember,
  onToggleActive,
  onToggleBlock,
  onViewMemberLeads,
}: AdminTeamPageProps) {
  const [search, setSearch] = useState('');
  const [chip, setChip] = useState<TeamChip>(initialFilter);
  const [managerFilter, setManagerFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<'All' | LeadCategory>('All');

  const managerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of managers) map.set(m.id, m.name);
    return map;
  }, [managers]);

  const managerDeptMap = useMemo(() => {
    const map = new Map<string, LeadCategory | null>();
    for (const m of managers) map.set(m.id, normalizeDepartment(m.department));
    return map;
  }, [managers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return telecallers.filter((t) => {
      const effectiveDept =
        normalizeDepartment(t.department) ??
        (t.managerId ? managerDeptMap.get(t.managerId) ?? null : null);
      const matchesDept = deptFilter === 'All' || effectiveDept === deptFilter;
      const matchesManager =
        managerFilter === 'all' ||
        (managerFilter === 'unassigned'
          ? t.managerId === null
          : t.managerId === managerFilter);
      const matchesChip =
        chip === 'All' ||
        (chip === 'Active' && t.isActive && !t.isBlocked) ||
        (chip === 'Paused' && !t.isActive && !t.isBlocked) ||
        (chip === 'Blocked' && Boolean(t.isBlocked)) ||
        (chip === 'Unassigned' && t.managerId === null) ||
        (chip === 'Experienced' && t.experience === 'Experienced') ||
        (chip === 'Fresher' && t.experience === 'Fresher');
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q) ||
        t.loginId.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.employeeCode.toLowerCase().includes(q);
      return matchesDept && matchesManager && matchesChip && matchesSearch;
    });
  }, [telecallers, managerFilter, chip, search, deptFilter, managerDeptMap]);

  const chips: TeamChip[] = [
    'All',
    'Active',
    'Paused',
    'Blocked',
    'Unassigned',
    'Experienced',
    'Fresher',
  ];

  const unassignedCount = telecallers.filter((t) => t.managerId === null).length;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <div className="flex items-center justify-between gap-3 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div>
          <h1 className="text-base font-bold text-[#111b21]">
            All Telecallers ({telecallers.length})
          </h1>
          <p className="text-[11px] text-[#667781]">
            {unassignedCount} unassigned • {managers.length} managers
          </p>
        </div>

        <button
          type="button"
          onClick={onAddClick}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#008069] px-4 text-xs font-semibold text-white hover:bg-[#075E54]"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Onboard</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>

      <div className="border-b border-[#e9edef] bg-white px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667781]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, login ID, phone, city..."
                className="w-full rounded-full bg-[#f0f2f5] py-1.5 pl-9 pr-3 text-xs text-[#111b21] focus:outline-none focus:ring-2 focus:ring-[#00a884]/30"
              />
            </div>

            <select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'All' | LeadCategory)}
              className="shrink-0 rounded-full bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] focus:outline-none"
            >
              <option value="All">All Depts</option>
              {LEAD_CATEGORIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by manager"
              value={managerFilter}
              onChange={(e) => setManagerFilter(e.target.value)}
              className="shrink-0 rounded-full bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] focus:outline-none"
            >
              <option value="all">All Managers</option>
              <option value="unassigned">Unassigned</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name.split(' ')[0]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {chips.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setChip(opt)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  chip === opt
                    ? opt === 'Blocked'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#008069] text-white'
                    : opt === 'Unassigned'
                      ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      : opt === 'Blocked'
                        ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                {opt}
                {opt === 'Unassigned' ? ` (${unassignedCount})` : ''}
              </button>
            ))}
          </div>
        </div>
      </div>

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
              const today = memberLeads.filter((l) => isFollowUpToday(l.nextFollowUp)).length;
              const rate =
                memberLeads.length > 0
                  ? Math.round((converted / memberLeads.length) * 100)
                  : 0;
              const managerName = member.managerId
                ? managerMap.get(member.managerId) ?? 'Manager'
                : null;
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
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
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
                            const dept =
                              normalizeDepartment(member.department) ??
                              (member.managerId
                                ? managerDeptMap.get(member.managerId) ?? null
                                : null);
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

                    {member.isBlocked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                        <ShieldBan className="h-3 w-3" />
                        Blocked
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleActive(member)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                          member.isActive
                            ? 'bg-[#e7fce3] text-[#008069] ring-[#008069]/20'
                            : 'bg-slate-100 text-slate-600 ring-slate-200'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            member.isActive ? 'bg-[#25D366]' : 'bg-slate-400'
                          }`}
                        />
                        {member.isActive ? 'Active' : 'Paused'}
                      </button>
                    )}
                  </div>

                  {/* Manager & Login Chip */}
                  <button
                    type="button"
                    onClick={() => onViewProfile(member)}
                    className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#f8fafb] px-3 py-2 text-[11px] ring-1 ring-[#e9edef] hover:bg-[#e7fce3]/40"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Shield className="h-3.5 w-3.5 shrink-0 text-[#008069]" />
                      <span
                        className={`truncate font-semibold ${
                          managerName ? 'text-[#111b21]' : 'text-amber-700'
                        }`}
                      >
                        {managerName ?? 'Unassigned'}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-[#667781]">
                      <KeyRound className="h-3 w-3" />
                      {member.loginId}
                    </span>
                  </button>

                  <div className="mt-3 grid grid-cols-4 divide-x divide-[#f0f2f5] rounded-xl bg-[#f8fafb] py-2.5 text-center ring-1 ring-[#f0f2f5]">
                    <div>
                      <p className="text-sm font-bold tabular-nums text-[#111b21]">
                        {memberLeads.length}
                      </p>
                      <p className="text-[10px] text-[#667781]">Leads</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold tabular-nums text-purple-700">
                        {today}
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
                        {rate}%
                      </p>
                      <p className="text-[10px] text-[#667781]">Rate</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#f0f2f5] pt-3">
                    <button
                      type="button"
                      onClick={() => onViewProfile(member)}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                    >
                      Profile &amp; Report
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewMemberLeads(member.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#e7fce3] px-3 py-2 text-xs font-semibold text-[#008069] hover:bg-[#d9fdd3]"
                    >
                      Leads
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditMember(member)}
                      aria-label={`Edit ${member.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBlock(member)}
                      title={member.isBlocked ? 'Unblock telecaller' : 'Block telecaller'}
                      aria-label={member.isBlocked ? `Unblock ${member.name}` : `Block ${member.name}`}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                        member.isBlocked
                          ? 'bg-[#e7fce3] text-[#008069] hover:bg-[#d9fdd3]'
                          : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                      }`}
                    >
                      {member.isBlocked ? (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldBan className="h-3.5 w-3.5" />
                      )}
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
