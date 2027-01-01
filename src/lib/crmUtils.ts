import type {
  AdminSettings,
  LeadCategory,
  LeadStatus,
  ManagerSettings,
  TelecallerSettings,
} from '../types/crm';

export const LEAD_CATEGORIES: LeadCategory[] = ['Solar', 'RO'];

export const CATEGORY_BADGE_STYLES: Record<LeadCategory, string> = {
  Solar: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  RO: 'bg-cyan-50 text-cyan-800 ring-cyan-600/25',
};

export const CATEGORY_BAR_COLORS: Record<LeadCategory, string> = {
  Solar: 'bg-amber-500',
  RO: 'bg-cyan-500',
};

export function normalizeDepartment(raw?: string | null): LeadCategory | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return null;
  if (clean === 'solar' || clean.includes('solar')) return 'Solar';
  if (clean === 'ro' || /\bro\b/.test(clean) || clean.includes('purifier')) return 'RO';
  return null;
}

export function isRealContactName(name?: string | null): boolean {
  const clean = String(name || '').trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  if (lower === 'whatsapp lead' || lower === 'new contact') return false;
  return /\p{L}/u.test(clean);
}

export function getContactTemplateName(name?: string | null, fallback = 'Customer'): string {
  return isRealContactName(name) ? String(name).trim() : fallback;
}

export const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Interested',
  'Follow-up',
  'Converted',
  'Not Interested',
];

export const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Contacted: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Interested: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Follow-up': 'bg-purple-50 text-purple-700 ring-purple-600/20',
  Converted: 'bg-[#e7fce3] text-[#008069] ring-[#008069]/25',
  'Not Interested': 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  roundRobinActiveOnly: true,
  keepExistingOwnerOnReply: true,
  notifyManagerOnReassign: true,
  enterToSend: true,
  appendSignature: false,
  signatureText: '',
  whatsappConfig: {
    displayNumber: '',
    phoneNumberId: '',
    wabaId: '',
    webhookUrl: '',
    verifyToken: '',
    isConnected: false,
  },
};

export const DEFAULT_MANAGER_SETTINGS: ManagerSettings = {
  roundRobinActiveOnly: true,
  handoverAlerts: true,
  newLeadAlerts: true,
  enterToSend: true,
  appendSignature: false,
  signatureText: '',
};

export const DEFAULT_SETTINGS: TelecallerSettings = {
  soundAlerts: true,
  newLeadNotifications: true,
  followUpReminders: true,
  enterToSend: true,
  appendSignature: false,
  signatureText: '',
  workingHoursStart: '09:30',
  workingHoursEnd: '18:30',
  autoPauseOutsideHours: false,
};

// Local date helpers for Today Follow-ups & monthly reports
function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getTodayDateKey(): string {
  return toLocalDateKey(new Date());
}

export function getOffsetDateKey(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return toLocalDateKey(d);
}

export function getMonthKeyFromDate(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function getPreviousMonthKey(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function getPreviousMonthDateKey(dayOfMonth: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dayOfMonth, maxDay));
  return toLocalDateKey(d);
}

export function isFollowUpToday(nextFollowUp?: string): boolean {
  if (!nextFollowUp) return false;
  return nextFollowUp.slice(0, 10) === getTodayDateKey();
}

export function isFollowUpOverdue(nextFollowUp?: string): boolean {
  if (!nextFollowUp) return false;
  return nextFollowUp.slice(0, 10) < getTodayDateKey();
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatFollowUpTime(nextFollowUp: string): string {
  const d = new Date(nextFollowUp);
  if (Number.isNaN(d.getTime())) return nextFollowUp;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatFollowUpLabel(nextFollowUp?: string): string {
  if (!nextFollowUp) return '—';
  const time = formatFollowUpTime(nextFollowUp);
  if (isFollowUpToday(nextFollowUp)) return `Today, ${time}`;
  if (isFollowUpOverdue(nextFollowUp)) return `Overdue • ${formatShortDate(nextFollowUp)}`;
  return `${formatShortDate(nextFollowUp)}, ${time}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getNowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function getNowTimelineLabel(): string {
  return `Today, ${getNowTimeLabel()}`;
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function generateLoginId(name: string, codeSuffix: string): string {
  const first = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 12);
  return `${first || 'user'}.tc${codeSuffix}`;
}

export function generateManagerLoginId(name: string, codeSuffix: string): string {
  const first = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 12);
  return `${first || 'manager'}.mg${codeSuffix}`;
}

export function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `Prg@${suffix}`;
}

export function buildCredentialsShareText(member: {
  name: string;
  loginId: string;
  password: string;
  employeeCode: string;
}): string {
  return [
    `Hi ${member.name}, welcome to Prigo CRM!`,
    `Employee Code: ${member.employeeCode}`,
    `Login ID: ${member.loginId}`,
    `Password: ${member.password}`,
    `Please change your password after first login.`,
  ].join('\n');
}
