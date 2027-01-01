import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCheck,
  ChevronRight,
  Loader2,
  MapPin,
  MessageSquarePlus,
  MoreVertical,
  Phone,
  RefreshCw,
  Send,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { CATEGORY_BADGE_STYLES, LEAD_CATEGORIES } from '../../lib/crmUtils';
import type {
  ApprovedMetaTemplate,
  LeadCategory,
  QuickReplyTemplate,
  RoleView,
  TeamMember,
} from '../../types/crm';

export interface StartChatPayload {
  name: string;
  phone: string;
  city: string;
  category?: LeadCategory;
  assignToId: string;
  mode: 'template' | 'text' | 'save_only';
  templateName: string;
  languageCode: string;
  bodyParams: string[];
  text: string;
}

interface NewChatPageProps {
  roleView: RoleView;
  currentUserId: string;
  currentUserName: string;
  teamMembers: TeamMember[];
  templates: QuickReplyTemplate[];
  onStartChat: (payload: StartChatPayload) => Promise<void>;
  onBack: () => void;
}

function cleanDisplayDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits.slice(0, 15);
}

function formatPreviewPhone(digits: string): string {
  if (!digits) return '+91 ••••• •••••';
  if (digits.length <= 5) return `+91 ${digits}`;
  if (digits.length <= 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  return `+${digits}`;
}

export function NewChatPage({
  roleView,
  currentUserId,
  currentUserName,
  teamMembers,
  templates,
  onStartChat,
  onBack,
}: NewChatPageProps) {
  const [name, setName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState<LeadCategory>('Solar');
  const [showMore, setShowMore] = useState(false);
  const [assignToId, setAssignToId] = useState(currentUserId);
  const [mode, setMode] = useState<'template' | 'text' | 'save_only'>('template');
  const [templateName, setTemplateName] = useState('hello_world');
  const [languageCode, setLanguageCode] = useState('en_US');
  const [param1, setParam1] = useState('');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metaTemplates, setMetaTemplates] = useState<ApprovedMetaTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [showManualTemplate, setShowManualTemplate] = useState(false);
  const submittingRef = useRef(false);

  const loadApprovedTemplates = () => {
    setLoadingTemplates(true);
    setTemplatesError(null);
    apiRequest<{ ok: boolean; templates: ApprovedMetaTemplate[] }>(
      '/api/whatsapp/templates?status=APPROVED'
    )
      .then((res) => {
        const items = Array.isArray(res.templates) ? res.templates : [];
        setMetaTemplates(items);
        if (items.length > 0) {
          const preferred =
            items.find((t) =>
              category === 'RO'
                ? t.name.toLowerCase() === 'welcome_ro'
                : t.name.toLowerCase() === 'welcome_solar'
            ) || items[0];
          setTemplateName((prev) =>
            prev === 'hello_world' || !items.some((t) => t.name === prev)
              ? preferred.name
              : prev
          );
          setLanguageCode(preferred.language);
        }
      })
      .catch((err) => {
        setTemplatesError(
          err instanceof Error ? err.message : 'Unable to load approved Meta templates'
        );
      })
      .finally(() => {
        setLoadingTemplates(false);
      });
  };

  useEffect(() => {
    let active = true;
    apiRequest<{ ok: boolean; templates: ApprovedMetaTemplate[] }>(
      '/api/whatsapp/templates?status=APPROVED'
    )
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res.templates) ? res.templates : [];
        setMetaTemplates(items);
        if (items.length > 0) {
          const preferred =
            items.find((t) => t.name.toLowerCase() === 'welcome_solar') || items[0];
          setTemplateName(preferred.name);
          setLanguageCode(preferred.language);
        }
      })
      .catch((err) => {
        if (!active) return;
        setTemplatesError(
          err instanceof Error ? err.message : 'Unable to load approved Meta templates'
        );
      })
      .finally(() => {
        if (active) setLoadingTemplates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const phoneDigits = useMemo(() => cleanDisplayDigits(phoneInput), [phoneInput]);
  const isPhoneValid = phoneDigits.length >= 10 && phoneDigits.length <= 15;
  const displayPhone = formatPreviewPhone(phoneDigits);
  const displayName = name.trim() || (phoneDigits.length >= 10 ? displayPhone : 'New Contact');

  const initials = useMemo(() => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    return trimmed
      .split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }, [name]);

  const nowTime = useMemo(
    () =>
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    []
  );

  const canAssign =
    (roleView === 'admin' || roleView === 'manager') && teamMembers.length > 0;

  const isHelloWorld = templateName.trim().toLowerCase() === 'hello_world';
  const selectedMetaTpl = useMemo(
    () =>
      metaTemplates.find(
        (t) =>
          t.name.toLowerCase() === templateName.trim().toLowerCase() &&
          t.language === languageCode.trim()
      ) ||
      metaTemplates.find((t) => t.name.toLowerCase() === templateName.trim().toLowerCase()) ||
      null,
    [metaTemplates, templateName, languageCode]
  );

  const previewTitle =
    selectedMetaTpl?.headerText || (mode === 'template' && isHelloWorld ? 'Hello World' : '');

  const previewBody =
    mode === 'template'
      ? selectedMetaTpl?.bodyText
        ? selectedMetaTpl.bodyText.replaceAll(
            '{{1}}',
            param1.trim() || name.trim() || 'Customer'
          )
        : isHelloWorld
          ? 'Welcome and congratulations!! This message demonstrates your ability to send a WhatsApp message notification from the Cloud API, hosted by Meta.'
          : param1.trim()
            ? `${templateName.trim() || 'template'}\n\n${param1.trim()}`
            : `Template: ${templateName.trim() || 'template_name'} (${languageCode.trim() || 'en_US'})`
      : mode === 'text'
        ? text.trim() || 'Type your WhatsApp message...'
        : '';

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    if (!isPhoneValid) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (mode === 'template' && !templateName.trim()) {
      setError('Enter an approved Meta template name.');
      return;
    }
    if (mode === 'text' && !text.trim()) {
      setError('Type a message or switch to Template / Save Only.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onStartChat({
        name: name.trim(),
        phone: phoneDigits,
        city: city.trim(),
        category,
        assignToId: canAssign ? assignToId : currentUserId,
        mode,
        templateName: templateName.trim(),
        languageCode: languageCode.trim() || 'en_US',
        bodyParams:
          param1.trim()
            ? [param1.trim()]
            : selectedMetaTpl && selectedMetaTpl.variableCount > 0
              ? [name.trim() || 'Customer']
              : [],
        text: text.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start chat');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* Authentic WhatsApp Top Bar */}
      <header className="flex shrink-0 items-center justify-between bg-[#008069] px-3 py-2.5 text-white shadow-xs lg:border-b lg:border-[#e9edef] lg:bg-[#f0f2f5] lg:px-6 lg:py-3 lg:text-[#111b21]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/15 lg:hover:bg-[#e9edef]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[16px] font-semibold leading-tight lg:text-[17px]">
              New chat
            </h1>
            <p className="text-[11px] text-white/80 lg:text-[#667781]">
              WhatsApp Cloud API
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white lg:bg-[#e7fce3] lg:text-[#008069]">
          <BadgeCheck className="h-3.5 w-3.5" />
          Official
        </span>
      </header>

      {/* Main Split Workspace */}
      <form
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)]"
      >
        {/* Left: Clean WhatsApp Contact & Composer Form */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5 pb-5 sm:px-5 lg:px-7 lg:py-6 lg:pb-8">
          <div className="mx-auto max-w-xl space-y-3.5">
            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 shadow-2xs">
                {error}
              </div>
            )}

            {/* Contact Card */}
            <section className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs">
              {/* Live Avatar Strip */}
              <div className="flex items-center gap-3.5 border-b border-[#f0f2f5] px-4 py-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e7fce3] text-base font-bold text-[#008069] ring-2 ring-[#25D366]/25">
                  {initials || <User className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-[#111b21]">
                    {displayName}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-[#667781]">
                    <span>{displayPhone}</span>
                    {isPhoneValid && (
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#25D366] text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Phone + Name Inputs */}
              <div className="space-y-3 p-4">
                <div>
                  <label
                    htmlFor="new-chat-phone"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#008069]"
                  >
                    WhatsApp Number
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-[#d1d7db] bg-[#f7f8fa] transition focus-within:border-[#00a884] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#00a884]/15">
                    <span className="flex h-11 shrink-0 items-center gap-1.5 border-r border-[#e9edef] bg-[#f0f2f5] px-3 text-sm font-semibold text-[#111b21]">
                      <span>🇮🇳</span>
                      <span>+91</span>
                    </span>
                    <input
                      id="new-chat-phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      autoFocus
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="98765 43210"
                      className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[15px] font-medium tracking-wide text-[#111b21] placeholder:font-normal placeholder:text-[#8696a0] focus:outline-none"
                    />
                    {isPhoneValid && (
                      <span className="pr-3 text-[#00a884]">
                        <Check className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-chat-name"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#667781]"
                  >
                    Contact Name
                  </label>
                  <div className="flex h-11 items-center gap-2.5 rounded-xl border border-[#d1d7db] bg-[#f7f8fa] px-3 transition focus-within:border-[#00a884] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#00a884]/15">
                    <User className="h-4 w-4 shrink-0 text-[#667781]" />
                    <input
                      id="new-chat-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Customer name (optional)"
                      className="min-w-0 flex-1 bg-transparent text-sm text-[#111b21] placeholder:text-[#8696a0] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#667781]">
                    Category
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {LEAD_CATEGORIES.map((cat) => {
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCategory(cat);
                            const matchName =
                              cat === 'RO' ? 'welcome_ro' : 'welcome_solar';
                            const found = metaTemplates.find(
                              (t) => t.name.toLowerCase() === matchName
                            );
                            if (
                              found &&
                              (templateName === 'welcome_ro' ||
                                templateName === 'welcome_solar' ||
                                templateName === 'hello_world')
                            ) {
                              setTemplateName(found.name);
                              setLanguageCode(found.language);
                            }
                          }}
                          className={`rounded-xl px-2 py-2 text-xs font-semibold ring-1 ring-inset transition ${
                            active
                              ? CATEGORY_BADGE_STYLES[cat]
                              : 'bg-[#f7f8fa] text-[#54656f] ring-[#d1d7db] hover:bg-[#f0f2f5]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collapsible City & Assign */}
                <button
                  type="button"
                  onClick={() => setShowMore((v) => !v)}
                  className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-xs font-semibold text-[#008069] hover:bg-[#f0f2f5]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" />
                    {canAssign ? 'City & assign telecaller' : 'Add city'}
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 transition-transform ${showMore ? 'rotate-90' : ''}`}
                  />
                </button>

                {showMore && (
                  <div className="grid gap-3 pt-1 sm:grid-cols-2">
                    <div className="flex h-10 items-center gap-2 rounded-xl border border-[#d1d7db] bg-white px-3 focus-within:border-[#00a884]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#667781]" />
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City"
                        className="min-w-0 flex-1 bg-transparent text-xs text-[#111b21] focus:outline-none"
                      />
                    </div>

                    {canAssign && (
                      <select
                        value={assignToId}
                        onChange={(e) => setAssignToId(e.target.value)}
                        className="h-10 rounded-xl border border-[#d1d7db] bg-white px-3 text-xs font-medium text-[#111b21] focus:border-[#00a884] focus:outline-none"
                      >
                        <option value={currentUserId}>{currentUserName} (Me)</option>
                        {teamMembers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.employeeCode})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Message Composer Card */}
            <section className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs">
              <div className="border-b border-[#f0f2f5] p-2">
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#f0f2f5] p-1">
                  {(
                    [
                      ['template', 'Template'],
                      ['text', 'Message'],
                      ['save_only', 'Save Contact'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMode(id)}
                      className={`rounded-lg py-2 text-xs font-semibold transition ${
                        mode === id
                          ? 'bg-white text-[#008069] shadow-2xs'
                          : 'text-[#54656f] hover:text-[#111b21]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4">
                {mode === 'template' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#075E54]">
                        <BadgeCheck className="h-3.5 w-3.5 text-[#008069]" />
                        Approved Meta Templates
                        {metaTemplates.length > 0 && (
                          <span className="rounded-full bg-[#e7fce3] px-1.5 py-0.5 text-[10px] font-bold text-[#008069]">
                            {metaTemplates.length}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={loadingTemplates}
                        onClick={loadApprovedTemplates}
                        className="inline-flex items-center gap-1 rounded-full bg-[#f0f2f5] px-2.5 py-1 text-[10px] font-semibold text-[#54656f] hover:bg-[#e7fce3] hover:text-[#008069] disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${loadingTemplates ? 'animate-spin' : ''}`}
                        />
                        Refresh
                      </button>
                    </div>

                    {loadingTemplates && metaTemplates.length === 0 ? (
                      <div className="flex items-center justify-center gap-2 rounded-xl bg-[#f8fafb] py-5 text-xs text-[#667781]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#008069]" />
                        Loading approved templates from Meta...
                      </div>
                    ) : templatesError && metaTemplates.length === 0 ? (
                      <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">Approved templates load nahi hue</p>
                          <p className="mt-0.5 text-[11px] opacity-90">{templatesError}</p>
                        </div>
                      </div>
                    ) : metaTemplates.length > 0 ? (
                      <div className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
                        {metaTemplates.map((tpl) => {
                          const active =
                            templateName.trim().toLowerCase() === tpl.name.toLowerCase() &&
                            languageCode.trim() === tpl.language;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => {
                                setTemplateName(tpl.name);
                                setLanguageCode(tpl.language);
                                if (tpl.variableCount === 0) setParam1('');
                                else if (!param1.trim() && name.trim()) setParam1(name.trim());
                              }}
                              className={`block w-full rounded-xl border p-3 text-left transition ${
                                active
                                  ? 'border-[#008069] bg-[#e7fce3]/55 ring-1 ring-[#008069]/25'
                                  : 'border-[#e9edef] bg-[#f8fafb] hover:bg-[#f0f2f5]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <code className="text-xs font-bold text-[#111b21]">
                                  {tpl.name}
                                </code>
                                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#54656f] ring-1 ring-[#e9edef]">
                                  {tpl.language}
                                </span>
                                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#54656f] ring-1 ring-[#e9edef]">
                                  {tpl.category}
                                </span>
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e7fce3] px-2 py-0.5 text-[9px] font-bold text-[#008069]">
                                  <BadgeCheck className="h-3 w-3" />
                                  APPROVED
                                </span>
                              </div>
                              {tpl.bodyText && (
                                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#54656f]">
                                  {tpl.bodyText}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {!isHelloWorld && (selectedMetaTpl ? selectedMetaTpl.variableCount > 0 : true) && (
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#667781]">
                          Variable &#123;&#123;1&#125;&#125; (auto-uses Contact Name if blank)
                        </label>
                        <input
                          type="text"
                          value={param1}
                          onChange={(e) => setParam1(e.target.value)}
                          placeholder={name.trim() || 'e.g. Rahul'}
                          className="h-10 w-full rounded-xl border border-[#d1d7db] bg-[#f7f8fa] px-3 text-xs text-[#111b21] outline-none focus:border-[#00a884] focus:bg-white"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowManualTemplate((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#667781] hover:text-[#008069]"
                    >
                      <ChevronRight
                        className={`h-3.5 w-3.5 transition-transform ${
                          showManualTemplate ? 'rotate-90' : ''
                        }`}
                      />
                      Enter template name manually
                    </button>

                    {(showManualTemplate || (templatesError && metaTemplates.length === 0)) && (
                      <div className="grid gap-3 sm:grid-cols-[1.4fr_0.6fr]">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-[#667781]">
                            Template Name
                          </label>
                          <input
                            type="text"
                            value={templateName}
                            onChange={(e) => setTemplateName(e.target.value)}
                            placeholder="hello_world"
                            className="h-10 w-full rounded-xl border border-[#d1d7db] bg-[#f7f8fa] px-3 text-xs font-medium text-[#111b21] outline-none focus:border-[#00a884] focus:bg-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-[#667781]">
                            Language
                          </label>
                          <input
                            type="text"
                            value={languageCode}
                            onChange={(e) => setLanguageCode(e.target.value)}
                            placeholder="en_US"
                            className="h-10 w-full rounded-xl border border-[#d1d7db] bg-[#f7f8fa] px-3 text-xs font-medium text-[#111b21] outline-none focus:border-[#00a884] focus:bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'text' && (
                  <div className="space-y-2.5">
                    {templates.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {templates.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setText(tpl.text)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#e7fce3] px-2.5 py-1 text-[11px] font-semibold text-[#008069] hover:bg-[#d9fdd3]"
                          >
                            <Sparkles className="h-3 w-3" />
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <textarea
                      rows={4}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Write a WhatsApp message..."
                      className="w-full resize-none rounded-2xl border border-[#d1d7db] bg-[#f7f8fa] p-3 text-sm text-[#111b21] placeholder:text-[#8696a0] outline-none focus:border-[#00a884] focus:bg-white focus:ring-2 focus:ring-[#00a884]/15"
                    />
                  </div>
                )}

                {mode === 'save_only' && (
                  <div className="flex items-center gap-3 rounded-xl bg-[#f7f8fa] p-3.5 text-xs text-[#54656f]">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e7fce3] text-[#008069]">
                      <MessageSquarePlus className="h-4 w-4" />
                    </div>
                    <p>
                      Contact will be saved in your chat list and opened directly without sending a message yet.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Desktop CTA */}
            <button
              type="submit"
              disabled={submitting || !isPhoneValid}
              className="hidden h-12 w-full items-center justify-center gap-2 rounded-full bg-[#00a884] text-sm font-semibold text-white shadow-sm transition hover:bg-[#008069] disabled:cursor-not-allowed disabled:bg-[#aebac1] lg:flex"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : mode === 'save_only' ? (
                <>
                  <MessageSquarePlus className="h-4 w-4" />
                  Save &amp; Open Chat
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {mode === 'template' ? 'Send Template on WhatsApp' : 'Send WhatsApp Message'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Authentic WhatsApp Live Phone Preview */}
        <aside className="hidden min-h-0 flex-col border-l border-[#e9edef] bg-[#efeae2] lg:flex">
          <div className="flex items-center justify-between bg-[#075E54] px-4 py-2.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                {initials || <User className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-sm font-semibold leading-tight">
                  <span className="truncate">{displayName}</span>
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#25D366]" />
                </p>
                <p className="truncate text-[11px] text-white/80">
                  {displayPhone} • {category}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-white/85">
              <Phone className="h-4 w-4" />
              <MoreVertical className="h-4 w-4" />
            </div>
          </div>

          <div className="wa-chat-bg flex flex-1 flex-col justify-between p-5">
            <div className="flex flex-col items-center gap-2.5">
              <span className="rounded-lg bg-white/90 px-3 py-1 text-[11px] font-medium text-[#54656f] shadow-2xs">
                TODAY
              </span>
              <span className="max-w-xs rounded-lg bg-[#fff5c4]/95 px-3 py-1.5 text-center text-[11px] leading-snug text-[#54656f] shadow-2xs">
                Sent via Official WhatsApp Cloud API
              </span>
            </div>

            {mode !== 'save_only' ? (
              <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-none bg-[#d9fdd3] px-3.5 py-2.5 text-[#111b21] shadow-xs">
                {previewTitle && (
                  <p className="mb-1 text-[13px] font-bold text-[#111b21]">
                    {previewTitle}
                  </p>
                )}
                <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">
                  {previewBody}
                </p>
                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                  <span>{nowTime}</span>
                  <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb]" />
                </div>
              </div>
            ) : (
              <div className="mx-auto rounded-full bg-white/90 px-4 py-2 text-xs font-medium text-[#54656f] shadow-2xs">
                Chat ready • No message sent yet
              </div>
            )}
          </div>

          {/* Non-interactive WhatsApp bottom bar */}
          <div className="flex items-center gap-2 bg-[#f0f2f5] px-3 py-2.5">
            <div className="flex-1 rounded-full bg-white px-4 py-2 text-xs text-[#8696a0] shadow-2xs">
              Live preview
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00a884] text-white">
              <Send className="h-4 w-4" />
            </div>
          </div>
        </aside>

        {/* Mobile Sticky App-Style CTA Bar (stays cleanly above virtual keyboard) */}
        <div className="z-20 shrink-0 border-t border-[#e9edef] bg-white/95 px-3.5 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-xs lg:hidden">
          <button
            type="submit"
            disabled={submitting || !isPhoneValid}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#00a884] text-sm font-semibold text-white shadow-sm transition active:scale-[0.99] hover:bg-[#008069] disabled:cursor-not-allowed disabled:bg-[#aebac1]"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : mode === 'save_only' ? (
              <>
                <MessageSquarePlus className="h-4 w-4" />
                Save &amp; Open Chat
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                {mode === 'template' ? 'Send Template' : 'Send Message'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
