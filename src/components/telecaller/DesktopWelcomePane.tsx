import { CalendarClock, FileText, Lock, ShieldCheck } from 'lucide-react';
import { PrigoLogo } from '../common/PrigoLogo';

interface DesktopWelcomePaneProps {
  totalLeads: number;
  unreadCount: number;
  todayFollowUpsCount: number;
  onOpenTodayFollowUps: () => void;
}

export function DesktopWelcomePane({
  totalLeads,
  unreadCount,
  todayFollowUpsCount,
  onOpenTodayFollowUps,
}: DesktopWelcomePaneProps) {
  return (
    <section
      aria-label="Prigo CRM Web welcome"
      className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-center border-b-[6px] border-[#00a884] bg-[#f0f2f5] px-8 text-center"
    >
      <div className="flex max-w-md flex-col items-center">
        {/* Clean WhatsApp Web style emblem */}
        <div className="mb-6 flex items-center justify-center">
          <PrigoLogo size="lg" showWordmark={false} variant="onLight" />
        </div>

        <h1 className="text-[28px] font-light tracking-tight text-[#41525d]">
          Prigo CRM Web
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#667781]">
          Select any assigned lead on the left to reply on WhatsApp, share PDFs, images
          &amp; videos, update status, and track timelines.
        </p>

        {/* Compact quick-glance stats */}
        <div className="mt-7 grid w-full grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-[#e9edef] bg-white px-3 py-3 shadow-2xs">
            <p className="text-lg font-bold text-[#111b21]">{totalLeads}</p>
            <p className="text-[11px] font-medium text-[#667781]">My Leads</p>
          </div>
          <div className="rounded-xl border border-[#e9edef] bg-white px-3 py-3 shadow-2xs">
            <p className="text-lg font-bold text-[#008069]">{unreadCount}</p>
            <p className="text-[11px] font-medium text-[#667781]">Unread</p>
          </div>
          <button
            type="button"
            onClick={onOpenTodayFollowUps}
            className="rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-3 shadow-2xs transition hover:bg-purple-100/70"
          >
            <p className="text-lg font-bold text-purple-700">{todayFollowUpsCount}</p>
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-700">
              <CalendarClock className="h-3 w-3" />
              Today
            </p>
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-[#667781]">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-[#008069]" />
            PDF, Image &amp; Video
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#008069]" />
            Assigned Leads Only
          </span>
        </div>
      </div>

      {/* Classic web.whatsapp.com bottom security note */}
      <div className="absolute bottom-7 flex items-center gap-1.5 text-xs text-[#8696a0]">
        <Lock className="h-3 w-3" />
        <span>Synced with your assigned WhatsApp leads</span>
      </div>
    </section>
  );
}
