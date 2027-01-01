import { useEffect, useMemo, useRef, useState } from 'react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { Bell, Loader2, X } from 'lucide-react';
import { AdminBottomNav } from './components/admin/AdminBottomNav';
import { AdminManagersPage } from './components/admin/AdminManagersPage';
import { AdminProfilePage } from './components/admin/AdminProfilePage';
import { AdminReportsPage } from './components/admin/AdminReportsPage';
import { AdminSettingsPage } from './components/admin/AdminSettingsPage';
import { AdminTeamPage } from './components/admin/AdminTeamPage';
import { AdminTopBar } from './components/admin/AdminTopBar';
import { ManagerDetailPage } from './components/admin/ManagerDetailPage';
import {
  OnboardManagerPage,
  type ManagerFormData,
} from './components/admin/OnboardManagerPage';
import { LoginScreen } from './components/auth/LoginScreen';
import { AccessDeniedScreen } from './components/common/AccessDeniedScreen';
import { BroadcastPage } from './components/common/BroadcastPage';
import { ConfirmActionDialog } from './components/common/ConfirmActionDialog';
import { ContactAvatar } from './components/common/ContactAvatar';
import { NewChatPage, type StartChatPayload } from './components/common/NewChatPage';
import { PrigoLogo } from './components/common/PrigoLogo';
import { ManagerBottomNav } from './components/manager/ManagerBottomNav';
import { ManagerProfilePage } from './components/manager/ManagerProfilePage';
import { ManagerReportsPage } from './components/manager/ManagerReportsPage';
import { ManagerSettingsPage } from './components/manager/ManagerSettingsPage';
import { ManagerTeamPage } from './components/manager/ManagerTeamPage';
import { ManagerTopBar } from './components/manager/ManagerTopBar';
import {
  OnboardTelecallerPage,
  type TelecallerFormData,
} from './components/manager/OnboardTelecallerPage';
import { ReassignLeadPage } from './components/manager/ReassignLeadPage';
import { TelecallerDetailPage } from './components/manager/TelecallerDetailPage';
import { AvailabilityConfirmDialog } from './components/telecaller/AvailabilityConfirmDialog';
import { DesktopWelcomePane } from './components/telecaller/DesktopWelcomePane';
import { LeadDetailsTimelinePane } from './components/telecaller/LeadDetailsTimelinePane';
import { LeadListPane } from './components/telecaller/LeadListPane';
import { MediaPreviewDialog } from './components/telecaller/MediaPreviewDialog';
import {
  MobileBottomNav,
  type MobileNavTab,
} from './components/telecaller/MobileBottomNav';
import { TelecallerProfilePage } from './components/telecaller/TelecallerProfilePage';
import { TelecallerReportsPage } from './components/telecaller/TelecallerReportsPage';
import { TelecallerSettingsPage } from './components/telecaller/TelecallerSettingsPage';
import { TopBar } from './components/telecaller/TopBar';
import { WhatsAppChatPane } from './components/telecaller/WhatsAppChatPane';
import { useAuth } from './contexts/AuthContext';
import {
  DEFAULT_ADMIN_SETTINGS,
  DEFAULT_MANAGER_SETTINGS,
  DEFAULT_SETTINGS,
  isFollowUpToday,
  normalizeDepartment,
} from './lib/crmUtils';
import { apiRequest } from './lib/api';
import {
  addLeadCallNoteInDb,
  addTemplateInDb,
  deleteTemplateInDb,
  loadOlderMessages,
  markLeadReadInDb,
  reassignLeadInDb,
  setLeadFollowUpInDb,
  subscribeGlobalSettings,
  subscribeLatestMessages,
  subscribeLeads,
  subscribeManagers,
  subscribeTeamMembers,
  subscribeTemplates,
  subscribeTimeline,
  updateGlobalSettingsInDb,
  updateLeadCategoryInDb,
  updateLeadContactInDb,
  updateLeadStatusInDb,
  updateUserDocInDb,
} from './lib/crmService';
import { uploadMediaToImageKit } from './lib/imagekit';
import {
  playMessageChime,
  showBrowserNotification,
  updateAppBadgeAndTab,
} from './lib/notifications';
import type {
  AdminPage,
  AdminProfile,
  AdminSettings,
  AppPage,
  ChatMessage,
  Lead,
  LeadCategory,
  LeadFilter,
  LeadStatus,
  ManagerPage,
  ManagerProfile,
  ManagerSettings,
  MediaAttachment,
  MetaTemplatePayload,
  QuickReplyTemplate,
  RoleView,
  TeamMember,
  TelecallerProfile,
  TelecallerSettings,
  TimelineEvent,
} from './types/crm';

const PREF_KEYS = {
  tcSettings: 'prigo_tc_prefs_v2',
  mgSettings: 'prigo_mg_prefs_v2',
};

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const { firebaseUser, profile, loading: authLoading, error: authError, signIn, signOut } =
    useAuth();

  // Admin can preview Manager / Telecaller view; Managers & Telecallers stay strictly in their role
  const [roleOverride, setRoleOverride] = useState<RoleView | null>(null);
  const roleView: RoleView =
    profile?.role === 'admin' && roleOverride ? roleOverride : (profile?.role ?? 'telecaller');

  // Live Firestore collections (summaries only — NO messages fetched upfront!)
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [managers, setManagers] = useState<ManagerProfile[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [templates, setTemplates] = useState<QuickReplyTemplate[]>([]);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(DEFAULT_ADMIN_SETTINGS);

  // Per-browser UI prefs
  const [mgSettings, setMgSettings] = useState<ManagerSettings>(() =>
    readStored(PREF_KEYS.mgSettings, DEFAULT_MANAGER_SETTINGS)
  );
  const [tcSettings, setTcSettings] = useState<TelecallerSettings>(() =>
    readStored(PREF_KEYS.tcSettings, DEFAULT_SETTINGS)
  );

  // Active chat lazy-loaded state (latest 30 messages + optional older pages + lazy timeline)
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [latestMessages, setLatestMessages] = useState<ChatMessage[]>([]);
  const [olderMessages, setOlderMessages] = useState<ChatMessage[]>([]);
  const [oldestDoc, setOldestDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [activeTimeline, setActiveTimeline] = useState<TimelineEvent[]>([]);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);

  // Shared inbox UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | LeadCategory>('All');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  // Page state per role (Admin starts directly on Chat/Leads — no Home tab)
  const [adPage, setAdPage] = useState<AdminPage>('leads');
  const [mgPage, setMgPage] = useState<ManagerPage>('leads');
  const [tcPage, setTcPage] = useState<AppPage>('workspace');

  // Sub-pages & confirmation dialogs
  const [toastError, setToastError] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<MediaAttachment | null>(null);
  const [confirmSelfOnlineOpen, setConfirmSelfOnlineOpen] = useState(false);
  const [pendingMemberToggle, setPendingMemberToggle] = useState<TeamMember | null>(null);
  const [pendingManagerToggle, setPendingManagerToggle] =
    useState<ManagerProfile | null>(null);
  const [pendingReleaseMember, setPendingReleaseMember] = useState<TeamMember | null>(
    null
  );
  const [pendingBlockMember, setPendingBlockMember] = useState<TeamMember | null>(null);
  const [pendingBlockManager, setPendingBlockManager] =
    useState<ManagerProfile | null>(null);
  const [reassignLeadId, setReassignLeadId] = useState<string | null>(null);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [viewingMemberId, setViewingMemberId] = useState<string | null>(null);
  const [editReturnToDetail, setEditReturnToDetail] = useState(false);

  const [managerFormOpen, setManagerFormOpen] = useState(false);
  const [editingManager, setEditingManager] = useState<ManagerProfile | null>(null);
  const [viewingManagerId, setViewingManagerId] = useState<string | null>(null);
  const [mgEditReturnToDetail, setMgEditReturnToDetail] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastInitialIds, setBroadcastInitialIds] = useState<string[]>([]);
  const [newChatOpen, setNewChatOpen] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const leadsSnapshotSeenRef = useRef(false);
  const activeViewRef = useRef({
    selectedLeadId,
    mobileView,
    roleView,
    soundAlerts: tcSettings.soundAlerts,
  });
  useEffect(() => {
    activeViewRef.current = {
      selectedLeadId,
      mobileView,
      roleView,
      soundAlerts: tcSettings.soundAlerts,
    };
  });
  const notifyError = (err: unknown, fallback = 'Action failed') => {
    const msg = err instanceof Error ? err.message : fallback;
    setToastError(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastError(null), 5000);
  };

  // Step-by-step mobile/browser Back button handling (prevents closing entire app on one Back press)
  const [backTick, setBackTick] = useState(0);
  const isAtRootScreen =
    !previewMedia &&
    !confirmSelfOnlineOpen &&
    !pendingMemberToggle &&
    !pendingManagerToggle &&
    !pendingReleaseMember &&
    !pendingBlockMember &&
    !pendingBlockManager &&
    !newChatOpen &&
    !broadcastOpen &&
    !reassignLeadId &&
    !memberFormOpen &&
    !viewingMemberId &&
    !managerFormOpen &&
    !viewingManagerId &&
    !isTimelineOpen &&
    mobileView === 'list' &&
    (roleView === 'admin'
      ? adPage === 'leads'
      : roleView === 'manager'
        ? mgPage === 'leads'
        : tcPage === 'workspace');
  const canStepBack = Boolean(firebaseUser && profile && !isAtRootScreen);

  const stepBackRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    stepBackRef.current = () => {
      if (previewMedia) {
        setPreviewMedia(null);
        return true;
      }
      if (confirmSelfOnlineOpen) {
        setConfirmSelfOnlineOpen(false);
        return true;
      }
      if (pendingMemberToggle) {
        setPendingMemberToggle(null);
        return true;
      }
      if (pendingManagerToggle) {
        setPendingManagerToggle(null);
        return true;
      }
      if (pendingReleaseMember) {
        setPendingReleaseMember(null);
        return true;
      }
      if (pendingBlockMember) {
        setPendingBlockMember(null);
        return true;
      }
      if (pendingBlockManager) {
        setPendingBlockManager(null);
        return true;
      }
      if (newChatOpen) {
        setNewChatOpen(false);
        return true;
      }
      if (broadcastOpen) {
        setBroadcastOpen(false);
        setBroadcastInitialIds([]);
        return true;
      }
      if (reassignLeadId) {
        setReassignLeadId(null);
        return true;
      }
      if (memberFormOpen) {
        const keepDetail = editReturnToDetail;
        setMemberFormOpen(false);
        setEditingMember(null);
        setEditReturnToDetail(false);
        if (!keepDetail) setViewingMemberId(null);
        return true;
      }
      if (viewingMemberId) {
        setViewingMemberId(null);
        return true;
      }
      if (managerFormOpen) {
        const keepDetail = mgEditReturnToDetail;
        setManagerFormOpen(false);
        setEditingManager(null);
        setMgEditReturnToDetail(false);
        if (!keepDetail) setViewingManagerId(null);
        return true;
      }
      if (viewingManagerId) {
        setViewingManagerId(null);
        return true;
      }
      if (isTimelineOpen) {
        setIsTimelineOpen(false);
        return true;
      }
      if (mobileView === 'chat') {
        setMobileView('list');
        return true;
      }
      if (roleView === 'admin' && adPage !== 'leads') {
        setAdPage(adPage === 'settings' ? 'profile' : 'leads');
        setMobileView('list');
        return true;
      }
      if (roleView === 'manager' && mgPage !== 'leads') {
        setMgPage(mgPage === 'settings' ? 'profile' : 'leads');
        setMobileView('list');
        return true;
      }
      if (roleView === 'telecaller' && tcPage !== 'workspace') {
        setTcPage(tcPage === 'settings' ? 'profile' : 'workspace');
        setMobileView('list');
        return true;
      }
      return false;
    };
  });

  useEffect(() => {
    if (canStepBack && !window.history.state?.prigoGuard) {
      window.history.pushState({ prigoGuard: true }, '');
    }
  }, [canStepBack, backTick]);

  useEffect(() => {
    const handlePopState = () => {
      if (stepBackRef.current()) {
        setBackTick((t) => t + 1);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Open exact chat when user taps an Android/Desktop OS notification handled by sw.js
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const leadId = event.data?.type === 'OPEN_LEAD' ? String(event.data.leadId || '') : '';
      if (!leadId) return;
      const view = activeViewRef.current;
      if (view.roleView === 'admin') setAdPage('leads');
      else if (view.roleView === 'manager') setMgPage('leads');
      else setTcPage('workspace');
      setSelectedLeadId(leadId);
      setMobileView('chat');
      setIsTimelineOpen(false);
      markLeadReadInDb(leadId).catch(() => {});
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEYS.mgSettings, JSON.stringify(mgSettings));
    } catch {
      // Ignore storage errors
    }
  }, [mgSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEYS.tcSettings, JSON.stringify(tcSettings));
    } catch {
      // Ignore storage errors
    }
  }, [tcSettings]);

  // 1. Real-time Firestore subscriptions (scoped by signed-in user's real role!)
  useEffect(() => {
    if (!firebaseUser || !profile || profile.isBlocked) {
      return;
    }

    const unsubs: Array<() => void> = [];

    unsubs.push(
      subscribeLeads(
        profile.role,
        profile.uid,
        (leads) => {
          leadsSnapshotSeenRef.current = true;
          setAllLeads(leads);
        },
        (err) => notifyError(err, 'Unable to load leads')
      )
    );

    unsubs.push(subscribeTemplates((tpls) => setTemplates(tpls)));
    unsubs.push(
      subscribeGlobalSettings((remote) => {
        setAdminSettings((prev) => ({
          ...prev,
          ...remote,
          whatsappConfig: {
            ...prev.whatsappConfig,
            ...(remote.whatsappConfig ?? {}),
          },
        }));
      })
    );

    if (profile.role === 'admin' || profile.role === 'manager') {
      unsubs.push(subscribeTeamMembers((members) => setTeamMembers(members)));
    }
    if (profile.role === 'admin') {
      unsubs.push(subscribeManagers((mgs) => setManagers(mgs)));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseUser, profile]);

  // 2. Lazy per-chat messages listener (ONLY latest 30 messages for the selected lead!)
  useEffect(() => {
    if (!firebaseUser || !profile || profile.isBlocked || !selectedLeadId) {
      return;
    }

    const unsub = subscribeLatestMessages(selectedLeadId, (payload) => {
      setLatestMessages(payload.messages);
      setOldestDoc((prev) => prev ?? payload.oldestDoc);
      setHasMoreMessages((prev) => prev || payload.hasMore);
    });

    return () => unsub();
  }, [firebaseUser, profile, selectedLeadId]);

  // 3. Lazy Timeline listener (ONLY when Timeline drawer is actually opened!)
  useEffect(() => {
    if (
      !firebaseUser ||
      !profile ||
      profile.isBlocked ||
      !selectedLeadId ||
      !isTimelineOpen
    ) {
      return;
    }

    const unsub = subscribeTimeline(selectedLeadId, (events) => {
      setActiveTimeline(events);
    });

    return () => unsub();
  }, [firebaseUser, profile, selectedLeadId, isTimelineOpen]);

  const handleLoadOlderMessages = async () => {
    if (!selectedLeadId || !oldestDoc || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await loadOlderMessages(selectedLeadId, oldestDoc);
      setOlderMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const uniqueOlder = page.messages.filter((m) => !seen.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setOldestDoc(page.oldestDoc);
      setHasMoreMessages(page.hasMore);
    } catch (err) {
      notifyError(err, 'Failed to load older messages');
    } finally {
      setLoadingOlder(false);
    }
  };

  // Mapped role profiles for existing UI components
  const adminProfileObj: AdminProfile = useMemo(
    () => ({
      id: profile?.uid ?? '',
      name: profile?.name ?? 'Admin',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
      employeeCode: profile?.employeeCode ?? 'PRG-AD-01',
      role: 'Admin',
      companyName: profile?.companyName ?? 'Prigo CRM',
      whatsappDisplayNumber:
        adminSettings.whatsappConfig.displayNumber || profile?.whatsappNumber || '',
      joinedAt: profile?.joinedAt ?? '',
      shift: profile?.shift || 'Full Access • Super Admin',
      bio: profile?.bio ?? '',
    }),
    [profile, adminSettings.whatsappConfig.displayNumber]
  );

  const activeManagerObj: ManagerProfile = useMemo(
    () =>
      managers.find((m) => m.id === profile?.uid) ?? {
        id: profile?.uid ?? '',
        name: profile?.name ?? 'Manager',
        email: profile?.email ?? '',
        phone: profile?.phone ?? '',
        employeeCode: profile?.employeeCode ?? 'PRG-MG',
        loginId: profile?.loginId ?? '',
        password: '',
        role: 'Manager',
        department: profile?.department ?? '',
        city: profile?.city ?? '',
        whatsappNumber: profile?.whatsappNumber ?? '',
        joinedAt: profile?.joinedAt ?? '',
        shift: profile?.shift ?? '',
        bio: profile?.bio ?? '',
        isActive: profile?.isActive ?? true,
        isBlocked: profile?.isBlocked ?? false,
        permissions: profile?.permissions,
      },
    [managers, profile]
  );

  const tcProfileObj: TelecallerProfile = useMemo(
    () => ({
      id: profile?.uid ?? '',
      name: profile?.name ?? 'Telecaller',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
      employeeCode: profile?.employeeCode ?? 'PRG-TC',
      role: 'Telecaller',
      department: profile?.department ?? '',
      managerName:
        managers.find((m) => m.id === profile?.managerId)?.name ?? 'Sales Manager',
      whatsappNumber: profile?.whatsappNumber ?? '',
      joinedAt: profile?.joinedAt ?? '',
      shift: profile?.shift ?? '',
      bio: profile?.bio ?? '',
      isOnline: profile?.isActive ?? true,
    }),
    [profile, managers]
  );

  const isTcOnline = profile?.isActive ?? true;

  const myTeamMembers = useMemo(() => {
    if (profile?.role === 'admin' && roleView === 'manager') {
      return teamMembers.filter((m) => Boolean(m.managerId));
    }
    return teamMembers.filter((m) => m.managerId === activeManagerObj.id);
  }, [teamMembers, activeManagerObj.id, profile?.role, roleView]);

  const managerScopedLeads = useMemo(() => {
    if (profile?.role === 'admin') return allLeads;
    const teamIds = new Set(myTeamMembers.map((m) => m.id));
    return allLeads.filter(
      (l) => l.managerId === activeManagerObj.id || teamIds.has(l.assignedToId)
    );
  }, [allLeads, myTeamMembers, profile?.role, activeManagerObj.id]);

  const myLeads = useMemo(() => {
    if (profile?.role === 'admin') return allLeads;
    return allLeads.filter((l) => l.assignedToId === profile?.uid);
  }, [allLeads, profile?.role, profile?.uid]);

  const inboxLeadsPool =
    roleView === 'admin'
      ? allLeads
      : roleView === 'manager'
        ? managerScopedLeads
        : myLeads;

  const todayFollowUpsCount = useMemo(
    () => inboxLeadsPool.filter((l) => isFollowUpToday(l.nextFollowUp)).length,
    [inboxLeadsPool]
  );

  const unreadLeadsCount = useMemo(
    () => inboxLeadsPool.filter((l) => l.unreadCount > 0).length,
    [inboxLeadsPool]
  );

  // Sync browser tab title "(N) Prigo CRM", red-badge favicon, and PWA app icon badge
  useEffect(() => {
    updateAppBadgeAndTab(unreadLeadsCount);
  }, [unreadLeadsCount]);

  // Live in-app toast + chime + OS browser notification on new incoming messages
  const [incomingAlert, setIncomingAlert] = useState<{
    leadId: string;
    name: string;
    phone: string;
    preview: string;
  } | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(false);

  const prevUnreadMapRef = useRef<Map<string, number> | null>(null);
  const incomingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!profile) {
      prevUnreadMapRef.current = null;
      leadsSnapshotSeenRef.current = false;
      return;
    }
    if (!leadsSnapshotSeenRef.current) return;
    const prev = prevUnreadMapRef.current;
    const nextMap = new Map<string, number>();
    for (const l of inboxLeadsPool) nextMap.set(l.id, l.unreadCount || 0);
    prevUnreadMapRef.current = nextMap;

    // Skip initial snapshot so existing unread chats don't spam alerts on page load
    if (!prev) return;

    const freshLeads = inboxLeadsPool.filter((l) => {
      const prevVal = prev.get(l.id) ?? 0;
      return (l.unreadCount || 0) > prevVal;
    });
    if (freshLeads.length === 0) return;

    const latest = freshLeads[0];
    const view = activeViewRef.current;
    const isViewingRightNow =
      latest.id === view.selectedLeadId &&
      view.mobileView === 'chat' &&
      !document.hidden;
    if (isViewingRightNow) return;

    if (view.soundAlerts) {
      playMessageChime();
    }

    const openLead = () => {
      if (view.roleView === 'admin') setAdPage('leads');
      else if (view.roleView === 'manager') setMgPage('leads');
      else setTcPage('workspace');
      setSelectedLeadId(latest.id);
      setMobileView('chat');
      setIsTimelineOpen(false);
      markLeadReadInDb(latest.id).catch(() => {});
      setIncomingAlert(null);
    };

    showBrowserNotification({
      leadId: latest.id,
      title: `${latest.name} • New WhatsApp Message`,
      body: latest.lastMessagePreview || 'Sent a new message',
      onClick: openLead,
    });

    const alertTimer = window.setTimeout(() => {
      setIncomingAlert({
        leadId: latest.id,
        name: latest.name,
        phone: latest.phone,
        preview: latest.lastMessagePreview || 'Sent a new message',
      });
      if (incomingTimerRef.current) window.clearTimeout(incomingTimerRef.current);
      incomingTimerRef.current = window.setTimeout(() => setIncomingAlert(null), 6000);
    }, 0);

    return () => window.clearTimeout(alertTimer);
  }, [inboxLeadsPool, profile]);

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        playMessageChime();
      }
    } catch {
      setNotifBannerDismissed(true);
    }
  };

  const leadCountsByOwner = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of allLeads) {
      counts[l.assignedToId] = (counts[l.assignedToId] ?? 0) + 1;
    }
    return counts;
  }, [allLeads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = inboxLeadsPool.filter((lead) => {
      const matchesOwner =
        roleView === 'telecaller' ||
        ownerFilter === 'all' ||
        lead.assignedToId === ownerFilter;
      const matchesCategory =
        categoryFilter === 'All' || lead.category === categoryFilter;
      const matchesFilter =
        statusFilter === 'All' ||
        (statusFilter === 'Today Follow-ups'
          ? isFollowUpToday(lead.nextFollowUp)
          : lead.status === statusFilter);
      const matchesQuery =
        !q ||
        lead.name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.assignedToName.toLowerCase().includes(q) ||
        (lead.category?.toLowerCase().includes(q) ?? false) ||
        (lead.company?.toLowerCase().includes(q) ?? false);
      return matchesOwner && matchesCategory && matchesFilter && matchesQuery;
    });

    const ordered =
      statusFilter === 'Today Follow-ups'
        ? [...list].sort((a, b) =>
            (a.nextFollowUp ?? '').localeCompare(b.nextFollowUp ?? '')
          )
        : list;

    if (!selectedLeadId || latestMessages.length === 0) return ordered;
    const newest = latestMessages[latestMessages.length - 1];
    return ordered.map((lead) =>
      lead.id === selectedLeadId
        ? {
            ...lead,
            lastMessageSender: newest.sender,
            lastMessageDeliveryStatus:
              newest.sender === 'customer' ? undefined : newest.deliveryStatus,
          }
        : lead
    );
  }, [
    inboxLeadsPool,
    roleView,
    ownerFilter,
    categoryFilter,
    searchQuery,
    statusFilter,
    selectedLeadId,
    latestMessages,
  ]);

  const selectedLead = useMemo(() => {
    if (!selectedLeadId) return null;
    const base = allLeads.find((l) => l.id === selectedLeadId);
    if (!base) return null;
    // Merge older paginated messages + latest real-time messages cleanly (dedup by id)
    const mergedMap = new Map<string, ChatMessage>();
    for (const m of olderMessages) mergedMap.set(m.id, m);
    for (const m of latestMessages) mergedMap.set(m.id, m);
    return {
      ...base,
      messages: Array.from(mergedMap.values()),
      timeline: activeTimeline,
    };
  }, [allLeads, selectedLeadId, olderMessages, latestMessages, activeTimeline]);

  const actorLabel =
    roleView === 'admin'
      ? `${adminProfileObj.name} (Admin)`
      : roleView === 'manager'
        ? `${activeManagerObj.name} (Manager)`
        : tcProfileObj.name;

  const activeSettings =
    roleView === 'admin'
      ? adminSettings
      : roleView === 'manager'
        ? mgSettings
        : tcSettings;

  const clearSubPages = () => {
    setReassignLeadId(null);
    setMemberFormOpen(false);
    setEditingMember(null);
    setViewingMemberId(null);
    setEditReturnToDetail(false);
    setManagerFormOpen(false);
    setEditingManager(null);
    setViewingManagerId(null);
    setMgEditReturnToDetail(false);
    setBroadcastOpen(false);
    setBroadcastInitialIds([]);
    setNewChatOpen(false);
  };

  const resetActiveChat = () => {
    setSelectedLeadId('');
    setLatestMessages([]);
    setOlderMessages([]);
    setOldestDoc(null);
    setHasMoreMessages(false);
    setActiveTimeline([]);
  };

  const handleSwitchRole = (target: RoleView) => {
    if (profile?.role !== 'admin') return;
    setRoleOverride(target);
    clearSubPages();
    resetActiveChat();
    setMobileView('list');
    setIsTimelineOpen(false);
    setSearchQuery('');
    setStatusFilter('All');
    setCategoryFilter('All');
    setOwnerFilter('all');
    if (target === 'admin') setAdPage('leads');
    else if (target === 'manager') setMgPage('leads');
    else setTcPage('workspace');
  };

  const handleSelectLead = (leadId: string) => {
    if (leadId !== selectedLeadId) {
      setLatestMessages([]);
      setOlderMessages([]);
      setOldestDoc(null);
      setHasMoreMessages(false);
      setActiveTimeline([]);
      setSelectedLeadId(leadId);
    }
    setMobileView('chat');
    const found = allLeads.find((l) => l.id === leadId);
    if (found && found.unreadCount > 0) {
      markLeadReadInDb(leadId).catch(() => {});
    }
  };

  const handleSendMessage = async (
    leadId: string,
    text: string,
    attachment?: MediaAttachment,
    rawFile?: File,
    template?: MetaTemplatePayload
  ) => {
    let uploadedAttachment = attachment;
    if (!template && rawFile && attachment) {
      uploadedAttachment = await uploadMediaToImageKit(
        rawFile,
        attachment.type,
        `/prigo-crm/outgoing/${leadId}`
      );
    }

    await apiRequest('/api/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify({
        leadId,
        text: template ? '' : text,
        attachment: template ? null : uploadedAttachment ?? null,
        template: template ?? null,
        appendSignature: activeSettings.appendSignature,
        signatureText: activeSettings.signatureText,
      }),
    });
  };

  const handleBulkSend = async (
    leadIds: string[],
    text: string,
    attachment?: MediaAttachment,
    rawFile?: File,
    template?: MetaTemplatePayload
  ): Promise<{ sentCount: number; failed: Array<{ leadId: string; reason: string }> }> => {
    let uploadedAttachment = attachment;
    if (!template && rawFile && attachment) {
      uploadedAttachment = await uploadMediaToImageKit(
        rawFile,
        attachment.type,
        '/prigo-crm/broadcast'
      );
    }

    return apiRequest<{
      ok: boolean;
      sentCount: number;
      failed: Array<{ leadId: string; reason: string }>;
    }>('/api/whatsapp/broadcast', {
      method: 'POST',
      body: JSON.stringify({
        leadIds,
        text: template ? '' : text,
        attachment: template ? null : uploadedAttachment ?? null,
        template: template ?? null,
        appendSignature: activeSettings.appendSignature,
        signatureText: activeSettings.signatureText,
      }),
    });
  };

  const handleStartBroadcast = (ids: string[]) => {
    setBroadcastInitialIds(ids);
    setBroadcastOpen(true);
  };

  const handleStartNewChat = async (payload: StartChatPayload) => {
    const res = await apiRequest<{ ok: boolean; leadId: string }>('/api/whatsapp/start-chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setNewChatOpen(false);
    if (roleView === 'admin') setAdPage('leads');
    else if (roleView === 'manager') setMgPage('leads');
    else setTcPage('workspace');
    handleSelectLead(res.leadId);
  };

  const handleUpdateStatus = (leadId: string, newStatus: LeadStatus) => {
    const lead = allLeads.find((l) => l.id === leadId);
    if (!lead || !profile || lead.status === newStatus) return;
    return updateLeadStatusInDb(leadId, lead.status, newStatus, actorLabel, profile.uid).catch(
      (err) => notifyError(err, 'Failed to update status')
    );
  };

  const handleUpdateCategory = (leadId: string, newCategory: LeadCategory) => {
    const lead = allLeads.find((l) => l.id === leadId);
    if (!lead || !profile || lead.category === newCategory) return;
    return updateLeadCategoryInDb(leadId, lead.category, newCategory, actorLabel, profile.uid).catch(
      (err) => notifyError(err, 'Failed to update category')
    );
  };

  const handleUpdateContact = (
    leadId: string,
    updates: { name: string; city: string; company: string }
  ) => {
    if (!profile) return;
    return updateLeadContactInDb(leadId, updates, actorLabel, profile.uid).catch((err) =>
      notifyError(err, 'Failed to save contact details')
    );
  };

  const handleSetFollowUp = (leadId: string, dateTime: string) => {
    if (!profile) return;
    return setLeadFollowUpInDb(leadId, dateTime, actorLabel, profile.uid).catch((err) =>
      notifyError(err, 'Failed to save follow-up')
    );
  };

  const handleAddCallNote = (leadId: string, note: string) => {
    if (!profile) return;
    return addLeadCallNoteInDb(leadId, note, actorLabel, profile.uid).catch((err) =>
      notifyError(err, 'Failed to add call note')
    );
  };

  const handleConfirmReassign = (leadId: string, toMemberId: string, note: string) => {
    if (!profile) return;
    const lead = allLeads.find((l) => l.id === leadId);
    const target = teamMembers.find((m) => m.id === toMemberId);
    if (!lead || !target || lead.assignedToId === target.id) {
      setReassignLeadId(null);
      return;
    }
    return reassignLeadInDb(
      leadId,
      lead.assignedToName,
      { id: target.id, name: target.name, managerId: target.managerId },
      note,
      actorLabel,
      profile.uid
    )
      .then(() => setReassignLeadId(null))
      .catch((err) => notifyError(err, 'Failed to reassign lead'));
  };

  const reassignLead = useMemo(
    () => (reassignLeadId ? allLeads.find((l) => l.id === reassignLeadId) ?? null : null),
    [allLeads, reassignLeadId]
  );

  const nextEmployeeCode = `PRG-TC-${(teamMembers.length + 1) * 101}`;
  const nextManagerCode = `PRG-MG-${String(managers.length + 1).padStart(2, '0')}`;

  const viewingMember = useMemo(
    () =>
      viewingMemberId
        ? teamMembers.find((m) => m.id === viewingMemberId) ?? null
        : null,
    [teamMembers, viewingMemberId]
  );

  const viewingManager = useMemo(
    () =>
      viewingManagerId ? managers.find((m) => m.id === viewingManagerId) ?? null : null,
    [managers, viewingManagerId]
  );

  const handleSaveMember = async (data: TelecallerFormData): Promise<TeamMember> => {
    if (editingMember) {
      await updateUserDocInDb(editingMember.id, {
        name: data.name,
        experience: data.experience,
        department: data.department,
        city: data.city,
        whatsappNumber: data.whatsappNumber,
        shift: data.shift,
        bio: data.bio,
        targetMonthly: data.targetMonthly,
        mustChangePassword: data.mustChangePassword,
      });
      return { ...editingMember, ...data };
    }

    const tcDept = normalizeDepartment(data.department);
    const matchingManager =
      tcDept
        ? managers.find(
            (m) => m.isActive && !m.isBlocked && normalizeDepartment(m.department) === tcDept
          ) ?? managers.find((m) => normalizeDepartment(m.department) === tcDept)
        : undefined;
    const defaultManagerId =
      profile?.role === 'manager'
        ? profile.uid
        : matchingManager?.id ?? managers[0]?.id ?? null;

    const res = await apiRequest<{ user: TeamMember }>('/api/users', {
      method: 'POST',
      body: JSON.stringify({
        role: 'telecaller',
        employeeCode: nextEmployeeCode,
        managerId: defaultManagerId,
        ...data,
      }),
    });
    // Return with entered password once so the onboarding credentials card can share it
    return { ...res.user, password: data.password };
  };

  const handleSaveManager = async (data: ManagerFormData): Promise<ManagerProfile> => {
    const { initialMemberIds, ...profileData } = data;
    if (editingManager) {
      await updateUserDocInDb(editingManager.id, {
        name: profileData.name,
        department: profileData.department,
        city: profileData.city,
        whatsappNumber: profileData.whatsappNumber,
        shift: profileData.shift,
        bio: profileData.bio,
        permissions: profileData.permissions,
        mustChangePassword: profileData.mustChangePassword,
      });
      return { ...editingManager, ...profileData };
    }

    const res = await apiRequest<{ user: ManagerProfile }>('/api/users', {
      method: 'POST',
      body: JSON.stringify({
        role: 'manager',
        employeeCode: nextManagerCode,
        initialMemberIds,
        ...profileData,
      }),
    });
    return { ...res.user, role: 'Manager', password: data.password };
  };

  const handleAddExistingMember = (memberId: string) => {
    if (!profile) return;
    const targetManagerId =
      profile.role === 'manager' ? profile.uid : activeManagerObj.id;
    const targetManager = managers.find((m) => m.id === targetManagerId);
    const targetDept = normalizeDepartment(targetManager?.department);
    updateUserDocInDb(memberId, {
      managerId: targetManagerId,
      ...(targetDept ? { department: targetDept } : {}),
      isActive: true,
      releasedAt: null,
    }).catch((err) => notifyError(err, 'Failed to add member to team'));
  };

  const handleAssignMemberManager = (memberId: string, managerId: string | null) => {
    const releasedLabel = new Date().toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric',
    });
    const targetManager = managerId
      ? managers.find((m) => m.id === managerId)
      : undefined;
    const targetDept = normalizeDepartment(targetManager?.department);
    updateUserDocInDb(memberId, {
      managerId,
      ...(targetDept ? { department: targetDept } : {}),
      isActive: managerId ? true : false,
      releasedAt: managerId ? null : releasedLabel,
    }).catch((err) => notifyError(err, 'Failed to update manager assignment'));
  };

  const handleConfirmReleaseMember = () => {
    if (!pendingReleaseMember) return;
    handleAssignMemberManager(pendingReleaseMember.id, null);
    if (viewingMemberId === pendingReleaseMember.id) {
      setViewingMemberId(null);
    }
    setPendingReleaseMember(null);
  };

  const handleResetMemberPassword = (memberId: string, newPassword: string) => {
    apiRequest(`/api/users/${memberId}/password`, {
      method: 'POST',
      body: JSON.stringify({ password: newPassword }),
    }).catch((err) => notifyError(err, 'Failed to reset password'));
  };

  const handleResetManagerPassword = (managerId: string, newPassword: string) => {
    apiRequest(`/api/users/${managerId}/password`, {
      method: 'POST',
      body: JSON.stringify({ password: newPassword }),
    }).catch((err) => notifyError(err, 'Failed to reset password'));
  };

  const handleConfirmBlockMember = () => {
    if (!pendingBlockMember) return;
    return apiRequest(`/api/users/${pendingBlockMember.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ isBlocked: !pendingBlockMember.isBlocked }),
    })
      .then(() => setPendingBlockMember(null))
      .catch((err) => notifyError(err, 'Failed to update block status'));
  };

  const handleConfirmBlockManager = () => {
    if (!pendingBlockManager) return;
    return apiRequest(`/api/users/${pendingBlockManager.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ isBlocked: !pendingBlockManager.isBlocked }),
    })
      .then(() => setPendingBlockManager(null))
      .catch((err) => notifyError(err, 'Failed to update block status'));
  };

  const handleResetDemoData = () => {
    notifyError('Manage real accounts and data directly from Firebase.');
  };

  const handleSignOut = async () => {
    resetActiveChat();
    clearSubPages();
    setRoleOverride(null);
    await signOut();
  };

  // ---------- Auth & Loading Gates ----------
  if (authLoading) {
    return (
      <div className="flex h-dvh w-screen flex-col items-center justify-center gap-4 bg-[#f0f2f5]">
        <PrigoLogo size="lg" variant="onLight" />
        <div className="flex items-center gap-2 text-xs font-medium text-[#667781]">
          <Loader2 className="h-4 w-4 animate-spin text-[#008069]" />
          Loading Prigo CRM...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <LoginScreen onSignIn={signIn} externalError={authError} />;
  }

  if (profile.isBlocked) {
    return (
      <AccessDeniedScreen
        role={profile.role === 'manager' ? 'Manager' : 'Telecaller'}
        name={profile.name}
        loginId={profile.loginId}
        employeeCode={profile.employeeCode}
        blockedAt={profile.blockedAt}
        onSignOut={handleSignOut}
      />
    );
  }

  // Visibility flags for mobile chrome
  const hasAdminSubPage =
    Boolean(reassignLead) ||
    memberFormOpen ||
    Boolean(viewingMember) ||
    managerFormOpen ||
    Boolean(viewingManager);

  const showAdminMobileBottomNav =
    roleView === 'admin' &&
    !hasAdminSubPage &&
    (adPage === 'managers' ||
      adPage === 'team' ||
      adPage === 'reports' ||
      adPage === 'profile' ||
      (adPage === 'leads' && mobileView === 'list' && !isTimelineOpen));

  const hasManagerSubPage =
    Boolean(reassignLead) || memberFormOpen || Boolean(viewingMember);

  const showMgMobileBottomNav =
    roleView === 'manager' &&
    !hasManagerSubPage &&
    (mgPage === 'team' ||
      mgPage === 'reports' ||
      mgPage === 'profile' ||
      (mgPage === 'leads' && mobileView === 'list' && !isTimelineOpen));

  const handleTelecallerMobileNav = (tab: MobileNavTab) => {
    setIsTimelineOpen(false);
    if (tab === 'chats') {
      setTcPage('workspace');
      setStatusFilter('All');
      setMobileView('list');
    } else if (tab === 'followups') {
      setTcPage('workspace');
      setStatusFilter('Today Follow-ups');
      setMobileView('list');
    } else if (tab === 'reports') {
      setTcPage('reports');
    } else if (tab === 'profile') {
      setTcPage('profile');
    }
  };

  const activeTcMobileTab: MobileNavTab =
    tcPage === 'reports'
      ? 'reports'
      : tcPage === 'profile'
        ? 'profile'
        : statusFilter === 'Today Follow-ups'
          ? 'followups'
          : 'chats';

  const showTcMobileBottomNav =
    roleView === 'telecaller' &&
    (tcPage === 'reports' ||
      tcPage === 'profile' ||
      (tcPage === 'workspace' && mobileView === 'list' && !isTimelineOpen));

  if (newChatOpen) {
    return (
      <div className="flex h-dvh w-screen flex-col overflow-hidden bg-white">
        <NewChatPage
          roleView={roleView}
          currentUserId={profile.uid}
          currentUserName={profile.name}
          teamMembers={roleView === 'admin' ? teamMembers : myTeamMembers}
          templates={templates}
          onStartChat={handleStartNewChat}
          onBack={() => setNewChatOpen(false)}
        />
      </div>
    );
  }

  if (broadcastOpen) {
    return (
      <div className="flex h-dvh w-screen flex-col overflow-hidden bg-white">
        <BroadcastPage
          availableLeads={inboxLeadsPool}
          initialSelectedIds={broadcastInitialIds}
          templates={templates}
          senderLabel={actorLabel}
          onSendBroadcast={handleBulkSend}
          onBack={() => {
            setBroadcastOpen(false);
            setBroadcastInitialIds([]);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-white">
      {incomingAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-3 z-50 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl border border-[#008069]/20 bg-white px-3.5 py-2.5 shadow-xl ring-1 ring-black/5"
        >
          <button
            type="button"
            onClick={() => {
              if (roleView === 'admin') setAdPage('leads');
              else if (roleView === 'manager') setMgPage('leads');
              else setTcPage('workspace');
              handleSelectLead(incomingAlert.leadId);
              setIncomingAlert(null);
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <div className="relative">
              <ContactAvatar
                name={incomingAlert.name}
                phone={incomingAlert.phone}
                size="sm"
              />
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-rose-600 ring-2 ring-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-[#111b21]">
                {incomingAlert.name}
              </p>
              <p className="truncate text-[11px] text-[#54656f]">
                {incomingAlert.preview}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#e7fce3] px-2 py-0.5 text-[10px] font-bold text-[#008069]">
              Open
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIncomingAlert(null)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded-full p-1 text-[#667781] hover:bg-[#f0f2f5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notifPermission === 'default' && !notifBannerDismissed && !toastError && !incomingAlert && (
        <div className="fixed bottom-20 left-3 z-40 flex items-center gap-2 rounded-full border border-[#008069]/25 bg-white py-1.5 pl-3 pr-2 text-xs shadow-lg lg:bottom-4 lg:left-4">
          <Bell className="h-3.5 w-3.5 text-rose-600" />
          <button
            type="button"
            onClick={handleEnableBrowserNotifications}
            className="font-semibold text-[#075E54] hover:underline"
          >
            Enable Alerts
          </button>
          <button
            type="button"
            onClick={() => setNotifBannerDismissed(true)}
            aria-label="Dismiss notification prompt"
            className="rounded-full p-0.5 text-[#667781] hover:bg-[#f0f2f5]"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {toastError && (
        <div className="fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-rose-200 bg-rose-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <span className="truncate">{toastError}</span>
          <button
            type="button"
            onClick={() => setToastError(null)}
            className="rounded-full p-0.5 hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {roleView === 'admin' ? (
        <>
          <div
            className={
              !hasAdminSubPage &&
              (adPage !== 'leads' || (mobileView === 'list' && !isTimelineOpen))
                ? 'block'
                : 'hidden lg:block'
            }
          >
            <AdminTopBar
              profile={adminProfileObj}
              activePage={adPage}
              unreadCount={unreadLeadsCount}
              onNavigate={(page) => {
                clearSubPages();
                setAdPage(page);
                setIsTimelineOpen(false);
                if (page === 'leads') setMobileView('list');
              }}
              onSwitchRole={handleSwitchRole}
              onSignOut={handleSignOut}
            />
          </div>

          <div className="flex min-h-0 flex-1 overflow-hidden">
            {reassignLead ? (
              <ReassignLeadPage
                key={reassignLead.id}
                lead={reassignLead}
                teamMembers={teamMembers}
                leadCountsByOwner={leadCountsByOwner}
                onConfirm={handleConfirmReassign}
                onBack={() => setReassignLeadId(null)}
              />
            ) : viewingMember && !editReturnToDetail ? (
              <TelecallerDetailPage
                key={viewingMember.id}
                member={viewingMember}
                leads={allLeads}
                managers={managers.map((m) => ({ id: m.id, name: m.name }))}
                onAssignManager={handleAssignMemberManager}
                onBack={() => setViewingMemberId(null)}
                onEdit={(m) => {
                  setEditingMember(m);
                  setEditReturnToDetail(true);
                  setMemberFormOpen(true);
                }}
                onToggleActive={(m) => setPendingMemberToggle(m)}
                onToggleBlock={(m) => setPendingBlockMember(m)}
                onResetPassword={handleResetMemberPassword}
                onRelease={(m) => setPendingReleaseMember(m)}
                onAddToTeam={(memberId) =>
                  handleAssignMemberManager(memberId, managers[0]?.id ?? null)
                }
                onViewLeads={(memberId) => {
                  clearSubPages();
                  setOwnerFilter(memberId);
                  setStatusFilter('All');
                  resetActiveChat();
                  setMobileView('list');
                  setAdPage('leads');
                }}
                onOpenLeadChat={(leadId) => {
                  clearSubPages();
                  handleSelectLead(leadId);
                  setAdPage('leads');
                }}
              />
            ) : memberFormOpen ? (
              <OnboardTelecallerPage
                key={editingMember?.id ?? 'new-tc'}
                editingMember={editingMember}
                allTelecallers={teamMembers}
                allLeads={allLeads}
                currentManagerId={managers[0]?.id ?? profile.uid}
                nextEmployeeCode={nextEmployeeCode}
                onSave={handleSaveMember}
                onAddExisting={handleAddExistingMember}
                onViewProfile={(m) => {
                  setEditReturnToDetail(false);
                  setViewingMemberId(m.id);
                }}
                onBack={() => {
                  const keepDetail = editReturnToDetail;
                  setMemberFormOpen(false);
                  setEditingMember(null);
                  setEditReturnToDetail(false);
                  if (!keepDetail) setViewingMemberId(null);
                }}
              />
            ) : viewingManager && !mgEditReturnToDetail ? (
              <ManagerDetailPage
                key={viewingManager.id}
                manager={viewingManager}
                telecallers={teamMembers}
                leads={allLeads}
                onBack={() => setViewingManagerId(null)}
                onEdit={(mg) => {
                  setEditingManager(mg);
                  setMgEditReturnToDetail(true);
                  setManagerFormOpen(true);
                }}
                onToggleActive={(mg) => setPendingManagerToggle(mg)}
                onToggleBlock={(mg) => setPendingBlockManager(mg)}
                onResetPassword={handleResetManagerPassword}
                onViewTelecaller={(member) => {
                  setViewingManagerId(null);
                  setViewingMemberId(member.id);
                }}
              />
            ) : managerFormOpen ? (
              <OnboardManagerPage
                key={editingManager?.id ?? 'new-mg'}
                editingManager={editingManager}
                allManagers={managers}
                unassignedTelecallers={teamMembers.filter((t) => t.managerId === null)}
                nextEmployeeCode={nextManagerCode}
                onSave={handleSaveManager}
                onOpenManagerProfile={(mg) => {
                  setManagerFormOpen(false);
                  setEditingManager(null);
                  setMgEditReturnToDetail(false);
                  setViewingManagerId(mg.id);
                }}
                onBack={() => {
                  const keepDetail = mgEditReturnToDetail;
                  setManagerFormOpen(false);
                  setEditingManager(null);
                  setMgEditReturnToDetail(false);
                  if (!keepDetail) setViewingManagerId(null);
                }}
              />
            ) : adPage === 'managers' ? (
              <AdminManagersPage
                managers={managers}
                telecallers={teamMembers}
                leads={allLeads}
                onAddClick={() => {
                  setEditingManager(null);
                  setMgEditReturnToDetail(false);
                  setManagerFormOpen(true);
                }}
                onViewManager={(mg) => setViewingManagerId(mg.id)}
                onEditManager={(mg) => {
                  setEditingManager(mg);
                  setMgEditReturnToDetail(false);
                  setManagerFormOpen(true);
                }}
                onToggleManagerActive={(mg) => setPendingManagerToggle(mg)}
                onToggleBlockManager={(mg) => setPendingBlockManager(mg)}
              />
            ) : adPage === 'team' ? (
              <AdminTeamPage
                telecallers={teamMembers}
                managers={managers}
                leads={allLeads}
                onAddClick={() => {
                  setEditingMember(null);
                  setEditReturnToDetail(false);
                  setMemberFormOpen(true);
                }}
                onViewProfile={(m) => setViewingMemberId(m.id)}
                onEditMember={(m) => {
                  setEditingMember(m);
                  setEditReturnToDetail(false);
                  setMemberFormOpen(true);
                }}
                onToggleActive={(m) => setPendingMemberToggle(m)}
                onToggleBlock={(m) => setPendingBlockMember(m)}
                onViewMemberLeads={(memberId) => {
                  setOwnerFilter(memberId);
                  setStatusFilter('All');
                  resetActiveChat();
                  setMobileView('list');
                  setAdPage('leads');
                }}
              />
            ) : adPage === 'reports' ? (
              <AdminReportsPage
                leads={allLeads}
                managers={managers}
                telecallers={teamMembers}
                onOpenLeadChat={(leadId) => {
                  handleSelectLead(leadId);
                  setAdPage('leads');
                }}
                onReassignLead={(lead) => setReassignLeadId(lead.id)}
                onViewManager={(mg) => setViewingManagerId(mg.id)}
                onViewTelecaller={(m) => setViewingMemberId(m.id)}
              />
            ) : adPage === 'profile' ? (
              <AdminProfilePage
                profile={adminProfileObj}
                managers={managers}
                telecallers={teamMembers}
                leads={allLeads}
                isWaConnected={adminSettings.whatsappConfig.isConnected}
                onUpdateProfile={(updates) => {
                  const allowed: Record<string, unknown> = {};
                  for (const key of [
                    'name',
                    'bio',
                    'shift',
                    'city',
                    'department',
                    'whatsappNumber',
                  ] as const) {
                    if (key in updates && (updates as Record<string, unknown>)[key] !== undefined) {
                      allowed[key] = (updates as Record<string, unknown>)[key];
                    }
                  }
                  if (Object.keys(allowed).length > 0) {
                    updateUserDocInDb(profile.uid, allowed).catch((err) =>
                      notifyError(err, 'Failed to update profile')
                    );
                  }
                }}
                onNavigate={(page) => {
                  setAdPage(page);
                  if (page === 'leads') setMobileView('list');
                }}
                onSwitchRole={handleSwitchRole}
                onUnblockManager={(mg) => setPendingBlockManager(mg)}
                onUnblockTelecaller={(tc) => setPendingBlockMember(tc)}
              />
            ) : adPage === 'settings' ? (
              <AdminSettingsPage
                settings={adminSettings}
                templates={templates}
                onUpdateSettings={(updates) => {
                  setAdminSettings((prev) => ({ ...prev, ...updates }));
                  updateGlobalSettingsInDb(updates).catch((err) =>
                    notifyError(err, 'Failed to save settings')
                  );
                }}
                onUpdateWhatsappConfig={(updates) => {
                  const nextConfig = { ...adminSettings.whatsappConfig, ...updates };
                  setAdminSettings((prev) => ({ ...prev, whatsappConfig: nextConfig }));
                  updateGlobalSettingsInDb({ whatsappConfig: nextConfig }).catch((err) =>
                    notifyError(err, 'Failed to save WhatsApp config')
                  );
                }}
                onAddTemplate={(label, text) => {
                  addTemplateInDb(label, text).catch((err) =>
                    notifyError(err, 'Failed to add template')
                  );
                }}
                onDeleteTemplate={(id) => {
                  deleteTemplateInDb(id).catch((err) =>
                    notifyError(err, 'Failed to delete template')
                  );
                }}
                onResetDemoData={handleResetDemoData}
                onBack={() => setAdPage('profile')}
              />
            ) : (
              <main className="flex min-h-0 flex-1 overflow-hidden">
                <div
                  className={`${
                    mobileView === 'list' && !isTimelineOpen ? 'flex w-full' : 'hidden'
                  } lg:flex lg:w-auto`}
                >
                  <LeadListPane
                    leads={filteredLeads}
                    todayFollowUpsCount={todayFollowUpsCount}
                    selectedLeadId={selectedLead?.id ?? ''}
                    searchQuery={searchQuery}
                    statusFilter={statusFilter}
                    onSelectLead={handleSelectLead}
                    onSearchChange={setSearchQuery}
                    onStatusFilterChange={setStatusFilter}
                    categoryFilter={categoryFilter}
                    onCategoryFilterChange={setCategoryFilter}
                    teamMembers={teamMembers}
                    ownerFilter={ownerFilter}
                    onOwnerFilterChange={setOwnerFilter}
                    onStartBroadcast={handleStartBroadcast}
                    onNewChatClick={() => setNewChatOpen(true)}
                  />
                </div>

                {selectedLead ? (
                  <>
                    <div
                      className={`${
                        mobileView === 'chat' && !isTimelineOpen
                          ? 'flex'
                          : 'hidden lg:flex'
                      } min-w-0 flex-1`}
                    >
                      <WhatsAppChatPane
                        key={selectedLead.id}
                        lead={selectedLead}
                        templates={templates}
                        enterToSend={adminSettings.enterToSend}
                        isTimelineOpen={isTimelineOpen}
                        hasMoreMessages={hasMoreMessages}
                        loadingOlder={loadingOlder}
                        onLoadOlder={handleLoadOlderMessages}
                        onSendMessage={handleSendMessage}
                        onPreviewMedia={setPreviewMedia}
                        onBackToList={() => {
                          setMobileView('list');
                          setIsTimelineOpen(false);
                        }}
                        onToggleTimeline={() => setIsTimelineOpen((v) => !v)}
                        onReassignClick={() => setReassignLeadId(selectedLead.id)}
                      />
                    </div>

                    {isTimelineOpen && (
                      <div className="flex w-full lg:w-auto">
                        <LeadDetailsTimelinePane
                          key={selectedLead.id}
                          lead={selectedLead}
                          onUpdateStatus={handleUpdateStatus}
                          onUpdateCategory={handleUpdateCategory}
                          onUpdateContact={handleUpdateContact}
                          onSetFollowUp={handleSetFollowUp}
                          onAddCallNote={handleAddCallNote}
                          onClose={() => setIsTimelineOpen(false)}
                          onReassignClick={() => setReassignLeadId(selectedLead.id)}
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <div className="hidden min-w-0 flex-1 lg:flex">
                    <DesktopWelcomePane
                      totalLeads={allLeads.length}
                      unreadCount={unreadLeadsCount}
                      todayFollowUpsCount={todayFollowUpsCount}
                      onOpenTodayFollowUps={() => setStatusFilter('Today Follow-ups')}
                    />
                  </div>
                )}
              </main>
            )}
          </div>

          {showAdminMobileBottomNav && (
            <AdminBottomNav
              activeTab={adPage}
              unreadCount={unreadLeadsCount}
              onSelectTab={(tab) => {
                clearSubPages();
                setIsTimelineOpen(false);
                setAdPage(tab);
                if (tab === 'leads') setMobileView('list');
              }}
            />
          )}
        </>
      ) : roleView === 'manager' ? (
        <>
          <div
            className={
              !hasManagerSubPage &&
              (mgPage !== 'leads' || (mobileView === 'list' && !isTimelineOpen))
                ? 'block'
                : 'hidden lg:block'
            }
          >
            <ManagerTopBar
              profile={activeManagerObj}
              activePage={mgPage}
              unreadCount={unreadLeadsCount}
              onNavigate={(page) => {
                clearSubPages();
                setMgPage(page);
                setIsTimelineOpen(false);
                if (page === 'leads') setMobileView('list');
              }}
              onSwitchToAdmin={
                profile.role === 'admin' ? () => handleSwitchRole('admin') : undefined
              }
              onSwitchToTelecaller={
                profile.role === 'admin'
                  ? () => handleSwitchRole('telecaller')
                  : undefined
              }
              onSignOut={handleSignOut}
            />
          </div>

          <div className="flex min-h-0 flex-1 overflow-hidden">
            {reassignLead ? (
              <ReassignLeadPage
                key={reassignLead.id}
                lead={reassignLead}
                teamMembers={myTeamMembers}
                leadCountsByOwner={leadCountsByOwner}
                onConfirm={handleConfirmReassign}
                onBack={() => setReassignLeadId(null)}
              />
            ) : viewingMember && !editReturnToDetail ? (
              <TelecallerDetailPage
                key={viewingMember.id}
                member={viewingMember}
                leads={allLeads}
                onBack={() => setViewingMemberId(null)}
                onEdit={(m) => {
                  setEditingMember(m);
                  setEditReturnToDetail(true);
                  setMemberFormOpen(true);
                }}
                onToggleActive={(m) => setPendingMemberToggle(m)}
                onToggleBlock={
                  profile.role === 'admin' ? (m) => setPendingBlockMember(m) : undefined
                }
                onResetPassword={handleResetMemberPassword}
                onRelease={(m) => setPendingReleaseMember(m)}
                onAddToTeam={(memberId) => handleAddExistingMember(memberId)}
                onViewLeads={(memberId) => {
                  clearSubPages();
                  setOwnerFilter(memberId);
                  setStatusFilter('All');
                  resetActiveChat();
                  setMobileView('list');
                  setMgPage('leads');
                }}
                onOpenLeadChat={(leadId) => {
                  clearSubPages();
                  handleSelectLead(leadId);
                  setMgPage('leads');
                }}
              />
            ) : memberFormOpen ? (
              <OnboardTelecallerPage
                key={editingMember?.id ?? 'new'}
                editingMember={editingMember}
                allTelecallers={teamMembers}
                allLeads={allLeads}
                currentManagerId={activeManagerObj.id}
                defaultDepartment={normalizeDepartment(activeManagerObj.department) ?? undefined}
                nextEmployeeCode={nextEmployeeCode}
                onSave={handleSaveMember}
                onAddExisting={handleAddExistingMember}
                onViewProfile={(m) => {
                  setEditReturnToDetail(false);
                  setViewingMemberId(m.id);
                }}
                onBack={() => {
                  const keepDetail = editReturnToDetail;
                  setMemberFormOpen(false);
                  setEditingMember(null);
                  setEditReturnToDetail(false);
                  if (!keepDetail) setViewingMemberId(null);
                }}
              />
            ) : mgPage === 'team' ? (
              <ManagerTeamPage
                teamMembers={myTeamMembers}
                leads={allLeads}
                onAddClick={() => {
                  setEditingMember(null);
                  setEditReturnToDetail(false);
                  setMemberFormOpen(true);
                }}
                onViewProfile={(m) => setViewingMemberId(m.id)}
                onEditClick={(m) => {
                  setEditingMember(m);
                  setEditReturnToDetail(false);
                  setMemberFormOpen(true);
                }}
                onToggleMemberActive={(m) => setPendingMemberToggle(m)}
                onReleaseMember={(m) => setPendingReleaseMember(m)}
                onViewMemberLeads={(memberId) => {
                  setOwnerFilter(memberId);
                  setStatusFilter('All');
                  resetActiveChat();
                  setMobileView('list');
                  setMgPage('leads');
                }}
              />
            ) : mgPage === 'reports' ? (
              <ManagerReportsPage
                leads={allLeads}
                teamMembers={myTeamMembers}
                allTelecallers={teamMembers}
                onOpenLeadChat={(leadId) => {
                  handleSelectLead(leadId);
                  setMgPage('leads');
                }}
                onReassignLead={(lead) => setReassignLeadId(lead.id)}
                onViewProfile={(m) => {
                  setEditReturnToDetail(false);
                  setViewingMemberId(m.id);
                }}
              />
            ) : mgPage === 'profile' ? (
              <ManagerProfilePage
                profile={activeManagerObj}
                teamMembers={myTeamMembers}
                leads={managerScopedLeads}
                onUpdateProfile={(updates) => {
                  const allowed: Record<string, unknown> = {};
                  for (const key of [
                    'name',
                    'bio',
                    'shift',
                    'city',
                    'department',
                    'whatsappNumber',
                  ] as const) {
                    if (key in updates && (updates as Record<string, unknown>)[key] !== undefined) {
                      allowed[key] = (updates as Record<string, unknown>)[key];
                    }
                  }
                  if (Object.keys(allowed).length > 0) {
                    updateUserDocInDb(profile.uid, allowed).catch((err) =>
                      notifyError(err, 'Failed to update profile')
                    );
                  }
                }}
                onNavigate={(page) => {
                  setMgPage(page);
                  if (page === 'leads') setMobileView('list');
                }}
              />
            ) : mgPage === 'settings' ? (
              <ManagerSettingsPage
                settings={mgSettings}
                templates={templates}
                onUpdateSettings={(updates) =>
                  setMgSettings((prev) => ({ ...prev, ...updates }))
                }
                onAddTemplate={(label, text) => {
                  addTemplateInDb(label, text).catch((err) =>
                    notifyError(err, 'Failed to add template')
                  );
                }}
                onDeleteTemplate={(id) => {
                  deleteTemplateInDb(id).catch((err) =>
                    notifyError(err, 'Failed to delete template')
                  );
                }}
                onResetDemoData={handleResetDemoData}
                onBack={() => setMgPage('leads')}
              />
            ) : (
              <main className="flex min-h-0 flex-1 overflow-hidden">
                <div
                  className={`${
                    mobileView === 'list' && !isTimelineOpen ? 'flex w-full' : 'hidden'
                  } lg:flex lg:w-auto`}
                >
                  <LeadListPane
                    leads={filteredLeads}
                    todayFollowUpsCount={todayFollowUpsCount}
                    selectedLeadId={selectedLead?.id ?? ''}
                    searchQuery={searchQuery}
                    statusFilter={statusFilter}
                    onSelectLead={handleSelectLead}
                    onSearchChange={setSearchQuery}
                    onStatusFilterChange={setStatusFilter}
                    categoryFilter={categoryFilter}
                    onCategoryFilterChange={setCategoryFilter}
                    teamMembers={myTeamMembers}
                    ownerFilter={ownerFilter}
                    onOwnerFilterChange={setOwnerFilter}
                    onStartBroadcast={handleStartBroadcast}
                    onNewChatClick={() => setNewChatOpen(true)}
                  />
                </div>

                {selectedLead ? (
                  <>
                    <div
                      className={`${
                        mobileView === 'chat' && !isTimelineOpen
                          ? 'flex'
                          : 'hidden lg:flex'
                      } min-w-0 flex-1`}
                    >
                      <WhatsAppChatPane
                        key={selectedLead.id}
                        lead={selectedLead}
                        templates={templates}
                        enterToSend={mgSettings.enterToSend}
                        isTimelineOpen={isTimelineOpen}
                        hasMoreMessages={hasMoreMessages}
                        loadingOlder={loadingOlder}
                        onLoadOlder={handleLoadOlderMessages}
                        onSendMessage={handleSendMessage}
                        onPreviewMedia={setPreviewMedia}
                        onBackToList={() => {
                          setMobileView('list');
                          setIsTimelineOpen(false);
                        }}
                        onToggleTimeline={() => setIsTimelineOpen((v) => !v)}
                        onReassignClick={() => setReassignLeadId(selectedLead.id)}
                      />
                    </div>

                    {isTimelineOpen && (
                      <div className="flex w-full lg:w-auto">
                        <LeadDetailsTimelinePane
                          key={selectedLead.id}
                          lead={selectedLead}
                          onUpdateStatus={handleUpdateStatus}
                          onUpdateCategory={handleUpdateCategory}
                          onUpdateContact={handleUpdateContact}
                          onSetFollowUp={handleSetFollowUp}
                          onAddCallNote={handleAddCallNote}
                          onClose={() => setIsTimelineOpen(false)}
                          onReassignClick={() => setReassignLeadId(selectedLead.id)}
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <div className="hidden min-w-0 flex-1 lg:flex">
                    <DesktopWelcomePane
                      totalLeads={managerScopedLeads.length}
                      unreadCount={unreadLeadsCount}
                      todayFollowUpsCount={todayFollowUpsCount}
                      onOpenTodayFollowUps={() => setStatusFilter('Today Follow-ups')}
                    />
                  </div>
                )}
              </main>
            )}
          </div>

          {showMgMobileBottomNav && (
            <ManagerBottomNav
              activeTab={mgPage}
              unreadCount={unreadLeadsCount}
              teamCount={myTeamMembers.length}
              onSelectTab={(tab) => {
                setIsTimelineOpen(false);
                setMgPage(tab);
                if (tab === 'leads') setMobileView('list');
              }}
            />
          )}
        </>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {tcPage === 'profile' ? (
              <TelecallerProfilePage
                profile={tcProfileObj}
                leads={myLeads}
                isOnline={isTcOnline}
                onToggleOnline={() => setConfirmSelfOnlineOpen(true)}
                onUpdateProfile={(updates) => {
                  const allowed: Record<string, unknown> = {};
                  for (const key of [
                    'name',
                    'bio',
                    'shift',
                    'city',
                    'department',
                    'whatsappNumber',
                  ] as const) {
                    if (key in updates && (updates as Record<string, unknown>)[key] !== undefined) {
                      allowed[key] = (updates as Record<string, unknown>)[key];
                    }
                  }
                  if (Object.keys(allowed).length > 0) {
                    updateUserDocInDb(profile.uid, allowed).catch((err) =>
                      notifyError(err, 'Failed to update profile')
                    );
                  }
                }}
                onBack={() => {
                  setTcPage('workspace');
                  setMobileView('list');
                }}
                onNavigate={setTcPage}
              />
            ) : tcPage === 'reports' ? (
              <TelecallerReportsPage
                profile={tcProfileObj}
                leads={myLeads}
                monthlyTarget={profile.targetMonthly ?? 10}
                onBack={() => {
                  setTcPage('workspace');
                  setMobileView('list');
                }}
                onOpenLeadChat={(leadId) => {
                  handleSelectLead(leadId);
                  setTcPage('workspace');
                }}
              />
            ) : tcPage === 'settings' ? (
              <TelecallerSettingsPage
                settings={tcSettings}
                isOnline={isTcOnline}
                templates={templates}
                onToggleOnline={() => setConfirmSelfOnlineOpen(true)}
                onUpdateSettings={(updates) =>
                  setTcSettings((prev) => ({ ...prev, ...updates }))
                }
                onAddTemplate={(label, text) => {
                  addTemplateInDb(label, text).catch((err) =>
                    notifyError(err, 'Only Admin/Manager can add global templates')
                  );
                }}
                onDeleteTemplate={(id) => {
                  deleteTemplateInDb(id).catch((err) =>
                    notifyError(err, 'Only Admin/Manager can delete global templates')
                  );
                }}
                onResetDemoData={handleResetDemoData}
                onBack={() => setTcPage('workspace')}
              />
            ) : (
              <>
                <div
                  className={
                    mobileView === 'list' && !isTimelineOpen ? 'block' : 'hidden lg:block'
                  }
                >
                  <TopBar
                    profile={tcProfileObj}
                    isOnline={isTcOnline}
                    unreadCount={unreadLeadsCount}
                    onToggleOnline={() => setConfirmSelfOnlineOpen(true)}
                    onNavigate={setTcPage}
                    onSwitchToManager={
                      profile.role === 'admin'
                        ? () => handleSwitchRole('manager')
                        : undefined
                    }
                    onSwitchToAdmin={
                      profile.role === 'admin' ? () => handleSwitchRole('admin') : undefined
                    }
                    onSignOut={handleSignOut}
                  />
                </div>

                <main className="flex min-h-0 flex-1 overflow-hidden">
                  <div
                    className={`${
                      mobileView === 'list' && !isTimelineOpen ? 'flex w-full' : 'hidden'
                    } lg:flex lg:w-auto`}
                  >
                    <LeadListPane
                      leads={filteredLeads}
                      todayFollowUpsCount={todayFollowUpsCount}
                      selectedLeadId={selectedLead?.id ?? ''}
                      searchQuery={searchQuery}
                      statusFilter={statusFilter}
                      onSelectLead={handleSelectLead}
                      onSearchChange={setSearchQuery}
                      onStatusFilterChange={setStatusFilter}
                      categoryFilter={categoryFilter}
                      onCategoryFilterChange={setCategoryFilter}
                      onStartBroadcast={handleStartBroadcast}
                      onNewChatClick={() => setNewChatOpen(true)}
                    />
                  </div>

                  {selectedLead ? (
                    <>
                      <div
                        className={`${
                          mobileView === 'chat' && !isTimelineOpen
                            ? 'flex'
                            : 'hidden lg:flex'
                        } min-w-0 flex-1`}
                      >
                        <WhatsAppChatPane
                          key={selectedLead.id}
                          lead={selectedLead}
                          templates={templates}
                          enterToSend={tcSettings.enterToSend}
                          isTimelineOpen={isTimelineOpen}
                          hasMoreMessages={hasMoreMessages}
                          loadingOlder={loadingOlder}
                          onLoadOlder={handleLoadOlderMessages}
                          onSendMessage={handleSendMessage}
                          onPreviewMedia={setPreviewMedia}
                          onBackToList={() => {
                            setMobileView('list');
                            setIsTimelineOpen(false);
                          }}
                          onToggleTimeline={() => setIsTimelineOpen((v) => !v)}
                        />
                      </div>

                      {isTimelineOpen && (
                        <div className="flex w-full lg:w-auto">
                          <LeadDetailsTimelinePane
                            key={selectedLead.id}
                            lead={selectedLead}
                            onUpdateStatus={handleUpdateStatus}
                            onUpdateCategory={handleUpdateCategory}
                            onUpdateContact={handleUpdateContact}
                            onSetFollowUp={handleSetFollowUp}
                            onAddCallNote={handleAddCallNote}
                            onClose={() => setIsTimelineOpen(false)}
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="hidden min-w-0 flex-1 lg:flex">
                      <DesktopWelcomePane
                        totalLeads={myLeads.length}
                        unreadCount={unreadLeadsCount}
                        todayFollowUpsCount={todayFollowUpsCount}
                        onOpenTodayFollowUps={() => setStatusFilter('Today Follow-ups')}
                      />
                    </div>
                  )}
                </main>
              </>
            )}
          </div>

          {showTcMobileBottomNav && (
            <MobileBottomNav
              activeTab={activeTcMobileTab}
              unreadCount={unreadLeadsCount}
              todayFollowUpsCount={todayFollowUpsCount}
              onSelectTab={handleTelecallerMobileNav}
            />
          )}
        </>
      )}

      {/* Shared Dialogs (Confirmations & Media Lightbox Only) */}
      <MediaPreviewDialog
        attachment={previewMedia}
        onClose={() => setPreviewMedia(null)}
      />

      <AvailabilityConfirmDialog
        open={confirmSelfOnlineOpen}
        isCurrentlyOnline={isTcOnline}
        onConfirm={() => {
          updateUserDocInDb(profile.uid, { isActive: !isTcOnline }).catch((err) =>
            notifyError(err, 'Failed to update status')
          );
          setConfirmSelfOnlineOpen(false);
        }}
        onCancel={() => setConfirmSelfOnlineOpen(false)}
      />

      <AvailabilityConfirmDialog
        open={Boolean(pendingMemberToggle)}
        isCurrentlyOnline={pendingMemberToggle?.isActive ?? true}
        subjectName={pendingMemberToggle?.name}
        onConfirm={() => {
          if (pendingMemberToggle) {
            updateUserDocInDb(pendingMemberToggle.id, {
              isActive: !pendingMemberToggle.isActive,
            }).catch((err) => notifyError(err, 'Failed to update availability'));
          }
          setPendingMemberToggle(null);
        }}
        onCancel={() => setPendingMemberToggle(null)}
      />

      <AvailabilityConfirmDialog
        open={Boolean(pendingManagerToggle)}
        isCurrentlyOnline={pendingManagerToggle?.isActive ?? true}
        subjectName={pendingManagerToggle?.name}
        onConfirm={() => {
          if (pendingManagerToggle) {
            updateUserDocInDb(pendingManagerToggle.id, {
              isActive: !pendingManagerToggle.isActive,
            }).catch((err) => notifyError(err, 'Failed to update availability'));
          }
          setPendingManagerToggle(null);
        }}
        onCancel={() => setPendingManagerToggle(null)}
      />

      <ConfirmActionDialog
        open={Boolean(pendingReleaseMember)}
        title={`Release ${pendingReleaseMember?.name ?? ''}?`}
        description="They will be removed from the team and paused from Round-Robin. Their profile, login ID, and all lead & timeline history will stay preserved."
        confirmLabel="Yes, Release"
        tone="danger"
        onConfirm={handleConfirmReleaseMember}
        onCancel={() => setPendingReleaseMember(null)}
      />

      <ConfirmActionDialog
        open={Boolean(pendingBlockMember)}
        title={
          pendingBlockMember?.isBlocked
            ? `Unblock ${pendingBlockMember.name}?`
            : `Block ${pendingBlockMember?.name ?? ''}?`
        }
        description={
          pendingBlockMember?.isBlocked
            ? `${pendingBlockMember.name} will regain login access to Prigo CRM.`
            : `${pendingBlockMember?.name ?? 'This user'} will see Access Denied when logging in, and will be paused from Round-Robin. All history stays preserved.`
        }
        confirmLabel={pendingBlockMember?.isBlocked ? 'Yes, Unblock' : 'Yes, Block'}
        tone={pendingBlockMember?.isBlocked ? 'primary' : 'danger'}
        onConfirm={handleConfirmBlockMember}
        onCancel={() => setPendingBlockMember(null)}
      />

      <ConfirmActionDialog
        open={Boolean(pendingBlockManager)}
        title={
          pendingBlockManager?.isBlocked
            ? `Unblock ${pendingBlockManager.name}?`
            : `Block ${pendingBlockManager?.name ?? ''}?`
        }
        description={
          pendingBlockManager?.isBlocked
            ? `${pendingBlockManager.name} will regain login access to the Manager Panel.`
            : `${pendingBlockManager?.name ?? 'This manager'} will see Access Denied when logging in. All team & lead history stays preserved.`
        }
        confirmLabel={pendingBlockManager?.isBlocked ? 'Yes, Unblock' : 'Yes, Block'}
        tone={pendingBlockManager?.isBlocked ? 'primary' : 'danger'}
        onConfirm={handleConfirmBlockManager}
        onCancel={() => setPendingBlockManager(null)}
      />
    </div>
  );
}

export default App;
