import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Calendar,
  Check,
  Clock,
  Mail,
  MessageSquare,
  Phone,
  Save,
  Settings,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  getCurrentMonthKey,
  getMonthKeyFromDate,
  isFollowUpToday,
} from '../../lib/crmUtils';
import type { AppPage, Lead, TelecallerProfile } from '../../types/crm';

interface TelecallerProfilePageProps {
  profile: TelecallerProfile;
  leads: Lead[];
  isOnline: boolean;
  onToggleOnline: () => void;
  onUpdateProfile: (updates: Partial<Pick<TelecallerProfile, 'phone' | 'shift' | 'bio'>>) => void;
  onBack: () => void;
  onNavigate: (page: AppPage) => void;
}

export function TelecallerProfilePage({
  profile,
  leads,
  isOnline,
  onToggleOnline,
  onUpdateProfile,
  onBack,
  onNavigate,
}: TelecallerProfilePageProps) {
  const [phone, setPhone] = useState(profile.phone);
  const [shift, setShift] = useState(profile.shift);
  const [bio, setBio] = useState(profile.bio);
  const [savedNotice, setSavedNotice] = useState(false);

  const currentMonthKey = getCurrentMonthKey();
  const thisMonthLeads = leads.filter(
    (l) => getMonthKeyFromDate(l.createdAt) === currentMonthKey
  );
  const convertedTotal = leads.filter((l) => l.status === 'Converted').length;
  const todayFollowUps = leads.filter((l) => isFollowUpToday(l.nextFollowUp)).length;

  const isDirty = phone !== profile.phone || shift !== profile.shift || bio !== profile.bio;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      phone: phone.trim() || profile.phone,
      shift: shift.trim() || profile.shift,
      bio: bio.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const initials = profile.name
    .split(' ')
    .map((n) => n[0])
    .join('');

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      <header className="flex items-center justify-between gap-3 bg-[#008069] px-4 py-3 text-white shadow-xs lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="inline-flex items-center justify-center rounded-full p-1.5 text-white transition hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-base font-bold leading-tight">My Profile</h1>
            <p className="text-[11px] text-white/80">
              Personal &amp; Account Information
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleOnline}
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            isOnline
              ? 'bg-white/15 text-white hover:bg-white/25'
              : 'bg-black/20 text-white/85 hover:bg-black/30'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${isOnline ? 'bg-[#25D366]' : 'bg-slate-300'}`}
          />
          {isOnline ? 'Active' : 'Paused'}
        </button>
      </header>

      <main className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {/* Identity Banner Card */}
          <section className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-xs">
            <div className="h-24 bg-gradient-to-r from-[#075E54] to-[#008069]" />
            <div className="px-5 pb-5">
              <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-[#d9fdd3] text-2xl font-bold text-[#075E54] shadow-md">
                  {initials}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7fce3] px-3 py-1 text-xs font-semibold text-[#008069]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {profile.employeeCode}
                </span>
              </div>

              <div className="mt-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xl font-bold text-[#111b21]">{profile.name}</h2>
                  <BadgeCheck className="h-5 w-5 text-[#008069]" />
                </div>
                <p className="text-xs text-[#667781]">
                  {profile.role} • {profile.department}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5 border-t border-[#f0f2f5] pt-4 text-center">
                <div>
                  <p className="text-lg font-bold text-[#111b21]">{thisMonthLeads.length}</p>
                  <p className="text-[11px] text-[#667781]">Leads This Month</p>
                </div>
                <div className="border-x border-[#f0f2f5]">
                  <p className="text-lg font-bold text-[#008069]">{convertedTotal}</p>
                  <p className="text-[11px] text-[#667781]">Total Converted</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-purple-700">{todayFollowUps}</p>
                  <p className="text-[11px] text-[#667781]">Today Follow-ups</p>
                </div>
              </div>
            </div>
          </section>

          {/* Work & Account Info (Read-only, managed by Admin/Manager) */}
          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs">
            <h3 className="mb-4 text-sm font-bold text-[#111b21]">Account &amp; Reporting Details</h3>
            <dl className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <Mail className="h-4 w-4" />
                  Work Email
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.email}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <MessageSquare className="h-4 w-4 text-[#008069]" />
                  WhatsApp Line
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.whatsappNumber}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <UserCheck className="h-4 w-4 text-[#008069]" />
                  Reporting Manager
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.managerName}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <Briefcase className="h-4 w-4" />
                  Department
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.department}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <Calendar className="h-4 w-4" />
                  Joined
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.joinedAt}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-3">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <ShieldCheck className="h-4 w-4 text-[#008069]" />
                  Lead Scope
                </dt>
                <dd className="font-semibold text-[#008069]">My Assigned Only</dd>
              </div>
            </dl>
          </section>

          {/* Editable Personal Information */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111b21]">Personal Information</h3>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e7fce3] px-2.5 py-0.5 text-xs font-semibold text-[#008069]">
                  <Check className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-phone"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#54656f]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Personal Contact Number
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3.5 py-2.5 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00a884]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-shift"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#54656f]"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Shift Timing
                </label>
                <input
                  id="profile-shift"
                  type="text"
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3.5 py-2.5 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00a884]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-bio"
                className="mb-1.5 block text-xs font-semibold text-[#54656f]"
              >
                Role Note / About
              </label>
              <textarea
                id="profile-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full resize-y rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3.5 py-2.5 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00a884]/20"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>
          </form>

          {/* Quick Jump Cards to Reports & Settings */}
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="flex items-center justify-between rounded-2xl border border-[#e9edef] bg-white p-4 text-left shadow-xs transition hover:border-[#00a884] hover:bg-[#e7fce3]/30"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e7fce3] text-[#008069]">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111b21]">Reports &amp; Analytics</p>
                  <p className="text-[11px] text-[#667781]">
                    Monthly data, lead-by-lead report &amp; CSV export
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#008069]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center justify-between rounded-2xl border border-[#e9edef] bg-white p-4 text-left shadow-xs transition hover:border-[#00a884] hover:bg-[#e7fce3]/30"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f0f2f5] text-[#54656f]">
                  <Settings className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111b21]">Settings</p>
                  <p className="text-[11px] text-[#667781]">
                    Notifications, quick templates &amp; chat prefs
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#54656f]" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
