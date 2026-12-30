import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ManagerSettings, QuickReplyTemplate } from '../../types/crm';

interface ManagerSettingsPageProps {
  settings: ManagerSettings;
  templates: QuickReplyTemplate[];
  onUpdateSettings: (updates: Partial<ManagerSettings>) => void;
  onAddTemplate: (label: string, text: string) => void;
  onDeleteTemplate: (id: string) => void;
  onResetDemoData: () => void;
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

export function ManagerSettingsPage({
  settings,
  templates,
  onUpdateSettings,
  onAddTemplate,
  onDeleteTemplate,
  onResetDemoData,
  onBack,
}: ManagerSettingsPageProps) {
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
      <div className="flex items-center gap-2.5 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#111b21] hover:bg-[#f0f2f5]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-base font-bold text-[#111b21]">Settings</h1>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Bell className="h-4 w-4 text-[#008069]" />
              Team &amp; Alerts
            </h2>
            <div className="divide-y divide-[#f0f2f5]">
              <ToggleRow
                label="Round-Robin Active Telecallers Only"
                checked={settings.roundRobinActiveOnly}
                onChange={(v) => onUpdateSettings({ roundRobinActiveOnly: v })}
              />
              <ToggleRow
                label="Handover Alerts"
                checked={settings.handoverAlerts}
                onChange={(v) => onUpdateSettings({ handoverAlerts: v })}
              />
              <ToggleRow
                label="New Lead Alerts"
                checked={settings.newLeadAlerts}
                onChange={(v) => onUpdateSettings({ newLeadAlerts: v })}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <MessageSquare className="h-4 w-4 text-[#008069]" />
              Chat Preferences
            </h2>
            <div className="divide-y divide-[#f0f2f5]">
              <ToggleRow
                label="Enter to Send"
                checked={settings.enterToSend}
                onChange={(v) => onUpdateSettings({ enterToSend: v })}
              />
              <ToggleRow
                label="Append Signature"
                checked={settings.appendSignature}
                onChange={(v) => onUpdateSettings({ appendSignature: v })}
              />
            </div>
            {settings.appendSignature && (
              <input
                type="text"
                value={settings.signatureText}
                onChange={(e) => onUpdateSettings({ signatureText: e.target.value })}
                className="mt-2 w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:outline-none"
              />
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
              <Sparkles className="h-4 w-4 text-[#008069]" />
              Quick Templates ({templates.length})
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
                placeholder="Template text"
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
                    onResetDemoData();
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
