export type LeadCategory = 'Solar' | 'RO';

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Interested'
  | 'Follow-up'
  | 'Converted'
  | 'Not Interested';

export type MediaType = 'image' | 'video' | 'pdf';

export interface MediaAttachment {
  id: string;
  type: MediaType;
  name: string;
  size: string;
  url: string;
  mimeType: string;
  fileId?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'telecaller' | 'bot';
  senderName?: string;
  text?: string;
  attachment?: MediaAttachment;
  timestamp: string;
  deliveryStatus?: 'sent' | 'delivered' | 'read' | 'failed';
  deliveryError?: string;
}

export type TimelineEventType =
  | 'assigned'
  | 'reassigned'
  | 'whatsapp_in'
  | 'whatsapp_out'
  | 'status_change'
  | 'call_note'
  | 'followup_set'
  | 'ai_reply'
  | 'ai_handoff';

export interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  title: string;
  description: string;
  actor: string;
  timestamp: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  company?: string;
  city?: string;
  category?: LeadCategory;
  source: 'WhatsApp' | 'WhatsApp Ad' | 'Website WA';
  status: LeadStatus;
  assignedToId: string;
  assignedToName: string;
  managerId?: string | null;
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageSender?: 'customer' | 'telecaller' | 'bot';
  lastMessageDeliveryStatus?: 'sent' | 'delivered' | 'read' | 'failed';
  lastActivityAt: string;
  createdAt: string; // ISO date string YYYY-MM-DD
  convertedAt?: string; // ISO date string YYYY-MM-DD
  lostReason?: string;
  nextFollowUp?: string; // datetime-local string YYYY-MM-DDTHH:mm
  tags: string[];
  aiEnabled?: boolean;
  aiHandoffReason?: string | null;
  messages: ChatMessage[];
  timeline: TimelineEvent[];
}

export interface QuickReplyTemplate {
  id: string;
  label: string;
  text: string;
}

export interface ApprovedMetaTemplate {
  id: string;
  name: string;
  language: string;
  category: string;
  headerText: string;
  bodyText: string;
  footerText: string;
  variableCount: number;
}

export interface MetaTemplatePayload {
  name: string;
  languageCode: string;
  bodyParams?: string[];
  variableCount?: number;
  autoPersonalize?: boolean;
  previewText?: string;
}

export type TelecallerExperience = 'Fresher' | 'Experienced';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  loginId: string;
  password: string;
  mustChangePassword?: boolean;
  managerId: string | null; // null = unassigned / free (available to be added by any manager)
  releasedAt?: string;
  experience: TelecallerExperience;
  department: string;
  city: string;
  whatsappNumber: string;
  shift: string;
  bio: string;
  targetMonthly: number;
  isActive: boolean;
  isBlocked?: boolean;
  blockedAt?: string;
  joinedAt: string;
}

export interface TelecallerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  role: 'Telecaller';
  department: string;
  managerName: string;
  whatsappNumber: string;
  joinedAt: string;
  shift: string;
  bio: string;
  isOnline: boolean;
}

export interface ManagerPermissions {
  canAddTelecallers: boolean;
  canReassignLeads: boolean;
  canReplyWhatsapp: boolean;
  canExportReports: boolean;
}

export interface ManagerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  loginId: string;
  password: string;
  mustChangePassword?: boolean;
  role: 'Manager';
  department: string;
  city: string;
  whatsappNumber: string;
  joinedAt: string;
  shift: string;
  bio: string;
  isActive: boolean;
  isBlocked?: boolean;
  blockedAt?: string;
  permissions?: ManagerPermissions;
}

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  role: 'Admin';
  companyName: string;
  whatsappDisplayNumber: string;
  joinedAt: string;
  shift: string;
  bio: string;
}

export interface WhatsAppApiConfig {
  displayNumber: string;
  phoneNumberId: string;
  wabaId: string;
  webhookUrl: string;
  verifyToken: string;
  isConnected: boolean;
}

export interface AdminSettings {
  roundRobinActiveOnly: boolean;
  keepExistingOwnerOnReply: boolean;
  notifyManagerOnReassign: boolean;
  enterToSend: boolean;
  appendSignature: boolean;
  signatureText: string;
  whatsappConfig: WhatsAppApiConfig;
}

export interface TelecallerSettings {
  soundAlerts: boolean;
  newLeadNotifications: boolean;
  followUpReminders: boolean;
  enterToSend: boolean;
  appendSignature: boolean;
  signatureText: string;
  workingHoursStart: string;
  workingHoursEnd: string;
  autoPauseOutsideHours: boolean;
}

export interface ManagerSettings {
  roundRobinActiveOnly: boolean;
  handoverAlerts: boolean;
  newLeadAlerts: boolean;
  enterToSend: boolean;
  appendSignature: boolean;
  signatureText: string;
}

export type RoleView = 'telecaller' | 'manager' | 'admin';

export type AppPage = 'workspace' | 'profile' | 'reports' | 'settings';

export type ManagerPage = 'leads' | 'team' | 'reports' | 'profile' | 'settings';

export type AdminPage =
  | 'leads'
  | 'managers'
  | 'team'
  | 'reports'
  | 'profile'
  | 'settings';

export type LeadFilter = LeadStatus | 'All' | 'Today Follow-ups';
