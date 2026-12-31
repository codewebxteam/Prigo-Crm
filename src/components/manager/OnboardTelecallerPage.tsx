import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  buildCredentialsShareText,
  generateLoginId,
  normalizeDepartment,
  normalizePhone,
} from '../../lib/crmUtils';
import type {
  Lead,
  LeadCategory,
  TeamMember,
  TelecallerExperience,
} from '../../types/crm';

export interface TelecallerFormData {
  name: string;
  email: string;
  phone: string;
  experience: TelecallerExperience;
  department: string;
  city: string;
  whatsappNumber: string;
  shift: string;
  bio: string;
  targetMonthly: number;
  loginId: string;
  password: string;
  mustChangePassword: boolean;
}

interface OnboardTelecallerPageProps {
  editingMember: TeamMember | null;
  allTelecallers: TeamMember[];
  allLeads: Lead[];
  currentManagerId: string;
  defaultDepartment?: LeadCategory;
  nextEmployeeCode: string;
  onSave: (data: TelecallerFormData) => TeamMember | Promise<TeamMember>;
  onAddExisting: (memberId: string) => void;
  onViewProfile: (member: TeamMember) => void;
  onBack: () => void;
}

export function OnboardTelecallerPage({
  editingMember,
  allTelecallers,
  allLeads,
  currentManagerId,
  defaultDepartment,
  nextEmployeeCode,
  onSave,
  onAddExisting,
  onViewProfile,
  onBack,
}: OnboardTelecallerPageProps) {
  const codeSuffix = nextEmployeeCode.replace(/\D/g, '').slice(-3) || '404';

  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [existingSearch, setExistingSearch] = useState('');

  const [name, setName] = useState(editingMember?.name ?? '');
  const [phone, setPhone] = useState(editingMember?.phone ?? '');
  const [email, setEmail] = useState(editingMember?.email ?? '');
  const [experience, setExperience] = useState<TelecallerExperience>(
    editingMember?.experience ?? 'Fresher'
  );
  const [department, setDepartment] = useState<LeadCategory>(
    normalizeDepartment(editingMember?.department) ?? defaultDepartment ?? 'Solar'
  );
  const [city, setCity] = useState(editingMember?.city ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(
    editingMember?.whatsappNumber ?? ''
  );
  const [shift, setShift] = useState(editingMember?.shift ?? '9:30 AM – 6:30 PM');
  const [bio, setBio] = useState(editingMember?.bio ?? '');
  const [targetMonthly, setTargetMonthly] = useState(
    String(editingMember?.targetMonthly ?? 8)
  );

  const [loginId, setLoginId] = useState(editingMember?.loginId ?? '');
  const [loginIdEdited, setLoginIdEdited] = useState(Boolean(editingMember));
  const [password, setPassword] = useState(editingMember?.password ?? '');
  const [showPassword, setShowPassword] = useState(!editingMember);
  const [mustChangePassword, setMustChangePassword] = useState(
    editingMember?.mustChangePassword ?? true
  );

  const [createdMember, setCreatedMember] = useState<TeamMember | null>(null);
  const [addedExisting, setAddedExisting] = useState<TeamMember | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  // Strictly ONLY unassigned telecallers (not in ANY manager's team)
  const unassignedPool = useMemo(
    () => allTelecallers.filter((m) => m.managerId === null),
    [allTelecallers]
  );

  const filteredPool = useMemo(() => {
    const q = existingSearch.trim().toLowerCase();
    return unassignedPool.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.employeeCode.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q)
    );
  }, [unassignedPool, existingSearch]);

  // Duplicate phone check across ALL telecallers (any team or unassigned)
  const duplicateOwner = useMemo(() => {
    const norm = normalizePhone(phone);
    if (norm.length < 10) return null;
    return (
      allTelecallers.find(
        (m) => m.id !== editingMember?.id && normalizePhone(m.phone) === norm
      ) ?? null
    );
  }, [phone, allTelecallers, editingMember]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingMember && !loginIdEdited) {
      setLoginId(val.trim() ? generateLoginId(val, codeSuffix) : '');
    }
  };

  const handleCopyCredentials = async (member: TeamMember) => {
    try {
      await navigator.clipboard.writeText(buildCredentialsShareText(member));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePickExisting = (member: TeamMember) => {
    onAddExisting(member.id);
    setAddedExisting(member);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !password.trim() || duplicateOwner || savingRef.current) return;

    const finalLoginId = loginId.trim() || generateLoginId(name.trim(), codeSuffix);
    const finalPassword = password.trim();

    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await onSave({
        name: name.trim(),
        phone: phone.trim(),
        email:
          email.trim() ||
          `${name.trim().toLowerCase().replace(/\s+/g, '.')}@prigocrm.in`,
        experience,
        department,
        city: city.trim() || 'India',
        whatsappNumber: whatsappNumber.trim() || phone.trim(),
        shift: shift.trim() || '9:30 AM – 6:30 PM',
        bio: bio.trim(),
        targetMonthly: Math.max(1, Number(targetMonthly) || 8),
        loginId: finalLoginId,
        password: finalPassword,
        mustChangePassword,
      });

      if (editingMember) {
        onBack();
      } else {
        setCreatedMember(saved);
      }
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Failed to save telecaller');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const waShareHref = createdMember
    ? `https://wa.me/${createdMember.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
        buildCredentialsShareText(createdMember)
      )}`
    : '#';

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to team"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#111b21] hover:bg-[#f0f2f5]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-base font-bold text-[#111b21]">
            {createdMember
              ? 'Account Created'
              : addedExisting
                ? 'Added to My Team'
                : editingMember
                  ? `Edit ${editingMember.name}`
                  : 'Onboard Telecaller'}
          </h1>
          <p className="text-[11px] text-[#667781]">
            {editingMember
              ? editingMember.employeeCode
              : addedExisting
                ? addedExisting.employeeCode
                : nextEmployeeCode}
          </p>
        </div>
      </div>

      {/* Mode Switcher (only when onboarding new — not editing or success state) */}
      {!editingMember && !createdMember && !addedExisting && (
        <div className="border-b border-[#e9edef] bg-white px-4 lg:px-6">
          <div className="mx-auto flex max-w-3xl gap-6">
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition ${
                mode === 'new'
                  ? 'border-[#008069] text-[#008069]'
                  : 'border-transparent text-[#667781] hover:text-[#111b21]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              New Telecaller
            </button>
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition ${
                mode === 'existing'
                  ? 'border-[#008069] text-[#008069]'
                  : 'border-transparent text-[#667781] hover:text-[#111b21]'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Add Existing
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  mode === 'existing'
                    ? 'bg-[#e7fce3] text-[#008069]'
                    : 'bg-[#f0f2f5] text-[#54656f]'
                }`}
              >
                {unassignedPool.length}
              </span>
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        {addedExisting ? (
          <div className="mx-auto max-w-md rounded-2xl border border-[#e9edef] bg-white p-6 text-center shadow-2xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e7fce3] text-[#008069]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-3 text-lg font-bold text-[#111b21]">
              {addedExisting.name}
            </h2>
            <p className="mt-1 text-xs text-[#667781]">
              Added to your team with existing profile, login ID &amp; full history.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-5 w-full rounded-xl bg-[#008069] py-2.5 text-xs font-semibold text-white hover:bg-[#075E54]"
            >
              Back to My Team
            </button>
          </div>
        ) : createdMember ? (
          <div className="mx-auto max-w-md rounded-2xl border border-[#e9edef] bg-white p-6 text-center shadow-2xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e7fce3] text-[#008069]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-3 text-lg font-bold text-[#111b21]">
              {createdMember.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#667781]">
              {createdMember.employeeCode} • {createdMember.experience}
            </p>

            <div className="mt-5 space-y-2.5 rounded-2xl border border-[#e9edef] bg-[#f8fafb] p-4 text-left text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#667781]">Login ID</span>
                <code className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-[#111b21] ring-1 ring-[#e9edef]">
                  {createdMember.loginId}
                </code>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#667781]">Password</span>
                <code className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-[#008069] ring-1 ring-[#e9edef]">
                  {createdMember.password}
                </code>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyCredentials(createdMember)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-2.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#008069]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy ID &amp; Pass
                  </>
                )}
              </button>
              <a
                href={waShareHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-bold text-[#075E54] hover:brightness-95"
              >
                <Send className="h-4 w-4" />
                Send on WhatsApp
              </a>
            </div>

            <button
              type="button"
              onClick={onBack}
              className="mt-3 w-full rounded-xl bg-[#008069] py-2.5 text-xs font-semibold text-white hover:bg-[#075E54]"
            >
              Back to My Team
            </button>
          </div>
        ) : mode === 'existing' && !editingMember ? (
          /* Existing Unassigned Telecallers Pool */
          <div className="mx-auto max-w-3xl space-y-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667781]" />
              <input
                type="search"
                value={existingSearch}
                onChange={(e) => setExistingSearch(e.target.value)}
                placeholder="Search available telecallers by name, phone, city..."
                className="w-full rounded-full border border-[#e9edef] bg-white py-2.5 pl-10 pr-4 text-xs text-[#111b21] focus:border-[#008069] focus:outline-none"
              />
            </div>

            {filteredPool.length === 0 ? (
              <div className="rounded-2xl border border-[#e9edef] bg-white p-10 text-center">
                <UserCheck className="mx-auto mb-2 h-8 w-8 text-[#aebac1]" />
                <p className="text-sm font-semibold text-[#111b21]">
                  No unassigned telecallers available
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredPool.map((m) => {
                  const historyLeads = allLeads.filter((l) => l.assignedToId === m.id);
                  const historyConverted = historyLeads.filter(
                    (l) => l.status === 'Converted'
                  ).length;
                  const initials = m.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('');

                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs transition hover:border-[#00a884]/40"
                    >
                      <button
                        type="button"
                        onClick={() => onViewProfile(m)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f0f2f5] text-sm font-bold text-[#54656f]">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-[#111b21]">
                              {m.name}
                            </p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                m.experience === 'Experienced'
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {m.experience}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[#667781]">
                            {m.employeeCode} • {m.phone} • {m.city}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#54656f]">
                            Joined {m.joinedAt} • {historyLeads.length} past leads (
                            {historyConverted} conv.)
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewProfile(m)}
                          className="rounded-xl bg-[#f0f2f5] px-3 py-2 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                        >
                          Profile &amp; Report
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickExisting(m)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#075E54]"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* New / Edit Form with Strict Duplicate Phone Guard */
          <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-4">
            <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-5 shadow-2xs">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                <UserPlus className="h-4 w-4 text-[#008069]" />
                Profile Details
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="tc-name"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Full Name *
                  </label>
                  <input
                    id="tc-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Kriti Singh"
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tc-phone"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Phone *
                  </label>
                  <input
                    id="tc-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className={`w-full rounded-xl border px-3 py-2 text-xs text-[#111b21] focus:bg-white focus:outline-none ${
                      duplicateOwner
                        ? 'border-rose-400 bg-rose-50/50 focus:border-rose-500'
                        : 'border-[#e9edef] bg-[#f8fafb] focus:border-[#008069]'
                    }`}
                  />
                  {duplicateOwner && (
                    <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-700">
                      <p className="flex items-start gap-1.5 font-semibold">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Phone already registered to {duplicateOwner.name} (
                          {duplicateOwner.employeeCode})
                          {duplicateOwner.managerId === null
                            ? ' — currently unassigned.'
                            : duplicateOwner.managerId === currentManagerId
                              ? ' — already in your team.'
                              : ' — already in another manager team.'}
                        </span>
                      </p>
                      {duplicateOwner.managerId === null && !editingMember && (
                        <button
                          type="button"
                          onClick={() => handlePickExisting(duplicateOwner)}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#008069] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#075E54]"
                        >
                          <UserPlus className="h-3 w-3" />
                          Add {duplicateOwner.name.split(' ')[0]} to My Team
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="tc-email"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Work Email
                  </label>
                  <input
                    id="tc-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@prigocrm.in"
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tc-exp"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Experience Level
                  </label>
                  <select
                    id="tc-exp"
                    value={experience}
                    onChange={(e) =>
                      setExperience(e.target.value as TelecallerExperience)
                    }
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  >
                    <option value="Fresher">Fresher</option>
                    <option value="Experienced">Experienced</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 block text-xs font-semibold text-[#54656f]">
                    Department (Round-Robin Pool) *
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {LEAD_CATEGORIES.map((dept) => {
                      const active = department === dept;
                      return (
                        <button
                          key={dept}
                          type="button"
                          onClick={() => setDepartment(dept)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ring-1 ring-inset transition ${
                            active
                              ? CATEGORY_BADGE_STYLES[dept]
                              : 'bg-[#f8fafb] text-[#54656f] ring-[#e9edef] hover:bg-[#f0f2f5]'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          {dept}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="tc-city"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    City
                  </label>
                  <input
                    id="tc-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Mumbai"
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="tc-wa"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Assigned WhatsApp Line
                  </label>
                  <input
                    id="tc-wa"
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+91 98100 00..."
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tc-target"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Monthly Target
                  </label>
                  <input
                    id="tc-target"
                    type="number"
                    min={1}
                    value={targetMonthly}
                    onChange={(e) => setTargetMonthly(e.target.value)}
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tc-shift"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Shift
                </label>
                <input
                  id="tc-shift"
                  type="text"
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                  className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="tc-bio"
                  className="mb-1 block text-xs font-semibold text-[#54656f]"
                >
                  Role Note
                </label>
                <textarea
                  id="tc-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Short note..."
                  className="w-full resize-y rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                />
              </div>
            </section>

            {/* Login Credentials Card */}
            <section className="space-y-3 rounded-2xl border border-[#008069]/20 bg-white p-5 shadow-2xs">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
                <KeyRound className="h-4 w-4" />
                Login ID &amp; Password
              </h2>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="tc-login-id"
                      className="text-xs font-semibold text-[#54656f]"
                    >
                      Login ID *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginId(generateLoginId(name || 'telecaller', codeSuffix));
                        setLoginIdEdited(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#008069] hover:underline"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Generate
                    </button>
                  </div>
                  <input
                    id="tc-login-id"
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => {
                      setLoginId(e.target.value);
                      setLoginIdEdited(true);
                    }}
                    placeholder="e.g. kriti.tc404"
                    className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 font-mono text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tc-password"
                    className="mb-1 block text-xs font-semibold text-[#54656f]"
                  >
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="tc-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] py-2 pl-3 pr-10 font-mono text-xs font-semibold text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#667781] hover:bg-[#e9edef]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#f0f2f5] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#111b21]">
                  Require password change on first login
                </span>
                <input
                  type="checkbox"
                  checked={mustChangePassword}
                  onChange={(e) => setMustChangePassword(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#008069]"
                />
              </label>
            </section>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onBack}
                className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#111b21] ring-1 ring-[#e9edef] hover:bg-[#f0f2f5] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(duplicateOwner) || saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving
                  ? 'Saving...'
                  : editingMember
                    ? 'Save Profile'
                    : 'Create Account'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
