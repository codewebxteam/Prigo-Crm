import {
  BarChart3,
  MessageSquare,
  Shield,
  User,
  Users,
} from 'lucide-react';
import type { AdminPage } from '../../types/crm';

export type AdminMobileTab = 'leads' | 'managers' | 'team' | 'reports' | 'profile';

interface AdminBottomNavProps {
  activeTab: AdminMobileTab;
  unreadCount: number;
  onSelectTab: (tab: AdminPage) => void;
}

export function AdminBottomNav({
  activeTab,
  unreadCount,
  onSelectTab,
}: AdminBottomNavProps) {
  const tabs: Array<{
    id: AdminMobileTab;
    label: string;
    icon: typeof MessageSquare;
    badge?: number;
  }> = [
    {
      id: 'leads',
      label: 'Chat',
      icon: MessageSquare,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { id: 'managers', label: 'Managers', icon: Shield },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Admin mobile navigation"
      className="shrink-0 border-t border-[#e9edef] bg-white px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="grid grid-cols-5 gap-0.5">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 py-0.5 text-center transition active:scale-95"
            >
              <span
                className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-[#d9fdd3] text-[#075E54]' : 'text-[#54656f]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.3 : 1.9} />
                {typeof tab.badge === 'number' && (
                  <span className="absolute -top-0.5 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25D366] px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] leading-none ${
                  isActive ? 'font-bold text-[#111b21]' : 'font-medium text-[#54656f]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
