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
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  normalizeDepartment,
} from '../../lib/crmUtils';
import type { Lead, LeadCategory, ManagerProfile, TeamMember } from '../../types/crm';

interface AdminManagersPageProps {
  managers: ManagerProfile[];
  telecallers: TeamMember[];
  leads: Lead[];
  onAddClick: () => void;
  onViewManager: (manager: ManagerProfile) => void;
  onEditManager: (manager: ManagerProfile) => void;
  onToggleManagerActive: (manager: ManagerProfile) => void;
  onToggleBlockManager: (manager: ManagerProfile) => void;
}

type ManagerFilter = 'All' | 'Active' | 'Paused' | 'Blocked';

export function AdminManagersPage({
  managers,
  telecallers,
  leads,
  onAddClick,
  onViewManager,
  onEditManager,
  onToggleManagerActive,
  onToggleBlockManager,
}: AdminManagersPageProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ManagerFilter>('All');
  const [deptFilter, setDeptFilter] = useState<'All' | LeadCategory>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return managers.filter((mg) => {
      const dept = normalizeDepartment(mg.department);
      const matchesDept = deptFilter === 'All' || dept === deptFilter;
      const matchesFilter =
        filter === 'All' ||
        (filter === 'Active' && mg.isActive && !mg.isBlocked) ||
        (filter === 'Paused' && !mg.isActive && !mg.isBlocked) ||
        (filter === 'Blocked' && Boolean(mg.isBlocked));
      const matchesSearch =
        !q ||
        mg.name.toLowerCase().includes(q) ||
        mg.phone.toLowerCase().includes(q) ||
        mg.loginId.toLowerCase().includes(q) ||
        mg.department.toLowerCase().includes(q) ||
        mg.city.toLowerCase().includes(q);
      return matchesDept && matchesFilter && matchesSearch;
    });
  }, [managers, search, filter, deptFilter]);

  const activeCount = managers.filter((m) => m.isActive).length;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <div className="flex items-center justify-between gap-3 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div>
          <h1 className="text-base font-bold text-[#111b21]">
            Managers ({managers.length})
          </h1>
          <p className="text-[11px] text-[#667781]">{activeCount} active</p>
        </div>

        <button
          type="button"
          onClick={onAddClick}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#008069] px-4 text-xs font-semibold text-white hover:bg-[#075E54]"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Add Manager</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>

      <div className="border-b border-[#e9edef] bg-white px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 gap-2 sm:max-w-md">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667781]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, login ID..."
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
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(['All', 'Active', 'Paused', 'Blocked'] as ManagerFilter[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  filter === opt
                    ? opt === 'Blocked'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#008069] text-white'
                    : opt === 'Blocked'
                      ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        {filtered.length === 0 ? (
          <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-[#e9edef] bg-white p-8 text-center">
            <Shield className="mx-auto mb-2 h-8 w-8 text-[#aebac1]" />
            <p className="text-sm font-semibold text-[#111b21]">No managers found</p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-6xl gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((mg) => {
              const members = telecallers.filter((t) => t.managerId === mg.id);
              const memberIds = new Set(members.map((m) => m.id));
              const mgLeads = leads.filter((l) => memberIds.has(l.assignedToId));
              const converted = mgLeads.filter((l) => l.status === 'Converted').length;
              const rate =
                mgLeads.length > 0 ? Math.round((converted / mgLeads.length) * 100) : 0;
              const initials = mg.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('');

              return (
                <section
                  key={mg.id}
                  className="flex flex-col rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs transition hover:border-[#00a884]/40 hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewManager(mg)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                          mg.isActive
                            ? 'bg-[#d9fdd3] text-[#075E54]'
                            : 'bg-[#f0f2f5] text-[#667781]'
                        }`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-bold text-[#111b21]">
                          {mg.name}
                        </h2>
                        {(() => {
                          const dept = normalizeDepartment(mg.department);
                          return dept ? (
                            <span
                              className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                                CATEGORY_BADGE_STYLES[dept]
                              }`}
                            >
                              {dept} Team
                            </span>
                          ) : (
                            <p className="truncate text-[11px] text-[#667781]">
                              {mg.department || 'Unassigned Dept'}
                            </p>
                          );
                        })()}
                      </div>
                    </button>

                    {mg.isBlocked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                        <ShieldBan className="h-3 w-3" />
                        Blocked
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleManagerActive(mg)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition ${
                          mg.isActive
                            ? 'bg-[#e7fce3] text-[#008069] ring-[#008069]/20 hover:bg-[#d9fdd3]'
                            : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            mg.isActive ? 'bg-[#25D366]' : 'bg-slate-400'
                          }`}
                        />
                        {mg.isActive ? 'Active' : 'Paused'}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewManager(mg)}
                    className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#f8fafb] px-3 py-2 text-left text-[11px] ring-1 ring-[#e9edef] hover:bg-[#e7fce3]/40"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#54656f]">
                      <KeyRound className="h-3.5 w-3.5 text-[#008069]" />
                      <code className="font-mono font-semibold text-[#111b21]">
                        {mg.loginId}
                      </code>
                    </span>
                    <span className="text-[10px] font-medium text-[#667781]">
                      {mg.city}
                    </span>
                  </button>

                  <div className="mt-3 grid grid-cols-4 divide-x divide-[#f0f2f5] rounded-xl bg-[#f8fafb] py-2.5 text-center ring-1 ring-[#f0f2f5]">
                    <div>
                      <p className="text-sm font-bold tabular-nums text-[#111b21]">
                        {members.length}
                      </p>
                      <p className="text-[10px] text-[#667781]">Team</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold tabular-nums text-[#111b21]">
                        {mgLeads.length}
                      </p>
                      <p className="text-[10px] text-[#667781]">Leads</p>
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
                      onClick={() => onViewManager(mg)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#e7fce3] px-3 py-2 text-xs font-semibold text-[#008069] hover:bg-[#d9fdd3]"
                    >
                      Profile &amp; Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditManager(mg)}
                      aria-label={`Edit ${mg.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef] hover:text-[#111b21]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBlockManager(mg)}
                      title={mg.isBlocked ? 'Unblock manager' : 'Block manager'}
                      aria-label={mg.isBlocked ? `Unblock ${mg.name}` : `Block ${mg.name}`}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                        mg.isBlocked
                          ? 'bg-[#e7fce3] text-[#008069] hover:bg-[#d9fdd3]'
                          : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                      }`}
                    >
                      {mg.isBlocked ? (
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
