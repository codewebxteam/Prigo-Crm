import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  MessageSquare,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { MetaTemplatesSection } from './MetaTemplatesSection';
import { WhatsAppWalletSection } from './WhatsAppWalletSection';
import type {
  AdminSettings,
  QuickReplyTemplate,
  WhatsAppApiConfig,
} from '../../types/crm';

interface AdminSettingsPageProps {
  settings: AdminSettings;
  templates: QuickReplyTemplate[];
  onUpdateSettings: (updates: Partial<AdminSettings>) => void;
  onUpdateWhatsappConfig: (updates: Partial<WhatsAppApiConfig>) => void;
  onAddTemplate: (label: string, text: string) => void;
  onDeleteTemplate: (id: string) => void;
  onResetDemoData?: () => void;
  onBack: () => void;
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <p className="text-xs font-semibold text-[#111b21]">{label}</p>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? 'bg-[#00a884]' : 'bg-[#cbd5e1]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function AdminSettingsPage({
  settings,
  templates,
  onUpdateSettings,
  onUpdateWhatsappConfig,
  onAddTemplate,
  onDeleteTemplate,
  onResetDemoData,
  onBack,
}: AdminSettingsPageProps) {
  const [tplLabel, setTplLabel] = useState('');
  const [tplText, setTplText] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [copiedField, setCopiedField] = useState<'webhook' | 'token' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleCopy = async (val: string, field: 'webhook' | 'token') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplLabel.trim() || !tplText.trim()) return;
    onAddTemplate(tplLabel.trim(), tplText.trim());
    setTplLabel('');
    setTplText('');
  };

  const wa = settings.whatsappConfig;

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
        <h1 className="text-base font-bold text-[#111b21]">
          WhatsApp API &amp; Settings
        </h1>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {/* WhatsApp Cloud API Config */}
          <section className="space-y-3 rounded-2xl border border-[#008069]/20 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
                <MessageSquare className="h-4 w-4" />
                WhatsApp Cloud API
              </h2>
              <button
                type="button"
                onClick={() =>
                  onUpdateWhatsappConfig({ isConnected: !wa.isConnected })
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                  wa.isConnected
                    ? 'bg-[#e7fce3] text-[#008069] ring-[#008069]/25'
                    : 'bg-rose-50 text-rose-700 ring-rose-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    wa.isConnected ? 'bg-[#25D366]' : 'bg-rose-500'
                  }`}
                />
                {wa.isConnected ? 'Connected' : 'Disconnected'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="wa-display"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Business Number
                </label>
                <input
                  id="wa-display"
                  type="tel"
                  value={wa.displayNumber}
                  onChange={(e) =>
                    onUpdateWhatsappConfig({ displayNumber: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs font-semibold focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="wa-phone-id"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Phone Number ID
                </label>
                <input
                  id="wa-phone-id"
                  type="text"
                  value={wa.phoneNumberId}
                  onChange={(e) =>
                    onUpdateWhatsappConfig({ phoneNumberId: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 font-mono text-xs focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="wa-waba"
                className="mb-1 block text-xs font-semibold text-[#54656f]"
              >
                WhatsApp Business Account ID
              </label>
              <input
                id="wa-waba"
                type="text"
                value={wa.wabaId}
                onChange={(e) => onUpdateWhatsappConfig({ wabaId: e.target.value })}
                className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 font-mono text-xs focus:border-[#008069] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wa-webhook"
                className="mb-1 block text-xs font-semibold text-[#54656f]"
              >
                Webhook Callback URL
              </label>
              <div className="flex gap-2">
                <input
                  id="wa-webhook"
                  type="text"
                  readOnly
                  value={wa.webhookUrl}
                  className="flex-1 rounded-xl border border-[#e9edef] bg-[#f0f2f5] px-3 py-2 font-mono text-xs text-[#54656f]"
                />
                <button
                  type="button"
                  onClick={() => handleCopy(wa.webhookUrl, 'webhook')}
                  aria-label="Copy webhook URL"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f0f2f5] text-[#111b21] hover:bg-[#e9edef]"
                >
                  {copiedField === 'webhook' ? (
                    <Check className="h-4 w-4 text-[#008069]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="wa-token"
                className="mb-1 block text-xs font-semibold text-[#54656f]"
              >
                Verify Token
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    id="wa-token"
                    type={showToken ? 'text' : 'password'}
                    value={wa.verifyToken}
                    onChange={(e) =>
                      onUpdateWhatsappConfig({ verifyToken: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] py-2 pl-3 pr-9 font-mono text-xs focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#667781] hover:bg-[#e9edef]"
                  >
                    {showToken ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(wa.verifyToken, 'token')}
                  aria-label="Copy verify token"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f0f2f5] text-[#111b21] hover:bg-[#e9edef]"
                >
                  {copiedField === 'token' ? (
                    <Check className="h-4 w-4 text-[#008069]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* WhatsApp Wallet & Live Meta Spend */}
          <WhatsAppWalletSection />

          {/* Meta WhatsApp Message Templates (Submit & Live Status) */}
          <MetaTemplatesSection />

          {/* Round-Robin & System Rules */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Shield className="h-4 w-4 text-[#008069]" />
              Round-Robin &amp; System Rules
            </h2>
            <div className="divide-y divide-[#f0f2f5]">
              <ToggleRow
                label="Assign to Active Telecallers Only"
                checked={settings.roundRobinActiveOnly}
                onChange={(v) => onUpdateSettings({ roundRobinActiveOnly: v })}
              />
              <ToggleRow
                label="Keep Existing Owner on Repeat WhatsApp Message"
                checked={settings.keepExistingOwnerOnReply}
                onChange={(v) => onUpdateSettings({ keepExistingOwnerOnReply: v })}
              />
              <ToggleRow
                label="Notify Manager on Lead Reassignment"
                checked={settings.notifyManagerOnReassign}
                onChange={(v) => onUpdateSettings({ notifyManagerOnReassign: v })}
              />
              <ToggleRow
                label="Enter to Send in Chat"
                checked={settings.enterToSend}
                onChange={(v) => onUpdateSettings({ enterToSend: v })}
              />
              <ToggleRow
                label="Auto-Append Admin Signature"
                checked={settings.appendSignature}
                onChange={(v) => onUpdateSettings({ appendSignature: v })}
              />
            </div>
            {settings.appendSignature && (
              <input
                type="text"
                value={settings.signatureText}
                onChange={(e) => onUpdateSettings({ signatureText: e.target.value })}
                aria-label="Admin reply signature"
                className="mt-2 w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs focus:border-[#008069] focus:outline-none"
              />
            )}
          </section>

          {/* Global Quick Templates */}
          <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Sparkles className="h-4 w-4 text-[#008069]" />
              Global Quick Templates ({templates.length})
            </h2>
            <div className="space-y-2">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-[#f0f2f5] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#008069]">{tpl.label}</p>
                    <p className="mt-0.5 text-xs text-[#54656f]">{tpl.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(tpl.id)}
                    aria-label={`Delete ${tpl.label}`}
                    className="rounded-lg p-1.5 text-[#667781] hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={handleAddTemplate}
              className="space-y-2 border-t border-[#f0f2f5] pt-3"
            >
              <input
                type="text"
                value={tplLabel}
                onChange={(e) => setTplLabel(e.target.value)}
                placeholder="Template name"
                className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs focus:border-[#008069] focus:outline-none"
              />
              <textarea
                rows={2}
                value={tplText}
                onChange={(e) => setTplText(e.target.value)}
                placeholder="Template message"
                className="w-full resize-y rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs focus:border-[#008069] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!tplLabel.trim() || !tplText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075E54] disabled:bg-slate-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Template
              </button>
            </form>
          </section>

          {/* Reset Preferences */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-[#111b21]">Reset Preferences</h2>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#54656f]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData?.();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Confirm
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
