import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Check,
  CheckCheck,
  Clock,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Phone,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ContactAvatar } from '../common/ContactAvatar';
import { apiRequest } from '../../lib/api';
import { formatFileSize, getContactTemplateName } from '../../lib/crmUtils';
import type {
  ApprovedMetaTemplate,
  Lead,
  MediaAttachment,
  MediaType,
  MetaTemplatePayload,
  QuickReplyTemplate,
} from '../../types/crm';

interface WhatsAppChatPaneProps {
  lead: Lead;
  templates: QuickReplyTemplate[];
  enterToSend: boolean;
  isTimelineOpen: boolean;
  hasMoreMessages?: boolean;
  loadingOlder?: boolean;
  onLoadOlder?: () => void;
  onSendMessage: (
    leadId: string,
    text: string,
    attachment?: MediaAttachment,
    rawFile?: File,
    template?: MetaTemplatePayload
  ) => void | Promise<void>;
  onPreviewMedia: (attachment: MediaAttachment) => void;
  onBackToList?: () => void;
  onToggleTimeline: () => void;
  onReassignClick?: () => void;
}

export function WhatsAppChatPane({
  lead,
  templates,
  enterToSend,
  isTimelineOpen,
  hasMoreMessages = false,
  loadingOlder = false,
  onLoadOlder,
  onSendMessage,
  onPreviewMedia,
  onBackToList,
  onToggleTimeline,
  onReassignClick,
}: WhatsAppChatPaneProps) {
  const [messageText, setMessageText] = useState('');
  const [stagedAttachment, setStagedAttachment] = useState<MediaAttachment | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const sendingRef = useRef(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templateTab, setTemplateTab] = useState<'meta' | 'quick'>('meta');
  const [metaTemplates, setMetaTemplates] = useState<ApprovedMetaTemplate[]>([]);
  const [loadingMetaTemplates, setLoadingMetaTemplates] = useState(true);
  const [selectedMetaId, setSelectedMetaId] = useState<string | null>(null);
  const [metaVar1, setMetaVar1] = useState(() =>
    getContactTemplateName(lead.name, '')
  );

  useEffect(() => {
    let active = true;
    apiRequest<{ ok: boolean; templates: ApprovedMetaTemplate[] }>(
      '/api/whatsapp/templates?status=APPROVED'
    )
      .then((res) => {
        if (active && Array.isArray(res.templates)) {
          setMetaTemplates(res.templates);
        }
      })
      .catch(() => {
        // Keep quick reply snippets usable if Meta fetch fails
      })
      .finally(() => {
        if (active) setLoadingMetaTemplates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedMetaTpl =
    metaTemplates.find((t) => t.id === selectedMetaId) ?? null;

  const handleSendMetaTemplate = async (tpl: ApprovedMetaTemplate) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSendError(null);
    try {
      const resolvedName = metaVar1.trim() || getContactTemplateName(lead.name, 'Customer');
      await onSendMessage(lead.id, '', undefined, undefined, {
        name: tpl.name,
        languageCode: tpl.language,
        variableCount: tpl.variableCount,
        bodyParams: tpl.variableCount > 0 ? [resolvedName] : [],
        previewText: tpl.bodyText,
      });
      setSelectedMetaId(null);
      setShowTemplates(false);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send template');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lead.id, lead.messages.length]);

  const scrollToLatestInstant = () => {
    window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }, 120);
  };

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const handleViewportResize = () => {
      if (document.activeElement?.getAttribute('data-chat-composer') === 'true') {
        scrollToLatestInstant();
      }
    };
    vv.addEventListener('resize', handleViewportResize);
    return () => vv.removeEventListener('resize', handleViewportResize);
  }, []);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>, type: MediaType) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setStagedAttachment({
      id: `att-${Date.now()}`,
      type,
      name: file.name,
      size: formatFileSize(file.size),
      url: objectUrl,
      mimeType: file.type,
    });
    setStagedFile(file);
    setSendError(null);
    setShowAttachMenu(false);
    e.target.value = '';
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = messageText.trim();
    if ((!trimmed && !stagedAttachment) || sendingRef.current) return;

    sendingRef.current = true;
    setSending(true);
    setSendError(null);
    try {
      await onSendMessage(
        lead.id,
        trimmed,
        stagedAttachment ?? undefined,
        stagedFile ?? undefined
      );
      setMessageText('');
      setStagedAttachment(null);
      setStagedFile(null);
      setShowTemplates(false);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (enterToSend && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (!enterToSend && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <section className="wa-chat-bg flex h-full min-w-0 flex-1 flex-col">
      {/* Authentic WhatsApp Chat Header */}
      <div className="flex items-center justify-between gap-2 bg-[#008069] px-3 py-2.5 text-white shadow-xs lg:border-b lg:border-[#e9edef] lg:bg-[#f0f2f5] lg:px-4 lg:text-[#111b21]">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBackToList && (
            <button
              type="button"
              onClick={onBackToList}
              aria-label="Back to chats"
              className="rounded-full p-1.5 text-white hover:bg-white/15 lg:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <ContactAvatar
            name={lead.name}
            phone={lead.phone}
            size="md"
            className="ring-1 ring-white/25 lg:ring-black/5"
          />
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold leading-tight">
              {lead.name}
            </h2>
            <p className="truncate text-[11px] text-white/80 lg:text-[#667781]">
              {lead.phone} • {lead.status}
              {lead.category ? ` • ${lead.category}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onReassignClick && (
            <button
              type="button"
              onClick={onReassignClick}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/15 lg:h-auto lg:w-auto lg:gap-1.5 lg:rounded-lg lg:border lg:border-[#d1d7db] lg:bg-white lg:px-2.5 lg:py-1.5 lg:text-xs lg:font-medium lg:text-[#111b21] lg:hover:bg-slate-50"
              title="Reassign lead"
              aria-label="Reassign lead"
            >
              <ArrowLeftRight className="h-4 w-4 lg:h-3.5 lg:w-3.5 lg:text-[#008069]" />
              <span className="hidden lg:inline">Reassign</span>
            </button>
          )}

          <a
            href={`tel:${lead.phone.replace(/\s+/g, '')}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/15 lg:h-auto lg:w-auto lg:gap-1.5 lg:rounded-lg lg:border lg:border-[#d1d7db] lg:bg-white lg:px-2.5 lg:py-1.5 lg:text-xs lg:font-medium lg:text-[#111b21] lg:hover:bg-slate-50"
            title="Call lead"
            aria-label="Call lead"
          >
            <Phone className="h-4 w-4 lg:h-3.5 lg:w-3.5 lg:text-[#008069]" />
            <span className="hidden lg:inline">Call</span>
          </a>

          <button
            type="button"
            onClick={onToggleTimeline}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition lg:rounded-lg lg:border ${
              isTimelineOpen
                ? 'bg-[#25D366] text-[#075E54] lg:border-[#008069] lg:bg-[#008069] lg:text-white'
                : 'bg-white/15 text-white hover:bg-white/25 lg:border-[#d1d7db] lg:bg-white lg:text-[#111b21] lg:hover:bg-slate-50'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Timeline</span>
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 sm:px-5">
        {hasMoreMessages && onLoadOlder && (
          <div className="flex justify-center pb-1">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d1d7db] bg-white px-3.5 py-1 text-[11px] font-semibold text-[#008069] shadow-2xs transition hover:bg-[#f0f2f5] disabled:opacity-60"
            >
              {loadingOlder && <Loader2 className="h-3 w-3 animate-spin" />}
              {loadingOlder ? 'Loading...' : 'Load older messages'}
            </button>
          </div>
        )}
        {lead.messages.map((msg) => {
          const isOutgoing = msg.sender === 'telecaller' || msg.sender === 'bot';
          const isBot = msg.sender === 'bot';

          return (
            <div
              key={msg.id}
              className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[70%] rounded-xl px-3 py-2 shadow-xs ${
                  isOutgoing
                    ? 'rounded-tr-none bg-[#d9fdd3] text-[#111b21]'
                    : 'rounded-tl-none bg-white text-[#111b21]'
                }`}
              >
                {isBot && (
                  <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-[#008069]">
                    AI Bot
                  </p>
                )}
                {/* Attachment Rendering */}
                {msg.attachment && (
                  <div className="mb-1.5">
                    {msg.attachment.type === 'image' && (
                      <button
                        type="button"
                        onClick={() => onPreviewMedia(msg.attachment!)}
                        className="group relative block overflow-hidden rounded-lg border border-black/10"
                      >
                        <img
                          src={msg.attachment.url}
                          alt={msg.attachment.name}
                          className="max-h-60 w-auto object-cover transition group-hover:opacity-95"
                        />
                        <span className="mt-1 block truncate px-1 text-left text-[11px] text-[#54656f]">
                          {msg.attachment.name}
                        </span>
                      </button>
                    )}

                    {msg.attachment.type === 'video' && (
                      <div className="overflow-hidden rounded-lg border border-black/10 bg-black">
                        <video
                          src={msg.attachment.url}
                          controls
                          className="max-h-60 w-full"
                        />
                        <div className="flex items-center justify-between bg-[#111b21] px-2.5 py-1 text-[11px] text-slate-200">
                          <span className="truncate">{msg.attachment.name}</span>
                          <button
                            type="button"
                            onClick={() => onPreviewMedia(msg.attachment!)}
                            className="ml-2 shrink-0 text-[#25D366] hover:underline"
                          >
                            Expand
                          </button>
                        </div>
                      </div>
                    )}

                    {msg.attachment.type === 'pdf' && (
                      <button
                        type="button"
                        onClick={() => onPreviewMedia(msg.attachment!)}
                        className="flex w-full items-center gap-3 rounded-lg border border-black/5 bg-black/5 p-2.5 text-left transition hover:bg-black/10"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#111b21]">
                            {msg.attachment.name}
                          </p>
                          <p className="text-[11px] text-[#54656f]">
                            PDF • {msg.attachment.size}
                          </p>
                        </div>
                      </button>
                    )}
                  </div>
                )}

                {msg.text && (
                  <p className="whitespace-pre-wrap text-[14px] leading-snug">{msg.text}</p>
                )}

                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                  <span>{msg.timestamp}</span>
                  {isOutgoing &&
                    (msg.deliveryStatus === 'failed' ? (
                      <AlertCircle
                        className="h-3.5 w-3.5 text-rose-600"
                        aria-label="Failed to deliver"
                      />
                    ) : msg.deliveryStatus === 'read' ? (
                      <CheckCheck
                        className="h-3.5 w-3.5 text-[#53bdeb]"
                        aria-label="Read"
                      />
                    ) : msg.deliveryStatus === 'delivered' ? (
                      <CheckCheck
                        className="h-3.5 w-3.5 text-[#667781]"
                        aria-label="Delivered"
                      />
                    ) : (
                      <Check
                        className="h-3.5 w-3.5 text-[#667781]"
                        aria-label="Sent"
                      />
                    ))}
                </div>
                {isOutgoing && msg.deliveryStatus === 'failed' && (
                  <p className="mt-1 rounded-md bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-700">
                    Not delivered: {msg.deliveryError || 'Send an approved Template for new numbers (24h window).'}
                  </p>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Approved Meta Templates & Quick Replies Drawer */}
      {showTemplates && (
        <div className="max-h-80 overflow-y-auto border-t border-[#e9edef] bg-white px-3 py-2.5 sm:px-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[#f0f2f5] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setTemplateTab('meta');
                  setSelectedMetaId(null);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                  templateTab === 'meta'
                    ? 'bg-white text-[#008069] shadow-2xs'
                    : 'text-[#54656f]'
                }`}
              >
                <BadgeCheck className="h-3.5 w-3.5" />
                Approved Meta
                {metaTemplates.length > 0 && (
                  <span className="rounded-full bg-[#e7fce3] px-1.5 text-[9px] font-bold text-[#008069]">
                    {metaTemplates.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTemplateTab('quick');
                  setSelectedMetaId(null);
                }}
                className={`rounded-full px-3 py-1 transition ${
                  templateTab === 'quick'
                    ? 'bg-white text-[#008069] shadow-2xs'
                    : 'text-[#54656f]'
                }`}
              >
                Quick Replies
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedMetaId(null);
                setShowTemplates(false);
              }}
              className="text-xs font-medium text-[#667781] hover:text-[#111b21]"
            >
              Close
            </button>
          </div>

          {templateTab === 'meta' ? (
            loadingMetaTemplates && metaTemplates.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-5 text-xs text-[#667781]">
                <Loader2 className="h-4 w-4 animate-spin text-[#008069]" />
                Loading approved templates...
              </div>
            ) : metaTemplates.length === 0 ? (
              <p className="py-3 text-xs text-[#667781]">
                No approved Meta templates found. Approve templates from Admin Settings.
              </p>
            ) : selectedMetaTpl ? (
              <div className="space-y-2.5 rounded-xl border border-[#008069]/25 bg-[#f8fafb] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <code className="text-xs font-bold text-[#111b21]">
                      {selectedMetaTpl.name}
                    </code>
                    <span className="rounded-full bg-[#e7fce3] px-2 py-0.5 text-[9px] font-bold text-[#008069]">
                      {selectedMetaTpl.language} • APPROVED
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMetaId(null)}
                    className="text-[11px] font-semibold text-[#008069] hover:underline"
                  >
                    Change
                  </button>
                </div>

                <div className="rounded-lg bg-[#d9fdd3] px-3 py-2 text-xs leading-relaxed text-[#111b21]">
                  {selectedMetaTpl.bodyText.replaceAll(
                    '{{1}}',
                    metaVar1.trim() || getContactTemplateName(lead.name, 'Customer')
                  )}
                </div>

                {selectedMetaTpl.variableCount > 0 && (
                  <input
                    type="text"
                    value={metaVar1}
                    onChange={(e) => setMetaVar1(e.target.value)}
                    placeholder={getContactTemplateName(lead.name, 'Customer name')}
                    className="w-full rounded-lg border border-[#d1d7db] bg-white px-3 py-1.5 text-xs focus:border-[#008069] focus:outline-none"
                  />
                )}

                <button
                  type="button"
                  disabled={sending}
                  onClick={() => handleSendMetaTemplate(selectedMetaTpl)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#008069] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {sending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Sending Template...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      Send Template on WhatsApp
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {metaTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedMetaId(tpl.id);
                      setMetaVar1(getContactTemplateName(lead.name, ''));
                    }}
                    className="rounded-xl border border-[#e9edef] bg-[#f8fafb] p-2.5 text-left transition hover:border-[#00a884] hover:bg-[#e7fce3]/50"
                  >
                    <div className="flex flex-wrap items-center gap-1">
                      <code className="text-[11px] font-bold text-[#075E54]">
                        {tpl.name}
                      </code>
                      <span className="rounded-full bg-[#e7fce3] px-1.5 py-0.5 text-[9px] font-bold text-[#008069]">
                        {tpl.language}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#54656f]">
                      {tpl.bodyText}
                    </p>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {templates.length === 0 ? (
                <p className="col-span-full py-2 text-xs text-[#667781]">
                  No quick templates saved. Add one from Settings.
                </p>
              ) : (
                templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setMessageText(tpl.text);
                      setShowTemplates(false);
                    }}
                    className="rounded-xl border border-[#e9edef] bg-[#f0f2f5] p-2.5 text-left transition hover:border-[#00a884] hover:bg-[#e7fce3]/60"
                  >
                    <p className="text-xs font-semibold text-[#008069]">{tpl.label}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[#54656f]">
                      {tpl.text}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {sendError && (
        <div className="flex items-center justify-between border-t border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 sm:px-4">
          <span className="truncate">{sendError}</span>
          <button
            type="button"
            onClick={() => setSendError(null)}
            className="ml-2 text-rose-500 hover:text-rose-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Staged Attachment Preview Bar */}
      {stagedAttachment && (
        <div className="flex items-center justify-between border-t border-[#e9edef] bg-[#e7fce3] px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#008069] text-white">
              {stagedAttachment.type === 'image' && <ImageIcon className="h-4 w-4" />}
              {stagedAttachment.type === 'video' && <Film className="h-4 w-4" />}
              {stagedAttachment.type === 'pdf' && <FileText className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#111b21]">
                {stagedAttachment.name}
              </p>
              <p className="text-[11px] text-[#008069]">
                {stagedAttachment.type.toUpperCase()} • {stagedAttachment.size}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setStagedAttachment(null);
              setStagedFile(null);
            }}
            aria-label="Remove attachment"
            className="rounded-full p-1 text-[#54656f] hover:bg-black/5 hover:text-[#111b21]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* WhatsApp-Style Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative flex items-end gap-2 bg-[#f0f2f5] px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3"
      >
        {/* Hidden File Inputs */}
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

        {/* Attachment Menu */}
        {showAttachMenu && (
          <div className="absolute bottom-16 left-3 z-20 w-52 rounded-2xl border border-[#e9edef] bg-white p-1.5 shadow-xl">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[#111b21] hover:bg-[#f0f2f5]"
            >
              <ImageIcon className="h-4 w-4 text-sky-600" />
              Image (JPG, PNG)
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[#111b21] hover:bg-[#f0f2f5]"
            >
              <Film className="h-4 w-4 text-purple-600" />
              Video (MP4, WebM)
            </button>
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[#111b21] hover:bg-[#f0f2f5]"
            >
              <FileText className="h-4 w-4 text-rose-600" />
              PDF Document
            </button>
          </div>
        )}

        <div className="flex flex-1 items-end gap-1 rounded-3xl bg-white px-2 py-1 shadow-xs">
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            aria-label="Quick reply templates"
            title="Quick Templates"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
              showTemplates
                ? 'bg-[#e7fce3] text-[#008069]'
                : 'text-[#54656f] hover:bg-[#f0f2f5]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <textarea
            rows={1}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={scrollToLatestInstant}
            data-no-autoscroll="true"
            data-chat-composer="true"
            placeholder="Message"
            aria-label="WhatsApp message input"
            className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-[16px] text-[#111b21] placeholder:text-[#667781] focus:outline-none lg:text-[14px]"
          />

          <button
            type="button"
            onClick={() => setShowAttachMenu((v) => !v)}
            aria-label="Attach PDF, image, or video"
            title="Attach PDF, Image, or Video"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
              showAttachMenu
                ? 'bg-[#e7fce3] text-[#008069]'
                : 'text-[#54656f] hover:bg-[#f0f2f5]'
            }`}
          >
            <Paperclip className="h-4 w-4" />
          </button>
        </div>

        <button
          type="submit"
          disabled={sending || (!messageText.trim() && !stagedAttachment)}
          aria-label="Send WhatsApp message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-white shadow-sm transition hover:bg-[#008069] disabled:cursor-not-allowed disabled:bg-[#aebac1]"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </section>
  );
}
