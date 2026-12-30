import { BarChart3, CalendarClock, MessageSquare, User } from 'lucide-react';

export type MobileNavTab = 'chats' | 'followups' | 'reports' | 'profile';

interface MobileBottomNavProps {
  activeTab: MobileNavTab;
  unreadCount: number;
  todayFollowUpsCount: number;
  onSelectTab: (tab: MobileNavTab) => void;
}

export function MobileBottomNav({
  activeTab,
  unreadCount,
  todayFollowUpsCount,
  onSelectTab,
}: MobileBottomNavProps) {
  const tabs: Array<{
    id: MobileNavTab;
    label: string;
    icon: typeof MessageSquare;
    badge?: number;
    badgeClass?: string;
  }> = [
    {
      id: 'chats',
      label: 'Chat',
      icon: MessageSquare,
      badge: unreadCount > 0 ? unreadCount : undefined,
      badgeClass: 'bg-[#25D366] text-white',
    },
    {
      id: 'followups',
      label: 'Follow Ups',
      icon: CalendarClock,
      badge: todayFollowUpsCount > 0 ? todayFollowUpsCount : undefined,
      badgeClass: 'bg-purple-600 text-white',
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: BarChart3,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: User,
    },
  ];

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="shrink-0 border-t border-[#e9edef] bg-white px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="grid grid-cols-4 gap-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 py-1 text-center transition active:scale-95"
            >
              <span
                className={`relative flex h-8 w-16 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-[#d9fdd3] text-[#075E54]' : 'text-[#54656f]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.9} />
                {typeof tab.badge === 'number' && (
                  <span
                    className={`absolute -top-0.5 right-2.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ring-2 ring-white ${
                      tab.badgeClass ?? 'bg-[#25D366] text-white'
                    }`}
                  >
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] leading-none ${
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
