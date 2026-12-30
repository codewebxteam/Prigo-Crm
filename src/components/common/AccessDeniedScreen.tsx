import { LogOut, Repeat2, ShieldBan } from 'lucide-react';
import { PrigoLogo } from './PrigoLogo';

interface AccessDeniedScreenProps {
  role: 'Manager' | 'Telecaller';
  name: string;
  loginId: string;
  employeeCode: string;
  blockedAt?: string;
  onSwitchToAdmin?: () => void;
  onSignOut?: () => void;
}

export function AccessDeniedScreen({
  role,
  name,
  loginId,
  employeeCode,
  blockedAt,
  onSwitchToAdmin,
  onSignOut,
}: AccessDeniedScreenProps) {
  return (
    <div className="flex h-dvh w-screen flex-col items-center justify-center bg-[#f0f2f5] p-5">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-lg">
        <div className="flex items-center justify-center bg-gradient-to-r from-[#075E54] to-[#008069] py-4">
          <PrigoLogo size="md" variant="onDark" />
        </div>

        <div className="p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
            <ShieldBan className="h-8 w-8" />
          </div>

          <h1 className="mt-4 text-xl font-bold text-[#111b21]">Access Denied</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667781]">
            This {role.toLowerCase()} account has been blocked by the Admin. Login is
            disabled until access is restored.
          </p>

          <div className="mt-5 space-y-2 rounded-xl border border-rose-200/70 bg-rose-50/40 p-3.5 text-left text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#667781]">Account</span>
              <span className="font-bold text-[#111b21]">
                {name} ({employeeCode})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#667781]">Login ID</span>
              <code className="font-mono font-semibold text-rose-700">{loginId}</code>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#667781]">Status</span>
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                Blocked{blockedAt ? ` • ${blockedAt}` : ''}
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-2">
            {onSwitchToAdmin && (
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#008069] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#075E54]"
              >
                <Repeat2 className="h-4 w-4" />
                Switch to Admin View
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#d1d7db] bg-white px-4 py-2.5 text-xs font-semibold text-[#54656f] hover:bg-[#f0f2f5]"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
