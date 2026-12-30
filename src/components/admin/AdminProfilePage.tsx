import { useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Check,
  ChevronRight,
  Edit3,
  KeyRound,
  Mail,
  MessageSquare,
  Phone,
  Repeat2,
  Save,
  Settings,
  Shield,
  ShieldBan,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  AdminPage,
  AdminProfile,
  Lead,
  ManagerProfile,
  RoleView,
  TeamMember,
} from '../../types/crm';

interface AdminProfilePageProps {
  profile: AdminProfile;
  managers: ManagerProfile[];
  telecallers: TeamMember[];
  leads: Lead[];
  isWaConnected: boolean;
  onUpdateProfile: (updates: Partial<Pick<AdminProfile, 'phone' | 'bio'>>) => void;
  onNavigate: (page: AdminPage) => void;
  onSwitchRole: (role: RoleView) => void;
  onUnblockManager: (manager: ManagerProfile) => void;
  onUnblockTelecaller: (member: TeamMember) => void;
}

export function AdminProfilePage({
  profile,
  managers,
  telecallers,
  leads,
  isWaConnected,
  onUpdateProfile,
  onNavigate,
  onSwitchRole,
  onUnblockManager,
  onUnblockTelecaller,
}: AdminProfilePageProps) {
  const [editing, setEditing] = useState(false);
  const [showBlockedList, setShowBlockedList] = useState(false);
  const [phone, setPhone] = useState(profile.phone);
  const [bio, setBio] = useState(profile.bio);
  const [savedNotice, setSavedNotice] = useState(false);

  const blockedManagers = managers.filter((m) => m.isBlocked);
  const blockedTelecallers = telecallers.filter((t) => t.isBlocked);
  const totalBlocked = blockedManagers.length + blockedTelecallers.length;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({ phone: phone.trim() || profile.phone, bio: bio.trim() });
    setEditing(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const initials = profile.name
    .split(' ')
    .map((n) => n[0])
    .join('');

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <div className="flex items-center justify-between border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <h1 className="text-base font-bold text-[#111b21]">Profile</h1>
        {savedNotice && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#e7fce3] px-2.5 py-0.5 text-xs font-semibold text-[#008069]">
            <Check className="h-3.5 w-3.5" />
            Saved
          </span>
        )}
      </div>

      <main className="flex-1 overflow-y-auto pb-4">
        <div className="mx-auto max-w-2xl space-y-3 sm:p-5">
          {/* WhatsApp-Style Top Profile Row */}
          <section className="border-b border-[#e9edef] bg-white p-4 sm:rounded-2xl sm:border sm:shadow-2xs">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#075E54] to-[#008069] text-xl font-bold text-white shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-lg font-bold text-[#111b21]">
                    {profile.name}
                  </h2>
                  <BadgeCheck className="h-4 w-4 shrink-0 text-[#008069]" />
                </div>
                <p className="truncate text-xs text-[#667781]">{profile.bio}</p>
                <p className="mt-1 text-[11px] font-medium text-[#008069]">
                  {profile.employeeCode} • Super Admin • {profile.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                aria-label="Edit profile"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] text-[#008069] hover:bg-[#e7fce3]"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            </div>

            {editing && (
              <form
                onSubmit={handleSave}
                className="mt-4 space-y-3 border-t border-[#f0f2f5] pt-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ad-phone"
                      className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#54656f]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Phone
                    </label>
                    <input
                      id="ad-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ad-email"
                      className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#54656f]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </label>
                    <input
                      id="ad-email"
                      type="text"
                      readOnly
                      value={profile.email}
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f0f2f5] px-3 py-2 text-xs text-[#667781]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="ad-bio"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    About
                  </label>
                  <input
                    id="ad-bio"
                    type="text"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl bg-[#f0f2f5] px-3.5 py-2 text-xs font-semibold text-[#111b21]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075E54]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Main WhatsApp-Style Settings Menu */}
          <section className="divide-y divide-[#f0f2f5] border-y border-[#e9edef] bg-white sm:rounded-2xl sm:border sm:shadow-2xs">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e7fce3] text-[#008069]">
                <Settings className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">
                  Settings &amp; WhatsApp API
                </p>
                <p className="truncate text-xs text-[#667781]">
                  Toggles, API keys, webhook, Round-Robin &amp; templates
                </p>
              </div>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isWaConnected ? 'bg-[#25D366]' : 'bg-rose-500'
                }`}
              />
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8696a0]" />
            </button>

            <button
              type="button"
              onClick={() => setShowBlockedList((v) => !v)}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <ShieldBan className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">Blocked Accounts</p>
                <p className="truncate text-xs text-[#667781]">
                  {totalBlocked === 0
                    ? 'No blocked managers or telecallers'
                    : `${totalBlocked} blocked • Login access denied`}
                </p>
              </div>
              {totalBlocked > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  {totalBlocked}
                </span>
              )}
              <ChevronRight
                className={`h-4 w-4 shrink-0 text-[#8696a0] transition-transform ${
                  showBlockedList ? 'rotate-90' : ''
                }`}
              />
            </button>

            {showBlockedList && (
              <div className="space-y-2 bg-[#f8fafb] px-4 py-3">
                {totalBlocked === 0 ? (
                  <p className="py-2 text-center text-xs text-[#667781]">
                    All accounts currently have login access.
                  </p>
                ) : (
                  <>
                    {blockedManagers.map((mg) => (
                      <div
                        key={mg.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-rose-100"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#111b21]">
                            {mg.name}{' '}
                            <span className="text-[10px] font-semibold text-rose-600">
                              Manager
                            </span>
                          </p>
                          <p className="font-mono text-[10px] text-[#667781]">
                            {mg.loginId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUnblockManager(mg)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#e7fce3] px-2.5 py-1.5 text-[11px] font-semibold text-[#008069] hover:bg-[#d9fdd3]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Unblock
                        </button>
                      </div>
                    ))}
                    {blockedTelecallers.map((tc) => (
                      <div
                        key={tc.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-rose-100"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#111b21]">
                            {tc.name}{' '}
                            <span className="text-[10px] font-semibold text-rose-600">
                              Telecaller
                            </span>
                          </p>
                          <p className="font-mono text-[10px] text-[#667781]">
                            {tc.loginId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUnblockTelecaller(tc)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#e7fce3] px-2.5 py-1.5 text-[11px] font-semibold text-[#008069] hover:bg-[#d9fdd3]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Unblock
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('managers')}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] text-[#008069]">
                <Shield className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">Managers</p>
                <p className="text-xs text-[#667781]">
                  {managers.length} managers appointed
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8696a0]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] text-[#008069]">
                <Users className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">All Telecallers</p>
                <p className="text-xs text-[#667781]">
                  {telecallers.length} total accounts
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8696a0]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] text-[#008069]">
                <BarChart3 className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">Reports</p>
                <p className="text-xs text-[#667781]">{leads.length} total leads</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8696a0]" />
            </button>
          </section>

          {/* Role Preview Switcher (convenient on phone too) */}
          <section className="divide-y divide-[#f0f2f5] border-y border-[#e9edef] bg-white sm:rounded-2xl sm:border sm:shadow-2xs">
            <div className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#667781]">
              Switch Panel View
            </div>
            <button
              type="button"
              onClick={() => onSwitchRole('manager')}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e7fce3] text-[#008069]">
                <Repeat2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">Manager View</p>
                <p className="text-xs text-[#667781]">Test manager login &amp; block</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8696a0]" />
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('telecaller')}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-[#f5f6f6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f2f5] text-[#54656f]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111b21]">Telecaller View</p>
                <p className="text-xs text-[#667781]">Test telecaller login &amp; block</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8696a0]" />
            </button>
            <div className="flex items-center gap-3 px-4 py-3 text-xs text-[#667781]">
              <MessageSquare className="h-4 w-4 text-[#008069]" />
              <span>WA Business: {profile.whatsappDisplayNumber}</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
