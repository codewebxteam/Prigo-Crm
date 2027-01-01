import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  LogOut,
  MessageSquare,
  Repeat2,
  Settings,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { PrigoLogo } from '../common/PrigoLogo';
import type { AdminPage, AdminProfile, RoleView } from '../../types/crm';

interface AdminTopBarProps {
  profile: AdminProfile;
  activePage: AdminPage;
  unreadCount?: number;
  onNavigate: (page: AdminPage) => void;
  onSwitchRole: (role: RoleView) => void;
  onSignOut?: () => void;
}

export function AdminTopBar({
  profile,
  activePage,
  unreadCount = 0,
  onNavigate,
  onSwitchRole,
  onSignOut,
}: AdminTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const navItems: Array<{ id: AdminPage; label: string; icon: typeof MessageSquare }> = [
    { id: 'leads', label: 'Chat', icon: MessageSquare },
    { id: 'managers', label: 'Managers', icon: Shield },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
  ];

  const initials = profile.name
    .split(' ')
    .map((n) => n[0])
    .join('');

  return (
    <header className="relative z-30 flex items-center justify-between gap-3 border-b border-[#065249]/40 bg-gradient-to-r from-[#075E54] via-[#008069] to-[#008f75] px-4 py-2.5 text-white shadow-sm lg:px-5">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => onNavigate('leads')}
          className="flex items-center gap-2 focus:outline-none"
        >
          <PrigoLogo size="md" variant="onDark" />
        </button>

        {/* Desktop primary nav (no Home/Overview — starts with Chat) */}
        <nav aria-label="Admin navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = activePage === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-[#075E54] shadow-2xs'
                    : 'text-white/85 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {item.id === 'leads' && unreadCount > 0 && (
                  <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold leading-none text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-[#d9fdd3] ring-1 ring-inset ring-white/20 sm:inline-flex">
          <Shield className="h-3 w-3" />
          Admin
        </span>

        {/* Account Dropdown */}
        <div ref={menuContainerRef} className="relative">
          <button
            ref={triggerRef}
            id="admin-menu-trigger"
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className={`flex h-9 items-center gap-2 rounded-full pl-1 pr-3 text-left ring-1 ring-inset transition ${
              menuOpen
                ? 'bg-white/25 ring-white/30'
                : 'bg-white/12 ring-white/20 hover:bg-white/22'
            }`}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#075E54] shadow-2xs">
              {initials}
            </div>
            <span className="hidden text-xs font-semibold text-white sm:inline">
              {profile.name}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-white/90 transition-transform ${
                menuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-labelledby="admin-menu-trigger"
              className="absolute right-0 top-full mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-[#e9edef] bg-white py-1.5 text-[#111b21] shadow-xl"
            >
              <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#d9fdd3] text-xs font-bold text-[#075E54]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#111b21]">
                    {profile.name}
                  </p>
                  <p className="truncate text-[11px] text-[#667781]">
                    {profile.employeeCode} • Admin
                  </p>
                </div>
              </div>

              <hr aria-hidden="true" className="my-1 border-[#f0f2f5]" />

              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('profile');
                }}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium text-[#111b21] hover:bg-[#f0f2f5]"
              >
                <User className="h-4 w-4 text-[#008069]" />
                Profile
              </button>

              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('settings');
                }}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium text-[#111b21] hover:bg-[#f0f2f5]"
              >
                <Settings className="h-4 w-4 text-[#54656f]" />
                Settings &amp; APIs
              </button>

              <hr aria-hidden="true" className="my-1 border-[#f0f2f5]" />

              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchRole('manager');
                }}
                className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-semibold text-[#008069] hover:bg-[#e7fce3]/60"
              >
                <Repeat2 className="h-4 w-4" />
                Manager View
              </button>

              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchRole('telecaller');
                }}
                className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-semibold text-[#54656f] hover:bg-[#f0f2f5]"
              >
                <Repeat2 className="h-4 w-4" />
                Telecaller View
              </button>

              {onSignOut && (
                <>
                  <hr aria-hidden="true" className="my-1 border-[#f0f2f5]" />
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
