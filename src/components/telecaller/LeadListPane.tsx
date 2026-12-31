import { useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCheck,
  CheckSquare,
  MessageSquarePlus,
  Search,
  Send,
  X,
} from 'lucide-react';
import { ContactAvatar } from '../common/ContactAvatar';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  LEAD_STATUSES,
  STATUS_BADGE_STYLES,
  formatFollowUpLabel,
  isFollowUpOverdue,
  isFollowUpToday,
} from '../../lib/crmUtils';
import type { Lead, LeadCategory, LeadFilter, TeamMember } from '../../types/crm';

interface LeadListPaneProps {
  leads: Lead[];
  todayFollowUpsCount: number;
  selectedLeadId: string;
  searchQuery: string;
  statusFilter: LeadFilter;
  onSelectLead: (leadId: string) => void;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (filter: LeadFilter) => void;
  categoryFilter?: 'All' | LeadCategory;
  onCategoryFilterChange?: (cat: 'All' | LeadCategory) => void;
  teamMembers?: TeamMember[];
  ownerFilter?: string;
  onOwnerFilterChange?: (ownerId: string) => void;
  onStartBroadcast?: (leadIds: string[]) => void;
  onNewChatClick?: () => void;
}

export function LeadListPane({
  leads,
  todayFollowUpsCount,
  selectedLeadId,
  searchQuery,
  statusFilter,
  onSelectLead,
  onSearchChange,
  onStatusFilterChange,
  categoryFilter = 'All',
  onCategoryFilterChange,
  teamMembers,
  ownerFilter,
  onOwnerFilterChange,
  onStartBroadcast,
  onNewChatClick,
}: LeadListPaneProps) {
  const filterOptions: LeadFilter[] = ['All', 'Today Follow-ups', ...LEAD_STATUSES];
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const visibleIds = leads.map((l) => l.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds([]);
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#e9edef] bg-white lg:w-84 xl:w-92 shrink-0">
      {/* Search + WhatsApp Filter Chips */}
      <div className="border-b border-[#e9edef] bg-white px-3 py-2.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#54656f]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search or start new chat"
              aria-label="Search assigned leads"
              className="w-full rounded-full bg-[#f0f2f5] py-2 pl-10 pr-4 text-[13px] text-[#111b21] placeholder:text-[#54656f] focus:outline-none focus:ring-2 focus:ring-[#00a884]/30"
            />
          </div>

          {teamMembers && onOwnerFilterChange && (
            <select
              aria-label="Filter by telecaller"
              value={ownerFilter ?? 'all'}
              onChange={(e) => onOwnerFilterChange(e.target.value)}
              className="max-w-28 shrink-0 rounded-full bg-[#f0f2f5] px-2.5 py-2 text-[11px] font-semibold text-[#111b21] focus:outline-none focus:ring-2 focus:ring-[#00a884]/30"
            >
              <option value="all">All Team</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name.split(' ')[0]}
                </option>
              ))}
            </select>
          )}

          {onNewChatClick && (
            <button
              type="button"
              onClick={onNewChatClick}
              title="New WhatsApp Chat"
              aria-label="New WhatsApp Chat"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-white shadow-2xs transition hover:bg-[#008069]"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
          )}

          {onStartBroadcast && (
            <button
              type="button"
              onClick={() => {
                if (selectMode) exitSelectMode();
                else setSelectMode(true);
              }}
              title={selectMode ? 'Cancel selection' : 'Select multiple for bulk message'}
              aria-label={selectMode ? 'Cancel multi-select' : 'Select leads for broadcast'}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                selectMode
                  ? 'bg-[#008069] text-white'
                  : 'bg-[#f0f2f5] text-[#008069] hover:bg-[#e7fce3]'
              }`}
            >
              {selectMode ? <X className="h-4 w-4" /> : <CheckSquare className="h-4 w-4" />}
            </button>
          )}
        </div>

        {onCategoryFilterChange && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(['All', ...LEAD_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onCategoryFilterChange(cat)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition ${
                    active
                      ? cat === 'All'
                        ? 'bg-[#075E54] text-white ring-[#075E54]'
                        : CATEGORY_BADGE_STYLES[cat]
                      : 'bg-white text-[#54656f] ring-[#e9edef] hover:bg-[#f0f2f5]'
                  }`}
                >
                  {cat === 'All' ? 'All Categories' : cat}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {filterOptions.map((filter) => {
            const active = statusFilter === filter;
            const isTodayChip = filter === 'Today Follow-ups';

            return (
              <button
                key={filter}
                type="button"
                onClick={() => onStatusFilterChange(filter)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? isTodayChip
                      ? 'bg-[#008069] text-white shadow-xs'
                      : 'bg-[#e7fce3] text-[#008069]'
                    : isTodayChip
                      ? 'bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-200 hover:bg-purple-100'
                      : 'bg-[#f0f2f5] text-[#54656f] hover:bg-[#e9edef]'
                }`}
              >
                {isTodayChip && <CalendarClock className="h-3.5 w-3.5" />}
                <span>{filter}</span>
                {isTodayChip && (
                  <span
                    className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                      active
                        ? 'bg-[#25D366] text-[#075E54]'
                        : 'bg-purple-600 text-white'
                    }`}
                  >
                    {todayFollowUpsCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selection Action Bar */}
      {selectMode && onStartBroadcast && (
        <div className="flex items-center justify-between gap-2 border-b border-[#008069]/20 bg-[#e7fce3] px-3 py-2 text-xs">
          <button
            type="button"
            onClick={handleToggleAllVisible}
            className="inline-flex items-center gap-1.5 font-semibold text-[#075E54] hover:underline"
          >
            <span
              className={`flex h-4 w-4 items-center justify-center rounded border ${
                allVisibleSelected
                  ? 'border-[#008069] bg-[#008069] text-white'
                  : 'border-[#008069] bg-white'
              }`}
            >
              {allVisibleSelected && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            {allVisibleSelected ? 'Deselect All' : 'Select All'}
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => {
              onStartBroadcast(selectedIds);
              exitSelectMode();
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#008069] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#075E54] disabled:bg-slate-300"
          >
            <Send className="h-3 w-3" />
            Send ({selectedIds.length})
          </button>
        </div>
      )}

      {/* Contextual bar when viewing Today Follow-ups */}
      {!selectMode && statusFilter === 'Today Follow-ups' && (
        <div className="flex items-center justify-between border-b border-[#e9edef] bg-[#e7fce3]/60 px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#008069]">
            <CalendarClock className="h-3.5 w-3.5" />
            Today Follow-ups ({leads.length})
          </span>
          <button
            type="button"
            onClick={() => onStatusFilterChange('All')}
            className="text-[11px] font-medium text-[#54656f] hover:text-[#111b21]"
          >
            Show All
          </button>
        </div>
      )}

      {/* WhatsApp-Style Chats List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#f0f2f5]">
        {leads.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center px-6 text-center">
            <CalendarClock className="mb-2 h-6 w-6 text-[#aebac1]" />
            <p className="text-sm font-medium text-[#111b21]">
              {statusFilter === 'Today Follow-ups'
                ? 'No follow-ups scheduled for today'
                : 'No chats found'}
            </p>
            <p className="mt-1 text-xs text-[#667781]">
              {statusFilter === 'Today Follow-ups'
                ? 'Schedule a follow-up from any lead timeline to see it here.'
                : 'Try clearing your search or status filter.'}
            </p>
          </div>
        ) : (
          leads.map((lead) => {
            const isSelected = lead.id === selectedLeadId;
            const isChecked = selectedIds.includes(lead.id);
            const hasUnread = lead.unreadCount > 0;
            const dueToday = isFollowUpToday(lead.nextFollowUp);
            const overdue = isFollowUpOverdue(lead.nextFollowUp);

            return (
              <button
                key={lead.id}
                type="button"
                onClick={() => {
                  if (selectMode) toggleSelect(lead.id);
                  else onSelectLead(lead.id);
                }}
                className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition active:bg-[#e9edef] ${
                  selectMode && isChecked
                    ? 'bg-[#e7fce3]/50'
                    : isSelected
                      ? 'lg:bg-[#f0f2f5]'
                      : 'hover:bg-[#f5f6f6]'
                }`}
              >
                {selectMode && (
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      isChecked
                        ? 'border-[#008069] bg-[#008069] text-white'
                        : 'border-[#cbd5e1] bg-white'
                    }`}
                  >
                    {isChecked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                )}

                <ContactAvatar
                  name={lead.name}
                  phone={lead.phone}
                  size="lg"
                  highlighted={isSelected}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-semibold text-[#111b21]">
                      {lead.name}
                    </span>
                    <span
                      className={`shrink-0 text-[11px] ${
                        hasUnread ? 'font-semibold text-[#25D366]' : 'text-[#667781]'
                      }`}
                    >
                      {lead.lastActivityAt}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p
                      className={`flex min-w-0 items-center gap-1 text-[13px] ${
                        hasUnread ? 'font-medium text-[#111b21]' : 'text-[#667781]'
                      }`}
                    >
                      {lead.lastMessageSender &&
                        lead.lastMessageSender !== 'customer' && (
                          <span
                            className="inline-flex shrink-0 items-center"
                            title={
                              lead.lastMessageDeliveryStatus === 'failed'
                                ? 'Failed to deliver'
                                : lead.lastMessageDeliveryStatus === 'read'
                                  ? 'Read'
                                  : lead.lastMessageDeliveryStatus === 'delivered'
                                    ? 'Delivered'
                                    : 'Sent'
                            }
                            aria-label={
                              lead.lastMessageDeliveryStatus === 'failed'
                                ? 'Failed to deliver'
                                : lead.lastMessageDeliveryStatus === 'read'
                                  ? 'Read'
                                  : lead.lastMessageDeliveryStatus === 'delivered'
                                    ? 'Delivered'
                                    : 'Sent'
                            }
                          >
                            {lead.lastMessageDeliveryStatus === 'failed' ? (
                              <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                            ) : lead.lastMessageDeliveryStatus === 'read' ? (
                              <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb]" />
                            ) : lead.lastMessageDeliveryStatus === 'delivered' ? (
                              <CheckCheck className="h-3.5 w-3.5 text-[#8696a0]" />
                            ) : (
                              <Check className="h-3.5 w-3.5 text-[#8696a0]" />
                            )}
                          </span>
                        )}
                      <span className="truncate">{lead.lastMessagePreview}</span>
                    </p>
                    {hasUnread && (
                      <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[11px] font-bold text-white">
                        {lead.unreadCount}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {lead.category && (
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                          CATEGORY_BADGE_STYLES[lead.category]
                        }`}
                      >
                        {lead.category}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                        STATUS_BADGE_STYLES[lead.status]
                      }`}
                    >
                      {lead.status}
                    </span>
                    {teamMembers && (
                      <span className="inline-flex items-center rounded-full bg-[#f0f2f5] px-2 py-0.5 text-[10px] font-medium text-[#54656f]">
                        {lead.assignedToName.split(' ')[0]}
                      </span>
                    )}
                    {lead.nextFollowUp && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          dueToday
                            ? 'bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-200'
                            : overdue
                              ? 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" />
                        {formatFollowUpLabel(lead.nextFollowUp)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
