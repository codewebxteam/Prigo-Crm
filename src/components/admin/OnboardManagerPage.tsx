import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  CATEGORY_BADGE_STYLES,
  LEAD_CATEGORIES,
  buildCredentialsShareText,
  generateManagerLoginId,
  normalizeDepartment,
  normalizePhone,
} from '../../lib/crmUtils';
import type {
  LeadCategory,
  ManagerPermissions,
  ManagerProfile,
  TeamMember,
} from '../../types/crm';

export interface ManagerFormData {
  name: string;
  email: string;
  phone: string;
  department: string;
  city: string;
  whatsappNumber: string;
  shift: string;
  bio: string;
  loginId: string;
  password: string;
  mustChangePassword: boolean;
  permissions: ManagerPermissions;
  initialMemberIds: string[];
}

interface OnboardManagerPageProps {
  editingManager: ManagerProfile | null;
  allManagers: ManagerProfile[];
  unassignedTelecallers: TeamMember[];
  nextEmployeeCode: string;
  onSave: (data: ManagerFormData) => ManagerProfile | Promise<ManagerProfile>;
  onOpenManagerProfile?: (manager: ManagerProfile) => void;
  onBack: () => void;
}

const DEFAULT_PERMISSIONS: ManagerPermissions = {
  canAddTelecallers: true,
  canReassignLeads: true,
  canReplyWhatsapp: true,
  canExportReports: true,
};

const PERMISSION_ITEMS: Array<{
  key: keyof ManagerPermissions;
  label: string;
}> = [
  { key: 'canAddTelecallers', label: 'Add / Manage Telecallers' },
  { key: 'canReassignLeads', label: 'Reassign & Handover Leads' },
  { key: 'canReplyWhatsapp', label: 'Reply in WhatsApp Chats' },
  { key: 'canExportReports', label: 'View & Export Team Reports' },
];

export function OnboardManagerPage({
  editingManager,
  allManagers,
  unassignedTelecallers,
  nextEmployeeCode,
  onSave,
  onOpenManagerProfile,
  onBack,
}: OnboardManagerPageProps) {
  const codeSuffix = nextEmployeeCode.replace(/\D/g, '').slice(-2) || '03';

  const [name, setName] = useState(editingManager?.name ?? '');
  const [phone, setPhone] = useState(editingManager?.phone ?? '');
  const [email, setEmail] = useState(editingManager?.email ?? '');
  const [department, setDepartment] = useState<LeadCategory>(
    normalizeDepartment(editingManager?.department) ?? 'Solar'
  );
  const [city, setCity] = useState(editingManager?.city ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(
    editingManager?.whatsappNumber ?? ''
  );
  const [shift, setShift] = useState(
    editingManager?.shift ?? '9:30 AM – 6:30 PM (Mon–Sat)'
  );
  const [bio, setBio] = useState(editingManager?.bio ?? '');

  const [permissions, setPermissions] = useState<ManagerPermissions>(
    editingManager?.permissions ?? DEFAULT_PERMISSIONS
  );
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  const [loginId, setLoginId] = useState(editingManager?.loginId ?? '');
  const [loginIdEdited, setLoginIdEdited] = useState(Boolean(editingManager));
  const [password, setPassword] = useState(editingManager?.password ?? '');
  const [showPassword, setShowPassword] = useState(!editingManager);
  const [mustChangePassword, setMustChangePassword] = useState(
    editingManager?.mustChangePassword ?? true
  );

  const [createdManager, setCreatedManager] = useState<ManagerProfile | null>(null);
  const [assignedMembersOnCreate, setAssignedMembersOnCreate] = useState<TeamMember[]>(
    []
  );
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const duplicateManager = useMemo(() => {
    const norm = normalizePhone(phone);
    if (norm.length < 10) return null;
    return (
      allManagers.find(
        (m) => m.id !== editingManager?.id && normalizePhone(m.phone) === norm
      ) ?? null
    );
  }, [phone, allManagers, editingManager]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingManager && !loginIdEdited) {
      setLoginId(val.trim() ? generateManagerLoginId(val, codeSuffix) : '');
    }
  };

  const togglePermission = (key: keyof ManagerPermissions) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopy = async (manager: ManagerProfile) => {
    try {
      await navigator.clipboard.writeText(buildCredentialsShareText(manager));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !password.trim() || duplicateManager || savingRef.current) return;

    const assignedList = unassignedTelecallers.filter((m) =>
      selectedMemberIds.includes(m.id)
    );

    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await onSave({
        name: name.trim(),
        phone: phone.trim(),
        email:
          email.trim() ||
          `${name.trim().toLowerCase().replace(/\s+/g, '.')}@prigocrm.in`,
        department,
        city: city.trim() || 'India',
        whatsappNumber: whatsappNumber.trim() || phone.trim(),
        shift: shift.trim() || '9:30 AM – 6:30 PM',
        bio: bio.trim(),
        loginId: loginId.trim() || generateManagerLoginId(name.trim(), codeSuffix),
        password: password.trim(),
        mustChangePassword,
        permissions,
        initialMemberIds: editingManager ? [] : selectedMemberIds,
      });

      if (editingManager) {
        onBack();
      } else {
        setAssignedMembersOnCreate(assignedList);
        setCreatedManager(saved);
      }
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Failed to save manager');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const waShareHref = createdManager
    ? `https://wa.me/${createdManager.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
        buildCredentialsShareText(createdManager)
      )}`
    : '#';

  const previewInitials = (name.trim() || 'M')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const enabledPermCount = Object.values(permissions).filter(Boolean).length;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f0f2f5]">
      {/* Executive Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#e9edef] bg-white px-4 py-3 lg:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to managers"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#111b21] hover:bg-[#f0f2f5]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-[#111b21]">
              {createdManager
                ? 'Manager Appointed'
                : editingManager
                  ? `Edit ${editingManager.name}`
                  : 'Appoint New Manager'}
            </h1>
            <p className="text-[11px] text-[#667781]">
              {editingManager ? editingManager.employeeCode : nextEmployeeCode} •{' '}
              {department || 'Inside Sales'}
            </p>
          </div>
        </div>

        <span className="hidden items-center gap-1.5 rounded-full bg-[#e7fce3] px-3 py-1 text-[11px] font-bold text-[#075E54] sm:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          Manager Role
        </span>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-3.5 sm:p-5 lg:p-6">
        {createdManager ? (
          /* Success Appointment Card */
          <div className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-sm">
            <div className="bg-gradient-to-br from-[#075E54] via-[#008069] to-[#008f75] px-6 py-7 text-center text-white">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#25D366] text-[#075E54] shadow-md">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-3 text-xl font-bold">{createdManager.name}</h2>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold text-[#d9fdd3]">
                <Shield className="h-3 w-3" />
                {createdManager.employeeCode} • {createdManager.department}
              </p>
            </div>

            <div className="space-y-4 p-5">
              {assignedMembersOnCreate.length > 0 && (
                <div className="rounded-xl bg-[#f8fafb] p-3.5 ring-1 ring-[#e9edef]">
                  <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#111b21]">
                    <Users className="h-3.5 w-3.5 text-[#008069]" />
                    Assigned Team ({assignedMembersOnCreate.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {assignedMembersOnCreate.map((m) => (
                      <span
                        key={m.id}
                        className="rounded-full bg-[#e7fce3] px-2.5 py-0.5 text-[11px] font-semibold text-[#075E54]"
                      >
                        {m.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-[#008069]/20 bg-[#e7fce3]/40 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#54656f]">Login ID</span>
                  <code className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-[#111b21] ring-1 ring-[#e9edef]">
                    {createdManager.loginId}
                  </code>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#54656f]">Password</span>
                  <code className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-[#008069] ring-1 ring-[#e9edef]">
                    {createdManager.password}
                  </code>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopy(createdManager)}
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

              <div className="flex gap-2">
                {onOpenManagerProfile && (
                  <button
                    type="button"
                    onClick={() => onOpenManagerProfile(createdManager)}
                    className="flex-1 rounded-xl bg-[#f0f2f5] py-2.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef]"
                  >
                    Open Profile
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBack}
                  className="flex-1 rounded-xl bg-[#008069] py-2.5 text-xs font-semibold text-white hover:bg-[#075E54]"
                >
                  All Managers
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Executive 2-Column Layout with Live Manager Badge Preview */
          <form
            onSubmit={handleSubmit}
            className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-12 lg:items-start"
          >
            {/* Left: Structured Manager Form */}
            <div className="space-y-4 lg:col-span-8">
              {/* 1. Identity & Region */}
              <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                  <Shield className="h-4 w-4 text-[#008069]" />
                  Manager Identity &amp; Region
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="mg-form-name"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      Full Name *
                    </label>
                    <input
                      id="mg-form-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="e.g. Rohit Malhotra"
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs font-medium text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00a884]/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mg-form-phone"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      Phone *
                    </label>
                    <input
                      id="mg-form-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs text-[#111b21] focus:bg-white focus:outline-none ${
                        duplicateManager
                          ? 'border-rose-400 bg-rose-50/50 focus:border-rose-500'
                          : 'border-[#e9edef] bg-[#f8fafb] focus:border-[#008069]'
                      }`}
                    />
                    {duplicateManager && (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        Already registered to {duplicateManager.name} (
                        {duplicateManager.employeeCode}).
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1 block text-xs font-semibold text-[#54656f]">
                      Department (Lead Routing) *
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
                      htmlFor="mg-form-city"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      City / HQ
                    </label>
                    <input
                      id="mg-form-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Mumbai"
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="mg-form-email"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      Work Email
                    </label>
                    <input
                      id="mg-form-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@prigocrm.in"
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mg-form-wa"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      WhatsApp Line
                    </label>
                    <input
                      id="mg-form-wa"
                      type="tel"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="+91 98100 00..."
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="mg-form-shift"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      Shift
                    </label>
                    <input
                      id="mg-form-shift"
                      type="text"
                      value={shift}
                      onChange={(e) => setShift(e.target.value)}
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mg-form-bio"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      Short Note
                    </label>
                    <input
                      id="mg-form-bio"
                      type="text"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="e.g. Leading West zone conversions"
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 text-xs text-[#111b21] focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* 2. Assign Initial Team (Only when appointing a new manager) */}
              {!editingManager && (
                <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                      <Users className="h-4 w-4 text-[#008069]" />
                      Assign Initial Team
                    </h2>
                    <span className="rounded-full bg-[#e7fce3] px-2.5 py-0.5 text-[11px] font-bold text-[#075E54]">
                      {selectedMemberIds.length} Selected
                    </span>
                  </div>

                  {unassignedTelecallers.length === 0 ? (
                    <p className="rounded-xl bg-[#f8fafb] px-3.5 py-3 text-xs text-[#667781]">
                      No unassigned telecallers available right now.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {unassignedTelecallers.map((m) => {
                        const checked = selectedMemberIds.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleMember(m.id)}
                            className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                              checked
                                ? 'border-[#008069] bg-[#e7fce3]/60 ring-1 ring-[#008069]/30'
                                : 'border-[#e9edef] bg-[#f8fafb] hover:bg-[#f0f2f5]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#111b21]">
                                {m.name}
                              </p>
                              <p className="truncate text-[10px] text-[#667781]">
                                {normalizeDepartment(m.department)
                                  ? `${normalizeDepartment(m.department)} • `
                                  : ''}
                                {m.experience} • {m.city}
                              </p>
                            </div>
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                                checked
                                  ? 'border-[#008069] bg-[#008069] text-white'
                                  : 'border-[#cbd5e1] bg-white'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* 3. Manager Authority & Permissions */}
              <section className="space-y-3 rounded-2xl border border-[#e9edef] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#111b21]">
                    <ShieldCheck className="h-4 w-4 text-[#008069]" />
                    Manager Access
                  </h2>
                  <span className="text-[11px] font-semibold text-[#008069]">
                    {enabledPermCount}/{PERMISSION_ITEMS.length} Enabled
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {PERMISSION_ITEMS.map((item) => {
                    const enabled = permissions[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => togglePermission(item.key)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                          enabled
                            ? 'border-[#008069]/30 bg-[#e7fce3]/50 text-[#075E54]'
                            : 'border-[#e9edef] bg-[#f8fafb] text-[#667781]'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                            enabled ? 'bg-[#00a884]' : 'bg-[#cbd5e1]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-2xs transition ${
                              enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Login ID & Manual Password */}
              <section className="space-y-3 rounded-2xl border border-[#008069]/20 bg-white p-4 shadow-2xs sm:p-5">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
                  <KeyRound className="h-4 w-4" />
                  Login ID &amp; Password
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label
                        htmlFor="mg-login-id"
                        className="text-xs font-semibold text-[#54656f]"
                      >
                        Login ID *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginId(generateManagerLoginId(name || 'manager', codeSuffix));
                          setLoginIdEdited(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#008069] hover:underline"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Generate
                      </button>
                    </div>
                    <input
                      id="mg-login-id"
                      type="text"
                      required
                      value={loginId}
                      onChange={(e) => {
                        setLoginId(e.target.value);
                        setLoginIdEdited(true);
                      }}
                      placeholder="e.g. rohit.mg03"
                      className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] px-3 py-2 font-mono text-xs font-semibold focus:border-[#008069] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mg-password"
                      className="mb-1 block text-xs font-semibold text-[#54656f]"
                    >
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        id="mg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full rounded-xl border border-[#e9edef] bg-[#f8fafb] py-2 pl-3 pr-10 font-mono text-xs font-semibold focus:border-[#008069] focus:bg-white focus:outline-none"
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

              {/* Mobile / Inline Submit Actions */}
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
                  disabled={Boolean(duplicateManager) || saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#075E54] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      {editingManager ? 'Save Manager' : 'Appoint Manager'}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right: Live Manager ID Card Preview (Desktop sticky) */}
            <aside className="hidden lg:col-span-4 lg:block">
              <div className="sticky top-4 overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-sm">
                <div className="bg-gradient-to-br from-[#075E54] via-[#008069] to-[#008f75] px-5 pb-10 pt-4 text-white">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      <Shield className="h-3 w-3" />
                      Manager Pass
                    </span>
                    <span className="font-mono text-[11px] text-white/85">
                      {editingManager ? editingManager.employeeCode : nextEmployeeCode}
                    </span>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <div className="-mt-8 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-[#d9fdd3] text-lg font-bold text-[#075E54] shadow-md">
                    {previewInitials}
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center gap-1.5">
                      <h3 className="truncate text-base font-bold text-[#111b21]">
                        {name.trim() || 'Manager Name'}
                      </h3>
                      <BadgeCheck className="h-4 w-4 shrink-0 text-[#008069]" />
                    </div>
                    <p className="truncate text-xs text-[#667781]">
                      {department} Department
                    </p>
                    {city.trim() && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#667781]">
                        <MapPin className="h-3 w-3" />
                        {city.trim()}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl bg-[#f8fafb] p-2.5 ring-1 ring-[#e9edef]">
                      <p className="text-lg font-bold tabular-nums text-[#008069]">
                        {editingManager ? '—' : selectedMemberIds.length}
                      </p>
                      <p className="text-[10px] text-[#667781]">Initial Team</p>
                    </div>
                    <div className="rounded-xl bg-[#f8fafb] p-2.5 ring-1 ring-[#e9edef]">
                      <p className="text-lg font-bold tabular-nums text-[#111b21]">
                        {enabledPermCount}/{PERMISSION_ITEMS.length}
                      </p>
                      <p className="text-[10px] text-[#667781]">Permissions</p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-[#f0f2f5] pt-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#667781]">Login ID</span>
                      <code className="truncate font-mono text-[11px] font-bold text-[#111b21]">
                        {loginId || '—'}
                      </code>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#667781]">Phone</span>
                      <span className="font-semibold text-[#111b21]">
                        {phone.trim() || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
