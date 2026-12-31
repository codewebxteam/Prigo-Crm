import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCheck,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

export interface MetaTemplateItem {
  id: string;
  name: string;
  language: string;
  status: string;
  category: string;
  headerText: string;
  bodyText: string;
  footerText: string;
  variableCount: number;
  rejectedReason: string | null;
}

interface PresetTemplate {
  name: string;
  label: string;
  category: 'MARKETING' | 'UTILITY';
  language: string;
  bodyText: string;
  samples: string[];
}

const STARTER_PRESETS: PresetTemplate[] = [
  {
    name: 'welcome_ro',
    label: 'welcome_ro',
    category: 'MARKETING',
    language: 'en_US',
    bodyText:
      'Hello {{1}}, thank you for contacting Prigo Energy! Our Commercial RO team is ready to assist you with capacity options, quotation, and installation details. Please reply with your city or LPH requirement to get started.',
    samples: ['Rahul'],
  },
  {
    name: 'welcome_solar',
    label: 'welcome_solar',
    category: 'MARKETING',
    language: 'en_US',
    bodyText:
      'Hello {{1}}, thank you for contacting Prigo Energy! Our Commercial Solar team is ready to assist you with system sizing, quotation, and installation details. Please reply with your city or kW requirement to get started.',
    samples: ['Rahul'],
  },
  {
    name: 'follow_up_ro',
    label: 'follow_up_ro',
    category: 'MARKETING',
    language: 'en_US',
    bodyText:
      'Hi {{1}}, we are following up on your Commercial RO enquiry with Prigo Energy. Please reply to this message if you would like an updated quotation, technical details, or a call back from our team.',
    samples: ['Rahul'],
  },
  {
    name: 'follow_up_solar',
    label: 'follow_up_solar',
    category: 'MARKETING',
    language: 'en_US',
    bodyText:
      'Hi {{1}}, we are following up on your Commercial Solar enquiry with Prigo Energy. Please reply to this message if you would like an updated quotation, site survey details, or a call back from our team.',
    samples: ['Rahul'],
  },
];

function formatTemplateSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_');
}

function extractVariables(text: string): number[] {
  return Array.from(
    new Set((text.match(/\{\{\d+\}\}/g) || []).map((v) => Number(v.replace(/\D/g, ''))))
  )
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
}

export function MetaTemplatesSection() {
  const [templates, setTemplates] = useState<MetaTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<'MARKETING' | 'UTILITY'>('MARKETING');
  const [language, setLanguage] = useState('en_US');
  const [headerText, setHeaderText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [samples, setSamples] = useState<Record<number, string>>({ 1: 'Rahul' });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const deletingRef = useRef(false);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiRequest<{ ok: boolean; templates: MetaTemplateItem[] }>(
        '/api/whatsapp/templates'
      );
      setTemplates(res.templates || []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to fetch Meta templates'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<{ ok: boolean; templates: MetaTemplateItem[] }>(
      '/api/whatsapp/templates'
    )
      .then((res) => {
        if (active) setTemplates(res.templates || []);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to fetch Meta templates'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const variables = useMemo(() => extractVariables(bodyText), [bodyText]);
  const existingNames = useMemo(
    () => new Set(templates.map((t) => t.name.toLowerCase())),
    [templates]
  );

  const counts = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    for (const t of templates) {
      const st = t.status.toUpperCase();
      if (st === 'APPROVED') approved += 1;
      else if (st === 'PENDING') pending += 1;
      else if (st === 'REJECTED') rejected += 1;
    }
    return { approved, pending, rejected };
  }, [templates]);

  const cleanName = useMemo(() => formatTemplateSlug(name).replace(/^_+|_+$/g, ''), [name]);

  const previewText = useMemo(() => {
    let out = bodyText || 'Type your template message...';
    for (const v of variables) {
      const sampleVal = (samples[v] || `Sample${v}`).trim();
      out = out.replaceAll(`{{${v}}}`, sampleVal);
    }
    return out;
  }, [bodyText, variables, samples]);

  const applyPreset = (preset: PresetTemplate) => {
    setSubmitError(null);
    setSubmitSuccess(null);
    setName(preset.name);
    setCategory(preset.category);
    setLanguage(preset.language);
    setHeaderText('');
    setFooterText('');
    setBodyText(preset.bodyText);
    const nextSamples: Record<number, string> = {};
    preset.samples.forEach((s, idx) => {
      nextSamples[idx + 1] = s;
    });
    setSamples(nextSamples);
  };

  const handleInsertVariable = () => {
    const nextNum = variables.length > 0 ? Math.max(...variables) + 1 : 1;
    setBodyText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}{{${nextNum}}}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setSubmitError(null);
    setSubmitSuccess(null);

    if (cleanName.length < 3) {
      setSubmitError('Template name kam se kam 3 characters ka ho (lowercase_underscore).');
      return;
    }
    if (!bodyText.trim()) {
      setSubmitError('Template body message required hai.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const sampleValues = variables.map((v) => (samples[v] || `Sample${v}`).trim());
      const res = await apiRequest<{
        ok: boolean;
        template: { name: string; status: string };
      }>('/api/whatsapp/templates', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
          category,
          language,
          headerText: headerText.trim(),
          bodyText: bodyText.trim(),
          footerText: footerText.trim(),
          sampleValues,
        }),
      });
      setSubmitSuccess(
        `"${res.template.name}" Meta ko submit ho gaya! Status: ${res.template.status}. Refresh dabakar approval check karte rahein.`
      );
      setName('');
      setHeaderText('');
      setBodyText('');
      setFooterText('');
      await fetchTemplates();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDelete = async (tpl: MetaTemplateItem) => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeletingId(tpl.id);
    setSubmitError(null);
    try {
      await apiRequest(
        `/api/whatsapp/templates/${encodeURIComponent(tpl.name)}?hsmId=${encodeURIComponent(tpl.id)}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteId(null);
      await fetchTemplates();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      deletingRef.current = false;
      setDeletingId(null);
    }
  };

  const nowTime = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <section className="space-y-4 rounded-2xl border border-[#008069]/20 bg-white p-5 shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
            <BadgeCheck className="h-4 w-4" />
            Meta WhatsApp Templates (Approval)
          </h2>
          <p className="mt-0.5 text-[11px] text-[#667781]">
            Direct Meta WABA se submit karein — approve hote hi New Chat dropdown me aa jayenge.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 text-[10px] font-bold sm:flex">
            <span className="rounded-full bg-[#e7fce3] px-2 py-0.5 text-[#008069]">
              {counts.approved} Approved
            </span>
            {counts.pending > 0 && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">
                {counts.pending} Pending
              </span>
            )}
            {counts.rejected > 0 && (
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-700">
                {counts.rejected} Rejected
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={fetchTemplates}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Starter Presets (click to fill form, never auto-submits) */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold text-[#54656f]">
          Quick Fill Presets (click karke form me bharo &amp; review karke submit karo):
        </p>
        <div className="flex flex-wrap gap-1.5">
          {STARTER_PRESETS.map((preset) => {
            const alreadyExists = existingNames.has(preset.name);
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ring-inset transition ${
                  alreadyExists
                    ? 'bg-[#f0f2f5] text-[#667781] ring-[#d1d7db] hover:bg-[#e9edef]'
                    : preset.name.includes('solar')
                      ? 'bg-amber-50 text-amber-800 ring-amber-600/25 hover:bg-amber-100'
                      : 'bg-cyan-50 text-cyan-800 ring-cyan-600/25 hover:bg-cyan-100'
                }`}
              >
                <Plus className="h-3 w-3" />
                {preset.label}
                {alreadyExists && <span className="text-[9px] opacity-75">(added)</span>}
              </button>
            );
          })}
        </div>
      </div>

      {submitError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}
      {submitSuccess && (
        <div className="flex items-start gap-2 rounded-xl border border-[#008069]/25 bg-[#e7fce3] px-3.5 py-2.5 text-xs font-semibold text-[#075E54]">
          <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#008069]" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {/* Submit New Template Form + Live Bubble Preview */}
      <form
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-2xl border border-[#e9edef] bg-[#f8fafb] p-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(240px,0.75fr)]"
      >
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label
                htmlFor="meta-tpl-name"
                className="mb-1 block text-[11px] font-semibold text-[#54656f]"
              >
                Template Name *
              </label>
              <input
                id="meta-tpl-name"
                type="text"
                value={name}
                onChange={(e) => setName(formatTemplateSlug(e.target.value))}
                placeholder="welcome_ro"
                className="w-full rounded-xl border border-[#e9edef] bg-white px-3 py-2 font-mono text-xs font-semibold focus:border-[#008069] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="meta-tpl-category"
                className="mb-1 block text-[11px] font-semibold text-[#54656f]"
              >
                Category
              </label>
              <select
                id="meta-tpl-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as 'MARKETING' | 'UTILITY')
                }
                className="w-full rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs font-semibold focus:border-[#008069] focus:outline-none"
              >
                <option value="MARKETING">Marketing</option>
                <option value="UTILITY">Utility</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="meta-tpl-lang"
                className="mb-1 block text-[11px] font-semibold text-[#54656f]"
              >
                Language
              </label>
              <select
                id="meta-tpl-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs font-semibold focus:border-[#008069] focus:outline-none"
              >
                <option value="en_US">English (US) • en_US</option>
                <option value="en">English • en</option>
                <option value="hi">Hindi • hi</option>
              </select>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="meta-tpl-header"
                className="mb-1 block text-[11px] font-semibold text-[#54656f]"
              >
                Header (optional)
              </label>
              <input
                id="meta-tpl-header"
                type="text"
                maxLength={60}
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                placeholder="e.g. Prigo Energy"
                className="w-full rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs focus:border-[#008069] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="meta-tpl-footer"
                className="mb-1 block text-[11px] font-semibold text-[#54656f]"
              >
                Footer (optional)
              </label>
              <input
                id="meta-tpl-footer"
                type="text"
                maxLength={60}
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder="e.g. Commercial Solar & RO"
                className="w-full rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs focus:border-[#008069] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="meta-tpl-body"
                className="text-[11px] font-semibold text-[#54656f]"
              >
                Body Message *
              </label>
              <button
                type="button"
                onClick={handleInsertVariable}
                className="rounded-full bg-[#e7fce3] px-2.5 py-0.5 text-[10px] font-bold text-[#008069] hover:bg-[#d9fdd3]"
              >
                + Add &#123;&#123;{variables.length > 0 ? Math.max(...variables) + 1 : 1}&#125;&#125;
              </button>
            </div>
            <textarea
              id="meta-tpl-body"
              rows={4}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Hello {{1}}, thank you for contacting Prigo Energy!..."
              className="w-full resize-y rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs leading-relaxed focus:border-[#008069] focus:outline-none"
            />
          </div>

          {variables.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {variables.map((v) => (
                <div key={v}>
                  <label className="mb-1 block text-[10px] font-semibold text-[#667781]">
                    Sample value for &#123;&#123;{v}&#125;&#125; (required by Meta)
                  </label>
                  <input
                    type="text"
                    value={samples[v] ?? ''}
                    onChange={(e) =>
                      setSamples((prev) => ({ ...prev, [v]: e.target.value }))
                    }
                    placeholder={v === 1 ? 'Rahul' : `Sample ${v}`}
                    className="w-full rounded-xl border border-[#e9edef] bg-white px-3 py-1.5 text-xs focus:border-[#008069] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || cleanName.length < 3 || !bodyText.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {submitting ? 'Submitting to Meta...' : 'Submit for Meta Approval'}
          </button>
        </div>

        {/* Live WhatsApp Bubble Preview */}
        <div className="wa-chat-bg flex flex-col justify-center rounded-xl border border-[#e9edef] p-3.5">
          <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-wider text-[#54656f]">
            WhatsApp Preview
          </p>
          <div className="ml-auto w-full max-w-[260px] rounded-xl rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[#111b21] shadow-xs">
            {headerText.trim() && (
              <p className="mb-1 text-xs font-bold text-[#111b21]">{headerText.trim()}</p>
            )}
            <p className="whitespace-pre-wrap text-[12px] leading-relaxed">
              {previewText}
            </p>
            {footerText.trim() && (
              <p className="mt-1 text-[10px] text-[#667781]">{footerText.trim()}</p>
            )}
            <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-[#667781]">
              <span>{nowTime}</span>
              <CheckCheck className="h-3 w-3 text-[#53bdeb]" />
            </div>
          </div>
        </div>
      </form>

      {/* Live Meta Templates List */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#111b21]">
          Live Templates on Meta ({templates.length})
        </p>

        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {loadError}
          </div>
        )}

        {loading && templates.length === 0 ? (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-[#f8fafb] py-8 text-xs text-[#667781]">
            <Loader2 className="h-4 w-4 animate-spin text-[#008069]" />
            Loading templates from Meta...
          </div>
        ) : templates.length === 0 ? (
          <p className="rounded-xl bg-[#f8fafb] px-4 py-6 text-center text-xs text-[#667781]">
            No templates found yet. Submit one using the form above!
          </p>
        ) : (
          <div className="space-y-2">
            {templates.map((tpl) => {
              const st = tpl.status.toUpperCase();
              const isApproved = st === 'APPROVED';
              const isPending = st === 'PENDING';
              const isRejected = st === 'REJECTED';

              return (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-[#e9edef] bg-[#f8fafb] p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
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
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isApproved
                              ? 'bg-[#e7fce3] text-[#008069]'
                              : isPending
                                ? 'bg-amber-100 text-amber-800'
                                : isRejected
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isApproved && <BadgeCheck className="h-3 w-3" />}
                          {isPending && <Clock className="h-3 w-3" />}
                          {isRejected && <XCircle className="h-3 w-3" />}
                          {st}
                        </span>
                      </div>

                      {tpl.bodyText && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[#54656f]">
                          {tpl.bodyText}
                        </p>
                      )}
                      {tpl.rejectedReason && (
                        <p className="mt-1 text-[11px] font-semibold text-rose-700">
                          Rejected reason: {tpl.rejectedReason}
                        </p>
                      )}
                    </div>

                    {confirmDeleteId === tpl.id ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#54656f] ring-1 ring-[#e9edef]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === tpl.id}
                          onClick={() => handleDelete(tpl)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                        >
                          {deletingId === tpl.id ? 'Deleting...' : 'Confirm'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tpl.id)}
                        aria-label={`Delete ${tpl.name}`}
                        className="rounded-lg p-1.5 text-[#667781] hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
