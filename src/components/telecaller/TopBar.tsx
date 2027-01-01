import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  LogOut,
  Repeat2,
  Settings,
  User,
} from 'lucide-react';
import { PrigoLogo } from '../common/PrigoLogo';
import type { AppPage, TelecallerProfile } from '../../types/crm';

interface TopBarProps {
  profile: TelecallerProfile;
  isOnline: boolean;
  unreadCount?: number;
  onToggleOnline: () => void;
  onNavigate: (page: AppPage) => void;
  onSwitchToManager?: () => void;
  onSwitchToAdmin?: () => void;
  onSignOut?: () => void;
}

export function TopBar({
  profile,
  isOnline,
  unreadCount = 0,
  onToggleOnline,
  onNavigate,
  onSwitchToManager,
  onSwitchToAdmin,
  onSignOut,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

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

  const handleSelectPage = (page: AppPage) => {
    setMenuOpen(false);
    onNavigate(page);
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMenuOpen(true);
      requestAnimationFrame(() => itemRefs.current[0]?.focus());
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(currentIndex + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setMenuOpen(false);
    }
  };

  const initials = profile.name
    .split(' ')
    .map((n) => n[0])
    .join('');

  return (
    <header className="relative z-30 flex items-center justify-between gap-3 border-b border-[#065249]/40 bg-gradient-to-r from-[#075E54] via-[#008069] to-[#008f75] px-4 py-2.5 text-white shadow-sm lg:px-5">
      <div className="flex items-center gap-2">
        <PrigoLogo size="md" variant="onDark" />
        {unreadCount > 0 && (
          <span
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold leading-none text-white ring-2 ring-white/40"
            title={`${unreadCount} unread chat${unreadCount === 1 ? '' : 's'}`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleOnline}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
            isOnline
              ? 'bg-white/15 text-white ring-1 ring-inset ring-white/20 hover:bg-white/25'
              : 'bg-black/25 text-white/85 ring-1 ring-inset ring-white/10 hover:bg-black/35'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isOnline ? 'bg-[#25D366] shadow-[0_0_6px_#25D366]' : 'bg-slate-300'
            }`}
          />
          {isOnline ? 'Active' : 'Paused'}
        </button>

        {/* Account Dropdown Menu */}
        <div ref={menuContainerRef} className="relative">
          <button
            ref={triggerRef}
            id="account-menu-trigger"
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            onKeyDown={handleTriggerKeyDown}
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
              aria-labelledby="account-menu-trigger"
              onKeyDown={handleMenuKeyDown}
              className="absolute right-0 top-full mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-[#e9edef] bg-white py-1.5 text-[#111b21] shadow-xl"
            >
              {/* Signed-in identity header */}
              <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#d9fdd3] text-xs font-bold text-[#075E54]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#111b21]">
                    {profile.name}
                  </p>
                  <p className="truncate text-[11px] text-[#667781]">
                    {profile.employeeCode} • {profile.role}
                  </p>
                </div>
              </div>

              <hr aria-hidden="true" className="my-1 border-[#f0f2f5]" />

              <button
                ref={(el) => {
                  itemRefs.current[0] = el;
                }}
                role="menuitem"
                type="button"
                onClick={() => handleSelectPage('profile')}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium text-[#111b21] transition hover:bg-[#f0f2f5] focus:bg-[#f0f2f5] focus:outline-none"
              >
                <User className="h-4 w-4 text-[#008069]" />
                <span>My Profile</span>
              </button>

              <button
                ref={(el) => {
                  itemRefs.current[1] = el;
                }}
                role="menuitem"
                type="button"
                onClick={() => handleSelectPage('reports')}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium text-[#111b21] transition hover:bg-[#f0f2f5] focus:bg-[#f0f2f5] focus:outline-none"
              >
                <BarChart3 className="h-4 w-4 text-[#008069]" />
                <span>Reports</span>
              </button>

              <hr aria-hidden="true" className="my-1 border-[#f0f2f5]" />

              <button
                ref={(el) => {
                  itemRefs.current[2] = el;
                }}
                role="menuitem"
                type="button"
                onClick={() => handleSelectPage('settings')}
                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium text-[#111b21] transition hover:bg-[#f0f2f5] focus:bg-[#f0f2f5] focus:outline-none"
              >
                <Settings className="h-4 w-4 text-[#54656f]" />
                <span>Settings</span>
              </button>

              {(onSwitchToAdmin || onSwitchToManager) && (
                <>
                  <hr aria-hidden="true" className="my-1 border-[#f0f2f5]" />
                  {onSwitchToAdmin && (
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSwitchToAdmin();
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-semibold text-[#008069] transition hover:bg-[#e7fce3]/60 focus:bg-[#e7fce3]/60 focus:outline-none"
                    >
                      <Repeat2 className="h-4 w-4" />
                      <span>Admin View</span>
                    </button>
                  )}
                  {onSwitchToManager && (
                    <button
                      ref={(el) => {
                        itemRefs.current[3] = el;
                      }}
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSwitchToManager();
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-semibold text-[#54656f] transition hover:bg-[#f0f2f5] focus:bg-[#f0f2f5] focus:outline-none"
                    >
                      <Repeat2 className="h-4 w-4" />
                      <span>Manager View</span>
                    </button>
                  )}
                </>
              )}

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
                    className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 focus:bg-rose-50 focus:outline-none"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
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
