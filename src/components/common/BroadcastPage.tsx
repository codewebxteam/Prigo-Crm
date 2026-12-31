import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  formatFileSize,
  isFollowUpToday,
} from '../../lib/crmUtils';
import type {
  Lead,
  LeadCategory,
  MediaAttachment,
  MediaType,
  QuickReplyTemplate,
} from '../../types/crm';

interface BroadcastPageProps {
  availableLeads: Lead[];
  initialSelectedIds: string[];
  templates: QuickReplyTemplate[];
  senderLabel: string;
  onSendBroadcast: (
    leadIds: string[],
    text: string,
    attachment?: MediaAttachment,
    rawFile?: File
  ) => void | Promise<void>;
  onBack: () => void;
}

type RecipientQuickPreset =
  | 'All'
  | 'Today Follow-ups'
  | 'Interested'
  | 'Follow-up'
  | 'New'
  | LeadCategory;

function personalize(text: string, leadName: string): string {
  const firstName = leadName.trim().split(/\s+/)[0] || leadName;
  return text.replace(/\{\{\s*name\s*\}\}/gi, firstName);
}

export function BroadcastPage({
  availableLeads,
  initialSelectedIds,
  templates,
  senderLabel,
  onSendBroadcast,
  onBack,
}: BroadcastPageProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);
  const [showPicker, setShowPicker] = useState(initialSelectedIds.length === 0);
  const [mode, setMode] = useState<'custom' | 'template'>('custom');
  const [messageText, setMessageText] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id ?? '');
  const [attachment, setAttachment] = useState<MediaAttachment | null>(null);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [sentCount, setSentCount] = useState<number | null>(null);
  const [sentRecipients, setSentRecipients] = useState<Lead[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const sendingRef = useRef(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const selectedLeads = useMemo(
    () => availableLeads.filter((l) => selectedIds.includes(l.id)),
    [availableLeads, selectedIds]
  );

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId]
  );

  const rawText = mode === 'template' ? (activeTemplate?.text ?? '') : messageText;
  const previewLead = selectedLeads[0] ?? availableLeads[0];
  const previewText = rawText.trim()
    ? personalize(rawText.trim(), previewLead?.name ?? 'Customer')
    : '';

  const canSend =
    selectedIds.length > 0 && (rawText.trim().length > 0 || Boolean(attachment));

  const toggleLead = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applyPreset = (preset: RecipientQuickPreset) => {
    const matched = availableLeads.filter((l) => {
      if (l.status === 'Not Interested') return false;
      if (preset === 'All') return true;
      if (preset === 'Today Follow-ups') return isFollowUpToday(l.nextFollowUp);
      if (LEAD_CATEGORIES.includes(preset as LeadCategory)) return l.category === preset;
      return l.status === preset;
    });
    setSelectedIds(matched.map((l) => l.id));
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>, type: MediaType) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachment({
      id: `b-att-${Date.now()}`,
      type,
      name: file.name,
      size: formatFileSize(file.size),
      url: URL.createObjectURL(file),
      mimeType: file.type,
    });
    setRawFile(file);
    e.target.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSendError(null);
    try {
      await onSendBroadcast(
        selectedIds,
        rawText.trim(),
        attachment ?? undefined,
        rawFile ?? undefined
      );
      setSentRecipients(selectedLeads);
      setSentCount(selectedLeads.length);
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Failed to send broadcast message'
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#075E54] via-[#008069] to-[#008f75] px-4 py-3 text-white shadow-xs lg:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold leading-tight sm:text-base">
              Broadcast Message
            </h1>
            <p className="truncate text-[11px] text-white/80">
              {selectedIds.length} selected • {senderLabel}
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        {sentCount !== null ? (
          /* Sent Success Screen */
          <div className="mx-auto max-w-md rounded-2xl border border-[#e9edef] bg-white p-6 text-center shadow-2xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e7fce3] text-[#008069]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-3 text-lg font-bold text-[#111b21]">
              Sent to {sentCount} {sentCount === 1 ? 'Lead' : 'Leads'}
            </h2>
            <p className="mt-1 text-xs text-[#667781]">
              Saved individually in each lead&apos;s WhatsApp chat &amp; timeline.
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {sentRecipients.slice(0, 12).map((l) => (
                <span
                  key={l.id}
                  className="rounded-full bg-[#f0f2f5] px-2.5 py-1 text-[11px] font-medium text-[#111b21]"
                >
                  {l.name}
                </span>
              ))}
              {sentRecipients.length > 12 && (
                <span className="rounded-full bg-[#e7fce3] px-2.5 py-1 text-[11px] font-semibold text-[#008069]">
                  +{sentRecipients.length - 12} more
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onBack}
              className="mt-5 w-full rounded-xl bg-[#008069] py-2.5 text-xs font-semibold text-white hover:bg-[#075E54]"
            >
              Back to Chats
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSend}
            className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-12 lg:items-start"
          >
            {/* Left: Recipients + Compose */}
            <div className="space-y-4 lg:col-span-7">
              {/* Recipients Card */}
              <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                    <Users className="h-4 w-4 text-[#008069]" />
                    Recipients ({selectedIds.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowPicker((v) => !v)}
                    className="text-xs font-semibold text-[#008069] hover:underline"
                  >
                    {showPicker ? 'Hide List' : 'Edit Recipients'}
                  </button>
                </div>

                {/* Selected Chips */}
                {selectedLeads.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedLeads.map((l) => (
                      <span
                        key={l.id}
                        className="inline-flex items-center gap-1 rounded-full bg-[#e7fce3] py-1 pl-2.5 pr-1.5 text-[11px] font-semibold text-[#075E54]"
                      >
                        {l.name}
                        <button
                          type="button"
                          onClick={() => toggleLead(l.id)}
                          aria-label={`Remove ${l.name}`}
                          className="rounded-full p-0.5 hover:bg-black/10"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {showPicker && (
                  <div className="space-y-2.5 border-t border-[#f0f2f5] pt-3">
                    {/* Quick Preset Selection */}
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      {(
                        [
                          ...LEAD_CATEGORIES,
                          'Today Follow-ups',
                          'Follow-up',
                          'Interested',
                          'New',
                          'All',
                        ] as RecipientQuickPreset[]
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            LEAD_CATEGORIES.includes(preset as LeadCategory)
                              ? `${CATEGORY_BADGE_STYLES[preset as LeadCategory]} ring-1 ring-inset`
                              : 'bg-[#f0f2f5] text-[#111b21] hover:bg-[#e7fce3] hover:text-[#008069]'
                          }`}
                        >
                          + {preset}
                        </button>
                      ))}
                      {selectedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedIds([])}
                          className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="max-h-56 divide-y divide-[#f0f2f5] overflow-y-auto rounded-xl border border-[#e9edef]">
                      {availableLeads.map((lead) => {
                        const checked = selectedIds.includes(lead.id);
                        return (
                          <button
                            key={lead.id}
                            type="button"
                            onClick={() => toggleLead(lead.id)}
                            className={`flex w-full items-center justify-between gap-2.5 px-3 py-2 text-left transition ${
                              checked ? 'bg-[#e7fce3]/40' : 'hover:bg-[#f5f6f6]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border ${
                                  checked
                                    ? 'border-[#008069] bg-[#008069] text-white'
                                    : 'border-[#cbd5e1] bg-white'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#111b21]">
                                  {lead.name}
                                  {lead.category && (
                                    <span
                                      className={`ml-1.5 inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold ring-1 ring-inset ${
                                        CATEGORY_BADGE_STYLES[lead.category]
                                      }`}
                                    >
                                      {lead.category}
                                    </span>
                                  )}
                                </p>
                                <p className="truncate text-[10px] text-[#667781]">
                                  {lead.phone} • {lead.status}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Message Composer Card */}
              <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-full bg-[#f0f2f5] p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setMode('custom')}
                      className={`rounded-full px-3 py-1 transition ${
                        mode === 'custom'
                          ? 'bg-white text-[#008069] shadow-2xs'
                          : 'text-[#54656f]'
                      }`}
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('template')}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                        mode === 'template'
                          ? 'bg-white text-[#008069] shadow-2xs'
                          : 'text-[#54656f]'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      Template
                    </button>
                  </div>

                  {mode === 'custom' && (
                    <button
                      type="button"
                      onClick={() =>
                        setMessageText((t) => (t ? `${t} {{name}}` : 'Hi {{name}}, '))
                      }
                      className="rounded-full bg-[#e7fce3] px-2.5 py-1 text-[10px] font-bold text-[#008069]"
                    >
                      + {'{{name}}'}
                    </button>
                  )}
                </div>

                {mode === 'custom' ? (
                  <textarea
                    rows={4}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Type message (use {{name}} for personalization)..."
                    className="w-full resize-y rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3.5 py-2.5 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00a884]/20"
                  />
                ) : (
                  <div className="space-y-2">
                    {templates.map((tpl) => {
                      const active = tpl.id === selectedTemplateId;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setSelectedTemplateId(tpl.id)}
                          className={`block w-full rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-[#008069] bg-[#e7fce3]/50'
                              : 'border-[#e9edef] bg-[#f8fafb] hover:bg-[#f0f2f5]'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#008069]">{tpl.label}</p>
                          <p className="mt-0.5 text-xs text-[#54656f]">{tpl.text}</p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Media Attach Bar */}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e, 'image')}
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e, 'video')}
                />
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e, 'pdf')}
                />

                {attachment ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#e7fce3] px-3 py-2 text-xs">
                    <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[#075E54]">
                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{attachment.name}</span>
                      <span className="shrink-0 font-normal text-[#008069]">
                        ({attachment.size})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label="Remove attachment"
                      className="rounded-full p-1 text-[#075E54] hover:bg-black/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-sky-600" />
                      Image
                    </button>
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                    >
                      <Film className="h-3.5 w-3.5 text-purple-600" />
                      Video
                    </button>
                    <button
                      type="button"
                      onClick={() => pdfInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                    >
                      <FileText className="h-3.5 w-3.5 text-rose-600" />
                      PDF
                    </button>
                  </div>
                )}

                <p className="text-[10px] text-[#667781]">
                  24h+ inactive leads require an approved WhatsApp Template when live API is connected.
                </p>
              </section>

              {sendError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {sendError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={sending}
                  onClick={onBack}
                  className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#111b21] ring-1 ring-[#e9edef] hover:bg-[#f0f2f5] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSend || sending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {sending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Sending to {selectedIds.length}...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      Send to {selectedIds.length}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right: Live WhatsApp Bubble Preview */}
            <aside className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs">
                <div className="border-b border-[#e9edef] bg-[#f8fafb] px-4 py-2.5 text-xs font-bold text-[#54656f]">
                  Preview ({previewLead?.name ?? 'Lead'})
                </div>
                <div className="wa-chat-bg min-h-48 p-4">
                  {previewText || attachment ? (
                    <div className="ml-auto max-w-[90%] rounded-xl rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[#111b21] shadow-xs">
                      {attachment && (
                        <div className="mb-1.5">
                          {attachment.type === 'image' && (
                            <img
                              src={attachment.url}
                              alt={attachment.name}
                              className="max-h-40 w-auto rounded-lg object-cover"
                            />
                          )}
                          {attachment.type === 'video' && (
                            <video
                              src={attachment.url}
                              controls
                              className="max-h-40 w-full rounded-lg bg-black"
                            />
                          )}
                          {attachment.type === 'pdf' && (
                            <div className="flex items-center gap-2 rounded-lg bg-black/5 p-2 text-xs">
                              <FileText className="h-4 w-4 text-rose-600" />
                              <span className="truncate font-semibold">
                                {attachment.name}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                      {previewText && (
                        <p className="whitespace-pre-wrap text-[13px] leading-snug">
                          {previewText}
                        </p>
                      )}
                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                        <span>Now</span>
                        <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb]" />
                      </div>
                    </div>
                  ) : (
                    <p className="py-12 text-center text-xs text-[#667781]">
                      Message preview appears here
                    </p>
                  )}
                </div>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
