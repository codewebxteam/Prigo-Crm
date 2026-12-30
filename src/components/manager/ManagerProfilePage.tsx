import { useState } from 'react';
import {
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
  Users,
} from 'lucide-react';
import type { Lead, ManagerPage, ManagerProfile, TeamMember } from '../../types/crm';

interface ManagerProfilePageProps {
  profile: ManagerProfile;
  teamMembers: TeamMember[];
  leads: Lead[];
  onUpdateProfile: (updates: Partial<Pick<ManagerProfile, 'phone' | 'shift' | 'bio'>>) => void;
  onNavigate: (page: ManagerPage) => void;
}

export function ManagerProfilePage({
  profile,
  teamMembers,
  leads,
  onUpdateProfile,
  onNavigate,
}: ManagerProfilePageProps) {
  const [phone, setPhone] = useState(profile.phone);
  const [shift, setShift] = useState(profile.shift);
  const [bio, setBio] = useState(profile.bio);
  const [savedNotice, setSavedNotice] = useState(false);

  const isDirty = phone !== profile.phone || shift !== profile.shift || bio !== profile.bio;
  const converted = leads.filter((l) => l.status === 'Converted').length;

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
      <div className="border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <h1 className="text-base font-bold text-[#111b21]">My Profile</h1>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        <div className="mx-auto max-w-4xl space-y-4">
          <section className="overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-2xs">
            <div className="h-20 bg-gradient-to-r from-[#075E54] to-[#008069]" />
            <div className="px-5 pb-5">
              <div className="-mt-9 flex flex-wrap items-end justify-between gap-3">
                <div className="flex h-18 w-18 items-center justify-center rounded-2xl border-4 border-white bg-[#d9fdd3] text-xl font-bold text-[#075E54] shadow-md">
                  {initials}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7fce3] px-3 py-1 text-xs font-semibold text-[#008069]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {profile.employeeCode}
                </span>
              </div>

              <div className="mt-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-lg font-bold text-[#111b21]">{profile.name}</h2>
                  <BadgeCheck className="h-4 w-4 text-[#008069]" />
                </div>
                <p className="text-xs text-[#667781]">
                  {profile.role} • {profile.department}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#f0f2f5] pt-4 text-center">
                <div>
                  <p className="text-lg font-bold tabular-nums text-[#111b21]">
                    {teamMembers.length}
                  </p>
                  <p className="text-[11px] text-[#667781]">Telecallers</p>
                </div>
                <div className="border-x border-[#f0f2f5]">
                  <p className="text-lg font-bold tabular-nums text-[#111b21]">
                    {leads.length}
                  </p>
                  <p className="text-[11px] text-[#667781]">Team Leads</p>
                </div>
                <div>
                  <p className="text-lg font-bold tabular-nums text-[#008069]">
                    {converted}
                  </p>
                  <p className="text-[11px] text-[#667781]">Converted</p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
            <h3 className="mb-3 text-sm font-bold text-[#111b21]">Account Details</h3>
            <dl className="grid gap-2.5 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.email}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <MessageSquare className="h-3.5 w-3.5 text-[#008069]" />
                  WhatsApp
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.whatsappNumber}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <Briefcase className="h-3.5 w-3.5" />
                  Department
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.department}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                <dt className="inline-flex items-center gap-2 text-[#667781]">
                  <Calendar className="h-3.5 w-3.5" />
                  Joined
                </dt>
                <dd className="font-semibold text-[#111b21]">{profile.joinedAt}</dd>
              </div>
            </dl>
          </section>

          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs"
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

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mg-phone"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#54656f]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Phone
                </label>
                <input
                  id="mg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="mg-shift"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#54656f]"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Shift
                </label>
                <input
                  id="mg-shift"
                  type="text"
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="mg-bio"
                className="mb-1 block text-xs font-semibold text-[#54656f]"
              >
                About
              </label>
              <textarea
                id="mg-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full resize-y rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-semibold text-white hover:bg-[#075E54] disabled:bg-slate-300"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="flex items-center justify-between rounded-2xl border border-[#e9edef] bg-white p-4 text-left shadow-2xs transition hover:border-[#00a884]"
            >
              <span className="inline-flex items-center gap-2.5 text-sm font-bold text-[#111b21]">
                <Users className="h-4 w-4 text-[#008069]" />
                Team
              </span>
              <ArrowRight className="h-4 w-4 text-[#008069]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="flex items-center justify-between rounded-2xl border border-[#e9edef] bg-white p-4 text-left shadow-2xs transition hover:border-[#00a884]"
            >
              <span className="inline-flex items-center gap-2.5 text-sm font-bold text-[#111b21]">
                <BarChart3 className="h-4 w-4 text-[#008069]" />
                Reports
              </span>
              <ArrowRight className="h-4 w-4 text-[#008069]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center justify-between rounded-2xl border border-[#e9edef] bg-white p-4 text-left shadow-2xs transition hover:border-[#00a884]"
            >
              <span className="inline-flex items-center gap-2.5 text-sm font-bold text-[#111b21]">
                <Settings className="h-4 w-4 text-[#54656f]" />
                Settings
              </span>
              <ArrowRight className="h-4 w-4 text-[#54656f]" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
