import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Clock,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { QuickReplyTemplate, TelecallerSettings } from '../../types/crm';

interface TelecallerSettingsPageProps {
  settings: TelecallerSettings;
  isOnline: boolean;
  templates: QuickReplyTemplate[];
  onToggleOnline: () => void;
  onUpdateSettings: (updates: Partial<TelecallerSettings>) => void;
  onAddTemplate: (label: string, text: string) => void;
  onDeleteTemplate: (id: string) => void;
  onResetDemoData: () => void;
  onBack: () => void;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-xs font-semibold text-[#111b21]">{label}</p>
        <p className="text-[11px] text-[#667781]">{description}</p>
      </div>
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

export function TelecallerSettingsPage({
  settings,
  isOnline,
  templates,
  onToggleOnline,
  onUpdateSettings,
  onAddTemplate,
  onDeleteTemplate,
  onResetDemoData,
  onBack,
}: TelecallerSettingsPageProps) {
  const [tplLabel, setTplLabel] = useState('');
  const [tplText, setTplText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleAddTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplLabel.trim() || !tplText.trim()) return;
    onAddTemplate(tplLabel.trim(), tplText.trim());
    setTplLabel('');
    setTplText('');
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <header className="flex items-center gap-3 bg-[#008069] px-4 py-3 text-white shadow-xs lg:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className="inline-flex items-center justify-center rounded-full p-1.5 text-white transition hover:bg-white/15"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-base font-bold leading-tight">Settings</h1>
          <p className="text-[11px] text-white/80">
            Availability, notifications, templates &amp; chat preferences
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Round-Robin & Working Hours */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs">
            <h2 className="mb-2 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Clock className="h-4 w-4 text-[#008069]" />
              Availability &amp; Working Hours
            </h2>
            <div className="divide-y divide-[#f0f2f5]">
              <ToggleRow
                label="Round-Robin Lead Assignment"
                description="Turn off to pause new WhatsApp leads assigned to you."
                checked={isOnline}
                onChange={onToggleOnline}
              />
              <ToggleRow
                label="Auto-Pause Outside Working Hours"
                description="Automatically pause new assignments after shift ends."
                checked={settings.autoPauseOutsideHours}
                onChange={(v) => onUpdateSettings({ autoPauseOutsideHours: v })}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#f0f2f5] pt-4">
              <div>
                <label
                  htmlFor="work-start"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Shift Start
                </label>
                <input
                  id="work-start"
                  type="time"
                  value={settings.workingHoursStart}
                  onChange={(e) =>
                    onUpdateSettings({ workingHoursStart: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="work-end"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Shift End
                </label>
                <input
                  id="work-end"
                  type="time"
                  value={settings.workingHoursEnd}
                  onChange={(e) => onUpdateSettings({ workingHoursEnd: e.target.value })}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Notifications */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs">
            <h2 className="mb-2 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Bell className="h-4 w-4 text-[#008069]" />
              Notifications
            </h2>
            <div className="divide-y divide-[#f0f2f5]">
              <ToggleRow
                label="New Lead Alerts"
                description="Notify when a new WhatsApp lead is assigned via Round-Robin."
                checked={settings.newLeadNotifications}
                onChange={(v) => onUpdateSettings({ newLeadNotifications: v })}
              />
              <ToggleRow
                label="Follow-up Reminders"
                description="Remind before scheduled today follow-up callbacks."
                checked={settings.followUpReminders}
                onChange={(v) => onUpdateSettings({ followUpReminders: v })}
              />
              <ToggleRow
                label="Message Sound"
                description="Play a sound alert on incoming customer WhatsApp messages."
                checked={settings.soundAlerts}
                onChange={(v) => onUpdateSettings({ soundAlerts: v })}
              />
            </div>
          </section>

          {/* Chat Preferences */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs">
            <h2 className="mb-2 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <MessageSquare className="h-4 w-4 text-[#008069]" />
              WhatsApp Chat Preferences
            </h2>
            <div className="divide-y divide-[#f0f2f5]">
              <ToggleRow
                label="Enter to Send"
                description="Press Enter to send message (Shift+Enter adds a new line)."
                checked={settings.enterToSend}
                onChange={(v) => onUpdateSettings({ enterToSend: v })}
              />
              <ToggleRow
                label="Auto-Append Signature"
                description="Automatically add your name signature to outgoing replies."
                checked={settings.appendSignature}
                onChange={(v) => onUpdateSettings({ appendSignature: v })}
              />
            </div>

            {settings.appendSignature && (
              <div className="mt-3 border-t border-[#f0f2f5] pt-3">
                <label
                  htmlFor="signature-input"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Reply Signature
                </label>
                <input
                  id="signature-input"
                  type="text"
                  value={settings.signatureText}
                  onChange={(e) => onUpdateSettings({ signatureText: e.target.value })}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* Quick Reply Templates Manager */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                <Sparkles className="h-4 w-4 text-[#008069]" />
                Quick Reply Templates ({templates.length})
              </h2>
            </div>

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
                    className="shrink-0 rounded-lg p-1.5 text-[#667781] transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddTemplate}
              className="space-y-2.5 border-t border-[#f0f2f5] pt-4"
            >
              <p className="text-xs font-semibold text-[#111b21]">Add New Template</p>
              <input
                type="text"
                value={tplLabel}
                onChange={(e) => setTplLabel(e.target.value)}
                placeholder="Template name (e.g. Discount Offer)"
                className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
              />
              <textarea
                rows={2}
                value={tplText}
                onChange={(e) => setTplText(e.target.value)}
                placeholder="Template message text..."
                className="w-full resize-y rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!tplLabel.trim() || !tplText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Template
              </button>
            </form>
          </section>

          {/* Reset Preferences */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-sm font-bold text-[#111b21]">Reset Preferences</h2>
              <p className="text-[11px] text-[#667781]">
                Reset local browser preferences &amp; UI settings.
              </p>
            </div>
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
                  className="rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#54656f] hover:bg-[#e9edef]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm Reset
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
