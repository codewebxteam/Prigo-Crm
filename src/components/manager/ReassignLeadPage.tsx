import { useRef, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, CheckCircle2, Loader2 } from 'lucide-react';
import { STATUS_BADGE_STYLES } from '../../lib/crmUtils';
import type { Lead, TeamMember } from '../../types/crm';

interface ReassignLeadPageProps {
  lead: Lead;
  teamMembers: TeamMember[];
  leadCountsByOwner: Record<string, number>;
  onConfirm: (leadId: string, toMemberId: string, note: string) => void | Promise<void>;
  onBack: () => void;
}

export function ReassignLeadPage({
  lead,
  teamMembers,
  leadCountsByOwner,
  onConfirm,
  onBack,
}: ReassignLeadPageProps) {
  const candidates = teamMembers.filter((m) => m.id !== lead.assignedToId);
  const [targetId, setTargetId] = useState(candidates[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const resolvedTargetId = candidates.some((m) => m.id === targetId)
    ? targetId
    : (candidates[0]?.id ?? '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedTargetId || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await onConfirm(lead.id, resolvedTargetId, note.trim());
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <div className="flex items-center gap-2.5 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#111b21] hover:bg-[#f0f2f5]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-base font-bold text-[#111b21]">Reassign Lead</h1>
          <p className="text-[11px] text-[#667781]">{lead.name}</p>
        </div>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <form onSubmit={handleSubmit} className="mx-auto max-w-xl space-y-4">
          {/* Current Lead Card */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[#111b21]">{lead.name}</p>
                <p className="text-xs text-[#667781]">
                  {lead.phone}
                  {lead.company ? ` • ${lead.company}` : ''}
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                  STATUS_BADGE_STYLES[lead.status]
                }`}
              >
                {lead.status}
              </span>
            </div>
            <div className="mt-3 rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs">
              <span className="text-[#667781]">Currently assigned to: </span>
              <strong className="text-[#111b21]">{lead.assignedToName}</strong>
            </div>
          </section>

          {/* Select New Owner */}
          <section className="space-y-2.5 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#667781]">
              Transfer To
            </h2>

            {candidates.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#667781]">
                No other telecallers available.
              </p>
            ) : (
              <div className="space-y-2">
                {candidates.map((m) => {
                  const selected = m.id === resolvedTargetId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTargetId(m.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                        selected
                          ? 'border-[#008069] bg-[#e7fce3]/60 ring-1 ring-[#008069]/30'
                          : 'border-[#e9edef] bg-[#f8fafb] hover:bg-[#f0f2f5]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#111b21]">
                          {m.name}
                          <span
                            className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              m.experience === 'Experienced'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {m.experience}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#667781]">
                          {leadCountsByOwner[m.id] ?? 0} leads •{' '}
                          {m.isActive ? 'Active' : 'Paused'}
                        </p>
                      </div>
                      {selected && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#008069]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Optional Note */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs">
            <label
              htmlFor="reassign-note"
              className="mb-1.5 block text-xs font-semibold text-[#54656f]"
            >
              Handover Note (optional)
            </label>
            <input
              id="reassign-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Moving to senior closer"
              className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2.5 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
            />
          </section>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onBack}
              className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#111b21] ring-1 ring-[#e9edef] hover:bg-[#f0f2f5] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!resolvedTargetId || saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Reassigning...
                </>
              ) : (
                <>
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Confirm Reassign
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
