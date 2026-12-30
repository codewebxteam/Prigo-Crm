import { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  NotebookPen,
  RefreshCw,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  LEAD_STATUSES,
  STATUS_BADGE_STYLES,
} from '../../lib/crmUtils';
import type { Lead, LeadCategory, LeadStatus, TimelineEventType } from '../../types/crm';

interface LeadDetailsTimelinePaneProps {
  lead: Lead;
  onUpdateStatus: (leadId: string, newStatus: LeadStatus) => void;
  onUpdateCategory?: (leadId: string, newCategory: LeadCategory) => void;
  onSetFollowUp: (leadId: string, dateTime: string) => void;
  onAddCallNote: (leadId: string, note: string) => void;
  onClose: () => void;
  onReassignClick?: () => void;
}

const TIMELINE_ICON_STYLES: Record<
  TimelineEventType,
  { bg: string; icon: typeof MessageCircle }
> = {
  whatsapp_in: { bg: 'bg-emerald-100 text-emerald-700', icon: MessageCircle },
  whatsapp_out: { bg: 'bg-sky-100 text-sky-700', icon: Send },
  assigned: { bg: 'bg-indigo-100 text-indigo-700', icon: UserCheck },
  reassigned: { bg: 'bg-[#d9fdd3] text-[#075E54]', icon: ArrowLeftRight },
  status_change: { bg: 'bg-amber-100 text-amber-700', icon: RefreshCw },
  call_note: { bg: 'bg-slate-200 text-slate-700', icon: NotebookPen },
  followup_set: { bg: 'bg-purple-100 text-purple-700', icon: CalendarClock },
  ai_reply: { bg: 'bg-teal-100 text-teal-700', icon: Sparkles },
  ai_handoff: { bg: 'bg-emerald-100 text-[#075E54]', icon: UserCheck },
};

export function LeadDetailsTimelinePane({
  lead,
  onUpdateStatus,
  onUpdateCategory,
  onSetFollowUp,
  onAddCallNote,
  onClose,
  onReassignClick,
}: LeadDetailsTimelinePaneProps) {
  const [noteInput, setNoteInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState(lead.nextFollowUp ?? '');

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    onAddCallNote(lead.id, trimmed);
    setNoteInput('');
  };

  const handleFollowUpSave = () => {
    if (!followUpInput) return;
    onSetFollowUp(lead.id, followUpInput);
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#e9edef] bg-white lg:w-96 shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between bg-[#008069] px-4 py-3 text-white lg:border-b lg:border-[#e9edef] lg:bg-[#f0f2f5] lg:text-[#111b21]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to chat"
            className="rounded-full p-1 text-white hover:bg-white/15 lg:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h3 className="text-[15px] font-semibold">Lead &amp; Timeline</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close timeline panel"
          className="hidden rounded-lg p-1.5 text-[#54656f] hover:bg-black/5 lg:inline-flex"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {onReassignClick && (
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0 text-xs">
              <p className="text-[11px] text-[#667781]">Assigned to</p>
              <p className="truncate font-semibold text-[#111b21]">{lead.assignedToName}</p>
            </div>
            <button
              type="button"
              onClick={onReassignClick}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#e7fce3] px-3 py-1.5 text-xs font-semibold text-[#008069] transition hover:bg-[#d9fdd3]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Reassign
            </button>
          </div>
        )}

        {(lead.company || lead.city) && (
          <div className="flex flex-wrap gap-3 px-4 py-3 text-xs text-slate-600">
            {lead.company && (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {lead.company}
              </span>
            )}
            {lead.city && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {lead.city}
              </span>
            )}
          </div>
        )}

        {/* Status & Follow-up Controls */}
        <div className="p-4 space-y-4">
          {onUpdateCategory && (
            <div>
              <p className="mb-1.5 block text-xs font-semibold text-slate-700">
                Lead Category
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {LEAD_CATEGORIES.map((cat) => {
                  const isActive = lead.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        if (!isActive) onUpdateCategory(lead.id, cat);
                      }}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold ring-1 ring-inset transition ${
                        isActive
                          ? CATEGORY_BADGE_STYLES[cat]
                          : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="lead-status-select"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Lead Status
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {LEAD_STATUSES.map((status) => {
                const isActive = lead.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      if (!isActive) onUpdateStatus(lead.id, status);
                    }}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset transition ${
                      isActive
                        ? STATUS_BADGE_STYLES[status]
                        : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>{status}</span>
                    {isActive && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="followup-datetime"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Next Follow-up Date &amp; Time
            </label>
            <div className="flex gap-2">
              <input
                id="followup-datetime"
                type="datetime-local"
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={handleFollowUpSave}
                disabled={!followUpInput}
                className="rounded-lg bg-[#008069] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        {/* Add Call / Discussion Note */}
        <form onSubmit={handleNoteSubmit} className="p-4 space-y-2">
          <label
            htmlFor="call-note-input"
            className="block text-xs font-semibold text-slate-700"
          >
            Add Call / Discussion Note
          </label>
          <textarea
            id="call-note-input"
            rows={2}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Kya baat hui? (e.g. Customer asked for GST invoice & callback at 4 PM)"
            className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="submit"
            disabled={!noteInput.trim()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#00a884] px-3 py-2 text-xs font-semibold text-white hover:bg-[#008069] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <NotebookPen className="h-3.5 w-3.5" />
            Log Note to Timeline
          </button>
        </form>

        {/* Chronological Timeline */}
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Activity Timeline ({lead.timeline.length})
            </h4>
            <Clock className="h-3.5 w-3.5 text-slate-400" />
          </div>

          <ol className="relative space-y-4 border-l border-slate-200 pl-4">
            {[...lead.timeline].reverse().map((event) => {
              const style = TIMELINE_ICON_STYLES[event.type];
              const Icon = style.icon;

              return (
                <li key={event.id} className="relative">
                  <span
                    className={`absolute -left-[25px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-white ${style.bg}`}
                  >
                    <Icon className="h-3 w-3" />
                  </span>
                  <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-100">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">{event.title}</p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {event.description}
                    </p>
                    <p className="mt-1.5 text-[10px] font-medium text-slate-400">
                      {event.actor} • {event.timestamp}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </aside>
  );
}
