import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { getTodayDateKey } from '../lib/crmUtils';
import type {
  AdminSettings,
  ChatMessage,
  Lead,
  LeadCategory,
  LeadStatus,
  ManagerProfile,
  QuickReplyTemplate,
  RoleView,
  TeamMember,
  TimelineEvent,
} from '../types/crm';
import { auth, db } from './firebase';

export const CHAT_PAGE_SIZE = 30;

function formatShortTime(ts: unknown): string {
  if (!ts) return '';
  const date =
    ts instanceof Timestamp
      ? ts.toDate()
      : typeof ts === 'object' && ts !== null && 'toDate' in ts
        ? (ts as { toDate: () => Date }).toDate()
        : typeof ts === 'string'
          ? new Date(ts)
          : null;
  if (!date || Number.isNaN(date.getTime())) return typeof ts === 'string' ? ts : '';

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatTimelineTime(ts: unknown): string {
  if (!ts) return '';
  const date =
    ts instanceof Timestamp
      ? ts.toDate()
      : typeof ts === 'object' && ts !== null && 'toDate' in ts
        ? (ts as { toDate: () => Date }).toDate()
        : typeof ts === 'string'
          ? new Date(ts)
          : null;
  if (!date || Number.isNaN(date.getTime())) return typeof ts === 'string' ? ts : '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function toDateKey(ts: unknown, fallback?: string): string {
  if (fallback) return fallback;
  if (!ts) return getTodayDateKey();
  const date =
    ts instanceof Timestamp
      ? ts.toDate()
      : typeof ts === 'object' && ts !== null && 'toDate' in ts
        ? (ts as { toDate: () => Date }).toDate()
        : null;
  if (!date) return typeof ts === 'string' ? ts.slice(0, 10) : getTodayDateKey();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function mapLeadDoc(d: QueryDocumentSnapshot): Lead {
  const data = d.data();
  return {
    id: d.id,
    name: data.name || 'WhatsApp Lead',
    phone: data.phone || '',
    company: data.company || undefined,
    city: data.city || undefined,
    category: (data.category as LeadCategory) || undefined,
    source: data.source || 'WhatsApp',
    status: (data.status as LeadStatus) || 'New',
    assignedToId: data.assignedToId || '',
    assignedToName: data.assignedToName || 'Unassigned',
    managerId: data.managerId ?? null,
    unreadCount: Number(data.unreadCount || 0),
    lastMessagePreview: data.lastMessagePreview || '',
    lastMessageSender: data.lastMessageSender || undefined,
    lastMessageDeliveryStatus: data.lastMessageDeliveryStatus || undefined,
    lastActivityAt: formatShortTime(data.lastActivityAt),
    createdAt: toDateKey(data.createdAt, data.createdDateKey),
    convertedAt: data.convertedAt || undefined,
    lostReason: data.lostReason || undefined,
    nextFollowUp: data.nextFollowUp || undefined,
    tags: Array.isArray(data.tags) ? data.tags : [],
    aiEnabled: Boolean(data.aiEnabled),
    aiHandoffReason: data.aiHandoffReason ?? null,
    messages: [],
    timeline: [],
  };
}

function mapMessageDoc(d: QueryDocumentSnapshot): ChatMessage {
  const data = d.data();
  return {
    id: d.id,
    sender: data.sender || 'customer',
    senderName: data.senderName || undefined,
    text: data.text || undefined,
    attachment: data.attachment || undefined,
    timestamp: formatShortTime(data.createdAt),
    deliveryStatus: data.deliveryStatus || undefined,
    deliveryError: data.deliveryError || undefined,
  };
}

function mapTimelineDoc(d: QueryDocumentSnapshot): TimelineEvent {
  const data = d.data();
  return {
    id: d.id,
    type: data.type || 'call_note',
    title: data.title || '',
    description: data.description || '',
    actor: data.actor || '',
    timestamp: formatTimelineTime(data.createdAt),
  };
}

function mapTeamMemberDoc(d: QueryDocumentSnapshot): TeamMember {
  const data = d.data();
  return {
    id: d.id,
    name: data.name || '',
    email: data.email || '',
    phone: data.phone || '',
    employeeCode: data.employeeCode || '',
    loginId: data.loginId || '',
    password: '', // Never stored in Firestore
    mustChangePassword: Boolean(data.mustChangePassword),
    managerId: data.managerId ?? null,
    releasedAt: data.releasedAt || undefined,
    experience: data.experience || 'Fresher',
    department: data.department || '',
    city: data.city || '',
    whatsappNumber: data.whatsappNumber || '',
    shift: data.shift || '',
    bio: data.bio || '',
    targetMonthly: Number(data.targetMonthly ?? 10),
    isActive: Boolean(data.isActive),
    isBlocked: Boolean(data.isBlocked),
    blockedAt: data.blockedAt || undefined,
    joinedAt: data.joinedAt || '',
  };
}

function mapManagerDoc(d: QueryDocumentSnapshot): ManagerProfile {
  const data = d.data();
  return {
    id: d.id,
    name: data.name || '',
    email: data.email || '',
    phone: data.phone || '',
    employeeCode: data.employeeCode || '',
    loginId: data.loginId || '',
    password: '',
    mustChangePassword: Boolean(data.mustChangePassword),
    role: 'Manager',
    department: data.department || '',
    city: data.city || '',
    whatsappNumber: data.whatsappNumber || '',
    joinedAt: data.joinedAt || '',
    shift: data.shift || '',
    bio: data.bio || '',
    isActive: Boolean(data.isActive),
    isBlocked: Boolean(data.isBlocked),
    blockedAt: data.blockedAt || undefined,
    permissions: data.permissions || undefined,
  };
}

// ---------- Real-time Subscriptions ----------

export function subscribeLeads(
  role: RoleView,
  uid: string,
  onChange: (leads: Lead[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const col = collection(db, 'leads');
  const q =
    role === 'admin'
      ? query(col, orderBy('lastActivityAt', 'desc'), limit(200))
      : role === 'manager'
        ? query(
            col,
            where('managerId', '==', uid),
            orderBy('lastActivityAt', 'desc'),
            limit(200)
          )
        : query(
            col,
            where('assignedToId', '==', uid),
            orderBy('lastActivityAt', 'desc'),
            limit(200)
          );

  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map(mapLeadDoc)),
    (err) => onError?.(err)
  );
}

/**
 * Listens ONLY to the latest N messages for the active chat.
 * Older messages are loaded on-demand via `loadOlderMessages`.
 */
export function subscribeLatestMessages(
  leadId: string,
  onChange: (payload: {
    messages: ChatMessage[];
    oldestDoc: QueryDocumentSnapshot | null;
    hasMore: boolean;
  }) => void,
  pageSize = CHAT_PAGE_SIZE
): Unsubscribe {
  const q = query(
    collection(db, 'leads', leadId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );
  return onSnapshot(q, (snap) => {
    const orderedAsc = [...snap.docs].reverse().map(mapMessageDoc);
    const oldestDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    onChange({
      messages: orderedAsc,
      oldestDoc,
      hasMore: snap.docs.length === pageSize,
    });
  });
}

export async function loadOlderMessages(
  leadId: string,
  cursorDoc: QueryDocumentSnapshot,
  pageSize = CHAT_PAGE_SIZE
): Promise<{
  messages: ChatMessage[];
  oldestDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
}> {
  const q = query(
    collection(db, 'leads', leadId, 'messages'),
    orderBy('createdAt', 'desc'),
    startAfter(cursorDoc),
    limit(pageSize)
  );
  const snap = await getDocs(q);
  return {
    messages: [...snap.docs].reverse().map(mapMessageDoc),
    oldestDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    hasMore: snap.docs.length === pageSize,
  };
}

/**
 * Lazy listener: ONLY subscribe when the Timeline panel is actually opened.
 */
export function subscribeTimeline(
  leadId: string,
  onChange: (events: TimelineEvent[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'leads', leadId, 'timeline'),
    orderBy('createdAt', 'asc'),
    limit(150)
  );
  return onSnapshot(q, (snap) => {
    onChange(snap.docs.map(mapTimelineDoc));
  });
}

export function subscribeTeamMembers(
  onChange: (members: TeamMember[]) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), where('role', '==', 'telecaller'));
  return onSnapshot(q, (snap) => {
    onChange(snap.docs.map(mapTeamMemberDoc));
  });
}

export function subscribeManagers(
  onChange: (managers: ManagerProfile[]) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), where('role', '==', 'manager'));
  return onSnapshot(q, (snap) => {
    onChange(snap.docs.map(mapManagerDoc));
  });
}

export function subscribeTemplates(
  onChange: (templates: QuickReplyTemplate[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, 'templates'), (snap) => {
    onChange(
      snap.docs.map((d) => ({
        id: d.id,
        label: d.data().label || '',
        text: d.data().text || '',
      }))
    );
  });
}

export function subscribeGlobalSettings(
  onChange: (settings: Partial<AdminSettings>) => void
): Unsubscribe {
  return onSnapshot(doc(db, 'settings', 'global'), (snap) => {
    if (snap.exists()) {
      onChange(snap.data() as Partial<AdminSettings>);
    }
  });
}

// ---------- Mutations ----------

export async function markLeadReadInDb(leadId: string): Promise<void> {
  await updateDoc(doc(db, 'leads', leadId), { unreadCount: 0 });
}

export async function updateLeadStatusInDb(
  leadId: string,
  oldStatus: LeadStatus,
  newStatus: LeadStatus,
  actor: string,
  actorId: string
): Promise<void> {
  const todayKey = getTodayDateKey();
  const payload: Record<string, unknown> = {
    status: newStatus,
  };
  if (newStatus === 'Converted') {
    payload.convertedAt = todayKey;
  }
  await updateDoc(doc(db, 'leads', leadId), payload);
  await addDoc(collection(db, 'leads', leadId, 'timeline'), {
    type: 'status_change',
    title: `Status Updated: ${oldStatus} → ${newStatus}`,
    description: `Lead stage changed from ${oldStatus} to ${newStatus}.`,
    actor,
    actorId,
    createdAt: serverTimestamp(),
  });
}

export async function updateLeadCategoryInDb(
  leadId: string,
  oldCategory: LeadCategory | undefined,
  newCategory: LeadCategory,
  actor: string,
  actorId: string
): Promise<void> {
  await updateDoc(doc(db, 'leads', leadId), {
    category: newCategory,
  });
  await addDoc(collection(db, 'leads', leadId, 'timeline'), {
    type: 'status_change',
    title: `Category Updated: ${oldCategory ?? 'Unset'} → ${newCategory}`,
    description: `Lead category changed to ${newCategory}.`,
    actor,
    actorId,
    createdAt: serverTimestamp(),
  });
}

export async function updateLeadContactInDb(
  leadId: string,
  updates: { name: string; city?: string; company?: string },
  actor: string,
  actorId: string
): Promise<void> {
  const cleanName = updates.name.trim();
  const cleanCity = (updates.city ?? '').trim();
  const cleanCompany = (updates.company ?? '').trim();
  await updateDoc(doc(db, 'leads', leadId), {
    name: cleanName,
    city: cleanCity,
    company: cleanCompany,
  });
  await addDoc(collection(db, 'leads', leadId, 'timeline'), {
    type: 'call_note',
    title: 'Contact Saved / Updated',
    description: [cleanName, cleanCity, cleanCompany].filter(Boolean).join(' • '),
    actor,
    actorId,
    createdAt: serverTimestamp(),
  });
}

export async function setLeadFollowUpInDb(
  leadId: string,
  dateTime: string,
  actor: string,
  actorId: string
): Promise<void> {
  const dt = new Date(dateTime);
  const formatted = dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  await updateDoc(doc(db, 'leads', leadId), {
    nextFollowUp: dateTime,
    nextFollowUpAt: Number.isNaN(dt.getTime()) ? null : Timestamp.fromDate(dt),
  });
  await addDoc(collection(db, 'leads', leadId, 'timeline'), {
    type: 'followup_set',
    title: 'Follow-up Scheduled',
    description: `Next callback/follow-up set for ${formatted}.`,
    actor,
    actorId,
    createdAt: serverTimestamp(),
  });
}

export async function addLeadCallNoteInDb(
  leadId: string,
  note: string,
  actor: string,
  actorId: string
): Promise<void> {
  await addDoc(collection(db, 'leads', leadId, 'timeline'), {
    type: 'call_note',
    title: 'Call / Discussion Note Added',
    description: note,
    actor,
    actorId,
    createdAt: serverTimestamp(),
  });
}

export async function reassignLeadInDb(
  leadId: string,
  fromName: string,
  target: { id: string; name: string; managerId: string | null },
  note: string,
  actor: string,
  actorId: string
): Promise<void> {
  await updateDoc(doc(db, 'leads', leadId), {
    assignedToId: target.id,
    assignedToName: target.name,
    managerId: target.managerId,
    lastActivityAt: serverTimestamp(),
  });
  await addDoc(collection(db, 'leads', leadId, 'timeline'), {
    type: 'reassigned',
    title: `Reassigned: ${fromName} → ${target.name}`,
    description: note || `Lead handed over from ${fromName} to ${target.name}.`,
    actor,
    actorId,
    createdAt: serverTimestamp(),
  });
}

export async function updateUserDocInDb(
  uid: string,
  updates: Record<string, unknown>
): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function addTemplateInDb(label: string, text: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  await addDoc(collection(db, 'templates'), {
    label,
    text,
    ...(uid ? { createdBy: uid, updatedBy: uid } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTemplateInDb(id: string): Promise<void> {
  await deleteDoc(doc(db, 'templates', id));
}

export async function updateGlobalSettingsInDb(
  updates: Record<string, unknown>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  const clean: Record<string, unknown> = { ...updates };
  if (clean.whatsappConfig && typeof clean.whatsappConfig === 'object') {
    const cfg = { ...(clean.whatsappConfig as Record<string, unknown>) };
    // Never write webhook verifyToken or API secrets to client-readable Firestore settings
    delete cfg.verifyToken;
    delete cfg.accessToken;
    delete cfg.appSecret;
    delete cfg.apiKey;
    if (typeof cfg.webhookUrl === 'string' && cfg.webhookUrl && !cfg.webhookUrl.startsWith('https://')) {
      cfg.webhookUrl = '';
    }
    clean.whatsappConfig = cfg;
  }
  await setDoc(
    doc(db, 'settings', 'global'),
    {
      ...clean,
      ...(uid ? { updatedBy: uid } : {}),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
